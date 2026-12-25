import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Trophy,
  Target,
  Radio,
  Play,
  Calendar,
  CheckCircle2,
  Flame,
} from 'lucide-react';
import { matchApi } from '../services/api';
import { createMatchSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import TeamBadge from '../components/TeamBadge';
import PlayerSpotlight from '../components/PlayerSpotlight';
import { UPCOMING_FIXTURES, COMPLETED_FIXTURES } from '../utils/players';

const FILTERS = [
  { id: 'all', label: 'All Matches' },
  { id: 'live', label: 'Live Now' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
];

export default function DashboardPage() {
  const { user, stats, isAuthenticated } = useAuth();
  const [matches, setMatches] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    matchApi
      .list()
      .then((data) => {
        if (active) setMatches(data.matches || []);
      })
      .catch((err) => {
        if (active) setError(err.friendlyMessage || 'Failed to load matches.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = createMatchSocket('demo', () => 0);
    socket.on('ball', (evt) => {
      if (active && evt.match) {
        setMatches((prev) =>
          prev.map((m) => (m.matchId === evt.match.matchId ? evt.match : m))
        );
      }
    });
    return () => {
      active = false;
      socket.disconnect();
    };
  }, []);

  const primaryLive = matches.find((m) => m.matchId === 'demo') || matches[0] || null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-7 space-y-7">
      {/* Top Greeting + Quick Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            {isAuthenticated ? `Hey, ${user?.name}` : 'Cricket Match Hub'}
          </h1>
          <p className="mt-1 text-sm text-purple-200/80">
            Live scores, upcoming fixtures, completed results &amp; top player stats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                filter === f.id
                  ? 'pill-gold shadow-md glow-gold'
                  : 'bg-white/5 border border-purple-400/20 text-slate-300 hover:bg-purple-500/20 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Layout Split: Left Feed + Right Player Spotlight */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-7">
          {/* Hero Live Match Banner (inspired by Image 1's featured stadium banner) */}
          {primaryLive && (filter === 'all' || filter === 'live') && (
            <Link
              to={`/match/${primaryLive.matchId}`}
              className="group relative block overflow-hidden rounded-3xl border border-purple-400/35 stadium-bg p-6 sm:p-8 shadow-2xl glow-live"
            >
              <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-400/20 blur-3xl" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs mb-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 font-bold uppercase tracking-wider text-emerald-300">
                  <span className="relative flex h-2 w-2">
                    <span className="live-dot-ring relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  {primaryLive.status === 'live' ? 'LIVE NOW' : primaryLive.status}
                </span>
                <span className="font-semibold text-purple-200">
                  {primaryLive.format} · {primaryLive.venue}
                </span>
              </div>

              <div className="relative z-10 grid grid-cols-3 items-center gap-3 text-center">
                <div className="flex flex-col items-center gap-2">
                  <TeamBadge code={primaryLive.teams?.home?.shortName} size="xl" />
                  <span className="text-sm sm:text-base font-black text-white">
                    {primaryLive.teams?.home?.name}
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-amber-300 tabular-nums">
                    {primaryLive.scores?.home?.runs ?? 0}/{primaryLive.scores?.home?.wickets ?? 0}
                  </span>
                  <span className="text-[11px] text-slate-300 tabular-nums">
                    ({primaryLive.scores?.home?.overs || '0.0'} ov)
                  </span>
                </div>

                <div className="flex flex-col items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full pill-gold shadow-xl glow-gold group-hover:scale-110 transition">
                    <Play className="h-6 w-6 fill-current ml-0.5" />
                  </div>
                  <span className="rounded-full bg-black/40 border border-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                    Match Centre
                  </span>
                </div>

                <div className="flex flex-col items-center gap-2">
                  <TeamBadge code={primaryLive.teams?.away?.shortName} size="xl" />
                  <span className="text-sm sm:text-base font-black text-white">
                    {primaryLive.teams?.away?.name}
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                    {primaryLive.scores?.away?.runs ?? 0}/{primaryLive.scores?.away?.wickets ?? 0}
                  </span>
                  <span className="text-[11px] text-slate-300 tabular-nums">
                    ({primaryLive.scores?.away?.overs || '0.0'} ov)
                  </span>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs text-purple-200 tabular-nums">
                <span>
                  CRR: <strong className="text-white">{Number(primaryLive.currentScore?.runRate || 0).toFixed(2)}</strong>
                  {primaryLive.target ? ` · Target: ${primaryLive.target}` : ''}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                  Open Live Feed <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          )}

          {/* Fan Stats Strip */}
          {isAuthenticated && (
            <div className="grid grid-cols-3 gap-3">
              <div className="card-purple rounded-2xl p-4">
                <Trophy className="h-4 w-4 text-amber-300 mb-1.5" />
                <div className="text-xl sm:text-2xl font-black text-white tabular-nums">
                  {stats?.totalPoints ?? 0}
                </div>
                <div className="text-[11px] text-purple-200/80 uppercase font-semibold">Points</div>
              </div>
              <div className="card-purple rounded-2xl p-4">
                <Target className="h-4 w-4 text-emerald-300 mb-1.5" />
                <div className="text-xl sm:text-2xl font-black text-white tabular-nums">
                  {stats?.accuracy ?? 0}%
                </div>
                <div className="text-[11px] text-purple-200/80 uppercase font-semibold">Accuracy</div>
              </div>
              <Link
                to="/leaderboard"
                className="card-purple rounded-2xl p-4 hover:border-amber-400/50 transition"
              >
                <Flame className="h-4 w-4 text-fuchsia-300 mb-1.5" />
                <div className="text-base sm:text-lg font-black text-amber-300">Top 10</div>
                <div className="text-[11px] text-purple-200/80 uppercase font-semibold">
                  Leaderboard →
                </div>
              </Link>
            </div>
          )}

          {/* Live Matches List (from real API) */}
          {(filter === 'all' || filter === 'live') && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base sm:text-lg font-black text-white">
                  <Radio className="h-4 w-4 text-emerald-400" />
                  Live Matches
                </h2>
                <span className="text-xs text-purple-300">Real-time from MongoDB</span>
              </div>

              {loading ? (
                <div className="card-surface rounded-2xl p-8 text-center text-sm text-slate-400">
                  Loading live matches...
                </div>
              ) : error ? (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
                  {error}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {matches.map((m) => (
                    <Link
                      key={m.matchId}
                      to={`/match/${m.matchId}`}
                      className="card-surface rounded-2xl p-5 hover:border-amber-400/50 transition block"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-4">
                        <span className="inline-flex items-center gap-1.5 font-bold uppercase text-emerald-300">
                          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                          {m.status} · {m.title}
                        </span>
                        <span className="text-slate-400 tabular-nums">Seq #{m.sequenceCounter}</span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <TeamBadge code={m.teams?.home?.shortName} size="md" />
                          <div>
                            <div className="font-bold text-white">{m.teams?.home?.shortName}</div>
                            <div className="text-sm font-extrabold text-amber-300 tabular-nums">
                              {m.scores?.home?.runs ?? 0}-{m.scores?.home?.wickets ?? 0}
                            </div>
                          </div>
                        </div>

                        <span className="text-xs font-black text-purple-300">VS</span>

                        <div className="flex items-center gap-3 text-right">
                          <div>
                            <div className="font-bold text-white">{m.teams?.away?.shortName}</div>
                            <div className="text-sm font-extrabold text-white tabular-nums">
                              {m.scores?.away?.runs ?? 0}-{m.scores?.away?.wickets ?? 0}
                            </div>
                          </div>
                          <TeamBadge code={m.teams?.away?.shortName} size="md" />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Upcoming Matches (pastel mini cards inspired by Image 1) */}
          {(filter === 'all' || filter === 'upcoming') && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base sm:text-lg font-black text-white">
                  <Calendar className="h-4 w-4 text-purple-300" />
                  Upcoming Matches
                </h2>
                <span className="text-[11px] text-slate-400">Schedule Preview</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {UPCOMING_FIXTURES.map((fx) => (
                  <div
                    key={fx.id}
                    className={`rounded-2xl p-4 shadow-lg transition hover:-translate-y-0.5 ${fx.cardClass}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <TeamBadge code={fx.home.shortName} size="xs" />
                        <span className="text-xs font-black">{fx.home.shortName}</span>
                      </div>
                      <span className="text-[10px] font-extrabold opacity-60">VS</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black">{fx.away.shortName}</span>
                        <TeamBadge code={fx.away.shortName} size="xs" />
                      </div>
                    </div>
                    <div className="mt-4 text-center">
                      <div className="text-xs font-extrabold">{fx.label}</div>
                      <div className="mt-0.5 text-[11px] font-medium opacity-75">{fx.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Completed Matches */}
          {(filter === 'all' || filter === 'completed') && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base sm:text-lg font-black text-white">
                  <CheckCircle2 className="h-4 w-4 text-amber-300" />
                  Recent Results
                </h2>
                <span className="text-[11px] text-slate-400">Completed Showcase</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {COMPLETED_FIXTURES.map((fx) => (
                  <div key={fx.id} className="card-surface rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold text-purple-200">{fx.title}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 font-bold uppercase text-white">
                        {fx.format}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {[fx.home, fx.away].map((team) => (
                        <div key={team.shortName} className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <TeamBadge code={team.shortName} size="sm" />
                            <span className="text-sm font-bold text-white">{team.name}</span>
                          </div>
                          <span className="text-sm font-extrabold text-white tabular-nums">
                            {team.score}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              ({team.overs})
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl bg-amber-400/10 border border-amber-400/25 px-3 py-1.5 text-center text-xs font-bold text-amber-300">
                      {fx.result}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Sidebar: Featured Player Spotlight */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <PlayerSpotlight match={primaryLive} />
        </aside>
      </div>
    </div>
  );
}
