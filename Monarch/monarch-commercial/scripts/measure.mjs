/** Measures DOM rectangles for highlight overlays (logical 1920x1080 app pixels). */
import {chromium} from 'playwright-core';
const APP = 'http://127.0.0.1:5173';
const BID = 'c4b7aa37-ca21-4034-b9fe-773cd8516b96';
const AF = '1c189fbc-2c14-436f-b5cd-863dc89ca625';
const browser = await chromium.launch({executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true});
const context = await browser.newContext({viewport: {width: 1920, height: 1080}, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC'});
const page = await context.newPage();
await context.request.post(`${APP}/api/auth/login`, {data: {email: 'demo@monarch.demo', password: 'MonarchDemo!2026'}, headers: {Origin: APP}});
await page.goto(APP);
await page.evaluate(({bid}) => {localStorage.setItem('monarch.businessId', bid); localStorage.setItem('monarch_theme', 'light');}, {bid: BID});
const settle = async (ms = 800) => { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(ms); };
const rects = async (label, selectors) => {
  await page.waitForTimeout(300);
  const out = await page.evaluate(({selectors}) => {
    const res = {};
    for (const [key, {sel, text, nth, scrollTop}] of Object.entries(selectors)) {
      res[key] = [];
      const els = [...document.querySelectorAll(sel)];
      let idx = 0;
      for (const el of els) {
        if (text && !el.textContent.includes(text)) continue;
        if (nth !== undefined && idx !== nth) { idx++; continue; }
        const r = el.getBoundingClientRect();
        res[key].push({x: +(r.x + scrollX).toFixed(1), y: +(r.y + scrollY).toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), scrollY: +(scrollY + (scrollTop ?? 0)).toFixed(1)});
        idx++;
        if (nth === undefined && res[key].length >= 4) break;
      }
    }
    return res;
  }, {selectors});
  const sy = await page.evaluate(() => scrollY);
  const local = {};
  for (const [k, arr] of Object.entries(out)) local[k] = arr.map((r) => ({...r, localY: +(r.y - sy).toFixed(1)}));
  console.log(`\n## ${label} scrollY=${sy}\n` + JSON.stringify(local, null, 1));
};

await page.goto(`${APP}/app/invoices`, {waitUntil: 'networkidle'}); await settle();
await rects('invoices-top', {
  rows: {sel: 'table.data-table tbody tr'},
  openFindings: {sel: 'table.data-table a.text-warn'},
  panel: {sel: 'div.panel', text: 'Showing every invoice'},
});

await page.goto(`${APP}/app/expenses`, {waitUntil: 'networkidle'}); await settle();
await rects('expenses-top', {
  kpiCells: {sel: 'div.panel div.bg-surface', text: ''},
  unusual: {sel: 'div.panel div.bg-surface', text: 'Unusual charges'},
  panels: {sel: 'div.panel'},
});
await page.evaluate(() => scrollTo(0, 520)); await page.waitForTimeout(500);
await rects('expenses-mid@520', {
  ledgerRows: {sel: 'table.data-table tbody tr', text: 'Client event catering'},
  reviewCards: {sel: 'section div.rounded.border.px-4', text: 'Unusually high expense'},
  reviewHeads: {sel: 'section div.rounded.border.px-4', text: 'Unusually high expense'},
  panels: {sel: 'div.panel', text: 'Patterns to review'},
});

await page.goto(`${APP}/app/revenue`, {waitUntil: 'networkidle'}); await settle(500);
await page.locator('select[aria-label="Reporting period"]').selectOption('year'); await page.waitForTimeout(900);
await rects('revenue-ytd', {
  statement: {sel: 'div.panel'},
  collectedLabel: {sel: 'div.text-\\[13px\\].font-semibold.text-muted', text: 'Collected'},
  healthHeading: {sel: 'h2', text: 'Collection health'},
  followUps: {sel: 'section', text: 'Next follow-ups'},
});

await page.goto(`${APP}/app/audit`, {waitUntil: 'networkidle'}); await settle();
await rects('audit-top', {
  review: {sel: 'section[aria-labelledby="review-heading"]'},
  findingButtons: {sel: 'ul.divide-y button'},
  afRow: {sel: 'ul.divide-y button', text: 'Billed quantity is 7'},
  diffs: {sel: 'ul.divide-y span.money'},
  panels: {sel: 'div.panel', text: 'Findings'},
});

await page.goto(`${APP}/app/audit?finding=${AF}`, {waitUntil: 'networkidle'});
await page.locator('.sheet').waitFor(); await settle();
await rects('drawer', {
  sheet: {sel: '.sheet'},
  sheetBody: {sel: '.sheet-body'},
  diffGrid: {sel: '.sheet-body section[aria-labelledby="difference-heading"] .grid'},
  diffCells: {sel: '.sheet-body section[aria-labelledby="difference-heading"] .grid > div'},
  compared: {sel: '.sheet-body section[aria-labelledby="compared-heading"]'},
  next: {sel: '.sheet-body section[aria-labelledby="next-heading"]'},
  sections: {sel: '.sheet-body section'},
});

await page.goto(`${APP}/app/assistant`, {waitUntil: 'networkidle'}); await settle(600);
await page.getByRole('button', {name: /Which customer invoices are overdue/}).click();
await page.getByText('Sources').first().waitFor({state: 'visible', timeout: 15000}); await settle(700);
await rects('assistant-answer', {
  log: {sel: '[role="log"]'},
  answer: {sel: '[role="log"] .text-\\[15px\\]'},
  sources: {sel: '[role="log"] .border-t', text: 'Sources'},
  userBubble: {sel: '[role="log"] .flex-col.items-end'},
  panel: {sel: 'div.panel', text: 'Conversations'},
});
const list = await (await context.request.get(`${APP}/api/assistant/conversations`, {headers: {'x-business-id': BID}})).json();
for (const c of list.data ?? []) await context.request.delete(`${APP}/api/assistant/conversations/${c.id}`, {headers: {'x-business-id': BID}});
await browser.close();
