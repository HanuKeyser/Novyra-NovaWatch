// before/after pictures of the round 3 changes (temporary)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.argv[2], OUT = process.argv[3]; mkdirSync(OUT, { recursive: true });
const SHOTS = [
  ['email-quote', 1280, 900, 'quote-q6', { act: 'copy-mail' }],
  ['email-invoice', 1280, 900, 'invoice-i2', { act: 'copy-mail' }],
  ['team-add', 1280, 1000, 'team', { text: ['Add team member', 'Add person'] }],
  ['stock-add', 1280, 900, 'stock', { text: ['Add stock item', 'Add item'] }],
  ['payments-report', 1280, 900, 'payments', { text: ['Send payments report', 'Send report'] }],
  ['expense-add', 1280, 1000, 'expenses', { text: ['Add expense'] }],
  ['payslip-new', 1280, 1000, 'payroll', { text: ['New payslip'] }],
  ['followup-add', 1280, 900, 'followups', { text: ['Add note', 'Add note or follow-up'] }],
  ['calendar-add', 1280, 1000, 'calendar', { text: ['Add post'] }],
  ['plan-open', 1280, 1000, 'plans', { sel: 'tbody tr' }],
  ['business-platforms', 1280, 900, 'company', { el: '.plat-grid' }],
  ['tablet-bills', 1024, 768, 'bills', {}],
  ['tablet-reports', 1024, 768, 'reports', {}],
  ['tablet-payroll', 1024, 768, 'payroll', {}],
  ['tablet-home', 1024, 768, 'home', {}],
];
const br = await chromium.launch();
for (const [name, w, h, route, a] of SHOTS) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1100 });
  const pg = await ctx.newPage(); pg.on('dialog', d => d.dismiss().catch(() => {}));
  await pg.addInitScript(() => { try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } }); } catch {} });
  try {
    await pg.goto(BASE + '/demo#' + route, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1200);
    if (a.act) { await pg.evaluate(r => { const Q = r.startsWith('quote'), id = r.split('-')[1]; const d = (Q ? state.quotes : state.invoices).find(x => x.id === id); const m = emailDraft(d, Q);
      const box = document.createElement('pre'); box.id = 'mailprev'; box.style.cssText = 'position:fixed;inset:20px;z-index:99999;background:#fff;padding:24px;font:15px/1.5 system-ui;white-space:pre-wrap;border:1px solid #ccc;overflow:auto';
      box.textContent = 'Subject: ' + m.subject + '\n\n' + m.body; document.body.appendChild(box); }, route); await pg.waitForTimeout(300); await pg.locator('#mailprev').screenshot({ path: `${OUT}/${name}.png` }); console.log('ok', name); await ctx.close(); continue; }
    if (a.text) { let done = false; for (const t of a.text) { const b = pg.getByRole('button', { name: t, exact: true }).filter({ visible: true }).first(); if (await b.count()) { await b.click(); done = true; break; } } if (!done) throw new Error('no button'); await pg.waitForTimeout(700); }
    if (a.sel) { await pg.locator(a.sel).filter({ visible: true }).first().click(); await pg.waitForTimeout(700); }
    const dlg = pg.locator('#modal:not([hidden]) .dialog').first();
    if (a.el) { const e = pg.locator(a.el).first(); await e.scrollIntoViewIfNeeded(); await pg.locator(a.el).first().locator('xpath=ancestor::section[1]').screenshot({ path: `${OUT}/${name}.png` }); }
    else if (await dlg.count()) await dlg.screenshot({ path: `${OUT}/${name}.png` });
    else await pg.screenshot({ path: `${OUT}/${name}.png` });
    console.log('ok', name);
  } catch (e) { console.log('fail', name, e.message.split('\n')[0]); await pg.screenshot({ path: `${OUT}/${name}-fail.png` }).catch(() => {}); }
  await ctx.close();
}
await br.close();
