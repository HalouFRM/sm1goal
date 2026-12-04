import { pl } from '../i18n/pl';
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';

import { useAuth } from '../context/authState';

export function LoginPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/'} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : pl.nieUdaloSieZalogowac);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-layout">
      <aside className="auth-editorial">
        <p className="auth-wordmark">SM1GOAL</p>
        <h2>{pl.codziennyRuchSwiadomeOdzywianie}</h2>
        <p>{pl.treningiPosilkiIPostepyWJednymMiejscuDaneKtorePomagajaDbacOSiebie}</p>
        <ol><li>{pl.twojDziennikTreningowy}</li><li>{pl.energiaIMakroskladniki}</li><li>{pl.czytelnyObrazPostepow}</li></ol>
      </aside>
      <div className="auth-form-side"><div className="auth-panel w-full max-w-md p-6 sm:p-8">
        <div className="auth-heading">
          <Link to="/" className="auth-brand">SM1GOAL</Link>
          <h1 className="mt-8 text-2xl font-semibold">{pl.login}</h1>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{pl.email}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={pl.emailPlaceholder}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">{pl.haslo}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              required
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-950/40 px-3 py-2.5 text-xs text-rose-200">

              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-action px-4 py-2.5 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
          >
            {submitting ? pl.logowanie : pl.login}
          </button>
        </form>


        <p className="mt-5 text-center text-xs text-slate-400">
          {pl.nieMaszKonta}{' '}
          <Link to="/register" className="font-semibold text-sky-400 hover:text-sky-300">
            {pl.zarejestrujSie}
          </Link>
        </p>
      </div>
    </div></div>
  );
}
