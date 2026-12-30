'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Verifies the Bearer JWT, reloads the user from MongoDB (ensuring deleted or
 * demoted users cannot keep using old tokens), and attaches `req.user`.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw new ApiError(401, 'Authentication required. Please sign in.', null, 'AUTH_REQUIRED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Your session has expired. Please sign in again.', null, 'TOKEN_EXPIRED');
    }
    throw new ApiError(401, 'Invalid authentication token.', null, 'TOKEN_INVALID');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, 'Account associated with this token no longer exists.', null, 'USER_NOT_FOUND');
  }

  req.user = user;
  next();
});

/**
 * Populates `req.user` when a valid Bearer token is present, but allows
 * anonymous requests to continue for public read routes.
 */
const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    req.user = await User.findById(payload.sub);
  } catch {
    req.user = null;
  }
  return next();
});

module.exports = { protect, optionalAuth, extractBearerToken };
