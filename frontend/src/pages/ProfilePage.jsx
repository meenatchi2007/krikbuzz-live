import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { User, Mail, Shield, Trophy, Target, CheckCircle2, Radio } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, stats, refreshProfile } = useAuth();

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="card-purple rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-5">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl pill-gold text-2xl font-black shadow-lg glow-gold">
          {(user?.name || 'U')[0].toUpperCase()}
        </div>
        <div className="text-center sm:text-left flex-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h1 className="text-2xl font-black text-white">{user?.name}</h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                user?.role === 'admin'
                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                  : 'bg-purple-500/25 text-purple-200 border border-purple-400/40'
              }`}
            >
              {user?.role}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm text-purple-200/80">
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3.5 w-3.5 text-amber-300" />
              {user?.email}
            </span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-purple-300" />
              Member since {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
            </span>
          </div>
        </div>
        {user?.role === 'admin' && (
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/15 px-4 py-2 text-sm font-bold text-amber-200 hover:bg-amber-400/25 transition"
          >
            <Shield className="h-4 w-4" />
            Admin Panel
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { icon: Trophy, label: 'Total Points', value: stats?.totalPoints ?? 0, color: 'text-amber-300' },
          { icon: CheckCircle2, label: 'Exact Calls', value: stats?.correctPredictions ?? 0, color: 'text-emerald-300' },
          { icon: Target, label: 'Predictions', value: stats?.totalPredictions ?? 0, color: 'text-purple-300' },
          { icon: Radio, label: 'Accuracy', value: `${stats?.accuracy ?? 0}%`, color: 'text-white' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="card-surface rounded-2xl p-4 text-center">
            <Icon className={`mx-auto h-5 w-5 mb-2 ${color}`} />
            <div className={`text-2xl font-black tabular-nums ${color}`}>{value}</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/70 mt-1">
              {label}
            </div>
          </div>
        ))}
      </div>

      <div className="card-surface rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Match Participation</h2>
          <p className="text-sm text-purple-200/80">
            You have predicted across{' '}
            <strong className="text-amber-300">{stats?.matchesPlayed ?? 0}</strong> match(es).
          </p>
        </div>
        <Link
          to="/match/demo"
          className="rounded-full pill-gold px-5 py-2.5 text-sm font-black shadow-md glow-gold hover:brightness-105 transition"
        >
          Jump to Live Match
        </Link>
      </div>
    </div>
  );
}
