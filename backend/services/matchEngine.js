const Match = require('../models/Match');
const Ball = require('../models/Ball');
const Prediction = require('../models/Prediction');
const InningsSummary = require('../models/InningsSummary');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const {
  DEMO_TEAMS,
  formatOvers,
  calculateRunRate,
  calculateRequiredRunRate,
  getBucketForRuns,
  scorePrediction,
  getBowlerLineup,
  normalizeOutcome,
  pickRandomOutcome,
} = require('../utils/cricket');
const {
  buildFallbackCommentary,
  generateBallCommentary,
  generateInningsSummary,
} = require('./aiService');
const { getMatchLeaderboard } = require('./leaderboardService');
const { sendWicketPush } = require('./pushService');
const { createMatchNotifications, createUserNotification } = require('./notificationService');
const { emitToMatch } = require('../sockets/eventBus');

// Per-match mutex chain to serialize ball simulation updates safely
const matchLocks = new Map();

function withMatchLock(matchId, fn) {
  const prev = matchLocks.get(matchId) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  matchLocks.set(matchId, next.finally(() => {
    if (matchLocks.get(matchId) === next) {
      matchLocks.delete(matchId);
    }
  }));
  return next;
}

function createEmptyScore() {
  return {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
  };
}

function createInitialInnings(inningsNumber, battingTeamKey, bowlingTeamKey, battingPlayers) {
  return {
    inningsNumber,
    battingTeamKey,
    bowlingTeamKey,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
    battingStats: battingPlayers.slice(0, 2).map((name, idx) => ({
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
      dismissal: 'not out',
      order: idx,
    })),
    bowlingStats: [],
    fallOfWickets: [],
    completed: false,
  };
}

function getOrCreateBatter(inningsObj, name, orderHint = null) {
  let stat = inningsObj.battingStats.find((b) => b.name === name);
  if (!stat) {
    inningsObj.battingStats.push({
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
      dismissal: 'not out',
      order: orderHint !== null ? orderHint : inningsObj.battingStats.length,
    });
    stat = inningsObj.battingStats[inningsObj.battingStats.length - 1];
  }
  return stat;
}

function getOrCreateBowler(inningsObj, name) {
  let stat = inningsObj.bowlingStats.find((b) => b.name === name);
  if (!stat) {
    inningsObj.bowlingStats.push({
      name,
      legalBalls: 0,
      overs: '0.0',
      runsConceded: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
      dots: 0,
    });
    stat = inningsObj.bowlingStats[inningsObj.bowlingStats.length - 1];
  }
  return stat;
}

async function ensureDefaultAdmin() {
  const email = env.adminEmail.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    let dirty = false;
    if (existing.role !== 'admin') { existing.role = 'admin'; dirty = true; }
    // Migrate missing followedMatches field on existing documents
    if (!Array.isArray(existing.followedMatches)) { existing.followedMatches = []; dirty = true; }
    if (dirty) await existing.save();
    return existing;
  }
  if (!env.adminPassword) {
    throw new Error('ADMIN_PASSWORD is required to seed the default admin account.');
  }
  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  return User.create({
    name: env.adminName,
    email,
    passwordHash,
    role: 'admin',
    followedMatches: [],
  });
}

async function ensureDemoMatch(matchId = env.demoMatchId) {
  let match = await Match.findOne({ matchId });
  if (!match) {
    const homeTeam = DEMO_TEAMS.home;
    const awayTeam = DEMO_TEAMS.away;
    const bowlers = getBowlerLineup(awayTeam.players);

    match = await Match.create({
      matchId,
      title: `${homeTeam.name} vs ${awayTeam.name} – Live T20`,
      format: 'T20',
      venue: 'Krikbuzz National Stadium, Mumbai',
      maxOvers: 20,
      teams: { home: homeTeam, away: awayTeam },
      status: 'live',
      cycle: 1,
      currentInnings: 1,
      battingTeamKey: 'home',
      bowlingTeamKey: 'away',
      scores: {
        home: createEmptyScore(),
        away: createEmptyScore(),
      },
      inningsData: [createInitialInnings(1, 'home', 'away', homeTeam.players)],
      overs: '0.0',
      completedOvers: 0,
      currentOver: 1,
      legalBallsInCurrentOver: 0,
      deliveriesInCurrentOver: 0,
      target: null,
      result: '',
      striker: homeTeam.players[0],
      nonStriker: homeTeam.players[1],
      currentBowler: bowlers[0],
      nextBatterIndex: 2,
      bowlerIndex: 0,
      lastBowlerIndex: -1,
      wickets: 0,
      sequenceCounter: 0,
      simulatorRunning: false,
    });
  }
  return match;
}

