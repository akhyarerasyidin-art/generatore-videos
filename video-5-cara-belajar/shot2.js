#!/usr/bin/env node
/* Cek komposisi per momen. Usage: node shot2.js <html> <out_dir> <scale> <t1> <t2> ... */
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');

(async () => {
  const [html, out, scale, ...times] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const args = Array.from(new Set(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage']));
  const browser = await chromium.launch({ executablePath: '/tmp/chromium', args, env: { ...process.env, LD_LIBRARY_PATH: '/tmp/al2023libs/lib' } });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('GPU stall')) errs.push(m.text().slice(0, 900)); });
  page.on('pageerror', e => errs.push(String(e)));
  await page.goto('file://' + path.resolve(html) + `?render=1&scale=${scale}&msaa=2`, { timeout: 180000 });
  await page.evaluate(() => window.ready);
  for (const t of times) {
    const t0 = Date.now();
    const url = await page.evaluate(tt => { renderAt(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.9); }, +t);
    const name = (+t).toFixed(1).padStart(5, '0') + '.jpg';
    fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log(t, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  errs.slice(0, 8).forEach(e => console.log('ERR', e));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
