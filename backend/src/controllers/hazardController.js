'use strict';

const Hazard = require('../models/Hazard');
const Vote = require('../models/Vote');
const RepairCheck = require('../models/RepairCheck');
const User = require('../models/User');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { haversineKm, distancePointToSegmentKm } = require('../utils/geo');
const { ACTIVE_STATUSES, TERMINAL_STATUSES } = require('../utils/constants');
const { applyPriorityToDoc } = require('../services/priorityService');
const { getAllowedNextStatuses } = require('../services/lifecycleService');
const { emitHazardCreated, emitHazardUpdated } = require('../services/socketService');
const { removeUploadedFile } = require('../middleware/upload');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SORT_MAP = {
  priority_desc: { priorityScore: -1, createdAt: -1 },
  priority_asc: { priorityScore: 1, createdAt: -1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  most_confirmed: { confirmCount: -1, priorityScore: -1 }
};

function canUserManageHazard(hazard, user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return hazard.reportedBy.toString() === user._id.toString();
}

/**
 * GET /api/hazards
 * Paginated, searchable, filterable, sortable list of road hazards.
 */
const listHazards = asyncHandler(async (req, res) => {
  const { search, category, severity, status, priorityBand, mine, sort, page, limit } =
    req.validatedQuery;

  const filter = {};
  if (category) filter.category = category;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (priorityBand) filter.priorityBand = priorityBand;

  if (mine === 'true') {
    if (!req.user) {
      throw new ApiError(401, 'Sign in to view your submitted reports.', null, 'AUTH_REQUIRED');
    }
    filter.reportedBy = req.user._id;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: safeRegex }, { description: safeRegex }, { address: safeRegex }];
  }

  const sortSpec = SORT_MAP[sort] || SORT_MAP.priority_desc;
  const skip = (page - 1) * limit;

  const [hazards, total] = await Promise.all([
    Hazard.find(filter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .populate('reportedBy', 'name civicPoints'),
    Hazard.countDocuments(filter)
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  res.json({
    success: true,
    hazards: hazards.map((h) => h.toJSON()),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  });
});

/**
 * GET /api/hazards/map
 * Lightweight marker projection for the interactive Leaflet map.
 */
const getMapHazards = asyncHandler(async (req, res) => {
  const { category, severity, status, priorityBand } = req.validatedQuery || {};
  const filter = {};
  if (category) filter.category = category;
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (priorityBand) filter.priorityBand = priorityBand;

  const hazards = await Hazard.find(filter)
    .sort({ priorityScore: -1, createdAt: -1 })
    .limit(500)
    .select('title category severity status location address priorityScore priorityBand confirmCount disputeCount createdAt');

  res.json({
    success: true,
    count: hazards.length,
    hazards: hazards.map((h) => h.toJSON())
  });
});

/**
 * GET /api/hazards/stats/public
 * Public aggregate overview for the landing page and community header.
 */
const getPublicStats = asyncHandler(async (_req, res) => {
  const [total, active, resolved, critical, byCategory] = await Promise.all([
    Hazard.countDocuments(),
    Hazard.countDocuments({ status: { $in: ACTIVE_STATUSES } }),
    Hazard.countDocuments({ status: 'resolved' }),
    Hazard.countDocuments({ priorityBand: 'Critical', status: { $in: ACTIVE_STATUSES } }),
    Hazard.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ])
  ]);

  res.json({
    success: true,
    stats: {
      total,
      active,
      resolved,
      critical,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      byCategory: byCategory.map((row) => ({ category: row._id, count: row.count }))
    }
  });
});

/**
 * GET /api/hazards/nearby?lat=&lng=&radiusKm=
 * Uses MongoDB 2dsphere geospatial query + exact Haversine distance sorting.
 */
const getNearbyHazards = asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm } = req.validatedQuery;

  const hazards = await Hazard.find({
    status: { $nin: TERMINAL_STATUSES },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: radiusKm * 1000
      }
    }
  })
    .limit(50)
    .populate('reportedBy', 'name');

  const items = hazards.map((h) => {
    const json = h.toJSON();
    const distanceKm = haversineKm(lat, lng, json.latitude, json.longitude);
    return {
      ...json,
      distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(3)) : null,
      distanceMeters: distanceKm !== null ? Math.round(distanceKm * 1000) : null
    };
  });

  res.json({
    success: true,
    count: items.length,
    hazards: items
  });
});

/**
 * GET /api/hazards/:id
 */
