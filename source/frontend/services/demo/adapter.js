// نسخة العرض: محوّل يرد على كل طلبات الواجهة من لقطة بيانات حقيقية محفوظة، بلا خادم
import snapshot from './snapshot.json';
import { searchJobs, haversineKm } from '../searchRank';

const KEY = 'demo-store-v2';
let store = null;

const load = () => {
  if (store) return store;
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) { store = JSON.parse(raw); return store; }
  } catch (e) {}
  store = JSON.parse(JSON.stringify(snapshot));
  save();
  return store;
};
const save = () => {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(store)); } catch (e) {}
};

const emailFromConfig = (config) => {
  const h = config.headers || {};
  const a = h.Authorization || h.authorization || '';
  const m = /^Bearer demo:(.+)$/.exec(a);
  return m ? m[1] : null;
};


// البحث عن أي وظيفة أو طلب داخل اللقطة (لأن تفاصيل الطلب تُبنى من القوائم)
const findJob = (id) => {
  const s = load();
  for (const k of Object.keys(s)) {
    if (!k.includes('|GET ')) continue;
    const v = s[k];
    const arr = Array.isArray(v) ? v : (v && Array.isArray(v.jobs) ? v.jobs : (v && Array.isArray(v.orders) ? v.orders : null));
    if (!arr) continue;
    const hit = arr.find((x) => x && String(x._id) === String(id));
    if (hit) return hit;
  }
  return null;
};

const ok = (data, config) => Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config });
const fail = (status, message, config) => Promise.reject({ response: { status, data: { message }, headers: {}, config }, config, message });

const lookup = (email, method, path) => {
  const s = load();
  if (email && s[`${email}|${method} ${path}`] !== undefined) return s[`${email}|${method} ${path}`];
  const suffix = `|${method} ${path}`;
  const key = Object.keys(s).find((k) => k.endsWith(suffix));
  return key ? s[key] : undefined;
};

const pushInto = (key, item) => {
  const s = load();
  const v = s[key];
  if (Array.isArray(v)) v.unshift(item);
  else if (v && Array.isArray(v.jobs)) v.jobs.unshift(item);
  else if (v && Array.isArray(v.orders)) v.orders.unshift(item);
  else s[key] = [item];
};

