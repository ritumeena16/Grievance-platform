/**
 * API service layer — a single reusable fetch wrapper used by every page.
 *
 * All backend calls go through `request()`, which handles:
 *  - base URL configuration
 *  - JSON / text parsing
 *  - auth header injection
 *  - error normalisation
 *
 * Pages should never call fetch() directly.  Use the `api` object.
 */

const API_BASE =
  import.meta.env.VITE_API_BASE || 'http://localhost:5000/api';

// ---- token helpers (stored in localStorage so it survives reloads) --------

const TOKEN_KEY = 'grievance_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// ---- core request function ------------------------------------------------

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const token = getToken();

  const headers = {
    ...(options.body instanceof FormData
      ? {}
      : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(url, { ...options, headers });
  } catch (networkErr) {
    throw new Error(
      'Cannot reach the server. Make sure the Flask backend is running on port 5000.',
    );
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body.error) message = body.error;
    } catch {
      // response had no JSON body — keep the generic message
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  // Non-JSON (e.g. CSV download) — return the Response so callers can
  // call .text() or .blob() on it.
  return res;
}

// ---- public API -----------------------------------------------------------

export const api = {
  // -- Auth ---------------------------------------------------------------
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => request('/auth/me'),
  updateProfile: (data) =>
    request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getNotifPrefs: () => request('/auth/notifications'),
  saveNotifPrefs: (prefs) =>
    request('/auth/notifications', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // -- Reference data -----------------------------------------------------
  getReference: () => request('/reference'),

  // -- Dashboard ----------------------------------------------------------
  getDashboard: (granularity = 'daily') =>
    request(`/dashboard?granularity=${encodeURIComponent(granularity)}`),

  // -- Complaints ---------------------------------------------------------
  getComplaints: (params = {}) => {
    const qs = buildQuery(params);
    return request(`/complaints${qs}`);
  },
  getComplaint: (id) => request(`/complaints/${encodeURIComponent(id)}`),

  // -- Clusters -----------------------------------------------------------
  getClusters: () => request('/clusters'),
  getCluster: (id) => request(`/clusters/${encodeURIComponent(id)}`),
  getRootCause: (id) =>
    request(`/clusters/${encodeURIComponent(id)}/root-cause`),

  // -- Hotspots & trends --------------------------------------------------
  getHotspots: (days = 30) =>
    request(`/hotspots?days=${encodeURIComponent(days)}`),
  getTrends: (granularity = 'daily') =>
    request(`/trends?granularity=${encodeURIComponent(granularity)}`),

  // -- Departments / categories / emerging --------------------------------
  getDepartments: () => request('/departments'),
  getCategories: () => request('/categories'),
  getEmergingIssues: () => request('/emerging-issues'),

  // -- Preventive actions -------------------------------------------------
  getActions: () => request('/actions'),
  getAction: (id) => request(`/actions/${encodeURIComponent(id)}`),
  updateActionStatus: (id, status, by) =>
    request(`/actions/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, by }),
    }),
  assignOfficer: (id, officer, role, by) =>
    request(`/actions/${encodeURIComponent(id)}/assign`, {
      method: 'PUT',
      body: JSON.stringify({ officer, role, by }),
    }),
  addNote: (id, text, author) =>
    request(`/actions/${encodeURIComponent(id)}/notes`, {
      method: 'POST',
      body: JSON.stringify({ text, author }),
    }),

  // -- Import / export ----------------------------------------------------
  importCsv: (csvText) =>
    request('/import/csv', {
      method: 'POST',
      body: JSON.stringify({ csv: csvText }),
    }),
  exportComplaints: (params = {}) => {
    const qs = buildQuery(params);
    return request(`/export/complaints${qs}`);
  },
  getSampleCsv: () => request('/sample-csv'),

  // -- Notifications ------------------------------------------------------
  getNotifications: () => {
    const token = getToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    return request(`/notifications${qs}`);
  },
};

// ---- helpers --------------------------------------------------------------

function buildQuery(params) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== 'all' && v !== '') {
      qs.set(k, String(v));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}
