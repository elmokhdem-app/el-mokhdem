// الأدمن يضيف فئة ويعدلها ويعطلها بلا تغيير كود
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert } = await boot();
  const admin = await signup('boss', 'admin'); const owner = await signup('own', 'owner'); const worker = await signup('wrk', 'worker');
  const def = {
    id: 'tutoring', name: { ar: 'دروس خصوصية' }, priceBasis: 'hour', section: 'services',
    schedule: { startsAt: 'optional', hours: 'required' },
    fields: [
      { key: 'subject', type: 'select', label: { ar: 'المادة' }, required: true, options: [{ value: 'math', label: { ar: 'رياضيات' } }, { value: 'arabic', label: { ar: 'عربي' } }] },
      { key: 'grade', type: 'number', label: { ar: 'الصف' }, required: true, min: 1, max: 12 },
    ],
  };
  // الصلاحيات
  assert.strictEqual((await call('GET', '/admin/categories')).status, 401);
  assert.strictEqual((await call('GET', '/admin/categories', null, owner.token)).status, 403);
  assert.strictEqual((await call('POST', '/admin/categories', def, owner.token)).status, 403);
  assert.strictEqual((await call('POST', '/admin/categories', def, worker.token)).status, 403);
  assert.strictEqual((await call('PUT', '/admin/categories/cleaning', { enabled: false }, owner.token)).status, 403); ok('category management is admin-only');

  // تعريفات غير صالحة
  for (const bad of [{ ...def, id: 'Bad Id' }, { ...def, name: {} }, { ...def, priceBasis: 'weekly' }, { ...def, fields: [{ key: 'x', type: 'date', label: { ar: 'س' } }] },
    { ...def, fields: [{ key: 'x', type: 'select', label: { ar: 'س' }, options: [{ value: 'a', label: { ar: 'أ' } }] }] }, { ...def, section: 'weird' },
    { ...def, schedule: { startsAt: 'maybe', hours: 'none' } }, { ...def, fields: [def.fields[0], def.fields[0]] }]) {
    assert.strictEqual((await call('POST', '/admin/categories', bad, admin.token)).status, 400);
  }
  ok('invalid category definitions refused');

  // إضافة فئة جديدة فتظهر وتُستخدم فورا
  assert.strictEqual((await call('POST', '/admin/categories', def, admin.token)).status, 201);
  assert.strictEqual((await call('POST', '/admin/categories', def, admin.token)).status, 409);
  let r = await call('GET', '/categories', null, worker.token);
  assert.ok(r.json.categories.find((c) => c.id === 'tutoring')); ok('new category appears for users');
  r = await call('POST', '/jobs', { category: 'tutoring', title: 'درس رياضيات', hours: 2, salary: 150, details: { subject: 'math', grade: 9 } }, owner.token);
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceBasis, 'hour');
  assert.strictEqual((await call('POST', '/jobs', { category: 'tutoring', title: 'x', hours: 2, details: { subject: 'math' } }, owner.token)).status, 400); ok('job in admin-created category follows its fields');

  // تعديل: إضافة حد للأجر وتغيير أساس السعر
  r = await call('PUT', '/admin/categories/tutoring', { priceBasis: 'visit', priceHint: { min: 50, max: 300 } }, admin.token);
  assert.strictEqual(r.status, 200);
  r = await call('POST', '/jobs', { category: 'tutoring', title: 'x', hours: 2, salary: 1000, details: { subject: 'math', grade: 5 } }, owner.token);
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceOutOfRange, true); // مقترح فقط: ينبه ولا يرفض
  r = await call('POST', '/jobs', { category: 'tutoring', title: 'x', hours: 2, salary: 100, details: { subject: 'math', grade: 5 } }, owner.token);
  assert.strictEqual(r.json.job.priceOutOfRange, false); ok('price range is a suggestion: flagged, not refused');
  r = await call('POST', '/jobs', { category: 'tutoring', title: 'x', hours: 2, salary: 200, details: { subject: 'arabic', grade: 5 } }, owner.token);
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceBasis, 'visit');
  assert.strictEqual((await call('PUT', '/admin/categories/tutoring', { priceBasis: 'weekly' }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', '/admin/categories/nope', { enabled: false }, admin.token)).status, 404);

  // تعطيل: لا طلبات جديدة، وتختفي من القائمة، وتبقى في لوحة الأدمن، والوظائف القديمة باقية
  const oldJob = r.json.job._id;
  assert.strictEqual((await call('PUT', '/admin/categories/tutoring', { enabled: false }, admin.token)).status, 200);
  assert.strictEqual((await call('POST', '/jobs', { category: 'tutoring', title: 'x', hours: 2, details: { subject: 'math', grade: 5 } }, owner.token)).status, 400);
  r = await call('GET', '/categories', null, worker.token); assert.ok(!r.json.categories.find((c) => c.id === 'tutoring'));
  r = await call('GET', '/admin/categories', null, admin.token); assert.ok(r.json.categories.find((c) => c.id === 'tutoring' && c.enabled === false));
  assert.strictEqual((await call('GET', `/jobs/${oldJob}`, null, owner.token)).status, 200); ok('disabled category: no new requests, old jobs remain, admin still sees it');

  // تعديل فئة ابتدائية (تعطيل التنظيف) لا يمنع غيرها
  assert.strictEqual((await call('PUT', '/admin/categories/gardening', { enabled: false }, admin.token)).status, 200);
  assert.strictEqual((await call('POST', '/jobs', { category: 'gardening', title: 'x', details: { workType: 'planting' } }, owner.token)).status, 400);
  assert.strictEqual((await call('POST', '/jobs', { category: 'plumbing', title: 'x', details: { issueType: 'leak' } }, owner.token)).status, 201); ok('seeded categories can be switched off independently');
  await stop(); console.log('ADMIN-CATEGORIES ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
