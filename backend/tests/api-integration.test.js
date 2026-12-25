const http = require('http');
const fs = require('fs');
const request = require('supertest');
const WebSocket = require('ws');
const { io: ioClient } = require('socket.io-client');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { connectDB, disconnectDB } = require('../config/db');
const { createApp } = require('../app');
const { initSockets, closeSockets } = require('../sockets');
const { ensureDefaultAdmin, ensureDemoMatch, simulateBall } = require('../services/matchEngine');
const { resetChatRateLimiter } = require('../middleware/rateLimit');
const { REFUSAL_MESSAGE } = require('../services/aiService');
const env = require('../config/env');

let mongoServer;
let server;
let baseUrl;
let wsBaseUrl;
let adminToken;
let fan1Token;
let fan2Token;
let fan3Token;

beforeAll(async () => {
  const candidates = [
    process.env.MONGOD_SYSTEM_BINARY,
    'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
    'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
  ].filter(Boolean);
  const systemBinary = candidates.find((p) => fs.existsSync(p));

  mongoServer = await MongoMemoryServer.create(
    systemBinary ? { binary: { systemBinary } } : undefined
  );
  await connectDB(mongoServer.getUri());
  await ensureDefaultAdmin();
  await ensureDemoMatch('demo');

  const app = createApp();
  server = http.createServer(app);
  initSockets(server);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
  wsBaseUrl = `ws://127.0.0.1:${addr.port}`;
}, 60000);

