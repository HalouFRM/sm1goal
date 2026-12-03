import { useState, type FormEvent } from 'react';
import { apiFetch } from '../api/client';
import { toNum, type Meal, type Workout } from '../types';
import { getLocalDateStr } from './DashboardPage';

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
    setError('');
    const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
    if (!allTime && (days < 1 || days > 31)) {
      setError('Выберите период от 1 до 31 дня.');
      return;
    }
    const start = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    const query = new URLSearchParams({ from: start.toISOString(), to: end.toISOString() });
    const suffix = allTime ? '' : `?${query}`;
    setBusy(true);
    try {
      const [meals, workouts] = await Promise.all([
        apiFetch<Meal[]>(`/meals${suffix}`),
        apiFetch<Workout[]>(`/workouts${suffix}`),
      ]);
      const totals: Totals = { kcal: 0, protein: 0, fat: 0, carbs: 0, burned: 0, workouts: workouts.length, minutes: 0, distance: 0 };
      for (const meal of meals) {
        const factor = toNum(meal.grams) / 100;
        totals.kcal += toNum(meal.food_products.kcal_per_100g) * factor;
        totals.protein += toNum(meal.food_products.protein_per_100g) * factor;
        totals.fat += toNum(meal.food_products.fat_per_100g) * factor;
        totals.carbs += toNum(meal.food_products.carbs_per_100g) * factor;
      }
      for (const workout of workouts) {
        totals.burned += toNum(workout.calories_burned);
        totals.minutes += workout.duration_minutes;
        totals.distance += toNum(workout.distance_km);
      }
      setResult({ label: allTime ? 'За всё время' : `${from} — ${to}`, totals });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить статистику.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-slate-800 p-4">
      <h2 className="text-xl font-bold">Статистика за период</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void load(event)}>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allTime} onChange={(e) => setAllTime(e.target.checked)} />За всё время</label>
        <label className="grid gap-1 text-sm">С
          <input required disabled={allTime} type="date" className="rounded-lg border border-slate-700 bg-slate-950 p-2" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">По
          <input required disabled={allTime} type="date" className="rounded-lg border border-slate-700 bg-slate-950 p-2" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button disabled={busy} className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
          {busy ? 'Загрузка…' : 'Показать'}
        </button>
      </form>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {busy && <div role="status" aria-label="Загрузка статистики" className="grid gap-4 sm:grid-cols-2">{[1, 2].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl bg-slate-800" />)}</div>}
      {!busy && result && (
        <div className="space-y-2" aria-live="polite">
          <h3 className="font-semibold">{result.label}</h3>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt>Питание</dt><dd>{Math.round(result.totals.kcal)} ккал</dd><dd>Б {Math.round(result.totals.protein)} г · Ж {Math.round(result.totals.fat)} г · У {Math.round(result.totals.carbs)} г</dd></div>
            <div><dt>Тренировки</dt><dd>{result.totals.workouts} записей · {result.totals.minutes} мин</dd><dd>{result.totals.distance.toFixed(1)} км · {Math.round(result.totals.burned)} ккал</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}
