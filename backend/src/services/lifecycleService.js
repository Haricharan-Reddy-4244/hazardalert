'use strict';

/**
 * Explicit Hazard Lifecycle State Machine
 *
 * Primary workflow:
 *   reported -> pending_verification -> verified -> in_progress -> resolved
 *
 * Exception paths:
 *   - disputed: triggered by community disputes or admin review
 *   - rejected: admin rejects invalid/duplicate/spam reports (reason required)
 *   - re-open:  resolved/disputed hazards can move back to pending_verification
 */
const ALLOWED_TRANSITIONS = {
  reported: ['pending_verification', 'verified', 'disputed', 'rejected'],
  pending_verification: ['verified', 'in_progress', 'disputed', 'rejected'],
  verified: ['in_progress', 'resolved', 'disputed', 'rejected'],
  in_progress: ['resolved', 'disputed', 'pending_verification'],
  disputed: ['verified', 'pending_verification', 'rejected'],
  resolved: ['pending_verification'],
  rejected: ['pending_verification']
};

/**
 * Thresholds for automatic community-verification status updates.
 * Kept intentionally conservative so a single troll vote cannot flip a report.
 */
const VERIFICATION_RULES = {
  MIN_VOTES_FOR_AUTO_STATUS: 3,
  CONFIRM_RATIO_THRESHOLD: 0.75,
  DISPUTE_RATIO_THRESHOLD: 0.6
};

const REPAIR_CHECK_RULES = {
  MIN_BROKEN_TO_REOPEN: 2,
  MIN_FIXED_TO_VERIFY: 2
};

function evaluatePostRepairOutcome(confirmedCount, brokenCount) {
  if (brokenCount >= REPAIR_CHECK_RULES.MIN_BROKEN_TO_REOPEN && brokenCount > confirmedCount) {
    return 'reopen';
  }
  if (confirmedCount >= REPAIR_CHECK_RULES.MIN_FIXED_TO_VERIFY && confirmedCount >= brokenCount) {
    return 'verified_fixed';
  }
  return 'awaiting_checks';
}

function canTransition(fromStatus, toStatus) {
  if (!fromStatus || !toStatus) return false;
  if (fromStatus === toStatus) return false;
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

function getAllowedNextStatuses(currentStatus) {
  return ALLOWED_TRANSITIONS[currentStatus] || [];
}

/**
 * Evaluates whether community votes should automatically update a hazard's status.
 * Only operates on reports in `reported`, `pending_verification`, or `disputed` states
 * so community votes never silently overwrite an admin's `in_progress`, `resolved`,
 * or `rejected` decision.
 */
function evaluateCommunityVerificationStatus(currentStatus, confirmCount, disputeCount) {
  const autoEligible = ['reported', 'pending_verification', 'disputed'];
  if (!autoEligible.includes(currentStatus)) {
    return null;
  }

  const total = confirmCount + disputeCount;
  if (total === 0) return null;

  // First vote automatically moves a newly reported hazard into pending_verification
  if (currentStatus === 'reported' && total >= 1 && total < VERIFICATION_RULES.MIN_VOTES_FOR_AUTO_STATUS) {
    return 'pending_verification';
  }

  if (total >= VERIFICATION_RULES.MIN_VOTES_FOR_AUTO_STATUS) {
    const confirmRatio = confirmCount / total;
    const disputeRatio = disputeCount / total;

    if (confirmRatio >= VERIFICATION_RULES.CONFIRM_RATIO_THRESHOLD && currentStatus !== 'verified') {
      return 'verified';
    }
    if (disputeRatio >= VERIFICATION_RULES.DISPUTE_RATIO_THRESHOLD && currentStatus !== 'disputed') {
      return 'disputed';
    }
  }

  return null;
}

module.exports = {
  ALLOWED_TRANSITIONS,
  VERIFICATION_RULES,
  REPAIR_CHECK_RULES,
  canTransition,
  getAllowedNextStatuses,
  evaluateCommunityVerificationStatus,
  evaluatePostRepairOutcome
};
