// مراجعة السوق المصري (ديسمبر 2026): نطاقات المهن تلميحات لا قيود، وبنود إكرام بمصدر أو تقدير
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, IkramItem } = await boot();
  const owner = await signup('fam', 'owner');
  const admin = await signup('boss', 'admin');
  const tomorrow = new Date(Date.now() + 86400000).toISOString();

  // المهن: لا سعر افتراضي، لكن نطاق السوق يصل للتطبيق للمهن التي لها مصادر
  const cats = (await call('GET', '/categories', null, owner.token)).json;
  const list = cats.categories || cats;
  const by = Object.fromEntries(list.map((c) => [c.id, c]));
  assert.deepStrictEqual(by.plumbing.priceHint, { min: 100, max: 1500 });
  assert.strictEqual(by.security.priceHint, null); assert.strictEqual(by.cooking.priceHint, null);
  ok('trades with sources carry a market range; thin ones carry none');

  // سعر بعيد جدا: ينبّه ولا يرفض. سعر قريب: لا تنبيه
  const post = (salary) => call('POST', '/jobs', { category: 'plumbing', title: 'تسريب', salary, startsAt: tomorrow, details: { issueType: 'leak' } }, owner.token);
  let r = await post(20); assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceOutOfRange, true);
  r = await post(5000); assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceOutOfRange, true);
  r = await post(400); assert.strictEqual(r.status, 201); assert.strictEqual(r.json.job.priceOutOfRange, false);
  r = await post(70); assert.strictEqual(r.json.job.priceOutOfRange, false); // أقل من الحد لكن ليس بعيدا
  ok('a far-off proposal is flagged but accepted; a near one is not flagged');

  // إكرام: الأسعار الجديدة والباقات والبيانات الوصفية
  const cat = (await call('GET', '/ikram/catalog', null, owner.token)).json.services;
  const it = Object.fromEntries(cat.flatMap((s) => s.items.map((i) => [i.code, i])));
  assert.strictEqual(it.hearse_city.price, 2500); assert.deepStrictEqual(it.hearse_city.market, { min: 1500, max: 5000 });
  assert.ok(it.ghusl_full_men.price >= 1500 && it.ghusl_full_men.price <= 2000);
  assert.ok(it.kafan_premium.price >= 600 && it.kafan_premium.price <= 800);
  assert.strictEqual(it.azaa_hall_100.price, 5000); assert.ok(it.azaa_tent_100);
  assert.ok(it.full_package.price >= 12000 && it.full_package.price <= 15000);
  assert.ok(it.pkg_standard.price >= 20000 && it.pkg_standard.price <= 28000);
  assert.ok(it.pkg_premium.price >= 60000 && it.pkg_premium.price <= 65000);
  assert.ok(/مجاني/.test(it.burial_papers.note) && /45/.test(it.burial_papers.note)); assert.ok(/المقبرة/.test(it.grave_dig.note));
  const adm = (await call('GET', '/admin/ikram-items', null, admin.token)).json.items;
  assert.strictEqual(adm.find((i) => i.code === 'funeral_sheikh').estimate, true);
  assert.strictEqual(adm.find((i) => i.code === 'hearse_city').estimate, false);
  ok('ikram catalogue follows the market review; unsourced items are marked estimate');

  // الترحيل: لا يمس سعرا عدّله الأدمن
  await IkramItem.updateOne({ code: 'kafan_premium' }, { $set: { price: 950, v2: false } });
  await call('GET', '/ikram/catalog', null, owner.token);
  assert.strictEqual((await IkramItem.findOne({ code: 'kafan_premium' })).price, 950);
  await IkramItem.updateOne({ code: 'kafan_premium' }, { $set: { price: 1200, v2: false } });
  await call('GET', '/ikram/catalog', null, owner.token);
  assert.strictEqual((await IkramItem.findOne({ code: 'kafan_premium' })).price, 700);
  ok('the migration updates old seed prices only and keeps admin edits');
  await stop();
  console.log('MARKET-PRICES ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
