import { TrendingUp, TrendingDown } from 'lucide-react';
import { Sparkline } from './Sparkline';

const colorMap = {
  navy: { bg: 'bg-navy-50', text: 'text-navy-700', stroke: '#2c4f88' },
  teal: { bg: 'bg-teal-50', text: 'text-teal-700', stroke: '#07876c' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-700', stroke: '#dd6a02' },
  red: { bg: 'bg-red-50', text: 'text-red-700', stroke: '#dc2626' },
};

export default function StatCard({ kpi }) {
  const c = colorMap[kpi.color] || colorMap.navy;
  const isBadTrend = kpi.trendBad;
  const trendUp = kpi.trend === 'up';
  const TrendIcon = trendUp ? TrendingUp : TrendingDown;
  const trendColor = isBadTrend
    ? trendUp
      ? 'text-red-600 bg-red-50'
      : 'text-teal-600 bg-teal-50'
    : trendUp
    ? 'text-teal-600 bg-teal-50'
    : 'text-amber-600 bg-amber-50';

  return (
    <div className="card p-5 hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-gray-500 font-medium">{kpi.label}</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-navy-900 tabular-nums">{kpi.value}</span>
            {kpi.sub && <span className="text-xs text-gray-400">{kpi.sub}</span>}
          </div>
        </div>
        <div className={`shrink-0 rounded-lg p-2 ${c.bg}`}>
          <Sparkline data={kpi.spark} color={c.stroke} />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold ${trendColor}`}>
          <TrendIcon className="w-3 h-3" />
          {kpi.change > 0 ? '+' : ''}
          {kpi.change}%
        </span>
        <span className="text-xs text-gray-400">vs previous period</span>
      </div>
    </div>
  );
}
