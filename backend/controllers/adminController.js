const Match = require('../models/Match');
const User = require('../models/User');
const Ball = require('../models/Ball');
const Prediction = require('../models/Prediction');
const ChatMessage = require('../models/ChatMessage');
const { simulateBall, formatMatchResponse, ensureDemoMatch } = require('../services/matchEngine');
const { startSimulator, stopSimulator, getSimulatorStatus } = require('../simulator/ballSimulator');
const { getSocketStats } = require('../sockets');

async function simulateMatch(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const action = req.body?.action || 'ball';

    if (action === 'start') {
      const intervalMs = Number(req.body?.intervalMs) || undefined;
      const result = await startSimulator(matchId, intervalMs);
      return res.status(200).json(result);
    }

    if (action === 'stop') {
      const result = await stopSimulator(matchId);
      return res.status(200).json(result);
    }

    if (action === 'ball') {
      const count = Math.min(12, Math.max(1, Number(req.body?.count) || 1));
      const outcome = req.body?.outcome || null;
      const simulatedBalls = [];
      let lastMatch = null;
      for (let i = 0; i < count; i += 1) {
        const resSim = await simulateBall(matchId, outcome, { autoRestart: true });
        if (resSim.ball) simulatedBalls.push(resSim.ball);
        lastMatch = resSim.match;
      }
      return res.status(200).json({
        simulated: simulatedBalls.length,
        balls: simulatedBalls,
        match: lastMatch,
      });
    }

    return res.status(400).json({ error: 'Invalid simulation action. Use "ball", "start", or "stop".' });
  } catch (err) {
    return next(err);
  }
}

async function getAdminOverview(_req, res, next) {
  try {
    await ensureDemoMatch();
    const [matches, userCount, ballCount, predictionCount, chatCount, rejectedChatCount] =
      await Promise.all([
        Match.find({}).sort({ updatedAt: -1 }).lean(),
        User.countDocuments({}),
        Ball.countDocuments({}),
        Prediction.countDocuments({}),
        ChatMessage.countDocuments({ moderationStatus: 'approved' }),
        ChatMessage.countDocuments({ moderationStatus: 'rejected' }),
      ]);

    return res.status(200).json({
      simulator: getSimulatorStatus(),
      sockets: getSocketStats(),
      stats: {
        users: userCount,
        balls: ballCount,
        predictions: predictionCount,
        chatMessages: chatCount,
        rejectedMessages: rejectedChatCount,
      },
      matches: matches.map((m) => formatMatchResponse(m)),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { simulateMatch, getAdminOverview };
