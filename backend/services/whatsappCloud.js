// إرسال رمز تحقق عبر WhatsApp Cloud API باستخدام قالب مصادقة (Authentication template).
// المرجع: POST /<PHONE_NUMBER_ID>/messages مع components: body + button (نفس الرمز مرتين).
const { otpConfig } = require('../config/whatsappOtp');

class WhatsAppSendError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'WhatsAppSendError';
    this.status = status;
  }
}

async function sendAuthenticationCode(toE164, code) {
  const c = otpConfig();

  // وضع السجل: للاختبار المحلي فقط، لا يرسل شيئا ويكتب الرمز في الطرفية.
  if (c.sendMode === 'log') {
    console.log('[whatsapp-otp] log mode: code for', toE164, 'is', code);
    return { ok: true, messageId: null, logged: true };
  }

  const url = `https://graph.facebook.com/${c.graphVersion}/${c.phoneNumberId}/messages`;
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toE164.replace(/^\+/, ''),
    type: 'template',
    template: {
      name: c.templateName,
      language: { code: c.templateLang },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: code }] },
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
      ],
    },
  };

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
  } catch (e) {
    // مهلة أو انقطاع شبكة: لا نعيد رمز الخطأ الأصلي للعميل
    throw new WhatsAppSendError(`whatsapp request failed: ${e.message}`, 502);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const meta = data && data.error ? `${data.error.code || ''} ${data.error.message || ''}`.trim() : '';
    throw new WhatsAppSendError(`whatsapp rejected the message: ${res.status} ${meta}`.trim(), 502);
  }
  return { ok: true, messageId: (data.messages && data.messages[0] && data.messages[0].id) || null };
}

module.exports = { sendAuthenticationCode, WhatsAppSendError };
