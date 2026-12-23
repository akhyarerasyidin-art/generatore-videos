#!/usr/bin/env node
/* Server-side render. Usage: node render2.js <html> <audio.mp3> <vo_offset> <cut1> ... <end>  (env MSAA=2) */
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

const FPS = 30;
const ENC = ['-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast',
  '-crf', '20', '-maxrate', '9M', '-bufsize', '18M', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-colorspace', 'bt709', '-color_range', 'tv', '-g', '60'];

function run(cmd, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd[0], cmd.slice(1), { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let o = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d);
    p.on('close', c => c === 0 ? res(o) : rej(new Error(`${cmd.join(' ')} -> ${c}\n${o}`)));
  });
}

(async () => {
  const [html, audio, offset, ...cutS] = process.argv.slice(2);
  const cuts = cutS.map(Number);
  const msaa = process.env.MSAA || '2';
  fs.mkdirSync('seg', { recursive: true });
  const args = Array.from(new Set(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage']));
  const browser = await chromium.launch({ executablePath: '/tmp/chromium', args, env: { ...process.env, LD_LIBRARY_PATH: '/tmp/al2023libs/lib' } });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto('file://' + path.resolve(html) + `?render=1&msaa=${msaa}`, { timeout: 180000 });
  await page.evaluate(() => window.ready);
  for (let k = 0; k < cuts.length - 1; k++) {
    const out = `seg/${String(k).padStart(2, '0')}.mp4`;
    if (fs.existsSync(out)) { console.log(`segment ${k}: dilewati (sudah ada)`); continue; }
    const a = Math.round(cuts[k] * FPS), z = Math.round(cuts[k + 1] * FPS);
    const t0 = Date.now();
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg',
      '-i', '-', ...ENC, `seg/${String(k).padStart(2, '0')}.tmp.mp4`], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    ff.stderr.on('data', d => err += d);
    const done = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error('ffmpeg: ' + err))));
    for (let i = a; i < z; i++) {
      const u = await page.evaluate(tt => { renderAt(tt); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, i / FPS);
      ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'));
      if ((i - a) % 60 === 0) console.log(`  seg ${k}: frame ${i - a}/${z - a} (${((Date.now() - t0) / 1000).toFixed(0)}s)`, flush = true);
    }
    ff.stdin.end();
    await done;
    fs.renameSync(`seg/${String(k).padStart(2, '0')}.tmp.mp4`, out);
    console.log(`segment ${k}: ${z - a} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await browser.close();
  fs.writeFileSync('seg/list.txt', cuts.slice(0, -1).map((_, k) => `file '${String(k).padStart(2, '0')}.mp4'\n`).join(''));
  await run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'seg/list.txt', '-c', 'copy', 'seg/video.mp4']);
  const ms = Math.round(parseFloat(offset) * 1000);
  await run(['ffmpeg', '-y', '-loglevel', 'error', '-i', 'seg/video.mp4', '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-af', `adelay=${ms}|${ms},loudnorm=I=-14:TP=-1.5:LRA=11,apad`, '-shortest', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', 'final.mp4']);
  console.log('final.mp4');
})().catch(e => { console.error('FAIL', e.message || e); process.exit(1); });
