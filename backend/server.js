// server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const { DEFAULT_MARKET, getMarket, publicMarkets } = require('./config/markets');
const { CATEGORY_SEEDS, PRICE_BASES, DEFAULT_CATEGORY, validateDetails, validateDefinition } = require('./config/categories');
const { IKRAM_ITEMS, SEED_V2_OLD } = require('./config/ikramItems');
const ADMIN_CFG = require('./config/admin');
const { createRouter: createWhatsAppOtpRouter, normalizePhone, WhatsAppOtpCode } = require('./routes/whatsappOtp');
 
const app = express();
 
// إعدادات Middleware للأمان والتعامل مع البيانات
const jsonSmall = express.json({ limit: '100kb' });
const jsonDocs = express.json({ limit: '1mb' }); // صور المستندات
app.use((req, res, next) => (req.path === '/documents' ? next() : jsonSmall(req, res, next)));
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
 
// مفتاح التوقيع إجباري، بلا قيمة بديلة. الخادم لا يعمل بدونه.
const secretKey = process.env.SECRET_KEY;
if (!secretKey || secretKey.length < 32) {
  throw new Error('SECRET_KEY مطلوب في ملف .env (32 حرفا على الأقل). راجع .env.example');
}
const saltRounds = 10;

// تحديد عدد الطلبات: عام، وأشد على الدخول والتسجيل
app.set('trust proxy', 1);
const generalLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: Number(process.env.GENERAL_RATE_LIMIT) || 300, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT) || 10, standardHeaders: true, legacyHeaders: false,
  message: { message: 'محاولات كثيرة، حاول لاحقا' },
});
app.use(generalLimiter);

// رسالة خطأ عامة للعميل، والتفاصيل في سجل الخادم فقط
const fail = (res, status, msg, error) => {
  if (error) console.error(msg, error);
  return res.status(status).json({ message: msg });
};

// Firebase اختياري: من مسار ملف أو من متغير بيئة. بدونه لا إشعارات لكن الخادم يعمل.
let fcm = null;
try {
  let sa = null;
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  else if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) sa = JSON.parse(fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8'));
  if (sa) {
    const { initializeApp, cert } = require('firebase-admin/app');
    const { getMessaging } = require('firebase-admin/messaging');
    initializeApp({ credential: cert(sa) });
    fcm = getMessaging();
  } else {
    console.warn('Firebase غير مضبوط: الإشعارات معطلة');
  }
} catch (e) {
  console.error('تعذر إعداد Firebase، الإشعارات معطلة:', e.message);
}
 
// تعريف نماذج البيانات
 
// مستند اعتماد: ترخيص أو شهادة، يرفعه مقدم الخدمة ويوافق عليه الأدمن
const DocSchema = new mongoose.Schema({
 type: String, title: { type: String, default: '' }, years: { type: Number, default: null },
 imageData: { type: String, select: false },
 status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
 adminNote: { type: String, default: '' }, createdAt: { type: Date, default: Date.now },
});
// نموذج المستخدم
const UserSchema = new mongoose.Schema({
 name: String,
 email: { type: String, unique: true, lowercase: true, trim: true },
 phone: { type: String, trim: true, index: { unique: true, sparse: true } }, // رقم واتساب للدخول بالرمز (اختياري)
 password: { type: String, select: false },
 role: { type: String, enum: ['admin', 'worker', 'owner'], default: 'worker' },
 fcmToken: String,
 country: { type: String, default: DEFAULT_MARKET },
 suspended: { type: Boolean, default: false },            // يوقفه الأدمن
 verified: { type: Boolean, default: false },             // علم التحقق (لا يُشترط الآن، مفتاح للمستقبل)
 licenses: { type: [String], default: [] },               // رخص يذكرها مقدم الخدمة (تُفحص لاحقا عند التفعيل)
 categories: { type: [String], default: [] },             // الفئات التي يخدمها مقدم الخدمة
 ikramProvider: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' }, // تسجيل مقدمي إكرام
 ikramNote: { type: String, default: '' },
 // شريك إكرام (مغسلة، بائع كفن وخشب، قاعة عزاء، خدمات دفن): بند أو أكثر يُسند إليه
 partnerStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
 shopStatus: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },  // محل مواد
 areaId: { type: String, default: null, index: true }, governorateId: { type: String, default: null },  // منطقة العامل/العميل للترتيب
 photo: { type: String, default: '' },  // صورة الحساب (data:image/...base64) — بديلها الحرف الأول
 shopName: { type: String, default: '' }, shopNote: { type: String, default: '' },
 partnerCompany: { type: String, default: '' },
 partnerNote: { type: String, default: '' },
 walletBalance: { type: Number, default: 0 },            // محفظة مقدم الخدمة: تُخصم منها العمولة، والسالب يمنع قبول أعمال جديدة
 documents: { type: [DocSchema], default: [] },        // مستندات الاعتماد (يراجعها الأدمن)
});
const User = mongoose.model('User', UserSchema);
 
// نموذج الرسالة (مرتبطة بوظيفة)
const MessageSchema = new mongoose.Schema({
 senderId: String,
 receiverId: String,
 jobId: String,
 content: String,
 isRead: { type: Boolean, default: false },
 timestamp: { type: Date, default: Date.now },
});
MessageSchema.index({ jobId: 1, timestamp: 1 });
const Message = mongoose.model('Message', MessageSchema);

// نموذج الوظيفة: الحالة open / assigned / completed / cancelled
const JobSchema = new mongoose.Schema({
 title: String,
 description: { type: String, default: '' },
 category: { type: String, default: DEFAULT_CATEGORY, index: true },
 details: { type: mongoose.Schema.Types.Mixed, default: {} },
 priceBasis: { type: String, default: 'hour' },
 priceOutOfRange: { type: Boolean, default: false },
 agreedPrice: { type: Number, default: null },        // السعر المتفق عليه (مواد + أجر) وأساس العمولة
 agreedMaterials: { type: Number, default: null },
 agreedLabour: { type: Number, default: null },
 commissionPercent: { type: Number, default: null },  // نسبة العمولة وقت الاتفاق (null = لم تُحدد بعد)
 commissionBaseKind: { type: String, default: 'labour' },  // الأساس: المصنعية فقط (labour) أو الإجمالي (total)
 commissionBaseAmount: { type: Number, default: null },  // المبلغ الذي حُسبت عليه العمولة
 commissionAmount: { type: Number, default: null },
 commissionCharged: { type: Boolean, default: false },
 // طلب إكرام: بنود من قائمة أسعار ثابتة. لا تفاوض ولا عمولة على سعر متفق عليه.
 items: { type: [new mongoose.Schema({ code: String, nameAr: String, unitLabel: String, price: Number, fee: Number, qty: Number, total: Number, ownerType: String, partnerId: String, partnerName: String, cost: Number, earning: Number, partnerShare: Number }, { _id: false })], default: undefined },
 itemsSubtotal: { type: Number, default: null },
 invoiceNo: { type: String, default: null },
 invoiceIssuedAt: Date,
 platformEarning: { type: Number, default: null },
 partnerTotal: { type: Number, default: null },   // ما تكسبه المنصة من الطلب حسب وضع الكسب وقت الإنشاء
 earningMode: { type: String, default: null },       // percent أو per_item
 workerDoneAt: Date,                                 // مقدم الخدمة يعلن انتهاءه (لا يخصم شيئا)
 disputed: { type: Boolean, default: false },       // نزاع: لا خصم عمولة حتى يحسمه الأدمن
 disputeReason: { type: String, default: '' },
 disputedBy: String,
 section: { type: String, default: 'services', index: true },
 startsAt: Date,
 hours: Number,
 salary: Number,
 country: { type: String, default: DEFAULT_MARKET },
 currency: { type: String, default: () => getMarket(DEFAULT_MARKET).currency },
 ownerId: String,
 status: { type: String, enum: ['open', 'assigned', 'completed', 'cancelled'], default: 'open', index: true },
 assignedWorkerId: String,
 assignedAt: Date,
 completedAt: Date,
 location: { lat: Number, lng: Number },
 areaId: { type: String, default: null, index: true }, governorateId: { type: String, default: null },
 createdAt: { type: Date, default: Date.now },
});
const Job = mongoose.model('Job', JobSchema);

// التقديم على وظيفة: تقديم واحد لكل عاملة
const ApplicationSchema = new mongoose.Schema({
 jobId: { type: String, index: true },
 workerId: String,
 message: { type: String, default: '' },
 status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
 createdAt: { type: Date, default: Date.now },
});
ApplicationSchema.index({ jobId: 1, workerId: 1 }, { unique: true });
const Application = mongoose.model('Application', ApplicationSchema);

// عرض سعر في تفاوض (وظيفة + مقدم خدمة): مواد وأجر منفصلان. الأحدث المفتوح هو الساري.
const OfferSchema = new mongoose.Schema({
 jobId: { type: String, index: true }, workerId: String, authorId: String, authorRole: { type: String, enum: ['owner', 'worker'] },
 materials: Number, labour: Number, total: Number, note: { type: String, default: '' },
 status: { type: String, enum: ['open', 'accepted', 'declined', 'superseded'], default: 'open' },
 createdAt: { type: Date, default: Date.now },
});
const Offer = mongoose.model('Offer', OfferSchema);
// إعدادات المنصة التي يغيرها الأدمن (مثل نسبة العمولة)
const WalletTx = mongoose.model('WalletTx', new mongoose.Schema({
 userId: { type: String, index: true }, type: { type: String, enum: ['topup', 'commission', 'adjustment'] }, amount: Number, balanceAfter: Number,
 jobId: String, note: { type: String, default: '' }, byAdminId: String, createdAt: { type: Date, default: Date.now },
}));
const walletMove = async (userId, amount, extra) => {
  const u = await User.findByIdAndUpdate(userId, { $inc: { walletBalance: amount } }, { new: true, select: 'walletBalance' });
  await WalletTx.create({ userId: String(userId), amount, balanceAfter: u.walletBalance, ...extra });
  return u.walletBalance;
};
const Setting = mongoose.model('Setting', new mongoose.Schema({ key: { type: String, unique: true }, value: mongoose.Schema.Types.Mixed }));
const SETTING_DEFAULTS = { commissionPercent: ADMIN_CFG.defaultCommissionPercent, commissionBase: 'labour', firstJobsCount: 0, firstJobsPercent: 0, ikramEarningMode: 'percent', ikramEarningPercent: 10, shopCommissionPercent: 10, shopSettlementMode: 'accrued', tierBronzeAvg: 4.0, tierBronzeCount: 3, tierGoldAvg: 4.5, tierGoldCount: 10, tierCupAvg: 4.8, tierCupCount: 25 };
const getSetting = async (key, dflt = SETTING_DEFAULTS[key] ?? null) => { const r = await Setting.findOne({ key }); return r ? r.value : dflt; };
// رتبة الحرفي من تقييماته المجمعة: برونز / جولد / كاس. الحدود إعدادات يغيرها الأدمن.
const TIER_LABEL = { bronze: 'حرفي ماهر', gold: 'شاطر جداً', cup: 'هايل' };
const tierOf = async (avg, count) => {
  if (!count || avg == null) return null;
  const cupAvg = await getSetting('tierCupAvg'); const cupN = await getSetting('tierCupCount');
  const goldAvg = await getSetting('tierGoldAvg'); const goldN = await getSetting('tierGoldCount');
  const bronzeAvg = await getSetting('tierBronzeAvg'); const bronzeN = await getSetting('tierBronzeCount');
  if (avg >= cupAvg && count >= cupN) return { tier: 'cup', label: TIER_LABEL.cup };
  if (avg >= goldAvg && count >= goldN) return { tier: 'gold', label: TIER_LABEL.gold };
  if (avg >= bronzeAvg && count >= bronzeN) return { tier: 'bronze', label: TIER_LABEL.bronze };
  return null;
};

// خصم العمولة: فقط بعد تأكيد العميل نجاح المهمة، مرة واحدة، ولا خصم لنزاع أو إلغاء
const chargeCommission = async (job) => {
  if (job.status !== 'completed' || job.disputed || job.agreedPrice == null || !job.assignedWorkerId || !(job.commissionAmount > 0)) return false;
  const claimed = await Job.findOneAndUpdate({ _id: job._id, commissionCharged: false }, { $set: { commissionCharged: true } });
  if (!claimed) return false;
  await walletMove(job.assignedWorkerId, -job.commissionAmount, { type: 'commission', jobId: String(job._id), note: `عمولة ${job.commissionPercent}% من ${job.commissionBaseKind === 'total' ? 'إجمالي' : 'مصنعية'} ${job.commissionBaseAmount ?? job.agreedPrice}` });
  return true;
};
// عدد أعمال مقدم الخدمة المتفق عليها (غير الملغاة) ورصيد الإعفاء المتبقي من العمولة الكاملة
const workerJobCount = (id) => Job.countDocuments({ assignedWorkerId: String(id), agreedPrice: { $ne: null }, status: { $in: ['assigned', 'completed'] } });
// المحفظة مسبقة الدفع: الرصيد صفر أو أقل يمنع التقديم والإسناد، إلا ضمن أعمال الإعفاء الأولى (عمولتها صفر أو مخفضة)
const walletGate = async (userId) => {
  const [u, n, free] = await Promise.all([User.findById(userId, 'walletBalance'), workerJobCount(userId), getSetting('firstJobsCount')]);
  const waiverLeft = Math.max(0, free - n);
  return { balance: u ? u.walletBalance : 0, waiverLeft, blocked: !u || (u.walletBalance <= 0 && waiverLeft <= 0) };
};
// العمولة: القيمة الابتدائية من الإعدادات. null حتى يحددها صاحب المنصة.
const commissionOf = (price, pct) => (pct == null || price == null ? null : Math.round(price * pct) / 100);

// ===== إكرام: قائمة أسعار ثابتة (بنود) بدل التفاوض =====
const IkramItemSchema = new mongoose.Schema({
  code: { type: String, unique: true, required: true },
  service: { type: String, index: true },            // معرف فئة إكرام (ikram_ghusl_kafan ...)
  name: { ar: String, en: String },
  unit: { type: String, default: 'case' },           // case | item | person | hour | day | km | session
  unitLabel: { ar: String },
  price: { type: Number, required: true },           // سعر الوحدة للعميل: سعر واحد لا فرق فيه بين الشريك والمنصة
  fee: { type: Number, default: 0 },                 // هامش المنصة على الوحدة من الشريك (وضع per_item)
  ownerType: { type: String, enum: ['platform', 'partner'], default: 'platform' }, // ملك من؟
  partnerId: { type: String, default: null },        // الشريك المورد للبند (عند ownerType=partner)
  cost: { type: Number, default: 0 },                // تكلفة المنصة في بندها: الهامش = السعر - التكلفة
  minQty: { type: Number, default: 1 },
  maxQty: { type: Number, default: 50 },
  note: { type: String, default: '' },
  v2: { type: Boolean, default: false },
  estimate: { type: Boolean, default: false },       // لا مصدر لسعر البند: تقدير
  market: { type: { min: Number, max: Number }, default: null, _id: false }, // نطاق السوق المعتاد (مراجعة ديسمبر 2026)
  enabled: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
});
const IkramItem = mongoose.model('IkramItem', IkramItemSchema);
// يبذر البنود الناقصة فقط (ما عدّله الأدمن لا يُمس)
const seedIkramItems = async () => {
  const have = new Set((await IkramItem.find({}, 'code')).map((i) => i.code));
  const missing = IKRAM_ITEMS.filter((i) => !have.has(i.code));
  if (missing.length) await IkramItem.insertMany(missing);
  // ترحيل مراجعة السوق: البيانات الوصفية دائما، والسعر والاسم والترتيب فقط للبنود التي لم يعدّلها الأدمن
  for (const seed of IKRAM_ITEMS) {
    if (missing.includes(seed)) continue;
    const cur = await IkramItem.findOne({ code: seed.code });
    if (!cur) continue;
    const set = { estimate: seed.estimate, market: seed.market };
    if (SEED_V2_OLD[seed.code] === cur.price && cur.price !== undefined && !cur.v2) Object.assign(set, { price: seed.price, 'name.ar': seed.name.ar, 'name.en': seed.name.en, note: seed.note, order: seed.order, fee: seed.fee, cost: seed.cost, v2: true });
    await IkramItem.updateOne({ _id: cur._id }, { $set: set });
  }
};
// رقم كشف الحساب: متسلسل ومحمي من التكرار
const nextInvoiceNo = async () => {
  const r = await Setting.findOneAndUpdate({ key: 'ikramInvoiceSeq' }, { $inc: { value: 1 } }, { upsert: true, new: true });
  return `IK-${String(1000 + Number(r.value)).padStart(6, '0')}`;
};
// كسب المنصة من طلب إكرام: نسبة من الإجمالي أو هامش ثابت لكل بند (إعداد عند الأدمن)
const ikramEarning = async (lines) => {
  const [mode, pct] = await Promise.all([getSetting('ikramEarningMode'), getSetting('ikramEarningPercent')]);
  const r2 = (x) => Math.round(x * 100) / 100;
  const priced = lines.map((l) => {
    const gross = r2(l.price * l.qty);
    if (l.ownerType === 'partner') {
      const cut = mode === 'per_item' ? r2((l.fee || 0) * l.qty) : r2((gross * pct) / 100);
      const earn = Math.min(cut, gross);
      return { ...l, earning: earn, partnerShare: r2(gross - earn) };
    }
    const margin = r2(Math.max(0, l.price - (l.cost || 0)) * l.qty);
    return { ...l, earning: margin, partnerShare: 0 };
  });
  const subtotal = r2(priced.reduce((a, l) => a + l.total, 0));
  return { mode, percent: pct, subtotal, lines: priced, earning: r2(priced.reduce((a, l) => a + l.earning, 0)), partnerTotal: r2(priced.reduce((a, l) => a + l.partnerShare, 0)) };
};

