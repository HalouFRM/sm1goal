import { pl } from '../i18n/pl';
import { useEffect, useMemo, useState, type FormEvent } from 'react';

import { apiFetch } from '../api/client';
import { toNum, type FoodProduct } from '../types';
import { useToast } from './toastState';

interface ProductCatalogProps {
  products: FoodProduct[];
  onProductCreated: () => Promise<void>;
}

export function ProductCatalog({ products, onProductCreated }: ProductCatalogProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [remoteProducts, setRemoteProducts] = useState<FoodProduct[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [searchError, setSearchError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const rows = await apiFetch<FoodProduct[]>(`/products?${new URLSearchParams({ q: search.trim(), limit: '100' })}`, { signal: controller.signal });
        if (!controller.signal.aborted) { setRemoteProducts(rows); setHasMore(rows.length === 100); setSearchError(''); }
      } catch (error) { if (!controller.signal.aborted) setSearchError(error instanceof Error ? error.message : pl.brakPolaczeniaZSerweremSprawdzSiecISprobujPonownie); }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [search, products]);
  const loadMore = async () => {
    try {
      const rows = await apiFetch<FoodProduct[]>(`/products?${new URLSearchParams({ q: search.trim(), limit: '100', offset: String(remoteProducts?.length ?? products.length) })}`);
      setRemoteProducts((current) => [...(current ?? products), ...rows]); setHasMore(rows.length === 100);
    } catch (error) { setSearchError(error instanceof Error ? error.message : pl.brakPolaczeniaZSerweremSprawdzSiecISprobujPonownie); }
  };
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const available = remoteProducts ?? products;
    if (!q) return available;
    return available.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search, remoteProducts]);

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
      showToast('success', `${pl.produkt}${name.trim()}${pl.dodanyDoBazy}`);
      setName('');
      setKcal('');
      setProtein('');
      setFat('');
      setCarbs('');
      setShowForm(false);
      await onProductCreated();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : pl.nieUdaloSieDodacProduktu);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
            {pl.bazaProduktow}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-white">
            {pl.bazaProduktowLabel}{products.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800"
          >

            {showForm ? pl.cancel : pl.nowyProdukt}
          </button>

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
            placeholder={pl.nazwaProduktu}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            required
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input
              type="number"
              min={0}
              step="0.1"
              value={kcal}
              onChange={(e) => setKcal(e.target.value)}
              placeholder={pl.kcal}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              required
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              placeholder={pl.protein}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              required
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              placeholder={pl.fat}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              required
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              placeholder={pl.carbs}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-action px-3 py-2 text-xs font-semibold text-[#090A0D] transition hover:bg-white disabled:opacity-60"
          >
            {submitting ? pl.zapisywanie : pl.zapiszProduktNa100G}
          </button>
        </form>
      )}

      <div className="relative mt-4">

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={pl.szukajProduktu}
          className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
        />
      </div>

      {filteredProducts.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
          {pl.nieZnalezionoProduktow}
        </div>
      ) : (
        <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="catalog-row flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3.5 py-2.5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-white">{product.name}</p>
                  {product.external_source && (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                      {product.external_source}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {pl.na100GB} {toNum(product.protein_per_100g)}{pl.gTLabel}{' '}
                  {toNum(product.fat_per_100g)}{pl.gWLabel} {toNum(product.carbs_per_100g)}{pl.grams}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-200">
                {toNum(product.kcal_per_100g)} {pl.kcal}
              </span>
            </div>
          ))}
        </div>
      )}
      {searchError && <p role="status" className="text-sm text-rose-400">{searchError}</p>}
      {hasMore && <button type="button" className="portion-chip mt-3" onClick={() => void loadMore()}>{pl.loadMore}</button>}
    </div>
  );
}
