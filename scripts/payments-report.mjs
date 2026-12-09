// Sends each desk's morning payments report automatically (Novyra Desk, Payments, Report settings).
// Runs from .github/workflows/payments-report.yml every 15 minutes. It does nothing for a desk unless that desk
// has "Send automatically" switched on, it is past the chosen time, and today's report has not gone out yet.
// Local dry run: DRY=1 GOOGLE_APPLICATION_CREDENTIALS=sa.json node scripts/payments-report.mjs
import admin from 'firebase-admin';

const DRY = !!process.env.DRY, NOW = process.env.NOW ? new Date(process.env.NOW) : new Date();
admin.initializeApp({ projectId: 'novyra-studio' });
const db = admin.firestore();

const r2 = x => Math.round(x * 100) / 100;
const money = n => { const v = Number(n) || 0; return (v < 0 ? '-' : '') + 'R ' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
const fmtDate = s => s ? new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
const n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`;
const unitOf = (it, prices) => it.unit || (prices.find(x => x.item === it.item) || {}).unit || 'once-off';
export function calc(doc, prices = []) {
  const lines = (doc.items || []).filter(it => it.item).map(it => {
    const qty = Math.max(0, Number(it.qty) || 0), rate = Number(it.rate) || 0, disc = Math.min(1, Math.max(0, (Number(it.discount) || 0) / 100));
    return { qty, rate, monthly: unitOf(it, prices) === 'per month', amount: qty * rate * (1 - disc) };
  });
  const pct = (Number(doc.rush) || 0) / 100, afterDisc = lines.reduce((a, l) => a + l.amount, 0), total = r2(afterDisc + afterDisc * pct);
  const monthlyBase = r2(lines.filter(l => l.monthly).reduce((a, l) => a + l.amount, 0)), firstMonth = r2(monthlyBase * (1 + pct)), once = r2(total - firstMonth);
  const deposit = r2((once < 1000 ? once : r2(once / 2)) + firstMonth), paid = (doc.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0);
  return { total, deposit, paid, due: r2(total - paid) };
}
const cust = v => (v.client && v.client.business) || 'No customer name';
function standing(v, prices) {
  const c = calc(v, prices);
  if (v.status === 'Cancelled') return 'This invoice was cancelled.';
  if (c.due <= 0.004) return 'PAID IN FULL. Cleared to proceed and to release the final files.';
  if (c.paid >= c.deposit - 0.005) return `DEPOSIT RECEIVED. Cleared to start. ${money(c.due)} still to come.`;
  return `PART PAID. Not cleared yet: ${money(c.deposit - c.paid)} more is needed to start. ${money(c.due)} still owed.`;
}
const parts = (d, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
const dayOf = (d, tz) => { const p = parts(d, tz); return `${p.year}-${p.month}-${p.day}`; };

export function buildReport({ biz, invoices, deposits, prices, cfg, tz, now }) {
  const today = dayOf(now, tz), last = cfg.lastSentAt, since = last || new Date(now.getTime() - 864e5).toISOString();
  const rows = invoices.flatMap(v => (v.payments || []).map(p => ({ v, p }))).filter(r => (r.p.at || '') > since).sort((a, b) => (b.p.at || '').localeCompare(a.p.at || ''));
  const total = rows.reduce((a, r) => a + (Number(r.p.amount) || 0), 0), p = parts(now, tz);
  const L = [`${biz}: payments report`, last ? `Received since the last report` : 'Received in the last 24 hours', `Sent automatically at ${p.hour}:${p.minute}`, ''];
  if (rows.length) {
    L.push(`RECEIVED: ${n(rows.length, 'payment')} · ${money(total)}`, '');
    rows.forEach(({ v, p: pay }, i) => L.push(`${i + 1}. ${cust(v)} · INV-${v.number} · ${money(pay.amount)}${pay.method ? ' · ' + pay.method : ''}${pay.reference ? ' · ref ' + pay.reference : ''}`, `   ${standing(v, prices)}`));
    const clear = [...new Map(rows.filter(r => calc(r.v, prices).due <= 0.004 || (r.v.status !== 'Cancelled' && calc(r.v, prices).paid >= calc(r.v, prices).deposit - 0.005)).map(r => [r.v.id, r.v])).values()];
    L.push('', clear.length ? `CLEARED TO PROCEED: ${clear.map(v => `${cust(v)} (INV-${v.number})`).join(', ')}` : 'CLEARED TO PROCEED: none from these payments');
  } else L.push('RECEIVED: no payments in this period.');
  if (deposits.length) { L.push('', `NOT MATCHED YET: ${n(deposits.length, 'payment')} · ${money(deposits.reduce((a, d) => a + (Number(d.amount) || 0), 0))}`, 'We can see these in the bank but don’t know which invoice they are for yet. Don’t start work on them.');
    deposits.forEach(d => L.push(`- ${money(d.amount)} · ${d.payer || 'unknown payer'}${d.reference ? ' · ref ' + d.reference : ''} · ${fmtDate(d.date)}`)); }
  if (cfg.waiting !== false) {
    const w = invoices.filter(v => v.status === 'Sent' && calc(v, prices).due > 0.004).sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
    if (w.length) {
      L.push('', `STILL WAITING FOR PAYMENT: ${n(w.length, 'invoice')} · ${money(w.reduce((a, v) => a + calc(v, prices).due, 0))}`);
      w.slice(0, 15).forEach(v => { const c = calc(v, prices), need = Math.max(0, r2(c.deposit - c.paid)), lateD = v.dueDate && today > v.dueDate ? Math.round((new Date(today) - new Date(v.dueDate)) / 864e5) : 0;
        L.push(`- ${cust(v)} · INV-${v.number} · ${money(c.due)} owed${need > 0 ? ` (${money(need)} needed to start)` : ' (cleared to start)'}${lateD ? ` · ${n(lateD, 'day')} overdue` : v.dueDate ? ` · due ${fmtDate(v.dueDate)}` : ''}`); });
      if (w.length > 15) L.push(`…and ${w.length - 15} more in Novyra Desk.`);
    }
  }
  return { text: L.join('\n'), count: rows.length };
}

// is it time to send for this desk?
export function isDue(cfg, now, tz) {
  if (!cfg.auto || !(cfg.to || []).length) return false;
  const p = parts(now, tz), hm = `${p.hour}:${p.minute}`, wk = ['Sat', 'Sun'].includes(p.weekday);
  if (cfg.weekdays !== false && wk) return false;
  if (hm < (cfg.time || '08:00')) return false;
  if (hm > '18:00') return false;   // a report that is hours late is no use: wait for tomorrow
  if (cfg.lastSentAt && dayOf(new Date(cfg.lastSentAt), tz) === dayOf(now, tz)) return false;
  return true;
}

async function run() {
  const roots = [{ name: 'novyra', pre: '' }];
  try { for (const d of await db.collection('companies').listDocuments()) roots.push({ name: d.id, pre: `companies/${d.id}/` }); }
  catch (e) {
    if (e.code === 7) { console.log('NOT SET UP: the GitHub service account cannot read Firestore. In Google Cloud, IAM, give the service account in the secret FIREBASE_SERVICE_ACCOUNT_NOVYRA_STUDIO the role "Cloud Datastore User". Nothing was sent.'); return; }
    throw e;
  }
  for (const { name, pre } of roots) {
    try {
      const cfgSnap = await db.doc(pre + 'settings/payments').get(); if (!cfgSnap.exists) continue;
      const cfg = cfgSnap.data(), tz = cfg.tz || 'Africa/Johannesburg';
      if (!isDue(cfg, NOW, tz)) continue;
      const mail = (await db.doc(pre + 'settings/email').get()).data() || {};
      if (!mail.url || !mail.secret) { console.log(`${name}: automatic report is on but email isn't set up (Settings, Email)`); continue; }
      const get = async c => (await db.collection(pre + c).get()).docs.map(x => ({ id: x.id, ...x.data() }));
      const [invoices, deposits, prices] = await Promise.all([get('invoices'), get('deposits'), get('prices')]);
      const biz = ((await db.doc(pre + 'settings/business').get()).data() || {}).name || (name === 'novyra' ? 'Novyra' : name);
      const { text, count } = buildReport({ biz, invoices, deposits, prices, cfg, tz, now: NOW });
      const day = dayOf(NOW, tz), subject = `${biz} payments report: ${new Date(NOW).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz })}`;
      if (DRY) { console.log(`--- ${name} -> ${cfg.to.join(', ')}\n${subject}\n${text}\n`); continue; }
      const res = await fetch(mail.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'notify', key: `payreport-${name}-${day}`, to: cfg.to.join(','), subject, text, secret: mail.secret }) });
      const j = await res.json().catch(() => ({}));
      if (!j.ok) { console.error(`${name}: email refused: ${j.error || res.status}`); continue; }
      await db.doc(pre + 'settings/payments').set({ lastSentAt: NOW.toISOString(), lastSentBy: 'Automatic', lastSentCount: count }, { merge: true });
      await db.collection(pre + 'activity').add({ type: 'payment', text: `Payments report sent automatically (${n(count, 'payment')})`, ref: 'payments', at: NOW.toISOString(), by: 'Automatic' }).catch(() => {});
      console.log(`${name}: sent to ${cfg.to.length} (${n(count, 'payment')})`);
    } catch (e) { console.error(`${name}: ${e.message}`); process.exitCode = 1; }
  }
}
if (import.meta.url === `file://${process.argv[1]}`) run();
