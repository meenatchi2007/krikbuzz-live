const EventEmitter = require('events');

// Central internal event emitter bridged to Socket.IO, raw WebSocket (/ws), and Redis Pub/Sub
const internalBus = new EventEmitter();
internalBus.setMaxListeners(1000);

let redisPublisher = null;
const REDIS_CHANNEL = 'krikbuzz:events';

function attachRedisPublisher(pubClient) {
  redisPublisher = pubClient;
}

function emitToMatch(matchId, eventName, payload) {
  const envelope = {
    scope: 'match',
    matchId,
    eventName,
    payload: { ...payload, type: payload.type || eventName, matchId },
    ts: Date.now(),
    origin: process.pid,
  };

  if (redisPublisher) {
    redisPublisher.publish(REDIS_CHANNEL, JSON.stringify(envelope)).catch(() => {
      internalBus.emit('match_event', envelope);
    });
  } else {
    internalBus.emit('match_event', envelope);
  }
}

function emitToUser(userId, eventName, payload) {
  const envelope = {
    scope: 'user',
    userId: String(userId),
    eventName,
    payload: { ...payload, type: payload.type || eventName },
    ts: Date.now(),
    origin: process.pid,
  };

  if (redisPublisher) {
    redisPublisher.publish(REDIS_CHANNEL, JSON.stringify(envelope)).catch(() => {
      internalBus.emit('user_event', envelope);
    });
  } else {
    internalBus.emit('user_event', envelope);
  }
}

module.exports = { internalBus, attachRedisPublisher, emitToMatch, emitToUser, REDIS_CHANNEL };
