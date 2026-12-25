const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');
const { getUserPredictionStats } = require('../services/leaderboardService');
const { sanitizeText } = require('../utils/cricket');
const env = require('../config/env');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function signup(req, res, next) {
  try {
    const name = sanitizeText(req.body?.name || '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters long.' });
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Always enforce role: 'fan' on public signup
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'fan',
      followedMatches: [env.demoMatchId],
    });

    // Do NOT issue a token on signup — the user must log in explicitly.
    return res.status(201).json({
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);

    // Ensure the user follows the demo match so they receive match notifications immediately.
    // $addToSet is idempotent — safe to call on every login.
    if (env.demoMatchId && !(user.followedMatches || []).includes(env.demoMatchId)) {
      await User.updateOne(
        { _id: user._id },
        { $addToSet: { followedMatches: env.demoMatchId } }
      );
    }

    return res.status(200).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    // Backfill: ensure existing users follow the demo match so they receive notifications.
    if (env.demoMatchId && !(req.user.followedMatches || []).includes(env.demoMatchId)) {
      await User.updateOne(
        { _id: req.user._id },
        { $addToSet: { followedMatches: env.demoMatchId } }
      );
      req.user.followedMatches = [...(req.user.followedMatches || []), env.demoMatchId];
    }
    const stats = await getUserPredictionStats(req.user._id);
    return res.status(200).json({
      user: req.user.toSafeJSON(),
      stats,
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(_req, res) {
  return res.status(200).json({ ok: true, message: 'Logged out successfully.' });
}

module.exports = { signup, login, getMe, logout };
