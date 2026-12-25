const Notification = require('../models/Notification');
const User = require('../models/User');
const Match = require('../models/Match');
const { serializeNotification } = require('../services/notificationService');

async function getNotifications(req, res, next) {
  try {
    const matchId = req.query.matchId ? String(req.query.matchId).trim() : null;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));

    const filter = { userId: req.user._id };
    if (matchId) filter.matchId = matchId;

    const [docs, unreadCount, totalUnread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ ...filter, read: false }),
      Notification.countDocuments({ userId: req.user._id, read: false }),
    ]);

    return res.status(200).json({
      notifications: docs.map(serializeNotification),
      unreadCount,
      totalUnread,
      followedMatches: req.user.followedMatches || [],
    });
  } catch (err) {
    return next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const notifId = req.params.notifId;
    const updated = await Notification.findOneAndUpdate(
      { _id: notifId, userId: req.user._id },
      { $set: { read: true } },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    const unreadCount = await Notification.countDocuments({ userId: req.user._id, read: false });
    return res.status(200).json({
      notification: serializeNotification(updated),
      unreadCount,
    });
  } catch (err) {
    if (err.name === 'CastError') {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    const matchId = req.body?.matchId ? String(req.body.matchId).trim() : null;
    const filter = { userId: req.user._id, read: false };
    if (matchId) filter.matchId = matchId;

    const result = await Notification.updateMany(filter, { $set: { read: true } });
    const unreadCount = await Notification.countDocuments({ userId: req.user._id, read: false });

    return res.status(200).json({
      updated: result.modifiedCount || 0,
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

async function clearNotifications(req, res, next) {
  try {
    const matchId = req.query.matchId ? String(req.query.matchId).trim() : null;
    const filter = { userId: req.user._id };
    if (matchId) filter.matchId = matchId;

    const result = await Notification.deleteMany(filter);
    const unreadCount = await Notification.countDocuments({ userId: req.user._id, read: false });

    return res.status(200).json({
      deleted: result.deletedCount || 0,
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

async function getFollowStatus(req, res, next) {
  try {
    const matchId = req.params.id;
    const following = (req.user.followedMatches || []).includes(matchId);
    return res.status(200).json({
      matchId,
      following,
      followedMatches: req.user.followedMatches || [],
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleFollowMatch(req, res, next) {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }, { matchId: 1 }).lean();
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    // Ensure followedMatches field exists on this user document before using $addToSet/$pull
    if (!Array.isArray(req.user.followedMatches)) {
      await User.updateOne({ _id: req.user._id }, { $set: { followedMatches: [] } });
      req.user.followedMatches = [];
    }

    const currentlyFollowing = req.user.followedMatches.includes(matchId);
    const desired =
      typeof req.body?.follow === 'boolean' ? req.body.follow : !currentlyFollowing;

    const update = desired
      ? { $addToSet: { followedMatches: matchId } }
      : { $pull: { followedMatches: matchId } };

    const updatedUser = await User.findByIdAndUpdate(req.user._id, update, {
      new: true,
      projection: { followedMatches: 1 },
    }).lean();

    return res.status(200).json({
      matchId,
      following: desired,
      followedMatches: updatedUser?.followedMatches || [],
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  clearNotifications,
  getFollowStatus,
  toggleFollowMatch,
};
