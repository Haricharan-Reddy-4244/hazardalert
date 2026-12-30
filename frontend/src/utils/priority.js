export const PRIORITY_STYLE = {
  Critical: {
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-600',
    hex: '#b91c1c',
    bar: 'bg-red-600'
  },
  High: {
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
    dot: 'bg-orange-600',
    hex: '#c2410c',
    bar: 'bg-orange-500'
  },
  Medium: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    hex: '#b45309',
    bar: 'bg-amber-500'
  },
  Low: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-600',
    hex: '#15803d',
    bar: 'bg-emerald-600'
  }
};

export const STATUS_STYLE = {
  reported: 'bg-slate-100 text-slate-700 border-slate-200',
  pending_verification: 'bg-sky-50 text-sky-700 border-sky-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  resolved: 'bg-teal-50 text-teal-700 border-teal-200',
  disputed: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200'
};

export const SEVERITY_STYLE = {
  critical: 'text-red-700 bg-red-50 border-red-200',
  high: 'text-orange-700 bg-orange-50 border-orange-200',
  medium: 'text-amber-800 bg-amber-50 border-amber-200',
  low: 'text-emerald-700 bg-emerald-50 border-emerald-200'
};

export function getPriorityStyle(band) {
  return PRIORITY_STYLE[band] || PRIORITY_STYLE.Low;
}
