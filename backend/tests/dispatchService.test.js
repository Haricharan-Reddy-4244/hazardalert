'use strict';

const { optimizeDispatchPlan } = require('../src/services/dispatchService');
const { distancePointToSegmentKm } = require('../src/utils/geo');

describe('0/1 Knapsack Municipal Dispatch Optimizer (unit)', () => {
  it('beats both FIFO and greedy baselines when smaller hazards outweigh one heavy hazard', () => {
    const hazards = [
      // Heavy & oldest road_damage (3 crews, score 80) -> BOTH FIFO and Greedy pick ONLY this (total = 80)
      { id: 'h1', title: 'Large stretch road damage', category: 'road_damage', priorityScore: 80, priorityBand: 'Critical', createdAt: '2026-12-01T00:00:00Z' },
      // Three light hazards (1 crew each, 65 + 60 + 15 = 140 > 80) -> DP beats both baselines!
      { id: 'h2', title: 'Open manhole', category: 'open_manhole', priorityScore: 65, priorityBand: 'High', createdAt: '2026-12-28T00:00:00Z' },
      { id: 'h3', title: 'Deep pothole', category: 'pothole', priorityScore: 60, priorityBand: 'High', createdAt: '2026-12-29T00:00:00Z' },
      { id: 'h4', title: 'Minor sign bend', category: 'other', priorityScore: 15, priorityBand: 'Low', createdAt: '2026-12-30T00:00:00Z' }
    ];

    const plan = optimizeDispatchPlan(hazards, 3);
    expect(plan.optimal.totalRiskReduced).toBe(140); // h2 (65) + h3 (60) + h4 (15) = 140
    expect(plan.comparisons.greedyRiskReduced).toBe(80); // Greedy picked only h1 (80)
    expect(plan.comparisons.fifoRiskReduced).toBe(80); // FIFO picked only h1 (80)
    expect(plan.comparisons.gainVsGreedyPts).toBe(60);
    expect(plan.comparisons.gainVsFifoPts).toBe(60);
    expect(plan.comparisons.gainVsFifoPct).toBe(75);
    expect(plan.estimateSource).toBe('planning_heuristic');
    expect(plan.isLiveVerified).toBe(false);
  });

  it('clamps capacity bounds and handles empty hazard arrays safely', () => {
    const emptyPlan = optimizeDispatchPlan([], 5);
    expect(emptyPlan.optimal.selected).toEqual([]);
    expect(emptyPlan.optimal.totalRiskReduced).toBe(0);

    const clampedLow = optimizeDispatchPlan(
      [{ id: 'a', title: 'Pothole', category: 'pothole', priorityScore: 50, createdAt: '2026-12-29T00:00:00Z' }],
      -4
    );
    expect(clampedLow.crewUnits).toBe(1);
    expect(clampedLow.optimal.totalRiskReduced).toBe(50);
  });
});

describe('Corridor Point-to-Segment Geometry (unit)', () => {
  it('computes near-zero distance for a hazard directly on a commute line and large distance when far away', () => {
    const onLine = distancePointToSegmentKm(17.4375, 78.4483, 17.43, 78.4483, 17.45, 78.4483);
    const offLine = distancePointToSegmentKm(17.4375, 78.52, 17.43, 78.4483, 17.45, 78.4483);

    expect(onLine).toBeLessThan(0.01);
    expect(offLine).toBeGreaterThan(7);
  });

  it('returns null safely for invalid coordinates', () => {
    expect(distancePointToSegmentKm(NaN, 78.4, 17.4, 78.4, 17.5, 78.5)).toBeNull();
  });
});
