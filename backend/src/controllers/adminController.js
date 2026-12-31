'use strict';

const Hazard = require('../models/Hazard');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ACTIVE_STATUSES, STATUS_LABELS } = require('../utils/constants');
const { canTransition, getAllowedNextStatuses } = require('../services/lifecycleService');
const { applyPriorityToDoc } = require('../services/priorityService');
const { optimizeDispatchPlan } = require('../services/dispatchService');
const { emitHazardUpdated } = require('../services/socketService');

/**
 * GET /api/admin/dashboard
 * Aggregated metrics and chart datasets computed directly from MongoDB.
 */
const getDashboardStats = asyncHandler(async (_req, res) => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalHazards,
    activeHazards,
    resolvedHazards,
    criticalActive,
    totalUsers,
    byStatusRaw,
    byCategoryRaw,
    byPriorityRaw,
    recentTrendRaw,
    resolutionTimeRaw,
    topPriorityDocs
  ] = await Promise.all([
    Hazard.countDocuments(),
    Hazard.countDocuments({ status: { $in: ACTIVE_STATUSES } }),
    Hazard.countDocuments({ status: 'resolved' }),
    Hazard.countDocuments({ priorityBand: 'Critical', status: { $in: ACTIVE_STATUSES } }),
    User.countDocuments(),
    Hazard.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Hazard.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]),
    Hazard.aggregate([{ $group: { _id: '$priorityBand', count: { $sum: 1 } } }]),
    Hazard.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Hazard.aggregate([
      { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
      {
        $project: {
          hoursToResolve: {
            $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000]
          }
        }
      },
      { $group: { _id: null, avgHours: { $avg: '$hoursToResolve' } } }
    ]),
    Hazard.find({ status: { $in: ACTIVE_STATUSES } })
      .sort({ priorityScore: -1, createdAt: 1 })
      .limit(10)
      .populate('reportedBy', 'name')
  ]);

  const byStatus = byStatusRaw.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});

  const byPriority = ['Critical', 'High', 'Medium', 'Low'].map((band) => {
    const match = byPriorityRaw.find((r) => r._id === band);
    return { band, count: match ? match.count : 0 };
  });

  const avgResolutionHours = resolutionTimeRaw[0]?.avgHours
    ? Number(resolutionTimeRaw[0].avgHours.toFixed(1))
    : null;

  res.json({
    success: true,
    summary: {
      totalHazards,
      activeHazards,
      resolvedHazards,
      pendingVerification: (byStatus.reported || 0) + (byStatus.pending_verification || 0),
      disputedCount: byStatus.disputed || 0,
      rejectedCount: byStatus.rejected || 0,
      criticalActive,
      resolutionRate: totalHazards > 0 ? Math.round((resolvedHazards / totalHazards) * 100) : 0,
      avgResolutionHours,
      totalUsers
    },
    charts: {
      byStatus: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      byCategory: byCategoryRaw.map((row) => ({ category: row._id, count: row.count })),
      byPriority,
      recentTrend: recentTrendRaw.map((row) => ({ date: row._id, count: row.count }))
    },
    topPriority: topPriorityDocs.map((d) => d.toJSON())
  });
});

/**
 * PATCH /api/admin/hazards/:id/status
 * Enforces valid lifecycle transitions and records a timestamped audit entry.
 */
const updateHazardStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, reason } = req.body;
  const hazard = await Hazard.findById(req.params.id);

  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  const fromStatus = hazard.status;
  if (!canTransition(fromStatus, nextStatus)) {
    const allowed = getAllowedNextStatuses(fromStatus);
    throw new ApiError(
      400,
      `Invalid status transition from "${fromStatus}" to "${nextStatus}". Allowed next statuses: ${allowed.join(', ')}.`,
      { fromStatus, toStatus: nextStatus, allowedNextStatuses: allowed },
      'INVALID_STATUS_TRANSITION'
    );
  }

  hazard.status = nextStatus;
  hazard.resolvedAt = nextStatus === 'resolved' ? new Date() : null;
  if (nextStatus === 'resolved') {
    hazard.resolutionRound = (hazard.resolutionRound || 0) + 1;
    hazard.repairConfirmedCount = 0;
    hazard.repairBrokenCount = 0;
  }
  hazard.statusHistory.push({
    fromStatus,
    toStatus: nextStatus,
    changedBy: req.user._id,
    changedByName: req.user.name,
    reason: reason || `Status updated by admin to ${STATUS_LABELS[nextStatus]}`,
    timestamp: new Date()
  });

  applyPriorityToDoc(hazard);
  await hazard.save();

  // Notify original reporter about admin decision
  if (hazard.reportedBy.toString() !== req.user._id.toString()) {
    await Notification.create({
      user: hazard.reportedBy,
      hazard: hazard._id,
      type: 'status_change',
      message: `Your report "${hazard.title}" changed from ${STATUS_LABELS[fromStatus]} to ${STATUS_LABELS[nextStatus]}.${reason ? ` Note: ${reason}` : ''}`
    });
  }

  await hazard.populate('reportedBy', 'name civicPoints');
  const json = hazard.toJSON();
  emitHazardUpdated(json);

  res.json({
    success: true,
    message: `Status updated to ${STATUS_LABELS[nextStatus]}.`,
    hazard: {
      ...json,
      allowedNextStatuses: getAllowedNextStatuses(hazard.status)
    }
  });
});

/**
 * GET /api/admin/users
 * Lists registered accounts safely (password hash never returned).
 */
const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find().sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments()
  ]);

  const userIds = users.map((u) => u._id);
  const reportCounts = await Hazard.aggregate([
    { $match: { reportedBy: { $in: userIds } } },
    { $group: { _id: '$reportedBy', count: { $sum: 1 } } }
  ]);
  const countMap = new Map(reportCounts.map((r) => [r._id.toString(), r.count]));

  res.json({
    success: true,
    users: users.map((u) => ({
      ...u.toJSON(),
      reportsCount: countMap.get(u._id.toString()) || 0
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  });
});

/**
 * GET /api/admin/dispatch-plan?crewUnits=5
 * Runs an exact 0/1 Knapsack DP optimizer over real active MongoDB hazards.
 */
const getDispatchPlan = asyncHandler(async (req, res) => {
  const { crewUnits } = req.validatedQuery;
  const activeHazards = await Hazard.find({ status: { $in: ACTIVE_STATUSES } })
    .sort({ priorityScore: -1, createdAt: 1 })
    .limit(500);

  const plan = optimizeDispatchPlan(
    activeHazards.map((d) => d.toJSON()),
    crewUnits
  );

  res.json({
    success: true,
    ...plan
  });
});

module.exports = {
  getDashboardStats,
  updateHazardStatus,
  listUsers,
  getDispatchPlan
};
