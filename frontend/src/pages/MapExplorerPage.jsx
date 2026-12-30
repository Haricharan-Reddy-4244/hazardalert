import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, RefreshCw } from 'lucide-react';
import { hazardApi } from '../api/hazardApi';
import { useSocket } from '../context/SocketContext';
import { HazardMapView } from '../components/map/HazardMapView';
import { PriorityBadge, StatusBadge } from '../components/ui/Badges';
import { ErrorBanner, LoadingState } from '../components/ui/States';
import {
  HAZARD_CATEGORIES,
  HAZARD_STATUSES,
  PRIORITY_BANDS,
  CATEGORY_LABEL_MAP
} from '../utils/constants';
import { PRIORITY_STYLE } from '../utils/priority';
import { extractApiError } from '../utils/formatters';

export function MapExplorerPage() {
  const { lastEvent } = useSocket();
  const [filters, setFilters] = useState({ category: '', status: '', priorityBand: '' });
  const [hazards, setHazards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const data = await hazardApi.map(clean);
      setHazards(data.hazards || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load map markers.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadMap();
  }, [loadMap, lastEvent]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Interactive Hazard Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Numbered pins show each report&apos;s live priority score (0–100). Click any marker to
            inspect or verify.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={loadMap} className="btn-secondary">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <Link to="/report" className="btn-accent">
            <PlusCircle className="h-4 w-4" />
            Report Hazard
          </Link>
        </div>
      </div>

      {/* Filters & Legend */}
      <div className="card mt-6 p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="input-field"
          >
            <option value="">All Categories</option>
            {HAZARD_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            className="input-field"
          >
            <option value="">All Statuses</option>
            {HAZARD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority band"
            value={filters.priorityBand}
            onChange={(e) => setFilters((f) => ({ ...f, priorityBand: e.target.value }))}
            className="input-field"
          >
            <option value="">All Priorities</option>
            {PRIORITY_BANDS.map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setFilters({ category: '', status: '', priorityBand: '' })}
            className="btn-secondary"
          >
            Clear Filters
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-medium text-slate-600">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            <span className="text-slate-500">Priority:</span>
            {PRIORITY_BANDS.map((band) => (
              <span key={band} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${PRIORITY_STYLE[band].dot}`} />
                {band}
              </span>
            ))}
          </div>
          <span className="font-mono text-slate-500">{hazards.length} markers</span>
        </div>
      </div>

      {error && (
        <div className="mt-6">
          <ErrorBanner message={error} onRetry={loadMap} />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {loading ? (
            <div className="card h-[540px] flex items-center justify-center">
              <LoadingState label="Loading hazard markers..." />
            </div>
          ) : (
            <HazardMapView hazards={hazards} heightClass="h-[540px]" />
          )}
        </div>

        <aside className="card flex max-h-[540px] flex-col overflow-hidden lg:col-span-4">
          <div className="border-b border-slate-200 px-4 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">Priority Queue</h2>
            <p className="text-xs text-slate-500">Top matching hazards on map</p>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {hazards.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">
                No hazards match the selected filters.
              </p>
            ) : (
              hazards.slice(0, 25).map((h) => (
                <Link
                  key={h.id}
                  to={`/hazards/${h.id}`}
                  className="block px-4 py-3.5 transition hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <PriorityBadge band={h.priorityBand} score={h.priorityScore} />
                    <StatusBadge status={h.status} />
                  </div>
                  <p className="mt-2 line-clamp-1 text-sm font-semibold text-slate-900">
                    {h.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {CATEGORY_LABEL_MAP[h.category] || h.category}
                    {h.address ? ` · ${h.address}` : ''}
                  </p>
                </Link>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
