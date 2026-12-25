const Prediction = require('../models/Prediction');
const User = require('../models/User');

async function getMatchLeaderboard(matchId, currentUserId = null, limit = 10) {
  const agg = await Prediction.aggregate([
    { $match: { matchId } },
    {
      $group: {
        _id: '$userId',
        totalPoints: { $sum: { $ifNull: ['$points', 0] } },
        totalPredictions: { $sum: 1 },
        scoredPredictions: {
          $sum: {
            $cond: [{ $eq: ['$status', 'scored'] }, 1, 0],
          },
        },
        correctPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'scored'] }, { $eq: ['$points', 10] }] },
              1,
              0,
            ],
          },
        },
        adjacentPredictions: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'scored'] }, { $eq: ['$points', 3] }] },
              1,
              0,
            ],
          },
        },
      },
    },
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        userId: { $toString: '$_id' },
        username: { $ifNull: ['$user.name', 'Fan'] },
        name: { $ifNull: ['$user.name', 'Fan'] },
        totalPoints: 1,
        totalPredictions: 1,
        scoredPredictions: 1,
        correctPredictions: 1,
        adjacentPredictions: 1,
        accuracy: {
          $cond: [
            { $gt: ['$scoredPredictions', 0] },
            {
              $round: [
                { $multiply: [{ $divide: ['$correctPredictions', '$scoredPredictions'] }, 100] },
                1,
              ],
            },
            0,
          ],
        },
      },
    },
    {
      $sort: {
        totalPoints: -1,
        correctPredictions: -1,
        adjacentPredictions: -1,
        username: 1,
      },
    },
  ]);

  // Standard competition ranking (1, 1, 3, ...) for consistent tie handling
  let lastPoints = null;
  let currentRank = 0;
  const ranked = agg.map((entry, idx) => {
    if (entry.totalPoints !== lastPoints) {
      currentRank = idx + 1;
      lastPoints = entry.totalPoints;
    }
    return {
      rank: currentRank,
      userId: entry.userId,
      username: entry.username,
      name: entry.name,
      totalPoints: entry.totalPoints,
      correctPredictions: entry.correctPredictions,
      adjacentPredictions: entry.adjacentPredictions,
      totalPredictions: entry.totalPredictions,
      scoredPredictions: entry.scoredPredictions,
      accuracy: entry.accuracy,
    };
  });

  const top = ranked.slice(0, limit);
  const currentUserEntry = currentUserId
    ? ranked.find((r) => r.userId === String(currentUserId)) || null
    : null;

  return {
    matchId,
    leaderboard: top,
    totalPlayers: ranked.length,
    currentUser: currentUserEntry,
  };
}

async function getUserPredictionStats(userId) {
  const preds = await Prediction.find({ userId }).lean();
  const scored = preds.filter((p) => p.status === 'scored');
  const totalPoints = scored.reduce((sum, p) => sum + (p.points || 0), 0);
  const correctPredictions = scored.filter((p) => p.points === 10).length;
  const totalPredictions = preds.length;
  const scoredCount = scored.length;
  const accuracy = scoredCount > 0 ? Number(((correctPredictions / scoredCount) * 100).toFixed(1)) : 0;
  const matchesPlayed = new Set(preds.map((p) => p.matchId)).size;

  return {
    totalPoints,
    correctPredictions,
    totalPredictions,
    scoredPredictions: scoredCount,
    accuracy,
    matchesPlayed,
  };
}

module.exports = { getMatchLeaderboard, getUserPredictionStats };
