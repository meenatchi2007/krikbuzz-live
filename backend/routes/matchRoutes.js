const express = require('express');
const {
  listMatches,
  getMatchById,
  getMatchBalls,
  getMatchSummaries,
  getLeaderboard,
  getVapidKey,
  savePushSubscription,
} = require('../controllers/matchController');
const { submitPrediction, getMyPredictions } = require('../controllers/predictionController');
const { getChatMessages, postChatMessage } = require('../controllers/chatController');
const { askQuestion } = require('../controllers/aiController');
const { simulateMatch } = require('../controllers/adminController');
const { getFollowStatus, toggleFollowMatch } = require('../controllers/notificationController');
const { requireAuth, optionalAuth, requireAdmin } = require('../middleware/auth');
const { chatRateLimiter } = require('../middleware/rateLimit');

const router = express.Router();

router.get('/', listMatches);
router.get('/push/vapid-public-key', getVapidKey);

router.get('/:id', getMatchById);
router.get('/:id/balls', getMatchBalls);
router.get('/:id/summaries', getMatchSummaries);
router.get('/:id/leaderboard', optionalAuth, getLeaderboard);

// Predictions (authenticated fans & admins)
router.post('/:id/predictions', requireAuth, submitPrediction);
router.get('/:id/predictions/me', requireAuth, getMyPredictions);

// Real-time fan chat (authenticated only + 5 msgs / 10 sec rate limit + AI moderation)
router.get('/:id/chat', requireAuth, getChatMessages);
router.post('/:id/chat', requireAuth, chatRateLimiter, postChatMessage);

// AI Ask the Match (grounded in MongoDB match data)
router.post('/:id/ask', askQuestion);

// Follow / unfollow match for targeted notifications
router.get('/:id/follow', requireAuth, getFollowStatus);
router.post('/:id/follow', requireAuth, toggleFollowMatch);

// Web Push subscription for wicket alerts
router.post('/:id/push-subscribe', optionalAuth, savePushSubscription);

// Admin-only simulation endpoint
router.post('/:id/simulate', requireAuth, requireAdmin, simulateMatch);

module.exports = router;
