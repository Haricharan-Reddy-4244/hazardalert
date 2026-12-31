'use strict';

const Hazard = require('../models/Hazard');
const RepairCheck = require('../models/RepairCheck');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { evaluatePostRepairOutcome, REPAIR_CHECK_RULES } = require('../services/lifecycleService');
const { applyPriorityToDoc } = require('../services/priorityService');
const { emitHazardUpdated } = require('../services/socketService');

function getActiveRound(hazard) {
  return hazard.resolutionRound > 0 ? hazard.resolutionRound : 1;
}

/**
 * GET /api/hazards/:id/repair-checks
 * Returns post-repair citizen verification summary for the current (or latest)
 * resolution round so anyone can inspect whether a repair actually held up.
 */
const getRepairChecks = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id).select(
    '_id status resolutionRound repairConfirmedCount repairBrokenCount reopenCount'
  );
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  const round = getActiveRound(hazard);
  const checks = await RepairCheck.find({ hazard: hazard._id, resolutionRound: round })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('user', 'name');

  let myCheck = null;
  if (req.user) {
    const mine = checks.find((c) => c.user && c.user._id.toString() === req.user._id.toString());
    if (mine) {
      myCheck = {
        id: mine._id.toString(),
        verdict: mine.verdict,
        note: mine.note,
        resolutionRound: mine.resolutionRound,
        createdAt: mine.createdAt
      };
    }
  }

  const confirmedCount = checks.filter((c) => c.verdict === 'confirmed_fixed').length;
  const brokenCount = checks.filter((c) => c.verdict === 'still_broken').length;

  res.json({
    success: true,
    summary: {
      resolutionRound: hazard.resolutionRound > 0 ? hazard.resolutionRound : hazard.status === 'resolved' ? 1 : 0,
      confirmedCount,
      brokenCount,
      reopenCount: hazard.reopenCount || 0,
      outcome: evaluatePostRepairOutcome(confirmedCount, brokenCount),
      rules: REPAIR_CHECK_RULES
    },
    myCheck,
    checks: checks.map((c) => ({
      id: c._id.toString(),
      verdict: c.verdict,
      note: c.note,
      resolutionRound: c.resolutionRound,
      checkerName: c.user?.name || 'Citizen',
      createdAt: c.createdAt
    }))
  });
});

/**
 * POST /api/hazards/:id/repair-check
 * Closed-loop accountability: citizens (including the original reporter) verify
 * whether a resolved hazard is actually fixed. If 2+ citizens report "still_broken"
 * and outnumber "confirmed_fixed", the hazard automatically reopens into
 * `pending_verification`, recalculates priority, logs history, and notifies admins.
 */
const submitRepairCheck = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id);
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  if (hazard.status !== 'resolved') {
    throw new ApiError(
      409,
      'Post-repair verification is only available for resolved hazards.',
      null,
      'NOT_RESOLVED'
    );
  }

  // Ensure legacy/seeded resolved records always start on round 1
  if (!hazard.resolutionRound || hazard.resolutionRound < 1) {
    hazard.resolutionRound = 1;
  }
  const round = hazard.resolutionRound;

  const existing = await RepairCheck.findOne({
    hazard: hazard._id,
    user: req.user._id,
    resolutionRound: round
  });
  if (existing) {
    throw new ApiError(
      409,
      'You have already verified this repair cycle.',
      null,
      'DUPLICATE_REPAIR_CHECK'
    );
  }

  const checkDoc = await RepairCheck.create({
    hazard: hazard._id,
    user: req.user._id,
    resolutionRound: round,
    verdict: req.body.verdict,
    note: req.body.note || ''
  });

  await User.findByIdAndUpdate(req.user._id, { $inc: { civicPoints: 5 } });

  // Re-aggregate exact counts for this round (race-safe)
  const counts = await RepairCheck.aggregate([
    { $match: { hazard: hazard._id, resolutionRound: round } },
    { $group: { _id: '$verdict', count: { $sum: 1 } } }
  ]);

  let confirmedCount = 0;
  let brokenCount = 0;
  for (const row of counts) {
    if (row._id === 'confirmed_fixed') confirmedCount = row.count;
    if (row._id === 'still_broken') brokenCount = row.count;
  }

  hazard.repairConfirmedCount = confirmedCount;
  hazard.repairBrokenCount = brokenCount;

  const outcome = evaluatePostRepairOutcome(confirmedCount, brokenCount);
  let reopened = false;

  if (outcome === 'reopen') {
    hazard.status = 'pending_verification';
    hazard.resolvedAt = null;
    hazard.reopenCount = (hazard.reopenCount || 0) + 1;
    hazard.statusHistory.push({
      fromStatus: 'resolved',
      toStatus: 'pending_verification',
      changedBy: req.user._id,
      changedByName: 'Post-Repair Verification Engine',
      reason: `Auto-reopened after round ${round} checks: ${brokenCount} reported still broken vs ${confirmedCount} confirmed fixed`,
      timestamp: new Date()
    });
    reopened = true;
  }

  applyPriorityToDoc(hazard);
  await hazard.save();

  if (reopened) {
    // Notify reporter + admins so reopened defects cannot be ignored
    const admins = await User.find({ role: 'admin' }).select('_id');
    const recipientIds = new Set(admins.map((a) => a._id.toString()));
    recipientIds.add(hazard.reportedBy.toString());

    const notifDocs = [...recipientIds].map((uid) => ({
      user: uid,
      hazard: hazard._id,
      type: 'status_change',
      message: `Hazard "${hazard.title}" was auto-reopened after citizens reported it is still broken (${brokenCount} vs ${confirmedCount}).`
    }));
    if (notifDocs.length > 0) {
      await Notification.insertMany(notifDocs);
    }
  }

  const json = hazard.toJSON();
  emitHazardUpdated(json);

  res.status(201).json({
    success: true,
    reopened,
    outcome,
    message: reopened
      ? 'Verification recorded — hazard was automatically reopened for municipal review!'
      : req.body.verdict === 'confirmed_fixed'
        ? 'Thanks! Repair confirmation recorded (+5 civic points).'
        : 'Report recorded — if 2+ citizens report still broken and outnumber confirmations, it will auto-reopen.',
    repairCheck: checkDoc.toJSON(),
    hazard: json
  });
});

module.exports = { getRepairChecks, submitRepairCheck };