// الفئات في قاعدة البيانات: يديرها الأدمن، وتُبذر مرة واحدة من config/categories.js
const CategorySchema = new mongoose.Schema({
 id: { type: String, unique: true, required: true },
 enabled: { type: Boolean, default: true },
 section: { type: String, enum: ['services', 'ikram'], default: 'services', index: true },
 order: { type: Number, default: 0 },
 name: { ar: String, en: String },
 priceBasis: String,
 priceHint: { type: mongoose.Schema.Types.Mixed, default: null },
 credentialsRequired: { type: Boolean, default: false },
 requiredDocuments: { type: mongoose.Schema.Types.Mixed, default: [] },
 schedule: { startsAt: String, hours: String },
 fields: { type: mongoose.Schema.Types.Mixed, default: [] },
}, { minimize: false });
const Category = mongoose.model('Category', CategorySchema);
// يبذر الفئات الناقصة فقط (ما عدّله الأدمن أو عطّله لا يُمس)
let seeded = null;
const seedCategories = () => {
  if (!seeded) {
    seeded = Category.bulkWrite(CATEGORY_SEEDS.map((c, i) => ({ updateOne: { filter: { id: c.id }, update: { $setOnInsert: { ...c, order: i } }, upsert: true } }))).catch((e) => { seeded = null; throw e; });
  }
  return seeded;
};
const getCategory = async (id) => { await seedCategories(); const c = await Category.findOne({ id, enabled: true }); return c ? c.toObject() : null; };
// ===================== المحافظات والمناطق =====================
// بيانات تزرع من config/areas.js ويضيف الأدمن عليها. الترتيب: منطقة العميل، ثم محافظته، ثم أي مكان.
const AreaSchema = new mongoose.Schema({
  id: { type: String, unique: true }, govId: { type: String, index: true }, govNameAr: String, nameAr: String,
  lat: Number, lng: Number, enabled: { type: Boolean, default: true }, order: { type: Number, default: 0 },
});
const Area = mongoose.model('Area', AreaSchema);
const seedAreas = async () => {
  const { flatten } = require('./config/areas');
  const have = new Set((await Area.find({}, 'id')).map((a) => a.id));
  const missing = flatten().filter((a) => !have.has(a.id));
  if (missing.length) await Area.insertMany(missing);
};
const areaById = async (id) => { if (typeof id !== 'string' || !id) return null; await seedAreas(); return Area.findOne({ id, enabled: true }); };
// بيانات الثقة عن أصحاب الطلبات من مصادرها الحقيقية: التقييمات من مجموعة Rating، لا أرقام مخترعة
const ownerTrustFor = async (ownerIds) => {
  const ids = [...new Set(ownerIds.filter(Boolean).map(String))];
  const out = {};
  if (!ids.length) return out;
  const [owners, ratingRows, doneRows] = await Promise.all([
    User.find({ _id: { $in: ids } }, 'name verified areaId'),
    Rating.aggregate([{ $match: { rateeId: { $in: ids } } }, { $group: { _id: '$rateeId', n: { $sum: 1 }, avg: { $avg: '$score' } } }]),
    Job.aggregate([{ $match: { ownerId: { $in: ids }, status: 'completed' } }, { $group: { _id: '$ownerId', n: { $sum: 1 } } }]),
  ]);
  const rBy = ratingRows.reduce((m, r) => { m[String(r._id)] = r; return m; }, {});
  const dBy = doneRows.reduce((m, r) => { m[String(r._id)] = r.n; return m; }, {});
  const areaIds = [...new Set(owners.map((o) => o.areaId).filter(Boolean))];
  const areas = areaIds.length ? await Area.find({ id: { $in: areaIds } }, 'id nameAr govNameAr') : [];
  const aBy = areas.reduce((m, a) => { m[a.id] = a; return m; }, {});
  owners.forEach((o) => {
    const r = rBy[String(o._id)]; const a = o.areaId ? aBy[o.areaId] : null;
    out[String(o._id)] = {
      ownerName: o.name || '', ownerVerified: !!o.verified,
      ownerRating: r ? Math.round(r.avg * 10) / 10 : null, ownerRatingCount: r ? r.n : 0,
      ownerCompletedJobs: dBy[String(o._id)] || 0,
      ownerArea: a ? [a.nameAr, a.govNameAr].filter(Boolean).join('، ') : '',
    };
  });
  return out;
};
const publicCategories = async () => { await seedCategories(); return (await Category.find({ enabled: true }).sort({ order: 1 })).map((c) => ({ section: 'services', ...c.toObject() })); };

// المستندات الناقصة لمقدم الخدمة في فئة (لم تُرفع، أو قيد المراجعة، أو مرفوضة، أو سنوات الخبرة أقل من المطلوب)
const credentialGaps = (user, cat) => {
  const { DOC_TYPES } = require('./config/documents');
  return ((cat && cat.requiredDocuments) || []).map((r) => {
    const docs = (user.documents || []).filter((d) => d.type === r.type);
    const ok = docs.find((d) => d.status === 'approved');
    if (ok) return null;
    const any = docs.find((d) => d.status === 'pending') || docs[0];
    return { type: r.type, label: DOC_TYPES[r.type].ar, state: any ? any.status : 'missing' };
  }).filter(Boolean);
};

// بوابة التسجيل: مقدم الخدمة لا يرى الطلبات قبل اعتماد المستندات الأساسية (الرقم القومي والفيش)
const verificationGate = async (req, res, next) => {
  try {
    if (!ADMIN_CFG.policy.enforceCredentials) return next();
    const u = await User.findById(req.userId);
    if (!u || u.role !== 'worker') return next();
    const gaps = credentialGaps(u, { requiredDocuments: require('./config/documents').BASE_DOCUMENTS });
    if (gaps.length) return res.status(403).json({ message: 'أكمل تسجيلك: ارفع مستنداتك وانتظر اعتماد الإدارة لترى الطلبات', code: 'verification_required', missing: gaps });
    const g = await walletGate(u._id);
    if (g.blocked) return res.status(403).json({ message: 'لرؤية الطلبات والتقديم عليها يلزم رصيد في محفظتك. اشحن المحفظة', code: 'wallet_required', balance: g.balance });
    next();
  } catch (e) { fail(res, 500, 'حدث خطأ', e); }
};

// بلاغ على مشكلة في وظيفة (من أحد أطراف الوظيفة) ليراجعه الأدمن
const ReportSchema = new mongoose.Schema({
 jobId: String,
 reporterId: String,
 reportedUserId: String,
 reason: { type: String, enum: ['no_show', 'misconduct', 'payment', 'safety', 'other'], default: 'other' },
 text: { type: String, default: '' },
 status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
 adminNote: { type: String, default: '' },
 createdAt: { type: Date, default: Date.now },
});
const Report = mongoose.model('Report', ReportSchema);

// التقييم: مرة لكل طرف في كل وظيفة
const RatingSchema = new mongoose.Schema({
 jobId: String,
 raterId: String,
 rateeId: { type: String, index: true },
 score: Number,
 comment: { type: String, default: '' },
 tags: { type: [String], default: [] },                // وسوم سريعة يختارها المقيّم (إيجابية 4-5 / سلبية 1-3)
 category: { type: String, default: '', index: true },  // الفئة (الصنعة) التي قُيّم عليها العامل
 flagged: { type: Boolean, default: false, index: true },  // التقييم نهائي ولا يُعدَّل: من يراه غير عادل يبلغ عنه
 flagReason: { type: String, default: '' }, flaggedBy: String, flaggedAt: Date,
 createdAt: { type: Date, default: Date.now },
});
RatingSchema.index({ jobId: 1, raterId: 1 }, { unique: true });
const Rating = mongoose.model('Rating', RatingSchema);

// وسيط التوثيق باستخدام JWT
const authenticate = async (req, res, next) => {
 const token = req.header('Authorization')?.replace('Bearer ', '');
 if (!token) return res.status(401).json({ message: 'يرجى تسجيل الدخول' });
 try {
   const decoded = jwt.verify(token, secretKey, { algorithms: ['HS256'] });
   req.userId = decoded.userId;
   const u = await User.findById(decoded.userId, 'suspended');
   if (!u) return res.status(401).json({ message: 'رمز غير صالح' });
   if (u.suspended) return res.status(403).json({ message: 'تم إيقاف هذا الحساب. تواصل مع الإدارة' });
   next();
 } catch (error) {
   res.status(401).json({ message: 'رمز غير صالح' });
 }
};
 
// إعدادات الأسواق المفعّلة (بيانات عامة بلا أسرار): اللغة والعملة والمدينة الافتراضية
app.get('/config', (req, res) => {
  res.status(200).json({ defaultMarket: DEFAULT_MARKET, markets: publicMarkets() });
});

// ---------- إعادة التعيين بالبريد: الكود جاهز، والمفتاح بيد المالك ----------
// لا يعمل شيء من هذا قبل أن يُضبط EMAIL_RESET_ENABLED=true مع مزوّد بريد حقيقي.
const emailResetOn = () => process.env.EMAIL_RESET_ENABLED === 'true';
const ResetTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, index: true },
  tokenHash: { type: String, index: true },
  expiresAt: Date,
  usedAt: Date,
  createdAt: { type: Date, default: Date.now },
});
const ResetToken = mongoose.model('PasswordResetToken', ResetTokenSchema);
const resetAttempts = new Map(); // حد بسيط في الذاكرة: 5 محاولات في الساعة لكل بريد

async function sendResetEmail(to, link) {
  // Resend: مفتاح واحد وطلب واحد. أي مزوّد آخر يُضاف هنا وحده.
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('no email provider configured');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.RESET_FROM || 'المخدم <noreply@mukhdm.app>',
      to: [to],
      subject: 'إعادة تعيين كلمة المرور - المخدم',
      html: `<div dir="rtl" style="font-family:sans-serif"><p>طلبت إعادة تعيين كلمة المرور.</p><p><a href="${link}">اضغط هنا لتعيين كلمة مرور جديدة</a></p><p>الرابط صالح ساعة واحدة، ولمرة واحدة. إن لم تطلب ذلك، تجاهل هذه الرسالة.</p></div>`,
    }),
  });
  if (!r.ok) throw new Error('email provider rejected the message');
}

app.post('/auth/forgot-password', authLimiter, async (req, res) => {
  if (!emailResetOn()) return res.status(503).json({ code: 'email_reset_disabled', message: 'إرسال رابط إعادة التعيين غير مفعّل بعد.' });
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ message: 'البريد مطلوب' });
  const now = Date.now();
  const hit = resetAttempts.get(email) || { count: 0, reset: now + 3600000 };
  if (hit.reset < now) { hit.count = 0; hit.reset = now + 3600000; }
  hit.count += 1; resetAttempts.set(email, hit);
  if (hit.count > 5) return res.status(429).json({ message: 'محاولات كثيرة. جرّب بعد ساعة.' });
  try {
    const u = await User.findOne({ email });
    // نفس الرد دائما: لا نكشف إن كان البريد مسجلا أم لا
    if (u) {
      const raw = crypto.randomBytes(32).toString('hex');
      await ResetToken.create({ userId: u._id, tokenHash: crypto.createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(now + 3600000) });
      const link = `${process.env.FRONTEND_URL || 'https://elmokhdem-app.github.io'}/?reset=${raw}`;
      await sendResetEmail(email, link);
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    // فشل الإرسال لا يُعلن للمستخدم، لكنه يُسجل
    console.error('reset email failed', e.message);
    res.status(200).json({ ok: true });
  }
});

app.post('/auth/reset-password', authLimiter, async (req, res) => {
  if (!emailResetOn()) return res.status(503).json({ code: 'email_reset_disabled', message: 'إرسال رابط إعادة التعيين غير مفعّل بعد.' });
  const { token, password } = req.body;
  if (!token || !password || String(password).length < 8) return res.status(400).json({ message: 'الرابط غير صالح أو كلمة المرور قصيرة' });
  try {
    const hash = crypto.createHash('sha256').update(String(token)).digest('hex');
    const row = await ResetToken.findOne({ tokenHash: hash, usedAt: null, expiresAt: { $gt: new Date() } });
    if (!row) return res.status(400).json({ message: 'الرابط منته أو مستخدم' });
    const u = await User.findById(row.userId);
    if (!u) return res.status(400).json({ message: 'الرابط غير صالح' });
    u.password = await bcrypt.hash(password, saltRounds);
    await u.save();
    row.usedAt = new Date();
    await row.save();
    res.status(200).json({ ok: true });
  } catch (e) { fail(res, 500, 'حدث خطأ', e); }
});

// تسجيل مستخدم جديد مع تحقق شامل من البيانات
app.post('/register', authLimiter, [
 body('name').notEmpty().withMessage('الاسم مطلوب'),
 body('email').isEmail().normalizeEmail().withMessage('البريد الإلكتروني غير صالح'),
 body('password').isLength({ min: 8 }).withMessage('كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
 body('country').optional().custom((v) => !!getMarket(v)).withMessage('البلد غير مدعوم حاليا'),
 body('role').optional().isIn(['worker', 'owner']).withMessage('نوع الحساب غير صالح'),
 body('phone').optional({ values: 'falsy' }).custom((v) => !!normalizePhone(v)).withMessage('رقم الهاتف غير صحيح'),
], async (req, res) => {
 const errors = validationResult(req);
 if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
 const { name, email, password, role, country, areaId, phone } = req.body;
 try {
   const existingUser = await User.findOne({ email });
   if (existingUser) return res.status(400).json({ message: 'البريد الإلكتروني مُسجل مسبقًا' });
   const phoneE164 = phone ? normalizePhone(phone) : null; // اختياري: رقم واتساب للدخول بالرمز
   if (phoneE164 && (await User.findOne({ phone: phoneE164 }))) return res.status(400).json({ message: 'رقم الهاتف مُسجل مسبقًا' });
   const hashedPassword = await bcrypt.hash(password, saltRounds);
   // الأدمن لا يُنشأ من التسجيل أبدا (استخدم scripts/create-admin.js)
   const safeRole = role === 'owner' ? 'owner' : 'worker';
   let area = null;
   if (areaId) { area = await areaById(String(areaId)); if (!area) return res.status(400).json({ message: 'المنطقة غير صالحة' }); }
   const user = new User({ name, email, password: hashedPassword, role: safeRole, country: country || DEFAULT_MARKET,
     areaId: area ? area.id : null, governorateId: area ? area.govId : null, ...(phoneE164 ? { phone: phoneE164 } : {}) });
   await user.save();
   res.status(201).json({ message: 'تم التسجيل بنجاح' });
 } catch (error) {
   fail(res, 500, 'تعذر إتمام التسجيل', error);
 }
});
 
// تسجيل الدخول وإنشاء التوكن
app.post('/login', authLimiter, async (req, res) => {
 const { email, password } = req.body;
 if (typeof email !== 'string' || typeof password !== 'string') {
   return res.status(400).json({ message: 'بيانات تسجيل الدخول غير صحيحة' });
 }
 try {
   const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
   if (!user || !(await bcrypt.compare(password, user.password))) {
     return res.status(400).json({ message: 'بيانات تسجيل الدخول غير صحيحة' });
   }
   if (user.suspended) return res.status(403).json({ message: 'تم إيقاف هذا الحساب. تواصل مع الإدارة' });
   const token = jwt.sign({ userId: user._id }, secretKey, { expiresIn: '24h', algorithm: 'HS256' });
   res.status(200).json({ token });
 } catch (error) {
   fail(res, 500, 'تعذر تسجيل الدخول', error);
 }
});

// الدخول برمز واتساب: مغلق افتراضيا. لا يعمل قبل ضبط WHATSAPP_OTP_ENABLED مع بيانات الاعتماد.
// راجع WHATSAPP-OTP.md. حتى يُفتح، تسجيل الدخول بالبريد وكلمة المرور كما هو تماما.
app.use('/auth/otp', createWhatsAppOtpRouter({ User, secretKey }));
 
// قائمة المحافظات والمناطق (تُستخدم في التسجيل وفي تعديل الحساب)
app.get('/areas', async (req, res) => {
  await seedAreas();
  const list = await Area.find({ enabled: true }).sort({ govNameAr: 1, order: 1 });
  const groups = {};
  list.forEach((a) => { const g = groups[a.govId] = groups[a.govId] || { govId: a.govId, govNameAr: a.govNameAr, areas: [] }; g.areas.push({ id: a.id, nameAr: a.nameAr }); });
  res.status(200).json(Object.values(groups));
});

// جلب الملف الشخصي للمستخدم
app.get('/profile', authenticate, async (req, res) => {
 try {
   const user = await User.findById(req.userId);
   if (!user) return fail(res, 404, 'المستخدم غير موجود');
   const rs = await Rating.find({ rateeId: String(user._id) }, 'score');
   const rAvg = rs.length ? Math.round((rs.reduce((a, r) => a + r.score, 0) / rs.length) * 10) / 10 : null;
   const tier = await tierOf(rAvg, rs.length);
   res.status(200).json({
     _id: user._id, name: user.name, email: user.email, phone: user.phone || '', role: user.role, country: user.country, tier,
     ratingAverage: rs.length ? Math.round((rs.reduce((a, r) => a + r.score, 0) / rs.length) * 10) / 10 : null,
     ratingCount: rs.length,
     walletBalance: user.walletBalance, verified: user.verified, licenses: user.licenses, categories: user.categories, ikramProvider: user.ikramProvider,
     partnerStatus: user.partnerStatus, partnerCompany: user.partnerCompany, shopStatus: user.shopStatus, shopName: user.shopName,
     areaId: user.areaId || null, governorateId: user.governorateId || null, photo: user.photo || '',
   });
 } catch (error) {
   fail(res, 500, 'تعذر جلب الملف الشخصي', error);
 }
});
 
// تحديث الملف الشخصي للمستخدم
app.put('/profile', authenticate, async (req, res) => {
 const { name, email } = req.body;
 const update = {};
 if (Array.isArray(req.body.categories) || Array.isArray(req.body.licenses)) {
   const me = await User.findById(req.userId, 'role');
   if (!me || me.role !== 'worker') return fail(res, 403, 'الفئات والرخص لمقدمي الخدمة فقط');
   if (Array.isArray(req.body.categories)) {
     const ids = [...new Set(req.body.categories.filter((x) => typeof x === 'string'))].slice(0, 30);
     await seedCategories();
     const found = await Category.find({ id: { $in: ids }, section: 'services' }, 'id');
     if (found.length !== ids.length) return fail(res, 400, 'فئة غير صالحة');
     update.categories = ids;
   }
   if (Array.isArray(req.body.licenses)) update.licenses = req.body.licenses.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim().slice(0, 100)).slice(0, 10);
 }
 if (req.body.photo !== undefined) {
   const ph = req.body.photo;
   if (ph === '' || ph === null) update.photo = '';
   else if (typeof ph === 'string' && /^data:image\/(png|jpeg|jpg|webp|heic|heif);base64,[A-Za-z0-9+/=]+$/.test(ph)) {
     if (ph.length > 400000) return fail(res, 400, 'الصورة كبيرة: اختر صورة أصغر من 300 كيلوبايت');
     update.photo = ph;
   } else return fail(res, 400, 'صيغة الصورة غير مدعومة');
 }
 if (req.body.areaId !== undefined) {
   const area = await areaById(String(req.body.areaId));
   if (!area) return fail(res, 400, 'المنطقة غير صالحة');
   update.areaId = area.id; update.governorateId = area.govId;
 }
 if (typeof name === 'string' && name.trim()) update.name = name.trim();
 if (typeof email === 'string' && /^\S+@\S+\.\S+$/.test(email)) update.email = email.toLowerCase().trim();
 if (typeof req.body.phone === 'string' && req.body.phone.trim()) {
   const p = normalizePhone(req.body.phone);
   if (!p) return fail(res, 400, 'رقم الهاتف غير صحيح');
   const taken = await User.findOne({ phone: p, _id: { $ne: req.userId } }, '_id');
   if (taken) return fail(res, 400, 'رقم الهاتف مستخدم في حساب آخر');
   update.phone = p;
 }
 try {
   await User.updateOne({ _id: req.userId }, { $set: update });
   res.status(200).json({ message: 'تم تحديث الملف الشخصي' });
 } catch (error) {
   fail(res, 400, 'تعذر تحديث الملف الشخصي', error);
 }
});
 
