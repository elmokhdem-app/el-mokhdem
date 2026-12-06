// theme/theme.js : ملف الثيم الوحيد للتطبيق. أي تغيير في الشكل يبدأ من هنا.
// الاتجاه البصري: أبيض وأسود شبه صريح، لمسة لون واحدة (أخضر داكن) للسعر والحالة الإيجابية فقط.
// لا تستخدم ألوانا أو مسافات أو حواف مكتوبة داخل الشاشات: خذها من هنا.
export const theme = {
  colors: {
    // اتجاه الثقة: حبر كحلي هادئ هو هوية التطبيق، ورق دافئ، ولون واحد للفعل الأساسي فقط
    bg: '#FBFAF7',
    surface: '#FFFFFF',
    soft: '#F4F4F1',
    soft2: '#EAEAE5',
    text: '#14293A',
    brandTeal: '#14293A',
    brandDeep: '#0E1E2B',
    brandRed: '#8E2440',
    ink: '#0E1E2B',
    textMuted: '#5C6B75',
    line: '#E6E4DE',
    primary: '#14293A', // الفعل الأساسي: كحلي
    onPrimary: '#FFFFFF',
    accent: '#1F6F5C', // الأخضر الوحيد: الأسعار والحالة الإيجابية والزرع الواحد
    accentSoft: '#EAF2EF',
    warn: '#8A5A18',
    warnSoft: '#F8EFDC',
    danger: '#9B2C2C',
    dangerSoft: '#FBEDEC',
    ikram: '#5A4B8C',
    ikramSoft: '#EEEAF8',
    overlay: 'rgba(14,30,43,0.42)',
  },
  radius: { sm: 10, md: 14, lg: 18, xl: 22, pill: 999 },
  space: (n) => n * 4,
  type: { display: 30, h1: 24, h2: 19, body: 16, small: 14, caption: 12 },
  shadow: {
    card: { shadowColor: '#14293A', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
    float: { shadowColor: '#14293A', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  },
  motion: { fast: 140, base: 240 },
};

// خط الواجهة: Cairo (عربي ولاتيني بنفس الشكل). الوزن يُحوَّل لاسم الخط لأن المنصات لا تولّد الأوزان من خط واحد
const FAMILY = { '400': 'Cairo_400Regular', '500': 'Cairo_500Medium', '600': 'Cairo_600SemiBold', '700': 'Cairo_700Bold', '800': 'Cairo_800ExtraBold' };
export const fontFor = (weight) => FAMILY[String(weight || '400')] || FAMILY['400'];

export default theme;
