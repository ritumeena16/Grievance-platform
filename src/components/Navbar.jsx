import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Bell, Calendar, Building2, ChevronDown, User,
  Settings, Download, LogOut, Check, AlertCircle, X, Sparkles,
} from 'lucide-react';
import Modal from '@/components/Modal';
import ComplaintDetailModal from '@/components/ComplaintDetailModal';
import AiAssistantDrawer from '@/components/AiAssistantDrawer';
import { StatusBadge } from '@/components/Badges';
import { useAuth } from '@/context/AuthContext';
import { useGlobalFilters } from '@/context/FilterContext';
import { api } from '@/services/api';
import { useReferenceData } from '@/hooks/useApi';

export default function Navbar({ onMenuClick, pageTitle, breadcrumb }) {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();
  const { dateRange, setDateRange, dateRangeParam, dateRangeOptions } = useGlobalFilters();
  const { reference } = useReferenceData();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dept, setDept] = useState('All Departments');
  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  // Global search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeResultIdx, setActiveResultIdx] = useState(-1);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);

  // Modals
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);

  // Notifications from API
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    api.getNotifications().then(setNotifications).catch(() => {});
  }, []);

  useEffect(() => {
    function handleClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchLoading(false);
      setSearchError(null);
      setSearchOpen(false);
      setActiveResultIdx(-1);
      return;
    }

    let cancelled = false;
    setSearchOpen(true);
    setSearchLoading(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const data = await api.searchComplaints(trimmed, 12);
        if (cancelled) return;
        const rows = Array.isArray(data?.results) ? data.results : [];
        setSearchResults(rows);
        setSearchTotal(typeof data?.total === 'number' ? data.total : rows.length);
        setActiveResultIdx(-1);
      } catch (err) {
        if (!cancelled) {
          setSearchResults([]);
          setSearchTotal(0);
          setSearchError(err.message || 'Search failed. Please try again.');
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  function handleClearSearch() {
    setSearchQuery('');
    setSearchResults([]);
    setSearchTotal(0);
    setSearchError(null);
    setSearchOpen(false);
    setActiveResultIdx(-1);
    searchInputRef.current?.focus();
  }

  function handleSelectSearchResult(item) {
    setSearchOpen(false);
    setActiveResultIdx(-1);
    setSelectedComplaint(item);
  }

  function handleSearchKeyDown(e) {
    if (e.key === 'Escape') {
      setSearchOpen(false);
      setActiveResultIdx(-1);
      return;
    }
    if (!searchOpen || searchResults.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveResultIdx((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveResultIdx((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeResultIdx >= 0 && searchResults[activeResultIdx]) {
      e.preventDefault();
      handleSelectSearchResult(searchResults[activeResultIdx]);
    }
  }

  const departments = reference?.departments || [];

  async function handleSignOut() {
    await logout();
    navigate('/login');
  }

  async function handleExport() {
    setProfileOpen(false);
    setExporting(true);
    setExportError(null);
    try {
      const res = await api.exportComplaints({ dateRange: dateRangeParam });
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'grievance_report.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err.message || 'Could not export complaints.');
    } finally {
      setExporting(false);
    }
  }

  const notifColors = {
    critical: 'bg-red-500',
    warning: 'bg-amber-500',
    success: 'bg-teal-500',
    info: 'bg-navy-500',
  };

  const userName = user?.name || 'Officer';
  const userDesignation = user?.designation || 'Officer';
  const userDept = user?.department || 'Municipal Corp';

  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-nav">
        <div className="flex items-center gap-2 sm:gap-3 px-4 lg:px-6 h-16">
          {/* Mobile menu */}
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-gray-100"
            aria-label="Open menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          {/* Title + breadcrumb */}
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-semibold text-navy-900 truncate">{pageTitle}</h1>
            {breadcrumb && (
              <div className="text-xs text-gray-500 truncate">{breadcrumb}</div>
            )}
          </div>

          {/* Search & Ask AI toolbar group */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Search - hidden on small */}
            <div className="hidden md:flex relative w-56 lg:w-64 xl:w-72" ref={searchRef}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim()) setSearchOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search ID, ward, dept, officer..."
                aria-label="Global complaint search"
                aria-expanded={searchOpen}
                className="w-full h-[38px] pl-9 pr-8 text-sm bg-gray-50 border border-gray-200 rounded-lg outline-none focus:bg-white focus:border-navy-400 focus:ring-2 focus:ring-navy-100"
              />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-gray-400 hover:text-navy-700 hover:bg-gray-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {searchOpen && searchQuery.trim() && (
              <div className="absolute left-0 right-0 sm:left-auto sm:w-[420px] top-full mt-2 bg-white rounded-xl border border-gray-200 shadow-card-hover z-50 animate-scale-in origin-top-right overflow-hidden">
                <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span className="font-semibold text-navy-900">Search Results</span>
                  {!searchLoading && !searchError && (
                    <span className="tabular-nums">
                      {searchTotal} {searchTotal === 1 ? 'match' : 'matches'}
                    </span>
                  )}
                </div>

                <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
                  {searchLoading ? (
                    <div className="px-4 py-8 flex items-center justify-center gap-2 text-sm text-gray-500">
                      <span className="w-4 h-4 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
                      Searching complaints…
                    </div>
                  ) : searchError ? (
                    <div className="px-4 py-6 text-center text-sm text-red-600">
                      {searchError}
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                      <p className="text-sm font-medium text-navy-900">No results found</p>
                      <p className="text-xs text-gray-500 mt-1">
                        No complaints matched &ldquo;{searchQuery.trim()}&rdquo;. Try searching by Complaint ID, description, ward, zone, department, cluster ID, officer, or category.
                      </p>
                    </div>
                  ) : (
                    searchResults.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectSearchResult(item)}
                        onMouseEnter={() => setActiveResultIdx(idx)}
                        className={`w-full text-left px-4 py-3 transition-colors ${
                          activeResultIdx === idx ? 'bg-navy-50' : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs font-semibold text-navy-800 shrink-0">
                              {item.id}
                            </span>
                            {item.clusterId && (
                              <span className="text-xs font-medium text-navy-600 bg-navy-50 px-1.5 py-0.5 rounded shrink-0">
                                {item.clusterId}
                              </span>
                            )}
                            <span className="text-xs text-gray-400 truncate">
                              {item.categoryName}
                            </span>
                          </div>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="text-sm text-navy-900 truncate mt-1">
                          {item.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-gray-500">
                          <span>{item.location}</span>
                          <span>·</span>
                          <span>{item.deptName}</span>
                          <span>·</span>
                          <span>{item.assignedOfficer}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {!searchLoading && !searchError && searchTotal > searchResults.length && (
                  <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 text-center tabular-nums">
                    Showing top {searchResults.length} of {searchTotal} matching complaints
                  </div>
                )}
              </div>
            )}
          </div>

            {/* Ask AI button aligned beside global search */}
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              title="Ask AI Assistant"
              aria-label="Open Grievance Intelligence AI Assistant"
              aria-expanded={aiOpen}
              className={`group inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:h-[38px] sm:px-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 outline-none focus-visible:border-navy-400 focus-visible:ring-2 focus-visible:ring-navy-100 ${
                aiOpen
                  ? 'bg-navy-50 text-navy-900 border-navy-300'
                  : 'bg-gray-50 text-navy-700 border-gray-200 hover:bg-white hover:text-navy-900 hover:border-gray-300 active:bg-gray-100'
              }`}
            >
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                  aiOpen ? 'text-teal-600' : 'text-navy-500 group-hover:text-teal-600'
                }`}
              />
              <span className="hidden sm:inline">Ask AI</span>
            </button>
          </div>

          {/* Date range */}
          <div className="hidden sm:flex relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              aria-label="Global date range"
              className="select pl-9 text-sm py-2"
            >
              {dateRangeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>

          {/* Department filter */}
          <div className="hidden xl:flex relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="select pl-9 text-sm py-2"
            >
              <option>All Departments</option>
              {departments.map((d) => (
                <option key={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-600"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-gray-200 shadow-card-hover z-50 animate-scale-in origin-top-right">
                <div className="px-4 py-3 border-b border-gray-100 font-semibold text-sm text-navy-900">
                  Notifications
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-gray-400">
                      No notifications.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="px-4 py-3 border-b border-gray-50 hover:bg-gray-50 flex gap-3">
                        <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${notifColors[n.type] || 'bg-navy-500'}`} />
                        <div className="min-w-0">
                          <p className="text-sm text-navy-800 leading-snug">{n.text}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{n.time}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-100"
            >
              <div className="w-8 h-8 rounded-full bg-navy-800 flex items-center justify-center text-white">
                <User className="w-4 h-4" />
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-sm font-medium text-navy-900 leading-tight">{userName}</div>
                <div className="text-xs text-gray-500">{userDesignation}</div>
              </div>
              <ChevronDown className="hidden sm:block w-4 h-4 text-gray-400" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-gray-200 shadow-card-hover z-50 animate-scale-in origin-top-right py-1">
                <div className="px-4 py-2 border-b border-gray-100">
                  <div className="text-sm font-medium text-navy-900">{userName}</div>
                  <div className="text-xs text-gray-500">{userDesignation} · {userDept}</div>
                </div>
                <button
                  onClick={() => { setProfileOpen(false); setShowProfileModal(true); }}
                  className="w-full flex items-center gap-2 text-left px-4 py-2 text-sm text-navy-700 hover:bg-gray-50"
                >
                  <Settings className="w-4 h-4 text-gray-400" /> Profile Settings
                </button>
                <button
                  onClick={() => { setProfileOpen(false); setShowNotifModal(true); }}
                  className="w-full flex items-center gap-2 text-left px-4 py-2 text-sm text-navy-700 hover:bg-gray-50"
                >
                  <Bell className="w-4 h-4 text-gray-400" /> Notification Preferences
                </button>
                <button
                  onClick={handleExport}
                  disabled={exporting}
                  className="w-full flex items-center gap-2 text-left px-4 py-2 text-sm text-navy-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <Download className="w-4 h-4 text-gray-400" />
                  {exporting ? 'Exporting…' : 'Export Reports'}
                </button>
                <div className="border-t border-gray-100" />
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Export error toast */}
      {exportError && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
          <div className="bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-sm">
            <AlertCircle className="w-4 h-4" />
            {exportError}
            <button onClick={() => setExportError(null)} className="ml-2"><X className="w-4 h-4" /></button>
          </div>
        </div>
      )}

      {/* Export success toast */}
      {exporting === false && !exportError && notifications._exported && (
        <div className="fixed bottom-6 right-6 z-50 animate-slide-in">
          <div className="bg-teal-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-sm">
            <Check className="w-4 h-4" />
            Report downloaded successfully.
          </div>
        </div>
      )}

      <ProfileSettingsModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        user={user}
        departments={departments}
        onSaved={(updated) => {
          updateUser(updated);
          setShowProfileModal(false);
        }}
      />
      <NotificationPreferencesModal
        open={showNotifModal}
        onClose={() => setShowNotifModal(false)}
        onSaved={() => {
          api.getNotifications().then(setNotifications).catch(() => {});
          setShowNotifModal(false);
        }}
      />
      <ComplaintDetailModal
        complaint={selectedComplaint}
        onClose={() => setSelectedComplaint(null)}
      />
      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Profile Settings Modal
// ---------------------------------------------------------------------------

function ProfileSettingsModal({ open, onClose, user, departments, onSaved }) {
  const [name, setName] = useState(user?.name || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Sync when modal opens
  useEffect(() => {
    if (open) {
      setName(user?.name || '');
      setDesignation(user?.designation || '');
      setDepartment(user?.department || '');
      setError(null);
    }
  }, [open, user]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const data = await api.updateProfile({ name, designation, department });
      onSaved(data.user);
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Profile Settings" subtitle="Update your account information" size="md">
      <div className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        <div className="flex items-center gap-4 p-4 rounded-lg bg-gray-50">
          <div className="w-12 h-12 rounded-full bg-navy-800 flex items-center justify-center text-white">
            <User className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-navy-900">{user?.email || 'officer@municipal.gov.in'}</p>
            <p className="text-xs text-gray-500">Administrative Officer Account</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-navy-700 mb-1.5">Full Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input"
            placeholder="Enter your name"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-navy-700 mb-1.5">Designation</label>
          <input
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            className="input"
            placeholder="e.g. Administrative Officer"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-navy-700 mb-1.5">Department</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="select"
          >
            <option value="">Select department…</option>
            <option>Municipal Corporation</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>{d.name}</option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} disabled={saving || !name.trim()} className="btn-primary disabled:opacity-50">
            {saving ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <><Check className="w-4 h-4" /> Save Changes</>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Notification Preferences Modal
// ---------------------------------------------------------------------------

function NotificationPreferencesModal({ open, onClose, onSaved }) {
  const [prefs, setPrefs] = useState({ critical: true, warning: true, success: true, info: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    api.getNotifPrefs()
      .then((data) => setPrefs(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [open]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await api.saveNotifPrefs(prefs);
      onSaved();
    } catch (err) {
      setError(err.message || 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  }

  const toggleItems = [
    { key: 'critical', label: 'Critical Alerts', desc: 'New repeat complaint clusters, high-severity issues' },
    { key: 'warning', label: 'Warnings', desc: 'Rising complaint trends in monitored wards' },
    { key: 'success', label: 'Success Notifications', desc: 'Action approvals, completed preventive measures' },
    { key: 'info', label: 'Information', desc: 'Data imports, analysis updates, system messages' },
  ];

  return (
    <Modal open={open} onClose={onClose} title="Notification Preferences" subtitle="Choose which alerts you receive" size="md">
      <div className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-3">
            {toggleItems.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between p-4 rounded-lg border border-gray-100"
              >
                <div className="min-w-0 mr-4">
                  <p className="text-sm font-medium text-navy-900">{item.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{item.desc}</p>
                </div>
                <button
                  onClick={() => setPrefs((p) => ({ ...p, [item.key]: !p[item.key] }))}
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
                    prefs[item.key] ? 'bg-teal-500' : 'bg-gray-300'
                  }`}
                  aria-label={`Toggle ${item.label}`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                      prefs[item.key] ? 'translate-x-5' : ''
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} disabled={saving || loading} className="btn-primary disabled:opacity-50">
            {saving ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <><Check className="w-4 h-4" /> Save Preferences</>
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