// جلب قائمة المستخدمين (لأغراض الرسائل والإدارة)
app.get('/users', authenticate, async (req, res) => {
 try {
   const user = await User.findById(req.userId);
   if (!user || user.role !== 'admin') return res.status(403).json({ message: 'غير مصرح لك بالوصول' });
   const users = await User.find({}, 'name _id').limit(200);
   res.status(200).json(users);
 } catch (error) {
   fail(res, 500, 'تعذر جلب المستخدمين', error);
 }
});
 
// جلب الرسائل غير المقروءة للمستخدم
app.get('/messages/unread/me', authenticate, async (req, res) => {
 try {
   const messages = await Message.find({ receiverId: req.userId, isRead: false }).sort({ timestamp: -1 }).limit(100);
   res.status(200).json(messages);
 } catch (error) {
   fail(res, 500, 'تعذر جلب الرسائل', error);
 }
});
 
// تحديث حالة الرسالة إلى "مقروء"
app.put('/messages/read/:messageId', authenticate, async (req, res) => {
 try {
   if (!mongoose.isValidObjectId(req.params.messageId)) return fail(res, 400, 'معرف غير صالح');
   // الرسالة تُعلَّم مقروءة فقط إن كان المستخدم هو المستلم
   const result = await Message.updateOne({ _id: req.params.messageId, receiverId: req.userId }, { isRead: true });
   if (result.matchedCount === 0) return fail(res, 404, 'الرسالة غير موجودة');
   res.status(200).json({ message: 'تم تحديث الرسالة' });
 } catch (error) {
   fail(res, 500, 'تعذر تحديث الرسالة', error);
 }
});
 
// ===================== دورة الوظيفة =====================
// الحالات: open ← assigned ← completed، وcancelled من open أو assigned.
// القواعد: صاحب البيت (owner) ينشر ويقبل ويكمل ويلغي. العاملة (worker) تتقدم.
// التقييم بعد الاكتمال فقط، مرة واحدة من كل طرف.

const R = 6371;
const toRad = (d) => (d * Math.PI) / 180;
const distanceKm = (a, b) => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};
const validId = (res, id) => {
  if (!mongoose.isValidObjectId(id)) { fail(res, 400, 'معرف غير صالح'); return false; }
  return true;
};
const requireRole = (role) => async (req, res, next) => {
  try {
    const u = await User.findById(req.userId);
    if (!u) return fail(res, 401, 'رمز غير صالح');
    if (u.role !== role) return fail(res, 403, role === 'owner' ? 'هذا الإجراء لأصحاب البيوت فقط' : 'هذا الإجراء للعاملات فقط');
    req.user = u;
    next();
  } catch (e) { fail(res, 500, 'حدث خطأ', e); }
};
const loadJob = async (req, res, next) => {
  if (!validId(res, req.params.id)) return;
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return fail(res, 404, 'الوظيفة غير موجودة');
    req.job = job;
    next();
  } catch (e) { fail(res, 500, 'حدث خطأ', e); }
};
const ownerOnly = (req, res, next) => {
  if (String(req.job.ownerId) !== String(req.userId)) return fail(res, 403, 'هذه الوظيفة ليست لك');
  next();
};
const roundLoc = (l) => (l && l.lat != null ? { lat: Math.round(l.lat * 100) / 100, lng: Math.round(l.lng * 100) / 100 } : l);

// فئات الخدمة وحقول كل فئة (بيانات من config/categories.js)
app.get('/categories', authenticate, async (req, res) => {
  try { res.status(200).json({ priceBases: PRICE_BASES, documentTypes: require('./config/documents').DOC_TYPES, categories: await publicCategories() }); } catch (e) { fail(res, 500, 'تعذر جلب الفئات', e); }
});

// نشر وظيفة (صاحب بيت فقط). الحقول الخاصة تتغير حسب الفئة.
app.post('/jobs', authenticate, requireRole('owner'), async (req, res) => {
  const { title, description, hours, salary, location, startsAt } = req.body;
  const category = await getCategory(req.body.category || DEFAULT_CATEGORY);
  if (!category) return fail(res, 400, 'فئة الخدمة غير صالحة');
  if (category.section === 'ikram') return fail(res, 400, 'طلبات إكرام تُنشأ من قائمة الأسعار الثابتة (إكرام > اطلب خدمة)');
  if (typeof title !== 'string' || !title.trim()) return fail(res, 400, 'العنوان مطلوب');
  // الساعات
  let hoursVal;
  const hasHours = hours !== undefined && hours !== null && hours !== '';
  if (category.schedule.hours === 'required' && !hasHours) return fail(res, 400, 'عدد الساعات مطلوب');
  if (hasHours && category.schedule.hours !== 'none') {
    hoursVal = Number(hours);
    if (!Number.isFinite(hoursVal) || hoursVal < 1 || hoursVal > 24) return fail(res, 400, 'عدد الساعات يجب أن يكون بين 1 و24');
  }
  // الموعد
  let startsAtVal;
  const hasStart = startsAt !== undefined && startsAt !== null && startsAt !== '';
  if (category.schedule.startsAt === 'required' && !hasStart) return fail(res, 400, 'موعد البدء مطلوب');
  if (hasStart && category.schedule.startsAt !== 'none') {
    startsAtVal = new Date(startsAt);
    if (Number.isNaN(startsAtVal.getTime())) return fail(res, 400, 'موعد البدء غير صالح');
    if (startsAtVal.getTime() < Date.now() - 60 * 1000) return fail(res, 400, 'موعد البدء يجب أن يكون في المستقبل');
  }
  // الأجر
  let salaryVal; let outOfRange = false;
  if (salary !== undefined && salary !== null && salary !== '') {
    salaryVal = Number(salary);
    if (!Number.isFinite(salaryVal) || salaryVal < 0) return fail(res, 400, 'الأجر غير صالح');
    const h = category.priceHint;
    if (h && ((h.min != null && salaryVal < h.min * 0.5) || (h.max != null && salaryVal > h.max * 2))) outOfRange = true; // المدى مقترح فقط: ننبه ولا نرفض
  }
  // حقول الفئة
  const det = validateDetails(category, req.body.details);
  if (det.error) return fail(res, 400, det.error);
  const lat = location && location.lat != null ? Number(location.lat) : null;
  const lng = location && location.lng != null ? Number(location.lng) : null;
  if ((lat !== null && !(lat >= -90 && lat <= 90)) || (lng !== null && !(lng >= -180 && lng <= 180))) return fail(res, 400, 'الموقع غير صالح');
  // المنطقة: من الطلب إن أرسلها العميل، وإلا منطقته المسجلة
  let jobArea = null;
  if (req.body.areaId) { jobArea = await areaById(String(req.body.areaId)); if (!jobArea) return fail(res, 400, 'المنطقة غير صالحة'); }
  else { const me = await User.findById(req.userId, 'areaId'); jobArea = me && me.areaId ? await areaById(me.areaId) : null; }
  try {
    const market = getMarket(req.user.country) || getMarket(DEFAULT_MARKET);
    const loc = lat !== null && lng !== null ? { lat, lng } : { lat: market.defaultCity.lat, lng: market.defaultCity.lng };
    const job = await Job.create({
      title: title.trim().slice(0, 200),
      description: typeof description === 'string' ? description.slice(0, 2000) : '',
      category: category.id, section: category.section || 'services', details: det.value, priceBasis: category.priceBasis,
      startsAt: startsAtVal, hours: hoursVal, salary: salaryVal, priceOutOfRange: outOfRange,
      ownerId: String(req.userId), location: loc, areaId: jobArea ? jobArea.id : null, governorateId: jobArea ? jobArea.govId : null,
      country: market.code, currency: market.currency, // العملة من إعدادات البلد، لا من العميل
    });
    res.status(201).json({ message: 'تم إضافة الوظيفة', job });
  } catch (error) { fail(res, 500, 'تعذر إضافة الوظيفة', error); }
});

// بحث وتصفح الوظائف المفتوحة، مع المسافة من نقطة (lat,lng) والتصفية بالنطاق km
app.get('/jobs/search', authenticate, verificationGate, async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = 20;
  const lat = parseFloat(req.query.lat); const lng = parseFloat(req.query.lng);
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng);
  const km = Math.min(Math.max(parseFloat(req.query.km) || 0, 0), 500);
  try {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // منع حقن التعبيرات النمطية
    // البحث يشمل عنوان الطلب ووصفه واسم الصنعة (عربي وإنجليزي)، لا العنوان وحده
    let qOr = null;
    if (q) {
      const re = { $regex: escaped, $options: 'i' };
      const hitCats = await Category.find({ $or: [{ 'name.ar': re }, { 'name.en': re }, { id: re }] }, 'id');
      qOr = [{ title: re }, { description: re }, ...(hitCats.length ? [{ category: { $in: hitCats.map((x) => x.id) } }] : [])];
    }
    const filter = { status: 'open', ...(qOr ? { $or: qOr } : {}) };
    if (typeof req.query.category === 'string' && req.query.category.length < 40) filter.category = req.query.category;
    // إكرام قسم مستقل: البحث العادي لا يعرضه، ويُطلب بـ section=ikram
    filter.section = req.query.section === 'ikram' ? 'ikram' : { $ne: 'ikram' };
    const me = await User.findById(req.userId);
    if (req.query.section === 'ikram' && me && me.role === 'worker' && me.ikramProvider !== 'approved') return fail(res, 403, 'قسم إكرام لمقدمي الخدمة المعتمدين فقط. سجّل أولا وانتظر موافقة الإدارة');
    // مطابقة الطلبات لفئات مقدم الخدمة (all=1 لعرض الكل)
    if (me && me.role === 'worker' && me.categories.length && req.query.section !== 'ikram' && !req.query.category && req.query.all !== '1') filter.category = { $in: me.categories };
    if (me && me.country) filter.country = me.country; // داخل البلد افتراضيا
    if (hasPoint && km) { // مربع تقريبي أولا ثم مسافة دقيقة
      const dLat = km / 111; const dLng = km / (111 * Math.max(Math.cos(toRad(lat)), 0.01));
      filter['location.lat'] = { $gte: lat - dLat, $lte: lat + dLat };
      filter['location.lng'] = { $gte: lng - dLng, $lte: lng + dLng };
    }
    let jobs = (await Job.find(filter).sort({ _id: -1 }).limit(500)).map((j) => {
      const o = j.toObject();
      o.location = roundLoc(o.location); // موقع تقريبي للتصفح
      if (o.section === 'ikram') delete o.details; // تفاصيل الأسرة لا تظهر في التصفح
      if (hasPoint && j.location && j.location.lat != null) o.distanceKm = Math.round(distanceKm({ lat, lng }, j.location) * 10) / 10;
      return o;
    });
    if (hasPoint) {
      if (km) jobs = jobs.filter((j) => j.distanceKm !== undefined && j.distanceKm <= km);
      jobs.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
    }
    // ترتيب يختاره العميل: الأرخص أو الأحدث (الأقرب هو الافتراضي عند وجود موقع)
    const sortBy = ['near', 'new', 'cheap'].includes(req.query.sort) ? req.query.sort : (hasPoint ? 'near' : 'new');
    if (sortBy === 'cheap') jobs.sort((a, b) => (a.salary ?? a.agreedPrice ?? 1e15) - (b.salary ?? b.agreedPrice ?? 1e15));
    else if (sortBy === 'new') jobs.sort((a, b) => String(b._id).localeCompare(String(a._id)));
    // بيانات الثقة عن صاحب الطلب: من هو، وهل يُعتمد عليه — بلا اختراع أرقام
    try {
      const trustByOwner = await ownerTrustFor(jobs.map((j) => j.ownerId));
      const none = { ownerName: '', ownerVerified: false, ownerRating: null, ownerRatingCount: 0, ownerCompletedJobs: 0, ownerArea: '' };
      jobs.forEach((j) => { Object.assign(j, trustByOwner[String(j.ownerId)] || none); });
    } catch (e) { console.error('owner trust enrichment failed', e.message); }
    res.status(200).json(jobs.slice((page - 1) * limit, page * limit));
  } catch (error) { fail(res, 500, 'تعذر البحث', error); }
});

// وظائفي: لصاحب البيت ما نشره، وللعاملة ما تقدمت له أو أُسند لها
app.get('/jobs/mine', authenticate, async (req, res) => {
  try {
    const me = await User.findById(req.userId);
    const status = ['open', 'assigned', 'completed', 'cancelled'].includes(req.query.status) ? req.query.status : null;
    let jobs;
    if (me.role === 'owner') {
      jobs = await Job.find({ ownerId: String(req.userId), ...(status && { status }) }).sort({ _id: -1 }).limit(100);
      const counts = await Application.aggregate([
        { $match: { jobId: { $in: jobs.map((j) => String(j._id)) }, status: 'pending' } },
        { $group: { _id: '$jobId', n: { $sum: 1 } } },
      ]);
      const map = Object.fromEntries(counts.map((c) => [c._id, c.n]));
      jobs = jobs.map((j) => ({ ...j.toObject(), pendingApplicants: map[String(j._id)] || 0 }));
    } else {
      const apps = await Application.find({ workerId: String(req.userId) }).limit(200);
      const byJob = Object.fromEntries(apps.map((a) => [a.jobId, a.status]));
      const found = await Job.find({ _id: { $in: Object.keys(byJob) }, ...(status && { status }) }).sort({ _id: -1 });
      jobs = found.map((j) => ({ ...j.toObject(), myApplicationStatus: byJob[String(j._id)] }));
    }
    res.status(200).json(jobs);
  } catch (error) { fail(res, 500, 'تعذر جلب الوظائف', error); }
});

// تفاصيل وظيفة
const jobViewGate = async (req, res, next) => {
  const uid = String(req.userId);
  if (String(req.job.ownerId) === uid || req.job.assignedWorkerId === uid) return next();
  if (await Application.exists({ jobId: String(req.job._id), workerId: uid })) return next();
  return verificationGate(req, res, next);
};
app.get('/jobs/:id', authenticate, loadJob, jobViewGate, async (req, res) => {
  try {
    const job = req.job; const uid = String(req.userId);
    const isOwner = String(job.ownerId) === uid;
    const myApp = await Application.findOne({ jobId: String(job._id), workerId: uid });
    const isAssigned = job.assignedWorkerId === uid;
    const owner = await User.findById(job.ownerId, 'name');
    const out = job.toObject();
    out.ownerName = owner && owner.name;
    try { Object.assign(out, (await ownerTrustFor([job.ownerId]))[String(job.ownerId)] || {}); } catch (e) { console.error('owner trust failed', e.message); }
    const viewer = await User.findById(uid, 'role');
    const isAdmin = !!viewer && viewer.role === 'admin';
    if (!isOwner && !isAssigned && !isAdmin) out.location = roundLoc(out.location); // العنوان الدقيق للطرفين فقط
    if (job.section === 'ikram' && !isOwner && !isAssigned && !isAdmin) delete out.details; // خصوصية الأسرة: صاحب الطلب والمُسند له والأدمن فقط
    if (isOwner) {
      out.pendingApplicants = await Application.countDocuments({ jobId: String(job._id), status: 'pending' });
      if (job.assignedWorkerId) { const w = await User.findById(job.assignedWorkerId, 'name'); out.assignedWorkerName = w && w.name; }
    }
    out.isOwner = isOwner;
    // بطاقة الطرف الآخر في شيت التقييم: صورة واسم ومتوسط وعدد ووسام
    const rateeId = isOwner ? job.assignedWorkerId : String(job.ownerId);
    if (rateeId) {
      const r = await User.findById(rateeId, 'name photo');
      const rs = await Rating.find({ rateeId: String(rateeId) }, 'score');
      const avg = rs.length ? Math.round((rs.reduce((a, x) => a + x.score, 0) / rs.length) * 10) / 10 : null;
      out.ratee = { id: String(rateeId), name: r ? r.name : '', photo: r ? (r.photo || '') : '', ratingAverage: avg, ratingCount: rs.length, tier: await tierOf(avg, rs.length) };
    }
    if (!isOwner && viewer && viewer.role === 'worker' && ADMIN_CFG.policy.enforceCredentials) {
      const [cat, full] = await Promise.all([Category.findOne({ id: job.category }), User.findById(uid)]);
      out.credentialGaps = credentialGaps(full, cat);
    }
    out.myApplication = myApp ? { status: myApp.status } : null;
    out.iRated = !!(await Rating.findOne({ jobId: String(job._id), raterId: uid }));
    res.status(200).json(out);
  } catch (error) { fail(res, 500, 'تعذر جلب الوظيفة', error); }
});

