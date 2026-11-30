import { AlertTriangle, MapPin, Clock, ArrowRight } from 'lucide-react';
import { SeverityBadge } from './Badges';

export default function InsightCard({ insight, onView }) {
  const dotColor = {
    Critical: 'bg-red-500',
    High: 'bg-amber-500',
    Medium: 'bg-navy-400',
    Low: 'bg-gray-400',
  };

  return (
    <div className="card p-4 hover:shadow-card-hover transition-all hover:border-navy-200">
      <div className="flex items-start gap-3">
        <span className={`w-2 h-2 rounded-full mt-2 shrink-0 ${dotColor[insight.severity]}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-navy-800 leading-relaxed">{insight.text}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> {insight.location}
            </span>
            <span className="inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> {insight.count} complaints
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {insight.period}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <SeverityBadge severity={insight.severity} />
            <button
              onClick={() => onView?.(insight)}
              className="inline-flex items-center gap-1 text-sm font-medium text-navy-700 hover:text-teal-600"
            >
              View Analysis <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
