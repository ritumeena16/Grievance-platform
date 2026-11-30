const statusStyles = {
  'Pending Review': 'bg-amber-50 text-amber-700 border-amber-200',
  'Under Investigation': 'bg-navy-50 text-navy-700 border-navy-200',
  'In Progress': 'bg-teal-50 text-teal-700 border-teal-200',
  Resolved: 'bg-gray-100 text-gray-600 border-gray-200',
  Escalated: 'bg-red-50 text-red-700 border-red-200',
  Approved: 'bg-teal-50 text-teal-700 border-teal-200',
  Completed: 'bg-gray-100 text-gray-600 border-gray-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
};

const priorityStyles = {
  Low: 'bg-gray-100 text-gray-600 border-gray-200',
  Medium: 'bg-navy-50 text-navy-700 border-navy-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Critical: 'bg-red-50 text-red-700 border-red-200',
};

const severityStyles = {
  Low: 'bg-gray-100 text-gray-600 border-gray-200',
  Medium: 'bg-navy-50 text-navy-700 border-navy-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Critical: 'bg-red-50 text-red-700 border-red-200',
};

const repeatStyles = {
  New: 'bg-teal-50 text-teal-700 border-teal-200',
  Repeat: 'bg-red-50 text-red-700 border-red-200',
  Duplicate: 'bg-amber-50 text-amber-700 border-amber-200',
};

const confidenceStyles = {
  High: 'bg-teal-50 text-teal-700 border-teal-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-gray-100 text-gray-600 border-gray-200',
};

export function StatusBadge({ status }) {
  const cls = statusStyles[status] || 'bg-gray-100 text-gray-600 border-gray-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${cls}`}>
      {status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const cls = priorityStyles[priority] || priorityStyles.Low;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${cls}`}>
      {priority}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const cls = severityStyles[severity] || severityStyles.Low;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${cls}`}>
      {severity}
    </span>
  );
}

export function RepeatBadge({ type }) {
  const cls = repeatStyles[type] || repeatStyles.New;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${cls}`}>
      {type}
    </span>
  );
}

export function ConfidenceBadge({ level }) {
  const cls = confidenceStyles[level] || confidenceStyles.Low;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium border ${cls}`}>
      {level} Confidence
    </span>
  );
}
