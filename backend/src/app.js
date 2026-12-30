'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const swaggerUi = require('swagger-ui-express');

const { env } = require('./config/env');
const { corsOptions } = require('./config/cors');
const { openApiSpec, getMetaPayload } = require('./config/swagger');
const { sanitizeBody } = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimiter');
const { UPLOAD_DIR } = require('./middleware/upload');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const hazardRoutes = require('./routes/hazardRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();

// Trust first proxy (needed on Render/Railway so express-rate-limit reads real client IP)
if (env.isProd) {
  app.set('trust proxy', 1);
}

// Security headers (allow cross-origin image loads for uploaded hazard photos)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

app.use(cors(corsOptions));

if (!env.isTest) {
  app.use(morgan(env.isProd ? 'combined' : 'dev'));
}

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeBody);

// Serve validated uploaded images safely with nosniff
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(UPLOAD_DIR, { dotfiles: 'ignore', index: false })
);

// Apply general rate limit across API routes
app.use('/api', apiLimiter);

// Health check & metadata
app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: 'HazardAlert API',
    version: '2.0.0',
    database: dbReady ? 'connected' : 'disconnected',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/meta', (_req, res) => {
  res.json({ success: true, ...getMetaPayload() });
});

// Interactive OpenAPI documentation
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// Core REST API routers
app.use('/api/auth', authRoutes);
app.use('/api/hazards', hazardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
