import { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, Mic, MicOff, Volume2, VolumeX, ShieldCheck, AlertCircle } from 'lucide-react';
import { matchApi } from '../services/api';

const QUICK_QUESTIONS = [
  'Who is playing now?',
  'What is the current score?',
  'Who is batting?',
  'Who is bowling?',
  'Who is the top scorer?',
  'How many wickets have fallen?',
  'What happened in the last over?',
  'What is the current run rate?',
];

export default function AskMatchPanel({ matchId = 'demo' }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! Ask me anything about this live match—teams, score, batters, bowler, top scorer, wickets, last over, or say hello!',
      source: 'assistant',
    },
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakEnabled, setSpeakEnabled] = useState(false);
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const speakText = (text) => {
    if (!speakEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  };

  const submitQuestion = async (rawQ) => {
    const q = (rawQ ?? question).trim();
    if (!q || loading) return;

    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);

    try {
      const data = await matchApi.askMatch(matchId, q);
      const answer =
        data.answer ||
        "I don't have enough verified match data to answer that question right now.";
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: answer,
          refused: Boolean(data.refused),
          source: data.source || 'grounded',
        },
      ]);
      speakText(answer);
    } catch (err) {
      const errorMsg =
        err.friendlyMessage ||
        'Could not reach the Ask the Match API. Please check that the backend server is running.';
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: errorMsg,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Voice input is not supported in this browser.', isError: true },
      ]);
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        submitQuestion(transcript);
      }
    };

    recognition.start();
  };

  const getSourceLabel = (source) => {
    if (source === 'ai') return 'Gemini AI + Match DB';
    if (source === 'assistant') return 'Krikbuzz Assistant';
    return 'Verified Match DB';
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-purple-400/35 shadow-2xl flex flex-col h-[540px] bg-[#120d26]">
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#3a1c71] via-[#2b1558] to-[#1a1038] border-b border-purple-400/25 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl pill-gold shadow-md">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white">Ask the Match · AI</h3>
            <p className="text-[11px] text-purple-200/80">Live match data · Match ID: {matchId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-1 text-[11px] text-emerald-300 border border-emerald-400/30">
            <ShieldCheck className="h-3 w-3" /> Grounded
          </span>
          <button
            type="button"
            onClick={() => setSpeakEnabled((s) => !s)}
            title="Toggle Text-to-Speech read-aloud"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition ${
              speakEnabled
                ? 'pill-gold border-amber-300'
                : 'bg-black/30 border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            {speakEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{speakEnabled ? 'Voice On' : 'Read'}</span>
          </button>
        </div>
      </div>

      {/* Quick Suggestions */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-white/10 bg-black/25 px-3 py-2.5">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(q)}
            className="shrink-0 rounded-full border border-purple-400/30 bg-purple-950/50 px-3 py-1 text-[11px] font-semibold text-purple-100 hover:border-amber-400/60 hover:text-amber-300 disabled:opacity-50 transition cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[radial-gradient(circle_at_top,rgba(124,58,237,0.14),transparent_55%)]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-md ${
                m.role === 'user'
                  ? 'bg-gradient-to-br from-purple-600 to-indigo-600 text-white rounded-br-sm border border-purple-300/30'
                  : m.isError
                  ? 'bg-rose-500/15 border border-rose-400/40 text-rose-100 rounded-bl-sm'
                  : m.refused
                  ? 'bg-amber-400/15 border border-amber-400/40 text-amber-100 rounded-bl-sm'
                  : 'bg-[#1f193d] border border-white/10 text-slate-100 rounded-bl-sm'
              }`}
            >
              <div className="flex items-start gap-2">
                {m.isError && <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-300" />}
                <span>{m.text}</span>
              </div>
              {m.role === 'assistant' && !m.isError && m.source && (
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-purple-300/80">
                  Source: {getSourceLabel(m.source)}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-[#1f193d] border border-purple-400/25 px-4 py-2.5 text-xs text-purple-200">
              <span className="h-2 w-2 rounded-full bg-amber-300 animate-bounce" />
              <span className="h-2 w-2 rounded-full bg-purple-300 animate-bounce [animation-delay:120ms]" />
              <span className="h-2 w-2 rounded-full bg-fuchsia-300 animate-bounce [animation-delay:240ms]" />
              <span className="ml-1">Checking live match data...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion();
        }}
        className="border-t border-white/10 bg-[#0f0b20] p-3 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          disabled={loading}
          title="Ask using voice"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition cursor-pointer disabled:opacity-50 ${
            listening
              ? 'border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse'
              : 'border-purple-400/30 bg-purple-950/50 text-purple-200 hover:border-amber-400/60 hover:text-amber-300'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={loading}
          maxLength={300}
          placeholder="Say Hi or ask about score, players, last over..."
          className="flex-1 rounded-full border border-purple-400/25 bg-[#1b1536] px-4 py-2.5 text-sm text-white placeholder-purple-200/45 focus:border-amber-400/70 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="flex h-10 items-center gap-1.5 rounded-full pill-gold px-4 text-sm font-black shadow-md glow-gold hover:brightness-105 disabled:opacity-45 transition cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{loading ? 'Asking...' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
}
