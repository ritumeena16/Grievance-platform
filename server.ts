import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  ACTION_STATUSES,
  CATEGORIES,
  DEPARTMENTS,
  DEPT_BY_ID,
  PRIORITIES,
  STATUSES,
  WARDS,
} from './server/referenceData.ts';
import { store } from './server/store.ts';
import {
  getCategoryDistribution,
  getClustersInWindow,
  getComplaintVolumeTrend,
  getComplaintsInWindow,
  getDashboardStats,
  getDepartmentPerformance,
  getEmergingIssues,
  getRootCauseAnalysis,
  getWardHotspots,
  isDateInWindow,
  resolveDateWindow,
  serializeAction,
  serializeCluster,
} from './server/analysis.ts';
import {
  AiServiceError,
  ChatHistoryTurn,
  generateGrievanceAssistantReply,
} from './server/ai.ts';

const SAMPLE_CSV_TEXT = [
  'id,description,category,ward,department,date,status,priority',
  'GRV-2001,Paani nahi aa raha 3 din se,water,Ward 12,Water Supply Dept,2026-11-28,Pending Review,High',
  'GRV-2002,Road pothole near bus stop,roads,Ward 5,Roads & Infrastructure,2026-11-27,Under Investigation,Medium',
  'GRV-2003,Drainage overflow in street,drainage,Ward 8,Drainage & Sewerage,2026-11-26,In Progress,Critical',
  'GRV-2004,Street light not working,electricity,Ward 21,Electricity Board,2026-11-25,Pending Review,Low',
  'GRV-2005,Garbage collection not done,sanitation,Ward 17,Sanitation & Health,2026-11-24,Resolved,Medium',
  'GRV-2006,Birth certificate pending 3 weeks,public,Ward 8,Public Services,2026-11-23,Escalated,High',
  'GRV-2007,Low voltage issue in area,electricity,Ward 21,Electricity Board,2026-11-22,Under Investigation,Medium',
  'GRV-2008,Sewer line blocked,drainage,Ward 12,Drainage & Sewerage,2026-11-21,Pending Review,Critical',
].join('\n');

const DEFAULT_USER = {
  name: 'Aditya Mehta',
  designation: 'Administrative Officer',
  department: 'Municipal Corporation',
};

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  return null;
}

const IMPORT_DB_FIELDS = [
  'id',
  'description',
  'category',
  'ward',
  'department',
  'date',
  'status',
  'priority',
] as const;

const REQUIRED_IMPORT_FIELDS = [
  'id',
  'description',
  'category',
  'ward',
  'date',
] as const;

function parseCsvDocument(text: string): { rows: string[][]; unclosedQuote: boolean } {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current.trim());
      current = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(current.trim());
      if (row.some((cell) => cell !== '')) {
        rows.push(row);
      }
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }

  row.push(current.trim());
  if (row.some((cell) => cell !== '')) {
    rows.push(row);
  }
  return { rows, unclosedQuote: inQuotes };
}

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === dateStr;
}

function buildAutoMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();

  for (const header of headers) {
    const normalized = header.trim().toLowerCase();
    const matched = IMPORT_DB_FIELDS.find(
      (f) => f.toLowerCase() === normalized && !used.has(f),
    );
    if (matched) {
      mapping[header] = matched;
      used.add(matched);
    } else {
      mapping[header] = '';
    }
  }
  return mapping;
}

