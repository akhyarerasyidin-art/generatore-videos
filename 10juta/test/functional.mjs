import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { resolve } from 'path';
process.env.LD_LIBRARY_PATH = '/tmp/al2023/lib:/tmp';
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({ executablePath: exe, headless: 'shell',
  args: [...chromium.args, '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });

// --- 1. UI & determinisme ---
const p1 = await browser.newPage();
const errs = [];
p1.on('pageerror', e => errs.push(e.message));
p1.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p1.setViewport({ width: 540, height: 960 });
await p1.goto('file://' + resolve('10 Juta Pertama dari HP.html') + '?scale=0.3&msaa=0', { waitUntil: 'load', timeout: 180000 });
await p1.evaluate(() => window.ready);
const info = await p1.evaluate(async () => {
  const c = document.getElementById('c');
  const uis = ['c', 'play', 'seek', 'export', 'status', 'time'].map(id => [id, !!document.getElementById(id)]);
  const hash = () => { const d = c.toDataURL('image/png'); let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d.charCodeAt(i)) | 0; return h; };
  window.renderAt(33); const h1 = hash();
  window.renderAt(8); const h2 = hash();
  window.renderAt(69); const h3 = hash();
  window.renderAt(33); const h4 = hash();
  window.renderAt(8); const h5 = hash();
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  return {
    canvas: [c.width, c.height], duration: window.DURATION, uis,
    audioTags: document.querySelectorAll('audio,video').length,
    workers: document.querySelectorAll('script[src]').length,
    ctxOK: !!gl,
    deterministic: h1 === h4 && h2 === h5, h33: h1, h8: h2, h69: h3,
    webcodecs: 'VideoEncoder' in window,
    seekRange: [document.getElementById('seek').min, document.getElementById('seek').max],
  };
});
console.log('INFO', JSON.stringify(info, null, 1));
console.log('ERRORS', errs.length ? errs : 'none');

// --- 2. jalur ekspor (potongan pendek) ---
const p2 = await browser.newPage();
const e2 = [];
p2.on('pageerror', e => e2.push(e.message));
await p2.setViewport({ width: 540, height: 960 });
await p2.goto('file://' + resolve('10 Juta Pertama dari HP.html') + '?scale=0.2&limit=0.4', { waitUntil: 'load', timeout: 180000 });
await p2.evaluate(() => window.ready);
await p2.click('#export');
await p2.waitForFunction(() => /Selesai|gagal|tidak mendukung|tidak tersedia/.test(document.getElementById('status').textContent), { timeout: 180000 });
console.log('EXPORT', await p2.evaluate(() => document.getElementById('status').textContent));
console.log('EXPORT_ERRORS', e2.length ? e2 : 'none');
await browser.close();
