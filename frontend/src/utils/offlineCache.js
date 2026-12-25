const PREFIX = 'krikbuzz_cache_';

export function saveScorecardCache(matchId, match, balls = []) {
  try {
    const payload = {
      savedAt: new Date().toISOString(),
      match,
      balls: balls.slice(-40),
    };
    localStorage.setItem(`${PREFIX}${matchId}`, JSON.stringify(payload));
  } catch (_err) {
    // ignore quota errors
  }
}

export function loadScorecardCache(matchId) {
  try {
    const raw = localStorage.getItem(`${PREFIX}${matchId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_err) {
    return null;
  }
}