// التقديم على وظيفة (عاملة فقط، مرة واحدة، والوظيفة مفتوحة)
app.post('/jobs/:id/apply', authenticate, requireRole('worker'), verificationGate, loadJob, async (req, res) => {
  if (req.job.status !== 'open') return fail(res, 409, 'الوظيفة لم تعد مفتوحة');
  if (req.job.country && req.user.country && req.job.country !== req.user.country) return fail(res, 403, 'الوظيفة في بلد آخر');
  if (req.job.section === 'ikram' && req.user.ikramProvider !== 'approved') return fail(res, 403, 'التقديم على طلبات إكرام لمقدمي الخدمة المعتمدين فقط');
  if (ADMIN_CFG.policy && ADMIN_CFG.policy.enforceCredentials) {
    const cat = await Category.findOne({ id: req.job.category });
    const gaps = credentialGaps(req.user, cat);
    if (gaps.length) return res.status(403).json({ message: 'لا يمكنك التقديم قبل اعتماد مستنداتك من الإدارة', missing: gaps });
  }
  const msg = typeof req.body.message === 'string' ? req.body.message.slice(0, 500) : '';
  try {
    await Application.create({ jobId: String(req.job._id), workerId: String(req.userId), message: msg });
    res.status(201).json({ message: 'تم التقديم' });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, 'سبق أن تقدمت لهذه الوظيفة');
    fail(res, 500, 'تعذر التقديم', error);
  }
});

// المتقدمون (صاحب الوظيفة فقط)
app.get('/jobs/:id/applications', authenticate, loadJob, ownerOnly, async (req, res) => {
  try {
    const apps = await Application.find({ jobId: String(req.job._id) }).sort({ _id: 1 }).limit(200);
    const users = await User.find({ _id: { $in: apps.map((a) => a.workerId) } }, 'name ratings areaId governorateId photo');
    // تقييم العامل عموما وفي صنعة هذه الوظيفة تحديدا: الأعلى تقييما في الصنعة يظهر أولا
    const stats = await Rating.aggregate([
      { $match: { rateeId: { $in: apps.map((a) => a.workerId) } } },
      { $group: { _id: { id: '$rateeId', cat: '$category' }, avg: { $avg: '$score' }, n: { $sum: 1 } } },
    ]);
    const overall = {}; const byCat = {};
    stats.forEach((s) => {
      const id = s._id.id; const cat = s._id.cat || '';
      const o = overall[id] = overall[id] || { sum: 0, n: 0 }; o.sum += s.avg * s.n; o.n += s.n;
      if (cat) { const c = byCat[id] = byCat[id] || {}; c[cat] = { avg: s.avg, n: s.n }; }
    });
    const nm = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
    const jobCat = req.job.category || '';
    const rows = apps.map((a) => {
      const o = overall[a.workerId]; const c = (byCat[a.workerId] || {})[jobCat];
      return {
        _id: a._id, workerId: a.workerId, workerName: nm[a.workerId], message: a.message, status: a.status,
        ratingAvg: o ? Math.round((o.sum / o.n) * 10) / 10 : null, ratingCount: o ? o.n : 0,
        craftAvg: c ? Math.round(c.avg * 10) / 10 : null, craftCount: c ? c.n : 0,
      };
    });
    // الترتيب: منطقة الطلب أولا، ثم نفس المحافظة، ثم أي مكان؛ وداخل كل درجة التقييم في الصنعة
    const areaOf = Object.fromEntries(users.map((u) => [String(u._id), u]));
    rows.forEach((row) => {
      const w = areaOf[row.workerId] || {};
      row.photo = w.photo || '';
      row.sameArea = !!(req.job.areaId && w.areaId === req.job.areaId);
      row.sameGov = !!(req.job.governorateId && w.governorateId === req.job.governorateId);
      row.distanceTier = row.sameArea ? 0 : row.sameGov ? 1 : 2;
    });
    rows.sort((a, b) => (a.distanceTier - b.distanceTier) || ((b.craftAvg ?? b.ratingAvg ?? 0) - (a.craftAvg ?? a.ratingAvg ?? 0)) || ((b.ratingCount || 0) - (a.ratingCount || 0)));
    // الوسام من التقييم المجمع للعامل كله (لا من صنعة الوظيفة)، والترتيب يبقى بتقييم الصنعة
    for (const row of rows) row.tier = await tierOf(row.ratingAvg, row.ratingCount);
    res.status(200).json(rows);
  } catch (error) { fail(res, 500, 'تعذر جلب المتقدمين', error); }
});

// قبول متقدمة وإسناد الوظيفة. التحويل open→assigned ذري، فلا تُقبل متقدمتان.
// إسناد الوظيفة بعد اتفاق على السعر: يسجل السعر على الوظيفة ويحسب العمولة
const settleOffer = async (job, offer) => {
  const gate = await walletGate(offer.workerId);
  if (gate.blocked) return 'wallet';
  const pct = gate.waiverLeft > 0 ? await getSetting('firstJobsPercent') : await getSetting('commissionPercent');
  // قاعدة العمولة: المصنعية فقط افتراضا (المواد بلا عمولة)، أو الإجمالي لو غيّرها الأدمن
  const baseKind = await getSetting('commissionBase');
  const base = baseKind === 'total' ? offer.total : (Number(offer.labour) || 0);
  const upd = await Job.findOneAndUpdate(
    { _id: job._id, status: 'open' },
    { $set: { status: 'assigned', assignedWorkerId: offer.workerId, assignedAt: new Date(), agreedPrice: offer.total, agreedMaterials: offer.materials, agreedLabour: offer.labour, commissionPercent: pct, commissionBaseKind: baseKind, commissionBaseAmount: base, commissionAmount: commissionOf(base, pct) } },
    { new: true }
  );
  if (!upd) return null;
  await Offer.updateOne({ _id: offer._id }, { status: 'accepted' });
  await Offer.updateMany({ jobId: String(job._id), _id: { $ne: offer._id }, status: 'open' }, { status: 'superseded' });
  const app1 = await Application.findOneAndUpdate({ jobId: String(job._id), workerId: offer.workerId }, { status: 'accepted' });
  await Application.updateMany({ jobId: String(job._id), _id: { $ne: app1 && app1._id }, status: 'pending' }, { status: 'rejected' });
  return upd;
};

// التفاوض على السعر: عروض متبادلة بين صاحب الطلب والمتقدم، مواد وأجر منفصلان
app.post('/jobs/:id/offers', authenticate, loadJob, async (req, res) => {
  try {
    const job = req.job; const me = String(req.userId);
    if (job.section === 'ikram') return fail(res, 409, 'طلبات إكرام بأسعار ثابتة من القائمة، لا تفاوض عليها');
    if (job.status !== 'open') return fail(res, 409, 'الوظيفة لم تعد مفتوحة للتفاوض');
    const isOwner = String(job.ownerId) === me;
    const workerId = isOwner ? req.body.workerId : me;
    if (typeof workerId !== 'string' || !mongoose.isValidObjectId(workerId)) return fail(res, 400, 'حدد مقدم الخدمة');
    if (!isOwner) { const u = await User.findById(me, 'role'); if (!u || u.role !== 'worker') return fail(res, 403, 'غير مصرح'); }
    const application = await Application.findOne({ jobId: String(job._id), workerId, status: 'pending' });
    if (!application) return fail(res, 404, isOwner ? 'لا يوجد تقديم معلّق من هذا المتقدم' : 'قدّم على الوظيفة أولا');
    const num = (v) => (v === undefined || v === null || v === '' ? 0 : Number(v));
    const materials = num(req.body.materials); const labour = num(req.body.labour);
    if (![materials, labour].every((x) => Number.isFinite(x) && x >= 0 && x <= 10000000) || materials + labour <= 0) return fail(res, 400, 'اكتب سعر المواد والأجر (أحدهما على الأقل أكبر من صفر)');
    await Offer.updateMany({ jobId: String(job._id), workerId, status: 'open' }, { status: 'superseded' });
    const offer = await Offer.create({ jobId: String(job._id), workerId, authorId: me, authorRole: isOwner ? 'owner' : 'worker', materials, labour, total: Math.round((materials + labour) * 100) / 100, note: typeof req.body.note === 'string' ? req.body.note.slice(0, 500) : '' });
    res.status(201).json({ message: 'تم إرسال العرض', offer });
  } catch (error) { fail(res, 500, 'تعذر إرسال العرض', error); }
});

app.get('/jobs/:id/offers', authenticate, loadJob, async (req, res) => {
  try {
    const me = String(req.userId); const isOwner = String(req.job.ownerId) === me;
    const filter = { jobId: String(req.job._id) };
    if (!isOwner) filter.workerId = me;
    if (isOwner && req.query.workerId) filter.workerId = String(req.query.workerId);
    const offers = await Offer.find(filter).sort({ createdAt: 1, _id: 1 }).limit(200);
    const users = await User.find({ _id: { $in: [...new Set(offers.map((o) => o.workerId))] } }, 'name');
    const nm = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
    res.status(200).json({ commissionPercent: await getSetting('commissionPercent'), offers: offers.map((o) => ({ ...o.toObject(), workerName: nm[o.workerId], mine: o.authorId === me })) });
  } catch (error) { fail(res, 500, 'تعذر جلب العروض', error); }
});

const respondOffer = (action) => async (req, res) => {
  if (!validId(res, req.params.offerId)) return;
  try {
    const me = String(req.userId); const job = req.job;
    const offer = await Offer.findOne({ _id: req.params.offerId, jobId: String(job._id) });
    if (!offer) return fail(res, 404, 'العرض غير موجود');
    if (offer.status !== 'open') return fail(res, 409, 'هذا العرض لم يعد ساريا');
    const isOwner = String(job.ownerId) === me;
    if (!isOwner && offer.workerId !== me) return fail(res, 403, 'غير مصرح');
    if (offer.authorId === me) return fail(res, 403, 'لا يمكنك الرد على عرضك أنت');
    if (action === 'decline') { await Offer.updateOne({ _id: offer._id }, { status: 'declined' }); return res.status(200).json({ message: 'تم رفض العرض' }); }
    if (job.status !== 'open') return fail(res, 409, 'الوظيفة لم تعد مفتوحة');
    const upd = await settleOffer(job, offer);
    if (upd === 'wallet') return fail(res, 409, 'رصيد محفظة مقدم الخدمة لا يكفي، لا يمكن إسناد أعمال جديدة له حتى يشحن محفظته');
    if (!upd) return fail(res, 409, 'الوظيفة لم تعد مفتوحة');
    res.status(200).json({ message: 'تم الاتفاق وإسناد الوظيفة', job: upd });
  } catch (error) { fail(res, 500, 'تعذر تنفيذ الرد', error); }
};
app.post('/jobs/:id/offers/:offerId/accept', authenticate, loadJob, respondOffer('accept'));
app.post('/jobs/:id/offers/:offerId/decline', authenticate, loadJob, respondOffer('decline'));

// قبول عرض المتقدم الأخير مباشرة (صاحب الطلب). لا إسناد بلا سعر متفق عليه.
app.post('/jobs/:id/accept/:workerId', authenticate, loadJob, ownerOnly, async (req, res) => {
  const { workerId } = req.params;
  if (!validId(res, workerId)) return;
  if (req.job.status !== 'open') return fail(res, 409, 'الوظيفة لم تعد مفتوحة');
  try {
    const application = await Application.findOne({ jobId: String(req.job._id), workerId, status: 'pending' });
    if (!application) return fail(res, 404, 'لا يوجد تقديم معلّق من هذه العاملة');
    const offer = await Offer.findOne({ jobId: String(req.job._id), workerId, status: 'open', authorRole: 'worker' }).sort({ createdAt: -1 });
    if (!offer) return fail(res, 409, 'لا يوجد عرض سعر من هذا المتقدم. تفاوضوا على السعر أولا');
    const job = await settleOffer(req.job, offer);
    if (job === 'wallet') return fail(res, 409, 'رصيد محفظة مقدم الخدمة لا يكفي، لا يمكن إسناد أعمال جديدة له حتى يشحن محفظته');
    if (!job) return fail(res, 409, 'الوظيفة لم تعد مفتوحة');
    res.status(200).json({ message: 'تم إسناد الوظيفة', job });
  } catch (error) { fail(res, 500, 'تعذر قبول المتقدمة', error); }
});

// مقدم الخدمة يعلن انتهاء العمل (للتنبيه فقط: لا يكمل الوظيفة ولا يخصم عمولة)
app.post('/jobs/:id/worker-done', authenticate, loadJob, async (req, res) => {
  if (req.job.status !== 'assigned' || req.job.assignedWorkerId !== String(req.userId)) return fail(res, 403, 'هذا الإجراء للمُسند له الوظيفة وهي قيد التنفيذ');
  await Job.updateOne({ _id: req.job._id }, { workerDoneAt: new Date() });
  res.status(200).json({ message: 'تم إبلاغ صاحب الطلب بانتهاء العمل ليؤكد' });
});

// نزاع أو مشكلة (أحد الطرفين) والوظيفة مُسندة: يوقف الإكمال والعمولة حتى يحسمه الأدمن
app.post('/jobs/:id/dispute', authenticate, loadJob, async (req, res) => {
  const me = String(req.userId);
  if (req.job.status !== 'assigned' || (String(req.job.ownerId) !== me && req.job.assignedWorkerId !== me)) return fail(res, 403, 'لست طرفا في وظيفة قيد التنفيذ');
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
  if (!reason) return fail(res, 400, 'اكتب سبب المشكلة');
  await Job.updateOne({ _id: req.job._id }, { disputed: true, disputeReason: reason, disputedBy: me });
  res.status(200).json({ message: 'وصل بلاغك وستراجعه الإدارة، ولن تُخصم عمولة قبل حسمه' });
});

// تأكيد العميل أن المهمة تمت بنجاح: وهو وحده يحرّك خصم العمولة
app.post('/jobs/:id/complete', authenticate, loadJob, ownerOnly, async (req, res) => {
  try {
    if (req.job.disputed) return fail(res, 409, 'هناك نزاع على هذه الوظيفة. تحسمه الإدارة أولا');
    const job = await Job.findOneAndUpdate({ _id: req.job._id, status: 'assigned', disputed: false }, { $set: { status: 'completed', completedAt: new Date() } }, { new: true });
    if (!job) return fail(res, 409, 'يمكن إكمال الوظيفة المُسندة فقط');
    await chargeCommission(job);
    res.status(200).json({ message: 'تم تأكيد إتمام الوظيفة', job });
  } catch (error) { fail(res, 500, 'تعذر إكمال الوظيفة', error); }
});

// إلغاء الوظيفة (صاحبها، وهي مفتوحة أو مُسندة)
app.post('/jobs/:id/cancel', authenticate, loadJob, ownerOnly, async (req, res) => {
  try {
    const job = await Job.findOneAndUpdate({ _id: req.job._id, status: { $in: ['open', 'assigned'] } }, { $set: { status: 'cancelled' } }, { new: true });
    if (!job) return fail(res, 409, 'لا يمكن إلغاء هذه الوظيفة');
    await Application.updateMany({ jobId: String(job._id), status: 'pending' }, { status: 'rejected' });
    res.status(200).json({ message: 'تم إلغاء الوظيفة', job });
  } catch (error) { fail(res, 500, 'تعذر إلغاء الوظيفة', error); }
});

// تقييم الطرف الآخر بعد اكتمال الوظيفة، مرة واحدة لكل طرف
app.post('/jobs/:id/rate', authenticate, loadJob, async (req, res) => {
  const score = Number(req.body.score);
  if (!Number.isInteger(score) || score < 1 || score > 5) return fail(res, 400, 'التقييم يجب أن يكون رقما بين 1 و5');
  const uid = String(req.userId); const job = req.job;
  const isOwner = String(job.ownerId) === uid; const isWorker = job.assignedWorkerId === uid;
  if (!isOwner && !isWorker) return fail(res, 403, 'لست طرفا في هذه الوظيفة');
  if (job.status !== 'completed') return fail(res, 409, 'التقييم بعد اكتمال الوظيفة فقط');
  const rateeId = isOwner ? job.assignedWorkerId : String(job.ownerId);
  const comment = typeof req.body.comment === 'string' ? req.body.comment.slice(0, 500) : '';
  // الوسوم السريعة: من قائمة معروفة فقط، والإيجابية للنجوم 4-5 والسلبية لأقل
  const POS = ['punctual', 'clean', 'polite', 'skilled', 'fairPrice', 'again'];
  const NEG = ['late', 'messy', 'rude', 'pricey', 'unskilled', 'noShow'];
  const allowedTags = new Set(score >= 4 ? POS : NEG);
  const tags = (Array.isArray(req.body.tags) ? req.body.tags : []).filter((x) => allowedTags.has(x)).slice(0, 6);
  try {
    await Rating.create({ jobId: String(job._id), raterId: uid, rateeId, score, comment, tags, category: isOwner ? (job.category || '') : '' });
    res.status(201).json({ message: 'تم إضافة التقييم' });
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, 'لقد قيّمت هذه الوظيفة مسبقا');
    fail(res, 500, 'تعذر إضافة التقييم', error);
  }
});

