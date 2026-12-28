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
  const { camera, scene } = window.__dbg;
  const out = {};
  const proj = (x, y, z) => { const v = camera.position.clone().set(x, y, z).project(camera); return [v.x.toFixed(2), v.y.toFixed(2), v.z.toFixed(2)]; };
  for (const t of [5, 10, 24]) {
    window.renderAt(t);
    out['t' + t] = {
      camPos: camera.position.toArray().map(n => +n.toFixed(2)),
      phoneNDC: proj(0, 0.012, 0),
      clockNDC: proj(-0.02, 0.03, -0.30),
      editNDC: proj(-0.52, 0.05, -0.28),
      nbNDC: proj(0.58, 0.01, 0.02),
      lampNDC: proj(-0.62, 0.2, -0.40),
      winNDC: proj(-0.15, 0.95, -2.38),
    };
  }
  let meshes = 0; scene.traverse(o => { if (o.isMesh) meshes++; });
  out.meshes = meshes;
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
