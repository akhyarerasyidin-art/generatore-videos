# Bukan Lama-Lamaan, Tapi Tepat Caranya

Dokumenter edukasi 3D vertikal tentang lima teknik belajar berbasis riset psikologi.

## Menjalankan

Dari folder proyek ini:

```bash
npm install
python3 ../../scripts/build.py . "Bukan Lama-Lamaan Tapi Tepat Caranya"
```

Buka HTML hasil build di Chrome/Edge. Tekan **Putar** untuk preview, unggah MP3 narasi melalui **Muat narasi (MP3)** bila tersedia, lalu pilih **Ekspor MP4 1080×1920**.

Uji render pendek: buka HTML dengan `?render=1&scale=0.25` untuk memeriksa frame tertentu, atau `?t=15` untuk memulai pada detik 15.

## Catatan produksi

- Dunia 3D satu lokasi: meja belajar di kamar mahasiswa.
- Animasi deterministik berdasarkan `renderAt(t)`.
- VO saat ini belum disematkan. `src/script.js` memiliki timing placeholder; ganti dengan timestamp kata hasil transkripsi audio final.
- Render MP4 dari browser pada resolusi penuh memerlukan perangkat yang mendukung WebCodecs.
- Klaim ilmiah dan sumber penelitian berada di `BRIEF.md`.
