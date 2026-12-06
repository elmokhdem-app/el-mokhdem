// services/dictation.js : الإملاء الصوتي في المتصفح.
// سفاري على الآيفون يوقف التعرف عند أول سكتة (onend)، فنعيد تشغيله تلقائيا
// ونجمع النص عبر مرات إعادة التشغيل حتى يضغط المستخدم «إيقاف».
// كل المنطق هنا بلا واجهة، فيمكن اختباره بمحرك تعرف وهمي.

export const getRecognition = () => {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

// ألسنة المحاولة بالترتيب: ar-EG ثم ar إن لم يدعم المتصفح اللغة المصرية
export const langChain = (lang) => (lang === 'en' ? ['en-US'] : ['ar-EG', 'ar']);

export function createDictation(opts) {
  const {
    Recognition, lang = 'ar', onText, onState, onError,
    baseText = () => '', setTimer = setTimeout, clearTimer = clearTimeout,
  } = opts;

  let stopped = true;      // المستخدم أوقف (أو لم يبدأ)
  let langIndex = 0;
  let committed = '';      // النص النهائي المتراكم عبر مرات إعادة التشغيل
  let base = '';
  let restartTimer = null;
  let gen = 0;             // كل جلسة لها رقم، فلا تعيد جلسة قديمة تشغيل نفسها
  let active = null;       // الجلسة الجارية، لنغلق الميكروفون فعلا عند الإيقاف

  const emit = (interim = '') => {
    const text = `${base ? `${base} ` : ''}${committed}${interim}`.replace(/\s+/g, ' ').trim();
    if (onText) onText(text);
  };

  const build = (my) => {
    const r = new Recognition();
    r.lang = langChain(lang)[langIndex];
    r.continuous = true;
    r.interimResults = true;

    r.onresult = (e) => {
      if (my !== gen) return;
      let interim = '';
      const from = typeof e.resultIndex === 'number' ? e.resultIndex : 0;
      for (let i = from; i < e.results.length; i += 1) {
        const res = e.results[i];
        if (res.isFinal) committed += `${res[0].transcript} `;
        else interim += res[0].transcript;
      }
      emit(interim);
    };

    r.onerror = (e) => {
      const code = e && e.error;
      // لغة غير مدعومة: جرّب اللغة العامة مرة واحدة، بجلسة جديدة باللغة الجديدة
      if (code === 'language-not-supported' && langIndex < langChain(lang).length - 1) {
        langIndex += 1;
        gen += 1;
        try { r.stop(); } catch (x) { /* تجاهل */ }
        launch();
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        stopped = true;
        gen += 1;
        if (onError) onError('denied');
      }
      // no-speech و aborted متوقعة عند السكتة، وإعادة التشغيل في onend تكفي
    };

    // سفاري: ينتهي التسجيل عند أول سكتة، فنعيد التشغيل ونكمل في نفس النص
    r.onend = () => {
      if (stopped || my !== gen) { if (onState) onState('idle'); return; }
      launch();
    };

    return r;
  };

  const launch = () => {
    if (stopped) return;
    const my = ++gen;
    const r = build(my);
    active = r;
    if (onState) onState('listening');
    try {
      r.start();
    } catch (x) {
      // بعض المتصفحات ترفض البدء فورا بعد onend: نحاول بعد لحظة
      restartTimer = setTimer(() => { if (!stopped && my === gen) launch(); }, 300);
    }
  };

  return {
    start() {
      if (!Recognition) { if (onError) onError('unsupported'); return false; }
      stopped = false; langIndex = 0; committed = ''; gen = 0;
      base = String(baseText() || '').trim();
      launch();
      return !stopped;
    },
    stop() {
      stopped = true;
      gen += 1;
      if (restartTimer) { clearTimer(restartTimer); restartTimer = null; }
      try { active && active.stop(); } catch (e) { /* تجاهل */ }
      active = null;
      if (onState) onState('idle');
    },
    isListening: () => !stopped,
    // للاختبار: النص المتراكم حتى الآن
    text: () => `${base ? `${base} ` : ''}${committed}`.replace(/\s+/g, ' ').trim(),
  };
}
