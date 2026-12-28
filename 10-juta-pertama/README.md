# 10 Juta Pertama dari HP — dokumenter visual 3D vertikal

Satu file HTML mandiri (Three.js) berisi film 9:16 **1080×1920, 70 detik, 30 fps**,
100% visual (tanpa audio/VO/musik/SFX). Semua teks dibakar ke dalam frame lewat
overlay canvas yang dikomposit bersama render 3D — bukan subtitle HTML.

## Berkas jadi

```
10 Juta Pertama dari HP.html    (~795 KB, font + JS + shader ter-inline)
```

Buka di Chrome/Edge desktop. Kontrol: **Putar**, **timeline/seek**, **Ekspor MP4 1080×1920**
(WebCodecs + mp4-muxer, tanpa audio).

## Build

```bash
npm install            # three, esbuild, mp4-muxer, @fontsource/*
python3 scripts/build.py
```

`scripts/build.py` menjalankan esbuild (IIFE, minify) lalu menanam JS + 6 berkas woff2
(Fraunces + Inter) ke satu HTML. Tidak ada aset audio apa pun yang disertakan.

## Render frame untuk QA

Butuh Chromium headless (puppeteer-core + @sparticuz/chromium).

```bash
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/shot.mjs "10 Juta Pertama dari HP.html" out 0.4 13 25 41 57 69
LD_LIBRARY_PATH=/tmp/al2023/lib node scripts/probe.mjs "10 Juta Pertama dari HP.html" out 0.4 34 "0.29,0.17,0.30,0.176,0.016,0.004,41"
```

URL parameter: `?render=1&scale=0.4&msaa=2&t=25` (render satu frame) dan
`?nopost=1` (matikan post-processing). Global debug: `window.renderAt(t)`,
`window.__dbg` (scene, camera, city, phone, SHOTS), `window.__ray(nx,ny)`.

## Struktur

| Berkas | Isi |
| --- | --- |
| `src/world.js` | kamar malam, meja kayu, lampu, HP (hero), notebook, pena, gelas, jendela |
| `src/city.js` | kota mini: `InstancedMesh` jendela/kardus/koin/dokumen, interior toko, jalan, pohon, rambu peringatan, retak |
| `src/screen.js` | UI layar HP (7 fase, kanvas 2D) |
| `src/fx.js` | refleksi planar meja, berkas lampu volumetrik, debu, sprite pendar |
| `src/overlay.js` | seluruh teks Indonesia per adegan (canvas 1080×1920) |
| `src/main.js` | `renderAt(t)`, 9 shot kamera, rantai post (bloom, DOF, grade), player, ekspor MP4 |

## Adegan

1. `0–7s` gelap → layar menyala → "10 JUTA PERTAMA / HANYA DARI HP?"
2. `7–14s` tiga properti mekanis tumbuh (laptop mini, jam 2:00, kalender)
3. `14–29s` jual jasa → 100 pesanan × Rp100.000
4. `29–44s` affiliate → koin komisi
5. `44–53s` produk digital → 200 × Rp50.000
6. `53–61s` peringatan (cahaya merah, retak moderat, rambu)
7. `61–70s` crane-up + dolly-out, kota menghangat, "VISUALISASI ILUSTRATIF"

Deterministik: seluruh animasi dihitung dari `t` (`renderAt(t)`), RNG di-seed saat build,
tidak ada `Math.random()` saat render dan tidak ada akumulasi delta.

## Catatan teknis / batasan

- Semua render diuji lewat Chromium SwiftShader (software GL), ~1.5–2.5 s/frame pada
  skala 0.4. Di GPU sungguhan frame jauh lebih cepat, tetapi ekspor MP4 70 detik × 30 fps
  tetap butuh waktu karena setiap frame dirender individual.
- Refleksi meja adalah planar reflection ber-blur (RT half-float) yang ditempel ke material
  meja, bukan ray-traced; kekuatannya sengaja ditahan 0.38–0.54 agar tetap halus.
- Bloom memakai 4 tingkat blur yang di-threshold dari luminans, sehingga hanya layar,
  jendela, lampu mini, dan angka uang yang berpendar.
- Bentuk kota bergaya diorama mini: siluet bangunan disederhanakan (tidak ada interior
  berperabot lengkap) demi menjaga performa 70 detik real-time di satu HTML.
- Teks memakai safe area bawah (y ≥ 1000) dan tidak menutupi HP/kota; setiap adegan
  maksimal dua baris.
