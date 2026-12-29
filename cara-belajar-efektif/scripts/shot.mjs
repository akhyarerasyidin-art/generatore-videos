import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const html = path.resolve(process.argv[2]);
const out = process.argv[3];
const scale = process.argv[4] || '0.4';
const times = process.argv.slice(5).map(Number);
fs.mkdirSync(out, {recursive:true});
const exec = await chromium.executablePath();
const browser = await puppeteer.launch({ executablePath: exec,
  args: [...chromium.args, '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  headless: true });
const page = await browser.newPage();
await page.setViewport({width:1080, height:1920});
const errs=[];
page.on('console', m=>{ if(m.type()==='error' && !m.text().includes('GPU stall')) errs.push(m.text().slice(0,900)); });
page.on('pageerror', e=>errs.push(String(e).slice(0,900)));
await page.goto('file://'+html+`?render=1&scale=${scale}&msaa=2`, {timeout:180000, waitUntil:'load'});
await page.evaluate('window.ready');
for (const t of times) {
  const t0=Date.now();
  const url = await page.evaluate((tt)=>{ renderAt(tt); return document.getElementById('c').toDataURL('image/jpeg',.9); }, t);
  fs.writeFileSync(path.join(out, t.toFixed(1)+'.jpg'), Buffer.from(url.split(',')[1],'base64'));
  console.log(t, ((Date.now()-t0)/1000).toFixed(1)+'s');
}
errs.slice(0,8).forEach(e=>console.log('ERR', e));
await browser.close();
