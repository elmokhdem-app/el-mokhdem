// اختبار تشغيل فعلي على قاعدة بيانات مؤقتة في الذاكرة
process.env.SECRET_KEY = 'test-secret-test-secret-test-secret-1234';
const assert = require('assert');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const { app } = require('../server');
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, json };
  };
  const ok = (name) => console.log('ok -', name);

  // تسجيل: محاولة إنشاء أدمن تتحول إلى worker أو ترفض
  let r = await call('POST', '/register', { name: 'A', email: 'a@x.com', password: 'password1', role: 'admin' });
  assert.strictEqual(r.status, 400); ok('register rejects role=admin');
  r = await call('POST', '/register', { name: 'A', email: 'a@x.com', password: 'password1', role: 'owner' });
  assert.strictEqual(r.status, 201);
  r = await call('POST', '/register', { name: 'B', email: 'b@x.com', password: 'password1' });
  assert.strictEqual(r.status, 201);
  const { User } = require('../server');
  assert.strictEqual((await User.findOne({ email: 'b@x.com' })).role, 'worker'); ok('default role worker');
  const a = (await call('POST', '/login', { email: 'a@x.com', password: 'password1' })).json.token;
  const b = (await call('POST', '/login', { email: 'b@x.com', password: 'password1' })).json.token;
  assert.ok(a && b); ok('login');

  // JWT بالمفتاح القديم المكشوف يجب أن يرفض
  const idA = (await User.findOne({ email: 'a@x.com' }))._id;
  const forged = jwt.sign({ userId: idA }, 'your-secret-key');
  r = await call('GET', '/profile', null, forged);
  assert.strictEqual(r.status, 401); ok('forged token with old fallback secret rejected');
  r = await call('GET', '/profile', null, a);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.password, undefined);

  // /users للأدمن فقط
  r = await call('GET', '/users', null, a);
  assert.strictEqual(r.status, 403); ok('/users admin only');

  // الوظيفة والتقديم أولا لأن الرسائل مرتبطة بوظيفة
  r = await call('POST', '/jobs', { title: 'منظفة (يومية)', hours: 4, salary: 300 }, a);
  assert.strictEqual(r.status, 201);
  const jobId = r.json.job._id;
  r = await call('POST', `/jobs/${jobId}/apply`, {}, b);
  assert.strictEqual(r.status, 403); ok('empty wallet cannot apply');
  await require('../server').User.updateOne({ email: 'b@x.com' }, { walletBalance: 500, documents: ['national_id', 'police_clearance'].map((type) => ({ type, status: 'approved' })) });
  r = await call('POST', `/jobs/${jobId}/apply`, {}, b);
  assert.strictEqual(r.status, 201);

  // الرسائل: لا يعلّم رسالة غيره
  const idB = (await User.findOne({ email: 'b@x.com' }))._id;
  r = await call('POST', '/messages', { receiverId: String(idB), content: 'hi', jobId }, a);
  assert.strictEqual(r.status, 201);
  const msgs = (await call('GET', '/messages/unread/me', null, b)).json;
  assert.strictEqual(msgs.length, 1);
  r = await call('PUT', `/messages/read/${msgs[0]._id}`, {}, a); // المرسل ليس المستلم
  assert.strictEqual(r.status, 404);
  assert.strictEqual((await call('GET', '/messages/unread/me', null, b)).json.length, 1); ok('non-receiver cannot mark read');
  r = await call('PUT', `/messages/read/${msgs[0]._id}`, {}, b);
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await call('GET', '/messages/unread/me', null, b)).json.length, 0); ok('receiver marks read');

  // إعدادات السوق: مصر مفعّلة، والسعودية غير مفعّلة
  r = await call('GET', '/config');
  assert.strictEqual(r.json.defaultMarket, 'EG');
  assert.deepStrictEqual(r.json.markets.map((m) => m.code), ['EG']);
  r = await call('POST', '/register', { name: 'C', email: 'c@x.com', password: 'password1', country: 'SA' });
  assert.strictEqual(r.status, 400); ok('market config: EG enabled, SA rejected');

  // الوظائف والبحث (مع محارف regex)
  r = await call('GET', '/jobs/search?q=' + encodeURIComponent('منظفة (يومية)'), null, b);
  assert.strictEqual(r.json.length, 1);
  assert.strictEqual(r.json[0].currency, 'EGP'); assert.strictEqual(r.json[0].country, 'EG');
  r = await call('GET', '/jobs/search?q=' + encodeURIComponent('(['), null, b);
  assert.strictEqual(r.status, 200); ok('jobs + regex-safe search');

  // لا تسريب لنص الخطأ الداخلي
  r = await call('POST', '/jobs/not-an-id/rate', { score: 5 }, a);
  assert.strictEqual(r.status, 400);
  assert.ok(!/Cast|ObjectId|mongoose/i.test(JSON.stringify(r.json))); ok('no internal error text');

  // تحديد المحاولات على الدخول
  let limited = false;
  for (let i = 0; i < 15; i++) {
    r = await call('POST', '/login', { email: 'a@x.com', password: 'wrong' });
    if (r.status === 429) limited = true;
  }
  assert.ok(limited); ok('login rate limit (429)');

  server.close(); await mongoose.disconnect(); await mongod.stop();
  console.log('ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
