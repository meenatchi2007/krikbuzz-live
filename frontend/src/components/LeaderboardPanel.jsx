import { Trophy, Radio } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function getInitials(name = 'Fan') {
  return String(name)
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function getRankIndicator(rank, compact = false) {
  const size = compact ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm';

  if (rank === 1) {
    return (
      <span
        className={`inline-flex ${size} items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 font-black text-slate-950 shadow-lg shadow-amber-500/40 ring-2 ring-amber-200/70 tabular-nums`}
        title="1st Place – Gold"
      >
        {rank}
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        className={`inline-flex ${size} items-center justify-center rounded-lg bg-gradient-to-br from-slate-100 via-slate-300 to-slate-400 font-black text-slate-950 shadow-lg shadow-slate-300/30 ring-2 ring-white/60 tabular-nums`}
        title="2nd Place – Silver"
      >
        {rank}
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        className={`inline-flex ${size} items-center justify-center rounded-lg bg-gradient-to-br from-amber-600 via-orange-500 to-orange-700 font-black text-white shadow-lg shadow-orange-600/35 ring-2 ring-orange-300/60 tabular-nums`}
        title="3rd Place – Bronze"
      >
        {rank}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex ${size} items-center justify-center rounded-lg bg-white/10 font-extrabold text-white border border-white/20 tabular-nums`}
    >
      {rank}
    </span>
  );
}

export default function LeaderboardPanel({ data, loading, compact = false }) {
  const { user } = useAuth();
  const rows = data?.leaderboard || [];
  const currentUser = data?.currentUser;

  const isRowMe = (r) => Boolean(user && (r.userId === user.id || r.userId === user._id));

  // Compact sidebar version for Match Centre when another tab is active
  if (compact) {
    return (
      <div className="ipl-stadium-bg rounded-3xl border border-white/20 p-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-300" />
            <h3 className="text-xs font-black uppercase tracking-[0.14em] text-white">
              Points Table
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/25 border border-blue-300/35 px-2 py-0.5 text-[10px] font-bold text-blue-100 tabular-nums">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {data?.totalPlayers || 0}
          </span>
        </div>

        {currentUser && (
          <div className="mb-3 flex items-center justify-between rounded-xl bg-amber-400/20 border border-amber-300/50 px-3 py-2 text-xs font-bold text-white">
            <span>Rank #{currentUser.rank}</span>
            <span className="tabular-nums text-amber-300">
              {currentUser.totalPoints} PTS · {currentUser.accuracy}%
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-6 text-center text-xs text-blue-200/70">Loading table...</div>
        ) : rows.length === 0 ? (
          <div className="py-6 text-center text-xs text-blue-100/75">
            No predictions yet. Submit a pick to enter the table!
          </div>
        ) : (
          <div className="ipl-table-surface rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-white/10 border-b border-white/25 text-[10px] font-black uppercase tracking-wider text-white">
                  <th className="py-2 pl-2.5 pr-1">RK</th>
                  <th className="py-2 px-1">USER</th>
                  <th className="py-2 px-1 text-center">P</th>
                  <th className="py-2 pr-2.5 pl-1 text-right">PTS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/15 tabular-nums">
                {rows.slice(0, 6).map((r) => {
                  const me = isRowMe(r);
                  return (
                    <tr
                      key={r.userId}
                      className={me ? 'bg-blue-500/30 text-white' : 'hover:bg-white/[0.06]'}
                    >
                      <td className="py-2 pl-2.5 pr-1">{getRankIndicator(r.rank, true)}</td>
                      <td className="py-2 px-1 font-bold text-white max-w-[115px] truncate">
                        {r.username}
                      </td>
                      <td className="py-2 px-1 text-center text-blue-100">{r.totalPredictions}</td>
                      <td className="py-2 pr-2.5 pl-1 text-right font-black text-amber-300">
                        {r.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // Full IPL Broadcast Points Table Style
  return (
    <section className="relative overflow-hidden rounded-3xl ipl-stadium-bg border border-white/20 shadow-2xl">
      {/* Subtle Broadcast Floodlight Beams SVG */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        viewBox="0 0 1200 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="beamLeft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="beamRight" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="0,0 260,0 520,600 120,600" fill="url(#beamLeft)" />
        <polygon points="1200,0 940,0 680,600 1080,600" fill="url(#beamRight)" />
        <ellipse cx="600" cy="610" rx="540" ry="95" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />
      </svg>

      <div className="relative z-10 p-5 sm:p-7 space-y-5">
        {/* Broadcast Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/20 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/25 border border-blue-200/35 px-3 py-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-blue-100 mb-2.5">
              <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
              Live Prediction Points Table
            </div>
            <h2 className="text-2xl sm:text-4xl font-black uppercase italic tracking-tight text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.6)]">
              Krikbuzz Live <span className="text-amber-300">Leaderboard</span>
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm font-medium text-blue-100/80">
              Exact = <strong className="text-amber-300">10 pts</strong> · Adjacent ={' '}
              <strong className="text-sky-200">3 pts</strong> · Wrong ={' '}
              <strong className="text-white">0 pts</strong> · Updates automatically after every over
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl bg-black/35 border border-white/20 px-4 py-2 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-blue-200">
                Players
              </div>
              <div className="text-xl font-black text-white tabular-nums">
                {data?.totalPlayers || 0}
              </div>
            </div>
            {currentUser && (
              <div className="rounded-xl bg-gradient-to-br from-amber-400/25 to-blue-900/50 border border-amber-300/60 px-4 py-2 text-center shadow-lg">
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-200">
                  Your Rank
                </div>
                <div className="text-xl font-black text-amber-300 tabular-nums">
                  #{currentUser.rank}{' '}
                  <span className="text-xs font-bold text-white">({currentUser.totalPoints} PTS)</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Points Table */}
        <div className="ipl-table-surface rounded-2xl overflow-hidden">
          {loading ? (
            <div className="py-16 text-center text-sm font-semibold text-blue-100/80">
              Loading live standings...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2">
              <Trophy className="mx-auto h-10 w-10 text-amber-300/70" />
              <div className="text-base font-bold text-white">No predictions on the board yet</div>
              <p className="text-xs sm:text-sm text-blue-100/75">
                Only players who have submitted at least one prediction appear in the points table.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left border-collapse">
                <thead>
                  <tr className="bg-gradient-to-r from-[#0e2a66]/95 via-[#12347c]/95 to-[#0e2a66]/95 border-b-2 border-white/40 text-xs sm:text-sm font-black uppercase tracking-widest text-white">
                    <th className="py-3.5 pl-4 pr-2 w-20 text-center">Rank</th>
                    <th className="py-3.5 px-3">User</th>
                    <th className="py-3.5 px-3 text-center w-16" title="Total predictions submitted">
                      P
                    </th>
                    <th className="py-3.5 px-3 text-center w-16" title="Exact predictions (10 pts)">
                      EX
                    </th>
                    <th className="py-3.5 px-3 text-center w-16" title="Adjacent predictions (3 pts)">
                      ADJ
                    </th>
                    <th className="py-3.5 px-3 text-center w-20" title="Total points earned">
                      PTS
                    </th>
                    <th className="py-3.5 pl-3 pr-5 text-right w-24" title="Prediction accuracy percentage">
                      ACC%
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/25 tabular-nums">
                  {rows.map((r) => {
                    const me = isRowMe(r);
                    const topAccent =
                      r.rank === 1
                        ? 'border-l-4 border-l-amber-400'
                        : r.rank === 2
                        ? 'border-l-4 border-l-slate-200'
                        : r.rank === 3
                        ? 'border-l-4 border-l-orange-500'
                        : 'border-l-4 border-l-transparent';

                    const avatarTone =
                      r.rank === 1
                        ? 'from-amber-300 to-amber-600 text-slate-950'
                        : r.rank === 2
                        ? 'from-slate-100 to-slate-400 text-slate-950'
                        : r.rank === 3
                        ? 'from-orange-400 to-orange-700 text-white'
                        : 'from-blue-500 to-indigo-700 text-white';

                    return (
                      <tr
                        key={r.userId}
                        className={`transition ${topAccent} ${
                          me
                            ? 'bg-gradient-to-r from-amber-400/20 via-blue-500/30 to-blue-600/20'
                            : 'hover:bg-white/[0.08]'
                        }`}
                      >
                        <td className="py-3.5 pl-4 pr-2 text-center">
                          {getRankIndicator(r.rank)}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${avatarTone} text-xs font-black shadow-md ring-2 ring-white/30`}
                            >
                              {getInitials(r.username)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm sm:text-base font-extrabold text-white truncate">
                                  {r.username}
                                </span>
                                {me && (
                                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-blue-200/70">
                                {r.scoredPredictions ?? r.totalPredictions} scored ·{' '}
                                {r.totalPredictions - (r.scoredPredictions ?? r.totalPredictions) > 0
                                  ? `${r.totalPredictions - (r.scoredPredictions ?? r.totalPredictions)} pending`
                                  : 'up to date'}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 text-center text-sm sm:text-base font-bold text-white">
                          {r.totalPredictions}
                        </td>
                        <td className="py-3.5 px-3 text-center text-sm sm:text-base font-extrabold text-emerald-300">
                          {r.correctPredictions}
                        </td>
                        <td className="py-3.5 px-3 text-center text-sm sm:text-base font-bold text-sky-200">
                          {r.adjacentPredictions ?? 0}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span className="inline-flex min-w-[46px] justify-center rounded-lg bg-amber-400/20 border border-amber-300/45 px-2.5 py-1 text-base font-black text-amber-300">
                            {r.totalPoints}
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right text-sm sm:text-base font-extrabold text-white">
                          {Number(r.accuracy ?? 0).toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Legend Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-blue-100/75">
          <span>
            P = Played/Predicted · EX = Exact (10) · ADJ = Adjacent (3) · PTS = Points · ACC% = Accuracy
          </span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Real-Time Socket.IO Sync
          </span>
        </div>
      </div>
    </section>
  );
}
