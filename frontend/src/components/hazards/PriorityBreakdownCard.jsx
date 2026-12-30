import React from 'react';
import { Info } from 'lucide-react';
import { getPriorityStyle } from '../../utils/priority';

export function PriorityBreakdownCard({ score, band, breakdown }) {
  const style = getPriorityStyle(band);

  if (!breakdown) return null;

  const rows = [
    {
      label: 'Reported Severity',
      points: breakdown.severity?.points ?? 0,
      max: breakdown.severity?.max ?? 40,
      note: `Severity level: ${breakdown.severity?.value || 'low'}`
    },
    {
      label: 'Community Verification',
      points: breakdown.verification?.points ?? 0,
      max: breakdown.verification?.max ?? 25,
      note: `${breakdown.verification?.confirmVotes ?? 0} confirm · ${
        breakdown.verification?.disputeVotes ?? 0
      } dispute${breakdown.verification?.verifiedBonus ? ' · +5 verified bonus' : ''}`
    },
    {
      label: 'Hazard Age',
      points: breakdown.age?.points ?? 0,
      max: breakdown.age?.max ?? 20,
      note: breakdown.age?.isTerminal
        ? 'Stopped (hazard is resolved or rejected)'
        : `${breakdown.age?.ageDays ?? 0} day(s) active (+2 pts/day, capped at 20)`
    },
    {
      label: 'Location Vulnerability',
      points: breakdown.vulnerability?.points ?? 0,
      max: breakdown.vulnerability?.max ?? 15,
      note:
        breakdown.vulnerability?.status === 'matched' && breakdown.vulnerability?.place
          ? `${breakdown.vulnerability.distanceMeters}m from ${breakdown.vulnerability.place.name} (${breakdown.vulnerability.place.type})`
          : breakdown.vulnerability?.status === 'not_covered'
            ? 'Outside curated Hyderabad reference zone — not evaluated'
            : 'No school/hospital within 300m in reference dataset'
    }
  ];

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Priority Score Breakdown</h2>
          <p className="text-xs text-slate-500">Transparent weighted formula (0–100 scale)</p>
        </div>
        <div className={`rounded-xl border px-3.5 py-2 text-center ${style.badge}`}>
          <span className="block font-mono text-2xl font-bold leading-none">{score}</span>
          <span className="mt-1 block text-[11px] font-semibold uppercase tracking-wide">
            {band}
          </span>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {rows.map((row) => {
          const pct = row.max > 0 ? Math.min(100, Math.round((row.points / row.max) * 100)) : 0;
          return (
            <div key={row.label}>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-slate-800">{row.label}</span>
                <span className="font-mono font-semibold text-slate-700">
                  {row.points} / {row.max}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">{row.note}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>
          Location vulnerability uses a static curated Hyderabad subset of schools and hospitals
          (not a live municipal feed). It is never applied outside the covered city bounds.
        </span>
      </div>
    </div>
  );
}
