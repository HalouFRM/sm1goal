import { LoadingFeedback } from './LoadingFeedback';
import { pl } from '../i18n/pl';
import { Navigate, Outlet } from 'react-router-dom';

import { useAuth } from '../context/authState';

export function ProtectedRoute() {
  const { user, loading, profileError, refreshProfile } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">

          </div>
          <p className="text-sm text-slate-400">{pl.ladowanieProfilu}</p><LoadingFeedback />
        </div>
      </div>
    );
  }

  if (!user && profileError) {
    return (
      <div role="alert" className="min-h-screen bg-slate-950 p-6 text-slate-200">
        <p>{profileError}</p>
        <button type="button" className="mt-3 text-sky-300" onClick={() => { void refreshProfile().catch(() => {}); }}>
          {pl.sprobujPonownie}
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
