import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';
import { api } from '../api/client';

interface User {
  id: number;
  email: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = 'phantom_token';

// Guest user for bypass mode
const GUEST_USER: User = { id: 0, email: 'guest@localhost' };

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const setToken = useCallback((t: string | null) => {
    setTokenState(t);
    api.setToken(t);
    if (t) {
      localStorage.setItem(TOKEN_KEY, t);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }, []);

  useEffect(() => {
    // Bypass: auto-login as guest, no backend required
    setUser(GUEST_USER);
    setIsLoading(false);
    
    // Try to restore real session if available, but don't block
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      api.setToken(stored);
      api
        .me()
        .then((u: User) => {
          setUser(u);
          setTokenState(stored);
        })
        .catch(() => {
          // Keep guest user on failure
          api.setToken(null);
        });
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await api.login(email, password);
        const t = res.access_token;
        setToken(t);
        const u = await api.me();
        setUser(u);
      } catch {
        // Fallback to guest if backend unavailable
        setUser(GUEST_USER);
      }
    },
    [setToken]
  );

  const register = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await api.register(email, password);
        const t = res.access_token;
        setToken(t);
        const u = await api.me();
        setUser(u);
      } catch {
        // Fallback to guest if backend unavailable
        setUser(GUEST_USER);
      }
    },
    [setToken]
  );

  const logout = useCallback(() => {
    setUser(GUEST_USER); // Stay as guest instead of null
    setToken(null);
  }, [setToken]);

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
