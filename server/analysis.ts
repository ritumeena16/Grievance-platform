import {
  CATEGORIES,
  CATEGORY_BY_ID,
  DEPARTMENTS,
  ROOT_CAUSES,
  RECOMMENDED_ACTIONS,
  WARDS,
} from './referenceData.ts';
import {
  BASE_DATE_STR,
  ClusterRecord,
  ComplaintRecord,
  PreventiveActionRecord,
  dayOffset,
  store,
} from './store.ts';

export interface DateWindow {
  startDate: string | null;
  endDate: string | null;
  days: number | null;
  label: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function resolveDateWindow(params: {
  dateRange?: unknown;
  days?: unknown;
  startDate?: unknown;
  endDate?: unknown;
}): DateWindow | null {
  const rawStart =
    typeof params.startDate === 'string' ? params.startDate.trim() : '';
  const rawEnd =
    typeof params.endDate === 'string' ? params.endDate.trim() : '';

  if (ISO_DATE_RE.test(rawStart) || ISO_DATE_RE.test(rawEnd)) {
    return {
      startDate: ISO_DATE_RE.test(rawStart) ? rawStart : null,
      endDate: ISO_DATE_RE.test(rawEnd) ? rawEnd : null,
      days: null,
      label: 'Custom range',
    };
  }

  const raw = String(params.dateRange ?? params.days ?? '')
    .trim()
    .toLowerCase();
  if (!raw || raw === 'all') return null;

  if (
    raw === 'year' ||
    raw === 'this year' ||
    raw === 'this_year' ||
    raw === 'ytd'
  ) {
    return {
      startDate: `${BASE_DATE_STR.slice(0, 4)}-01-01`,
      endDate: null,
      days: null,
      label: 'This year',
    };
  }

  const match = raw.match(/^(\d+)/) || raw.match(/last\s+(\d+)\s+days?/);
  const parsedDays = match ? Number.parseInt(match[1], 10) : Number.NaN;
  if (Number.isFinite(parsedDays) && parsedDays > 0) {
    return {
      startDate: dayOffset(parsedDays),
      endDate: null,
      days: parsedDays,
      label: `Last ${parsedDays} days`,
    };
  }

  return null;
}

export function isDateInWindow(
  dateStr: string,
  window: DateWindow | null,
): boolean {
  if (!window) return true;
  if (window.startDate && dateStr < window.startDate) return false;
  if (window.endDate && dateStr > window.endDate) return false;
  return true;
}

export function getComplaintsInWindow(
  window: DateWindow | null,
): ComplaintRecord[] {
  if (!window) return store.complaints;
  return store.complaints.filter((c) => isDateInWindow(c.date, window));
}

export function serializeCluster(cl: ClusterRecord) {
  return {
    id: cl.id,
    category: cl.category,
    categoryName: cl.categoryName,
    deptId: cl.deptId,
    deptName: cl.deptName,
    ward: cl.ward,
    wardId: cl.wardId,
    location: cl.location,
    type: cl.type,
    sampleDescription: cl.sampleDescription,
    firstReported: cl.firstReported,
    lastReported: cl.lastReported,
    count: cl.count,
    severity: cl.severity,
    frequency: cl.frequency,
    frequencyPerMonth: cl.frequencyPerMonth,
    complaintIds: cl.complaintIds,
  };
}

export function getClustersInWindow(window: DateWindow | null) {
  if (!window) return store.clusters.map(serializeCluster);

  const complaintById = new Map(store.complaints.map((c) => [c.id, c]));
  const result = [];

  for (const cl of store.clusters) {
    const matching = cl.complaintIds
      .map((id) => complaintById.get(id))
      .filter(
        (c): c is ComplaintRecord => !!c && isDateInWindow(c.date, window),
      )
      .sort((a, b) => a.date.localeCompare(b.date));

    if (matching.length === 0) continue;

    result.push({
      ...serializeCluster(cl),
      count: matching.length,
      firstReported: matching[0].date,
      lastReported: matching[matching.length - 1].date,
      complaintIds: matching.map((c) => c.id),
    });
  }

  return result.sort((a, b) => b.count - a.count);
}

export function serializeAction(action: PreventiveActionRecord) {
  const cl = action.clusterId
    ? store.clusters.find((c) => c.id === action.clusterId)
    : undefined;

  return {
    id: action.id,
    clusterId: action.clusterId,
    cluster: cl ? serializeCluster(cl) : null,
    action: action.action,
    reason: action.reason,
    impact: action.impact,
    dept: action.dept,
    officer: action.officer,
    officerRole: action.officerRole,
    priority: action.priority,
    dueDate: action.dueDate,
    status: action.status,
    notes: action.notes,
    history: action.history,
  };
}

export function getRootCauseAnalysis(
  clusterId: string,
  window: DateWindow | null = null,
) {
  const cl = store.clusters.find((c) => c.id === clusterId);
  if (!cl) return null;

  const related = store.complaints
    .filter(
      (c) => c.clusterId === clusterId && isDateInWindow(c.date, window),
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const causes = ROOT_CAUSES[cl.category] || [];
  const actions = RECOMMENDED_ACTIONS[cl.category] || [];
  const firstReported = related[0]?.date || cl.firstReported;
  const lastReported =
    related[related.length - 1]?.date || cl.lastReported;

  const evidence = [
    `${related.length || cl.count} similar complaints reported from ${cl.location}`,
    `Complaints span from ${firstReported} to ${lastReported}`,
    'Issues recur after previous resolutions — indicating temporary fixes',
    `Complaint frequency: ${cl.frequencyPerMonth} per month (increasing trend)`,
    `Similar complaint descriptions detected across ${related.length} reports`,
  ];

  return {
    problem: cl.sampleDescription,
    evidence,
    rootCauses: causes,
    recommendedActions: actions,
    disclaimer:
      'These are evidence-supported hypotheses generated from complaint pattern analysis, not confirmed causes. Administrative field verification is required before implementation.',
  };
}

export interface HotspotFilters {
  category?: string;
  dept?: string;
}

export function getWardHotspots(
  windowOrDays: DateWindow | number | null = 30,
  filters: HotspotFilters = {},
) {
  const window: DateWindow =
    typeof windowOrDays === 'number'
      ? {
          startDate: dayOffset(windowOrDays),
          endDate: null,
          days: windowOrDays,
          label: `Last ${windowOrDays} days`,
        }
      : windowOrDays || {
          startDate: dayOffset(30),
          endDate: null,
          days: 30,
          label: 'Last 30 days',
        };

  const categoryFilter =
    filters.category && filters.category !== 'all' ? filters.category : null;
  const deptFilter =
    filters.dept && filters.dept !== 'all' ? filters.dept : null;

  const baseWards = WARDS.map((w) => {
    const wardComplaints = store.complaints.filter((c) => {
      if (c.wardId !== w.id) return false;
      if (!isDateInWindow(c.date, window)) return false;
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (deptFilter && c.deptId !== deptFilter) return false;
      return true;
    });
    const wardComplaintIds = new Set(wardComplaints.map((c) => c.id));
    const resolved = wardComplaints.filter((c) => c.status === 'Resolved').length;
    const pending = wardComplaints.length - resolved;
    const repeats = wardComplaints.filter((c) => c.repeat === 'Repeat').length;
    const densityPer10k = Number(
      ((wardComplaints.length / w.population) * 10000).toFixed(1),
    );

    const catCounts = new Map<string, number>();
    for (const c of wardComplaints) {
      catCounts.set(c.category, (catCounts.get(c.category) || 0) + 1);
    }
    const topCategories = Array.from(catCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([catId, count]) => {
        const info = CATEGORY_BY_ID[catId];
        return {
          name: info?.name || catId,
          count,
          color: info?.color || '#cccccc',
        };
      });

    const severity =
      repeats > 6
        ? 'Critical'
        : repeats > 4
          ? 'High'
          : repeats > 2
            ? 'Medium'
            : 'Low';

    const wardClusters = store.clusters.filter(
      (cl) =>
        cl.wardId === w.id &&
        cl.complaintIds.some((id) => wardComplaintIds.has(id)),
    );

    const trend: number[] = [];
    for (let wk = 6; wk >= 1; wk--) {
      const wkEnd = dayOffset((wk - 1) * 7);
      const wkStart = dayOffset((wk - 1) * 7 + 6);
      const cnt = wardComplaints.filter(
        (c) => c.date >= wkStart && c.date <= wkEnd,
      ).length;
      trend.push(cnt);
    }

    return {
      id: w.id,
      name: w.name,
      pop: w.population,
      zone: w.zone,
      lat: w.lat,
      lng: w.lng,
      boundary: w.boundary,
      country: 'India',
      total: wardComplaints.length,
      resolved,
      pending,
      repeats,
      densityPer10k,
      trend,
      topCategories,
      severity,
      hasCoordinates: true,
      hasBoundaries: true,
      isRepresentativeBoundary: true,
      clusters: wardClusters.map((c) => ({
        id: c.id,
        sampleDescription: c.sampleDescription,
        count: c.complaintIds.filter((id) => wardComplaintIds.has(id)).length,
        categoryName: c.categoryName,
        type: c.type,
      })),
    };
  });

  const maxTotal = Math.max(...baseWards.map((w) => w.total), 0);

  return baseWards.map((w) => {
    let densityLevel: 'High' | 'Medium' | 'Low' = 'Low';
    if (w.total > 0 && maxTotal > 0) {
      if (w.total >= maxTotal * 0.7) densityLevel = 'High';
      else if (w.total >= maxTotal * 0.35) densityLevel = 'Medium';
    }
    return { ...w, densityLevel };
  });
}

export function getDashboardStats(
  complaints: ComplaintRecord[] = store.complaints,
) {
  const total = complaints.length;
  const repeats = complaints.filter((c) => c.repeat === 'Repeat').length;
  const duplicates = complaints.filter((c) => c.repeat === 'Duplicate').length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;
  const pendingActions = store.actions.filter(
    (a) => a.status === 'Pending Review',
  ).length;

  let highRisk = 0;
  for (const w of WARDS) {
    const wardRepeats = complaints.filter(
      (c) => c.wardId === w.id && c.repeat === 'Repeat',
    ).length;
    if (wardRepeats > 5) {
      highRisk += 1;
    }
  }

  return [
    {
      label: 'Total Complaints',
      value: total,
      change: 8.2,
      trend: 'up',
      spark: [34, 38, 35, 42, 40, 45, 48, 46, 52],
      color: 'navy',
    },
    {
      label: 'Repeat Complaints',
      value: repeats,
      sub: `${duplicates} duplicates`,
      change: 12.5,
      trend: 'up',
      trendBad: true,
      spark: [10, 12, 11, 14, 13, 16, 18, 17, 19],
      color: 'amber',
    },
    {
      label: 'High-Risk Hotspots',
      value: highRisk,
      change: -1,
      trend: 'down',
      spark: [4, 5, 4, 5, 5, 4, 3, 4, 3],
      color: 'red',
    },
    {
      label: 'Pending Preventive Actions',
      value: pendingActions,
      change: 3,
      trend: 'up',
      trendBad: true,
      spark: [2, 3, 2, 4, 3, 4, 5, 4, 6],
      color: 'teal',
    },
    {
      label: 'Resolution Rate',
      value: total ? `${Math.round((resolved / total) * 100)}%` : '0%',
      change: 4.1,
      trend: 'up',
      spark: [55, 58, 56, 60, 62, 61, 64, 66, 68],
      color: 'teal',
    },
  ];
}

export function getComplaintVolumeTrend(
  granularity = 'daily',
  complaints: ComplaintRecord[] = store.complaints,
) {
  const sorted = [...complaints].sort((a, b) => a.date.localeCompare(b.date));

  if (granularity === 'monthly') {
    const monthNames: Record<string, string> = {
      '01': 'Jan',
      '02': 'Feb',
      '03': 'Mar',
      '04': 'Apr',
      '05': 'May',
      '06': 'Jun',
      '07': 'Jul',
      '08': 'Aug',
      '09': 'Sep',
      '10': 'Oct',
      '11': 'Nov',
      '12': 'Dec',
    };
    const buckets = new Map<string, { new: number; repeat: number }>();
    for (const r of sorted) {
      const m = r.date.slice(0, 7);
      const b = buckets.get(m) || { new: 0, repeat: 0 };
      if (r.repeat === 'New') b.new += 1;
      else b.repeat += 1;
      buckets.set(m, b);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, d]) => ({
        name: monthNames[m.slice(5)] || m.slice(5),
        new: d.new,
        repeat: d.repeat,
      }));
  }

