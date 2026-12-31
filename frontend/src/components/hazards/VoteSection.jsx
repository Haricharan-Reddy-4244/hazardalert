import React from 'react';
import { AlertTriangle, ThumbsUp } from 'lucide-react';
import { STATUS_LABEL_MAP } from '../../utils/constants';

export function VoteSection({
  hazard,
  votes,
  isOwner,
  isVotingClosed,
  isAuthenticated,
  voting,
  voteNote,
  onVoteNoteChange,
  onVote
}) {
  return (
    <div className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900">Community Verification</h2>
        <span className="text-xs text-slate-500">
          1 vote per user · Auto-verifies at 3+ votes (75% confirm)
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={voting || isOwner || isVotingClosed}
          onClick={() => onVote('confirm')}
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
          onClick={() => onVote('dispute')}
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
            onChange={(e) => onVoteNoteChange(e.target.value)}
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
  );
}
