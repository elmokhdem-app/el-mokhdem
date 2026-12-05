// التفاوض على السعر، السعر المتفق عليه، العمولة، المحفظة مسبقة الدفع، إعفاء الأعمال الأولى
const { boot } = require('./helpers');
(async () => {
  const { call, signup, stop, ok, assert, User, Job, WalletTx } = await boot();
  const admin = await signup('boss', 'admin'); const owner = await signup('own', 'owner'); const other = await signup('oth', 'owner');
  const w1 = await signup('w1', 'worker'); const w2 = await signup('w2', 'worker');
  const mkJob = async (t = 'تنظيف') => (await call('POST', '/jobs', { title: t, description: 'الحنفية مكسورة', hours: 2 }, owner.token)).json.job._id;
  const bal = async (w) => (await User.findById(w.id)).walletBalance;
  let j = await mkJob();

  // العرض يحتاج تقديما سابقا
  let r = await call('POST', `/jobs/${j}/offers`, { materials: 100, labour: 150 }, w1.token); assert.strictEqual(r.status, 404);
  await call('POST', `/jobs/${j}/apply`, {}, w1.token); await call('POST', `/jobs/${j}/apply`, {}, w2.token);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers`, { materials: -5, labour: 10 }, w1.token)).status, 400);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers`, { materials: 0, labour: 0 }, w1.token)).status, 400);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers`, { materials: 'abc', labour: 10 }, w1.token)).status, 400);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers`, { materials: 100, labour: 150 }, other.token)).status, 403); // ليس صاحب الطلب ولا عامل
  ok('offer validation');

  // أخذ ورد: مواد وأجر منفصلان
  r = await call('POST', `/jobs/${j}/offers`, { materials: 100, labour: 150, note: 'مواسير وحنفية جديدة' }, w1.token);
  assert.strictEqual(r.status, 201); assert.strictEqual(r.json.offer.total, 250); const o1 = r.json.offer._id;
  r = await call('POST', `/jobs/${j}/offers`, { workerId: w1.id, materials: 100, labour: 100, note: 'الأجر كثير' }, owner.token);
  assert.strictEqual(r.status, 201); const o2 = r.json.offer._id;
  r = await call('GET', `/jobs/${j}/offers`, null, w1.token);
  assert.strictEqual(r.json.offers.length, 2); assert.strictEqual(r.json.offers[0].status, 'superseded'); assert.strictEqual(r.json.offers[1].status, 'open'); assert.strictEqual(r.json.offers[1].mine, false); assert.strictEqual(r.json.commissionPercent, 10);
  r = await call('GET', `/jobs/${j}/offers`, null, w2.token); assert.strictEqual(r.json.offers.length, 0); // العمال لا يرون تفاوض بعضهم
  r = await call('GET', `/jobs/${j}/offers`, null, other.token); assert.strictEqual(r.json.offers.length, 0); ok('thread is private per applicant; latest offer supersedes');
  // لا يقبل الكاتب عرض نفسه، ولا عرضا لم يعد ساريا، ولا طرف ثالث
  assert.strictEqual((await call('POST', `/jobs/${j}/offers/${o2}/accept`, {}, owner.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers/${o1}/accept`, {}, w1.token)).status, 409);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers/${o2}/accept`, {}, w2.token)).status, 403);
  // رفض ثم عرض جديد
  assert.strictEqual((await call('POST', `/jobs/${j}/offers/${o2}/decline`, {}, w1.token)).status, 200);
  r = await call('POST', `/jobs/${j}/offers`, { workerId: w1.id, materials: 100, labour: 120 }, owner.token); const o3 = r.json.offer._id;
  // العامل يقبل عرض المالك: يُسجل السعر على الوظيفة
  r = await call('POST', `/jobs/${j}/offers/${o3}/accept`, {}, w1.token); assert.strictEqual(r.status, 200);
  let job = await Job.findById(j);
  assert.strictEqual(job.status, 'assigned'); assert.strictEqual(job.assignedWorkerId, w1.id);
  assert.strictEqual(job.agreedPrice, 220); assert.strictEqual(job.agreedMaterials, 100); assert.strictEqual(job.agreedLabour, 120);
  assert.strictEqual(job.commissionPercent, 10); assert.strictEqual(job.commissionAmount, 12); // 10% من المصنعية 120 فقط، المواد بلا عمولة
  assert.strictEqual(job.commissionBaseKind, 'labour'); assert.strictEqual(job.commissionBaseAmount, 120);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers`, { materials: 1, labour: 1 }, w2.token)).status, 409); // لم تعد مفتوحة
  r = await call('GET', `/jobs/${j}`, null, owner.token); assert.strictEqual(r.json.agreedPrice, 220); ok('agreed price recorded; commission 10% of labour only = 12');

  // العمولة تُخصم عند الإكمال فقط، مرة واحدة
  assert.strictEqual(await bal(w1), 1000);
  assert.strictEqual((await call('POST', `/jobs/${j}/complete`, {}, owner.token)).status, 200);
  assert.strictEqual(await bal(w1), 988);
  assert.strictEqual((await call('POST', `/jobs/${j}/complete`, {}, owner.token)).status, 409);
  assert.strictEqual(await bal(w1), 988);
  r = await call('GET', '/wallet', null, w1.token);
  assert.strictEqual(r.json.balance, 988); assert.strictEqual(r.json.transactions[0].type, 'commission'); assert.strictEqual(r.json.transactions[0].amount, -12); assert.strictEqual(r.json.transactions[0].balanceAfter, 988);
  assert.strictEqual((await call('GET', '/wallet', null, owner.token)).status, 403); ok('commission deducted once on completion; ledger shows it');

  // نسبة العمولة إعداد يغيره الأدمن
  assert.strictEqual((await call('PUT', '/admin/settings', { commissionPercent: 15 }, owner.token)).status, 403);
  assert.strictEqual((await call('PUT', '/admin/settings', { commissionPercent: 99 }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', '/admin/settings', { commissionPercent: 'x' }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', '/admin/settings', { commissionPercent: 20 }, admin.token)).status, 200);
  j = await mkJob('تنظيف 2'); await call('POST', `/jobs/${j}/apply`, {}, w1.token);
  r = await call('POST', `/jobs/${j}/offers`, { materials: 0, labour: 500 }, w1.token);
  assert.strictEqual((await call('POST', `/jobs/${j}/offers/${r.json.offer._id}/accept`, {}, owner.token)).status, 200);
  assert.strictEqual((await Job.findById(j)).commissionAmount, 100); // 20% من 500
  // الاتفاق بقبول عرض العامل مباشرة عبر مسار الإسناد القديم
  await call('POST', `/jobs/${j}/complete`, {}, owner.token); assert.strictEqual(await bal(w1), 888); ok('admin changes the percentage, new jobs use it');

  // محفظة فارغة أو سالبة تمنع التقديم والإسناد
  const w3 = await signup('w3', 'worker'); await User.updateOne({ _id: w3.id }, { walletBalance: 0 });
  j = await mkJob('بلا رصيد');
  r = await call('POST', `/jobs/${j}/apply`, {}, w3.token); assert.strictEqual(r.status, 403);
  await call('POST', `/jobs/${j}/apply`, {}, w2.token);
  const rb = await call('POST', `/jobs/${j}/offers`, { materials: 0, labour: 100 }, w2.token);
  await User.updateOne({ _id: w2.id }, { walletBalance: -5 }); // رصيد سالب بعد التقديم
  assert.strictEqual((await call('POST', `/jobs/${j}/offers/${rb.json.offer._id}/accept`, {}, owner.token)).status, 409);
  assert.strictEqual((await call('POST', `/jobs/${j}/accept/${w2.id}`, {}, owner.token)).status, 409); ok('empty/negative wallet blocks apply and assignment');
  // شحن يدوي من الأدمن (فودافون كاش أو انستاباي) يفتح الباب
  assert.strictEqual((await call('PUT', `/admin/users/${w3.id}/wallet`, { amount: 300 }, owner.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/users/${w3.id}/wallet`, { amount: 0 }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', `/admin/users/${w3.id}/wallet`, { amount: 'x' }, admin.token)).status, 400);
  assert.strictEqual((await call('PUT', `/admin/users/${owner.id}/wallet`, { amount: 100 }, admin.token)).status, 404);
  r = await call('PUT', `/admin/users/${w3.id}/wallet`, { amount: 300, note: 'تحويل فودافون كاش 0100' }, admin.token); assert.strictEqual(r.json.balance, 300);
  assert.strictEqual((await call('POST', `/jobs/${j}/apply`, {}, w3.token)).status, 201);
  r = await call('GET', `/admin/users/${w3.id}/wallet`, null, admin.token); assert.strictEqual(r.json.transactions[0].type, 'topup'); assert.strictEqual(r.json.transactions[0].note, 'تحويل فودافون كاش 0100');
  assert.strictEqual((await call('GET', `/admin/users/${w3.id}/wallet`, null, w1.token)).status, 403); ok('admin top-up recorded in ledger and unblocks the provider');

  // إعفاء الأعمال الأولى: N أعمال بنسبة مخفضة، ويُسمح بالتقديم برصيد صفر
  await call('PUT', '/admin/settings', { commissionPercent: 10, firstJobsCount: 1, firstJobsPercent: 0 }, admin.token);
  assert.strictEqual((await call('PUT', '/admin/settings', { firstJobsCount: 1.5 }, admin.token)).status, 400);
  const w4 = await signup('w4', 'worker'); await User.updateOne({ _id: w4.id }, { walletBalance: 0 });
  r = await call('GET', '/wallet', null, w4.token); assert.strictEqual(r.json.firstJobsLeft, 1); assert.strictEqual(r.json.blocked, false);
  const jf = await mkJob('أول عمل'); const jf2 = await mkJob('ثاني عمل');
  assert.strictEqual((await call('POST', `/jobs/${jf}/apply`, {}, w4.token)).status, 201);
  assert.strictEqual((await call('POST', `/jobs/${jf2}/apply`, {}, w4.token)).status, 201);
  const ra = await call('POST', `/jobs/${jf}/offers`, { materials: 0, labour: 400 }, w4.token);
  assert.strictEqual((await call('POST', `/jobs/${jf}/offers/${ra.json.offer._id}/accept`, {}, owner.token)).status, 200);
  job = await Job.findById(jf); assert.strictEqual(job.commissionPercent, 0); assert.strictEqual(job.commissionAmount, 0);
  await call('POST', `/jobs/${jf}/complete`, {}, owner.token); assert.strictEqual(await bal(w4), 0); // لا خصم
  r = await call('GET', '/wallet', null, w4.token); assert.strictEqual(r.json.firstJobsLeft, 0); assert.strictEqual(r.json.blocked, true);
  const rc = await call('POST', `/jobs/${jf2}/offers`, { materials: 0, labour: 300 }, w4.token);
  assert.strictEqual((await call('POST', `/jobs/${jf2}/offers/${rc.json.offer._id}/accept`, {}, owner.token)).status, 409);
  assert.strictEqual((await call('POST', `/jobs/${await mkJob('ثالث')}/apply`, {}, w4.token)).status, 403); ok('first-job waiver works, then the wallet gate applies');

  // العمولة بعد تأكيد العميل فقط: إعلان مقدم الخدمة لا يخصم، والنزاع لا يخصم، وحسم الأدمن يحدد
  await call('PUT', '/admin/settings', { commissionPercent: 10, firstJobsCount: 0 }, admin.token);
  const mkAssigned = async (t, labour) => { const id = await mkJob(t); await call('POST', `/jobs/${id}/apply`, {}, w1.token); const o = await call('POST', `/jobs/${id}/offers`, { materials: 0, labour }, w1.token); await call('POST', `/jobs/${id}/offers/${o.json.offer._id}/accept`, {}, owner.token); return id; };
  const b0 = await bal(w1);
  let jd = await mkAssigned('مؤكدة', 1000);
  assert.strictEqual((await call('POST', `/jobs/${jd}/worker-done`, {}, w2.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${jd}/worker-done`, {}, w1.token)).status, 200);
  assert.strictEqual(await bal(w1), b0); ok('provider "done" announcement deducts nothing');
  assert.strictEqual((await call('POST', `/jobs/${jd}/complete`, {}, w1.token)).status, 403); // المزود لا يكمل
  assert.strictEqual((await call('POST', `/jobs/${jd}/dispute`, { reason: '' }, owner.token)).status, 400);
  assert.strictEqual((await call('POST', `/jobs/${jd}/dispute`, { reason: 'لم يُنجز' }, other.token)).status, 403);
  assert.strictEqual((await call('POST', `/jobs/${jd}/dispute`, { reason: 'العمل غير مكتمل' }, owner.token)).status, 200);
  assert.strictEqual((await call('POST', `/jobs/${jd}/complete`, {}, owner.token)).status, 409);
  assert.strictEqual(await bal(w1), b0);
  r = await call('GET', '/admin/problems', null, admin.token); assert.ok(r.json.find((p) => p.type === 'dispute' && p.jobId === jd && p.severity === 'high'));
  assert.strictEqual((await call('PUT', `/admin/jobs/${jd}/dispute`, { outcome: 'completed' }, owner.token)).status, 403);
  assert.strictEqual((await call('PUT', `/admin/jobs/${jd}/dispute`, { outcome: 'x' }, admin.token)).status, 400);
  r = await call('PUT', `/admin/jobs/${jd}/dispute`, { outcome: 'cancelled' }, admin.token); assert.strictEqual(r.json.charged, false);
  assert.strictEqual(await bal(w1), b0); assert.strictEqual((await Job.findById(jd)).status, 'cancelled'); ok('disputed job cancelled by admin: no deduction');
  jd = await mkAssigned('نزاع ثم نجاح', 1000);
  await call('POST', `/jobs/${jd}/dispute`, { reason: 'خلاف' }, w1.token);
  r = await call('PUT', `/admin/jobs/${jd}/dispute`, { outcome: 'completed' }, admin.token); assert.strictEqual(r.json.charged, true);
  assert.strictEqual(await bal(w1), b0 - 100);
  assert.strictEqual((await call('PUT', `/admin/jobs/${jd}/dispute`, { outcome: 'completed' }, admin.token)).status, 404); // لا خصم مرتين
  assert.strictEqual(await bal(w1), b0 - 100); ok('dispute resolved as success: deducted once');
  jd = await mkAssigned('إلغاء قبل التأكيد', 800);
  await call('POST', `/jobs/${jd}/cancel`, {}, owner.token); assert.strictEqual(await bal(w1), b0 - 100); ok('cancelled job: no deduction');
  jd = await mkAssigned('تأكيد العميل', 500);
  assert.strictEqual((await call('POST', `/jobs/${jd}/complete`, {}, owner.token)).status, 200); assert.strictEqual(await bal(w1), b0 - 150); ok('client confirmation deducts 10% of the agreed price');
  // المواد بلا عمولة: 1000 مواد + 500 مصنعية بنسبة 10% = 50 لا 150
  jd = await mkJob('مواد ومصنعية'); await call('POST', `/jobs/${jd}/apply`, {}, w1.token);
  const mo = await call('POST', `/jobs/${jd}/offers`, { materials: 1000, labour: 500 }, w1.token);
  await call('POST', `/jobs/${jd}/offers/${mo.json.offer._id}/accept`, {}, owner.token);
  let mj = await Job.findById(jd);
  assert.strictEqual(mj.agreedPrice, 1500); assert.strictEqual(mj.commissionBaseKind, 'labour'); assert.strictEqual(mj.commissionAmount, 50);
  await call('POST', `/jobs/${jd}/complete`, {}, owner.token); assert.strictEqual(await bal(w1), b0 - 200);
  // الأدمن يغيّر القاعدة إلى الإجمالي: العمولة تصير 10% من 1500 = 150
  assert.strictEqual((await call('PUT', '/admin/settings', { commissionBase: 'total' }, admin.token)).status, 200);
  assert.strictEqual((await call('PUT', '/admin/settings', { commissionBase: 'x' }, admin.token)).status, 400);
  jd = await mkJob('إجمالي'); await call('POST', `/jobs/${jd}/apply`, {}, w1.token);
  const mo2 = await call('POST', `/jobs/${jd}/offers`, { materials: 1000, labour: 500 }, w1.token);
  await call('POST', `/jobs/${jd}/offers/${mo2.json.offer._id}/accept`, {}, owner.token);
  mj = await Job.findById(jd); assert.strictEqual(mj.commissionBaseKind, 'total'); assert.strictEqual(mj.commissionAmount, 150);
  await call('PUT', '/admin/settings', { commissionBase: 'labour' }, admin.token);
  ok('materials carry no commission; admin can switch the base to the whole price');

  // رؤية الطلبات تحتاج رصيدا موجبا
  const w5 = await signup('w5', 'worker'); await User.updateOne({ _id: w5.id }, { walletBalance: 0 });
  r = await call('GET', '/jobs/search', null, w5.token); assert.strictEqual(r.status, 403); assert.strictEqual(r.json.code, 'wallet_required');
  const vj = await mkJob('للرؤية'); assert.strictEqual((await call('GET', `/jobs/${vj}`, null, w5.token)).status, 403);
  await call('PUT', `/admin/users/${w5.id}/wallet`, { amount: 100 }, admin.token);
  assert.strictEqual((await call('GET', '/jobs/search', null, w5.token)).status, 200); ok('seeing requests needs a positive wallet balance');

  // نظرة الأدمن
  r = await call('GET', '/admin/overview', null, admin.token);
  assert.strictEqual(r.json.commission.percent, 10); assert.ok(r.json.commission.earned >= 122); assert.ok(r.json.commission.negativeWallets >= 1); ok('overview shows commission earned and negative wallets');
  assert.ok(await WalletTx.countDocuments({ type: 'commission' }) >= 2);
  await stop(); console.log('COMMERCE ALL PASSED');
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
