const { GoogleGenerativeAI } = require('@google/generative-ai');
const env = require('../config/env');
const { sanitizeText } = require('../utils/cricket');

let geminiClient = null;

function getGeminiModel() {
  if (!env.geminiApiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenerativeAI(env.geminiApiKey);
  }
  return geminiClient.getGenerativeModel({ model: env.geminiModel });
}

function withTimeout(promise, ms = env.aiTimeoutMs) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('AI request timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function buildFallbackCommentary(ball) {
  const { batsman, bowler, deliveryType, totalRuns, extras, wicket } = ball;
  if (deliveryType === 'wicket') {
    const typeLabel = wicket?.type || 'out';
    return `WICKET! ${bowler} strikes as ${batsman} is dismissed (${typeLabel}). Massive breakthrough!`;
  }
  if (deliveryType === 'six') {
    return `SIX! ${batsman} launches ${bowler} high over the ropes for a huge maximum!`;
  }
  if (deliveryType === 'four') {
    return `FOUR! Crisp timing from ${batsman}, piercing the gap off ${bowler} to the boundary.`;
  }
  if (deliveryType === 'wide') {
    return `Wide ball from ${bowler}, drifting outside the line. ${extras?.runs || 1} extra run added.`;
  }
  if (deliveryType === 'noball') {
    return `No-ball called against ${bowler}! Free extra run${totalRuns > 1 ? ` and ${totalRuns - 1} off the bat` : ''}.`;
  }
  if (deliveryType === 'bye') {
    return `${extras?.runs || 1} bye taken past the keeper off ${bowler}.`;
  }
  if (deliveryType === 'legbye') {
    return `${extras?.runs || 1} leg-bye clipped off the pad off ${bowler}.`;
  }
  if (deliveryType === 'dot') {
    return `Dot ball. Tight line from ${bowler}, well defended by ${batsman}.`;
  }
  if (deliveryType === '1') {
    return `Single taken by ${batsman} off ${bowler} to rotate the strike.`;
  }
  if (deliveryType === '2') {
    return `Well-run two! ${batsman} places ${bowler} into space and pushes hard for a pair.`;
  }
  if (deliveryType === '3') {
    return `Three runs! Great placement from ${batsman} off ${bowler} before the fielder reels it in.`;
  }
  return `${bowler} delivers to ${batsman} for ${totalRuns} run${totalRuns === 1 ? '' : 's'}.`;
}

