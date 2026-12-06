// services/assistant.js : مساعد الطلب الذكي.
// يرسل نص العميل فقط (بعد حذف الأرقام الطويلة والبريد) إلى خدمة نموذج لغوي بلا مفتاح، ويطلب JSON صارما.
// الرد لا يُصدَّق: نتحقق من الفئة مقابل الفئات الحية ومن باقي الحقول، والسعر لا يأتي من النموذج أبدا (من priceHint فقط).
// إن فشل أي شيء نرجع بخطأ صريح ليظهر النموذج اليدوي، بلا ردود جاهزة ولا كلمات مفتاحية.
export const ENDPOINT = 'https://text.pollinations.ai/openai';
export const URGENCY = ['now', 'today', 'flexible'];

// لا يغادر الجهاز: اسم أو رقم هاتف أو عنوان. نحذف ما يشبه الهاتف والبريد والروابط قبل الإرسال
export const scrub = (s) => String(s || '')
  .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, ' ')
  .replace(/https?:\/\/\S+/g, ' ')
  .replace(/\+?\d[\d\s-]{6,}\d/g, ' ')
  .replace(/\d{4,}/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, 600);

const buildMessages = (text, categories, answer) => {
  const list = categories.map((c) => `${c.id} = ${c.name.en || c.name.ar} / ${c.name.ar}`).join('\n');
  const system = [
    'You classify a household-services request written by a client in Egyptian Arabic (or English).',
    'Reply with ONE JSON object only, no markdown, with exactly these keys:',
    '{"category": <one id from the list, or null if none fits>, "title": <short title, max 6 words, same language as the client>,',
    ' "issue": <one sentence describing the problem, same language as the client>, "urgency": "now"|"today"|"flexible",',
    ' "question": <ONE short clarifying question in the client\'s language if a key detail is missing, else null>}',
    'Rules: never invent prices, names, phone numbers or addresses. Use null for category if unsure. Ask at most one question.',
    'Categories (id = name):', list,
  ].join('\n');
  const user = answer ? `${text}\n\nAnswer to your question: ${answer}` : text;
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
};

// تحقق صارم من الرد. يرجع كائنا نظيفا أو null
export const validate = (raw, categories) => {
  let o = raw;
  if (typeof raw === 'string') {
    const m = raw.replace(/```(?:json)?/g, '').match(/\{[\s\S]*\}/);
    if (!m) return null;
    try { o = JSON.parse(m[0]); } catch (e) { return null; }
  }
  if (!o || typeof o !== 'object') return null;
  const cat = categories.find((c) => c.id === o.category);
  const str = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const q = str(o.question, 160);
  return {
    category: cat ? cat.id : null,
    title: str(o.title, 60),
    issue: str(o.issue, 200),
    urgency: URGENCY.includes(o.urgency) ? o.urgency : 'flexible',
    question: q && q.toLowerCase() !== 'null' ? q : null,
  };
};

export async function analyze(text, categories, answer, opts = {}) {
  const { fetchImpl } = opts;
  const f = fetchImpl || fetch;
  const clean = scrub(text);
  if (clean.length < 4) { const e = new Error('too_short'); e.code = 'too_short'; throw e; }
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt) await new Promise((r) => setTimeout(r, opts.retryDelay != null ? opts.retryDelay : 2500 * attempt));
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 22000) : null;
    try {
      const res = await f(ENDPOINT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ model: 'openai', temperature: 0, response_format: { type: 'json_object' }, messages: buildMessages(clean, categories, answer ? scrub(answer) : '') }),
      });
      if (res.status === 402 || res.status === 429) { const b = new Error('busy'); b.code = 'busy'; b.stop = true; throw b; }
      if (!res.ok) throw new Error(`http_${res.status}`);
      const data = await res.json();
      const out = validate(data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content, categories);
      if (!out) throw new Error('bad_json');
      return out;
    } catch (e) { lastErr = e; if (e.stop) break; } finally { if (timer) clearTimeout(timer); }
  }
  const err = new Error(lastErr ? lastErr.message : 'failed'); err.code = lastErr && lastErr.code === 'busy' ? 'busy' : 'unavailable'; throw err;
}

// موعد مقترح من الاستعجال: الآن/اليوم = الساعة القادمة، مرن = غدا نفس الساعة
export const whenFromUrgency = (urgency, toLocalValue) => {
  const d = new Date(); d.setSeconds(0, 0); d.setMinutes(0); d.setHours(d.getHours() + 1);
  if (urgency === 'flexible') d.setDate(d.getDate() + 1);
  return toLocalValue(d);
};
