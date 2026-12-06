// الفئات من الخادم (بيانات يديرها الأدمن) + أدوات عرض
import React, { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';

const Ctx = createContext(null);
export const useCategories = () => useContext(Ctx);

export const BASIS = { hour: 'للساعة', job: 'للمهمة', visit: 'للزيارة', event: 'للمناسبة', shift: 'للوردية', day: 'لليوم', month: 'للشهر' };
export const basisKey = (b) => `basis.${b}`;

export function CategoriesProvider({ children }) {
  const [categories, setCategories] = useState([]);
  const [types, setTypes] = useState({});
  const load = useCallback(async () => {
    try { const { data } = await api.get('/categories'); setCategories(data.categories); setTypes(data.documentTypes || {}); return data.categories; } catch (e) { return []; }
  }, []);
  const byId = (id) => categories.find((c) => c.id === id);
  const nameOf = (id, lang = 'ar') => { const n = byId(id)?.name; return n ? (n[lang] || n.ar) : id; };
  return <Ctx.Provider value={{ categories, types, load, byId, nameOf }}>{children}</Ctx.Provider>;
}
