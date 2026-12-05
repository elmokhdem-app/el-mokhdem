// أنواع مستندات الاعتماد. الفئات تحدد ما تتطلبه (requiredDocuments) والأدمن يوافق على كل مستند.
module.exports = {
  DOC_TYPES: {
    national_id: { ar: 'بطاقة الرقم القومي', needsYears: false },
    police_clearance: { ar: 'فيش وتشبيه (صحيفة الحالة الجنائية)', needsYears: false },
    nursing_license: { ar: 'ترخيص مزاولة مهنة التمريض', needsYears: false },
    security_license: { ar: 'ترخيص أعمال الحراسة', needsYears: false },
    driving_license: { ar: 'رخصة قيادة سارية', needsYears: false },
    experience_certificate: { ar: 'شهادة خبرة', needsYears: false },
    trade_license: { ar: 'ترخيص مزاولة المهنة', needsYears: false },
  },
  // لا يرى مقدم الخدمة أي طلب قبل اعتماد الإدارة لهذه المستندات (مثل inDrive). الباقي يحدده كل تصنيف.
  BASE_DOCUMENTS: [{ type: 'national_id' }, { type: 'police_clearance' }],
  MAX_IMAGE_CHARS: 700000,
};
