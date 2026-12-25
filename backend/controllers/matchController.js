const Match = require('../models/Match');
const Ball = require('../models/Ball');
const InningsSummary = require('../models/InningsSummary');
const PushSubscription = require('../models/PushSubscription');
const { formatMatchResponse } = require('../services/matchEngine');
const { getMatchLeaderboard } = require('../services/leaderboardService');
const { getPublicKey } = require('../services/pushService');

async function listMatches(_req, res, next) {
  try {
    const matches = await Match.find({}).sort({ updatedAt: -1 }).lean();
    return res.status(200).json({
      matches: matches.map((m) => formatMatchResponse(m)),
    });
  } catch (err) {
    return next(err);
  }
}

async function getMatchById(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }
    const summaries = await InningsSummary.find({ matchId, cycle: match.cycle || 1 })
      .sort({ innings: 1 })
      .lean();
    return res.status(200).json({
      match: formatMatchResponse(match),
      summaries,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMatchBalls(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const sinceRaw = req.query.since;
    const since = sinceRaw !== undefined ? Number(sinceRaw) : 0;
    if (!Number.isFinite(since) || since < 0) {
      return res.status(400).json({ error: 'Query parameter "since" must be a non-negative integer.' });
    }

    const limit = req.query.limit ? Math.min(500, Math.max(1, Number(req.query.limit))) : 500;
    const balls = await Ball.find({
      matchId,
      seq: { $gt: Math.floor(since) },
    })
      .sort({ seq: 1 })
      .limit(limit)
      .lean();

    return res.status(200).json({ balls });
  } catch (err) {
    return next(err);
  }
}

async function getMatchSummaries(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }
    const summaries = await InningsSummary.find({ matchId, cycle: match.cycle || 1 })
      .sort({ innings: 1 })
      .lean();
    return res.status(200).json({ summaries });
  } catch (err) {
    return next(err);
  }
}

async function getLeaderboard(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }
    const currentUserId = req.user ? req.user._id.toString() : null;
    const data = await getMatchLeaderboard(matchId, currentUserId, 10);
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
}

async function getVapidKey(_req, res) {
  return res.status(200).json({ publicKey: getPublicKey() });
}

async function savePushSubscription(req, res, next) {
  try {
    const matchId = req.params.id;
    const { endpoint, keys } = req.body || {};
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ error: 'Invalid push subscription payload.' });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        $set: {
          userId: req.user ? req.user._id : null,
          matchId,
          keys: { p256dh: keys.p256dh, auth: keys.auth },
        },
      },
      { upsert: true, new: true }
    );
    return res.status(201).json({ subscribed: true });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMatches,
  getMatchById,
  getMatchBalls,
  getMatchSummaries,
  getLeaderboard,
  getVapidKey,
  savePushSubscription,
};