async function startNextDemoCycle(matchId) {
  const match = await Match.findOne({ matchId });
  if (!match) return null;

  const nextCycle = (match.cycle || 1) + 1;
  // Swap who bats first in the new cycle for variety
  const battingTeamKey = nextCycle % 2 === 1 ? 'home' : 'away';
  const bowlingTeamKey = battingTeamKey === 'home' ? 'away' : 'home';
  const battingPlayers = match.teams[battingTeamKey].players;
  const bowlingPlayers = match.teams[bowlingTeamKey].players;
  const bowlers = getBowlerLineup(bowlingPlayers);

  match.cycle = nextCycle;
  match.status = 'live';
  match.currentInnings = 1;
  match.battingTeamKey = battingTeamKey;
  match.bowlingTeamKey = bowlingTeamKey;
  match.scores = {
    home: createEmptyScore(),
    away: createEmptyScore(),
  };
  match.inningsData = [createInitialInnings(1, battingTeamKey, bowlingTeamKey, battingPlayers)];
  match.overs = '0.0';
  match.completedOvers = 0;
  match.currentOver = 1;
  match.legalBallsInCurrentOver = 0;
  match.deliveriesInCurrentOver = 0;
  match.target = null;
  match.result = '';
  match.striker = battingPlayers[0];
  match.nonStriker = battingPlayers[1];
  match.currentBowler = bowlers[0];
  match.nextBatterIndex = 2;
  match.bowlerIndex = 0;
  match.lastBowlerIndex = -1;
  match.wickets = 0;
  match.completedAt = null;
  // IMPORTANT: sequenceCounter is NEVER reset! Strictly monotonically increasing forever.
  await match.save();

  emitToMatch(matchId, 'match_update', {
    type: 'match_update',
    matchId,
    match: formatMatchResponse(match),
  });

  await createMatchNotifications(matchId, {
    type: 'match_start',
    title: `Match Started: ${match.teams.home.shortName} vs ${match.teams.away.shortName}`,
    message: `Cycle ${nextCycle} is live! ${match.teams[battingTeamKey].name} won the toss and will bat first.`,
    metadata: { cycle: nextCycle, innings: 1, over: 1 },
  });

  await createMatchNotifications(matchId, {
    type: 'prediction_open',
    title: 'Predictions Open: Inn 1 · Over 1',
    message: `Predict the run bucket (0-5, 6-10, 11+) for Innings 1, Over 1 before the first ball is bowled!`,
    metadata: { innings: 1, over: 1 },
  });

  return match;
}

async function lockOverPredictions(matchId, cycle, innings, over) {
  await Prediction.updateMany(
    { matchId, cycle, innings, over, status: 'pending' },
    { $set: { status: 'locked' } }
  );
}

async function settleOverPredictions(matchId, cycle, innings, over) {
  const overBalls = await Ball.find({ matchId, cycle, innings, over }).lean();
  const actualRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0);
  const actualBucket = getBucketForRuns(actualRuns);

  const preds = await Prediction.find({
    matchId,
    cycle,
    innings,
    over,
    status: { $in: ['pending', 'locked'] },
  });

  if (preds.length > 0) {
    const bulkOps = preds.map((p) => {
      const pts = scorePrediction(p.bucket, actualBucket);
      return {
        updateOne: {
          filter: { _id: p._id },
          update: {
            $set: {
              status: 'scored',
              actualRuns,
              actualBucket,
              points: pts,
            },
          },
        },
      };
    });
    await Prediction.bulkWrite(bulkOps);

    // Send personal prediction result notifications to each participating user
    await Promise.allSettled(
      preds.map((p) => {
        const pts = scorePrediction(p.bucket, actualBucket);
        const label =
          pts === 10 ? 'Exact Match!' : pts === 3 ? 'Close Call!' : 'Missed This Over';
        return createUserNotification(p.userId, matchId, {
          type: 'prediction_result',
          title: `${label} +${pts} pts`,
          message: `Inn ${innings} · Over ${over}: Actual ${actualRuns} runs (${actualBucket}). Your pick: ${p.bucket}.`,
          metadata: { innings, over, actualRuns, actualBucket, predictedBucket: p.bucket, points: pts },
        });
      })
    );
  }

  const leaderboardData = await getMatchLeaderboard(matchId);
  emitToMatch(matchId, 'over_complete', {
    type: 'over_complete',
    matchId,
    innings,
    over,
    actualRuns,
    actualBucket,
    predictionsScored: preds.length,
    leaderboard: leaderboardData.leaderboard,
  });
  emitToMatch(matchId, 'leaderboard', {
    type: 'leaderboard',
    matchId,
    ...leaderboardData,
  });

  return { actualRuns, actualBucket, predictionsScored: preds.length };
}

