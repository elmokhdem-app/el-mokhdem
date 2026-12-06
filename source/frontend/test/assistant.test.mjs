// اختبار مساعد الطلب: التحقق الصارم من الرد، حذف البيانات الخاصة، الفشل الصريح
import assert from 'node:assert/strict';
import { validate, scrub, analyze } from '../services/assistant.js';
const cats = [{ id: 'plumbing', name: { ar: 'سباكة', en: 'Plumbing' }, priceHint: { min: 150, max: 600 } }, { id: 'cleaning', name: { ar: 'تنظيف' } }];
const t = (n, f) => { try { f(); console.log('ok -', n); } catch (e) { console.error('FAIL -', n, e.message); process.exitCode = 1; } };
const ta = async (n, f) => { try { await f(); console.log('ok -', n); } catch (e) { console.error('FAIL -', n, e.message); process.exitCode = 1; } };
t('valid reply passes', () => assert.deepEqual(validate('{"category":"plumbing","title":"x","issue":"y","urgency":"today","question":null}', cats), { category: 'plumbing', title: 'x', issue: 'y', urgency: 'today', question: null }));
t('unknown category becomes null', () => assert.equal(validate({ category: 'rocket', urgency: 'now' }, cats).category, null));
t('bad urgency falls back to flexible', () => assert.equal(validate({ category: 'cleaning', urgency: 'asap' }, cats).urgency, 'flexible'));
t('fenced json and extra text are parsed', () => assert.equal(validate('```json\n{"category":"cleaning"}\n```', cats).category, 'cleaning'));
t('garbage returns null', () => assert.equal(validate('sorry I cannot', cats), null));
t('price keys from the model are ignored', () => assert.equal('price' in validate({ category: 'plumbing', price: 99 }, cats), false));
t('scrub removes phones and emails', () => { const s = scrub('call 01012345678 or a@b.com الحنفية بتنقط'); assert.ok(!/0101/.test(s) && !/@/.test(s) && /الحنفية/.test(s)); });
t('scrub converts Arabic-Indic digits then removes long numbers', () => assert.ok(!/\d{7}/.test(scrub('٠١٠١٢٣٤٥٦٧٨'))));
await ta('too short text throws without calling the network', async () => { let called = false; await assert.rejects(analyze('a', cats, '', { fetchImpl: () => { called = true; } }), { code: 'too_short' }); assert.equal(called, false); });
await ta('network failure surfaces as unavailable, no canned reply', async () => assert.rejects(analyze('الحنفية بتنقط', cats, '', { retryDelay: 0, fetchImpl: async () => { throw new Error('offline'); } }), { code: 'unavailable' }));
await ta('request body carries only scrubbed text', async () => { let body; await analyze('الحنفية بتنقط 01012345678', cats, '', { fetchImpl: async (u, o) => { body = o.body; return { ok: true, json: async () => ({ choices: [{ message: { content: '{"category":"plumbing"}' } }] }) }; } }); assert.ok(!body.includes('01012345678')); });
await ta('the free limit (402) is reported as busy, not retried, not faked', async () => { let n = 0; await assert.rejects(analyze('الحنفية بتنقط', cats, '', { retryDelay: 0, fetchImpl: async () => { n += 1; return { ok: false, status: 402 }; } }), { code: 'busy' }); assert.equal(n, 1); });
await ta('a transient server error is retried and then succeeds', async () => { let n = 0; const o = await analyze('الحنفية بتنقط', cats, '', { retryDelay: 0, fetchImpl: async () => { n += 1; return n < 3 ? { ok: false, status: 500 } : { ok: true, json: async () => ({ choices: [{ message: { content: '{"category":"plumbing"}' } }] }) }; } }); assert.equal(o.category, 'plumbing'); assert.equal(n, 3); });
