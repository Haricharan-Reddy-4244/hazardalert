import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Users, Cpu } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { hazardApi } from '../api/hazardApi';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { AdminCharts } from '../components/charts/AdminCharts';
import { AdminQueueTable } from '../components/admin/AdminQueueTable';
import { AdminUsersTable } from '../components/admin/AdminUsersTable';
import { DispatchPlannerCard } from '../components/admin/DispatchPlannerCard';
import { RejectReportModal } from '../components/admin/RejectReportModal';
import { ErrorBanner, LoadingState } from '../components/ui/States';
import { extractApiError } from '../utils/formatters';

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

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiCard label="Total Reports" value={s.totalHazards ?? 0} />
        <KpiCard label="Active Hazards" value={s.activeHazards ?? 0} tone="text-orange-600" />
        <KpiCard label="Critical Open" value={s.criticalActive ?? 0} tone="text-red-600" />
        <KpiCard label="Resolution Rate" value={`${s.resolutionRate ?? 0}%`} tone="text-emerald-700" />
        <KpiCard
          label="Avg Resolve Time"
          value={
            s.avgResolutionHours !== null && s.avgResolutionHours !== undefined
              ? `${s.avgResolutionHours}h`
              : '—'
          }
        />
      </div>

      <div className="mt-6">
        <AdminCharts charts={dashboard?.charts} />
      </div>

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
          onClick={() => setTab('dispatch')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'dispatch'
              ? 'border-signal-500 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Cpu className="h-4 w-4" />
          Dispatch Optimizer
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
        <AdminQueueTable
          hazards={hazards}
          search={search}
          statusFilter={statusFilter}
          onSearchChange={setSearch}
          onStatusFilterChange={setStatusFilter}
          onQuickStatus={handleQuickStatus}
        />
      ) : tab === 'dispatch' ? (
        <DispatchPlannerCard refreshKey={s.activeHazards} />
      ) : (
        <AdminUsersTable users={users} />
      )}

      <RejectReportModal
        open={Boolean(rejectTarget)}
        reason={rejectReason}
        error={rejectError}
        submitting={rejecting}
        onReasonChange={setRejectReason}
        onSubmit={handleConfirmReject}
        onCancel={() => setRejectTarget(null)}
      />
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
