// Realistic mock data for Grievance Intelligence Platform
// Indian municipal administration context

export const DEPARTMENTS = [
  { id: 'water', name: 'Water Supply Dept', short: 'Water' },
  { id: 'roads', name: 'Roads & Infrastructure', short: 'Roads' },
  { id: 'drainage', name: 'Drainage & Sewerage', short: 'Drainage' },
  { id: 'electricity', name: 'Electricity Board', short: 'Power' },
  { id: 'sanitation', name: 'Sanitation & Health', short: 'Sanitation' },
  { id: 'public', name: 'Public Services', short: 'Public' },
];

export const CATEGORIES = [
  { id: 'water', name: 'Water Supply', dept: 'water', color: '#2cc5a0' },
  { id: 'roads', name: 'Roads & Infrastructure', dept: 'roads', color: '#3b66a5' },
  { id: 'drainage', name: 'Drainage', dept: 'drainage', color: '#5b85bd' },
  { id: 'electricity', name: 'Electricity', dept: 'electricity', color: '#f98c06' },
  { id: 'sanitation', name: 'Sanitation', dept: 'sanitation', color: '#8eaed4' },
  { id: 'public', name: 'Public Services', dept: 'public', color: '#243f6d' },
];

export const WARDS = [
  { id: 'w5', name: 'Ward 5', pop: 42000, zone: 'North' },
  { id: 'w8', name: 'Ward 8', pop: 38000, zone: 'Central' },
  { id: 'w12', name: 'Ward 12', pop: 51000, zone: 'South' },
  { id: 'w17', name: 'Ward 17', pop: 29000, zone: 'East' },
  { id: 'w21', name: 'Ward 21', pop: 47000, zone: 'West' },
];

export const STATUSES = ['Pending Review', 'Under Investigation', 'In Progress', 'Resolved', 'Escalated'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const DESCRIPTIONS = {
  water: [
    { text: 'पिछले 3 दिन से नल का पानी नहीं आ रहा है, Ward 12 में पूरा इलाका प्रभावित है।', lang: 'hi' },
    { text: 'Paani supply subah 4 baje aata hai sirf 1 ghante ke liye, bahut problem ho rahi hai.', lang: 'hinglish' },
    { text: 'No water supply in the entire block since Tuesday morning, multiple households affected.', lang: 'en' },
    { text: 'पानी का pressure बहुत कम है, ऊपर के floors पर पानी नहीं पहुँच रहा।', lang: 'hinglish' },
    { text: 'Dirty muddy water coming from the tap, not safe for drinking or cooking.', lang: 'en' },
  ],
  roads: [
    { text: 'Main road pe bada gadda hai, gaadiyan phas rahi hain, accident ho sakta hai.', lang: 'hinglish' },
    { text: 'गड्ढे भरने के बाद भी एक हफ्ते में वापस आ गए हैं, अस्थाई मरम्मत हुई है।', lang: 'hi' },
    { text: 'Road cave-in near the bus stop, large pothole causing traffic jams every morning.', lang: 'en' },
    { text: 'Footpath tod diya gaya hai road widening ke liye lekin koi signage nahi hai.', lang: 'hinglish' },
    { text: 'Speed breaker banvaye the pr block ki taraf se wo mit gaya, dangerous ho gaya hai.', lang: 'hinglish' },
  ],
  drainage: [
    { text: 'Drainage overflow ho raha hai baarish mein, ghar mein paani aa raha hai.', lang: 'hinglish' },
    { text: 'नाला बंद हो गया है, सफाई नहीं हुई है, बीमारी फैलने का डर है।', lang: 'hi' },
    { text: 'Sewer line blocked for 5 days, waste water overflowing onto the street.', lang: 'en' },
    { text: 'Drainage chamber toot gaya hai aur ganda paani road pe phail raha hai.', lang: 'hinglish' },
    { text: 'Barish ke baad drainage system completely fail, area flooded for 2 days.', lang: 'hinglish' },
  ],
  electricity: [
    { text: 'Power cut 8-10 ghante hota hai roz, inverter bhi kaam nahi kar raha.', lang: 'hinglish' },
    { text: 'विद्युत आपूर्ति बहुत अनियमित है, रात में बार-बार कटती है।', lang: 'hi' },
    { text: 'Street light not working for 2 weeks on the entire lane, safety concern at night.', lang: 'en' },
    { text: 'Voltage bahut low hai, appliances kharab ho rahe hain.', lang: 'hinglish' },
    { text: 'Frequent voltage fluctuations damaging household electronics in the area.', lang: 'en' },
  ],
  sanitation: [
    { text: 'Garbage collection 10 din se nahi hua, kachra sadak pe pada hai.', lang: 'hinglish' },
    { text: 'कचरा उठाने वाले ट्रक हफ्ते में एक बार आते हैं, बदबू फैली है।', lang: 'hi' },
    { text: 'Public toilet near the market is not cleaned, extremely unhygienic conditions.', lang: 'en' },
    { text: 'Stray dogs ka kachra failate hain, koi cleaning staff nahi dikhta.', lang: 'hinglish' },
    { text: 'Open dumping site causing mosquito breeding and health issues for residents.', lang: 'en' },
  ],
  public: [
    { text: 'Street light kaam nahi kar rahi, raat mein safety issue hai.', lang: 'hinglish' },
    { text: 'Public park ka maintenance nahi hai, equipment toot gaye hain.', lang: 'hinglish' },
    { text: 'Bus shelter damaged, no seating, senior citizens facing difficulty.', lang: 'en' },
    { text: 'Nagar nigam office mein file 15 din se pending hai, koi action nahi.', lang: 'hinglish' },
    { text: 'Birth certificate application pending for 3 weeks despite all documents submitted.', lang: 'en' },
  ],
};

// Deterministic pseudo-random for stable data
let seed = 42;
function rand() {
  seed = (seed * 9301 + 49297) % 233280;
  return seed / 233280;
}
function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }

