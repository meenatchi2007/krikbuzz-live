const mongoose = require('mongoose');

const inningsSummarySchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    cycle: {
      type: Number,
      default: 1,
    },
    innings: {
      type: Number,
      required: true,
    },
    battingTeam: {
      type: String,
      required: true,
    },
    bowlingTeam: {
      type: String,
      required: true,
    },
    scoreText: {
      type: String,
      required: true,
    },
    highlights: [
      {
        category: {
          type: String,
          enum: ['best_batting', 'best_bowling', 'turning_point'],
          required: true,
        },
        title: { type: String, required: true },
        text: { type: String, required: true },
      },
    ],
    source: {
      type: String,
      enum: ['ai', 'fallback'],
      default: 'fallback',
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

inningsSummarySchema.index({ matchId: 1, cycle: 1, innings: 1 }, { unique: true });

module.exports = mongoose.model('InningsSummary', inningsSummarySchema);
