// اختبار دورة الوظيفة كاملة، وكل حالات الرفض المطلوبة
process.env.SECRET_KEY = 'test-secret-test-secret-test-secret-1234';
process.env.AUTH_RATE_LIMIT = '1000';
const assert = require('assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const { app, User, Job, Application, Rating } = require('../server');
  await Promise.all([Job.init(), Application.init(), Rating.init()]); // الفهارس الفريدة جاهزة
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, json };
  };
  const ok = (n) => console.log('ok -', n);
  const bid = (jobId, worker, labour = 200, materials = 50) => call('POST', `/jobs/${jobId}/offers`, { materials, labour, note: 'عرض' }, worker.token);
  const signup = async (name, role) => {
    const email = `${name}@x.com`;
    assert.strictEqual((await call('POST', '/register', { name, email, password: 'password1', role })).status, 201);
    const token = (await call('POST', '/login', { email, password: 'password1' })).json.token;
    if (role === 'worker') await User.updateOne({ email }, { walletBalance: 1000, documents: ['national_id', 'police_clearance'].map((type) => ({ type, status: 'approved' })) });
    return { token, id: String((await User.findOne({ email }))._id) };
  };
  const owner = await signup('owner1', 'owner');
  const other = await signup('owner2', 'owner');
  const w1 = await signup('w1', 'worker');
  const w2 = await signup('w2', 'worker');
  const w3 = await signup('w3', 'worker');
  const post = (u, extra = {}) => call('POST', '/jobs', { title: 'تنظيف', hours: 4, salary: 300, location: { lat: 30.0444, lng: 31.2357 }, ...extra }, u.token);

  // نشر: العاملة ممنوعة، والعملة من إعدادات البلد
  assert.strictEqual((await post(w1)).status, 403); ok('worker cannot post job');
  let r = await post(owner);
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.json.job.status, 'open'); assert.strictEqual(r.json.job.currency, 'EGP');
  const jobId = r.json.job._id;
  assert.strictEqual((await post(owner, { hours: 0 })).status, 400); ok('post job + validation');

  // بحث بالمسافة
  const far = (await post(owner, { title: 'بعيدة', location: { lat: 31.2, lng: 29.9 } })).json.job._id; // الإسكندرية
  r = await call('GET', '/jobs/search?lat=30.05&lng=31.24&km=20', null, w1.token);
  assert.strictEqual(r.json.length, 1); assert.ok(r.json[0].distanceKm < 5); ok('nearby search filters by km');
  r = await call('GET', '/jobs/search?lat=30.05&lng=31.24', null, w1.token);
  assert.strictEqual(r.json.length, 2); assert.ok(r.json[0].distanceKm <= r.json[1].distanceKm); ok('search sorted by distance');

  // التقديم
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, {}, owner.token)).status, 403); ok('owner cannot apply');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, { message: 'جاهزة' }, w1.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, {}, w1.token)).status, 409); ok('applying twice refused');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, {}, w2.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, {}, w3.token)).status, 201);

  // المتقدمون: لصاحب الوظيفة فقط
  assert.strictEqual((await call('GET', `/jobs/${jobId}/applications`, null, other.token)).status, 403);
  assert.strictEqual((await call('GET', `/jobs/${jobId}/applications`, null, w1.token)).status, 403); ok('applicants visible to job owner only');
  r = await call('GET', `/jobs/${jobId}/applications`, null, owner.token);
  assert.strictEqual(r.json.length, 3);

  // التقييم قبل الإكمال مرفوض، والإكمال قبل الإسناد مرفوض
  assert.strictEqual((await call('POST', `/jobs/${jobId}/rate`, { score: 5 }, owner.token)).status, 409); ok('rating before completion refused');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/complete`, {}, owner.token)).status, 409); ok('complete before assign refused');

  // بلا عرض سعر لا إسناد
  assert.strictEqual((await call('POST', `/jobs/${jobId}/accept/${w1.id}`, {}, owner.token)).status, 409); ok('accept without a price offer refused');
  await bid(jobId, w1); await bid(jobId, w2);
  // القبول: غير المالك مرفوض، ثم قبول واحدة، وقبول ثانية مرفوض
  assert.strictEqual((await call('POST', `/jobs/${jobId}/accept/${w1.id}`, {}, other.token)).status, 403); ok("other owner cannot accept");
  assert.strictEqual((await call('POST', `/jobs/${jobId}/accept/${w1.id}`, {}, w1.token)).status, 403);
  // محاولتا قبول متوازيتان: واحدة فقط تنجح
  const [x, y] = await Promise.all([call('POST', `/jobs/${jobId}/accept/${w1.id}`, {}, owner.token), call('POST', `/jobs/${jobId}/accept/${w2.id}`, {}, owner.token)]);
  assert.deepStrictEqual([x.status, y.status].sort(), [200, 409]); ok('two concurrent accepts: exactly one wins');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/accept/${w3.id}`, {}, owner.token)).status, 409); ok('accepting a second worker refused');
  const job = await Job.findById(jobId); assert.strictEqual(job.status, 'assigned');
  const winner = job.assignedWorkerId; const loser = winner === w1.id ? w2 : w1; const win = winner === w1.id ? w1 : w2;
  const apps = await Application.find({ jobId });
  assert.strictEqual(apps.filter((a) => a.status === 'accepted').length, 1);
  assert.ok(apps.filter((a) => a.status === 'rejected').length === 2); ok('others auto-rejected');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, {}, w3.token)).status, 409); ok('cannot apply to assigned job');

  // الرسائل بالوظيفة
  assert.strictEqual((await call('POST', '/messages', { receiverId: win.id, content: 'مرحبا', jobId }, owner.token)).status, 201);
  assert.strictEqual((await call('POST', '/messages', { receiverId: owner.id, content: 'أهلا', jobId }, win.token)).status, 201);
  assert.strictEqual((await call('POST', '/messages', { receiverId: w3.id, content: 'x', jobId }, win.token)).status, 403); ok('worker cannot message another worker');
  const nobody = await signup('stranger', 'worker');
  assert.strictEqual((await call('POST', '/messages', { receiverId: owner.id, content: 'x', jobId }, nobody.token)).status, 403); ok('non-party cannot message');
  assert.strictEqual((await call('GET', `/jobs/${jobId}/messages?with=${win.id}`, null, nobody.token)).status, 403);
  r = await call('GET', `/jobs/${jobId}/messages?with=${win.id}`, null, owner.token);
  assert.strictEqual(r.json.messages.length, 2);
  r = await call('GET', '/conversations', null, win.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].jobTitle, 'تنظيف'); ok('job message threads + conversations');

  // الإكمال: عاملة أو مالك آخر مرفوض
  assert.strictEqual((await call('POST', `/jobs/${jobId}/complete`, {}, win.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/complete`, {}, other.token)).status, 403); ok("someone else's job cannot be completed");
  assert.strictEqual((await call('POST', `/jobs/${jobId}/complete`, {}, owner.token)).status, 200);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/complete`, {}, owner.token)).status, 409);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/cancel`, {}, owner.token)).status, 409); ok('completed job cannot be completed/cancelled again');

  // التقييم
  assert.strictEqual((await call('POST', `/jobs/${jobId}/rate`, { score: 5 }, loser.token)).status, 403); ok('non-party cannot rate');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/rate`, { score: 9 }, owner.token)).status, 400);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/rate`, { score: 5, comment: 'ممتازة' }, owner.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/rate`, { score: 1 }, owner.token)).status, 409); ok('rating twice refused');
  assert.strictEqual((await call('POST', `/jobs/${jobId}/rate`, { score: 4 }, win.token)).status, 201); ok('both parties can rate once');
  r = await call('GET', '/profile', null, win.token);
  assert.strictEqual(r.json.ratingAverage, 5); assert.strictEqual(r.json.ratingCount, 1);

  // الإلغاء
  const j2 = (await post(owner)).json.job._id;
  assert.strictEqual((await call('POST', `/jobs/${j2}/cancel`, {}, other.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${j2}/cancel`, {}, owner.token)).status, 200);
  assert.strictEqual((await call('POST', `/jobs/${j2}/apply`, {}, w1.token)).status, 409); ok('cancelled job: no apply');
  r = await call('GET', '/jobs/mine', null, owner.token); assert.ok(r.json.length >= 3);
  r = await call('GET', '/jobs/mine', null, w1.token); assert.ok(r.json.length >= 1); ok('/jobs/mine for both roles');

  // خصوصية الموقع: الزائر يرى موقعا تقريبيا
  r = await call('GET', `/jobs/${far}`, null, w3.token);
  assert.ok(String(r.json.location.lat).length <= 5); ok('non-party sees rounded location');

  server.close(); await mongoose.disconnect(); await mongod.stop();
  console.log('CYCLE ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
