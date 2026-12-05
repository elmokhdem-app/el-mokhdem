// config/categories.js
// الفئات الابتدائية (seeds). تُحمَّل مرة واحدة إلى قاعدة البيانات، وبعدها تُدار من شاشة الأدمن (POST/PUT /admin/categories) بلا تعديل كود.
// لكل فئة: حقولها الخاصة (fields)، وأساس السعر (priceBasis)، وما يلزم من الجدولة (schedule).
//   schedule.startsAt / schedule.hours: 'required' | 'optional' | 'none'
//   priceHint: { min, max } اختياري. نطاق السوق المعتاد للقاهرة الكبرى (ديسمبر 2026، من مواقع خدمات وليس مصدرا رسميا). يظهر تلميحا ويحذّر إن كان العرض بعيدا جدا عنه، ولا يرفض الأجر. null = لا تلميح (مصادر ضعيفة أو لا توجد).
//   requiredDocuments: [{ type, minYears? }] مستندات يجب أن يعتمدها الأدمن قبل التقديم (انظر config/documents.js).
// أنواع الحقول: number | text | select | boolean. شرط requiredIf: { key, value }.
const CATEGORY_SEEDS = [
  {
    section: 'services', id: 'cleaning', enabled: true,
    name: { ar: 'تنظيف وعمالة منزلية', en: 'Home cleaning & housework' },
    priceBasis: 'hour', priceHint: { min: 50, max: 200 }, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'optional', hours: 'required' },
    fields: [
      { key: 'homeType', type: 'select', label: { ar: 'نوع المسكن' }, options: [{ value: 'apartment', label: { ar: 'شقة' } }, { value: 'villa', label: { ar: 'فيلا' } }, { value: 'house', label: { ar: 'بيت' } }] },
      { key: 'rooms', type: 'number', label: { ar: 'عدد الغرف' }, min: 1, max: 30 },
      { key: 'cleaningType', type: 'select', label: { ar: 'نوع التنظيف' }, options: [{ value: 'regular', label: { ar: 'عادي' } }, { value: 'deep', label: { ar: 'شامل' } }] },
      { key: 'hasPets', type: 'boolean', label: { ar: 'يوجد حيوانات أليفة' } },
    ],
  },
  {
    section: 'services', id: 'cooking', enabled: true,
    name: { ar: 'طبخ وشيف', en: 'Cooking & chefs' },
    priceBasis: 'visit', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'optional', hours: 'required' },
    fields: [
      { key: 'cookLevel', type: 'select', label: { ar: 'المطلوب' }, required: true, options: [{ value: 'home_cook', label: { ar: 'طباخة منزلية' } }, { value: 'chef', label: { ar: 'شيف محترف' } }] },
      { key: 'peopleCount', type: 'number', label: { ar: 'عدد الأشخاص' }, required: true, min: 1, max: 200 },
      { key: 'mealType', type: 'select', label: { ar: 'الوجبة' }, options: [{ value: 'breakfast', label: { ar: 'فطور' } }, { value: 'lunch', label: { ar: 'غداء' } }, { value: 'dinner', label: { ar: 'عشاء' } }, { value: 'full_day', label: { ar: 'اليوم كله' } }] },
      { key: 'cuisine', type: 'text', label: { ar: 'نوع المطبخ (مصري، شرقي...)' } },
      { key: 'shoppingIncluded', type: 'boolean', label: { ar: 'تشمل شراء المكونات' } },
    ],
  },
  {
    section: 'services', id: 'plumbing', enabled: true,
    name: { ar: 'سباكة', en: 'Plumbing' },
    priceBasis: 'job', priceHint: { min: 100, max: 1500 }, credentialsRequired: true, requiredDocuments: [{ type: 'experience_certificate' }, { type: 'trade_license' }],
    schedule: { startsAt: 'optional', hours: 'optional' },
    fields: [
      { key: 'issueType', type: 'select', label: { ar: 'نوع المشكلة' }, required: true, options: [{ value: 'leak', label: { ar: 'تسريب' } }, { value: 'drain', label: { ar: 'انسداد' } }, { value: 'heater', label: { ar: 'سخان' } }, { value: 'install', label: { ar: 'تركيب' } }, { value: 'other', label: { ar: 'أخرى' } }] },
      { key: 'urgency', type: 'select', label: { ar: 'الاستعجال' }, options: [{ value: 'normal', label: { ar: 'عادي' } }, { value: 'urgent', label: { ar: 'عاجل (اليوم)' } }] },
    ],
  },
  {
    section: 'services', id: 'painting', enabled: true,
    name: { ar: 'نقاشة ودهانات', en: 'Painting' },
    priceBasis: 'job', priceHint: { min: 600, max: 9000 }, credentialsRequired: true, requiredDocuments: [{ type: 'experience_certificate' }, { type: 'trade_license' }],
    schedule: { startsAt: 'optional', hours: 'optional' },
    fields: [
      { key: 'paintType', type: 'select', label: { ar: 'نوع الدهان' }, required: true, options: [{ value: 'interior', label: { ar: 'داخلي' } }, { value: 'exterior', label: { ar: 'خارجي' } }, { value: 'both', label: { ar: 'الاثنان' } }] },
      { key: 'areaM2', type: 'number', label: { ar: 'المساحة التقريبية (م²)' }, required: true, min: 1, max: 100000 },
      { key: 'rooms', type: 'number', label: { ar: 'عدد الغرف' }, min: 1, max: 100 },
      { key: 'materialsBy', type: 'select', label: { ar: 'الخامات على من' }, options: [{ value: 'client', label: { ar: 'صاحب الطلب' } }, { value: 'worker', label: { ar: 'العامل' } }] },
    ],
  },
  {
    section: 'services', id: 'electrical', enabled: true,
    name: { ar: 'كهرباء', en: 'Electrical' },
    priceBasis: 'job', priceHint: { min: 80, max: 2000 }, credentialsRequired: true, requiredDocuments: [{ type: 'experience_certificate' }, { type: 'trade_license' }],
    schedule: { startsAt: 'optional', hours: 'optional' },
    fields: [
      { key: 'issueType', type: 'select', label: { ar: 'نوع العمل' }, required: true, options: [{ value: 'outlets', label: { ar: 'مفاتيح وبرايز' } }, { value: 'wiring', label: { ar: 'تمديدات' } }, { value: 'lighting', label: { ar: 'إضاءة' } }, { value: 'panel', label: { ar: 'لوحة كهرباء' } }, { value: 'install', label: { ar: 'تركيب' } }, { value: 'other', label: { ar: 'أخرى' } }] },
      { key: 'urgency', type: 'select', label: { ar: 'الاستعجال' }, options: [{ value: 'normal', label: { ar: 'عادي' } }, { value: 'urgent', label: { ar: 'عاجل (اليوم)' } }] },
    ],
  },
  {
    section: 'services', id: 'carpentry', enabled: true,
    name: { ar: 'نجارة', en: 'Carpentry' },
    priceBasis: 'job', priceHint: { min: 250, max: 5000 }, credentialsRequired: true, requiredDocuments: [{ type: 'experience_certificate' }, { type: 'trade_license' }],
    schedule: { startsAt: 'optional', hours: 'optional' },
    fields: [
      { key: 'workType', type: 'select', label: { ar: 'نوع العمل' }, required: true, options: [{ value: 'repair', label: { ar: 'إصلاح' } }, { value: 'install', label: { ar: 'تركيب' } }, { value: 'custom', label: { ar: 'تصنيع حسب الطلب' } }, { value: 'doors_windows', label: { ar: 'أبواب وشبابيك' } }] },
      { key: 'materialsBy', type: 'select', label: { ar: 'الخامات على من' }, options: [{ value: 'client', label: { ar: 'صاحب الطلب' } }, { value: 'worker', label: { ar: 'العامل' } }] },
    ],
  },
  {
    section: 'services', id: 'appliances', enabled: true,
    name: { ar: 'تكييف وأجهزة منزلية', en: 'AC & appliances' },
    priceBasis: 'job', priceHint: { min: 150, max: 1500 }, credentialsRequired: true, requiredDocuments: [{ type: 'experience_certificate' }, { type: 'trade_license' }],
    schedule: { startsAt: 'optional', hours: 'optional' },
    fields: [
      { key: 'applianceType', type: 'select', label: { ar: 'نوع الجهاز' }, required: true, options: [{ value: 'ac', label: { ar: 'تكييف' } }, { value: 'fridge', label: { ar: 'ثلاجة' } }, { value: 'washer', label: { ar: 'غسالة' } }, { value: 'heater', label: { ar: 'سخان' } }, { value: 'cooker', label: { ar: 'بوتاجاز' } }, { value: 'other', label: { ar: 'أخرى' } }] },
      { key: 'serviceType', type: 'select', label: { ar: 'الخدمة' }, required: true, options: [{ value: 'repair', label: { ar: 'إصلاح' } }, { value: 'maintenance', label: { ar: 'صيانة' } }, { value: 'install', label: { ar: 'تركيب' } }] },
      { key: 'brand', type: 'text', label: { ar: 'الماركة' } },
      { key: 'urgency', type: 'select', label: { ar: 'الاستعجال' }, options: [{ value: 'normal', label: { ar: 'عادي' } }, { value: 'urgent', label: { ar: 'عاجل (اليوم)' } }] },
    ],
  },
  {
    section: 'services', id: 'drivers', enabled: true,
    name: { ar: 'سائقون', en: 'Drivers' },
    priceBasis: 'day', priceHint: null, credentialsRequired: true, requiredDocuments: [{ type: 'driving_license' }],
    schedule: { startsAt: 'required', hours: 'optional' },
    fields: [
      { key: 'vehicleBy', type: 'select', label: { ar: 'السيارة من' }, required: true, options: [{ value: 'client_car', label: { ar: 'سيارة صاحب الطلب' } }, { value: 'driver_car', label: { ar: 'سيارة السائق' } }] },
      { key: 'purpose', type: 'select', label: { ar: 'الغرض' }, options: [{ value: 'daily', label: { ar: 'مشاوير يومية' } }, { value: 'trip', label: { ar: 'رحلة' } }, { value: 'school', label: { ar: 'مدرسة' } }, { value: 'airport', label: { ar: 'مطار' } }] },
      { key: 'intercity', type: 'boolean', label: { ar: 'خارج المدينة' } },
    ],
  },
  {
    section: 'services', id: 'security', enabled: true,
    name: { ar: 'حراسة وحرس شخصي', en: 'Security & bodyguard' },
    priceBasis: 'shift', priceHint: null, credentialsRequired: true, requiredDocuments: [{ type: 'security_license' }],
    schedule: { startsAt: 'required', hours: 'optional' },
    fields: [
      { key: 'guardType', type: 'select', label: { ar: 'نوع الخدمة' }, required: true, options: [{ value: 'guard', label: { ar: 'حارس' } }, { value: 'bodyguard', label: { ar: 'حرس شخصي' } }, { value: 'gate', label: { ar: 'بواب' } }] },
      { key: 'shift', type: 'select', label: { ar: 'الوردية' }, required: true, options: [{ value: 'day', label: { ar: 'نهارية' } }, { value: 'night', label: { ar: 'ليلية' } }, { value: 'full', label: { ar: '24 ساعة' } }] },
      { key: 'licensedRequired', type: 'boolean', label: { ar: 'يشترط ترخيصا' } },
    ],
  },
  {
    section: 'services', id: 'babysitting', enabled: true,
    name: { ar: 'جليسة أطفال', en: 'Babysitting' },
    priceBasis: 'hour', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'required' },
    fields: [
      { key: 'childrenCount', type: 'number', label: { ar: 'عدد الأطفال' }, required: true, min: 1, max: 15 },
      { key: 'youngestAgeMonths', type: 'number', label: { ar: 'عمر أصغر طفل (بالشهور)' }, required: true, min: 0, max: 240 },
      { key: 'overnight', type: 'boolean', label: { ar: 'تشمل المبيت' } },
    ],
  },
  {
    section: 'services', id: 'care', enabled: true,
    name: { ar: 'تمريض ورعاية كبار السن', en: 'Nursing & elderly care' },
    priceBasis: 'shift', priceHint: { min: 250, max: 800 }, credentialsRequired: true, requiredDocuments: [{ type: 'nursing_license' }],
    schedule: { startsAt: 'required', hours: 'optional' },
    fields: [
      { key: 'careType', type: 'select', label: { ar: 'نوع الخدمة' }, required: true, options: [{ value: 'companion', label: { ar: 'مرافقة' } }, { value: 'elderly_care', label: { ar: 'رعاية مسن' } }, { value: 'nursing', label: { ar: 'تمريض' } }] },
      { key: 'shift', type: 'select', label: { ar: 'الوردية' }, required: true, options: [{ value: 'day', label: { ar: 'نهارية' } }, { value: 'night', label: { ar: 'ليلية' } }, { value: 'full', label: { ar: '24 ساعة' } }] },
      { key: 'patientAge', type: 'number', label: { ar: 'عمر المريض' }, required: true, min: 0, max: 120 },
      { key: 'patientCondition', type: 'text', label: { ar: 'حالة المريض' }, required: true },
      { key: 'nursingTasks', type: 'text', label: { ar: 'المهام التمريضية المطلوبة' }, requiredIf: { key: 'careType', value: 'nursing' } },
    ],
  },
  {
    section: 'services', id: 'events', enabled: true,
    name: { ar: 'مناسبات وحفلات', en: 'Events & parties' },
    priceBasis: 'event', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'optional' },
    fields: [
      { key: 'eventType', type: 'select', label: { ar: 'نوع المناسبة' }, required: true, options: [{ value: 'wedding', label: { ar: 'زفاف' } }, { value: 'birthday', label: { ar: 'عيد ميلاد' } }, { value: 'family', label: { ar: 'تجمع عائلي' } }, { value: 'other', label: { ar: 'أخرى' } }] },
      { key: 'guestCount', type: 'number', label: { ar: 'عدد الضيوف' }, required: true, min: 1, max: 2000 },
      { key: 'staffNeeded', type: 'number', label: { ar: 'عدد العاملين المطلوب' }, required: true, min: 1, max: 100 },
      { key: 'venueType', type: 'select', label: { ar: 'المكان' }, options: [{ value: 'home', label: { ar: 'منزل' } }, { value: 'hall', label: { ar: 'قاعة' } }, { value: 'outdoor', label: { ar: 'مكان مفتوح' } }] },
    ],
  },
  {
    section: 'services', id: 'moving', enabled: true,
    name: { ar: 'نقل أثاث وفك وتركيب', en: 'Moving & furniture' },
    priceBasis: 'job', priceHint: { min: 1200, max: 6000 }, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'optional' },
    fields: [
      { key: 'moveType', type: 'select', label: { ar: 'نوع النقل' }, required: true, options: [{ value: 'home', label: { ar: 'منزل' } }, { value: 'office', label: { ar: 'مكتب' } }] },
      { key: 'workersNeeded', type: 'number', label: { ar: 'عدد العمال المطلوب' }, required: true, min: 1, max: 50 },
      { key: 'floorsFrom', type: 'number', label: { ar: 'الدور (من)' }, min: 0, max: 60 },
      { key: 'elevatorFrom', type: 'boolean', label: { ar: 'يوجد مصعد (من)' } },
      { key: 'floorsTo', type: 'number', label: { ar: 'الدور (إلى)' }, min: 0, max: 60 },
      { key: 'elevatorTo', type: 'boolean', label: { ar: 'يوجد مصعد (إلى)' } },
      { key: 'packingNeeded', type: 'boolean', label: { ar: 'يشمل التغليف' } },
    ],
  },
  {
    section: 'services', id: 'gardening', enabled: true,
    name: { ar: 'حدائق وصيانة', en: 'Gardening & maintenance' },
    priceBasis: 'job', priceHint: { min: 200, max: 5000 }, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'optional', hours: 'optional' },
    fields: [
      { key: 'workType', type: 'select', label: { ar: 'نوع العمل' }, required: true, options: [{ value: 'maintenance', label: { ar: 'صيانة دورية' } }, { value: 'planting', label: { ar: 'زراعة' } }, { value: 'design', label: { ar: 'تنسيق' } }] },
      { key: 'areaM2', type: 'number', label: { ar: 'المساحة التقريبية (م²)' }, min: 1, max: 100000 },
      { key: 'equipmentBy', type: 'select', label: { ar: 'المعدات على من' }, options: [{ value: 'client', label: { ar: 'صاحب الطلب' } }, { value: 'worker', label: { ar: 'العامل' } }] },
    ],
  },
