import { useState, useMemo, useEffect } from 'react';
import {
  ArrowUpDown, ChevronLeft, ChevronRight, Eye,
} from 'lucide-react';
import FilterBar from '@/components/FilterBar';
import ComplaintDetailModal from '@/components/ComplaintDetailModal';
import { StatusBadge, PriorityBadge, RepeatBadge } from '@/components/Badges';
import { api } from '@/services/api';
import { useGlobalFilters } from '@/context/FilterContext';
import { useReferenceData, LoadingSpinner, ErrorState } from '@/hooks/useApi';

const PAGE_SIZE = 10;

export default function ComplaintExplorer() {
  const { dateRangeParam } = useGlobalFilters();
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

  useEffect(() => {
    setPage(0);
  }, [dateRangeParam]);

  // Fetch complaints from backend with filter params.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const params = {
          dateRange: dateRangeParam,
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
  }, [dateRangeParam, search, dept, category, ward, status, repeat, sortKey, sortDir]);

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
      <ComplaintDetailModal complaint={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
