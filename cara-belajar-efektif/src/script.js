/* Video VISUAL SAJA: tanpa narasi, tanpa musik, tanpa teks.
   Durasi mengikuti breakdown naskah pengguna (0-130 detik, 7 adegan).
   Narasi ditambahkan manual oleh pemilik video setelah ekspor. */
export const DURATION = 130;
export const VO_OFFSET = 0; // kompatibilitas pola repo; tidak ada audio

export const SCENES = {
  hook:      [0, 15],    // 01 mahasiswa belajar berulang, bingung, lupa -> otak
  understand: [15, 35],  // 02 memahami materi: buku -> jaringan konsep 3D
  feynman:   [35, 55],   // 03 Feynman: menjelaskan, konsep abstrak -> objek sederhana
  pomodoro:  [55, 75],   // 04 Pomodoro: jam 3D time-lapse, fokus, istirahat
  recall:    [75, 95],   // 05 Active recall: tutup buku, ingat, jaringan memori menyala
  spaced:    [95, 115],  // 06 Spaced repetition: kalender, pengulangan berkala
  closing:   [115, 130], // 07 pengetahuan diterapkan dalam kehidupan nyata
};
export const CUTS = [15, 35, 55, 75, 95, 115];
