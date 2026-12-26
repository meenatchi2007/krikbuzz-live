 Krikbuzz Live – Real-Time Cricket Match Centre with AI

Krikbuzz Live is a full-stack, real-time cricket match centre built using the MERN stack. It provides live cricket scores, ball-by-ball commentary, match predictions, dynamic leaderboards, real-time fan chat, AI-powered cricket assistance, push notifications, and offline scorecard support.

The platform combines real-time communication, AI integration, secure authentication, and interactive cricket features to deliver an engaging experience for cricket fans.

 Key Features

1. Live Cricket Scoreboard
- Real-time runs, wickets, and overs tracking.
- Accurate cricket scoring calculations.
- Only legal deliveries advance the over.
- Handles wides, no-balls, byes, leg-byes, and extras.
- Calculates run rates and innings statistics.

2. Ball-by-Ball Commentary
- Live delivery updates.
- Visual indicators for Dot, 1, 2, 3, 4, 6, W, WD, and NB.
- Asynchronous AI-generated commentary using Google Gemini.
- Deterministic fallback commentary when AI is unavailable.
- AI processing does not block live score updates.

 3. Real-Time WebSocket System
- Socket.IO support.
- Raw WebSocket support.
- Reconnection replay using monotonically increasing sequence numbers.
- Replays missed deliveries after reconnection.
- Maintains ascending delivery order.
- Prevents duplicate and missed events during replay and live streaming.
- Optional Redis Pub/Sub support for horizontal scaling.

 4. Automatic Demo Match Simulator
- Automatically generates cricket deliveries.
- Default simulation interval: 3 seconds.
- Realistic delivery outcomes.
- Strike and bowler rotation.
- Innings transitions.
- Monotonically increasing sequence numbers.
- Singleton protection against duplicate simulator processes.

5. Match Predictions
Fans can predict the total runs scored in the next over.

Prediction categories:
- 0–5 runs
- 6–10 runs
- 11+ runs

Scoring system:

 Prediction Result - Points 
 Exact prediction - 10 
 Adjacent prediction - 3 
 Incorrect prediction - 0 

Additional functionality:
- One prediction per fan per innings per over.
- Predictions lock when the over begins.
- Prediction results are stored in MongoDB.

6. Live Leaderboard
- Displays the top 10 players.
- Updates based on prediction points.
- Supports standard competition ranking.
- Handles tied rankings correctly (1, 1, 3).
- Highlights the current user's rank.

 7. Real-Time Fan Chat
- Authenticated users can participate in match discussions.
- Messages are stored in MongoDB.
- Rate limiting: 5 messages per user per 10 seconds.
- HTML sanitization.
- AI-assisted content moderation and safety rules.
- Rejects abusive content with HTTP 422.
- Rejects excessive requests with HTTP 429.

 8. Ask the Match – AI Cricket Assistant
- Answers questions about the current match.
- Uses verified MongoDB match statistics.
- Provides score, wickets, run rate, top scorer, top bowler, and other available match information.
- Uses grounded AI responses.
- Refuses questions that cannot be answered using available match data.
- Supports voice input and text-to-speech read-aloud.

 9. AI Innings Summaries
Generates exactly three highlights at the end of each innings:

1. Best Batting Performance
2. Best Bowling Performance
3. Most Important Turning Point

 10. Authentication and Authorization
- User signup and login.
- JWT Bearer authentication.
- Password hashing using bcryptjs.
- Fan and admin roles.
- Backend-enforced authorization.
- Protected frontend routes.

11. Push Notifications
- Wicket notifications.
- Browser notifications.
- Web Push support.
- Match-related alerts.

 12. Progressive Web App (PWA)
- PWA manifest.
- Service worker.
- Offline scorecard caching.
- Online/offline status indicator.
- Cached scorecard availability when offline.

Tech Stack

 Category  - Technologies 
 Frontend - React 18, Vite 
 Styling - Tailwind CSS v4 
 Routing - React Router DOM 
 HTTP Client - Axios 
 Backend - Node.js, Express.js 
 Database - MongoDB, Mongoose 
 Authentication - JWT, bcryptjs
 Real-Time Communication - Socket.IO, WebSocket 
 AI Integration - Google Gemini API 
 Rate Limiting- Express Rate Limit 
 Security - Helmet 
 Scaling - Redis, ioredis 
 Notifications - Web Push 
 PWA - Service Worker, Web App Manifest 
 Testing - Jest, Supertest, mongodb-memory-server, socket.io-client 

 Project Structure

 Project Structure
text
krikbuzz-live/
│
├── backend/
│   │
│   ├── config/
│   │   ├── env.js
│   │   ├── db.js
│   │   └── redis.js
│   │
│   ├── controllers/
│   │
│   ├── middleware/
│   │
│   ├── models/
│   │
│   ├── routes/
│   │
│   ├── services/
│   │
│   ├── simulator/
│   │
│   ├── sockets/
│   │
│   ├── tests/
│   │
│   ├── utils/
│   │
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   │
│   ├── public/
│   │   ├── manifest.json
│   │   ├── sw.js
│   │   └── icon.svg
│   │
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   │
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   │
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── README.md
├── .gitignore
└── .env.example

