import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Activity, LogOut, RefreshCw, Settings, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from './Toast';
import { ProfileEditModal } from './ProfileEditModal';

export function Layout() {
  const { user, logout, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
      showToast('success', 'Данные обновлены');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ошибка обновления');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">Sm1Goal</h1>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400 ring-1 ring-emerald-500/20">
                  Тренировки и питание
                </span>
              </div>
              <p className="text-xs text-slate-400">Единый хаб тренировок и питания</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user && (
              <div className="hidden items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 sm:flex">
                <UserIcon className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-medium text-slate-100">{user.full_name}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800 disabled:opacity-50"
              title="Обновить данные"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Обновить</span>
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
              title="Настройки профиля"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Профиль</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm font-medium text-rose-300 transition hover:border-rose-500/40 hover:bg-rose-950/40"
              title="Выйти"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Выход</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <nav aria-label="Разделы" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-emerald-300">
          <Link to="/">Обзор</Link>
          <a href="/#workouts">Тренировки</a>
          <a href="/#nutrition">Питание</a>
          <Link to="/statistics">Статистика</Link>
        </nav>
        <Outlet />
      </main>

      {user && (
        <ProfileEditModal
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          user={user}
        />
      )}
    </div>
  );
}
