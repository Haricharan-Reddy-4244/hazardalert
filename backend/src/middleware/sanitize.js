'use strict';

/**
 * Express-5-compatible NoSQL operator sanitizer.
 * Note: We intentionally do NOT use `express-mongo-sanitize` because it tries
 * to reassign `req.query`, which is a read-only getter in Express 5.
 * Query strings are validated strictly via Zod schemas instead.
 */
function stripDangerousKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (value && typeof value === 'object' && value.constructor === Object) {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = stripDangerousKeys(val);
    }
    return clean;
  }
  return value;
}

function sanitizeBody(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  next();
}

module.exports = { sanitizeBody, stripDangerousKeys };
