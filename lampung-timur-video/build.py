from pathlib import Path
import base64, subprocess

root = Path(__file__).parent
subprocess.run(['npx', 'esbuild', 'src/main.js', '--bundle', '--minify', '--format=iife', '--outfile=dist/app.js', '--log-level=warning'], cwd=root, check=True)
js = (root / 'dist/app.js').read_text().replace('</script', '<\\/script')
audio = base64.b64encode(Path('../output/narasi-lampung-timur.mp3').read_bytes()).decode()
out = Path('../output/Dokumenter-Sejarah-Lampung-Timur.html')
out.parent.mkdir(parents=True, exist_ok=True)
page = f'''<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#122325"><title>Lampung Timur — Dokumenter Sejarah 3D</title>
<style>
:root{{color-scheme:dark;--emas:#edc77e;--tinta:#f5eddd;--latar:#101b1b}}*{{box-sizing:border-box}}body{{margin:0;background:radial-gradient(ellipse at 50% 0%,#263839,#101817 55%,#0b1111);color:var(--tinta);font:15px/1.55 Arial,sans-serif;min-height:100vh;display:flex;align-items:center;flex-direction:column;padding:24px 16px 36px}}h1{{font:600 clamp(22px,4vw,36px)/1.15 Georgia,serif;margin:0 0 8px}}.kicker{{color:var(--emas);letter-spacing:.19em;text-transform:uppercase;font-weight:700;font-size:11px;margin:0 0 12px}}.lede{{color:#c7c8bd;margin:0 0 17px}}.frame{{width:min(94vw,calc((100vh - 250px)*.5625),500px);aspect-ratio:9/16;position:relative;background:#172c30;border-radius:18px;overflow:hidden;box-shadow:0 28px 90px #0009;border:1px solid #ffffff1c}}canvas{{position:absolute;inset:0;width:100%;height:100%;display:block}}#scene{{z-index:0}}#grafis{{z-index:1;pointer-events:none}}.controls{{width:min(94vw,500px);display:grid;grid-template-columns:1fr auto auto;gap:9px;align-items:center;margin-top:15px}}button{{background:#263332;border:1px solid #51605a;color:var(--tinta);border-radius:999px;padding:11px 16px;font-weight:700;cursor:pointer}}button:hover{{border-color:var(--emas)}}button.primary{{background:var(--emas);border-color:var(--emas);color:#1a211d}}button:disabled{{opacity:.55;cursor:wait}}.slider{{grid-column:1/-1;width:100%;accent-color:var(--emas)}}.time{{font-size:12px;color:#c5c9bf;text-align:right;white-space:nowrap}}#state{{grid-column:1/-1;color:#c6c5b9;font-size:12px;min-height:18px}}.notes{{width:min(94vw,500px);color:#c4c9bf;font-size:13px;margin-top:22px}}.notes h2{{font-size:14px;color:var(--emas);margin:0 0 6px}}.notes p{{margin:5px 0}}a{{color:#e8c87f}}.notice{{color:#e6d7b7}}@media(max-height:720px){{body{{padding-top:10px}}.frame{{width:min(88vw,calc((100vh - 180px)*.5625),400px)}}}}
</style></head><body>
<header><p class="kicker">Film pendek · visualisasi tiga dimensi</p><h1>Lampung Timur</h1><p class="lede">Sejarah, alam, dan kehidupan · narasi bahasa Indonesia</p></header>
<div class="frame"><canvas id="scene" width="1080" height="1920"></canvas><canvas id="grafis" width="1080" height="1920"></canvas></div>
<div class="controls"><input class="slider" id="seek" aria-label="Posisi video" type="range" min="0" max="60" step="0.1" value="0"><button id="play">Putar</button><button id="export" class="primary">Simpan video MP4</button><span class="time"><span id="now">0.0</span> / <span id="total">60.0</span> detik</span><span></span><div id="state">Memuat film dan narasi…</div></div>
<section class="notes"><h2>Catatan sejarah</h2><p>Landasan pembentukan kabupaten dan ibu kota Sukadana: <a href="https://peraturan.bpk.go.id/Details/45384/uu-no-12-tahun-1999" target="_blank" rel="noreferrer">Undang-Undang Republik Indonesia Nomor 12 Tahun 1999</a>.</p><p>Informasi kawasan konservasi: <a href="https://ksdae.menlhk.go.id/" target="_blank" rel="noreferrer">Direktorat Jenderal KSDAE, Kementerian Lingkungan Hidup dan Kehutanan</a>.</p><p class="notice">Diorama ini bersifat ilustratif; tata ruang, bangunan, dan pergerakan satwa bukan rekonstruksi historis atau peta berskala.</p><p>Gunakan tombol “Simpan video MP4” pada Chrome atau Edge versi terbaru di komputer. Proses ekspor membuat video potret 1080 × 1920 piksel beserta narasi.</p></section>
<script>window.__AUDIO_DATA__='{audio}';</script><script>{js}</script><script>window.__loadVO(window.__AUDIO_DATA__).catch(()=>document.getElementById('state').textContent='Narasi tidak dapat dimuat.');</script>
</body></html>'''
out.write_text(page)
print(f'{out}: {len(page)//1024} KiB')