async function generateAndPersistInningsSummary(matchSnapshot, inningsObj, cycle) {
  try {
    const battingTeam = matchSnapshot.teams[inningsObj.battingTeamKey].name;
    const bowlingTeam = matchSnapshot.teams[inningsObj.bowlingTeamKey].name;
    const scoreText = `${inningsObj.runs}/${inningsObj.wickets} (${inningsObj.overs} overs)`;

    const sortedBatters = [...(inningsObj.battingStats || [])].sort(
      (a, b) => b.runs - a.runs || a.balls - b.balls
    );
    const sortedBowlers = [...(inningsObj.bowlingStats || [])].sort(
      (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
    );

    const topBatter = sortedBatters[0] || null;
    const topBowler = sortedBowlers[0] || null;

    const inningsBalls = await Ball.find({
      matchId: matchSnapshot.matchId,
      cycle,
      innings: inningsObj.inningsNumber,
    })
      .sort({ seq: 1 })
      .lean();

    // Find biggest over or decisive wicket as turning point strictly from stored balls
    const overRunsMap = new Map();
    for (const b of inningsBalls) {
      overRunsMap.set(b.over, (overRunsMap.get(b.over) || 0) + (b.totalRuns || 0));
    }
    let bestOver = null;
    for (const [overNum, runs] of overRunsMap.entries()) {
      if (!bestOver || runs > bestOver.runs) {
        bestOver = { over: overNum, runs };
      }
    }
    const lastWicket = [...inningsBalls].reverse().find((b) => b.wicket?.fell);
    let turningPoint = '';
    if (bestOver && bestOver.runs >= 12) {
      turningPoint = `Over ${bestOver.over} swung momentum as ${battingTeam} scored ${bestOver.runs} runs in a single over.`;
    } else if (lastWicket) {
      turningPoint = `Dismissal of ${lastWicket.wicket.playerOut} by ${lastWicket.bowler} in over ${lastWicket.overLabel} halted ${battingTeam}'s charge.`;
    } else if (bestOver) {
      turningPoint = `Over ${bestOver.over} was the highest-scoring over of the innings with ${bestOver.runs} runs.`;
    } else {
      turningPoint = `${battingTeam} finished the innings at ${scoreText}.`;
    }

    const { highlights, source } = await generateInningsSummary({
      battingTeam,
      bowlingTeam,
      scoreText,
      topBatter,
      topBowler,
      turningPoint,
    });

    const summaryDoc = await InningsSummary.findOneAndUpdate(
      { matchId: matchSnapshot.matchId, cycle, innings: inningsObj.inningsNumber },
      {
        $set: {
          battingTeam,
          bowlingTeam,
          scoreText,
          highlights,
          source,
        },
      },
      { upsert: true, new: true }
    ).lean();

    emitToMatch(matchSnapshot.matchId, 'summary', {
      type: 'summary',
      matchId: matchSnapshot.matchId,
      summary: summaryDoc,
    });

    return summaryDoc;
  } catch (err) {
    console.warn('[InningsSummary] failed:', err.message);
    return null;
  }
}

async function simulateBall(matchId = env.demoMatchId, forcedOutcome = null, options = {}) {
  return withMatchLock(matchId, async () => {
    const { autoRestart = true, skipAsyncAI = false } = options;
    let match = await ensureDemoMatch(matchId);

    if (match.status === 'completed') {
      if (autoRestart) {
        const elapsed = match.completedAt ? Date.now() - new Date(match.completedAt).getTime() : 999999;
        if (elapsed >= 12000) {
          match = await startNextDemoCycle(matchId);
        } else {
          return { match: formatMatchResponse(match), ball: null, waitingForRestart: true };
        }
      } else {
        return { match: formatMatchResponse(match), ball: null, completed: true };
      }
    }

    const outcome = forcedOutcome ? normalizeOutcome(forcedOutcome) : normalizeOutcome(pickRandomOutcome());
    const cycle = match.cycle || 1;
    const battingTeamKey = match.battingTeamKey;
    const bowlingTeamKey = match.bowlingTeamKey;
    const battingTeam = match.teams[battingTeamKey];
    const bowlingTeam = match.teams[bowlingTeamKey];

    // Ensure current innings subdocument exists
    let inningsObj = match.inningsData.find((i) => i.inningsNumber === match.currentInnings);
    if (!inningsObj) {
      inningsObj = createInitialInnings(
        match.currentInnings,
        battingTeamKey,
        bowlingTeamKey,
        battingTeam.players
      );
      match.inningsData.push(inningsObj);
      inningsObj = match.inningsData[match.inningsData.length - 1];
    }

    const strikerName = match.striker || battingTeam.players[0];
    const nonStrikerName = match.nonStriker || battingTeam.players[1];
    const bowlerName = match.currentBowler || getBowlerLineup(bowlingTeam.players)[0];

    const overNumber = match.completedOvers + 1; // 1-indexed
    const deliveryInOver = match.deliveriesInCurrentOver + 1;

    // Lock predictions for this over as soon as the first ball is bowled
    if (match.deliveriesInCurrentOver === 0) {
      await lockOverPredictions(matchId, cycle, match.currentInnings, overNumber);
    }

    const batterStat = getOrCreateBatter(inningsObj, strikerName);
    const bowlerStat = getOrCreateBowler(inningsObj, bowlerName);

    let totalRuns = 0;
    let batRuns = 0;
    let extraRuns = 0;
    let extraType = outcome.extraType || 'none';
    const isLegal = Boolean(outcome.isLegal);
    let wicketInfo = { fell: false, type: '', playerOut: '', fielder: '' };

    if (extraType === 'wide') {
      extraRuns = outcome.extraRuns || 1;
      totalRuns = extraRuns;
      inningsObj.extras.wides += extraRuns;
      inningsObj.extras.total += extraRuns;
      bowlerStat.runsConceded += totalRuns;
      bowlerStat.wides += 1;
    } else if (extraType === 'noball') {
      extraRuns = outcome.extraRuns || 1;
      batRuns = outcome.batRuns || 0;
      totalRuns = extraRuns + batRuns;
      inningsObj.extras.noBalls += extraRuns;
      inningsObj.extras.total += extraRuns;
      batterStat.runs += batRuns;
      batterStat.balls += 1;
      if (batRuns === 4) batterStat.fours += 1;
      if (batRuns === 6) batterStat.sixes += 1;
      bowlerStat.runsConceded += totalRuns;
      bowlerStat.noBalls += 1;
    } else if (extraType === 'bye') {
      extraRuns = outcome.extraRuns || 1;
      totalRuns = extraRuns;
      inningsObj.extras.byes += extraRuns;
      inningsObj.extras.total += extraRuns;
      batterStat.balls += 1;
    } else if (extraType === 'legbye') {
      extraRuns = outcome.extraRuns || 1;
      totalRuns = extraRuns;
      inningsObj.extras.legByes += extraRuns;
      inningsObj.extras.total += extraRuns;
      batterStat.balls += 1;
    } else if (outcome.isWicket) {
      totalRuns = 0;
      batterStat.balls += 1;
      batterStat.out = true;
      const wType = outcome.wicketType || 'caught';
      batterStat.dismissal = `${wType} b ${bowlerName}`;
      bowlerStat.wickets += 1;
      bowlerStat.dots += 1;
      inningsObj.wickets += 1;
      const fielder = wType === 'caught' || wType === 'stumped'
        ? bowlingTeam.players[Math.floor(Math.random() * bowlingTeam.players.length)]
        : '';
      wicketInfo = { fell: true, type: wType, playerOut: strikerName, fielder };
    } else {
      batRuns = outcome.batRuns || 0;
      totalRuns = batRuns;
      batterStat.runs += batRuns;
      batterStat.balls += 1;
      if (batRuns === 4) batterStat.fours += 1;
      if (batRuns === 6) batterStat.sixes += 1;
      bowlerStat.runsConceded += batRuns;
      if (batRuns === 0) bowlerStat.dots += 1;
    }

    inningsObj.runs += totalRuns;
    match.deliveriesInCurrentOver = deliveryInOver;

    if (isLegal) {
      inningsObj.legalBalls += 1;
      bowlerStat.legalBalls += 1;
      match.legalBallsInCurrentOver += 1;
    }

    const overLabel = formatOvers(inningsObj.legalBalls);
    inningsObj.overs = overLabel;
    bowlerStat.overs = formatOvers(bowlerStat.legalBalls);

    // Copy score summary onto match.scores
    match.scores[battingTeamKey] = {
      runs: inningsObj.runs,
      wickets: inningsObj.wickets,
      legalBalls: inningsObj.legalBalls,
      overs: overLabel,
      extras: { ...inningsObj.extras },
    };
    match.overs = overLabel;
    match.wickets = inningsObj.wickets;

    if (wicketInfo.fell) {
      inningsObj.fallOfWickets.push({
        wicket: inningsObj.wickets,
        score: inningsObj.runs,
        over: overLabel,
        batsman: strikerName,
      });
    }

    // Strike rotation on odd runs (batRuns for normal/noball, extraRuns for bye/legbye)
    const runsForRotation = extraType === 'bye' || extraType === 'legbye' ? extraRuns : batRuns;
    if (!wicketInfo.fell && runsForRotation % 2 === 1) {
      const tmp = match.striker;
      match.striker = match.nonStriker;
      match.nonStriker = tmp;
    }

    // Replace dismissed batter if another batter is available
    if (wicketInfo.fell && inningsObj.wickets < 10) {
      const nextIdx = match.nextBatterIndex;
      const nextBatter = battingTeam.players[nextIdx] || `Batter ${nextIdx + 1}`;
      match.striker = nextBatter;
      match.nextBatterIndex = nextIdx + 1;
      getOrCreateBatter(inningsObj, nextBatter, nextIdx);
    }

    const overCompleted = isLegal && match.legalBallsInCurrentOver === 6;
    if (overCompleted) {
      match.completedOvers += 1;
      match.currentOver = match.completedOvers + 1;
      match.legalBallsInCurrentOver = 0;
      match.deliveriesInCurrentOver = 0;

      // Rotate strike at end of over
      const tmp = match.striker;
      match.striker = match.nonStriker;
      match.nonStriker = tmp;

      // Rotate bowler (avoid consecutive overs by same bowler)
      const bowlers = getBowlerLineup(bowlingTeam.players);
      const nextBowlerIdx = (match.bowlerIndex + 1) % bowlers.length;
      match.lastBowlerIndex = match.bowlerIndex;
      match.bowlerIndex = nextBowlerIdx;
      match.currentBowler = bowlers[nextBowlerIdx];
    }

    const runRate = calculateRunRate(inningsObj.runs, inningsObj.legalBalls);
    const requiredRunRate = calculateRequiredRunRate(
      match.target,
      inningsObj.runs,
      inningsObj.legalBalls,
      match.maxOvers
    );

    // Check innings / match completion
    const allOut = inningsObj.wickets >= 10;
    const oversFinished = inningsObj.legalBalls >= match.maxOvers * 6;
    const targetChased = match.currentInnings === 2 && match.target !== null && inningsObj.runs >= match.target;

    let inningsEnded = false;
    let endedInningsSnapshot = null;

    if (allOut || oversFinished || targetChased) {
      inningsEnded = true;
      inningsObj.completed = true;
      endedInningsSnapshot = JSON.parse(JSON.stringify(inningsObj));

      if (match.currentInnings === 1) {
        // Transition to innings 2
        match.target = inningsObj.runs + 1;
        match.currentInnings = 2;
        match.battingTeamKey = bowlingTeamKey;
        match.bowlingTeamKey = battingTeamKey;
        const newBatTeam = match.teams[match.battingTeamKey];
        const newBowlTeam = match.teams[match.bowlingTeamKey];
        const newBowlers = getBowlerLineup(newBowlTeam.players);

        match.inningsData.push(
          createInitialInnings(2, match.battingTeamKey, match.bowlingTeamKey, newBatTeam.players)
        );
        match.completedOvers = 0;
        match.currentOver = 1;
        match.legalBallsInCurrentOver = 0;
        match.deliveriesInCurrentOver = 0;
        match.overs = '0.0';
        match.wickets = 0;
        match.striker = newBatTeam.players[0];
        match.nonStriker = newBatTeam.players[1];
        match.currentBowler = newBowlers[0];
        match.nextBatterIndex = 2;
        match.bowlerIndex = 0;
        match.lastBowlerIndex = -1;
      } else {
        // Match completed
        match.status = 'completed';
        match.completedAt = new Date();
        const inn1 = match.inningsData.find((i) => i.inningsNumber === 1);
        const inn2 = inningsObj;
        const team1Name = inn1 ? match.teams[inn1.battingTeamKey].name : 'Team 1';
        const team2Name = match.teams[inn2.battingTeamKey].name;
        if (inn1 && inn2.runs > inn1.runs) {
          const wktsLeft = Math.max(1, 10 - inn2.wickets);
          match.result = `${team2Name} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
        } else if (inn1 && inn2.runs < inn1.runs) {
          const runMargin = inn1.runs - inn2.runs;
          match.result = `${team1Name} won by ${runMargin} run${runMargin === 1 ? '' : 's'}`;
        } else {
          match.result = 'Match tied';
        }
      }
    }

    // Atomically increment monotonic sequence counter
    match.markModified('inningsData');
    match.markModified('scores');
    match.lastBallAt = new Date();
    const seqDoc = await Match.findOneAndUpdate(
      { matchId },
      { $inc: { sequenceCounter: 1 } },
      { new: true, projection: { sequenceCounter: 1 } }
    );
    const seq = seqDoc.sequenceCounter;
    match.sequenceCounter = seq;
    await match.save();

    const initialCommentary = buildFallbackCommentary({
      batsman: strikerName,
      bowler: bowlerName,
      deliveryType: outcome.deliveryType,
      totalRuns,
      extras: { type: extraType, runs: extraRuns },
      wicket: wicketInfo,
    });

    // CRITICAL: Store every delivery in MongoDB BEFORE broadcasting it
    const ballDoc = await Ball.create({
      matchId,
      cycle,
      seq,
      innings: endedInningsSnapshot ? endedInningsSnapshot.inningsNumber : match.currentInnings,
      over: overNumber,
      ball: deliveryInOver,
      legalBallInOver: isLegal ? (overCompleted ? 6 : match.legalBallsInCurrentOver) : match.legalBallsInCurrentOver,
      overLabel,
      isLegal,
      batsman: strikerName,
      nonStriker: nonStrikerName,
      bowler: bowlerName,
      runs: batRuns,
      totalRuns,
      extras: { type: extraType, runs: extraRuns },
      wicket: wicketInfo,
      deliveryType: outcome.deliveryType,
      commentary: initialCommentary,
      commentarySource: env.geminiApiKey ? 'pending' : 'fallback',
      scoreSnapshot: {
        runs: inningsObj.runs,
        wickets: inningsObj.wickets,
        overs: overLabel,
        battingTeam: battingTeam.name,
        runRate,
        requiredRunRate,
        target: match.target,
      },
      timestamp: new Date(),
    });

    const ballPayload = ballDoc.toObject();
    const formattedMatch = formatMatchResponse(match);

    // Broadcast immediately without waiting for AI commentary
    emitToMatch(matchId, 'ball', {
      type: 'ball',
      seq: ballPayload.seq,
      matchId,
      ball: ballPayload,
      match: formattedMatch,
    });

    // Settle predictions if over ended (or if innings ended mid-over)
    if (overCompleted || inningsEnded) {
      await settleOverPredictions(matchId, cycle, ballPayload.innings, overNumber);
    }

    // Real-time persistent notifications for followers & match participants
    const notificationTasks = [];

    if (ballPayload.innings === 1 && overNumber === 1 && deliveryInOver === 1) {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'match_start',
          title: `Match Started: ${match.teams.home.shortName} vs ${match.teams.away.shortName}`,
          message: `${battingTeam.name} vs ${bowlingTeam.name} is now underway!`,
          metadata: { seq: ballPayload.seq, innings: 1, over: 1 },
        })
      );
    }

    if (wicketInfo.fell) {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'wicket',
          title: `WICKET! ${wicketInfo.playerOut} Out`,
          message: `${bowlerName} dismissed ${wicketInfo.playerOut} (${wicketInfo.type}) at ${overLabel}. ${battingTeam.name}: ${inningsObj.runs}/${inningsObj.wickets}.`,
          metadata: { seq: ballPayload.seq, innings: ballPayload.innings, over: overNumber, score: `${inningsObj.runs}/${inningsObj.wickets}` },
        })
      );
    } else if (outcome.deliveryType === 'six') {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'six',
          title: `SIX! ${strikerName}`,
          message: `${strikerName} smashes ${bowlerName} for a maximum! ${battingTeam.name}: ${inningsObj.runs}/${inningsObj.wickets} (${overLabel}).`,
          metadata: { seq: ballPayload.seq, innings: ballPayload.innings, over: overNumber },
        })
      );
    } else if (outcome.deliveryType === 'four') {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'four',
          title: `FOUR! ${strikerName}`,
          message: `${strikerName} strikes a boundary off ${bowlerName}! ${battingTeam.name}: ${inningsObj.runs}/${inningsObj.wickets} (${overLabel}).`,
          metadata: { seq: ballPayload.seq, innings: ballPayload.innings, over: overNumber },
        })
      );
    }

    if (overCompleted) {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'over_complete',
          title: `Over ${overNumber} Complete`,
          message: `End of over ${overNumber} (Inn ${ballPayload.innings}): ${battingTeam.name} ${inningsObj.runs}/${inningsObj.wickets} (${overLabel}).`,
          metadata: { seq: ballPayload.seq, innings: ballPayload.innings, over: overNumber },
        })
      );
    }

    if (match.status === 'completed') {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'match_complete',
          title: 'Match Completed!',
          message: match.result || `${match.teams.home.name} vs ${match.teams.away.name} has finished.`,
          metadata: { seq: ballPayload.seq, result: match.result },
        })
      );
    } else if (inningsEnded && match.currentInnings === 2) {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'prediction_open',
          title: 'Innings 2 Predictions Open!',
          message: `Target is ${match.target}. Predict Innings 2, Over 1 before the chase begins!`,
          metadata: { innings: 2, over: 1, target: match.target },
        })
      );
    } else if (overCompleted && match.currentOver <= match.maxOvers) {
      notificationTasks.push(
        createMatchNotifications(matchId, {
          type: 'prediction_open',
          title: `Predict Inn ${match.currentInnings} · Over ${match.currentOver}`,
          message: `New over prediction is open! Lock in 0-5, 6-10, or 11+ runs before the first ball.`,
          metadata: { innings: match.currentInnings, over: match.currentOver },
        })
      );
    }

    if (notificationTasks.length > 0) {
      await Promise.allSettled(notificationTasks);
    }

    // Async non-blocking push notification for wickets
    if (wicketInfo.fell) {
      setImmediate(() => {
        sendWicketPush(matchId, ballPayload).catch(() => {});
      });
    }

    // Async non-blocking AI commentary generation (never blocks live ball broadcast!)
    if (!skipAsyncAI && env.geminiApiKey) {
      setImmediate(async () => {
        try {
          const { text, source } = await generateBallCommentary(ballPayload);
          if (source === 'ai' && text) {
            await Ball.updateOne(
              { _id: ballDoc._id },
              { $set: { commentary: text, commentarySource: 'ai' } }
            );
            emitToMatch(matchId, 'commentary', {
              type: 'commentary',
              matchId,
              seq: ballPayload.seq,
              commentary: text,
              commentarySource: 'ai',
            });
          } else {
            await Ball.updateOne({ _id: ballDoc._id }, { $set: { commentarySource: 'fallback' } });
          }
        } catch (_err) {
          // Graceful fallback already stored on ball
        }
      });
    }

    // Async AI Innings Summary generation when innings ends
    if (inningsEnded && endedInningsSnapshot) {
      const matchSnapshot = match.toObject();
      setImmediate(() => {
        generateAndPersistInningsSummary(matchSnapshot, endedInningsSnapshot, cycle).catch(() => {});
      });
    }

    return { match: formattedMatch, ball: ballPayload, overCompleted, inningsEnded };
  });
}

function formatMatchResponse(matchDoc) {
  const m = typeof matchDoc.toObject === 'function' ? matchDoc.toObject() : matchDoc;
  const battingTeam = m.teams[m.battingTeamKey];
  const bowlingTeam = m.teams[m.bowlingTeamKey];
  const currentInningsObj =
    (m.inningsData || []).find((i) => i.inningsNumber === m.currentInnings) ||
    (m.inningsData || [])[(m.inningsData || []).length - 1] ||
    null;

  const currentRuns = currentInningsObj ? currentInningsObj.runs : 0;
  const currentWickets = currentInningsObj ? currentInningsObj.wickets : 0;
  const currentLegalBalls = currentInningsObj ? currentInningsObj.legalBalls : 0;
  const runRate = calculateRunRate(currentRuns, currentLegalBalls);
  const requiredRunRate = calculateRequiredRunRate(m.target, currentRuns, currentLegalBalls, m.maxOvers);

  const battingStats = currentInningsObj ? currentInningsObj.battingStats || [] : [];
  const bowlingStats = currentInningsObj ? currentInningsObj.bowlingStats || [] : [];

  const strikerStats = battingStats.find((b) => b.name === m.striker) || {
    name: m.striker,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
  };
  const nonStrikerStats = battingStats.find((b) => b.name === m.nonStriker) || {
    name: m.nonStriker,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
  };
  const bowlerStats = bowlingStats.find((b) => b.name === m.currentBowler) || {
    name: m.currentBowler,
    overs: '0.0',
    runsConceded: 0,
    wickets: 0,
    legalBalls: 0,
  };

  // Next open over for prediction: if current over hasn't had a delivery yet, it's open; otherwise next over!
  const openOver = m.deliveriesInCurrentOver === 0 ? m.currentOver : m.currentOver + 1;
  const predictionOpen = m.status === 'live' && openOver <= m.maxOvers;

  return {
    id: m.matchId,
    matchId: m.matchId,
    title: m.title,
    format: m.format,
    venue: m.venue,
    maxOvers: m.maxOvers,
    status: m.status,
    cycle: m.cycle || 1,
    currentInnings: m.currentInnings,
    battingTeamKey: m.battingTeamKey,
    bowlingTeamKey: m.bowlingTeamKey,
    battingTeam: battingTeam.name,
    bowlingTeam: bowlingTeam.name,
    teams: m.teams,
    scores: m.scores,
    inningsData: m.inningsData || [],
    currentScore: {
      runs: currentRuns,
      wickets: currentWickets,
      legalBalls: currentLegalBalls,
      overs: formatOvers(currentLegalBalls),
      runRate,
      requiredRunRate,
      target: m.target,
    },
    overs: formatOvers(currentLegalBalls),
    completedOvers: m.completedOvers,
    currentOver: m.currentOver,
    legalBallsInCurrentOver: m.legalBallsInCurrentOver,
    deliveriesInCurrentOver: m.deliveriesInCurrentOver,
    wickets: currentWickets,
    target: m.target,
    result: m.result || '',
    striker: m.striker,
    nonStriker: m.nonStriker,
    currentBowler: m.currentBowler,
    currentBatsmen: [
      { ...strikerStats, onStrike: true },
      { ...nonStrikerStats, onStrike: false },
    ],
    currentBowlerStats: bowlerStats,
    sequenceCounter: m.sequenceCounter || 0,
    simulatorRunning: Boolean(m.simulatorRunning),
    lastBallAt: m.lastBallAt,
    predictionState: {
      open: predictionOpen,
      innings: m.currentInnings,
      over: openOver,
      currentOverLocked: m.deliveriesInCurrentOver > 0,
    },
  };
}

async function buildMatchFacts(matchId) {
  const safeMatchId = String(matchId || '').trim();
  const match = await Match.findOne({ matchId: safeMatchId }).lean();
  if (!match) return null;

  const formatted = formatMatchResponse(match);
  const cycle = match.cycle || 1;
  const balls = await Ball.find({ matchId: safeMatchId, cycle }).sort({ seq: 1 }).lean();

  const homeTeam = match.teams?.home || { name: 'Home', shortName: 'HM' };
  const awayTeam = match.teams?.away || { name: 'Away', shortName: 'AW' };
  const homeScore = match.scores?.home || { runs: 0, wickets: 0, overs: '0.0', legalBalls: 0 };
  const awayScore = match.scores?.away || { runs: 0, wickets: 0, overs: '0.0', legalBalls: 0 };

  const allBatters = [];
  const allBowlers = [];
  const currentInningsBatters = [];
  const currentInningsBowlers = [];
  let totalMatchWickets = 0;
  let totalFours = 0;
  let totalSixes = 0;
  let currFours = 0;
  let currSixes = 0;
  let currentExtras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 };

  for (const inn of match.inningsData || []) {
    const batTeamName = match.teams?.[inn.battingTeamKey]?.name || inn.battingTeamKey;
    const bowlTeamName = match.teams?.[inn.bowlingTeamKey]?.name || inn.bowlingTeamKey;
    totalMatchWickets += inn.wickets || 0;

    if (inn.inningsNumber === match.currentInnings && inn.extras) {
      currentExtras = {
        wides: inn.extras.wides || 0,
        noBalls: inn.extras.noBalls || 0,
        byes: inn.extras.byes || 0,
        legByes: inn.extras.legByes || 0,
        total: inn.extras.total || 0,
      };
    }

    for (const b of inn.battingStats || []) {
      const sr = b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0;
      const entry = { ...b, strikeRate: sr, team: batTeamName, innings: inn.inningsNumber };
      allBatters.push(entry);
      totalFours += b.fours || 0;
      totalSixes += b.sixes || 0;
      if (inn.inningsNumber === match.currentInnings) {
        currentInningsBatters.push(entry);
        currFours += b.fours || 0;
        currSixes += b.sixes || 0;
      }
    }
    for (const bw of inn.bowlingStats || []) {
      const eco = bw.legalBalls > 0 ? Number(((bw.runsConceded * 6) / bw.legalBalls).toFixed(2)) : 0;
      const entry = { ...bw, economy: eco, team: bowlTeamName, innings: inn.inningsNumber };
      allBowlers.push(entry);
      if (inn.inningsNumber === match.currentInnings) {
        currentInningsBowlers.push(entry);
      }
    }
  }

  // Fallback boundary count from stored Ball collection if inningsData missed anything
  if (balls.length > 0 && totalFours === 0 && totalSixes === 0) {
    for (const b of balls) {
      if (b.deliveryType === 'four' || b.runs === 4) {
        totalFours += 1;
        if (b.innings === match.currentInnings) currFours += 1;
      } else if (b.deliveryType === 'six' || b.runs === 6) {
        totalSixes += 1;
        if (b.innings === match.currentInnings) currSixes += 1;
      }
    }
  }

  const topScorer =
    [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const topBowler =
    [...allBowlers].sort(
      (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
    )[0] || null;

  // Most recent ball
  const lastBallDoc = balls.length > 0 ? balls[balls.length - 1] : null;
  const lastBall = lastBallDoc
    ? {
        seq: lastBallDoc.seq,
        innings: lastBallDoc.innings,
        over: lastBallDoc.over,
        overLabel: lastBallDoc.overLabel,
        batsman: lastBallDoc.batsman,
        bowler: lastBallDoc.bowler,
        runs: lastBallDoc.runs,
        totalRuns: lastBallDoc.totalRuns,
        deliveryType: lastBallDoc.deliveryType,
        extras: lastBallDoc.extras,
        wicket: lastBallDoc.wicket,
        commentary: lastBallDoc.commentary,
      }
    : null;

  // Most recent wicket
  const lastWicketDoc = [...balls].reverse().find((b) => b.wicket?.fell) || null;
  let lastWicket = null;
  if (lastWicketDoc) {
    lastWicket = {
      playerOut: lastWicketDoc.wicket.playerOut || lastWicketDoc.batsman,
      type: lastWicketDoc.wicket.type || 'out',
      bowler: lastWicketDoc.bowler,
      fielder: lastWicketDoc.wicket.fielder || '',
      overLabel: lastWicketDoc.overLabel,
      innings: lastWicketDoc.innings,
      scoreAtFall: lastWicketDoc.scoreSnapshot
        ? `${lastWicketDoc.scoreSnapshot.runs}/${lastWicketDoc.scoreSnapshot.wickets}`
        : null,
    };
  }

  // Build last over summary (prefer most recent completed over, else latest active over)
  let lastOverSummary = null;
  if (balls.length > 0) {
    const targetOver =
      match.completedOvers > 0 && lastBallDoc.over > match.completedOvers
        ? match.completedOvers
        : lastBallDoc.over;
    const targetInnings = lastBallDoc.innings;
    const overBalls = balls.filter((b) => b.innings === targetInnings && b.over === targetOver);
    if (overBalls.length > 0) {
      lastOverSummary = {
        innings: targetInnings,
        over: targetOver,
        bowler: overBalls[0].bowler,
        deliveries: overBalls.length,
        runs: overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0),
        wickets: overBalls.filter((b) => b.wicket?.fell).length,
        sequence: overBalls
          .map((b) => {
            if (b.wicket?.fell) return 'W';
            if (b.extras?.type === 'wide') return 'WD';
            if (b.extras?.type === 'noball') return 'NB';
            if (b.extras?.type === 'bye') return `${b.extras.runs}B`;
            if (b.extras?.type === 'legbye') return `${b.extras.runs}LB`;
            return String(b.totalRuns);
          })
          .join(' '),
      };
    }
  }

  const runsNeeded =
    formatted.target !== null && formatted.target !== undefined
      ? Math.max(0, formatted.target - formatted.currentScore.runs)
      : null;
  const ballsRemaining =
    formatted.target !== null && formatted.target !== undefined
      ? Math.max(0, formatted.maxOvers * 6 - (formatted.currentScore.legalBalls || 0))
      : null;

  return {
    matchId: formatted.matchId,
    title: formatted.title,
    format: formatted.format,
    venue: formatted.venue,
    status: formatted.status,
    teams: {
      home: homeTeam.name,
      homeShort: homeTeam.shortName,
      away: awayTeam.name,
      awayShort: awayTeam.shortName,
    },
    teamScores: {
      home: { name: homeTeam.name, shortName: homeTeam.shortName, runs: homeScore.runs || 0, wickets: homeScore.wickets || 0, overs: homeScore.overs || '0.0' },
      away: { name: awayTeam.name, shortName: awayTeam.shortName, runs: awayScore.runs || 0, wickets: awayScore.wickets || 0, overs: awayScore.overs || '0.0' },
    },
    currentInnings: formatted.currentInnings,
    battingTeam: formatted.battingTeam,
    bowlingTeam: formatted.bowlingTeam,
    score: formatted.currentScore.runs,
    wickets: formatted.currentScore.wickets,
    overs: formatted.overs,
    maxOvers: formatted.maxOvers,
    completedOvers: formatted.completedOvers,
    runRate: formatted.currentScore.runRate,
    requiredRunRate: formatted.currentScore.requiredRunRate,
    target: formatted.target,
    runsNeeded,
    ballsRemaining,
    extras: currentExtras,
    totalMatchWickets,
    totalBallsInCycle: balls.length,
    currentBatsmen: formatted.currentBatsmen,
    currentBowler: formatted.currentBowlerStats,
    topScorer,
    topBowler,
    boundaries: { fours: totalFours, sixes: totalSixes, total: totalFours + totalSixes },
    currentInningsBoundaries: { fours: currFours, sixes: currSixes, total: currFours + currSixes },
    lastBall,
    lastWicket,
    lastOverSummary,
    battingStatsCurrent: currentInningsBatters,
    bowlingStatsCurrent: currentInningsBowlers,
    allBatters,
    allBowlers,
    result: formatted.result,
  };
}

module.exports = {
  ensureDefaultAdmin,
  ensureDemoMatch,
  startNextDemoCycle,
  simulateBall,
  formatMatchResponse,
  buildMatchFacts,
  lockOverPredictions,
  settleOverPredictions,
};
