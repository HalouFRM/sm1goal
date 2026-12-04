import { pl } from '../i18n/pl';

import { GOAL_LABELS, toNum, type UserProfile } from '../types';

interface ProfileCardProps {
  user: UserProfile;
  onRecalculate: () => void;
  recalculating: boolean;
}

export function ProfileCard({ user, onRecalculate, recalculating }: ProfileCardProps) {
  return (
    <div className="athlete-panel rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            {pl.profile}
          </p>
          <h2 className="mt-1 text-xl font-bold text-white">{user.full_name}</h2>

        </div>
        <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-sky-400 ring-1 ring-slate-700">
          {user.goal ? GOAL_LABELS[user.goal] : pl.nieOkreslonoCelu}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">{pl.masaCiala}</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {user.weight_kg ? `${toNum(user.weight_kg)}${pl.kg}` : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">{pl.wzrost}</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {user.height_cm ? `${user.height_cm}${pl.cm}` : '—'}
          </p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-2.5 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">{pl.wiek}</p>
          <p className="mt-0.5 text-sm font-semibold text-white">{user.age ?? '—'}</p>
        </div>

      </div>

      <button
        type="button"
        onClick={onRecalculate}
        disabled={recalculating}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-action px-4 py-2.5 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
      >

        {recalculating ? pl.obliczanie : pl.obliczZapotrzebowanie}
      </button>
    </div>
  );
}
