import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import path from 'path';

const html = process.argv[2];
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({
  args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  executablePath: exe, headless: 'shell',
  defaultViewport: { width: 1080, height: 1920 },
});
const page = await browser.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.goto('file://' + path.resolve(html), { timeout: 180000 });
await page.evaluate('window.ready');
const info = await page.evaluate(() => ({
  hasRenderAt: typeof window.renderAt === 'function',
  audioEls: document.querySelectorAll('audio,video').length,
  audioCtx: typeof window.AudioContext !== 'undefined' && window.__audioUsed === true,
  voGlobals: Object.keys(window).filter(k => /^VO_|audio|Audio/i.test(k)),
  canvases: [...document.querySelectorAll('canvas')].map(c => c.id + ':' + c.width + 'x' + c.height),
  buttons: [...document.querySelectorAll('button')].map(b => b.textContent.trim()),
  duration: window.__dbg ? undefined : undefined,
}));
console.log('INFO', JSON.stringify(info));
const t0 = Date.now();
await page.click('#play').catch(e => console.log('noclick', String(e).slice(0, 120)));
await new Promise(r => setTimeout(r, 3000));
const st = await page.evaluate(() => ({ now: document.getElementById('time') ? document.getElementById('time').textContent : null, seek: document.getElementById('seek') ? document.getElementById('seek').value : null }));
console.log('PLAYER', JSON.stringify(st), 'after', ((Date.now() - t0) / 1000).toFixed(1) + 's');
for (const e of errs.slice(0, 8)) console.log('ERR', e);
await browser.close();
