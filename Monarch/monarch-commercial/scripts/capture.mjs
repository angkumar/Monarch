/**
 * Captures genuine MONARCH interface screens for the launch film.
 * Runs against the live local app (Vite :5173 + API :8787), demo workspace.
 * No application files are modified. The only write interaction is a temporary
 * assistant conversation, which is deleted again at the end of the run.
 */
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const APP = 'http://127.0.0.1:5173';
const BUSINESS_ID = 'c4b7aa37-ca21-4034-b9fe-773cd8516b96';
const AF2204_ID = 'b9e99119-2321-4312-bf0d-9832226cbbc1';
const AF2204_FINDING = '1c189fbc-2c14-436f-b5cd-863dc89ca625';
const OUT = path.resolve('public/captures');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
  reducedMotion: 'reduce',
  locale: 'en-US',
  timezoneId: 'UTC',
});
const page = await context.newPage();
page.on('pageerror', (error) => console.log('PAGE ERROR:', error.message.slice(0, 200)));

const login = await context.request.post(`${APP}/api/auth/login`, {
  data: { email: 'demo@monarch.demo', password: 'MonarchDemo!2026' },
  headers: { Origin: APP },
});
if (!login.ok()) throw new Error(`Login failed: ${login.status()}`);

await page.goto(APP);
await page.evaluate(
  ({ businessId, theme }) => {
    localStorage.setItem('monarch.businessId', businessId);
    localStorage.setItem('monarch_theme', theme);
  },
  { businessId: BUSINESS_ID, theme: 'light' },
);

const manifest = {};

async function settle(ms = 900) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' }).catch(() => {});
}

async function shot(name, options = {}) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled', ...options });
  manifest[name] = { file: `captures/${name}.png`, ...options };
  console.log('shot', name, options.fullPage ? '(full page)' : '');
}

async function elementShot(name, locator) {
  const el = locator.first();
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const box = await el.boundingBox();
  await el.screenshot({ path: path.join(OUT, `${name}.png`), animations: 'disabled' });
  manifest[name] = { file: `captures/${name}.png`, box };
  console.log('element', name, box ? `${Math.round(box.width)}x${Math.round(box.height)} @ ${Math.round(box.x)},${Math.round(box.y)}` : '');
}

