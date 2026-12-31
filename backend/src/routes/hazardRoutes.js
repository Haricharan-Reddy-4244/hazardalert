'use strict';

const express = require('express');
const {
  listHazards,
  getMapHazards,
  getPublicStats,
  getNearbyHazards,
  getCorridorSafety,
  getHazardById,
  createHazard,
  updateHazard,
  deleteHazard
} = require('../controllers/hazardController');
const {
  submitVote,
  updateVote,
  deleteVote,
  getHazardVotes
} = require('../controllers/voteController');
const {
  getRepairChecks,
  submitRepairCheck
} = require('../controllers/repairCheckController');
const { protect, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { handleHazardImageUpload } = require('../middleware/upload');
const { reportLimiter } = require('../middleware/rateLimiter');
const {
  createHazardSchema,
  updateHazardSchema,
  listHazardsQuerySchema,
  nearbyQuerySchema,
  corridorQuerySchema,
  idParamSchema
} = require('../validators/hazardValidator');
const { voteSchema, repairCheckSchema } = require('../validators/voteValidator');

const router = express.Router();

// Static routes MUST come before /:id so Express never treats them as ObjectIds
router.get('/stats/public', getPublicStats);
router.get('/map', validate(listHazardsQuerySchema, 'query'), getMapHazards);
router.get('/nearby', validate(nearbyQuerySchema, 'query'), getNearbyHazards);
router.get('/corridor-safety', validate(corridorQuerySchema, 'query'), getCorridorSafety);

router.get('/', optionalAuth, validate(listHazardsQuerySchema, 'query'), listHazards);
router.post(
  '/',
  protect,
  reportLimiter,
  handleHazardImageUpload,
  validate(createHazardSchema),
  createHazard
);

router.get('/:id', optionalAuth, validate(idParamSchema, 'params'), getHazardById);
router.patch(
  '/:id',
  protect,
  validate(idParamSchema, 'params'),
  handleHazardImageUpload,
  validate(updateHazardSchema),
  updateHazard
);
router.delete('/:id', protect, validate(idParamSchema, 'params'), deleteHazard);

// Community verification voting
router.get('/:id/votes', validate(idParamSchema, 'params'), getHazardVotes);
router.post(
  '/:id/vote',
  protect,
  validate(idParamSchema, 'params'),
  validate(voteSchema),
  submitVote
);
router.put(
  '/:id/vote',
  protect,
  validate(idParamSchema, 'params'),
  validate(voteSchema),
  updateVote
);
router.delete('/:id/vote', protect, validate(idParamSchema, 'params'), deleteVote);

// Closed-loop post-repair citizen verification (scoped per resolutionRound)
router.get(
  '/:id/repair-checks',
  optionalAuth,
  validate(idParamSchema, 'params'),
  getRepairChecks
);
router.post(
  '/:id/repair-check',
  protect,
  validate(idParamSchema, 'params'),
  validate(repairCheckSchema),
  submitRepairCheck
);

module.exports = router;
