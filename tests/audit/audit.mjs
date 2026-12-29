// Novyra Desk visual audit: screenshots of every demo screen at phone, tablet and computer sizes, plus layout checks.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8080';
const OUT = process.env.OUT || 'audit-shots'; mkdirSync(OUT, { recursive: true });
const SIZES = [['phone', 390, 844], ['tablet', 820, 1180], ['computer', 1440, 900]];
const ROUTES = ['home','clients','followups','quotes','prices','stock','invoices','payments','bills','plans','expenses','reports','calendar','company','team','payroll','settings','profile','quote-q9','quote-q6','quote-q8','invoice-i2','invoice-i1'];
const report = [];
const br = await chromium.launch();
for (const [sz, w, h] of SIZES) {
  const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: sz !== 'computer', isMobile: sz === 'phone' });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push('pageerror: ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto(BASE + '/demo#home', { waitUntil: 'networkidle' }); await pg.waitForTimeout(1500);
  const shot = async (name) => { await pg.waitForTimeout(600); const issues = await pg.evaluate(checks); report.push({ sz, name, errs: errs.splice(0), issues }); await pg.screenshot({ path: `${OUT}/${sz}-${name}.png`, fullPage: true }); };
  for (const r of ROUTES) { await pg.evaluate(r => { location.hash = '#' + r; }, r); await shot(r); }
  // interactions
  const tryClick = async (sel, name, after) => { await pg.evaluate(() => { location.hash = '#home'; }); await pg.waitForTimeout(500); try { if (after) await after(); await pg.locator(sel).first().click({ timeout: 3000 }); await shot(name); } catch (e) { report.push({ sz, name, issues: ['could not open: ' + e.message.split('\n')[0]] }); } await pg.keyboard.press('Escape'); };
  await tryClick('[data-new]:visible, button:has-text("New quote"):visible', 'new-quote');
  await tryClick('button:has-text("Add customer"):visible', 'add-customer', async () => { await pg.evaluate(() => { location.hash = '#clients'; }); await pg.waitForTimeout(500); });
  await tryClick('button[aria-label^="Open "]:visible, button:has-text("Juniper")', 'customer-open', async () => { await pg.evaluate(() => { location.hash = '#clients'; }); await pg.waitForTimeout(500); });
  await tryClick('[data-nav=menu]:visible', 'menu');
  await tryClick('[data-att-more]:visible', 'home-show-more');
  await tryClick('article.cc:visible', 'customer-open', async () => { await pg.evaluate(() => { location.hash = '#clients'; }); await pg.waitForTimeout(500); });
  await tryClick('.appbar [role=combobox]:visible, .appbar input:visible, [data-nav=search]:visible', 'search');
  await ctx.close();
}
// public quote page (empty)
{ const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }); const pg = await ctx.newPage(); await pg.goto(BASE + '/demo/quote', { waitUntil: 'networkidle' }).catch(()=>{}); await pg.waitForTimeout(1500); await pg.screenshot({ path: `${OUT}/phone-public-quote.png`, fullPage: true }); await ctx.close(); }
await br.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
function checks() {
  const out = []; const vw = document.documentElement.clientWidth;
  const se = document.scrollingElement; if (se.scrollWidth > vw + 1) out.push(`page scrolls sideways: ${se.scrollWidth} > ${vw}`);
  const vis = el => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const desc = el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0,3).join('.') : '') + ' "' + (el.textContent || '').trim().slice(0, 40) + '"');
  let n = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (n > 40) break; if (!vis(el)) continue; if (el.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && !el.closest('.table-wrap, [style*="overflow"], .scroller') ) { let p = el.parentElement, clipped = false; while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { clipped = true; break; } p = p.parentElement; } if (!clipped) { out.push('past right edge: ' + desc(el) + ' right=' + Math.round(r.right)); n++; } }
    // text clipped by its own box (ellipsis is fine)
    const s = getComputedStyle(el);
    if (el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(s.overflowX) && s.textOverflow !== 'ellipsis' && !/-webkit-box/.test(s.display)) { out.push('text cut off: ' + desc(el)); n++; }
    // child sticking out of a bordered box
    if (el.children.length === 0 && el.textContent.trim()) { const p = el.parentElement; if (p) { const pr = p.getBoundingClientRect(); if (r.right > pr.right + 2 && getComputedStyle(p).overflowX === 'visible' && pr.width > 40) { out.push('sticks out of parent: ' + desc(el) + ' in ' + desc(p)); n++; } } }
  }
  return out;
}
