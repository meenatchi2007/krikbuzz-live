const rateLimit = require('express-rate-limit');

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.path === '/' ||
    req.path === '/health' ||
    req.path === '/api/health' ||
    req.path === '/api/health/details',
  message: { error: 'Too many requests. Please slow down and try again.' },
});

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a minute.' },
});

// Strict per-user sliding window: maximum 5 chat messages per user per 10 seconds
const chatWindowMap = new Map();
const CHAT_WINDOW_MS = 10 * 1000;
const CHAT_MAX_MESSAGES = 5;

function chatRateLimiter(req, res, next) {
  const key = req.user ? req.user._id.toString() : req.ip;
  const now = Date.now();
  const timestamps = (chatWindowMap.get(key) || []).filter((ts) => now - ts < CHAT_WINDOW_MS);

  if (timestamps.length >= CHAT_MAX_MESSAGES) {
    const retryAfterSec = Math.ceil((CHAT_WINDOW_MS - (now - timestamps[0])) / 1000);
    res.set('Retry-After', String(Math.max(1, retryAfterSec)));
    return res.status(429).json({
      error: `Rate limit exceeded. Maximum ${CHAT_MAX_MESSAGES} messages per 10 seconds.`,
    });
  }

  timestamps.push(now);
  chatWindowMap.set(key, timestamps);
  return next();
}

function resetChatRateLimiter() {
  chatWindowMap.clear();
}

module.exports = { apiLimiter, authLimiter, chatRateLimiter, resetChatRateLimiter };
