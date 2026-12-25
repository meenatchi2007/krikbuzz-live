# Krikbuzz Live – Real-Time Cricket Match Centre with AI

Krikbuzz Live is a full-stack real-time cricket match centre featuring live scoreboards, monotonically sequenced ball-by-ball commentary, race-safe WebSocket reconnection replay, an automatic continuous ball simulator, next-over predictions with live tie-consistent leaderboards, AI-moderated fan chat, grounded AI cricket Q&A with voice support, AI innings summaries, wicket push notifications, and PWA offline scorecard caching.

---

## Features

- **Live Cricket Scoreboard**: Accurate run/wicket/over tracking (only legal balls advance overs; wides, no-balls, byes, leg-byes, extras, and run rates handled properly).
- **Ball-by-Ball Commentary**: Real-time delivery feed with visual indicators (Dot, 1, 2, 3, 4, 6, W, WD, NB) and asynchronous non-blocking AI commentary (Gemini API with graceful fallback).
- **Real-Time WebSocket System & Replay**:
  - Socket.IO (`/socket.io` and `/ws` with Engine.IO) **and** raw WebSocket (`/ws?matchId=demo&since=15`) support.
  - Race-safe replay buffer ensures disconnected users receive every missed delivery strictly in ascending `seq` order with zero duplicates or dropped balls.
  - Optional Redis Pub/Sub adapter for multi-instance horizontal scaling.
- **Automatic Demo Match Simulator**: Continuously runs match ID `demo` every 3 seconds with singleton duplicate-process protection, realistic outcomes, strike/bowler rotation, innings transitions, and monotonically increasing `seq`.
- **Over Predictions & Live Leaderboard**:
  - Predict next over total runs (`0-5`, `6-10`, `11+`).
  - One prediction per fan per innings per over; locks immediately when the over begins.
  - Scoring: **10 pts** exact, **3 pts** adjacent, **0 pts** miss.
  - Live top 10 leaderboard sorted by points with standard competition tie ranking (`1, 1, 3`) and current user rank highlight.
- **Real-Time Fan Chat**: Authenticated only, stored in MongoDB, rate-limited (**5 messages / user / 10 seconds** → HTTP `429`), HTML sanitized, and moderated by AI + safety rules (abusive content rejected with HTTP `422`).
- **Ask the Match (AI Cricket Assistant)**: Grounded strictly in verified MongoDB match statistics. Refuses unanswerable/external questions (`"I don't have enough information in the current match data to answer that question."`). Supports Voice Input & Text-to-Speech read-aloud.
- **AI Innings Summaries**: Generated at the end of each innings with exactly **3 highlights** (Best Batting Performance, Best Bowling Performance, Most Important Turning Point).
- **Auth & Roles**: JWT Bearer authentication, `bcryptjs` hashing, backend-enforced `fan` and `admin` roles.
- **Bonus Features**: PWA manifest + service worker offline scorecard cache + online/offline status banner, browser/Web Push wicket alerts, and Voice Ask the Match.

---

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS v4, React Router DOM, Axios, Socket.IO Client, Lucide React
- **Backend**: Node.js, Express, MongoDB, Mongoose, Socket.IO, `ws`, JWT, `bcryptjs`, Helmet, Express Rate Limit
- **AI**: Google Gemini API (`@google/generative-ai`) with strict timeout & fallback handling
- **Scaling & Extras**: Redis Pub/Sub (`ioredis` + `@socket.io/redis-adapter`), Web Push (`web-push`), PWA Service Worker

---

## Folder Structure

