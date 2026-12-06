// بعد تصدير الويب: وسوم PWA (مانيفست، أيقونة، شاشة بداية، شريط حالة) + تنسيقات آيفون
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'dist', 'index.html');
let html = fs.readFileSync(file, 'utf8');

const splashes = [
  ['1170x2532', 1170, 2532, 390, 844],
  ['1179x2556', 1179, 2556, 393, 852],
  ['1290x2796', 1290, 2796, 430, 932],
  ['1320x2868', 1320, 2868, 440, 956],
  ['750x1334', 750, 1334, 375, 667],
];

const tags = [
  '<link rel="manifest" href="/manifest.webmanifest" />',
  '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
  '<meta name="apple-mobile-web-app-capable" content="yes" />',
  '<meta name="mobile-web-app-capable" content="yes" />',
  '<meta name="apple-mobile-web-app-status-bar-style" content="default" />',
  '<meta name="apple-mobile-web-app-title" content="المخدم" />',
  '<meta name="theme-color" content="#0A0E10" />',
  '<meta name="format-detection" content="telephone=no" />',
  ...splashes.map(
    ([name, w, h, cw, ch]) =>
      `<link rel="apple-touch-startup-image" href="/splash-${name}.png" media="(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${Math.round(w / cw)}) and (orientation: portrait)" />`
  ),
];

const css = `<style id="pwa-css">
    /* ارتفاع الشاشة المرئي فعلاً: على متصفح الجوال يتمدد 100vh تحت شريط العنوان فيختفي آخر زر */
    html, body, #root { background-color: #FFFFFF; height: 100vh; height: 100dvh; }
    html, body { overflow: hidden; overscroll-behavior-y: none; }
    /* الشاشة القابلة للتمرير تنتهي عند الحافة المرئية نفسها، فلا يبقى زر أسفلها مخفيًا */
    #root > div { min-height: 0; }
    /* بلا إطار تركيز أسود على الأزرار: التغذية الراجعة تأتي من الضغط نفسه */
    [role="button"]:focus, [role="link"]:focus, div[tabindex]:focus, a:focus, input:focus, textarea:focus { outline: none !important; }
    body { -webkit-tap-highlight-color: transparent; overscroll-behavior-y: none; }
    /* شريط التبويب السفلي: يتولى التنقل ارتفاعه، ونضيف مساحة المؤشر فقط */
    [role="tablist"] { padding-bottom: env(safe-area-inset-bottom, 0px); }
    /* حقول الإدخال بخط 16 على الأقل حتى لا يقرّب سفاري الصفحة عند الكتابة */
    input, textarea { font-size: max(16px, 1em); }
    /* Cairo مقطوع على العربية واللاتيني فقط: أربعة أوزان 102 كيلوبايت بدل 368، ومستضاف مع الموقع لا من CDN */
    /* معاينة الصفحة الرئيسية: تحميل الخط المقطوع قبل أول رسم حتى لا يقفز النص */
  </style>
  <script>
    (function () {
      if (!/[?&]preview=home/.test(location.search)) return;
      ['400', '600', '700', '800'].forEach(function (w) {
        var l = document.createElement('link');
        l.rel = 'preload'; l.as = 'font'; l.type = 'font/woff2'; l.crossOrigin = 'anonymous';
        l.href = '/fonts/cairo-' + w + '.woff2';
        document.head.appendChild(l);
      });
    })();
  </script>
  <style>
    @font-face { font-family: 'CairoV2'; src: url('/fonts/cairo-400.woff2') format('woff2'); font-weight: 400; font-style: normal; font-display: swap; }
    @font-face { font-family: 'CairoV2'; src: url('/fonts/cairo-600.woff2') format('woff2'); font-weight: 600; font-style: normal; font-display: swap; }
    @font-face { font-family: 'CairoV2'; src: url('/fonts/cairo-700.woff2') format('woff2'); font-weight: 700; font-style: normal; font-display: swap; }
    @font-face { font-family: 'CairoV2'; src: url('/fonts/cairo-800.woff2') format('woff2'); font-weight: 800; font-style: normal; font-display: swap; }
  </style>`;

const add = tags.filter((t) => !html.includes(t)).join('\n    ');
if (add) html = html.replace('</head>', '    ' + add + '\n  </head>');
if (!html.includes('pwa-css')) html = html.replace('</head>', '    ' + css + '\n  </head>');
fs.writeFileSync(file, html);
console.log('postweb: PWA tags + iOS styles added to dist/index.html');
