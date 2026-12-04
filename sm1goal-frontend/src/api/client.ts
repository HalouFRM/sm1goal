import { pl, adminText } from '../i18n/pl';
const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const localApi = configuredApiBase && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configuredApiBase);
const API_BASE = (
  import.meta.env.PROD
    ? (!localApi && configuredApiBase) || 'https://sm1goal-back.onrender.com/api'
    : configuredApiBase || 'http://localhost:3001/api'
).replace(/\/+$/, '');

const readCache = new Map<string, { expires: number; data: unknown }>();
const pendingReads = new Map<string, Promise<unknown>>();
let readVersion = 0;
function invalidateReads() { readVersion++; readCache.clear(); pendingReads.clear(); }

/** Short-lived, session-scoped reads for navigation. Mutations invalidate the cache. */
export async function apiRead<T>(path: string, options: { signal?: AbortSignal } = {}): Promise<T> {
  const key = `${getToken() ?? ''}:${path}`;
  const cached = readCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.data as T;
  let pending = pendingReads.get(key);
  if (!pending) {
    const version = readVersion;
    pending = apiFetch<T>(path).then((data) => {
      if (version === readVersion) {
        if (readCache.size >= 50) readCache.delete(readCache.keys().next().value!);
        readCache.set(key, { data, expires: Date.now() + 10000 });
      }
      return data;
    }).finally(() => { if (pendingReads.get(key) === pending) pendingReads.delete(key); });
    pendingReads.set(key, pending);
  }
  const data = await pending;
  if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  return data as T;
}

export function getToken(): string | null {
  return localStorage.getItem('sm1goal_token');
}

export function setToken(token: string): void {
  invalidateReads();
  localStorage.setItem('sm1goal_token', token);
}

export function clearToken(): void {
  invalidateReads();
  localStorage.removeItem('sm1goal_token');
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const mutating = (options.method ?? 'GET').toUpperCase() !== 'GET';
  if (mutating) invalidateReads();
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try { res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000) }); }
  catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new Error(pl.brakPolaczeniaZSerweremSprawdzSiecISprobujPonownie);
  }

  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (token && token === getToken()) {
      clearToken();
      window.location.href = '/login';
    }
    throw new Error(pl.sesjaWygaslaZalogujSiePonownie);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = res.status === 401 ? pl.nieprawidlowyEMailLubHaslo
      : res.status === 403 ? pl.nieMaszUprawnienDoTejOperacjiLubKontoZostaloZablokowane
      : res.status === 400 ? pl.sprawdzPoprawnoscWprowadzonychDanych
      : res.status === 404 ? pl.nieZnalezionoWpisu
      : res.status === 409 ? (path.startsWith('/admin/products/') ? adminText.productConflict : pl.nieMoznaWykonacOperacjiDaneJuzIstniejaLubSaUzywaneWDzienniku)
      : res.status === 503 ? pl.nieUdaloSiePobracDanychZZewnetrznejBazyMozeszWprowadzicDaneRecznie : pl.nieUdaloSieWykonacOperacjiSprobujPonownie;
    const serverMessage = (data as { error?: unknown }).error;
    throw new Error(typeof serverMessage === 'string' && !/[А-Яа-яЁё]/.test(serverMessage) ? serverMessage : message);
  }

  if (mutating) {
    invalidateReads();
    if (/^\/(meals|workouts)(\/[^/?]+)?$/.test(path) && !path.endsWith('/route-metrics')) window.dispatchEvent(new Event('sm1goal:activity-changed'));
  }
  return data as T;
}
