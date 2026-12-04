import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../context/authState';
import { apiFetch } from '../api/client';
import { adminText as t } from '../i18n/pl';
import { toNum, type FoodProduct } from '../types';

type AdminUser = { id: string; email: string; name: string; role: 'USER' | 'ADMIN'; isBlocked: boolean; createdAt: string; isActive?: boolean };
type Overview = { totalUsers: number; activeUsers: number; blockedUsers: number; adminCount: number; totalWorkouts: number; totalMeals: number; totalProducts: number; recentUsers: AdminUser[]; systemStatus: { database: string; responseTimeMs: number } };
type View = 'overview' | 'users' | 'products' | 'tools';
const fields = [ ['name', t.name], ['kcal_per_100g', t.kcal], ['protein_per_100g', t.protein], ['fat_per_100g', t.fat], ['carbs_per_100g', t.carbs] ] as const;
const emptyDraft = { name: '', kcal_per_100g: '', protein_per_100g: '', fat_per_100g: '', carbs_per_100g: '' };
const date = (value: string) => new Date(value).toLocaleDateString('pl-PL');
const number = (value: number) => value.toLocaleString('pl-PL', { maximumFractionDigits: 1 });
function csvCell(value: unknown) {
  const string = String(value ?? '');
  // Prevent spreadsheet formula execution for user-controlled cells.
  return `"${(/^[\s]*[=+@-]/.test(string) ? "'" : '') + string.replace(/"/g, '""')}"`;
}
function downloadCsv(filename: string, rows: unknown[][]) {
  const blob = new Blob(['\uFEFF', rows.map(row => row.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AdminPanel({ view = 'overview' }: { view?: View }) {
  const { user } = useAuth();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [products, setProducts] = useState<FoodProduct[]>([]);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState(''); const [status, setStatus] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [loadedKey, setLoadedKey] = useState(''); const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0); const [hasMore, setHasMore] = useState(false); const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState(emptyDraft); const [editing, setEditing] = useState<string | null>(null);
  const mutation = useRef(false); const exportRequest = useRef<AbortController | null>(null);
  const requestKey = JSON.stringify([view, query, role, status, offset, revision]);
  const loading = view !== 'tools' && loadedKey !== requestKey;
  useEffect(() => {
    if (view === 'tools') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({ limit: '50', offset: String(offset), q: query });
      if (view === 'users') { if (role) params.set('role', role); if (status) params.set('status', status); }
      try {
        if (view === 'overview') {
          const data = await apiFetch<Overview>('/admin/overview', { signal: controller.signal });
          if (!controller.signal.aborted) setOverview(data);
        } else {
          const rows = await apiFetch<AdminUser[] | FoodProduct[]>(`/admin/${view}?${params}`, { signal: controller.signal });
          if (controller.signal.aborted) return;
          setHasMore(rows.length === 50);
          if (view === 'users') setUsers(previous => offset ? [...previous, ...rows as AdminUser[]] : rows as AdminUser[]);
          else setProducts(previous => offset ? [...previous, ...rows as FoodProduct[]] : rows as FoodProduct[]);
        }
        if (!controller.signal.aborted) setError('');
      } catch (err) { if (!controller.signal.aborted) { setError(err instanceof Error ? err.message : t.failed); if (view === 'overview') setOverview(null); } }
      finally { if (!controller.signal.aborted) setLoadedKey(requestKey); }
    }, query ? 300 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [view, query, role, status, offset, revision, requestKey]);
  useEffect(() => () => exportRequest.current?.abort(), []);
  const mutate = async (operation: () => Promise<void>) => {
    if (mutation.current) return;
    mutation.current = true; setBusy(true); setError(''); setNotice('');
    try { await operation(); }
    catch (err) { setError(err instanceof Error ? err.message : t.failed); }
    finally { mutation.current = false; setBusy(false); }
  };
  const refresh = () => { setOffset(0); setRevision(value => value + 1); };
  const changeUser = (entry: AdminUser, action: 'role' | 'block') => void mutate(async () => {
    const updated = await apiFetch<AdminUser>(`/admin/users/${entry.id}/${action}`, { method: 'PATCH', body: JSON.stringify(action === 'role' ? { role: entry.role === 'ADMIN' ? 'USER' : 'ADMIN' } : { isBlocked: !entry.isBlocked }) });
    setUsers(previous => previous.map(row => row.id === updated.id ? updated : row));
    refresh();
  });
  const saveProduct = (event: FormEvent) => {
    event.preventDefault();
    void mutate(async () => {
      const body = Object.fromEntries(fields.map(([key]) => [key, key === 'name' ? draft[key].trim() : Number(draft[key])]));
      await apiFetch(`/admin/products${editing ? `/${editing}` : ''}`, { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      setEditing(null); setDraft(emptyDraft); setNotice(t.saved); refresh();
    });
  };
  const removeProduct = (product: FoodProduct) => {
    if (!window.confirm(`${t.confirmRemove} „${product.name}”?`)) return;
    void mutate(async () => {
      await apiFetch(`/admin/products/${product.id}`, { method: 'DELETE' });
      if (editing === product.id) { setEditing(null); setDraft(emptyDraft); }
      setNotice(t.removed); refresh();
    });
  };
  const exportRows = (kind: 'users' | 'products') => void mutate(async () => {
    const controller = new AbortController(); exportRequest.current = controller;
    const rows: unknown[][] = [kind === 'users' ? ['ID', t.name, 'E-mail', t.role, t.status, t.joined] : ['ID', t.name, `${t.kcal} / 100 g`, `${t.protein} / 100 g`, `${t.fat} / 100 g`, `${t.carbs} / 100 g`]];
    for (let position = 0; ; position += 500) {
      const page = await apiFetch<AdminUser[] | FoodProduct[]>(`/admin/${kind}?limit=500&offset=${position}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (kind === 'users') rows.push(...(page as AdminUser[]).map(row => [row.id, row.name, row.email, row.role, row.isBlocked ? t.blocked : t.active, row.createdAt]));
      else rows.push(...(page as FoodProduct[]).map(row => [row.id, row.name, toNum(row.kcal_per_100g), toNum(row.protein_per_100g), toNum(row.fat_per_100g), toNum(row.carbs_per_100g)]));
      if (page.length < 500) break;
    }
    downloadCsv(`sm1goal-${kind === 'users' ? 'uzytkownicy' : 'produkty'}.csv`, rows); setNotice(t.exportDone);
  });
  const userTable = (entries: AdminUser[], editable: boolean) => <div className="admin-table-wrap" tabIndex={0} role="region" aria-label={editable ? t.users : t.recent}><table><thead><tr><th>{t.user}</th><th>{t.role}</th><th>{t.status}</th><th>{editable ? t.actions : t.joined}</th></tr></thead><tbody>{entries.map(entry => <tr key={entry.id}><td><strong>{entry.name}</strong><small>{entry.email}</small></td><td><span className="admin-badge">{entry.role}</span>{editable && <button disabled={busy || entry.id === user?.id} onClick={() => changeUser(entry, 'role')}>{entry.role === 'ADMIN' ? t.setUser : t.setAdmin}</button>}</td><td>{entry.isBlocked ? t.blocked : t.active}</td><td>{editable ? entry.id === user?.id ? <span>{t.self}</span> : <button disabled={busy} onClick={() => changeUser(entry, 'block')}>{entry.isBlocked ? t.unblock : t.block}</button> : date(entry.createdAt)}</td></tr>)}</tbody></table>{!entries.length && <p className="admin-empty">{t.empty}</p>}</div>;
  return <>
    <div className="admin-page-heading"><div><h1>{t[view]}</h1><p>{view === 'overview' ? t.overviewDescription : view === 'users' ? t.usersDescription : view === 'products' ? t.productsDescription : t.exportDescription}</p></div>{view !== 'tools' && <button disabled={loading || busy} onClick={refresh}>{t.refresh}</button>}</div>
    {error && <div role="alert" className="admin-alert">{error}{view !== 'tools' && <button onClick={refresh}>{t.retry}</button>}</div>}
    {notice && <p role="status" className="admin-notice">{notice}</p>}
    {view === 'overview' && <>{loading ? <p role="status">{t.loading}</p> : overview && <>
      <div className="admin-kpis">{(['totalUsers', 'activeUsers', 'blockedUsers', 'adminCount', 'totalWorkouts', 'totalMeals', 'totalProducts'] as const).map(key => <section key={key}><h2>{t[key]}</h2><strong>{number(overview[key])}</strong></section>)}<section><h2>{t.server}</h2><strong className="admin-health">{overview.systemStatus.database === 'ok' ? t.healthy : t.failed}</strong></section></div>
      <p className="admin-caption">{t.activeNote}</p>
      <section className="admin-section"><h2>{t.recent}</h2>{userTable(overview.recentUsers, false)}</section>
      <section className="admin-section"><h2>{t.server}</h2><dl className="admin-system"><div><dt>API / {t.database}</dt><dd>{t.healthy}</dd></div><div><dt>{t.response}</dt><dd>{overview.systemStatus.responseTimeMs} ms</dd></div></dl><p className="admin-caption">{t.responseNote}</p></section>
    </>}</>}
    {view === 'users' && <><div className="admin-filters"><input aria-label={t.searchUsers} placeholder={t.searchUsers} value={query} onChange={event => { setQuery(event.target.value); setOffset(0); }} /><select aria-label={t.roleFilter} value={role} onChange={event => { setRole(event.target.value); setOffset(0); }}><option value="">{t.all}</option><option>USER</option><option>ADMIN</option></select><select aria-label={t.statusFilter} value={status} onChange={event => { setStatus(event.target.value); setOffset(0); }}><option value="">{t.all}</option><option value="active">{t.activeUsers}</option><option value="blocked">{t.blockedUsers}</option></select></div><p className="admin-caption">{t.activeNote}</p>{loading ? <p role="status">{t.loading}</p> : userTable(users, true)}</>}
    {view === 'products' && <><form className="admin-product-form" onSubmit={saveProduct}><h2>{editing ? t.editProduct : t.newProduct}</h2><p className="admin-caption">{t.per100}{editing && ` · ${t.editNote}`}</p><div>{fields.map(([key, label]) => <label key={key}>{label}<input required maxLength={key === 'name' ? 200 : undefined} type={key === 'name' ? 'text' : 'number'} min={key === 'name' ? undefined : 0} max={key === 'name' ? undefined : key === 'kcal_per_100g' ? 9999.99 : 999.99} step={key === 'name' ? undefined : '0.01'} value={draft[key]} onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value }))} /></label>)}</div><div className="admin-form-actions"><button className="admin-primary" disabled={busy}>{editing ? t.save : t.add}</button>{editing && <button type="button" disabled={busy} onClick={() => { setEditing(null); setDraft(emptyDraft); }}>{t.cancel}</button>}</div></form>
      <input className="admin-search" aria-label={t.searchProducts} placeholder={t.searchProducts} value={query} onChange={event => { setQuery(event.target.value); setOffset(0); }} />
      {loading ? <p role="status">{t.loading}</p> : <div className="admin-table-wrap" tabIndex={0} role="region" aria-label={t.products}><table><caption className="admin-table-caption">{t.per100}</caption><thead><tr>{[t.name, t.kcal, t.protein, t.fat, t.carbs, t.actions].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{products.map(product => <tr key={product.id}><td>{product.name}</td>{fields.slice(1).map(([key]) => <td key={key}>{number(toNum(product[key]))}</td>)}<td><div className="admin-row-actions"><button disabled={busy} onClick={() => { setEditing(product.id); setDraft(Object.fromEntries(fields.map(([key]) => [key, String(product[key])])) as typeof emptyDraft); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{t.edit}</button><button disabled={busy} onClick={() => removeProduct(product)}>{t.remove}</button></div></td></tr>)}</tbody></table>{!products.length && <p className="admin-empty">{t.empty}</p>}</div>}</>}
    {(view === 'users' || view === 'products') && !loading && hasMore && <button disabled={busy} onClick={() => setOffset(value => value + 50)}>{t.loadMore}</button>}
    {view === 'tools' && <section className="admin-section"><h2>{t.exportTitle}</h2><p>{t.exportPrivacy}</p><div className="admin-export-actions"><button disabled={busy} onClick={() => exportRows('users')}>{t.exportUsers}</button><button disabled={busy} onClick={() => exportRows('products')}>{t.exportProducts}</button></div>{busy && <p role="status">{t.exporting}</p>}</section>}
  </>;
}
