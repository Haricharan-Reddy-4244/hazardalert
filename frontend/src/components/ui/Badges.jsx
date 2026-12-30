import React from 'react';
import { getPriorityStyle, STATUS_STYLE, SEVERITY_STYLE } from '../../utils/priority';
import { STATUS_LABEL_MAP } from '../../utils/constants';

export function PriorityBadge({ band, score, showScore = true }) {
  const style = getPriorityStyle(band);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {band}
      {showScore && typeof score === 'number' && (
        <span className="font-mono text-[11px] opacity-85">· {score}</span>
      )}
    </span>
  );
}

export function StatusBadge({ status }) {
  const cls = STATUS_STYLE[status] || STATUS_STYLE.reported;
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {STATUS_LABEL_MAP[status] || status}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const key = String(severity || '').toLowerCase();
  const cls = SEVERITY_STYLE[key] || SEVERITY_STYLE.low;
  const label = key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Low';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}