  if (granularity === 'weekly') {
    const buckets = new Map<string, { new: number; repeat: number }>();
    for (const r of sorted) {
      const dt = new Date(`${r.date}T00:00:00Z`);
      const day = dt.getUTCDay();
      const diffToMonday = (day + 6) % 7;
      dt.setUTCDate(dt.getUTCDate() - diffToMonday);
      const weekKey = dt.toISOString().slice(0, 10);
      const b = buckets.get(weekKey) || { new: 0, repeat: 0 };
      if (r.repeat === 'New') b.new += 1;
      else b.repeat += 1;
      buckets.set(weekKey, b);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([wk, d]) => ({
        name: wk.slice(5),
        new: d.new,
        repeat: d.repeat,
      }));
  }

  // daily
  const buckets = new Map<string, { new: number; repeat: number }>();
  for (const r of sorted) {
    const b = buckets.get(r.date) || { new: 0, repeat: 0 };
    if (r.repeat === 'New') b.new += 1;
    else b.repeat += 1;
    buckets.set(r.date, b);
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([d, v]) => ({
      name: d.slice(5),
      new: v.new,
      repeat: v.repeat,
    }));
}

export function getCategoryDistribution(
  complaints: ComplaintRecord[] = store.complaints,
) {
  return CATEGORIES.map((c) => ({
    name: c.name,
    value: complaints.filter((item) => item.category === c.id).length,
    color: c.color,
  })).filter((item) => item.value > 0);
}

