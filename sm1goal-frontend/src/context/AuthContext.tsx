import { pl } from '../i18n/pl';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { apiFetch, clearToken, getToken, setToken } from '../api/client';
import { AuthContext } from './authState';
import type { UserProfile } from '../types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getToken()));

  const [profileError, setProfileError] = useState('');

  const profileRequest = useRef(0);

  const refreshProfile = useCallback(async () => {
    const requestId = ++profileRequest.current;
    const token = getToken();
    try {
      const profile = await apiFetch<UserProfile>(`/users/me?${new URLSearchParams({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })}`);
      if (requestId === profileRequest.current && token === getToken()) { setUser(profile); setProfileError(''); }
    } catch (err) {
      if (requestId === profileRequest.current && token === getToken()) {
        setProfileError(pl.nieUdaloSieZaladowacProfiluSprawdzPolaczenieISprobujPonownie);
      }
      throw err;
    }

  }, []);

  useEffect(() => {
    if (!getToken()) {
      return;
    }

    let active = true;
    refreshProfile()
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshProfile]);

  const signedIn = Boolean(user);
  useEffect(() => {
    if (!signedIn) return;
    let lastDay = new Date().toDateString();
    let lastZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const refresh = () => { void refreshProfile().catch(() => {}); };
    const checkDay = () => {
      if (document.visibilityState === 'hidden') return;
      const day = new Date().toDateString();
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (day !== lastDay || zone !== lastZone) { lastDay = day; lastZone = zone; refresh(); }
    };
    window.addEventListener('sm1goal:activity-changed', refresh);
    document.addEventListener('visibilitychange', checkDay);
    const timer = window.setInterval(checkDay, 30000);
    return () => { window.clearInterval(timer); window.removeEventListener('sm1goal:activity-changed', refresh); document.removeEventListener('visibilitychange', checkDay); };
  }, [signedIn, refreshProfile]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      await refreshProfile();
    },
    [refreshProfile]
  );

  const register = useCallback(
    async (email: string, password: string, fullName: string) => {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, full_name: fullName }),
      });
      setToken(res.token);
      await refreshProfile();
    },
    [refreshProfile]
  );

  const logout = useCallback(() => {
    profileRequest.current++;
    clearToken();
    setUser(null);
  }, []);

  const updateUser = useCallback((updated: UserProfile) => {
    profileRequest.current++;
    setUser((prev) => (prev ? { ...prev, ...updated } : updated));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, profileError, login, register, logout, refreshProfile, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}
