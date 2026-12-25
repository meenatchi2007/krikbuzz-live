import { useState, useMemo } from 'react';
import { Users, X } from 'lucide-react';
import PlayerAvatar from './PlayerAvatar';
import TeamBadge from './TeamBadge';
import { getPlayerMeta, getPlayerShortName } from '../utils/players';
import { calcStrikeRate, calcEconomy } from '../utils/format';

export default function SquadsPanel({ match }) {
  const [selectedTeamKey, setSelectedTeamKey] = useState('home');
  const [selectedPlayer, setSelectedPlayer] = useState(null);

  const team = match?.teams?.[selectedTeamKey];
  const otherTeamKey = selectedTeamKey === 'home' ? 'away' : 'home';
  const players = team?.players || [];

  // Build lookup of live match batting & bowling stats across all innings
  const liveStatsMap = useMemo(() => {
    const map = {};
    for (const inn of match?.inningsData || []) {
      for (const b of inn.battingStats || []) {
        map[b.name] = { ...(map[b.name] || {}), bat: b };
      }
      for (const bw of inn.bowlingStats || []) {
        map[bw.name] = { ...(map[bw.name] || {}), bowl: bw };
      }
    }
    return map;
  }, [match]);

  if (!match) return null;

  return (
    <div className="card-surface rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Playing XI &amp; Player Details</h3>
            <p className="text-xs text-slate-400">Tap any player card to inspect live match performance</p>
          </div>
        </div>
      </div>

      {/* Team Toggle Pill Tabs (inspired by Image 1's Squads phone) */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-black/35 p-1.5 border border-white/10">
        {['home', 'away'].map((key) => {
          const t = match.teams?.[key];
          const active = selectedTeamKey === key;
          return (
            <button
              key={key}
              onClick={() => {
                setSelectedTeamKey(key);
                setSelectedPlayer(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-bold uppercase tracking-wider transition cursor-pointer ${
                active
                  ? 'pill-purple shadow-lg'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <TeamBadge code={t?.shortName} size="xs" />
              <span>{t?.name}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Player Details Drawer */}
      {selectedPlayer && (
        <div className="card-purple rounded-2xl p-4 sm:p-5 relative">
          <button
            onClick={() => setSelectedPlayer(null)}
            className="absolute right-3 top-3 rounded-full bg-black/30 p-1.5 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close player details"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <PlayerAvatar
              name={selectedPlayer.name}
              teamShort={team?.shortName}
              idx={selectedPlayer.idx}
              size="lg"
            />
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h4 className="text-xl font-black text-white">{selectedPlayer.name}</h4>
                <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                  #{selectedPlayer.meta.number}
                </span>
              </div>
              <p className="text-xs text-purple-200 mt-0.5">
                {selectedPlayer.meta.role} · {selectedPlayer.meta.batStyle} · Career Matches:{' '}
                {selectedPlayer.meta.matches}
              </p>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
                <div className="rounded-xl bg-black/30 border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-slate-400">Runs (B)</div>
                  <div className="text-base font-extrabold text-white">
                    {selectedPlayer.live?.bat ? `${selectedPlayer.live.bat.runs} (${selectedPlayer.live.bat.balls})` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-slate-400">SR / 4s·6s</div>
                  <div className="text-base font-extrabold text-amber-300">
                    {selectedPlayer.live?.bat
                      ? `${calcStrikeRate(selectedPlayer.live.bat.runs, selectedPlayer.live.bat.balls)}`
                      : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-slate-400">Bowling</div>
                  <div className="text-base font-extrabold text-emerald-300">
                    {selectedPlayer.live?.bowl
                      ? `${selectedPlayer.live.bowl.wickets}/${selectedPlayer.live.bowl.runsConceded}`
                      : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-black/30 border border-white/10 p-2">
                  <div className="text-[10px] uppercase text-slate-400">Economy</div>
                  <div className="text-base font-extrabold text-sky-300">
                    {selectedPlayer.live?.bowl
                      ? calcEconomy(selectedPlayer.live.bowl.runsConceded, selectedPlayer.live.bowl.legalBalls)
                      : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3-Column Player Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {players.map((name, idx) => {
          const meta = getPlayerMeta(name, team?.shortName, idx);
          const live = liveStatsMap[name] || {};
          const isStriker = match.striker === name;
          const isBowling = match.currentBowler === name;
          const isSelected = selectedPlayer?.name === name;

          return (
            <button
              key={name}
              onClick={() => setSelectedPlayer({ name, idx, meta, live })}
              className={`group flex flex-col items-center rounded-2xl p-3.5 text-center border transition cursor-pointer ${
                isSelected
                  ? 'border-amber-400 bg-purple-500/20 shadow-lg shadow-purple-500/20'
                  : 'border-white/10 bg-white/[0.03] hover:border-purple-400/50 hover:bg-purple-500/10'
              }`}
            >
              <div className="relative">
                <PlayerAvatar name={name} teamShort={team?.shortName} idx={idx} size="md" />
                {isStriker && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                    BAT
                  </span>
                )}
                {isBowling && (
                  <span className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                    BWL
                  </span>
                )}
              </div>

              <div className="mt-2.5 text-xs sm:text-sm font-bold text-white truncate max-w-full">
                {getPlayerShortName(name)}
              </div>
              <div className="text-[11px] text-purple-300/80">{meta.role}</div>

              {(live.bat || live.bowl) && (
                <div className="mt-1.5 flex flex-wrap justify-center gap-1 tabular-nums">
                  {live.bat && (
                    <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                      {live.bat.runs}({live.bat.balls})
                    </span>
                  )}
                  {live.bowl && live.bowl.legalBalls > 0 && (
                    <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      {live.bowl.wickets}/{live.bowl.runsConceded}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Opponent quick switch hint */}
      <div className="text-center text-xs text-slate-500">
        Switch to{' '}
        <button
          onClick={() => {
            setSelectedTeamKey(otherTeamKey);
            setSelectedPlayer(null);
          }}
          className="text-purple-300 hover:text-amber-300 font-semibold cursor-pointer"
        >
          {match.teams?.[otherTeamKey]?.name} Squad
        </button>
      </div>
    </div>
  );
}
