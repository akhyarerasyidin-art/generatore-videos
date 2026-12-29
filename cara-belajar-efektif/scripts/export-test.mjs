import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const html = path.resolve('5 Cara Belajar Efektif - Visual.html');
const outDir = path.resolve('frames/export-test'); fs.mkdirSync(outDir,{recursive:true});
const exec = await chromium.executablePath();
const browser = await puppeteer.launch({ executablePath: exec,
  args: [...chromium.args, '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  headless: true });
const page = await browser.newPage();
await page.setViewport({width:900, height:1200});
const errs=[];
page.on('pageerror', e=>errs.push(String(e).slice(0,400)));
page.on('console', m=>{ if(m.type()==='error') errs.push(m.text().slice(0,400)); });
const client = await page.createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior:'allow', downloadPath: outDir });
await page.goto('file://'+html+'?scale=0.25&limit=3&msaa=0', {timeout:180000, waitUntil:'load'});
await page.evaluate('window.ready');
const enc = await page.evaluate(async () => {
  if (!('VideoEncoder' in window)) return 'no VideoEncoder';
  const c = {codec:'avc1.64002a', width:270, height:480, bitrate:2e6, framerate:30};
  const s = await VideoEncoder.isConfigSupported(c).catch(e=>'err:'+e.message);
  return JSON.stringify(s);
});
console.log('encoder:', enc);
await page.click('#export');
const t0 = Date.now();
let done = '';
while (Date.now()-t0 < 240000) {
  const st = fs.readdirSync(outDir).find(f=>f.endsWith('.mp4') && !f.endsWith('.crdownload'));
  const status = await page.evaluate(()=>document.getElementById('status')?.textContent||'');
  if (st) { done = st; break; }
  if (status.includes('gagal') || status.includes('Selesai')) { done = 'status:'+status; break; }
  await new Promise(r=>setTimeout(r,3000));
}
console.log('result:', done, 'elapsed', ((Date.now()-t0)/1000).toFixed(0)+'s');
console.log('status:', await page.evaluate(()=>document.getElementById('status')?.textContent||''));
console.log('files:', fs.readdirSync(outDir));
errs.slice(0,5).forEach(e=>console.log('ERR',e));
await browser.close();