async function generateBallCommentary(ball) {
  const model = getGeminiModel();
  if (!model) {
    return { text: buildFallbackCommentary(ball), source: 'fallback' };
  }

  try {
    const prompt = [
      'You are a concise cricket commentator.',
      'Write EXACTLY ONE exciting, natural commentary sentence (max 22 words) based ONLY on the verified ball JSON below.',
      'Do NOT invent player career stats, venue history, weather, or numbers not present in the JSON.',
      `Ball JSON: ${JSON.stringify({
        over: ball.overLabel,
        batsman: ball.batsman,
        bowler: ball.bowler,
        deliveryType: ball.deliveryType,
        batRuns: ball.runs,
        totalRuns: ball.totalRuns,
        extras: ball.extras,
        wicket: ball.wicket,
      })}`,
    ].join('\n');

    const result = await withTimeout(model.generateContent(prompt));
    const text = sanitizeText(result?.response?.text?.() || '').replace(/^["']|["']$/g, '');
    if (!text) return { text: buildFallbackCommentary(ball), source: 'fallback' };
    return { text: text.slice(0, 220), source: 'ai' };
  } catch (err) {
    return { text: buildFallbackCommentary(ball), source: 'fallback' };
  }
}

// Local safety filter used both as a fast pre-screen and as reliable fallback when Gemini key isn't set
const ABUSIVE_PATTERNS = [
  /\b(fuck|fucking|fucker|shit|bitch|asshole|bastard|dickhead|motherfucker|cunt|whore|slut)\b/i,
  /\b(kill yourself|kys|i will kill you|murder you|die idiot|go die)\b/i,
  /\b(nigger|faggot|retard|spic|chink|kike)\b/i,
  /\b(idiot|moron|stupid fool|dumbass|loser)\b.*\b(you|die|shut up|hate)\b/i,
  /\b(shut up|you suck)\b.*\b(idiot|loser|moron|stupid)\b/i,
];

async function moderateChatMessage(rawText) {
  const text = sanitizeText(rawText);
  if (!text) {
    return { allowed: false, reason: 'Message cannot be empty.', source: 'rule' };
  }

  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Message blocked by moderation policy: abusive, hateful, or threatening language is not allowed.',
        source: 'rule',
      };
    }
  }

  const model = getGeminiModel();
  if (!model) {
    return { allowed: true, reason: '', source: 'rule' };
  }

  try {
    const prompt = [
      'You are a strict cricket fan chat moderator.',
      'Determine if the following message contains abusive language, hate speech, harassment, threats, or offensive insults.',
      'Normal cricket excitement, friendly banter, cheering, and criticism of match strategy are ALLOWED.',
      'Reply strictly as JSON with keys: {"allowed": boolean, "reason": string}.',
      `Message: ${JSON.stringify(text)}`,
    ].join('\n');

    const result = await withTimeout(model.generateContent(prompt));
    const responseText = (result?.response?.text?.() || '').trim();
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (typeof parsed.allowed === 'boolean') {
        return {
          allowed: parsed.allowed,
          reason: parsed.allowed ? '' : sanitizeText(parsed.reason || 'Message flagged as inappropriate by AI moderation.'),
          source: 'ai',
        };
      }
    }
    return { allowed: true, reason: '', source: 'fallback' };
  } catch (err) {
    return { allowed: true, reason: '', source: 'fallback' };
  }
}

const REFUSAL_MESSAGE = "I don't have enough verified match data to answer that question right now.";

