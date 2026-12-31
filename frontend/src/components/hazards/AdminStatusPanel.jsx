import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { STATUS_LABEL_MAP } from '../../utils/constants';

export function AdminStatusPanel({
  allowedNextStatuses,
  nextStatus,
  reason,
  submitting,
  onNextStatusChange,
  onReasonChange,
  onSubmit
}) {
  if (!allowedNextStatuses || allowedNextStatuses.length === 0) return null;

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-signal-600" />
        <h2 className="text-sm font-bold text-slate-900">Admin Status Control</h2>
      </div>

      <div>
        <label
          htmlFor="admin-next-status"
          className="mb-1 block text-xs font-semibold text-slate-600"
        >
          Next valid lifecycle status
        </label>
        <select
          id="admin-next-status"
          value={nextStatus}
          onChange={(e) => onNextStatusChange(e.target.value)}
          className="input-field"
        >
          {allowedNextStatuses.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL_MAP[s] || s}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="admin-reason" className="mb-1 block text-xs font-semibold text-slate-600">
          Audit note {nextStatus === 'rejected' ? '(required)' : '(optional)'}
        </label>
        <textarea
          id="admin-reason"
          rows={2}
          maxLength={400}
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          placeholder="Record inspection note, repair ticket, or rejection reason..."
          className="input-field"
        />
      </div>

      <button type="submit" disabled={submitting} className="btn-primary w-full">
        {submitting ? 'Updating...' : 'Apply Status Transition'}
      </button>
    </form>
  );
}
