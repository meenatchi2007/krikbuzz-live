import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from || '/dashboard';
  const successMessage = location.state?.successMessage || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.friendlyMessage || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="card-purple w-full rounded-3xl p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl pill-gold shadow-lg glow-gold">
            <LogIn className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-black text-white">Welcome Back</h1>
          <p className="mt-1 text-sm text-purple-200/80">
            Sign in to access predictions, emoji chat, and your stats.
          </p>
        </div>

        {successMessage && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMessage}
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-purple-200">
              Email
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="fan@example.com"
              className="w-full rounded-xl border border-purple-400/30 bg-[#120d26] px-4 py-2.5 text-sm text-white placeholder-purple-200/40 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-purple-200">
              Password
            </label>
            <input
              type="password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••••"
              className="w-full rounded-xl border border-purple-400/30 bg-[#120d26] px-4 py-2.5 text-sm text-white placeholder-purple-200/40 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full pill-gold py-3 text-sm font-black shadow-lg glow-gold hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting ? 'Signing In...' : 'Login'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-purple-200/80">
          New to Krikbuzz Live?{' '}
          <Link to="/signup" className="font-bold text-amber-300 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
