const {
  formatOvers,
  calculateRunRate,
  calculateRequiredRunRate,
  getBucketForRuns,
  scorePrediction,
  sanitizeText,
} = require('../utils/cricket');
const { buildFallbackInningsSummary } = require('../services/aiService');

describe('Cricket calculation utilities', () => {
  test('formatOvers counts only legal balls', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(1)).toBe('0.1');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(14)).toBe('2.2');
    expect(formatOvers(120)).toBe('20.0');
  });

  test('calculateRunRate computes runs per over accurately', () => {
    expect(calculateRunRate(0, 0)).toBe(0);
    expect(calculateRunRate(12, 6)).toBe(12);
    expect(calculateRunRate(15, 12)).toBe(7.5);
    expect(calculateRunRate(50, 36)).toBe(8.33);
  });

  test('calculateRequiredRunRate handles chasing scenarios', () => {
    expect(calculateRequiredRunRate(null, 50, 30, 20)).toBeNull();
    expect(calculateRequiredRunRate(151, 151, 100, 20)).toBe(0);
    expect(calculateRequiredRunRate(121, 61, 60, 20)).toBe(6);
    expect(calculateRequiredRunRate(180, 120, 120, 20)).toBeNull();
  });

  test('prediction bucket mapping and scoring (10 exact, 3 adjacent, 0 miss)', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');
    expect(getBucketForRuns(24)).toBe('11+');

    expect(scorePrediction('0-5', '0-5')).toBe(10);
    expect(scorePrediction('6-10', '6-10')).toBe(10);
    expect(scorePrediction('11+', '11+')).toBe(10);

    expect(scorePrediction('0-5', '6-10')).toBe(3);
    expect(scorePrediction('6-10', '0-5')).toBe(3);
    expect(scorePrediction('6-10', '11+')).toBe(3);
    expect(scorePrediction('11+', '6-10')).toBe(3);

    expect(scorePrediction('0-5', '11+')).toBe(0);
    expect(scorePrediction('11+', '0-5')).toBe(0);
  });

  test('sanitizeText strips HTML tags', () => {
    expect(sanitizeText('<script>alert(1)</script>Great shot!')).toBe('alert(1)Great shot!');
    expect(sanitizeText('  <b>Six!</b>  ')).toBe('Six!');
  });

  test('innings summary fallback contains exactly 3 required highlights', () => {
    const highlights = buildFallbackInningsSummary({
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      scoreText: '175/6 (20.0 overs)',
      topBatter: { name: 'Virat Kohli', runs: 62, balls: 40, fours: 6, sixes: 2 },
      topBowler: { name: 'Mitchell Starc', wickets: 3, runsConceded: 28, overs: '4.0' },
      turningPoint: 'Over 18 swung momentum with 19 runs.',
    });
    expect(highlights).toHaveLength(3);
    expect(highlights.map((h) => h.category)).toEqual([
      'best_batting',
      'best_bowling',
      'turning_point',
    ]);
  });
});