// ===== قسم إكرام: خدمات الوفاة، قسم مستقل بمدخل مستقل (ليس ضمن المهن) =====
  {
    section: 'ikram', id: 'ikram_azaa', enabled: true,
    name: { ar: 'عزاء', en: 'Condolence gathering (azaa)' },
    priceBasis: 'event', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'optional' },
    fields: [
      { key: 'azaaFor', type: 'select', label: { ar: 'العزاء' }, required: true, options: [{ value: 'men', label: { ar: 'رجال' } }, { value: 'women', label: { ar: 'سيدات' } }, { value: 'both', label: { ar: 'رجال وسيدات' } }] },
      { key: 'venueType', type: 'select', label: { ar: 'المكان' }, required: true, options: [{ value: 'hall', label: { ar: 'سرادق أو قاعة' } }, { value: 'mosque', label: { ar: 'مسجد' } }, { value: 'home', label: { ar: 'منزل' } }] },
      { key: 'days', type: 'number', label: { ar: 'عدد الأيام' }, required: true, min: 1, max: 7 },
      { key: 'attendeesExpected', type: 'number', label: { ar: 'عدد الحضور المتوقع' }, required: true, min: 1, max: 5000 },
      { key: 'chairsAndTent', type: 'boolean', label: { ar: 'كراسي وسرادق' } },
      { key: 'hospitality', type: 'boolean', label: { ar: 'ضيافة (قهوة وتمر ومياه)' } },
      { key: 'reciter', type: 'boolean', label: { ar: 'قارئ قرآن' } },
    ],
  },
  {
    section: 'ikram', id: 'ikram_burial', enabled: true,
    name: { ar: 'دفن', en: 'Burial' },
    priceBasis: 'job', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'none' },
    fields: [
      { key: 'deceasedGender', type: 'select', label: { ar: 'المتوفى' }, required: true, options: [{ value: 'male', label: { ar: 'رجل' } }, { value: 'female', label: { ar: 'سيدة' } }] },
      { key: 'cemeteryType', type: 'select', label: { ar: 'المقبرة' }, required: true, options: [{ value: 'family_tomb', label: { ar: 'مدفن عائلة' } }, { value: 'public', label: { ar: 'مقابر عامة' } }, { value: 'unknown', label: { ar: 'لم تحدد بعد' } }] },
      { key: 'ghusl', type: 'boolean', label: { ar: 'تغسيل' } },
      { key: 'kafan', type: 'boolean', label: { ar: 'تكفين' } },
      { key: 'hearse', type: 'boolean', label: { ar: 'سيارة نقل الموتى' } },
      { key: 'permitsHelp', type: 'boolean', label: { ar: 'مساعدة في التصاريح والأوراق' } },
    ],
  },
  {
    section: 'ikram', id: 'ikram_ghusl_kafan', enabled: true,
    name: { ar: 'تغسيل وتكفين', en: 'Ritual washing & shroud' },
    priceBasis: 'job', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'none' },
    fields: [
      { key: 'deceasedGender', type: 'select', label: { ar: 'المتوفى' }, required: true, options: [{ value: 'male', label: { ar: 'رجل' } }, { value: 'female', label: { ar: 'سيدة' } }] },
      { key: 'ghusl', type: 'boolean', label: { ar: 'تغسيل' } },
      { key: 'kafan', type: 'boolean', label: { ar: 'تكفين' } },
      { key: 'place', type: 'select', label: { ar: 'المكان' }, required: true, options: [{ value: 'home', label: { ar: 'المنزل' } }, { value: 'hospital', label: { ar: 'المستشفى' } }, { value: 'morgue', label: { ar: 'المشرحة أو الثلاجة' } }, { value: 'mosque', label: { ar: 'مسجد أو مغسلة' } }] },
    ],
  },
  {
    section: 'ikram', id: 'ikram_hearse', enabled: true,
    name: { ar: 'سيارة نقل الموتى', en: 'Hearse' },
    priceBasis: 'job', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'none' },
    fields: [
      { key: 'pickupFrom', type: 'select', label: { ar: 'الاستلام من' }, required: true, options: [{ value: 'hospital', label: { ar: 'مستشفى' } }, { value: 'home', label: { ar: 'منزل' } }, { value: 'morgue', label: { ar: 'مشرحة أو ثلاجة' } }] },
      { key: 'destination', type: 'select', label: { ar: 'الوجهة' }, required: true, options: [{ value: 'mosque', label: { ar: 'مسجد للصلاة' } }, { value: 'cemetery', label: { ar: 'المقبرة' } }, { value: 'other_city', label: { ar: 'مدينة أخرى' } }] },
      { key: 'withAttendants', type: 'boolean', label: { ar: 'مع مرافقين لحمل الجثمان' } },
    ],
  },
  {
    section: 'ikram', id: 'ikram_full', enabled: true,
    name: { ar: 'مراسم الجنازة كاملة', en: 'Full funeral arrangements' },
    priceBasis: 'job', priceHint: null, credentialsRequired: false, requiredDocuments: [],
    schedule: { startsAt: 'required', hours: 'none' },
    fields: [
      { key: 'deceasedGender', type: 'select', label: { ar: 'المتوفى' }, required: true, options: [{ value: 'male', label: { ar: 'رجل' } }, { value: 'female', label: { ar: 'سيدة' } }] },
      { key: 'ghusl', type: 'boolean', label: { ar: 'تغسيل' } },
      { key: 'kafan', type: 'boolean', label: { ar: 'تكفين' } },
      { key: 'hearse', type: 'boolean', label: { ar: 'سيارة نقل الموتى' } },
      { key: 'burial', type: 'boolean', label: { ar: 'دفن' } },
      { key: 'azaa', type: 'boolean', label: { ar: 'عزاء' } },
      { key: 'azaaDays', type: 'number', label: { ar: 'عدد أيام العزاء' }, min: 1, max: 7 },
      { key: 'attendeesExpected', type: 'number', label: { ar: 'عدد الحضور المتوقع' }, min: 1, max: 5000 },
    ],
  },
];

