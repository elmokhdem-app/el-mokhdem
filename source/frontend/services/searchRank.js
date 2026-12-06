// services/searchRank.js : بحث فوري في الطلبات بلا سيرفر (يُستخدم مع نتائج السيرفر لتظهر النتائج أثناء الكتابة).
// يوحّد الحروف العربية قبل المقارنة: أ/إ/آ -> ا، ى -> ي، ة -> ه، ويحذف التشكيل والتطويل.

export const normalize = (s) => String(s == null ? '' : s)
  .toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/\s+/g, ' ')
  .trim();

// كل نص يخص الطلب في سلسلة واحدة: العنوان، الصنعة، الوصف، وتفاصيل النموذج
export const haystack = (job, catName = '') => normalize([
  job && job.title,
  catName,
  job && job.category,
  job && job.description,
  job && job.details ? Object.values(job.details).join(' ') : '',
].filter(Boolean).join(' '));

// درجة المطابقة: أعلى للعنوان، ثم الصنعة، ثم الوصف. صفر = لا يطابق
export const scoreJob = (job, query, catName = '') => {
  const q = normalize(query);
  if (!q) return 1;
  const title = normalize(job && job.title);
  const cat = normalize(`${catName} ${(job && job.category) || ''}`);
  const rest = haystack(job, '');
  const tokens = q.split(' ').filter(Boolean);
  let total = 0;
  for (const tk of tokens) {
    if (title.startsWith(tk)) total += 6;
    else if (title.includes(tk)) total += 5;
    else if (cat.includes(tk)) total += 3;
    else if (rest.includes(tk)) total += 1;
    else return 0; // كل كلمة يجب أن توجد
  }
  return total;
};

const distance = (job) => (job && job.distanceKm != null ? job.distanceKm : Infinity);
const price = (job) => {
  const v = job && (job.salary != null ? job.salary : job.agreedPrice);
  return v != null && Number.isFinite(Number(v)) ? Number(v) : Infinity;
};
const age = (job) => {
  const t = job && (job.createdAt || job.updatedAt);
  const n = t ? new Date(t).getTime() : NaN;
  return Number.isFinite(n) ? n : 0;
};

export const SORTS = ['near', 'new', 'cheap'];

// فلترة وترتيب نتائج البحث. الترتيب الافتراضي: الأقرب إن كان هناك مسافة، وإلا الأحدث
export const searchJobs = (jobs, opts = {}) => {
  const list = Array.isArray(jobs) ? jobs : [];
  const { q = '', category = null, km = 0, sort = null, catName = () => '' } = opts;
  const scored = list
    .map((j) => ({ job: j, score: scoreJob(j, q, catName(j)) }))
    .filter((r) => r.score > 0)
    .filter((r) => !category || r.job.category === category)
    .filter((r) => !km || (r.job.distanceKm != null && r.job.distanceKm <= km));

  const mode = sort || (km ? 'near' : 'new');
  scored.sort((a, b) => {
    if (mode === 'near') return distance(a.job) - distance(b.job) || b.score - a.score;
    if (mode === 'cheap') return price(a.job) - price(b.job) || b.score - a.score;
    return age(b.job) - age(a.job) || b.score - a.score;
  });
  return scored.map((r) => r.job);
};

// الأكثر طلبا: أكثر الفئات ظهورا في الطلبات المفتوحة
export const popularCategories = (categories, jobs, limit = 6) => {
  const counts = {};
  (Array.isArray(jobs) ? jobs : []).forEach((j) => {
    if (!j || !j.category) return;
    counts[j.category] = (counts[j.category] || 0) + 1;
  });
  return (Array.isArray(categories) ? categories : [])
    .filter((c) => counts[c.id])
    .sort((a, b) => counts[b.id] - counts[a.id])
    .slice(0, limit);
};

// المسافة بالكيلومتر بين نقطتين (نفس حساب السيرفر) — تُستخدم في النسخة التجريبية
export const haversineKm = (a, b) => {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371; const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat); const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 10) / 10;
};
