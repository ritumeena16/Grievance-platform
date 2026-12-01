export interface Department {
  id: string;
  name: string;
  short: string;
}

export interface Category {
  id: string;
  name: string;
  dept_id: string;
  color: string;
}

export interface Ward {
  id: string;
  name: string;
  population: number;
  zone: string;
  lat: number;
  lng: number;
  boundary: [number, number][];
}

export interface DescriptionSample {
  text: string;
  lang: string;
}

export interface RootCauseHypothesis {
  cause: string;
  confidence: string;
}

export interface RecommendedActionTemplate {
  action: string;
  impact: string;
  priority: string;
  dept: string;
}

export interface Officer {
  name: string;
  role: string;
}

export const DEPARTMENTS: Department[] = [
  { id: 'water', name: 'Water Supply Dept', short: 'Water' },
  { id: 'roads', name: 'Roads & Infrastructure', short: 'Roads' },
  { id: 'drainage', name: 'Drainage & Sewerage', short: 'Drainage' },
  { id: 'electricity', name: 'Electricity Board', short: 'Power' },
  { id: 'sanitation', name: 'Sanitation & Health', short: 'Sanitation' },
  { id: 'public', name: 'Public Services', short: 'Public' },
];

export const CATEGORIES: Category[] = [
  { id: 'water', name: 'Water Supply', dept_id: 'water', color: '#2cc5a0' },
  { id: 'roads', name: 'Roads & Infrastructure', dept_id: 'roads', color: '#3b66a5' },
  { id: 'drainage', name: 'Drainage', dept_id: 'drainage', color: '#5b85bd' },
  { id: 'electricity', name: 'Electricity', dept_id: 'electricity', color: '#f98c06' },
  { id: 'sanitation', name: 'Sanitation', dept_id: 'sanitation', color: '#8eaed4' },
  { id: 'public', name: 'Public Services', dept_id: 'public', color: '#243f6d' },
];

export const WARDS: Ward[] = [
  {
    id: 'w5',
    name: 'Ward 5',
    population: 42000,
    zone: 'North',
    lat: 28.685,
    lng: 77.215,
    boundary: [
      [28.720, 77.170],
      [28.720, 77.260],
      [28.650, 77.242],
      [28.650, 77.188],
    ],
  },
  {
    id: 'w8',
    name: 'Ward 8',
    population: 38000,
    zone: 'Central',
    lat: 28.625,
    lng: 77.215,
    boundary: [
      [28.645, 77.190],
      [28.645, 77.240],
      [28.605, 77.240],
      [28.605, 77.190],
    ],
  },
  {
    id: 'w12',
    name: 'Ward 12',
    population: 51000,
    zone: 'South',
    lat: 28.560,
    lng: 77.215,
    boundary: [
      [28.600, 77.188],
      [28.600, 77.242],
      [28.525, 77.260],
      [28.525, 77.170],
    ],
  },
  {
    id: 'w17',
    name: 'Ward 17',
    population: 29000,
    zone: 'East',
    lat: 28.625,
    lng: 77.295,
    boundary: [
      [28.648, 77.245],
      [28.705, 77.345],
      [28.540, 77.345],
      [28.602, 77.245],
    ],
  },
  {
    id: 'w21',
    name: 'Ward 21',
    population: 47000,
    zone: 'West',
    lat: 28.625,
    lng: 77.135,
    boundary: [
      [28.705, 77.085],
      [28.648, 77.185],
      [28.602, 77.185],
      [28.540, 77.085],
    ],
  },
];

export const STATUSES = [
  'Pending Review',
  'Under Investigation',
  'In Progress',
  'Resolved',
  'Escalated',
];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export const DEPT_BY_ID: Record<string, Department> = Object.fromEntries(
  DEPARTMENTS.map((d) => [d.id, d]),
);
export const CATEGORY_BY_ID: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
);
export const WARD_BY_ID: Record<string, Ward> = Object.fromEntries(
  WARDS.map((w) => [w.id, w]),
);
export const WARD_BY_NAME: Record<string, Ward> = Object.fromEntries(
  WARDS.map((w) => [w.name, w]),
);

export const COMPLAINT_DESCRIPTIONS: Record<string, DescriptionSample[]> = {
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

export const ROOT_CAUSES: Record<string, RootCauseHypothesis[]> = {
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

export const RECOMMENDED_ACTIONS: Record<string, RecommendedActionTemplate[]> = {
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

export const OFFICERS: Officer[] = [
  { name: 'Rajesh Sharma', role: 'Executive Engineer' },
  { name: 'Anita Verma', role: 'Sanitation Officer' },
  { name: 'Sunil Gupta', role: 'Asst. Municipal Commissioner' },
  { name: 'Priya Singh', role: 'Electrical Engineer' },
  { name: 'Mohan Khan', role: 'Field Supervisor' },
];

export const ACTION_STATUSES = [
  'Pending Review',
  'Approved',
  'In Progress',
  'Completed',
  'Rejected',
];
