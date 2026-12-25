import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CheckCheck,
  Trash2,
  Flame,
  Zap,
  Target,
  Radio,
  Award,
  Trophy,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Filter,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { formatTime } from '../utils/format';

const TYPE_META = {
  wicket:            { icon: Flame,        badge: 'bg-rose-500/20 text-rose-300 border-rose-400/50',         dot: 'bg-rose-400',    label: 'WICKET'  },
  six:               { icon: Zap,          badge: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/50', dot: 'bg-fuchsia-400', label: 'SIX'     },
  four:              { icon: Zap,          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50', dot: 'bg-emerald-400', label: 'FOUR'    },
  over_complete:     { icon: CheckCircle2, badge: 'bg-sky-500/20 text-sky-200 border-sky-400/45',             dot: 'bg-sky-400',     label: 'OVER'    },
  prediction_open:   { icon: Target,       badge: 'bg-amber-400/20 text-amber-200 border-amber-300/50',       dot: 'bg-amber-300',   label: 'PREDICT' },
  prediction_result: { icon: Award,        badge: 'bg-purple-500/25 text-amber-200 border-purple-300/50',     dot: 'bg-amber-400',   label: 'POINTS'  },
  match_start:       { icon: Radio,        badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45', dot: 'bg-emerald-400', label: 'LIVE'    },
  match_complete:    { icon: Trophy,       badge: 'bg-amber-400/25 text-amber-200 border-amber-300/60',       dot: 'bg-amber-300',   label: 'RESULT'  },
};

const FILTERS = [
  { id: 'all',               label: 'All'        },
  { id: 'wicket',            label: 'Wickets'    },
  { id: 'six',               label: 'Sixes'      },
  { id: 'four',              label: 'Fours'      },
  { id: 'over_complete',     label: 'Overs'      },
  { id: 'prediction_open',   label: 'Predict'    },
  { id: 'prediction_result', label: 'Points'     },
  { id: 'match_start',       label: 'Match Start'},
  { id: 'match_complete',    label: 'Results'    },
];

function getMeta(type) {
  return TYPE_META[type] || { icon: Bell, badge: 'bg-purple-500/20 text-purple-200 border-purple-400/40', dot: 'bg-purple-400', label: 'ALERT' };
}

function formatRelativeTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return formatTime(ts);
}

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  const { notifications, unreadCount, loading, load, markRead, markAllRead, clearAll } = useNotifications();
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const handleRefresh = async () => {
    setRefreshing(true);
    try { await load(); } catch { setError('Could not refresh.'); } finally { setRefreshing(false); }
  };

  const handleMarkRead = async (notif) => {
    try { await markRead(notif); } catch { setError('Failed to mark as read.'); }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || busyAction) return;
    setBusyAction(true);
    setError('');
    try { await markAllRead(null); } catch { setError('Failed to mark all as read.'); } finally { setBusyAction(false); }
  };

  const handleClearAll = async () => {
    if (notifications.length === 0 || busyAction) return;
    setBusyAction(true);
    setError('');
    try { await clearAll(null); } catch { setError('Failed to clear notifications.'); } finally { setBusyAction(false); }
  };

  const filtered = activeFilter === 'all'
    ? notifications
    : notifications.filter((n) => n.type === activeFilter);

  const displayCount = unreadCount > 99 ? '99+' : unreadCount;

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-4">
        <Bell className="mx-auto h-12 w-12 text-purple-400/60" />
        <h2 className="text-xl font-black text-white">Sign in to see your alerts</h2>
        <p className="text-sm text-purple-200/80">Real-time match notifications are stored per user in MongoDB.</p>
        <div className="flex justify-center gap-3 pt-2">
          <Link to="/login" className="rounded-full pill-gold px-6 py-2.5 text-sm font-black">Login</Link>
          <Link to="/signup" className="rounded-full border border-purple-400/40 bg-white/5 px-6 py-2.5 text-sm font-bold text-white">Sign Up</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8 space-y-5">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl pill-gold shadow-lg glow-gold">
            {unreadCount > 0 ? <BellRing className="h-5 w-5 animate-pulse" /> : <Bell className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              Notifications
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-xs font-black text-white tabular-nums">
                  {displayCount} new
                </span>
              )}
            </h1>
            <p className="text-xs text-purple-200/70 mt-0.5">Real-time match alerts · stored in MongoDB per user</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={refreshing || loading}
            title="Refresh"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-40 transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || busyAction}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mark All Read</span>
          </button>
          <button
            onClick={handleClearAll}
            disabled={notifications.length === 0 || busyAction}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/20 disabled:opacity-40 transition cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Clear All</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <Filter className="h-3.5 w-3.5 text-purple-300/70 shrink-0 ml-0.5" />
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setActiveFilter(f.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              activeFilter === f.id
                ? 'pill-gold shadow-sm'
                : 'bg-white/5 border border-purple-400/20 text-slate-300 hover:bg-purple-500/20 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Notification List */}
      <div className="card-surface rounded-3xl overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <span className="text-sm text-purple-200/70">Loading notifications...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-6 text-center gap-3">
            <Bell className="h-10 w-10 text-purple-400/40" />
            <div className="text-base font-bold text-white">
              {activeFilter === 'all' ? 'No notifications yet' : `No ${activeFilter.replace('_', ' ')} alerts`}
            </div>
            <p className="text-sm text-purple-200/65 max-w-xs">
              {activeFilter === 'all'
                ? 'Follow a match or submit a prediction to start receiving real-time alerts for wickets, boundaries, overs, and your prediction points.'
                : 'Switch to "All" to see every notification, or follow a match to receive this type of alert.'}
            </p>
            <Link to="/match/demo" className="mt-2 rounded-full pill-gold px-5 py-2 text-xs font-black shadow-md glow-gold">
              Go to Live Match
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.07]">
            {filtered.map((n) => {
              const meta = getMeta(n.type);
              const Icon = meta.icon;
              return (
                <li key={n.id || n._id}>
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n)}
                    className={`w-full text-left px-5 py-4 flex items-start gap-4 transition cursor-pointer group ${
                      n.read ? 'hover:bg-white/[0.03] opacity-70' : 'bg-purple-500/10 hover:bg-purple-500/20'
                    }`}
                  >
                    <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border ${meta.badge}`}>
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border ${meta.badge}`}>
                            {meta.label}
                          </span>
                          <span className="text-sm font-bold text-white leading-snug">{n.title}</span>
                        </div>
                        {!n.read && <span className={`h-2 w-2 shrink-0 rounded-full mt-1.5 ${meta.dot}`} title="Unread" />}
                      </div>

                      <p className="mt-1 text-sm text-slate-300 leading-relaxed">{n.message}</p>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-purple-200/55 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Radio className="h-3 w-3" />
                          {n.matchId}
                        </span>
                        <span title={new Date(n.createdAt).toLocaleString()}>
                          {formatRelativeTime(n.createdAt)}
                        </span>
                        <span className="text-purple-300/40">
                          {new Date(n.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          {' · '}
                          {formatTime(n.createdAt)}
                        </span>
                        {!n.read && (
                          <span className="text-purple-300/60 group-hover:text-emerald-300 transition text-[10px] font-semibold">
                            click to mark read
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <p className="text-center text-xs text-purple-200/50 tabular-nums">
          Showing {filtered.length} notification{filtered.length !== 1 ? 's' : ''}
          {activeFilter !== 'all' ? ` · filtered by "${activeFilter.replace('_', ' ')}"` : ''}
          {unreadCount > 0 ? ` · ${unreadCount} unread` : ' · all read'}
        </p>
      )}
    </div>
  );
}
