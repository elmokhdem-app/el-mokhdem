// اختبار البحث الفوري ووسوم التقييم: قواعد الفلترة والترتيب بلا شبكة
import assert from 'node:assert/strict';
import { normalize, scoreJob, searchJobs, popularCategories, haversineKm } from '../services/searchRank.js';
import { tagsFor, labelKey, cleanTags, POS_TAGS, NEG_TAGS } from '../services/ratingTags.js';

const t = (n, f) => { try { f(); console.log('ok -', n); } catch (e) { console.error('FAIL -', n, e.message); process.exitCode = 1; } };

const cats = [{ id: 'plumbing', name: { ar: 'سباكة', en: 'Plumbing' } }, { id: 'care', name: { ar: 'تمريض ورعاية كبار السن', en: 'Nursing & elderly care' } }];
const nameOf = (id) => (cats.find((c) => c.id === id) || { name: { ar: '' } }).name.ar;
const jobs = [
  { _id: '1', title: 'تسريب مياه تحت حوض المطبخ', category: 'plumbing', salary: 300, createdAt: '2026-12-01T10:00:00Z', distanceKm: 4.2 },
  { _id: '2', title: 'رعاية مسنة ليلا', category: 'care', salary: 250, createdAt: '2026-12-04T10:00:00Z', distanceKm: 1.1 },
  { _id: '3', title: 'تركيب خلاط جديد', category: 'plumbing', salary: 900, createdAt: '2026-12-03T10:00:00Z', distanceKm: 9.9 },
];

t('normalize unifies alef, ya, ta marbuta and digits', () => {
  assert.equal(normalize('أحمد ٣٢'), 'احمد 32');
  assert.equal(normalize('سبّاكة'), 'سباكه');
});
t('title match beats a description-only match', () => {
  assert.ok(scoreJob(jobs[0], 'تسريب', nameOf('plumbing')) > scoreJob(jobs[2], 'تسريب', nameOf('plumbing')));
});
t('a trade name finds its jobs', () => assert.equal(searchJobs(jobs, { q: 'سباكة', catName: (j) => nameOf(j.category) }).length, 2));
t('every word must match, so one missing word excludes the job', () => {
  assert.equal(searchJobs(jobs, { q: 'حوض سباكة', catName: (j) => nameOf(j.category) }).length, 1);
  assert.equal(searchJobs(jobs, { q: 'حوض تكييف', catName: (j) => nameOf(j.category) }).length, 0);
});
t('empty query returns everything', () => assert.equal(searchJobs(jobs, { q: '' }).length, 3));
t('sort by nearest', () => assert.deepEqual(searchJobs(jobs, { q: '', sort: 'near' }).map((j) => j._id), ['2', '1', '3']));
t('sort by cheapest', () => assert.deepEqual(searchJobs(jobs, { q: '', sort: 'cheap' }).map((j) => j._id), ['2', '1', '3']));
t('sort by newest by default without distance', () => assert.deepEqual(searchJobs(jobs, { q: '' }).map((j) => j._id), ['2', '3', '1']));
t('distance filter drops far jobs', () => assert.deepEqual(searchJobs(jobs, { q: '', km: 5 }).map((j) => j._id), ['2', '1']));
t('category filter', () => assert.equal(searchJobs(jobs, { q: '', category: 'care' }).length, 1));
t('no match returns empty, never the whole list', () => assert.equal(searchJobs(jobs, { q: 'تكييف مركزي', catName: (j) => nameOf(j.category) }).length, 0));
t('popular categories rank by open requests', () => assert.deepEqual(popularCategories(cats, jobs).map((c) => c.id), ['plumbing', 'care']));
t('haversine matches the server rounding', () => assert.equal(haversineKm({ lat: 30.0626, lng: 31.2497 }, { lat: 30.05, lng: 31.33 }), 7.9));

t('positive tags for 4-5 stars, negative below', () => {
  assert.deepEqual(tagsFor(5), POS_TAGS); assert.deepEqual(tagsFor(4), POS_TAGS);
  assert.deepEqual(tagsFor(3), NEG_TAGS); assert.deepEqual(tagsFor(1), NEG_TAGS);
});
t('label changes with every star', () => {
  const labels = [1, 2, 3, 4, 5].map(labelKey);
  assert.equal(new Set(labels).size, 5);
  assert.equal(labelKey(0), '');
});
t('only tags that fit the score are sent', () => {
  assert.deepEqual(cleanTags(['punctual', 'late'], 5), ['punctual']);
  assert.deepEqual(cleanTags(['punctual', 'late'], 2), ['late']);
  assert.deepEqual(cleanTags(['madeUpTag'], 5), []);
  assert.deepEqual(cleanTags(null, 5), []);
});
