// محلات المواد: نوع ثالث من الشركاء. المحل يعرض مواده، العميل يطلبها، والمنصة تأخذ نسبتها من المحل
// منفصلة عن عمولة المصنعية وعن إكرام.
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, User } = await boot();
  const admin = await signup('boss', 'admin');
  const client = await signup('fam', 'owner');
  const shopUser = await signup('nour', 'worker');
  const other = await signup('x', 'worker');

  // 1) التسجيل والاعتماد: لا مواد قبل اعتماد الإدارة
  let r = await call('POST', '/shops/register', { company: 'محل النور للمواد', note: 'أسمنت ورمل وحديد' }, shopUser.token);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.status, 'pending');
  assert.strictEqual((await call('POST', '/shops/materials', { nameAr: 'أسمنت', price: 100 }, shopUser.token)).status, 403);
  assert.strictEqual((await call('GET', '/shops/materials', null, shopUser.token)).status, 403);
  r = await call('GET', '/admin/shops?status=pending', null, admin.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].company, 'محل النور للمواد');
  assert.strictEqual((await call('PUT', `/admin/users/${r.json[0]._id}/shop`, { status: 'approved' }, shopUser.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/users/${r.json[0]._id}/shop`, { status: 'approved' }, admin.token)).status, 200);
  ok('shop registers, waits for admin approval, and cannot list materials before it');

  // 2) إضافة المواد: التحقق من الاسم والسعر
  assert.strictEqual((await call('POST', '/shops/materials', { price: 100 }, shopUser.token)).status, 400);
  assert.strictEqual((await call('POST', '/shops/materials', { nameAr: 'أسمنت', price: 0 }, shopUser.token)).status, 400);
  assert.strictEqual((await call('POST', '/shops/materials', { nameAr: 'أسمنت', price: 100, category: 'nope' }, shopUser.token)).status, 400);
  r = await call('POST', '/shops/materials', { nameAr: 'أسمنت', price: 120, unitLabel: 'شيكارة 50 كجم', category: 'plumbing' }, shopUser.token);
  assert.strictEqual(r.status, 201); const mat = r.json.material;
  const mine = await call('GET', '/shops/materials', null, shopUser.token);
  assert.strictEqual(mine.json.length, 1);
  r = await call('GET', '/materials', null, client.token);
  assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].shopName, 'محل النور للمواد'); assert.strictEqual(r.json[0].price, 120);
  ok('material added with its price and unit; the client browses it with the shop name');

  // 3) طلب مادة: السعر يُحسب على السيرفر، والنسبة تُسجل منفصلة
  assert.strictEqual((await call('POST', '/material-orders', { materialId: mat._id, qty: 0 }, client.token)).status, 400);
  assert.strictEqual((await call('POST', '/material-orders', { materialId: mat._id, qty: 2 }, shopUser.token)).status, 400); // محلّه
  r = await call('POST', '/material-orders', { materialId: mat._id, qty: 3, note: 'التسليم بعد العصر', total: 1, price: 1 }, client.token);
  assert.strictEqual(r.status, 201);
  const o = r.json.order;
  assert.strictEqual(o.total, 360); assert.strictEqual(o.commissionPercent, 10);
  assert.strictEqual(o.commissionAmount, 36); assert.strictEqual(o.shopShare, 324);
  assert.ok(/^MT-\d{6}$/.test(o.orderNo)); ok('order total and the platform cut are computed on the server, not from the client');

  // 4) كل طرف يرى ما يخصه، والأرباح للأدمن فقط
  r = await call('GET', '/material-orders', null, client.token); assert.strictEqual(r.json.length, 1); assert.strictEqual(r.json[0].earning, undefined);
  r = await call('GET', '/material-orders', null, shopUser.token); assert.strictEqual(r.json.length, 1);
  r = await call('GET', '/material-orders', null, other.token); assert.strictEqual(r.json.length, 0);
  r = await call('GET', '/admin/material-orders', null, admin.token);
  assert.strictEqual(r.json.count, 1); assert.strictEqual(r.json.earning, 36); assert.strictEqual(r.json.total, 360);
  assert.strictEqual((await call('GET', '/admin/material-orders', null, client.token)).status, 403);
  ok('client, shop and admin each see the right orders; the platform earning is admin-only');

  // 5) دورة الحالة: المحل يؤكد ويوصّل، العميل يلغي فقط، ولا تغيير بعد الإغلاق
  assert.strictEqual((await call('PUT', `/material-orders/${o._id}/status`, { status: 'delivered' }, client.token)).status, 400);
  assert.strictEqual((await call('PUT', `/material-orders/${o._id}/status`, { status: 'confirmed' }, other.token)).status, 403);
  assert.strictEqual((await call('PUT', `/material-orders/${o._id}/status`, { status: 'confirmed' }, shopUser.token)).status, 200);
  assert.strictEqual((await call('PUT', `/material-orders/${o._id}/status`, { status: 'delivered' }, shopUser.token)).status, 200);
  assert.strictEqual((await call('PUT', `/material-orders/${o._id}/status`, { status: 'cancelled' }, client.token)).status, 409);
  r = await call('POST', '/material-orders', { materialId: mat._id, qty: 1 }, client.token);
  assert.strictEqual((await call('PUT', `/material-orders/${r.json.order._id}/status`, { status: 'cancelled' }, client.token)).status, 200);
  ok('shop confirms and delivers; client cancels; a closed order cannot change');

  // 6) مادة معطّلة أو محل غير معتمد: لا تظهر ولا تُطلب
  assert.strictEqual((await call('PUT', `/shops/materials/${mat._id}`, { enabled: false }, shopUser.token)).status, 200);
  assert.strictEqual((await call('GET', '/materials', null, client.token)).json.length, 0);
  assert.strictEqual((await call('POST', '/material-orders', { materialId: mat._id, qty: 1 }, client.token)).status, 404);
  await call('PUT', `/shops/materials/${mat._id}`, { enabled: true }, shopUser.token);
  await call('PUT', `/admin/users/${shopUser.id}/shop`, { status: 'rejected' }, admin.token);
  assert.strictEqual((await call('GET', '/materials', null, client.token)).json.length, 0);
  assert.strictEqual((await call('POST', '/material-orders', { materialId: mat._id, qty: 1 }, client.token)).status, 400);
  await call('PUT', `/admin/users/${shopUser.id}/shop`, { status: 'approved' }, admin.token);
  ok('a disabled material or an unapproved shop disappears from browsing and cannot be ordered');

  // 7) نسبة المحلات إعداد مستقل: تغييرها يسري على الطلبات الجديدة فقط
  assert.strictEqual((await call('PUT', '/admin/settings', { shopCommissionPercent: 99 }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', '/admin/settings', { shopCommissionPercent: 20 }, admin.token)).status, 200);
  r = await call('POST', '/material-orders', { materialId: mat._id, qty: 1 }, client.token);
  assert.strictEqual(r.json.order.commissionAmount, 24); assert.strictEqual(r.json.order.shopShare, 96);
  assert.strictEqual((await call('GET', '/material-orders', null, client.token)).json.find((x) => x._id === o._id).commissionPercent, 10);
  r = await call('GET', '/admin/settings', null, admin.token); assert.strictEqual(r.json.shopCommissionPercent, 20);
  ok('the shop percentage is its own setting; changing it applies to new orders only');

  // 8) كشف حساب المحل: المبيعات والنسبة المستحقة عليه على طريقة التسوية المختارة
  r = await call('GET', '/shops/statement', null, shopUser.token);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.json.settlementMode, 'accrued');
  assert.strictEqual(r.json.count, 2); // طلبان غير ملغيين
  assert.strictEqual(r.json.sales, 360 + 120);
  assert.strictEqual(r.json.due, 36 + 24);
  assert.strictEqual(r.json.share, r.json.sales - r.json.due);
  assert.strictEqual((await call('GET', '/shops/statement', null, client.token)).status, 403);
  assert.strictEqual((await call('PUT', '/admin/settings', { shopSettlementMode: 'nope' }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', '/admin/settings', { shopSettlementMode: 'invoice' }, admin.token)).status, 200);
  r = await call('GET', '/shops/statement', null, shopUser.token); assert.strictEqual(r.json.settlementMode, 'invoice');
  ok('shop statement totals the sales and the accrued cut, and the settlement route is a setting');

  await stop();
  console.log('MATERIALS ALL PASSED');
})().catch((e) => { console.error('MATERIALS FAILED', e); process.exit(1); });
