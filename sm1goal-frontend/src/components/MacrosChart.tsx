import { Utensils } from 'lucide-react';

interface MacrosChartProps {
  protein: number;
  fat: number;
  carbs: number;
  proteinTarget: number;
  fatTarget: number;
  carbsTarget: number;
}

export function MacrosChart({
  protein,
  fat,
  carbs,
  proteinTarget,
  fatTarget,
  carbsTarget,
}: MacrosChartProps) {
  const macros = [
    { label: 'Белки', current: protein, target: proteinTarget, barClass: 'bg-emerald-500' },
    { label: 'Жиры', current: fat, target: fatTarget, barClass: 'bg-emerald-500/70' },
    { label: 'Углеводы', current: carbs, target: carbsTarget, barClass: 'bg-emerald-500/40' },
  ];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          Макронутриенты (БЖУ)
        </p>
        <Utensils className="h-5 w-5 text-sky-400" />
      </div>

      <div className="mt-4 space-y-4">
        {macros.map((macro) => {
          const pct = Math.round((macro.current / Math.max(1, macro.target)) * 100);
          return (
            <div key={macro.label}>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">{macro.label}</span>
                <span className="text-slate-400">
                  <span className="font-semibold text-white">{macro.current} г</span> / {macro.target} г ({pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${macro.barClass}`}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
