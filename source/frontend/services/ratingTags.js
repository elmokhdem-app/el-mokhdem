// services/ratingTags.js : وسوم التقييم السريعة ووصف كل عدد نجوم.
// الوسوم تتغير مع النجوم: 4-5 إيجابية، 1-3 سلبية. كل وسم مفتاح i18n يبدأ بـ rate.tag.
export const POS_TAGS = ['punctual', 'clean', 'polite', 'skilled', 'fairPrice', 'again'];
export const NEG_TAGS = ['late', 'messy', 'rude', 'pricey', 'unskilled', 'noShow'];

// وصف يتغير مع كل نجمة
export const LABEL_BY_SCORE = { 1: 'awful', 2: 'bad', 3: 'ok', 4: 'good', 5: 'great' };

export const tagsFor = (score) => (Number(score) >= 4 ? POS_TAGS : NEG_TAGS);

export const labelKey = (score) => {
  const k = LABEL_BY_SCORE[Number(score)];
  return k ? `rate.label.${k}` : '';
};

// الوسوم المسموح إرسالها للسيرفر: نتحقق أن كل وسم من القائمة المعروفة
export const cleanTags = (list, score) => {
  const allowed = new Set(tagsFor(score));
  return (Array.isArray(list) ? list : []).filter((t) => allowed.has(t)).slice(0, 6);
};
