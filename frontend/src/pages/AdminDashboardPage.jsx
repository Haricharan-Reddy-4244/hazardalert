import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { hazardApi } from '../api/hazardApi';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { AdminCharts } from '../components/charts/AdminCharts';
import { PriorityBadge, StatusBadge } from '../components/ui/Badges';
import { ErrorBanner, LoadingState } from '../components/ui/States';
import { CATEGORY_LABEL_MAP, HAZARD_STATUSES, STATUS_LABEL_MAP } from '../utils/constants';
import { extractApiError, formatRelativeDate } from '../utils/formatters';

export function AdminDashboardPage() {
  const { lastEvent } = useSocket();
  const { showToast } = useToast();

  const [dashboard, setDashboard] = useState(null);
  const [hazards, setHazards] = useState([]);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState('queue'); // 'queue' | 'users'

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, hzRes, usersRes] = await Promise.all([
        adminApi.dashboard(),
        hazardApi.list({
          sort: 'priority_desc',
          limit: 50,
          status: statusFilter || undefined,
          search: debouncedSearch.trim() || undefined
        }),
        adminApi.users({ limit: 30 })
      ]);
      setDashboard(dashRes);
      setHazards(hzRes.hazards || []);
      setUsers(usersRes.users || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll, lastEvent]);

  useEffect(() => {
    if (!rejectTarget || rejecting) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setRejectTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rejectTarget, rejecting]);

  const handleQuickStatus = async (hazardId, nextStatus) => {
    if (nextStatus === 'rejected') {
      setRejectTarget(hazardId);
      setRejectReason('');
      setRejectError('');
      return;
    }
    try {
      const res = await adminApi.updateStatus(hazardId, { status: nextStatus, reason: '' });
      showToast(res.message, 'success');
      loadAll();
    } catch (err) {
      showToast(extractApiError(err, 'Transition rejected by server.'), 'error');
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (rejectReason.trim().length < 5) {
      setRejectError('Please provide a reason of at least 5 characters.');
      return;
    }
    setRejecting(true);
    setRejectError('');
    try {
      const res = await adminApi.updateStatus(rejectTarget, {
        status: 'rejected',
        reason: rejectReason.trim()
      });
      showToast(res.message, 'success');
      setRejectTarget(null);
      setRejectReason('');
      loadAll();
    } catch (err) {
      setRejectError(extractApiError(err, 'Could not reject report.'));
    } finally {
      setRejecting(false);
    }
  };

  if (loading && !dashboard) return <LoadingState label="Loading admin command console..." />;
  if (error && !dashboard) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <ErrorBanner message={error} onRetry={loadAll} />
      </div>
    );
  }

  const s = dashboard?.summary || {};

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-signal-600">
            <ShieldCheck className="h-4 w-4" />
            Administrator Console
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Hazard Triage &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Prioritize reports, validate lifecycle transitions, and review resolution performance.
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn-secondary">
          <RefreshCw className="h-4 w-4" />
          Refresh Data
        </button>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard label="Total Reports" value={s.totalHazards ?? 0} />
        <KpiCard label="Active Hazards" value={s.activeHazards ?? 0} tone="text-orange-600" />
        <KpiCard label="Critical Open" value={s.criticalActive ?? 0} tone="text-red-600" />
        <KpiCard label="Resolution Rate" value={`${s.resolutionRate ?? 0}%`} tone="text-emerald-700" />
        <KpiCard
          label="Avg Resolve Time"
          value={s.avgResolutionHours !== null && s.avgResolutionHours !== undefined ? `${s.avgResolutionHours}h` : '—'}
        />
      </div>

      {/* Charts */}
      <div className="mt-6">
        <AdminCharts charts={dashboard?.charts} />
      </div>

      {/* Tabs */}
      <div className="mt-8 flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'queue'
              ? 'border-signal-500 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Priority Queue ({hazards.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'users'
              ? 'border-signal-500 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="h-4 w-4" />
          Users ({s.totalUsers ?? users.length})
        </button>
      </div>

      {tab === 'queue' ? (
        <div className="card mt-5 overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter queue by title or address..."
                className="input-field pl-9"
              />
            </div>
            <select
              aria-label="Filter queue by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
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
                          {(h.status === 'reported' || h.status === 'pending_verification' || h.status === 'disputed') && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(h.id, 'verified')}
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              Verify
                            </button>
                          )}
                          {h.status === 'verified' && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(h.id, 'in_progress')}
                              className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              Start Work
                            </button>
                          )}
                          {(h.status === 'verified' || h.status === 'in_progress') && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(h.id, 'resolved')}
                              className="rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-100"
                            >
                              Resolve
                            </button>
                          )}
                          {['reported', 'pending_verification', 'disputed'].includes(h.status) && (
                            <button
                              type="button"
                              onClick={() => handleQuickStatus(h.id, 'rejected')}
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
      ) : (
        <div className="card mt-5 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Reports</th>
                  <th className="px-4 py-3">Civic Points</th>
                  <th className="px-4 py-3">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold uppercase ${
                          u.role === 'admin'
                            ? 'border-signal-100 bg-signal-50 text-signal-700'
                            : 'border-slate-200 bg-slate-100 text-slate-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {u.reportsCount ?? 0}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {u.civicPoints ?? 0}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatRelativeDate(u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500">
            Status workflow enforced on backend:{' '}
            {HAZARD_STATUSES.map((st) => STATUS_LABEL_MAP[st.value]).join(' · ')}
          </p>
        </div>
      )}

      {rejectTarget && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
        >
          <form
            onSubmit={handleConfirmReject}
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
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Duplicate of an active report on the same street block."
              className="input-field mt-4"
              autoFocus
            />
            {rejectError && (
              <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                {rejectError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={rejecting}
                onClick={() => setRejectTarget(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={rejecting} className="btn-danger">
                {rejecting ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function KpiCard({ label, value, tone = 'text-slate-900' }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1.5 font-mono text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}
