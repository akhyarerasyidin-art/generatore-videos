/* Render stills dari HTML final memakai Chromium headless (SwiftShader).
   Pakai: node test/shot.mjs "<Title>.html" <out_dir> <scale> <t1> <t2> ...
   Contoh: node test/shot.mjs "10 Juta Pertama dari HP.html" test/r1 0.4 2 5 10 16 24 32 40 48 56 64 69 */
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';

process.env.LD_LIBRARY_PATH = '/tmp/al2023/lib:/tmp';
const [file, outDir, scale, ...times] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const url = 'file://' + resolve(file) + `?render=1&scale=${scale}&msaa=0`;

const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  executablePath: exe,
  args: [...chromium.args, '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  headless: 'shell',
});
const page = await browser.newPage();
page.on('console', m => console.log('PAGE:', m.text()));
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.setViewport({ width: 540, height: 960 });
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => window.ready);
console.log('ready. rendering', times.length, 'frames at scale', scale);
for (const t of times) {
  const t0 = Date.now();
  await page.evaluate(tt => window.renderAt(tt), +t);
  const el = await page.$('#c');
  const shot = await el.screenshot({ path: `${outDir}/t${String(t).padStart(5, '0')}.png` });
  console.log(`t=${t}s -> ${shot.length} bytes in ${Date.now() - t0}ms`);
}
await browser.close();
console.log('done');
