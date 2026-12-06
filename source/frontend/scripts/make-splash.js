// يولّد صور شاشة البداية (splash) لأحجام آيفون الشائعة: خلفية بلون الهوية والأيقونة في الوسط
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const sizes = [
  ['1170x2532', 1170, 2532], // iPhone 12/13/14
  ['1179x2556', 1179, 2556], // iPhone 14 Pro / 15 / 16
  ['1290x2796', 1290, 2796], // iPhone 14/15 Pro Max
  ['1320x2868', 1320, 2868], // iPhone 16 Pro Max
  ['750x1334', 750, 1334],   // iPhone SE
];
const out = path.join(__dirname, '..', 'public');
const icon = path.join(__dirname, '..', 'assets', 'icon.png');
for (const [name, w, h] of sizes) {
  const side = Math.round(w * 0.34);
  const file = path.join(out, `splash-${name}.png`);
  execFileSync('magick', ['-size', `${w}x${h}`, 'xc:#1F6F78', icon, '-resize', `${side}x${side}`, '-gravity', 'center', '-composite', file]);
  console.log('splash', name, fs.statSync(file).size);
}
