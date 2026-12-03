import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { pl, muscleLabels } from '../i18n/pl';

type CatalogExercise = { id: string; name: string; category: string; muscles: string[]; equipment: string | null };
export function ExerciseSearch({ onSelect, onPlan }: { onSelect: (name: string) => void; onPlan: (names: string[]) => void }) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [items, setItems] = useState<CatalogExercise[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const result = await apiFetch<CatalogExercise[]>(`/exercises?${new URLSearchParams({ q: query, muscle })}`, { signal: controller.signal });
        if (!controller.signal.aborted) setItems(result);
      } catch { if (!controller.signal.aborted) setError(pl.exerciseUnavailable); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 350);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [query, muscle]);
  return (
    <section className="space-y-3 border-y border-slate-800 py-4">
      <h4 className="text-sm font-semibold">{pl.exerciseSearch}</h4>
      <input aria-label={pl.exerciseSearch} className="w-full border p-2 text-sm" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={pl.exercisePlaceholder} />
      <select aria-label={pl.exerciseAllMuscles} className="w-full border p-2 text-sm" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
        <option value="">{pl.exerciseAllMuscles}</option>{Object.entries(muscleLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {loading && <div role="status" className="h-12 animate-pulse bg-slate-800" />}
      {error && <p role="status" className="text-sm text-rose-400">{error}</p>}
      {!loading && !error && <div className="max-h-44 overflow-y-auto divide-y divide-slate-800">{items.map((item) => <button key={item.id} type="button" className="flex w-full items-center justify-between gap-3 rounded-none py-2 text-left text-sm" onClick={() => onSelect(item.name)}><span>{item.name}<small className="block text-slate-400">{item.muscles.map((m) => muscleLabels[m] ?? m).join(', ')}</small></span><span className="text-xs">{pl.add}</span></button>)}</div>}
      {!loading && !items.length && !error && <p className="text-sm text-slate-400">{pl.nieZnalezionoWpisu}</p>}
      {!loading && items.length >= 3 && <><button type="button" className="portion-chip" onClick={() => onPlan(items.slice(0, 4).map((item) => item.name))}>{pl.starterPlan}</button><p className="text-xs text-slate-400">{pl.starterPlanHint}</p></>}
      <p className="text-xs text-slate-400">{pl.exerciseProvider}</p>
    </section>
  );
}
