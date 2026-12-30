'use strict';

const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');

const makeLimiter = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest, // Automated test suites verify rate limits separately if needed
    handler: (_req, res) =>
      res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        message
      })
  });

const apiLimiter = makeLimiter(
  15 * 60 * 1000,
  300,
  'Too many requests from this IP. Please try again in a few minutes.'
);

const authLimiter = makeLimiter(
  15 * 60 * 1000,
  20,
  'Too many authentication attempts. Please wait 15 minutes and try again.'
);

const reportLimiter = makeLimiter(
  60 * 60 * 1000,
  20,
  'Report submission limit reached (20 per hour). Please try again later.'
);

module.exports = { apiLimiter, authLimiter, reportLimiter };
