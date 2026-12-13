// POST /api/calcom — Cal.com webhook. Every booking, reschedule or cancellation lands in the Coach's Desk.
// In Cal.com: Settings > Developer > Webhooks > New. URL: https://unbrokenclosers.com/api/calcom
// Secret: the same text you put in Netlify as UC_CALCOM_WEBHOOK_SECRET. Triggers: Booking created, rescheduled, cancelled.
const crypto = require('crypto');
const D = require('./lib/desk');
const { clip } = require('./lib/mail');

const ok = (msg) => ({ statusCode: 200, body: msg });

function signedOk(event) {
  const secret = process.env.UC_CALCOM_WEBHOOK_SECRET;
  if (!secret) return false;
  const h = event.headers || {};
  const got = String(h['x-cal-signature-256'] || h['X-Cal-Signature-256'] || '');
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  const want = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

function central(iso) {
  try { return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return iso; }
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method not allowed' };
  if (!signedOk(event)) return { statusCode: 401, body: 'Bad signature' };
  let b;
  try { b = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body); } catch (e) { return { statusCode: 400, body: 'Bad JSON' }; }
  const t = b.triggerEvent, p = b.payload || {};
  if (!['BOOKING_CREATED', 'BOOKING_RESCHEDULED', 'BOOKING_CANCELLED'].includes(t)) return ok('ignored');
  const who = (p.attendees && p.attendees[0]) || {};
  const r = p.responses || {};
  const val = (x) => (x && typeof x === 'object' ? x.value : x);
  const title = clip(p.title || (p.eventType && p.eventType.title) || 'Meeting', 120);
  const when = central(p.startTime);
  const day = p.startTime ? D.today(new Date(p.startTime)) : D.today();
  const lead = {
    kind: 'business', contact: clip(who.name || val(r.name), 100), email: clip(who.email || val(r.email), 160),
    phone: clip(val(r.phone) || val(r.attendeePhoneNumber) || who.phoneNumber, 40), business: clip(val(r.company), 120),
    source: 'Cal.com booking', type: 'Cal.com',
  };
  if (t === 'BOOKING_CANCELLED') {
    Object.assign(lead, { outcome: 'Cancelled: ' + title, note: when + (p.cancellationReason ? '\nReason: ' + clip(p.cancellationReason, 300) : ''),
      next: { date: D.today(), what: 'They cancelled ' + title + '. Call to rebook.' } });
  } else {
    Object.assign(lead, { stage: 'Meeting booked', outcome: (t === 'BOOKING_RESCHEDULED' ? 'Rescheduled: ' : 'Booked: ') + title,
      note: [when, clip(val(r.notes) || p.description, 800), p.location && 'Where: ' + clip(p.location, 200)].filter(Boolean).join('\n'),
      next: { date: day, what: title + ' at ' + when.split(', ').slice(-1)[0] } });
  }
  try { await D.addLead(D.openStore(event), lead); return ok('saved'); }
  catch (e) { console.log('[calcom] not saved', e.message); return { statusCode: 500, body: 'not saved' }; }
};
