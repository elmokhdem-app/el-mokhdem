// قسم إكرام: مستقل في البحث، يعمل بقائمة أسعار ثابتة (بنود) لا بالتفاوض، ومهلة مراقبة أقصر
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, Job, User } = await boot();
  const admin = await signup('boss', 'admin');
  const owner = await signup('fam', 'owner'); const worker = await signup('wrk', 'worker');
  await User.updateOne({ _id: worker.id }, { ikramProvider: 'approved' }); // اعتماد المزود مختبر في policy.test.js
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  const order = (service, items, extra = {}) => call('POST', '/ikram/orders', { service, items, startsAt: tomorrow, ...extra }, owner.token);
  const GHUSL = { details: { deceasedGender: 'female', ghusl: true, kafan: true, place: 'hospital' } };

  // الفئات تحمل القسم
  let r = await call('GET', '/categories', null, worker.token);
  const ik = r.json.categories.filter((c) => c.section === 'ikram').map((c) => c.id).sort();
  assert.deepStrictEqual(ik, ['ikram_azaa', 'ikram_burial', 'ikram_full', 'ikram_ghusl_kafan', 'ikram_hearse']);
  assert.ok(r.json.categories.filter((c) => c.section === 'services').length >= 14); ok('ikram categories live in their own section');

  // قائمة الأسعار: لكل خدمة بنود لها سعر ثابت ووحدة
  r = await call('GET', '/ikram/catalog', null, owner.token);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.services.length, 5);
  const ghusl = r.json.services.find((s) => s.id === 'ikram_ghusl_kafan');
  assert.ok(ghusl.items.length >= 4);
  assert.ok(ghusl.items.every((i) => i.price > 0 && i.name && i.unitLabel));
  assert.ok(ghusl.fields.length > 0); // حقول الأسرة تأتي مع الخدمة
  const hearse = r.json.services.find((s) => s.id === 'ikram_hearse');
  assert.ok(hearse.items.some((i) => i.unit === 'km')); ok('catalogue gives every ikram service its priced items');

  // طلب من القائمة: لا إنشاء من نموذج الفئات العادي
  assert.strictEqual((await call('POST', '/jobs', { category: 'ikram_ghusl_kafan', title: 'تغسيل', startsAt: tomorrow, details: GHUSL.details }, owner.token)).status, 400);
  ok('ikram requests are not created from the ordinary job form');

  // الحقول الخاصة مطلوبة، والمجموع يجمع البنود
  assert.strictEqual((await order('ikram_ghusl_kafan', [{ code: 'ghusl_full_women', qty: 1 }])).status, 400); // جنس المتوفى
  r = await order('ikram_ghusl_kafan', [{ code: 'ghusl_full_women', qty: 1 }, { code: 'kafan_premium', qty: 1 }, { code: 'ghusl_supplies', qty: 1 }], GHUSL);
  assert.strictEqual(r.status, 201);
  const j1 = r.json.job;
  assert.strictEqual(j1.section, 'ikram');
  assert.strictEqual(j1.itemsSubtotal, 2000 + 700 + 350);
  assert.strictEqual(j1.items.length, 3);
  assert.ok(/^IK-\d{6}$/.test(j1.invoiceNo)); ok('an ikram order is built from priced items and gets an invoice number');

  r = await order('ikram_hearse', [{ code: 'hearse_city', qty: 1 }, { code: 'hearse_extra_km', qty: 12 }], { details: { pickupFrom: 'hospital', destination: 'cemetery' } });
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.itemsSubtotal, 2500 + 12 * 15);
  assert.strictEqual((await order('ikram_hearse', [{ code: 'hearse_city', qty: 1 }], { details: { pickupFrom: 'hospital', destination: 'cemetery' }, startsAt: null })).status, 400); ok('hearse order needs a time; km line multiplies');
  r = await order('ikram_azaa', [{ code: 'azaa_hall_100', qty: 3 }, { code: 'azaa_hospitality', qty: 100 }], { details: { azaaFor: 'both', venueType: 'hall', days: 3, attendeesExpected: 400, reciter: true } });
  assert.strictEqual(r.status, 201); ok('azaa order adds hall days and hospitality per guest');

  // الفصل: البحث العادي لا يعرض إكرام، وإكرام يُطلب بمدخله
  await call('POST', '/jobs', { title: 'تنظيف', hours: 2 }, owner.token);
  r = await call('GET', '/jobs/search', null, worker.token);
  assert.ok(r.json.length >= 1 && r.json.every((j) => j.section !== 'ikram')); ok('normal search never shows ikram');
  r = await call('GET', '/jobs/search?section=ikram', null, worker.token);
  assert.strictEqual(r.json.length, 3); assert.ok(r.json.every((j) => j.section === 'ikram')); ok('ikram entry lists ikram requests only');
  r = await call('GET', '/jobs/search?section=ikram&category=ikram_hearse', null, worker.token);
  assert.strictEqual(r.json.length, 1);
  assert.ok(r.json[0].items && r.json[0].items.length === 2); // البنود تظهر ليقرر المزود
  assert.ok(!r.json[0].details); ok('provider sees the items but not the family details before assignment');

  // الدورة: تقديم من مزود معتمد ثم إسناد مباشر. لا عروض ولا تفاوض على إكرام.
  const jobId = r.json[0]._id;
  assert.strictEqual((await call('POST', `/jobs/${jobId}/apply`, {}, worker.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${jobId}/offers`, { materials: 100, labour: 100 }, worker.token)).status, 409);
  ok('no price offers on ikram orders');
  r = await call('POST', `/ikram/orders/${jobId}/assign`, { workerId: worker.id }, owner.token);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.job.status, 'assigned');
  assert.strictEqual(r.json.job.commissionAmount, null); // لا عمولة من محفظة المزود في إكرام
  ok('owner assigns an approved ikram provider directly, no commission on the provider');

  // كشف الحساب: البنود والإجمالي، وكسب المنصة للأدمن فقط
  r = await call('GET', `/ikram/orders/${jobId}/invoice`, null, owner.token);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.items.length, 2);
  assert.strictEqual(r.json.total, 2500 + 12 * 15);
  assert.ok(r.json.invoiceNo && r.json.providerName);
  assert.strictEqual(r.json.platformEarning, undefined);
  const adminInv = await call('GET', `/ikram/orders/${jobId}/invoice`, null, admin.token);
  assert.ok(adminInv.json.platformEarning > 0); ok('the statement is itemised; platform earning is admin-only');

  // المراقبة: طلب إكرام بلا رد بعد 3 ساعات يظهر عالي الأهمية، والخدمة العادية لا تظهر بعدها
  const old = (await call('GET', '/jobs/search?section=ikram&category=ikram_azaa', null, worker.token)).json[0]._id;
  await Job.updateOne({ _id: old }, { createdAt: new Date(Date.now() - 4 * 3600 * 1000) });
  const plainId = (await call('POST', '/jobs', { title: 'عادية قديمة 4 ساعات', hours: 2 }, owner.token)).json.job._id;
  await Job.updateOne({ _id: plainId }, { createdAt: new Date(Date.now() - 4 * 3600 * 1000) });
  r = await call('GET', '/admin/problems', null, admin.token);
  const p = r.json.find((x) => x.type === 'stale_open' && x.jobId === old);
  assert.ok(p && p.severity === 'high' && p.section === 'ikram');
  assert.ok(!r.json.some((x) => x.jobId === plainId)); ok('unanswered ikram request flagged high after 3h; ordinary job not');
  r = await call('GET', '/admin/jobs?section=ikram', null, admin.token);
  assert.strictEqual(r.json.length, 3); assert.ok(r.json.every((j) => j.section === 'ikram')); ok('admin can filter ikram');
  await stop(); console.log('IKRAM ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
