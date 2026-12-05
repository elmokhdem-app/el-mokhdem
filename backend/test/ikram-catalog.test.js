// إكرام بقائمة أسعار: بند لمنصة (هامش) أو لشريك معتمد (نسبة للمنصة والباقي للشريك)،
// وكشف حساب مفصّل، وسعر واحد للعميل في الحالتين
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, User, Job } = await boot();
  const admin = await signup('boss', 'admin');
  const owner = await signup('fam', 'owner'); const owner2 = await signup('fam2', 'owner');
  const worker = await signup('wrk', 'worker'); const other = await signup('wrk2', 'worker');
  const partnerUser = await signup('nour', 'worker'); // شريك: مغسلة/بائع كفن
  await User.updateOne({ _id: worker.id }, { ikramProvider: 'approved' });
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  const BURIAL_DETAILS = { deceasedGender: 'male', cemeteryType: 'family_tomb' };
  const order = (items, extra = {}) => call('POST', '/ikram/orders', { service: 'ikram_burial', items, startsAt: tomorrow, details: BURIAL_DETAILS, ...extra }, owner.token);

  // 1) الأسعار تُحسب في الخادم: سعر العميل يُتجاهل
  let r = await order([{ code: 'grave_dig', qty: 1, price: 1, total: 1 }, { code: 'funeral_sheikh', qty: 2, price: 1 }]);
  assert.strictEqual(r.status, 201);
  const cat = (await call('GET', '/ikram/catalog', null, owner.token)).json.services;
  const price = Object.fromEntries(cat.flatMap((s) => s.items.map((i) => [i.code, i.price])));
  assert.strictEqual(r.json.job.itemsSubtotal, price.grave_dig + 2 * price.funeral_sheikh);
  assert.ok(r.json.job.items.every((l) => l.price === price[l.code] && l.total === price[l.code] * l.qty)); ok('client-sent prices are ignored; the catalogue prices the order');

  // 2) الكميات والبنود: صفر، سالب، بند من خدمة أخرى، بند معطّل
  assert.strictEqual((await order([{ code: 'grave_dig', qty: 0 }])).status, 400);
  assert.strictEqual((await order([{ code: 'grave_dig', qty: -2 }])).status, 400);
  assert.strictEqual((await order([{ code: 'grave_dig', qty: 1.5 }])).status, 400);
  assert.strictEqual((await order([{ code: 'hearse_city', qty: 1 }])).status, 400);
  assert.strictEqual((await order([{ code: 'nope_not_an_item', qty: 1 }])).status, 400);
  assert.strictEqual((await order([])).status, 400);
  assert.strictEqual((await call('POST', '/ikram/orders', { service: 'ikram_burial', items: [{ code: 'grave_dig', qty: 1 }] }, worker.token)).status, 403); ok('bad quantities, foreign items and worker accounts are refused');

  // 3) بند المنصة: الكسب = الهامش (السعر - التكلفة)
  const adminItems = async () => (await call('GET', '/admin/ikram-items', null, admin.token)).json.items;
  const cost = Object.fromEntries((await adminItems()).map((i) => [i.code, i.cost]));
  r = await order([{ code: 'grave_dig', qty: 2 }]);
  const jobP = r.json.job;
  assert.strictEqual(jobP.items[0].ownerType, 'platform');
  assert.strictEqual(jobP.items[0].partnerId, null);
  assert.strictEqual(jobP.platformEarning, (price.grave_dig - cost.grave_dig) * 2);
  assert.strictEqual(jobP.partnerTotal, 0); ok('a platform item earns its margin (price minus cost)');

  // 4) الشريك: تسجيل، اعتماد الأدمن، إسناد بند له
  assert.strictEqual((await call('POST', '/ikram/partners/register', { company: 'مؤسسة النور للكفن', note: 'كفن وخشب' }, partnerUser.token)).status, 201);
  r = await call('GET', '/admin/partners?status=pending', null, admin.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].company, 'مؤسسة النور للكفن');
  assert.strictEqual((await call('PUT', `/admin/users/${partnerUser.id}/partner`, { status: 'approved' }, partnerUser.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/users/${partnerUser.id}/partner`, { status: 'approved' }, admin.token)).status, 200);
  assert.strictEqual((await call('PUT', '/admin/ikram-items/funeral_sheikh', { partnerId: partnerUser.id }, admin.token)).status, 200);
  const sheikhItem = (await adminItems()).find((i) => i.code === 'funeral_sheikh');
  assert.strictEqual(sheikhItem.ownerType, 'partner'); assert.strictEqual(sheikhItem.partnerId, partnerUser.id); ok('a partner registers, the admin approves, and the item is assigned to the partner');

  // 5) الطلب المختلط: سعر واحد للعميل، والكسب موزع بين المنصة والشريك
  r = await order([{ code: 'grave_dig', qty: 1 }, { code: 'funeral_sheikh', qty: 2 }]);
  const mixed = r.json.job;
  const pLine = mixed.items.find((l) => l.code === 'funeral_sheikh');
  assert.strictEqual(mixed.itemsSubtotal, price.grave_dig + 2 * price.funeral_sheikh);
  assert.strictEqual(pLine.ownerType, 'partner');
  assert.strictEqual(pLine.partnerName, 'مؤسسة النور للكفن');
  assert.strictEqual(pLine.earning, Math.round(2 * price.funeral_sheikh * 10) / 100);
  assert.strictEqual(pLine.partnerShare, Math.round(2 * price.funeral_sheikh * 100 - pLine.earning * 100) / 100);
  assert.strictEqual(mixed.platformEarning, Math.round(((price.grave_dig - cost.grave_dig) + pLine.earning) * 100) / 100);
  assert.strictEqual(mixed.partnerTotal, pLine.partnerShare); ok('one client price, platform margin on its own item, percentage cut from the partner item');

  // 6) كشف الحساب: الشريك يرى بنوده وحصته فقط، والعميل لا يرى كسب المنصة
  r = await call('GET', `/ikram/orders/${mixed._id}/invoice`, null, owner.token);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.items.length, 2);
  assert.strictEqual(r.json.platformEarning, undefined); assert.strictEqual(r.json.partnerShare, undefined);
  const asPartner = await call('GET', `/ikram/orders/${mixed._id}/invoice`, null, partnerUser.token);
  assert.strictEqual(asPartner.status, 200);
  assert.strictEqual(asPartner.json.items.length, 1); assert.strictEqual(asPartner.json.items[0].code, 'funeral_sheikh');
  assert.strictEqual(asPartner.json.partnerShare, pLine.partnerShare);
  assert.strictEqual(asPartner.json.platformEarning, undefined);
  assert.strictEqual((await call('GET', `/ikram/orders/${mixed._id}/invoice`, null, other.token)).status, 403);
  const asAdmin = await call('GET', `/ikram/orders/${mixed._id}/invoice`, null, admin.token);
  assert.strictEqual(asAdmin.json.platformEarning, mixed.platformEarning);
  assert.strictEqual(asAdmin.json.partnerTotal, mixed.partnerTotal); ok('the partner sees only their lines and share; the client never sees earnings');

  // 7) شريك غير معتمد: البند يتوقف عن الطلب
  assert.strictEqual((await call('PUT', `/admin/users/${partnerUser.id}/partner`, { status: 'rejected' }, admin.token)).status, 200);
  assert.strictEqual((await order([{ code: 'funeral_sheikh', qty: 1 }])).status, 400);
  assert.strictEqual((await call('PUT', `/admin/users/${partnerUser.id}/partner`, { status: 'approved' }, admin.token)).status, 200);
  assert.strictEqual((await order([{ code: 'funeral_sheikh', qty: 1 }])).status, 201); ok('a partner item cannot be ordered while the partner is not approved');

  // 8) الإعدادات: نسبة الشريك أو هامش ثابت لكل بند
  assert.strictEqual((await call('PUT', '/admin/ikram-items/funeral_sheikh', { fee: 200 }, admin.token)).status, 200);
  assert.strictEqual((await call('PUT', '/admin/settings', { ikramEarningMode: 'per_item' }, admin.token)).status, 200);
  r = await order([{ code: 'funeral_sheikh', qty: 3 }]);
  assert.strictEqual(r.json.job.items[0].earning, 600); // 200 × 3
  assert.strictEqual((await call('PUT', '/admin/settings', { ikramEarningMode: 'percent' }, admin.token)).status, 200);
  r = await order([{ code: 'funeral_sheikh', qty: 3 }]);
  assert.strictEqual(r.json.job.items[0].earning, Math.round(3 * price.funeral_sheikh * 10) / 100);
  assert.strictEqual((await call('PUT', '/admin/settings', { ikramEarningMode: 'bogus' }, admin.token)).status, 400); ok('partner cut follows the setting: percentage of the item or a fixed margin per item');

  // 9) سعر البند يُعدّل من الأدمن ويسري على الطلبات الجديدة فقط
  const before = (await adminItems()).find((i) => i.code === 'grave_dig');
  assert.strictEqual((await call('PUT', '/admin/ikram-items/grave_dig', { price: 5000 }, admin.token)).status, 200);
  r = await order([{ code: 'grave_dig', qty: 1 }]);
  assert.strictEqual(r.json.job.itemsSubtotal, 5000);
  assert.strictEqual((await call('GET', `/ikram/orders/${jobP._id}/invoice`, null, admin.token)).json.total, before.price * 2);
  assert.strictEqual((await call('PUT', '/admin/ikram-items/grave_dig', { price: before.price }, admin.token)).status, 200); ok('admin price change applies to new orders only');

  // 10) تعطيل بند يمنع طلبه، وإضافة بند جديد تظهر في القائمة
  assert.strictEqual((await call('PUT', '/admin/ikram-items/funeral_wreaths', { enabled: false }, admin.token)).status, 200);
  assert.strictEqual((await order([{ code: 'funeral_wreaths', qty: 1 }])).status, 400);
  assert.strictEqual((await call('PUT', '/admin/ikram-items/funeral_wreaths', { enabled: true }, admin.token)).status, 200);
  assert.strictEqual((await call('POST', '/admin/ikram-items', { code: 'burial_tent', service: 'ikram_burial', nameAr: 'خيمة عزاء', price: 1800, unitLabel: 'الخيمة' }, admin.token)).status, 201);
  assert.ok((await call('GET', '/ikram/catalog', null, owner.token)).json.services.find((s) => s.id === 'ikram_burial').items.some((i) => i.code === 'burial_tent'));
  assert.strictEqual((await call('POST', '/admin/ikram-items', { code: 'burial_tent', service: 'ikram_burial', nameAr: 'مكرر', price: 10 }, admin.token)).status, 409); ok('disabling hides an item; admin can add items; codes stay unique');

  // 11) الإسناد: مزود إكرام معتمد فقط، ولا عمولة من محفظته
  const assignJob = (await order([{ code: 'grave_dig', qty: 1 }])).json.job;
  assert.strictEqual((await call('POST', `/ikram/orders/${assignJob._id}/assign`, { workerId: other.id }, owner.token)).status, 403);
  assert.strictEqual((await call('POST', `/ikram/orders/${assignJob._id}/assign`, { workerId: worker.id }, owner2.token)).status, 403);
  const beforeWallet = (await call('GET', '/wallet', null, worker.token)).json.balance;
  assert.strictEqual((await call('POST', `/ikram/orders/${assignJob._id}/assign`, { workerId: worker.id }, owner.token)).status, 200);
  assert.strictEqual((await call('POST', `/jobs/${assignJob._id}/complete`, {}, owner.token)).status, 200);
  assert.strictEqual((await call('GET', '/wallet', null, worker.token)).json.balance, beforeWallet);
  assert.strictEqual((await Job.findById(assignJob._id)).commissionCharged, false); ok('only an approved ikram provider is assigned, and completing an ikram job never touches the wallet');

  // 12) النظرة العامة تحمل حساب إكرام وحصص الشركاء (على الطلبات المكتملة)
  await call('POST', `/ikram/orders/${mixed._id}/assign`, { workerId: worker.id }, owner.token);
  assert.strictEqual((await call('POST', `/jobs/${mixed._id}/complete`, {}, owner.token)).status, 200);
  r = await call('GET', '/admin/overview', null, admin.token);
  assert.ok(r.json.ikram.orders >= 8);
  assert.ok(r.json.ikram.invoiced > 0 && r.json.ikram.earning > 0 && r.json.ikram.partnerTotal > 0); ok('admin overview reports ikram orders, invoiced total, platform earning and partner share');

  await stop(); console.log('IKRAM-CATALOG ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
