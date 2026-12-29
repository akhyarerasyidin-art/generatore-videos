// Render MP4 di server (headless) memakai ekspor halaman itu sendiri.
// Pakai: node scripts/render-mp4.mjs <scale> <limitDetik|full> <fileOutput.mp4>
// Contoh: LD_LIBRARY_PATH=/tmp/stublibs node scripts/render-mp4.mjs 0.5 full download/video-540.mp4
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const scale = process.argv[2] || '0.5';
const limit = process.argv[3] || 'full';
const out = path.resolve(process.argv[4] || 'download/video.mp4');
fs.mkdirSync(path.dirname(out), { recursive: true });
const html = path.resolve('5 Cara Belajar Efektif - Visual.html');
const exec = await chromium.executablePath();
const browser = await puppeteer.launch({ executablePath: exec,
  args: [...chromium.args, '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 1200 });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 400)));
const client = await page.createCDPSession();
await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: path.dirname(out) });
const q = `?scale=${scale}&msaa=0&bitrate=${process.env.BITRATE || 6}` + (limit === 'full' ? '' : `&limit=${limit}`);
await page.goto('file://' + html + q, { timeout: 180000, waitUntil: 'load' });
await page.evaluate('window.ready');
const t0 = Date.now();
await page.click('#export');
let lastStatus = '', doneFile = '';
while (Date.now() - t0 < 6 * 3600 * 1000) {
  await new Promise(r => setTimeout(r, 4000));
  const status = await page.evaluate(() => document.getElementById('status')?.textContent || '').catch(() => '');
  if (status !== lastStatus) { console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", status); lastStatus = status; }
  const files = fs.readdirSync(path.dirname(out)).filter(f => f.endsWith('.mp4') && !f.endsWith('.crdownload'));
  if (files.length) { doneFile = files[0]; break; }
  if (status.includes('gagal')) { console.log('FAILED:', status); break; }
}
console.log('DONE', doneFile, ((Date.now() - t0) / 1000).toFixed(0) + 's');
errs.slice(0, 5).forEach(e => console.log('ERR', e));
await browser.close();
