# Bukan Lama-Lamaan, Tapi Tepat Caranya

Dokumenter edukasi 3D vertikal tentang lima teknik belajar berbasis riset psikologi.

## Jalur gratis (tanpa ElevenLabs dan tanpa kredit)

Di Windows 10/11, gunakan Windows PowerShell 5.1 dan fitur text-to-speech bawaan Windows:

1. Buka PowerShell di folder proyek ini.
2. Jalankan:
   ```powershell
   powershell.exe -ExecutionPolicy Bypass -File .\generate-voice.ps1
   ```
3. Script membuat `narration.wav` secara lokal. Tidak mengunggah teks atau audio ke layanan luar dan tidak memakai kredit.
4. Jika Windows tidak memiliki suara Bahasa Indonesia, script memakai suara bawaan yang tersedia. Pelafalan bisa kurang natural; kamu dapat memasang voice Bahasa Indonesia melalui pengaturan Speech Windows lalu jalankan ulang script.

## Build dan preview video

Dari folder proyek ini:

```bash
npm install
python3 ../../scripts/build.py . "Bukan Lama-Lamaan Tapi Tepat Caranya"
```

Buka HTML hasil build di Chrome/Edge. Tekan **Putar** untuk preview. Tombol **Muat narasi (MP3)** hanya untuk preview audio yang dipilih.

## Ekspor MP4 dengan audio

Ekspor tombol di halaman HTML saat ini menghasilkan MP4 visual tanpa audio tertanam. Agar hasil akhir memiliki narasi:

1. Ekspor MP4 dari halaman HTML.
2. Pastikan FFmpeg terpasang dan perintah `ffmpeg` bisa dijalankan dari PowerShell.
3. Letakkan MP4 hasil ekspor dan `narration.wav` di folder yang sama, lalu jalankan:
   ```powershell
   ffmpeg -i .\Bukan-Lama-Lamaan-Tapi-Tepat-Caranya.mp4 -i .\narration.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest .\Bukan-Lama-Lamaan-FINAL.mp4
   ```

Nama MP4 masukan mengikuti nama file yang diunduh browser. Jika berbeda, sesuaikan nama pada perintah FFmpeg.

## Catatan produksi

- Dunia 3D satu lokasi: meja belajar di kamar mahasiswa.
- Animasi deterministik berdasarkan `renderAt(t)`.
- Timing subtitle saat ini masih perkiraan dan belum disinkronkan dengan suara TTS. Dengarkan hasil audio dan sesuaikan `src/script.js` bila perlu.
- Render MP4 dari browser pada resolusi penuh memerlukan perangkat yang mendukung WebCodecs.
- Klaim ilmiah dan sumber penelitian berada di `BRIEF.md`.

## Batasan yang diketahui

Pembuatan suara menggunakan suara Windows yang tersedia, bukan suara studio. Ekspor MP4 di halaman belum menyatukan audio secara otomatis; FFmpeg dipakai sebagai langkah penggabungan gratis setelah render.
