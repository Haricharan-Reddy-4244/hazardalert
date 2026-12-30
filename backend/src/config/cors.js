'use strict';

const { env } = require('./env');

/**
 * Strict CORS configuration:
 * - Allows requests with no Origin header (curl, Postman, server-to-server health checks).
 * - In production, ONLY allows origins explicitly listed in ALLOWED_ORIGINS.
 * - In development/test, also allows localhost / 127.0.0.1 Vite dev servers.
 */
function isOriginAllowed(origin) {
  if (!origin) return true;
  if (env.allowedOrigins.includes(origin)) return true;
  if (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true;
  }
  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    const err = new Error('Origin not allowed by CORS policy');
    err.statusCode = 403;
    return callback(err);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

module.exports = { corsOptions, isOriginAllowed };
