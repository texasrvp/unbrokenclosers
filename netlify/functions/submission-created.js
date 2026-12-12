// Runs automatically every time someone sends a form on the site (Netlify calls it "submission-created").
// Business requests (bookings, scorecards, referrals, award requests, nominations) land in the Coach's Desk
// with a call-back due today. Rep signups (assessment, Fear Finder, newsletter...) land in the Signups list.
const D = require('./lib/desk');
const { clip } = require('./lib/mail');

const REP_FORMS = { assessment: 'Unbroken Assessment', fears: 'Fear Finder', newsletter: 'Newsletter', 'newsletter-notes': 'Newsletter', 'objection-card': 'Objection Armor Card', 'events-notify': 'Event alerts', results: 'Shared a result' };

function leadFrom(form, d) {
  const g = (k, n = 200) => clip(d[k], n);
  if (form === 'booking') {
    const when = [g('date', 20), g('time', 20)].filter(Boolean).join(' at ');
    return { kind: 'business', business: g('company', 120), contact: g('name', 100), role: g('role', 80), phone: g('phone', 40), email: g('email'),
      teamSize: g('team_size', 30), source: 'Website booking', stage: 'Meeting booked', type: 'Website', outcome: 'Booked: ' + (g('session_label', 80) || g('session', 40) || 'a call'),
      note: [when && 'When: ' + when, g('location', 120) && 'Where: ' + g('location', 120), g('message', 1000), g('referred_by', 80) && 'Referred by ' + g('referred_by', 80), g('book_mailing_address', 300) && 'Mail the book to: ' + g('book_mailing_address', 300)].filter(Boolean).join('\n') };
  }
  if (form === 'scorecard') return { kind: 'business', business: g('company', 120), contact: g('name', 100), phone: g('phone', 40), email: g('email'), teamSize: g('team_size', 30),
    source: 'Team Scorecard', type: 'Website', outcome: 'Took the Team Scorecard' + (g('score', 10) ? ' (' + g('score', 10) + ')' : ''), note: g('priorities', 600) && 'Top priorities: ' + g('priorities', 600) };
  if (form === 'referral') {
    const c = g('referral_contact', 160);
    return { kind: 'business', business: g('referral_company', 120), contact: g('referral_name', 100), role: g('referral_role', 80),
      email: c.includes('@') ? c : '', phone: c.includes('@') ? '' : c, source: 'Referral from ' + g('name', 60), type: 'Website', outcome: 'Referral',
      note: ['From ' + g('name', 80) + ' (' + [g('email'), g('phone', 40)].filter(Boolean).join(', ') + ')', g('relationship', 120) && 'How they know them: ' + g('relationship', 120), g('they_know', 40) && 'Told them about you: ' + g('they_know', 40), g('notes', 800)].filter(Boolean).join('\n') };
  }
  if (form === 'awards') return { kind: 'business', business: g('company', 120), contact: g('name', 100), phone: g('phone', 40), email: g('email'),
    source: 'Awards request', type: 'Website', outcome: 'Asked about awards', note: [g('item', 120), g('details', 1000)].filter(Boolean).join('\n') };
  if (form === 'nominate') return { kind: 'business', business: g('company', 120), contact: g('name', 100), email: g('email'),
    source: 'Closer nomination', type: 'Website', outcome: 'Nominated ' + g('nominee', 80), note: g('why', 1000) };
  if (REP_FORMS[form]) return { kind: 'rep', contact: g('name', 100), email: g('email'), source: REP_FORMS[form], type: 'Website', outcome: 'Signed up: ' + REP_FORMS[form],
    note: [g('top_fears', 200), g('top_areas', 200), g('what_you_sell', 80)].filter(Boolean).join('\n') };
  return null;
}

exports.handler = async (event) => {
  let p;
  try { p = JSON.parse(event.body || '{}').payload || {}; } catch (e) { return { statusCode: 200, body: 'ignored' }; }
  const d = p.data || {};
  if (d.company_url) return { statusCode: 200, body: 'ignored' };
  const lead = leadFrom(p.form_name || d['form-name'], d);
  if (!lead || (!lead.email && !lead.phone && !lead.business)) return { statusCode: 200, body: 'ignored' };
  try {
    await D.addLead(D.openStore(event), lead);
    return { statusCode: 200, body: 'saved' };
  } catch (e) {
    console.log('[submission-created] not saved', e.message);
    return { statusCode: 200, body: 'not saved' }; // never block the form
  }
};
exports.leadFrom = leadFrom;
