import { Sparkles, Clock } from 'lucide-react';
import { getBallBadge, formatTime } from '../utils/format';

export default function BallByBallFeed({ balls = [], summaries = [] }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  return (
    <div className="space-y-4">
      {summaries.length > 0 && (
        <div className="space-y-3">
          {summaries.map((sum) => (
            <div
              key={`${sum.innings}-${sum.cycle}`}
              className="card-purple rounded-2xl p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <h4 className="text-sm font-black text-white">
                    AI Innings {sum.innings} Summary · {sum.battingTeam} ({sum.scoreText})
                  </h4>
                </div>
                <span className="rounded-full bg-amber-400/15 border border-amber-400/35 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-200">
                  {sum.source === 'ai' ? 'Gemini AI' : 'Match Facts'}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {(sum.highlights || []).map((h, i) => (
                  <div key={i} className="rounded-xl bg-black/35 border border-white/10 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      {h.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-100">{h.text}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {ordered.length === 0 ? (
        <div className="card-surface rounded-2xl p-10 text-center text-slate-400">
          <Clock className="mx-auto h-8 w-8 mb-2 text-purple-400/50" />
          <p className="text-sm">Waiting for live deliveries from the automatic ball simulator...</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {ordered.map((ball) => {
            const badge = getBallBadge(ball);
            return (
              <div
                key={ball.seq}
                className={`card-surface rounded-2xl p-3.5 sm:p-4 transition ${
                  ball.wicket?.fell
                    ? 'border-rose-500/55 bg-gradient-to-r from-rose-950/40 to-transparent'
                    : ball.deliveryType === 'six'
                    ? 'border-fuchsia-500/55 bg-gradient-to-r from-purple-950/50 to-transparent'
                    : ball.deliveryType === 'four'
                    ? 'border-emerald-500/45 bg-gradient-to-r from-emerald-950/35 to-transparent'
                    : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center gap-1 shrink-0 w-12">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full border text-sm tabular-nums ${badge.cls}`}
                    >
                      {badge.label}
                    </div>
                    <span className="text-[11px] font-bold text-purple-200 tabular-nums">
                      {ball.overLabel}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold text-white">
                        {ball.bowler}{' '}
                        <span className="font-normal text-purple-300/75">to</span>{' '}
                        {ball.batsman}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                        <span>#{ball.seq}</span>
                        <span>·</span>
                        <span>{formatTime(ball.timestamp)}</span>
                        {ball.commentarySource === 'ai' && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-purple-500/25 border border-purple-400/40 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                            <Sparkles className="h-2.5 w-2.5 text-amber-300" /> AI
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                      {ball.commentary}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                      <span>Inn {ball.innings}</span>
                      <span>·</span>
                      <span>Over {ball.over}</span>
                      <span>·</span>
                      <span className="font-semibold text-amber-300">
                        +{ball.totalRuns} run{ball.totalRuns === 1 ? '' : 's'}
                      </span>
                      {ball.extras?.type && ball.extras.type !== 'none' && (
                        <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-amber-200 font-bold uppercase text-[10px]">
                          {ball.extras.type}
                        </span>
                      )}
                      {ball.scoreSnapshot && (
                        <span className="ml-auto font-bold text-white">
                          {ball.scoreSnapshot.battingTeam} {ball.scoreSnapshot.runs}/
                          {ball.scoreSnapshot.wickets}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