const getHazardById = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id).populate('reportedBy', 'name civicPoints role');
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  let myVote = null;
  if (req.user) {
    const voteDoc = await Vote.findOne({ hazard: hazard._id, user: req.user._id });
    if (voteDoc) {
      myVote = {
        id: voteDoc._id.toString(),
        voteType: voteDoc.voteType,
        note: voteDoc.note,
        createdAt: voteDoc.createdAt
      };
    }
  }

  const json = hazard.toJSON();
  res.json({
    success: true,
    hazard: {
      ...json,
      allowedNextStatuses: getAllowedNextStatuses(hazard.status),
      myVote
    }
  });
});

/**
 * POST /api/hazards
 */
const createHazard = asyncHandler(async (req, res) => {
  const { title, description, category, severity, latitude, longitude, address, imageUrl } = req.body;
  const finalImageUrl = req.uploadedImageUrl || (imageUrl ? imageUrl : null);

  const hazard = new Hazard({
    title,
    description,
    category,
    severity,
    status: 'reported',
    location: {
      type: 'Point',
      coordinates: [longitude, latitude] // GeoJSON order: [lng, lat]
    },
    address: address || '',
    imageUrl: finalImageUrl,
    reportedBy: req.user._id,
    confirmCount: 0,
    disputeCount: 0,
    statusHistory: [
      {
        fromStatus: null,
        toStatus: 'reported',
        changedBy: req.user._id,
        changedByName: req.user.name,
        reason: 'Initial hazard report submitted by citizen',
        timestamp: new Date()
      }
    ]
  });

  hazard.createdAt = new Date();
  applyPriorityToDoc(hazard);
  await hazard.save();

  await User.findByIdAndUpdate(req.user._id, { $inc: { civicPoints: 10 } });
  await hazard.populate('reportedBy', 'name civicPoints');

  const json = hazard.toJSON();
  emitHazardCreated(json);

  res.status(201).json({
    success: true,
    message: 'Hazard report submitted successfully.',
    hazard: json
  });
});

/**
 * PATCH /api/hazards/:id
 * Owner (while report is still editable) or admin can update report details.
 */
