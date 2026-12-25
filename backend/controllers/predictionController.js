const Match = require('../models/Match');
const Prediction = require('../models/Prediction');
const { BUCKETS } = require('../utils/cricket');

async function submitPrediction(req, res, next) {
  try {
    const matchId = req.params.id;
    const innings = Number(req.body?.innings);
    const over = Number(req.body?.over);
    const bucket = String(req.body?.bucket || '').trim();

    if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
      return res.status(400).json({ error: 'Innings must be 1 or 2.' });
    }
    if (!Number.isInteger(over) || over < 1) {
      return res.status(400).json({ error: 'Over must be a positive integer.' });
    }
    if (!BUCKETS.includes(bucket)) {
      return res.status(400).json({ error: `Bucket must be one of: ${BUCKETS.join(', ')}.` });
    }

    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }
    if (match.status === 'completed') {
      return res.status(409).json({ error: 'Match is already completed. Predictions are closed.' });
    }
    if (over > match.maxOvers) {
      return res.status(400).json({ error: `Over cannot exceed max overs (${match.maxOvers}).` });
    }

    // Lock check: once an over has started (even 1 delivery bowled) or passed, predictions are locked
    if (innings < match.currentInnings) {
      return res.status(409).json({ error: 'Predictions for a completed innings are locked.' });
    }
    if (innings === match.currentInnings) {
      const currentOverStarted = match.deliveriesInCurrentOver > 0;
      if (over < match.currentOver || (over === match.currentOver && currentOverStarted)) {
        return res.status(409).json({
          error: `Predictions for innings ${innings}, over ${over} are locked because the over has already started.`,
        });
      }
    }

    const cycle = match.cycle || 1;
    const existing = await Prediction.findOne({
      userId: req.user._id,
      matchId,
      cycle,
      innings,
      over,
    }).lean();

    if (existing) {
      return res.status(409).json({
        error: 'You have already submitted a prediction for this innings and over.',
        prediction: existing,
      });
    }

    const prediction = await Prediction.create({
      userId: req.user._id,
      username: req.user.name,
      matchId,
      cycle,
      innings,
      over,
      bucket,
      status: 'pending',
    });

    return res.status(201).json({ prediction });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error: 'Duplicate prediction: only one prediction per fan per innings per over is allowed.',
      });
    }
    return next(err);
  }
}

async function getMyPredictions(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const predictions = await Prediction.find({
      matchId,
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({ predictions });
  } catch (err) {
    return next(err);
  }
}

module.exports = { submitPrediction, getMyPredictions };
