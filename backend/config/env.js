require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const normalizeOrigin = (value) =>
  String(value || '')
    .trim()
    .replace(/\/+$/, '');

const parseOrigins = (...values) => {
  const seen = new Set();
  for (const value of values) {
    if (!value) continue;
    for (const part of String(value).split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) seen.add(normalized);
    }
  }
  if (seen.size === 0 && !isProduction) {
    return ['http://localhost:5173', 'http://localhost:4173'];
  }
  return [...seen];
};

const clientUrl = normalizeOrigin(
  process.env.CLIENT_URL || (isProduction ? '' : 'http://localhost:5173')
);
const corsOrigins = parseOrigins(process.env.CORS_ORIGINS, process.env.CLIENT_URL);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesOriginPattern = (origin, pattern) => {
  if (pattern === '*') return true;
  if (origin === pattern) return true;
  if (pattern.includes('*')) {
    const regex = new RegExp(`^${pattern.split('*').map(escapeRegex).join('[^/]+')}$`);
    return regex.test(origin);
  }
  return false;
};

const isOriginAllowed = (origin) => {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (corsOrigins.some((pattern) => matchesOriginPattern(normalized, pattern))) {
    return true;
  }
  if (!isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)) {
    return true;
  }
  return false;
};

const isLocalMongoUri = (uri) =>
  /^mongodb(\+srv)?:\/\/([^@]+@)?(localhost|127\.0\.0\.1)(:|\/|$)/i.test(String(uri || '').trim());

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  isProduction,
  clientUrl,
  corsOrigins,
  isOriginAllowed,
  isLocalMongoUri,
  mongodbUri: process.env.MONGODB_URI || (isProduction ? '' : 'mongodb://127.0.0.1:27017/krikbuzz-live'),
  jwtSecret: process.env.JWT_SECRET || (isProduction ? '' : 'dev-only-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
  adminPassword: process.env.ADMIN_PASSWORD || (isProduction ? '' : 'Admin@12345'),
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

function validateProductionEnv() {
  if (!env.isProduction) return;

  const errors = [];

  if (!env.mongodbUri) {
    errors.push('MONGODB_URI is required in production (use your MongoDB Atlas connection string).');
  } else if (isLocalMongoUri(env.mongodbUri)) {
    errors.push('MONGODB_URI must point to MongoDB Atlas in production, not localhost/127.0.0.1.');
  }

  if (!env.jwtSecret) {
    errors.push('JWT_SECRET is required in production.');
  } else if (env.jwtSecret.length < 32) {
    console.warn('[Config] Warning: JWT_SECRET is shorter than 32 characters. Use a stronger secret.');
  }

  if (!env.adminPassword) {
    errors.push('ADMIN_PASSWORD is required in production.');
  }

  if (env.corsOrigins.length === 0) {
    console.warn(
      '[Config] Warning: Neither CLIENT_URL nor CORS_ORIGINS is set. Browser requests from your frontend will be blocked by CORS.'
    );
  }

  if (!env.geminiApiKey) {
    console.warn('[Config] GEMINI_API_KEY not set — AI commentary/Q&A/moderation will use deterministic fallback mode.');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid production environment configuration:\n- ${errors.join('\n- ')}`);
  }
}

env.validateProductionEnv = validateProductionEnv;

module.exports = env;