Install the following before running the project:

- Node.js 20 or later
- npm
- MongoDB local installation or MongoDB Atlas account
- Git

 1. Clone the Repository

bash
git clone https://github.com/meenatchi2007/krikbuzz-live.git

cd krikbuzz-live

2. Install Backend Dependencies

bash
cd backend
npm install

3. Install Frontend Dependencies

Open another terminal:

bash
cd frontend
npm install

4. Configure Environment Variables

Create backend/.env using backend/.env.example as a template.

Example:

env
Server
PORT=5000
NODE_ENV=development

CLIENT_URL=https://krikbuzz-live-2.vercel.app
CORS_ORIGINS=https://krikbuzz-live-2.vercel.app

MongoDB
MONGODB_URI=mongodb:mongodb+srv://krikbuzz_user:1CvrZw69OEwt2t9R@cluster0.7fibn2e.mongodb.net/krikbuzz-live

Authentication
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d

 Admin Configuration
ADMIN_NAME=Match Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=Admin@12345

Simulator
SIMULATOR_AUTO_START=true
SIMULATOR_INTERVAL_MS=3000
DEMO_MATCH_ID=demo

 Google Gemini AI
AI_PROVIDER=gemini
GEMINI_MODEL=gemini-2.0-flash
AI_TIMEOUT_MS=6000

Optional Web Push
VAPID_SUBJECT=mailto:admin@example.com

Important:
- Never commit .env files to GitHub.
- Use strong production passwords and JWT secrets.
- Configure production environment variables directly in your hosting platform.
- URL-encode special characters in MongoDB connection strings.

 5. MongoDB Configuration
  Local MongoDB:

Start your local MongoDB service and use:
env
MONGODB_URI=mongodb://127.0.0.1:27017/krikbuzz-live

MongoDB Atlas:

Create a MongoDB Atlas cluster and configure its connection string:
env
mongodb+srv://krikbuzz_user:1CvrZw69OEwt2t9R@cluster0.7fibn2e.mongodb.net/krikbuzz-live

Replace the placeholders with your actual database credentials.

 6. Google Gemini API Configuration

To enable Gemini-powered features:

1. Visit Google AI Studio.
2. Generate an API key.
3. Add it to your backend environment variables.

env
GEMINI_API_KEY=your-gemini-api-key
If the Gemini API key is unavailable, the application is designed to use deterministic fallback responses and commentary where supported.
7. Run the Backend

bash
cd backend
npm start

For development:
bash
npm run dev
 8. Run the Frontend

bash
cd frontend
npm run dev

Open:

text
http://localhost:5173

Demo Match Centre:
text
http://localhost:5173/match/demo

 API Documentation
 Health Check

 Method - Endpoint - Authentication - Description 
 GET - /api/health - Public - Backend health status 

API Documentation
1. Authentication
POST /api/auth/signup
- Authentication: Public
- Description: Register a new fan account.
- Creates a new user account.
POST /api/auth/login

- Authentication: Public
- Description: Authenticate a user.
- Returns a JWT token after successful login.

GET /api/auth/me

- Authentication: Bearer Token
- Description: Get the current user's profile and statistics.

### 2. Matches

GET /api/matches

- Authentication: Public
- Description: Get a list of all matches.

GET /api/matches/:id

- Authentication: Public
- Description: Get match details and scorecard.

GET /api/matches/:id/balls?since=0

- Authentication: Public
- Description: Get deliveries after a specified sequence number.

GET /api/matches/:id/summaries

- Authentication: Public
- Description: Get innings summaries.

GET /api/matches/:id/leaderboard

- Authentication: Optional
- Description: Get the leaderboard and current user's rank.

 3. Predictions

POST /api/matches/:id/predictions

- Authentication: Bearer Token
- Description: Submit a prediction for an upcoming over.

Example request:
json
{
  "innings": 1,
  "over": 5,
  "bucket": "6-10"
}

GET /api/matches/:id/predictions/me

- Authentication: Bearer Token
- Description: Get the current user's prediction history.

 4. Chat

GET /api/matches/:id/chat

- Authentication: Bearer Token
- Description: Get approved chat messages.

POST /api/matches/:id/chat

- Authentication: Bearer Token
- Description: Send a chat message.

Example request:

json
{
  "text": "What a great over!"
}

 5. AI Assistant

