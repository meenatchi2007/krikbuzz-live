const Notification = require('../models/Notification');
const User = require('../models/User');
const Prediction = require('../models/Prediction');
const ChatMessage = require('../models/ChatMessage');
const { emitToUser } = require('../sockets/eventBus');

function serializeNotification(doc) {
  const n = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: n._id.toString(),
    _id: n._id.toString(),
    userId: n.userId.toString(),
    matchId: n.matchId,
    type: n.type,
    title: n.title,
    message: n.message,
    metadata: n.metadata || {},
    read: Boolean(n.read),
    createdAt: n.createdAt,
  };
}

// Strict recipient targeting: ONLY users following this match OR participating via prediction/chat
async function getMatchRecipientUserIds(matchId) {
  const [followers, predictors, chatters] = await Promise.all([
    // Match both array contains matchId AND documents where field exists
    User.find({ followedMatches: matchId }, { _id: 1 }).lean(),
    Prediction.distinct('userId', { matchId }),
    ChatMessage.distinct('userId', { matchId, moderationStatus: 'approved' }),
  ]);

  const idSet = new Set();
  for (const f of followers) idSet.add(f._id.toString());
  for (const p of predictors) if (p) idSet.add(p.toString());
  for (const c of chatters) if (c) idSet.add(c.toString());

  if (idSet.size === 0) {
    console.warn(`[Notifications] No recipients for match "${matchId}". Users must follow the match, submit a prediction, or send an approved chat message.`);
  }

  return [...idSet];
}

async function createMatchNotifications(matchId, { type, title, message, metadata = {} }) {
  try {
    const userIds = await getMatchRecipientUserIds(matchId);
    if (userIds.length === 0) return [];

    const now = new Date();
    const docsToInsert = userIds.map((userId) => ({
      userId,
      matchId,
      type,
      title,
      message,
      metadata,
      read: false,
      createdAt: now,
    }));

    const inserted = await Notification.insertMany(docsToInsert, { ordered: false });

    for (const doc of inserted) {
      const payload = serializeNotification(doc);
      emitToUser(payload.userId, 'notification', {
        type: 'notification',
        matchId,
        notification: payload,
      });
    }

    return inserted;
  } catch (err) {
    console.warn('[Notifications] createMatchNotifications failed:', err.message);
    return [];
  }
}

async function createUserNotification(userId, matchId, { type, title, message, metadata = {} }) {
  try {
    if (!userId) return null;
    const doc = await Notification.create({
      userId,
      matchId,
      type,
      title,
      message,
      metadata,
      read: false,
      createdAt: new Date(),
    });
    const payload = serializeNotification(doc);
    emitToUser(payload.userId, 'notification', {
      type: 'notification',
      matchId,
      notification: payload,
    });
    return payload;
  } catch (err) {
    console.warn('[Notifications] createUserNotification failed:', err.message);
    return null;
  }
}

module.exports = {
  serializeNotification,
  getMatchRecipientUserIds,
  createMatchNotifications,
  createUserNotification,
};