function validateAndBuildCsvImport(
  csvText: string,
  rawMapping?: unknown,
) {
  if (!csvText.trim()) {
    return {
      status: 400 as const,
      error: "No CSV data provided. Send a 'csv' field.",
    };
  }

  const { rows: parsedRows, unclosedQuote } = parseCsvDocument(csvText);
  if (unclosedQuote) {
    return {
      status: 422 as const,
      error: 'Malformed CSV: unclosed quotation mark detected.',
    };
  }
  if (parsedRows.length === 0) {
    return {
      status: 422 as const,
      error: 'Empty CSV provided.',
    };
  }

  const headers = parsedRows[0].map((h) => h.trim());
  if (headers.length === 0 || headers.some((h) => !h)) {
    return {
      status: 422 as const,
      error: 'CSV header row contains empty column names.',
    };
  }

  const seenHeaders = new Set<string>();
  for (const h of headers) {
    const key = h.toLowerCase();
    if (seenHeaders.has(key)) {
      return {
        status: 422 as const,
        error: `Duplicate CSV column header detected: '${h}'. Column headers must be unique.`,
      };
    }
    seenHeaders.add(key);
  }

  if (parsedRows.length < 2) {
    return {
      status: 422 as const,
      error: 'CSV contains headers but no data rows.',
    };
  }

  let resolvedMapping: Record<string, string>;
  if (rawMapping !== undefined && rawMapping !== null) {
    if (typeof rawMapping !== 'object' || Array.isArray(rawMapping)) {
      return {
        status: 422 as const,
        error: 'Invalid column mapping format.',
      };
    }
    resolvedMapping = {};
    const usedTargets = new Map<string, string>();
    for (const h of headers) {
      const targetVal = (rawMapping as Record<string, unknown>)[h];
      const target = typeof targetVal === 'string' ? targetVal.trim() : '';
      if (!target) {
        resolvedMapping[h] = '';
        continue;
      }
      if (!IMPORT_DB_FIELDS.includes(target as (typeof IMPORT_DB_FIELDS)[number])) {
        return {
          status: 422 as const,
          error: `Unknown database field '${target}' in mapping for column '${h}'.`,
        };
      }
      if (usedTargets.has(target)) {
        return {
          status: 422 as const,
          error: `Multiple CSV columns ('${usedTargets.get(target)}' and '${h}') cannot map to the same database field '${target}'.`,
        };
      }
      usedTargets.set(target, h);
      resolvedMapping[h] = target;
    }
  } else {
    resolvedMapping = buildAutoMapping(headers);
  }

  const mappedFields = new Set(
    Object.values(resolvedMapping).filter(Boolean),
  );
  const missingMappings = REQUIRED_IMPORT_FIELDS.filter(
    (f) => !mappedFields.has(f),
  );
  if (missingMappings.length > 0) {
    return {
      status: 422 as const,
      error: `Missing required column mappings: ${missingMappings.join(', ')}`,
    };
  }

  const colIndexByField = new Map<string, number>();
  headers.forEach((h, idx) => {
    const target = resolvedMapping[h];
    if (target) colIndexByField.set(target, idx);
  });

  const existingIds = new Set(store.complaints.map((c) => c.id));
  const seenIds = new Set<string>();
  const preview: Record<string, string>[] = [];
  const flagged: Array<{ row: number; id: string; issue: string }> = [];
  const validComplaints: (typeof store.complaints)[number][] = [];

  let valid = 0;
  let invalid = 0;
  let missing = 0;
  let duplicates = 0;

  for (let i = 1; i < parsedRows.length; i++) {
    const rowNum = i + 1;
    const cols = parsedRows[i];
    const readField = (field: string) => {
      const idx = colIndexByField.get(field);
      return idx !== undefined ? (cols[idx] || '').trim() : '';
    };

    const cid = readField('id');
    const desc = readField('description');
    const rawCat = readField('category');
    const rawWard = readField('ward');
    const rawDept = readField('department');
    const dateStr = readField('date');
    const rawStatus = readField('status');
    const rawPriority = readField('priority');

    if (preview.length < 5) {
      preview.push({
        id: cid,
        description: desc,
        category: rawCat,
        ward: rawWard,
        department: rawDept,
        date: dateStr,
        status: rawStatus || 'Pending Review',
        priority: rawPriority || 'Medium',
      });
    }

    const rowIssues: string[] = [];
    let isMissing = false;
    let isDuplicate = false;
    let isInvalid = false;

    const missingFields: string[] = [];
    if (!cid) missingFields.push('id');
    if (!desc) missingFields.push('description');
    if (!rawCat) missingFields.push('category');
    if (!rawWard) missingFields.push('ward');
    if (!dateStr) missingFields.push('date');

    if (missingFields.length > 0) {
      isMissing = true;
      rowIssues.push(`Missing required field(s): ${missingFields.join(', ')}`);
    }

    if (cid && (existingIds.has(cid) || seenIds.has(cid))) {
      isDuplicate = true;
      rowIssues.push(`Duplicate ID '${cid}'`);
    }

    const catInfo = rawCat
      ? CATEGORIES.find(
          (c) =>
            c.id.toLowerCase() === rawCat.toLowerCase() ||
            c.name.toLowerCase() === rawCat.toLowerCase(),
        )
      : undefined;
    if (rawCat && !catInfo) {
      isInvalid = true;
      rowIssues.push(`Invalid category '${rawCat}'`);
    }

    const ward = rawWard
      ? WARDS.find(
          (w) =>
            w.name.toLowerCase() === rawWard.toLowerCase() ||
            w.id.toLowerCase() === rawWard.toLowerCase(),
        )
      : undefined;
    if (rawWard && !ward) {
      isInvalid = true;
      rowIssues.push(`Invalid ward '${rawWard}'`);
    }

    if (dateStr && !isValidIsoDate(dateStr)) {
      isInvalid = true;
      rowIssues.push(`Invalid date '${dateStr}' (expected YYYY-MM-DD)`);
    }

    let deptInfo = catInfo ? DEPT_BY_ID[catInfo.dept_id] : undefined;
    if (rawDept) {
      const matchedDept = DEPARTMENTS.find(
        (d) =>
          d.id.toLowerCase() === rawDept.toLowerCase() ||
          d.name.toLowerCase() === rawDept.toLowerCase(),
      );
      if (!matchedDept) {
        isInvalid = true;
        rowIssues.push(`Invalid department '${rawDept}'`);
      } else {
        deptInfo = matchedDept;
      }
    }

    let status = 'Pending Review';
    if (rawStatus) {
      const matchedStatus = STATUSES.find(
        (s) => s.toLowerCase() === rawStatus.toLowerCase(),
      );
      if (!matchedStatus) {
        isInvalid = true;
        rowIssues.push(`Invalid status '${rawStatus}'`);
      } else {
        status = matchedStatus;
      }
    }

    let priority = 'Medium';
    if (rawPriority) {
      const matchedPriority = PRIORITIES.find(
        (p) => p.toLowerCase() === rawPriority.toLowerCase(),
      );
      if (!matchedPriority) {
        isInvalid = true;
        rowIssues.push(`Invalid priority '${rawPriority}'`);
      } else {
        priority = matchedPriority;
      }
    }

    if (rowIssues.length > 0) {
      if (isMissing) missing += 1;
      else if (isDuplicate) duplicates += 1;
      else if (isInvalid) invalid += 1;

      flagged.push({ row: rowNum, id: cid || `Row ${rowNum}`, issue: rowIssues.join('; ') });
      if (cid) seenIds.add(cid);
      continue;
    }

    if (!catInfo || !ward || !deptInfo) continue;

    validComplaints.push({
      id: cid,
      description: desc,
      lang: 'en',
      category: catInfo.id,
      categoryName: catInfo.name,
      deptId: deptInfo.id,
      deptName: deptInfo.name,
      ward: ward.name,
      wardId: ward.id,
      location: `${ward.name}, ${ward.zone} Zone`,
      date: dateStr,
      status,
      priority,
      repeat: 'New',
      clusterId: null,
      reporter: 'CSV Import',
      assignedOfficer: 'Unassigned',
    });

    existingIds.add(cid);
    seenIds.add(cid);
    valid += 1;
  }

  const total = parsedRows.length - 1;
  const canImport = valid > 0 && invalid === 0 && missing === 0 && duplicates === 0;

  return {
    status: 200 as const,
    total,
    valid,
    invalid,
    missing,
    duplicates,
    canImport,
    flaggedRows: flagged.slice(0, 50),
    columns: headers,
    mapping: resolvedMapping,
    preview,
    validComplaints,
  };
}

