'use strict';

require('dotenv').config();

const parseOrigins = (raw) =>
  (raw || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  allowedOrigins: parseOrigins(
    process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173'
  ),
  maxUploadMb: Math.max(1, Math.min(10, Number(process.env.MAX_UPLOAD_MB) || 5))
};

/**
 * Validates required environment variables at startup so misconfigured
 * production servers fail fast instead of running with insecure defaults.
 */
function validateEnv() {
  const missing = [];
  if (!env.mongoUri && !env.isTest) missing.push('MONGODB_URI');
  if (!env.jwtSecret || env.jwtSecret.length < 16) missing.push('JWT_SECRET (min 16 chars)');
  if (env.isProd && env.allowedOrigins.length === 0) missing.push('ALLOWED_ORIGINS');

  if (missing.length > 0 && !env.isTest) {
    throw new Error(`Missing or invalid environment variables: ${missing.join(', ')}`);
  }
}

module.exports = { env, validateEnv };
