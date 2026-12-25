import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Radio, RefreshCw } from 'lucide-react';
import { matchApi } from '../services/api';
import { createMatchSocket } from '../services/socket';
import LeaderboardPanel from '../components/LeaderboardPanel';

export default function LeaderboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await matchApi.getLeaderboard('demo');
      setData(res);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    const socket = createMatchSocket('demo', () => 0);
    socket.on('leaderboard', () => load());
    socket.on('over_complete', () => load());
    return () => socket.disconnect();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200/85">
          Match ID: <span className="text-amber-300">demo</span> · Live Prediction Standings
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20 disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/match/demo"
            className="inline-flex items-center gap-1.5 rounded-full pill-gold px-5 py-2 text-xs sm:text-sm font-black uppercase tracking-wider shadow-md glow-gold hover:brightness-105 transition"
          >
            <Radio className="h-4 w-4" />
            Live Match
          </Link>
        </div>
      </div>

      <LeaderboardPanel data={data} loading={loading} />
    </div>
  );
}
