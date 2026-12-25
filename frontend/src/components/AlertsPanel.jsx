import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CheckCheck,
  Trash2,
  X,
  Trophy,
  Flame,
  Target,
  Radio,
  Award,
  Zap,
  AlertCircle,
  CheckCircle2,
  UserPlus,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { matchApi } from '../services/api';
import { formatTime } from '../utils/format';

function getNotificationStyle(type) {
  switch (type) {
    case 'wicket':            return { icon: Flame,        badgeCls: 'bg-rose-500/20 text-rose-300 border-rose-400/50',         dotCls: 'bg-rose-400',    label: 'WICKET'  };
    case 'six':               return { icon: Zap,          badgeCls: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/50', dotCls: 'bg-fuchsia-400', label: 'SIX'     };
    case 'four':              return { icon: Zap,          badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50', dotCls: 'bg-emerald-400', label: 'FOUR'    };
    case 'over_complete':     return { icon: CheckCircle2, badgeCls: 'bg-sky-500/20 text-sky-200 border-sky-400/45',             dotCls: 'bg-sky-400',     label: 'OVER'    };
    case 'prediction_open':   return { icon: Target,       badgeCls: 'bg-amber-400/20 text-amber-200 border-amber-300/50',       dotCls: 'bg-amber-300',   label: 'PREDICT' };
    case 'prediction_result': return { icon: Award,        badgeCls: 'bg-purple-500/25 text-amber-200 border-purple-300/50',     dotCls: 'bg-amber-400',   label: 'POINTS'  };
    case 'match_start':       return { icon: Radio,        badgeCls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45', dotCls: 'bg-emerald-400', label: 'LIVE'    };
    case 'match_complete':    return { icon: Trophy,       badgeCls: 'bg-amber-400/25 text-amber-200 border-amber-300/60',       dotCls: 'bg-amber-300',   label: 'RESULT'  };
    default:                  return { icon: Bell,         badgeCls: 'bg-purple-500/20 text-purple-200 border-purple-400/40',    dotCls: 'bg-purple-400',  label: 'ALERT'   };
  }
}

export default function AlertsButton({
  matchId = null,
  label = 'Alerts',
  compact = false,
  pushEnabled = false,
  onTogglePush = null,
}) {
  const { isAuthenticated } = useAuth();
  const { notifications, unreadCount, markRead, markAllRead, clearAll } = useNotifications();
  const [open, setOpen] = useState(false);
  const [following, setFollowing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');
  const wrapperRef = useRef(null);

  // Filter to match-specific notifications when matchId is provided
  const visibleNotifications = matchId
    ? notifications.filter((n) => n.matchId === matchId).slice(0, 60)
    : notifications.slice(0, 60);

  const matchUnread = matchId
    ? visibleNotifications.filter((n) => !n.read).length
    : unreadCount;

  // Load follow status when matchId is provided
  useEffect(() => {
    if (!matchId || !isAuthenticated) return;
    matchApi.getFollowStatus(matchId)
      .then((res) => setFollowing(Boolean(res.following)))
      .catch(() => {});
  }, [matchId, isAuthenticated]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    const handleKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const handleToggleFollow = async () => {
    if (!matchId || !isAuthenticated || busyAction) return;
    setBusyAction(true);
    setError('');
    try {
      const res = await matchApi.toggleFollow(matchId, !following);
      setFollowing(Boolean(res.following));
    } catch (err) {
      setError(err.friendlyMessage || 'Could not update follow status.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleMarkRead = async (notif) => {
    try { await markRead(notif); } catch { setError('Failed to mark as read.'); }
  };

  const handleMarkAllRead = async () => {
    if (matchUnread === 0 || busyAction) return;
    setBusyAction(true);
    setError('');
    try { await markAllRead(matchId); } catch { setError('Failed to mark all as read.'); } finally { setBusyAction(false); }
  };

  const handleClearAll = async () => {
    if (visibleNotifications.length === 0 || busyAction) return;
    setBusyAction(true);
    setError('');
    try { await clearAll(matchId); } catch { setError('Failed to clear notifications.'); } finally { setBusyAction(false); }
  };

  const displayCount = matchUnread > 99 ? '99+' : matchUnread;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Open match alerts"
        className={`relative inline-flex items-center gap-1.5 rounded-full border transition cursor-pointer ${
          compact ? 'h-9 px-3 text-xs font-bold' : 'px-3 py-1 text-xs font-bold'
        } ${
          open || matchUnread > 0
            ? 'bg-amber-400/20 border-amber-300/60 text-amber-200 hover:bg-amber-400/30'
            : 'bg-black/35 border-white/20 text-slate-200 hover:border-purple-400/60 hover:text-white'
        }`}
      >
        {matchUnread > 0
          ? <BellRing className="h-3.5 w-3.5 text-amber-300 animate-pulse" />
          : <Bell className="h-3.5 w-3.5" />}
        <span className={compact ? 'hidden lg:inline' : 'inline'}>{label}</span>
        {matchUnread > 0 && (
          <span className="inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-sm tabular-nums">
            {displayCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 sm:inset-auto sm:right-0 sm:top-full sm:mt-2.5 z-50 sm:w-[400px] max-h-[80vh] sm:max-h-[540px] flex flex-col overflow-hidden rounded-3xl border border-purple-400/40 bg-[#0f0b22]/98 backdrop-blur-xl shadow-[0_24px_70px_-16px_rgba(0,0,0,0.92)]">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#3a1c71] via-[#26144f] to-[#131232] border-b border-white/15 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl pill-gold shadow-sm">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-black text-white flex items-center gap-2">
                  Match Alerts
                  {matchUnread > 0 && (
                    <span className="rounded-full bg-rose-500/90 px-2 py-0.5 text-[10px] font-black text-white tabular-nums">
                      {displayCount} new
                    </span>
                  )}
                </h4>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-purple-200/80">
                  {matchId ? `Match: ${matchId}` : 'All Followed Matches'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close alerts"
              className="rounded-full bg-black/30 p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="p-6 text-center space-y-3">
              <Bell className="mx-auto h-9 w-9 text-purple-400/70" />
              <div className="text-sm font-bold text-white">Sign in for Live Alerts</div>
              <p className="text-xs text-purple-200/80">
                Follow matches to receive real-time MongoDB-backed alerts for wickets, boundaries, completed overs, and your prediction points.
              </p>
              <div className="flex justify-center gap-2 pt-1">
                <Link to="/login" onClick={() => setOpen(false)} className="rounded-full pill-gold px-4 py-2 text-xs font-black">Login</Link>
                <Link to="/signup" onClick={() => setOpen(false)} className="rounded-full border border-purple-400/40 bg-white/5 px-4 py-2 text-xs font-bold text-white">Sign Up</Link>
              </div>
            </div>
          ) : (
            <>
              {/* Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/30 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5">
                  {matchId && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleToggleFollow}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                        following
                          ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                          : 'bg-purple-500/20 border-purple-400/40 text-purple-100 hover:border-amber-300'
                      }`}
                    >
                      {following
                        ? <><UserCheck className="h-3 w-3" /> Following</>
                        : <><UserPlus className="h-3 w-3" /> Follow Match</>}
                    </button>
                  )}
                  {onTogglePush && (
                    <button
                      type="button"
                      onClick={onTogglePush}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                        pushEnabled
                          ? 'bg-amber-400/20 border-amber-300/50 text-amber-200'
                          : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                      }`}
                    >
                      Push {pushEnabled ? 'On' : 'Off'}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={matchUnread === 0 || busyAction}
                    onClick={handleMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/15 px-2.5 py-1 text-[10px] font-bold text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCheck className="h-3 w-3" /> Read All
                  </button>
                  <button
                    type="button"
                    disabled={visibleNotifications.length === 0 || busyAction}
                    onClick={handleClearAll}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-400/35 px-2.5 py-1 text-[10px] font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" /> Clear All
                  </button>
                </div>
              </div>

              {error && (
                <div className="mx-3 mt-2 flex items-center gap-1.5 rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-[11px] text-rose-200">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Notification List */}
              <div className="flex-1 overflow-y-auto divide-y divide-white/10">
                {visibleNotifications.length === 0 ? (
                  <div className="py-12 px-5 text-center space-y-1.5">
                    <Bell className="mx-auto h-8 w-8 text-purple-400/50" />
                    <div className="text-sm font-bold text-white">No alerts yet</div>
                    <p className="text-xs text-purple-200/70">
                      {matchId && !following
                        ? 'Click "Follow Match" or submit a prediction to receive real-time alerts for wickets, boundaries, overs, and points.'
                        : 'Live match & prediction alerts will appear here in real time.'}
                    </p>
                  </div>
                ) : (
                  visibleNotifications.map((n) => {
                    const style = getNotificationStyle(n.type);
                    const Icon = style.icon;
                    return (
                      <button
                        key={n.id || n._id}
                        type="button"
                        onClick={() => handleMarkRead(n)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 transition cursor-pointer ${
                          n.read
                            ? 'bg-transparent hover:bg-white/[0.04] opacity-75'
                            : 'bg-purple-500/15 hover:bg-purple-500/25'
                        }`}
                      >
                        <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${style.badgeCls}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border ${style.badgeCls}`}>
                                {style.label}
                              </span>
                              <span className="text-xs font-bold text-white truncate">{n.title}</span>
                            </div>
                            {!n.read && <span className={`h-2 w-2 shrink-0 rounded-full ${style.dotCls}`} title="Unread" />}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-200">{n.message}</p>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-purple-200/65 tabular-nums">
                            <span>{n.matchId}</span>
                            <span>{formatTime(n.createdAt)}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Footer link to full page */}
              <div className="border-t border-white/10 bg-black/20 px-4 py-2.5 text-center">
                <Link
                  to="/notifications"
                  onClick={() => setOpen(false)}
                  className="text-xs font-bold text-purple-300 hover:text-amber-300 transition"
                >
                  View all notifications →
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