POST `/api/matches/:id/ask

- Authentication: Public
- Description: Ask questions about the match using the AI assistant.

Example request:
json
{
  "question": "Who is the top scorer?"
}

6. Admin

POST /api/matches/:id/simulate

- Authentication: Admin
- Description: Trigger or control the match simulation.

GET /api/admin/overview

- Authentication: Admin
- Description: Get administrative statistics.
 WebSocket Communication

Krikbuzz Live supports both Socket.IO and raw WebSocket communication.

Raw WebSocket

Local connection:
text
ws://localhost:5000/ws?matchId=demo&since=15


A client can reconnect using the last received sequence number.

Example event:
json
{
  "type": "ball",
  "seq": 16,
  "ball": {
    "runs": 4
  }
}

The server replays deliveries with sequence numbers greater than the supplied `since` value, in ascending order.
 Socket.IO

Local connection:

text
http://localhost:5000

Supported paths:
text
/socket.io
/ws

Common events:

- ball
- commentary
- match_update
- over_complete
- leaderboard
- summary
- chat
 Reconnection Reliability

The system uses a sequence-based replay mechanism:

1. Every delivery receives a monotonically increasing sequence number.
2. The delivery is persisted in MongoDB.
3. The server buffers live events while replay is in progress.
4. Historical deliveries are sent in ascending sequence order.
5. Buffered live events are drained without duplicates.
6. Normal live streaming resumes.

This design aims to prevent missed or duplicated deliveries during network interruptions and concurrent writes.
 AI Hallucination Prevention

Krikbuzz Live uses MongoDB as the source of truth for match-related facts.

The AI assistant follows these principles:

- Match statistics are calculated from persisted match and ball data.
- Deterministic answers are used for known factual questions.
- Gemini receives verified match information as context.
- Unsupported questions receive a refusal response.
- AI commentary runs asynchronously without blocking live score delivery.

Example refusal:

text
I don't have enough information in the current match data to answer that question.
 Testing

Run the backend test suite:

bash
cd backend
npm test


The project test suite is designed to cover:

- Signup and login.
- JWT authentication.
- Fan and admin authorization.
- Cricket scoring calculations.
- Legal and illegal deliveries.
- Sequence number ordering.
- HTTP delivery replay.
- Raw WebSocket replay.
- Concurrent WebSocket clients.
- Prediction locking and duplicate prevention.
- Prediction scoring.
- Leaderboard tie ranking.
- Chat rate limiting.
- Chat moderation.
- AI assistant grounding and refusal.
- Innings summary generation.

The tests use mongodb-memory-server to run database-dependent tests without requiring an external MongoDB database.
Feature Status

The following table describes the intended implementation scope. Verify each feature against the deployed application and test suite before marking it as production-verified.

Feature Implementation Status

Authentication
- User Signup and Login — Implemented
- JWT Authentication — Implemented
- Fan and Admin Roles — Implemented

Live Cricket
- Live Cricket Scoreboard — Implemented
- Ball-by-Ball Commentary — Implemented
- Real-Time WebSocket Updates — Implemented
- Reconnection Replay — Implemented
- Automatic Match Simulator — Implemented

  Predictions and Leaderboard
- Over Prediction System — Implemented
- Live Leaderboard — Implemented

  Fan Interaction
- Real-Time Fan Chat — Implemented

  AI Features
- AI Match Assistant — Implemented
- AI Commentary — Implemented
- AI Innings Summaries — Implemented

  Notifications and PWA
- Push Notifications — Implemented
- PWA Offline Support — Implemented
- Voice Input and Read-Aloud — Implemented

 AI Usage Log

AI tools were used during development to assist with:

- Understanding and debugging implementation issues.
- Reviewing frontend and backend code.
- Improving API implementation.
- Assisting with test development.
- Understanding WebSocket communication and reconnection.
- Integrating AI-powered match commentary and cricket Q&A.
- Preparing technical documentation.

AI-generated suggestions and code were reviewed, adapted, and tested as part of the development process.

Deployment

Frontend Deployment

The React + Vite frontend can be deployed using:
- Vercel

Build command:

bash
npm run build


Output directory:

<!-- text -->
dist

Configure the frontend environment variables:


VITE_API_URL=https:https://krikbuzz-live-11.onrender.com
VITE_SOCKET_URL=https://krikbuzz-live-11.onrender.com

Use the exact variable names expected by your frontend source code.
Backend Deployment

The Node.js + Express backend can be deployed using:

- Render
- Railway
- Fly.io
- DigitalOcean
- AWS

For Render:

 Setting  - Value 
 Root Directory - backend
 Build Command -  npm install 
 Start Command  - npm start 

Configure production environment variables in the hosting dashboard.

Use MongoDB Atlas for the cloud database.
Production Configuration

Ensure the following are configured:

- MongoDB Atlas connection.
- Production JWT secret.
- Admin credentials.
- Vercel frontend URL in CORS configuration.
- Gemini API key if AI integration is enabled.
- Optional Redis configuration.
- Optional Web Push VAPID keys.

Future Improvements

Potential improvements include:

- Integration with official live cricket data providers.
- More prediction categories and tournament-based competitions.
- Advanced player statistics and analytics.
- Distributed simulator leadership for multi-instance deployments.
- Redis caching for frequently accessed match information.
- Expanded automated load testing.
- Improved mobile experience and accessibility.

 Developer
Project: Krikbuzz Live
GitHub: [meenatchi2007](https://github.com/meenatchi2007)

Repository:[Krikbuzz Live](https://github.com/meenatchi2007/krikbuzz-live)

 License

This project is developed as a learning and portfolio project. Add a suitable license file if you intend to distribute or reuse the source code publicly.

