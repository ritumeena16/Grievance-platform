import fs from 'node:fs';
import {
  WARDS,
  STATUSES,
  PRIORITIES,
  COMPLAINT_DESCRIPTIONS,
  DEPT_BY_ID,
  CATEGORY_BY_ID,
  ROOT_CAUSES,
  RECOMMENDED_ACTIONS,
  OFFICERS,
  ACTION_STATUSES,
} from './referenceData.ts';

export interface ComplaintRecord {
  id: string;
  description: string;
  lang: string;
  category: string;
  categoryName: string;
  deptId: string;
  deptName: string;
  ward: string;
  wardId: string;
  location: string;
  date: string;
  status: string;
  priority: string;
  repeat: string;
  clusterId: string | null;
  reporter: string;
  assignedOfficer: string;
}

export interface ComplaintHistoryEntry {
  action: string;
  by: string;
  date: string;
}

export interface ClusterRecord {
  id: string;
  category: string;
  categoryName: string;
  deptId: string;
  deptName: string;
  ward: string;
  wardId: string;
  location: string;
  type: string;
  sampleDescription: string;
  firstReported: string;
  lastReported: string;
  count: number;
  severity: string;
  frequency: string;
  frequencyPerMonth: number;
  complaintIds: string[];
}

export interface ActionNote {
  text: string;
  by: string;
  date: string;
}

export interface ActionHistoryEntry {
  action: string;
  by: string;
  date: string;
}

export interface PreventiveActionRecord {
  id: string;
  clusterId: string;
  action: string;
  reason: string;
  impact: string;
  dept: string;
  officer: string;
  officerRole: string;
  priority: string;
  dueDate: string;
  status: string;
  notes: ActionNote[];
  history: ActionHistoryEntry[];
}

export interface UserProfile {
  email: string;
  name: string;
  designation: string;
  department: string;
}

export interface NotificationPrefs {
  critical: boolean;
  warning: boolean;
  success: boolean;
  info: boolean;
}

export const BASE_DATE_STR = '2026-11-30';

export function dayOffset(daysAgo: number): string {
  const d = new Date(`${BASE_DATE_STR}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`).getTime();
  const db = new Date(`${b}T00:00:00Z`).getTime();
  return Math.round((db - da) / 86400000);
}