// الإبلاغ عن تقييم: التقييم نهائي ولا يُعدَّل، فالاعتراض يذهب للإدارة
app.post('/ratings/:id/flag', authenticate, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  const reason = typeof (req.body || {}).reason === 'string' ? req.body.reason.trim().slice(0, 300) : '';
  if (!reason) return fail(res, 400, 'اكتب سبب الاعتراض على التقييم');
  const r = await Rating.findById(req.params.id);
  if (!r) return fail(res, 404, 'التقييم غير موجود');
  if (r.rateeId !== String(req.userId)) return fail(res, 403, 'صاحب التقييم فقط يستطيع الاعتراض عليه');
  if (r.flagged) return fail(res, 409, 'سبق الإبلاغ عن هذا التقييم');
  await Rating.updateOne({ _id: r._id }, { $set: { flagged: true, flagReason: reason, flaggedBy: String(req.userId), flaggedAt: new Date() } });
  res.status(200).json({ message: 'وصل اعتراضك للإدارة، والتقييم لا يتغير إلا بقرارها' });
});

// الأدمن: التقييمات المعترض عليها
app.get('/admin/reviews/flagged', authenticate, async (req, res) => {
  const me = await User.findById(req.userId, 'role');
  if (!me || me.role !== 'admin') return fail(res, 403, 'للإدارة فقط');
  try {
    const rs = await Rating.find({ flagged: true }).sort({ flaggedAt: -1 }).limit(100);
    const ids = [...new Set(rs.map((r) => r.rateeId))];
    const us = await User.find({ _id: { $in: ids.filter((x) => mongoose.isValidObjectId(x)) } }, 'name');
    const nm = Object.fromEntries(us.map((u) => [String(u._id), u.name]));
    res.status(200).json(rs.map((r) => ({ _id: String(r._id), score: r.score, comment: r.comment, category: r.category, jobId: r.jobId, rateeName: nm[r.rateeId] || '', reason: r.flagReason, flaggedAt: r.flaggedAt })));
  } catch (error) { fail(res, 500, 'تعذر جلب التقييمات المعترض عليها', error); }
});

// ===================== الرسائل داخل الوظيفة =====================
// المحادثة تُربط بوظيفة. الأطراف: صاحب الوظيفة، ومن تقدمت لها أو أُسندت لها.
const jobParties = async (job) => {
  const apps = await Application.find({ jobId: String(job._id) }, 'workerId');
  return { owner: String(job.ownerId), workers: new Set([...apps.map((a) => a.workerId), ...(job.assignedWorkerId ? [job.assignedWorkerId] : [])]) };
};

app.post('/messages', authenticate, async (req, res) => {
  const { receiverId, content, jobId } = req.body;
  try {
    if (!mongoose.isValidObjectId(receiverId) || !mongoose.isValidObjectId(jobId) || typeof content !== 'string' || !content.trim() || content.length > 2000) {
      return fail(res, 400, 'بيانات الرسالة غير صالحة');
    }
    const job = await Job.findById(jobId);
    if (!job) return fail(res, 404, 'الوظيفة غير موجودة');
    const { owner, workers } = await jobParties(job);
    const me = String(req.userId); const to = String(receiverId);
    const ok = (me === owner && workers.has(to)) || (workers.has(me) && to === owner);
    if (!ok) return fail(res, 403, 'لا يمكنك مراسلة هذا المستخدم بخصوص هذه الوظيفة');
    const receiver = await User.findById(to);
    if (!receiver) return fail(res, 404, 'المستلم غير موجود');
    const message = await Message.create({ senderId: me, receiverId: to, jobId: String(job._id), content: content.trim() });
    if (fcm && receiver.fcmToken) {
      try {
        const sender = await User.findById(req.userId);
        await fcm.send({ token: receiver.fcmToken, notification: { title: 'رسالة جديدة', body: `من ${sender.name}: ${content.trim().slice(0, 100)}` } });
      } catch (pushError) { console.error('فشل إرسال الإشعار', pushError.message); }
    }
    res.status(201).json({ message: 'تم إرسال الرسالة', data: message });
  } catch (error) { fail(res, 500, 'تعذر إرسال الرسالة', error); }
});

// رسائل محادثة داخل وظيفة. لصاحب الوظيفة ?with=workerId ، وللعاملة المحادثة مع صاحب الوظيفة.
app.get('/jobs/:id/messages', authenticate, loadJob, async (req, res) => {
  try {
    const { owner, workers } = await jobParties(req.job);
    const me = String(req.userId);
    let other;
    if (me === owner) {
      other = String(req.query.with || '');
      if (!workers.has(other)) return fail(res, 400, 'حدد العاملة المقصودة');
    } else if (workers.has(me)) other = owner;
    else return fail(res, 403, 'لست طرفا في هذه الوظيفة');
    const msgs = await Message.find({ jobId: String(req.job._id), $or: [{ senderId: me, receiverId: other }, { senderId: other, receiverId: me }] }).sort({ timestamp: 1 }).limit(200);
    await Message.updateMany({ jobId: String(req.job._id), senderId: other, receiverId: me, isRead: false }, { isRead: true });
    const o = await User.findById(other, 'name');
    res.status(200).json({ with: { _id: other, name: o && o.name }, messages: msgs });
  } catch (error) { fail(res, 500, 'تعذر جلب الرسائل', error); }
});

// قائمة المحادثات للمستخدم: آخر رسالة لكل (وظيفة، طرف آخر) وعدد غير المقروء
app.get('/conversations', authenticate, async (req, res) => {
  try {
    const me = String(req.userId);
    const msgs = await Message.find({ $or: [{ senderId: me }, { receiverId: me }], jobId: { $ne: null } }).sort({ timestamp: -1 }).limit(500);
    const convs = new Map();
    for (const m of msgs) {
      const other = m.senderId === me ? m.receiverId : m.senderId;
      const key = `${m.jobId}:${other}`;
      if (!convs.has(key)) convs.set(key, { jobId: m.jobId, otherId: other, last: m.content, lastAt: m.timestamp, unread: 0 });
      if (m.receiverId === me && !m.isRead) convs.get(key).unread += 1;
    }
    const list = [...convs.values()].slice(0, 100);
    const users = await User.find({ _id: { $in: list.map((c) => c.otherId) } }, 'name');
    const jobs = await Job.find({ _id: { $in: list.map((c) => c.jobId) } }, 'title');
    const un = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
    const jt = Object.fromEntries(jobs.map((j) => [String(j._id), j.title]));
    res.status(200).json(list.map((c) => ({ ...c, otherName: un[c.otherId], jobTitle: jt[c.jobId] })));
  } catch (error) { fail(res, 500, 'تعذر جلب المحادثات', error); }
});

// ملخص تقييمات مستخدم
app.get('/users/:userId/ratings', authenticate, async (req, res) => {
  if (!validId(res, req.params.userId)) return;
  try {
    const rs = await Rating.find({ rateeId: req.params.userId }).sort({ _id: -1 }).limit(50);
    const avg = rs.length ? Math.round((rs.reduce((s, r) => s + r.score, 0) / rs.length) * 10) / 10 : null;
    // تقييم لكل صنعة على حدة: النجمات والمتوسط لكل فئة عملها فيها
    const ids = [...new Set(rs.map((r) => r.category).filter(Boolean))];
    const cats = ids.length ? await Category.find({ id: { $in: ids } }, 'id name') : [];
    const nameOf = Object.fromEntries(cats.map((c) => [c.id, (c.name && c.name.ar) || c.id]));
    const groups = {};
    rs.forEach((r) => { if (!r.category) return; (groups[r.category] = groups[r.category] || []).push(r.score); });
    const byCategory = Object.entries(groups).map(([id, arr]) => ({
      category: id, nameAr: nameOf[id] || id,
      average: Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10, count: arr.length,
    })).sort((a, b) => b.average - a.average || b.count - a.count);
    res.status(200).json({
      average: avg, count: rs.length, byCategory, tier: await tierOf(avg, rs.length),
      ratings: rs.map((r) => ({ _id: String(r._id), score: r.score, comment: r.comment, tags: r.tags || [], jobId: r.jobId, category: r.category || '', categoryName: nameOf[r.category] || '', flagged: !!r.flagged })),
    });
  } catch (error) { fail(res, 500, 'تعذر جلب التقييمات', error); }
});

// بلاغ على مشكلة (طرف في الوظيفة فقط)
app.post('/reports', authenticate, async (req, res) => {
  const { jobId, reportedUserId, reason, text } = req.body;
  if (!mongoose.isValidObjectId(jobId)) return fail(res, 400, 'معرف الوظيفة غير صالح');
  try {
    const job = await Job.findById(jobId);
    if (!job) return fail(res, 404, 'الوظيفة غير موجودة');
    const { owner, workers } = await jobParties(job);
    const me = String(req.userId);
    if (me !== owner && !workers.has(me)) return fail(res, 403, 'لست طرفا في هذه الوظيفة');
    if (reportedUserId !== undefined && !(reportedUserId === owner || workers.has(reportedUserId))) return fail(res, 400, 'المستخدم المبلَّغ عنه ليس طرفا في الوظيفة');
    const r = await Report.create({
      jobId: String(job._id), reporterId: me, reportedUserId,
      reason: ['no_show', 'misconduct', 'payment', 'safety', 'other'].includes(reason) ? reason : 'other',
      text: typeof text === 'string' ? text.slice(0, 1000) : '',
    });
    res.status(201).json({ message: 'وصل بلاغك وسيراجعه فريق المنصة', id: r._id });
  } catch (error) { fail(res, 500, 'تعذر إرسال البلاغ', error); }
});

// ===================== مراقبة المنصة (أدمن فقط) =====================
const requireAdmin = async (req, res, next) => {
  try {
    const u = await User.findById(req.userId);
    if (!u || u.role !== 'admin') return fail(res, 403, 'غير مصرح لك بالوصول');
    req.user = u; next();
  } catch (e) { fail(res, 500, 'حدث خطأ', e); }
};
// إعادة تعيين كلمة مرور مستخدم: الأدمن يصدر كلمة مؤقتة يعطيها له بنفسه.
// لا يُرسل شيء بالبريد بعد: لا توجد خدمة إرسال مفعّلة.
app.post('/admin/users/:id/reset-password', authenticate, requireAdmin, async (req, res) => {
  try {
    const u = await User.findById(req.params.id);
    if (!u) return fail(res, 404, 'المستخدم غير موجود');
    if (u.role === 'admin' && String(u._id) !== String(req.user._id)) return fail(res, 403, 'لا يمكن إعادة تعيين كلمة مرور مدير آخر');
    // كلمة مؤقتة تُقرأ على الهاتف: بلا حروف متشابهة (l/1، o/0)
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    let temp = '';
    for (let i = 0; i < 10; i += 1) temp += alphabet[Math.floor(Math.random() * alphabet.length)];
    u.password = await bcrypt.hash(temp, saltRounds);
    await u.save();
    res.status(200).json({ ok: true, userId: String(u._id), name: u.name || '', tempPassword: temp });
  } catch (e) { fail(res, 500, 'حدث خطأ', e); }
});

const avgOf = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null);
const countBy = (docs, key) => docs.reduce((m, d) => { m[d._id || 'none'] = d.n; return m; }, {});

// نظرة عامة: أعداد حية للمستخدمين والوظائف والفئات والتقييمات والمشاكل
app.get('/admin/overview', authenticate, requireAdmin, async (req, res) => {
  try {
    const day = 24 * 60 * 60 * 1000; const since = new Date(Date.now() - 7 * day);
    const [users, jobs, cats, newJobs, newUsers, ratings, openReports, msgs] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      Job.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Job.aggregate([{ $group: { _id: { category: '$category', section: '$section' }, n: { $sum: 1 }, open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } } } }]),
      Job.countDocuments({ createdAt: { $gte: since } }),
      User.countDocuments({ _id: { $gte: mongoose.Types.ObjectId.createFromTime(Math.floor(since.getTime() / 1000)) } }),
      Rating.find({}, 'score'),
      Report.countDocuments({ status: 'open' }),
      Message.countDocuments({ timestamp: { $gte: since } }),
    ]);
    const problems = await computeProblems();
    res.status(200).json({
      users: countBy(users), jobsByStatus: countBy(jobs),
      jobsByCategory: cats.map((c) => ({ category: c._id.category, section: c._id.section || 'services', total: c.n, open: c.open })),
      last7Days: { newJobs, newUsers, messages: msgs },
      ratings: { count: ratings.length, average: avgOf(ratings.map((r) => r.score)), low: ratings.filter((r) => r.score <= ADMIN_CFG.lowRating).length },
      openReports, problemsCount: problems.length,
      commission: await (async () => {
        const done = await Job.find({ agreedPrice: { $ne: null }, status: { $in: ['assigned', 'completed'] } }, 'agreedPrice commissionAmount status');
        return { percent: await getSetting('commissionPercent'), agreedTotal: done.reduce((a, j) => a + j.agreedPrice, 0), earned: Math.round(done.filter((j) => j.status === 'completed').reduce((a, j) => a + (j.commissionAmount || 0), 0) * 100) / 100, negativeWallets: await User.countDocuments({ walletBalance: { $lt: 0 } }) };
      })(),
      pendingDocuments: await User.countDocuments({ 'documents.status': 'pending' }),
      ikram: await (async () => {
        const ik = await Job.find({ section: 'ikram', itemsSubtotal: { $ne: null } }, 'itemsSubtotal platformEarning partnerTotal status');
        const live = ik.filter((j) => j.status !== 'cancelled');
        return {
          orders: ik.length,
          invoiced: Math.round(live.reduce((a, j) => a + (j.itemsSubtotal || 0), 0) * 100) / 100,
          earning: Math.round(live.filter((j) => j.status === 'completed').reduce((a, j) => a + (j.platformEarning || 0), 0) * 100) / 100,
          partnerTotal: Math.round(live.filter((j) => j.status === 'completed').reduce((a, j) => a + (j.partnerTotal || 0), 0) * 100) / 100,
          mode: await getSetting('ikramEarningMode'), percent: await getSetting('ikramEarningPercent'),
        };
      })(),
    });
  } catch (error) { fail(res, 500, 'تعذر جلب النظرة العامة', error); }
});

// تسجيل مقدم خدمة في إكرام: يبقى قيد المراجعة حتى يوافق الأدمن
app.post('/ikram/register', authenticate, requireRole('worker'), async (req, res) => {
  try {
    if (req.user.ikramProvider === 'approved') return fail(res, 409, 'أنت معتمد بالفعل');
    const note = typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
    if (!note) return fail(res, 400, 'اكتب نبذة عن خبرتك في خدمات إكرام');
    await User.updateOne({ _id: req.userId }, { ikramProvider: 'pending', ikramNote: note });
    res.status(201).json({ message: 'تم استلام طلبك وهو قيد مراجعة الإدارة' });
  } catch (e) { fail(res, 500, 'تعذر التسجيل', e); }
});

// ===================== إكرام: قائمة أسعار ثابتة وكشف حساب =====================
// قسم إكرام يعمل ببنود لها أسعار ثابتة: العميل يختار ما يحتاجه وكميته، والإجمالي يتجمع،
// وفي النهاية كشف حساب مفصّل. لا تفاوض ولا عروض، ولا عمولة من محفظة المزود.
app.get('/ikram/catalog', authenticate, async (req, res) => {
  try {
    await seedIkramItems();
    const [cats, items] = await Promise.all([publicCategories(), IkramItem.find({ enabled: true }).sort({ order: 1, price: 1 })]);
    const services = cats.filter((c) => c.section === 'ikram').map((c) => ({
      id: c.id, name: c.name, fields: c.fields || [], schedule: c.schedule || {},
      items: items.filter((i) => i.service === c.id).map((i) => ({ code: i.code, name: i.name.ar, nameEn: i.name.en || '', unitLabel: i.unitLabel && i.unitLabel.ar, unit: i.unit, price: i.price, minQty: i.minQty, maxQty: i.maxQty, note: i.note, market: i.market && i.market.min != null ? { min: i.market.min, max: i.market.max } : null })),
    }));
    res.status(200).json({ currency: getMarket((await User.findById(req.userId, 'country') || {}).country || DEFAULT_MARKET).currency, services });
  } catch (e) { fail(res, 500, 'تعذر جلب قائمة الأسعار', e); }
});

