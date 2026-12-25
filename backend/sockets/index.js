const { Server } = require('socket.io');
const { WebSocketServer, WebSocket } = require('ws');
const { createAdapter } = require('@socket.io/redis-adapter');
const jwt = require('jsonwebtoken');
const Ball = require('../models/Ball');
const env = require('../config/env');
const { getRedisClients } = require('../config/redis');
const { internalBus, attachRedisPublisher, REDIS_CHANNEL } = require('./eventBus');

let ioInstance = null;
let rawWss = null;
let busListenerAttached = false;

// Track raw WebSocket clients per match room with race-safe syncing state
// clientState: { ws, matchId, syncing, lastSentSeq, buffer: [] }
const rawRooms = new Map();

function addRawClient(matchId, state) {
  if (!rawRooms.has(matchId)) {
    rawRooms.set(matchId, new Set());
  }
  rawRooms.get(matchId).add(state);
}

function removeRawClient(matchId, state) {
  const room = rawRooms.get(matchId);
  if (room) {
    room.delete(state);
    if (room.size === 0) rawRooms.delete(matchId);
  }
}

function sendSafeJson(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(data));
    } catch (_err) {
      // ignore send errors on closing sockets
    }
  }
}

function deliverToRawClient(state, eventName, payload) {
  const seq = eventName === 'ball' ? Number(payload.seq) : null;

  if (state.syncing) {
    state.buffer.push({ eventName, payload, seq });
    return;
  }

  if (eventName === 'ball' && seq !== null) {
    if (seq <= state.lastSentSeq) return; // Prevent duplicate deliveries
    state.lastSentSeq = seq;
  }

  sendSafeJson(state.ws, payload);
}

async function performRaceSafeReplay(matchId, sinceSeq, sendFn, clientState) {
  // 1. Query MongoDB while live events are buffered in clientState.buffer
  const safeSince = Number.isFinite(sinceSeq) && sinceSeq >= 0 ? Math.floor(sinceSeq) : 0;
  clientState.lastSentSeq = safeSince;

  const missedBalls = await Ball.find({ matchId, seq: { $gt: safeSince } })
    .sort({ seq: 1 })
    .lean();

  // 2. Deliver every missed ball strictly in ascending sequence order
  for (const ball of missedBalls) {
    if (ball.seq > clientState.lastSentSeq) {
      clientState.lastSentSeq = ball.seq;
      sendFn('ball', {
        type: 'ball',
        seq: ball.seq,
        matchId,
        ball,
        replayed: true,
      });
    }
  }

  // 3. Drain any live events buffered during the DB query, deduplicating by seq
  while (clientState.buffer.length > 0) {
    const queued = clientState.buffer.shift();
    if (queued.eventName === 'ball') {
      const qSeq = Number(queued.seq ?? queued.payload?.seq);
      if (qSeq > clientState.lastSentSeq) {
        clientState.lastSentSeq = qSeq;
        sendFn('ball', queued.payload);
      }
    } else {
      sendFn(queued.eventName, queued.payload);
    }
  }

  // 4. Switch to direct live streaming
  clientState.syncing = false;
}

function attachBusListener() {
  if (busListenerAttached) return;
  busListenerAttached = true;

  internalBus.on('user_event', ({ userId, eventName, payload }) => {
    if (ioInstance && userId) {
      ioInstance.to(`user:${userId}`).emit(eventName, payload);
    }
  });

  internalBus.on('match_event', ({ matchId, eventName, payload }) => {
    // 1. Broadcast to Socket.IO clients in the match room (race-safe per socket)
    if (ioInstance) {
      const room = ioInstance.sockets.adapter.rooms.get(`match:${matchId}`);
      if (room) {
        for (const socketId of room) {
          const sock = ioInstance.sockets.sockets.get(socketId);
          if (!sock) continue;
          const st = sock.data.syncState;
          if (!st) {
            sock.emit(eventName, payload);
            continue;
          }
          if (st.syncing) {
            st.buffer.push({ eventName, payload, seq: eventName === 'ball' ? Number(payload.seq) : null });
          } else {
            if (eventName === 'ball') {
              const seq = Number(payload.seq);
              if (seq <= st.lastSentSeq) continue;
              st.lastSentSeq = seq;
            }
            sock.emit(eventName, payload);
          }
        }
      }
    }

    // 2. Broadcast to raw WebSocket (/ws) clients in the match room
    const rawSet = rawRooms.get(matchId);
    if (rawSet) {
      for (const state of rawSet) {
        deliverToRawClient(state, eventName, payload);
      }
    }
  });
}

