// التقييمات: نجوم ونص مرتبطة بالصنعة، متوسط لكل صنعة، ورتبة الحرفي،
// والتقييم نهائي فلا يُعدَّل: الاعتراض يذهب للإدارة التي تقرر يبقى أو يُحذف.
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, User, Job } = await boot();
  const admin = await signup('boss', 'admin');
  const owner = await signup('fam', 'owner');
  const worker = await signup('wrk', 'worker');
  const other = await signup('wrk2', 'worker');
  await call('PUT', '/profile', { areaId: 'nasr_city' }, worker.token);
  await call('PUT', '/profile', { areaId: 'nasr_city' }, owner.token);

  const DETAILS = { cooking: { cookLevel: 'home_cook', peopleCount: 4, mealType: 'lunch' }, cleaning: undefined };
  const completed = async (cat) => {
    const r0 = await call('POST', '/jobs', { category: cat, title: 'عمل', details: DETAILS[cat], hours: 3, salary: 300 }, owner.token);
    assert.ok(r0.json.job, 'job created: ' + JSON.stringify(r0.json));
    const j = r0.json.job._id;
    await call('POST', `/jobs/${j}/apply`, {}, worker.token);
    const o = await call('POST', `/jobs/${j}/offers`, { materials: 200, labour: 300 }, worker.token);
    await call('POST', `/jobs/${j}/offers/${o.json.offer._id}/accept`, {}, owner.token);
    await call('POST', `/jobs/${j}/complete`, {}, owner.token);
    return j;
  };

  // 1) التقييم بعد الإكمال فقط، ويُسجل بالصنعة
  const j1 = await completed('cleaning');
  assert.strictEqual((await call('POST', `/jobs/${j1}/rate`, { score: 5, comment: 'شغل ممتاز' }, owner.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${j1}/rate`, { score: 4 }, owner.token)).status, 409); // مرة واحدة
  let r = await call('GET', `/users/${worker.id}/ratings`, null, owner.token);
  assert.strictEqual(r.json.count, 1);
  assert.strictEqual(r.json.ratings[0].category, 'cleaning');
  assert.strictEqual(r.json.ratings[0].categoryName, 'تنظيف وعمالة منزلية');
  assert.strictEqual(r.json.byCategory[0].category, 'cleaning');
  assert.strictEqual(r.json.tier, null); // تقييم واحد: لا رتبة بعد
  ok('a review is written once after completion and carries the craft');

  // 2) متوسط لكل صنعة ورتبة من المجموع
  const j2 = await completed('cleaning'); await call('POST', `/jobs/${j2}/rate`, { score: 4, comment: 'كويس' }, owner.token);
  const j3 = await completed('cooking'); await call('POST', `/jobs/${j3}/rate`, { score: 5, comment: 'طبخ بيتي شاطر' }, owner.token);
  r = await call('GET', `/users/${worker.id}/ratings`, null, owner.token);
  assert.strictEqual(r.json.count, 3);
  const byCat = Object.fromEntries(r.json.byCategory.map((c) => [c.category, c]));
  assert.strictEqual(byCat.cleaning.average, 4.5); assert.strictEqual(byCat.cleaning.count, 2);
  assert.strictEqual(byCat.cooking.average, 5);
  assert.strictEqual(r.json.tier.tier, 'bronze'); assert.strictEqual(r.json.tier.label, 'حرفي ماهر');
  ok('per-craft averages are separate; the tier comes from the aggregate at the admin thresholds');

  // 3) الاعتراض: صاحب التقييم فقط، ومرة واحدة
  const rid = r.json.ratings.find((x) => x.score === 4)._id;
  assert.strictEqual((await call('POST', `/ratings/${rid}/flag`, { reason: 'التأخير كان باتفاق' }, other.token)).status, 403);
  assert.strictEqual((await call('POST', `/ratings/${rid}/flag`, { reason: '' }, worker.token)).status, 400);
  assert.strictEqual((await call('POST', `/ratings/${rid}/flag`, { reason: 'التأخير كان باتفاق' }, worker.token)).status, 200);
  assert.strictEqual((await call('POST', `/ratings/${rid}/flag`, { reason: 'تاني' }, worker.token)).status, 409);
  r = await call('GET', '/admin/reviews/flagged', null, admin.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].rateeName, 'wrk');
  assert.strictEqual((await call('GET', '/admin/reviews/flagged', null, owner.token)).status, 403);
  ok('only the reviewed worker can object, once, and admin sees the objection');

  // 4) قرار الأدمن: يبقى التقييم أو يُحذف
  assert.strictEqual((await call('PUT', `/admin/reviews/${rid}/flag`, { action: 'keep' }, owner.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/reviews/${rid}/flag`, { action: 'x' }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', `/admin/reviews/${rid}/flag`, { action: 'keep' }, admin.token)).status, 200);
  assert.strictEqual((await call('GET', '/admin/reviews/flagged', null, admin.token)).json.length, 0);
  r = await call('GET', `/users/${worker.id}/ratings`, null, owner.token); assert.strictEqual(r.json.count, 3);
  assert.strictEqual((await call('PUT', `/admin/reviews/${rid}/flag`, { action: 'keep' }, admin.token)).status, 409); // أُغلق الاعتراض
  const rid2 = r.json.ratings.find((x) => x.score === 5 && x.category === 'cleaning')._id;
  await call('POST', `/ratings/${rid2}/flag`, { reason: 'غير صحيح' }, worker.token);
  assert.strictEqual((await call('PUT', `/admin/reviews/${rid2}/flag`, { action: 'remove' }, admin.token)).status, 200);
  r = await call('GET', `/users/${worker.id}/ratings`, null, owner.token); assert.strictEqual(r.json.count, 2);
  ok('admin keeps the review or removes it; a closed objection cannot be reopened');

  // 5) المتقدمون: الوسام من التقييم المجمع، والترتيب من تقييم الصنعة
  const j4 = (await call('POST', '/jobs', { title: 'تنظيف', hours: 3, salary: 300 }, owner.token)).json.job._id;
  await call('POST', `/jobs/${j4}/apply`, {}, worker.token);
  r = await call('GET', `/jobs/${j4}/applications`, null, owner.token);
  assert.strictEqual(r.json[0].craftAvg, 4); // بقي تقييم التنظيف الوحيد بعد حذف الآخر
  assert.strictEqual(r.json[0].tier, null); // أقل من حد البرونز (3 تقييمات)
  assert.strictEqual(r.json[0].distanceTier, 0);
  ok('the applicants row carries the craft rating and the aggregate tier when it is earned');

  // الوسوم السريعة: تُحفظ، وتُرفض الوسوم التي لا تناسب عدد النجوم
  const jt = await completed('cleaning');
  assert.strictEqual((await call('POST', `/jobs/${jt}/rate`, { score: 5, tags: ['punctual', 'clean', 'late', 'madeUp'], comment: '' }, owner.token)).status, 201);
  let rt = await call('GET', `/users/${worker.id}/ratings`, null, owner.token);
  assert.deepStrictEqual(rt.json.ratings.find((x) => x.jobId === String(jt)).tags, ['punctual', 'clean']); // الإيجابية فقط للنجوم 5
  const jn = await completed('cleaning');
  await call('POST', `/jobs/${jn}/rate`, { score: 2, tags: ['late', 'punctual'] }, owner.token);
  rt = await call('GET', `/users/${worker.id}/ratings`, null, owner.token);
  assert.deepStrictEqual(rt.json.ratings.find((x) => x.jobId === String(jn)).tags, ['late']); // السلبية فقط
  ok('quick tags are stored and must fit the star count');

  await stop();
  console.log('REVIEWS ALL PASSED');
})().catch((e) => { console.error('REVIEWS FAILED', e); process.exit(1); });
