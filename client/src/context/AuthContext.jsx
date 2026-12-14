import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api, { getToken, setToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    async function boot() {
      const token = getToken();
      if (!token) {
        setReady(true);
        return;
      }
      try {
        const data = await api.get('/auth/me');
        setUser(data.user);
      } catch {
        setToken(null);
      } finally {
        setReady(true);
      }
    }
    boot();
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      async login(email, password) {
        const data = await api.post('/auth/login', { email, password });
        setToken(data.token);
        setUser(data.user);
      },
      async register(name, email, password) {
        const data = await api.post('/auth/register', { name, email, password });
        setToken(data.token);
        setUser(data.user);
      },
      logout() {
        setToken(null);
        setUser(null);
      },
    }),
    [user, ready],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