function initSockets(httpServer) {
  ioInstance = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) return cb(null, true);
        return cb(null, true); // Allow dev local origins smoothly
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Wire Redis Pub/Sub adapter if Redis is connected
  const { enabled, pubClient, subClient } = getRedisClients();
  if (enabled && pubClient && subClient) {
    try {
      ioInstance.adapter(createAdapter(pubClient, subClient));
      attachRedisPublisher(pubClient);
      subClient.subscribe(REDIS_CHANNEL, (err) => {
        if (err) console.warn('[Redis] subscribe error:', err.message);
      });
      subClient.on('message', (channel, message) => {
        if (channel !== REDIS_CHANNEL) return;
        try {
          const envelope = JSON.parse(message);
          if (envelope.scope === 'user') {
            internalBus.emit('user_event', envelope);
          } else {
            internalBus.emit('match_event', envelope);
          }
        } catch (_err) {
          // ignore malformed message
        }
      });
      console.log('[Sockets] Redis Pub/Sub adapter enabled');
    } catch (err) {
      console.warn('[Sockets] Redis adapter init failed:', err.message);
    }
  }

  attachBusListener();

  // Socket.IO connection handler with race-safe replay & authenticated personal user rooms
  ioInstance.on('connection', (socket) => {
    const queryMatchId = String(socket.handshake.query.matchId || '').trim();
    const querySince = Number(socket.handshake.query.since);

    const authenticateSocket = (token) => {
      if (!token || typeof token !== 'string') return;
      try {
        const payload = jwt.verify(token, env.jwtSecret);
        if (payload?.sub) {
          const uid = String(payload.sub);
          if (socket.data.userId && socket.data.userId !== uid) {
            socket.leave(`user:${socket.data.userId}`);
          }
          socket.data.userId = uid;
          socket.join(`user:${uid}`);
        }
      } catch (_err) {
        // Ignore invalid/expired token on optional socket auth
      }
    };

    const initialToken =
      socket.handshake.auth?.token ||
      (typeof socket.handshake.headers?.authorization === 'string' &&
      socket.handshake.headers.authorization.startsWith('Bearer ')
        ? socket.handshake.headers.authorization.slice(7).trim()
        : null);
    if (initialToken) authenticateSocket(initialToken);

    socket.on('auth', (payload = {}) => {
      if (payload?.token) {
        authenticateSocket(payload.token);
      } else if (socket.data.userId) {
        socket.leave(`user:${socket.data.userId}`);
        socket.data.userId = null;
      }
    });

    const joinAndSync = async (matchId, since) => {
      if (!matchId) return;
      // Leave previous match rooms cleanly
      for (const r of socket.rooms) {
        if (r.startsWith('match:') && r !== `match:${matchId}`) {
          socket.leave(r);
        }
      }

      const state = {
        syncing: true,
        lastSentSeq: Number.isFinite(since) && since >= 0 ? Math.floor(since) : 0,
        buffer: [],
      };
      socket.data.syncState = state;
      socket.data.matchId = matchId;
      socket.join(`match:${matchId}`);

      if (Number.isFinite(since) && since >= 0) {
        try {
          await performRaceSafeReplay(
            matchId,
            since,
            (evt, data) => socket.emit(evt, data),
            state
          );
          socket.emit('synced', { type: 'synced', matchId, lastSeq: state.lastSentSeq });
        } catch (err) {
          state.syncing = false;
          socket.emit('error', { message: 'Failed to replay missed balls.' });
        }
      } else {
        state.syncing = false;
      }
    };

    if (queryMatchId) {
      joinAndSync(queryMatchId, Number.isFinite(querySince) ? querySince : NaN);
    }

    socket.on('subscribe', (payload = {}) => {
      const mId = String(payload.matchId || env.demoMatchId).trim();
      const since = Number(payload.since);
      joinAndSync(mId, Number.isFinite(since) ? since : NaN);
    });

    socket.on('replay', (payload = {}) => {
      const mId = String(payload.matchId || socket.data.matchId || env.demoMatchId).trim();
      const since = Number(payload.since ?? 0);
      joinAndSync(mId, since);
    });

    socket.on('disconnect', () => {
      socket.data.syncState = null;
    });
  });

  // Raw WebSocket server mounted at /ws (supports ws://host/ws?matchId=demo&since=15)
  rawWss = new WebSocketServer({ noServer: true });

  rawWss.on('connection', async (ws, req) => {
    const parsedUrl = new URL(req.url || '/ws', 'http://localhost');
    const matchId = String(parsedUrl.searchParams.get('matchId') || env.demoMatchId).trim();
    const sinceParam = parsedUrl.searchParams.get('since');
    const since = sinceParam !== null ? Number(sinceParam) : NaN;

    const state = {
      ws,
      matchId,
      syncing: true,
      lastSentSeq: Number.isFinite(since) && since >= 0 ? Math.floor(since) : 0,
      buffer: [],
    };

    addRawClient(matchId, state);

    ws.on('close', () => {
      removeRawClient(matchId, state);
    });
    ws.on('error', () => {
      removeRawClient(matchId, state);
    });

    try {
      if (Number.isFinite(since) && since >= 0) {
        await performRaceSafeReplay(
          matchId,
          since,
          (_evt, data) => sendSafeJson(ws, data),
          state
        );
      } else {
        state.syncing = false;
      }
      sendSafeJson(ws, { type: 'connected', matchId, lastSeq: state.lastSentSeq });
    } catch (_err) {
      state.syncing = false;
      sendSafeJson(ws, { type: 'error', message: 'Failed to replay missed balls.' });
    }
  });

  // Route HTTP upgrade requests:
  //  - /ws without EIO param  -> raw WebSocketServer (/ws?matchId=demo&since=15)
  //  - /ws with EIO param     -> Socket.IO Engine.IO (supports Socket.IO clients passing path: '/ws')
  //  - /socket.io             -> handled natively by Socket.IO
  httpServer.on('upgrade', (req, socket, head) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    if (parsedUrl.pathname === '/ws') {
      if (parsedUrl.searchParams.has('EIO')) {
        ioInstance.engine.handleUpgrade(req, socket, head);
      } else {
        rawWss.handleUpgrade(req, socket, head, (ws) => {
          rawWss.emit('connection', ws, req);
        });
      }
    }
  });

  return { io: ioInstance, rawWss };
}

function getSocketStats() {
  const ioCount = ioInstance ? ioInstance.engine.clientsCount : 0;
  let rawCount = 0;
  for (const room of rawRooms.values()) {
    rawCount += room.size;
  }
  return { socketIoClients: ioCount, rawWsClients: rawCount, totalClients: ioCount + rawCount };
}

async function closeSockets() {
  if (rawWss) {
    for (const client of rawWss.clients) {
      try {
        client.terminate();
      } catch (_err) {
        // ignore
      }
    }
    rawWss.close();
    rawWss = null;
  }
  rawRooms.clear();
  if (ioInstance) {
    await new Promise((resolve) => ioInstance.close(() => resolve()));
    ioInstance = null;
  }
  busListenerAttached = false;
}

module.exports = { initSockets, getSocketStats, closeSockets };
