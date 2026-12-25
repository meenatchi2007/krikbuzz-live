import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ShieldCheck, AlertTriangle, Smile, Radio } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { matchApi } from '../services/api';
import { formatShortTime } from '../utils/format';

const QUICK_EMOJIS = ['🏏', '🔥', '🎉', '🏆', '💜', '💛', '👏', '😮', '💪', '⚡', '❤️', '🙌', '😂', '🥳', '💯', '🚀'];

export default function FanChatPanel({ matchId, incomingChat }) {
  const { isAuthenticated, user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    setLoading(true);
    setError('');
    matchApi
      .getChat(matchId)
      .then((data) => {
        if (active) setMessages(data.messages || []);
      })
      .catch((err) => {
        if (active) setError(err.friendlyMessage || 'Could not load chat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId, isAuthenticated]);

  useEffect(() => {
    if (!incomingChat) return;
    setMessages((prev) => {
      const id = incomingChat.id || incomingChat._id;
      if (id && prev.some((m) => (m.id || m._id) === id)) return prev;
      return [...prev, incomingChat];
    });
  }, [incomingChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    setError('');
    try {
      const data = await matchApi.postChat(matchId, trimmed);
      setText('');
      setShowEmojis(false);
      if (data.message) {
        setMessages((prev) => {
          const id = data.message.id || data.message._id;
          if (prev.some((m) => (m.id || m._id) === id)) return prev;
          return [...prev, data.message];
        });
      }
    } catch (err) {
      if (err.response?.status === 422) {
        setError(`Blocked by AI Moderation: ${err.friendlyMessage}`);
      } else if (err.response?.status === 429) {
        setError(err.friendlyMessage || 'Rate limit: maximum 5 messages per 10 seconds.');
      } else {
        setError(err.friendlyMessage || 'Failed to send message.');
      }
    } finally {
      setSending(false);
    }
  };

  const appendEmoji = (emoji) => {
    setText((prev) => (prev + emoji).slice(0, 500));
  };

  if (!isAuthenticated) {
    return (
      <div className="card-purple rounded-3xl p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl pill-gold shadow-lg glow-gold">
          <MessageSquare className="h-6 w-6" />
        </div>
        <h3 className="text-lg font-black text-white">Join the Fan Club Chat</h3>
        <p className="mt-1.5 text-sm text-purple-200/85 max-w-sm mx-auto">
          Celebrate sixes, share emojis, and debate tactics with fellow fans in our AI-moderated live room.
        </p>
        <div className="mt-5 flex justify-center gap-2.5">
          <Link
            to="/login"
            className="rounded-full pill-gold px-5 py-2.5 text-sm font-black shadow-md hover:brightness-105 transition"
          >
            Login
          </Link>
          <Link
            to="/signup"
            className="rounded-full border border-purple-400/40 bg-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-purple-500/30 transition"
          >
            Join Now
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-purple-400/35 shadow-2xl flex flex-col h-[540px] bg-[#120d26]">
      {/* Royal Purple Fan Club Header (inspired by Image 3) */}
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#3a1c71] via-[#2b1558] to-[#1a1038] border-b border-purple-400/25 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full pill-gold font-black text-xs shadow-md">
            KL
          </div>
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-1.5">
              Krikbuzz Fan Club
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 uppercase">
                <Radio className="h-2.5 w-2.5" /> Live
              </span>
            </h3>
            <p className="text-[11px] text-purple-200/80">Match room: {matchId}</p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/30 border border-purple-400/30 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> AI Moderated · 5/10s
        </span>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[radial-gradient(circle_at_top,rgba(124,58,237,0.14),transparent_55%)]">
        {loading ? (
          <div className="py-12 text-center text-sm text-purple-200/70">Loading fan chat...</div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center text-sm text-purple-200/70">
            No messages yet. Drop a 🏏 or cheer your team!
          </div>
        ) : (
          messages.map((m) => {
            const isMine = user && (m.userId === user.id || m.userId === user._id);
            const initials = (m.username || 'F')
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div
                key={m.id || m._id}
                className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                {!isMine && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-700/80 border border-purple-400/40 text-[10px] font-black text-white">
                    {initials}
                  </div>
                )}

                <div className={`max-w-[78%] flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  <div className="mb-0.5 flex items-center gap-1.5 text-[10px] text-purple-200/70 px-1">
                    <span className="font-bold text-purple-200">{isMine ? 'You' : m.username}</span>
                    <span>{formatShortTime(m.timestamp)}</span>
                  </div>
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-md ${
                      isMine
                        ? 'bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white rounded-br-sm border border-purple-300/30'
                        : 'bg-[#1f193d] text-slate-100 rounded-bl-sm border border-white/10'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error Toast */}
      {error && (
        <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Emoji Quick Drawer (inspired by Image 3's emoji bar) */}
      {showEmojis && (
        <div className="mx-3 mb-2 flex flex-wrap items-center gap-1.5 rounded-2xl border border-purple-400/30 bg-[#1e163a] p-2.5 shadow-lg">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => appendEmoji(emoji)}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-lg hover:bg-purple-500/30 hover:scale-110 transition cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Clean Message Input */}
      <form onSubmit={handleSend} className="border-t border-white/10 bg-[#0f0b20] p-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowEmojis((s) => !s)}
          aria-label="Toggle emoji picker"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
            showEmojis
              ? 'pill-gold border-amber-300'
              : 'border-purple-400/30 bg-purple-950/50 text-amber-300 hover:bg-purple-500/25'
          }`}
        >
          <Smile className="h-5 w-5" />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          placeholder="Write a message..."
          className="flex-1 rounded-full border border-purple-400/25 bg-[#1b1536] px-4 py-2.5 text-sm text-white placeholder-purple-200/45 focus:border-amber-400/70 focus:outline-none"
        />

        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="flex h-10 items-center gap-1.5 rounded-full pill-gold px-4 text-sm font-black shadow-md glow-gold hover:brightness-105 disabled:opacity-45 transition cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