function escapeCsvCell(val: unknown): string {
  const s = val == null ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function matchesComplaintSearch(
  c: (typeof store.complaints)[number],
  rawSearch: string,
): boolean {
  const q = rawSearch.trim().toLowerCase();
  if (!q) return true;

  const fields = [
    c.id,
    c.description,
    c.ward,
    c.wardId,
    c.location,
    c.deptName,
    c.deptId,
    c.clusterId || '',
    c.assignedOfficer,
    c.categoryName,
    c.category,
  ];

  return fields.some((f) => f.toLowerCase().includes(q));
}

function filterComplaints(query: Request['query']) {
  const search = String(query.search || '').trim();
  const dept = String(query.dept || '');
  const category = String(query.category || '');
  const ward = String(query.ward || '');
  const status = String(query.status || '');
  const repeat = String(query.repeat || '');
  const dateWindow = resolveDateWindow({
    dateRange: query.dateRange,
    days: query.days,
    startDate: query.startDate,
    endDate: query.endDate,
  });

  return store.complaints.filter((c) => {
    if (!isDateInWindow(c.date, dateWindow)) return false;
    if (search && !matchesComplaintSearch(c, search)) return false;
    if (dept && dept !== 'all' && c.deptId !== dept) return false;
    if (category && category !== 'all' && c.category !== category) return false;
    if (ward && ward !== 'all' && c.wardId !== ward) return false;
    if (status && status !== 'all' && c.status !== status) return false;
    if (repeat && repeat !== 'all' && c.repeat !== repeat) return false;
    return true;
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // --- Health & Reference ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  app.get('/api/reference', (_req: Request, res: Response) => {
    res.json({
      departments: DEPARTMENTS.map((d) => ({ id: d.id, name: d.name, short: d.short })),
      categories: CATEGORIES.map((c) => ({
        id: c.id,
        name: c.name,
        dept: c.dept_id,
        color: c.color,
      })),
      wards: WARDS.map((w) => ({
        id: w.id,
        name: w.name,
        pop: w.population,
        zone: w.zone,
        lat: w.lat,
        lng: w.lng,
        boundary: w.boundary,
      })),
      statuses: STATUSES,
      priorities: PRIORITIES,
    });
  });

  // --- Dashboard ---
  app.get('/api/dashboard', (req: Request, res: Response) => {
    const granularity = String(req.query.granularity || 'daily');
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    const scopedComplaints = getComplaintsInWindow(dateWindow);

    res.json({
      kpis: getDashboardStats(scopedComplaints),
      complaintVolumeTrend: getComplaintVolumeTrend(granularity, scopedComplaints),
      categoryDistribution: getCategoryDistribution(scopedComplaints),
      departmentPerformance: getDepartmentPerformance(scopedComplaints),
      emergingIssues: getEmergingIssues(scopedComplaints, dateWindow),
    });
  });

  // --- Complaints ---
  app.get('/api/complaints', (req: Request, res: Response) => {
    const filtered = filterComplaints(req.query);
    const sortKey = String(req.query.sort || 'date');
    const sortDir = String(req.query.dir || 'desc').toUpperCase() === 'ASC' ? 1 : -1;

    const sortAccessor: Record<string, (c: (typeof store.complaints)[number]) => string> = {
      date: (c) => c.date,
      id: (c) => c.id,
      status: (c) => c.status,
      priority: (c) => c.priority,
      category: (c) => c.categoryName,
      categoryName: (c) => c.categoryName,
      ward: (c) => c.ward,
      deptName: (c) => c.deptName,
      repeat: (c) => c.repeat,
      repeat_type: (c) => c.repeat,
      description: (c) => c.description,
    };

    const getVal = sortAccessor[sortKey] || sortAccessor.date;
    filtered.sort((a, b) => getVal(a).localeCompare(getVal(b)) * sortDir);

    res.json(filtered);
  });

  app.get('/api/search', (req: Request, res: Response) => {
    const q = String(req.query.q || req.query.search || '').trim();
    const rawLimit = Number.parseInt(String(req.query.limit || '10'), 10);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10;

    if (!q) {
      res.json({ query: '', total: 0, results: [] });
      return;
    }

    const qLower = q.toLowerCase();
    const matches = store.complaints.filter((c) => matchesComplaintSearch(c, qLower));

    matches.sort((a, b) => {
      const aExactId = a.id.toLowerCase() === qLower ? 2 : a.id.toLowerCase().startsWith(qLower) ? 1 : 0;
      const bExactId = b.id.toLowerCase() === qLower ? 2 : b.id.toLowerCase().startsWith(qLower) ? 1 : 0;
      if (aExactId !== bExactId) return bExactId - aExactId;

      const aCluster = (a.clusterId || '').toLowerCase() === qLower ? 1 : 0;
      const bCluster = (b.clusterId || '').toLowerCase() === qLower ? 1 : 0;
      if (aCluster !== bCluster) return bCluster - aCluster;

      return b.date.localeCompare(a.date);
    });

    res.json({
      query: q,
      total: matches.length,
      results: matches.slice(0, limit),
    });
  });

  app.get('/api/complaints/:id', (req: Request, res: Response) => {
    const complaint = store.complaints.find((c) => c.id === req.params.id);
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found' });
      return;
    }

    const history = store.complaintHistory.get(complaint.id) || [];
    const related = complaint.clusterId
      ? store.complaints
          .filter((c) => c.clusterId === complaint.clusterId && c.id !== complaint.id)
          .slice(0, 5)
      : [];
    const similar = store.complaints
      .filter(
        (c) =>
          c.category === complaint.category &&
          c.wardId === complaint.wardId &&
          c.id !== complaint.id,
      )
      .slice(0, 3)
      .map((c) => ({ ...c, similarity: 87 }));

    let recommendation: string;
    if (complaint.repeat === 'Repeat') {
      recommendation =
        'This is a repeat complaint. Initiate root-cause analysis to identify why the issue recurred despite prior resolution. Avoid temporary fixes.';
    } else if (complaint.repeat === 'Duplicate') {
      recommendation =
        'Duplicate detected. Link to the original complaint and avoid duplicate processing. Inform the reporter of the existing ticket.';
    } else {
      recommendation =
        'Forward to the relevant department for investigation. Monitor for repeat reports from the same location to detect emerging patterns.';
    }

    res.json({
      ...complaint,
      history,
      related,
      similar,
      recommendation,
    });
  });

  // --- Clusters ---
  app.get('/api/clusters', (req: Request, res: Response) => {
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    res.json(getClustersInWindow(dateWindow));
  });

  app.get('/api/clusters/:id', (req: Request, res: Response) => {
    const cluster = store.clusters.find((c) => c.id === req.params.id);
    if (!cluster) {
      res.status(404).json({ error: 'Cluster not found' });
      return;
    }

    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });

    const complaints = store.complaints
      .filter(
        (c) => c.clusterId === cluster.id && isDateInWindow(c.date, dateWindow),
      )
      .sort((a, b) => a.date.localeCompare(b.date));

    const freq = new Map<string, number>();
    for (const c of complaints) {
      const m = c.date.slice(0, 7);
      freq.set(m, (freq.get(m) || 0) + 1);
    }

    const frequencyData = Array.from(freq.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, count]) => ({ name: m.slice(5), count }));

    res.json({
      ...serializeCluster(cluster),
      count: dateWindow ? complaints.length : cluster.count,
      firstReported:
        dateWindow && complaints.length > 0
          ? complaints[0].date
          : cluster.firstReported,
      lastReported:
        dateWindow && complaints.length > 0
          ? complaints[complaints.length - 1].date
          : cluster.lastReported,
      complaints,
      frequencyData,
    });
  });

  app.get('/api/clusters/:id/root-cause', (req: Request, res: Response) => {
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    const analysis = getRootCauseAnalysis(String(req.params.id), dateWindow);
    if (!analysis) {
      res.status(404).json({ error: 'Cluster not found' });
      return;
    }
    res.json(analysis);
  });

  // --- Hotspots & Trends ---
  app.get('/api/hotspots', (req: Request, res: Response) => {
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days ?? '30',
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    const category = String(req.query.category || 'all');
    const dept = String(req.query.dept || 'all');
    res.json(getWardHotspots(dateWindow, { category, dept }));
  });

  app.get('/api/trends', (req: Request, res: Response) => {
    const granularity = String(req.query.granularity || 'daily');
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    res.json(getComplaintVolumeTrend(granularity, getComplaintsInWindow(dateWindow)));
  });

  app.get('/api/departments', (req: Request, res: Response) => {
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    res.json(getDepartmentPerformance(getComplaintsInWindow(dateWindow)));
  });

  app.get('/api/categories', (req: Request, res: Response) => {
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    res.json(getCategoryDistribution(getComplaintsInWindow(dateWindow)));
  });

  app.get('/api/emerging-issues', (req: Request, res: Response) => {
    const dateWindow = resolveDateWindow({
      dateRange: req.query.dateRange,
      days: req.query.days,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    res.json(getEmergingIssues(getComplaintsInWindow(dateWindow), dateWindow));
  });

  // --- Preventive Actions ---
  app.get('/api/actions', (_req: Request, res: Response) => {
    res.json(store.actions.map(serializeAction));
  });

  app.get('/api/actions/:id', (req: Request, res: Response) => {
    const action = store.actions.find((a) => a.id === req.params.id);
    if (!action) {
      res.status(404).json({ error: 'Action not found' });
      return;
    }
    res.json(serializeAction(action));
  });

  app.put('/api/actions/:id/status', (req: Request, res: Response) => {
    const token = extractToken(req);
    const sessionUser = token ? store.sessions.get(token) : undefined;
    if (!sessionUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const newStatus = String(req.body?.status || '').trim();
    if (!ACTION_STATUSES.includes(newStatus)) {
      res.status(422).json({
        error: `Invalid status. Must be one of: ${ACTION_STATUSES.join(', ')}`,
      });
      return;
    }

    const action = store.actions.find((a) => a.id === req.params.id);
    if (!action) {
      res.status(404).json({ error: 'Action not found' });
      return;
    }

    action.status = newStatus;
    action.history.push({
      action: `Status changed to "${newStatus}"`,
      by: sessionUser.name || String(req.body?.by || 'Admin'),
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
    store.save();

    res.json({ id: action.id, status: newStatus, action: serializeAction(action) });
  });

  app.put('/api/actions/:id/assign', (req: Request, res: Response) => {
    const token = extractToken(req);
    const sessionUser = token ? store.sessions.get(token) : undefined;
    if (!sessionUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const officer = String(req.body?.officer || '').trim();
    if (!officer) {
      res.status(422).json({ error: 'Officer name is required' });
      return;
    }

    const action = store.actions.find((a) => a.id === req.params.id);
    if (!action) {
      res.status(404).json({ error: 'Action not found' });
      return;
    }

    action.officer = officer;
    action.officerRole = String(req.body?.role || '');
    action.history.push({
      action: `Assigned to ${officer}`,
      by: sessionUser.name || String(req.body?.by || 'Admin'),
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
    store.save();

    res.json({ id: action.id, officer, action: serializeAction(action) });
  });

  app.post('/api/actions/:id/notes', (req: Request, res: Response) => {
    const token = extractToken(req);
    const sessionUser = token ? store.sessions.get(token) : undefined;
    if (!sessionUser) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const text = String(req.body?.text || '').trim();
    if (!text) {
      res.status(422).json({ error: 'Note text is required' });
      return;
    }

    const action = store.actions.find((a) => a.id === req.params.id);
    if (!action) {
      res.status(404).json({ error: 'Action not found' });
      return;
    }

    action.notes.push({
      text,
      by: sessionUser.name || String(req.body?.author || 'Admin'),
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });
    store.save();

    res.json({ id: action.id, note: text, action: serializeAction(action) });
  });

  // --- CSV Import & Export ---
  app.get('/api/sample-csv', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=sample_complaints.csv');
    res.send(SAMPLE_CSV_TEXT);
  });

  app.post('/api/import/validate', (req: Request, res: Response) => {
    const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
    const result = validateAndBuildCsvImport(csvText, req.body?.mapping);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({
      total: result.total,
      valid: result.valid,
      invalid: result.invalid,
      missing: result.missing,
      duplicates: result.duplicates,
      canImport: result.canImport,
      flaggedRows: result.flaggedRows,
      columns: result.columns,
      mapping: result.mapping,
      preview: result.preview,
    });
  });

  app.post('/api/import/csv', (req: Request, res: Response) => {
    const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
    const result = validateAndBuildCsvImport(csvText, req.body?.mapping);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    if (!result.canImport) {
      res.status(422).json({
        error:
          'Import rejected because the CSV contains invalid, missing, or duplicate records. Fix all validation errors before importing.',
        total: result.total,
        valid: result.valid,
        invalid: result.invalid,
        missing: result.missing,
        duplicates: result.duplicates,
        canImport: false,
        flaggedRows: result.flaggedRows,
        columns: result.columns,
        mapping: result.mapping,
        preview: result.preview,
      });
      return;
    }

    for (const complaint of result.validComplaints) {
      store.complaints.push(complaint);
      store.complaintHistory.set(complaint.id, [
        { action: 'Complaint imported via CSV', by: 'System', date: complaint.date },
      ]);
    }
    store.save();

    res.json({
      total: result.total,
      valid: result.valid,
      imported: result.validComplaints.length,
      invalid: 0,
      missing: 0,
      duplicates: 0,
      canImport: true,
      flaggedRows: [],
      columns: result.columns,
      mapping: result.mapping,
      preview: result.preview,
    });
  });

  app.get('/api/export/complaints', (req: Request, res: Response) => {
    const rows = filterComplaints(req.query).sort((a, b) => b.date.localeCompare(a.date));
    const header = [
      'id',
      'description',
      'category',
      'category_name',
      'dept_name',
      'ward',
      'location',
      'date',
      'status',
      'priority',
      'repeat_type',
      'cluster_id',
      'assigned_officer',
    ].join(',');

    const csvLines = rows.map((r) =>
      [
        r.id,
        r.description,
        r.category,
        r.categoryName,
        r.deptName,
        r.ward,
        r.location,
        r.date,
        r.status,
        r.priority,
        r.repeat,
        r.clusterId || '',
        r.assignedOfficer,
      ]
        .map(escapeCsvCell)
        .join(','),
    );

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=grievance_report.csv');
    res.send([header, ...csvLines].join('\n'));
  });

  // --- Demo Auth ---
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '').trim();
    if (!email || !password) {
      res.status(422).json({ error: 'Email and password are required' });
      return;
    }

    const saved = store.userProfiles.get(email);
    const user = saved ? { ...saved } : { ...DEFAULT_USER, email };
    const token = crypto.randomUUID();
    store.sessions.set(token, user);
    store.save();

    res.json({ token, user });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token || !store.sessions.has(token)) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: store.sessions.get(token) });
  });

  app.put('/api/auth/profile', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token || !store.sessions.has(token)) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    const user = store.sessions.get(token)!;
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      user.name = req.body.name.trim();
    }
    if (typeof req.body?.designation === 'string' && req.body.designation.trim()) {
      user.designation = req.body.designation.trim();
    }
    if (typeof req.body?.department === 'string' && req.body.department.trim()) {
      user.department = req.body.department.trim();
    }

    store.userProfiles.set(user.email, { ...user });
    store.sessions.set(token, user);
    store.save();
    res.json({ user });
  });

  app.get('/api/auth/notifications', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token || !store.sessions.has(token)) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    const user = store.sessions.get(token)!;
    const prefs = store.notificationPrefs.get(user.email) || {
      critical: true,
      warning: true,
      success: true,
      info: true,
    };
    res.json(prefs);
  });

  app.put('/api/auth/notifications', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (!token || !store.sessions.has(token)) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    const user = store.sessions.get(token)!;
    const prefs = {
      critical: Boolean(req.body?.critical ?? true),
      warning: Boolean(req.body?.warning ?? true),
      success: Boolean(req.body?.success ?? true),
      info: Boolean(req.body?.info ?? true),
    };
    store.notificationPrefs.set(user.email, prefs);
    store.save();
    res.json(prefs);
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (token) {
      store.sessions.delete(token);
      store.save();
    }
    res.json({ status: 'ok' });
  });

  // --- Notifications ---
  app.get('/api/notifications', (req: Request, res: Response) => {
    const baseNotifications = [
      { id: 1, text: 'New repeat complaint cluster detected in Ward 12', time: '5 min ago', type: 'critical' },
      { id: 2, text: 'Preventive action approved by Commissioner', time: '1 hour ago', type: 'success' },
      { id: 3, text: 'Water supply complaints rising in Ward 12', time: '3 hours ago', type: 'warning' },
      { id: 4, text: '12 new complaints imported from CSV file', time: 'Yesterday', type: 'info' },
      { id: 5, text: 'Root-cause analysis updated for drainage cluster', time: '2 days ago', type: 'info' },
    ];

    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const sessionUser = token ? store.sessions.get(token) : undefined;
    if (sessionUser) {
      const prefs = store.notificationPrefs.get(sessionUser.email);
      if (prefs) {
        res.json(
          baseNotifications.filter(
            (n) => prefs[n.type as keyof typeof prefs] ?? true,
          ),
        );
        return;
      }
    }

    res.json(baseNotifications);
  });

  // --- AI Grievance Intelligence Assistant ---
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractToken(req);
    const sessionUser = token ? store.sessions.get(token) : undefined;
    if (!sessionUser) {
      res.status(401).json({ error: 'Not authenticated. Please sign in to use the AI Assistant.' });
      return;
    }

    const rawMessage = req.body?.message;
    if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
      res.status(422).json({ error: 'Please enter a question for the assistant.' });
      return;
    }
    const message = rawMessage.trim();
    if (message.length > 1500) {
      res.status(422).json({ error: 'Question must be 1,500 characters or fewer.' });
      return;
    }

    const rawHistory = req.body?.history;
    const history: ChatHistoryTurn[] = [];
    if (rawHistory !== undefined) {
      if (!Array.isArray(rawHistory)) {
        res.status(422).json({ error: 'Invalid conversation history format.' });
        return;
      }
      for (const item of rawHistory.slice(-12)) {
        if (
          !item ||
          typeof item !== 'object' ||
          (item.role !== 'user' && item.role !== 'assistant') ||
          typeof item.content !== 'string'
        ) {
          res.status(422).json({ error: 'Invalid history turn in conversation payload.' });
          return;
        }
        const trimmedContent = item.content.trim();
        if (trimmedContent) {
          history.push({
            role: item.role,
            content: trimmedContent.slice(0, 2000),
          });
        }
      }
    }

    const rawDateRange = req.body?.dateRange;
    const dateWindow =
      rawDateRange === 'all' || rawDateRange === undefined || rawDateRange === null
        ? null
        : resolveDateWindow({ dateRange: rawDateRange });

    try {
      const reply = await generateGrievanceAssistantReply({
        message,
        history,
        dateWindow,
        userName: sessionUser.name || 'Officer',
        userRole: sessionUser.designation || 'Administrative Officer',
      });
      res.json(reply);
    } catch (err) {
      if (err instanceof AiServiceError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Unexpected error while querying AI assistant.' });
    }
  });

  // --- API 404 fallback & JSON error guard ---
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Resource not found' });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    void _next;
    if (res.headersSent) return;
    const status = typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
    const safeStatus = status === 403 || status === 502 || status === 503 || status === 504 ? 500 : status;
    const message = err instanceof Error && err.message
      ? err.message
      : 'Unexpected server error';
    res.status(safeStatus).json({ error: message });
  });

  // --- Frontend serving (Vite dev middleware or built dist/) ---
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req: Request, res: Response) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.status(404).json({ error: `Endpoint not found: ${req.method} ${req.originalUrl}` });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Grievance Intelligence running on http://0.0.0.0:3000');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
