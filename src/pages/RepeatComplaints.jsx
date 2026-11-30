import { useState, useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { Layers, Copy, RefreshCw, MapPin, Calendar, AlertTriangle, ArrowRight, Building2 } from 'lucide-react';
import FilterBar from '@/components/FilterBar';
import Modal from '@/components/Modal';
import { SeverityBadge, StatusBadge, RepeatBadge } from '@/components/Badges';
import { CLUSTERS, COMPLAINTS, getClusterFrequencyData, getRootCauseAnalysis } from '@/data/mockData';

const tooltipStyle = {
  contentStyle: { borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '12px' },
};

export default function RepeatComplaints() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    return CLUSTERS.filter((c) => {
      if (search) {
        const q = search.toLowerCase();
        if (!c.sampleDescription.toLowerCase().includes(q) && !c.location.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) return false;
      }
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (severityFilter !== 'all' && c.severity !== severityFilter) return false;
      return true;
    });
  }, [search, typeFilter, severityFilter]);

  const duplicateCount = CLUSTERS.filter((c) => c.type === 'Duplicate').length;
  const repeatCount = CLUSTERS.filter((c) => c.type === 'Repeat').length;

  const filters = [
    { key: 'type', label: 'Type', value: typeFilter, onChange: setTypeFilter, options: [
      { value: 'all', label: 'All Types' },
      { value: 'Repeat', label: 'Repeat Complaints' },
      { value: 'Duplicate', label: 'Duplicate Complaints' },
    ]},
    { key: 'severity', label: 'Severity', value: severityFilter, onChange: setSeverityFilter, options: [
      { value: 'all', label: 'All Severities' },
      { value: 'Critical', label: 'Critical' },
      { value: 'High', label: 'High' },
      { value: 'Medium', label: 'Medium' },
    ]},
  ];

  return (
    <div className="space-y-5">
      {/* Distinction banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 border-l-4 border-l-amber-400">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <Copy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-navy-900">Duplicate Complaints</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                Multiple reports of the <strong>same incident</strong> within a short period.
                These should be linked, not processed separately.
              </p>
              <p className="text-lg font-bold text-amber-700 mt-2">{duplicateCount} clusters</p>
            </div>
          </div>
        </div>
        <div className="card p-5 border-l-4 border-l-red-500">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-red-50 text-red-600">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-navy-900">Repeat Complaints</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                The <strong>same underlying problem</strong> occurring again after a complaint was marked resolved.
                Indicates temporary fixes — root-cause action needed.
              </p>
              <p className="text-lg font-bold text-red-700 mt-2">{repeatCount} clusters</p>
            </div>
          </div>
        </div>
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        filters={filters}
        onReset={() => { setSearch(''); setTypeFilter('all'); setSeverityFilter('all'); }}
      />

      {/* Cluster list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="card p-12 text-center text-gray-400">No complaint clusters match your filters.</div>
        ) : (
          filtered.map((cluster) => (
            <ClusterRow key={cluster.id} cluster={cluster} onView={() => setSelected(cluster)} />
          ))
        )}
      </div>

      <ClusterDetail cluster={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function ClusterRow({ cluster, onView }) {
  const severityBorder = {
    Critical: 'border-l-red-500',
    High: 'border-l-amber-400',
    Medium: 'border-l-navy-400',
  };
  return (
    <div className={`card p-5 border-l-4 ${severityBorder[cluster.severity] || 'border-l-gray-300'} hover:shadow-card-hover transition-shadow`}>
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-semibold text-navy-900">{cluster.id}</span>
            <RepeatBadge type={cluster.type} />
            <SeverityBadge severity={cluster.severity} />
          </div>
          <p className="text-sm text-navy-800 mt-2 line-clamp-2">{cluster.sampleDescription}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> {cluster.count} complaints</span>
            <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {cluster.location}</span>
            <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5" /> {cluster.deptName}</span>
            <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {cluster.firstReported} → {cluster.lastReported}</span>
            <span>Frequency: {cluster.frequencyPerMonth}/mo</span>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-center px-4 py-2 rounded-lg bg-gray-50">
            <p className="text-xs text-gray-500">Repeat Freq.</p>
            <p className="text-sm font-semibold text-navy-900">{cluster.frequency}</p>
          </div>
          <button onClick={onView} className="btn-primary">
            View Cluster <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ClusterDetail({ cluster, onClose }) {
  if (!cluster) return null;
  const related = COMPLAINTS.filter((c) => cluster.complaintIds.includes(c.id));
  const freqData = getClusterFrequencyData(cluster);
  const analysis = getRootCauseAnalysis(cluster);
  const timeline = related.sort((a, b) => a.date.localeCompare(b.date));

  return (
    <Modal open={!!cluster} onClose={onClose} title={`Cluster ${cluster.id}`} subtitle={`${cluster.count} ${cluster.type} complaints · ${cluster.location}`} size="lg">
      <div className="space-y-5">
        {/* Overview */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Total Complaints" value={cluster.count} />
          <Stat label="Type" value={cluster.type} />
          <Stat label="First Reported" value={cluster.firstReported} />
          <Stat label="Most Recent" value={cluster.lastReported} />
        </div>

        <div className="flex flex-wrap gap-2">
          <SeverityBadge severity={cluster.severity} />
          <RepeatBadge type={cluster.type} />
          <StatusBadge status="Under Investigation" />
        </div>

        {/* Sample */}
        <div>
          <h3 className="text-sm font-semibold text-navy-900 mb-2">Cluster Overview</h3>
          <p className="text-sm text-navy-800 leading-relaxed bg-gray-50 p-4 rounded-lg">{cluster.sampleDescription}</p>
        </div>

        {/* Frequency chart */}
        <div>
          <h3 className="text-sm font-semibold text-navy-900 mb-2">Complaint Frequency Over Time</h3>
          <div className="bg-gray-50 p-4 rounded-lg">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={freqData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip {...tooltipStyle} />
                <Bar dataKey="count" name="Complaints" fill="#dd6a02" radius={[4, 4, 0, 0]} barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Timeline */}
        <div>
          <h3 className="text-sm font-semibold text-navy-900 mb-2">Complaint Timeline</h3>
          <div className="space-y-2">
            {timeline.map((c, i) => (
              <div key={c.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={`w-2.5 h-2.5 rounded-full mt-1.5 ${c.status === 'Resolved' ? 'bg-gray-300' : 'bg-red-400'}`} />
                  {i < timeline.length - 1 && <span className="w-px flex-1 bg-gray-200 mt-1" />}
                </div>
                <div className="pb-3 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-navy-800">{c.id}</span>
                    <span className="text-xs text-gray-500">{c.date}</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-0.5">{c.description}</p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <StatusBadge status={c.status} />
                    {c.status === 'Resolved' && <span className="text-xs text-amber-600 inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Recurred after resolution</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Why recurring */}
        <div>
          <h3 className="text-sm font-semibold text-navy-900 mb-2">Why the Issue May Be Recurring</h3>
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-100">
            <ul className="space-y-2 text-sm text-navy-800">
              {analysis.evidence.slice(0, 3).map((e, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                  {e}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Possible preventive action */}
        <div>
          <h3 className="text-sm font-semibold text-navy-900 mb-2">Possible Preventive Action</h3>
          <div className="p-4 rounded-lg bg-teal-50 border border-teal-100">
            <p className="text-sm text-navy-800">{analysis.recommendedActions[0]?.action}</p>
            <p className="text-xs text-gray-600 mt-2">Expected impact: {analysis.recommendedActions[0]?.impact}</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Stat({ label, value }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-sm font-semibold text-navy-900 mt-0.5 truncate">{value}</p>
    </div>
  );
}
