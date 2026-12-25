import TeamBadge from './TeamBadge';
import { calcStrikeRate, calcEconomy } from '../utils/format';

export default function ScorecardPanel({ match }) {
  if (!match) return null;
  const inningsList = match.inningsData || [];

  if (inningsList.length === 0) {
    return (
      <div className="card-surface rounded-2xl p-8 text-center text-sm text-slate-400">
        No scorecard data recorded yet.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {inningsList.map((inn) => {
        const batTeam = match.teams?.[inn.battingTeamKey] || { name: inn.battingTeamKey, shortName: 'BAT' };
        const bowlTeam = match.teams?.[inn.bowlingTeamKey] || { name: inn.bowlingTeamKey, shortName: 'BWL' };
        const extras = inn.extras || {};

        return (
          <div key={inn.inningsNumber} className="overflow-hidden rounded-3xl border border-purple-400/25 shadow-xl bg-[#110e24]">
            {/* Scorecard Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-purple-900/75 via-indigo-900/60 to-slate-900/80 px-5 py-3.5 border-b border-white/10">
              <div className="flex items-center gap-3">
                <TeamBadge code={batTeam.shortName} size="sm" />
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white">
                    Innings {inn.inningsNumber} · {batTeam.name}
                  </h3>
                  <p className="text-[11px] text-purple-200/80">vs {bowlTeam.name}</p>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <span className="text-xl font-black text-amber-300">
                  {inn.runs}/{inn.wickets}
                </span>
                <span className="ml-2 text-xs text-purple-200">({inn.overs} ov)</span>
              </div>
            </div>

            {/* Clean High-Contrast Batting Table (inspired by Image 1 phone 3 & Image 2) */}
            <div className="p-3 sm:p-4 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-purple-500/20 text-[11px] font-bold uppercase tracking-wider text-purple-300">
                    <th className="py-2.5 pl-2 pr-3">Batter</th>
                    <th className="py-2.5 px-2 text-right">R</th>
                    <th className="py-2.5 px-2 text-right">B</th>
                    <th className="py-2.5 px-2 text-right">4s</th>
                    <th className="py-2.5 px-2 text-right">6s</th>
                    <th className="py-2.5 pl-2 pr-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {(inn.battingStats || []).map((b, i) => (
                    <tr
                      key={b.name}
                      className={i % 2 === 0 ? 'bg-white/[0.02]' : 'bg-transparent'}
                    >
                      <td className="py-2.5 pl-2 pr-3">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <span>{b.name}</span>
                          {!b.out && match.striker === b.name && (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {b.out ? b.dismissal : 'not out'}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-black text-amber-300">{b.runs}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{b.balls}</td>
                      <td className="py-2.5 px-2 text-right text-emerald-300">{b.fours}</td>
                      <td className="py-2.5 px-2 text-right text-fuchsia-300">{b.sixes}</td>
                      <td className="py-2.5 pl-2 pr-2 text-right text-slate-200">
                        {calcStrikeRate(b.runs, b.balls)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3.5 py-2 text-xs text-slate-300 tabular-nums">
                <span className="font-semibold text-purple-200">Extras</span>
                <span>
                  <strong className="text-white">{extras.total || 0}</strong> (W {extras.wides || 0}, NB{' '}
                  {extras.noBalls || 0}, B {extras.byes || 0}, LB {extras.legByes || 0})
                </span>
              </div>
            </div>

            {/* Bowling Table */}
            <div className="border-t border-white/10 p-3 sm:p-4 overflow-x-auto bg-black/20">
              <div className="mb-2 pl-2 text-[11px] font-bold uppercase tracking-wider text-purple-300">
                Bowling · {bowlTeam.name}
              </div>
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-purple-500/20 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2 pl-2 pr-3">Bowler</th>
                    <th className="py-2 px-2 text-right">O</th>
                    <th className="py-2 px-2 text-right">R</th>
                    <th className="py-2 px-2 text-right">W</th>
                    <th className="py-2 px-2 text-right">WD</th>
                    <th className="py-2 px-2 text-right">NB</th>
                    <th className="py-2 pl-2 pr-2 text-right">Eco</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {(inn.bowlingStats || []).map((bw) => (
                    <tr key={bw.name}>
                      <td className="py-2.5 pl-2 pr-3 font-semibold text-white">{bw.name}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{bw.overs}</td>
                      <td className="py-2.5 px-2 text-right text-slate-300">{bw.runsConceded}</td>
                      <td className="py-2.5 px-2 text-right font-black text-rose-400">{bw.wickets}</td>
                      <td className="py-2.5 px-2 text-right text-slate-400">{bw.wides}</td>
                      <td className="py-2.5 px-2 text-right text-slate-400">{bw.noBalls}</td>
                      <td className="py-2.5 pl-2 pr-2 text-right text-sky-300">
                        {calcEconomy(bw.runsConceded, bw.legalBalls)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {inn.fallOfWickets?.length > 0 && (
              <div className="border-t border-white/10 px-5 py-3 text-xs text-slate-300">
                <span className="font-bold text-amber-300 mr-2">Fall of Wickets:</span>
                {inn.fallOfWickets
                  .map((f) => `${f.wicket}-${f.score} (${f.batsman}, ${f.over})`)
                  .join(' · ')}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
