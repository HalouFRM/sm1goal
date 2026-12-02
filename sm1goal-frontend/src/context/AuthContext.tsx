import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { apiFetch, clearToken, getToken, setToken } from '../api/client';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  profileError: string;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateUser: (user: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getToken()));

  const [profileError, setProfileError] = useState('');

  const profileRequest = useRef(0);

  const refreshProfile = useCallback(async () => {
    const requestId = ++profileRequest.current;
    const token = getToken();
    setProfileError('');
    try {
      const profile = await apiFetch<UserProfile>('/users/me');
      if (requestId === profileRequest.current && token === getToken()) setUser(profile);
    } catch (err) {
      if (requestId === profileRequest.current && token === getToken()) {
        setProfileError('Не удалось загрузить профиль. Проверьте соединение и повторите запрос.');
      }
      throw err;
    }

  }, []);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }

    let active = true;
    refreshProfile()
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshProfile]);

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

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
