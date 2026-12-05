// بنود إكرام: قائمة أسعار ثابتة لكل خدمة. تُبذر مرة واحدة في قاعدة البيانات ثم يديرها الأدمن.
// مراجعة السوق المصري: 5 ديسمبر 2026 (مواقع شركات ومقالات، وليست أسعارا رسمية). estimate=true: لا مصدر لسعر البند فهو تقدير. market: نطاق السوق المعتاد.
// الأسعار هنا تقديرية للتجربة (جنيه مصري) وتُعدّل من شاشة الأدمن > إكرام > البنود.
// fee: هامش المنصة الثابت على الوحدة، يُستخدم إذا اختار صاحب المنصة وضع "هامش ثابت لكل بند".
// كل بند له مالك: المنصة (تكلفة وهامش) أو شريك معتمد (نسبة للمنصة والباقي للشريك).
// الأسعار للعميل واحدة في الحالتين. cost تقديري للتجربة ويُعدّل من شاشة الأدمن.
const line = (code, service, ar, en, unitLabel, price, order, extra = {}) => ({
  code, service, name: { ar, en }, unit: extra.unit || 'case', unitLabel: { ar: unitLabel },
  price, fee: extra.fee != null ? extra.fee : Math.round(price * 0.1), minQty: 1, maxQty: extra.maxQty || 50,
  ownerType: 'platform', partnerId: null, cost: extra.cost != null ? extra.cost : Math.round(price * 0.6),
  order, note: extra.note || '', enabled: true,
  estimate: !!extra.estimate, market: extra.market || null,
});

