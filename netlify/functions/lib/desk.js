// Coach's Desk: LJ's private client tracker. Shared helpers for the desk, form, Cal.com and digest functions.
//
// Netlify env vars:
//   UC_ADMIN_PASSWORD           the password for unbrokenclosers.com/desk.html (required to use the Desk)
//   UC_CALCOM_WEBHOOK_SECRET    the secret you type into the Cal.com webhook (bookings flow in automatically)
//   UC_NOTIFY_EMAIL             where the morning "who to call today" email goes (default hello@unbrokenclosers.com)
//
// Records live in Netlify Blobs (store "uc-desk"), one record per business or person, key "c/<id>".

const crypto = require('crypto');
const { clip } = require('./mail');

const STAGES = ['New', 'Talking', 'Meeting booked', 'Workshop done', 'Proposal sent', 'Client', 'Not now'];
const KINDS = ['business', 'rep'];

// ---------- Storage (Netlify Blobs; tests swap in a memory store) ----------
function openStore(event) {
  if (global.__UC_DESK_STORE) return global.__UC_DESK_STORE;
  const blobs = require('@netlify/blobs');
  if (event && event.blobs && blobs.connectLambda) blobs.connectLambda(event);
  return blobs.getStore({ name: 'uc-desk', consistency: 'strong' });
}

async function allRecords(st) {
  const { blobs } = await st.list({ prefix: 'c/' });
  const out = await Promise.all(blobs.map((b) => st.get(b.key, { type: 'json' }).catch(() => null)));
  return out.filter(Boolean);
}
const getRecord = (st, id) => st.get('c/' + id, { type: 'json' });
async function putRecord(st, r) { r.updatedAt = new Date().toISOString(); await st.setJSON('c/' + r.id, r); return r; }

// ---------- Sign-in ----------
function deskKey() {
  const pw = process.env.UC_ADMIN_PASSWORD || '';
  return crypto.createHash('sha256').update('uc-desk:' + pw + ':' + (process.env.UC_EMAIL_SECRET || '')).digest();
}
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function makeToken(days = 30) {
  const body = b64u(JSON.stringify({ exp: Date.now() + days * 86400000 }));
  return body + '.' + b64u(crypto.createHmac('sha256', deskKey()).update(body).digest());
}
function checkToken(tok) {
  if (!process.env.UC_ADMIN_PASSWORD) return false;
  const [body, sig] = String(tok || '').split('.');
  if (!body || !sig) return false;
  const want = b64u(crypto.createHmac('sha256', deskKey()).update(body).digest());
  if (want.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return false;
  try { return JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()).exp > Date.now(); } catch (e) { return false; }
}
function passwordOk(pw) {
  const real = process.env.UC_ADMIN_PASSWORD || '';
  if (!real) return false;
  const a = crypto.createHash('sha256').update(String(pw || '')).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

// ---------- Records ----------
const today = (d = new Date()) => new Date(d.getTime() - 6 * 3600000).toISOString().slice(0, 10); // Central-ish date
const addDays = (n, d = new Date()) => today(new Date(d.getTime() + n * 86400000));
const newId = () => Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
const digits = (s) => String(s || '').replace(/\D/g, '').slice(-10);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

// Keep only known fields at safe sizes, whatever the browser sends.
function clean(r, prev) {
  const p = prev || {};
  const out = {
    id: p.id || (/^[a-z0-9]{8,40}$/.test(r.id || '') ? r.id : newId()),
    kind: KINDS.includes(r.kind) ? r.kind : 'business',
    business: clip(r.business, 120), contact: clip(r.contact, 100), role: clip(r.role, 80),
    phone: clip(r.phone, 40), email: clip(r.email, 160).toLowerCase(), address: clip(r.address, 200),
    industry: clip(r.industry, 40), source: clip(r.source, 60),
    stage: STAGES.includes(r.stage) ? r.stage : 'New',
    value: Math.max(0, Math.min(1000000, Number(r.value) || 0)),
    teamSize: clip(r.teamSize, 30),
    next: { date: isDate(r.next && r.next.date) ? r.next.date : '', what: clip(r.next && r.next.what, 200) },
    notes: String(r.notes == null ? '' : r.notes).slice(0, 4000),
    log: (Array.isArray(r.log) ? r.log : []).slice(-300).map((e) => ({
      at: isNaN(Date.parse(e.at)) ? new Date().toISOString() : new Date(e.at).toISOString(),
      type: clip(e.type, 30), outcome: clip(e.outcome, 60), note: String(e.note == null ? '' : e.note).slice(0, 2000),
    })),
    service: {},
    startDate: isDate(r.startDate) ? r.startDate : '',
    createdAt: p.createdAt || r.createdAt || new Date().toISOString(),
  };
  const svc = r.service && typeof r.service === 'object' ? r.service : {};
  Object.keys(svc).filter((k) => /^\d{4}-\d{2}$/.test(k)).slice(-24).forEach((k) => {
    out.service[k] = {};
    Object.keys(svc[k] || {}).slice(0, 12).forEach((t) => { out.service[k][clip(t, 30)] = !!svc[k][t]; });
  });
  return out;
}

// A website form or a booking came in: add a new record, or add a note to the one that already matches.
async function addLead(st, lead) {
  const all = await allRecords(st);
  const em = String(lead.email || '').toLowerCase(), ph = digits(lead.phone);
  let r = all.find((x) => (em && x.email === em) || (ph.length === 10 && digits(x.phone) === ph));
  const entry = { at: new Date().toISOString(), type: lead.type || 'Website', outcome: lead.outcome || 'New request', note: lead.note || '' };
  if (r) {
    r.log = (r.log || []).concat(entry);
    if (lead.kind === 'business' && r.kind === 'rep') r.kind = 'business';
    ['business', 'contact', 'role', 'phone', 'email', 'industry', 'teamSize'].forEach((k) => { if (!r[k] && lead[k]) r[k] = lead[k]; });
    if (lead.stage && STAGES.indexOf(lead.stage) > STAGES.indexOf(r.stage) && r.stage !== 'Client') r.stage = lead.stage;
    if (lead.next) r.next = lead.next;
    else if (r.kind === 'business' && r.stage !== 'Client') r.next = { date: today(), what: 'Call back: ' + entry.outcome };
  } else {
    r = {
      kind: lead.kind || 'business', business: lead.business, contact: lead.contact, role: lead.role,
      phone: lead.phone, email: em, industry: lead.industry, source: lead.source || 'Website', teamSize: lead.teamSize,
      stage: lead.stage || 'New', log: [entry],
      next: lead.next || (lead.kind === 'rep' ? { date: '', what: '' } : { date: today(), what: 'Call back: ' + entry.outcome }),
    };
  }
  return putRecord(st, clean(r, r.id ? r : null));
}

module.exports = { STAGES, openStore, allRecords, getRecord, putRecord, makeToken, checkToken, passwordOk, clean, addLead, today, addDays, digits };
