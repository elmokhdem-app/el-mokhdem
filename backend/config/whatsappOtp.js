// إعدادات الدخول برمز واتساب (WhatsApp Cloud API).
// كل شيء متوقف افتراضيا: لا يعمل أي مسار من /auth/otp قبل WHATSAPP_OTP_ENABLED=true
// مع توكن دائم ومعرّف رقم واتساب. بدونها يبقى تسجيل الدخول كما هو (بريد وكلمة مرور).

const flag = (v) => String(v || '').toLowerCase() === 'true';
const clamp = (v, dflt, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, Math.round(n)));
};

// تُقرأ في كل طلب، حتى يمكن تشغيل الميزة أو إيقافها من لوحة الاستضافة بلا إعادة بناء.
function otpConfig() {
  const sendMode = process.env.WHATSAPP_OTP_SEND_MODE === 'log' ? 'log' : 'cloud';
  return {
    enabled: flag(process.env.WHATSAPP_OTP_ENABLED),
    token: process.env.WHATSAPP_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    templateName: process.env.WHATSAPP_OTP_TEMPLATE_NAME || 'elmokhdem_otp',
    templateLang: process.env.WHATSAPP_OTP_TEMPLATE_LANG || 'ar',
    graphVersion: process.env.WHATSAPP_GRAPH_VERSION || 'v23.0',
    ttlMinutes: clamp(process.env.WHATSAPP_OTP_TTL_MINUTES, 5, 1, 90),
    maxAttempts: clamp(process.env.WHATSAPP_OTP_MAX_ATTEMPTS, 5, 1, 10),
    resendSeconds: clamp(process.env.WHATSAPP_OTP_RESEND_SECONDS, 60, 15, 600),
    maxPerHour: clamp(process.env.WHATSAPP_OTP_MAX_PER_HOUR, 5, 1, 20),
    sendMode,
  };
}

const isOn = () => otpConfig().enabled;

// جاهز = المفتاح مفتوح + بيانات اعتماد موجودة. وضع السجل (log) للاختبار المحلي فقط،
// ويُرفض على الإنتاج حتى لا يظهر رمز في سجلات الخادم الحقيقي.
function isReady() {
  const c = otpConfig();
  if (!c.enabled) return false;
  if (c.sendMode === 'log') return process.env.NODE_ENV !== 'production';
  return Boolean(c.token && c.phoneNumberId);
}

module.exports = { otpConfig, isOn, isReady };
