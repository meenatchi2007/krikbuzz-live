import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight, Play } from 'lucide-react';
import PlayerAvatar from './PlayerAvatar';
import TeamBadge from './TeamBadge';
import { getPlayerMeta } from '../utils/players';
import { calcStrikeRate } from '../utils/format';

export default function PlayerSpotlight({ match }) {
  const [index, setIndex] = useState(0);

  const featuredPlayers = useMemo(() => {
    const list = [];
    const batTeamShort = match?.teams?.[match?.battingTeamKey]?.shortName || 'IND';
    const bowlTeamShort = match?.teams?.[match?.bowlingTeamKey]?.shortName || 'AUS';

    if (match?.currentBatsmen?.length) {
      match.currentBatsmen.forEach((b, i) => {
        if (b?.name) {
          list.push({
            name: b.name,
            teamShort: batTeamShort,
            tag: b.onStrike ? 'On Strike' : 'Batting',
            runs: b.runs ?? 0,
            balls: b.balls ?? 0,
            fours: b.fours ?? 0,
            sixes: b.sixes ?? 0,
            sr: calcStrikeRate(b.runs, b.balls),
            isBowler: false,
            idx: i,
          });
        }
      });
    }

    if (match?.currentBowlerStats?.name) {
      const bw = match.currentBowlerStats;
      list.push({
        name: bw.name,
        teamShort: bowlTeamShort,
        tag: 'Bowling',
        runs: bw.runsConceded ?? 0,
        balls: bw.legalBalls ?? 0,
        wickets: bw.wickets ?? 0,
        overs: bw.overs || '0.0',
        isBowler: true,
        idx: 9,
      });
    }

    if (list.length === 0) {
      list.push(
        { name: 'Virat Kohli', teamShort: 'IND', tag: 'Star Batter', runs: 0, balls: 0, fours: 0, sixes: 0, sr: '137.0', isBowler: false, idx: 2 },
        { name: 'Rohit Sharma', teamShort: 'IND', tag: 'Captain', runs: 0, balls: 0, fours: 0, sixes: 0, sr: '140.9', isBowler: false, idx: 0 },
        { name: 'Jasprit Bumrah', teamShort: 'IND', tag: 'Pace Ace', runs: 0, balls: 0, wickets: 0, overs: '0.0', isBowler: true, idx: 9 }
      );
    }
    return list;
  }, [match]);

  const current = featuredPlayers[index % featuredPlayers.length];
  const meta = getPlayerMeta(current.name, current.teamShort, current.idx);
  const nameParts = current.name.trim().split(' ');
  const firstName = nameParts[0] || current.name;
  const lastName = nameParts.slice(1).join(' ') || meta.team;

  const prev = () => setIndex((i) => (i - 1 + featuredPlayers.length) % featuredPlayers.length);
  const next = () => setIndex((i) => (i + 1) % featuredPlayers.length);

  const homeTeam = match?.teams?.home || { shortName: 'IND', name: 'India' };
  const awayTeam = match?.teams?.away || { shortName: 'AUS', name: 'Australia' };

  return (
    <div className="card-spotlight relative overflow-hidden rounded-3xl p-5 sm:p-6">
      {/* Oversized watermark text behind portrait (like Image 1) */}
      <div className="pointer-events-none select-none absolute inset-x-0 top-6 text-center text-5xl sm:text-6xl font-black uppercase tracking-widest text-white/[0.045] leading-none">
        {current.teamShort} TEAM
      </div>

      {/* Top Tag + Avatar Carousel */}
      <div className="relative z-10 flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          {current.tag}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={prev}
            aria-label="Previous player"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-purple-500/30 hover:border-purple-400/50 transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={next}
            aria-label="Next player"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-purple-500/30 hover:border-purple-400/50 transition cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero Portrait */}
      <div className="relative z-10 flex justify-center my-2">
        <div className="relative">
          <div className="absolute -inset-3 rounded-full bg-gradient-to-tr from-purple-600/35 via-transparent to-amber-400/25 blur-xl" />
          <PlayerAvatar name={current.name} teamShort={current.teamShort} idx={current.idx} size="xl" />
        </div>
      </div>

      {/* Giant Stacked Name + Key Metrics */}
      <div className="relative z-10 mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-[0.22em] text-purple-300">
            {firstName}
          </div>
          <h3 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white leading-none truncate">
            {lastName}
          </h3>
          <div className="mt-1.5 text-[11px] text-slate-400">
            {meta.role} · #{meta.number}
          </div>
        </div>

        <Link
          to={`/match/${match?.matchId || 'demo'}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full pill-gold shadow-lg glow-gold hover:scale-105 transition"
          title="Watch live match"
        >
          <Play className="h-5 w-5 fill-current ml-0.5" />
        </Link>
      </div>

      {/* Inline Strike Rate & Matches Row */}
      <div className="relative z-10 mt-4 flex items-center gap-6 border-t border-white/10 pt-3 text-left">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {current.isBowler ? 'Overs' : 'Strike Rate'}
          </div>
          <div className="text-lg font-extrabold text-amber-300 tabular-nums">
            {current.isBowler ? current.overs : current.balls > 0 ? current.sr : meta.careerSR}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Career Matches
          </div>
          <div className="text-lg font-extrabold text-white tabular-nums">{meta.matches}</div>
        </div>
      </div>

      {/* 3 Crisp Stat Tiles (inspired by Image 1's light tiles) */}
      <div className="relative z-10 mt-4 grid grid-cols-3 gap-2.5">
        {(current.isBowler
          ? [
              { val: current.wickets, lbl: 'WKTS' },
              { val: current.runs, lbl: 'CONC' },
              { val: current.balls, lbl: 'BALLS' },
            ]
          : [
              { val: current.runs, lbl: 'RUNS' },
              { val: current.fours, lbl: '4s' },
              { val: current.sixes, lbl: '6s' },
            ]
        ).map((tile) => (
              <div
                key={tile.lbl}
                className="rounded-2xl bg-slate-100/95 px-3 py-2.5 text-[#140e27] shadow-md flex flex-col justify-between"
              >
                <div className="text-2xl font-black leading-none tabular-nums">{tile.val}</div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span>{tile.lbl}</span>
                  <ArrowRight className="h-3 w-3 text-purple-600" />
                </div>
              </div>
            ))}
      </div>

      {/* Bottom Mini Fixture Bar */}
      <div className="relative z-10 mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-black/35 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <TeamBadge code={homeTeam.shortName} size="sm" />
          <span className="text-xs font-bold text-white">{homeTeam.shortName}</span>
        </div>
        <div className="text-center">
          <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
            {match?.status === 'live' ? 'Live Match' : match?.format || 'T20'}
          </div>
          <div className="text-[10px] text-slate-400">ID: {match?.matchId || 'demo'}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-white">{awayTeam.shortName}</span>
          <TeamBadge code={awayTeam.shortName} size="sm" />
        </div>
      </div>
    </div>
  );
}
