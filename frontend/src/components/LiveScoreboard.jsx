import { Wifi, WifiOff, MapPin, RefreshCw } from 'lucide-react';
import TeamBadge from './TeamBadge';
import AlertsButton from './AlertsPanel';
import { getBallBadge, calcStrikeRate, calcEconomy } from '../utils/format';

export default function LiveScoreboard({
  match,
  balls = [],
  socketConnected,
  isOffline,
  lastCachedAt,
  notificationsEnabled,
  onToggleNotifications,
}) {
  if (!match) return null;

  const homeTeam = match.teams?.home || { name: 'Home', shortName: 'IND' };
  const awayTeam = match.teams?.away || { name: 'Away', shortName: 'AUS' };
  const homeScore = match.scores?.home || { runs: 0, wickets: 0, overs: '0.0' };
  const awayScore = match.scores?.away || { runs: 0, wickets: 0, overs: '0.0' };

  const currentScore = match.currentScore || {};
  const recentBalls = balls.slice(-12);

  return (
    <section className="rounded-3xl border border-purple-400/30 stadium-bg shadow-2xl glow-live relative">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-3xl border-b border-white/10 bg-black/30 px-4 sm:px-6 py-2.5 text-xs relative z-20">
        <div className="flex flex-wrap items-center gap-2.5">
          {match.status === 'live' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 font-bold uppercase tracking-wider text-emerald-300">
              <span className="relative flex h-2 w-2">
                <span className="live-dot-ring relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Live
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 font-bold uppercase tracking-wider text-amber-300">
              {match.status}
            </span>
          )}
          <span className="font-semibold text-purple-100">
            Innings {match.currentInnings} · {match.format}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-slate-300/80">
            <MapPin className="h-3.5 w-3.5 text-amber-300" />
            {match.venue}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isOffline ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-amber-200 border border-amber-400/40">
              <WifiOff className="h-3 w-3" />
              Cached {lastCachedAt ? new Date(lastCachedAt).toLocaleTimeString() : ''}
            </span>
          ) : socketConnected ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/20 px-2.5 py-0.5 text-purple-200 border border-purple-400/35 tabular-nums">
              <Wifi className="h-3 w-3 text-emerald-400" />
              Seq #{match.sequenceCounter}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-slate-300 border border-white/15">
              <RefreshCw className="h-3 w-3 animate-spin" />
              Syncing...
            </span>
          )}

          <AlertsButton
            matchId={match.matchId}
            label="Alerts"
            pushEnabled={notificationsEnabled}
            onTogglePush={onToggleNotifications}
          />
        </div>
      </div>

      {/* Head-to-Head Scoreboard (matching Image 1 phone 3 header) */}
      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 flex items-center justify-between gap-3 sm:gap-5">
            {/* Home Team */}
            <div className="flex items-center gap-3 min-w-0">
              <TeamBadge code={homeTeam.shortName} size="lg" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm sm:text-base font-black text-white truncate">
                    {homeTeam.shortName}
                  </span>
                  {match.battingTeamKey === 'home' && match.status === 'live' && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase">
                      Bat
                    </span>
                  )}
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white leading-tight tabular-nums">
                  {homeScore.runs}-{homeScore.wickets}
                </div>
                <div className="text-[11px] text-purple-200/80 tabular-nums">
                  Overs {homeScore.overs || '0.0'}
                </div>
              </div>
            </div>

            <div className="text-center shrink-0">
              <span className="inline-block rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-black tracking-widest text-amber-300">
                VS
              </span>
            </div>

            {/* Away Team */}
            <div className="flex items-center gap-3 justify-end text-right min-w-0">
              <div className="min-w-0">
                <div className="flex items-center justify-end gap-1.5">
                  {match.battingTeamKey === 'away' && match.status === 'live' && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 uppercase">
                      Bat
                    </span>
                  )}
                  <span className="text-sm sm:text-base font-black text-white truncate">
                    {awayTeam.shortName}
                  </span>
                </div>
                <div className="text-2xl sm:text-3xl font-black text-white leading-tight tabular-nums">
                  {awayScore.runs}-{awayScore.wickets}
                </div>
                <div className="text-[11px] text-purple-200/80 tabular-nums">
                  Overs {awayScore.overs || '0.0'}
                </div>
              </div>
              <TeamBadge code={awayTeam.shortName} size="lg" />
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="md:col-span-5 grid grid-cols-4 gap-2 text-center">
            <div className="rounded-2xl border border-white/10 bg-black/35 px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-200/75">
                CRR
              </div>
              <div className="mt-0.5 text-base sm:text-lg font-black text-emerald-300 tabular-nums">
                {Number(currentScore.runRate || 0).toFixed(2)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-200/75">
                OVERS
              </div>
              <div className="mt-0.5 text-base sm:text-lg font-black text-white tabular-nums">
                {match.overs}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-200/75">
                TARGET
              </div>
              <div className="mt-0.5 text-base sm:text-lg font-black text-amber-300 tabular-nums">
                {match.target ?? '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 px-2 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-purple-200/75">
                RRR
              </div>
              <div className="mt-0.5 text-base sm:text-lg font-black text-sky-300 tabular-nums">
                {currentScore.requiredRunRate !== null && currentScore.requiredRunRate !== undefined
                  ? Number(currentScore.requiredRunRate).toFixed(2)
                  : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Result Banner */}
        {match.result && (
          <div className="mt-4 rounded-2xl pill-gold px-4 py-2 text-center text-sm font-extrabold shadow-md">
            {match.result} · Next demo cycle starting soon...
          </div>
        )}

        {/* Current Batters & Bowler Strip */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/10 bg-black/35 px-4 py-3">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-300">
              At The Crease · {match.battingTeam}
            </div>
            <div className="space-y-1">
              {(match.currentBatsmen || []).map((b, i) => (
                <div key={b.name || i} className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-white">
                    {b.name}
                    {b.onStrike && <span className="ml-1 text-amber-300 font-black">*</span>}
                  </span>
                  <span className="tabular-nums text-slate-300">
                    <strong className="text-white">{b.runs ?? 0}</strong> ({b.balls ?? 0})
                    <span className="ml-2 text-[11px] text-purple-300/80">
                      SR {calcStrikeRate(b.runs, b.balls)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 px-4 py-3">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-300">
              Current Bowler · {match.bowlingTeam}
            </div>
            {match.currentBowlerStats && (
              <div className="flex items-center justify-between text-xs sm:text-sm mt-2">
                <span className="font-semibold text-white">{match.currentBowlerStats.name}</span>
                <span className="tabular-nums text-slate-300">
                  <strong className="text-amber-300">
                    {match.currentBowlerStats.wickets ?? 0}/{match.currentBowlerStats.runsConceded ?? 0}
                  </strong>{' '}
                  ({match.currentBowlerStats.overs || '0.0'})
                  <span className="ml-2 text-[11px] text-purple-300/80">
                    Eco {calcEconomy(match.currentBowlerStats.runsConceded, match.currentBowlerStats.legalBalls)}
                  </span>
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Recent Balls Timeline (color-coded circles matching Image 2) */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-purple-300 mr-1">
            Recent
          </span>
          {recentBalls.length === 0 ? (
            <span className="text-xs text-slate-400">Waiting for first delivery...</span>
          ) : (
            recentBalls.map((ball) => {
              const badge = getBallBadge(ball);
              return (
                <div
                  key={ball.seq}
                  title={`#${ball.seq} (${ball.overLabel}) ${ball.batsman} vs ${ball.bowler}`}
                  className={`flex h-7 min-w-7 px-1.5 items-center justify-center rounded-full border text-[11px] tabular-nums ${badge.cls}`}
                >
                  {badge.label}
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
