#!/usr/bin/env python3
"""Bundle src/main.js into ONE self-contained HTML (fonts embedded, no audio at all).

Usage: python3 scripts/build.py
Writes ../10-juta-pertama.html  (also copies to the repo root as 10-juta-pertama.html)
"""
import base64, pathlib, subprocess

proj = pathlib.Path(__file__).resolve().parent.parent
title = "10 Juta Pertama dari HP"

subprocess.run(['npx', 'esbuild', 'src/main.js', '--bundle', '--minify', '--format=iife',
                '--outfile=dist/app.js', '--log-level=warning'], check=True, cwd=proj)
js = (proj / 'dist/app.js').read_text().replace('</script', '<\\/script')

faces = ''
for fam, pkg, weights in [('Fraunces', 'fraunces', [300, 500, 600]), ('Inter', 'inter', [500, 600, 700])]:
    for w in weights:
        f = proj / f'node_modules/@fontsource/{pkg}/files/{pkg}-latin-{w}-normal.woff2'
        faces += (f"@font-face{{font-family:'{fam}';font-weight:{w};font-style:normal;font-display:block;"
                  f"src:url(data:font/woff2;base64,{base64.b64encode(f.read_bytes()).decode()}) format('woff2')}}\n")

html = f"""<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} — Dokumenter Visual 3D 9:16</title>
<style>
{faces}
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{height:100%}}
body{{background:radial-gradient(120% 80% at 50% 0%,#141821 0%,#08090c 55%,#050507 100%);color:#efe7d7;
  font:500 14px/1.4 Inter,system-ui,sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px 14px}}
#stage{{display:flex;align-items:center;justify-content:center}}
canvas{{display:block;width:min(94vw,calc((100vh - 152px)*.5625));aspect-ratio:9/16;background:#000;border-radius:16px;
  box-shadow:0 30px 90px -20px #000, 0 0 0 1px rgba(255,255,255,.06)}}
h1{{font:600 15px/1.2 Inter,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#f0d7a8;opacity:.85;text-align:center}}
#ui{{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;max-width:660px;width:100%}}
button{{background:#1c1a19;color:#efe7d7;border:1px solid #40372c;border-radius:999px;padding:9px 18px;cursor:pointer;
  font:600 13px Inter,sans-serif;letter-spacing:.02em;transition:.15s}}
button:hover{{border-color:#8a6a3c;background:#241f1b}}
button:disabled{{opacity:.45;cursor:default}}
#play{{min-width:104px}}
#export{{background:linear-gradient(#f3c072,#dfa049);color:#1a1209;border-color:#f0b45a}}
#seek{{width:min(88vw,520px);height:22px;accent-color:#f0b45a;cursor:pointer}}
#time{{font:600 12px/1 ui-monospace,monospace;color:#b9ac95;letter-spacing:.04em;min-width:96px;text-align:center}}
#status{{width:100%;text-align:center;color:#a29785;font-size:12px;min-height:16px;letter-spacing:.01em}}
#hint{{color:#6f6658;font-size:11px;letter-spacing:.08em;text-transform:uppercase}}
body.render{{padding:0;background:#000;display:block}}
body.render #ui,body.render #stage h1,body.render #hint{{display:none}}
body.render canvas{{width:1080px;height:1920px;border-radius:0;box-shadow:none}}
body.render #stage{{display:block}}
@media (max-width:520px){{ h1{{font-size:12px}} }}
</style></head><body>
<h1>{title} · Dokumenter Visual 3D</h1>
<div id="stage"><canvas id="c" width="1080" height="1920"></canvas></div>
<div id="ui">
  <button id="play">Putar</button>
  <input id="seek" type="range" min="0" step="0.033" value="0" aria-label="Posisi waktu">
  <span id="time">0.0 / 70 dtk</span>
  <button id="export">Ekspor MP4 1080×1920</button>
  <div id="status">Video tanpa audio. Tekan Putar, geser timeline, atau ekspor MP4.</div>
  <div id="hint">Visualisasi ilustratif · 9:16 · 30 fps · tanpa suara</div>
</div>
<script>{js}</script>
</body></html>"""
out = proj / f'{title}.html'
out.write_text(html)
print(out, len(html) // 1024, 'KB')
