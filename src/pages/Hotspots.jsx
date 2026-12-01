import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import {
  TrendingUp, AlertTriangle, Layers, Info, SlidersHorizontal, MapPin,
} from 'lucide-react';
import Modal from '@/components/Modal';
import WardLeafletMap from '@/components/WardLeafletMap';
import { SeverityBadge, RepeatBadge } from '@/components/Badges';
import { api } from '@/services/api';
import { useGlobalFilters } from '@/context/FilterContext';
import { useReferenceData, LoadingSpinner, ErrorState } from '@/hooks/useApi';

const tooltipStyle = {
  contentStyle: { borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '12px' },
};

const DENSITY_COLORS = {
  High: {
    fill: '#fee2e2',
    hoverFill: '#fecaca',
    stroke: '#dc2626',
    text: '#991b1b',
    labelClass: 'text-red-700',
    barClass: 'bg-red-500',
  },
  Medium: {
    fill: '#fef3c7',
    hoverFill: '#fde68a',
    stroke: '#d97706',
    text: '#92400e',
    labelClass: 'text-amber-700',
    barClass: 'bg-amber-500',
  },
  Low: {
    fill: '#effcf7',
    hoverFill: '#d1fae5',
    stroke: '#0d9488',
    text: '#0f766e',
    labelClass: 'text-teal-700',
    barClass: 'bg-teal-500',
  },
};

