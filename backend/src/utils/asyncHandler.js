'use strict';

/**
 * Wraps async route handlers so rejected promises are forwarded to Express error middleware.
 * (Express 5 already forwards rejections natively, and this helper keeps intent explicit.)
 */
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = asyncHandler;
