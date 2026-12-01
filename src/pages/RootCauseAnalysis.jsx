import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  GitBranch, Search, FileSearch, Lightbulb, ShieldCheck, AlertTriangle,
  ArrowRight, MapPin, ChevronRight, Info,
} from 'lucide-react';
import FilterBar from '@/components/FilterBar';
import { ConfidenceBadge, SeverityBadge, PriorityBadge } from '@/components/Badges';
import { api } from '@/services/api';
import { useGlobalFilters } from '@/context/FilterContext';
import { useReferenceData, LoadingSpinner, ErrorState } from '@/hooks/useApi';
import { useNavigate } from 'react-router-dom';

export default function RootCauseAnalysis() {
  const navigate = useNavigate();
  const { dateRangeParam } = useGlobalFilters();
  const { reference } = useReferenceData();
  const [clusters, setClusters] = useState([]);
  const [loadingClusters, setLoadingClusters] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [analysis, setAnalysis] = useState(null);

  const fetchClusters = useCallback(async () => {
    try {
      setLoadingClusters(true);
      setError(null);
      const data = await api.getClusters({ dateRange: dateRangeParam });
      setClusters(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingClusters(false);
    }
  }, [dateRangeParam]);

  useEffect(() => {
    fetchClusters();
  }, [fetchClusters]);

  const filtered = useMemo(() => {
    return clusters.filter((c) => {
      if (search) {
        const q = search.toLowerCase();
        if (!c.sampleDescription.toLowerCase().includes(q) && !c.location.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) return false;
      }
      if (dept !== 'all' && c.deptId !== dept) return false;
      return true;
    });
  }, [clusters, search, dept]);

  const selected = filtered.find((c) => c.id === selectedId) || filtered[0] || null;

  useEffect(() => {
    if (!selected?.id) {
      setAnalysis(null);
      return;
    }
    let cancelled = false;
    api.getRootCause(selected.id, { dateRange: dateRangeParam })
      .then((res) => {
        if (!cancelled) setAnalysis(res);
      })
      .catch(() => {
        if (!cancelled) setAnalysis(null);
      });
    return () => { cancelled = true; };
  }, [selected?.id, dateRangeParam]);

  const departments = reference?.departments || [];

  const filters = [
    { key: 'dept', label: 'Department', value: dept, onChange: setDept, options: [
      { value: 'all', label: 'All Departments' },
      ...departments.map((d) => ({ value: d.id, label: d.name })),
    ]},
  ];

  if (loadingClusters) return <LoadingSpinner label="Loading root-cause clusters…" />;
  if (error) return <ErrorState error={error} onRetry={fetchClusters} />;

  return (
    <div className="space-y-4">
      <FilterBar search={search} onSearchChange={setSearch} filters={filters} onReset={() => { setSearch(''); setDept('all'); }} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Cluster selector */}
        <div className="card overflow-hidden lg:max-h-[calc(100vh-220px)] lg:flex lg:flex-col">
          <div className="px-4 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-gray-400" /> Complaint Clusters
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">{filtered.length} clusters available</p>
          </div>
          <div className="overflow-y-auto flex-1 divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-sm">No clusters match filters.</div>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    selected?.id === c.id ? 'bg-navy-50 border-l-2 border-l-navy-600' : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-navy-900">{c.id}</span>
                    <SeverityBadge severity={c.severity} />
                  </div>
                  <p className="text-sm text-navy-800 mt-1.5 line-clamp-2">{c.sampleDescription}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {c.ward}</span>
                    <span>{c.count} complaints</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Analysis panel */}
        <div className="lg:col-span-2 space-y-4">
          {analysis && selected ? (
            <>
              {/* Problem */}
              <div className="card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1.5 rounded-lg bg-navy-50 text-navy-600"><FileSearch className="w-4 h-4" /></div>
                  <h3 className="text-sm font-semibold text-navy-900">Problem</h3>
                </div>
                <p className="text-sm text-navy-800 leading-relaxed">{analysis.problem}</p>
                <div className="flex flex-wrap gap-4 mt-3 text-xs text-gray-500">
                  <span>Cluster: {selected.id}</span>
                  <span>Location: {selected.location}</span>
                  <span>{selected.count} complaints</span>
                  <span>Department: {selected.deptName}</span>
                </div>
              </div>

              {/* Evidence → Hypothesis → Action flow */}
              <div className="card p-5">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-1.5 rounded-lg bg-teal-50 text-teal-600"><Search className="w-4 h-4" /></div>
                  <h3 className="text-sm font-semibold text-navy-900">Evidence</h3>
                </div>
                <div className="space-y-2">
                  {analysis.evidence.map((e, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                      <span className="w-6 h-6 rounded-full bg-teal-100 text-teal-700 text-xs font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                      <p className="text-sm text-navy-800">{e}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flow arrow */}
              <div className="flex justify-center"><ArrowRight className="w-5 h-5 text-gray-300 rotate-90" /></div>

              {/* Root causes */}
              <div className="card p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600"><Lightbulb className="w-4 h-4" /></div>
                    <h3 className="text-sm font-semibold text-navy-900">Possible Root Causes</h3>
                  </div>
                  <span className="text-xs text-gray-400">Ranked hypotheses</span>
                </div>
                <div className="space-y-3">
                  {analysis.rootCauses.map((rc, i) => (
                    <div key={i} className="flex items-start gap-3 p-4 rounded-lg border border-gray-100 hover:border-gray-200">
                      <span className="w-7 h-7 rounded-lg bg-navy-50 text-navy-700 text-sm font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-navy-800">{rc.cause}</p>
                        <div className="mt-2"><ConfidenceBadge level={rc.confidence} /></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Disclaimer */}
              <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-50 border border-amber-100">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 leading-relaxed">{analysis.disclaimer}</p>
              </div>

              {/* Flow arrow */}
              <div className="flex justify-center"><ArrowRight className="w-5 h-5 text-gray-300 rotate-90" /></div>

              {/* Recommended actions */}
              <div className="card p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-teal-50 text-teal-600"><ShieldCheck className="w-4 h-4" /></div>
                    <h3 className="text-sm font-semibold text-navy-900">Recommended Preventive Actions</h3>
                  </div>
                </div>
                <div className="space-y-3">
                  {analysis.recommendedActions.map((rec, i) => (
                    <div key={i} className="p-4 rounded-lg border border-gray-100 hover:border-teal-200 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-navy-900">{rec.action}</p>
                        <PriorityBadge priority={rec.priority} />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 text-xs">
                        <div>
                          <p className="text-gray-500">Reason</p>
                          <p className="text-navy-700 mt-0.5">{rec.reason}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Expected Impact</p>
                          <p className="text-navy-700 mt-0.5">{rec.impact}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Responsible Department</p>
                          <p className="text-navy-700 mt-0.5">{rec.dept}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => navigate('/actions')}
                        className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-teal-600 hover:text-teal-700"
                      >
                        Create Preventive Action <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="card p-12 text-center">
              <AlertTriangle className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-400">Select a cluster to view root-cause analysis.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
