'use strict';

/**
 * Shared domain constants kept in one place so models, validators, services,
 * and API metadata endpoints stay 100% consistent.
 */
const ROLES = ['citizen', 'admin'];

const HAZARD_CATEGORIES = [
  'pothole',
  'waterlogging',
  'open_manhole',
  'road_damage',
  'fallen_tree',
  'accident',
  'road_obstruction',
  'other'
];

const SEVERITY_LEVELS = ['low', 'medium', 'high', 'critical'];

const HAZARD_STATUSES = [
  'reported',
  'pending_verification',
  'verified',
  'in_progress',
  'resolved',
  'disputed',
  'rejected'
];

const TERMINAL_STATUSES = ['resolved', 'rejected'];
const ACTIVE_STATUSES = ['reported', 'pending_verification', 'verified', 'in_progress', 'disputed'];

const VOTE_TYPES = ['confirm', 'dispute'];

const PRIORITY_BANDS = ['Critical', 'High', 'Medium', 'Low'];

const CATEGORY_LABELS = {
  pothole: 'Pothole',
  waterlogging: 'Waterlogging',
  open_manhole: 'Open Manhole',
  road_damage: 'Road Damage',
  fallen_tree: 'Fallen Tree',
  accident: 'Accident',
  road_obstruction: 'Road Obstruction',
  other: 'Other'
};

const STATUS_LABELS = {
  reported: 'Reported',
  pending_verification: 'Pending Verification',
  verified: 'Verified',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  disputed: 'Disputed',
  rejected: 'Rejected'
};

module.exports = {
  ROLES,
  HAZARD_CATEGORIES,
  SEVERITY_LEVELS,
  HAZARD_STATUSES,
  TERMINAL_STATUSES,
  ACTIVE_STATUSES,
  VOTE_TYPES,
  PRIORITY_BANDS,
  CATEGORY_LABELS,
  STATUS_LABELS
};
