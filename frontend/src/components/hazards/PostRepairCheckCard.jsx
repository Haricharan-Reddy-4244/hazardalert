import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { formatRelativeDate } from '../../utils/formatters';

const OUTCOME_STYLES = {
  verified_fixed: {
    label: 'Verified Fixed',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: ShieldCheck
  },
  reopen: {
    label: 'Auto-Reopened',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: RotateCcw
  },
  awaiting_checks: {
    label: 'Awaiting Verification',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: CheckCircle2
  }
};

export function PostRepairCheckCard({
  hazardStatus,
  repairData,
  isAuthenticated,
  submitting,
  onSubmit
}) {
  const [note, setNote] = useState('');

  if (!repairData) return null;

  const summary = repairData.summary || {};
  const checks = repairData.checks || [];
  const myCheck = repairData.myCheck || null;
  const confirmedCount = summary.confirmedCount || 0;
  const brokenCount = summary.brokenCount || 0;
  const reopenCount = summary.reopenCount || 0;
  const round = summary.resolutionRound || 1;
  const totalChecks = confirmedCount + brokenCount;
  const confirmedPct = totalChecks > 0 ? Math.round((confirmedCount / totalChecks) * 100) : 0;
  const isResolved = hazardStatus === 'resolved';

  const outcomeKey =
    summary.outcome === 'reopen' || (!isResolved && reopenCount > 0)
      ? 'reopen'
      : summary.outcome === 'verified_fixed'
        ? 'verified_fixed'
        : 'awaiting_checks';
  const badge = OUTCOME_STYLES[outcomeKey];
  const BadgeIcon = badge.Icon;

  const minBroken = summary.rules?.MIN_BROKEN_TO_REOPEN ?? 2;

  const handleVerdict = async (verdict) => {
    const trimmed = note.trim();
    const ok = await onSubmit(verdict, trimmed);
    if (ok) {
      setNote('');
    }
  };

  return (
    <section
      aria-label="Closed-loop post-repair verification"
      className="card border-slate-200 p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-slate-900">
            Closed-Loop Post-Repair Verification
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Round #{round} citizen audit — confirms municipal fixes actually hold up on the ground.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          {reopenCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              <RotateCcw className="h-3 w-3" />
              Reopened ×{reopenCount}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
          >
            <BadgeIcon className="h-3 w-3" />
            {badge.label}
          </span>
        </div>
      </div>

      {/* Progress summary */}
      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-emerald-700">
            Confirmed Fixed: {confirmedCount}
          </span>
          <span className="text-rose-700">
            Still Broken: {brokenCount}
          </span>
        </div>
        <div
          className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-label="Post-repair verification balance"
          aria-valuenow={confirmedPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {totalChecks > 0 ? (
            <div className="flex h-full w-full">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${confirmedPct}%` }}
              />
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${100 - confirmedPct}%` }}
              />
            </div>
          ) : (
            <div className="h-full w-0 bg-slate-300" />
          )}
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Auto-reopens if {minBroken}+ citizens report Still Broken and outnumber Confirmed Fixed.
        </p>
      </div>

      {/* Citizen action controls */}
      {isResolved ? (
        myCheck ? (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-xs font-medium ${
              myCheck.verdict === 'confirmed_fixed'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            You verified Round #{myCheck.resolutionRound} as{' '}
            <strong>
              {myCheck.verdict === 'confirmed_fixed' ? 'Confirmed Fixed' : 'Still Broken'}
            </strong>
            {myCheck.note ? ` — "${myCheck.note}"` : '.'}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="repair-check-note" className="block text-xs font-semibold text-slate-700">
                Optional field note (max 280 chars)
              </label>
              <input
                id="repair-check-note"
                type="text"
                maxLength={280}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={submitting}
                placeholder="e.g., Fresh asphalt looks solid / Grate still missing after rain..."
                className="input-field mt-1"
              />
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleVerdict('confirmed_fixed')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isAuthenticated ? 'Confirm Fixed' : 'Sign in to Confirm Fixed'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleVerdict('still_broken')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <AlertTriangle className="h-4 w-4" />
                {isAuthenticated ? 'Still Broken — Reopen' : 'Sign in to Report Still Broken'}
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          This hazard was previously marked resolved and reopened for municipal re-inspection. Once
          admins mark it resolved again, Round #{round + 1} verification will open automatically.
        </div>
      )}

      {/* Recent community checks */}
      {checks.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Recent Checks (Round #{round})
          </h3>
          <ul className="mt-2.5 space-y-2">
            {checks.slice(0, 6).map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800">{c.checkerName}</span>
                  <span
                    className={`ml-2 font-semibold ${
                      c.verdict === 'confirmed_fixed' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {c.verdict === 'confirmed_fixed' ? 'Confirmed Fixed' : 'Still Broken'}
                  </span>
                  {c.note && <p className="mt-0.5 text-slate-600">{c.note}</p>}
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {formatRelativeDate(c.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
