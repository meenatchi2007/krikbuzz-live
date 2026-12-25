const webpush = require('web-push');
const env = require('../config/env');
const PushSubscription = require('../models/PushSubscription');

let vapidConfigured = false;

function initWebPush() {
  if (env.vapidPublicKey && env.vapidPrivateKey) {
    try {
      webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
      vapidConfigured = true;
      console.log('[WebPush] VAPID keys configured');
    } catch (err) {
      console.warn('[WebPush] Failed to configure VAPID:', err.message);
    }
  }
}

function getPublicKey() {
  return vapidConfigured ? env.vapidPublicKey : null;
}

async function sendWicketPush(matchId, ball) {
  if (!vapidConfigured) return;

  try {
    const subs = await PushSubscription.find({ matchId }).lean();
    if (!subs.length) return;

    const payload = JSON.stringify({
      title: `WICKET! ${ball.scoreSnapshot?.battingTeam || matchId}`,
      body: `${ball.wicket?.playerOut || ball.batsman} is out (${ball.wicket?.type || 'out'})! ${ball.scoreSnapshot?.runs ?? 0}/${ball.scoreSnapshot?.wickets ?? 0} (${ball.overLabel})`,
      tag: `wicket-${matchId}-${ball.seq}`,
      url: `/match/${matchId}`,
    });

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: sub.keys },
            payload
          );
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
          }
        }
      })
    );
  } catch (err) {
    console.warn('[WebPush] sendWicketPush error:', err.message);
  }
}

module.exports = { initWebPush, getPublicKey, sendWicketPush };