afterAll(async () => {
  await closeSockets();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Krikbuzz Live API & Real-Time Integration', () => {
  test('GET /api/health returns { status: "ok" }', async () => {
    const res = await request(baseUrl).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('Signup, login, duplicate signup rejection, and JWT auth', async () => {
    // Signup returns { user } only — no token issued until explicit login
    const s1 = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'fan1@example.com',
      password: 'password123',
      role: 'admin', // Must be ignored! Server always enforces 'fan'
    });
    expect(s1.status).toBe(201);
    expect(s1.body.token).toBeUndefined();
    expect(s1.body.user.role).toBe('fan');

    // Duplicate email rejected
    const dup = await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan One Again',
      email: 'fan1@example.com',
      password: 'password123',
    });
    expect(dup.status).toBe(409);

    // Additional fans for leaderboard tie tests (signup only)
    await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan Two',
      email: 'fan2@example.com',
      password: 'password123',
    });
    await request(baseUrl).post('/api/auth/signup').send({
      name: 'Fan Three',
      email: 'fan3@example.com',
      password: 'password123',
    });

    // Wrong password rejected
    const badLogin = await request(baseUrl).post('/api/auth/login').send({
      email: 'fan1@example.com',
      password: 'wrong',
    });
    expect(badLogin.status).toBe(401);

    // Fans must log in explicitly to receive a token
    const l1 = await request(baseUrl).post('/api/auth/login').send({
      email: 'fan1@example.com',
      password: 'password123',
    });
    expect(l1.status).toBe(200);
    expect(l1.body.token).toBeTruthy();
    fan1Token = l1.body.token;

    const l2 = await request(baseUrl).post('/api/auth/login').send({
      email: 'fan2@example.com',
      password: 'password123',
    });
    fan2Token = l2.body.token;

    const l3 = await request(baseUrl).post('/api/auth/login').send({
      email: 'fan3@example.com',
      password: 'password123',
    });
    fan3Token = l3.body.token;

    // Admin login
    const adminLogin = await request(baseUrl).post('/api/auth/login').send({
      email: env.adminEmail,
      password: env.adminPassword,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');
    adminToken = adminLogin.body.token;
  });

  test('Role permissions: simulate endpoint is strictly admin-only', async () => {
    const noAuth = await request(baseUrl).post('/api/matches/demo/simulate').send({});
    expect(noAuth.status).toBe(401);

    const fanRes = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({});
    expect(fanRes.status).toBe(403);
  });

  test('Prediction submission, duplicate prevention, locking, scoring & leaderboard ties', async () => {
    // Before over 1 starts, fan1 & fan2 predict '6-10', fan3 predicts '11+' for over 1
    const p1 = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(p1.status).toBe(201);

    // Duplicate prediction rejected
    const p1Dup = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(p1Dup.status).toBe(409);

    const p2 = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(p2.status).toBe(201);

    const p3 = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan3Token}`)
      .send({ innings: 1, over: 1, bucket: '11+' });
    expect(p3.status).toBe(201);

    // Simulate over 1 with exact total 8 runs (within 6-10) INCLUDING illegal wide & noball!
    // Wide (1, illegal) + No-ball (1, illegal) + 1 + 1 + 4 + 0 + 0 + 0 = 8 runs, 6 legal balls!
    await simulateBall('demo', { kind: 'wide' }, { skipAsyncAI: true });
    // Now over 1 has started — predictions for over 1 MUST be locked!
    const lockedRes = await request(baseUrl)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan3Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(lockedRes.status).toBe(409);

    await simulateBall('demo', { kind: 'noball', batRuns: 0 }, { skipAsyncAI: true });
    // After wide + noball, overs MUST still be 0.0!
    let matchRes = await request(baseUrl).get('/api/matches/demo');
    expect(matchRes.body.match.overs).toBe('0.0');
    expect(matchRes.body.match.currentScore.runs).toBe(2);

    await simulateBall('demo', { kind: '1' }, { skipAsyncAI: true }); // legal 1 -> 3 runs
    await simulateBall('demo', { kind: '1' }, { skipAsyncAI: true }); // legal 2 -> 4 runs
    await simulateBall('demo', { kind: 'four' }, { skipAsyncAI: true }); // legal 3 -> 8 runs
    await simulateBall('demo', { kind: 'dot' }, { skipAsyncAI: true }); // legal 4
    await simulateBall('demo', { kind: 'dot' }, { skipAsyncAI: true }); // legal 5
    await simulateBall('demo', { kind: 'wicket' }, { skipAsyncAI: true }); // legal 6 -> end of over 1!

    matchRes = await request(baseUrl).get('/api/matches/demo');
    expect(matchRes.body.match.overs).toBe('1.0');
    expect(matchRes.body.match.currentScore.runs).toBe(8);
    expect(matchRes.body.match.currentScore.wickets).toBe(1);
    expect(matchRes.body.match.sequenceCounter).toBe(8);

    // Check leaderboard: fan1 (10), fan2 (10) tied for #1, fan3 (3, adjacent) at #3!
    const lbRes = await request(baseUrl)
      .get('/api/matches/demo/leaderboard')
      .set('Authorization', `Bearer ${fan3Token}`);
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard).toHaveLength(3);
    expect(lbRes.body.leaderboard[0].rank).toBe(1);
    expect(lbRes.body.leaderboard[0].totalPoints).toBe(10);
    expect(lbRes.body.leaderboard[1].rank).toBe(1);
    expect(lbRes.body.leaderboard[1].totalPoints).toBe(10);
    expect(lbRes.body.leaderboard[2].rank).toBe(3);
    expect(lbRes.body.leaderboard[2].totalPoints).toBe(3);
    expect(lbRes.body.currentUser.rank).toBe(3);
  });

  test('Ball replay API returns strictly seq > since in ascending order', async () => {
    const res = await request(baseUrl).get('/api/matches/demo/balls?since=5');
    expect(res.status).toBe(200);
    expect(res.body.balls.map((b) => b.seq)).toEqual([6, 7, 8]);
  });

  test('Raw WebSocket /ws?matchId=demo&since=4 replays missed balls then streams live without duplicates', async () => {
    const received = [];
    const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=4`);

    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
    });

    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') {
        received.push(msg.seq);
      }
    });

    // Wait briefly for replay of 5,6,7,8
    await new Promise((r) => setTimeout(r, 250));
    expect(received).toEqual([5, 6, 7, 8]);

    // Trigger a live ball via admin API
    const simRes = await request(baseUrl)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'ball', count: 1, outcome: 'six' });
    expect(simRes.status).toBe(200);
    expect(simRes.body.balls[0].seq).toBe(9);

    await new Promise((r) => setTimeout(r, 250));
    expect(received).toEqual([5, 6, 7, 8, 9]);

    ws.close();
  });

  test('50 simultaneous WebSocket clients receive a live ball within 1 second', async () => {
    const clients = [];
    const receivedMap = new Map();

    const connectPromises = Array.from({ length: 50 }, (_, idx) => {
      const socket = ioClient(baseUrl, {
        path: '/socket.io',
        transports: ['websocket'],
        query: { matchId: 'demo' },
      });
      clients.push(socket);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Client ${idx} timed out`)), 5000);
        socket.on('connect', () => {
          clearTimeout(timer);
          resolve();
        });
        socket.on('ball', (evt) => {
          if (evt.seq === 10) {
            receivedMap.set(idx, Date.now());
          }
        });
      });
    });

    await Promise.all(connectPromises);
    const start = Date.now();
    await simulateBall('demo', { kind: '2' }, { skipAsyncAI: true });

    await new Promise((resolve, reject) => {
      const check = setInterval(() => {
        if (receivedMap.size === 50) {
          clearInterval(check);
          resolve();
        } else if (Date.now() - start > 1000) {
          clearInterval(check);
          reject(new Error(`Only ${receivedMap.size}/50 clients received seq 10 within 1s`));
        }
      }, 15);
    });

    const maxLatency = Math.max(...receivedMap.values()) - start;
    expect(receivedMap.size).toBe(50);
    expect(maxLatency).toBeLessThan(1000);

    clients.forEach((c) => c.disconnect());
  });

  test('Chat requires auth, enforces AI/rule moderation (422), and rate limits (5 / 10s -> 429)', async () => {
    resetChatRateLimiter();

    const unauth = await request(baseUrl).post('/api/matches/demo/chat').send({ text: 'Hello' });
    expect(unauth.status).toBe(401);

    // Abusive message -> 422
    const abusive = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ text: 'You are a fucking idiot' });
    expect(abusive.status).toBe(422);

    // 5 valid messages allowed, wait: abusive message counted toward rate limit window!
    // Use fan2Token for clean 5-allowed + 6th-429 test
    for (let i = 1; i <= 5; i += 1) {
      const okRes = await request(baseUrl)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fan2Token}`)
        .send({ text: `Great cricket shot #${i}!` });
      expect(okRes.status).toBe(201);
    }
    const sixth = await request(baseUrl)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ text: 'One too many!' });
    expect(sixth.status).toBe(429);
  });

  test('Ask the Match handles greetings, typos, all match questions, and refuses out-of-scope', async () => {
    const hiRes = await request(baseUrl).post('/api/matches/demo/ask').send({ question: 'Hi' });
    expect(hiRes.status).toBe(200);
    expect(hiRes.body.refused).toBe(false);
    expect(hiRes.body.answer).toMatch(/Welcome to Krikbuzz Live/i);

    const helloRes = await request(baseUrl).post('/api/matches/demo/ask').send({ question: 'Hello' });
    expect(helloRes.status).toBe(200);
    expect(helloRes.body.refused).toBe(false);
    expect(helloRes.body.answer).toMatch(/cricket match assistant/i);

    const playingRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is playing now?' });
    expect(playingRes.status).toBe(200);
    expect(playingRes.body.refused).toBe(false);
    expect(playingRes.body.answer).toContain('India vs Australia');

    const typoRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'who is palying now' });
    expect(typoRes.status).toBe(200);
    expect(typoRes.body.refused).toBe(false);
    expect(typoRes.body.answer).toContain('India vs Australia');

    const scoreRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current score?' });
    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.answer).toContain('16/1'); // 8 + 6 + 2 = 16 runs, 1 wicket!

    const battingRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is batting?' });
    expect(battingRes.status).toBe(200);
    expect(battingRes.body.refused).toBe(false);
    expect(battingRes.body.answer).toMatch(/on strike/i);

    const bowlingRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is bowling?' });
    expect(bowlingRes.status).toBe(200);
    expect(bowlingRes.body.refused).toBe(false);
    expect(bowlingRes.body.answer).toMatch(/currently bowling/i);

    const topRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is the top scorer?' });
    expect(topRes.status).toBe(200);
    expect(topRes.body.refused).toBe(false);
    expect(topRes.body.answer).toMatch(/runs/);

    const wicketsRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'How many wickets have fallen?' });
    expect(wicketsRes.status).toBe(200);
    expect(wicketsRes.body.refused).toBe(false);
    expect(wicketsRes.body.answer).toContain('1 wicket');

    const lastOverRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What happened in the last over?' });
    expect(lastOverRes.status).toBe(200);
    expect(lastOverRes.body.refused).toBe(false);
    expect(lastOverRes.body.answer).toMatch(/over 1/i);

    const rrRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current run rate?' });
    expect(rrRes.status).toBe(200);
    expect(rrRes.body.refused).toBe(false);
    expect(rrRes.body.answer).toMatch(/run rate/i);

    const lastBallRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What happened on the previous ball?' });
    expect(lastBallRes.status).toBe(200);
    expect(lastBallRes.body.refused).toBe(false);
    expect(lastBallRes.body.answer).toMatch(/Last ball/i);

    const lastWicketRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'What was the last wicket?' });
    expect(lastWicketRes.status).toBe(200);
    expect(lastWicketRes.body.refused).toBe(false);
    expect(lastWicketRes.body.answer).toMatch(/Last wicket/i);

    const sixesRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'How many sixes have been hit?' });
    expect(sixesRes.status).toBe(200);
    expect(sixesRes.body.refused).toBe(false);
    expect(sixesRes.body.answer).toContain('1 six');

    const refuseRes = await request(baseUrl)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who won the 1983 World Cup?' });
    expect(refuseRes.status).toBe(200);
    expect(refuseRes.body.answer).toBe(REFUSAL_MESSAGE);
    expect(refuseRes.body.refused).toBe(true);
  });

  test('Notifications: follow/unfollow, list, mark read, mark all read, clear, real-time delivery', async () => {
    // Requires auth
    const unauth = await request(baseUrl).get('/api/notifications');
    expect(unauth.status).toBe(401);

    // fan1 follows the demo match
    const followRes = await request(baseUrl)
      .post('/api/matches/demo/follow')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ follow: true });
    expect(followRes.status).toBe(200);
    expect(followRes.body.following).toBe(true);

    // Simulate a wicket ball — fan1 (follower) should receive a wicket notification
    await simulateBall('demo', { kind: 'wicket' }, { skipAsyncAI: true });

    // Allow async notification creation to complete
    await new Promise((r) => setTimeout(r, 300));

    // fan1 should have at least one wicket notification
    const listRes = await request(baseUrl)
      .get('/api/notifications?matchId=demo')
      .set('Authorization', `Bearer ${fan1Token}`);
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.notifications)).toBe(true);
    const wicketNotifs = listRes.body.notifications.filter((n) => n.type === 'wicket');
    expect(wicketNotifs.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    // Notifications are latest-first
    const dates = listRes.body.notifications.map((n) => new Date(n.createdAt).getTime());
    for (let i = 1; i < dates.length; i++) {
      expect(dates[i - 1]).toBeGreaterThanOrEqual(dates[i]);
    }

    // Mark a single notification as read
    const notifId = wicketNotifs[0].id || wicketNotifs[0]._id;
    const markRes = await request(baseUrl)
      .patch(`/api/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${fan1Token}`);
    expect(markRes.status).toBe(200);
    expect(markRes.body.notification.read).toBe(true);

    // Mark all as read
    const markAllRes = await request(baseUrl)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ matchId: 'demo' });
    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body.unreadCount).toBe(0);

    // Simulate a six — fan1 should get a 'six' notification via real-time Socket.IO
    const receivedNotifs = [];
    const notifSocket = ioClient(baseUrl, {
      path: '/socket.io',
      transports: ['websocket'],
      auth: { token: fan1Token },
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
      notifSocket.on('connect', () => { clearTimeout(timer); resolve(); });
    });
    notifSocket.emit('auth', { token: fan1Token });
    notifSocket.on('notification', (evt) => {
      if (evt?.notification) receivedNotifs.push(evt.notification);
    });

    await simulateBall('demo', { kind: 'six' }, { skipAsyncAI: true });
    await new Promise((r) => setTimeout(r, 500));

    const sixNotif = receivedNotifs.find((n) => n.type === 'six');
    expect(sixNotif).toBeDefined();
    expect(sixNotif.matchId).toBe('demo');
    expect(sixNotif.read).toBe(false);
    notifSocket.disconnect();

    // Clear all notifications
    const clearRes = await request(baseUrl)
      .delete('/api/notifications?matchId=demo')
      .set('Authorization', `Bearer ${fan1Token}`);
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.deleted).toBeGreaterThanOrEqual(1);

    // After clear, list should be empty for this match
    const emptyRes = await request(baseUrl)
      .get('/api/notifications?matchId=demo')
      .set('Authorization', `Bearer ${fan1Token}`);
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.notifications).toHaveLength(0);
    expect(emptyRes.body.unreadCount).toBe(0);

    // Unfollow
    const unfollowRes = await request(baseUrl)
      .post('/api/matches/demo/follow')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ follow: false });
    expect(unfollowRes.status).toBe(200);
    expect(unfollowRes.body.following).toBe(false);
  });
});
