// مسارات الدخول برمز واتساب: /auth/otp/request و /auth/otp/verify
// كل شيء هنا مغلق افتراضيا. المفتاح: WHATSAPP_OTP_ENABLED=true + بيانات الاعتماد.
const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const { otpConfig, isReady } = require('../config/whatsappOtp');
const { sendAuthenticationCode } = require('../services/whatsappCloud');

// رمز التحقق: يُخزَّن مجزّأ (HMAC بمفتاح الخادم) لا كنص صريح.
const OtpCodeSchema = new mongoose.Schema({
  phone: { type: String, required: true, index: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  consumedAt: { type: Date, default: null },
  ip: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});
OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // حذف تلقائي بعد الانتهاء
const WhatsAppOtpCode = mongoose.models.WhatsAppOtpCode || mongoose.model('WhatsAppOtpCode', OtpCodeSchema);

// رقم مصري: 01012345678 أو +201012345678 أو 201012345678 → +201012345678
// أرقام الدول الأخرى تُقبل بصيغة دولية تبدأ بـ +.
function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  let s = raw.trim().replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = `+${s.slice(2)}`;
  if (!s.startsWith('+')) {
    if (/^01[0125]\d{8}$/.test(s)) s = `+20${s.slice(1)}`;
    else if (/^201[0125]\d{8}$/.test(s)) s = `+${s}`;
    else return null;
  }
  if (!/^\+\d{8,15}$/.test(s)) return null;
  if (s.startsWith('+20') && !/^\+201[0125]\d{8}$/.test(s)) return null; // موبايل مصري فقط
  return s;
}

const hashCode = (phone, code, secret) => crypto.createHmac('sha256', secret).update(`${phone}:${code}`).digest('hex');

