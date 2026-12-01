import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  ACTION_STATUSES,
  DEPARTMENTS,
  STATUSES,
} from './referenceData.ts';
import { store } from './store.ts';
import {
  DateWindow,
  getCategoryDistribution,
  getClustersInWindow,
  getComplaintVolumeTrend,
  getComplaintsInWindow,
  getDepartmentPerformance,
  getEmergingIssues,
  getWardHotspots,
} from './analysis.ts';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiKeyStat {
  label: string;
  value: string;
}

export interface AiAssistantReply {
  answer: string;
  keyStats: AiKeyStat[];
  recommendations: string[];
  dataNotice: string;
  scopeLabel: string;
  generatedAt: string;
}

function readKeyFromEnvFile(fileName: string): string {
  try {
    const filePath = path.resolve(process.cwd(), fileName);
    if (!fs.existsSync(filePath)) return '';
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const match = line.match(/^(?:export\s+)?GEMINI_API_KEY\s*=\s*(.*)$/);
      if (!match) continue;
      let val = match[1].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (val.trim()) return val.trim();
    }
  } catch {
    // ignore unreadable env files
  }
  return '';
}

function getAiClient(): GoogleGenAI | null {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    readKeyFromEnvFile('.env.local') ||
    readKeyFromEnvFile('.env');
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function summarizeComplaints(complaints: typeof store.complaints) {
  const total = complaints.length;
  const resolved = complaints.filter((c) => c.status === 'Resolved').length;
  const pending = total - resolved;
  const byStatus: Record<string, number> = {};
  for (const s of STATUSES) {
    byStatus[s] = complaints.filter((c) => c.status === s).length;
  }
  const repeats = complaints.filter((c) => c.repeat === 'Repeat').length;
  const duplicates = complaints.filter((c) => c.repeat === 'Duplicate').length;
  const newCount = complaints.filter((c) => c.repeat === 'New').length;

  return {
    total,
    resolved,
    pending,
    resolutionRatePercent: total > 0 ? Math.round((resolved / total) * 100) : 0,
    byStatus,
    byRepeatType: {
      New: newCount,
      Repeat: repeats,
      Duplicate: duplicates,
    },
  };
}

function findReferencedRecords(
  queryText: string,
  history: ChatHistoryTurn[],
) {
  const combined = [queryText, ...history.slice(-4).map((h) => h.content)]
    .join(' ')
    .toLowerCase();

  const idMatches = new Set(
    (combined.match(/\bgrv-\d+\b/gi) || []).map((m) => m.toUpperCase()),
  );
  const clusterMatches = new Set(
    (combined.match(/\bc\d+\b/gi) || []).map((m) => m.toUpperCase()),
  );

  const matchedComplaints = store.complaints
    .filter((c) => {
      if (idMatches.has(c.id.toUpperCase())) return true;
      if (c.clusterId && clusterMatches.has(c.clusterId.toUpperCase())) return true;
      return false;
    })
    .slice(0, 10)
    .map((c) => ({
      id: c.id,
      date: c.date,
      category: c.categoryName,
      department: c.deptName,
      ward: c.ward,
      location: c.location,
      status: c.status,
      priority: c.priority,
      repeat: c.repeat,
      clusterId: c.clusterId,
      officer: c.assignedOfficer,
      description: c.description,
    }));

  return matchedComplaints;
}

function buildGrievanceSnapshot(
  dateWindow: DateWindow | null,
  message: string,
  history: ChatHistoryTurn[],
) {
  const scopedComplaints = getComplaintsInWindow(dateWindow);
  const allTimeComplaints = store.complaints;

  const deptDetailed = (list: typeof store.complaints) =>
    DEPARTMENTS.map((d) => {
      const items = list.filter((c) => c.deptId === d.id);
      const resolved = items.filter((c) => c.status === 'Resolved').length;
      const pending = items.length - resolved;
      const repeats = items.filter((c) => c.repeat === 'Repeat').length;
      const perf = getDepartmentPerformance(list).find((p) => p.fullName === d.name);
      return {
        department: d.name,
        totalComplaints: items.length,
        resolved,
        pending,
        repeats,
        repeatRatePercent: perf?.repeatRate ?? 0,
        pendingPreventiveActions: perf?.pendingActions ?? 0,
      };
    });

  const actionStatusCounts: Record<string, number> = {};
  for (const st of ACTION_STATUSES) {
    actionStatusCounts[st] = store.actions.filter((a) => a.status === st).length;
  }

  const topClusters = getClustersInWindow(dateWindow)
    .slice(0, 8)
    .map((cl) => ({
      id: cl.id,
      category: cl.categoryName,
      department: cl.deptName,
      location: cl.location,
      type: cl.type,
      count: cl.count,
      severity: cl.severity,
      frequencyPerMonth: cl.frequencyPerMonth,
      firstReported: cl.firstReported,
      lastReported: cl.lastReported,
      sampleDescription: cl.sampleDescription,
    }));

  const wardsInScope = getWardHotspots(dateWindow).map((w) => ({
    ward: w.name,
    zone: w.zone,
    population: w.pop,
    total: w.total,
    resolved: w.resolved,
    pending: w.pending,
    repeats: w.repeats,
    densityPer10k: w.densityPer10k,
    densityLevel: w.densityLevel,
    severity: w.severity,
    topCategories: w.topCategories.map((c) => ({ name: c.name, count: c.count })),
    activeClusterCount: w.clusters.length,
  }));

  const wardsAllTime = getWardHotspots(null).map((w) => ({
    ward: w.name,
    zone: w.zone,
    total: w.total,
    resolved: w.resolved,
    pending: w.pending,
    repeats: w.repeats,
    densityLevel: w.densityLevel,
    severity: w.severity,
  }));

  return {
    activeScope: dateWindow
      ? { label: dateWindow.label, startDate: dateWindow.startDate, endDate: dateWindow.endDate }
      : { label: 'All records', startDate: null, endDate: null },
    scopedSummary: summarizeComplaints(scopedComplaints),
    allTimeSummary: summarizeComplaints(allTimeComplaints),
    wardsInActiveScope: wardsInScope,
    wardsAllTime,
    departmentsInActiveScope: deptDetailed(scopedComplaints),
    departmentsAllTime: deptDetailed(allTimeComplaints),
    categoriesInActiveScope: getCategoryDistribution(scopedComplaints).map((c) => ({
      category: c.name,
      count: c.value,
    })),
    emergingIssuesInActiveScope: getEmergingIssues(scopedComplaints, dateWindow),
    monthlyTrendAllTime: getComplaintVolumeTrend('monthly', allTimeComplaints),
    weeklyTrendInActiveScope: getComplaintVolumeTrend('weekly', scopedComplaints),
    topClustersInActiveScope: topClusters,
    preventiveActionsSummary: {
      totalActions: store.actions.length,
      byStatus: actionStatusCounts,
      topActions: store.actions.slice(0, 8).map((a) => ({
        id: a.id,
        action: a.action,
        department: a.dept,
        status: a.status,
        priority: a.priority,
        officer: a.officer,
        dueDate: a.dueDate,
        clusterId: a.clusterId,
      })),
    },
    referencedRecords: findReferencedRecords(message, history),
    dataAvailability: {
      available: [
        'Individual complaints (ID, description, category, department, ward, zone, date, status, priority, repeat/duplicate type, clusterId, assignedOfficer)',
        'Ward & zone density metrics, population, weekly/monthly volume trends, repeat clusters, emerging issues, and preventive actions',
      ],
      unavailable: [
        'Financial budgets, repair cost estimates, or department expenditure',
        'Citizen satisfaction ratings or feedback scores',
        'Individual complaint resolution turnaround timestamps in hours',
        'Street-level GIS parcel boundaries (ward polygons are representative municipal zone areas)',
      ],
    },
  };
}

function isRetryableError(err: unknown): boolean {
  const status = (err as { status?: number; code?: number })?.status;
  if (status === 429 || (typeof status === 'number' && status >= 500)) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('econnreset')
  );
}

