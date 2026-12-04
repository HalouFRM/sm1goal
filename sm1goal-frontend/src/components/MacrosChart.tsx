import { pl } from '../i18n/pl';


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
    { label: pl.protein, current: protein, target: proteinTarget, barClass: 'bg-[#7CA7C4]' },
    { label: pl.fat, current: fat, target: fatTarget, barClass: 'bg-[#B5A184]' },
    { label: pl.carbs, current: carbs, target: carbsTarget, barClass: 'bg-[#9794B8]' },
  ];

  return (
    <div className="macro-panel rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
          {pl.makroskladniki}
        </p>

      </div>

      <div className="mt-4 space-y-4">
        {macros.map((macro) => {
          const pct = Math.round((macro.current / Math.max(1, macro.target)) * 100);
          return (
            <div key={macro.label}>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-200">{macro.label}</span>
                <span className="text-slate-400">
                  <span className="font-semibold text-white">{macro.current} {pl.grams}</span> / {macro.target} {pl.g} ({pct}%)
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
