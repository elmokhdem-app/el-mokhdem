// سياسات المنصة: إيقاف، فئات مقدم الخدمة، اعتماد إكرام، خصوصية الأسرة، مفتاح الرخص
const { boot } = require('./helpers');
(async () => {
  const { call, signup, bid, grantDocs, stop, ok, assert, User } = await boot();
  const admin = await signup('boss', 'admin'); const owner = await signup('own', 'owner');
  const w1 = await signup('w1', 'worker'); const w2 = await signup('w2', 'worker');
  const tomorrow = new Date(Date.now() + 86400000).toISOString();

  // فئات مقدم الخدمة وتطابق الطلبات
  let r = await call('PUT', '/profile', { categories: ['plumbing', 'cooking'] }, w1.token); assert.strictEqual(r.status, 200);
  assert.strictEqual((await call('PUT', '/profile', { categories: ['nope'] }, w1.token)).status, 400);
  assert.strictEqual((await call('PUT', '/profile', { categories: ['ikram_azaa'] }, w1.token)).status, 400);
  assert.strictEqual((await call('PUT', '/profile', { categories: ['plumbing'] }, owner.token)).status, 403); ok('workers choose categories; invalid/ikram/owner refused');
  await call('POST', '/jobs', { title: 'تنظيف', hours: 2 }, owner.token);
  await call('POST', '/jobs', { category: 'plumbing', title: 'سباكة', details: { issueType: 'leak' } }, owner.token);
  r = await call('GET', '/jobs/search', null, w1.token); assert.ok(r.json.length >= 1 && r.json.every((j) => ['plumbing', 'cooking'].includes(j.category)));
  r = await call('GET', '/jobs/search?all=1', null, w1.token); assert.ok(r.json.some((j) => j.category === 'cleaning'));
  r = await call('GET', '/jobs/search', null, w2.token); assert.ok(r.json.some((j) => j.category === 'cleaning')); ok('search matches worker categories (all=1 shows everything; no categories = everything)');

  // مستندات الاعتماد إلزامية (افتراضيا): لا تقديم قبل اعتماد الأدمن
  r = await call('POST', '/jobs', { category: 'security', title: 'حراسة', startsAt: tomorrow, details: { guardType: 'guard', shift: 'day' } }, owner.token);
  const secJob = r.json.job._id;
  r = await call('POST', `/jobs/${secJob}/apply`, {}, w1.token);
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.missing[0].type, 'security_license'); assert.strictEqual(r.json.missing[0].state, 'missing');
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  assert.strictEqual((await call('POST', '/documents', { type: 'security_license', imageData: 'hello' }, w1.token)).status, 400);
  assert.strictEqual((await call('POST', '/documents', { type: 'security_license', imageData: png }, owner.token)).status, 403);
  assert.strictEqual((await call('POST', '/documents', { type: 'security_license', imageData: png }, w1.token)).status, 201);
  r = await call('POST', `/jobs/${secJob}/apply`, {}, w1.token); assert.strictEqual(r.json.missing[0].state, 'pending'); ok('apply blocked until documents are uploaded and approved');
  r = await call('GET', '/admin/documents', null, admin.token); assert.strictEqual(r.json.length, 1);
  assert.strictEqual((await call('GET', '/admin/documents', null, w1.token)).status, 403);
  const d = r.json[0];
  r = await call('GET', `/admin/documents/${d.userId}/${d.docId}`, null, admin.token); assert.strictEqual(r.json.imageData, png);
  r = await call('GET', '/documents', null, w1.token); assert.strictEqual(r.json[0].imageData, undefined);
  assert.strictEqual((await call('PUT', `/admin/documents/${d.userId}/${d.docId}`, { status: 'rejected', note: 'الصورة غير واضحة' }, admin.token)).status, 200);
  r = await call('POST', `/jobs/${secJob}/apply`, {}, w1.token); assert.strictEqual(r.json.missing[0].state, 'rejected');
  await call('POST', '/documents', { type: 'security_license', imageData: png }, w1.token);
  r = await call('GET', '/admin/documents', null, admin.token);
  assert.strictEqual((await call('PUT', `/admin/documents/${r.json[0].userId}/${r.json[0].docId}`, { status: 'approved' }, admin.token)).status, 200);
  assert.strictEqual((await call('POST', `/jobs/${secJob}/apply`, {}, w1.token)).status, 201); ok('admin approval opens applying; rejected docs can be re-uploaded');
  // حِرَفي: شهادة خبرة + ترخيص مزاولة بسنوات خبرة لا تقل عن الحد
  r = await call('POST', '/jobs', { category: 'plumbing', title: 'سباكة 2', details: { issueType: 'leak' } }, owner.token); const plJob = r.json.job._id;
  assert.strictEqual((await call('POST', `/jobs/${plJob}/apply`, {}, w2.token)).json.missing.length, 2);
  assert.strictEqual((await call('POST', '/documents', { type: 'trade_license', imageData: png }, w2.token)).status, 201); // بلا حد لسنوات الخبرة
  await call('POST', '/documents', { type: 'experience_certificate', imageData: png }, w2.token);
  r = await call('GET', '/admin/documents', null, admin.token);
  for (const x of r.json.filter((x) => x.userId === w2.id)) await call('PUT', `/admin/documents/${x.userId}/${x.docId}`, { status: 'approved' }, admin.token);
  assert.strictEqual((await call('POST', `/jobs/${plJob}/apply`, {}, w2.token)).status, 201); ok('tradesman needs experience certificate + trade licence approved, no minimum years');
  r = await call('GET', `/jobs/${plJob}`, null, w1.token); assert.ok(r.json.credentialGaps.length === 2); ok('job detail tells the worker what is missing');
  // مفتاح الطوارئ: ENFORCE_CREDENTIALS=0
  require('../config/admin').policy.enforceCredentials = false;
  r = await call('POST', '/jobs', { category: 'drivers', title: 'سائق', startsAt: tomorrow, details: { vehicleBy: 'driver_car' } }, owner.token);
  assert.strictEqual((await call('POST', `/jobs/${r.json.job._id}/apply`, {}, w2.token)).status, 201);
  require('../config/admin').policy.enforceCredentials = true;

  // بوابة التسجيل (مثل inDrive): لا رؤية للطلبات قبل اعتماد الرقم القومي والفيش
  const nw = await signup('newbie', 'worker', { noDocs: true });
  const jobA = (await call('POST', '/jobs', { title: 'تنظيف', hours: 2 }, owner.token)).json.job._id;
  r = await call('GET', '/jobs/search', null, nw.token);
  assert.strictEqual(r.status, 403); assert.strictEqual(r.json.code, 'verification_required'); assert.deepStrictEqual(r.json.missing.map((m) => m.type).sort(), ['national_id', 'police_clearance']);
  assert.strictEqual((await call('GET', `/jobs/${jobA}`, null, nw.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${jobA}/apply`, {}, nw.token)).status, 403);
  assert.strictEqual((await call('GET', '/jobs/search', null, owner.token)).status, 200); // أصحاب الطلبات لا تشملهم البوابة
  await call('POST', '/documents', { type: 'national_id', imageData: png }, nw.token); await call('POST', '/documents', { type: 'police_clearance', imageData: png }, nw.token);
  assert.strictEqual((await call('GET', '/jobs/search', null, nw.token)).status, 403); // قيد المراجعة لا يكفي
  r = await call('GET', '/admin/documents', null, admin.token);
  for (const x of r.json.filter((x) => x.userId === nw.id)) await call('PUT', `/admin/documents/${x.userId}/${x.docId}`, { status: 'approved' }, admin.token);
  assert.strictEqual((await call('GET', '/jobs/search', null, nw.token)).status, 200); ok('requests are invisible until national ID + police clearance are admin-approved');

  // إكرام: تسجيل مقدم الخدمة واعتماده
  r = await call('POST', '/ikram/orders', { service: 'ikram_hearse', title: 'نقل', startsAt: tomorrow, details: { pickupFrom: 'hospital', destination: 'cemetery' }, description: 'تفاصيل خاصة', items: [{ code: 'hearse_city', qty: 1 }] }, owner.token);
  const ik = r.json.job._id;
  assert.strictEqual((await call('GET', '/jobs/search?section=ikram', null, w1.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${ik}/apply`, {}, w1.token)).status, 403);
  assert.strictEqual((await call('POST', '/ikram/register', {}, w1.token)).status, 400);
  assert.strictEqual((await call('POST', '/ikram/register', { note: 'خبرة 5 سنوات في الجنائز' }, owner.token)).status, 403);
  assert.strictEqual((await call('POST', '/ikram/register', { note: 'خبرة 5 سنوات في الجنائز' }, w1.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${ik}/apply`, {}, w1.token)).status, 403); // قيد المراجعة
  r = await call('GET', '/admin/users?ikramProvider=pending', null, admin.token); assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].ikramNote, 'خبرة 5 سنوات في الجنائز');
  assert.strictEqual((await call('PUT', `/admin/users/${w1.id}/ikram`, { status: 'approved' }, w1.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/users/${w2.id}/ikram`, { status: 'approved' }, admin.token)).status, 400); // لم يسجل
  assert.strictEqual((await call('PUT', `/admin/users/${w1.id}/ikram`, { status: 'approved' }, admin.token)).status, 200);
  r = await call('GET', '/jobs/search?section=ikram', null, w1.token); assert.strictEqual(r.status, 200); assert.ok(r.json.length >= 1); ok('ikram provider: register, pending, admin approves, then sees requests');

  // خصوصية: التفاصيل لا تظهر في التصفح ولا لغير المُسند
  assert.ok(r.json.every((j) => j.details === undefined));
  r = await call('GET', `/jobs/${ik}`, null, w1.token); assert.strictEqual(r.json.details, undefined);
  assert.strictEqual((await call('POST', `/jobs/${ik}/apply`, {}, w1.token)).status, 201);
  r = await call('GET', `/jobs/${ik}`, null, w1.token); assert.strictEqual(r.json.details, undefined); // متقدم لم يُقبل بعد
  assert.strictEqual((await call('POST', `/ikram/orders/${ik}/assign`, { workerId: w1.id }, owner.token)).status, 200);
  r = await call('GET', `/jobs/${ik}`, null, w1.token); assert.strictEqual(r.json.details.pickupFrom, 'hospital');
  r = await call('GET', `/jobs/${ik}`, null, admin.token); assert.strictEqual(r.json.details.destination, 'cemetery');
  r = await call('GET', `/jobs/${ik}`, null, owner.token); assert.ok(r.json.details);
  await User.updateOne({ _id: w2.id }, { ikramProvider: 'approved' });
  r = await call('GET', `/jobs/${ik}`, null, w2.token); assert.strictEqual(r.json.details, undefined); ok('ikram family details: owner, assigned provider and admin only');

  // الإيقاف
  assert.strictEqual((await call('PUT', `/admin/users/${w2.id}/suspend`, { suspended: true }, owner.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/users/${admin.id}/suspend`, { suspended: true }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', `/admin/users/${w2.id}/suspend`, { suspended: 'yes' }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', `/admin/users/${w2.id}/suspend`, { suspended: true }, admin.token)).status, 200);
  assert.strictEqual((await call('GET', '/profile', null, w2.token)).status, 403);
  assert.strictEqual((await call('POST', '/login', { email: 'w2@x.com', password: 'password1' })).status, 403);
  r = await call('GET', '/admin/users?role=worker', null, admin.token); assert.ok(r.json.find((u) => u.email === 'w2@x.com').suspended);
  assert.strictEqual((await call('PUT', `/admin/users/${w2.id}/suspend`, { suspended: false }, admin.token)).status, 200);
  assert.strictEqual((await call('GET', '/profile', null, w2.token)).status, 200); ok('suspend blocks token and login at once; lifting restores');
  await stop(); console.log('POLICY ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
