/**
 * End-to-end verification: simulator fires balls → notifications created in MongoDB
 * Run with: node verify.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const env = require('./config/env');

async function run() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required.');
  }
  await mongoose.connect(env.mongodbUri);
  console.log('[Verify] Connected');

  // Ensure sockets module is initialised (needed for emitToUser)
  // In isolation we just verify DB writes — socket delivery is tested in integration tests
  const { ensureDefaultAdmin, ensureDemoMatch, simulateBall } = require('./services/matchEngine');
  const Notification = require('./models/Notification');
  const User = require('./models/User');

  await ensureDefaultAdmin();
  await ensureDemoMatch('demo');

  // Ensure followedMatches migration is applied
  const migResult = await User.updateMany(
    { followedMatches: { $exists: false } },
    { $set: { followedMatches: [] } }
  );
  if (migResult.modifiedCount > 0) {
    console.log(`[Verify] Migrated ${migResult.modifiedCount} user(s)`);
  }

  // Clear existing notifications for a clean count
  await Notification.deleteMany({ matchId: 'demo' });
  console.log('[Verify] Cleared existing demo notifications');

  // Simulate 8 balls (enough to guarantee at least one wicket/four/six/over_complete)
  // Use forced outcomes to guarantee specific notification types
  const outcomes = ['wicket', 'six', 'four', 'dot', 'dot', 'dot', 'dot', 'dot'];
  for (const outcome of outcomes) {
    await simulateBall('demo', { kind: outcome }, { skipAsyncAI: true, autoRestart: true });
  }
  console.log('[Verify] Simulated 8 balls');

  // Wait a moment for async notification tasks to complete
  await new Promise((r) => setTimeout(r, 200));

  const notifs = await Notification.find({ matchId: 'demo' }).sort({ createdAt: 1 }).lean();
  console.log(`[Verify] Notifications created: ${notifs.length}`);

  const byType = {};
  for (const n of notifs) {
    byType[n.type] = (byType[n.type] || 0) + 1;
  }
  console.log('[Verify] By type:', byType);

  const meenatchi = await User.findOne({ name: 'Meenatchi' }, { _id: 1 }).lean();
  const forMeenatchi = notifs.filter((n) => n.userId.toString() === meenatchi._id.toString());
  console.log(`[Verify] Notifications for Meenatchi: ${forMeenatchi.length}`);
  console.log('[Verify] Sample:', forMeenatchi.slice(0, 3).map((n) => ({
    type: n.type,
    title: n.title,
    read: n.read,
    matchId: n.matchId,
  })));

  const allUnread = notifs.every((n) => n.read === false);
  console.log('[Verify] All unread on creation:', allUnread);

  // Verify the notifications collection exists
  const cols = await mongoose.connection.db.listCollections({ name: 'notifications' }).toArray();
  console.log('[Verify] notifications collection exists:', cols.length === 1);

  await mongoose.disconnect();

  const passed = notifs.length > 0 && forMeenatchi.length > 0 && allUnread && cols.length === 1;
  console.log(`\n[Verify] RESULT: ${passed ? 'PASS ✓' : 'FAIL ✗'}`);
  process.exit(passed ? 0 : 1);
}

run().catch((err) => {
  console.error('[Verify] ERROR:', err.message);
  process.exit(1);
});