// أسس السعر: نص العرض في الواجهة
const PRICE_BASES = {
  hour: { ar: 'للساعة' }, job: { ar: 'للمهمة' }, visit: { ar: 'للزيارة' }, event: { ar: 'للمناسبة' }, shift: { ar: 'للوردية' }, day: { ar: 'لليوم' }, month: { ar: 'للشهر' },
};

const DEFAULT_CATEGORY = 'cleaning';

// يتحقق من تفاصيل الطلب حسب الفئة، يرجع { value } أو { error }
function validateDetails(category, input) {
  const details = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const out = {};
  for (const f of category.fields) {
    const raw = details[f.key];
    const missing = raw === undefined || raw === null || raw === '';
    const needed = f.required || (f.requiredIf && details[f.requiredIf.key] === f.requiredIf.value);
    if (missing) {
      if (needed) return { error: `الحقل مطلوب: ${f.label.ar}` };
      continue;
    }
    if (f.type === 'number') {
      const n = Number(raw);
      if (!Number.isFinite(n) || (f.min != null && n < f.min) || (f.max != null && n > f.max)) return { error: `قيمة غير صالحة: ${f.label.ar}` };
      out[f.key] = n;
    } else if (f.type === 'text') {
      if (typeof raw !== 'string') return { error: `قيمة غير صالحة: ${f.label.ar}` };
      out[f.key] = raw.trim().slice(0, 300);
    } else if (f.type === 'select') {
      if (!f.options.some((o) => o.value === raw)) return { error: `اختيار غير صالح: ${f.label.ar}` };
      out[f.key] = raw;
    } else if (f.type === 'boolean') {
      if (typeof raw !== 'boolean') return { error: `قيمة غير صالحة: ${f.label.ar}` };
      out[f.key] = raw;
    }
  }
  return { value: out };
}

