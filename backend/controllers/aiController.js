const { buildMatchFacts } = require('../services/matchEngine');
const { askTheMatch } = require('../services/aiService');
const { sanitizeText } = require('../utils/cricket');

async function askQuestion(req, res, next) {
  try {
    const matchId = req.params.id;
    const question = sanitizeText(req.body?.question || '');
    if (!question) {
      return res.status(400).json({ error: 'Question is required.' });
    }
    if (question.length > 300) {
      return res.status(400).json({ error: 'Question must be 300 characters or fewer.' });
    }

    const facts = await buildMatchFacts(matchId);
    if (!facts) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const result = await askTheMatch(question, facts);
    return res.status(200).json({
      answer: result.answer,
      refused: Boolean(result.refused),
      source: result.source,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { askQuestion };
