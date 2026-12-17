import {chromium} from 'playwright-core';
const APP='http://127.0.0.1:5173', BID='c4b7aa37-ca21-4034-b9fe-773cd8516b96';
const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true});
const ctx = await browser.newContext({viewport:{width:1920,height:1080}, deviceScaleFactor:1, colorScheme:'light', reducedMotion:'reduce', locale:'en-US', timezoneId:'UTC'});
const page = await ctx.newPage();
await ctx.request.post(`${APP}/api/auth/login`, {data:{email:'demo@monarch.demo',password:'MonarchDemo!2026'},headers:{Origin:APP}});
await page.goto(APP); await page.evaluate(({bid})=>{localStorage.setItem('monarch.businessId',bid);localStorage.setItem('monarch_theme','light');},{bid:BID});
await page.goto(`${APP}/app/expenses`, {waitUntil:'networkidle'}); await page.waitForTimeout(900);
const info = await page.evaluate(() => {
  const out = {};
  const leaf = (t) => [...document.querySelectorAll('div,span,p,h2,h3,dt,dd')].filter(e => e.childElementCount===0 && e.textContent.trim()===t);
  const box = (el) => { const r = el.getBoundingClientRect(); return {x:+r.x.toFixed(1), y:+(r.y+scrollY).toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1)}; };
  const unusual = leaf('Unusual charges')[0];
  if (unusual) { let el=unusual; for(let i=0;i<5 && el;i++){ el=el.parentElement; if (el && el.getBoundingClientRect().width>180) { out.unusualCell=box(el); break; } } }
  return out;
});
console.log('TOP', JSON.stringify(info));
await page.evaluate(()=>scrollTo(0,520)); await page.waitForTimeout(500);
const info2 = await page.evaluate(() => {
  const out = {cards:[], panels:[]};
  const box = (el) => { const r = el.getBoundingClientRect(); return {x:+r.x.toFixed(1), y:+r.y.toFixed(1), pageY:+(r.y+scrollY).toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1)}; };
  const els = [...document.querySelectorAll('*')].filter(e => e.childElementCount===0 && e.textContent.trim()==='Unusually high expense: Client event catering');
  for (const el of els) {
    let node = el;
    let found = null;
    for (let i=0;i<7 && node;i++) { node = node.parentElement; if (node) { const r=node.getBoundingClientRect(); if (r.width>450 && r.width<560) { found=node; break; } } }
    out.cards.push({leaf:box(el), card:found?box(found):null, cls:found?found.className:null});
  }
  const heading = [...document.querySelectorAll('*')].filter(e=>e.childElementCount===0 && e.textContent.trim()==='Patterns to review')[0];
  let pnode=heading; for(let i=0;i<6&&pnode;i++){pnode=pnode.parentElement; if(pnode){const r=pnode.getBoundingClientRect(); if(r.width>480 && r.width<560){out.panel=box(pnode);break;}}}
  const rows=[...document.querySelectorAll('table.data-table tbody tr')].filter(e=>e.textContent.includes('Client event catering')).map(box);
  out.rows=rows;
  return out;
});
console.log('MID', JSON.stringify(info2));
await browser.close();
