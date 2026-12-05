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

mongoose
  .connect(mongoUri)
  .then(async () => {
    await seedCategories();
    app.listen(PORT, () => console.log(`الخادم يعمل على المنفذ ${PORT}`));
  })
  .catch((err) => {
    console.error('تعذر الاتصال بقاعدة البيانات:', err.message);
    process.exit(1);
  });
