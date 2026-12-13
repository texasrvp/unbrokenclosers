// POST /api/desk  — the Coach's Desk API (private; needs the password set in UC_ADMIN_PASSWORD).
//   { op: "login", password }        -> { token }
//   { op: "list" }                   -> { records }
//   { op: "save", record }           -> { record }
//   { op: "delete", id }             -> { ok }
const D = require('./lib/desk');

const reply = (code, body) => ({ statusCode: code, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }, body: JSON.stringify(body) });
const fails = new Map(); // simple brake on password guessing (per warm function)

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });
  let b;
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return reply(400, { error: 'Bad request' }); }
  if (!process.env.UC_ADMIN_PASSWORD) return reply(503, { error: 'Set UC_ADMIN_PASSWORD in Netlify first.', reason: 'not_configured' });

  if (b.op === 'login') {
    const ip = (event.headers && (event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'])) || 'x';
    const f = fails.get(ip) || { n: 0, t: 0 };
    if (f.n >= 8 && Date.now() - f.t < 15 * 60000) return reply(429, { error: 'Too many tries. Wait 15 minutes.' });
    if (!D.passwordOk(b.password)) {
      fails.set(ip, { n: f.n + 1, t: Date.now() });
      await new Promise((r) => setTimeout(r, 400));
      return reply(401, { error: 'That password didn’t work.' });
    }
    fails.delete(ip);
    return reply(200, { token: D.makeToken(30) });
  }

  const auth = (event.headers && (event.headers.authorization || event.headers.Authorization)) || '';
  if (!D.checkToken(auth.replace(/^Bearer\s+/i, ''))) return reply(401, { error: 'Please sign in again.', reason: 'signin' });

  let st;
  try { st = D.openStore(event); } catch (e) { return reply(500, { error: 'Storage isn’t available: ' + e.message }); }
  try {
    if (b.op === 'list') return reply(200, { records: await D.allRecords(st), stages: D.STAGES, today: D.today() });
    if (b.op === 'save') {
      if (!b.record || typeof b.record !== 'object') return reply(400, { error: 'Nothing to save.' });
      const prev = b.record.id ? await D.getRecord(st, b.record.id) : null;
      const rec = await D.putRecord(st, D.clean(b.record, prev));
      return reply(200, { record: rec });
    }
    if (b.op === 'delete') {
      if (!/^[a-z0-9]{8,40}$/.test(b.id || '')) return reply(400, { error: 'Bad id' });
      await st.delete('c/' + b.id);
      return reply(200, { ok: true });
    }
  } catch (e) {
    console.log('[desk] error', e.message);
    return reply(500, { error: 'Something went wrong saving. Try again.' });
  }
  return reply(400, { error: 'Unknown request' });
};
