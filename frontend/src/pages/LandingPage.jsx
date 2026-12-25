import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Radio,
  Sparkles,
  Target,
  Trophy,
  MessageSquare,
  WifiOff,
  ShieldCheck,
  ArrowRight,
  Mic,
  Play,
  Calendar,
} from 'lucide-react';
import { matchApi } from '../services/api';
import { createMatchSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import PlayerSpotlight from '../components/PlayerSpotlight';
import TeamBadge from '../components/TeamBadge';
import { UPCOMING_FIXTURES } from '../utils/players';

const FEATURES = [
  {
    icon: Radio,
    title: 'Real-Time Ball Engine',
    desc: 'Instant WebSocket updates with monotonic sequence numbers and race-safe reconnect replay.',
  },
  {
    icon: Sparkles,
    title: 'AI Ball Commentary',
    desc: 'Asynchronous Gemini-powered commentary that never delays live score broadcasting.',
  },
  {
    icon: Target,
    title: 'Over Predictions',
    desc: 'Predict 0–5, 6–10, or 11+ runs before each over locks and earn up to 10 points per over.',
  },
  {
    icon: Trophy,
    title: 'Live Leaderboards',
    desc: 'Consistent tie-ranked top 10 standings updating automatically after every completed over.',
  },
  {
    icon: MessageSquare,
    title: 'Emoji Fan Chat',
    desc: 'Match-specific royal purple chat room with emojis, 5/10s rate limits, and AI moderation.',
  },
  {
    icon: Mic,
    title: 'Voice Ask the Match',
    desc: 'Speak or type questions answered strictly from verified MongoDB match statistics.',
  },
  {
    icon: WifiOff,
    title: 'Offline PWA Scorecard',
    desc: 'Installable web app with a service worker caching the latest scorecard offline.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Security',
    desc: 'JWT auth, bcrypt hashing, and backend-enforced Fan & Admin access control.',
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [liveMatch, setLiveMatch] = useState(null);

  useEffect(() => {
    let active = true;
    matchApi
      .get('demo')
      .then((data) => {
        if (active && data.match) setLiveMatch(data.match);
      })
      .catch(() => {});

    const socket = createMatchSocket('demo', () => 0);
    socket.on('ball', (evt) => {
      if (active && evt.match) setLiveMatch(evt.match);
    });
    socket.on('match_update', (evt) => {
      if (active && evt.match) setLiveMatch(evt.match);
    });
    return () => {
      active = false;
      socket.disconnect();
    };
  }, []);

  return (
    <div>
      {/* Hero Section inspired by Image 1 */}
      <section className="relative overflow-hidden border-b border-purple-500/20">
        <div className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-purple-600/25 blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-amber-500/15 blur-3xl" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3.5 py-1 text-xs font-bold text-amber-300">
                <span className="relative flex h-2 w-2">
                  <span className="live-dot-ring relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                LIVE CRICKET · POWERED BY AI
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.06]">
                Every Ball. Every Stat.{' '}
                <span className="bg-gradient-to-r from-amber-300 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                  Reimagined Live.
                </span>
              </h1>

              <p className="max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                Follow live cricket with real-time WebSocket replay, over-by-over ball matrices,
                player spotlights, next-over predictions, emoji fan chat, and grounded AI answers.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/match/demo"
                  className="inline-flex items-center gap-2 rounded-full pill-gold px-6 py-3 text-sm font-black shadow-xl glow-gold hover:brightness-105 transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Watch Live Match
                </Link>
                <Link
                  to={isAuthenticated ? '/dashboard' : '/signup'}
                  className="inline-flex items-center gap-2 rounded-full pill-purple px-6 py-3 text-sm font-bold shadow-lg shadow-purple-600/35 hover:brightness-110 transition"
                >
                  {isAuthenticated ? 'Open Home Screen' : 'Join Fan Club'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {/* Pastel Upcoming Strip (inspired by Image 1's bottom cards) */}
              <div className="pt-2">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-purple-300">
                    <Calendar className="h-3.5 w-3.5" /> Upcoming Schedule
                  </span>
                  <Link to="/dashboard" className="text-amber-300 hover:underline font-semibold">
                    View all matches →
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {UPCOMING_FIXTURES.map((fx) => (
                    <div
                      key={fx.id}
                      className={`rounded-2xl p-3.5 shadow-md transition hover:-translate-y-0.5 ${fx.cardClass}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <TeamBadge code={fx.home.shortName} size="xs" />
                          <span className="text-xs font-black">{fx.home.shortName}</span>
                        </div>
                        <span className="text-[10px] font-bold opacity-60">VS</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black">{fx.away.shortName}</span>
                          <TeamBadge code={fx.away.shortName} size="xs" />
                        </div>
                      </div>
                      <div className="mt-2.5 text-center">
                        <div className="text-xs font-bold">{fx.label}</div>
                        <div className="text-[10px] opacity-75">{fx.time}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Dramatic Player Spotlight Card */}
            <div className="lg:col-span-5">
              <PlayerSpotlight match={liveMatch} />
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-black text-white">
            Premium Match Centre Experience
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-400">
            Crafted for speed, clarity, and nonstop cricket engagement on mobile, tablet, and desktop.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="card-surface rounded-2xl p-5 hover:border-purple-400/50 hover:-translate-y-0.5 transition"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500/25 to-amber-500/15 text-amber-300 border border-purple-400/25">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
