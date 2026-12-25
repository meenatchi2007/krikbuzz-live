const BUCKETS = ['0-5', '6-10', '11+'];

function formatOvers(legalBalls = 0) {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const remainingBalls = safeBalls % 6;
  return `${completedOvers}.${remainingBalls}`;
}

function calculateRunRate(runs = 0, legalBalls = 0) {
  if (!legalBalls || legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

function calculateRequiredRunRate(target, runs, legalBalls, maxOvers = 20) {
  if (target === null || target === undefined) return null;
  const runsNeeded = target - runs;
  if (runsNeeded <= 0) return 0;
  const ballsRemaining = maxOvers * 6 - legalBalls;
  if (ballsRemaining <= 0) return null;
  return Number(((runsNeeded * 6) / ballsRemaining).toFixed(2));
}

function getBucketForRuns(runs) {
  const safeRuns = Math.max(0, Number(runs) || 0);
  if (safeRuns <= 5) return '0-5';
  if (safeRuns <= 10) return '6-10';
  return '11+';
}

function scorePrediction(predictedBucket, actualBucket) {
  if (!predictedBucket || !actualBucket) return 0;
  if (predictedBucket === actualBucket) return 10;
  const pIdx = BUCKETS.indexOf(predictedBucket);
  const aIdx = BUCKETS.indexOf(actualBucket);
  if (pIdx === -1 || aIdx === -1) return 0;
  return Math.abs(pIdx - aIdx) === 1 ? 3 : 0;
}

function sanitizeText(input = '') {
  return String(input)
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

const DEMO_TEAMS = {
  home: {
    name: 'India',
    shortName: 'IND',
    color: '#3b82f6',
    players: [
      'Rohit Sharma',
      'Yashasvi Jaiswal',
      'Virat Kohli',
      'Suryakumar Yadav',
      'Rishabh Pant',
      'Hardik Pandya',
      'Ravindra Jadeja',
      'Axar Patel',
      'Kuldeep Yadav',
      'Jasprit Bumrah',
      'Arshdeep Singh',
    ],
  },
  away: {
    name: 'Australia',
    shortName: 'AUS',
    color: '#eab308',
    players: [
      'Travis Head',
      'Mitchell Marsh',
      'David Warner',
      'Glenn Maxwell',
      'Marcus Stoinis',
      'Tim David',
      'Matthew Wade',
      'Pat Cummins',
      'Mitchell Starc',
      'Adam Zampa',
      'Josh Hazlewood',
    ],
  },
};

function getBowlerLineup(players = []) {
  // Prefer the last 5 players as specialist bowlers/all-rounders
  return players.length >= 5 ? players.slice(-5) : players;
}

function pickRandomOutcome() {
  const r = Math.random();
  if (r < 0.28) return { kind: 'dot' };
  if (r < 0.56) return { kind: '1' };
  if (r < 0.67) return { kind: '2' };
  if (r < 0.70) return { kind: '3' };
  if (r < 0.80) return { kind: 'four' };
  if (r < 0.86) return { kind: 'six' };
  if (r < 0.90) return { kind: 'wide' };
  if (r < 0.93) return { kind: 'noball' };
  if (r < 0.95) return { kind: 'bye' };
  if (r < 0.965) return { kind: 'legbye' };
  return { kind: 'wicket' };
}

function normalizeOutcome(rawOutcome) {
  if (!rawOutcome || typeof rawOutcome === 'string') {
    const kind = typeof rawOutcome === 'string' ? rawOutcome : pickRandomOutcome().kind;
    return normalizeOutcome({ kind });
  }

  const kind = rawOutcome.kind || 'dot';
  switch (kind) {
    case 'dot':
    case '0':
      return { deliveryType: 'dot', batRuns: 0, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
    case '1':
    case 'single':
      return { deliveryType: '1', batRuns: 1, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
    case '2':
    case 'double':
      return { deliveryType: '2', batRuns: 2, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
    case '3':
    case 'triple':
      return { deliveryType: '3', batRuns: 3, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
    case 'four':
    case '4':
      return { deliveryType: 'four', batRuns: 4, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
    case 'six':
    case '6':
      return { deliveryType: 'six', batRuns: 6, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
    case 'wide':
      return {
        deliveryType: 'wide',
        batRuns: 0,
        extraType: 'wide',
        extraRuns: Number(rawOutcome.extraRuns) || 1,
        isLegal: false,
        isWicket: false,
      };
    case 'noball':
      return {
        deliveryType: 'noball',
        batRuns: Number(rawOutcome.batRuns) || 0,
        extraType: 'noball',
        extraRuns: 1,
        isLegal: false,
        isWicket: false,
      };
    case 'bye':
      return {
        deliveryType: 'bye',
        batRuns: 0,
        extraType: 'bye',
        extraRuns: Number(rawOutcome.extraRuns) || 1,
        isLegal: true,
        isWicket: false,
      };
    case 'legbye':
      return {
        deliveryType: 'legbye',
        batRuns: 0,
        extraType: 'legbye',
        extraRuns: Number(rawOutcome.extraRuns) || 1,
        isLegal: true,
        isWicket: false,
      };
    case 'wicket':
    case 'w': {
      const wicketTypes = ['caught', 'bowled', 'lbw', 'stumped'];
      return {
        deliveryType: 'wicket',
        batRuns: 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
        isWicket: true,
        wicketType: rawOutcome.wicketType || wicketTypes[Math.floor(Math.random() * wicketTypes.length)],
      };
    }
    default:
      return { deliveryType: 'dot', batRuns: 0, extraType: 'none', extraRuns: 0, isLegal: true, isWicket: false };
  }
}

module.exports = {
  BUCKETS,
  DEMO_TEAMS,
  formatOvers,
  calculateRunRate,
  calculateRequiredRunRate,
  getBucketForRuns,
  scorePrediction,
  sanitizeText,
  getBowlerLineup,
  pickRandomOutcome,
  normalizeOutcome,
};
