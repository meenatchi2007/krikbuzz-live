import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
  ClipboardList,
  Radio,
  LayoutGrid,
  Users,
} from 'lucide-react';
import { matchApi } from '../services/api';
import { createMatchSocket } from '../services/socket';
import { saveScorecardCache, loadScorecardCache } from '../utils/offlineCache';
import {
  enableWicketNotifications,
  showLocalWicketNotification,
} from '../utils/notifications';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import LiveScoreboard from '../components/LiveScoreboard';
import BallByBallFeed from '../components/BallByBallFeed';
import PredictionPanel from '../components/PredictionPanel';
import LeaderboardPanel from '../components/LeaderboardPanel';
import FanChatPanel from '../components/FanChatPanel';
import AskMatchPanel from '../components/AskMatchPanel';
import ScorecardPanel from '../components/ScorecardPanel';
import OversMatrixPanel from '../components/OversMatrixPanel';
import SquadsPanel from '../components/SquadsPanel';

const TABS = [
  { id: 'commentary', label: 'Live', icon: Radio },
  { id: 'scorecard', label: 'Scorecard', icon: ClipboardList },
  { id: 'overs', label: 'Overs', icon: LayoutGrid },
  { id: 'squads', label: 'Squads', icon: Users },
  { id: 'predictions', label: 'Predict', icon: Target },
  { id: 'leaderboard', label: 'Ranks', icon: Trophy },
  { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
];

export default function MatchCentrePage() {
  const { id: matchId = 'demo' } = useParams();
  const online = useOnlineStatus();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [leaderboard, setLeaderboard] = useState(null);
  const [incomingChat, setIncomingChat] = useState(null);
  const [predictionTick, setPredictionTick] = useState(0);

  const [activeTab, setActiveTab] = useState('commentary');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastCachedAt, setLastCachedAt] = useState(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
  );

  const lastSeqRef = useRef(0);
  const ballSeqSetRef = useRef(new Set());
  const notificationsRef = useRef(notificationsEnabled);
  notificationsRef.current = notificationsEnabled;

  const mergeBall = useCallback((incomingBall, isLive = false) => {
    if (!incomingBall || !Number.isFinite(Number(incomingBall.seq))) return;
    const seq = Number(incomingBall.seq);
    if (ballSeqSetRef.current.has(seq)) return;
    ballSeqSetRef.current.add(seq);
    if (seq > lastSeqRef.current) lastSeqRef.current = seq;

    setBalls((prev) => {
      const next = [...prev, incomingBall].sort((a, b) => a.seq - b.seq);
      return next.slice(-240);
    });

    if (isLive && incomingBall.wicket?.fell && notificationsRef.current) {
      showLocalWicketNotification(incomingBall);
    }
  }, []);

  const loadLeaderboard = useCallback(async () => {
    try {
      const data = await matchApi.getLeaderboard(matchId);
      setLeaderboard(data);
    } catch {
      // ignore
    }
  }, [matchId]);

  useEffect(() => {
    let active = true;
    lastSeqRef.current = 0;
    ballSeqSetRef.current = new Set();
    setBalls([]);
    setSummaries([]);
    setError('');
    setLoading(true);

    const bootstrap = async () => {
      try {
        const [matchRes, ballsRes, lbRes] = await Promise.all([
          matchApi.get(matchId),
          matchApi.getBalls(matchId, 0),
          matchApi.getLeaderboard(matchId),
        ]);
        if (!active) return;
        setMatch(matchRes.match);
        setSummaries(matchRes.summaries || []);
        setLeaderboard(lbRes);

        const initialBalls = (ballsRes.balls || []).sort((a, b) => a.seq - b.seq);
        initialBalls.forEach((b) => {
          ballSeqSetRef.current.add(b.seq);
          if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
        });
        setBalls(initialBalls.slice(-240));
        saveScorecardCache(matchId, matchRes.match, initialBalls);
        setLastCachedAt(new Date().toISOString());
      } catch (err) {
        if (!active) return;
        const cached = loadScorecardCache(matchId);
        if (cached?.match) {
          setMatch(cached.match);
          setBalls(cached.balls || []);
          setLastCachedAt(cached.savedAt);
        } else {
          setError(err.friendlyMessage || 'Could not load match.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    if (match && online) {
      saveScorecardCache(matchId, match, balls);
      setLastCachedAt(new Date().toISOString());
    }
  }, [match, balls, matchId, online]);

  useEffect(() => {
    const socket = createMatchSocket(matchId, () => lastSeqRef.current);

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    socket.on('ball', (evt) => {
      const ball = evt.ball || evt;
      mergeBall(ball, !evt.replayed);
      if (evt.match) setMatch(evt.match);
    });

    socket.on('match_update', (evt) => {
      if (evt.match) setMatch(evt.match);
    });

    socket.on('commentary', (evt) => {
      if (!evt.seq) return;
      setBalls((prev) =>
        prev.map((b) =>
          b.seq === evt.seq
            ? { ...b, commentary: evt.commentary, commentarySource: evt.commentarySource || 'ai' }
            : b
        )
      );
    });

    socket.on('leaderboard', (evt) => {
      setLeaderboard((prev) => ({
        ...(prev || {}),
        leaderboard: evt.leaderboard || [],
        totalPlayers: evt.totalPlayers ?? prev?.totalPlayers ?? 0,
      }));
      loadLeaderboard();
    });

    socket.on('over_complete', () => {
      setPredictionTick((t) => t + 1);
      loadLeaderboard();
    });

    socket.on('summary', (evt) => {
      if (!evt.summary) return;
      setSummaries((prev) => {
        const exists = prev.some(
          (s) => s.innings === evt.summary.innings && s.cycle === evt.summary.cycle
        );
        if (exists) return prev;
        return [...prev, evt.summary].sort((a, b) => a.innings - b.innings);
      });
    });

    socket.on('chat', (evt) => {
      if (evt.message) setIncomingChat(evt.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [matchId, mergeBall, loadLeaderboard]);

  const handleToggleNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    const res = await enableWicketNotifications(matchId);
    setNotificationsEnabled(res.enabled);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
        <p className="mt-4 text-sm text-purple-200/80">Loading live match centre...</p>
      </div>
    );
  }

  if (error && !match) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="card-surface rounded-2xl p-8">
          <h2 className="text-xl font-bold text-rose-400">Match Unavailable</h2>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <LiveScoreboard
        match={match}
        balls={balls}
        socketConnected={socketConnected}
        isOffline={!online}
        lastCachedAt={lastCachedAt}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
      />

      {/* Sleek Pill Tab Bar (inspired by Image 1) */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-[#110d24]/90 border border-purple-500/20 p-1.5">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold uppercase tracking-wider transition cursor-pointer ${
                active
                  ? 'pill-gold shadow-md glow-gold'
                  : 'text-slate-300 hover:bg-purple-500/20 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          {activeTab === 'commentary' && <BallByBallFeed balls={balls} summaries={summaries} />}
          {activeTab === 'scorecard' && <ScorecardPanel match={match} />}
          {activeTab === 'overs' && <OversMatrixPanel balls={balls} match={match} />}
          {activeTab === 'squads' && <SquadsPanel match={match} />}
          {activeTab === 'predictions' && (
            <PredictionPanel
              matchId={matchId}
              match={match}
              onPredictionScored={predictionTick}
            />
          )}
          {activeTab === 'leaderboard' && <LeaderboardPanel data={leaderboard} loading={false} />}
          {activeTab === 'chat' && <FanChatPanel matchId={matchId} incomingChat={incomingChat} />}
          {activeTab === 'ask' && <AskMatchPanel matchId={matchId} />}
        </div>

        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          {activeTab !== 'predictions' && (
            <PredictionPanel
              matchId={matchId}
              match={match}
              onPredictionScored={predictionTick}
            />
          )}
          {activeTab !== 'leaderboard' && (
            <LeaderboardPanel data={leaderboard} loading={false} compact />
          )}
        </aside>
      </div>
    </div>
  );
}
