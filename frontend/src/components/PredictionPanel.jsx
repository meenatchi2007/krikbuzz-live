import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Target, Lock, CheckCircle2, History, AlertCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { matchApi } from '../services/api';

const BUCKETS = [
  { id: '0-5', label: '0–5', unit: 'Runs', desc: 'Quiet over', accent: 'from-slate-700/60 to-purple-900/40' },
  { id: '6-10', label: '6–10', unit: 'Runs', desc: 'Steady flow', accent: 'from-purple-700/60 to-indigo-900/60' },
  { id: '11+', label: '11+', unit: 'Runs', desc: 'Big over', accent: 'from-amber-500/35 to-purple-900/60' },
];

export default function PredictionPanel({ matchId, match, onPredictionScored }) {
  const { isAuthenticated } = useAuth();
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const targetInnings = match?.predictionState?.innings ?? match?.currentInnings ?? 1;
  const targetOver = match?.predictionState?.over ?? (match?.currentOver ? match.currentOver + 1 : 2);
  const isOpen = Boolean(match?.predictionState?.open);

  const loadPredictions = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const data = await matchApi.getMyPredictions(matchId);
      setPredictions(data.predictions || []);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to load predictions.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    loadPredictions();
  }, [loadPredictions, match?.completedOvers, match?.cycle, onPredictionScored]);

  const activePrediction = predictions.find(
    (p) =>
      p.cycle === (match?.cycle || 1) &&
      p.innings === targetInnings &&
      p.over === targetOver
  );

  const handlePredict = async (bucket) => {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const data = await matchApi.submitPrediction(matchId, {
        innings: targetInnings,
        over: targetOver,
        bucket,
      });
      setPredictions((prev) => [data.prediction, ...prev]);
      setSuccess(`Locked in: ${bucket} runs for Innings ${targetInnings}, Over ${targetOver}.`);
    } catch (err) {
      setError(err.friendlyMessage || 'Could not submit prediction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card-purple rounded-3xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl pill-gold shadow-md glow-gold">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">Predict Next Over</h3>
              <p className="text-[11px] text-purple-200/85">
                Exact: <strong className="text-amber-300">10 pts</strong> · Adjacent:{' '}
                <strong className="text-fuchsia-300">3 pts</strong>
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-black/35 px-3 py-1 text-[11px] font-bold text-purple-100 tabular-nums">
            {isOpen ? (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Inn {targetInnings} · Ov {targetOver} Open
              </>
            ) : (
              <>
                <Lock className="h-3 w-3 text-amber-300" />
                Locked
              </>
            )}
          </span>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-2xl border border-white/10 bg-black/30 p-5 text-center">
            <Sparkles className="mx-auto h-6 w-6 text-amber-300 mb-2" />
            <p className="text-xs sm:text-sm text-purple-100">
              Sign in to predict runs for the next over and win leaderboard points.
            </p>
            <div className="mt-3.5 flex justify-center gap-2">
              <Link
                to="/login"
                className="rounded-full pill-gold px-4 py-2 text-xs font-black shadow-md hover:brightness-105 transition"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="rounded-full border border-purple-400/40 bg-white/5 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500/25 transition"
              >
                Sign Up
              </Link>
            </div>
          </div>
        ) : (
          <>
            {match?.predictionState?.currentOverLocked && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Over {match.currentOver} is live &amp; locked. Predicting{' '}
                  <strong className="text-white">Over {targetOver}</strong>.
                </span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {BUCKETS.map((b) => {
                const selected = activePrediction?.bucket === b.id;
                const disabled = !isOpen || submitting || Boolean(activePrediction);
                return (
                  <button
                    key={b.id}
                    disabled={disabled}
                    onClick={() => handlePredict(b.id)}
                    className={`relative rounded-2xl border px-3 py-3.5 text-center transition ${
                      selected
                        ? 'pill-gold border-amber-300 shadow-lg glow-gold'
                        : disabled
                        ? 'border-white/10 bg-black/25 text-slate-400 opacity-60 cursor-not-allowed'
                        : `border-purple-400/30 bg-gradient-to-b ${b.accent} text-white hover:border-amber-300/70 hover:-translate-y-0.5 cursor-pointer`
                    }`}
                  >
                    <div className="text-xl font-black leading-none tabular-nums">{b.label}</div>
                    <div className={`mt-1 text-[10px] font-bold uppercase tracking-wider ${selected ? 'text-slate-900' : 'text-purple-200/80'}`}>
                      {b.unit}
                    </div>
                    <div className={`mt-1 text-[10px] ${selected ? 'text-slate-900/85 font-semibold' : 'text-slate-300/75'}`}>
                      {selected ? 'Locked ✓' : b.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            {success && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {success}
              </div>
            )}
          </>
        )}
      </div>

      {/* Prediction History */}
      {isAuthenticated && (
        <div className="card-surface rounded-3xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <History className="h-4 w-4 text-purple-300" />
            <h4 className="text-sm font-bold text-white">Your Predictions</h4>
          </div>

          {loading ? (
            <div className="py-5 text-center text-xs text-slate-400">Loading history...</div>
          ) : predictions.length === 0 ? (
            <div className="py-5 text-center text-xs text-slate-400">
              No predictions yet. Pick a bucket before the next over begins!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-purple-500/20 text-[10px] font-bold uppercase tracking-wider text-purple-300">
                    <th className="py-2 pr-2">Over</th>
                    <th className="py-2 pr-2">Pick</th>
                    <th className="py-2 pr-2">Actual</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {predictions.slice(0, 10).map((p) => (
                    <tr key={p._id} className="text-slate-200">
                      <td className="py-2 pr-2 font-semibold">
                        {p.innings}.{p.over}
                      </td>
                      <td className="py-2 pr-2 font-bold text-amber-300">{p.bucket}</td>
                      <td className="py-2 pr-2 text-slate-400">
                        {p.actualRuns !== null && p.actualRuns !== undefined
                          ? `${p.actualRuns}`
                          : '—'}
                      </td>
                      <td className="py-2 pr-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                            p.status === 'scored'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : p.status === 'locked'
                              ? 'bg-amber-400/20 text-amber-200'
                              : 'bg-purple-500/20 text-purple-200'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2 text-right font-black">
                        {p.points !== null && p.points !== undefined ? (
                          <span
                            className={
                              p.points === 10
                                ? 'text-amber-300'
                                : p.points === 3
                                ? 'text-fuchsia-300'
                                : 'text-slate-500'
                            }
                          >
                            +{p.points}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
