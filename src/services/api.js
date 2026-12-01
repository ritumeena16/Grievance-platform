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

function resolveApiBase() {
  const raw = (import.meta.env.VITE_API_BASE || '').trim().replace(/\/+$/, '');
  if (!raw || raw === '/') return '/api';

  if (typeof window !== 'undefined' && /^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      const isLocalTarget = /^(localhost|127\.0\.0\.1)$/i.test(parsed.hostname);
      const isLocalPage = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
      if (isLocalTarget && !isLocalPage) {
        return '/api';
      }
      if (
        /\.run\.app$/i.test(parsed.hostname) &&
        /\.run\.app$/i.test(window.location.hostname) &&
        parsed.origin !== window.location.origin
      ) {
        return '/api';
      }
      if (!parsed.pathname || parsed.pathname === '/') {
        return `${raw}/api`;
      }
    } catch {
      return '/api';
    }
  }

  return raw;
}

const API_BASE = resolveApiBase();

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

async function request(path, options = {}, attempt = 0) {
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
  } catch {
    throw new Error('Cannot reach the server. Please try again.');
  }

  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const body = await res.json();
        if (body?.error) message = body.error;
      } catch {
        // invalid JSON error payload — keep status message
      }
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  if (contentType.includes('application/json')) {
    try {
      return await res.json();
    } catch {
      throw new Error(`Server returned malformed JSON (${res.status}) for ${url}.`);
    }
  }

  if (options.expectJson) {
    let preview = '';
    try {
      preview = await res.text();
    } catch {
      preview = '';
    }
    if (attempt < 1 && /<title>\s*Starting Server\.\.\.\s*<\/title>/i.test(preview)) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return request(path, options, attempt + 1);
    }
    throw new Error(
      `Server returned a non-JSON response (${res.status} ${contentType || 'unknown'}) from ${url}.`,
    );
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
  getDashboard: (granularity = 'daily', params = {}) => {
    const qs = buildQuery({ granularity, ...params });
    return request(`/dashboard${qs}`);
  },

  // -- Complaints ---------------------------------------------------------
  getComplaints: (params = {}) => {
    const qs = buildQuery(params);
    return request(`/complaints${qs}`);
  },
  searchComplaints: (q, limit = 10) => {
    const qs = buildQuery({ q, limit });
    return request(`/search${qs}`);
  },
  getComplaint: (id) => request(`/complaints/${encodeURIComponent(id)}`),

  // -- Clusters -----------------------------------------------------------
  getClusters: (params = {}) => {
    const qs = buildQuery(params);
    return request(`/clusters${qs}`);
  },
  getCluster: (id, params = {}) => {
    const qs = buildQuery(params);
    return request(`/clusters/${encodeURIComponent(id)}${qs}`);
  },
  getRootCause: (id, params = {}) => {
    const qs = buildQuery(params);
    return request(`/clusters/${encodeURIComponent(id)}/root-cause${qs}`);
  },

  // -- Hotspots & trends --------------------------------------------------
  getHotspots: (daysOrParams = 30) => {
    const params =
      typeof daysOrParams === 'object' && daysOrParams !== null
        ? daysOrParams
        : { days: daysOrParams };
    const qs = buildQuery(params);
    return request(`/hotspots${qs}`);
  },
  getTrends: (granularity = 'daily', params = {}) => {
    const qs = buildQuery({ granularity, ...params });
    return request(`/trends${qs}`);
  },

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
  validateCsv: (csvText, mapping) =>
    request('/import/validate', {
      method: 'POST',
      body: JSON.stringify({ csv: csvText, mapping }),
    }),
  importCsv: (csvText, mapping) =>
    request('/import/csv', {
      method: 'POST',
      body: JSON.stringify({ csv: csvText, mapping }),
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

  // -- AI Assistant -------------------------------------------------------
  askAi: ({ message, history = [], dateRange = 'all' }) =>
    request('/ai/chat', {
      method: 'POST',
      expectJson: true,
      body: JSON.stringify({ message, history, dateRange }),
    }),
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
