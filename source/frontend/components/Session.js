// جلسة المستخدم: الحساب الحالي ودوره
import React, { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';
import { setItem, removeItem } from '../services/storage';

const Ctx = createContext(null);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const refresh = useCallback(async () => {
    const { data } = await api.get('/profile');
    setUser(data);
    return data;
  }, []);
  const signIn = useCallback(async (token) => { await setItem('token', token); return refresh(); }, [refresh]);
  const signOut = useCallback(async () => { await removeItem('token'); setUser(null); }, []);
  return <Ctx.Provider value={{ user, refresh, signIn, signOut }}>{children}</Ctx.Provider>;
}
