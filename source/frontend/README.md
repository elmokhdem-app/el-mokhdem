# المخدم — الواجهة (Expo / React Native)

هذا مجلد مصدر الواجهة الكامل. النسخة الحية على الويب تُبنى من هنا.

## المتطلبات
- Node 18 أو أحدث، وnpm.

## التشغيل
```bash
npm ci          # تثبيت الحزم
npm start       # تشغيل Expo (هاتف/محاكي)
npm run web     # تشغيل نسخة الويب محليا
```

## البناء للويب
```bash
EXPO_PUBLIC_API_BASE_URL=https://el-mokhdem-api.onrender.com npm run build:web
```
الناتج في `dist/`. سكربت `scripts/postweb.js` يضيف وسوم PWA وiOS إلى `dist/index.html`.

نسخة `dist/` المرفوعة هنا هي آخر بناء منتشر (حزمة `index-3f8ba456a8593370ef4cb5112b9369bf.js`)، فإعادة النشر ممكنة بدون إعادة بناء.

## النشر
الموقع الحي: https://elmokhdem-app.github.io/ من مستودع `elmokhdem-app/elmokhdem-app.github.io`، فرع `main`، جذر المستودع.

1. انسخ محتويات `dist/` إلى جذر ذلك المستودع.
2. تأكد من وجود ملف فارغ باسم `.nojekyll` في الجذر. بدونه GitHub Pages يتجاهل مجلد `_expo` ويظهر الموقع صفحة بيضاء.
3. ارفع إلى `main`. Pages يخدم البناء الجديد بعد دقيقة تقريبا.

## متغيرات البيئة
| المتغير | المعنى |
| --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | عنوان الخادم (باكند el-mokhdem على Render) |
| `EXPO_PUBLIC_DEMO=1` | نسخة عرض تعمل بلا خادم من بيانات محفوظة |
| `EXPO_PUBLIC_MAPBOX_TOKEN` | مفتاح الخرائط (اختياري) |

## المحتويات
- `App.js` — التنقل (Stack + تبويبات) و`components/BottomBar.js` شريط التنقل الزجاجي.
- `screens/` — الشاشات. `components/` — عناصر الواجهة. `i18n/` — نصوص عربي/إنجليزي. `theme/` — الألوان والخطوط.
- `services/` — الاتصال بالخادم والتخزين والصور. `config/` — الإعدادات والأسواق.
- `assets/` — الصور والشعارات. `test/` — اختبارات الويب. `eas.json` — بناء نسخ الهاتف.
