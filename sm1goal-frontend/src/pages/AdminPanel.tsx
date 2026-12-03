import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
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
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      apiFetch<AdminUser[]>('/admin/users', { signal: controller.signal }),
      apiFetch<FoodProduct[]>('/admin/products', { signal: controller.signal }),
    ]).then(([u, p]) => { if (!controller.signal.aborted) { setUsers(u); setProducts(p); } })
      .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Не удалось загрузить данные'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [user?.role, revision]);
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
    } catch (err) { setError(err instanceof Error ? err.message : 'Ошибка изменения пользователя'); }
    finally { setBusy(false); }
  };
  const deleteProduct = async (product: FoodProduct) => {
    if (busy || !window.confirm(`Удалить продукт «${product.name}»?`)) return;
    setBusy(true); setError('');
    try {
      await apiFetch(`/admin/products/${product.id}`, { method: 'DELETE' });
      setProducts((previous) => previous.filter((entry) => entry.id !== product.id));
    } catch (err) { setError(err instanceof Error ? err.message : 'Ошибка удаления продукта'); }
    finally { setBusy(false); }
  };
  return (
    <section className="space-y-5">
      <h1 className="page-title flex items-center gap-3"><Shield className="text-emerald-500" />Администрирование</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Раздел администрирования">
        <button className={tab === 'users' ? 'portion-chip selected' : 'portion-chip'} onClick={() => setTab('users')}>Пользователи</button>
        <button className={tab === 'products' ? 'portion-chip selected' : 'portion-chip'} onClick={() => setTab('products')}>Справочник продуктов</button>
      </div>
      {error && <div role="alert" className="rounded-xl border border-rose-500/30 p-4 text-rose-300">{error}<button className="ml-3 underline" onClick={() => setRevision((n) => n + 1)}>Обновить</button></div>}
      {loading ? <div role="status" aria-label="Загрузка" className="h-48 animate-pulse rounded-2xl bg-slate-900" /> : tab === 'users' ? (
        <div className="space-y-3">{users.map((entry) => <article key={entry.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="min-w-0"><h2 className="font-semibold break-words">{entry.name}</h2><p className="break-all text-sm text-slate-400">{entry.email}</p><p className="mt-2 text-xs text-slate-400"><span className="text-emerald-500">{entry.role}</span> · {entry.isBlocked ? 'Заблокирован' : 'Активен'} · {new Date(entry.createdAt).toLocaleDateString('ru-RU')}</p></div>
          <div className="flex flex-wrap gap-2"><button disabled={busy || entry.id === user.id} className="portion-chip disabled:opacity-40" onClick={() => void changeUser(entry, 'role')}>{entry.role === 'ADMIN' ? 'Назначить USER' : 'Назначить ADMIN'}</button><button disabled={busy} className="portion-chip disabled:opacity-40" onClick={() => void changeUser(entry, 'block')}>{entry.isBlocked ? 'Разблокировать' : 'Заблокировать'}</button></div>
        </article>)}</div>
      ) : <div className="space-y-3"><input aria-label="Поиск продуктов" className="w-full border border-slate-800 bg-slate-900 p-3" placeholder="Поиск по названию" value={query} onChange={(e) => setQuery(e.target.value)} />{products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())).map((product) => <article key={product.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"><div className="min-w-0"><h2 className="break-words font-medium">{product.name}</h2><p className="text-sm text-slate-400">{toNum(product.kcal_per_100g)} ккал / 100 г</p></div><button disabled={busy} aria-label={`Удалить ${product.name}`} className="icon-button shrink-0 text-rose-300 disabled:opacity-40" onClick={() => void deleteProduct(product)}><Trash2 size={18} /></button></article>)}{!products.some((p) => p.name.toLowerCase().includes(query.trim().toLowerCase())) && <p className="text-slate-400">Продукты не найдены</p>}</div>}
    </section>
  );
}
