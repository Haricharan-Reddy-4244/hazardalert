'use strict';

/**
 * Custom operational error class with HTTP status code and optional details.
 * Helps distinguish expected client errors (4xx) from unexpected server errors (5xx).
 */
class ApiError extends Error {
  constructor(statusCode, message, details = null, code = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
