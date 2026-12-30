'use strict';

const express = require('express');
const {
  getDashboardStats,
  updateHazardStatus,
  listUsers
} = require('../controllers/adminController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const { validate } = require('../middleware/validate');
const { idParamSchema, updateStatusSchema } = require('../validators/hazardValidator');

const router = express.Router();

// Every admin route requires a valid JWT AND role === 'admin'
router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/users', listUsers);
router.patch(
  '/hazards/:id/status',
  validate(idParamSchema, 'params'),
  validate(updateStatusSchema),
  updateHazardStatus
);

module.exports = router;
