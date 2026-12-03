import { pl } from '../i18n/pl';


interface CalorieBalanceProps { consumed: number; burned: number; target: number; }

export function CalorieBalance({ consumed, burned, target }: CalorieBalanceProps) {
  const remaining = target - consumed + burned;
  const progress = Math.min(100, Math.max(0, consumed / Math.max(1, target + burned) * 100));
  return (
    <section className="calorie-card rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex items-center justify-between"><h2 className="text-sm font-medium text-slate-400">{pl.bilansEnergii}</h2></div>
      <div className="my-7"><p className="text-6xl font-semibold tracking-tighter">{Math.abs(remaining)}<span className="ml-2 text-base font-normal tracking-normal text-slate-400">{pl.kcal}</span></p><p className="mt-2 text-sm text-slate-400">{remaining >= 0 ? pl.pozostaloNaDzis : pl.powyzejDziennegoCelu}</p></div>
      <div role="progressbar" aria-label={pl.spozycieEnergii} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-sky-400 transition-all duration-500" style={{ width: `${progress}%` }} /></div>
      <dl className="mt-6 grid grid-cols-3 gap-3">{[{ label: pl.spozyto, value: consumed }, { label: pl.spalono, value: burned }, { label: pl.cel, value: target }].map(({ label, value }) => <div key={label}><dt className="text-xs text-slate-400">{label}</dt><dd className="mt-1 text-lg font-semibold">{value}</dd></div>)}</dl>
    </section>
  );
}
