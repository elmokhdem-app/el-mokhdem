// يجمع ردود الخادم التجريبي في ملف واحد تستخدمه نسخة العرض التي تعمل بلا خادم
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const be = spawn('node', ['scripts/demo.js'], { cwd: path.join(__dirname, '..', '..', 'backend'), env: { ...process.env, PORT: '5055', GENERAL_RATE_LIMIT: '1000000', AUTH_RATE_LIMIT: '1000' } });
let ready = false;
be.stdout.on('data', (d) => { if (d.toString().includes('DEMO READY')) ready = true; });
be.stderr.on('data', (d) => process.stderr.write(d));

const base = 'http://127.0.0.1:5055';
const call = async (m, p, b, t) => {
  const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: b ? JSON.stringify(b) : undefined });
  return r.json().catch(() => ({}));
};

(async () => {
  for (let i = 0; i < 300 && !ready; i++) await new Promise((r) => setTimeout(r, 200));
  if (!ready) { console.log('backend not ready'); process.exit(1); }
  const accounts = ['mona@demo.com', 'tarek@demo.com', 'hoda@demo.com', 'souad@demo.com', 'naglaa@demo.com', 'mahmoud@demo.com', 'nour@demo.com', 'shop@demo.com', 'admin@demo.com', 'salma@demo.com'];
  const snap = {};
  const lists = ['/profile', '/jobs', '/jobs/mine', '/jobs/search', '/messages', '/conversations', '/ikram/orders', '/ikram/catalog', '/ikram/partner/orders', '/materials', '/material-orders', '/shops/materials', '/shops/statement', '/areas', '/categories', '/wallet', '/documents', '/admin/users', '/admin/overview', '/admin/settings', '/admin/categories', '/admin/shops', '/admin/reviews/flagged', '/admin/material-orders'];
  const jobIds = new Set();
  const userIds = new Set();
  for (const email of accounts) {
    const tok = (await call('POST', '/login', { email, password: 'demo12345' })).token;
    if (!tok) { console.log('no token for', email); continue; }
    snap[`acct:${email}`] = { token: tok };
    for (const p of lists) {
      const res = await call('GET', p, null, tok);
      snap[`${email}|GET ${p}`] = res;
      if (p === '/profile' && res && res._id) userIds.add(String(res._id));
      const cand = Array.isArray(res) ? res : (res.jobs || res.orders || res.items || res.users || []);
      const arr = Array.isArray(cand) ? cand : [];
      for (const it of arr) { if (it && it._id) { jobIds.add(String(it._id)); if (it.name || it.email) userIds.add(String(it._id)); } }
    }
  }
  for (const jid of jobIds) {
    for (const email of ['mona@demo.com', 'tarek@demo.com', 'admin@demo.com', 'hoda@demo.com']) {
      const tok = snap[`acct:${email}`].token;
      for (const p of [`/jobs/${jid}`, `/jobs/${jid}/applications`, `/jobs/${jid}/offers`, `/jobs/${jid}/messages`]) {
        const res = await call('GET', p, null, tok);
        if (res && !res.message) snap[`${email}|GET ${p}`] = res;
      }
    }
  }
  for (const uid of userIds) {
    for (const email of ['mona@demo.com', 'hoda@demo.com', 'tarek@demo.com', 'souad@demo.com', 'naglaa@demo.com', 'mahmoud@demo.com', 'nour@demo.com']) {
      const tok = snap[`acct:${email}`].token;
      const res = await call('GET', `/users/${uid}/ratings`, null, tok);
      if (res && !res.message) snap[`${email}|GET /users/${uid}/ratings`] = res;
    }
  }
  const out = path.join(__dirname, '..', 'services', 'demo', 'snapshot.json');
  fs.writeFileSync(out, JSON.stringify(snap));
  console.log('snapshot keys', Object.keys(snap).length, 'size', fs.statSync(out).size);
  be.kill('SIGTERM');
  process.exit(0);
})().catch((e) => { console.error(e); be.kill('SIGTERM'); process.exit(1); });
