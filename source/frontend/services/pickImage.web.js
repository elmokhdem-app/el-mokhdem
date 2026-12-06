// الويب: اختيار صورة من الجهاز وتصغيرها إلى data URL (jpeg) قبل الرفع
// الوعد يجب أن ينتهي دائما: إلغاء نافذة الملفات لا يُطلق onchange في بعض المتصفحات،
// فبدون ذلك يبقى زر الرفع في حالة تحميل أبدية.
export default function pickImage() {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      window.removeEventListener('focus', onFocus);
      if (input && input.parentNode) input.parentNode.removeChild(input);
      resolve(value);
    };
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*'; input.style.display = 'none';
    document.body.appendChild(input);
    // رجوع التركيز للنافذة يعني أن نافذة الملفات أُغلقت: إن لم يُختر ملف فهذا إلغاء
    const onFocus = () => { setTimeout(() => { if (!input.files || !input.files[0]) finish(null); }, 900); };
    window.addEventListener('focus', onFocus);
    input.oncancel = () => finish(null);
    input.onchange = () => {
      const f = input.files && input.files[0]; if (!f) return finish(null);
      const img = new Image(); const url = URL.createObjectURL(f);
      img.onload = () => {
        const k = Math.min(1, 1100 / Math.max(img.width, img.height)); const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        finish(c.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = () => { URL.revokeObjectURL(url); finish(null); };
      img.src = url;
    };
    input.click();
  });
}
