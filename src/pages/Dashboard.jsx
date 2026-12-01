import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { Lightbulb, ArrowUpRight, TrendingUp, AlertCircle } from 'lucide-react';
import StatCard from '@/components/StatCard';
import InsightCard from '@/components/InsightCard';
import { api } from '@/services/api';
import { useGlobalFilters } from '@/context/FilterContext';
import { LoadingSpinner, ErrorState } from '@/hooks/useApi';

const granularityOptions = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

function ChartCard({ title, subtitle, action, children, className = '' }) {
  return (
    <div className={`card p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

const tooltipStyle = {
  contentStyle: {
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    boxShadow: '0 4px 12px -2px rgb(16 24 40 / 0.08)',
    fontSize: '12px',
  },
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { dateRangeParam } = useGlobalFilters();
  const [granularity, setGranularity] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const d = await api.getDashboard(granularity, { dateRange: dateRangeParam });
        if (!cancelled) setData(d);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [granularity, dateRangeParam]);

  async function refetch() {
    try {
      setLoading(true);
      setError(null);
      const d = await api.getDashboard(granularity, { dateRange: dateRangeParam });
      setData(d);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return <LoadingSpinner label="Loading dashboard…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const { kpis, complaintVolumeTrend: volumeData, categoryDistribution: categoryData, departmentPerformance: deptData, emergingIssues } = data;

  const newVsRepeat = [
    { name: 'New Complaints', value: kpis[0].value - kpis[1].value, color: '#2c4f88' },
    { name: 'Repeat Complaints', value: kpis[1].value, color: '#dd6a02' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <StatCard key={kpi.label} kpi={kpi} />
        ))}
      </div>

      {/* Row 1: Volume trend + Category distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard
          title="Complaint Volume Trend"
          subtitle="New vs repeat complaints over time"
          className="lg:col-span-2"
          action={
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              {granularityOptions.map((g) => (
                <button
                  key={g.value}
                  onClick={() => setGranularity(g.value)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    granularity === g.value ? 'bg-white text-navy-800 shadow-sm' : 'text-gray-500 hover:text-navy-700'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={volumeData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="newGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2c4f88" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#2c4f88" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="repeatGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#dd6a02" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#dd6a02" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <Tooltip {...tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Area type="monotone" dataKey="new" name="New" stroke="#2c4f88" strokeWidth={2} fill="url(#newGrad)" />
              <Area type="monotone" dataKey="repeat" name="Repeat" stroke="#dd6a02" strokeWidth={2} fill="url(#repeatGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Category Distribution" subtitle="Complaints by category">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={categoryData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={90}
                paddingAngle={2}
                dataKey="value"
              >
                {categoryData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip {...tooltipStyle} />
              <Legend
                wrapperStyle={{ fontSize: '11px' }}
                layout="horizontal"
                verticalAlign="bottom"
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 2: Dept performance + New vs Repeat */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard
          title="Department Performance"
          subtitle="Complaint volume & repeat rate by department"
          className="lg:col-span-2"
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={deptData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip {...tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar yAxisId="left" dataKey="complaints" name="Complaints" fill="#2c4f88" radius={[4, 4, 0, 0]} barSize={28} />
              <Bar yAxisId="right" dataKey="repeatRate" name="Repeat Rate %" fill="#2cc5a0" radius={[4, 4, 0, 0]} barSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="New vs Repeat" subtitle="Complaint breakdown">
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={newVsRepeat} cx="50%" cy="50%" outerRadius={80} dataKey="value">
                {newVsRepeat.map((e) => (
                  <Cell key={e.name} fill={e.color} />
                ))}
              </Pie>
              <Tooltip {...tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-2 mt-2">
            {newVsRepeat.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-gray-600">
                  <span className="w-3 h-3 rounded-sm" style={{ background: d.color }} />
                  {d.name}
                </span>
                <span className="font-semibold text-navy-900 tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* Emerging issues + Priority insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-navy-900">Emerging Issues</h3>
            </div>
            <span className="text-xs text-gray-500">Recently increasing</span>
          </div>
          <div className="space-y-3">
            {emergingIssues.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">No emerging issues detected.</p>
            ) : (
              emergingIssues.slice(0, 4).map((issue) => {
                const change = issue.count * 2;
                return (
                  <div key={issue.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-navy-800 truncate">{issue.text}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{issue.location}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-3">
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                        <ArrowUpRight className="w-3 h-3" />+{change}%
                      </span>
                      <span className="text-sm font-semibold text-navy-900 tabular-nums">{issue.count}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-semibold text-navy-900">Priority Insights</h3>
            </div>
            <span className="text-xs text-gray-500">AI-generated</span>
          </div>
          <div className="space-y-3">
            {emergingIssues.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">No priority insights available.</p>
            ) : (
              emergingIssues.map((insight) => (
                <InsightCard
                  key={insight.id}
                  insight={insight}
                  onView={() => navigate('/root-cause')}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-navy-50 border border-navy-100 text-xs text-navy-700">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          Insights are generated from complaint pattern analysis and are evidence-supported hypotheses, not confirmed diagnoses.
          Administrative field verification is required before implementing preventive actions.
        </p>
      </div>
    </div>
  );
}