function dayOffset(n) {
  const d = new Date(2026, 10, 30); // base date
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

// Generate complaints
function generateComplaints() {
  const complaints = [];
  let id = 1000;

  const categoryKeys = Object.keys(DESCRIPTIONS);

  // 120 complaints
  for (let i = 0; i < 120; i++) {
    const catKey = categoryKeys[i % categoryKeys.length];
    const desc = pick(DESCRIPTIONS[catKey]);
    const ward = WARDS[i % WARDS.length];
    const status = STATUSES[Math.floor(rand() * STATUSES.length)];
    const priority = PRIORITIES[Math.floor(rand() * PRIORITIES.length)];
    const daysAgo = Math.floor(rand() * 90);
    const isRepeat = i % 3 === 0;
    const isDuplicate = i % 11 === 0;
    const clusterId = isRepeat || isDuplicate ? `C${Math.floor(i / 5) + 1}` : null;

    const officer = ['R. Sharma', 'A. Verma', 'S. Gupta', 'P. Singh', 'M. Khan'][i % 5];
    complaints.push({
      id: `GRV-${id++}`,
      description: desc.text,
      lang: desc.lang,
      category: catKey,
      categoryName: CATEGORIES.find((c) => c.id === catKey).name,
      deptId: CATEGORIES.find((c) => c.id === catKey).dept,
      deptName: DEPARTMENTS.find((d) => d.id === CATEGORIES.find((c) => c.id === catKey).dept).name,
      ward: ward.name,
      wardId: ward.id,
      location: `${ward.name}, ${ward.zone} Zone`,
      date: dayOffset(daysAgo),
      status,
      priority,
      repeat: isRepeat ? 'Repeat' : isDuplicate ? 'Duplicate' : 'New',
      clusterId,
      reporter: `Resident #${100 + i}`,
      assignedOfficer: officer,
      history: [
        { date: dayOffset(daysAgo), action: 'Complaint registered', by: 'System' },
        ...(status !== 'Pending Review'
          ? [{ date: dayOffset(Math.max(0, daysAgo - 2)), action: 'Forwarded to department', by: 'Admin Office' }]
          : []),
        ...(['In Progress', 'Resolved'].includes(status)
          ? [{ date: dayOffset(Math.max(0, daysAgo - 5)), action: 'Investigation started', by: officer }]
          : []),
        ...(status === 'Resolved'
          ? [{ date: dayOffset(Math.max(0, daysAgo - 8)), action: 'Marked as resolved', by: 'Field Officer' }]
          : []),
      ],
    });
  }
  return complaints;
}

export const COMPLAINTS = generateComplaints();

// Build repeat complaint clusters from complaints
function buildClusters() {
  const clusterMap = {};
  COMPLAINTS.forEach((c) => {
    if (c.clusterId) {
      if (!clusterMap[c.clusterId]) {
        clusterMap[c.clusterId] = {
          id: c.clusterId,
          category: c.category,
          categoryName: c.categoryName,
          deptId: c.deptId,
          deptName: c.deptName,
          ward: c.ward,
          wardId: c.wardId,
          location: c.location,
          complaintIds: [],
          dates: [],
          type: c.repeat, // Repeat or Duplicate
          sampleDescription: c.description,
        };
      }
      clusterMap[c.clusterId].complaintIds.push(c.id);
      clusterMap[c.clusterId].dates.push(c.date);
    }
  });

  return Object.values(clusterMap)
    .map((cl) => {
      cl.count = cl.complaintIds.length;
      cl.firstReported = cl.dates.sort()[0];
      cl.lastReported = cl.dates.sort()[cl.dates.length - 1];
      cl.frequency = cl.count > 4 ? 'Very High' : cl.count > 2 ? 'High' : 'Medium';
      cl.severity = cl.count > 4 ? 'Critical' : cl.count > 2 ? 'High' : 'Medium';
      // frequency per month
      const days = Math.max(
        1,
        Math.round((new Date(cl.lastReported) - new Date(cl.firstReported)) / 86400000)
      );
      cl.frequencyPerMonth = +(cl.count / (days / 30)).toFixed(1);
      return cl;
    })
    .filter((c) => c.count > 1)
    .sort((a, b) => b.count - a.count);
}

export const CLUSTERS = buildClusters();

// Root-cause analysis data keyed by cluster
const ROOT_CAUSES = {
  water: [
    { cause: 'Inadequate pumping capacity for growing population', confidence: 'High' },
    { cause: 'Irregular water supply scheduling without public notice', confidence: 'Medium' },
    { cause: 'Pipeline leakage causing pressure drop', confidence: 'Medium' },
    { cause: 'Temporary fixes applied to permanent supply shortfalls', confidence: 'Low' },
  ],
  roads: [
    { cause: 'Temporary patch repair instead of permanent resurfacing', confidence: 'High' },
    { cause: 'Substandard road construction material', confidence: 'Medium' },
    { cause: 'No proper drainage alongside road causing waterlogging damage', confidence: 'Medium' },
    { cause: 'Heavy vehicle traffic on roads not designed for load', confidence: 'Low' },
  ],
  drainage: [
    { cause: 'Insufficient drainage capacity for monsoon volume', confidence: 'High' },
    { cause: 'Inadequate maintenance and desilting schedule', confidence: 'High' },
    { cause: 'Encroachment blocking natural drainage channels', confidence: 'Medium' },
    { cause: 'Poor coordination between drainage and road departments', confidence: 'Low' },
  ],
  electricity: [
    { cause: 'Aging transformer infrastructure exceeding load capacity', confidence: 'High' },
    { cause: 'No scheduled maintenance of distribution lines', confidence: 'Medium' },
    { cause: 'Unauthorized load connections causing voltage drop', confidence: 'Medium' },
    { cause: 'Inadequate grid capacity for new residential connections', confidence: 'Low' },
  ],
  sanitation: [
    { cause: 'Insufficient garbage collection vehicles and staff', confidence: 'High' },
    { cause: 'No fixed collection schedule communicated to residents', confidence: 'Medium' },
    { cause: 'Absence of segregation causing processing delays', confidence: 'Medium' },
  ],
  public: [
    { cause: 'Bureaucratic delays in file processing', confidence: 'Medium' },
    { cause: 'Inadequate staff for public service desk operations', confidence: 'Medium' },
    { cause: 'Lack of citizen-facing status tracking system', confidence: 'Low' },
  ],
};

const RECOMMENDED_ACTIONS = {
  water: [
    { action: 'Install additional booster pump and upgrade pipeline in affected ward', impact: 'Restore reliable water supply to 5000+ households', priority: 'Critical', dept: 'Water Supply Dept' },
    { action: 'Publish weekly water supply schedule via SMS and public notice', impact: 'Reduce complaint volume by 40% through expectations management', priority: 'High', dept: 'Water Supply Dept' },
    { action: 'Conduct pipeline audit and repair leakage hotspots', impact: 'Improve pressure and reduce water wastage', priority: 'Medium', dept: 'Water Supply Dept' },
  ],
  roads: [
    { action: 'Permanent road resurfacing with quality-tested material in affected stretch', impact: 'Eliminate recurring pothole complaints for 2+ years', priority: 'Critical', dept: 'Roads & Infrastructure' },
    { action: 'Install proper road-side drainage before resurfacing', impact: 'Prevent waterlogging damage that recreates potholes', priority: 'High', dept: 'Drainage & Sewerage' },
    { action: 'Third-party quality audit of road repair contracts', impact: 'Ensure construction meets specifications', priority: 'Medium', dept: 'Roads & Infrastructure' },
  ],
  drainage: [
    { action: 'Undertake comprehensive desilting before monsoon season', impact: 'Prevent monsoon flooding affecting 10000+ residents', priority: 'Critical', dept: 'Drainage & Sewerage' },
    { action: 'Expand drainage capacity in high-flood-risk wards', impact: 'Permanent solution to recurring overflow', priority: 'High', dept: 'Drainage & Sewerage' },
    { action: 'Establish monthly desilting maintenance schedule', impact: 'Prevent blockage recurrence', priority: 'Medium', dept: 'Drainage & Sewerage' },
  ],
  electricity: [
    { action: 'Replace aging transformer with higher-capacity unit', impact: 'Eliminate power cuts affecting 3000+ connections', priority: 'Critical', dept: 'Electricity Board' },
    { action: 'Scheduled maintenance and line inspection drive', impact: 'Prevent unexpected failures', priority: 'High', dept: 'Electricity Board' },
    { action: 'Audit and regularize unauthorized connections', impact: 'Stabilize voltage across the area', priority: 'Medium', dept: 'Electricity Board' },
  ],
  sanitation: [
    { action: 'Deploy additional garbage collection vehicles and crew', impact: 'Restore daily collection in affected wards', priority: 'High', dept: 'Sanitation & Health' },
    { action: 'Publish and enforce fixed collection schedule', impact: 'Reduce complaints by enabling resident accountability', priority: 'Medium', dept: 'Sanitation & Health' },
    { action: 'Launch waste segregation awareness campaign', impact: 'Improve processing efficiency over 6 months', priority: 'Low', dept: 'Sanitation & Health' },
  ],
  public: [
    { action: 'Digitize file tracking with citizen-facing status portal', impact: 'Reduce pending-file complaints by 60%', priority: 'Medium', dept: 'Public Services' },
    { action: 'Increase public service desk staffing during peak hours', impact: 'Reduce waiting times and processing delays', priority: 'Medium', dept: 'Public Services' },
  ],
};

export function getRootCauseAnalysis(cluster) {
  const cat = cluster.category;
  const causes = ROOT_CAUSES[cat] || [];
  const actions = RECOMMENDED_ACTIONS[cat] || [];
  const complaintIds = cluster.complaintIds;
  const relatedComplaints = COMPLAINTS.filter((c) => complaintIds.includes(c.id));

  return {
    problem: cluster.sampleDescription,
    evidence: [
      `${cluster.count} similar complaints reported from ${cluster.location}`,
      `Complaints span from ${cluster.firstReported} to ${cluster.lastReported}`,
      `Issues recur after previous resolutions — indicating temporary fixes`,
      `Complaint frequency: ${cluster.frequencyPerMonth} per month (increasing trend)`,
      `Similar complaint descriptions detected across ${relatedComplaints.length} reports`,
    ],
    rootCauses: causes,
    recommendedActions: actions,
    disclaimer:
      'These are evidence-supported hypotheses generated from complaint pattern analysis, not confirmed causes. Administrative field verification is required before implementation.',
  };
}

// Preventive actions
function generateActions() {
  const officers = [
    { name: 'Rajesh Sharma', role: 'Executive Engineer' },
    { name: 'Anita Verma', role: 'Sanitation Officer' },
    { name: 'Sunil Gupta', role: 'Asst. Municipal Commissioner' },
    { name: 'Priya Singh', role: 'Electrical Engineer' },
    { name: 'Mohan Khan', role: 'Field Supervisor' },
    { name: 'Unassigned', role: '' },
  ];
  const actionStatuses = ['Pending Review', 'Approved', 'In Progress', 'Completed', 'Rejected'];
  const recs = CLUSTERS.slice(0, 12).flatMap((cluster, idx) => {
    const analysis = getRootCauseAnalysis(cluster);
    return analysis.recommendedActions.slice(0, 1).map((rec, j) => {
      const statusIdx = (idx + j) % actionStatuses.length;
      const officer = officers[idx % officers.length];
      const due = dayOffset(-((idx * 5) % 30 + 5));
      return {
        id: `ACT-${200 + idx}${j}`,
        clusterId: cluster.id,
        cluster: cluster,
        action: rec.action,
        reason: analysis.rootCauses[0]?.cause || 'Recurring pattern detected',
        impact: rec.impact,
        dept: rec.dept,
        officer: officer.name,
        officerRole: officer.role,
        priority: rec.priority,
        dueDate: due,
        status: actionStatuses[statusIdx],
        notes: [],
        history: [
          { date: dayOffset(idx), action: 'Action recommended by intelligence system', by: 'System' },
        ],
      };
    });
  });
  return recs;
}

export const ACTIONS = generateActions();

// KPIs
export function getKPIs(dateRange = 30) {
  const total = COMPLAINTS.length;
  const repeats = COMPLAINTS.filter((c) => c.repeat === 'Repeat').length;
  const duplicates = COMPLAINTS.filter((c) => c.repeat === 'Duplicate').length;
  const resolved = COMPLAINTS.filter((c) => c.status === 'Resolved').length;
  const pendingActions = ACTIONS.filter((a) => a.status === 'Pending Review').length;
  const highRiskHotspots = WARDS.filter((w) => {
    const wardComplaints = COMPLAINTS.filter((c) => c.wardId === w.id);
    const wardRepeats = wardComplaints.filter((c) => c.repeat === 'Repeat').length;
    return wardRepeats > 5;
  }).length;

  return [
    {
      label: 'Total Complaints',
      value: total,
      change: +8.2,
      trend: 'up',
      spark: [34, 38, 35, 42, 40, 45, 48, 46, 52],
      color: 'navy',
    },
    {
      label: 'Repeat Complaints',
      value: repeats,
      sub: `${duplicates} duplicates`,
      change: +12.5,
      trend: 'up',
      trendBad: true,
      spark: [10, 12, 11, 14, 13, 16, 18, 17, 19],
      color: 'amber',
    },
    {
      label: 'High-Risk Hotspots',
      value: highRiskHotspots,
      change: -1,
      trend: 'down',
      spark: [4, 5, 4, 5, 5, 4, 3, 4, 3],
      color: 'red',
    },
    {
      label: 'Pending Preventive Actions',
      value: pendingActions,
      change: +3,
      trend: 'up',
      trendBad: true,
      spark: [2, 3, 2, 4, 3, 4, 5, 4, 6],
      color: 'teal',
    },
    {
      label: 'Resolution Rate',
      value: Math.round((resolved / total) * 100) + '%',
      change: +4.1,
      trend: 'up',
      spark: [55, 58, 56, 60, 62, 61, 64, 66, 68],
      color: 'teal',
    },
  ];
}

// Complaint volume trend (last 30 days, daily)
export function getComplaintVolumeTrend(granularity = 'daily') {
  if (granularity === 'monthly') {
    return [
      { name: 'Aug', new: 42, repeat: 12 },
      { name: 'Sep', new: 48, repeat: 15 },
      { name: 'Oct', new: 55, repeat: 18 },
      { name: 'Nov', new: 60, repeat: 22 },
    ];
  }
  if (granularity === 'weekly') {
    return [
      { name: 'W1', new: 12, repeat: 4 },
      { name: 'W2', new: 14, repeat: 5 },
      { name: 'W3', new: 11, repeat: 6 },
      { name: 'W4', new: 16, repeat: 7 },
    ];
  }
  // daily — 14 points
  const data = [];
  for (let i = 13; i >= 0; i--) {
    seed = 100 + i;
    const n = Math.floor(rand() * 6) + 4;
    const r = Math.floor(rand() * 3) + 1;
    data.push({ name: dayOffset(i).slice(5), new: n, repeat: r });
  }
  return data;
}

// Category distribution
export function getCategoryDistribution() {
  return CATEGORIES.map((cat) => ({
    name: cat.name,
    value: COMPLAINTS.filter((c) => c.category === cat.id).length,
    color: cat.color,
  })).filter((d) => d.value > 0);
}

// Department performance
export function getDepartmentPerformance() {
  return DEPARTMENTS.map((dept) => {
    const deptComplaints = COMPLAINTS.filter((c) => c.deptId === dept.id);
    const repeats = deptComplaints.filter((c) => c.repeat === 'Repeat').length;
    const pendingActions = ACTIONS.filter(
      (a) => a.dept === dept.name && a.status !== 'Completed' && a.status !== 'Rejected'
    ).length;
    return {
      name: dept.short,
      fullName: dept.name,
      complaints: deptComplaints.length,
      repeatRate: deptComplaints.length ? Math.round((repeats / deptComplaints.length) * 100) : 0,
      pendingActions,
    };
  });
}

// Emerging issues
export function getEmergingIssues() {
  const issues = [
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
    {
      id: 'E4',
      text: 'Electricity complaints are increasing in Ward 21, indicating infrastructure strain',
      severity: 'Medium',
      location: 'Ward 21, West Zone',
      count: 5,
      period: 'Last 14 days',
      category: 'electricity',
    },
    {
      id: 'E5',
      text: 'Garbage collection complaints rising across multiple wards simultaneously',
      severity: 'Medium',
      location: 'Ward 17, East Zone',
      count: 4,
      period: 'Last 7 days',
      category: 'sanitation',
    },
  ];
  return issues;
}

// Ward hotspot data
export function getWardHotspots(timeFilter = 30) {
  return WARDS.map((ward) => {
    const wardComplaints = COMPLAINTS.filter((c) => c.wardId === ward.id);
    const repeats = wardComplaints.filter((c) => c.repeat === 'Repeat').length;
    const trend = Array.from({ length: 6 }, (_, i) => {
      seed = 200 + ward.id.charCodeAt(1) + i;
      return Math.floor(rand() * 8) + 2;
    });
    const topCats = CATEGORIES.map((cat) => ({
      name: cat.name,
      count: wardComplaints.filter((c) => c.category === cat.id).length,
      color: cat.color,
    }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    const severity = repeats > 6 ? 'Critical' : repeats > 4 ? 'High' : repeats > 2 ? 'Medium' : 'Low';

    return {
      ...ward,
      total: wardComplaints.length,
      repeats,
      trend,
      topCategories: topCats,
      severity,
      clusters: CLUSTERS.filter((cl) => cl.wardId === ward.id),
    };
  });
}

// Repeat frequency chart data for a cluster
export function getClusterFrequencyData(cluster) {
  const dates = cluster.dates.sort();
  const months = {};
  dates.forEach((d) => {
    const m = d.slice(0, 7);
    months[m] = (months[m] || 0) + 1;
  });
  return Object.entries(months).map(([name, count]) => ({ name: name.slice(5), count }));
}

// Notifications
export const NOTIFICATIONS = [
  { id: 1, text: 'New repeat complaint cluster detected in Ward 12', time: '5 min ago', type: 'critical' },
  { id: 2, text: 'Preventive action ACT-2030 approved by Commissioner', time: '1 hour ago', type: 'success' },
  { id: 3, text: 'Water supply complaints rising in Ward 12', time: '3 hours ago', type: 'warning' },
  { id: 4, text: '12 new complaints imported from CSV file', time: 'Yesterday', type: 'info' },
  { id: 5, text: 'Root-cause analysis updated for drainage cluster C3', time: '2 days ago', type: 'info' },
];

// Sample CSV for download
export const SAMPLE_CSV = `id,description,category,ward,department,date,status,priority
GRV-2001,Paani nahi aa raha 3 din se,water,Ward 12,Water Supply Dept,2026-11-28,Pending Review,High
GRV-2002,Road pothole near bus stop,roads,Ward 5,Roads & Infrastructure,2026-11-27,Under Investigation,Medium
GRV-2003,Drainage overflow in street,drainage,Ward 8,Drainage & Sewerage,2026-11-26,In Progress,Critical
GRV-2004,Street light not working,electricity,Ward 21,Electricity Board,2026-11-25,Pending Review,Low
GRV-2005,Garbage collection not done,sanitation,Ward 17,Sanitation & Health,2026-11-24,Resolved,Medium
GRV-2006,Birth certificate pending 3 weeks,public,Ward 8,Public Services,2026-11-23,Escalated,High
GRV-2007,Low voltage issue in area,electricity,Ward 21,Electricity Board,2026-11-22,Under Investigation,Medium
GRV-2008,Sewer line blocked,drainage,Ward 12,Drainage & Sewerage,2026-11-21,Pending Review,Critical`;

export const SAMPLE_CSV_PREVIEW = SAMPLE_CSV.split('\n').slice(1).map((row, i) => {
  const cols = row.split(',');
  return {
    id: cols[0],
    description: cols[1],
    category: cols[2],
    ward: cols[3],
    department: cols[4],
    date: cols[5],
    status: cols[6],
    priority: cols[7],
    _row: i + 1,
  };
});