function normalizeGeminiError(err: unknown): { status: number; message: string } {
  const rawStatus = (err as { status?: number })?.status;
  const rawMsg = err instanceof Error ? err.message : String(err || 'Unknown AI error');
  const lower = rawMsg.toLowerCase();
  console.error('[AI] Gemini API request failed:', rawStatus ?? 'unknown', rawMsg);

  if (rawStatus === 403 || lower.includes('permission_denied') || lower.includes('api_key_invalid') || (rawStatus === 400 && lower.includes('api key'))) {
    return {
      status: 400,
      message: 'Gemini API authentication failed. Please check the GEMINI_API_KEY configured in Settings > Secrets.',
    };
  }
  if (rawStatus === 429 || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (rawStatus === 404 || lower.includes('not_found')) {
    return {
      status: 500,
      message: 'Configured Gemini model was not found. Please verify model configuration.',
    };
  }
  return {
    status: 500,
    message: 'The AI assistant encountered an upstream service error. Please try again.',
  };
}

export class AiServiceError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function generateGrievanceAssistantReply(params: {
  message: string;
  history: ChatHistoryTurn[];
  dateWindow: DateWindow | null;
  userName: string;
  userRole: string;
}): Promise<AiAssistantReply> {
  const ai = getAiClient();
  if (!ai) {
    console.error('[AI] GEMINI_API_KEY is not configured in the server environment.');
    throw new AiServiceError(
      500,
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets and restart or republish the app.',
    );
  }

  const snapshot = buildGrievanceSnapshot(
    params.dateWindow,
    params.message,
    params.history,
  );

  const systemInstruction = [
    'You are the Grievance Intelligence Assistant for a municipal administration analytics platform.',
    `You are assisting ${params.userName} (${params.userRole}).`,
    'Answer natural-language questions about citizen complaints, most affected wards and zones, pending and resolved complaints, repeat complaints, department performance, complaint trends, high-risk areas, and preventive actions.',
    'STRICT GROUNDING RULES:',
    '1. Use ONLY the live database snapshot provided below. Never invent, estimate, or hallucinate numbers, ward names, complaint IDs, or trends.',
    '2. Clearly state which scope (active date filter vs. all-time records) your numbers come from.',
    '3. Note that "pending complaints" refers to all non-resolved complaints (Pending Review + Under Investigation + In Progress + Escalated), and also share the exact breakdown when helpful.',
    '4. If the user asks for metrics or fields listed under dataAvailability.unavailable (or anything absent from the snapshot), explicitly state that the data is unavailable in the database inside both answer and dataNotice.',
    '5. Keep answers concise, structured, and executive-ready. Provide up to 4 keyStats and up to 3 data-backed recommendations when relevant.',
    '',
    'LIVE DATABASE SNAPSHOT (JSON):',
    JSON.stringify(snapshot),
  ].join('\n');

  const normalizedTurns: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const turn of params.history.slice(-12)) {
    const role: 'user' | 'model' = turn.role === 'assistant' ? 'model' : 'user';
    if (normalizedTurns.length === 0 && role === 'model') continue;
    const prev = normalizedTurns[normalizedTurns.length - 1];
    if (prev && prev.role === role) {
      prev.parts.push({ text: turn.content });
    } else {
      normalizedTurns.push({ role, parts: [{ text: turn.content }] });
    }
  }
  const lastTurn = normalizedTurns[normalizedTurns.length - 1];
  if (lastTurn && lastTurn.role === 'user') {
    lastTurn.parts.push({ text: params.message });
  } else {
    normalizedTurns.push({ role: 'user', parts: [{ text: params.message }] });
  }
  const contents = normalizedTurns;

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: {
                type: Type.STRING,
                description: 'Concise, natural-language answer citing only verified numbers from the live database snapshot.',
              },
              keyStats: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ['label', 'value'],
                },
                description: 'Up to 4 key numeric or factual metrics directly supporting the answer.',
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 actionable administrative recommendations backed by database clusters, wards, or preventive actions.',
              },
              dataNotice: {
                type: Type.STRING,
                description: 'Clear note identifying any requested data that is unavailable in the database; otherwise an empty string.',
              },
            },
            required: ['answer', 'keyStats', 'recommendations', 'dataNotice'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response from Gemini API');
      }

      let parsed: Partial<AiAssistantReply>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          answer: rawText,
          keyStats: [],
          recommendations: [],
          dataNotice: '',
        };
      }

      return {
        answer: typeof parsed.answer === 'string' && parsed.answer.trim()
          ? parsed.answer.trim()
          : 'Unable to summarize the requested records.',
        keyStats: Array.isArray(parsed.keyStats)
          ? parsed.keyStats
              .filter(
                (s): s is AiKeyStat =>
                  !!s &&
                  typeof s.label === 'string' &&
                  typeof s.value === 'string',
              )
              .slice(0, 4)
          : [],
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations
              .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
              .slice(0, 3)
          : [],
        dataNotice: typeof parsed.dataNotice === 'string' ? parsed.dataNotice.trim() : '',
        scopeLabel: snapshot.activeScope.label,
        generatedAt: new Date().toISOString(),
      };
    } catch (err) {
      lastErr = err;
      if (attempt < 2 && isRetryableError(err)) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      break;
    }
  }

  const mapped = normalizeGeminiError(lastErr);
  throw new AiServiceError(mapped.status, mapped.message);
}
