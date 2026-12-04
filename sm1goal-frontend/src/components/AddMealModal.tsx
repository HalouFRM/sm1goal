import { useScrollLock } from '../lib/useScrollLock';
import { pl, mealLabels } from '../i18n/pl';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

import { apiFetch } from '../api/client';
import { toNum, type FoodProduct, type Meal } from '../types';
import { useToast } from './toastState';

interface AddMealModalProps {
  open: boolean;
  inline?: boolean;
  onClose: () => void;
  onCreated: () => Promise<void>;
  products: FoodProduct[];
  defaultDateIso?: string;
  editingMeal?: Meal | null;
}

const MEAL_TYPES = ['Завтрак', 'Обед', 'Ужин', 'Перекус'];

export function AddMealModal({ open, onClose, onCreated, products, defaultDateIso, editingMeal, inline = false }: AddMealModalProps) {
  const { showToast } = useToast();
  useScrollLock(open && !inline);
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<FoodProduct | null>(editingMeal?.food_products ?? null);
  const [grams, setGrams] = useState(editingMeal ? String(editingMeal.grams) : '150');
  const [mealType, setMealType] = useState(editingMeal?.meal_type ?? 'Обед');
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [localMatches, setLocalMatches] = useState<FoodProduct[]>([]);
  const [fitatuProducts, setFitatuProducts] = useState<FoodProduct[]>([]);
  const [fitatuBusy, setFitatuBusy] = useState(false);
  const [fitatuError, setFitatuError] = useState('');

  useEffect(() => {
    if (!open || search.trim().length < 2) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setFitatuBusy(true);
      setFitatuError('');
      const query = encodeURIComponent(search.trim());
      void apiFetch<FoodProduct[]>(`/products?q=${query}&limit=50`, { signal: controller.signal })
        .then((rows) => { if (!controller.signal.aborted) setLocalMatches(rows); })
        .catch(() => {});
      try {
        const rows = await apiFetch<FoodProduct[]>(`/products/fitatu?q=${query}`, { signal: controller.signal });
        if (!controller.signal.aborted) setFitatuProducts(rows);
      } catch (error) {
        if (!controller.signal.aborted) setFitatuError(error instanceof Error ? error.message : pl.wyszukiwanieNiedostepneSkorzystajZLokalnejBazy);
      } finally {
        if (!controller.signal.aborted) setFitatuBusy(false);
      }
    }, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, search]);

  useEffect(() => {
    if (!open || inline) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, inline]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const available = [...new Map([...products, ...localMatches, ...fitatuProducts].map((product) => [product.id, product])).values()];
    if (!q) return available;
    return available.filter((p) => p.name.toLowerCase().includes(q) || fitatuProducts.some((hit) => hit.id === p.id));
  }, [products, search, fitatuProducts, localMatches]);

  const preview = useMemo(() => {
    if (!selectedProduct) return null;
    const factor = (Number(grams) || 0) / 100;
    return {
      kcal: Math.round(toNum(selectedProduct.kcal_per_100g) * factor),
      protein: Math.round(toNum(selectedProduct.protein_per_100g) * factor),
      fat: Math.round(toNum(selectedProduct.fat_per_100g) * factor),
      carbs: Math.round(toNum(selectedProduct.carbs_per_100g) * factor),
    };
  }, [selectedProduct, grams]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      await apiFetch(editingMeal ? `/meals/${editingMeal.id}` : '/meals', {
        method: editingMeal ? 'PUT' : 'POST',
        body: JSON.stringify({
          product_id: selectedProduct.id,
          grams: Number(grams) || 100,
          meal_type: mealType,
          ...(!editingMeal && defaultDateIso ? { consumed_at: defaultDateIso } : {}),
        }),
      });
      showToast('success', editingMeal ? pl.posilekZaktualizowany : pl.posilekDodany);
      setSelectedProduct(null);
      setSearch('');
      setFitatuProducts([]);
      onClose();
      try {
        await onCreated();
      } catch {
        showToast('error', pl.wpisZapisanyNieUdaloSieOdswiezycListyOdswiezStrone);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieDodacPosilku);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className={inline ? 'meal-search-panel' : 'modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm'}
      onClick={onClose}
    >
      <div
        className={inline ? 'p-5 md:p-6' : 'modal-panel relative z-50 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{editingMeal ? pl.edytujPosilek : inline ? pl.znajdzProdukt : pl.dodajPosilek}</h3>
          {!inline && <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <span>{pl.close}</span>
          </button>}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="relative">

            <input
              type="text"
              value={search}
              onChange={(e) => {
                  setSearch(e.target.value);
                  setFitatuProducts([]);
                  setLocalMatches([]);
                  setFitatuBusy(false);
                  setFitatuError('');
                }}
              aria-label={pl.wyszukiwanieProduktow}
              placeholder={pl.szukajProduktuWBazieIFitatu}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          {fitatuBusy && search.trim().length >= 2 && <div role="status" className="space-y-2"><span className="text-xs text-slate-400">{pl.wyszukiwanieWFitatu}</span>{!filteredProducts.length && <div className="h-12 animate-pulse rounded-xl bg-slate-800" />}</div>}
          {fitatuError && <p role="status" className="text-sm text-amber-300">{fitatuError}</p>}
          {!fitatuBusy && !fitatuError && !filteredProducts.length && <p className="text-sm text-slate-400">{pl.nieZnalezionoProduktowDodajWlasnyProduktWBaziePonizej}</p>}
          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {filteredProducts.map((p) => {
              const selected = selectedProduct?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProduct(p)}
                  className={`food-search-result flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${
                    selected
                      ? 'border-sky-500 bg-sky-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="font-medium">{p.name}</span>
                  <span className="text-xs text-slate-400">{toNum(p.kcal_per_100g)} {pl.kcal100G}</span>
                </button>
              );
            })}
          </div>

          {selectedProduct && (
            <div className="space-y-3 rounded-xl border border-sky-500/30 bg-slate-950/70 p-3.5">
              <p className="text-sm font-semibold text-sky-400">{selectedProduct.name}</p>
              <div className="flex flex-wrap gap-2" aria-label={pl.masaPorcji}>
                {[50, 100, 150, 200].map((weight) => <button key={weight} type="button" aria-pressed={Number(grams) === weight} onClick={() => setGrams(String(weight))} className={Number(grams) === weight ? 'portion-chip selected' : 'portion-chip'}>{weight}g</button>)}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.masaG}</label>
                  <input
                    type="number"
                    min={1}
                    value={grams}
                    onChange={(e) => setGrams(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{pl.posilek}</label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
                  >
                    {MEAL_TYPES.map((mt) => (
                      <option key={mealLabels[mt] ?? mt} value={mealLabels[mt] ?? mt}>
                        {mealLabels[mt] ?? mt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {preview && (
                <p className="text-xs text-slate-300">
                  {pl.razem} <span className="font-bold text-sky-400">{preview.kcal} {pl.kcal}</span> {pl.b}{' '}
                  {preview.protein}{pl.gT} {preview.fat}{pl.gW} {preview.carbs}{pl.grams}
                </p>
              )}
            </div>
          )}

          <div className="modal-actions flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              {pl.cancel}
            </button>
            <button
              type="submit"
              disabled={!selectedProduct || submitting}
              className="rounded-xl bg-action px-4 py-2 text-sm font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
            >
              {submitting ? pl.zapisywanie : pl.dodajDoDziennika}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
