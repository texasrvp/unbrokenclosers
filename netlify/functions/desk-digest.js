// Every morning (about 7 AM Central): emails LJ who to call today, who's overdue and what's booked.
// Scheduled in netlify.toml. Sends nothing on days with nothing due.
const D = require('./lib/desk');
const { sendEmail, layout, P, H, BTN, esc, SITE, NOTIFY } = require('./lib/mail');

function row(r) {
  const tel = r.phone ? ` · <a href="tel:${esc(r.phone.replace(/[^\d+]/g, ''))}" style="color:#d0202a">${esc(r.phone)}</a>` : '';
  return `<p style="margin:0 0 12px"><b>${esc(r.business || r.contact || r.email)}</b>${r.business && r.contact ? ' · ' + esc(r.contact) : ''}${tel}<br><span style="color:#6b7680">${esc(r.next.what || 'Follow up')}${r.next.date < D.today() ? ' (due ' + esc(r.next.date) + ')' : ''}</span></p>`;
}

async function run(event) {
  const st = D.openStore(event);
  const t = D.today();
  const all = (await D.allRecords(st)).filter((r) => r.kind === 'business' && r.next && r.next.date);
  const late = all.filter((r) => r.next.date < t).sort((a, b) => a.next.date.localeCompare(b.next.date));
  const due = all.filter((r) => r.next.date === t);
  if (!late.length && !due.length) return { sent: false };
  const blocks = [P('Good morning, Coach. Here’s your list for today.')];
  if (due.length) blocks.push(H(`Today (${due.length})`), due.map(row).join(''));
  if (late.length) blocks.push(H(`Overdue (${late.length})`), late.slice(0, 25).map(row).join(''));
  blocks.push(BTN(SITE + '/desk.html', 'Open the Coach’s Desk'), P('Call first. Log it right after. The Desk sets the next date for you.'));
  const html = layout({ preheader: `${due.length} due today, ${late.length} overdue`, blocks });
  const r = await sendEmail({ to: NOTIFY(), subject: `Today: ${due.length} to call${late.length ? `, ${late.length} overdue` : ''}`, html, tags: [{ name: 'type', value: 'desk_digest' }] });
  return { sent: r.ok, due: due.length, late: late.length };
}

exports.handler = async (event) => {
  try { const r = await run(event); console.log('[desk-digest]', JSON.stringify(r)); return { statusCode: 200, body: JSON.stringify(r) }; }
  catch (e) { console.log('[desk-digest] failed', e.message); return { statusCode: 200, body: 'failed' }; }
};
exports.run = run;