// إنشاء طلب إكرام من بنود القائمة: الأسعار تُحسب في الخادم من القائمة، لا من العميل
app.post('/ikram/orders', authenticate, requireRole('owner'), async (req, res) => {
  try {
    await seedIkramItems();
    const b = req.body || {};
    const category = await getCategory(b.service);
    if (!category || category.section !== 'ikram') return fail(res, 400, 'نوع خدمة إكرام غير صالح');
    if (!Array.isArray(b.items) || !b.items.length) return fail(res, 400, 'اختر بندا واحدا على الأقل من قائمة الأسعار');
    if (b.items.length > 40) return fail(res, 400, 'عدد البنود كبير');
    const codes = [...new Set(b.items.map((i) => String(i && i.code)))];
    const found = await IkramItem.find({ code: { $in: codes }, enabled: true });
    const byCode = Object.fromEntries(found.map((i) => [i.code, i]));
    // الشريك: البند الذي يملكه شريك معتمد فقط، ويظهر للعميل بنفس السعر
    const partnerIds = [...new Set(found.filter((i) => i.ownerType === 'partner' && i.partnerId).map((i) => i.partnerId))];
    const partners = partnerIds.length ? await User.find({ _id: { $in: partnerIds } }, 'name partnerStatus partnerCompany') : [];
    const pMap = Object.fromEntries(partners.map((p) => [String(p._id), p]));
    const lines = [];
    for (const it of b.items) {
      const item = byCode[String(it && it.code)];
      if (!item) return fail(res, 400, 'بند غير متاح في القائمة');
      if (item.service !== category.id) return fail(res, 400, `البند «${item.name.ar}» لا يخص هذه الخدمة`);
      const qty = Number(it.qty);
      const min = Math.max(1, item.minQty || 1); const max = Math.min(item.maxQty || 50, 1000);
      if (!Number.isInteger(qty) || qty < min || qty > max) return fail(res, 400, `كمية غير صالحة للبند «${item.name.ar}»`);
      let ownerType = 'platform'; let partnerId = null; let partnerName = ''; let cost = item.cost || 0;
      if (item.ownerType === 'partner') {
        const p = item.partnerId ? pMap[item.partnerId] : null;
        if (!p || p.partnerStatus !== 'approved') return fail(res, 400, `بند «${item.name.ar}» يقدمه شريك غير معتمد الآن`);
        ownerType = 'partner'; partnerId = String(p._id); partnerName = p.partnerCompany || p.name; cost = 0;
      }
      lines.push({ code: item.code, nameAr: item.name.ar, unitLabel: item.unitLabel && item.unitLabel.ar, price: item.price, fee: item.fee || 0, qty, total: Math.round(item.price * qty * 100) / 100, ownerType, partnerId, partnerName, cost });
    }
    let startsAtVal;
    const hasStart = b.startsAt !== undefined && b.startsAt !== null && b.startsAt !== '';
    if (category.schedule.startsAt === 'required' && !hasStart) return fail(res, 400, 'موعد البدء مطلوب');
    if (hasStart && category.schedule.startsAt !== 'none') {
      startsAtVal = new Date(b.startsAt);
      if (Number.isNaN(startsAtVal.getTime())) return fail(res, 400, 'موعد البدء غير صالح');
      if (startsAtVal.getTime() < Date.now() - 60 * 1000) return fail(res, 400, 'موعد البدء يجب أن يكون في المستقبل');
    }
    const det = validateDetails(category, b.details);
    if (det.error) return fail(res, 400, det.error);
    const lat = b.location && b.location.lat != null ? Number(b.location.lat) : null;
    const lng = b.location && b.location.lng != null ? Number(b.location.lng) : null;
    if ((lat !== null && !(lat >= -90 && lat <= 90)) || (lng !== null && !(lng >= -180 && lng <= 180))) return fail(res, 400, 'الموقع غير صالح');
    const market = getMarket(req.user.country) || getMarket(DEFAULT_MARKET);
    const loc = lat !== null && lng !== null ? { lat, lng } : { lat: market.defaultCity.lat, lng: market.defaultCity.lng };
    const money = await ikramEarning(lines);
    const invoiceNo = await nextInvoiceNo();
    const job = await Job.create({
      title: (typeof b.title === 'string' && b.title.trim() ? b.title.trim() : category.name.ar).slice(0, 200),
      description: typeof b.description === 'string' ? b.description.slice(0, 2000) : '',
      category: category.id, section: 'ikram', details: det.value, priceBasis: category.priceBasis,
      startsAt: startsAtVal, salary: money.subtotal, items: money.lines, itemsSubtotal: money.subtotal,
      platformEarning: money.earning, partnerTotal: money.partnerTotal, earningMode: money.mode, invoiceNo, invoiceIssuedAt: new Date(),
      ownerId: String(req.userId), location: loc, country: market.code, currency: market.currency,
    });
    res.status(201).json({ message: 'تم إنشاء طلب إكرام', job });
  } catch (e) { fail(res, 500, 'تعذر إنشاء الطلب', e); }
});

// إسناد طلب إكرام لمقدم خدمة معتمد (بلا تفاوض: السعر من القائمة)
app.post('/ikram/orders/:id/assign', authenticate, loadJob, ownerOnly, async (req, res) => {
  const { workerId } = req.body || {};
  if (!validId(res, workerId)) return;
  if (req.job.section !== 'ikram') return fail(res, 400, 'هذا الإجراء لطلبات إكرام');
  if (req.job.status !== 'open') return fail(res, 409, 'الطلب لم يعد مفتوحا');
  try {
    const w = await User.findById(workerId, 'role ikramProvider suspended');
    if (!w || w.role !== 'worker') return fail(res, 404, 'مقدم الخدمة غير موجود');
    if (w.suspended) return fail(res, 403, 'حساب مقدم الخدمة موقوف');
    if (w.ikramProvider !== 'approved') return fail(res, 403, 'مقدم الخدمة غير معتمد في إكرام');
    const upd = await Job.findOneAndUpdate({ _id: req.job._id, status: 'open' }, { $set: { status: 'assigned', assignedWorkerId: String(w._id), assignedAt: new Date() } }, { new: true });
    if (!upd) return fail(res, 409, 'الطلب لم يعد مفتوحا');
    await Application.updateMany({ jobId: String(req.job._id), status: 'pending' }, { status: 'rejected' });
    res.status(200).json({ message: 'تم إسناد الطلب', job: upd });
  } catch (e) { fail(res, 500, 'تعذر الإسناد', e); }
});

// كشوف الشريك: كل طلب فيه بند له، مع بنوده وحصته. سعر العميل واحد لا يتغير.
app.get('/ikram/partner/orders', authenticate, async (req, res) => {
  const uid = String(req.userId);
  try {
    const me = await User.findById(uid, 'partnerStatus');
    if (!me || me.partnerStatus !== 'approved') return fail(res, 403, 'هذا لحساب شريك إكرام المعتمد');
    const r2 = (x) => Math.round(x * 100) / 100;
    const jobs = await Job.find({ section: 'ikram', 'items.partnerId': uid }, 'invoiceNo title items status createdAt currency completedAt').sort({ _id: -1 }).limit(100);
    res.status(200).json(jobs.map((j) => {
      const mine = (j.items || []).filter((l) => l.partnerId === uid);
      return {
        jobId: String(j._id), invoiceNo: j.invoiceNo, title: j.title, status: j.status,
        createdAt: j.createdAt, completedAt: j.completedAt, currency: j.currency, items: mine,
        total: r2(mine.reduce((a, l) => a + l.total, 0)),
        share: r2(mine.reduce((a, l) => a + (l.partnerShare || 0), 0)),
      };
    }));
  } catch (e) { fail(res, 500, 'تعذر جلب كشوف الشريك', e); }
});

// كشف حساب إكرام: بنود وأسعار وإجمالي ورقم كشف. كسب المنصة لا يظهر لغير الأدمن.
app.get('/ikram/orders/:id/invoice', authenticate, loadJob, async (req, res) => {
  const job = req.job; const uid = String(req.userId);
  try {
    const viewer = await User.findById(uid, 'role');
    const isAdmin = !!viewer && viewer.role === 'admin';
    if (job.section !== 'ikram') return fail(res, 400, 'هذا الطلب ليس من قسم إكرام');
    const all = job.items || [];
    const isPartner = all.some((l) => l.partnerId && l.partnerId === uid);
    if (String(job.ownerId) !== uid && job.assignedWorkerId !== uid && !isAdmin && !isPartner) return fail(res, 403, 'كشف الحساب لصاحب الطلب والمُسند له والشريك والإدارة فقط');
    const cat = await Category.findOne({ id: job.category });
    const owner = await User.findById(job.ownerId, 'name phone');
    const worker = job.assignedWorkerId ? await User.findById(job.assignedWorkerId, 'name phone') : null;
    const r2 = (x) => Math.round(x * 100) / 100;
    // الشريك يرى بنوده وحصته فقط. العميل يرى بندا وسعرا واحدا في كل الحالات.
    const items = isPartner && !isAdmin ? all.filter((l) => l.partnerId === uid) : all;
    const subtotal = r2(items.reduce((a, l) => a + l.total, 0));
    res.status(200).json({
      jobId: String(job._id), invoiceNo: job.invoiceNo, issuedAt: job.invoiceIssuedAt || job.createdAt,
      service: cat ? cat.name.ar : job.category, title: job.title, status: job.status, currency: job.currency,
      clientName: owner ? owner.name : '', clientPhone: owner ? owner.phone : '',
      providerName: worker ? worker.name : '', providerPhone: worker ? worker.phone : '',
      items, subtotal, total: subtotal,
      ...(isAdmin || isPartner ? { partnerShare: r2(items.reduce((a, l) => a + (l.partnerShare || 0), 0)) } : {}),
      ...(isAdmin ? { platformEarning: job.platformEarning, partnerTotal: job.partnerTotal, earningMode: job.earningMode } : {}),
    });
  } catch (e) { fail(res, 500, 'تعذر جلب كشف الحساب', e); }
});

// إدارة المستخدمين (أدمن): إيقاف، توثيق، اعتماد مقدمي إكرام
const adminUserAction = (path, build) => app.put(path, authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  try {
    const target = await User.findById(req.params.id);
    if (!target) return fail(res, 404, 'المستخدم غير موجود');
    if (target.role === 'admin') return fail(res, 400, 'لا يمكن تعديل حساب أدمن');
    const upd = build(req.body, target);
    if (!upd) return fail(res, 400, 'قيمة غير صالحة');
    await User.updateOne({ _id: target._id }, upd);
    res.status(200).json({ message: 'تم' });
  } catch (e) { fail(res, 500, 'تعذر التنفيذ', e); }
});
adminUserAction('/admin/users/:id/suspend', (b) => (typeof b.suspended === 'boolean' ? { suspended: b.suspended } : null));
adminUserAction('/admin/users/:id/verify', (b) => (typeof b.verified === 'boolean' ? { verified: b.verified } : null));
adminUserAction('/admin/users/:id/ikram', (b, t) => (['approved', 'rejected'].includes(b.status) && t.ikramProvider !== 'none' ? { ikramProvider: b.status } : null));
adminUserAction('/admin/users/:id/partner', (b, t) => (['approved', 'rejected'].includes(b.status) && t.partnerStatus !== 'none' ? { partnerStatus: b.status } : null));

// مستندات الاعتماد (مقدم الخدمة)
app.post('/documents', jsonDocs, authenticate, requireRole('worker'), async (req, res) => {
  try {
    const { DOC_TYPES, MAX_IMAGE_CHARS } = require('./config/documents');
    const { type, title, years, imageData } = req.body || {};
    if (!DOC_TYPES[type]) return fail(res, 400, 'نوع المستند غير صالح');
    if (typeof imageData !== 'string' || !/^data:image\/(png|jpeg|jpg|webp);base64,/.test(imageData) || imageData.length > MAX_IMAGE_CHARS) return fail(res, 400, 'أرفق صورة واضحة للمستند (png أو jpeg، أقل من نحو 500 كيلوبايت)');
    let y = null;
    if (DOC_TYPES[type].needsYears) { y = Number(years); if (!Number.isFinite(y) || y < 0 || y > 60) return fail(res, 400, 'اكتب سنوات الخبرة'); }
    const u = await User.findById(req.userId);
    if (u.documents.some((d) => d.type === type && d.status === 'approved')) return fail(res, 409, 'هذا المستند معتمد بالفعل');
    u.documents = u.documents.filter((d) => d.type !== type); // إعادة رفع تستبدل المرفوض أو المعلق
    u.documents.push({ type, title: typeof title === 'string' ? title.slice(0, 100) : '', years: y, imageData });
    await u.save();
    res.status(201).json({ message: 'تم استلام المستند وهو قيد مراجعة الإدارة' });
  } catch (e) { fail(res, 500, 'تعذر رفع المستند', e); }
});
app.get('/documents', authenticate, requireRole('worker'), async (req, res) => {
  res.status(200).json(req.user.documents.map((d) => ({ _id: d._id, type: d.type, title: d.title, years: d.years, status: d.status, adminNote: d.adminNote, createdAt: d.createdAt })));
});

// الأدمن: مراجعة المستندات
app.get('/admin/documents', authenticate, requireAdmin, async (req, res) => {
  try {
    const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
    const users = await User.find({ 'documents.status': status }, 'name email documents');
    const out = [];
    users.forEach((u) => u.documents.filter((d) => d.status === status).forEach((d) => out.push({ userId: String(u._id), userName: u.name, email: u.email, docId: String(d._id), type: d.type, title: d.title, years: d.years, status: d.status, createdAt: d.createdAt })));
    res.status(200).json(out.sort((a, b) => a.createdAt - b.createdAt));
  } catch (e) { fail(res, 500, 'تعذر جلب المستندات', e); }
});
app.get('/admin/documents/:userId/:docId', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.userId) || !validId(res, req.params.docId)) return;
  try {
    const u = await User.findById(req.params.userId).select('+documents.imageData');
    const d = u && u.documents.id(req.params.docId);
    if (!d) return fail(res, 404, 'المستند غير موجود');
    res.status(200).json({ userId: String(u._id), userName: u.name, docId: String(d._id), type: d.type, title: d.title, years: d.years, status: d.status, adminNote: d.adminNote, imageData: d.imageData });
  } catch (e) { fail(res, 500, 'تعذر جلب المستند', e); }
});
app.put('/admin/documents/:userId/:docId', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.userId) || !validId(res, req.params.docId)) return;
  if (!['approved', 'rejected'].includes(req.body.status)) return fail(res, 400, 'القرار غير صالح');
  try {
    const u = await User.findById(req.params.userId);
    const d = u && u.documents.id(req.params.docId);
    if (!d) return fail(res, 404, 'المستند غير موجود');
    d.status = req.body.status; d.adminNote = typeof req.body.note === 'string' ? req.body.note.slice(0, 300) : '';
    await u.save();
    res.status(200).json({ message: 'تم' });
  } catch (e) { fail(res, 500, 'تعذر الحفظ', e); }
});

// المحفظة: رصيد مقدم الخدمة وحركاته. الشحن يسجله الأدمن بعد استلام المبلغ (لا بوابة دفع بعد).
app.get('/wallet', authenticate, requireRole('worker'), async (req, res) => {
  const tx = await WalletTx.find({ userId: String(req.userId) }).sort({ createdAt: -1, _id: -1 }).limit(50);
  const g = await walletGate(req.userId);
  res.status(200).json({ balance: g.balance, commissionPercent: await getSetting('commissionPercent'), firstJobsLeft: g.waiverLeft, firstJobsPercent: await getSetting('firstJobsPercent'), blocked: g.blocked, transactions: tx });
});
app.get('/admin/users/:id/wallet', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  const u = await User.findById(req.params.id, 'name role walletBalance');
  if (!u || u.role !== 'worker') return fail(res, 404, 'مقدم الخدمة غير موجود');
  const tx = await WalletTx.find({ userId: String(u._id) }).sort({ createdAt: -1, _id: -1 }).limit(100);
  res.status(200).json({ name: u.name, balance: u.walletBalance, blocked: (await walletGate(u._id)).blocked, transactions: tx });
});
app.put('/admin/users/:id/wallet', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  const amount = req.body.amount;
  if (!(typeof amount === 'number' && Number.isFinite(amount) && amount !== 0 && Math.abs(amount) <= 1000000)) return fail(res, 400, 'المبلغ غير صالح');
  try {
    const t = await User.findById(req.params.id, 'role');
    if (!t || t.role !== 'worker') return fail(res, 404, 'مقدم الخدمة غير موجود');
    const balance = await walletMove(t._id, amount, { type: amount > 0 ? 'topup' : 'adjustment', note: typeof req.body.note === 'string' ? req.body.note.slice(0, 200) : '', byAdminId: String(req.userId) });
    res.status(200).json({ balance });
  } catch (e) { fail(res, 500, 'تعذر تحديث المحفظة', e); }
});

// إعدادات المنصة (أدمن): نسبة العمولة بلا قيمة مخبأة في الكود
app.get('/admin/settings', authenticate, requireAdmin, async (req, res) => {
  res.status(200).json({ commissionPercent: await getSetting('commissionPercent'), commissionBase: await getSetting('commissionBase'), firstJobsCount: await getSetting('firstJobsCount'), firstJobsPercent: await getSetting('firstJobsPercent'), ikramEarningMode: await getSetting('ikramEarningMode'), ikramEarningPercent: await getSetting('ikramEarningPercent'), shopCommissionPercent: await getSetting('shopCommissionPercent'), shopSettlementMode: await getSetting('shopSettlementMode'), tiers: { bronze: [await getSetting('tierBronzeAvg'), await getSetting('tierBronzeCount')], gold: [await getSetting('tierGoldAvg'), await getSetting('tierGoldCount')], cup: [await getSetting('tierCupAvg'), await getSetting('tierCupCount')] } });
});
app.put('/admin/settings', authenticate, requireAdmin, async (req, res) => {
  const b = req.body || {}; const set = {};
  const pct = (v) => typeof v === 'number' && v >= 0 && v <= 50;
  if (b.commissionPercent !== undefined) { if (!pct(b.commissionPercent)) return fail(res, 400, 'نسبة العمولة رقم بين 0 و50'); set.commissionPercent = b.commissionPercent; }
  if (b.firstJobsPercent !== undefined) { if (!pct(b.firstJobsPercent)) return fail(res, 400, 'نسبة عمولة الأعمال الأولى رقم بين 0 و50'); set.firstJobsPercent = b.firstJobsPercent; }
  if (b.firstJobsCount !== undefined) { if (!(Number.isInteger(b.firstJobsCount) && b.firstJobsCount >= 0 && b.firstJobsCount <= 100)) return fail(res, 400, 'عدد الأعمال الأولى رقم صحيح بين 0 و100'); set.firstJobsCount = b.firstJobsCount; }
  const tierKeys = ['tierBronzeAvg', 'tierGoldAvg', 'tierCupAvg'];
  for (const k of tierKeys) if (b[k] !== undefined) { const v = Number(b[k]); if (!(v >= 0 && v <= 5)) return fail(res, 400, 'حد الرتبة رقم بين 0 و5'); set[k] = v; }
  const tierCounts = ['tierBronzeCount', 'tierGoldCount', 'tierCupCount'];
  for (const k of tierCounts) if (b[k] !== undefined) { const v = Number(b[k]); if (!(Number.isInteger(v) && v >= 0 && v <= 1000)) return fail(res, 400, 'عدد تقييمات الرتبة رقم صحيح'); set[k] = v; }
  if (b.shopSettlementMode !== undefined) { if (!['accrued', 'wallet', 'invoice'].includes(b.shopSettlementMode)) return fail(res, 400, 'طريقة تسوية المحلات: accrued أو wallet أو invoice'); set.shopSettlementMode = b.shopSettlementMode; }
  if (b.shopCommissionPercent !== undefined) { if (!pct(b.shopCommissionPercent)) return fail(res, 400, 'نسبة المحلات رقم بين 0 و50'); set.shopCommissionPercent = b.shopCommissionPercent; }
  if (b.commissionBase !== undefined) { if (!['labour', 'total'].includes(b.commissionBase)) return fail(res, 400, 'قاعدة العمولة: labour أو total'); set.commissionBase = b.commissionBase; }
  if (b.ikramEarningMode !== undefined) { if (!['percent', 'per_item'].includes(b.ikramEarningMode)) return fail(res, 400, 'طريقة كسب إكرام: percent أو per_item'); set.ikramEarningMode = b.ikramEarningMode; }
  if (b.ikramEarningPercent !== undefined) { if (!pct(b.ikramEarningPercent)) return fail(res, 400, 'نسبة كسب إكرام رقم بين 0 و50'); set.ikramEarningPercent = b.ikramEarningPercent; }
  if (!Object.keys(set).length) return fail(res, 400, 'لا إعدادات للتحديث');
  for (const [key, value] of Object.entries(set)) await Setting.updateOne({ key }, { value }, { upsert: true });
  res.status(200).json({ commissionPercent: await getSetting('commissionPercent'), commissionBase: await getSetting('commissionBase'), firstJobsCount: await getSetting('firstJobsCount'), firstJobsPercent: await getSetting('firstJobsPercent'), ikramEarningMode: await getSetting('ikramEarningMode'), ikramEarningPercent: await getSetting('ikramEarningPercent'), shopCommissionPercent: await getSetting('shopCommissionPercent'), shopSettlementMode: await getSetting('shopSettlementMode'), tiers: { bronze: [await getSetting('tierBronzeAvg'), await getSetting('tierBronzeCount')], gold: [await getSetting('tierGoldAvg'), await getSetting('tierGoldCount')], cup: [await getSetting('tierCupAvg'), await getSetting('tierCupCount')] } });
});