const IKRAM_ITEMS = [
  // تغسيل وتكفين
  line('ghusl_full_men', 'ikram_ghusl_kafan', 'تغسيل وتكفين كامل (رجال)', 'Full washing & shroud (men)', 'الحالة', 1800, 1, { market: { min: 500, max: 2000 }, note: 'بعض المساجد تغسّل مجانا' }),
  line('ghusl_full_women', 'ikram_ghusl_kafan', 'تغسيل وتكفين كامل (سيدات)', 'Full washing & shroud (women)', 'الحالة', 2000, 2, { market: { min: 500, max: 2000 } }),
  line('kafan_premium', 'ikram_ghusl_kafan', 'كفن قطن فاخر', 'Premium cotton shroud', 'القطعة', 700, 3, { market: { min: 200, max: 800 } }),
  line('ghusl_supplies', 'ikram_ghusl_kafan', 'مستلزمات التغسيل (صابون، كافور، حنوط)', 'Washing supplies', 'الطقم', 350, 4, { estimate: true }),
  line('ghusl_wait_hour', 'ikram_ghusl_kafan', 'انتظار إضافي بعد الساعة الأولى', 'Extra waiting hour', 'الساعة', 150, 5, { estimate: true, unit: 'hour', maxQty: 12 }),
  // دفن
  line('grave_dig', 'ikram_burial', 'حفر وتجهيز القبر', 'Grave digging', 'القبر', 2000, 1, { estimate: true, note: 'لا يشمل ثمن المقبرة أو قطعة الأرض (من 140 ألف إلى 1.6 مليون جنيه حسب المنطقة)' }),
  line('grave_lahd', 'ikram_burial', 'لحد وخرسانة', 'Lahd and concrete', 'القبر', 1500, 2, { estimate: true }),
  line('body_transport', 'ikram_burial', 'نقل الجثمان إلى المقبرة', 'Transport to the cemetery', 'النقلة', 600, 3),
  line('funeral_sheikh', 'ikram_burial', 'إمام أو شيخ لمراسم الدفن', 'Sheikh for the burial rites', 'المرة', 700, 4, { estimate: true }),
  line('funeral_wreaths', 'ikram_burial', 'أكاليل وورود', 'Wreaths and flowers', 'الطقم', 500, 5, { estimate: true }),
  line('burial_papers', 'ikram_burial', 'رسوم خدمة استخراج تصاريح وأوراق الدفن', 'Burial paperwork service fee', 'الملف', 400, 6, { note: 'رسم خدمة المنصة فقط. الرسوم الحكومية تُدفع بالفعل: تصريح الدفن مجاني، وشهادة الوفاة 45 جنيها للنسخة الأولى و25 لكل نسخة بعدها' }),
  // سيارة نقل الموتى
  line('hearse_city', 'ikram_hearse', 'سيارة نقل داخل المدينة (حتى ٣٠ كم)', 'Hearse inside the city (up to 30 km)', 'الرحلة', 2500, 1, { market: { min: 1500, max: 5000 } }),
  line('hearse_extra_km', 'ikram_hearse', 'كل كيلومتر إضافي داخل المدينة', 'Extra km inside the city', 'الكيلومتر', 15, 2, { unit: 'km', maxQty: 200, estimate: true }),
  line('hearse_intercity_km', 'ikram_hearse', 'نقل بين المحافظات', 'Intercity transfer', 'الكيلومتر', 25, 3, { unit: 'km', maxQty: 800, estimate: true, note: 'السوق: أكرمني +2,500 خارج القاهرة والجيزة كرسم ثابت' }),
  line('hearse_supervisor', 'ikram_hearse', 'مشرف مرافق', 'Accompanying supervisor', 'الشخص', 350, 4, { unit: 'person', maxQty: 5, estimate: true }),
  line('hearse_prep', 'ikram_hearse', 'تجهيز وتعقيم السيارة', 'Vehicle preparation', 'المرة', 300, 5, { estimate: true }),
  // عزاء
  line('azaa_hall_100', 'ikram_azaa', 'قاعة مسجد للعزاء حتى ١٠٠ شخص', 'Mosque hall up to 100 guests', 'القاعة/اليوم', 5000, 1, { unit: 'day', maxQty: 7, market: { min: 5000, max: 10000 }, note: 'قاعات مساجد القاهرة 5,000 إلى 10,000 لليلة' }),
  line('azaa_tent_100', 'ikram_azaa', 'خيمة عزاء حتى ١٠٠ شخص', 'Condolence tent up to 100 guests', 'الخيمة/اليوم', 3500, 2, { unit: 'day', maxQty: 7, market: { min: 3000, max: 15000 } }),
  line('azaa_hall_300', 'ikram_azaa', 'قاعة عزاء حتى ٣٠٠ شخص', 'Hall up to 300 guests', 'القاعة/اليوم', 7000, 3, { unit: 'day', maxQty: 7, market: { min: 5000, max: 10000 } }),
  line('azaa_seats', 'ikram_azaa', 'مقاعد وستائر إضافية', 'Extra seats and drapes', 'الطقم', 600, 4, { estimate: true }),
  line('azaa_reciter', 'ikram_azaa', 'قارئ قرآن', 'Quran reciter', 'الجلسة', 800, 5, { estimate: true, unit: 'session', maxQty: 14 }),
  line('azaa_hospitality', 'ikram_azaa', 'ضيافة (قهوة ومشروبات)', 'Hospitality per guest', 'الفرد', 30, 6, { unit: 'person', maxQty: 1000 }),
  line('azaa_audio', 'ikram_azaa', 'صوتيات وميكروفون', 'Sound system', 'الطقم', 450, 7, { estimate: true }),
  line('azaa_staff', 'ikram_azaa', 'عامل خدمة إضافي', 'Extra service worker', 'الشخص', 400, 8, { estimate: true, unit: 'person', maxQty: 20 }),
  // مراسم كاملة
  line('full_package', 'ikram_full', 'الباقة الأساسية', 'Basic package', 'الحالة', 14000, 1, { market: { min: 12000, max: 15000 }, note: 'تشمل: تغسيل وتكفين، سيارة نقل داخل المدينة، حفر ولحد، مندوب ليوم' }),
  line('pkg_standard', 'ikram_full', 'الباقة القياسية', 'Standard package', 'الحالة', 24000, 2, { market: { min: 20000, max: 28000 }, note: 'الأساسية مع: خيمة أو قاعة عزاء ليلة، قارئ، ضيافة لـ١٠٠ فرد، أكاليل' }),
  line('pkg_premium', 'ikram_full', 'الباقة المميزة', 'Premium package', 'الحالة', 62000, 3, { market: { min: 60000, max: 65000 }, note: 'القياسية مع: قاعة مسجد لثلاث ليال، ضيافة لـ٣٠٠ فرد، سيارة للعائلة، تنسيق كامل' }),
  line('full_rep_day', 'ikram_full', 'مندوب مراسم مع الأسرة', 'Family representative', 'اليوم', 800, 4, { estimate: true, unit: 'day', maxQty: 7 }),
  line('full_coordination', 'ikram_full', 'تنسيق مع المسجد والمقبرة', 'Mosque and cemetery coordination', 'المرة', 600, 5, { estimate: true }),
  line('full_extra_car', 'ikram_full', 'سيارة إضافية للعائلة', 'Extra family car', 'الرحلة', 900, 6, { estimate: true }),
];

// ترحيل مراجعة السوق (v2): يحدّث البند فقط إذا كان سعره الحالي هو السعر القديم المبذور، فلا نمس ما عدّله الأدمن
const SEED_V2_OLD = { ghusl_full_men: 2500, ghusl_full_women: 2700, kafan_premium: 1200, hearse_city: 1200, azaa_hall_100: 3500, azaa_hall_300: 7000, full_package: 15000, full_rep_day: 800, full_coordination: 600, full_extra_car: 900, azaa_seats: 600, azaa_reciter: 800, azaa_hospitality: 30, azaa_audio: 450, azaa_staff: 400, burial_papers: 400, grave_dig: 2000 };

module.exports = { IKRAM_ITEMS, SEED_V2_OLD };
