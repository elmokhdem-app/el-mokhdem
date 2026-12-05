// config/areas.js
// المحافظات والمناطق: بيانات تُزرع في قاعدة البيانات مرة واحدة، وبعدها يضيف الأدمن مناطق جديدة بلا تعديل كود.
// الترتيب في البحث: منطقة العميل أولا، ثم نفس المحافظة، ثم أي مكان.
const AREA_SEEDS = [
  { govId: 'cairo', govNameAr: 'القاهرة', areas: [
    ['nasr_city', 'مدينة نصر', 30.0511, 31.3656], ['maadi', 'المعادي', 29.9602, 31.2569], ['heliopolis', 'مصر الجديدة', 30.0910, 31.3230],
    ['shubra', 'شبرا الخيمة', 30.1286, 31.2422], ['downtown', 'وسط البلد', 30.0459, 31.2401], ['new_cairo', 'التجمع الخامس', 30.0074, 31.4913],
    ['helwan', 'حلوان', 29.8414, 31.3008], ['nasr_city_2', 'العباسية', 30.0700, 31.2800],
  ] },
  { govId: 'giza', govNameAr: 'الجيزة', areas: [
    ['dokki', 'الدقي', 30.0380, 31.2110], ['mohandessin', 'المهندسين', 30.0560, 31.2000], ['haram', 'الهرم', 29.9900, 31.1700],
    ['faisal', 'فيصل', 30.0100, 31.1700], ['sheikh_zayed', 'الشيخ زايد', 30.0130, 30.9750], ['october', '6 أكتوبر', 29.9285, 30.9188], ['imbaba', 'إمبابة', 30.0800, 31.2100],
  ] },
  { govId: 'alexandria', govNameAr: 'الإسكندرية', areas: [
    ['smooha', 'سموحة', 31.2200, 29.9500], ['agami', 'العجمي', 31.1000, 29.7700], ['sidi_gaber', 'سيدي جابر', 31.2200, 29.9400], ['manshia', 'المنشية', 31.2000, 29.9100],
  ] },
  { govId: 'qalyubia', govNameAr: 'القليوبية', areas: [['banha', 'بنها', 30.4660, 31.1840], ['shubra_khaima', 'شبرا الخيمة', 30.1286, 31.2422]] },
  { govId: 'dakahlia', govNameAr: 'الدقهلية', areas: [['mansoura', 'المنصورة', 31.0409, 31.3785], ['mit_ghamr', 'ميت غمر', 30.7160, 31.2600]] },
];
const flatten = () => AREA_SEEDS.flatMap((g) => g.areas.map(([id, nameAr, lat, lng], i) => ({ id, govId: g.govId, govNameAr: g.govNameAr, nameAr, lat, lng, enabled: true, order: i })));
module.exports = { AREA_SEEDS, flatten };
