'use strict';

const { z } = require('zod');
const {
  HAZARD_CATEGORIES,
  SEVERITY_LEVELS,
  HAZARD_STATUSES,
  PRIORITY_BANDS
} = require('../utils/constants');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid resource identifier');

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(500, 'Image URL is too long')
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/uploads/')) return !val.includes('..');
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Image URL must be a valid https:// URL' }
  )
  .optional()
  .or(z.literal(''));

const coordNumber = (min, max, label) =>
  z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      const num = Number(val);
      return Number.isNaN(num) ? val : num;
    },
    z
      .number({ required_error: `${label} is required`, invalid_type_error: `${label} must be a number` })
      .finite(`${label} must be a finite number`)
      .min(min, `${label} must be between ${min} and ${max}`)
      .max(max, `${label} must be between ${min} and ${max}`)
  );

const createHazardSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(4, 'Title must be at least 4 characters')
    .max(140, 'Title cannot exceed 140 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(1500, 'Description cannot exceed 1500 characters'),
  category: z.enum(HAZARD_CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${HAZARD_CATEGORIES.join(', ')}` })
  }),
  severity: z.enum(SEVERITY_LEVELS, {
    errorMap: () => ({ message: `Severity must be one of: ${SEVERITY_LEVELS.join(', ')}` })
  }),
  latitude: coordNumber(-90, 90, 'Latitude'),
  longitude: coordNumber(-180, 180, 'Longitude'),
  address: z.string().trim().max(250, 'Address cannot exceed 250 characters').optional().default(''),
  imageUrl: safeImageUrlSchema
});

const updateHazardSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    description: z.string().trim().min(10).max(1500).optional(),
    category: z.enum(HAZARD_CATEGORIES).optional(),
    severity: z.enum(SEVERITY_LEVELS).optional(),
    latitude: coordNumber(-90, 90, 'Latitude').optional(),
    longitude: coordNumber(-180, 180, 'Longitude').optional(),
    address: z.string().trim().max(250).optional(),
    imageUrl: safeImageUrlSchema,
    removeImage: z.union([z.boolean(), z.enum(['true', 'false'])]).optional()
  })
  .refine(
    (data) => {
      const hasLat = data.latitude !== undefined;
      const hasLng = data.longitude !== undefined;
      return hasLat === hasLng;
    },
    { message: 'Both latitude and longitude must be provided together' }
  );

const updateStatusSchema = z
  .object({
    status: z.enum(HAZARD_STATUSES, {
      errorMap: () => ({ message: `Status must be one of: ${HAZARD_STATUSES.join(', ')}` })
    }),
    reason: z.string().trim().max(400, 'Reason cannot exceed 400 characters').optional().default('')
  })
  .refine(
    (data) => data.status !== 'rejected' || data.reason.trim().length >= 5,
    { message: 'A reason of at least 5 characters is required when rejecting a report', path: ['reason'] }
  );

const listHazardsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(HAZARD_CATEGORIES).optional(),
  severity: z.enum(SEVERITY_LEVELS).optional(),
  status: z.enum(HAZARD_STATUSES).optional(),
  priorityBand: z.enum(PRIORITY_BANDS).optional(),
  mine: z.enum(['true', 'false']).optional(),
  sort: z
    .enum(['priority_desc', 'priority_asc', 'newest', 'oldest', 'most_confirmed'])
    .optional()
    .default('priority_desc'),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(12)
});

const nearbyQuerySchema = z.object({
  lat: coordNumber(-90, 90, 'Latitude'),
  lng: coordNumber(-180, 180, 'Longitude'),
  radiusKm: z.coerce.number().finite().min(0.05).max(50).optional().default(2)
});

const idParamSchema = z.object({
  id: objectIdSchema
});

const corridorQuerySchema = z.object({
  startLat: coordNumber(-90, 90, 'Start latitude'),
  startLng: coordNumber(-180, 180, 'Start longitude'),
  endLat: coordNumber(-90, 90, 'End latitude'),
  endLng: coordNumber(-180, 180, 'End longitude'),
  corridorMeters: z.coerce.number().finite().min(50).max(2000).optional().default(350)
});

const dispatchQuerySchema = z.object({
  crewUnits: z.coerce.number().int().min(1).max(20).optional().default(5)
});

module.exports = {
  objectIdSchema,
  createHazardSchema,
  updateHazardSchema,
  updateStatusSchema,
  listHazardsQuerySchema,
  nearbyQuerySchema,
  corridorQuerySchema,
  dispatchQuerySchema,
  idParamSchema
};