export const demoAdapter = async (config) => {
  const method = (config.method || 'get').toUpperCase();
  const rawUrl = config.url || '';
  const path = rawUrl.split('?')[0].replace(/^https?:\/\/[^/]+/, '');
  let body = config.data;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const email = emailFromConfig(config);

  if (method === 'POST' && path === '/login') {
    const known = load()[`acct:${body.email}`];
    if (known && body.password === 'demo12345') return ok({ token: `demo:${body.email}` }, config);
    return fail(401, 'البريد الإلكتروني أو كلمة المرور غير صحيحة', config);
  }

  if (method === 'POST' && path === '/register') {
    const token = `demo:${body.email}`;
    load()[`acct:${body.email}`] = { token };
    save();
    return ok({ token, user: { name: body.name || '', email: body.email, role: body.role || 'owner' } }, config);
  }

  // البحث في النسخة التجريبية: نفس قواعد السيرفر (كلمة، مسافة، ترتيب) بدل إرجاع القائمة كما هي
  if (method === 'GET' && path === '/jobs/search') {
    const params = new URLSearchParams((rawUrl.split('?')[1] || ''));
    const list = lookup(email, 'GET', path);
    const base = Array.isArray(list) ? list : [];
    const cats = lookup(email, 'GET', '/categories');
    const catList = cats && Array.isArray(cats.categories) ? cats.categories : (Array.isArray(cats) ? cats : []);
    const nameOf = (id) => { const c = catList.find((x) => x.id === id); return c && c.name ? (c.name.ar || '') : ''; };
    // الانتباه: Number(null) = 0، فنتحقق من وجود القيمة قبل التحويل وإلا صارت المسافة من خط الصفر
    const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));
    const lat = num(params.get('lat')); const lng = num(params.get('lng'));
    // المسافة كما يحسبها السيرفر عند إرسال الموقع (اللقطة تحفظ الموقع تقريبيا)
    const withDist = base.map((j) => (Number.isFinite(lat) && Number.isFinite(lng) && j.location
      ? { ...j, distanceKm: haversineKm({ lat, lng }, j.location) }
      : j));
    const out = searchJobs(withDist, {
      q: params.get('q') || '',
      category: params.get('category') || null,
      km: Number(params.get('km') || 0),
      sort: params.get('sort') || null,
      catName: (j) => nameOf(j.category),
    });
    return ok(out, config);
  }

  if (method === 'GET') {
    let data = lookup(email, 'GET', path);
    // تفاصيل الطلب تُبنى أولا (isOwner وبطاقة التقييم) قبل إرجاع اللقطة كما هي
    const jobMatch = /^\/jobs\/([0-9a-zA-Z]+)$/.exec(path);
    if (!jobMatch && data !== undefined && !(typeof data === 'object' && data && !Array.isArray(data) && Object.keys(data).length === 0)) return ok(data, config);
    if (jobMatch) {
      // نفضّل تفاصيل هذا الحساب المحفوظة على البحث في قوائم الآخرين (وإلا ظهر تقييم شخص آخر)
      const job = (data && typeof data === 'object' && String(data._id) === String(jobMatch[1])) ? data : findJob(jobMatch[1]);
      if (job) {
        const me = (load()[`${email}|GET /profile`] || {})._id;
        const isOwner = me ? String(job.ownerId) === String(me) : false;
        // في النسخة التجريبية لا تُحفظ صور المستخدمين، فالبطاقة بالاسم فقط
        const ratee = isOwner
          ? (job.assignedWorkerName ? { id: job.assignedWorkerId, name: job.assignedWorkerName, photo: '', ratingAverage: null, ratingCount: 0, tier: null } : null)
          : { id: job.ownerId, name: job.ownerName || '', photo: '', ratingAverage: null, ratingCount: 0, tier: null };
        return ok({ ...job, isOwner, ratee }, config);
      }
    }
    if (data !== undefined) return ok(data, config);
    // eslint-disable-next-line no-console
    console.warn('[demo-miss]', method, path);
    if (/^\/(jobs|materials|areas|categories|conversations|messages|wallet|documents|admin)/.test(path)) return ok([], config);
    return ok({}, config);
  }

  if (method === 'POST' && path === '/jobs') {
    const id = 'demo-job-' + Date.now();
    const job = { _id: id, status: 'open', createdAt: new Date().toISOString(), offers: [], applications: [], ...body, isOwner: true };
    load()[`${email}|GET /jobs/${id}`] = job;
    pushInto(`${email}|GET /jobs/mine`, job);
    pushInto(`${email}|GET /jobs`, job);
    save();
    return ok({ job }, config);
  }

  if (method === 'POST' && /^\/jobs\/[^/]+\/rate$/.test(path)) {
    const id = path.split('/')[2];
    const s2 = load();
    const detailKey = `${email}|GET /jobs/${id}`;
    if (s2[detailKey]) s2[detailKey] = { ...s2[detailKey], iRated: true };
    const mine = s2[`${email}|GET /jobs/mine`];
    if (Array.isArray(mine)) s2[`${email}|GET /jobs/mine`] = mine.map((j) => (String(j._id) === String(id) ? { ...j, iRated: true } : j));
    s2[`${email}|GET /jobs/${id}/ratings`] = [{ _id: 'demo-rate-' + Date.now(), score: body.score, tags: body.tags || [], comment: body.comment || '' }];
    save();
    return ok({ message: 'تم إضافة التقييم' }, config);
  }

  if (method === 'POST' && /^\/jobs\/[^/]+\/offers$/.test(path)) {
    const offer = { _id: 'demo-offer-' + Date.now(), status: 'pending', ...body };
    pushInto(`${email}|GET ${path}`, offer);
    save();
    return ok({ offer }, config);
  }

  if (method === 'POST' && path === '/messages') {
    const message = { _id: 'demo-msg-' + Date.now(), createdAt: new Date().toISOString(), ...body };
    pushInto(`${email}|GET /messages`, message);
    save();
    return ok({ message }, config);
  }

  if (method === 'POST' && path === '/ikram/orders') {
    const id = 'demo-ikram-' + Date.now();
    const job = { _id: id, status: 'open', createdAt: new Date().toISOString(), ...body, isOwner: true };
    load()[`${email}|GET /jobs/${id}`] = job;
    pushInto(`${email}|GET /ikram/orders`, job);
    save();
    return ok({ job }, config);
  }

  if (method === 'POST' && path === '/material-orders') {
    const order = { _id: 'demo-mat-' + Date.now(), status: 'placed', createdAt: new Date().toISOString(), ...body };
    pushInto(`${email}|GET /material-orders`, order);
    save();
    return ok({ order }, config);
  }

  if (method === 'PUT') {
    const current = lookup(email, 'GET', path);
    return ok(current && typeof current === 'object' ? current : { ok: true }, config);
  }

  const asGet = lookup(email, 'GET', path);
  if (asGet !== undefined) return ok(asGet, config);
  return ok({ ok: true }, config);
};

export const demoAccounts = ['mona@demo.com', 'tarek@demo.com', 'hoda@demo.com', 'souad@demo.com', 'naglaa@demo.com', 'mahmoud@demo.com', 'nour@demo.com', 'shop@demo.com', 'admin@demo.com', 'salma@demo.com'];
