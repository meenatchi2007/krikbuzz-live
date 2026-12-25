import { useEffect, useState, useCallback } from 'react';
import { Shield, Play, Square, Zap, Users, Activity, MessageSquare, RefreshCw } from 'lucide-react';
import { adminApi, matchApi } from '../services/api';

const QUICK_OUTCOMES = [
  { id: '', label: 'Random Ball' },
  { id: 'dot', label: 'Dot' },
  { id: '1', label: '1 Run' },
  { id: 'four', label: 'FOUR' },
  { id: 'six', label: 'SIX' },
  { id: 'wide', label: 'Wide' },
  { id: 'noball', label: 'No-Ball' },
  { id: 'wicket', label: 'WICKET' },
];

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const data = await adminApi.overview();
      setOverview(data);
      setError('');
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleAction = async (action, payload = {}) => {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await matchApi.simulate('demo', { action, ...payload });
      if (action === 'start') {
        setMessage(res.alreadyRunning ? 'Simulator is already running.' : 'Automatic simulator started.');
      } else if (action === 'stop') {
        setMessage('Automatic simulator stopped.');
      } else {
        setMessage(`Simulated ${res.simulated} delivery(ies).`);
      }
      await loadOverview();
    } catch (err) {
      setError(err.friendlyMessage || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-purple-200/80">
        Loading admin console...
      </div>
    );
  }

  const sim = overview?.simulator || {};
  const stats = overview?.stats || {};
  const sockets = overview?.sockets || {};

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl pill-gold shadow-lg glow-gold">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">Admin Match Console</h1>
            <p className="text-xs text-purple-200/80">
              Server-enforced admin access · Control simulator &amp; trigger deliveries
            </p>
          </div>
        </div>
        <button
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-950/50 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500/30 cursor-pointer transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
          {message}
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Users, label: 'Registered Users', value: stats.users ?? 0 },
          { icon: Activity, label: 'Deliveries Stored', value: stats.balls ?? 0 },
          { icon: MessageSquare, label: 'Chat / Blocked', value: `${stats.chatMessages ?? 0} / ${stats.rejectedMessages ?? 0}` },
          { icon: Zap, label: 'Live WS Clients', value: sockets.totalClients ?? 0 },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="card-purple rounded-2xl p-4">
            <div className="flex items-center gap-2 text-xs text-purple-200/80 mb-1">
              <Icon className="h-4 w-4 text-amber-300" />
              {label}
            </div>
            <div className="text-2xl font-black text-white tabular-nums">{value}</div>
          </div>
        ))}
      </div>

      {/* Simulator Controls */}
      <div className="card-surface rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-white">Demo Match Simulator</h2>
            <p className="text-xs text-purple-200/80">
              Match ID: <code className="text-amber-300">{sim.matchId || 'demo'}</code> · Interval:{' '}
              {sim.intervalMs || 3000}ms · Status:{' '}
              <strong className={sim.running ? 'text-emerald-300' : 'text-amber-300'}>
                {sim.running ? 'RUNNING' : 'STOPPED'}
              </strong>
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              disabled={busy || sim.running}
              onClick={() => handleAction('start')}
              className="inline-flex items-center gap-1.5 rounded-full pill-gold px-5 py-2 text-sm font-black shadow-md glow-gold hover:brightness-105 disabled:opacity-40 cursor-pointer"
            >
              <Play className="h-4 w-4" />
              Start
            </button>
            <button
              disabled={busy || !sim.running}
              onClick={() => handleAction('stop')}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/45 bg-rose-500/20 px-5 py-2 text-sm font-bold text-rose-200 hover:bg-rose-500/30 disabled:opacity-40 cursor-pointer"
            >
              <Square className="h-4 w-4" />
              Stop
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 pt-4">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-300 mb-3">
            Manual Delivery Trigger (POST /api/matches/demo/simulate)
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_OUTCOMES.map((o) => (
              <button
                key={o.id || 'random'}
                disabled={busy}
                onClick={() => handleAction('ball', { count: 1, outcome: o.id || undefined })}
                className="rounded-full border border-purple-400/30 bg-purple-950/50 px-4 py-2 text-xs font-bold text-white hover:border-amber-400/60 hover:text-amber-300 disabled:opacity-50 transition cursor-pointer"
              >
                {o.label}
              </button>
            ))}
            <button
              disabled={busy}
              onClick={() => handleAction('ball', { count: 6 })}
              className="rounded-full pill-purple px-4 py-2 text-xs font-bold shadow-md hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
            >
              Simulate 6 Balls
            </button>
          </div>
        </div>
      </div>

      {/* Matches List */}
      <div className="card-surface rounded-3xl p-6">
        <h2 className="text-lg font-black text-white mb-4">Managed Matches</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-purple-500/20 text-[11px] font-bold uppercase tracking-wider text-purple-300">
                <th className="py-2 pr-3">Match ID</th>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Score</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Seq #</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] tabular-nums">
              {(overview?.matches || []).map((m) => (
                <tr key={m.matchId} className="text-slate-200">
                  <td className="py-2.5 pr-3 font-mono text-amber-300">{m.matchId}</td>
                  <td className="py-2.5 pr-3 font-semibold text-white">{m.title}</td>
                  <td className="py-2.5 pr-3">
                    {m.battingTeam} {m.currentScore?.runs}/{m.currentScore?.wickets} ({m.overs})
                  </td>
                  <td className="py-2.5 pr-3 uppercase text-xs font-bold text-emerald-300">
                    {m.status}
                  </td>
                  <td className="py-2.5 text-right text-purple-200">#{m.sequenceCounter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
