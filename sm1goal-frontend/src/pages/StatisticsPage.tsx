import { pl } from '../i18n/pl';
import { useState, type FormEvent } from 'react';
import { apiFetch } from '../api/client';
import { getLocalDateStr } from '../lib/date';

type Totals = {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  burned: number;
  workouts: number;
  minutes: number;
  distance: number;
};

export function StatisticsPage() {
  const [from, setFrom] = useState(() => {
    const start = new Date();
    start.setDate(start.getDate() - 6);
    return getLocalDateStr(start);
  });
  const [to, setTo] = useState(() => getLocalDateStr());
  const [allTime, setAllTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ label: string; totals: Totals } | null>(null);

  const load = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
    if (!allTime && (!Number.isFinite(days) || days < 1 || days > 31)) {
      setError(pl.wybierzOkresOd1Do31Dni);
      return;
    }
    const start = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    const query = allTime ? new URLSearchParams() : new URLSearchParams({ from: start.toISOString(), to: end.toISOString() });
    const suffix = allTime ? '' : `?${query}`;
    setBusy(true);
    try {
      const totals = await apiFetch<Totals>(`/statistics${suffix}`);
      setResult({ label: allTime ? pl.calyOkres : `${from} — ${to}`, totals });
    } catch (err) {
      setError(err instanceof Error ? err.message : pl.nieUdaloSieZaladowacStatystyk);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5 rounded-xl border border-slate-800 p-4">
      <h2 className="text-xl font-bold">{pl.statystykiOkresu}</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void load(event)}>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allTime} onChange={(e) => setAllTime(e.target.checked)} />{pl.calyOkres}</label>
        <label className="grid gap-1 text-sm">{pl.od}
          <input required disabled={allTime} type="date" className="rounded-lg border border-slate-700 bg-slate-950 p-2" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">{pl.do}
          <input required disabled={allTime} type="date" className="rounded-lg border border-slate-700 bg-slate-950 p-2" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button disabled={busy} className="rounded-lg bg-action px-4 py-2 text-sm font-semibold text-[#090A0D] disabled:opacity-50">
          {busy ? pl.ladowanieLabel : pl.pokaz}
        </button>
      </form>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {busy && <div role="status" aria-label={pl.ladowanieStatystyk} className="grid gap-4 sm:grid-cols-2">{[1, 2].map((item) => <div key={item} className="h-32 animate-pulse rounded-xl bg-slate-800" />)}</div>}
      {!busy && result && (
        <div className="space-y-2" aria-live="polite">
          <h3 className="font-semibold">{result.label}</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt>{pl.nutrition}</dt><dd>{Math.round(result.totals.kcal)} {pl.kcal}</dd><dd>{pl.bLabel} {Math.round(result.totals.protein)} {pl.gTLabel} {Math.round(result.totals.fat)} {pl.gWLabel} {Math.round(result.totals.carbs)} {pl.grams}</dd></div>
            <div><dt>{pl.workouts}</dt><dd>{result.totals.workouts} {pl.wpisow} {result.totals.minutes} {pl.minutes}</dd><dd>{result.totals.distance.toFixed(1)} {pl.km} {Math.round(result.totals.burned)} {pl.kcal}</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}
