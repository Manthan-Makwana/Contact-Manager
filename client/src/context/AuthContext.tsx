import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateUserPreferences,
} from '@/lib/api';
import type { ThemeMode, User, UserPreferences } from '@/types/contact';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  refreshUser: () => Promise<void>;
  savePreferences: (partial: Partial<UserPreferences>) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyThemeToDocument(theme: ThemeMode | undefined) {
  const root = document.documentElement;
  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme || 'light';

  if (resolved === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const current = await fetchCurrentUser();
      setUser(current);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    applyThemeToDocument(user?.preferences?.theme);
    if (user?.preferences?.theme !== 'system') return;

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyThemeToDocument('system');
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [user?.preferences?.theme]);

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await loginUser({ email, password });
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const created = await registerUser({ name, email, password });
      setUser(created);
      return created;
    },
    []
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    applyThemeToDocument('light');
  }, []);

  const savePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      const updated = await updateUserPreferences(partial);
      setUser(updated);
      return updated;
    },
    []
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      setUser,
      refreshUser,
      savePreferences,
    }),
    [user, loading, login, register, logout, refreshUser, savePreferences]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
