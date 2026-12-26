require('dotenv').config();
const mongoose = require('mongoose');
const env = require('./config/env');

async function run() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required.');
  }
  await mongoose.connect(env.mongodbUri);
  console.log('[Migration] Connected to MongoDB');

  const User = require('./models/User');

  // Fix 1: Migrate missing followedMatches field on all existing users
  const migResult = await User.updateMany(
    { followedMatches: { $exists: false } },
    { $set: { followedMatches: [] } }
  );
  console.log(`[Migration] followedMatches: ${migResult.modifiedCount} user(s) updated`);

  const users = await User.find({}, { name: 1, role: 1, followedMatches: 1 }).lean();
  console.log('[Migration] Users after fix:', users.map(u => ({
    name: u.name,
    role: u.role,
    followedMatches: u.followedMatches,
  })));

  // Fix 2: Clean up the test notification created during diagnosis
  const Notification = require('./models/Notification');
  const testClean = await Notification.deleteMany({ title: 'TEST WICKET' });
  console.log(`[Migration] Cleaned ${testClean.deletedCount} test notification(s)`);

  // Fix 3: Verify getMatchRecipientUserIds now works correctly
  const { getMatchRecipientUserIds } = require('./services/notificationService');
  const recipients = await getMatchRecipientUserIds('demo');
  console.log(`[Migration] Recipients for demo match: ${recipients.length} user(s)`, recipients);

  // Fix 4: Verify simulatorRunning is false (expected — server not running)
  const Match = require('./models/Match');
  const match = await Match.findOne({ matchId: 'demo' }, { simulatorRunning: 1, status: 1, sequenceCounter: 1 }).lean();
  console.log('[Migration] Match state:', match);

  await mongoose.disconnect();
  console.log('[Migration] Done');
}

run().catch((err) => {
  console.error('[Migration] FAILED:', err.message);
  process.exit(1);
});
