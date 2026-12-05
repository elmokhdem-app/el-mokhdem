// تشغيل تجريبي على قاعدة مؤقتة في الذاكرة مع بيانات عربية جاهزة (للعرض والتصوير فقط)
// الاستخدام: node scripts/demo.js   ثم افتح التطبيق على http://localhost:5055
process.env.SECRET_KEY = process.env.SECRET_KEY || 'demo-secret-demo-secret-demo-secret-1234';
process.env.AUTH_RATE_LIMIT = '1000';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:8081';
const mongoose = require('mongoose');

// وضعان: محلي بقاعدة في الذاكرة (الافتراضي)، أو سحابي على قاعدة Atlas حقيقية
// السحابي: MONGO_URI=mongodb+srv://... node scripts/demo.js
const CLOUD = Boolean(process.env.MONGO_URI && process.env.MONGO_URI.startsWith('mongodb+srv'));

(async () => {
  let mongod = null;
  if (CLOUD) {
    await mongoose.connect(process.env.MONGO_URI);
  } else {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
  const { app, User, Job } = require('../server');
  const PORT = Number(process.env.PORT) || 5055;
  const server = app.listen(PORT);
  const base = `http://127.0.0.1:${PORT}`;
  const call = async (m, p, b, t) => {
    const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: b ? JSON.stringify(b) : undefined });
    return r.json().catch(() => ({}));
  };
  const mk = async (name, email, role) => { await call('POST', '/register', { name, email, password: 'demo12345', role }); return (await call('POST', '/login', { email, password: 'demo12345' })).token; };
  const owner = await mk('منى حسن', 'mona@demo.com', 'owner');
  const owner2 = await mk('طارق سالم', 'tarek@demo.com', 'owner');
  const w1 = await mk('هدى إبراهيم', 'hoda@demo.com', 'worker');
  const w2 = await mk('سعاد محمود', 'souad@demo.com', 'worker');
  const w3 = await mk('نجلاء فتحي', 'naglaa@demo.com', 'worker');
  const id = async (t) => (await call('GET', '/profile', null, t))._id;
  const [oId, w1Id, w2Id, w3Id] = [await id(owner), await id(w1), await id(w2), await id(w3)];
  // مقدمو الخدمة المعتمدون: مستندات أساسية معتمدة ورصيد محفظة (الباقي يرفعه المستخدم ويعتمده الأدمن)
  const approved = (types) => types.map((type) => ({ type, years: type === 'trade_license' ? 6 : null, status: 'approved' }));
  const BASE = ['national_id', 'police_clearance'];
  await User.updateOne({ email: 'hoda@demo.com' }, { walletBalance: 400, documents: approved([...BASE, 'experience_certificate', 'trade_license', 'nursing_license']), categories: ['cleaning', 'babysitting', 'plumbing', 'care'] });
  await User.updateOne({ email: 'souad@demo.com' }, { walletBalance: 250, documents: approved(BASE) });
  await User.updateOne({ email: 'naglaa@demo.com' }, { walletBalance: 120, documents: approved(BASE) });
  const in3 = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) + 'T18:00:00.000Z';
  const tm = new Date(Date.now() + 86400000).toISOString();
  const J = (t, o) => call('POST', '/jobs', o, t).then((r) => { if (!r.job) throw new Error(o.title + ': ' + JSON.stringify(r)); return r.job._id; });
  const bid = async (jobId, token, labour, materials = 0) => (await call('POST', `/jobs/${jobId}/offers`, { materials, labour, note: 'عرض سعر' }, token)).offer._id;
  const settle = async (jobId, wTok, oTok, labour, materials = 0) => { const o = await bid(jobId, wTok, labour, materials); await call('POST', `/jobs/${jobId}/offers/${o}/accept`, {}, oTok); };
  const j1 = await J(owner, { title: 'تنظيف شقة ٣ غرف', description: 'تنظيف شامل مرتين أسبوعيا، المطبخ والحمامات.', hours: 5, salary: 350, location: { lat: 30.0626, lng: 31.2497 } });
  const j2 = await J(owner2, { category: 'babysitting', details: { childrenCount: 2, youngestAgeMonths: 84 }, startsAt: in3, title: 'رعاية طفلين بعد المدرسة', description: 'من الثالثة إلى السابعة مساء، ٣ أيام في الأسبوع.', hours: 4, salary: 280, location: { lat: 30.0131, lng: 31.2089 } });
  const j3 = await J(owner2, { category: 'cooking', details: { cookLevel: 'home_cook', peopleCount: 5, mealType: 'lunch' }, title: 'طبخ غداء لعائلة صغيرة', hours: 6, salary: 400, location: { lat: 30.0459, lng: 31.3300 } });
  await J(owner, { title: 'كي ملابس وترتيب خزائن', hours: 3, salary: 200, location: { lat: 30.0561, lng: 31.3300 } });
  await J(owner2, { title: 'تنظيف فيلا بعد الحفل', hours: 8, salary: 600, location: { lat: 31.2001, lng: 29.9187 } }); // الإسكندرية
  await J(owner, { category: 'plumbing', details: { issueType: 'leak', urgency: 'urgent' }, title: 'تسريب مياه تحت حوض المطبخ', salary: 250, location: { lat: 30.0626, lng: 31.2497 } });
  await J(owner2, { category: 'events', details: { eventType: 'family', guestCount: 80, staffNeeded: 4 }, title: 'حفل خطوبة في المنزل', startsAt: in3, salary: 3000, location: { lat: 30.0131, lng: 31.2089 } });
  await J(owner, { category: 'care', details: { careType: 'elderly_care', shift: 'night', patientAge: 78, patientCondition: 'سكري وصعوبة في الحركة' }, title: 'رعاية مسنة ليلا', startsAt: in3, salary: 450, location: { lat: 30.0626, lng: 31.2497 } });
  await J(owner2, { category: 'drivers', title: 'سائق خاص للمدرسة والعمل', startsAt: in3, salary: 350, details: { vehicleBy: 'driver_car' }, location: { lat: 30.0459, lng: 31.3300 } });
  // إكرام: طلبات من قائمة الأسعار الثابتة (بنود وأسعار)، وكشف حساب لكل طلب
  const I = (t, o) => call('POST', '/ikram/orders', o, t).then((r) => { if (!r.job) throw new Error(o.title + ': ' + JSON.stringify(r)); return r.job._id; });
  const ik1 = await I(owner, { service: 'ikram_ghusl_kafan', title: 'تغسيل وتكفين لسيدة', startsAt: tm, details: { deceasedGender: 'female', ghusl: true, kafan: true, place: 'hospital' }, location: { lat: 30.0626, lng: 31.2497 }, items: [{ code: 'ghusl_full_women', qty: 1 }, { code: 'kafan_premium', qty: 1 }, { code: 'ghusl_supplies', qty: 1 }] });
  const ik2 = await I(owner2, { service: 'ikram_hearse', title: 'سيارة نقل من المستشفى إلى المقبرة', startsAt: tm, details: { pickupFrom: 'hospital', destination: 'cemetery', withAttendants: true }, location: { lat: 30.0131, lng: 31.2089 }, items: [{ code: 'hearse_city', qty: 1 }, { code: 'hearse_extra_km', qty: 15 }, { code: 'hearse_supervisor', qty: 1 }] });
  await I(owner2, { service: 'ikram_azaa', title: 'عزاء ثلاثة أيام', startsAt: in3, details: { azaaFor: 'both', venueType: 'hall', days: 3, attendeesExpected: 300, reciter: true }, location: { lat: 30.0459, lng: 31.3300 }, items: [{ code: 'azaa_hall_100', qty: 3 }, { code: 'azaa_hospitality', qty: 300 }, { code: 'azaa_reciter', qty: 3 }] });
  // مزودو إكرام: واحد معتمد وواحد ينتظر الاعتماد
  const sheikh = await mk('الشيخ محمود عبد الرحمن', 'mahmoud@demo.com', 'worker');
  const salah = await mk('صلاح الدين أحمد', 'salah@demo.com', 'worker');
  await call('POST', '/ikram/register', { note: 'خبرة ١٢ سنة في التغسيل والتكفين وتجهيز الجنائز.' }, sheikh);
  await call('POST', '/ikram/register', { note: 'سائق سيارة نقل موتى، خبرة ٨ سنوات.' }, salah);
  await User.updateOne({ email: 'mahmoud@demo.com' }, { ikramProvider: 'approved', verified: true, walletBalance: 300, documents: approved(BASE) });
  const mahmoudId = String((await User.findOne({ email: 'mahmoud@demo.com' }))._id);
  await call('POST', `/ikram/orders/${ik1}/assign`, { workerId: mahmoudId }, owner); // كشف الحساب يظهر اسم المزود
  await call('POST', `/jobs/${ik2}/apply`, { message: 'متاح بسيارة مجهزة داخل القاهرة وخارجها.' }, sheikh); // ليظهر زر الإسناد لصاحب الطلب
  // نجلاء: طلبت ترخيصا ينتظر المراجعة. سلمى: مسجلة جديدة بلا مستندات (ترى بوابة التسجيل فقط)
  const nw = await mk('سلمى عادل', 'salma@demo.com', 'worker');
  const fs = require('fs'); const img = 'data:image/jpeg;base64,' + fs.readFileSync(__dirname + '/sample-doc.jpg').toString('base64');
  await call('POST', '/documents', { type: 'national_id', imageData: img }, nw);
  await call('POST', '/documents', { type: 'police_clearance', imageData: img }, nw);
  await call('POST', '/documents', { type: 'trade_license', years: 4, imageData: img }, w3);
  // الأدمن (لا يُنشأ من التسجيل أبدا)
  await mk('إدارة المخدم', 'admin@demo.com', 'owner');
  await User.updateOne({ email: 'admin@demo.com' }, { role: 'admin' });
  const adminTok = (await call('POST', '/login', { email: 'admin@demo.com', password: 'demo12345' })).token;
  await call('PUT', `/admin/users/${w1Id}/wallet`, { amount: 400, note: 'تحويل فودافون كاش' }, adminTok);
  await User.updateOne({ email: 'hoda@demo.com' }, { walletBalance: 400 }); // الرصيد الظاهر بعد الشحن والعمولات في العرض
  await call('POST', `/jobs/${j1}/apply`, { message: 'عندي خبرة ٦ سنوات في التنظيف الشامل وأقدر أبدأ من الأسبوع القادم.' }, w1);
  await call('POST', `/jobs/${j1}/apply`, { message: 'متاحة يوميا، ومعي مراجع من أسرتين.' }, w2);
  const n1 = await bid(j1, w1, 300, 50);
  await call('POST', `/jobs/${j1}/offers`, { workerId: w1Id, materials: 50, labour: 220, note: 'ممكن 220 للمصنعية؟' }, owner);
  await call('POST', `/jobs/${j1}/offers`, { materials: 50, labour: 260, note: 'آخر سعر عندي، وأوفر المنظفات' }, w1);
  await call('POST', `/jobs/${j2}/apply`, { message: 'أحب الأطفال ولدي خبرة في الرعاية.' }, w1);
  await settle(j2, w1, owner2, 200, 80);
  await call('POST', `/jobs/${j3}/apply`, {}, w3);
  await settle(j3, w3, owner2, 350, 50);
  await call('POST', `/jobs/${j3}/complete`, {}, owner2);
  await call('POST', `/jobs/${j3}/rate`, { score: 5, comment: 'نظيفة وملتزمة' }, owner2);
  await call('POST', '/messages', { jobId: j1, receiverId: w1Id, content: 'مرحبا هدى، هل تقدرين تبدئين السبت؟' }, owner);
  await call('POST', '/messages', { jobId: j1, receiverId: oId, content: 'أهلا أستاذة منى، نعم السبت مناسب إن شاء الله.' }, w1);
  await call('POST', '/messages', { jobId: j1, receiverId: w1Id, content: 'ممتاز، أرسل لك العنوان بعد الاتفاق.' }, owner);
  await call('POST', `/jobs/${j2}/dispute`, { reason: 'تأخرت ساعة ونصف ولم تُنهِ المطلوب' }, owner2);
  await call('POST', '/reports', { jobId: j2, reportedUserId: w1Id, reason: 'no_show', text: 'تأخرت ساعة ونصف دون إبلاغ' }, owner2);
  await Job.updateOne({ _id: ik1 }, { createdAt: new Date(Date.now() - 4 * 3600 * 1000) }); // طلب إكرام بلا رد منذ 4 ساعات يظهر في المشاكل
  // شريك إكرام: بائع كفن وخشب معتمد، وبند الكفن يُسند إليه (العميل يرى نفس السعر)
  const nour = await mk('مؤسسة النور للكفن', 'nour@demo.com', 'worker');
  await call('POST', '/ikram/partners/register', { company: 'مؤسسة النور للكفن', note: 'كفن وخشب ومستلزمات التغسيل' }, nour);
  await User.updateOne({ email: 'nour@demo.com' }, { partnerStatus: 'approved' });
  const nourId = String((await User.findOne({ email: 'nour@demo.com' }))._id);
  await call('PUT', '/admin/ikram-items/kafan_premium', { partnerId: nourId }, adminTok);
  await I(owner, { service: 'ikram_ghusl_kafan', title: 'تغسيل وتكفين (الكفن من شريك)', startsAt: tm, details: { deceasedGender: 'male', ghusl: true, kafan: true, place: 'mosque' }, location: { lat: 30.0626, lng: 31.2497 }, items: [{ code: 'ghusl_full_men', qty: 1 }, { code: 'kafan_premium', qty: 1 }] });
  // تقييمات للعرض: نجوم ونصوص حقيقية في أكثر من صنعة لأكثر من عاملة
  const Rating = mongoose.model('Rating');
  const idOf = async (email) => String((await User.findOne({ email }))._id);
  const monaId = await idOf('mona@demo.com'); const tarekId = await idOf('tarek@demo.com');
  const hodaId = await idOf('hoda@demo.com'); const souadId = await idOf('souad@demo.com');
  const seedR = (raterId, rateeId, score, comment, category, daysAgo) => Rating.create({ jobId: 'demo-' + Math.random().toString(36).slice(2, 10), raterId, rateeId, score, comment, category, createdAt: new Date(Date.now() - daysAgo * 86400000) });
  await seedR(monaId, hodaId, 5, 'تنظيف ممتاز ومواعيد دقيقة، والبيت كان زي الفندق.', 'cleaning', 12);
  await seedR(tarekId, hodaId, 5, 'أمانة في الشغل ومحترمة، وهطلبها تاني.', 'cleaning', 3);
  await seedR(monaId, hodaId, 4, 'طبخ بيتي حلو، بس تأخرت ربع ساعة.', 'cooking', 8);
  await seedR(monaId, souadId, 4, 'تنظيف جيد، محتاجة تركز أكتر في المطبخ.', 'cleaning', 6);
  await seedR(tarekId, souadId, 5, 'رعاية هادية ومنظمة مع الأطفال.', 'babysitting', 2);
  // محلات المواد: محل معتمد بمواده وطلب من عميل، ومحل ثان بانتظار الاعتماد
  const shopTok = await mk('محل النور للمواد', 'shop@demo.com', 'worker');
  await call('POST', '/shops/register', { company: 'محل النور للمواد', note: 'أسمنت ورمل وحديد' }, shopTok);
  const shopId = String((await User.findOne({ email: 'shop@demo.com' }))._id);
  await call('PUT', `/admin/users/${shopId}/shop`, { status: 'approved' }, adminTok);
  const mat1 = (await call('POST', '/shops/materials', { nameAr: 'أسمنت بورتلاندي', price: 320, unitLabel: 'شيكارة 50 كجم' }, shopTok)).material;
  await call('POST', '/shops/materials', { nameAr: 'رمل مغسول', price: 450, unitLabel: 'متر مكعب' }, shopTok);
  await call('POST', '/shops/materials', { nameAr: 'حديد تسليح 12 مم', price: 39000, unitLabel: 'طن' }, shopTok);
  await call('POST', '/material-orders', { materialId: mat1._id, qty: 4, note: 'التسليم بعد العصر' }, owner);
  const shop2 = await mk('محل الأمانة', 'amana@demo.com', 'worker');
  await call('POST', '/shops/register', { company: 'محل الأمانة لمواد البناء', note: 'طوب وبلوك وأسمنت أبيض' }, shop2);
  // تقييمات إضافية لسعاد لتظهر رتبة «جولد» (10 تقييمات بمتوسط 4.7)
  const moreSouad = [5, 5, 5, 4, 5, 5, 4, 5];
  for (let i = 0; i < moreSouad.length; i++) await seedR(i % 2 ? tarekId : monaId, souadId, moreSouad[i], ['شغل نظيف ومحترم.', 'مواعيد مظبوطة وترتيب جميل.', 'أمانة وسرعة في الشغل.'][i % 3], i % 2 ? 'babysitting' : 'cleaning', 5 + i);
  // نجلاء: 25 تقييما بمتوسط 4.92 لتظهر رتبة «كاس»
  const naglaaId = await idOf('naglaa@demo.com');
  for (let i = 0; i < 25; i++) await seedR(i % 2 ? monaId : tarekId, naglaaId, i < 23 ? 5 : 4, ['طبخ بيتي على مستوى عالي.', 'نضافة والتزام، وطبخ يجنن.', 'محترمة ومبتسمة وشغلها مظبوط.'][i % 3], 'cooking', 30 + i);
  // مناطق الحسابات والطلبات: نفس المنطقة، نفس المحافظة، وخارجها
  const areas = await call('GET', '/areas');
  const govOf = (areaId) => { const g = areas.find((x) => x.areas.some((a) => a.id === areaId)); return g ? g.govId : null; };
  const setArea = async (email, areaId) => User.updateOne({ email }, { areaId, governorateId: govOf(areaId) });
  await setArea('mona@demo.com', 'nasr_city'); await setArea('tarek@demo.com', 'nasr_city');
  await setArea('hoda@demo.com', 'nasr_city'); await setArea('souad@demo.com', 'maadi');
  await setArea('naglaa@demo.com', 'smooha');
  await Job.updateMany({ _id: { $in: [j1, j2, j3] } }, { areaId: 'nasr_city', governorateId: 'cairo' });
  // اعتراض على تقييم: يظهر في تبويب الاعتراضات عند الأدمن
  const hodaDocs = await Rating.find({ rateeId: hodaId }).sort({ _id: 1 }).limit(1);
  if (hodaDocs.length) await Rating.updateOne({ _id: hodaDocs[0]._id }, { $set: { flagged: true, flagReason: 'التأخير كان بسبب الطريق والعميلة نفسها طلبت تأجيل ساعة، وتم الاتفاق.', flaggedBy: hodaId, flaggedAt: new Date() } });
  // صور الحساب للعرض
  await User.updateOne({ email: 'hoda@demo.com' }, { photo: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCACgAKADASIAAhEBAxEB/8QAGgABAAMBAQEAAAAAAAAAAAAABAADBQIBBv/EAB4QAAIDAQEBAQEBAAAAAAAAAAADAQIxYRETEkEh/8QAGQEBAQEBAQEAAAAAAAAAAAAAAQACAwUG/8QAGBEBAQEBAQAAAAAAAAAAAAAAAAERAhL/2gAMAwEAAhEDEQA/APiiEIew+IQhCEkISImS2ivSKqImTqFzImieFtUkZBISe/AbCDqE8A+QPgeSk0Pjw5lBasZ0rmDmYmDQskqsngjBCFtleFUxMEEIQhBCEISQhCEkPa1/RKV/UilKIyOVqErSdqUJWoG5FVEltU8EUSXUSDUgtUnXx4Nqk6hPCawD48OZSaPx4cykljMsnhVZJp2SU3STOMu6QzFaat1aGYrRZsZdq/k8FsVoW1fzIsWPCEIQQkR7JC1NPSMWJWMUs4TQYlYNyOlKFKURSxalA6SOVqL6JLVqEUSDcg9U8O4QLqnhZCOE1gHwOJTw0vhwrsngLGZZJRdRqXSHYrRZsZTFaFYrTVYrQjV6LFjKYsG1emq1eg200XOxmzHkkLW08KhYSseyLTQMqPZHIqRhKaDU0DpqOTUy6cxelYxSypNBqaA6yO1KFLURKxilA6SKqJLIQKWkthINyASgrsk05SVXSSxlMUFYrTWYrQbV6LFjKavQbV6ajaaCdTRjnYy3U0E2mmm6ugXV0Y5WMx1NCTHkyaDq6BZHkmo512mByIBIHoA8mogemASB6IB15MTUcmoRED0QZdeSk0HJoFRA9EA68r1K9EVTwiajFriYB0kDsngdivPTUYuIgG6ulFYy20AupppujQDo0Y51muroF1dNJ0aAdGmo5VnOjQDo00XRoB39GOVZzo0C6DQd/QDhjlUQPQZ6ZHIkly0UD0GciR6ZB15aKJHokzU2HJsZdeWkiR6JMxNxybg68tRNhi2REGWpvgirug6SmMZEwDdbSWd0OxvvpRWqHToB06KbcC6+jHOiunQDp0W62gXW01HKhu/oB39GunQDp0Y5UJ39AOGunQLpGOVcKnyRyLGfWfJFpsIjTTYcmxmJuNTcy6c1qJuNTcy03GKZ0HWVqpYMU0yVNFLaDpK1VuLYcZlHdLIeDcp8uKruCy8rs7pLVrG6DazSMaFY3RYtcNvoJ19LWs3/AEG2+jHO1Q62gXW0Q6+gm30Y5WjOtoFk+yJdbQkz7Mmo51C1N/CokT5JCNJNxiWGUlnRimA3K1VMFqaZSmilNB0laq29EUcZa2l9HA3K06u6WQ7pm1d07h3SxrT/ALdK7O6E+3TiXdDFpF3B2N3/AEqs4ou0WbXTG6EazSMboVjdFi1y1mg2307YwG1m/wCi52q239KiTPskFhCEIQe0t+ZFKYEPa2/JGVqKaJW3plLaJW4G5WpR3S6jumZR3S2rug1K06u6dQ7pnVd06+3SxrT/ALdOZd0F9unMu6WLSrO6U3d0PZ3Sqzukzq27d/0MxunF3BmN0WbXTGaFtb9SS1v0eCxahCEIIQhCSEIQkkTMFtG+FRCJdHdLauM+JmDqGTBYZWjDzqHdM+HHv3DDp/26cy8F9zyXFi0uziqzuhpZMnMzMjg1bZvpVMzJCEEIQhBCEISf/9k=' });
  await User.updateOne({ email: 'souad@demo.com' }, { photo: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCACgAKADASIAAhEBAxEB/8QAGAABAQEBAQAAAAAAAAAAAAAABAMAAgH/xAAdEAADAQADAQEBAAAAAAAAAAAAAgMBERMxIUFh/8QAGAEAAwEBAAAAAAAAAAAAAAAAAAECAwb/xAAWEQEBAQAAAAAAAAAAAAAAAAAAARH/2gAMAwEAAhEDEQA/AKGMY4t1bGMYAxjZnJRZgE8zdOsTdLLM7WY8LUMme9QnJfD3qHhaL1HnWL6jzq+Bg0PU0543BezOGmLD0cxTZk9zgRsYxgDGMYAxjGAMeqvJlXkvNByE8SZZJnSTLJMqQtcLMosyqzKLMqROoZI6yQnJHuS+DwaL1HOyGdXw82QYNC2ZNpjdmTaYsPQWmReY5pkXmThyg6vB4IdCDLwThvDGMI2NmcmKTUA7mgiaHM1ETQuRLqaF0maaCEQuRLlJlVmUSZVZlyJ1LJnWSELM6yY8LReo52YzrOdmGDQWmSaY5pknmLDlAeZB0Hugd0IsVAHQO6DnQPRSLFQLc4MUdSZCmzOdETUimfRMsHCXmomakpqJkppIiqzQTNCc1EzU0kTXc0LIhpqIRC5E64WZ3kyyTKZMqQhes4aY3Zk2mGDQWQi6DnQO6k2HKC6BqJ6Oovoai+kWKgNF9DUX0bRQ1F9M7FwGi+h9zjRdM9DPn0zqo6lgqWBpCpDhEywXLA0hUsNIkmWCpYHlgqeGkQvNRM1IywVLDSJUmhZZmmolE5NJEjbMi6D3TgNRfQsEBooaijaZ6FpnpnVQOmehaZ6MpnoWmGdVA6Z6EpnoymehafpnVwOmehaYLp+hafpnVRpCpBJCpaEBkhUtBy0XLTSJMloqYOWipaaRBktFS0FNhM2NIk6eiUfgBNyy0NJUku/Iam+m2hF3C0SJ030LTfS1GDUYzqohT9C00RTfQtN9M6qDU30LT9E030JTfTOrg1P0LT9E030LQzqo5TfomWhM+aImwoZ09EyYFNhM2NIinTYTNgM2Ezc0lTYdNhCOBm5ZHLlThyUKZQEtDvKf0qUsK2hNqEez+nDUDRjt3Duxmci7k2nI4o3oajelHcNRvSLVRKjBqb6Vo3oajemdq4hTfQz79LUb0Pv3TOqjFJsTNm8CM2bCJuBm4iblypPm4hHATcujlypPShVaAUoVWhcqcOWh1lP6Dyh1lB6WFdn9OdoH7DnaBoxVqEnoTahJqC05HTuHdzO5B3ItVHLuHox07h3ci1UcOxM27yYhTGMYA9VuC83DnqtwOEcjlkoBShZKFSlhy0KLQEtCi0KlThuUPcr8B5U6yg9GFdvw82gbsOdqGjF9oTahLaE2oLTx21CLuctQi9CdOR67kGbk2tyeEmxjGEbGMYAxjGANm8FFoTMAIWh2tAmbuHWPuD0sMyvw97AmUPe0elhXYedvwN2nnYGjF9ocNQjr6c86LTxTaE93kxhGxjGAMYxgD//Z' });
  console.log(`DEMO READY on ${PORT} | owner mona@demo.com / worker hoda@demo.com / admin admin@demo.com / ikram mahmoud@demo.com / partner nour@demo.com / shop shop@demo.com / password demo12345`);
  console.log(JSON.stringify({ j1, j2, j3 }));
  process.on('SIGTERM', async () => { server.close(); await mongoose.disconnect(); if (mongod) await mongod.stop(); process.exit(0); });
})().catch((e) => { console.error(e); process.exit(1); });