// الوظائف الحية مع المالك والعاملة وعدد المتقدمين
app.get('/admin/jobs', authenticate, requireAdmin, async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1); const limit = 30;
  const filter = {};
  if (['open', 'assigned', 'completed', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
  if (typeof req.query.category === 'string' && req.query.category.length < 40) filter.category = req.query.category;
  if (['services', 'ikram'].includes(req.query.section)) filter.section = req.query.section === 'ikram' ? 'ikram' : { $ne: 'ikram' };
  try {
    const jobs = await Job.find(filter).sort({ _id: -1 }).skip((page - 1) * limit).limit(limit);
    const ids = jobs.map((j) => String(j._id));
    const [apps, users] = await Promise.all([
      Application.aggregate([{ $match: { jobId: { $in: ids } } }, { $group: { _id: '$jobId', n: { $sum: 1 } } }]),
      User.find({ _id: { $in: [...new Set(jobs.flatMap((j) => [j.ownerId, j.assignedWorkerId].filter(Boolean)))] } }, 'name'),
    ]);
    const an = Object.fromEntries(apps.map((a) => [a._id, a.n])); const nm = Object.fromEntries(users.map((u) => [String(u._id), u.name]));
    res.status(200).json(jobs.map((j) => ({
      _id: j._id, title: j.title, category: j.category, section: j.section || 'services', status: j.status, salary: j.salary, currency: j.currency, priceBasis: j.priceBasis,
      startsAt: j.startsAt, createdAt: j.createdAt, ownerName: nm[j.ownerId], assignedWorkerName: j.assignedWorkerId ? nm[j.assignedWorkerId] : null, applicants: an[String(j._id)] || 0,
    })));
  } catch (error) { fail(res, 500, 'تعذر جلب الوظائف', error); }
});

// المستخدمون مع التقييمات وعدد الوظائف (بلا كلمات مرور أو رموز)
app.get('/admin/users', authenticate, requireAdmin, async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1); const limit = 30;
  const filter = {};
  if (['owner', 'worker', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (['pending', 'approved', 'rejected'].includes(req.query.ikramProvider)) filter.ikramProvider = req.query.ikramProvider;
  if (typeof req.query.q === 'string' && req.query.q.trim()) filter.name = { $regex: req.query.q.slice(0, 50).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  try {
    const users = await User.find(filter, 'name email role country walletBalance suspended verified ikramProvider ikramNote').sort({ _id: -1 }).skip((page - 1) * limit).limit(limit);
    const ids = users.map((u) => String(u._id));
    const [rs, owned, done] = await Promise.all([
      Rating.aggregate([{ $match: { rateeId: { $in: ids } } }, { $group: { _id: '$rateeId', avg: { $avg: '$score' }, n: { $sum: 1 } } }]),
      Job.aggregate([{ $match: { ownerId: { $in: ids } } }, { $group: { _id: '$ownerId', n: { $sum: 1 } } }]),
      Job.aggregate([{ $match: { assignedWorkerId: { $in: ids }, status: 'completed' } }, { $group: { _id: '$assignedWorkerId', n: { $sum: 1 } } }]),
    ]);
    const R = Object.fromEntries(rs.map((r) => [r._id, r])); const O = Object.fromEntries(owned.map((r) => [r._id, r.n])); const D = Object.fromEntries(done.map((r) => [r._id, r.n]));
    res.status(200).json(users.map((u) => ({
      _id: u._id, name: u.name, email: u.email, role: u.role, country: u.country, walletBalance: u.walletBalance, suspended: u.suspended, verified: u.verified, ikramProvider: u.ikramProvider, ikramNote: u.ikramNote,
      partnerStatus: u.partnerStatus, partnerCompany: u.partnerCompany,
      ratingAverage: R[String(u._id)] ? Math.round(R[String(u._id)].avg * 10) / 10 : null, ratingCount: R[String(u._id)] ? R[String(u._id)].n : 0,
      jobsPosted: O[String(u._id)] || 0, jobsCompleted: D[String(u._id)] || 0,
    })));
  } catch (error) { fail(res, 500, 'تعذر جلب المستخدمين', error); }
});

// إدارة الفئات (أدمن): كل الفئات، إضافة فئة، تعديل أو تعطيل. لا حذف لأن الوظائف القديمة تشير إليها.
app.get('/admin/categories', authenticate, requireAdmin, async (req, res) => {
  try { await seedCategories(); res.status(200).json({ priceBases: PRICE_BASES, categories: (await Category.find().sort({ order: 1 })).map((c) => ({ section: 'services', ...c.toObject() })) }); } catch (e) { fail(res, 500, 'تعذر جلب الفئات', e); }
});
app.post('/admin/categories', authenticate, requireAdmin, async (req, res) => {
  const v = validateDefinition(req.body);
  if (v.error) return fail(res, 400, v.error);
  try {
    await seedCategories();
    if (await Category.findOne({ id: v.value.id })) return fail(res, 409, 'معرف الفئة مستخدم');
    const order = (await Category.countDocuments()) + 1;
    const c = await Category.create({ enabled: true, order, ...v.value });
    res.status(201).json({ message: 'تمت إضافة الفئة', category: c });
  } catch (e) { fail(res, 500, 'تعذر إضافة الفئة', e); }
});
app.put('/admin/categories/:catId', authenticate, requireAdmin, async (req, res) => {
  const body = { ...req.body }; delete body.id; // المعرف ثابت
  const v = validateDefinition(body, { partial: true });
  if (v.error) return fail(res, 400, v.error);
  try {
    const c = await Category.findOneAndUpdate({ id: req.params.catId }, { $set: v.value }, { new: true });
    if (!c) return fail(res, 404, 'الفئة غير موجودة');
    res.status(200).json({ message: 'تم تحديث الفئة', category: c });
  } catch (e) { fail(res, 500, 'تعذر تحديث الفئة', e); }
});

// شركاء إكرام: مغسلة، بائع كفن وخشب، قاعة عزاء، خدمات دفن. يعتمدهم الأدمن، ويُسند لكل بند شريكه.
app.post('/ikram/partners/register', authenticate, requireRole('worker'), async (req, res) => {
  const company = typeof req.body.company === 'string' ? req.body.company.trim().slice(0, 100) : '';
  const note = typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  if (!company) return fail(res, 400, 'اكتب اسم المؤسسة');
  try {
    if (req.user.partnerStatus === 'approved') return fail(res, 409, 'أنت شريك معتمد بالفعل');
    await User.updateOne({ _id: req.userId }, { partnerStatus: 'pending', partnerCompany: company, partnerNote: note });
    res.status(201).json({ message: 'تم استلام طلب الشراكة وهو قيد مراجعة الإدارة' });
  } catch (e) { fail(res, 500, 'تعذر التسجيل', e); }
});
app.get('/admin/partners', authenticate, requireAdmin, async (req, res) => {
  try {
    const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : null;
    const users = await User.find({ partnerStatus: status || { $ne: 'none' } }, 'name email phone partnerStatus partnerCompany partnerNote').limit(200);
    const counts = await IkramItem.aggregate([{ $match: { ownerType: 'partner' } }, { $group: { _id: '$partnerId', n: { $sum: 1 } } }]);
    const byPartner = Object.fromEntries(counts.map((c) => [c._id, c.n]));
    res.status(200).json(users.map((u) => ({ _id: String(u._id), name: u.name, email: u.email, company: u.partnerCompany, note: u.partnerNote, status: u.partnerStatus, items: byPartner[String(u._id)] || 0 })));
  } catch (e) { fail(res, 500, 'تعذر جلب الشركاء', e); }
});

// إدارة بنود إكرام وأسعارها (أدمن): لا حذف، بل تعطيل، لأن الطلبات القديمة تشير إليها.
app.get('/admin/ikram-items', authenticate, requireAdmin, async (req, res) => {
  try {
    await seedIkramItems();
    const cats = await Category.find({ section: 'ikram' }, 'id name');
    const nm = Object.fromEntries(cats.map((c) => [c.id, c.name.ar]));
    const items = await IkramItem.find().sort({ service: 1, order: 1, price: 1 });
    const pids = [...new Set(items.filter((i) => i.partnerId).map((i) => i.partnerId))];
    const partners = pids.length ? await User.find({ _id: { $in: pids } }, 'name partnerCompany') : [];
    const pn = Object.fromEntries(partners.map((p) => [String(p._id), p.partnerCompany || p.name]));
    res.status(200).json({ items: items.map((i) => ({ ...i.toObject(), serviceName: nm[i.service] || i.service, partnerName: i.partnerId ? pn[i.partnerId] || 'شريك محذوف' : null })) });
  } catch (e) { fail(res, 500, 'تعذر جلب البنود', e); }
});
app.post('/admin/ikram-items', authenticate, requireAdmin, async (req, res) => {
  const b = req.body || {};
  const code = typeof b.code === 'string' ? b.code.trim().toLowerCase().slice(0, 40) : '';
  if (!/^[a-z0-9_]{3,40}$/.test(code)) return fail(res, 400, 'المعرّف بحروف لاتبية صغيرة وأرقام وشرطة سفلية (3 إلى 40 حرفا)');
  if (typeof b.nameAr !== 'string' || !b.nameAr.trim()) return fail(res, 400, 'اسم البند مطلوب');
  const price = Number(b.price);
  if (!Number.isFinite(price) || price < 0 || price > 1000000) return fail(res, 400, 'السعر غير صالح');
  try {
    const cat = await Category.findOne({ id: b.service, section: 'ikram' });
    if (!cat) return fail(res, 400, 'خدمة إكرام غير صالحة');
    if (await IkramItem.findOne({ code })) return fail(res, 409, 'المعرّف مستخدم');
    const item = await IkramItem.create({ code, service: b.service, name: { ar: b.nameAr.trim().slice(0, 100) }, unit: typeof b.unit === 'string' ? b.unit : 'case', unitLabel: { ar: typeof b.unitLabel === 'string' ? b.unitLabel.slice(0, 40) : 'الحالة' }, price, fee: Number(b.fee) >= 0 ? Number(b.fee) : Math.round(price * 0.1), minQty: 1, maxQty: Number(b.maxQty) > 0 ? Number(b.maxQty) : 50, order: (await IkramItem.countDocuments({ service: b.service })) + 1 });
    res.status(201).json({ message: 'تمت إضافة البند', item });
  } catch (e) { fail(res, 500, 'تعذر إضافة البند', e); }
});
app.put('/admin/ikram-items/:code', authenticate, requireAdmin, async (req, res) => {
  const b = req.body || {}; const set = {};
  if (b.price !== undefined) { const p = Number(b.price); if (!Number.isFinite(p) || p < 0 || p > 1000000) return fail(res, 400, 'السعر غير صالح'); set.price = p; }
  if (b.fee !== undefined) { const f = Number(b.fee); if (!Number.isFinite(f) || f < 0 || f > 1000000) return fail(res, 400, 'الهامش غير صالح'); set.fee = f; }
  if (b.enabled !== undefined) set.enabled = !!b.enabled;
  if (b.cost !== undefined) { const c = Number(b.cost); if (!Number.isFinite(c) || c < 0 || c > 1000000) return fail(res, 400, 'التكلفة غير صالحة'); set.cost = c; }
  if (b.ownerType !== undefined) {
    if (!['platform', 'partner'].includes(b.ownerType)) return fail(res, 400, 'ملكية البند: platform أو partner');
    set.ownerType = b.ownerType;
    if (b.ownerType === 'platform') { set.partnerId = null; }
  }
  if (b.partnerId !== undefined) {
    if (b.partnerId === null || b.partnerId === '') set.partnerId = null;
    else {
      if (!validId(res, b.partnerId)) return;
      const p = await User.findById(b.partnerId, 'partnerStatus partnerCompany name');
      if (!p || p.partnerStatus !== 'approved') return fail(res, 400, 'الشريك غير معتمد');
      set.partnerId = String(p._id); set.ownerType = 'partner';
    }
  }
  if (b.nameAr !== undefined) { if (typeof b.nameAr !== 'string' || !b.nameAr.trim()) return fail(res, 400, 'اسم البند مطلوب'); set['name.ar'] = b.nameAr.trim().slice(0, 100); }
  if (b.unitLabel !== undefined) set['unitLabel.ar'] = String(b.unitLabel).slice(0, 40);
  if (b.order !== undefined) set.order = Number(b.order) || 0;
  if (!Object.keys(set).length) return fail(res, 400, 'لا تغييرات');
  try {
    const item = await IkramItem.findOneAndUpdate({ code: req.params.code }, { $set: set }, { new: true });
    if (!item) return fail(res, 404, 'البند غير موجود');
    res.status(200).json({ message: 'تم تحديث البند', item });
  } catch (e) { fail(res, 500, 'تعذر تحديث البند', e); }
});

// ما يحتاج انتباها: قواعد بعتبات قابلة للتعديل من config/admin.js، وبلاغات المستخدمين
async function computeProblems() {
  const hour = 60 * 60 * 1000; const now = Date.now(); const out = [];
  const stale = await Job.find({ status: 'open', $or: [
    { section: { $ne: 'ikram' }, createdAt: { $lte: new Date(now - ADMIN_CFG.staleOpenHours * hour) } },
    { section: 'ikram', createdAt: { $lte: new Date(now - ADMIN_CFG.ikramStaleHours * hour) } }, // إكرام عاجل: مهلة أقصر
  ] }, 'title category section createdAt').limit(100);
  if (stale.length) {
    const withApps = new Set((await Application.distinct('jobId', { jobId: { $in: stale.map((j) => String(j._id)) } })));
    stale.filter((j) => !withApps.has(String(j._id))).forEach((j) => out.push({ type: 'stale_open', severity: j.section === 'ikram' ? 'high' : 'medium', jobId: String(j._id), title: j.title, section: j.section, text: j.section === 'ikram' ? `طلب إكرام بلا رد منذ أكثر من ${ADMIN_CFG.ikramStaleHours} ساعات` : `وظيفة مفتوحة منذ أكثر من ${ADMIN_CFG.staleOpenHours} ساعة بلا متقدمات` }));
  }
  const long = await Job.find({ status: 'assigned', assignedAt: { $lte: new Date(now - ADMIN_CFG.longAssignedDays * 24 * hour) } }, 'title').limit(100);
  long.forEach((j) => out.push({ type: 'long_assigned', severity: 'medium', jobId: String(j._id), title: j.title, text: `وظيفة مُسندة منذ أكثر من ${ADMIN_CFG.longAssignedDays} أيام ولم تُكمل` }));
  const low = await Rating.find({ score: { $lte: ADMIN_CFG.lowRating } }).sort({ _id: -1 }).limit(50);
  low.forEach((r) => out.push({ type: 'low_rating', severity: 'medium', jobId: r.jobId, userId: r.rateeId, text: `تقييم ${r.score} من 5${r.comment ? `: ${r.comment}` : ''}` }));
  const cancels = await Job.aggregate([{ $match: { status: 'cancelled' } }, { $group: { _id: '$ownerId', n: { $sum: 1 } } }, { $match: { n: { $gte: ADMIN_CFG.repeatCancelCount } } }]);
  cancels.forEach((c) => out.push({ type: 'repeat_cancel', severity: 'low', userId: c._id, text: `ألغى ${c.n} وظائف` }));
  const reports = await Report.find({ status: 'open' }).sort({ _id: -1 }).limit(100);
  const disputes = await Job.find({ disputed: true, status: 'assigned' }, 'title disputeReason');
  disputes.forEach((j) => out.push({ type: 'dispute', severity: 'high', jobId: String(j._id), title: j.title, text: `نزاع: ${j.disputeReason}` }));
  reports.forEach((r) => out.push({ type: 'report', severity: r.reason === 'safety' ? 'high' : 'medium', reportId: String(r._id), jobId: r.jobId, userId: r.reportedUserId, reason: r.reason, text: r.text || 'بلاغ من مستخدم' }));
  const rank = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
app.get('/admin/problems', authenticate, requireAdmin, async (req, res) => {
  try { res.status(200).json(await computeProblems()); } catch (error) { fail(res, 500, 'تعذر جلب المشاكل', error); }
});

// حسم نزاع (أدمن): نجحت المهمة فتُكمل وتُخصم العمولة، أو فشلت فتُلغى بلا خصم
app.put('/admin/jobs/:id/dispute', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  if (!['completed', 'cancelled'].includes(req.body.outcome)) return fail(res, 400, 'القرار: completed أو cancelled');
  try {
    const job = await Job.findOneAndUpdate({ _id: req.params.id, status: 'assigned', disputed: true },
      { $set: { status: req.body.outcome, disputed: false, ...(req.body.outcome === 'completed' ? { completedAt: new Date() } : {}) } }, { new: true });
    if (!job) return fail(res, 404, 'لا نزاع مفتوح على هذه الوظيفة');
    const charged = req.body.outcome === 'completed' ? await chargeCommission(job) : false;
    res.status(200).json({ message: 'تم الحسم', charged });
  } catch (e) { fail(res, 500, 'تعذر الحسم', e); }
});

// إغلاق بلاغ مع ملاحظة
app.put('/admin/reports/:id/resolve', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  try {
    const r = await Report.findByIdAndUpdate(req.params.id, { status: 'resolved', adminNote: typeof req.body.note === 'string' ? req.body.note.slice(0, 500) : '' }, { new: true });
    if (!r) return fail(res, 404, 'البلاغ غير موجود');
    res.status(200).json({ message: 'تم إغلاق البلاغ' });
  } catch (error) { fail(res, 500, 'تعذر إغلاق البلاغ', error); }
});