```text
krikbuzz-live/
├── backend/
│   ├── config/          # env, db, redis
│   ├── controllers/     # auth, match, prediction, chat, ai, admin
│   ├── middleware/      # auth, rateLimit, errorHandler
│   ├── models/          # User, Match, Ball, Prediction, ChatMessage, InningsSummary, PushSubscription
│   ├── routes/          # authRoutes, matchRoutes, adminRoutes
│   ├── services/        # matchEngine, aiService, leaderboardService, pushService
│   ├── simulator/       # ballSimulator (singleton guard)
│   ├── sockets/         # eventBus, Socket.IO + raw /ws server with race-safe replay
│   ├── tests/           # cricket unit tests + full API/WS integration tests
│   ├── utils/           # cricket calculations & helpers
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/          # manifest.json, sw.js, icon.svg
│   ├── src/
│   │   ├── components/  # LiveScoreboard, BallByBallFeed, PredictionPanel, LeaderboardPanel, FanChatPanel, AskMatchPanel, ScorecardPanel, ProtectedRoute
│   │   ├── context/     # AuthContext
│   │   ├── hooks/       # useOnlineStatus
│   │   ├── layouts/     # MainLayout
│   │   ├── pages/       # Landing, Signup, Login, Dashboard, MatchCentre, Leaderboard, Profile, AdminDashboard
│   │   ├── services/    # api.js, socket.js
│   │   ├── utils/       # format, offlineCache, notifications
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

---

## Installation & Setup

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://localhost:4173

MONGODB_URI=mongodb://127.0.0.1:27017/krikbuzz-live

JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d

# Seeded admin account created automatically if absent
ADMIN_NAME=Match Admin
ADMIN_EMAIL=admin@krikbuzz.live
ADMIN_PASSWORD=Admin@12345

# Continuous demo simulator
SIMULATOR_AUTO_START=true
SIMULATOR_INTERVAL_MS=3000
DEMO_MATCH_ID=demo

# Optional Google Gemini API
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
AI_TIMEOUT_MS=6000

# Optional Redis Pub/Sub (for horizontal scaling)
REDIS_URL=

# Optional Web Push VAPID keys
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@krikbuzz.live
```

> **Note**: When `GEMINI_API_KEY` is omitted, Krikbuzz Live gracefully uses deterministic match-data responses, safety rule moderation, and structured fallback commentary without breaking any live functionality.

### 3. MongoDB Setup

- **Local**: Start MongoDB (`mongod` or Windows MongoDB Service) listening on `127.0.0.1:27017`.
- **Cloud**: Create a MongoDB Atlas cluster and paste the connection string into `MONGODB_URI`.

### 4. Gemini API Setup

1. Generate an API key in Google AI Studio.
2. Set `GEMINI_API_KEY=<your-key>` in `backend/.env`.
3. Restart the backend.

### 5. Run the Application

Backend:
```bash
cd backend
npm start        # or npm run dev
```

Frontend:
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` (Match Centre: `http://localhost:5173/match/demo`).

Default seeded Admin login:
- Email: `admin@krikbuzz.live`
- Password: `Admin@12345`

---

## API Documentation

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | Public | Creates a `fan` user, returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Authenticates user, returns `{ token, user }` |
| `GET` | `/api/auth/me` | Bearer | Returns profile & prediction statistics |
| `GET` | `/api/matches` | Public | Lists all matches |
| `GET` | `/api/matches/:id` | Public | Match details, scorecard, innings summaries |
| `GET` | `/api/matches/:id/balls?since=0` | Public | Returns `{ balls: [...] }` with `seq > since` |
| `GET` | `/api/matches/:id/summaries` | Public | Returns AI innings summaries |
| `GET` | `/api/matches/:id/leaderboard` | Optional | Top 10 leaderboard + `currentUser` rank |
| `POST` | `/api/matches/:id/predictions` | Bearer | Submit `{ innings, over, bucket }` |
| `GET` | `/api/matches/:id/predictions/me` | Bearer | User's predictions & history |
| `GET` | `/api/matches/:id/chat` | Bearer | Latest approved fan chat messages |
| `POST` | `/api/matches/:id/chat` | Bearer | Send `{ text }` (5/10s limit, AI moderated → `422`) |
| `POST` | `/api/matches/:id/ask` | Public | Grounded Q&A `{ question }` → `{ answer }` |
| `POST` | `/api/matches/:id/simulate` | Admin | Trigger ball (`{ action: 'ball', count, outcome }`) or `start`/`stop` simulator |
| `GET` | `/api/admin/overview` | Admin | Stats, simulator status, connected WS counts |

### WebSocket Endpoints

- **Raw WebSocket**: `ws://localhost:5000/ws?matchId=demo&since=15`
  - Replays all deliveries with `seq > 15` in strict ascending order, then streams live JSON events (`{ "type": "ball", "seq": 16, "ball": { ... } }`).
- **Socket.IO**: `http://localhost:5000` (`path: '/socket.io'` or `path: '/ws'`, `query: { matchId: 'demo', since: 15 }`)
  - Events: `ball`, `commentary`, `match_update`, `over_complete`, `leaderboard`, `summary`, `chat`.

---

## Testing

Run the Jest unit + full HTTP/MongoDB/WebSocket integration test suite (uses `mongodb-memory-server`, no external DB required):

