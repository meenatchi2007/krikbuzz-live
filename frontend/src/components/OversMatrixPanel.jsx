import { useMemo } from 'react';
import { LayoutGrid, Clock } from 'lucide-react';
import { getBallBadge } from '../utils/format';

export default function OversMatrixPanel({ balls = [], match }) {
  // Group deliveries by (innings, over), newest over first — inspired by Image 2 phone 3
  const overGroups = useMemo(() => {
    const map = new Map();
    for (const ball of balls) {
      const key = `${ball.innings}-${ball.over}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          innings: ball.innings,
          over: ball.over,
          runs: 0,
          wickets: 0,
          bowler: ball.bowler,
          deliveries: [],
        });
      }
      const g = map.get(key);
      g.runs += ball.totalRuns || 0;
      if (ball.wicket?.fell) g.wickets += 1;
      g.deliveries.push(ball);
    }

    return [...map.values()]
      .map((g) => ({
        ...g,
        deliveries: g.deliveries.sort((a, b) => a.seq - b.seq),
      }))
      .sort((a, b) => b.innings - a.innings || b.over - a.over);
  }, [balls]);

  return (
    <div className="card-surface rounded-2xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-purple-950/35 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <LayoutGrid className="h-4 w-4 text-purple-300" />
          <h3 className="text-sm sm:text-base font-bold text-white">Over-by-Over Ball Matrix</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" /> 0
          </span>
          <span className="inline-flex items-center gap-1 text-slate-200">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-400/60" /> 1–3
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> 4
          </span>
          <span className="inline-flex items-center gap-1 text-fuchsia-300">
            <span className="h-2.5 w-2.5 rounded-full bg-fuchsia-500" /> 6
          </span>
          <span className="inline-flex items-center gap-1 text-rose-300">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> W
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> WD/NB
          </span>
        </div>
      </div>

      {overGroups.length === 0 ? (
        <div className="p-10 text-center text-slate-400">
          <Clock className="mx-auto h-8 w-8 mb-2 text-purple-400/50" />
          <p className="text-sm">Over matrix will populate as deliveries arrive.</p>
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {overGroups.map((group) => (
            <div
              key={group.key}
              className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3.5 hover:bg-purple-500/[0.06] transition"
            >
              <div className="flex sm:flex-col items-baseline sm:items-start justify-between sm:w-28 shrink-0">
                <div className="text-sm font-bold text-white tabular-nums">
                  Over {group.over}
                  {match?.currentInnings > 1 && (
                    <span className="ml-1.5 text-[10px] font-semibold text-purple-300">
                      Inn {group.innings}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-amber-300 tabular-nums">
                  {group.runs} run{group.runs === 1 ? '' : 's'}
                  {group.wickets > 0 ? ` · ${group.wickets}W` : ''}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-1">
                {group.deliveries.map((ball) => {
                  const badge = getBallBadge(ball);
                  return (
                    <div
                      key={ball.seq}
                      title={`#${ball.seq} (${ball.overLabel}) ${ball.batsman}: ${ball.commentary}`}
                      className={`flex h-9 min-w-9 px-2 items-center justify-center rounded-full border text-xs tabular-nums transition hover:scale-110 ${badge.cls}`}
                    >
                      {badge.label}
                    </div>
                  );
                })}
              </div>

              <div className="text-[11px] text-slate-400 sm:text-right sm:w-32 truncate">
                {group.bowler}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
