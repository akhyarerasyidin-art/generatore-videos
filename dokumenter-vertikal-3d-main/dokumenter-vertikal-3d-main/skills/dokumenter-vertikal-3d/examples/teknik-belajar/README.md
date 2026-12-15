# Bukan Lama-Lamaan, Tapi Tepat Caranya

Dokumenter edukasi 3D vertikal tentang lima teknik belajar berbasis riset psikologi.

## Jalur gratis tanpa ElevenLabs

### Opsi A — Windows (offline)

1. Buka Windows PowerShell 5.1 di folder proyek.
2. Jalankan:
   ```powershell
   powershell.exe -ExecutionPolicy Bypass -File .\generate-voice.ps1
   ```
3. Script membuat `narration.wav` memakai suara yang sudah terpasang di Windows. Tidak ada unggahan ke layanan luar dan tidak memakai kredit.
4. Jika suara Indonesia tidak tersedia, script memberi peringatan dan memakai suara sistem yang tersedia. Pelafalan bahasa Indonesia bisa kurang natural.

### Opsi B — GitHub Actions

Workflow pada branch ini mencoba membuat narasi dengan eSpeak NG Bahasa Indonesia dan membangun HTML otomatis. Jika workflow berhasil, file HTML tersedia sebagai artifact bernama `teknik-belajar-html`.

## Build manual

Dari folder proyek:

```bash
npm install
# Setelah narration.wav tersedia:
npm run build:audio
# Atau build visual tanpa narasi:
npm run build
```

Buka file HTML hasil build di Chrome atau Edge terbaru. Narasi WAV yang disematkan akan dimuat otomatis. Tekan **Putar** untuk preview dan **Ekspor MP4 1080×1920** untuk membuat video dengan audio (browser harus mendukung WebCodecs dan AudioEncoder).

## Catatan produksi

- Dunia 3D satu lokasi: meja belajar di kamar mahasiswa.
- Animasi deterministik berdasarkan `renderAt(t)`.
- Ekspor MP4 sekarang menyertakan track audio bila file narasi berhasil dimuat dan browser mendukung AudioEncoder.
- Timing subtitle masih perkiraan, belum dihasilkan dari transkrip audio aktual. Durasi TTS dapat berbeda; cek sinkronisasi sebelum publikasi.
- Klaim ilmiah dan sumber penelitian berada di `BRIEF.md`.

## Batasan yang diketahui

Suara Windows/eSpeak bersifat sintetis dan kualitasnya tidak setara voice-over studio. Jalur ini dipilih agar tidak memerlukan langganan, kredit, atau pembayaran.