function normalizeQuestion(raw = '') {
  return String(raw)
    .toLowerCase()
    .replace(/[^\w\s'/-]/g, ' ')
    .replace(/\s+/g, ' ')
    // Common cricket chat typos
    .replace(/\bpalying\b/g, 'playing')
    .replace(/\bplayin\b/g, 'playing')
    .replace(/\bbating\b/g, 'batting')
    .replace(/\bbowlin\b/g, 'bowling')
    .replace(/\bbowler\b/g, 'bowler')
    .replace(/\bbatsmen\b/g, 'batsman')
    .replace(/\bbatman\b/g, 'batsman')
    .replace(/\bwikets?\b/g, 'wickets')
    .replace(/\bwkt\b/g, 'wicket')
    .replace(/\bscroe\b/g, 'score')
    .replace(/\bscor\b/g, 'score')
    .replace(/\bsocer\b/g, 'scorer')
    .replace(/\bbounadries\b/g, 'boundaries')
    .replace(/\bboundries\b/g, 'boundaries')
    .replace(/\binings\b/g, 'innings')
    .replace(/\bovres\b/g, 'overs')
    .replace(/\brate\b/g, 'rate')
    .trim();
}

function detectGreetingOrSmallTalk(q, facts) {
  if (/^(hi+|hello+|hey+|hlo+|hai+|yo+|namaste|hola|greetings)\b/.test(q) && q.split(' ').length <= 4) {
    const teamLine = facts?.teams
      ? ` ${facts.teams.home} vs ${facts.teams.away} is ${facts.status} right now.`
      : '';
    if (/^hello/.test(q)) {
      return `Hi! I'm your cricket match assistant.${teamLine} How can I help you?`;
    }
    return `Hello! Welcome to Krikbuzz Live.${teamLine} Ask me anything about the current cricket match!`;
  }
  if (/^(good\s*(morning|afternoon|evening|night))\b/.test(q)) {
    return `Good ${q.match(/morning|afternoon|evening|night/)[0]}! Welcome to Krikbuzz Live. Ask me anything about the live match!`;
  }
  if (/^(thanks?|thank you|thx|ty)\b/.test(q)) {
    return `You're welcome! Let me know if you want more live scores, player stats, or over updates.`;
  }
  if (/^(how are you|whats up|what's up|who are you|what can you do|help)\b/.test(q)) {
    return `I'm the Krikbuzz Live AI match assistant! I can tell you the live score, teams playing, batting & bowling stats, top scorer, wickets, run rate, target, last ball, last over, and boundaries using verified MongoDB data.`;
  }
  if (/^(bye|goodbye|see you)\b/.test(q)) {
    return `Goodbye! Enjoy the rest of the match on Krikbuzz Live!`;
  }
  return null;
}

function isClearlyOutOfScopeQuestion(question) {
  const q = question.toLowerCase();
  const outOfScope = [
    /world cup/,
    /\b(19|20)\d\d\b/,
    /\bcareer\b/,
    /\bipl\b/,
    /\bweather\b/,
    /\bforecast\b/,
    /\bnext match\b/,
    /\btomorrow\b/,
    /\byesterday\b/,
    /\bpresident\b/,
    /\bprime minister\b/,
    /\bbitcoin\b/,
    /\bstock price\b/,
    /\brecipe\b/,
    /\bmovie\b/,
    /\bwho will win\b/,
    /\bpredict who\b/,
    /\btest average\b/,
    /\bodi average\b/,
    /\bnet worth\b/,
    /\bbirthday\b/,
    /\bage of\b/,
  ];
  return outOfScope.some((rx) => rx.test(q));
}

function formatBattingSummary(batters = []) {
  if (!batters.length) return 'No batting statistics recorded yet.';
  const sorted = [...batters].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return sorted
    .map(
      (b) =>
        `${b.name}: ${b.runs}(${b.balls})${b.out ? '' : '*'} [${b.fours}x4, ${b.sixes}x6, SR ${b.strikeRate ?? 0}]`
    )
    .join('; ');
}

function formatBowlingSummary(bowlers = []) {
  if (!bowlers.length) return 'No bowling statistics recorded yet.';
  return bowlers
    .map(
      (bw) =>
        `${bw.name}: ${bw.wickets}/${bw.runsConceded} in ${bw.overs} ov (Eco ${bw.economy ?? 0})`
    )
    .join('; ');
}

function answerFromVerifiedFacts(question, facts) {
  const q = normalizeQuestion(question);
  if (!q) return { answer: REFUSAL_MESSAGE, refused: true, source: 'grounded' };

  // Handle greetings & small talk independently from match-data refusal
  const greeting = detectGreetingOrSmallTalk(q, facts);
  if (greeting) {
    return { answer: greeting, refused: false, source: 'assistant' };
  }

  if (!facts || isClearlyOutOfScopeQuestion(q)) {
    return { answer: REFUSAL_MESSAGE, refused: true, source: 'grounded' };
  }

  const noBallsYet = (facts.totalBallsInCycle || 0) === 0 && (facts.score || 0) === 0;
  const home = facts.teamScores?.home;
  const away = facts.teamScores?.away;

  // Match info: Which teams are playing / who is playing now
  if (
    /\b(who is playing|who are playing|which teams|teams playing|teams are playing|what match|which match|playing now|playing today)\b/.test(q) ||
    /\bteams\b/.test(q)
  ) {
    const scoreLine =
      home && away
        ? ` (${home.name}: ${home.runs}/${home.wickets} in ${home.overs} ov, ${away.name}: ${away.runs}/${away.wickets} in ${away.overs} ov)`
        : '';
    const statusText = facts.result
      ? ` Result: ${facts.result}.`
      : ` ${facts.battingTeam} are currently batting against ${facts.bowlingTeam} in innings ${facts.currentInnings}.`;
    return {
      answer: `${facts.teams?.home || facts.battingTeam} vs ${facts.teams?.away || facts.bowlingTeam} (${facts.format || 'T20'}) is currently ${facts.status}${scoreLine}.${statusText}`,
      refused: false,
      source: 'grounded',
    };
  }

  // Match status / venue / result
  if (/\b(match status|current status|status of the match|venue|where is the match|stadium|who won the match|who won this|who won today)\b/.test(q) || /^who won\??$/.test(q)) {
    const extra = facts.result
      ? ` Result: ${facts.result}.`
      : ` ${facts.battingTeam} are ${facts.score}/${facts.wickets} in ${facts.overs} overs (innings ${facts.currentInnings}).`;
    return {
      answer: `${facts.title} at ${facts.venue || 'the stadium'} is currently ${facts.status}.${extra}`,
      refused: false,
      source: 'grounded',
    };
  }

  // Which team is batting / bowling
  if (/\b(which team is batting|who is batting team|batting team|team batting)\b/.test(q)) {
    return {
      answer: `${facts.battingTeam} are currently batting (${facts.score}/${facts.wickets} in ${facts.overs} overs, innings ${facts.currentInnings}).`,
      refused: false,
      source: 'grounded',
    };
  }
  if (/\b(which team is bowling|who is bowling team|bowling team|team bowling|fielding team)\b/.test(q)) {
    return {
      answer: `${facts.bowlingTeam} are currently bowling against ${facts.battingTeam} (innings ${facts.currentInnings}).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Which innings
  if (/\b(which innings|what innings|current innings|innings is)\b/.test(q)) {
    return {
      answer: `It is currently innings ${facts.currentInnings} (${facts.battingTeam} batting at ${facts.score}/${facts.wickets} in ${facts.overs} overs).${
        facts.target ? ` Target to chase: ${facts.target}.` : ''
      }`,
      refused: false,
      source: 'grounded',
    };
  }

  // Full batting or bowling stats summary
  if (/\b(batting stat|batting scorecard|all batters|all batsmen)\b/.test(q) || /\bbatting statistics\b/.test(q)) {
    return {
      answer: `Current innings batting (${facts.battingTeam} ${facts.score}/${facts.wickets}): ${formatBattingSummary(facts.battingStatsCurrent)}.`,
      refused: false,
      source: 'grounded',
    };
  }
  if (/\b(bowling stat|bowling figures|bowling scorecard|all bowlers)\b/.test(q) || /\bbowling statistics\b/.test(q)) {
    return {
      answer: `Current innings bowling (${facts.bowlingTeam}): ${formatBowlingSummary(facts.bowlingStatsCurrent)}.`,
      refused: false,
      source: 'grounded',
    };
  }

  // Previous / last ball
  if (/\b(last ball|previous ball|recent ball|latest ball|what just happened)\b/.test(q)) {
    if (!facts.lastBall) {
      return {
        answer: `No deliveries have been bowled yet in the current match cycle.`,
        refused: false,
        source: 'grounded',
      };
    }
    const lb = facts.lastBall;
    return {
      answer: `Last ball (${lb.overLabel}, Inn ${lb.innings}): ${lb.bowler} to ${lb.batsman} — ${lb.commentary || `${lb.totalRuns} run(s)`}`,
      refused: false,
      source: 'grounded',
    };
  }

  // Last wicket
  if (/\b(last wicket|recent wicket|latest wicket|who got out|who was out|last out)\b/.test(q)) {
    if (!facts.lastWicket) {
      return {
        answer: `No wickets have fallen yet in the current match cycle.`,
        refused: false,
        source: 'grounded',
      };
    }
    const lw = facts.lastWicket;
    return {
      answer: `Last wicket: ${lw.playerOut} (${lw.type}) dismissed by ${lw.bowler} at ${lw.overLabel} (Inn ${lw.innings}${lw.scoreAtFall ? `, score ${lw.scoreAtFall}` : ''}).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Top scorer / most runs
  if (/\b(top scorer|highest scorer|most runs|leading run|best batter|best batsman|highest runs)\b/.test(q)) {
    if (noBallsYet || !facts.topScorer) {
      return {
        answer: `No runs have been recorded yet in the current match cycle.`,
        refused: false,
        source: 'grounded',
      };
    }
    return {
      answer: `${facts.topScorer.name} (${facts.topScorer.team}) is the top scorer with ${facts.topScorer.runs} runs off ${facts.topScorer.balls} balls (${facts.topScorer.fours} fours, ${facts.topScorer.sixes} sixes, SR ${facts.topScorer.strikeRate ?? 0}).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Most wickets / best bowler
  if (/\b(most wickets|top wicket|best bowler|leading wicket|highest wicket|top bowler)\b/.test(q)) {
    if (noBallsYet || !facts.topBowler || facts.topBowler.wickets === 0) {
      return {
        answer: `No wickets have fallen yet in the match.`,
        refused: false,
        source: 'grounded',
      };
    }
    return {
      answer: `${facts.topBowler.name} (${facts.topBowler.team}) has taken the most wickets: ${facts.topBowler.wickets} wicket${facts.topBowler.wickets === 1 ? '' : 's'} for ${facts.topBowler.runsConceded} runs in ${facts.topBowler.overs} overs.`,
      refused: false,
      source: 'grounded',
    };
  }

  // Current score
  if (/\b(current score|what is the score|whats the score|score|scoreline|live score)\b/.test(q)) {
    const chasePart =
      facts.target !== null && facts.target !== undefined
        ? `, chasing ${facts.target} (need ${facts.runsNeeded} more, RRR: ${facts.requiredRunRate ?? 'N/A'})`
        : '';
    return {
      answer: `${facts.battingTeam} are currently ${facts.score}/${facts.wickets} in ${facts.overs} overs (CRR: ${facts.runRate})${chasePart}.`,
      refused: false,
      source: 'grounded',
    };
  }

  // Runs required to win / target
  if (/\b(required to win|runs needed|runs required|need to win|chasing|target)\b/.test(q)) {
    if (facts.target === null || facts.target === undefined) {
      return {
        answer: `There is no target yet because innings 1 is still in progress (${facts.battingTeam} ${facts.score}/${facts.wickets} in ${facts.overs} overs).`,
        refused: false,
        source: 'grounded',
      };
    }
    return {
      answer: `${facts.battingTeam} are chasing a target of ${facts.target}. They need ${facts.runsNeeded} more run${facts.runsNeeded === 1 ? '' : 's'} from ${facts.ballsRemaining} remaining legal ball${facts.ballsRemaining === 1 ? '' : 's'} (RRR: ${facts.requiredRunRate ?? 'N/A'}).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Current batsman / who is batting
  if (
    /\b(current batsman|current batter|who is batting|who are batting|batsman scored|batter scored|on strike|striker|non striker|at the crease|batting now)\b/.test(q) ||
    /^who is batting\??$/.test(q)
  ) {
    const striker = (facts.currentBatsmen || []).find((b) => b.onStrike) || (facts.currentBatsmen || [])[0];
    const nonStriker = (facts.currentBatsmen || []).find((b) => !b.onStrike);
    if (!striker) return { answer: REFUSAL_MESSAGE, refused: true, source: 'grounded' };
    const nsText = nonStriker
      ? ` Non-striker: ${nonStriker.name} (${nonStriker.runs ?? 0} off ${nonStriker.balls ?? 0}).`
      : '';
    return {
      answer: `${striker.name} is on strike with ${striker.runs ?? 0} runs off ${striker.balls ?? 0} balls (${striker.fours ?? 0} fours, ${striker.sixes ?? 0} sixes).${nsText}`,
      refused: false,
      source: 'grounded',
    };
  }

  // Who is bowling / current bowler
  if (/\b(who is bowling|current bowler|bowling now|bowler)\b/.test(q)) {
    if (!facts.currentBowler || !facts.currentBowler.name) {
      return { answer: REFUSAL_MESSAGE, refused: true, source: 'grounded' };
    }
    return {
      answer: `${facts.currentBowler.name} (${facts.bowlingTeam}) is currently bowling with figures of ${facts.currentBowler.wickets ?? 0}/${facts.currentBowler.runsConceded ?? 0} in ${facts.currentBowler.overs || '0.0'} overs.`,
      refused: false,
      source: 'grounded',
    };
  }

  // How many wickets have fallen
  if (/\b(how many wickets|wickets have fallen|wickets fallen|wickets down|wickets)\b/.test(q)) {
    return {
      answer: `${facts.wickets} wicket${facts.wickets === 1 ? '' : 's'} have fallen in the current innings (${facts.battingTeam} ${facts.score}/${facts.wickets}). Across the match so far, ${facts.totalMatchWickets} wicket${facts.totalMatchWickets === 1 ? '' : 's'} have fallen.`,
      refused: false,
      source: 'grounded',
    };
  }

  // Run rate / required run rate
  if (/\b(required run rate|rrr)\b/.test(q)) {
    if (facts.target === null || facts.target === undefined) {
      return {
        answer: `This is the first innings, so there is no target or required run rate yet. The current run rate is ${facts.runRate}.`,
        refused: false,
        source: 'grounded',
      };
    }
    return {
      answer: `The required run rate is ${facts.requiredRunRate ?? 'N/A'} chasing ${facts.target}. Current run rate is ${facts.runRate}.`,
      refused: false,
      source: 'grounded',
    };
  }
  if (/\b(run rate|crr|scoring rate)\b/.test(q)) {
    return {
      answer: `The current run rate is ${facts.runRate} runs per over (${facts.battingTeam} ${facts.score}/${facts.wickets} in ${facts.overs} overs).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Extras
  if (/\b(extras|wides|no balls|noballs|byes|leg byes)\b/.test(q)) {
    const ex = facts.extras || {};
    return {
      answer: `In the current innings, ${ex.total || 0} extra${(ex.total || 0) === 1 ? '' : 's'} have been conceded (${ex.wides || 0} wides, ${ex.noBalls || 0} no-balls, ${ex.byes || 0} byes, ${ex.legByes || 0} leg-byes).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Overs completed
  if (/\b(overs|how many overs|completed overs|what over)\b/.test(q)) {
    return {
      answer: `${facts.overs} overs have been completed in innings ${facts.currentInnings} (max ${facts.maxOvers} overs).`,
      refused: false,
      source: 'grounded',
    };
  }

  // Last over summary
  if (/\b(last over|previous over|recent over|this over)\b/.test(q)) {
    if (!facts.lastOverSummary) {
      return {
        answer: `No deliveries have been bowled yet in the current match cycle.`,
        refused: false,
        source: 'grounded',
      };
    }
    const lo = facts.lastOverSummary;
    return {
      answer: `In over ${lo.over} (innings ${lo.innings}, bowled by ${lo.bowler}), ${lo.runs} run${lo.runs === 1 ? '' : 's'} were scored with ${lo.wickets} wicket${lo.wickets === 1 ? '' : 's'}. Ball-by-ball: ${lo.sequence}.`,
      refused: false,
      source: 'grounded',
    };
  }

  // Boundaries / fours / sixes
  if (/\b(sixes|how many 6|how many six)\b/.test(q) && !/\b(four|4|boundar)\b/.test(q)) {
    return {
      answer: `${facts.boundaries.sixes} six${facts.boundaries.sixes === 1 ? '' : 'es'} have been hit in the match so far (${facts.currentInningsBoundaries.sixes} in the current innings).`,
      refused: false,
      source: 'grounded',
    };
  }
  if (/\b(fours|how many 4|how many four)\b/.test(q) && !/\b(six|6|boundar)\b/.test(q)) {
    return {
      answer: `${facts.boundaries.fours} four${facts.boundaries.fours === 1 ? '' : 's'} have been hit in the match so far (${facts.currentInningsBoundaries.fours} in the current innings).`,
      refused: false,
      source: 'grounded',
    };
  }
  if (/\b(boundaries|fours|sixes|how many 4|how many 6)\b/.test(q)) {
    return {
      answer: `In the match so far, ${facts.boundaries.total} boundaries have been scored (${facts.boundaries.fours} fours and ${facts.boundaries.sixes} sixes). Current innings: ${facts.currentInningsBoundaries.fours} fours and ${facts.currentInningsBoundaries.sixes} sixes.`,
      refused: false,
      source: 'grounded',
    };
  }

  // Specific player lookup from match stats (combine bat & bowl if both exist)
  const matchedBatters = (facts.allBatters || []).filter((batter) => {
    const lowerName = batter.name.toLowerCase();
    const parts = lowerName.split(' ');
    return q.includes(lowerName) || parts.some((part) => part.length > 3 && q.includes(part));
  });
  const matchedBowlers = (facts.allBowlers || []).filter((bowler) => {
    const lowerName = bowler.name.toLowerCase();
    const parts = lowerName.split(' ');
    return q.includes(lowerName) || parts.some((part) => part.length > 3 && q.includes(part));
  });

  if (matchedBatters.length > 0 || matchedBowlers.length > 0) {
    const segments = [];
    if (matchedBatters.length > 0) {
      const b = matchedBatters[matchedBatters.length - 1];
      segments.push(
        `${b.name} (${b.team}) has scored ${b.runs} runs off ${b.balls} balls (${b.fours} fours, ${b.sixes} sixes, SR ${b.strikeRate ?? 0}) and is ${b.out ? b.dismissal : 'not out'}.`
      );
    }
    if (matchedBowlers.length > 0) {
      const bw = matchedBowlers[matchedBowlers.length - 1];
      segments.push(
        `${bw.name} (${bw.team}) has bowling figures of ${bw.wickets}/${bw.runsConceded} in ${bw.overs} overs (Eco ${bw.economy ?? 0}).`
      );
    }
    return {
      answer: segments.join(' '),
      refused: false,
      source: 'grounded',
    };
  }

  // General match summary fallback for broad "summary" / "update" questions
  if (/\b(summary|update|overview|recap|situation|what is happening|whats happening|tell me about)\b/.test(q)) {
    return {
      answer: `${facts.teams?.home || facts.battingTeam} vs ${facts.teams?.away || facts.bowlingTeam} (${facts.status}): ${facts.battingTeam} are ${facts.score}/${facts.wickets} in ${facts.overs} overs (CRR ${facts.runRate})${facts.target ? `, chasing ${facts.target}` : ''}.${
        facts.topScorer && !noBallsYet
          ? ` Top scorer: ${facts.topScorer.name} (${facts.topScorer.runs} off ${facts.topScorer.balls}).`
          : ''
      }`,
      refused: false,
      source: 'grounded',
    };
  }

  return null;
}

async function askTheMatch(question, facts) {
  const cleanQ = sanitizeText(question);
  if (!cleanQ) {
    return { answer: REFUSAL_MESSAGE, refused: true, source: 'grounded' };
  }

  // 1. Fast, exact grounded answering (greetings + all verified MongoDB match facts)
  const direct = answerFromVerifiedFacts(cleanQ, facts);
  if (direct) {
    return direct;
  }

  // 2. If Gemini is configured, answer open-ended match questions strictly from verified JSON
  const model = getGeminiModel();
  if (!model) {
    return { answer: REFUSAL_MESSAGE, refused: true, source: 'fallback' };
  }

  try {
    const prompt = [
      'You are Krikbuzz Live AI Cricket Assistant.',
      'Answer the user question using ONLY the verified match facts JSON provided below.',
      'STRICT RULES:',
      '1. NEVER invent, guess, or estimate any statistic, player, score, history, or external fact not explicitly in the JSON.',
      `2. If the question cannot be answered strictly from the JSON, reply with EXACTLY: "${REFUSAL_MESSAGE}"`,
      '3. Keep the answer concise, friendly, and accurate (1-2 sentences).',
      `Verified Match Facts JSON: ${JSON.stringify(facts)}`,
      `User Question: ${cleanQ}`,
    ].join('\n');

    const result = await withTimeout(model.generateContent(prompt));
    const answer = sanitizeText(result?.response?.text?.() || '');
    if (!answer) {
      return { answer: REFUSAL_MESSAGE, refused: true, source: 'fallback' };
    }
    return {
      answer,
      refused: answer === REFUSAL_MESSAGE,
      source: 'ai',
    };
  } catch (err) {
    console.warn('[AskMatch AI] Gemini call failed, returning grounded refusal:', err.message);
    return { answer: REFUSAL_MESSAGE, refused: true, source: 'fallback' };
  }
}

function buildFallbackInningsSummary(inningsInfo) {
  const { battingTeam, bowlingTeam, scoreText, topBatter, topBowler, turningPoint } = inningsInfo;
  return [
    {
      category: 'best_batting',
      title: 'Best Batting Performance',
      text: topBatter
        ? `${topBatter.name} led ${battingTeam} with ${topBatter.runs} runs off ${topBatter.balls} balls (${topBatter.fours} fours, ${topBatter.sixes} sixes).`
        : `${battingTeam} finished on ${scoreText} with no individual batting data recorded.`,
    },
    {
      category: 'best_bowling',
      title: 'Best Bowling Performance',
      text: topBowler
        ? `${topBowler.name} stood out for ${bowlingTeam}, taking ${topBowler.wickets}/${topBowler.runsConceded} in ${topBowler.overs} overs.`
        : `${bowlingTeam} bowled tightly to restrict ${battingTeam} to ${scoreText}.`,
    },
    {
      category: 'turning_point',
      title: 'Most Important Turning Point',
      text: turningPoint || `${battingTeam} closed the innings on ${scoreText}.`,
    },
  ];
}

async function generateInningsSummary(inningsInfo) {
  const fallbackHighlights = buildFallbackInningsSummary(inningsInfo);
  const model = getGeminiModel();
  if (!model) {
    return { highlights: fallbackHighlights, source: 'fallback' };
  }

  try {
    const prompt = [
      'Generate a cricket innings summary with EXACTLY 3 highlights in JSON format.',
      'Use ONLY the verified innings data below. Never fabricate numbers.',
      'Return JSON array of exactly 3 objects with keys: category ("best_batting"|"best_bowling"|"turning_point"), title, text.',
      `Innings Data: ${JSON.stringify(inningsInfo)}`,
    ].join('\n');

    const result = await withTimeout(model.generateContent(prompt));
    const raw = (result?.response?.text?.() || '').trim();
    const match = raw.match(/\[[\s\S]*\]/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (Array.isArray(parsed) && parsed.length === 3 && parsed.every((h) => h.text && h.title)) {
        return {
          highlights: [
            { category: 'best_batting', title: sanitizeText(parsed[0].title), text: sanitizeText(parsed[0].text) },
            { category: 'best_bowling', title: sanitizeText(parsed[1].title), text: sanitizeText(parsed[1].text) },
            { category: 'turning_point', title: sanitizeText(parsed[2].title), text: sanitizeText(parsed[2].text) },
          ],
          source: 'ai',
        };
      }
    }
    return { highlights: fallbackHighlights, source: 'fallback' };
  } catch (err) {
    return { highlights: fallbackHighlights, source: 'fallback' };
  }
}

module.exports = {
  REFUSAL_MESSAGE,
  buildFallbackCommentary,
  generateBallCommentary,
  moderateChatMessage,
  askTheMatch,
  generateInningsSummary,
  buildFallbackInningsSummary,
};