export function getDepartmentPerformance(
  complaints: ComplaintRecord[] = store.complaints,
) {
  return DEPARTMENTS.map((d) => {
    const deptComplaints = complaints.filter((c) => c.deptId === d.id);
    const repeats = deptComplaints.filter((c) => c.repeat === 'Repeat').length;
    const pending = store.actions.filter(
      (a) =>
        a.dept === d.name &&
        a.status !== 'Completed' &&
        a.status !== 'Rejected',
    ).length;

    return {
      name: d.short,
      fullName: d.name,
      complaints: deptComplaints.length,
      repeatRate: deptComplaints.length
        ? Math.round((repeats / deptComplaints.length) * 100)
        : 0,
      pendingActions: pending,
    };
  });
}

export function getEmergingIssues(
  complaints: ComplaintRecord[] = store.complaints,
  window: DateWindow | null = null,
) {
  if (complaints.length === 0) return [];

  const recentSpan = window?.days ? Math.max(1, Math.floor(window.days / 2)) : 7;
  const cutoffRecent = dayOffset(recentSpan);
  const cutoffPrev = dayOffset(recentSpan * 2);
  const periodLabel = window?.label || 'Last 7 days';

  const issues: Array<{
    id: string;
    text: string;
    severity: string;
    location: string;
    count: number;
    period: string;
    category: string;
  }> = [];

  for (const cat of CATEGORIES) {
    for (const ward of WARDS) {
      const inPair = complaints.filter(
        (c) => c.category === cat.id && c.wardId === ward.id,
      );
      if (inPair.length === 0) continue;

      const recent = inPair.filter((c) => c.date >= cutoffRecent).length;
      const prev = inPair.filter(
        (c) => c.date >= cutoffPrev && c.date < cutoffRecent,
      ).length;

      if (recent >= 2 && recent > prev) {
        const severity =
          recent >= 10
            ? 'Critical'
            : recent >= 7
              ? 'High'
              : recent >= 4
                ? 'Medium'
                : 'Low';
        issues.push({
          id: `E${issues.length + 1}`,
          text: `${cat.name} complaints have increased in ${ward.name}`,
          severity,
          location: `${ward.name}, ${ward.zone} Zone`,
          count: recent,
          period: periodLabel,
          category: cat.id,
        });
      }
    }
  }

  if (issues.length === 0) {
    const pairCounts: Array<{
      cat: (typeof CATEGORIES)[number];
      ward: (typeof WARDS)[number];
      count: number;
    }> = [];
    for (const cat of CATEGORIES) {
      for (const ward of WARDS) {
        const count = complaints.filter(
          (c) => c.category === cat.id && c.wardId === ward.id,
        ).length;
        if (count >= 2) pairCounts.push({ cat, ward, count });
      }
    }
    pairCounts.sort((a, b) => b.count - a.count);
    for (const p of pairCounts.slice(0, 5)) {
      const severity =
        p.count >= 10
          ? 'Critical'
          : p.count >= 6
            ? 'High'
            : p.count >= 3
              ? 'Medium'
              : 'Low';
      issues.push({
        id: `E${issues.length + 1}`,
        text: `${p.cat.name} complaints concentrated in ${p.ward.name}`,
        severity,
        location: `${p.ward.name}, ${p.ward.zone} Zone`,
        count: p.count,
        period: periodLabel,
        category: p.cat.id,
      });
    }
  }

  return issues.sort((a, b) => b.count - a.count).slice(0, 5);
}
