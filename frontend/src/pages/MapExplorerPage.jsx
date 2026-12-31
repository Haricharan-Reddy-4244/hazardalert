import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, RefreshCw, Route, X } from 'lucide-react';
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

  const [corridorMode, setCorridorMode] = useState(false);
  const [corridorPoints, setCorridorPoints] = useState([]);
  const [corridorResult, setCorridorResult] = useState(null);
  const [corridorLoading, setCorridorLoading] = useState(false);

  const handleCorridorPick = async (pos) => {
    const next = corridorPoints.length >= 2 ? [pos] : [...corridorPoints, pos];
    setCorridorPoints(next);
    if (next.length < 2) {
      setCorridorResult(null);
      return;
    }
    setCorridorLoading(true);
    try {
      const res = await hazardApi.corridorSafety({
        startLat: next[0].lat,
        startLng: next[0].lng,
        endLat: next[1].lat,
        endLng: next[1].lng,
        corridorMeters: 350
      });
      setCorridorResult(res);
    } catch (err) {
      setError(extractApiError(err, 'Failed to check corridor safety.'));
    } finally {
      setCorridorLoading(false);
    }
  };

  const toggleCorridorMode = () => {
    if (corridorMode) {
      setCorridorMode(false);
      setCorridorPoints([]);
      setCorridorResult(null);
    } else {
      setCorridorMode(true);
      setCorridorPoints([]);
      setCorridorResult(null);
    }
  };

  const corridorColor = !corridorResult
    ? '#2563eb'
    : corridorResult.safetyScore >= 70
      ? '#16a34a'
      : corridorResult.safetyScore >= 40
        ? '#ea580c'
        : '#dc2626';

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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleCorridorMode}
            className={corridorMode ? 'btn-primary' : 'btn-secondary'}
          >
            {corridorMode ? <X className="h-4 w-4" /> : <Route className="h-4 w-4" />}
            {corridorMode ? 'Exit Route Check' : 'Check Route Safety'}
          </button>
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

      {corridorMode && (
        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-blue-950">
              {corridorPoints.length === 0 && 'Step 1/2: Click your Start point (A) on the map.'}
              {corridorPoints.length === 1 && 'Step 2/2: Click your Destination (B) on the map.'}
              {corridorPoints.length === 2 &&
                (corridorLoading
                  ? 'Scoring active hazards within 350m of corridor...'
                  : 'Corridor evaluated — click anywhere to start a new check.')}
            </p>
            {corridorPoints.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCorridorPoints([]);
                  setCorridorResult(null);
                }}
                className="text-xs font-semibold text-blue-800 underline"
              >
                Reset points
              </button>
            )}
          </div>

          {corridorResult && (
            <div className="mt-3 flex flex-wrap items-center gap-4 rounded-lg border border-blue-200 bg-white p-3.5 text-xs">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg font-mono text-lg font-extrabold text-white"
                  style={{ backgroundColor: corridorColor }}
                >
                  {corridorResult.grade}
                </span>
                <div>
                  <p className="font-mono text-sm font-bold text-slate-900">
                    Safety {corridorResult.safetyScore}/100
                  </p>
                  <p className="text-slate-500">
                    {corridorResult.routeLengthKm} km · {corridorResult.hazardCount} active hazard(s) within {corridorResult.corridorMeters}m
                  </p>
                </div>
              </div>
              <p className="ml-auto max-w-sm text-[11px] text-slate-500">
                {corridorResult.disclaimer}
              </p>
            </div>
          )}
        </div>
      )}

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
            <HazardMapView
              hazards={hazards}
              heightClass="h-[540px]"
              corridorMode={corridorMode}
              corridorPoints={corridorPoints}
              corridorColor={corridorColor}
              onCorridorPick={handleCorridorPick}
            />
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
