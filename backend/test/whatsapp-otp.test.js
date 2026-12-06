// الدخول برمز واتساب: مغلق افتراضيا، ويعمل عند الفتح، بلا إرسال حقيقي.
process.env.WHATSAPP_OTP_RATE_LIMIT = '1000';
const { boot } = require('./helpers');
const { normalizePhone } = require('../routes/whatsappOtp');

// التقاط الرمز من وضع السجل (log) بدل إرساله على واتساب
function captureCodes() {
  const codes = [];
  const real = console.log;
  console.log = (...a) => {
    const line = a.join(' ');
    const m = /\[whatsapp-otp\] log mode: code for (\S+) is (\d{6})/.exec(line);
    if (m) codes.push({ phone: m[1], code: m[2] });
    real(...a);
  };
  return { codes, restore: () => { console.log = real; } };
}

(async () => {
  const M = await boot();
  const { call, stop, ok, assert } = M;

  // ---------- 1) مغلق افتراضيا: لا شيء يتغير ----------
  delete process.env.WHATSAPP_OTP_ENABLED;
  let r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  assert.strictEqual(r.status, 503); assert.strictEqual(r.json.code, 'whatsapp_otp_disabled');
  r = await call('POST', '/auth/otp/verify', { phone: '01012345678', code: '123456' });
  assert.strictEqual(r.status, 503); assert.strictEqual(r.json.code, 'whatsapp_otp_disabled');
  ok('closed by default: 503 on /auth/otp/request and /auth/otp/verify');

  // المفتاح مفتوح بلا توكن أو معرّف رقم: يبقى مغلقا
  process.env.WHATSAPP_OTP_ENABLED = 'true';
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  assert.strictEqual(r.status, 503); assert.strictEqual(r.json.code, 'whatsapp_otp_not_configured');
  ok('enabled but no credentials: 503 whatsapp_otp_not_configured');

  // ---------- 2) التسجيل بالبريد كما هو، مع رقم اختياري ----------
  const withPhone = await call('POST', '/register', { name: 'هاتف', email: 'phone1@x.com', password: 'password1', role: 'worker', phone: '010 1234 5678' });
  assert.strictEqual(withPhone.status, 201);
  const u1 = await M.User.findOne({ email: 'phone1@x.com' });
  assert.strictEqual(u1.phone, '+201012345678');
  assert.strictEqual((await call('POST', '/register', { name: 'مكرر', email: 'phone2@x.com', password: 'password1', phone: '+201012345678' })).status, 400);
  assert.strictEqual((await call('POST', '/register', { name: 'خطأ', email: 'phone3@x.com', password: 'password1', phone: '12345' })).status, 400);
  const noPhone = await call('POST', '/register', { name: 'بلا رقم', email: 'phone4@x.com', password: 'password1', role: 'owner' });
  assert.strictEqual(noPhone.status, 201);
  assert.strictEqual((await call('POST', '/login', { email: 'phone4@x.com', password: 'password1' })).status, 200);
  ok('register: optional phone normalized, duplicates and bad numbers rejected; email login untouched');

  // ---------- 3) الوضع المغلق للاختبار المحلي (log) ----------
  process.env.WHATSAPP_OTP_SEND_MODE = 'log';
  process.env.WHATSAPP_OTP_RESEND_SECONDS = '15';
  process.env.WHATSAPP_OTP_MAX_ATTEMPTS = '5';
  process.env.WHATSAPP_OTP_MAX_PER_HOUR = '5';
  process.env.WHATSAPP_OTP_TTL_MINUTES = '5';

  let cap = captureCodes();
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  cap.restore();
  assert.strictEqual(r.status, 200); assert.strictEqual(r.json.ok, true);
  assert.strictEqual(cap.codes.length, 1);
  const code1 = cap.codes[0].code;
  assert.strictEqual(cap.codes[0].phone, '+201012345678');
  ok('request sends a 6-digit code to the normalized number');

  // إعادة الإرسال فورا ممنوعة
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  assert.strictEqual(r.status, 429); assert.strictEqual(r.json.code, 'resend_too_soon');
  ok('resend cooldown: 429 resend_too_soon');

  // رمز خطأ: يقلل المحاولات
  r = await call('POST', '/auth/otp/verify', { phone: '01012345678', code: '000000' });
  assert.strictEqual(r.status, 400); assert.strictEqual(r.json.code, 'code_invalid'); assert.strictEqual(r.json.attemptsLeft, 4);
  ok('wrong code: 400 code_invalid with attemptsLeft');

  // رمز صحيح: توكن مثل /login، ويُفتح به /profile
  r = await call('POST', '/auth/otp/verify', { phone: '+201012345678', code: code1 });
  assert.strictEqual(r.status, 200); assert.ok(r.json.token);
  const prof = await call('GET', '/profile', null, r.json.token);
  assert.strictEqual(prof.status, 200); assert.strictEqual(prof.json.phone, '+201012345678');
  ok('correct code: token works on /profile');

  // إعادة استخدام نفس الرمز مرفوضة
  r = await call('POST', '/auth/otp/verify', { phone: '01012345678', code: code1 });
  assert.strictEqual(r.status, 400); assert.strictEqual(r.json.code, 'code_expired');
  ok('code is single-use');

  // ---------- 4) الانتهاء بالوقت ----------
  cap = captureCodes();
  await M.WhatsAppOtpCode.updateMany({}, { $set: { createdAt: new Date(Date.now() - 120000) } });
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  cap.restore();
  assert.strictEqual(r.status, 200);
  const code2 = cap.codes[0].code;
  await M.WhatsAppOtpCode.updateMany({ phone: '+201012345678', consumedAt: null }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
  r = await call('POST', '/auth/otp/verify', { phone: '01012345678', code: code2 });
  assert.strictEqual(r.status, 400); assert.strictEqual(r.json.code, 'code_expired');
  ok('expired code: 400 code_expired');

  // ---------- 5) حد المحاولات ----------
  await M.WhatsAppOtpCode.deleteMany({});
  cap = captureCodes();
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  cap.restore();
  const code3 = cap.codes[0].code;
  for (let i = 0; i < 5; i += 1) {
    r = await call('POST', '/auth/otp/verify', { phone: '01012345678', code: '111111' });
    assert.strictEqual(r.status, 400);
  }
  r = await call('POST', '/auth/otp/verify', { phone: '01012345678', code: code3 });
  assert.strictEqual(r.status, 429); assert.strictEqual(r.json.code, 'too_many_attempts');
  ok('attempt limit: 5 wrong tries lock the code even for the right one');

  // ---------- 6) حد الطلبات في الساعة ----------
  await M.WhatsAppOtpCode.deleteMany({});
  for (let i = 0; i < 5; i += 1) {
    await M.WhatsAppOtpCode.updateMany({}, { $set: { createdAt: new Date(Date.now() - 120000) } });
    r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
    assert.strictEqual(r.status, 200);
  }
  await M.WhatsAppOtpCode.updateMany({}, { $set: { createdAt: new Date(Date.now() - 120000) } });
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  assert.strictEqual(r.status, 429); assert.strictEqual(r.json.code, 'too_many_requests');
  ok('hourly cap: 6th code in an hour refused');

  // ---------- 7) رقم بلا حساب ----------
  await M.WhatsAppOtpCode.deleteMany({});
  cap = captureCodes();
  r = await call('POST', '/auth/otp/request', { phone: '01111111111' });
  cap.restore();
  assert.strictEqual(r.status, 200); // لا نكشف إن كان الرقم مسجلا
  const code4 = cap.codes[0].code;
  r = await call('POST', '/auth/otp/verify', { phone: '01111111111', code: code4 });
  assert.strictEqual(r.status, 404); assert.strictEqual(r.json.code, 'no_account');
  ok('unknown number: code is sent, verify says no_account');

  // ---------- 8) مدخلات غير صالحة ----------
  assert.strictEqual((await call('POST', '/auth/otp/request', { phone: '12345' })).status, 400);
  assert.strictEqual((await call('POST', '/auth/otp/request', { phone: '+20223456789' })).status, 400);
  assert.strictEqual((await call('POST', '/auth/otp/verify', { phone: '01012345678', code: '12' })).status, 400);
  ok('bad phone and short code refused with 400');

  // ---------- 9) تطبيع الأرقام ----------
  assert.strictEqual(normalizePhone('01012345678'), '+201012345678');
  assert.strictEqual(normalizePhone('+20 101 234 5678'), '+201012345678');
  assert.strictEqual(normalizePhone('201012345678'), '+201012345678');
  assert.strictEqual(normalizePhone('00201012345678'), '+201012345678');
  assert.strictEqual(normalizePhone('+447911123456'), '+447911123456');
  assert.strictEqual(normalizePhone('0101234'), null);
  assert.strictEqual(normalizePhone(''), null);
  assert.strictEqual(normalizePhone(null), null);
  ok('normalizePhone: local, +20, 00 and foreign formats');

  // ---------- 10) شكل الطلب المرسل إلى Meta ----------
  process.env.WHATSAPP_OTP_SEND_MODE = 'cloud';
  process.env.WHATSAPP_TOKEN = 'test-token';
  process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
  process.env.WHATSAPP_OTP_TEMPLATE_NAME = 'elmokhdem_otp';
  process.env.WHATSAPP_OTP_TEMPLATE_LANG = 'ar';
  const { sendAuthenticationCode } = require('../services/whatsappCloud');
  const realFetch = global.fetch;
  let seen = null;
  global.fetch = async (url, opts) => {
    if (!String(url).includes('graph.facebook.com')) return realFetch(url, opts);
    seen = { url, opts, body: JSON.parse(opts.body) };
    return { ok: true, json: async () => ({ messages: [{ id: 'wamid.TEST' }] }) };
  };
  const sent = await sendAuthenticationCode('+201012345678', '654321');
  global.fetch = realFetch;
  assert.strictEqual(sent.messageId, 'wamid.TEST');
  assert.ok(seen.url.startsWith('https://graph.facebook.com/v23.0/1234567890/messages'));
  assert.strictEqual(seen.opts.headers.Authorization, 'Bearer test-token');
  assert.strictEqual(seen.body.messaging_product, 'whatsapp');
  assert.strictEqual(seen.body.to, '201012345678');
  assert.strictEqual(seen.body.type, 'template');
  assert.strictEqual(seen.body.template.name, 'elmokhdem_otp');
  assert.strictEqual(seen.body.template.language.code, 'ar');
  const [bodyComp, btnComp] = seen.body.template.components;
  assert.strictEqual(bodyComp.parameters[0].text, '654321');
  assert.strictEqual(btnComp.sub_type, 'url'); assert.strictEqual(btnComp.index, '0');
  assert.strictEqual(btnComp.parameters[0].text, '654321');
  ok('Cloud API payload matches the authentication template shape');

  // ---------- 11) فشل الإرسال من Meta: 502 ولا يبقى رمز ----------
  await M.WhatsAppOtpCode.deleteMany({});
  global.fetch = async (url, opts) => {
    if (!String(url).includes('graph.facebook.com')) return realFetch(url, opts);
    return { ok: false, status: 401, json: async () => ({ error: { code: 190, message: 'bad token' } }) };
  };
  r = await call('POST', '/auth/otp/request', { phone: '01012345678' });
  global.fetch = realFetch;
  assert.strictEqual(r.status, 502); assert.strictEqual(r.json.code, 'send_failed');
  assert.strictEqual(await M.WhatsAppOtpCode.countDocuments({ phone: '+201012345678' }), 0);
  ok('provider error: 502 send_failed and no code row left behind');

  await stop();
})().catch((e) => { console.error(e); process.exit(1); });
