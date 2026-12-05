process.env.SECRET_KEY = 'test-secret-test-secret-test-secret-1234';
process.env.AUTH_RATE_LIMIT = '1000';
const assert = require('assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

exports.boot = async () => {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const M = require('../server');
  await Promise.all([M.Job.init(), M.Application.init(), M.Rating.init()]);
  const server = M.app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, json };
  };
  const BASE = ['national_id', 'police_clearance'].map((type) => ({ type, status: 'approved' }));
  const signup = async (name, role, opts = {}) => {
    const email = `${name}@x.com`;
    if (role === 'admin') {
      await call('POST', '/register', { name, email, password: 'password1', role: 'owner' });
      await M.User.updateOne({ email }, { role: 'admin' }); // الأدمن لا يُنشأ من التسجيل
    } else assert.strictEqual((await call('POST', '/register', { name, email, password: 'password1', role, ...(opts.areaId ? { areaId: opts.areaId } : {}) })).status, 201);
    const token = (await call('POST', '/login', { email, password: 'password1' })).json.token;
    if (role === 'worker') await M.User.updateOne({ email }, { walletBalance: 1000, ...(opts.noDocs ? {} : { documents: BASE }) }); // محفظة مسبقة الدفع: رصيد للاختبار
    return { token, id: String((await M.User.findOne({ email }))._id) };
  };
  const bid = (jobId, worker, labour = 200, materials = 50) => call('POST', `/jobs/${jobId}/offers`, { materials, labour, note: 'عرض' }, worker.token);
  const grantDocs = (id) => M.User.updateOne({ _id: id }, { documents: ['national_id', 'police_clearance', 'nursing_license', 'security_license', 'driving_license', 'experience_certificate', 'trade_license'].map((type) => ({ type, years: 5, status: 'approved' })) });
  const stop = async () => { server.close(); await mongoose.disconnect(); await mongod.stop(); };
  return { ...M, call, signup, bid, grantDocs, stop, ok: (n) => console.log('ok -', n), assert };
};
