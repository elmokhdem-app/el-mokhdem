// اختبار الإملاء الصوتي: سفاري يوقف عند أول سكتة، فنتأكد أن النص يتراكم وأن التسجيل يعود وحده
import assert from 'node:assert/strict';
import { createDictation, langChain } from '../services/dictation.js';

const t = (n, f) => { try { f(); console.log('ok -', n); } catch (e) { console.error('FAIL -', n, e.message); process.exitCode = 1; } };

// محرك تعرف وهمي: يسجل كل نسخة، ونستطيع تحريك النتائج والانتهاء والأخطاء
function fakeRecognition() {
  const made = [];
  class Fake {
    constructor() { this.started = 0; this.stopped = 0; made.push(this); }
    start() { this.started += 1; }
    stop() { this.stopped += 1; if (this.onend) this.onend(); }
    result(list, from = 0) { this.onresult({ resultIndex: from, results: list }); }
    end() { if (this.onend) this.onend(); }
    fail(error) { if (this.onerror) this.onerror({ error }); }
  }
  return { Fake, made };
}
const res = (text, final) => Object.assign([{ transcript: text }], { isFinal: final });

t('asks for a continuous Egyptian session', () => {
  const { Fake, made } = fakeRecognition();
  const d = createDictation({ Recognition: Fake, lang: 'ar', onText: () => {} });
  d.start();
  assert.equal(made.length, 1);
  assert.equal(made[0].continuous, true);
  assert.equal(made[0].interimResults, true);
  assert.equal(made[0].lang, 'ar-EG');
});

t('shows interim text while speaking', () => {
  const { Fake, made } = fakeRecognition();
  let seen = '';
  const d = createDictation({ Recognition: Fake, lang: 'ar', onText: (v) => { seen = v; } });
  d.start();
  made[0].result([res('الحنفية في', false)]);
  assert.equal(seen, 'الحنفية في');
});

t('keeps the whole sentence across a pause restart (the Safari bug)', () => {
  const { Fake, made } = fakeRecognition();
  let seen = '';
  const d = createDictation({ Recognition: Fake, lang: 'ar', onText: (v) => { seen = v; } });
  d.start();
  made[0].result([res('الحنفية في المطبخ بتنقط', true)]);
  made[0].end();                       // سفاري ينهي الجلسة عند السكتة
  assert.equal(made.length, 2, 'a new session starts by itself');
  assert.equal(made[1].started, 1);
  made[1].result([res('من امبارح وعايزها تتصلح النهارده', true)]);
  assert.equal(seen, 'الحنفية في المطبخ بتنقط من امبارح وعايزها تتصلح النهارده');
});

t('does not restart after the user taps stop', () => {
  const { Fake, made } = fakeRecognition();
  const d = createDictation({ Recognition: Fake, lang: 'ar', onText: () => {} });
  d.start();
  d.stop();
  assert.equal(made[0].stopped, 1);
  assert.equal(made.length, 1, 'no new session after stop');
  assert.equal(d.isListening(), false);
});

t('keeps text already typed in the box', () => {
  const { Fake, made } = fakeRecognition();
  let seen = '';
  const d = createDictation({ Recognition: Fake, lang: 'ar', baseText: () => 'محتاجة سباك', onText: (v) => { seen = v; } });
  d.start();
  made[0].result([res('النهارده', true)]);
  assert.equal(seen, 'محتاجة سباك النهارده');
});

t('falls back from ar-EG to ar when the language is unsupported', () => {
  const { Fake, made } = fakeRecognition();
  const d = createDictation({ Recognition: Fake, lang: 'ar', onText: () => {} });
  d.start();
  made[0].fail('language-not-supported');
  assert.equal(made.length, 2);
  assert.equal(made[1].lang, 'ar');
});

t('a denied microphone stops and reports it', () => {
  const { Fake, made } = fakeRecognition();
  let err = '';
  const d = createDictation({ Recognition: Fake, lang: 'ar', onText: () => {}, onError: (c) => { err = c; } });
  d.start();
  made[0].fail('not-allowed');
  assert.equal(err, 'denied');
  assert.equal(d.isListening(), false);
});

t('language chain: Egyptian then plain Arabic, English alone', () => {
  assert.deepEqual(langChain('ar'), ['ar-EG', 'ar']);
  assert.deepEqual(langChain('en'), ['en-US']);
});