// يتحقق من تعريف فئة جديدة أو معدلة (يأتي من الأدمن). يرجع { value } أو { error }
const FIELD_TYPES = ['number', 'text', 'select', 'boolean'];
const SCHED = ['required', 'optional', 'none'];
function validateDefinition(def, { partial = false } = {}) {
  const d = def && typeof def === 'object' ? def : {};
  const out = {};
  const txt = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
  if (!partial || d.id !== undefined) { if (!/^[a-z][a-z0-9_]{1,30}$/.test(d.id || '')) return { error: 'معرف الفئة: حروف إنجليزية صغيرة وأرقام وشرطة سفلية فقط' }; out.id = d.id; }
  if (!partial || d.name !== undefined) { if (!d.name || !txt(d.name.ar, 80)) return { error: 'اسم الفئة بالعربية مطلوب' }; out.name = { ar: d.name.ar.trim(), ...(txt(d.name.en, 80) ? { en: d.name.en.trim() } : {}) }; }
  if (!partial || d.priceBasis !== undefined) { if (!PRICE_BASES[d.priceBasis]) return { error: 'أساس السعر غير صالح' }; out.priceBasis = d.priceBasis; }
  if (d.priceHint !== undefined) {
    if (d.priceHint === null) out.priceHint = null;
    else {
      const { min, max } = d.priceHint || {};
      if ((min != null && !(Number(min) >= 0)) || (max != null && !(Number(max) >= 0)) || (min != null && max != null && Number(min) > Number(max))) return { error: 'نطاق السعر غير صالح' };
      out.priceHint = { min: min == null ? null : Number(min), max: max == null ? null : Number(max) };
    }
  }
  if (d.schedule !== undefined || !partial) {
    const s = d.schedule || {};
    if (!SCHED.includes(s.startsAt) || !SCHED.includes(s.hours)) return { error: 'إعداد الجدولة غير صالح' };
    out.schedule = { startsAt: s.startsAt, hours: s.hours };
  }
  if (d.section !== undefined || !partial) { if (!['services', 'ikram'].includes(d.section || 'services')) return { error: 'القسم غير صالح' }; out.section = d.section || 'services'; }
  if (d.credentialsRequired !== undefined) out.credentialsRequired = !!d.credentialsRequired;
  if (d.requiredDocuments !== undefined) {
    const { DOC_TYPES } = require('./documents');
    if (!Array.isArray(d.requiredDocuments) || d.requiredDocuments.length > 6 || d.requiredDocuments.some((x) => !x || !DOC_TYPES[x.type] || (x.minYears != null && !(Number(x.minYears) >= 0 && Number(x.minYears) <= 60)))) return { error: 'المستندات المطلوبة غير صالحة' };
    out.requiredDocuments = d.requiredDocuments.map((x) => ({ type: x.type, ...(x.minYears != null ? { minYears: Number(x.minYears) } : {}) }));
    out.credentialsRequired = out.requiredDocuments.length > 0;
  }
  if (d.enabled !== undefined) out.enabled = !!d.enabled;
  if (d.order !== undefined) out.order = Number(d.order) || 0;
  if (d.fields !== undefined || !partial) {
    if (!Array.isArray(d.fields) || d.fields.length > 20) return { error: 'الحقول: قائمة بحد أقصى 20 حقلا' };
    const keys = new Set(); const fields = [];
    for (const f of d.fields) {
      if (!f || !/^[a-zA-Z][a-zA-Z0-9]{0,30}$/.test(f.key || '') || keys.has(f.key)) return { error: 'مفتاح حقل غير صالح أو مكرر' };
      if (!FIELD_TYPES.includes(f.type)) return { error: `نوع الحقل غير صالح: ${f.key}` };
      if (!f.label || !txt(f.label.ar, 100)) return { error: `عنوان الحقل بالعربية مطلوب: ${f.key}` };
      keys.add(f.key);
      const nf = { key: f.key, type: f.type, label: { ar: f.label.ar.trim() } };
      if (f.required) nf.required = true;
      if (f.type === 'number') { if (f.min != null) nf.min = Number(f.min); if (f.max != null) nf.max = Number(f.max); if ((nf.min != null && !Number.isFinite(nf.min)) || (nf.max != null && !Number.isFinite(nf.max))) return { error: `حدود الحقل غير صالحة: ${f.key}` }; }
      if (f.type === 'select') {
        if (!Array.isArray(f.options) || f.options.length < 2 || f.options.length > 30 || f.options.some((o) => !o || !/^[a-zA-Z0-9_]{1,40}$/.test(o.value || '') || !o.label || !txt(o.label.ar, 80))) return { error: `خيارات الحقل غير صالحة: ${f.key}` };
        nf.options = f.options.map((o) => ({ value: o.value, label: { ar: o.label.ar.trim() } }));
      }
      if (f.requiredIf) { if (!f.requiredIf.key || f.requiredIf.value === undefined) return { error: `شرط الحقل غير صالح: ${f.key}` }; nf.requiredIf = { key: f.requiredIf.key, value: f.requiredIf.value }; }
      fields.push(nf);
    }
    out.fields = fields;
  }
  return { value: out };
}

module.exports = { CATEGORY_SEEDS, PRICE_BASES, DEFAULT_CATEGORY, validateDetails, validateDefinition };
