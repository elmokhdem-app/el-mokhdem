// config/markets.js (نسخة الواجهة، تُستبدل لاحقا بجلبها من GET /config)
// كل ما يختلف من بلد إلى بلد يوضع هنا كبيانات، لا داخل الكود.
// الإطلاق الأول: مصر. بلدان أخرى معرّفة وغير مفعّلة (enabled: false) حتى تكتمل متطلباتها.
// تنبيه: حقول identity وlegal تعبئها استشارة قانونية في كل بلد قبل التفعيل. القيم هنا هيكل فقط.
export const MARKETS = {
  EG: {
    code: 'EG',
    enabled: true,
    name: { ar: 'مصر', en: 'Egypt' },
    defaultLanguage: 'ar',
    languages: ['ar', 'en'],
    currency: 'EGP',
    phonePrefix: '+20',
    defaultCity: { id: 'cairo', name: { ar: 'القاهرة', en: 'Cairo' }, lat: 30.0444, lng: 31.2357 },
    cities: ['cairo', 'giza', 'alexandria'],
    identity: { // ما يُطلب للتحقق من الهوية (يُراجَع قانونيا)
      phoneOtp: true,
      documents: ['national_id'],
      requiredForRoles: [], // فارغة في الـ MVP، تُملأ عند تفعيل التحقق، مثال: ['worker']
    },
    legal: { termsUrl: '', privacyUrl: '', reviewedByCounsel: false },
    payments: { enabled: false, providers: [] },
  },
  SA: {
    code: 'SA', enabled: false,
    name: { ar: 'السعودية', en: 'Saudi Arabia' },
    defaultLanguage: 'ar', languages: ['ar', 'en'], currency: 'SAR', phonePrefix: '+966',
    defaultCity: { id: 'riyadh', name: { ar: 'الرياض', en: 'Riyadh' }, lat: 24.7136, lng: 46.6753 },
    cities: ['riyadh'],
    identity: { phoneOtp: true, documents: [], requiredForRoles: [] },
    legal: { termsUrl: '', privacyUrl: '', reviewedByCounsel: false },
    payments: { enabled: false, providers: [] },
  },
  AE: {
    code: 'AE', enabled: false,
    name: { ar: 'الإمارات', en: 'United Arab Emirates' },
    defaultLanguage: 'ar', languages: ['ar', 'en'], currency: 'AED', phonePrefix: '+971',
    defaultCity: { id: 'dubai', name: { ar: 'دبي', en: 'Dubai' }, lat: 25.2048, lng: 55.2708 },
    cities: ['dubai'],
    identity: { phoneOtp: true, documents: [], requiredForRoles: [] },
    legal: { termsUrl: '', privacyUrl: '', reviewedByCounsel: false },
    payments: { enabled: false, providers: [] },
  },
};

export const DEFAULT_MARKET = 'EG'; // يُستبدل لاحقا بالقيمة القادمة من الخادم عبر GET /config
export const getMarket = (code) => MARKETS[code] && MARKETS[code].enabled ? MARKETS[code] : null;
export const publicMarkets = () => Object.values(MARKETS).filter((m) => m.enabled);