const updateHazard = asyncHandler(async (req, res) => {
  if ((!req.body || Object.keys(req.body).length === 0) && !req.uploadedImageUrl) {
    throw new ApiError(400, 'Provide at least one field or image to update.', null, 'VALIDATION_ERROR');
  }

  const hazard = await Hazard.findById(req.params.id);
  if (!hazard) {
    if (req.uploadedImageUrl) removeUploadedFile(req.uploadedImageUrl);
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  if (!canUserManageHazard(hazard, req.user)) {
    if (req.uploadedImageUrl) removeUploadedFile(req.uploadedImageUrl);
    throw new ApiError(403, 'You can only edit your own hazard reports.', null, 'FORBIDDEN');
  }

  const citizenEditableStatuses = ['reported', 'pending_verification', 'disputed'];
  if (req.user.role !== 'admin' && !citizenEditableStatuses.includes(hazard.status)) {
    if (req.uploadedImageUrl) removeUploadedFile(req.uploadedImageUrl);
    throw new ApiError(
      409,
      `Reports with status "${hazard.status}" can no longer be edited by citizens.`,
      null,
      'EDIT_LOCKED'
    );
  }

  const { title, description, category, severity, latitude, longitude, address, imageUrl, removeImage } =
    req.body;

  if (title !== undefined) hazard.title = title;
  if (description !== undefined) hazard.description = description;
  if (category !== undefined) hazard.category = category;
  if (severity !== undefined) hazard.severity = severity;
  if (address !== undefined) hazard.address = address;
  if (latitude !== undefined && longitude !== undefined) {
    hazard.location = { type: 'Point', coordinates: [longitude, latitude] };
  }

  const shouldRemove = removeImage === true || removeImage === 'true';
  if (req.uploadedImageUrl) {
    if (hazard.imageUrl) removeUploadedFile(hazard.imageUrl);
    hazard.imageUrl = req.uploadedImageUrl;
  } else if (shouldRemove) {
    if (hazard.imageUrl) removeUploadedFile(hazard.imageUrl);
    hazard.imageUrl = null;
  } else if (imageUrl !== undefined) {
    if (hazard.imageUrl && hazard.imageUrl !== imageUrl) removeUploadedFile(hazard.imageUrl);
    hazard.imageUrl = imageUrl || null;
  }

  applyPriorityToDoc(hazard);
  await hazard.save();
  await hazard.populate('reportedBy', 'name civicPoints');

  const json = hazard.toJSON();
  emitHazardUpdated(json);

  res.json({
    success: true,
    message: 'Hazard report updated.',
    hazard: json
  });
});

/**
 * DELETE /api/hazards/:id
 * Owner or admin can delete a hazard report (cleans up votes, notifications, and uploaded image).
 */
const deleteHazard = asyncHandler(async (req, res) => {
  const hazard = await Hazard.findById(req.params.id);
  if (!hazard) {
    throw new ApiError(404, 'Hazard report not found.', null, 'HAZARD_NOT_FOUND');
  }

  if (!canUserManageHazard(hazard, req.user)) {
    throw new ApiError(403, 'You can only delete your own hazard reports.', null, 'FORBIDDEN');
  }

  const citizenDeletableStatuses = ['reported', 'pending_verification', 'disputed'];
  if (req.user.role !== 'admin' && !citizenDeletableStatuses.includes(hazard.status)) {
    throw new ApiError(
      409,
      `Reports with status "${hazard.status}" cannot be deleted by citizens.`,
      null,
      'DELETE_LOCKED'
    );
  }

  await Promise.all([
    Vote.deleteMany({ hazard: hazard._id }),
    RepairCheck.deleteMany({ hazard: hazard._id }),
    Notification.deleteMany({ hazard: hazard._id }),
    hazard.deleteOne()
  ]);

  if (hazard.imageUrl) {
    removeUploadedFile(hazard.imageUrl);
  }

  res.json({
    success: true,
    message: 'Hazard report deleted successfully.'
  });
});

/**
 * GET /api/hazards/corridor-safety?startLat=&startLng=&endLat=&endLng=&corridorMeters=350
 * Scores a straight-line commute corridor against real active MongoDB hazards.
 */
const getCorridorSafety = asyncHandler(async (req, res) => {
  const { startLat, startLng, endLat, endLng, corridorMeters } = req.validatedQuery;
  const corridorKm = corridorMeters / 1000;
  const routeLengthKm = haversineKm(startLat, startLng, endLat, endLng) || 0;

  // Bounding box pre-filter expanded by corridor width
  const latPad = corridorKm / 110 + 0.01;
  const lngPad = corridorKm / 90 + 0.01;
  const minLat = Math.min(startLat, endLat) - latPad;
  const maxLat = Math.max(startLat, endLat) + latPad;
  const minLng = Math.min(startLng, endLng) - lngPad;
  const maxLng = Math.max(startLng, endLng) + lngPad;

  const candidates = await Hazard.find({
    status: { $in: ACTIVE_STATUSES },
    'location.coordinates.1': { $gte: minLat, $lte: maxLat },
    'location.coordinates.0': { $gte: minLng, $lte: maxLng }
  })
    .limit(500)
    .select('title category severity status location address priorityScore priorityBand');

  const bandPenalties = { Critical: 25, High: 15, Medium: 8, Low: 3 };
  const intersecting = [];

  for (const doc of candidates) {
    const json = doc.toJSON();
    const distKm = distancePointToSegmentKm(
      json.latitude,
      json.longitude,
      startLat,
      startLng,
      endLat,
      endLng
    );
    if (distKm !== null && distKm <= corridorKm) {
      intersecting.push({
        ...json,
        distanceFromPathMeters: Math.round(distKm * 1000),
        penalty: bandPenalties[json.priorityBand] || 3
      });
    }
  }

  intersecting.sort((a, b) => b.priorityScore - a.priorityScore || a.distanceFromPathMeters - b.distanceFromPathMeters);

  const totalPenalty = intersecting.reduce((sum, h) => sum + h.penalty, 0);
  const safetyScore = Math.max(0, Math.min(100, 100 - totalPenalty));
  const grade =
    safetyScore >= 85 ? 'A' : safetyScore >= 70 ? 'B' : safetyScore >= 55 ? 'C' : safetyScore >= 35 ? 'D' : 'F';

  res.json({
    success: true,
    safetyScore,
    grade,
    routeLengthKm: Number(routeLengthKm.toFixed(2)),
    corridorMeters,
    hazardCount: intersecting.length,
    hazards: intersecting,
    disclaimer:
      'Straight-line corridor check against active reported hazards (not turn-by-turn road navigation).'
  });
});

module.exports = {
  listHazards,
  getMapHazards,
  getPublicStats,
  getNearbyHazards,
  getCorridorSafety,
  getHazardById,
  createHazard,
  updateHazard,
  deleteHazard
};
