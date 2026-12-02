import { useMemo, useState, type FormEvent } from 'react';
import { Apple, Plus, Search, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { toNum, type FoodProduct } from '../types';
import { useToast } from './Toast';

interface ProductCatalogProps {
  products: FoodProduct[];
  onProductCreated: () => Promise<void>;
}

export function ProductCatalog({ products, onProductCreated }: ProductCatalogProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch<FoodProduct>('/products', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          kcal_per_100g: Number(kcal),
          protein_per_100g: Number(protein),
          fat_per_100g: Number(fat),
          carbs_per_100g: Number(carbs),
        }),
      });
      showToast('success', `Продукт «${name.trim()}» добавлен в каталог`);
      setName('');
      setKcal('');
      setProtein('');
      setFat('');
      setCarbs('');
      setShowForm(false);
      await onProductCreated();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Ошибка добавления продукта');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            Каталог продуктов
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            Каталог продуктов ({products.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
          >
            {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showForm ? 'Отмена' : 'Новый продукт'}
          </button>
          <Apple className="h-5 w-5 text-rose-400" />
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="mt-4 space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Название продукта"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            required
          />
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              min={0}
              step="0.1"
              value={kcal}
              onChange={(e) => setKcal(e.target.value)}
              placeholder="Ккал"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              required
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              placeholder="Белки"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              required
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              placeholder="Жиры"
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              required
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              placeholder="Углев."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {submitting ? 'Сохранение...' : 'Сохранить продукт (на 100 г)'}
          </button>
        </form>
      )}

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск продукта..."
          className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {filteredProducts.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          Продукты не найдены.
        </div>
      ) : (
        <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-white">{product.name}</p>
                  {product.external_source && (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                      {product.external_source}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  На 100 г: Б {toNum(product.protein_per_100g)}г · Ж{' '}
                  {toNum(product.fat_per_100g)}г · У {toNum(product.carbs_per_100g)}г
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200">
                {toNum(product.kcal_per_100g)} ккал
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
