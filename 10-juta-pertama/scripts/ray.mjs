import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import path from 'path';

const [html, t, coords] = process.argv.slice(2);
const pairs = coords.split(';').map(s => s.split(',').map(Number));
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  executablePath: exe, headless: 'shell',
  defaultViewport: { width: 1080, height: 1920 },
});
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 300)));
await page.goto('file://' + path.resolve(html) + `?render=1&scale=0.4&msaa=2&t=${t}`, { timeout: 180000 });
await page.evaluate('window.ready');
const out = await page.evaluate((tt, ps) => {
  renderAt(parseFloat(tt));
  return ps.map(p => {
    const r = window.__ray(p[0], p[1]);
    return { p, r: JSON.parse(JSON.stringify(r, (k, v) => (typeof v === 'number' ? +v.toFixed(5) : v))) };
  });
}, t, pairs);
for (const o of out) console.log(JSON.stringify(o));
await browser.close();
