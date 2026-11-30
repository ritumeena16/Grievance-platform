import { useState, useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { MapPin, TrendingUp, AlertTriangle, X, Layers, ArrowUpRight } from 'lucide-react';
import Modal from '@/components/Modal';
import { SeverityBadge, RepeatBadge } from '@/components/Badges';
import { getWardHotspots, WARDS } from '@/data/mockData';

const tooltipStyle = {
  contentStyle: { borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '12px' },
};

const timeFilters = [
  { value: 7, label: 'Last 7 days' },
  { value: 30, label: 'Last 30 days' },
  { value: 90, label: 'Last 90 days' },
];

// Grid positions for illustrative ward map
const wardPositions = {
  w5: { x: 15, y: 10, w: 30, h: 25 },
  w8: { x: 40, y: 15, w: 25, h: 28 },
  w12: { x: 30, y: 50, w: 35, h: 25 },
  w17: { x: 70, y: 30, w: 22, h: 25 },
  w21: { x: 60, y: 60, w: 30, h: 28 },
};

const severityColors = {
  Critical: { fill: '#fee2e2', stroke: '#dc2626', text: '#991b1b' },
  High: { fill: '#fef3c7', stroke: '#dd6a02', text: '#92400e' },
  Medium: { fill: '#dbe5f1', stroke: '#3b66a5', text: '#243f6d' },
  Low: { fill: '#effcf7', stroke: '#11a886', text: '#076c58' },
};

export default function Hotspots() {
  const [timeFilter, setTimeFilter] = useState(30);
  const [selectedWard, setSelectedWard] = useState(null);

  const wardData = useMemo(() => getWardHotspots(timeFilter), [timeFilter]);

  const wardTrend = useMemo(() => {
    if (!selectedWard) return [];
    const w = wardData.find((d) => d.id === selectedWard);
    if (!w) return [];
    return w.trend.map((v, i) => ({ name: `W${i + 1}`, complaints: v }));
  }, [selectedWard, wardData]);

  const selected = wardData.find((w) => w.id === selectedWard);

  // Top hotspots list
  const topHotspots = [...wardData].sort((a, b) => b.repeats - a.repeats);

  return (
    <div className="space-y-5">
      {/* Time filter */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex bg-gray-100 rounded-lg p-0.5">
          {timeFilters.map((t) => (
            <button
              key={t.value}
              onClick={() => setTimeFilter(t.value)}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
                timeFilter === t.value ? 'bg-white text-navy-800 shadow-sm' : 'text-gray-500 hover:text-navy-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-gray-500">
          Showing data for <span className="font-medium text-navy-700">{timeFilters.find((t) => t.value === timeFilter).label}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Ward map */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-navy-900">Ward Complaint Heatmap</h3>
              <p className="text-xs text-gray-500 mt-0.5">Click a ward to view detailed analytics</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              {Object.entries(severityColors).map(([k, v]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded" style={{ background: v.fill, border: `1px solid ${v.stroke}` }} />
                  {k}
                </span>
              ))}
            </div>
          </div>

          {/* SVG illustrative map */}
          <div className="relative bg-gray-50 rounded-xl border border-gray-100 overflow-hidden" style={{ aspectRatio: '1.6' }}>
            <svg viewBox="0 0 100 90" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
              {/* Background grid lines */}
              {[20, 40, 60, 80].map((x) => (
                <line key={`v${x}`} x1={x} y1="0" x2={x} y2="90" stroke="#e5e7eb" strokeWidth="0.15" strokeDasharray="0.5" />
              ))}
              {[20, 40, 60, 80].map((y) => (
                <line key={`h${y}`} x1="0" y1={y} x2="100" y2={y} stroke="#e5e7eb" strokeWidth="0.15" strokeDasharray="0.5" />
              ))}

              {/* Ward shapes */}
              {wardData.map((w) => {
                const pos = wardPositions[w.id];
                if (!pos) return null;
                const c = severityColors[w.severity] || severityColors.Low;
                const isSelected = selectedWard === w.id;
                return (
                  <g
                    key={w.id}
                    onClick={() => setSelectedWard(w.id)}
                    className="cursor-pointer"
                    style={{ transition: 'all 0.2s' }}
                  >
                    <rect
                      x={pos.x}
                      y={pos.y}
                      width={pos.w}
                      height={pos.h}
                      rx="2"
                      fill={c.fill}
                      stroke={isSelected ? '#1e3459' : c.stroke}
                      strokeWidth={isSelected ? 0.8 : 0.4}
                      className="hover:opacity-80"
                    />
                    <text x={pos.x + pos.w / 2} y={pos.y + pos.h / 2 - 1} textAnchor="middle" fontSize="3.5" fontWeight="600" fill={c.text}>
                      {w.name}
                    </text>
                    <text x={pos.x + pos.w / 2} y={pos.y + pos.h / 2 + 3} textAnchor="middle" fontSize="2.5" fill={c.text} opacity="0.8">
                      {w.total} complaints
                    </text>
                    <text x={pos.x + pos.w / 2} y={pos.y + pos.h / 2 + 6} textAnchor="middle" fontSize="2.2" fill={c.text} opacity="0.7">
                      {w.repeats} repeats
                    </text>
                    {/* Pulse for critical */}
                    {w.severity === 'Critical' && (
                      <circle cx={pos.x + pos.w - 3} cy={pos.y + 3} r="1.2" fill="#dc2626">
                        <animate attributeName="opacity" values="1;0.3;1" dur="2s" repeatCount="indefinite" />
                      </circle>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Top hotspots list */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-navy-900">High-Repeat Areas</h3>
          </div>
          <div className="space-y-2">
            {topHotspots.map((w, i) => (
              <button
                key={w.id}
                onClick={() => setSelectedWard(w.id)}
                className={`w-full text-left p-3 rounded-lg transition-colors ${
                  selectedWard === w.id ? 'bg-navy-50 border border-navy-200' : 'hover:bg-gray-50 border border-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-gray-100 text-gray-600 text-xs font-semibold flex items-center justify-center">{i + 1}</span>
                    <span className="text-sm font-medium text-navy-900">{w.name}</span>
                  </div>
                  <SeverityBadge severity={w.severity} />
                </div>
                <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                  <span>{w.total} total</span>
                  <span className="text-red-600 font-medium">{w.repeats} repeats</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-600"><ArrowUpRight className="w-3 h-3" /> trending</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ward-wise distribution bar */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-navy-900 mb-4">Ward-wise Complaint Distribution</h3>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={wardData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
            <Tooltip {...tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            <Bar dataKey="total" name="Total Complaints" fill="#3b66a5" radius={[4, 4, 0, 0]} barSize={24} />
            <Bar dataKey="repeats" name="Repeat Complaints" fill="#dd6a02" radius={[4, 4, 0, 0]} barSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Ward detail modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelectedWard(null)}
        title={selected?.name}
        subtitle={`${selected?.zone} Zone · Population ${selected?.pop?.toLocaleString()}`}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Total Complaints" value={selected.total} />
              <Stat label="Repeat Complaints" value={selected.repeats} color="text-red-600" />
              <Stat label="Active Clusters" value={selected.clusters.length} />
              <Stat label="Severity" value={<SeverityBadge severity={selected.severity} />} />
            </div>

            {/* Trend */}
            <div>
              <h3 className="text-sm font-semibold text-navy-900 mb-2 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gray-400" /> Complaint Trend (Weekly)
              </h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={wardTrend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <Tooltip {...tooltipStyle} />
                  <Line type="monotone" dataKey="complaints" stroke="#2c4f88" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Top categories */}
            <div>
              <h3 className="text-sm font-semibold text-navy-900 mb-2">Top Complaint Categories</h3>
              <div className="space-y-2">
                {selected.topCategories.map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                    <span className="flex items-center gap-2 text-sm text-navy-800">
                      <span className="w-3 h-3 rounded-sm" style={{ background: cat.color }} />
                      {cat.name}
                    </span>
                    <span className="text-sm font-semibold text-navy-900">{cat.count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Related clusters */}
            {selected.clusters.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-navy-900 mb-2 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-gray-400" /> Related Complaint Clusters
                </h3>
                <div className="space-y-2">
                  {selected.clusters.map((cl) => (
                    <div key={cl.id} className="flex items-center justify-between p-3 rounded-lg border border-gray-100">
                      <div className="min-w-0">
                        <p className="text-sm text-navy-800 truncate">{cl.sampleDescription}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{cl.id} · {cl.count} complaints · {cl.categoryName}</p>
                      </div>
                      <RepeatBadge type={cl.type} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Possible causes */}
            <div>
              <h3 className="text-sm font-semibold text-navy-900 mb-2">Possible Causes</h3>
              <div className="p-4 rounded-lg bg-amber-50 border border-amber-100">
                <ul className="space-y-2 text-sm text-navy-800">
                  <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />Recurring infrastructure issues in aging municipal assets</li>
                  <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />Temporary repairs applied instead of permanent solutions</li>
                  <li className="flex items-start gap-2"><span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />High population density straining existing capacity</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Stat({ label, value, color = 'text-navy-900' }) {
  return (
    <div className="p-3 rounded-lg bg-gray-50">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-sm font-semibold mt-0.5 ${color}`}>{value}</p>
    </div>
  );
}
