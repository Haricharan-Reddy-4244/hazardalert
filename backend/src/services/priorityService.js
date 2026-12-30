'use strict';

const { TERMINAL_STATUSES } = require('../utils/constants');
const { findNearbyVulnerableZone } = require('../utils/vulnerableZones');

/**
 * HazardAlert Explainable Priority Scoring Engine (v1.0)
 *
 * Total score: 0 to 100 (higher = requires faster municipal action)
 *
 * Factor weights (sum = 100):
 *  1. Reported Severity      (0–40 pts) : critical=40, high=30, medium=18, low=8
 *  2. Community Verification (0–25 pts) : clamp(confirm*5 - dispute*4, 0, 20) + 5 if verified
 *  3. Hazard Age             (0–20 pts) : min(20, floor(ageDays) * 2) for active hazards; 0 if terminal
 *  4. Location Vulnerability (0–15 pts) : +15 if <=300m of a school/hospital in curated Hyderabad reference
 *
 * Bands:
 *  - Critical : 80–100
 *  - High     : 60–79
 *  - Medium   : 35–59
 *  - Low      : 0–34
 */

const FORMULA_VERSION = '1.0';

const SEVERITY_POINTS = {
  critical: 40,
  high: 30,
  medium: 18,
  low: 8
};

const MAX_POINTS = {
  severity: 40,
  verification: 25,
  age: 20,
  vulnerability: 15
};

const VERIFICATION_WEIGHTS = {
  confirm: 5,
  dispute: 4,
  netMax: 20,
  verifiedStatusBonus: 5
};

const AGE_POINTS_PER_DAY = 2;
const VULNERABILITY_BONUS = 15;

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function classifyBand(score) {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

function toSafeNonNegativeInt(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

/**
 * Pure, deterministic scoring function — safe to unit-test with any boundary input.
 */
function calculatePriorityScore(input = {}, now = new Date()) {
  const severityKey = String(input.severity || '').trim().toLowerCase();
  const severityPoints = SEVERITY_POINTS[severityKey] ?? SEVERITY_POINTS.low;
  const severityKnown = Object.prototype.hasOwnProperty.call(SEVERITY_POINTS, severityKey);

  const status = String(input.status || 'reported').trim().toLowerCase();
  const isTerminal = TERMINAL_STATUSES.includes(status);

  // 2. Community Verification (0–25)
  const confirmVotes = toSafeNonNegativeInt(input.confirmCount);
  const disputeVotes = toSafeNonNegativeInt(input.disputeCount);
  const rawNet =
    confirmVotes * VERIFICATION_WEIGHTS.confirm - disputeVotes * VERIFICATION_WEIGHTS.dispute;
  const netPoints = clamp(rawNet, 0, VERIFICATION_WEIGHTS.netMax);
  const verifiedBonus = status === 'verified' || status === 'in_progress'
    ? VERIFICATION_WEIGHTS.verifiedStatusBonus
    : 0;
  const verificationPoints = clamp(netPoints + verifiedBonus, 0, MAX_POINTS.verification);

  // 3. Hazard Age (0–20) — terminal (resolved/rejected) hazards stop accruing age points
  const nowDate = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  let createdDate = null;
  if (input.createdAt) {
    const parsed = input.createdAt instanceof Date ? input.createdAt : new Date(input.createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      createdDate = parsed;
    }
  }
  const rawAgeDays = createdDate ? (nowDate.getTime() - createdDate.getTime()) / 86400000 : 0;
  const ageDays = Math.max(0, Math.floor(rawAgeDays));
  const agePoints = isTerminal ? 0 : clamp(ageDays * AGE_POINTS_PER_DAY, 0, MAX_POINTS.age);

  // 4. Location Vulnerability (0–15) — transparently tagged reference lookup
  const lat = Number(input.latitude);
  const lng = Number(input.longitude);
  const vulnerabilityInfo = findNearbyVulnerableZone(lat, lng);
  const vulnerabilityPoints = vulnerabilityInfo.matched ? VULNERABILITY_BONUS : 0;

  const total = clamp(
    Math.round(severityPoints + verificationPoints + agePoints + vulnerabilityPoints),
    0,
    100
  );

  return {
    score: total,
    band: classifyBand(total),
    formulaVersion: FORMULA_VERSION,
    breakdown: {
      severity: {
        points: severityPoints,
        max: MAX_POINTS.severity,
        value: severityKnown ? severityKey : 'low_default'
      },
      verification: {
        points: verificationPoints,
        max: MAX_POINTS.verification,
        confirmVotes,
        disputeVotes,
        netPoints,
        verifiedBonus
      },
      age: {
        points: agePoints,
        max: MAX_POINTS.age,
        ageDays,
        isTerminal
      },
      vulnerability: {
        points: vulnerabilityPoints,
        max: MAX_POINTS.vulnerability,
        status: vulnerabilityInfo.status,
        place: vulnerabilityInfo.place,
        distanceMeters: vulnerabilityInfo.distanceMeters,
        source: vulnerabilityInfo.source,
        isLiveVerified: vulnerabilityInfo.isLiveVerified
      }
    }
  };
}

/**
 * Convenience helper to compute priority directly from a Mongoose Hazard document.
 */
function calculateForHazardDoc(hazardDoc, now = new Date()) {
  const coords = hazardDoc?.location?.coordinates || [];
  const longitude = typeof coords[0] === 'number' ? coords[0] : NaN;
  const latitude = typeof coords[1] === 'number' ? coords[1] : NaN;

  return calculatePriorityScore(
    {
      severity: hazardDoc.severity,
      status: hazardDoc.status,
      confirmCount: hazardDoc.confirmCount,
      disputeCount: hazardDoc.disputeCount,
      createdAt: hazardDoc.createdAt,
      latitude,
      longitude
    },
    now
  );
}

/**
 * Applies the newly computed priority score, band, and breakdown onto a Hazard doc.
 */
function applyPriorityToDoc(hazardDoc, now = new Date()) {
  const result = calculateForHazardDoc(hazardDoc, now);
  hazardDoc.priorityScore = result.score;
  hazardDoc.priorityBand = result.band;
  hazardDoc.priorityBreakdown = result.breakdown;
  return result;
}

module.exports = {
  FORMULA_VERSION,
  SEVERITY_POINTS,
  MAX_POINTS,
  VERIFICATION_WEIGHTS,
  AGE_POINTS_PER_DAY,
  VULNERABILITY_BONUS,
  classifyBand,
  calculatePriorityScore,
  calculateForHazardDoc,
  applyPriorityToDoc
};
