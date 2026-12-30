'use strict';

const mongoose = require('mongoose');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');

function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, null, 'NOT_FOUND'));
}

function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';
  let code = err.code || (statusCode === 413 ? 'PAYLOAD_TOO_LARGE' : 'INTERNAL_ERROR');
  let details = err.details || null;

  // Mongoose invalid ObjectId cast
  if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
    code = 'INVALID_ID';
  }
  // Mongoose schema validation error
  else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = details[0]?.message || 'Validation failed';
  }
  // MongoDB duplicate key error (e.g., unique email or unique vote)
  else if (err && err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `A record with this ${fields.join(', ')} already exists.`
      : 'Duplicate record detected.';
  }
  // Malformed JSON payload from express.json()
  else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body contains invalid JSON.';
  }

  // Never leak internal stack traces or sensitive DB errors in production
  if (statusCode >= 500 && env.isProd) {
    message = 'An unexpected server error occurred.';
    details = null;
  }

  if (statusCode >= 500 && !env.isTest) {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(details ? { details } : {}),
    ...(!env.isProd && statusCode >= 500 ? { stack: err.stack } : {})
  });
}

module.exports = { notFoundHandler, errorHandler };
