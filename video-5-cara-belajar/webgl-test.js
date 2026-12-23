const { chromium: pw } = require('playwright-core');
const spart = require('@sparticuz/chromium').default;
(async () => {
  const exe = await spart.executablePath();
  console.log('exe:', exe);
  const args = Array.from(new Set((spart.args || []).concat([
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'
  ])));
  const browser = await pw.launch({ executablePath: exe, headless: true, args });
  const page = await browser.newPage();
  const res = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const gl = c.getContext('webgl2');
    if (!gl) return 'NO WEBGL2';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return 'WEBGL2 OK: ' + (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown');
  });
  console.log(res);
  console.log('VideoEncoder:', await page.evaluate(() => 'VideoEncoder' in window));
  await browser.close();
  console.log('DONE');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