// تخزين رمز FCM الخاص بالإشعارات
app.post('/notifications/token', authenticate, async (req, res) => {
 const { fcmToken } = req.body;
 if (typeof fcmToken !== 'string' || !fcmToken || fcmToken.length > 4096) return fail(res, 400, 'رمز غير صالح');
 try {
   await User.updateOne({ _id: req.userId }, { fcmToken });
   res.status(200).json({ message: 'تم حفظ رمز FCM' });
 } catch (error) {
   fail(res, 500, 'تعذر حفظ الرمز', error);
 }
});
 
// نقطة نهاية للتحليلات مع اقتراح تجهيز البيانات للعرض في لوحات تحليلات خارجية
app.get('/analytics', authenticate, async (req, res) => {
 try {
   const user = await User.findById(req.userId);
   if (!user || user.role !== 'admin') return fail(res, 403, 'غير مصرح لك بالوصول');
   const totalJobs = await Job.countDocuments();
   const recent = await Job.find().sort({ _id: -1 }).limit(50);
   res.status(200).json({ totalJobs, jobsData: recent });
 } catch (error) {
   fail(res, 500, 'تعذر جلب البيانات التحليلية', error);
 }
});
 

// ===================== محلات المواد: نوع ثالث من الشركاء =====================
// المحل يعرض مواده بأسعارها، والعميل يراها ويتواصل معه ويوصّل المحل المادة.
// المنصة تأخذ نسبتها من المحل على طلب المادة، منفصلة عن عمولة مصنعية مقدم الخدمة وعن إكرام.
const MaterialSchema = new mongoose.Schema({
  shopId: { type: String, index: true },
  nameAr: String, unitLabel: { type: String, default: '' }, category: { type: String, default: '' },
  price: Number, enabled: { type: Boolean, default: true }, note: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});
const Material = mongoose.model('Material', MaterialSchema);
const MaterialOrderSchema = new mongoose.Schema({
  orderNo: String, materialId: String, shopId: { type: String, index: true }, clientId: { type: String, index: true },
  nameAr: String, qty: Number, unitPrice: Number, total: Number,
  commissionPercent: Number, commissionAmount: Number, shopShare: Number,
  status: { type: String, enum: ['requested', 'confirmed', 'delivered', 'cancelled'], default: 'requested' },
  note: { type: String, default: '' }, createdAt: { type: Date, default: Date.now },
});
const MaterialOrder = mongoose.model('MaterialOrder', MaterialOrderSchema);
const shopApproved = async (uid) => { const u = await User.findById(uid, 'shopStatus shopName'); return u && u.shopStatus === 'approved' ? u : null; };

// تسجيل محل مواد: يحتاج اعتماد الإدارة قبل أن يظهر أي شيء من مواده
app.post('/shops/register', authenticate, async (req, res) => {
  const company = typeof (req.body || {}).company === 'string' ? req.body.company.trim().slice(0, 120) : '';
  const note = typeof (req.body || {}).note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  if (!company) return fail(res, 400, 'اكتب اسم المحل');
  const me = await User.findById(req.userId, 'shopStatus');
  if (!me) return fail(res, 404, 'المستخدم غير موجود');
  if (me.shopStatus === 'approved') return fail(res, 409, 'محلك معتمد بالفعل');
  await User.updateOne({ _id: req.userId }, { $set: { shopStatus: 'pending', shopName: company, shopNote: note } });
  res.status(200).json({ message: 'وصل طلب المحل للإدارة', status: 'pending' });
});

// مواد المحل نفسه (لصاحب المحل المعتمد فقط)
app.get('/shops/materials', authenticate, async (req, res) => {
  const shop = await shopApproved(req.userId);
  if (!shop) return fail(res, 403, 'هذا لحساب محل مواد معتمد');
  const items = await Material.find({ shopId: String(req.userId) }).sort({ _id: -1 }).limit(300);
  res.status(200).json(items);
});
app.post('/shops/materials', authenticate, async (req, res) => {
  const shop = await shopApproved(req.userId);
  if (!shop) return fail(res, 403, 'هذا لحساب محل مواد معتمد');
  const b = req.body || {};
  const nameAr = typeof b.nameAr === 'string' ? b.nameAr.trim().slice(0, 120) : '';
  const price = Number(b.price);
  if (!nameAr) return fail(res, 400, 'اكتب اسم المادة');
  if (!Number.isFinite(price) || price <= 0 || price > 1000000) return fail(res, 400, 'سعر المادة رقم أكبر من صفر');
  if (b.category) { await seedCategories(); const c = await Category.findOne({ id: b.category }, 'id'); if (!c) return fail(res, 400, 'الصنعة غير صالحة'); }
  const m = await Material.create({ shopId: String(req.userId), nameAr, price, unitLabel: typeof b.unitLabel === 'string' ? b.unitLabel.slice(0, 40) : '', category: typeof b.category === 'string' ? b.category : '', note: typeof b.note === 'string' ? b.note.slice(0, 300) : '' });
  res.status(201).json({ message: 'أُضيفت المادة', material: m });
});
app.put('/shops/materials/:id', authenticate, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  const shop = await shopApproved(req.userId);
  if (!shop) return fail(res, 403, 'هذا لحساب محل مواد معتمد');
  const m = await Material.findOne({ _id: req.params.id, shopId: String(req.userId) });
  if (!m) return fail(res, 404, 'المادة غير موجودة في محلك');
  const b = req.body || {}; const upd = {};
  if (b.price !== undefined) { const price = Number(b.price); if (!Number.isFinite(price) || price <= 0 || price > 1000000) return fail(res, 400, 'سعر المادة رقم أكبر من صفر'); upd.price = price; }
  if (typeof b.nameAr === 'string' && b.nameAr.trim()) upd.nameAr = b.nameAr.trim().slice(0, 120);
  if (typeof b.unitLabel === 'string') upd.unitLabel = b.unitLabel.slice(0, 40);
  if (typeof b.enabled === 'boolean') upd.enabled = b.enabled;
  if (!Object.keys(upd).length) return fail(res, 400, 'لا تغييرات');
  await Material.updateOne({ _id: m._id }, { $set: upd });
  res.status(200).json({ message: 'تم التحديث' });
});

// تصفح مواد المحلات المعتمدة (للعميل) مع اسم المحل
app.get('/materials', authenticate, async (req, res) => {
  const q = { enabled: true };
  if (req.query.category) q.category = String(req.query.category);
  const items = await Material.find(q).sort({ _id: -1 }).limit(200);
  const shops = await User.find({ _id: { $in: [...new Set(items.map((m) => m.shopId))].filter((x) => mongoose.isValidObjectId(x)) }, shopStatus: 'approved' }, 'name shopName phone');
  const byId = Object.fromEntries(shops.map((u) => [String(u._id), u]));
  res.status(200).json(items.filter((m) => byId[m.shopId]).map((m) => ({
    _id: String(m._id), nameAr: m.nameAr, unitLabel: m.unitLabel, category: m.category, price: m.price, note: m.note,
    shopId: m.shopId, shopName: byId[m.shopId].shopName || byId[m.shopId].name, shopPhone: byId[m.shopId].phone || '',
  })));
});

// طلب مادة: السعر يُحسب على السيرفر من سعر المحل، والنسبة تُسجل على الطلب
app.post('/material-orders', authenticate, async (req, res) => {
  const b = req.body || {};
  if (!mongoose.isValidObjectId(b.materialId)) return fail(res, 400, 'معرف المادة غير صالح');
  const qty = Number(b.qty);
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) return fail(res, 400, 'الكمية رقم صحيح بين 1 و999');
  const m = await Material.findById(b.materialId);
  if (!m || !m.enabled) return fail(res, 404, 'المادة غير متاحة');
  const shop = await User.findById(m.shopId, 'shopStatus shopName');
  if (!shop || shop.shopStatus !== 'approved') return fail(res, 400, 'المحل غير معتمد الآن');
  if (m.shopId === String(req.userId)) return fail(res, 400, 'لا يمكنك طلب مادة من محلك');
  const pct = await getSetting('shopCommissionPercent');
  const total = Math.round(m.price * qty * 100) / 100;
  const cut = Math.round(total * pct) / 100;
  const seq = await MaterialOrder.countDocuments();
  const order = await MaterialOrder.create({
    orderNo: 'MT-' + String(1000 + seq).padStart(6, '0'), materialId: String(m._id), shopId: m.shopId, clientId: String(req.userId),
    nameAr: m.nameAr, qty, unitPrice: m.price, total,
    commissionPercent: pct, commissionAmount: cut, shopShare: Math.round((total - cut) * 100) / 100,
    note: typeof b.note === 'string' ? b.note.slice(0, 300) : '',
  });
  res.status(201).json({ message: 'تم إرسال الطلب للمحل', order });
});

// طلبات المواد: العميل يرى طلباته، المحل يرى طلباته، الأدمن يرى الكل
app.get('/material-orders', authenticate, async (req, res) => {
  const me = await User.findById(req.userId, 'role shopStatus');
  const q = me.role === 'admin' ? {} : me.shopStatus === 'approved' ? { shopId: String(req.userId) } : { clientId: String(req.userId) };
  const orders = await MaterialOrder.find(q).sort({ _id: -1 }).limit(200);
  const shopIds = [...new Set(orders.map((o) => o.shopId))].filter((x) => mongoose.isValidObjectId(x));
  const shops = await User.find({ _id: { $in: shopIds } }, 'name shopName');
  const nm = Object.fromEntries(shops.map((u) => [String(u._id), u.shopName || u.name]));
  res.status(200).json(orders.map((o) => ({ ...o.toObject(), _id: String(o._id), shopName: nm[o.shopId] || '', earning: me.role === 'admin' ? o.commissionAmount : undefined })));
});

// المحل يؤكد أو يوصّل، والعميل يلغي قبل التسليم
app.put('/material-orders/:id/status', authenticate, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  const status = (req.body || {}).status;
  if (!['confirmed', 'delivered', 'cancelled'].includes(status)) return fail(res, 400, 'حالة غير صالحة');
  const o = await MaterialOrder.findById(req.params.id);
  if (!o) return fail(res, 404, 'الطلب غير موجود');
  const uid = String(req.userId);
  if (o.shopId === uid) { if (!['confirmed', 'delivered'].includes(status)) return fail(res, 400, 'المحل يؤكد أو يوصّل فقط'); }
  else if (o.clientId === uid) { if (status !== 'cancelled') return fail(res, 400, 'العميل يلغي فقط'); }
  else return fail(res, 403, 'لست طرفا في هذا الطلب');
  if (['delivered', 'cancelled'].includes(o.status)) return fail(res, 409, 'الطلب مغلق');
  await MaterialOrder.updateOne({ _id: o._id }, { $set: { status } });
  res.status(200).json({ message: 'تم تحديث الطلب', status });
});

// كشف حساب المحل: كل طلباته ومبيعاته والنسبة المستحقة عليه، على أي طريقة تسوية اختارتها الإدارة
app.get('/shops/statement', authenticate, async (req, res) => {
  const shop = await shopApproved(req.userId);
  if (!shop) return fail(res, 403, 'هذا لحساب محل مواد معتمد');
  const orders = await MaterialOrder.find({ shopId: String(req.userId) }).sort({ _id: -1 }).limit(300);
  const live = orders.filter((o) => o.status !== 'cancelled');
  const sales = Math.round(live.reduce((a, o) => a + (o.total || 0), 0) * 100) / 100;
  const due = Math.round(live.reduce((a, o) => a + (o.commissionAmount || 0), 0) * 100) / 100;
  res.status(200).json({
    shopName: shop.shopName || shop.name, settlementMode: await getSetting('shopSettlementMode'),
    commissionPercent: await getSetting('shopCommissionPercent'),
    count: live.length, cancelled: orders.length - live.length, sales, due,
    share: Math.round((sales - due) * 100) / 100,
    orders: orders.map((o) => ({ _id: String(o._id), orderNo: o.orderNo, nameAr: o.nameAr, qty: o.qty, total: o.total, commissionAmount: o.commissionAmount, shopShare: o.shopShare, status: o.status, createdAt: o.createdAt })),
  });
});

// الأدمن: إضافة منطقة جديدة أو تعطيل منطقة
app.post('/admin/areas', authenticate, requireAdmin, async (req, res) => {
  const b = req.body || {};
  const id = typeof b.id === 'string' ? b.id.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') : '';
  if (!id) return fail(res, 400, 'اكتب معرفا لاتينيا للمنطقة (حروف وأرقام)');
  if (!b.govId || !b.govNameAr || !b.nameAr) return fail(res, 400, 'المحافظة واسم المنطقة مطلوبان');
  await seedAreas();
  if (await Area.findOne({ id })) return fail(res, 409, 'هذه المنطقة موجودة');
  const a = await Area.create({ id, govId: String(b.govId), govNameAr: String(b.govNameAr).slice(0, 60), nameAr: String(b.nameAr).slice(0, 60), lat: Number(b.lat) || null, lng: Number(b.lng) || null, order: Number(b.order) || 0 });
  res.status(201).json({ message: 'أُضيفت المنطقة', area: a });
});
app.put('/admin/areas/:id', authenticate, requireAdmin, async (req, res) => {
  const a = await Area.findOne({ id: String(req.params.id) });
  if (!a) return fail(res, 404, 'المنطقة غير موجودة');
  const upd = {};
  if (typeof (req.body || {}).enabled === 'boolean') upd.enabled = req.body.enabled;
  if (typeof (req.body || {}).nameAr === 'string' && req.body.nameAr.trim()) upd.nameAr = req.body.nameAr.trim().slice(0, 60);
  if (!Object.keys(upd).length) return fail(res, 400, 'لا تغييرات');
  await Area.updateOne({ _id: a._id }, { $set: upd });
  res.status(200).json({ message: 'تم التحديث' });
});

// الأدمن: البت في اعتراض على تقييم. keep = يبقى التقييم ويُغلق الاعتراض، remove = يُحذف التقييم
app.put('/admin/reviews/:id/flag', authenticate, requireAdmin, async (req, res) => {
  if (!validId(res, req.params.id)) return;
  const action = (req.body || {}).action;
  if (!['keep', 'remove'].includes(action)) return fail(res, 400, 'القرار: keep أو remove');
  const r = await Rating.findById(req.params.id);
  if (!r) return fail(res, 404, 'التقييم غير موجود');
  if (!r.flagged) return fail(res, 409, 'لا اعتراض على هذا التقييم');
  if (action === 'remove') { await Rating.deleteOne({ _id: r._id }); return res.status(200).json({ message: 'حُذف التقييم', removed: true }); }
  await Rating.updateOne({ _id: r._id }, { $set: { flagged: false, flagReason: '', flaggedAt: new Date() } });
  res.status(200).json({ message: 'بقي التقييم وأُغلق الاعتراض', removed: false });
});

// الأدمن: اعتماد المحلات وقائمة طلبات المواد وأرباحها
app.get('/admin/shops', authenticate, requireAdmin, async (req, res) => {
  const q = req.query.status ? { shopStatus: String(req.query.status) } : { shopStatus: { $ne: 'none' } };
  const us = await User.find(q, 'name email phone shopStatus shopName shopNote').limit(200);
  const counts = await Material.aggregate([{ $group: { _id: '$shopId', n: { $sum: 1 } } }]);
  const cnt = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  res.status(200).json(us.map((u) => ({ _id: String(u._id), name: u.name, email: u.email, phone: u.phone, company: u.shopName, note: u.shopNote, status: u.shopStatus, materials: cnt[String(u._id)] || 0 })));
});
adminUserAction('/admin/users/:id/shop', (b, t) => (['approved', 'rejected'].includes(b.status) && t.shopStatus !== 'none' ? { shopStatus: b.status } : null));
app.get('/admin/material-orders', authenticate, requireAdmin, async (req, res) => {
  const orders = await MaterialOrder.find({}).sort({ _id: -1 }).limit(200);
  const total = orders.reduce((a, o) => a + (o.total || 0), 0);
  const earning = orders.reduce((a, o) => a + (o.commissionAmount || 0), 0);
  res.status(200).json({ count: orders.length, total: Math.round(total * 100) / 100, earning: Math.round(earning * 100) / 100, percent: await getSetting('shopCommissionPercent'), orders: orders.map((o) => ({ ...o.toObject(), _id: String(o._id) })) });
});

// أي خطأ غير متوقع: رسالة عامة فقط
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(err.status === 400 ? 400 : 500).json({ message: 'حدث خطأ' });
});

// التشغيل في index.js
module.exports = { app, User, Message, Job, Application, Rating, Report, Category, Offer, WalletTx, Setting, IkramItem, Material, MaterialOrder, Area, WhatsAppOtpCode, seedAreas, seedCategories, seedIkramItems };
