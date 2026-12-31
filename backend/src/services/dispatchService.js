'use strict';

/**
 * Municipal Crew Dispatch Optimizer — 0/1 Knapsack Dynamic Programming
 *
 * Given limited daily crew capacity (1..20 crew-units), selects the subset of
 * active road hazards that maximizes total priority risk reduced.
 *
 * TRANSPARENCY NOTE:
 * Effort units per category are configurable planning heuristics (NOT real
 * contractor quotes or SLA guarantees). Every API response labels them clearly.
 */
const CREW_EFFORT_ESTIMATES = {
  open_manhole: 1,
  accident: 1,
  road_obstruction: 1,
  pothole: 1,
  other: 1,
  fallen_tree: 2,
  waterlogging: 2,
  road_damage: 3
};

function getEffortUnits(category) {
  return CREW_EFFORT_ESTIMATES[category] || 1;
}

function summarizePlan(selected, capacity) {
  const usedCrews = selected.reduce((sum, h) => sum + h.effortUnits, 0);
  const totalRiskReduced = selected.reduce((sum, h) => sum + h.priorityScore, 0);
  return {
    selected,
    count: selected.length,
    usedCrews,
    remainingCrews: Math.max(0, capacity - usedCrews),
    totalRiskReduced
  };
}

function runFifoBaseline(items, capacity) {
  const sorted = [...items].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const selected = [];
  let used = 0;
  for (const item of sorted) {
    if (used + item.effortUnits <= capacity) {
      selected.push(item);
      used += item.effortUnits;
    }
  }
  return summarizePlan(selected, capacity);
}

function runGreedyBaseline(items, capacity) {
  const sorted = [...items].sort(
    (a, b) => b.priorityScore - a.priorityScore || new Date(a.createdAt) - new Date(b.createdAt)
  );
  const selected = [];
  let used = 0;
  for (const item of sorted) {
    if (used + item.effortUnits <= capacity) {
      selected.push(item);
      used += item.effortUnits;
    }
  }
  return summarizePlan(selected, capacity);
}

/**
 * Exact 0/1 Knapsack DP: O(n * capacity) time & space.
 * Capacity is bounded [1..20] so DP stays instant even with thousands of hazards.
 */
function optimizeDispatchPlan(activeHazards = [], rawCrewUnits = 5) {
  const capacity = Math.max(1, Math.min(20, Math.floor(Number(rawCrewUnits) || 5)));

  const items = activeHazards.map((h) => {
    const id = h.id || h._id?.toString();
    const category = h.category || 'other';
    const priorityScore = Math.max(0, Math.min(100, Math.round(Number(h.priorityScore) || 0)));
    return {
      id,
      title: h.title || 'Untitled hazard',
      category,
      severity: h.severity || 'low',
      status: h.status || 'reported',
      priorityScore,
      priorityBand: h.priorityBand || 'Low',
      address: h.address || '',
      createdAt: h.createdAt,
      effortUnits: getEffortUnits(category)
    };
  });

  const n = items.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(capacity + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    const { effortUnits: w, priorityScore: v } = items[i - 1];
    for (let c = 0; c <= capacity; c++) {
      dp[i][c] = dp[i - 1][c];
      if (w <= c && dp[i - 1][c - w] + v > dp[i][c]) {
        dp[i][c] = dp[i - 1][c - w] + v;
      }
    }
  }

  // Backtrack selected hazards
  const selected = [];
  let remaining = capacity;
  for (let i = n; i >= 1; i--) {
    if (dp[i][remaining] !== dp[i - 1][remaining]) {
      selected.push(items[i - 1]);
      remaining -= items[i - 1].effortUnits;
    }
  }
  selected.sort((a, b) => b.priorityScore - a.priorityScore);

  const optimal = summarizePlan(selected, capacity);
  const fifo = runFifoBaseline(items, capacity);
  const greedy = runGreedyBaseline(items, capacity);

  const gainVsFifoPts = optimal.totalRiskReduced - fifo.totalRiskReduced;
  const gainVsFifoPct =
    fifo.totalRiskReduced > 0
      ? Math.round((gainVsFifoPts / fifo.totalRiskReduced) * 100)
      : optimal.totalRiskReduced > 0
        ? 100
        : 0;
  const gainVsGreedyPts = optimal.totalRiskReduced - greedy.totalRiskReduced;

  return {
    algorithm: '0/1 Knapsack Dynamic Programming',
    crewUnits: capacity,
    consideredHazards: n,
    optimal,
    comparisons: {
      fifoRiskReduced: fifo.totalRiskReduced,
      fifoCount: fifo.count,
      greedyRiskReduced: greedy.totalRiskReduced,
      greedyCount: greedy.count,
      gainVsFifoPts,
      gainVsFifoPct,
      gainVsGreedyPts
    },
    effortEstimates: CREW_EFFORT_ESTIMATES,
    estimateSource: 'planning_heuristic',
    isLiveVerified: false,
    disclaimer:
      'Effort units per category are configurable planning heuristics (not contractor quotes or guaranteed repair durations).'
  };
}

module.exports = {
  CREW_EFFORT_ESTIMATES,
  getEffortUnits,
  optimizeDispatchPlan
};
