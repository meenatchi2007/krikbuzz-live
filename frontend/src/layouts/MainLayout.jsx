import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Radio,
  Trophy,
  User,
  Shield,
  LogOut,
  LogIn,
  Menu,
  X,
  WifiOff,
  LayoutDashboard,
  Bell,
  BellRing,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useNotificationCount } from '../hooks/useNotificationCount';

export default function MainLayout({ children }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const { unreadCount } = useNotificationCount();
  const displayCount = unreadCount > 99 ? '99+' : unreadCount;

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${
      isActive
        ? 'pill-gold shadow-md glow-gold'
        : 'text-slate-300 hover:bg-purple-500/15 hover:text-white border border-transparent'
    }`;

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      {!online && (
        <div className="bg-amber-500/15 border-b border-amber-400/40 px-4 py-2 text-center text-xs sm:text-sm text-amber-200 flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>You are offline. Showing the last cached scorecard where available.</span>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-purple-500/20 bg-[#0b0818]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-purple-600 text-slate-950 shadow-lg shadow-purple-500/30">
              <Radio className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="text-base font-black tracking-tight text-white">
                Krik<span className="text-amber-400">buzz</span>{' '}
                <span className="text-purple-400 font-bold">Live</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-purple-300/75">
                AI Cricket Centre
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5">
            <NavLink to="/dashboard" className={navLinkClass}>
              <LayoutDashboard className="h-4 w-4" />
              Home
            </NavLink>
            <NavLink to="/match/demo" className={navLinkClass}>
              <span className="relative flex h-2 w-2">
                <span className="live-dot-ring relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Live Match
            </NavLink>
            <NavLink to="/leaderboard" className={navLinkClass}>
              <Trophy className="h-4 w-4" />
              Leaderboard
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/profile" className={navLinkClass}>
                <User className="h-4 w-4" />
                Profile
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                <Shield className="h-4 w-4" />
                Admin
              </NavLink>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated && (
              <Link
                to="/notifications"
                aria-label="Notifications"
                className={`relative inline-flex items-center gap-1.5 rounded-full border transition cursor-pointer px-3 py-1 text-xs font-bold ${
                  unreadCount > 0
                    ? 'bg-amber-400/20 border-amber-300/60 text-amber-200 hover:bg-amber-400/30'
                    : 'bg-black/35 border-white/20 text-slate-200 hover:border-purple-400/60 hover:text-white'
                }`}
              >
                {unreadCount > 0
                  ? <BellRing className="h-3.5 w-3.5 text-amber-300 animate-pulse" />
                  : <Bell className="h-3.5 w-3.5" />}
                <span>Alerts</span>
                {unreadCount > 0 && (
                  <span className="inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white tabular-nums">
                    {displayCount}
                  </span>
                )}
              </Link>
            )}
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  className="flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-950/50 pl-1.5 pr-3.5 py-1 text-sm hover:border-amber-400/50 transition"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-purple-500 text-xs font-black text-slate-950">
                    {(user?.name || 'U')[0].toUpperCase()}
                  </div>
                  <span className="max-w-[120px] truncate font-semibold text-white">
                    {user?.name}
                  </span>
                  {isAdmin && (
                    <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      Admin
                    </span>
                  )}
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-slate-300 hover:border-rose-400/50 hover:text-rose-300 transition cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 rounded-full border border-purple-400/30 bg-white/5 px-4 py-1.5 text-sm font-semibold text-slate-100 hover:bg-purple-500/20 transition"
                >
                  <LogIn className="h-4 w-4" />
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="rounded-full pill-purple px-4 py-1.5 text-sm font-bold shadow-lg shadow-purple-600/30 hover:brightness-110 transition"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            {isAuthenticated && (
              <Link
                to="/notifications"
                aria-label="Notifications"
                className={`relative inline-flex items-center gap-1.5 rounded-full border transition cursor-pointer h-9 px-3 text-xs font-bold ${
                  unreadCount > 0
                    ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                    : 'bg-black/35 border-white/20 text-slate-200'
                }`}
              >
                {unreadCount > 0
                  ? <BellRing className="h-3.5 w-3.5 text-amber-300 animate-pulse" />
                  : <Bell className="h-3.5 w-3.5" />}
                {unreadCount > 0 && (
                  <span className="inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white tabular-nums">
                    {displayCount}
                  </span>
                )}
              </Link>
            )}
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-xl border border-purple-400/30 bg-purple-950/40 p-2 text-slate-200 hover:text-white cursor-pointer"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-purple-500/20 bg-[#0d0920] px-4 py-3 space-y-1.5">
            <NavLink to="/dashboard" onClick={() => setMenuOpen(false)} className={navLinkClass}>
              <LayoutDashboard className="h-4 w-4" />
              Home
            </NavLink>
            <NavLink to="/match/demo" onClick={() => setMenuOpen(false)} className={navLinkClass}>
              <Radio className="h-4 w-4" />
              Live Match
            </NavLink>
            <NavLink to="/leaderboard" onClick={() => setMenuOpen(false)} className={navLinkClass}>
              <Trophy className="h-4 w-4" />
              Leaderboard
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/notifications" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                <Bell className="h-4 w-4" />
                Notifications
                {unreadCount > 0 && (
                  <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white tabular-nums">
                    {displayCount}
                  </span>
                )}
              </NavLink>
            )}
            {isAuthenticated && (
              <NavLink to="/profile" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                <User className="h-4 w-4" />
                Profile
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" onClick={() => setMenuOpen(false)} className={navLinkClass}>
                <Shield className="h-4 w-4" />
                Admin
              </NavLink>
            )}
            <div className="pt-2 border-t border-white/10 flex gap-2">
              {isAuthenticated ? (
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 py-2 text-sm text-rose-200"
                >
                  <LogOut className="h-4 w-4" />
                  Logout ({user?.name})
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 text-center rounded-full border border-purple-400/30 py-2 text-sm font-semibold text-slate-100"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 text-center rounded-full pill-gold py-2 text-sm font-bold"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-purple-500/15 bg-[#080614] py-5 text-xs text-slate-400">
        <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} Krikbuzz Live · Real-Time AI Cricket Match Centre</span>
          <span className="flex items-center gap-2">
            <span className={`inline-block h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            {online ? 'Online · PWA Offline Ready' : 'Offline Mode Active'}
          </span>
        </div>
      </footer>
    </div>
  );
}
