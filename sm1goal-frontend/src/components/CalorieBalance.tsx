import { Flame } from 'lucide-react';

interface CalorieBalanceProps {
  consumed: number;
  burned: number;
  target: number;
}

export function CalorieBalance({ consumed, burned, target }: CalorieBalanceProps) {
  const safeTarget = Math.max(1, target);
  const progress = Math.min(100, Math.round((consumed / safeTarget) * 100));
  const netCalories = consumed - burned;
  const remaining = target - consumed + burned;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          Баланс калорий
        </p>
        <Flame className="h-5 w-5 text-amber-400" />
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-3xl font-bold text-white">{consumed}</span>
        <span className="text-sm text-slate-400">/ {target} ккал цель</span>
      </div>

      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            consumed > target ? 'bg-rose-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-slate-950/60 p-3 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">Съедено</p>
          <p className="mt-0.5 text-sm font-semibold text-emerald-400">+{consumed}</p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-3 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">Сожжено</p>
          <p className="mt-0.5 text-sm font-semibold text-amber-400">−{burned}</p>
        </div>
        <div className="rounded-xl bg-slate-950/60 p-3 ring-1 ring-slate-800/80">
          <p className="text-[11px] text-slate-400">
            {remaining >= 0 ? 'Осталось' : 'Профицит'}
          </p>
          <p
            className={`mt-0.5 text-sm font-semibold ${
              remaining >= 0 ? 'text-sky-400' : 'text-rose-400'
            }`}
          >
            {Math.abs(remaining)}
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Чистый баланс (съедено − тренировки):{' '}
        <span className="font-medium text-slate-300">{netCalories} ккал</span>
      </p>
    </div>
  );
}
