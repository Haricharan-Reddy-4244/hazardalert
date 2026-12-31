import React, { useEffect } from 'react';

export function RejectReportModal({
  open,
  reason,
  error,
  submitting,
  onReasonChange,
  onSubmit,
  onCancel
}) {
  useEffect(() => {
    if (!open || submitting) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-modal-title"
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated"
      >
        <h2 id="reject-modal-title" className="text-base font-bold text-slate-900">
          Reject Hazard Report
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Provide a clear reason for the reporter and audit trail (minimum 5 characters).
        </p>
        <textarea
          rows={3}
          maxLength={400}
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          placeholder="e.g., Duplicate of an active report on the same street block."
          className="input-field mt-4"
          autoFocus
        />
        {error && (
          <p role="alert" className="mt-2 text-xs font-medium text-red-600">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-danger">
            {submitting ? 'Rejecting...' : 'Confirm Rejection'}
          </button>
        </div>
      </form>
    </div>
  );
}
