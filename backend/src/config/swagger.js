'use strict';

const {
  HAZARD_CATEGORIES,
  SEVERITY_LEVELS,
  HAZARD_STATUSES,
  CATEGORY_LABELS,
  STATUS_LABELS
} = require('../utils/constants');
const {
  FORMULA_VERSION,
  SEVERITY_POINTS,
  MAX_POINTS,
  VERIFICATION_WEIGHTS,
  AGE_POINTS_PER_DAY,
  VULNERABILITY_BONUS
} = require('../services/priorityService');
const { ALLOWED_TRANSITIONS, VERIFICATION_RULES } = require('../services/lifecycleService');

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'HazardAlert API',
    version: '2.0.0',
    description:
      'REST API for HazardAlert — Smart Road Hazard Prioritization System (MERN stack). Protected endpoints require a Bearer JWT returned by /api/auth/login or /api/auth/register.'
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Server and MongoDB health status',
        responses: { 200: { description: 'Healthy' } }
      }
    },
    '/meta': {
      get: {
        tags: ['System'],
        summary: 'Domain enums, lifecycle transitions, and priority scoring formula',
        responses: { 200: { description: 'Metadata returned' } }
      }
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new citizen account (role is always forced to citizen)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Asha Rao' },
                  email: { type: 'string', example: 'asha@example.com' },
                  password: { type: 'string', example: 'SafePass123' },
                  phone: { type: 'string', example: '+91 9876543210' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Account created with JWT token' },
          400: { description: 'Validation failed' },
          409: { description: 'Email already registered' }
        }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive a signed JWT token',
        responses: {
          200: { description: 'Login successful' },
          401: { description: 'Invalid credentials' }
        }
      }
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Current authenticated user profile and activity counts',
        responses: { 200: { description: 'Profile returned' }, 401: { description: 'Unauthorized' } }
      }
    },
    '/hazards': {
      get: {
        tags: ['Hazards'],
        summary: 'List hazards with search, filters, sorting, and pagination',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string', enum: HAZARD_CATEGORIES } },
          { name: 'severity', in: 'query', schema: { type: 'string', enum: SEVERITY_LEVELS } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: HAZARD_STATUSES } },
          { name: 'priorityBand', in: 'query', schema: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] } },
          { name: 'mine', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['priority_desc', 'priority_asc', 'newest', 'oldest', 'most_confirmed'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } }
        ],
        responses: { 200: { description: 'Paginated hazard list' } }
      },
      post: {
        tags: ['Hazards'],
        security: [{ bearerAuth: [] }],
        summary: 'Create a new road hazard report (JSON or multipart/form-data with optional image)',
        responses: {
          201: { description: 'Hazard created' },
          400: { description: 'Validation or invalid image' },
          401: { description: 'Unauthorized' }
        }
      }
    },
    '/hazards/map': {
      get: {
        tags: ['Hazards'],
        summary: 'Lightweight hazard coordinates for interactive map rendering',
        responses: { 200: { description: 'Marker array returned' } }
      }
    },
    '/hazards/nearby': {
      get: {
        tags: ['Hazards'],
        summary: 'Geospatial nearby search and duplicate detection (2dsphere + Haversine)',
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'radiusKm', in: 'query', schema: { type: 'number', default: 2 } }
        ],
        responses: { 200: { description: 'Nearby hazards sorted by distance' } }
      }
    },
    '/hazards/corridor-safety': {
      get: {
        tags: ['Hazards'],
        summary: 'Scores a straight-line commute corridor (A -> B) against active hazards using point-to-segment geometry',
        parameters: [
          { name: 'startLat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'startLng', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'endLat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'endLng', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'corridorMeters', in: 'query', schema: { type: 'number', default: 350 } }
        ],
        responses: { 200: { description: 'Safety score (0-100), grade (A-F), and intersecting hazards' } }
      }
    },
    '/hazards/{id}': {
      get: {
        tags: ['Hazards'],
        summary: 'Get hazard details, priority breakdown, history, and viewer vote',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Hazard details' }, 404: { description: 'Not found' } }
      },
      patch: {
        tags: ['Hazards'],
        security: [{ bearerAuth: [] }],
        summary: 'Update a hazard (owner while editable, or admin)',
        responses: { 200: { description: 'Updated' }, 403: { description: 'Forbidden' } }
      },
      delete: {
        tags: ['Hazards'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete a hazard (owner while editable, or admin)',
        responses: { 200: { description: 'Deleted' }, 403: { description: 'Forbidden' } }
      }
    },
    '/hazards/{id}/vote': {
      post: {
        tags: ['Voting'],
        security: [{ bearerAuth: [] }],
        summary: 'Submit one confirm/dispute vote per user per hazard (duplicate returns 409)',
        responses: {
          201: { description: 'Vote recorded' },
          403: { description: 'Self-vote forbidden' },
          409: { description: 'Duplicate vote or voting closed' }
        }
      },
      put: {
        tags: ['Voting'],
        security: [{ bearerAuth: [] }],
        summary: 'Change your existing vote',
        responses: { 200: { description: 'Vote updated' } }
      },
      delete: {
        tags: ['Voting'],
        security: [{ bearerAuth: [] }],
        summary: 'Withdraw your vote',
        responses: { 200: { description: 'Vote removed' } }
      }
    },
    '/hazards/{id}/repair-checks': {
      get: {
        tags: ['Post-Repair Verification'],
        summary: 'Get post-repair citizen verification checks and outcome for the current resolution round',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Repair check summary and list' }, 404: { description: 'Not found' } }
      }
    },
    '/hazards/{id}/repair-check': {
      post: {
        tags: ['Post-Repair Verification'],
        security: [{ bearerAuth: [] }],
        summary: 'Verify a resolved hazard (confirmed_fixed or still_broken). Auto-reopens when 2+ still_broken outnumber confirmed_fixed.',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['verdict'],
                properties: {
                  verdict: { type: 'string', enum: ['confirmed_fixed', 'still_broken'] },
                  note: { type: 'string', maxLength: 280 }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Check recorded (may include reopened: true)' },
          409: { description: 'Hazard not resolved or duplicate check for current round' }
        }
      }
    },
    '/admin/dashboard': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Aggregated KPIs, chart data, and top priority queue (admin only)',
        responses: { 200: { description: 'Dashboard data' }, 403: { description: 'Admin only' } }
      }
    },
    '/admin/dispatch-plan': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: '0/1 Knapsack DP crew dispatch optimizer compared against FIFO and greedy baselines (admin only)',
        parameters: [
          { name: 'crewUnits', in: 'query', schema: { type: 'integer', default: 5, minimum: 1, maximum: 20 } }
        ],
        responses: { 200: { description: 'Optimal batch + baseline comparisons' }, 403: { description: 'Admin only' } }
      }
    },
    '/admin/hazards/{id}/status': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Transition hazard lifecycle status with audit log (admin only)',
        responses: { 200: { description: 'Status updated' }, 400: { description: 'Invalid transition' } }
      }
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Paginated user directory without sensitive fields (admin only)',
        responses: { 200: { description: 'Users returned' }, 403: { description: 'Admin only' } }
      }
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Fetch current user notifications',
        responses: { 200: { description: 'Notifications returned' } }
      }
    }
  }
};

function getMetaPayload() {
  return {
    categories: HAZARD_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] })),
    severities: SEVERITY_LEVELS,
    statuses: HAZARD_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] })),
    allowedTransitions: ALLOWED_TRANSITIONS,
    verificationRules: VERIFICATION_RULES,
    priorityFormula: {
      version: FORMULA_VERSION,
      maxScore: 100,
      weights: MAX_POINTS,
      severityPoints: SEVERITY_POINTS,
      verificationWeights: VERIFICATION_WEIGHTS,
      agePointsPerDay: AGE_POINTS_PER_DAY,
      vulnerabilityBonus: VULNERABILITY_BONUS,
      bands: [
        { band: 'Critical', min: 80, max: 100 },
        { band: 'High', min: 60, max: 79 },
        { band: 'Medium', min: 35, max: 59 },
        { band: 'Low', min: 0, max: 34 }
      ],
      vulnerabilityDisclaimer:
        'Location vulnerability uses a curated static Hyderabad reference subset of schools and hospitals (300m radius). Locations outside Hyderabad are transparently marked "not_covered".'
    }
  };
}

module.exports = { openApiSpec, getMetaPayload };
