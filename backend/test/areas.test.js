// المحافظات والمناطق: اختيار عند التسجيل، وتعديل في الحساب، وترتيب المتقدمين
// بالمنطقة أولا ثم المحافظة ثم أي مكان، وداخل كل درجة التقييم في الصنعة.
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, User } = await boot();
  const admin = await signup('boss', 'admin');
  const owner = await signup('fam', 'owner');

  // 1) قائمة المناطق مجمعة بالمحافظة
  let r = await call('GET', '/areas');
  assert.strictEqual(r.status, 200);
  const cairo = r.json.find((g) => g.govId === 'cairo');
  assert.ok(cairo && cairo.areas.find((a) => a.id === 'nasr_city'));
  ok('areas come grouped by governorate');

  // 2) التسجيل بمنطقة، ورفض منطقة غير صالحة
  assert.strictEqual((await call('POST', '/register', { name: 'x', email: 'bad@x.com', password: 'password123', areaId: 'nope' })).status, 400);
  const near = await signup('near', 'worker', { areaId: 'nasr_city' });
  const far = await signup('far', 'worker', { areaId: 'smooha' });
  r = await call('GET', '/profile', null, near.token);
  assert.strictEqual(r.json.areaId, 'nasr_city'); assert.strictEqual(r.json.governorateId, 'cairo');
  ok('signup stores the chosen area and its governorate; a bad area is refused');

  // 3) تعديل المنطقة من الحساب
  assert.strictEqual((await call('PUT', '/profile', { areaId: 'nope' }, near.token)).status, 400);
  assert.strictEqual((await call('PUT', '/profile', { areaId: 'maadi' }, near.token)).status, 200);
  r = await call('GET', '/profile', null, near.token); assert.strictEqual(r.json.areaId, 'maadi');
  await call('PUT', '/profile', { areaId: 'nasr_city' }, near.token);
  ok('the worker can move his area from his account');

  // 4) الطلب يأخذ منطقة صاحبه، أو منطقة يحددها هو
  await call('PUT', '/profile', { areaId: 'nasr_city' }, owner.token);
  r = await call('POST', '/jobs', { title: 'تنظيف', hours: 3, salary: 300 }, owner.token);
  assert.strictEqual(r.status, 201);
  const j1 = r.json.job._id;
  let job = (await call('GET', `/jobs/${j1}`, null, owner.token)).json;
  assert.strictEqual(job.areaId, 'nasr_city'); assert.strictEqual(job.governorateId, 'cairo');
  assert.strictEqual((await call('POST', '/jobs', { title: 'تنظيف 2', hours: 3, salary: 300, areaId: 'nope' }, owner.token)).status, 400);
  ok('a job takes the owner area by default and refuses a bad area');

  // 5) الترتيب: منطقة الطلب أولا، ثم المحافظة، ثم أي مكان؛ والتقييم داخل كل درجة
  // العامل القريب في نفس المنطقة تقييمه أقل، والبعيد تقييمه أعلى: القريب يظهر أولا
  await call('POST', `/jobs/${j1}/apply`, {}, near.token);
  await call('POST', `/jobs/${j1}/apply`, {}, far.token);
  const Rating = require('mongoose').model('Rating');
  const nearId = near.id; const farId = far.id;
  await Rating.create({ jobId: 'x1', raterId: String(owner.id), rateeId: String(nearId), score: 4, comment: '', category: 'cleaning' });
  await Rating.create({ jobId: 'x2', raterId: String(owner.id), rateeId: String(farId), score: 5, comment: '', category: 'cleaning' });
  r = await call('GET', `/jobs/${j1}/applications`, null, owner.token);
  assert.strictEqual(r.json[0].workerId, String(nearId));
  assert.strictEqual(r.json[0].distanceTier, 0); assert.strictEqual(r.json[1].distanceTier, 2);
  ok('the worker in the job area comes first even with a lower rating');

  // 6) نفس المحافظة قبل خارجها
  const sameGov = await signup('samegov', 'worker', { areaId: 'maadi' });
  await call('POST', `/jobs/${j1}/apply`, {}, sameGov.token);
  r = await call('GET', `/jobs/${j1}/applications`, null, owner.token);
  assert.strictEqual(r.json[1].workerId, sameGov.id);
  assert.strictEqual(r.json[1].distanceTier, 1);
  ok('same governorate ranks before anywhere else');

  // 7) الأدمن يضيف منطقة ويعطلها
  assert.strictEqual((await call('POST', '/admin/areas', { id: 'new_zone', govId: 'cairo', govNameAr: 'القاهرة', nameAr: 'مدينة بدر' }, owner.token)).status, 403);
  assert.strictEqual((await call('POST', '/admin/areas', { id: 'new_zone' }, admin.token)).status, 400);
  assert.strictEqual((await call('POST', '/admin/areas', { id: 'new_zone', govId: 'cairo', govNameAr: 'القاهرة', nameAr: 'مدينة بدر' }, admin.token)).status, 201);
  assert.strictEqual((await call('POST', '/admin/areas', { id: 'new_zone', govId: 'cairo', govNameAr: 'القاهرة', nameAr: 'مدينة بدر' }, admin.token)).status, 409);
  r = await call('GET', '/areas'); assert.ok(r.json.find((g) => g.govId === 'cairo').areas.find((a) => a.id === 'new_zone'));
  assert.strictEqual((await call('PUT', '/admin/areas/new_zone', { enabled: false }, admin.token)).status, 200);
  r = await call('GET', '/areas'); assert.ok(!r.json.find((g) => g.govId === 'cairo').areas.find((a) => a.id === 'new_zone'));
  assert.strictEqual((await call('POST', '/register', { name: 'z', email: 'z@x.com', password: 'password123', areaId: 'new_zone' })).status, 400);
  ok('admin adds and disables areas; a disabled area cannot be chosen');

  await stop();
  console.log('AREAS ALL PASSED');
})().catch((e) => { console.error('AREAS FAILED', e); process.exit(1); });