function sameHash(a, b) {
  const x = Buffer.from(String(a), 'utf8');
  const y = Buffer.from(String(b), 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function createRouter({ User, secretKey, sendCode = sendAuthenticationCode } = {}) {
  if (!User || !secretKey) throw new Error('whatsappOtp.createRouter: User و secretKey مطلوبان');

  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.WHATSAPP_OTP_RATE_LIMIT) || 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { code: 'rate_limited', message: 'محاولات كثيرة، حاول لاحقا' },
  });

  // البوابة: الميزة مغلقة = نفس سلوك اليوم تماما (رفض واضح، بلا أي أثر آخر)
  const gate = (req, res, next) => {
    if (!otpConfig().enabled) {
      return res.status(503).json({ code: 'whatsapp_otp_disabled', message: 'الدخول برمز واتساب غير مفعّل بعد. استخدم البريد وكلمة المرور.' });
    }
    if (!isReady()) {
      console.error('whatsapp otp: enabled but the token or phone number id is missing');
      return res.status(503).json({ code: 'whatsapp_otp_not_configured', message: 'الدخول برمز واتساب غير متاح الآن.' });
    }
    next();
  };

  // 1) طلب رمز. لا نكشف إن كان الرقم مسجلا أم لا (نفس الرد دائما).
  router.post('/request', limiter, gate, async (req, res) => {
    const phone = normalizePhone(req.body && req.body.phone);
    if (!phone) return res.status(400).json({ code: 'invalid_phone', message: 'رقم الهاتف غير صحيح. اكتبه مثل 01012345678' });

    const c = otpConfig();
    try {
      const now = Date.now();
      const last = await WhatsAppOtpCode.findOne({ phone }).sort({ createdAt: -1 });
      if (last && now - last.createdAt.getTime() < c.resendSeconds * 1000) {
        const wait = Math.ceil((c.resendSeconds * 1000 - (now - last.createdAt.getTime())) / 1000);
        return res.status(429).json({ code: 'resend_too_soon', retryAfterSeconds: wait, message: `انتظر ${wait} ثانية قبل طلب رمز جديد.` });
      }
      const recent = await WhatsAppOtpCode.countDocuments({ phone, createdAt: { $gte: new Date(now - 3600 * 1000) } });
      if (recent >= c.maxPerHour) {
        return res.status(429).json({ code: 'too_many_requests', message: 'طلبت رموزا كثيرة لهذا الرقم. جرّب بعد ساعة.' });
      }

      const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
      const row = await WhatsAppOtpCode.create({
        phone,
        codeHash: hashCode(phone, code, secretKey),
        expiresAt: new Date(now + c.ttlMinutes * 60000),
        ip: String(req.ip || ''),
      });

      try {
        await sendCode(phone, code);
      } catch (e) {
        await WhatsAppOtpCode.deleteOne({ _id: row._id }); // لا نترك رمزا لم يُرسل
        console.error('whatsapp otp send failed:', e.message);
        return res.status(502).json({ code: 'send_failed', message: 'تعذر إرسال الرمز على واتساب. حاول بعد قليل.' });
      }

      return res.status(200).json({ ok: true, expiresInSeconds: c.ttlMinutes * 60, resendAfterSeconds: c.resendSeconds });
    } catch (e) {
      console.error('whatsapp otp request:', e.message);
      return res.status(500).json({ code: 'server_error', message: 'حدث خطأ، حاول لاحقا' });
    }
  });

  // 2) تأكيد الرمز. النجاح يعيد نفس توكن /login (24 ساعة) حتى تعمل بقية الواجهة كما هي.
  router.post('/verify', limiter, gate, async (req, res) => {
    const phone = normalizePhone(req.body && req.body.phone);
    const code = String((req.body && req.body.code) || '').replace(/\D/g, '');
    if (!phone) return res.status(400).json({ code: 'invalid_phone', message: 'رقم الهاتف غير صحيح. اكتبه مثل 01012345678' });
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ code: 'invalid_code', message: 'الرمز ستة أرقام' });

    const c = otpConfig();
    try {
      const row = await WhatsAppOtpCode.findOne({ phone, consumedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
      if (!row) return res.status(400).json({ code: 'code_expired', message: 'الرمز منته أو غير موجود. اطلب رمزا جديدا.' });
      if (row.attempts >= c.maxAttempts) {
        return res.status(429).json({ code: 'too_many_attempts', message: 'محاولات كثيرة على هذا الرمز. اطلب رمزا جديدا.' });
      }
      if (!sameHash(hashCode(phone, code, secretKey), row.codeHash)) {
        await WhatsAppOtpCode.updateOne({ _id: row._id }, { $inc: { attempts: 1 } });
        const left = Math.max(0, c.maxAttempts - row.attempts - 1);
        return res.status(400).json({ code: 'code_invalid', attemptsLeft: left, message: left ? `الرمز غير صحيح. بقي ${left} محاولات.` : 'الرمز غير صحيح.' });
      }

      // استهلاك ذرّي: أول طلب صحيح فقط ينجح، حتى لو وصل طلبان في نفس اللحظة
      const used = await WhatsAppOtpCode.updateOne({ _id: row._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
      if (!used.modifiedCount) return res.status(409).json({ code: 'code_used', message: 'الرمز مستخدم. اطلب رمزا جديدا.' });

      const user = await User.findOne({ phone });
      if (!user) return res.status(404).json({ code: 'no_account', message: 'لا يوجد حساب بهذا الرقم. أنشئ حسابا بالبريد أولا، ثم أضف رقمك من الملف الشخصي.' });
      if (user.suspended) return res.status(403).json({ message: 'تم إيقاف هذا الحساب. تواصل مع الإدارة' });

      await WhatsAppOtpCode.deleteMany({ phone, consumedAt: null }); // باقي الرموز القديمة تنتهي معه
      const token = jwt.sign({ userId: user._id }, secretKey, { expiresIn: '24h', algorithm: 'HS256' });
      return res.status(200).json({ token });
    } catch (e) {
      console.error('whatsapp otp verify:', e.message);
      return res.status(500).json({ code: 'server_error', message: 'حدث خطأ، حاول لاحقا' });
    }
  });

  return router;
}

module.exports = { createRouter, normalizePhone, WhatsAppOtpCode };
