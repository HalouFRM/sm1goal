import { Navigate, Outlet } from 'react-router-dom';
import { Activity } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute() {
  const { user, loading, profileError, refreshProfile } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Activity className="h-6 w-6" />
          </div>
          <p className="text-sm text-slate-400">Загрузка профиля...</p>
        </div>
      </div>
    );
  }

  if (!user && profileError) {
    return (
      <div role="alert" className="min-h-screen bg-slate-950 p-6 text-slate-200">
        <p>{profileError}</p>
        <button type="button" className="mt-3 text-emerald-300" onClick={() => { void refreshProfile().catch(() => {}); }}>
          Повторить загрузку
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
