// مراقبة المنصة: أدمن فقط، وما تعرضه
const { boot } = require('./helpers');
(async () => {
  const { call, signup, bid, grantDocs, stop, ok, assert, Job, Rating } = await boot();
  const admin = await signup('boss', 'admin');
  const owner = await signup('own', 'owner'); const w1 = await signup('w1', 'worker'); const w2 = await signup('w2', 'worker');

  // الوصول: أدمن فقط، لكل نقاط المراقبة
  const paths = ['/admin/overview', '/admin/jobs', '/admin/users', '/admin/problems'];
  for (const p of paths) {
    assert.strictEqual((await call('GET', p)).status, 401);
    assert.strictEqual((await call('GET', p, null, owner.token)).status, 403);
    assert.strictEqual((await call('GET', p, null, w1.token)).status, 403);
    assert.strictEqual((await call('GET', p, null, admin.token)).status, 200);
  }
  ok('all /admin endpoints: 401 anonymous, 403 owner/worker, 200 admin');
  assert.strictEqual((await call('PUT', '/admin/reports/507f1f77bcf86cd799439011/resolve', {}, owner.token)).status, 403); ok('resolve report is admin-only');
  assert.strictEqual((await call('POST', '/register', { name: 'h', email: 'h@x.com', password: 'password1', role: 'admin' })).status, 400); ok('admin cannot self-register');

  // بيانات: وظيفة تُنجز مع تقييم منخفض، وظيفة قديمة بلا متقدمات، وبلاغ
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  const j1 = (await call('POST', '/jobs', { title: 'تنظيف', hours: 3, salary: 200 }, owner.token)).json.job._id;
  const j2 = (await call('POST', '/jobs', { category: 'care', title: 'مرافقة', startsAt: tomorrow, salary: 500, details: { careType: 'companion', shift: 'day', patientAge: 70, patientCondition: 'x' } }, owner.token)).json.job._id;
  const j3 = (await call('POST', '/jobs', { title: 'قديمة', hours: 2 }, owner.token)).json.job._id;
  await Job.updateOne({ _id: j3 }, { createdAt: new Date(Date.now() - 72 * 3600 * 1000) }); // أقدم من 48 ساعة بلا متقدمات
  await call('POST', `/jobs/${j1}/apply`, {}, w1.token);
  await bid(j1, w1);
  await call('POST', `/jobs/${j1}/accept/${w1.id}`, {}, owner.token);
  await call('POST', `/jobs/${j1}/complete`, {}, owner.token);
  await call('POST', `/jobs/${j1}/rate`, { score: 1, comment: 'لم تحضر في الموعد' }, owner.token);
  await grantDocs(w2.id);
  await call('POST', `/jobs/${j2}/apply`, {}, w2.token);

  // البلاغات: طرف في الوظيفة فقط
  const stranger = await signup('str', 'worker');
  assert.strictEqual((await call('POST', '/reports', { jobId: j1, reason: 'safety', text: 'x' }, stranger.token)).status, 403); ok('non-party cannot file a report');
  assert.strictEqual((await call('POST', '/reports', { jobId: j1, reportedUserId: stranger.id }, owner.token)).status, 400);
  let r = await call('POST', '/reports', { jobId: j1, reportedUserId: w1.id, reason: 'no_show', text: 'تأخرت ساعتين' }, owner.token);
  assert.strictEqual(r.status, 201); const reportId = r.json.id;

  // النظرة العامة
  r = await call('GET', '/admin/overview', null, admin.token);
  assert.strictEqual(r.json.users.worker, 3); assert.strictEqual(r.json.users.owner, 1); assert.strictEqual(r.json.users.admin, 1);
  assert.strictEqual(r.json.jobsByStatus.completed, 1); assert.strictEqual(r.json.jobsByStatus.open, 2);
  assert.ok(r.json.jobsByCategory.find((c) => c.category === 'care' && c.total === 1));
  assert.strictEqual(r.json.ratings.count, 1); assert.strictEqual(r.json.ratings.low, 1); assert.strictEqual(r.json.openReports, 1); ok('overview counts users, jobs, categories, ratings, reports');

  // قائمة الوظائف والمستخدمين
  r = await call('GET', '/admin/jobs?status=completed', null, admin.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].assignedWorkerName, 'w1'); assert.strictEqual(r.json[0].ownerName, 'own');
  r = await call('GET', '/admin/jobs?category=care', null, admin.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].applicants, 1); ok('admin jobs list with names, applicants, filters');
  r = await call('GET', '/admin/users?role=worker', null, admin.token);
  assert.strictEqual(r.json.length, 3);
  const u1 = r.json.find((u) => u.name === 'w1'); assert.strictEqual(u1.ratingAverage, 1); assert.strictEqual(u1.jobsCompleted, 1);
  assert.ok(r.json.every((u) => u.password === undefined && u.fcmToken === undefined)); ok('admin users list: ratings, counts, no secrets');

  // المشاكل: وظيفة قديمة، تقييم منخفض، بلاغ
  r = await call('GET', '/admin/problems', null, admin.token);
  const types = r.json.map((p) => p.type);
  assert.ok(types.includes('stale_open') && types.includes('low_rating') && types.includes('report'));
  assert.ok(!r.json.some((p) => p.type === 'stale_open' && p.jobId === j2)); // التي عليها متقدمة ليست قديمة أصلا
  ok('problems: stale open job, low rating, user report');

  // إغلاق البلاغ يزيله من المشاكل
  assert.strictEqual((await call('PUT', `/admin/reports/${reportId}/resolve`, { note: 'تم الاتصال بالعاملة' }, admin.token)).status, 200);
  r = await call('GET', '/admin/problems', null, admin.token);
  assert.ok(!r.json.some((p) => p.type === 'report')); ok('resolving a report clears it');
  await stop(); console.log('ADMIN ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
