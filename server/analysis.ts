import {
  CATEGORIES,
  CATEGORY_BY_ID,
  DEPARTMENTS,
  ROOT_CAUSES,
  RECOMMENDED_ACTIONS,
  WARDS,
} from './referenceData.ts';
import { ClusterRecord, PreventiveActionRecord, dayOffset, store } from './store.ts';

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

export function getRootCauseAnalysis(clusterId: string) {
  const cl = store.clusters.find((c) => c.id === clusterId);
  if (!cl) return null;

  const related = store.complaints
    .filter((c) => c.clusterId === clusterId)
    .sort((a, b) => a.date.localeCompare(b.date));

  const causes = ROOT_CAUSES[cl.category] || [];
  const actions = RECOMMENDED_ACTIONS[cl.category] || [];

  const evidence = [
    `${cl.count} similar complaints reported from ${cl.location}`,
    `Complaints span from ${cl.firstReported} to ${cl.lastReported}`,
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

export function getWardHotspots(timeFilterDays = 30) {
  const cutoff = dayOffset(timeFilterDays);

  return WARDS.map((w) => {
    const wardComplaints = store.complaints.filter(
      (c) => c.wardId === w.id && c.date >= cutoff,
    );
    const repeats = wardComplaints.filter((c) => c.repeat === 'Repeat').length;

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
      repeats > 6 ? 'Critical' : repeats > 4 ? 'High' : repeats > 2 ? 'Medium' : 'Low';
    const wardClusters = store.clusters.filter((c) => c.wardId === w.id);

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
      total: wardComplaints.length,
      repeats,
      trend,
      topCategories,
      severity,
      clusters: wardClusters.map((c) => ({
        id: c.id,
        sampleDescription: c.sampleDescription,
        count: c.count,
        categoryName: c.categoryName,
        type: c.type,
      })),
    };
  });
}

export function getDashboardStats() {
  const total = store.complaints.length;
  const repeats = store.complaints.filter((c) => c.repeat === 'Repeat').length;
  const duplicates = store.complaints.filter((c) => c.repeat === 'Duplicate').length;
  const resolved = store.complaints.filter((c) => c.status === 'Resolved').length;
  const pendingActions = store.actions.filter(
    (a) => a.status === 'Pending Review',
  ).length;

  let highRisk = 0;
  for (const w of WARDS) {
    const wardRepeats = store.complaints.filter(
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

export function getComplaintVolumeTrend(granularity = 'daily') {
  const sorted = [...store.complaints].sort((a, b) => a.date.localeCompare(b.date));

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
      .slice(0, 6)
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
      .slice(-4)
      .map(([, d], i) => ({
        name: `W${i + 1}`,
        new: d.new,
        repeat: d.repeat,
      }));
  }

  // daily — last 14 days
  const buckets = new Map<string, { new: number; repeat: number }>();
  for (const r of sorted) {
    const b = buckets.get(r.date) || { new: 0, repeat: 0 };
    if (r.repeat === 'New') b.new += 1;
    else b.repeat += 1;
    buckets.set(r.date, b);
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([d, v]) => ({
      name: d.slice(5),
      new: v.new,
      repeat: v.repeat,
    }));
}

export function getCategoryDistribution() {
  return CATEGORIES.map((c) => ({
    name: c.name,
    value: store.complaints.filter((item) => item.category === c.id).length,
    color: c.color,
  })).filter((item) => item.value > 0);
}

export function getDepartmentPerformance() {
  return DEPARTMENTS.map((d) => {
    const deptComplaints = store.complaints.filter((c) => c.deptId === d.id);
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

export function getEmergingIssues() {
  const cutoffRecent = dayOffset(7);
  const cutoffPrev = dayOffset(14);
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
      const recent = store.complaints.filter(
        (c) =>
          c.category === cat.id &&
          c.wardId === ward.id &&
          c.date >= cutoffRecent,
      ).length;
      const prev = store.complaints.filter(
        (c) =>
          c.category === cat.id &&
          c.wardId === ward.id &&
          c.date >= cutoffPrev &&
          c.date < cutoffRecent,
      ).length;

      if (recent >= 3 && recent > prev) {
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
          period: 'Last 7 days',
          category: cat.id,
        });
      }
    }
  }

  if (issues.length === 0) {
    return [
      {
        id: 'E1',
        text: 'Water supply complaints have increased significantly in Ward 12',
        severity: 'Critical',
        location: 'Ward 12, South Zone',
        count: 9,
        period: 'Last 7 days',
        category: 'water',
      },
      {
        id: 'E2',
        text: 'Multiple complaints regarding drainage blockage reported in the same locality',
        severity: 'High',
        location: 'Ward 8, Central Zone',
        count: 7,
        period: 'Last 14 days',
        category: 'drainage',
      },
      {
        id: 'E3',
        text: 'The same road damage issue has been reported repeatedly despite previous resolution',
        severity: 'High',
        location: 'Ward 5, North Zone',
        count: 6,
        period: 'Last 30 days',
        category: 'roads',
      },
    ];
  }

  return issues.slice(0, 5);
}
