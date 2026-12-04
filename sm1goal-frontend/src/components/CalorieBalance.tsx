import { pl, energyText } from '../i18n/pl';


interface CalorieBalanceProps { consumed: number; burned: number; target: number; }

export function CalorieBalance({ consumed, burned, target }: CalorieBalanceProps) {
  const remaining = target - consumed;
  const progress = Math.min(100, Math.max(0, consumed / Math.max(1, target) * 100));
  return (
    <section className="calorie-card rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex items-center justify-between"><h2 className="text-sm font-medium text-slate-400">{pl.bilansEnergii}</h2></div>
      <div className="calorie-gauge" role="progressbar" aria-label={pl.spozycieEnergii} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
        <svg viewBox="0 0 260 155" aria-hidden="true">
          {Array.from({ length: 25 }, (_, i) => { const angle = Math.PI + i / 24 * Math.PI; return <line key={i} x1={130 + 119 * Math.cos(angle)} y1={136 + 119 * Math.sin(angle)} x2={130 + 125 * Math.cos(angle)} y2={136 + 125 * Math.sin(angle)} stroke="#818782" strokeWidth="2" />; })}
          <path d="M 26 136 A 104 104 0 0 1 234 136" fill="none" stroke="#343734" strokeWidth="13" strokeLinecap="round" />
          <path d="M 26 136 A 104 104 0 0 1 234 136" fill="none" stroke="#e8ece8" strokeWidth="13" strokeLinecap="round" pathLength="100" strokeDasharray={`${progress} 100`} />
        </svg>
        <div className="gauge-value"><strong>{Math.abs(remaining).toLocaleString('pl-PL')}</strong><span>{pl.kcal} · {remaining >= 0 ? pl.pozostaloNaDzis : pl.powyzejDziennegoCelu}</span></div>
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-3">{[{ label: pl.spozyto, value: consumed }, { label: energyText.training, value: burned }, { label: pl.cel, value: target }].map(({ label, value }) => <div key={label}><dt className="text-xs text-slate-400">{label}</dt><dd className="mt-1 text-lg font-semibold">{value}</dd></div>)}</dl>
      <p className="mt-4 text-xs text-slate-400">{energyText.targetNote}</p>
    </section>
  );
}
