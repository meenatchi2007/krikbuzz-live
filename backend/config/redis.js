const Redis = require('ioredis');
const env = require('./env');

let pubClient = null;
let subClient = null;
let redisReady = false;

async function initRedis() {
  if (!env.redisUrl) {
    return { enabled: false, pubClient: null, subClient: null };
  }

  try {
    pubClient = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      lazyConnect: true,
    });
    subClient = pubClient.duplicate();

    pubClient.on('error', (err) => {
      if (redisReady) console.warn('[Redis pub error]', err.message);
    });
    subClient.on('error', (err) => {
      if (redisReady) console.warn('[Redis sub error]', err.message);
    });

    await pubClient.connect();
    await subClient.connect();
    redisReady = true;
    console.log('[Redis] Connected for Pub/Sub scaling');
    return { enabled: true, pubClient, subClient };
  } catch (err) {
    console.warn('[Redis] Unavailable, falling back to single-instance mode:', err.message);
    await closeRedis();
    return { enabled: false, pubClient: null, subClient: null };
  }
}

async function closeRedis() {
  redisReady = false;
  const tasks = [];
  if (pubClient) {
    tasks.push(pubClient.quit().catch(() => pubClient.disconnect()));
    pubClient = null;
  }
  if (subClient) {
    tasks.push(subClient.quit().catch(() => subClient.disconnect()));
    subClient = null;
  }
  await Promise.all(tasks);
}

function getRedisClients() {
  return { enabled: redisReady, pubClient, subClient };
}

module.exports = { initRedis, closeRedis, getRedisClients };
