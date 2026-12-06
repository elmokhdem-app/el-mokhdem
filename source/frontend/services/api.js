// عميل الخادم الموحد: يضيف التوكن تلقائيا
import axios from 'axios';
import { API_BASE_URL, DEMO_MODE } from '../config/env';
import { demoAdapter } from './demo/adapter';
import { getItem } from './storage';

const api = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });
// نسخة العرض: كل الطلبات ترد من لقطة محفوظة، بلا خادم
if (DEMO_MODE) api.defaults.adapter = demoAdapter;
api.interceptors.request.use(async (cfg) => {
  const token = await getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// رسالة خطأ مفهومة للمستخدم
export const errMsg = (e) => e?.response?.data?.message || (e?.code === 'ERR_NETWORK' ? 'تعذر الاتصال بالخادم' : 'حدث خطأ، حاول مرة أخرى');
export default api;
