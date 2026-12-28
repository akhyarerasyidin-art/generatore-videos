/* Timeline & konstanta film "10 Juta Pertama dari HP" — visual-only, tanpa audio.
   Semua waktu dalam detik video. */
export const DURATION = 70;

export const SCENE = {
  s1: [0, 7],      // pembukaan: kamar gelap, HP menyala, Rp10.000.000
  s2: [7, 14],     // tiga modal utama
  s3: [14, 29],    // jalan 1: jual jasa + perhitungan
  s4: [29, 44],    // jalan 2: affiliate marketing
  s5: [44, 53],    // jalan 3: produk digital + perhitungan
  s6: [53, 61],    // peringatan penipuan
  s7: [61, 70],    // penutup: kota menyala, crane-up
};

/* momen penting untuk sinkronisasi visual */
export const BEAT = {
  screenOn: 3.3,       // layar HP mulai menyala
  rpAppear: 4.7,       // angka Rp10.000.000 tampil di layar
  spread: 6.3,         // cahaya layar menyebar ke meja
  lampOn: 6.9,         // lampu meja menyala hangat
  rise1: 8.0,          // objek keahlian (laptop mini)
  rise2: 10.0,         // jam digital "2 jam"
  rise3: 12.0,         // kalender mini
  cityStart: 14.6,     // bangunan jasa mulai tumbuh
  boxes: 21.5,         // kotak pesanan menumpuk
  calc1: 26.3,         // perhitungan 100 × 100rb
  shops: 29.6,         // toko affiliate tumbuh
  promo: 34.2,         // produk dipromosikan
  flight: 35.6,        // produk bergerak ke pelanggan
  coins: 37.6,         // koin ke area komisi
  macro: 39.6,         // low-angle macro
  docs: 44.6,          // dokumen digital keluar dari layar
  shelf: 48.0,         // rak produk digital terisi
  calc2: 50.6,         // perhitungan 200 × 50rb
  danger: 53.4,        // cahaya merah, retakan, koin berhenti
  calm: 61.0,          // merah mereda, kota menyala emas
  finale: 66.4,        // kartu penutup
};
