import React from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../ui/Badges';
import { CATEGORY_LABEL_MAP, HAZARD_STATUSES } from '../../utils/constants';
import { formatRelativeDate } from '../../utils/formatters';

export function AdminQueueTable({
  hazards,
  search,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
  onQuickStatus
}) {
  return (
    <div className="card mt-5 overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter queue by title or address..."
            className="input-field pl-9"
          />
        </div>
        <select
          aria-label="Filter queue by status"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="input-field sm:w-56"
        >
          <option value="">All Statuses</option>
          {HAZARD_STATUSES.map((st) => (
            <option key={st.value} value={st.value}>
              {st.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Hazard</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Votes</th>
              <th className="px-4 py-3">Age</th>
              <th className="px-4 py-3 text-right">Quick Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {hazards.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No hazard reports match this filter.
                </td>
              </tr>
            ) : (
              hazards.map((h) => (
                <tr key={h.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link
                      to={`/hazards/${h.id}`}
                      className="font-semibold text-slate-900 hover:text-signal-600"
                    >
                      {h.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_LABEL_MAP[h.category] || h.category}
                      {h.address ? ` · ${h.address}` : ''}
                    </p>
                    {h.reopenCount > 0 && (
                      <span className="mt-1 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        Reopened ×{h.reopenCount}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge band={h.priorityBand} score={h.priorityScore} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={h.status} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    +{h.confirmCount || 0} / -{h.disputeCount || 0}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {formatRelativeDate(h.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {['reported', 'pending_verification', 'disputed'].includes(h.status) && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(h.id, 'verified')}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          Verify
                        </button>
                      )}
                      {h.status === 'verified' && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(h.id, 'in_progress')}
                          className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Start Work
                        </button>
                      )}
                      {(h.status === 'verified' || h.status === 'in_progress') && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(h.id, 'resolved')}
                          className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                        >
                          Resolve
                        </button>
                      )}
                      {['reported', 'pending_verification', 'disputed'].includes(h.status) && (
                        <button
                          type="button"
                          onClick={() => onQuickStatus(h.id, 'rejected')}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Reject
                        </button>
                      )}
                      <Link
                        to={`/hazards/${h.id}`}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Manage
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
