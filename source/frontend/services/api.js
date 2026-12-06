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

// الخادم المجاني ينام بعد فترة خمول، فأول طلب بعد النوم يفشل ويظهر للمستخدم كأن التطبيق معطل.
// لذلك نعيد محاولة طلبات القراءة تلقائيا: ثلاث محاولات في نحو عشرين ثانية، وبعدها فقط نعرض الخطأ.
// لا نعيد المحاولة إلا للطلبات التي لا تغيّر شيئا (GET) ولا إلا عند انقطاع الاتصال أو خطأ مؤقت من الخادم.
const RETRY_DELAYS = [7000, 13000];
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const cfg = error.config || {};
    const method = String(cfg.method || 'get').toLowerCase();
    const status = error.response?.status;
    const transient = !error.response || error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || status === 502 || status === 503 || status === 504;
    const tried = cfg.__retryCount || 0;
    if (method !== 'get' || !transient || tried >= RETRY_DELAYS.length) return Promise.reject(error);
    cfg.__retryCount = tried + 1;
    await new Promise((r) => setTimeout(r, RETRY_DELAYS[tried]));
    return api(cfg);
  }
);

// رسالة خطأ مفهومة للمستخدم
export const errMsg = (e) => e?.response?.data?.message || (e?.code === 'ERR_NETWORK' ? 'تعذر الاتصال بالخادم' : 'حدث خطأ، حاول مرة أخرى');
export default api;