export default function Hotspots() {
  const { dateRange, setDateRange, dateRangeParam, dateRangeOptions } = useGlobalFilters();
  const { reference } = useReferenceData();
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [wardData, setWardData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedWard, setSelectedWard] = useState(null);
  const [hoveredWard, setHoveredWard] = useState(null);

  const fetchHotspots = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getHotspots({
        dateRange: dateRangeParam,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        dept: deptFilter !== 'all' ? deptFilter : undefined,
      });
      if (!Array.isArray(data)) {
        throw new Error('Unexpected response format from /api/hotspots');
      }
      setWardData(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [dateRangeParam, categoryFilter, deptFilter]);

  useEffect(() => {
    fetchHotspots();
  }, [fetchHotspots]);

  const wardTrend = useMemo(() => {
    if (!selectedWard) return [];
    const w = wardData.find((d) => d.id === selectedWard);
    if (!w || !Array.isArray(w.trend)) return [];
    return w.trend.map((v, i) => ({ name: `W${i + 1}`, complaints: v }));
  }, [selectedWard, wardData]);

  const selected = wardData.find((w) => w.id === selectedWard) || null;
  const activeHover = wardData.find((w) => w.id === hoveredWard) || null;

  const topAffectedWards = useMemo(
    () =>
      [...wardData]
        .sort((a, b) => b.total - a.total || b.repeats - a.repeats)
        .slice(0, 5),
    [wardData],
  );

  const maxTotal = useMemo(
    () => Math.max(...wardData.map((w) => w.total), 1),
    [wardData],
  );

  const hasRepresentativeBoundaries = useMemo(
    () => wardData.length > 0 && wardData.some((w) => w.isRepresentativeBoundary),
    [wardData],
  );

  const missingGeoData = useMemo(
    () =>
      wardData.length > 0 &&
      wardData.some((w) => w.hasCoordinates === false || w.hasBoundaries === false),
    [wardData],
  );

  const categories = reference?.categories || [];
  const departments = reference?.departments || [];
  const hasSecondaryFilters = categoryFilter !== 'all' || deptFilter !== 'all';

  if (loading) return <LoadingSpinner label="Loading ward hotspots…" />;
  if (error) return <ErrorState error={error} onRetry={fetchHotspots} />;

  return (
    <div className="space-y-5">
      {/* Filters: Date range, Category, Department */}
      <div className="card p-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 bg-gray-100 rounded-lg p-1 w-fit">
            {dateRangeOptions.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setDateRange(t.value)}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  dateRange === t.value
                    ? 'bg-white text-navy-800 shadow-sm'
                    : 'text-gray-500 hover:text-navy-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by complaint category"
              className="select text-sm py-2 w-auto min-w-[170px]"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="select text-sm py-2 w-auto min-w-[180px]"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>

            {hasSecondaryFilters && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('all');
                  setDeptFilter('all');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm text-gray-500 hover:text-navy-700 rounded-lg hover:bg-gray-50 whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Interactive Ward / Zone Choropleth Map */}
        <div className="card p-5 lg:col-span-2 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-navy-900">
                Ward & Zone Complaint Density Map
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {dateRange} · Click any ward to inspect resolved, pending, and repeat counts
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-navy-800">
              {Object.entries(DENSITY_COLORS).map(([level, style]) => (
                <span key={level} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ background: style.fill, border: `1px solid ${style.stroke}` }}
                  />
                  {level} Density
                </span>
              ))}
            </div>
          </div>

          {missingGeoData ? (
            <div className="flex items-start gap-2.5 p-3 mb-4 rounded-lg bg-navy-50 border border-navy-100 text-xs text-navy-700">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-navy-600" />
              <p>
                <span className="font-semibold">Coordinates unavailable:</span> Ward latitude/longitude coordinates are not available from the backend dataset.
              </p>
            </div>
          ) : hasRepresentativeBoundaries && (
            <div className="flex items-start gap-2.5 p-3 mb-4 rounded-lg bg-navy-50 border border-navy-100 text-xs text-navy-700">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-navy-600" />
              <p>
                <span className="font-semibold">India municipal zone map:</span> Wards are mapped onto New Delhi, India municipal zone areas (North, Central, South, East, West) corresponding to each ward&apos;s recorded zone.
              </p>
            </div>
          )}

          {/* Interactive Leaflet Map (India - Ward & Zone Choropleth) */}
          <WardLeafletMap
            wardData={wardData}
            selectedWard={selectedWard}
            hoveredWard={hoveredWard}
            onSelectWard={setSelectedWard}
            onHoverWard={setHoveredWard}
          />

          {/* Live hover / interaction readout */}
          <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 min-h-[28px]">
            {activeHover ? (
              <>
                <span className="font-medium text-navy-800 inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-navy-600" />
                  {activeHover.name} · {activeHover.zone} Zone
                </span>
                <span className="tabular-nums text-navy-700">
                  {activeHover.total} total · {activeHover.resolved} resolved · {activeHover.pending} pending · {activeHover.repeats} repeat
                </span>
              </>
            ) : (
              <>
                <span>Hover a ward region to preview metrics or click to open full breakdown.</span>
                <span className="tabular-nums">
                  {wardData.reduce((sum, w) => sum + w.total, 0)} matching complaints across {wardData.length} wards
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top 5 Most Affected Wards */}
        <div className="card p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <h3 className="text-sm font-semibold text-navy-900">Top 5 Most Affected Wards</h3>
            </div>
            <span className="text-xs text-gray-400 tabular-nums">By volume</span>
          </div>

          {topAffectedWards.every((w) => w.total === 0) ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-sm text-gray-400">
              No complaints match the selected date, category, and department filters.
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {topAffectedWards.map((w, i) => {
                const palette = DENSITY_COLORS[w.densityLevel] || DENSITY_COLORS.Low;
                const widthPct = maxTotal > 0 ? Math.round((w.total / maxTotal) * 100) : 0;

                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWard(w.id)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      selectedWard === w.id
                        ? 'bg-navy-50 border-navy-200'
                        : 'border-gray-100 hover:bg-gray-50 hover:border-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-gray-100 text-navy-700 text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                          {i + 1}
                        </span>
                        <span className="text-sm font-medium text-navy-900 truncate">{w.name}</span>
                        <span className="text-xs text-gray-400 truncate">· {w.zone}</span>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${palette.labelClass}`}>
                        {w.densityLevel}
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${palette.barClass}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-2 text-xs text-gray-500 tabular-nums">
                      <span className="font-semibold text-navy-800">{w.total} total</span>
                      <span>·</span>
                      <span>{w.pending} pending</span>
                      <span>·</span>
                      <span>{w.resolved} resolved</span>
                      <span>·</span>
                      <span className="text-red-600 font-medium">{w.repeats} repeat</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Ward-wise distribution bar */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-navy-900 mb-4">Ward-wise Complaint Distribution</h3>
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={wardData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip {...tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
            <Bar dataKey="total" name="Total Complaints" fill="#3b66a5" radius={[4, 4, 0, 0]} barSize={20} />
            <Bar dataKey="resolved" name="Resolved" fill="#11a886" radius={[4, 4, 0, 0]} barSize={20} />
            <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={20} />
            <Bar dataKey="repeats" name="Repeat Complaints" fill="#dc2626" radius={[4, 4, 0, 0]} barSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Ward detail modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelectedWard(null)}
        title={selected?.name}
        subtitle={`${selected?.zone} Zone · Population ${selected?.pop?.toLocaleString()} · ${selected?.densityLevel} Density (${selected?.densityPer10k} per 10k)`}
        size="lg"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Total Complaints" value={selected.total} />
              <Stat label="Resolved Complaints" value={selected.resolved} color="text-teal-700" />
              <Stat label="Pending Complaints" value={selected.pending} color="text-amber-700" />
              <Stat label="Repeat Complaints" value={selected.repeats} color="text-red-600" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-gray-500">
              <span>Active Clusters: <strong className="text-navy-800 tabular-nums">{selected.clusters.length}</strong></span>
              <span className="inline-flex items-center gap-2">
                Severity: <SeverityBadge severity={selected.severity} />
              </span>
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
                  <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip {...tooltipStyle} />
                  <Line type="monotone" dataKey="complaints" stroke="#2c4f88" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Top categories */}
            <div>
              <h3 className="text-sm font-semibold text-navy-900 mb-2">Top Complaint Categories</h3>
              {selected.topCategories.length === 0 ? (
                <p className="text-sm text-gray-400">No complaints recorded for the selected filters.</p>
              ) : (
                <div className="space-y-2">
                  {selected.topCategories.map((cat) => (
                    <div key={cat.name} className="flex items-center justify-between p-3 rounded-lg bg-gray-50">
                      <span className="flex items-center gap-2 text-sm text-navy-800">
                        <span className="w-3 h-3 rounded-sm" style={{ background: cat.color }} />
                        {cat.name}
                      </span>
                      <span className="text-sm font-semibold text-navy-900 tabular-nums">{cat.count}</span>
                    </div>
                  ))}
                </div>
              )}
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
      <p className={`text-base font-semibold mt-0.5 tabular-nums ${color}`}>{value}</p>
    </div>
  );
}
