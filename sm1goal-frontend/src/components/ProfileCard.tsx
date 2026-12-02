import { Calculator } from 'lucide-react';
import { GOAL_LABELS, toNum, type UserProfile } from '../types';

interface ProfileCardProps {
  user: UserProfile;
  onRecalculate: () => void;
  recalculating: boolean;
}

export function ProfileCard({ user, onRecalculate, recalculating }: ProfileCardProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            Профиль атлета
          </p>
          <h2 className="mt-1 text-xl font-bold text-white">{user.full_name}</h2>
          <p className="text-xs text-slate-400">{user.email}</p>
        </div>
        <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-emerald-400 ring-1 ring-slate-700">
          {user.goal ? GOAL_LABELS[user.goal] : 'Цель не задана'}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2 text-center">
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">Вес</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {user.weight_kg ? `${toNum(user.weight_kg)} кг` : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">Рост</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {user.height_cm ? `${user.height_cm} см` : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">Возраст</p>
          <p className="mt-0.5 text-sm font-semibold text-white">{user.age ?? '—'}</p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">Пол</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {user.gender === 'FEMALE' ? 'Ж' : 'М'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onRecalculate}
        disabled={recalculating}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Calculator className="h-4 w-4" />
        {recalculating ? 'Пересчёт...' : 'Пересчитать норму (Strategy)'}
      </button>
    </div>
  );
}
