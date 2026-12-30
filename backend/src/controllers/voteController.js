'use strict';

const Hazard = require('../models/Hazard');
const Vote = require('../models/Vote');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { TERMINAL_STATUSES } = require('../utils/constants');
const { applyPriorityToDoc } = require('../services/priorityService');
const { evaluateCommunityVerificationStatus } = require('../services/lifecycleService');
const { emitHazardUpdated } = require('../services/socketService');

/**
 * Recomputes confirm/dispute totals directly from the Vote collection so counts
 * always stay exact even under concurrent requests.
 */
async function syncHazardVotesAndPriority(hazard, actor) {
  const counts = await Vote.aggregate([
    { $match: { hazard: hazard._id } },
    { $group: { _id: '$voteType', count: { $sum: 1 } } }
  ]);

  let confirmCount = 0;
  let disputeCount = 0;
  for (const row of counts) {
    if (row._id === 'confirm') confirmCount = row.count;
    if (row._id === 'dispute') disputeCount = row.count;
  }

  hazard.confirmCount = confirmCount;
  hazard.disputeCount = disputeCount;

  const autoStatus = evaluateCommunityVerificationStatus(
    hazard.status,
    confirmCount,
    disputeCount
  );

  let statusChangedTo = null;
  if (autoStatus && autoStatus !== hazard.status) {
    const previousStatus = hazard.status;
    hazard.status = autoStatus;
    hazard.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: autoStatus,
      changedBy: actor ? actor._id : null,
      changedByName: 'Community Verification Engine',
      reason: `Auto-updated based on ${confirmCount} confirm and ${disputeCount} dispute vote(s)`,
      timestamp: new Date()
    });
    statusChangedTo = autoStatus;
  }

  applyPriorityToDoc(hazard);
  await hazard.save();

  if (statusChangedTo && hazard.reportedBy.toString() !== actor?._id?.toString()) {
    await Notification.create({
      user: hazard.reportedBy,
      hazard: hazard._id,
      type: 'verification_update',
      message: `Your hazard "${hazard.title}" moved to "${statusChangedTo.replace(/_/g, ' ')}" after community verification.`
    });
  }

  const json = hazard.toJSON();
  emitHazardUpdated(json);
  return { hazard: json, statusChangedTo };
}

/**
 * POST /api/hazards/:id/vote
 * Strictly one vote per user per hazard. Duplicate submissions return 409 Conflict.
 */
const submitVote = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id);
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  if (hazard.reportedBy.toString() === req.user._id.toString()) {
    throw new ApiError(403, 'You cannot vote on your own hazard report.', null, 'SELF_VOTE_FORBIDDEN');
  }

  if (TERMINAL_STATUSES.includes(hazard.status)) {
    throw new ApiError(409, 'Voting is closed for resolved or rejected hazards.', null, 'VOTING_CLOSED');
  }

  const existing = await Vote.findOne({ hazard: hazard._id, user: req.user._id });
  if (existing) {
    throw new ApiError(
      409,
      'You have already voted on this hazard. Use PUT to change your vote.',
      null,
      'DUPLICATE_VOTE'
    );
  }

  const vote = await Vote.create({
    hazard: hazard._id,
    user: req.user._id,
    voteType: req.body.voteType,
    note: req.body.note || ''
  });

  await User.findByIdAndUpdate(req.user._id, { $inc: { civicPoints: 3 } });
  const { hazard: updatedHazard, statusChangedTo } = await syncHazardVotesAndPriority(
    hazard,
    req.user
  );

  res.status(201).json({
    success: true,
    message: statusChangedTo
      ? `Vote recorded. Report status updated to ${statusChangedTo.replace(/_/g, ' ')}.`
      : 'Vote recorded successfully.',
    vote: vote.toJSON(),
    hazard: updatedHazard
  });
});

/**
 * PUT /api/hazards/:id/vote
 * Allows a user to update their existing vote (confirm <-> dispute) cleanly.
 */
const updateVote = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id);
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  if (TERMINAL_STATUSES.includes(hazard.status)) {
    throw new ApiError(409, 'Voting is closed for resolved or rejected hazards.', null, 'VOTING_CLOSED');
  }

  const vote = await Vote.findOne({ hazard: hazard._id, user: req.user._id });
  if (!vote) {
    throw new ApiError(404, 'You have not voted on this hazard yet.', null, 'VOTE_NOT_FOUND');
  }

  vote.voteType = req.body.voteType;
  if (req.body.note !== undefined) vote.note = req.body.note;
  await vote.save();

  const { hazard: updatedHazard } = await syncHazardVotesAndPriority(hazard, req.user);

  res.json({
    success: true,
    message: 'Your vote has been updated.',
    vote: vote.toJSON(),
    hazard: updatedHazard
  });
});

/**
 * DELETE /api/hazards/:id/vote
 * Withdraws the authenticated user's vote on a hazard.
 */
const deleteVote = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id);
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  if (TERMINAL_STATUSES.includes(hazard.status)) {
    throw new ApiError(409, 'Voting is closed for resolved or rejected hazards.', null, 'VOTING_CLOSED');
  }

  const vote = await Vote.findOneAndDelete({ hazard: hazard._id, user: req.user._id });
  if (!vote) {
    throw new ApiError(404, 'You have not voted on this hazard yet.', null, 'VOTE_NOT_FOUND');
  }

  const { hazard: updatedHazard } = await syncHazardVotesAndPriority(hazard, req.user);

  res.json({
    success: true,
    message: 'Your vote has been withdrawn.',
    hazard: updatedHazard
  });
});

/**
 * GET /api/hazards/:id/votes
 * Returns vote summary counts and recent community notes (without exposing voter emails).
 */
const getHazardVotes = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id).select('_id confirmCount disputeCount status');
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  const votes = await Vote.find({ hazard: hazard._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('user', 'name');

  res.json({
    success: true,
    summary: {
      confirmCount: hazard.confirmCount,
      disputeCount: hazard.disputeCount,
      total: hazard.confirmCount + hazard.disputeCount
    },
    votes: votes.map((v) => ({
      id: v._id.toString(),
      voteType: v.voteType,
      note: v.note,
      voterName: v.user?.name || 'Anonymous',
      createdAt: v.createdAt
    }))
  });
});

module.exports = {
  submitVote,
  updateVote,
  deleteVote,
  getHazardVotes
};
