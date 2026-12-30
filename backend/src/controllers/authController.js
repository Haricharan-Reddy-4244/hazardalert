'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Hazard = require('../models/Hazard');
const Vote = require('../models/Vote');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { algorithm: 'HS256', expiresIn: env.jwtExpiresIn }
  );
}

/**
 * POST /api/auth/register
 * Always assigns role='citizen' server-side to prevent privilege escalation.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email is already registered.', null, 'EMAIL_EXISTS');
  }

  const user = await User.create({
    name,
    email,
    password,
    phone: phone || null,
    role: 'citizen' // Hardcoded — never trust client-supplied role
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    token,
    user: user.toJSON()
  });
});

/**
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    // Generic message prevents email enumeration
    throw new ApiError(401, 'Invalid email or password.', null, 'INVALID_CREDENTIALS');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.', null, 'INVALID_CREDENTIALS');
  }

  const token = signToken(user);

  res.json({
    success: true,
    message: 'Signed in successfully.',
    token,
    user: user.toJSON()
  });
});

/**
 * GET /api/auth/me (protected)
 */
const getMe = asyncHandler(async (req, res) => {
  const [reportsCount, resolvedCount, votesGiven] = await Promise.all([
    Hazard.countDocuments({ reportedBy: req.user._id }),
    Hazard.countDocuments({ reportedBy: req.user._id, status: 'resolved' }),
    Vote.countDocuments({ user: req.user._id })
  ]);

  res.json({
    success: true,
    user: req.user.toJSON(),
    stats: { reportsCount, resolvedCount, votesGiven }
  });
});

module.exports = { register, login, getMe, signToken };
