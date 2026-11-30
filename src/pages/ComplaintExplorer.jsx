import { useState, useMemo, useEffect } from 'react';
import {
  ArrowUpDown, ChevronLeft, ChevronRight, Eye, MapPin, User, Calendar,
  History, Link2, Lightbulb, Building2,
} from 'lucide-react';
import FilterBar from '@/components/FilterBar';
import Modal from '@/components/Modal';
import { StatusBadge, PriorityBadge, RepeatBadge } from '@/components/Badges';
import { api } from '@/services/api';
import { useReferenceData, LoadingSpinner, ErrorState } from '@/hooks/useApi';

const PAGE_SIZE = 10;

export default function ComplaintExplorer() {
  const { reference, loading: refLoading } = useReferenceData();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('all');
  const [category, setCategory] = useState('all');
  const [ward, setWard] = useState('all');
  const [status, setStatus] = useState('all');
  const [repeat, setRepeat] = useState('all');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(null);

  // Fetch complaints from backend with filter params.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const params = {
          search: search || undefined,
          dept: dept !== 'all' ? dept : undefined,
          category: category !== 'all' ? category : undefined,
          ward: ward !== 'all' ? ward : undefined,
          status: status !== 'all' ? status : undefined,
          repeat: repeat !== 'all' ? repeat : undefined,
          sort: sortKey,
          dir: sortDir,
        };
        const data = await api.getComplaints(params);
        if (!cancelled) setComplaints(data);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [search, dept, category, ward, status, repeat, sortKey, sortDir]);

  const totalPages = Math.ceil(complaints.length / PAGE_SIZE);
  const pageRows = complaints.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  function reset() {
    setSearch(''); setDept('all'); setCategory('all'); setWard('all'); setStatus('all'); setRepeat('all'); setPage(0);
  }

  if (refLoading) return <LoadingSpinner label="Loading reference data…" />;
  if (loading && complaints.length === 0) return <LoadingSpinner label="Loading complaints…" />;
  if (error && complaints.length === 0) return <ErrorState error={error} onRetry={reset} />;

  const departments = reference?.departments || [];
  const categories = reference?.categories || [];
  const wards = reference?.wards || [];
  const statuses = reference?.statuses || [];

  const filters = [
    { key: 'dept', label: 'Department', value: dept, onChange: (v) => { setDept(v); setPage(0); }, options: [{ value: 'all', label: 'All Departments' }, ...departments.map((d) => ({ value: d.id, label: d.name }))] },
    { key: 'category', label: 'Category', value: category, onChange: (v) => { setCategory(v); setPage(0); }, options: [{ value: 'all', label: 'All Categories' }, ...categories.map((c) => ({ value: c.id, label: c.name }))] },
    { key: 'ward', label: 'Ward', value: ward, onChange: (v) => { setWard(v); setPage(0); }, options: [{ value: 'all', label: 'All Wards' }, ...wards.map((w) => ({ value: w.id, label: w.name }))] },
    { key: 'status', label: 'Status', value: status, onChange: (v) => { setStatus(v); setPage(0); }, options: [{ value: 'all', label: 'All Statuses' }, ...statuses.map((s) => ({ value: s, label: s }))] },
    { key: 'repeat', label: 'Type', value: repeat, onChange: (v) => { setRepeat(v); setPage(0); }, options: [{ value: 'all', label: 'All Types' }, { value: 'New', label: 'New' }, { value: 'Repeat', label: 'Repeat' }, { value: 'Duplicate', label: 'Duplicate' }] },
  ];

  const columns = [
    { key: 'id', label: 'Complaint ID' },
    { key: 'description', label: 'Description' },
    { key: 'categoryName', label: 'Category' },
    { key: 'ward', label: 'Ward' },
    { key: 'deptName', label: 'Department' },
    { key: 'date', label: 'Date' },
    { key: 'status', label: 'Status' },
    { key: 'repeat', label: 'Type' },
    { key: 'priority', label: 'Priority' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <p className="text-sm text-gray-500">
          <span className="font-semibold text-navy-900">{complaints.length}</span> complaints found
        </p>
      </div>

      <FilterBar search={search} onSearchChange={(v) => { setSearch(v); setPage(0); }} filters={filters} onReset={reset} />

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    onClick={() => toggleSort(col.key)}
                    className="text-left px-4 py-3 font-semibold text-navy-700 whitespace-nowrap cursor-pointer hover:bg-gray-100 select-none"
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      <ArrowUpDown className={`w-3 h-3 ${sortKey === col.key ? 'text-teal-600' : 'text-gray-300'}`} />
                    </span>
                  </th>
                ))}
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-4 py-12 text-center text-gray-400">
                    No complaints match your filters.
                  </td>
                </tr>
              ) : (
                pageRows.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-navy-700 whitespace-nowrap">{c.id}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-navy-800 truncate">{c.description}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600">{c.categoryName}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600">{c.ward}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600">{c.deptName}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-500 tabular-nums">{c.date}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3"><RepeatBadge type={c.repeat} /></td>
                    <td className="px-4 py-3"><PriorityBadge priority={c.priority} /></td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelected(c)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-navy-700 hover:text-teal-600"
                      >
                        <Eye className="w-4 h-4" /> Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-sm">
            <p className="text-gray-500">
              Page {page + 1} of {totalPages} · {complaints.length} results
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(Math.max(0, page - 1))}
                disabled={page === 0}
                className="btn-secondary !px-2.5 !py-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                disabled={page >= totalPages - 1}
                className="btn-secondary !px-2.5 !py-1.5"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <ComplaintDetail complaint={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ComplaintDetail({ complaint, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!complaint) { setDetail(null); return; }
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const data = await api.getComplaint(complaint.id);
        if (!cancelled) setDetail(data);
      } catch {
        // Fall back to the list-level data (which lacks history/related/similar).
        if (!cancelled) setDetail(complaint);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [complaint]);

  if (!complaint) return null;

  // Use the fetched detail if available, otherwise the list row.
  const c = detail || complaint;
  const related = c.related || [];
  const similar = c.similar || [];
  const history = c.history || [];
  const recommendation = c.recommendation || '';

  return (
    <Modal open={!!complaint} onClose={onClose} title={`Complaint ${complaint.id}`} subtitle={`${complaint.categoryName} · ${complaint.location}`} size="lg">
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top meta */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <MetaItem icon={Calendar} label="Date" value={c.date} />
            <MetaItem icon={Building2} label="Department" value={c.deptName} />
            <MetaItem icon={MapPin} label="Location" value={c.location} />
            <MetaItem icon={User} label="Officer" value={c.assignedOfficer} />
          </div>

          <div className="flex flex-wrap gap-2">
            <StatusBadge status={c.status} />
            <RepeatBadge type={c.repeat} />
            <PriorityBadge priority={c.priority} />
          </div>

          {/* Description */}
          <Section title="Complaint Description">
            <p className="text-sm text-navy-800 leading-relaxed bg-gray-50 p-4 rounded-lg">{c.description}</p>
            <p className="text-xs text-gray-400 mt-2">Language: {c.lang === 'hi' ? 'Hindi' : c.lang === 'hinglish' ? 'Hinglish' : 'English'}</p>
          </Section>

          {/* History */}
          {history.length > 0 && (
            <Section title="Complaint History & Timeline" icon={History}>
              <div className="space-y-3">
                {history.map((h, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className="w-2.5 h-2.5 rounded-full bg-navy-400 mt-1" />
                      {i < history.length - 1 && <span className="w-px flex-1 bg-gray-200 mt-1" />}
                    </div>
                    <div className="pb-3">
                      <p className="text-sm text-navy-800">{h.action}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{h.date} · {h.by}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Related complaints */}
          {related.length > 0 && (
            <Section title={`Related Complaints (${complaint.clusterId})`} icon={Link2}>
              <div className="space-y-2">
                {related.map((r) => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                    <div className="min-w-0">
                      <p className="text-sm text-navy-800 truncate">{r.description}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{r.id} · {r.date} · {r.ward}</p>
                    </div>
                    <RepeatBadge type={r.repeat} />
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Similarity info */}
          {similar.length > 0 && (
            <Section title="Similar Complaints (Same Area & Category)">
              <div className="space-y-2">
                {similar.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-lg border border-gray-100">
                    <div className="min-w-0">
                      <p className="text-sm text-navy-800 truncate">{s.description}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{s.id} · {s.date}</p>
                    </div>
                    <span className="text-xs text-gray-400">Similarity: {s.similarity || 87}%</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Recommendation */}
          {recommendation && (
            <Section title="Recommended Next Step" icon={Lightbulb}>
              <div className="p-4 rounded-lg bg-teal-50 border border-teal-100">
                <p className="text-sm text-navy-800">{recommendation}</p>
              </div>
            </Section>
          )}
        </div>
      )}
    </Modal>
  );
}

function MetaItem({ icon: Icon, label, value }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <p className="text-sm font-medium text-navy-800 truncate">{value}</p>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-navy-900 mb-2">
        {Icon && <Icon className="w-4 h-4 text-gray-400" />}
        {title}
      </h3>
      {children}
    </div>
  );
}
