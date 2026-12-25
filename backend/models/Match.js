const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    color: { type: String, default: '#22c55e' },
    players: [{ type: String }],
  },
  { _id: false }
);

const scoreSummarySchema = new mongoose.Schema(
  {
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
  },
  { _id: false }
);

const batterStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    out: { type: Boolean, default: false },
    dismissal: { type: String, default: 'not out' },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const bowlerStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    dots: { type: Number, default: 0 },
  },
  { _id: false }
);

const inningsSchema = new mongoose.Schema(
  {
    inningsNumber: { type: Number, required: true },
    battingTeamKey: { type: String, enum: ['home', 'away'], required: true },
    bowlingTeamKey: { type: String, enum: ['home', 'away'], required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    battingStats: [batterStatSchema],
    bowlingStats: [bowlerStatSchema],
    fallOfWickets: [
      {
        wicket: Number,
        score: Number,
        over: String,
        batsman: String,
      },
    ],
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    title: { type: String, required: true },
    format: { type: String, default: 'T20' },
    venue: { type: String, default: 'Krikbuzz National Stadium' },
    maxOvers: { type: Number, default: 20 },
    teams: {
      home: { type: teamSchema, required: true },
      away: { type: teamSchema, required: true },
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'innings_break', 'completed'],
      default: 'live',
    },
    cycle: { type: Number, default: 1 },
    currentInnings: { type: Number, default: 1 },
    battingTeamKey: { type: String, enum: ['home', 'away'], default: 'home' },
    bowlingTeamKey: { type: String, enum: ['home', 'away'], default: 'away' },
    scores: {
      home: { type: scoreSummarySchema, default: () => ({}) },
      away: { type: scoreSummarySchema, default: () => ({}) },
    },
    inningsData: [inningsSchema],
    overs: { type: String, default: '0.0' },
    completedOvers: { type: Number, default: 0 },
    currentOver: { type: Number, default: 1 }, // 1-indexed over currently being bowled or next to bowl
    legalBallsInCurrentOver: { type: Number, default: 0 },
    deliveriesInCurrentOver: { type: Number, default: 0 },
    target: { type: Number, default: null },
    result: { type: String, default: '' },
    striker: { type: String, default: '' },
    nonStriker: { type: String, default: '' },
    currentBowler: { type: String, default: '' },
    nextBatterIndex: { type: Number, default: 2 },
    bowlerIndex: { type: Number, default: 0 },
    lastBowlerIndex: { type: Number, default: -1 },
    wickets: { type: Number, default: 0 },
    sequenceCounter: { type: Number, default: 0 },
    simulatorRunning: { type: Boolean, default: false },
    lastBallAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Match', matchSchema);
