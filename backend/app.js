const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { getDBStatus } = require('./config/db');
const { getSimulatorStatus } = require('./simulator/ballSimulator');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const matchRoutes = require('./routes/matchRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (env.isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(apiLimiter);

  // Root metadata endpoint for quick browser verification
  app.get('/', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'krikbuzz-live-backend',
      health: '/api/health',
    });
  });

  // Required health check endpoint (keeps exact { status: 'ok' } payload when healthy)
  app.get('/api/health', (_req, res) => {
    const db = getDBStatus();
    if (!db.connected) {
      return res.status(503).json({ status: 'error', db: db.state });
    }
    return res.status(200).json({ status: 'ok' });
  });

  // Extended diagnostics without exposing any credentials or connection URIs
  app.get('/api/health/details', (_req, res) => {
    const db = getDBStatus();
    return res.status(db.connected ? 200 : 503).json({
      status: db.connected ? 'ok' : 'degraded',
      service: 'krikbuzz-live-backend',
      environment: env.nodeEnv,
      database: db,
      simulator: getSimulatorStatus(),
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
