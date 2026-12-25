const Match = require('../models/Match');
const ChatMessage = require('../models/ChatMessage');
const { sanitizeText } = require('../utils/cricket');
const { moderateChatMessage } = require('../services/aiService');
const { emitToMatch } = require('../sockets/eventBus');

async function getChatMessages(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const messages = await ChatMessage.find({
      matchId,
      moderationStatus: 'approved',
    })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    return res.status(200).json({
      messages: messages.reverse(),
    });
  } catch (err) {
    return next(err);
  }
}

async function postChatMessage(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const rawText = req.body?.text;
    if (typeof rawText !== 'string') {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const cleanText = sanitizeText(rawText);
    if (!cleanText) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    if (cleanText.length > 500) {
      return res.status(400).json({ error: 'Message must be 500 characters or fewer.' });
    }

    const moderation = await moderateChatMessage(cleanText);
    if (!moderation.allowed) {
      await ChatMessage.create({
        userId: req.user._id,
        username: req.user.name,
        matchId,
        text: cleanText,
        moderationStatus: 'rejected',
        moderationReason: moderation.reason || 'Rejected by AI moderation.',
        timestamp: new Date(),
      }).catch(() => {});

      return res.status(422).json({
        error: moderation.reason || 'Message rejected by moderation.',
        moderationStatus: 'rejected',
      });
    }

    const message = await ChatMessage.create({
      userId: req.user._id,
      username: req.user.name,
      matchId,
      text: cleanText,
      moderationStatus: 'approved',
      timestamp: new Date(),
    });

    const payload = {
      id: message._id.toString(),
      _id: message._id.toString(),
      userId: req.user._id.toString(),
      username: req.user.name,
      matchId,
      text: cleanText,
      moderationStatus: 'approved',
      timestamp: message.timestamp,
    };

    emitToMatch(matchId, 'chat', {
      type: 'chat',
      matchId,
      message: payload,
    });

    return res.status(201).json({ message: payload });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getChatMessages, postChatMessage };
