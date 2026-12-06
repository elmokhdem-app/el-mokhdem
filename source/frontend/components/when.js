// components/when.js : أدوات الموعد المشتركة بين الويب والهاتف (بلا كود خاص بمنصة)
const pad = (n) => String(n).padStart(2, '0');

// قيمة جاهزة لحقل datetime-local: 2026-12-06T20:00
export const toLocalValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// الموعد الافتراضي: اليوم، والساعة القادمة بالضبط
export const defaultWhen = () => {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(0);
  d.setHours(d.getHours() + 1);
  return toLocalValue(d);
};

// صياغة عربية للقيمة المختارة: الجمعة ٦ ديسمبر ٢٠٢٦، ٨:٠٠ م
export const arabicWhen = (value) => {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T'));
  if (isNaN(d.getTime())) return '';
  const day = d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time = d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
  return `${day}، ${time}`;
};
