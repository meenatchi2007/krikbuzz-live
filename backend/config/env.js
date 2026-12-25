require('dotenv').config();

const parseOrigins = (value) => {
  if (!value) return ['http://localhost:5173', 'http://localhost:4173'];
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  corsOrigins: parseOrigins(process.env.CORS_ORIGINS || process.env.CLIENT_URL),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krikbuzz-live',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@12345',
  simulatorAutoStart: process.env.SIMULATOR_AUTO_START !== 'false',
  simulatorIntervalMs: Math.max(500, Number(process.env.SIMULATOR_INTERVAL_MS) || 3000),
  demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
  aiProvider: process.env.AI_PROVIDER || 'gemini',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  aiTimeoutMs: Math.max(1000, Number(process.env.AI_TIMEOUT_MS) || 6000),
  redisUrl: process.env.REDIS_URL || '',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:admin@krikbuzz.live',
};