```bash
cd backend
npm test
```

Tests cover signup/login/JWT, admin vs fan authorization, legal vs illegal delivery scoring, monotonic `seq`, HTTP replay, raw `/ws` reconnect replay, 50 simultaneous WebSocket clients receiving a delivery within 1 second, prediction locking/duplication/scoring (10/3/0), leaderboard ties, chat rate limiting (429), moderation (422), Ask the Match grounding & refusal, and 3-highlight innings summaries.

---

## Real-Time Reconnect Architecture

1. Every delivery atomically increments `Match.sequenceCounter` via `findOneAndUpdate($inc)` and is persisted in MongoDB with a unique `{ matchId: 1, seq: 1 }` index **before** broadcasting.
2. When a client connects or reconnects with `since=15`:
   - The server immediately marks the client state as `syncing = true` and buffers any live events emitted during the replay query.
   - It queries MongoDB for `{ matchId, seq: { $gt: 15 } }` sorted ascending by `seq` and sends them in exact order while updating `lastSentSeq`.
   - Next, it drains the live buffer, emitting only events with `seq > lastSentSeq`.
   - Finally, it transitions to `syncing = false` for direct streaming, continuing to deduplicate by `seq > lastSentSeq`.
3. Result: **zero missed deliveries and zero duplicates** even during concurrent writes or network flaps.

---

## AI Hallucination Prevention

- **MongoDB as Single Source of Truth**: `buildMatchFacts()` aggregates authoritative live stats (scores, wickets, overs, run rates, top scorer, top bowler, last over balls, boundary counts) directly from persisted `Match` and `Ball` collections.
- **Deterministic First-Pass Answering**: Core factual questions (score, top scorer, wickets, run rate, overs, last over, boundaries, player lookup) are answered straight from computed MongoDB facts.
- **Strict Grounding Prompt & Refusal**: Open-ended questions passed to Gemini include *only* the verified JSON facts and explicit instructions to return `"I don't have enough information in the current match data to answer that question."` if the data is absent.
- **Non-Blocking Commentary**: Ball deliveries are broadcast immediately using deterministic commentary, then enriched asynchronously when Gemini responds so AI latency or outages never delay the live feed.

---

## Scaling Architecture for 100,000 Concurrent Fans

*(Note: The current build has been tested for 50 simultaneous WebSocket clients on a single machine; it has **not** been load-tested to 100,000 concurrent connections. Below is the target production architecture for 100k concurrent fans.)*

1. **Layer 7 Load Balancer & TLS Termination**: AWS ALB / NGINX / Cloudflare distributing WebSocket and HTTP traffic across stateless backend pods using sticky sessions (or pure WebSocket transport to skip HTTP polling stickiness).
2. **Horizontal Backend Cluster**: Run 10–20 Node.js instances (e.g., Kubernetes Deployment / ECS) behind an autoscaler; each handles ~5,000–10,000 idle WebSocket fan connections.
3. **Redis Pub/Sub Backplane**: Enable `REDIS_URL` so `@socket.io/redis-adapter` and the raw `/ws` event bus broadcast each simulated delivery across *all* instances in milliseconds. Run the ball simulator as a **dedicated single leader worker** (distributed Redis lock) instead of inside every web replica.
4. **MongoDB Optimization**: Compound indexes (`{ matchId: 1, seq: 1 }`, `{ matchId: 1, cycle: 1, innings: 1, over: 1 }`, `{ matchId: 1, timestamp: -1 }`), read replicas / secondary reads for replay APIs, and Redis caching for hot `GET /api/matches/:id` and leaderboard responses.
5. **CDN & Edge Caching**: Serve the Vite React static bundle, PWA assets, and short-TTL cached public match snapshots via CloudFront/Cloudflare.
6. **Connection Management**: Heartbeat timeouts, backpressure dropping of slow consumers with seq-based replay catch-up, and per-instance OS `ulimit` / TCP tuning.

---

## Deployment

- **Backend**: Deploy `backend/` to Render, Railway, Fly.io, AWS ECS, or a VPS running Node 20+. Configure all `.env` variables, MongoDB Atlas URI, and optional Redis URL.
- **Frontend**: Run `npm run build` in `frontend/` and deploy `dist/` to Vercel, Netlify, or Cloudflare Pages with `VITE_API_URL` and `VITE_SOCKET_URL` pointing to the deployed backend URL.
