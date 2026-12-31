'use strict';

const {
  canTransition,
  evaluateCommunityVerificationStatus,
  evaluatePostRepairOutcome
} = require('../src/services/lifecycleService');
const { detectImageType } = require('../src/middleware/upload');
const { haversineKm, getSurroundingGridRooms } = require('../src/utils/geo');

describe('Hazard Lifecycle State Machine (unit)', () => {
  it('allows valid workflow transitions', () => {
    expect(canTransition('reported', 'pending_verification')).toBe(true);
    expect(canTransition('pending_verification', 'verified')).toBe(true);
    expect(canTransition('verified', 'in_progress')).toBe(true);
    expect(canTransition('in_progress', 'resolved')).toBe(true);
    expect(canTransition('disputed', 'rejected')).toBe(true);
    expect(canTransition('resolved', 'pending_verification')).toBe(true);
  });

  it('blocks invalid or self transitions', () => {
    expect(canTransition('reported', 'reported')).toBe(false);
    expect(canTransition('reported', 'resolved')).toBe(false);
    expect(canTransition('resolved', 'in_progress')).toBe(false);
    expect(canTransition('rejected', 'resolved')).toBe(false);
    expect(canTransition('unknown', 'verified')).toBe(false);
  });

  it('evaluates community verification thresholds accurately', () => {
    expect(evaluateCommunityVerificationStatus('reported', 1, 0)).toBe('pending_verification');
    expect(evaluateCommunityVerificationStatus('pending_verification', 2, 0)).toBe(null);
    expect(evaluateCommunityVerificationStatus('pending_verification', 3, 0)).toBe('verified');
    expect(evaluateCommunityVerificationStatus('pending_verification', 3, 1)).toBe('verified');
    expect(evaluateCommunityVerificationStatus('pending_verification', 1, 2)).toBe('disputed');
    // Must not overwrite admin terminal or in-progress states
    expect(evaluateCommunityVerificationStatus('in_progress', 0, 10)).toBe(null);
    expect(evaluateCommunityVerificationStatus('resolved', 0, 10)).toBe(null);
    expect(evaluateCommunityVerificationStatus('rejected', 10, 0)).toBe(null);
  });

  it('evaluates closed-loop post-repair verification outcomes accurately', () => {
    expect(evaluatePostRepairOutcome(0, 0)).toBe('awaiting_checks');
    expect(evaluatePostRepairOutcome(1, 0)).toBe('awaiting_checks');
    expect(evaluatePostRepairOutcome(0, 1)).toBe('awaiting_checks');
    // Ties never trigger auto-reopen; 2+ confirmations verify the fix
    expect(evaluatePostRepairOutcome(2, 2)).toBe('verified_fixed');
    expect(evaluatePostRepairOutcome(2, 0)).toBe('verified_fixed');
    expect(evaluatePostRepairOutcome(3, 1)).toBe('verified_fixed');
    // 2+ still_broken outnumbering confirmed_fixed triggers auto-reopen
    expect(evaluatePostRepairOutcome(0, 2)).toBe('reopen');
    expect(evaluatePostRepairOutcome(1, 2)).toBe('reopen');
  });
});

describe('Security & Geo Utilities (unit)', () => {
  it('detects real JPEG/PNG/WebP magic bytes and rejects fake payloads', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');
    const fakeHtml = Buffer.from('<html><script>alert(1)</script></html>');

    expect(detectImageType(png)).toBe('png');
    expect(detectImageType(jpg)).toBe('jpg');
    expect(detectImageType(webp)).toBe('webp');
    expect(detectImageType(fakeHtml)).toBe(null);
  });

  it('calculates Haversine distance and 3x3 Socket.IO grid rooms', () => {
    const dist = haversineKm(17.4375, 78.4483, 17.4399, 78.4983);
    expect(dist).toBeGreaterThan(5);
    expect(dist).toBeLessThan(6);

    const rooms = getSurroundingGridRooms(17.4375, 78.4483);
    expect(rooms).toHaveLength(9);
    expect(rooms).toContain('zone_1743_7844');
  });
});
