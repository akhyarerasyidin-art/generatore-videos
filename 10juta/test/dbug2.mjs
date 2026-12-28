import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { resolve } from 'path';
process.env.LD_LIBRARY_PATH = '/tmp/al2023/lib:/tmp';
const exe = await chromium.executablePath();
const browser = await puppeteer.launch({ executablePath: exe, args: [...chromium.args, '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], headless: 'shell' });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.setViewport({ width: 540, height: 960 });
await page.goto('file://' + resolve('10 Juta Pertama dari HP.html') + '?render=1&scale=0.4&msaa=0', { waitUntil: 'load', timeout: 120000 });
await page.evaluate(() => window.ready);
const info = await page.evaluate(() => {
  const { camera, world } = window.__dbg;
  const out = {};
  const ndc = (x, y, z) => { const v = camera.position.clone().set(x, y, z).project(camera); return [+v.x.toFixed(2), +v.y.toFixed(2)]; };
  for (const t of [2, 6, 10, 13, 17, 20, 24, 28, 33, 38, 41, 46, 50, 54, 58, 60, 65, 69]) {
    window.renderAt(t);
    const pts = { phone: [0,0.012,0], clock: [-0.009,0.03,-0.135], cal: [0.117,0.03,-0.099], pack: [-0.126,0.03,-0.027], shopB: [0.261,0.05,0.036], shopA: [0.189,0.05,-0.081], shopC: [0.18,0.05,0.144], editing: [-0.234,0.05,-0.126], rack1: [-0.203,0.05,0.126], rack2: [-0.126,0.05,0.198], tray: [0.081,0.02,0.234] };
    const proj = {}; for (const k in pts) proj[k] = ndc(...pts[k]);
    out['t' + t] = { cam: camera.position.toArray().map(n => +n.toFixed(2)), fov: +camera.fov.toFixed(1), proj,
      bld: (world.buildings || []).map(b => ({ k: b.key, vis: b.g.visible, sy: +b.g.scale.y.toFixed(2), pos: b.g.position.toArray().map(n => +n.toFixed(2)) })),
      danger: world.U ? null : null, red: +world.redLight.intensity.toFixed(2) };
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
