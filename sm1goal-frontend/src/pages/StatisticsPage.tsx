import { pl, statisticsText as text } from '../i18n/pl';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { apiFetch } from '../api/client';
import { getLocalDateStr } from '../lib/date';
import { LoadingFeedback } from '../components/LoadingFeedback';

type Totals = { kcal: number; protein: number; fat: number; carbs: number; burned: number; workouts: number; minutes: number; distance: number };
type Period = { from: string; to: string; allTime: boolean };
type Report = { period: Period; days: number | null; totals: Totals };
const format = (n: number, digits = 0) => n.toLocaleString('pl-PL', { maximumFractionDigits: digits });
function recentPeriod(days: number): Period {
  const end = new Date(); const start = new Date(end); start.setDate(start.getDate() - days + 1);
  return { from: getLocalDateStr(start), to: getLocalDateStr(end), allTime: false };
}
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

export function StatisticsPage() {
  const [period, setPeriod] = useState<Period>(() => recentPeriod(7));
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Report | null>(null);
  const request = useRef<AbortController | null>(null);
  const lastPeriod = useRef<Period>(period);
  const load = useCallback(async (selected: Period) => {
    const days = (Date.parse(selected.to) - Date.parse(selected.from)) / 86400000 + 1;
    if (!selected.allTime && (!Number.isFinite(days) || days < 1 || days > 31)) { setError(pl.wybierzOkresOd1Do31Dni); return; }
    request.current?.abort();
    const controller = new AbortController(); request.current = controller; lastPeriod.current = selected;
    setBusy(true); setError('');
    const start = new Date(`${selected.from}T00:00:00`); const end = new Date(`${selected.to}T00:00:00`); end.setDate(end.getDate() + 1);
    const suffix = selected.allTime ? '' : `?${new URLSearchParams({ from: start.toISOString(), to: end.toISOString() })}`;
    try {
      const totals = await apiFetch<Totals>(`/statistics${suffix}`, { signal: controller.signal });
      if (!controller.signal.aborted) setResult({ period: selected, days: selected.allTime ? null : days, totals });
    } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : pl.nieUdaloSieZaladowacStatystyk); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }, []);
  // Initial request synchronizes this screen with the API; cleanup cancels stale responses.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { void load(recentPeriod(7)); return () => request.current?.abort(); }, [load]);
  const submit = (event: FormEvent) => { event.preventDefault(); void load(period); };
  const choose = (selected: Period) => { setPeriod(selected); void load(selected); };
  const totals = result?.totals;
  const macros = totals ? [
    { label: pl.protein, grams: totals.protein, energy: totals.protein * 4, color: '#789da9' },
    { label: pl.fat, grams: totals.fat, energy: totals.fat * 9, color: '#b3a184' },
    { label: pl.carbs, grams: totals.carbs, energy: totals.carbs * 4, color: '#9591aa' },
  ] : [];
  const macroEnergy = macros.reduce((sum, item) => sum + item.energy, 0);
  let offset = 0;
  const segments = macros.map(item => { const length = macroEnergy ? item.energy / macroEnergy * 100 : 0; const segment = { ...item, length, offset }; offset += length; return segment; });
  const hasData = totals && (totals.kcal > 0 || totals.workouts > 0 || macroEnergy > 0);
  return <>
    <header><p className="eyebrow">{text.eyebrow}</p><h1 className="page-title">{pl.statistics}</h1><p className="stats-intro">{text.intro}</p></header>
    <section className="stats-toolbar" aria-label={text.period}>
      <div className="stats-presets">{[7, 30].map(days => <button key={days} type="button" className={!period.allTime && period.from === recentPeriod(days).from && period.to === recentPeriod(days).to ? 'selected' : ''} onClick={() => choose(recentPeriod(days))}>{days} {text.days}</button>)}<button type="button" className={period.allTime ? 'selected' : ''} onClick={() => choose({ ...period, allTime: true })}>{pl.calyOkres}</button></div>
      <form onSubmit={submit} className="stats-dates">
        <label>{pl.od}<input required disabled={period.allTime} type="date" value={period.from} onChange={e => setPeriod({ ...period, from: e.target.value })} /></label>
        <label>{pl.do}<input required disabled={period.allTime} type="date" value={period.to} onChange={e => setPeriod({ ...period, to: e.target.value })} /></label>
        <button type="submit" disabled={busy} className="bg-action">{busy ? pl.ladowanieLabel : pl.pokaz}</button>
      </form>
    </section>
    {error && <div role="alert" className="stats-error"><p>{error}</p><button type="button" onClick={() => void load(lastPeriod.current)}>{pl.sprobujPonownie}</button></div>}
    {busy && <div role="status" aria-label={pl.ladowanieStatystyk}><div className="stats-kpis">{[1, 2, 3, 4].map(i => <div key={i} className="stats-skeleton animate-pulse" />)}</div><LoadingFeedback /></div>}
    {!busy && result && totals && <div className="stats-report" aria-live="polite">
      <div className="stats-period-label"><h2>{result.period.allTime ? pl.calyOkres : `${dateLabel(result.period.from)} — ${dateLabel(result.period.to)}`}</h2><span>{result.days ? `${result.days} ${text.calendarDays}` : text.allTimeNote}</span></div>
      {!hasData && <div className="stats-empty"><h3>{text.emptyTitle}</h3><p>{text.emptyDescription}</p></div>}
      <div className="stats-kpis">
        {[{ label: text.consumed, value: format(totals.kcal), unit: pl.kcal, detail: result.days ? `${format(totals.kcal / result.days)} ${pl.kcal} ${text.perDay}` : text.periodTotal },
          { label: text.trainingEnergy, value: format(totals.burned), unit: pl.kcal, detail: text.loggedWorkouts },
          { label: pl.workouts, value: format(totals.workouts), unit: text.sessions, detail: `${format(totals.minutes)} ${pl.minutes} ${text.total}` },
          { label: text.distance, value: format(totals.distance, 1), unit: text.kilometers, detail: text.recordedDistance }].map((item, index) => <section key={item.label} className={`stats-kpi stats-tone-${index}`}><h3>{item.label}</h3><p><strong>{item.value}</strong><span>{item.unit}</span></p><small>{item.detail}</small></section>)}
      </div>
      <div className="stats-charts">
        <section className="stats-panel"><h2>{text.energyTitle}</h2><p className="stats-caption">{text.energyDescription}</p><div className="stats-energy-bars">{[{ label: text.consumed, value: totals.kcal, tone: '#151515' }, { label: text.trainingEnergy, value: totals.burned, tone: '#9b9f98' }].map(item => <div key={item.label}><div className="stats-bar-label"><span>{item.label}</span><strong>{format(item.value)} {pl.kcal}</strong></div><div className="stats-track"><div style={{ width: `${item.value / Math.max(totals.kcal, totals.burned, 1) * 100}%`, background: item.tone }} /></div></div>)}</div><p className="stats-footnote">{text.energyCaution}</p></section>
        <section className="stats-panel"><h2>{text.macroTitle}</h2><p className="stats-caption">{text.macroDescription}</p><div className="stats-macro-layout"><div className="stats-donut"><svg viewBox="0 0 160 160" role="img" aria-label={text.macroTitle}><circle cx="80" cy="80" r="60" fill="none" stroke="#e1e3dd" strokeWidth="16" />{segments.map(item => <circle key={item.label} cx="80" cy="80" r="60" fill="none" stroke={item.color} strokeWidth="16" pathLength="100" strokeDasharray={`${item.length} ${100 - item.length}`} strokeDashoffset={-item.offset} transform="rotate(-90 80 80)" />)}</svg><div><strong>{format(totals.protein + totals.fat + totals.carbs)}</strong><span>{pl.grams}</span></div></div><dl className="stats-macro-legend">{segments.map(item => <div key={item.label}><dt><i style={{ background: item.color }} />{item.label}</dt><dd><strong>{format(item.grams)} {pl.grams}</strong><span>{format(item.length)}%</span></dd></div>)}</dl></div></section>
      </div>
      <section className="stats-panel stats-averages"><div><h2>{text.averagesTitle}</h2><p className="stats-caption">{result.days ? text.averagesDescription : text.noDailyAverage}</p></div><dl>{[{ label: text.sessionDuration, value: totals.workouts ? `${format(totals.minutes / totals.workouts)} ${pl.minutes}` : '—' }, { label: text.sessionEnergy, value: totals.workouts ? `${format(totals.burned / totals.workouts)} ${pl.kcal}` : '—' }, { label: text.dailyProtein, value: result.days ? `${format(totals.protein / result.days, 1)} ${pl.grams}` : '—' }].map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl></section>
    </div>}
  </>;
}