async function scrollShots(prefix, positions) {
  for (const [label, y] of positions) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(350);
    await shot(`${prefix}-${label}`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
}

async function resetScroll() {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
}

// ---------------------------------------------------------------- Overview
await page.goto(`${APP}/app`, { waitUntil: 'networkidle' });
await settle(1200);
await shot('overview-top');
await scrollShots('overview', [
  ['mid', 520],
  ['low', 980],
]);
await elementShot('overview-statement', page.locator('section[aria-labelledby="position-heading"]'));
await elementShot('overview-cash', page.locator('div.panel').filter({ has: page.locator('h2', { hasText: 'Cash movement' }) }));
await elementShot('overview-decision', page.locator('div.panel').filter({ has: page.locator('h2', { hasText: 'Needs a decision' }) }));
await resetScroll();
await shot('overview-full', { fullPage: true });

// ---------------------------------------------------------------- Invoices
await page.goto(`${APP}/app/invoices`, { waitUntil: 'networkidle' });
await settle(1000);
await shot('invoices-top');
await scrollShots('invoices', [['rows', 470]]);
await resetScroll();
await elementShot('invoices-table', page.locator('div.panel').filter({ has: page.locator('table.data-table') }).last());
// Vendor filter view
await page.getByRole('button', { name: 'Vendor', exact: true }).click();
await page.waitForTimeout(900);
await resetScroll();
await shot('invoices-vendor');
await page.getByRole('button', { name: 'All', exact: true }).click();
await page.waitForTimeout(700);

// ---------------------------------------------------------------- Invoice detail (hero variance)
await page.goto(`${APP}/app/invoices/${AF2204_ID}`, { waitUntil: 'networkidle' });
await settle(900);
await shot('invoice-af2204-top');
await scrollShots('invoice-af2204', [
  ['mid', 560],
  ['low', 1080],
]);
await elementShot('invoice-af2204-reconciliation', page.locator('div.panel').filter({ has: page.locator('h2', { hasText: 'Reconciliation' }) }));
await resetScroll();
await shot('invoice-af2204-full', { fullPage: true });

// ---------------------------------------------------------------- Reconciliation (Audit)
await page.goto(`${APP}/app/audit`, { waitUntil: 'networkidle' });
await settle(900);
await shot('audit-top');
await scrollShots('audit', [['list', 420]]);
await resetScroll();
await elementShot('audit-review', page.locator('section[aria-labelledby="review-heading"]'));
await shot('audit-full', { fullPage: true });

// Evidence drawer for AF-2204 (quantity billed above approved work)
await page.goto(`${APP}/app/audit?finding=${AF2204_FINDING}`, { waitUntil: 'networkidle' });
await page.locator('.sheet').waitFor({ state: 'visible' });
await settle(1000);
await shot('audit-finding-af2204');
await elementShot('audit-finding-af2204-sheet', page.locator('.sheet'));
// Scroll the sheet to the suggested next step / decision region
await page.locator('.sheet-body').evaluate((node) => node.scrollTo(0, 430));
await page.waitForTimeout(400);
await shot('audit-finding-af2204-lower');
// Blueprint view of drawer (BH-1026 rate variance)
await page.goto(`${APP}/app/audit?finding=bfefea55-9518-4c5e-bc58-30566513c836`, { waitUntil: 'networkidle' });
await page.locator('.sheet').waitFor({ state: 'visible' });
await settle(900);
await shot('audit-finding-bh1026');

// ---------------------------------------------------------------- Expenses
await page.goto(`${APP}/app/expenses`, { waitUntil: 'networkidle' });
await settle(1000);
await shot('expenses-top');
await scrollShots('expenses', [
  ['mid', 520],
  ['low', 1000],
]);
await resetScroll();
await elementShot('expenses-categories', page.locator('div.panel').filter({ has: page.locator('h2', { hasText: 'Where the money went' }) }));
await shot('expenses-full', { fullPage: true });

// ---------------------------------------------------------------- Revenue
await page.goto(`${APP}/app/revenue`, { waitUntil: 'networkidle' });
await settle(800);
await page.locator('select[aria-label="Reporting period"]').selectOption('year');
await page.waitForTimeout(1000);
await resetScroll();
await shot('revenue-top');
await scrollShots('revenue', [['ledger', 600]]);
await resetScroll();

// ---------------------------------------------------------------- Reports
await page.goto(`${APP}/app/reports`, { waitUntil: 'networkidle' });
await settle(800);
await page.locator('select[aria-label="Reporting period"]').selectOption('year');
await page.waitForTimeout(900);
await resetScroll();
await shot('reports-top');
await page.getByRole('button', { name: /^Expense categories Where did/ }).click();
await page.waitForTimeout(900);
await shot('reports-categories');

// ---------------------------------------------------------------- Inventory
await page.goto(`${APP}/app/inventory`, { waitUntil: 'networkidle' });
await settle(900);
await shot('inventory-top');

// ---------------------------------------------------------------- Assistant
await page.goto(`${APP}/app/assistant`, { waitUntil: 'networkidle' });
await settle(900);
await shot('assistant-empty');
const beforeConversations = await (await context.request.get(`${APP}/api/assistant/conversations`, { headers: { 'x-business-id': BUSINESS_ID } })).json();
const beforeIds = new Set((beforeConversations.data ?? []).map((c) => c.id));
await page.getByRole('button', { name: /Which customer invoices are overdue/ }).click();
await page.getByText('Sources').first().waitFor({ state: 'visible', timeout: 20000 });
await settle(1100);
await shot('assistant-answer');
await page.locator('[role="log"]').evaluate((node) => node.scrollTo(0, 0));
await page.waitForTimeout(400);
await shot('assistant-answer-top');

// Clean up any conversation created by this capture run.
const afterConversations = await (await context.request.get(`${APP}/api/assistant/conversations`, { headers: { 'x-business-id': BUSINESS_ID } })).json();
for (const conversation of afterConversations.data ?? []) {
  if (!beforeIds.has(conversation.id)) {
    const del = await context.request.delete(`${APP}/api/assistant/conversations/${conversation.id}`, { headers: { 'x-business-id': BUSINESS_ID } });
    console.log('cleanup conversation', conversation.id, del.status());
  }
}

// ---------------------------------------------------------------- Overview dark (alternate look)
await page.evaluate(() => localStorage.setItem('monarch_theme', 'dark'));
await page.goto(`${APP}/app`, { waitUntil: 'networkidle' });
await settle(1100);
await shot('overview-top-dark');
await elementShot('overview-statement-dark', page.locator('section[aria-labelledby="position-heading"]'));
await page.goto(`${APP}/app/audit`, { waitUntil: 'networkidle' });
await settle(900);
await page.goto(`${APP}/app/audit?finding=${AF2204_FINDING}`, { waitUntil: 'networkidle' });
await page.locator('.sheet').waitFor({ state: 'visible' });
await settle(900);
await shot('audit-finding-af2204-dark');
await page.evaluate(() => localStorage.setItem('monarch_theme', 'light'));

await writeFile(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
await browser.close();
console.log('Capture complete:', Object.keys(manifest).length, 'images');
