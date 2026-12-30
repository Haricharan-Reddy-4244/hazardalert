'use strict';

const {
  calculatePriorityScore,
  classifyBand
} = require('../src/services/priorityService');

const NOW = new Date('2026-12-30T12:00:00.000Z');
const daysBefore = (days) => new Date(NOW.getTime() - days * 86400000);

describe('Priority Scoring Engine (unit)', () => {
  it('classifies score bands accurately at exact boundaries', () => {
    expect(classifyBand(0)).toBe('Low');
    expect(classifyBand(34)).toBe('Low');
    expect(classifyBand(35)).toBe('Medium');
    expect(classifyBand(59)).toBe('Medium');
    expect(classifyBand(60)).toBe('High');
    expect(classifyBand(79)).toBe('High');
    expect(classifyBand(80)).toBe('Critical');
    expect(classifyBand(100)).toBe('Critical');
  });

  it('scores a freshly reported low-severity hazard outside Hyderabad honestly', () => {
    const result = calculatePriorityScore(
      {
        severity: 'low',
        status: 'reported',
        confirmCount: 0,
        disputeCount: 0,
        createdAt: NOW,
        latitude: 12.9716, // Bengaluru — outside curated Hyderabad dataset
        longitude: 77.5946
      },
      NOW
    );

    expect(result.score).toBe(8);
    expect(result.band).toBe('Low');
    expect(result.breakdown.vulnerability.status).toBe('not_covered');
    expect(result.breakdown.vulnerability.isLiveVerified).toBe(false);
    expect(result.breakdown.vulnerability.points).toBe(0);
  });

  it('scores a verified critical hazard near a hospital as Critical', () => {
    const result = calculatePriorityScore(
      {
        severity: 'critical',
        status: 'verified',
        confirmCount: 3,
        disputeCount: 0,
        createdAt: daysBefore(3),
        latitude: 17.4374, // ~100m from Gandhi Hospital
        longitude: 78.4995
      },
      NOW
    );

    // 40 (severity) + (15 + 5) (verification) + 6 (age) + 15 (hospital) = 81
    expect(result.score).toBe(81);
    expect(result.band).toBe('Critical');
    expect(result.breakdown.vulnerability.matched).toBeUndefined();
    expect(result.breakdown.vulnerability.status).toBe('matched');
    expect(result.breakdown.vulnerability.place.type).toBe('hospital');
  });

  it('caps verification, age, and total score at maximum bounds', () => {
    const result = calculatePriorityScore(
      {
        severity: 'critical',
        status: 'verified',
        confirmCount: 999,
        disputeCount: 0,
        createdAt: daysBefore(200),
        latitude: 17.4374,
        longitude: 78.4995
      },
      NOW
    );

    expect(result.breakdown.verification.points).toBe(25);
    expect(result.breakdown.age.points).toBe(20);
    expect(result.score).toBe(100);
    expect(result.band).toBe('Critical');
  });

  it('clamps net verification points at zero when disputes exceed confirmations', () => {
    const result = calculatePriorityScore(
      {
        severity: 'medium',
        status: 'disputed',
        confirmCount: 1,
        disputeCount: 10,
        createdAt: daysBefore(2),
        latitude: 17.4849, // Kukatpally — no curated school/hospital within 300m
        longitude: 78.4089
      },
      NOW
    );

    expect(result.breakdown.verification.netPoints).toBe(0);
    expect(result.breakdown.verification.points).toBe(0);
    expect(result.breakdown.vulnerability.status).toBe('none_nearby');
    expect(result.score).toBe(22); // 18 + 0 + 4 + 0
  });

  it('stops accruing age points for resolved and rejected hazards', () => {
    const resolved = calculatePriorityScore(
      {
        severity: 'high',
        status: 'resolved',
        confirmCount: 2,
        disputeCount: 0,
        createdAt: daysBefore(30),
        latitude: 17.4375,
        longitude: 78.4483
      },
      NOW
    );

    const rejected = calculatePriorityScore(
      {
        severity: 'high',
        status: 'rejected',
        confirmCount: 0,
        disputeCount: 3,
        createdAt: daysBefore(30),
        latitude: 17.4375,
        longitude: 78.4483
      },
      NOW
    );

    expect(resolved.breakdown.age.isTerminal).toBe(true);
    expect(resolved.breakdown.age.points).toBe(0);
    expect(rejected.breakdown.age.isTerminal).toBe(true);
    expect(rejected.breakdown.age.points).toBe(0);
  });

  it('handles invalid inputs, future timestamps, and negative counts safely', () => {
    const result = calculatePriorityScore(
      {
        severity: 'UNKNOWN_VALUE',
        status: 'reported',
        confirmCount: -5,
        disputeCount: 'not-a-number',
        createdAt: new Date(NOW.getTime() + 5 * 86400000), // future clock skew
        latitude: NaN,
        longitude: 999
      },
      NOW
    );

    expect(result.score).toBe(8);
    expect(result.band).toBe('Low');
    expect(result.breakdown.severity.value).toBe('low_default');
    expect(result.breakdown.verification.confirmVotes).toBe(0);
    expect(result.breakdown.verification.disputeVotes).toBe(0);
    expect(result.breakdown.age.ageDays).toBe(0);
    expect(result.breakdown.vulnerability.status).toBe('invalid_coordinates');
  });
});
