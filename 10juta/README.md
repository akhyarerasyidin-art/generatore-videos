# 10 Juta Pertama dari HP

Dokumenter animasi 3D vertikal (9:16, 1080×1920, 30 fps, ±70 detik) yang **sepenuhnya visual-only** — tanpa voice-over, musik, maupun efek suara. Seluruh informasi disampaikan lewat visual 3D, gerak kamera, pencahayaan, dan teks yang tertanam di dalam render.

Satu dunia, satu lokasi: **meja kayu di kamar pada malam hari**, dengan smartphone sebagai pusat pertumbuhan kota usaha mini.

## Berkas hasil

`10 Juta Pertama dari HP.html` — satu file mandiri (350-an KB JS + font Fraunces/Inter ter-embed, tanpa aset eksternal).

Buka di Chrome/Edge terbaru, lalu:

- **Putar** — memutar timeline 70 detik.
- **Slider** — scrubbing timeline; setiap posisi dirender ulang secara deterministik.
- **Ekspor MP4** — merender 1080×1920 @30 fps lewat WebCodecs (`VideoEncoder`) + `mp4-muxer`, lalu mengunduh `10 Juta Pertama dari HP 1080x1920.mp4`. Berkas MP4 tidak memiliki track audio.

Parameter URL yang berguna:

| Parameter | Arti |
|---|---|
| `?t=33` | langsung render pada detik tersebut |
| `?scale=0.4` | render lebih kecil (uji cepat) |
| `?msaa=0` | matikan MSAA |
| `?limit=2` | batasi durasi ekspor (detik) |
| `?render=1` | mode render (UI disembunyikan) |

## Adegan

| Waktu | Adegan | Visual utama |
|---|---|---|
| 00:00–00:07 | Pembukaan | kamar gelap, HP menyala, `Rp10.000.000` di layar |
| 00:07–00:14 | Tiga modal | laptop mini, jam `02:00`, kalender tumbuh dari layar |
| 00:14–00:29 | 01 — Jual jasa | studio editing/desain/admin, kotak pesanan menumpuk, hitungan omzet |
| 00:29–00:44 | 02 — Affiliate | tiga toko, produk terbang ke pelanggan, koin ke nampan komisi |
| 00:44–00:53 | 03 — Produk digital | dokumen keluar dari layar, tersusun di rak, hitungan 200 × Rp50.000 |
| 00:53–01:01 | Peringatan | lampu merah, retakan, tanda peringatan pada salah satu toko |
| 01:01–01:10 | Penutup | crane-up + dolly-out, kota utuh, "Visualisasi ilustratif" |

## Struktur

```
src/script.js    DURATION, rentang adegan, BEAT (satu sumber waktu untuk semua animasi)
src/shared.js    util (clamp/lerp/smooth/ease/rng), uniform global U, GLSL noise
src/world.js     dunia: kamar, meja, HP, kota mini, instancing, update(t) deterministik
src/fx.js        layar menyala, light shaft lampu, debu
src/overlay.js   sistem teks (judul, chip, label 3D, hitungan, aturan timeline)
src/main.js      renderer, kamera/SHOTS, MOOD, post-processing, renderAt(t), pemutar, ekspor
scripts/build.py bundler (esbuild + font base64) → satu HTML
test/            alat uji headless (Puppeteer + @sparticuz/chromium)
```

### Prinsip determinisme

`renderAt(t)` menurunkan **seluruh** keadaan dari `t`: kurva kamera, mood, dan `world.update(t)` (pertumbuhan bangunan, kotak, koin, dokumen). Tidak ada akumulasi `deltaTime`, tidak ada `Math.random()` saat render (random hanya di `rng(seed)` saat build). Hasilnya: frame pada detik yang sama selalu identik — diuji di `test/functional.mjs`.

### Teknik visual

- **Procedural instancing** — kotak pesanan, jendela bangunan, koin, dokumen, kepala lampu jalan (`THREE.InstancedMesh`, variasi posisi/rotasi/skala/warna).
- **PBR** — kayu meja (tekstur kanvas + roughness), bodi HP metalik + kaca, beton/kaca/logam pada bangunan, koin metalik, kertas.
- **Planar reflection** — `Reflector` di bawah lapisan kayu meja (opasitas dijaga agar refleksi halus).
- **Emissive bloom** — layar HP, jendela, lampu jalan, elemen kota (5-mip bloom bertingkat).
- **Volumetric light** — kerucut cahaya lampu meja + 420 partikel debu aditif.
- **Color grading** — biru malam → netral hangat → merah peringatan → emas penutup (MOOD lerp), ACES, split-tone, S-curve, vignette, grain, DOF, cut-fade.

## Build & uji

```bash
npm install
python3 scripts/build.py . "10 Juta Pertama dari HP"   # → 10 Juta Pertama dari HP.html

# frame uji (butuh Chromium; lihat test/shot.mjs)
LD_LIBRARY_PATH=/tmp/al2023/lib:/tmp node test/shot.mjs "10 Juta Pertama dari HP.html" test/final 0.45 4 17 33 47 58 69

# uji UI, determinisme, dan jalur ekspor
LD_LIBRARY_PATH=/tmp/al2023/lib:/tmp node test/functional.mjs
```

## Catatan keterbatasan

- Ekspor memakai WebCodecs, jadi butuh Chrome/Edge desktop terbaru (di Safari/Firefox tombol ekspor akan memberi tahu bahwa browser tidak didukung).
- Seluruh material dibuat secara prosedural (tanpa tekstur foto), sehingga hasilnya bergaya *stylized diorama* yang konsisten — bukan fotorealisme berbasis scan/fotogrametri.
- Angka omzet yang ditampilkan adalah **contoh perhitungan**, bukan jaminan penghasilan; teks ini muncul di dalam video.
