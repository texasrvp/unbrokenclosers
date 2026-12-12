const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

process.env.UC_ADMIN_PASSWORD = 'coach-test-pw';
process.env.UC_CALCOM_WEBHOOK_SECRET = 'calsecret';
process.env.RESEND_API_KEY = 're_test_key';

// In-memory stand-in for Netlify Blobs
const mem = new Map();
global.__UC_DESK_STORE = {
  async list({ prefix }) { return { blobs: [...mem.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  async get(k) { return mem.has(k) ? JSON.parse(mem.get(k)) : null; },
  async setJSON(k, v) { mem.set(k, JSON.stringify(v)); },
  async delete(k) { mem.delete(k); },
};
let sent = [];
global.fetch = async (url, opts = {}) => { sent.push({ url, body: JSON.parse(opts.body || 'null') }); return { ok: true, status: 200, json: async () => ({ id: 'em_1' }) }; };

const desk = require('../netlify/functions/desk');
const form = require('../netlify/functions/submission-created');
const cal = require('../netlify/functions/calcom');
const digest = require('../netlify/functions/desk-digest');
const D = require('../netlify/functions/lib/desk');

const api = (b, token) => desk.handler({ httpMethod: 'POST', body: JSON.stringify(b), headers: token ? { authorization: 'Bearer ' + token } : {} });
const json = (r) => JSON.parse(r.body);

test('desk: wrong password is refused, right one gives a token; no token = no data', async () => {
  assert.strictEqual((await api({ op: 'login', password: 'nope' })).statusCode, 401);
  assert.strictEqual((await api({ op: 'list' })).statusCode, 401);
  assert.strictEqual((await api({ op: 'list' }, 'forged.token')).statusCode, 401);
  const r = await api({ op: 'login', password: 'coach-test-pw' });
  assert.strictEqual(r.statusCode, 200);
  assert.ok(json(r).token);
});

test('desk: save, list, update and delete a client; junk fields are dropped', async () => {
  mem.clear();
  const tok = json(await api({ op: 'login', password: 'coach-test-pw' })).token;
  const s = json(await api({ op: 'save', record: { business: 'Killeen Ford', contact: 'Pat GM', stage: 'Talking', evil: '<script>', next: { date: '2026-12-15', what: 'Drop in' }, value: '1200' } }, tok)).record;
  assert.ok(s.id); assert.strictEqual(s.value, 1200); assert.strictEqual(s.evil, undefined);
  s.stage = 'Client'; s.log = [{ at: new Date().toISOString(), type: 'Drop-in', outcome: 'Signed', note: 'Yes!' }];
  const u = json(await api({ op: 'save', record: s }, tok)).record;
  assert.strictEqual(u.stage, 'Client'); assert.strictEqual(u.createdAt, s.createdAt);
  const list = json(await api({ op: 'list' }, tok));
  assert.strictEqual(list.records.length, 1);
  assert.strictEqual(json(await api({ op: 'delete', id: s.id }, tok)).ok, true);
  assert.strictEqual(json(await api({ op: 'list' }, tok)).records.length, 0);
});

test('website forms: a booking becomes a business lead due today; a repeat adds a note instead of a duplicate', async () => {
  mem.clear();
  const ev = (name, data) => form.handler({ body: JSON.stringify({ payload: { form_name: name, data } }) });
  await ev('booking', { name: 'Dana', email: 'dana@store.com', phone: '254-555-0101', company: 'Temple Toyota', session_label: 'Free Team Workshop', date: '2026-12-18', time: '7:30 AM' });
  await ev('scorecard', { name: 'Dana', email: 'DANA@store.com', company: 'Temple Toyota', score: '62%' });
  await ev('newsletter', { email: 'rep@x.com' });
  await ev('booking', { email: 'bot@x.com', company_url: 'spam' });
  const all = await D.allRecords(global.__UC_DESK_STORE);
  assert.strictEqual(all.length, 2);
  const biz = all.find((r) => r.kind === 'business');
  assert.strictEqual(biz.business, 'Temple Toyota');
  assert.strictEqual(biz.stage, 'Meeting booked');
  assert.strictEqual(biz.log.length, 2);
  assert.strictEqual(biz.next.date, D.today());
  assert.strictEqual(all.find((r) => r.kind === 'rep').email, 'rep@x.com');
});

test('referral form files the referred business, not the person who sent it', () => {
  const l = form.leadFrom('referral', { name: 'Old Friend', email: 'f@x.com', referral_company: 'Belton Chevy', referral_name: 'Sam', referral_contact: 'sam@chevy.com' });
  assert.strictEqual(l.business, 'Belton Chevy'); assert.strictEqual(l.email, 'sam@chevy.com'); assert.match(l.source, /Old Friend/);
});

test('Cal.com: unsigned is refused; signed booking lands with the meeting date as the next step', async () => {
  mem.clear();
  const body = JSON.stringify({ triggerEvent: 'BOOKING_CREATED', payload: { title: '45 Minute Free Team Workshop', startTime: '2026-12-20T13:30:00Z', attendees: [{ name: 'Gina', email: 'gina@dealer.com' }], responses: { company: { value: 'Waco Honda' } } } });
  const sig = crypto.createHmac('sha256', 'calsecret').update(body).digest('hex');
  assert.strictEqual((await cal.handler({ httpMethod: 'POST', body, headers: { 'x-cal-signature-256': 'bad' } })).statusCode, 401);
  assert.strictEqual((await cal.handler({ httpMethod: 'POST', body, headers: { 'x-cal-signature-256': sig } })).statusCode, 200);
  const [r] = await D.allRecords(global.__UC_DESK_STORE);
  assert.strictEqual(r.business, 'Waco Honda'); assert.strictEqual(r.stage, 'Meeting booked'); assert.strictEqual(r.next.date, '2026-12-20');
});

test('morning email lists today and overdue, and sends nothing when the list is empty', async () => {
  mem.clear(); sent = [];
  assert.strictEqual((await digest.run({})).sent, false);
  await D.putRecord(global.__UC_DESK_STORE, D.clean({ business: 'Due Today Motors', phone: '2545550199', next: { date: D.today(), what: 'Call Pat' } }));
  await D.putRecord(global.__UC_DESK_STORE, D.clean({ business: 'Late Kia', next: { date: '2026-01-02', what: 'Call back' } }));
  await D.putRecord(global.__UC_DESK_STORE, D.clean({ kind: 'rep', contact: 'Rep', next: { date: D.today(), what: 'x' } }));
  const r = await digest.run({});
  assert.strictEqual(r.due, 1); assert.strictEqual(r.late, 1);
  assert.match(sent[0].body.html, /Due Today Motors/); assert.match(sent[0].body.html, /Late Kia/); assert.doesNotMatch(sent[0].body.html, />Rep</);
});
