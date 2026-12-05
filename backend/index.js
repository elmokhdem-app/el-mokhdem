// index.js - نقطة التشغيل: الاتصال بقاعدة البيانات ثم تشغيل الخادم
require('dotenv').config();
const mongoose = require('mongoose');
const { app, seedCategories } = require('./server');

const PORT = process.env.PORT || 5000;
// MONGO_URI is preferred. When only a password is provided (MONGO_PASS), build the URI from
// MONGO_USER / MONGO_HOST so the secret never has to be written into a config string.
function buildMongoUri() {
  if (process.env.MONGO_URI) return process.env.MONGO_URI;
  if (process.env.MONGO_PASS) {
    const user = encodeURIComponent(process.env.MONGO_USER || 'elmokhdem_api');
    const pass = encodeURIComponent(process.env.MONGO_PASS);
    const host = process.env.MONGO_HOST || 'elmokhdem.gq52dxr.mongodb.net';
    const db = process.env.MONGO_DB || 'elmokhdem';
    return `mongodb+srv://${user}:${pass}@${host}/${db}?retryWrites=true&w=majority`;
  }
  return 'mongodb://localhost:27017/maidApp';
}
const mongoUri = buildMongoUri();

// Optional bootstrap: when ADMIN_EMAIL and ADMIN_PASSWORD are present, create or update that admin
// account at startup so the owner never has to run a script by hand.
async function ensureAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) return;
  const bcrypt = require('bcrypt');
  const { User } = require('./server');
  const password = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await User.updateOne(
    { email: ADMIN_EMAIL.toLowerCase() },
    { $set: { name: 'Admin', password, role: 'admin' } },
    { upsert: true }
  );
  console.log('تم إنشاء/تحديث حساب الأدمن');
}

// Fail fast and loudly instead of hanging on DNS/SRV when the cluster is unreachable.
console.log('mongo target:', mongoUri.replace(/\/\/([^:]+):[^@]+@/, '//$1:***@'));
mongoose
  .connect(mongoUri, { serverSelectionTimeoutMS: 10000 })
  .then(async () => {
    await seedCategories();
    await ensureAdmin().catch((e) => console.error('admin bootstrap:', e.message));
    app.listen(PORT, () => console.log(`الخادم يعمل على المنفذ ${PORT}`));
  })
  .catch((err) => {
    console.error('تعذر الاتصال بقاعدة البيانات:', err.message);
    process.exit(1);
  });
