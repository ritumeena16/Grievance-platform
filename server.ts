import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  ACTION_STATUSES,
  CATEGORIES,
  CATEGORY_BY_ID,
  DEPARTMENTS,
  DEPT_BY_ID,
  PRIORITIES,
  STATUSES,
  WARD_BY_NAME,
  WARDS,
} from './server/referenceData.ts';
import { store } from './server/store.ts';
import {
  getCategoryDistribution,
  getComplaintVolumeTrend,
  getDashboardStats,
  getDepartmentPerformance,
  getEmergingIssues,
  getRootCauseAnalysis,
  getWardHotspots,
  serializeAction,
  serializeCluster,
} from './server/analysis.ts';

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

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

function escapeCsvCell(val: unknown): string {
  const s = val == null ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function filterComplaints(query: Request['query']) {
  const search = String(query.search || '').trim().toLowerCase();
  const dept = String(query.dept || '');
  const category = String(query.category || '');
  const ward = String(query.ward || '');
  const status = String(query.status || '');
  const repeat = String(query.repeat || '');

  return store.complaints.filter((c) => {
    if (search) {
      const hit =
        c.description.toLowerCase().includes(search) ||
        c.id.toLowerCase().includes(search) ||
        c.location.toLowerCase().includes(search);
      if (!hit) return false;
    }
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
      })),
      statuses: STATUSES,
      priorities: PRIORITIES,
    });
  });

  // --- Dashboard ---
  app.get('/api/dashboard', (req: Request, res: Response) => {
    const granularity = String(req.query.granularity || 'daily');
    res.json({
      kpis: getDashboardStats(),
      complaintVolumeTrend: getComplaintVolumeTrend(granularity),
      categoryDistribution: getCategoryDistribution(),
      departmentPerformance: getDepartmentPerformance(),
      emergingIssues: getEmergingIssues(),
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
  app.get('/api/clusters', (_req: Request, res: Response) => {
    res.json(store.clusters.map(serializeCluster));
  });

  app.get('/api/clusters/:id', (req: Request, res: Response) => {
    const cluster = store.clusters.find((c) => c.id === req.params.id);
    if (!cluster) {
      res.status(404).json({ error: 'Cluster not found' });
      return;
    }

    const complaints = store.complaints
      .filter((c) => c.clusterId === cluster.id)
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
      complaints,
      frequencyData,
    });
  });

  app.get('/api/clusters/:id/root-cause', (req: Request, res: Response) => {
    const analysis = getRootCauseAnalysis(String(req.params.id));
    if (!analysis) {
      res.status(404).json({ error: 'Cluster not found' });
      return;
    }
    res.json(analysis);
  });

  // --- Hotspots & Trends ---
  app.get('/api/hotspots', (req: Request, res: Response) => {
    const parsed = Number.parseInt(String(req.query.days || '30'), 10);
    const days = Number.isFinite(parsed) ? parsed : 30;
    res.json(getWardHotspots(days));
  });

  app.get('/api/trends', (req: Request, res: Response) => {
    const granularity = String(req.query.granularity || 'daily');
    res.json(getComplaintVolumeTrend(granularity));
  });

  app.get('/api/departments', (_req: Request, res: Response) => {
    res.json(getDepartmentPerformance());
  });

  app.get('/api/categories', (_req: Request, res: Response) => {
    res.json(getCategoryDistribution());
  });

  app.get('/api/emerging-issues', (_req: Request, res: Response) => {
    res.json(getEmergingIssues());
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
      by: String(req.body?.by || 'Admin'),
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });

    res.json({ id: action.id, status: newStatus });
  });

  app.put('/api/actions/:id/assign', (req: Request, res: Response) => {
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
      by: String(req.body?.by || 'Admin'),
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });

    res.json({ id: action.id, officer });
  });

  app.post('/api/actions/:id/notes', (req: Request, res: Response) => {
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
      by: String(req.body?.author || 'Admin'),
      date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });

    res.json({ id: action.id, note: text });
  });

  // --- CSV Import & Export ---
  app.get('/api/sample-csv', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=sample_complaints.csv');
    res.send(SAMPLE_CSV_TEXT);
  });

  app.post('/api/import/csv', (req: Request, res: Response) => {
    const csvText = typeof req.body?.csv === 'string' ? req.body.csv : '';
    if (!csvText.trim()) {
      res.status(400).json({ error: "No CSV data provided. Send a 'csv' field." });
      return;
    }

    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      res.status(422).json({ error: 'Empty CSV provided' });
      return;
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const requiredCols = ['id', 'description', 'category', 'ward', 'date'];
    const missingCols = requiredCols.filter((c) => !headers.includes(c));
    if (missingCols.length > 0) {
      res.status(422).json({
        error: `Missing required columns: ${missingCols.sort().join(', ')}`,
      });
      return;
    }

    const existingIds = new Set(store.complaints.map((c) => c.id));
    const seenIds = new Set<string>();
    const preview: Record<string, string>[] = [];
    const flagged: Array<{ row: number; id: string; issue: string }> = [];

    let valid = 0;
    let invalid = 0;
    let missing = 0;
    let duplicates = 0;

    for (let i = 1; i < lines.length; i++) {
      const rowNum = i + 1;
      const cols = parseCsvLine(lines[i]);
      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = cols[idx] || '';
      });
      if (preview.length < 5) preview.push(rowObj);

      const cid = (rowObj.id || '').trim();
      const desc = (rowObj.description || '').trim();
      const cat = (rowObj.category || '').trim().toLowerCase();
      const wardName = (rowObj.ward || '').trim();
      const dateStr = (rowObj.date || '').trim();

      let issue = '';
      if (!cid || !desc || !dateStr) {
        missing += 1;
        issue = 'Missing required field';
      } else if (existingIds.has(cid) || seenIds.has(cid)) {
        duplicates += 1;
        issue = 'Duplicate ID';
      } else if (!CATEGORY_BY_ID[cat]) {
        invalid += 1;
        issue = 'Invalid category';
      } else if (!WARD_BY_NAME[wardName]) {
        invalid += 1;
        issue = 'Invalid ward';
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || Number.isNaN(Date.parse(dateStr))) {
        invalid += 1;
        issue = 'Invalid date format (use YYYY-MM-DD)';
      }

      if (issue) {
        flagged.push({ row: rowNum, id: cid, issue });
        seenIds.add(cid);
        continue;
      }

      const ward = WARD_BY_NAME[wardName];
      const catInfo = CATEGORY_BY_ID[cat];
      const deptInfo = DEPT_BY_ID[catInfo.dept_id];
      const rawStatus = (rowObj.status || 'Pending Review').trim();
      const rawPriority = (rowObj.priority || 'Medium').trim();
      const status = STATUSES.includes(rawStatus) ? rawStatus : 'Pending Review';
      const priority = PRIORITIES.includes(rawPriority) ? rawPriority : 'Medium';

      store.complaints.push({
        id: cid,
        description: desc,
        lang: 'en',
        category: cat,
        categoryName: catInfo.name,
        deptId: catInfo.dept_id,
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
      store.complaintHistory.set(cid, [
        { action: 'Complaint imported via CSV', by: 'System', date: dateStr },
      ]);
      existingIds.add(cid);
      seenIds.add(cid);
      valid += 1;
    }

    res.json({
      total: lines.length - 1,
      valid,
      invalid,
      missing,
      duplicates,
      flaggedRows: flagged.slice(0, 20),
      columns: headers,
      preview,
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
    res.json(prefs);
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractToken(req);
    if (token) store.sessions.delete(token);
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

  // --- API 404 fallback ---
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Resource not found' });
  });

  // --- Frontend serving (Vite dev middleware or built dist/) ---
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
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
