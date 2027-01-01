// Deeper Novyra Desk audit: every pop-up window and detail page in the demo, at phone, tablet and computer sizes.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8080';
const OUT = 'deep-shots'; mkdirSync(OUT, { recursive: true });
const SIZES = [['phone', 390, 844], ['tablet', 820, 1180], ['computer', 1440, 900]];
const ACTIONS = [
  ['followups', 'Add note'], ['stock', 'Add stock item'], ['payments', 'Record payment'], ['payments', 'Send payments report'],
  ['bills', 'Add bill'], ['bills', 'Add supplier'], ['expenses', 'Add expense'], ['calendar', 'Add post'], ['team', 'Add team member'],
  ['payroll', 'New payslip'], ['payroll', 'Prepare payslips'], ['prices', 'Edit prices'], ['clients', 'Add customer'], ['home', 'New quote'],
  ['plans', null, 'tbody tr'], ['clients', null, 'article.cc'], ['expenses', null, 'tr[data-expense]'], ['bills', null, 'tbody tr'], ['stock', null, 'tbody tr'],
  ['payroll', null, 'tbody tr'], ['home', null, 'button.un-i'], ['calendar', null, '.cal-i, .cal-post, [data-cal]'], ['followups', null, 'tbody tr'],
  ['quote-q6', 'Customer link'], ['quote-q6', null, 'summary'], ['invoice-i2', 'Record payment'], ['invoice-i2', null, 'summary'], ['quote-q9', null, 'button:has-text("Add item")'], ['home', null, '.head [data-new], [data-new]'], ['settings', null, null], ['profile', null, null]];
const report = [];
const br = await chromium.launch();
for (const [sz, w, h] of SIZES) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: sz !== 'computer', isMobile: sz === 'phone', acceptDownloads: true });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  pg.on('dialog', d => d.dismiss().catch(() => {}));
  await pg.goto(BASE + '/demo#home', { waitUntil: 'networkidle' }); await pg.waitForTimeout(1200);
  let n = 0;
  for (const [route, text, sel] of ACTIONS) {
    n++; const name = `${String(n).padStart(2, '0')}-${route}-${(text || sel || 'page').replace(/[^a-z0-9]+/gi, '-').slice(0, 24)}`;
    try {
      await pg.keyboard.press('Escape').catch(() => {}); await pg.evaluate(r => { location.hash = '#' + r; }, route); await pg.waitForTimeout(700);
      if (text) { const b = pg.getByRole('button', { name: text, exact: true }).filter({ visible: true }).first(); await b.click({ timeout: 4000 }); }
      else if (sel) { await pg.locator(sel).filter({ visible: true }).first().click({ timeout: 4000 }); }
      await pg.waitForTimeout(700);
      const issues = await pg.evaluate(() => { const out = [], vw = document.documentElement.clientWidth; const se = document.scrollingElement; if (se.scrollWidth > vw + 1) out.push('page scrolls sideways');
        const dlg = document.querySelector('#modal:not([hidden]) .dialog'); const root = dlg || document.querySelector('#main');
        for (const el of root.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width) continue; const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none') continue;
          if (el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(s.overflowX) && s.textOverflow !== 'ellipsis' && !el.closest('.vh')) out.push('text cut off: ' + el.textContent.trim().slice(0, 50));
          if (r.right > vw + 2) { let p = el.parentElement, c = false; while (p && p !== document.body) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) { c = true; break; } p = p.parentElement; } if (!c) out.push('past right edge: ' + el.tagName + ' ' + (el.textContent || '').trim().slice(0, 40)); } }
        return { dialog: !!dlg, title: dlg ? (dlg.getAttribute('aria-label') || '') : '', issues: [...new Set(out)].slice(0, 12) }; });
      report.push({ sz, name, errs: errs.splice(0), ...issues });
      await pg.screenshot({ path: `${OUT}/${sz}-${name}.png`, fullPage: !issues.dialog });
    } catch (e) { report.push({ sz, name, errs: errs.splice(0), issues: ['could not open: ' + e.message.split('\n')[0]] }); }
    await pg.keyboard.press('Escape').catch(() => {}); await pg.waitForTimeout(200);
    const leave = pg.getByRole('button', { name: 'Leave without saving' }); if (await leave.count()) await leave.first().click().catch(() => {});
  }
  await ctx.close();
}
await br.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
