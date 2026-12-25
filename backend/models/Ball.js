const mongoose = require('mongoose');

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    cycle: {
      type: Number,
      default: 1,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    innings: {
      type: Number,
      required: true,
    },
    over: {
      type: Number, // 1-indexed over number (1..20)
      required: true,
    },
    ball: {
      type: Number, // delivery number within the over (1..6+ including extras)
      required: true,
    },
    legalBallInOver: {
      type: Number, // 0..6 legal balls completed after this ball
      required: true,
    },
    overLabel: {
      type: String, // e.g. "0.1", "1.4", "2.0"
      required: true,
    },
    isLegal: {
      type: Boolean,
      required: true,
      default: true,
    },
    batsman: {
      type: String,
      required: true,
    },
    nonStriker: {
      type: String,
      default: '',
    },
    bowler: {
      type: String,
      required: true,
    },
    runs: {
      type: Number, // runs off the bat (or bye/legbye runs in totalRuns)
      required: true,
      default: 0,
    },
    totalRuns: {
      type: Number, // total runs added to team score from this ball
      required: true,
      default: 0,
    },
    extras: {
      type: {
        type: String,
        enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
        default: 'none',
      },
      runs: { type: Number, default: 0 },
    },
    wicket: {
      fell: { type: Boolean, default: false },
      type: { type: String, default: '' },
      playerOut: { type: String, default: '' },
      fielder: { type: String, default: '' },
    },
    deliveryType: {
      type: String,
      enum: ['dot', '1', '2', '3', 'four', 'six', 'wicket', 'wide', 'noball', 'bye', 'legbye'],
      required: true,
    },
    commentary: {
      type: String,
      default: '',
    },
    commentarySource: {
      type: String,
      enum: ['pending', 'ai', 'fallback'],
      default: 'fallback',
    },
    scoreSnapshot: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      battingTeam: { type: String, default: '' },
      runRate: { type: Number, default: 0 },
      requiredRunRate: { type: Number, default: null },
      target: { type: Number, default: null },
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

// Prevent duplicate sequence numbers per match and optimize replay queries
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });
ballSchema.index({ matchId: 1, seq: -1 });

module.exports = mongoose.model('Ball', ballSchema);
