// طلبات حسب الفئة: الحقول الخاصة، الجدولة، أساس السعر
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, Job } = await boot();
  const owner = await signup('own', 'owner'); const worker = await signup('wrk', 'worker');
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const post = (b, u = owner) => call('POST', '/jobs', b, u.token);

  // قائمة الفئات تأتي من البيانات
  let r = await call('GET', '/categories', null, worker.token);
  const ids = r.json.categories.map((c) => c.id);
  for (const id of ['cleaning', 'cooking', 'plumbing', 'painting', 'electrical', 'carpentry', 'appliances', 'drivers', 'security', 'babysitting', 'care', 'events', 'moving', 'gardening', 'ikram_azaa', 'ikram_burial', 'ikram_ghusl_kafan', 'ikram_hearse', 'ikram_full']) assert.ok(ids.includes(id), id);
  assert.ok(r.json.priceBases.hour && r.json.priceBases.shift); ok('GET /categories returns data-driven categories');
  assert.strictEqual((await call('GET', '/categories')).status, 401);

  // تنظيف (الافتراضي): الساعات مطلوبة، وأساس السعر ساعة
  r = await post({ title: 'تنظيف', hours: 4, salary: 300 });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.category, 'cleaning'); assert.strictEqual(r.json.job.priceBasis, 'hour');
  assert.strictEqual((await post({ title: 'تنظيف' })).status, 400); ok('cleaning requires hours; defaults apply');
  r = await post({ category: 'cleaning', title: 'x', hours: 3, details: { homeType: 'castle' } });
  assert.strictEqual(r.status, 400); ok('invalid select option refused');
  r = await post({ category: 'cleaning', title: 'x', hours: 3, details: { rooms: 3, hasPets: true, evil: '<script>' } });
  assert.strictEqual(r.status, 201); assert.deepStrictEqual(r.json.job.details, { rooms: 3, hasPets: true }); ok('unknown detail keys dropped');

  // طبخ: عدد الأشخاص مطلوب، وأساس السعر زيارة
  assert.strictEqual((await post({ category: 'cooking', title: 'طبخ', hours: 3 })).status, 400);
  r = await post({ category: 'cooking', title: 'طبخ', hours: 3, salary: 250, details: { cookLevel: 'chef', peopleCount: 6, mealType: 'lunch', shoppingIncluded: true } });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceBasis, 'visit'); ok('cooking: own fields + visit price basis');

  // مناسبات: الموعد مطلوب ومستقبلي، والساعات اختيارية، حقول الضيوف مطلوبة
  const ev = { category: 'events', title: 'حفل خطوبة', salary: 1500, details: { eventType: 'family', guestCount: 80, staffNeeded: 4 } };
  assert.strictEqual((await post(ev)).status, 400); // بلا موعد
  assert.strictEqual((await post({ ...ev, startsAt: yesterday })).status, 400); ok('events: start time required and must be future');
  assert.strictEqual((await post({ ...ev, startsAt: tomorrow, details: { eventType: 'family' } })).status, 400); ok('events: guestCount/staffNeeded required');
  r = await post({ ...ev, startsAt: tomorrow });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceBasis, 'event'); assert.strictEqual(r.json.job.hours, undefined); ok('events: valid request, hours optional');
  assert.strictEqual((await post({ ...ev, startsAt: tomorrow, details: { ...ev.details, guestCount: 999999 } })).status, 400); ok('number max enforced');

  // رعاية: التمريض يتطلب وصف المهام (شرط مشروط)
  const care = { category: 'care', title: 'مرافقة والدي', startsAt: tomorrow, salary: 600, details: { careType: 'companion', shift: 'night', patientAge: 78, patientCondition: 'ضغط وسكر' } };
  r = await post(care);
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceBasis, 'shift');
  const nurse = { ...care, details: { ...care.details, careType: 'nursing' } };
  assert.strictEqual((await post(nurse)).status, 400); ok('care: nursing requires tasks (conditional field)');
  assert.strictEqual((await post({ ...nurse, details: { ...nurse.details, nursingTasks: 'حقن وقياس سكر' } })).status, 201);

  // فئة غير موجودة، والعاملة ممنوعة
  assert.strictEqual((await post({ category: 'plumbing', title: 'x', hours: 2 })).status, 400); ok('unknown category refused');
  assert.strictEqual((await post({ title: 'x', hours: 2 }, worker)).status, 403);

  // الفلترة بالفئة في البحث
  r = await call('GET', '/jobs/search?category=events', null, worker.token);
  assert.ok(r.json.length >= 1 && r.json.every((j) => j.category === 'events')); ok('search filters by category');
  r = await call('GET', '/jobs/search?category=care', null, worker.token);
  assert.ok(r.json.length >= 2 && r.json.every((j) => j.category === 'care'));

  // وظائف قديمة بلا فئة تُعامل كتنظيف
  // كل الفئات الابتدائية تقبل طلبا صحيحا بحقولها المطلوبة (فحص آلي لكل تعريف)
  const { CATEGORY_SEEDS } = require('../config/categories');
  const { IKRAM_ITEMS } = require('../config/ikramItems');
  const sample = (f) => (f.type === 'number' ? Math.max(f.min || 1, 1) : f.type === 'boolean' ? true : f.type === 'select' ? f.options[0].value : 'نص');
  for (const cat of CATEGORY_SEEDS) {
    const details = {}; cat.fields.filter((f) => f.required).forEach((f) => { details[f.key] = sample(f); });
    const body = { category: cat.id, title: `طلب ${cat.id}`, details };
    if (cat.schedule.hours === 'required') body.hours = 2;
    if (cat.schedule.startsAt === 'required') body.startsAt = tomorrow;
    if (cat.section === 'ikram') {
      // إكرام لا يُطلب من نموذج الفئة العادي: قائمة أسعار ثابتة (بنود)
      const item = IKRAM_ITEMS.find((i) => i.service === cat.id);
      const ikBody = { service: cat.id, title: body.title, details, items: [{ code: item.code, qty: 1 }] };
      if (cat.schedule.startsAt === 'required') ikBody.startsAt = tomorrow;
      r = await call('POST', '/ikram/orders', ikBody, owner.token);
      assert.strictEqual(r.status, 201, `${cat.id}: ${JSON.stringify(r.json)}`);
      assert.strictEqual(r.json.job.section, 'ikram');
      assert.strictEqual(r.json.job.itemsSubtotal, item.price);
      r = await post(body); assert.strictEqual(r.status, 400, `${cat.id} ordinary form refused`);
      if (Object.keys(details).length) { r = await call('POST', '/ikram/orders', { ...ikBody, details: {} }, owner.token); assert.strictEqual(r.status, 400, `${cat.id} missing`); }
      continue;
    }
    r = await post(body); assert.strictEqual(r.status, 201, `${cat.id}: ${JSON.stringify(r.json)}`);
    assert.strictEqual(r.json.job.priceBasis, cat.priceBasis); assert.strictEqual(r.json.job.section, cat.section);
    // وبدون الحقول المطلوبة يُرفض
    if (Object.keys(details).length) { r = await post({ ...body, details: {} }); assert.strictEqual(r.status, 400, `${cat.id} missing`); }
  }
  ok(`all ${CATEGORY_SEEDS.length} seeded categories: valid request accepted, missing required refused`);

  await Job.collection.insertOne({ title: 'قديمة', hours: 2, ownerId: owner.id, status: 'open', country: 'EG', location: { lat: 30.04, lng: 31.23 } });
  r = await call('GET', '/jobs/search?category=cleaning', null, worker.token);
  assert.ok(r.json.some((j) => j.title === 'تنظيف'));
  await stop(); console.log('CATEGORIES ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
