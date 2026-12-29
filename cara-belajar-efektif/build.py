#!/usr/bin/env python3
"""Bundle proyek ini menjadi SATU file HTML mandiri (pola repo Lapindo, versi bisu).

Penggunaan: python3 build.py <proyek> "<Judul tab browser>"
Ukuran video di dalam <canvas> tidak pernah memuat teks/suara apa pun;
tombol-tombol di bawah kanvas hanyalah UI ekspor (tidak masuk ke MP4).

Menulis <proyek>/<Judul>.html — buka di Chrome/Edge, tekan Putar untuk menonton,
atau Ekspor MP4 untuk menghasilkan video bisu 1080x1920.
"""
import pathlib, subprocess, sys

proj = pathlib.Path(sys.argv[1]).resolve()
title = sys.argv[2] if len(sys.argv) > 2 else "5 Cara Belajar Efektif - Visual"

subprocess.run(['npx', 'esbuild', 'src/main.js', '--bundle', '--minify', '--format=iife',
                '--outfile=dist/app.js', '--log-level=warning'], check=True, cwd=proj)
js = (proj / 'dist/app.js').read_text().replace('</script', '<\\/script')

html = f"""<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<style>
*{{margin:0;padding:0;box-sizing:border-box}}
body{{background:#0b0e12;color:#e8e2d2;font:500 14px system-ui,-apple-system,'Segoe UI',sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:10px}}
canvas{{display:block;width:min(96vw,calc((100vh - 140px)*.5625));aspect-ratio:9/16;background:#000;border-radius:14px;box-shadow:0 20px 80px #000}}
#ui{{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;max-width:640px}}
button{{background:#1d2733;color:#e8e2d2;border:1px solid #3c4c5e;border-radius:999px;padding:8px 16px;cursor:pointer;font:600 13px system-ui,sans-serif}}
button:disabled{{opacity:.5}} #export{{background:#f0b45a;color:#1a1209;border-color:#f0b45a}}
#seek{{width:min(90vw,520px);accent-color:#f0b45a}} #status{{width:100%;text-align:center;color:#9db0bf;font-size:12px}}
#result{{display:none;flex-direction:column;align-items:center;gap:10px}}
#outv{{width:min(78vw,300px);border-radius:12px;box-shadow:0 10px 40px #000;background:#000}}
#outa{{background:#f0b45a;color:#1a1209;border-radius:999px;padding:10px 22px;font:700 14px system-ui,sans-serif;text-decoration:none}}
body.render{{padding:0;background:#000;display:block}} body.render #ui{{display:none}} body.render canvas{{width:1080px;height:1920px;border-radius:0}}
</style></head><body>
<canvas id="c" width="1080" height="1920"></canvas>
<div id="ui">
<input id="seek" type="range" min="0" step="0.033" value="0" aria-label="Posisi waktu">
<button id="play">Putar</button>
<button id="export">Ekspor MP4 1080x1920 (tanpa suara)</button><span id="time"></span>
<div id="status">Video visual saja (tanpa suara/teks di dalam frame). Ekspor menghasilkan MP4 bisu siap narasi manual.</div>
<div id="result"><video id="outv" controls playsinline></video><a id="outa" href="#">Unduh MP4</a></div>
</div>
<script>{js}</script>
</body></html>"""
out = proj / f'{title}.html'
out.write_text(html)
print(out, len(html) // 1024, 'KB')
