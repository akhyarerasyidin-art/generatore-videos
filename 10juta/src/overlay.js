import { DURATION, BEAT } from './script.js';
import { clamp, smooth, ease } from './shared.js';

export const W = 1080, H = 1920;
const SERIF = 'Fraunces', SANS = 'Inter';
const INK = '#f6efe2', AMB = '#f0b45a', RED = '#ff6a4d';

export function makeOverlay() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const font = (px, fam = SANS, wt = 500) => { g.font = `${wt} ${px}px ${fam}, ${fam === SERIF ? 'serif' : 'sans-serif'}`; };
  const text = (s, x, y, { px = 34, fam = SANS, wt = 500, c = INK, a = 1, al = 'center', sp = 0, sh = 18, max = 0 } = {}) => {
    if (a <= 0.003) return;
    g.save(); g.globalAlpha = a; g.letterSpacing = sp + 'px';
    // jaga teks tetap di dalam area aman
    const lim = max || (W - 144);
    let size = px;
    for (let k = 0; k < 14; k++) {
      g.font = `${wt} ${size}px ${fam}, ${fam === SERIF ? 'serif' : 'sans-serif'}`;
      if (g.measureText(s).width <= lim || size <= 26) break;
      size *= 0.94;
    }
    font(size, fam, wt); g.textAlign = al; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = sh; g.shadowOffsetY = 3; g.fillStyle = c;
    g.fillText(s, x + (al === 'center' ? sp / 2 : 0), y); g.restore();
  };
  const rule = (x, y, w, a, c = AMB, h = 3) => { if (a <= 0) return; g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); g.globalAlpha = 1; };
  const win = (t, a, b, i = 0.45, o = 0.4) => Math.min(smooth(a, a + i, t), 1 - smooth(b - o, b, t));
  const rise = (t, a, d = 0.8) => (1 - ease((t - a) / d)) * 46;

  const label = (pt, title, sub, a, dx, dy, c = AMB) => {
    if (a <= 0.003 || !pt) return;
    const [x, y] = pt;
    // jepit agar kotak label selalu berada di area aman
    const bw = 394, pad = 54;
    let ex = x + dx;
    const ey = clamp(y + dy, 400, 1440);
    if (Math.abs(ex - x) < 160) ex = x + Math.sign(dx || -1) * 160;
    ex = dx < 0 ? clamp(ex, pad + bw - 350, W - pad - 350) : clamp(ex, pad + 350, W - pad - bw + 350);
    g.save(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = 3; g.fillStyle = c;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * 0.35, ey); g.lineTo(ex, ey); g.stroke();
    g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.globalAlpha = a * 0.5; g.beginPath(); g.arc(x, y, 18, 0, 7); g.stroke(); g.restore();
    const al = dx < 0 ? 'left' : 'right';
    g.save(); g.globalAlpha = a * 0.82; g.fillStyle = '#0d0a08'; g.beginPath(); g.roundRect(dx < 0 ? ex - 22 : ex - 372, ey - 60, 394, 114, 14); g.fill(); g.restore();
    g.globalAlpha = a; g.fillStyle = c; g.fillRect(x + dx * 0.35, ey - 2, dx * 0.65, 3); g.globalAlpha = 1;
    text(title, ex, ey - 16, { px: 34, wt: 700, al, a });
    text(sub, ex, ey + 38, { px: 27, al, a, c: '#d8cdba' });
  };

  const chip = (x, y, w, s, a, c = AMB) => {
    if (a <= 0.003) return;
    g.save(); g.globalAlpha = a * 0.85; g.fillStyle = '#0d0a08'; g.beginPath(); g.roundRect(x, y, w, 64, 32); g.fill();
    g.strokeStyle = c; g.lineWidth = 2; g.stroke(); g.restore();
    text(s, x + w / 2, y + 43, { px: 30, wt: 700, sp: 2, a });
  };

  function draw(t, ctx) {
    const pr = ctx.project;
    g.clearRect(0, 0, W, H);

    // lapisan gelap agar teks terbaca
    let gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, 'rgba(5,5,9,.55)'); gr.addColorStop(1, 'rgba(5,5,9,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, 420);
    gr = g.createLinearGradient(0, 1220, 0, H); gr.addColorStop(0, 'rgba(5,5,9,0)'); gr.addColorStop(0.55, 'rgba(5,5,9,.55)'); gr.addColorStop(1, 'rgba(5,5,9,.8)');
    g.fillStyle = gr; g.fillRect(0, 1220, W, H - 1220);

    // kepala
    const head = smooth(0.4, 1.2, t) * (1 - smooth(66.2, 67.0, t));
    rule(72, 118, 54, head);
    text('10 JUTA PERTAMA DARI HP', 72, 170, { px: 26, wt: 700, al: 'left', sp: 5, a: head });
    const chips = [[0, 'PEMBUKAAN'], [7, 'MODAL AWAL'], [14, '01 · JUAL JASA'], [29, '02 · AFFILIATE'], [44, '03 · PRODUK DIGITAL'], [53, 'PERINGATAN'], [61, 'PENUTUP']];
    let ci = 0; chips.forEach((c, i) => { if (t >= c[0]) ci = i; });
    text(chips[ci][1], W - 72, 170, { px: 26, wt: 700, al: 'right', sp: 4, c: AMB, a: head * smooth(chips[ci][0], chips[ci][0] + 0.4, t) });

    /* ---------- S1: pembukaan ---------- */
    const s1 = win(t, 0.6, 6.9, 0.9, 0.6);
    text('SEBUAH DOKUMENTER PENDEK', W / 2, 330, { px: 27, wt: 600, sp: 9, c: AMB, a: s1 });
    text('10 JUTA PERTAMA', W / 2, 470 + rise(t, 0.7, 1.4), { px: 118, fam: SERIF, wt: 600, a: s1, sh: 40 });
    text('HANYA DARI HP?', W / 2, 590 + rise(t, 1.0, 1.4), { px: 92, fam: SERIF, wt: 500, a: s1, sh: 40 });
    rule(W / 2 - 150 * ease((t - 1.1) / 1.4), 640, 300 * ease((t - 1.1) / 1.4), s1);
    text('satu meja · satu ponsel · satu kota kecil', W / 2, 710, { px: 32, a: s1 * smooth(1.4, 2.2, t), c: '#cfd6e8' });

    /* ---------- S2: tiga modal ---------- */
    const s2 = win(t, 7.2, 13.9, 0.5, 0.5);
    text('MODAL AWALMU:', 72, 1330 + rise(t, 7.3, 0.7), { px: 66, fam: SERIF, wt: 600, al: 'left', a: s2, sh: 30 });
    rule(72, 1360, 90 * ease((t - 7.4) / 0.8), s2, AMB, 5);
    const modalLines = [['1 KEAHLIAN', BEAT.rise1], ['2 JAM SEHARI', BEAT.rise2], ['KONSISTENSI', BEAT.rise3]];
    modalLines.forEach(([s, at], i) => {
      const a = win(t, at, 13.9, 0.4, 0.5);
      text(s, 72, 1445 + i * 78 + rise(t, at, 0.7), { px: 52, wt: 700, al: 'left', a, sp: 2 });
    });

    /* ---------- S3: jual jasa ---------- */
    const s3 = win(t, 14.2, 28.9, 0.5, 0.5);
    text('01 — JUAL JASA', W / 2, 300 + rise(t, 14.3, 0.7), { px: 84, fam: SERIF, wt: 600, a: s3, sh: 36 });
    rule(W / 2 - 110, 340, 220, s3);
    label(pr(-0.29, 0.09, -0.154), 'EDIT VIDEO', 'studio editing mini', win(t, 16.2, 19.0, 0.4), -300, 300);
    label(pr(-0.209, 0.09, -0.242), 'DESAIN GRAFIS', 'studio desain mini', win(t, 19.2, 23.4, 0.4), -300, 300);
    label(pr(-0.352, 0.09, -0.022), 'ADMIN TOKO ONLINE', 'mengelola pesanan', win(t, 23.6, 28.9, 0.4), -300, 300);
    const c1 = win(t, BEAT.calc1, 28.9, 0.5, 0.4);
    text('100 PESANAN × Rp100.000', W / 2, 1460 + rise(t, BEAT.calc1, 0.7), { px: 46, wt: 700, a: c1 });
    text('= Rp10.000.000', W / 2, 1575 + rise(t, BEAT.calc1 + 0.4, 0.7), { px: 104, fam: SERIF, wt: 600, c: AMB, a: c1, sh: 36 });
    text('Contoh perhitungan omzet, belum dikurangi biaya.', W / 2, 1660, { px: 27, a: c1 * 0.85, c: '#cfd6e8' });

    /* ---------- S4: affiliate ---------- */
    const s4 = win(t, 29.2, 43.9, 0.5, 0.5);
    text('02 — AFFILIATE MARKETING', W / 2, 300 + rise(t, 29.3, 0.7), { px: 54, fam: SERIF, wt: 600, a: s4, sh: 36 });
    rule(W / 2 - 110, 340, 220, s4);
    label(pr(0.231, 0.09, -0.099), 'PROMOSIKAN PRODUK', 'toko memajang dagangan', win(t, 30.6, 35.4, 0.4), 300, 260);
    label(pr(0.319, 0.09, 0.044), 'TERJADI PENJUALAN', 'produk sampai ke pelanggan', win(t, 35.8, 39.4, 0.4), 300, 260);
    label(pr(0.099, 0.04, 0.286), 'DAPATKAN KOMISI', 'koin masuk ke nampan', win(t, 39.8, 43.9, 0.4), 300, 220);
    text('Perhatikan syarat dan batas usia resmi platform.', W / 2, 1660, { px: 27, a: s4 * 0.85, c: '#cfd6e8' });

    /* ---------- S5: produk digital ---------- */
    const s5 = win(t, 44.2, 52.9, 0.5, 0.5);
    text('03 — PRODUK DIGITAL', W / 2, 300 + rise(t, 44.3, 0.7), { px: 64, fam: SERIF, wt: 600, a: s5, sh: 36 });
    rule(W / 2 - 110, 340, 220, s5);
    label(pr(-0.248, 0.10, 0.154), 'TEMPLATE', 'lembar siap pakai', win(t, 46.0, 48.4, 0.4), -300, 250);
    label(pr(-0.154, 0.10, 0.242), 'DESAIN', 'karya digital', win(t, 48.6, 50.4, 0.4), -300, 250);
    label(pr(-0.248, 0.10, 0.154), 'PANDUAN DIGITAL', 'e-book & tutorial', win(t, 50.6, 52.9, 0.4), -300, 250);
    const c2 = win(t, BEAT.calc2, 52.9, 0.5, 0.4);
    text('200 PENJUALAN × Rp50.000', W / 2, 1460 + rise(t, BEAT.calc2, 0.7), { px: 46, wt: 700, a: c2 });
    text('= Rp10.000.000', W / 2, 1575 + rise(t, BEAT.calc2 + 0.4, 0.7), { px: 104, fam: SERIF, wt: 600, c: AMB, a: c2, sh: 36 });
    text('Contoh omzet, bukan keuntungan bersih.', W / 2, 1660, { px: 27, a: c2 * 0.85, c: '#cfd6e8' });

    /* ---------- S6: peringatan ---------- */
    const s6 = win(t, 53.2, 60.9, 0.5, 0.5);
    text('HATI-HATI!', W / 2, 400 + rise(t, 53.3, 0.7), { px: 150, fam: SERIF, wt: 600, c: RED, a: s6, sh: 44 });
    rule(W / 2 - 130, 450, 260, s6, RED, 5);
    text('JIKA DIMINTA SETOR UANG DI AWAL', W / 2, 1470 + rise(t, 53.8, 0.7), { px: 44, wt: 700, a: s6 });
    text('UNTUK MENDAPATKAN TUGAS BERBAYAR,', W / 2, 1540 + rise(t, 54.2, 0.7), { px: 44, wt: 700, a: s6 });
    text('WASPADAI PENIPUAN.', W / 2, 1625 + rise(t, 54.6, 0.7), { px: 52, wt: 700, c: RED, a: s6 });

    /* ---------- S7: penutup ---------- */
    const s7a = win(t, 61.2, 66.3, 0.5, 0.5);
    text('PILIH SATU JALAN.', W / 2, 1290 + rise(t, 61.3, 0.8), { px: 68, fam: SERIF, wt: 600, a: s7a, sh: 36 });
    text('MULAI HARI INI.', W / 2, 1372 + rise(t, 61.9, 0.8), { px: 68, fam: SERIF, wt: 600, a: s7a, sh: 36 });
    text('CATAT SETIAP RUPIAH.', W / 2, 1454 + rise(t, 62.5, 0.8), { px: 68, fam: SERIF, wt: 600, c: AMB, a: s7a, sh: 36 });
    const s7b = win(t, BEAT.finale, 70.2, 0.6, 0.3);
    text('10 JUTA PERTAMA', W / 2, 1400 + rise(t, BEAT.finale, 1.0), { px: 96, fam: SERIF, wt: 600, a: s7b, sh: 44 });
    text('DIMULAI HARI INI.', W / 2, 1492 + rise(t, BEAT.finale + 0.5, 1.0), { px: 54, wt: 700, sp: 6, c: AMB, a: s7b, sh: 28 });
    text('VISUALISASI ILUSTRATIF', W / 2, 1680, { px: 30, wt: 700, sp: 8, a: smooth(67.2, 68.0, t) * 0.9, c: '#cfd6e8' });

    // garis waktu
    rule(72, 1812, W - 144, 0.22, INK, 3); rule(72, 1812, (W - 144) * clamp(t / DURATION), 0.95, AMB, 3);
  }
  return { canvas: cv, draw };
}
