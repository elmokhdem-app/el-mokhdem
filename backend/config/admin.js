// config/admin.js : عتبات "ما يستحق الانتباه" في شاشة المراقبة. قابلة للتعديل بلا تغيير منطق.
module.exports = {
  staleOpenHours: 48,        // وظيفة مفتوحة منذ هذه المدة بلا أي متقدمة
  longAssignedDays: 7,       // وظيفة مُسندة ولم تُكمل بعد هذه المدة
  ikramStaleHours: 3,        // طلب إكرام (وفاة) بلا رد: مهلة أقصر لأنه عاجل. القيمة افتراضية تنتظر تأكيد صاحب المنصة
  lowRating: 2,              // تقييم يساوي أو أقل يظهر كمشكلة
  repeatCancelCount: 3,      // مالك ألغى هذا العدد من الوظائف أو أكثر
};
// سياسات المنصة
module.exports.policy = {
  enforceCredentials: process.env.ENFORCE_CREDENTIALS !== '0', // قرار صاحب المنصة: إلزامي. المستندات المطلوبة تعتمدها الإدارة قبل التقديم
};
module.exports.defaultCommissionPercent = 10; // القيمة الابتدائية بقرار صاحب المنصة، يغيرها من الإعدادات دون كود
