// اختيار صورة للمستندات.
// الويب: input ملف حقيقي + تصغير الصورة قبل الرفع (الخادم يقبل 700 ألف حرف فقط،
// وصورة الموبايل العادية أكبر من ذلك بكثير). الهاتف: expo-image-picker.
import { Platform } from 'react-native';

const MAX_SIDE = 1600;          // أقصى بعد للصورة بعد التصغير
const TARGET_CHARS = 520000;    // أقل من حد الخادم (700000) وبعيد عن حد 1MB للطلب

function readAsImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image load failed')); };
    img.src = url;
  });
}

// يصغّر الصورة ويعيد data URL بحجم مقبول، بلا رفع أي مكتبة
async function shrink(file) {
  const img = await readAsImage(file);
  let scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
  let dataUrl = '';
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    for (const q of [0.82, 0.7, 0.6, 0.5, 0.42]) {
      dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= TARGET_CHARS) return dataUrl;
    }
    scale *= 0.75;
  }
  return dataUrl.length <= 700000 ? dataUrl : null;
}

function pickWeb({ camera = false } = {}) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (camera) input.setAttribute('capture', 'environment');
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    document.body.appendChild(input);
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      try { document.body.removeChild(input); } catch (e) { /* اختفى */ }
      resolve(v);
    };
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) { finish(null); return; }
      try { finish(await shrink(file)); } catch (e) { finish(null); }
    });
    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}

export default async function pickImage(opts = {}) {
  if (Platform.OS === 'web') return pickWeb(opts);
  const IP = require('expo-image-picker');
  const fn = opts.camera ? IP.launchCameraAsync : IP.launchImageLibraryAsync;
  const r = await fn({ mediaTypes: ['images'], quality: 0.4, base64: true });
  if (r.canceled || !r.assets || !r.assets[0].base64) return null;
  return `data:image/jpeg;base64,${r.assets[0].base64}`;
}
