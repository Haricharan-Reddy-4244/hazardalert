import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useDebounce } from '../hooks/useDebounce';
import { useHazards } from '../hooks/useHazards';
import { HazardCard } from '../components/hazards/HazardCard';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/States';
import {
  HAZARD_CATEGORIES,
  HAZARD_STATUSES,
  PRIORITY_BANDS,
  SEVERITY_OPTIONS,
  SORT_OPTIONS
} from '../utils/constants';

export function CitizenDashboardPage() {
  const { user, stats, refreshProfile } = useAuth();
  const { lastEvent } = useSocket();

  const [tab, setTab] = useState('all'); // 'all' | 'mine'
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);

  const [filters, setFilters] = useState({
    category: '',
    severity: '',
    status: '',
    priorityBand: '',
    sort: 'priority_desc',
    page: 1,
    limit: 9
  });

  const queryParams = {
    ...filters,
    search: debouncedSearch.trim() || undefined,
    mine: tab === 'mine' ? 'true' : undefined
  };

  const { hazards, pagination, loading, error, refetch } = useHazards(queryParams);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    if (lastEvent) refetch();
  }, [lastEvent, refetch]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const resetFilters = () => {
    setSearchInput('');
    setFilters({
      category: '',
      severity: '',
      status: '',
      priorityBand: '',
      sort: 'priority_desc',
      page: 1,
      limit: 9
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track submitted reports, verify nearby hazards, and monitor priority scores.
          </p>
        </div>
        <Link to="/report" className="btn-accent">
          <PlusCircle className="h-4 w-4" />
          Report New Hazard
        </Link>
      </div>

      {/* Personal Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MiniStat label="Reports Submitted" value={stats.reportsCount ?? 0} />
        <MiniStat label="Resolved Reports" value={stats.resolvedCount ?? 0} />
        <MiniStat label="Community Votes" value={stats.votesGiven ?? 0} />
        <MiniStat label="Civic Points" value={user?.civicPoints ?? 0} highlight />
      </div>

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-2 border-b border-slate-200">
        <TabButton active={tab === 'all'} onClick={() => { setTab('all'); updateFilter('page', 1); }}>
          Community Reports
        </TabButton>
        <TabButton active={tab === 'mine'} onClick={() => { setTab('mine'); updateFilter('page', 1); }}>
          My Reports
        </TabButton>
      </div>

      {/* Search & Filters */}
      <div className="card mt-5 p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setFilters((prev) => ({ ...prev, page: 1 }));
              }}
              placeholder="Search title, description, or address..."
              aria-label="Search hazards"
              className="input-field pl-9"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="input-field md:col-span-2"
          >
            <option value="">All Categories</option>
            {HAZARD_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by severity"
            value={filters.severity}
            onChange={(e) => updateFilter('severity', e.target.value)}
            className="input-field md:col-span-2"
          >
            <option value="">All Severities</option>
            {SEVERITY_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="input-field md:col-span-2"
          >
            <option value="">All Statuses</option>
            {HAZARD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort reports"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            className="input-field md:col-span-2"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-medium text-slate-500">Priority:</span>
            {['', ...PRIORITY_BANDS].map((band) => (
              <button
                key={band || 'all'}
                type="button"
                onClick={() => updateFilter('priorityBand', band)}
                className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                  filters.priorityBand === band
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {band || 'All'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="font-semibold text-signal-600 hover:underline"
          >
            Reset filters
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="mt-6">
        {error ? (
          <ErrorBanner message={error} onRetry={refetch} />
        ) : loading ? (
          <LoadingState label="Fetching road hazards..." />
        ) : hazards.length === 0 ? (
          <EmptyState
            title={tab === 'mine' ? 'You have not submitted any reports yet' : 'No matching hazards found'}
            description={
              tab === 'mine'
                ? 'Spot a pothole, waterlogging, or open manhole? Report it so the community can verify and prioritize it.'
                : 'Try adjusting your search query or clearing some filters.'
            }
            action={
              tab === 'mine' ? (
                <Link to="/report" className="btn-accent">
                  Submit First Report
                </Link>
              ) : (
                <button type="button" onClick={resetFilters} className="btn-secondary">
                  Clear Filters
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
              <span>
                Showing <strong className="text-slate-800">{hazards.length}</strong> of{' '}
                <strong className="text-slate-800">{pagination.total}</strong> reports
              </span>
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {hazards.map((hazard) => (
                <HazardCard key={hazard.id} hazard={hazard} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="font-mono text-xs font-semibold text-slate-600">
                  {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value, highlight = false }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p
        className={`mt-1 font-mono text-2xl font-bold ${
          highlight ? 'text-signal-600' : 'text-slate-900'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
        active
          ? 'border-signal-500 text-slate-900'
          : 'border-transparent text-slate-500 hover:text-slate-800'
      }`}
    >
      {children}
    </button>
  );
}
