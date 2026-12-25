const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    username: {
      type: String,
      default: '',
    },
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
    over: {
      type: Number,
      required: true,
    },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'locked', 'scored'],
      default: 'pending',
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    actualBucket: {
      type: String,
      enum: ['0-5', '6-10', '11+', null],
      default: null,
    },
    points: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

// One prediction per fan per match cycle per innings per over
predictionSchema.index(
  { userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });
predictionSchema.index({ matchId: 1, status: 1 });

module.exports = mongoose.model('Prediction', predictionSchema);
