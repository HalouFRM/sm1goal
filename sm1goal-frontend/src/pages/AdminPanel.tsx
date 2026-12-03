import { pl } from '../i18n/pl';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';

import { useAuth } from '../context/authState';
import { apiFetch } from '../api/client';
import { toNum, type FoodProduct } from '../types';

type AdminUser = { id: string; email: string; name: string; role: 'USER' | 'ADMIN'; isBlocked: boolean; createdAt: string };
export function AdminPanel() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'users' | 'products'>('users');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const requestKey = `${tab}:${query}:${offset}:${revision}`;
  const loading = loadedKey !== requestKey;
  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    const controller = new AbortController();
    const endpoint = tab === 'users' ? '/admin/users' : '/admin/products';
    const params = new URLSearchParams({ limit: '50', offset: String(offset), q: tab === 'products' ? query : '' });
    apiFetch<AdminUser[] | FoodProduct[]>(`${endpoint}?${params}`, { signal: controller.signal })
      .then((rows) => {
        if (controller.signal.aborted) return;
        setError('');
        setHasMore(rows.length === 50);
        if (tab === 'users') setUsers((previous) => offset ? [...previous, ...rows as AdminUser[]] : rows as AdminUser[]);
        else setProducts((previous) => offset ? [...previous, ...rows as FoodProduct[]] : rows as FoodProduct[]);
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : pl.nieUdaloSieZaladowacDanych); })
      .finally(() => { if (!controller.signal.aborted) setLoadedKey(requestKey); });
    return () => controller.abort();
  }, [user?.role, requestKey, tab, query, offset]);
  if (user?.role !== 'ADMIN') return <Navigate to="/" replace />;

  const changeUser = async (target: AdminUser, action: 'role' | 'block') => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const updated = await apiFetch<AdminUser>(`/admin/users/${target.id}/${action}`, {
        method: 'PATCH',
        body: JSON.stringify(action === 'role' ? { role: target.role === 'ADMIN' ? 'USER' : 'ADMIN' } : { isBlocked: !target.isBlocked }),
      });
      setUsers((previous) => previous.map((entry) => entry.id === updated.id ? updated : entry));
    } catch (err) { setError(err instanceof Error ? err.message : pl.nieUdaloSieZmienicUzytkownika); }
    finally { setBusy(false); }
  };
  const deleteProduct = async (product: FoodProduct) => {
    if (busy || !window.confirm(`${pl.usunacProdukt}${product.name}»?`)) return;
    setBusy(true); setError('');
    try {
      await apiFetch(`/admin/products/${product.id}`, { method: 'DELETE' });
      setProducts((previous) => previous.filter((entry) => entry.id !== product.id));
    } catch (err) { setError(err instanceof Error ? err.message : pl.nieUdaloSieUsunacProduktu); }
    finally { setBusy(false); }
  };
  return (
    <section className="space-y-5">
      <h1 className="page-title flex items-center gap-3">{pl.administracja}</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label={pl.sekcjeAdministracji}>
        <button className={tab === 'users' ? 'portion-chip selected' : 'portion-chip'} onClick={() => { setTab('users'); setOffset(0); }}>{pl.uzytkownicy}</button>
        <button className={tab === 'products' ? 'portion-chip selected' : 'portion-chip'} onClick={() => { setTab('products'); setOffset(0); }}>{pl.bazaProduktow}</button>
      </div>
      {error && <div role="alert" className="rounded-xl border border-rose-500/30 p-4 text-rose-300">{error}<button className="ml-3 underline" onClick={() => setRevision((n) => n + 1)}>{pl.odswiez}</button></div>}
      {tab === 'products' && <input aria-label={pl.wyszukiwanieProduktow} className="w-full border border-slate-800 bg-slate-900 p-3" placeholder={pl.szukajPoNazwie} value={query} onChange={(e) => { setQuery(e.target.value); setOffset(0); }} />}
      {loading ? <div role="status" aria-label={pl.ladowanie} className="h-48 animate-pulse rounded-xl bg-slate-900" /> : tab === 'users' ? (
        <div className="space-y-3">{users.map((entry) => <article key={entry.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="min-w-0"><h2 className="font-semibold break-words">{entry.name}</h2><p className="break-all text-sm text-slate-400">{entry.email}</p><p className="mt-2 text-xs text-slate-400"><span className="text-sky-500">{entry.role}</span> · {entry.isBlocked ? pl.zablokowany : pl.aktywny} · {new Date(entry.createdAt).toLocaleDateString('pl-PL')}</p></div>
          <div className="flex flex-wrap gap-2"><button disabled={busy || entry.id === user.id} className="portion-chip disabled:opacity-40" onClick={() => void changeUser(entry, 'role')}>{entry.role === 'ADMIN' ? pl.ustawUSER : pl.ustawADMIN}</button><button disabled={busy || entry.id === user.id} className="portion-chip disabled:opacity-40" onClick={() => void changeUser(entry, 'block')}>{entry.isBlocked ? pl.odblokuj : pl.zablokuj}</button></div>
        </article>)}</div>
      ) : <div className="space-y-3">{products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())).map((product) => <article key={product.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4"><div className="min-w-0"><h2 className="break-words font-medium">{product.name}</h2><p className="text-sm text-slate-400">{toNum(product.kcal_per_100g)} {pl.kcal100G}</p></div><button disabled={busy} aria-label={`${pl.usun}${product.name}`} className="icon-button shrink-0 text-rose-300 disabled:opacity-40" onClick={() => void deleteProduct(product)}><span>{pl.remove}</span></button></article>)}{!products.some((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())) && <p className="text-slate-400">{pl.nieZnalezionoProduktowLabel}</p>}</div>}
      {!loading && hasMore && <button className="portion-chip" onClick={() => setOffset((value) => value + 50)}>{pl.loadMore}</button>}
    </section>
  );
}
