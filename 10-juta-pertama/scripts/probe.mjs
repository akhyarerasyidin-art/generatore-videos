import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import fs from 'fs';
import path from 'path';

/* node scripts/probe.mjs <html> <out> <scale> <t> "<x,y,z,tx,ty,tz,fov>" ... */
const [html, out, scale, t, ...cams] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  executablePath: exe, headless: 'shell',
  defaultViewport: { width: 1080, height: 1920 },
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 400)));
await page.goto('file://' + path.resolve(html) + `?render=1&scale=${scale}&msaa=2&t=${t}`, { timeout: 180000 });
await page.evaluate('window.ready');
let i = 0;
for (const cam of cams) {
  i++;
  const data = await page.evaluate((spec, tt) => {
    window.setProbe(null);
    if (spec.startsWith('js:')) { eval(spec.slice(3)); } else { window.setProbe(spec.split(',').map(Number)); }
    renderAt(parseFloat(tt));
    return document.getElementById('c').toDataURL('image/jpeg', 0.92);
  }, cam, t);
  const f = path.join(out, `p${i}.jpg`);
  fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote', f, cam);
}
for (const e of errs.slice(0, 5)) console.log('ERR', e);
await browser.close();
