import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Search, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { toNum, type FoodProduct, type Meal } from '../types';
import { useToast } from './Toast';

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
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<FoodProduct | null>(editingMeal?.food_products ?? null);
  const [grams, setGrams] = useState(editingMeal ? String(editingMeal.grams) : '150');
  const [mealType, setMealType] = useState(editingMeal?.meal_type ?? 'Обед');
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [fitatuProducts, setFitatuProducts] = useState<FoodProduct[]>([]);
  const [fitatuBusy, setFitatuBusy] = useState(false);
  const [fitatuError, setFitatuError] = useState('');

  useEffect(() => {
    if (!open || search.trim().length < 2) {
      setFitatuBusy(false);
      setFitatuProducts([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setFitatuBusy(true);
      setFitatuError('');
      try {
        const result = await apiFetch<FoodProduct[]>(`/products/fitatu?q=${encodeURIComponent(search.trim())}`, { signal: controller.signal });
        if (!controller.signal.aborted) setFitatuProducts(result);
      } catch (err) {
        if (!controller.signal.aborted) setFitatuError(err instanceof Error ? err.message : 'Поиск недоступен. Используйте локальный каталог.');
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
    const available = [...products, ...fitatuProducts.filter((hit) => !products.some((p) => p.id === hit.id))];
    if (!q) return available;
    return available.filter((p) => p.name.toLowerCase().includes(q) || fitatuProducts.some((hit) => hit.id === p.id));
  }, [products, search, fitatuProducts]);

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
      showToast('success', editingMeal ? 'Приём пищи обновлён' : 'Приём пищи добавлен');
      setSelectedProduct(null);
      setSearch('');
      onClose();
      try {
        await onCreated();
      } catch {
        showToast('error', 'Запись сохранена. Не удалось обновить список — обновите страницу.');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ошибка добавления приёма пищи');
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className={inline ? 'meal-search-panel' : 'fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm'}
      onClick={onClose}
    >
      <div
        className={inline ? 'p-5 md:p-6' : 'relative z-50 max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">{editingMeal ? 'Редактировать приём пищи' : inline ? 'Найти продукт' : 'Добавить приём пищи'}</h3>
          {!inline && <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                  setSearch(e.target.value);
                  setFitatuProducts([]);
                  setFitatuError('');
                }}
              aria-label="Поиск продуктов"
              placeholder="Название продукта — поиск в каталоге и Fitatu"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {fitatuBusy && <div role="status" className="space-y-2"><span className="text-xs text-slate-400">Ищем в Fitatu…</span><div className="h-12 animate-pulse rounded-xl bg-slate-800" /></div>}
          {fitatuError && <p role="status" className="text-sm text-amber-300">{fitatuError}</p>}
          {!fitatuBusy && !filteredProducts.length && <p className="text-sm text-slate-400">Продукты не найдены. Можно добавить свой продукт в каталоге ниже.</p>}
          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {filteredProducts.map((p) => {
              const selected = selectedProduct?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProduct(p)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition ${
                    selected
                      ? 'border-emerald-500 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="font-medium">{p.name}</span>
                  <span className="text-xs text-slate-400">{toNum(p.kcal_per_100g)} ккал / 100г</span>
                </button>
              );
            })}
          </div>

          {selectedProduct && (
            <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-slate-950/70 p-3.5">
              <p className="text-sm font-semibold text-emerald-400">{selectedProduct.name}</p>
              <div className="flex flex-wrap gap-2" aria-label="Вес порции">
                {[50, 100, 150, 200].map((weight) => <button key={weight} type="button" aria-pressed={Number(grams) === weight} onClick={() => setGrams(String(weight))} className={Number(grams) === weight ? 'portion-chip selected' : 'portion-chip'}>{weight}g</button>)}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Граммовка (г)</label>
                  <input
                    type="number"
                    min={1}
                    value={grams}
                    onChange={(e) => setGrams(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Приём пищи</label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    {MEAL_TYPES.map((mt) => (
                      <option key={mt} value={mt}>
                        {mt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {preview && (
                <p className="text-xs text-slate-300">
                  Итого: <span className="font-bold text-emerald-400">{preview.kcal} ккал</span> · Б{' '}
                  {preview.protein}г / Ж {preview.fat}г / У {preview.carbs}г
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={!selectedProduct || submitting}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? 'Сохранение...' : 'Добавить в дневник'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
