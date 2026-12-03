const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const localApi = configuredApiBase && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configuredApiBase);
const API_BASE = (
  import.meta.env.PROD
    ? (!localApi && configuredApiBase) || 'https://sm1goal-back.onrender.com/api'
    : configuredApiBase || 'http://localhost:3001/api'
).replace(/\/+$/, '');

export function getToken(): string | null {
  return localStorage.getItem('sm1goal_token');
}

export function setToken(token: string): void {
  localStorage.setItem('sm1goal_token', token);
}

export function clearToken(): void {
  localStorage.removeItem('sm1goal_token');
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && !path.startsWith('/auth/')) {
    if (token && token === getToken()) {
      clearToken();
      window.location.href = '/login';
    }
    throw new Error('Сессия истекла. Войдите снова.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Ошибка сервера: ${res.status}`);
  }

  return data as T;
}
