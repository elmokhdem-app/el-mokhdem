// الاستخدام: ADMIN_EMAIL=a@b.com ADMIN_PASSWORD='كلمة-قوية-12' node scripts/create-admin.js
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { User } = require('../server');

(async () => {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    console.error('حدد ADMIN_EMAIL و ADMIN_PASSWORD (12 حرفا على الأقل)');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/maidApp');
  const password = await bcrypt.hash(ADMIN_PASSWORD, 10);
  await User.updateOne(
    { email: ADMIN_EMAIL.toLowerCase() },
    { $set: { name: 'Admin', password, role: 'admin' } },
    { upsert: true }
  );
  console.log('تم إنشاء/تحديث حساب الأدمن');
  await mongoose.disconnect();
})();
