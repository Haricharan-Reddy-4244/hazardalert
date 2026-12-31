import React from 'react';
import { History } from 'lucide-react';
import { STATUS_LABEL_MAP } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';

export function StatusHistoryTimeline({ history = [] }) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-2">
        <History className="h-4 w-4 text-slate-500" />
        <h2 className="text-sm font-bold text-slate-900">Resolution &amp; Status History</h2>
      </div>

      <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4">
        {history
          .slice()
          .reverse()
          .map((entry, idx) => (
            <li key={`${entry.toStatus}_${idx}`} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-signal-500" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900">
                  {entry.fromStatus
                    ? `${STATUS_LABEL_MAP[entry.fromStatus] || entry.fromStatus} → ${
                        STATUS_LABEL_MAP[entry.toStatus] || entry.toStatus
                      }`
                    : STATUS_LABEL_MAP[entry.toStatus] || entry.toStatus}
                </span>
                <span className="text-slate-400">{formatDateTime(entry.timestamp)}</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {entry.reason || 'Status updated'} — <em>{entry.changedByName}</em>
              </p>
            </li>
          ))}
      </ol>
    </div>
  );
}
