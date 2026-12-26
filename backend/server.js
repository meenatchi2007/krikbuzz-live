const http = require('http');
const env = require('./config/env');
const { connectDB, disconnectDB, getDBStatus } = require('./config/db');
const { initRedis, closeRedis } = require('./config/redis');
const { createApp } = require('./app');
const { initSockets, closeSockets } = require('./sockets');
const { initWebPush } = require('./services/pushService');
const { ensureDefaultAdmin, ensureDemoMatch } = require('./services/matchEngine');
const { startSimulator, stopSimulator } = require('./simulator/ballSimulator');
const User = require('./models/User');
const Match = require('./models/Match');

async function migrateUsers() {
  // Ensure all existing users have the followedMatches array field
  // (documents created before the field was added will be missing it)
  const result = await User.updateMany(
    { followedMatches: { $exists: false } },
    { $set: { followedMatches: [] } }
  );
  if (result.modifiedCount > 0) {
    console.log(`[Startup] Migrated followedMatches field on ${result.modifiedCount} user(s)`);
  }
}

async function startServer() {
  env.validateProductionEnv();

  await connectDB();
  const dbStatus = getDBStatus();
  console.log(`[MongoDB] Connected (db: ${dbStatus.name || 'default'})`);

  await initRedis();
  initWebPush();

  await ensureDefaultAdmin();
  await ensureDemoMatch(env.demoMatchId);
  await migrateUsers();

  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(env.port, '0.0.0.0', () => {
      server.removeListener('error', reject);
      console.log(`[Server] Krikbuzz Live backend listening on 0.0.0.0:${env.port} (${env.nodeEnv})`);
      console.log(`[Server] Allowed CORS origins: ${env.corsOrigins.length ? env.corsOrigins.join(', ') : '(none configured)'}`);
      console.log('[Server] WebSocket endpoints: /ws?matchId=demo&since=0 & /socket.io');
      resolve();
    });
  });

  // Always reset the DB flag first — an unclean kill (SIGKILL / crash) leaves
  // simulatorRunning: true in MongoDB even though no timer is running in the
  // new process. Resetting here ensures MongoDB always reflects reality.
  await Match.updateOne(
    { matchId: env.demoMatchId },
    { $set: { simulatorRunning: false } }
  ).catch(() => {});

  if (env.simulatorAutoStart) {
    const result = await startSimulator(env.demoMatchId, env.simulatorIntervalMs);
    if (result.started) {
      console.log(`[Server] Simulator auto-started — new ball every ${env.simulatorIntervalMs}ms`);
    }
  } else {
    console.log('[Server] Simulator auto-start disabled (SIMULATOR_AUTO_START=false)');
  }

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
    try {
      await stopSimulator();
      await closeSockets();
      await new Promise((resolve) => server.close(() => resolve()));
      await closeRedis();
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error('[Server] Error during shutdown:', err.message);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return { app, server };
}

if (require.main === module) {
  process.on('unhandledRejection', (reason) => {
    console.error('[Process] Unhandled rejection:', reason);
  });

  startServer().catch((err) => {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { startServer };
