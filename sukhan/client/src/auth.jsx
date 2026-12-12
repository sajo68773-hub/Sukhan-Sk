import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!localStorage.getItem('sukhan_token')) { setReady(true); return; }
    api('/api/auth/me').then((d) => setUser(d.user)).catch(() => localStorage.removeItem('sukhan_token')).finally(() => setReady(true));
  }, []);
  const login = (token, u) => { localStorage.setItem('sukhan_token', token); setUser(u); };
  const logout = () => { localStorage.removeItem('sukhan_token'); setUser(null); };
  return <Ctx.Provider value={{ user, setUser, login, logout, ready }}>{children}</Ctx.Provider>;
}
