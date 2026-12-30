import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Edit3,
  History,
  MapPin,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  User
} from 'lucide-react';
import { hazardApi } from '../api/hazardApi';
import { adminApi } from '../api/adminApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { HazardMapView } from '../components/map/HazardMapView';
import { PriorityBreakdownCard } from '../components/hazards/PriorityBreakdownCard';
import { PriorityBadge, SeverityBadge, StatusBadge } from '../components/ui/Badges';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorBanner, LoadingState } from '../components/ui/States';
import {
  CATEGORY_LABEL_MAP,
  CITIZEN_EDITABLE_STATUSES,
  STATUS_LABEL_MAP,
  TERMINAL_STATUSES
} from '../utils/constants';
import { extractApiError, formatDateTime, resolveImageUrl } from '../utils/formatters';

export function HazardDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [hazard, setHazard] = useState(null);
  const [votes, setVotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [voteNote, setVoteNote] = useState('');
  const [voting, setVoting] = useState(false);

  const [adminNextStatus, setAdminNextStatus] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hazardRes, votesRes] = await Promise.all([
        hazardApi.getById(id),
        hazardApi.getVotes(id)
      ]);
      setHazard(hazardRes.hazard);
      setVotes(votesRes.votes || []);
      setAdminNextStatus(hazardRes.hazard.allowedNextStatuses?.[0] || '');
    } catch (err) {
      setError(extractApiError(err, 'Failed to load hazard details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVote = async (voteType) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/hazards/${id}` } });
      return;
    }
    setVoting(true);
    try {
      const myVote = hazard.myVote;
      if (myVote && myVote.voteType === voteType) {
        await hazardApi.deleteVote(id);
        showToast('Vote withdrawn.', 'info');
      } else if (myVote) {
        await hazardApi.updateVote(id, { voteType, note: voteNote.trim() });
        showToast('Vote updated.', 'success');
      } else {
        const res = await hazardApi.submitVote(id, { voteType, note: voteNote.trim() });
        showToast(res.message || 'Vote recorded.', 'success');
      }
      setVoteNote('');
      await loadData();
    } catch (err) {
      showToast(extractApiError(err, 'Could not submit vote.'), 'error');
    } finally {
      setVoting(false);
    }
  };

  const handleAdminStatusUpdate = async (e) => {
    e.preventDefault();
    if (!adminNextStatus) return;
    if (adminNextStatus === 'rejected' && adminReason.trim().length < 5) {
      showToast('Provide a rejection reason (at least 5 characters).', 'error');
      return;
    }
    setUpdatingStatus(true);
    try {
      const res = await adminApi.updateStatus(id, {
        status: adminNextStatus,
        reason: adminReason.trim()
      });
      showToast(res.message, 'success');
      setAdminReason('');
      await loadData();
    } catch (err) {
      showToast(extractApiError(err, 'Status update failed.'), 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await hazardApi.remove(id);
      showToast('Hazard report deleted.', 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to delete report.'), 'error');
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (loading) return <LoadingState label="Loading hazard details..." />;
  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <ErrorBanner message={error} onRetry={loadData} />
      </div>
    );
  }
  if (!hazard) return null;

  const isOwner = user && hazard.reportedBy?.id === user.id;
  const canEditOrDelete =
    isAdmin || (isOwner && CITIZEN_EDITABLE_STATUSES.includes(hazard.status));
  const isVotingClosed = TERMINAL_STATUSES.includes(hazard.status);
  const imageSrc = resolveImageUrl(hazard.imageUrl);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/map"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Map
      </Link>

      {/* Top Header */}
      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge band={hazard.priorityBand} score={hazard.priorityScore} />
            <StatusBadge status={hazard.status} />
            <SeverityBadge severity={hazard.severity} />
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              {CATEGORY_LABEL_MAP[hazard.category] || hazard.category}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {hazard.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              Reported by <strong className="text-slate-700">{hazard.reportedBy?.name || 'Citizen'}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatDateTime(hazard.createdAt)}
            </span>
            {hazard.address && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {hazard.address}
              </span>
            )}
          </div>
        </div>

        {canEditOrDelete && (
          <div className="flex items-center gap-2">
            <Link to={`/hazards/${hazard.id}/edit`} className="btn-secondary">
              <Edit3 className="h-4 w-4" />
              Edit
            </Link>
            <button type="button" onClick={() => setDeleteOpen(true)} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-7">
          {imageSrc && (
            <div className="card overflow-hidden">
              <img
                src={imageSrc}
                alt={hazard.title}
                className="max-h-96 w-full object-cover"
              />
            </div>
          )}

          <div className="card p-6">
            <h2 className="text-sm font-bold text-slate-900">Report Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {hazard.description}
            </p>
            <p className="mt-4 font-mono text-xs text-slate-500">
              Coordinates: {hazard.latitude?.toFixed(6)}, {hazard.longitude?.toFixed(6)}
            </p>
          </div>

          {/* Community Verification */}
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Community Verification</h2>
              <span className="text-xs text-slate-500">
                1 vote per user · Auto-verifies at 3+ votes (75% confirm)
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={voting || isOwner || isVotingClosed}
                onClick={() => handleVote('confirm')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  hazard.myVote?.voteType === 'confirm'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <ThumbsUp className="h-4 w-4" />
                Confirm ({hazard.confirmCount || 0})
              </button>

              <button
                type="button"
                disabled={voting || isOwner || isVotingClosed}
                onClick={() => handleVote('dispute')}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  hazard.myVote?.voteType === 'dispute'
                    ? 'border-amber-600 bg-amber-600 text-white'
                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
                Dispute ({hazard.disputeCount || 0})
              </button>
            </div>

            {isOwner && (
              <p className="mt-2.5 text-xs text-slate-500">
                You cannot vote on your own report (anti-manipulation rule).
              </p>
            )}
            {isVotingClosed && (
              <p className="mt-2.5 text-xs text-slate-500">
                Voting is closed because this report is {STATUS_LABEL_MAP[hazard.status]}.
              </p>
            )}
            {!isOwner && !isVotingClosed && isAuthenticated && (
              <div className="mt-4">
                <input
                  type="text"
                  maxLength={280}
                  value={voteNote}
                  onChange={(e) => setVoteNote(e.target.value)}
                  placeholder="Optional note (e.g., saw this near the bus stop today)"
                  className="input-field text-xs"
                />
              </div>
            )}

            {votes.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Recent community responses
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {votes.slice(0, 8).map((v) => (
                    <li key={v.id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{v.voterName}</span>
                        <span
                          className={`font-semibold uppercase ${
                            v.voteType === 'confirm' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {v.voteType}
                        </span>
                      </div>
                      {v.note && <p className="mt-1 text-slate-600">{v.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Audit Timeline */}
          <div className="card p-6">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-bold text-slate-900">Resolution &amp; Status History</h2>
            </div>

            <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4">
              {(hazard.statusHistory || [])
                .slice()
                .reverse()
                .map((entry, idx) => (
                  <li key={`${entry.toStatus}_${idx}`} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-signal-500" />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {entry.fromStatus
                          ? `${STATUS_LABEL_MAP[entry.fromStatus] || entry.fromStatus} → ${
                              STATUS_LABEL_MAP[entry.toStatus] || entry.toStatus
                            }`
                          : STATUS_LABEL_MAP[entry.toStatus] || entry.toStatus}
                      </span>
                      <span className="text-slate-400">{formatDateTime(entry.timestamp)}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {entry.reason || 'Status updated'} — <em>{entry.changedByName}</em>
                    </p>
                  </li>
                ))}
            </ol>
          </div>
        </div>

        {/* Side Column */}
        <div className="space-y-6 lg:col-span-5">
          <PriorityBreakdownCard
            score={hazard.priorityScore}
            band={hazard.priorityBand}
            breakdown={hazard.priorityBreakdown}
          />

          {/* Admin Status Transition Panel */}
          {isAdmin && (hazard.allowedNextStatuses || []).length > 0 && (
            <form onSubmit={handleAdminStatusUpdate} className="card space-y-4 p-5">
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
                  value={adminNextStatus}
                  onChange={(e) => setAdminNextStatus(e.target.value)}
                  className="input-field"
                >
                  {hazard.allowedNextStatuses.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL_MAP[s] || s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="admin-reason"
                  className="mb-1 block text-xs font-semibold text-slate-600"
                >
                  Audit note {adminNextStatus === 'rejected' ? '(required)' : '(optional)'}
                </label>
                <textarea
                  id="admin-reason"
                  rows={2}
                  maxLength={400}
                  value={adminReason}
                  onChange={(e) => setAdminReason(e.target.value)}
                  placeholder="Record inspection note, repair ticket, or rejection reason..."
                  className="input-field"
                />
              </div>

              <button type="submit" disabled={updatingStatus} className="btn-primary w-full">
                {updatingStatus ? 'Updating...' : 'Apply Status Transition'}
              </button>
            </form>
          )}

          {/* Location Preview Map */}
          <div className="card p-4">
            <h2 className="mb-2.5 text-sm font-bold text-slate-900">Location Map</h2>
            <HazardMapView
              hazards={[hazard]}
              center={{ lat: hazard.latitude, lng: hazard.longitude }}
              zoom={15}
              heightClass="h-64"
            />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete hazard report?"
        description="This permanently removes the report, its community votes, and related notifications from MongoDB."
        confirmLabel="Delete Report"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
