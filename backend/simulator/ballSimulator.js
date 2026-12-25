const env = require('../config/env');
const Match = require('../models/Match');
const { ensureDemoMatch, simulateBall } = require('../services/matchEngine');

// Global singleton guard — one timer per process, survives hot-reload in dev
const STATE_KEY = '__krikbuzz_simulator_state__';
if (!global[STATE_KEY]) {
  global[STATE_KEY] = {
    timer: null,
    running: false,
    tickInFlight: false,
    matchId: env.demoMatchId,
    intervalMs: env.simulatorIntervalMs,
  };
}

const simState = global[STATE_KEY];

async function startSimulator(matchId = env.demoMatchId, intervalMs = env.simulatorIntervalMs) {
  await ensureDemoMatch(matchId);

  // Already running with an active timer — no duplicate
  if (simState.running && simState.timer) {
    console.log(`[Simulator] Already running for "${matchId}" — skipping duplicate start`);
    return { started: false, alreadyRunning: true, status: getSimulatorStatus() };
  }

  // Clear any orphaned timer left from a previous stop that didn't null the handle
  if (simState.timer) {
    clearInterval(simState.timer);
    simState.timer = null;
  }

  simState.matchId = matchId;
  simState.intervalMs = Math.max(500, Number(intervalMs) || 3000);
  simState.running = true;
  simState.tickInFlight = false;

  // Persist running=true immediately so MongoDB always reflects actual in-process state
  await Match.updateOne({ matchId }, { $set: { simulatorRunning: true } });

  const runTick = async () => {
    if (!simState.running || simState.tickInFlight) return;
    simState.tickInFlight = true;
    try {
      await simulateBall(simState.matchId, null, { autoRestart: true });
    } catch (err) {
      console.error('[Simulator] Tick error:', err.message);
    } finally {
      simState.tickInFlight = false;
    }
  };

  // NOTE: do NOT call timer.unref() — that allows Node to exit even while the
  // timer is active, which silently kills the simulator when the process has
  // no other ref-counted handles (e.g. during tests or if HTTP server closes).
  // The HTTP server already keeps the event loop alive in production.
  simState.timer = setInterval(runTick, simState.intervalMs);

  console.log(`[Simulator] ✓ Started for match "${matchId}" — firing every ${simState.intervalMs}ms`);
  return { started: true, alreadyRunning: false, status: getSimulatorStatus() };
}

async function stopSimulator(matchId = simState.matchId) {
  if (simState.timer) {
    clearInterval(simState.timer);
    simState.timer = null;
  }
  simState.running = false;
  simState.tickInFlight = false;
  await Match.updateOne({ matchId }, { $set: { simulatorRunning: false } }).catch(() => {});
  console.log(`[Simulator] Stopped for match "${matchId}"`);
  return { stopped: true, status: getSimulatorStatus() };
}

function getSimulatorStatus() {
  return {
    running: simState.running,
    matchId: simState.matchId,
    intervalMs: simState.intervalMs,
  };
}

module.exports = { startSimulator, stopSimulator, getSimulatorStatus };