// Deterministic PRNG for stable sample data across restarts
function createRng(initialSeed: number) {
  let s = initialSeed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const STORE_FILE = '/tmp/grievance-store.json';

class InMemoryStore {
  complaints: ComplaintRecord[] = [];
  complaintHistory = new Map<string, ComplaintHistoryEntry[]>();
  clusters: ClusterRecord[] = [];
  actions: PreventiveActionRecord[] = [];
  sessions = new Map<string, UserProfile>();
  userProfiles = new Map<string, UserProfile>();
  notificationPrefs = new Map<string, NotificationPrefs>();

  constructor() {
    this.seed();
    this.loadPersisted();
  }

  private loadPersisted() {
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const data = JSON.parse(raw);

      if (Array.isArray(data.importedComplaints)) {
        const existingIds = new Set(this.complaints.map((c) => c.id));
        for (const c of data.importedComplaints) {
          if (c?.id && !existingIds.has(c.id)) {
            this.complaints.push(c);
            existingIds.add(c.id);
          }
        }
      }
      if (data.complaintHistory && typeof data.complaintHistory === 'object') {
        for (const [id, hist] of Object.entries(data.complaintHistory)) {
          if (Array.isArray(hist)) {
            this.complaintHistory.set(id, hist as ComplaintHistoryEntry[]);
          }
        }
      }
      if (Array.isArray(data.actions) && data.actions.length > 0) {
        this.actions = data.actions;
      }
      if (data.sessions && typeof data.sessions === 'object') {
        for (const [token, profile] of Object.entries(data.sessions)) {
          if (profile && typeof profile === 'object') {
            this.sessions.set(token, profile as UserProfile);
          }
        }
      }
      if (data.userProfiles && typeof data.userProfiles === 'object') {
        for (const [email, profile] of Object.entries(data.userProfiles)) {
          if (profile && typeof profile === 'object') {
            this.userProfiles.set(email, profile as UserProfile);
          }
        }
      }
      if (data.notificationPrefs && typeof data.notificationPrefs === 'object') {
        for (const [email, prefs] of Object.entries(data.notificationPrefs)) {
          if (prefs && typeof prefs === 'object') {
            this.notificationPrefs.set(email, prefs as NotificationPrefs);
          }
        }
      }
    } catch (err) {
      console.warn('Could not load persisted store:', err);
    }
  }

  save() {
    try {
      const importedComplaints = this.complaints.filter(
        (c) => c.reporter === 'CSV Import',
      );
      const importedHistory: Record<string, ComplaintHistoryEntry[]> = {};
      for (const c of importedComplaints) {
        const hist = this.complaintHistory.get(c.id);
        if (hist) importedHistory[c.id] = hist;
      }

      const payload = {
        actions: this.actions,
        sessions: Object.fromEntries(this.sessions.entries()),
        userProfiles: Object.fromEntries(this.userProfiles.entries()),
        notificationPrefs: Object.fromEntries(this.notificationPrefs.entries()),
        importedComplaints,
        complaintHistory: importedHistory,
      };
      fs.writeFileSync(STORE_FILE, JSON.stringify(payload), 'utf-8');
    } catch (err) {
      console.warn('Could not persist store:', err);
    }
  }

  private seed() {
    const rand = createRng(42);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
    const categoryKeys = Object.keys(COMPLAINT_DESCRIPTIONS);
    const officersShort = ['R. Sharma', 'A. Verma', 'S. Gupta', 'P. Singh', 'M. Khan'];

    for (let i = 0; i < 120; i++) {
      const catKey = categoryKeys[i % categoryKeys.length];
      const desc = pick(COMPLAINT_DESCRIPTIONS[catKey]);
      const ward = WARDS[i % WARDS.length];
      const status = pick(STATUSES);
      const priority = pick(PRIORITIES);
      const daysAgo = Math.floor(rand() * 90);
      const officer = officersShort[i % officersShort.length];
      const complaintId = `GRV-${1000 + i}`;
      const complaintDate = dayOffset(daysAgo);
      const catInfo = CATEGORY_BY_ID[catKey];
      const deptInfo = DEPT_BY_ID[catInfo.dept_id];

      this.complaints.push({
        id: complaintId,
        description: desc.text,
        lang: desc.lang,
        category: catKey,
        categoryName: catInfo.name,
        deptId: catInfo.dept_id,
        deptName: deptInfo.name,
        ward: ward.name,
        wardId: ward.id,
        location: `${ward.name}, ${ward.zone} Zone`,
        date: complaintDate,
        status,
        priority,
        repeat: 'New',
        clusterId: null,
        reporter: `Resident #${100 + i}`,
        assignedOfficer: officer,
      });

      const history: ComplaintHistoryEntry[] = [
        { date: complaintDate, action: 'Complaint registered', by: 'System' },
      ];
      if (status !== 'Pending Review') {
        history.push({
          date: dayOffset(Math.max(0, daysAgo - 2)),
          action: 'Forwarded to department',
          by: 'Admin Office',
        });
      }
      if (status === 'In Progress' || status === 'Resolved') {
        history.push({
          date: dayOffset(Math.max(0, daysAgo - 5)),
          action: 'Investigation started',
          by: officer,
        });
      }
      if (status === 'Resolved') {
        history.push({
          date: dayOffset(Math.max(0, daysAgo - 8)),
          action: 'Marked as resolved',
          by: 'Field Officer',
        });
      }
      this.complaintHistory.set(complaintId, history);
    }

    this.detectClusters();
    this.generatePreventiveActions();
  }

  detectClusters() {
    const groups = new Map<string, ComplaintRecord[]>();
    for (const c of this.complaints) {
      const key = `${c.category}::${c.wardId}`;
      const arr = groups.get(key) || [];
      arr.push(c);
      groups.set(key, arr);
    }

    const clusterMap = new Map<
      string,
      {
        id: string;
        category: string;
        categoryName: string;
        deptId: string;
        deptName: string;
        ward: string;
        wardId: string;
        location: string;
        type: string;
        sampleDescription: string;
        complaintIds: string[];
        dates: string[];
      }
    >();

    let clusterCounter = 0;

    for (const group of groups.values()) {
      group.sort((a, b) => a.date.localeCompare(b.date));
      let currentCluster: string | null = null;

      for (let idx = 0; idx < group.length; idx++) {
        const c = group[idx];
        let repeatType = 'New';
        let newClusterId: string | null = null;

        if (idx > 0) {
          const prev = group[idx - 1];
          const gapDays = daysBetween(prev.date, c.date);

          if (gapDays <= 7) {
            repeatType = 'Duplicate';
            newClusterId = currentCluster;
          } else if (prev.status === 'Resolved' && gapDays > 7) {
            repeatType = 'Repeat';
            newClusterId = currentCluster;
          }
        }

        if ((repeatType === 'Duplicate' || repeatType === 'Repeat') && newClusterId === null) {
          clusterCounter += 1;
          newClusterId = `C${clusterCounter}`;
          currentCluster = newClusterId;
        } else if (repeatType === 'New') {
          currentCluster = null;
        }

        if (newClusterId) {
          c.repeat = repeatType;
          c.clusterId = newClusterId;

          let entry = clusterMap.get(newClusterId);
          if (!entry) {
            const catInfo = CATEGORY_BY_ID[c.category];
            const deptInfo = DEPT_BY_ID[catInfo.dept_id];
            entry = {
              id: newClusterId,
              category: c.category,
              categoryName: catInfo.name,
              deptId: catInfo.dept_id,
              deptName: deptInfo.name,
              ward: c.ward,
              wardId: c.wardId,
              location: c.location,
              type: repeatType,
              sampleDescription: c.description,
              complaintIds: [],
              dates: [],
            };
            clusterMap.set(newClusterId, entry);
          }
          entry.complaintIds.push(c.id);
          entry.dates.push(c.date);
        }
      }
    }

    const built: ClusterRecord[] = [];
    for (const cl of clusterMap.values()) {
      if (cl.complaintIds.length < 2) continue;
      const datesSorted = [...cl.dates].sort();
      const first = datesSorted[0];
      const last = datesSorted[datesSorted.length - 1];
      const count = cl.complaintIds.length;
      const severity = count > 4 ? 'Critical' : count > 2 ? 'High' : 'Medium';
      const frequency = count > 4 ? 'Very High' : count > 2 ? 'High' : 'Medium';
      const spanDays = Math.max(1, daysBetween(first, last));
      const freqPerMonth = Number((count / (spanDays / 30)).toFixed(1));

      built.push({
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
        firstReported: first,
        lastReported: last,
        count,
        severity,
        frequency,
        frequencyPerMonth: freqPerMonth,
        complaintIds: cl.complaintIds,
      });
    }

    built.sort((a, b) => b.count - a.count);
    this.clusters = built;
  }

  generatePreventiveActions() {
    const topClusters = [...this.clusters].sort((a, b) => b.count - a.count).slice(0, 12);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);

    this.actions = topClusters
      .map((cl, idx) => {
        const recs = RECOMMENDED_ACTIONS[cl.category] || [];
        if (recs.length === 0) return null;
        const rec = recs[0];
        const officer = OFFICERS[idx % OFFICERS.length];
        const status = ACTION_STATUSES[idx % ACTION_STATUSES.length];
        const dueDate = dayOffset(-((idx * 5) % 30 + 5));
        const actionId = `ACT-${200 + idx}0`;
        const reason = ROOT_CAUSES[cl.category]?.[0]?.cause || 'Recurring pattern detected';

        return {
          id: actionId,
          clusterId: cl.id,
          action: rec.action,
          reason,
          impact: rec.impact,
          dept: rec.dept,
          officer: officer.name,
          officerRole: officer.role,
          priority: rec.priority,
          dueDate,
          status,
          notes: [],
          history: [
            {
              action: 'Action recommended by intelligence system',
              by: 'System',
              date: nowStr,
            },
          ],
        };
      })
      .filter((a): a is PreventiveActionRecord => a !== null);
  }
}

export const store = new InMemoryStore();
