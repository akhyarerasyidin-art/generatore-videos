# 5 Cara Belajar yang Efektif — Video Visual Sinematik (tanpa suara/teks)

Video visual edukasi vertikal 9:16 (1080x1920, 130 detik, 30 fps) dibangun dengan
pola repo ini (`skills/dokumenter-vertikal-3d/examples/lapindo`): satu dunia 3D
Three.js yang menyatu, `renderAt(t)` deterministik, kamera sinematik selalu
bergerak, pasca-proses DOF/bloom/ACES/grain.

**Di dalam frame video tidak ada suara, narasi, musik, subtitle, judul, teks,
atau watermark apa pun.** Narasi ditambahkan manual oleh pemilik video.

## Adegan (mengikuti breakdown naskah)
1. 0-15s Hook: mahasiswa membaca berulang -> bingung -> zoom ke otak, neuron memudar
2. 15-35s Memahami materi: kamera terjun ke halaman buku -> jaringan konsep 3D terhubung
3. 35-55s Feynman: menjelaskan ke teman, objek abstrak menyederhanakan diri (kompleks -> kubus -> bola -> piramida)
4. 55-75s Pomodoro: jam analog 3D time-lapse (speed ramping), fokus menulis, lalu istirahat meregang
5. 75-95s Active Recall: buku ditutup, berpikir, jaringan memori di otak menyala berurutan
6. 95-115s Spaced Repetition: kalender 3D halaman terbalik, hari menyala berkala, buku berdenyut tiap pengulangan
7. 115-130s Penutup: mahasiswa berdiri & berjalan, pengetahuan terhubung ke tunas/roda gigi/globe/bohlam

## Cara menjalankan / ekspor
Sudah terpasang: `three@0.170.0`, `esbuild`, `mp4-muxer@5`.

    python3 build.py . "5 Cara Belajar Efektif - Visual"

Lalu buka file HTML hasil build di Chrome/Edge komputer:
- **Putar** untuk menonton pratinjau (atau geser slider waktu).
- **Ekspor MP4 1080x1920 (tanpa suara)** untuk men-render MP4 bisu 130 detik.
  Tambahkan narasi suara Anda sendiri di editor video setelahnya.

Parameter URL (pola repo): `?scale=0.25` pratinjau ringan, `?t=42` mulai di detik 42,
`?limit=5` batasi durasi ekspor uji, `?render=1` kanvas penuh tanpa UI.

## Struktur
- `src/world.js` — satu set belajar: meja, mahasiswa+teman, buku pahlawan, otak+neuron,
  jaringan konsep, objek Feynman, jam Pomodoro, kalender, vignet kehidupan nyata.
- `src/main.js` — 17 shot kamera, mood cahaya per adegan, pasca-proses, ekspor MP4 bisu.
- `src/fx.js` — langit shader, debu cahaya, semburan partikel, cincin transisi, berkas jendela.
- `src/overlay.js` — sengaja kosong (tanpa teks).
- `src/script.js` — durasi 130s & batas adegan.
