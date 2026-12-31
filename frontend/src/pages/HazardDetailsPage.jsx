import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Edit3, MapPin, Trash2, User } from 'lucide-react';
import { hazardApi } from '../api/hazardApi';
import { adminApi } from '../api/adminApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { HazardMapView } from '../components/map/HazardMapView';
import { PriorityBreakdownCard } from '../components/hazards/PriorityBreakdownCard';
import { VoteSection } from '../components/hazards/VoteSection';
import { PostRepairCheckCard } from '../components/hazards/PostRepairCheckCard';
import { StatusHistoryTimeline } from '../components/hazards/StatusHistoryTimeline';
import { AdminStatusPanel } from '../components/hazards/AdminStatusPanel';
import { PriorityBadge, SeverityBadge, StatusBadge } from '../components/ui/Badges';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorBanner, LoadingState } from '../components/ui/States';
import {
  CATEGORY_LABEL_MAP,
  CITIZEN_EDITABLE_STATUSES,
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
  const [repairData, setRepairData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [voteNote, setVoteNote] = useState('');
  const [voting, setVoting] = useState(false);
  const [submittingRepair, setSubmittingRepair] = useState(false);

  const [adminNextStatus, setAdminNextStatus] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hazardRes, votesRes, repairRes] = await Promise.all([
        hazardApi.getById(id),
        hazardApi.getVotes(id),
        hazardApi.getRepairChecks(id).catch(() => null)
      ]);
      setHazard(hazardRes.hazard);
      setVotes(votesRes.votes || []);
      setRepairData(repairRes);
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

  const handleRepairCheck = async (verdict, note) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/hazards/${id}` } });
      return false;
    }
    setSubmittingRepair(true);
    try {
      const res = await hazardApi.submitRepairCheck(id, { verdict, note });
      showToast(res.message, res.reopened ? 'warning' : 'success');
      await loadData();
      return true;
    } catch (err) {
      showToast(extractApiError(err, 'Could not submit repair verification.'), 'error');
      return false;
    } finally {
      setSubmittingRepair(false);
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
              Reported by{' '}
              <strong className="text-slate-700">{hazard.reportedBy?.name || 'Citizen'}</strong>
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
        <div className="space-y-6 lg:col-span-7">
          {imageSrc && (
            <div className="card overflow-hidden">
              <img src={imageSrc} alt={hazard.title} className="max-h-96 w-full object-cover" />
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

          {(hazard.status === 'resolved' || (hazard.reopenCount || 0) > 0) && (
            <PostRepairCheckCard
              hazardStatus={hazard.status}
              repairData={repairData}
              isAuthenticated={isAuthenticated}
              submitting={submittingRepair}
              onSubmit={handleRepairCheck}
            />
          )}

          <VoteSection
            hazard={hazard}
            votes={votes}
            isOwner={isOwner}
            isVotingClosed={isVotingClosed}
            isAuthenticated={isAuthenticated}
            voting={voting}
            voteNote={voteNote}
            onVoteNoteChange={setVoteNote}
            onVote={handleVote}
          />

          <StatusHistoryTimeline history={hazard.statusHistory || []} />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <PriorityBreakdownCard
            score={hazard.priorityScore}
            band={hazard.priorityBand}
            breakdown={hazard.priorityBreakdown}
          />

          {isAdmin && (
            <AdminStatusPanel
              allowedNextStatuses={hazard.allowedNextStatuses}
              nextStatus={adminNextStatus}
              reason={adminReason}
              submitting={updatingStatus}
              onNextStatusChange={setAdminNextStatus}
              onReasonChange={setAdminReason}
              onSubmit={handleAdminStatusUpdate}
            />
          )}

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
