import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'fs';
import path from 'path';

const [html, out, scale, ...times] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  executablePath: exe, headless: 'shell',
  defaultViewport: { width: 1080, height: 1920 },
});
const page = await browser.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 600)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 600)));
const url = 'file://' + path.resolve(html) + `?render=1&scale=${scale}&msaa=2`;
await page.goto(url, { timeout: 180000 });
await page.evaluate('window.ready');
for (const t of times) {
  const t0 = Date.now();
  const data = await page.evaluate((tt) => { renderAt(parseFloat(tt)); return document.getElementById('c').toDataURL('image/jpeg', 0.92); }, t);
  fs.writeFileSync(path.join(out, `${String(t).padStart(5, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
  console.log(t, ((Date.now() - t0) / 1000).toFixed(1) + 's', 'ok');
}
for (const e of errs.slice(0, 10)) console.log('ERR', e);
await browser.close();
