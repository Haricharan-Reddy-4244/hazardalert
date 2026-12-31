import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, Info, Loader2, TrendingUp } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import { PriorityBadge } from '../ui/Badges';
import { ErrorBanner } from '../ui/States';
import { CATEGORY_LABEL_MAP } from '../../utils/constants';
import { extractApiError } from '../../utils/formatters';

export function DispatchPlannerCard({ refreshKey }) {
  const [crewUnits, setCrewUnits] = useState(5);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPlan = useCallback(async (units) => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.dispatchPlan(units);
      setPlan(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to compute dispatch plan.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => loadPlan(crewUnits), 180);
    return () => window.clearTimeout(timer);
  }, [crewUnits, refreshKey, loadPlan]);

  return (
    <div className="card mt-5 p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-signal-600">
            <Cpu className="h-4 w-4" />
            0/1 Knapsack DP Optimizer
          </div>
          <h2 className="mt-1 text-lg font-extrabold text-slate-900">
            Optimal Crew Dispatch Planner
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Selects the highest-impact subset of active MongoDB hazards that fits your daily crew
            capacity — compared against FIFO and greedy baselines.
          </p>
        </div>

        <div className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <label htmlFor="crew-slider">Available crew-units</label>
            <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-white">
              {crewUnits}
            </span>
          </div>
          <input
            id="crew-slider"
            type="range"
            min={1}
            max={12}
            value={crewUnits}
            onChange={(e) => setCrewUnits(Number(e.target.value))}
            className="mt-2.5 w-full accent-orange-600"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
            <span>1</span>
            <span>6</span>
            <span>12</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-5">
          <ErrorBanner message={error} onRetry={() => loadPlan(crewUnits)} />
        </div>
      )}

      {loading && !plan ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-signal-500" />
          Computing optimal dispatch plan...
        </div>
      ) : plan ? (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-4">
            <MetricBox
              label="DP Optimal Risk Reduced"
              value={plan.optimal.totalRiskReduced}
              sub={`${plan.optimal.count} hazards · ${plan.optimal.usedCrews}/${plan.crewUnits} crews`}
              accent="text-emerald-700"
            />
            <MetricBox
              label="Oldest-First (FIFO)"
              value={plan.comparisons.fifoRiskReduced}
              sub={`${plan.comparisons.fifoCount} hazards selected`}
            />
            <MetricBox
              label="Priority-First Greedy"
              value={plan.comparisons.greedyRiskReduced}
              sub={`${plan.comparisons.greedyCount} hazards selected`}
            />
            <MetricBox
              label="Gain vs FIFO"
              value={
                plan.comparisons.gainVsFifoPts >= 0
                  ? `+${plan.comparisons.gainVsFifoPts}`
                  : `${plan.comparisons.gainVsFifoPts}`
              }
              sub={`${plan.comparisons.gainVsFifoPct >= 0 ? '+' : ''}${plan.comparisons.gainVsFifoPct}% more risk reduced`}
              accent="text-signal-600"
              icon={TrendingUp}
            />
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Recommended Dispatch Batch ({plan.optimal.count})
              </h3>
              {loading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" /> Updating...
                </span>
              )}
            </div>

            {plan.optimal.selected.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No active hazards fit within {plan.crewUnits} crew-unit(s).
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                {plan.optimal.selected.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/hazards/${item.id}`}
                        className="font-semibold text-slate-900 hover:text-signal-600"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {CATEGORY_LABEL_MAP[item.category] || item.category}
                        {item.address ? ` · ${item.address}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {item.effortUnits} crew{item.effortUnits > 1 ? 's' : ''}
                      </span>
                      <PriorityBadge band={item.priorityBand} score={item.priorityScore} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              <strong>Heuristic transparency:</strong> {plan.disclaimer} Effort weights:
              open_manhole/accident/obstruction/pothole/other = 1, fallen_tree/waterlogging = 2,
              road_damage = 3.
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}

function MetricBox({ label, value, sub, accent = 'text-slate-900', icon: Icon = null }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-signal-500" />}
      </div>
      <p className={`mt-1 font-mono text-2xl font-bold ${accent}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>
    </div>
  );
}
