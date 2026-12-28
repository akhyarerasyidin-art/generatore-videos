import { clamp, smooth, ease, lerp } from './shared.js';

export const W = 1080, H = 1920;
const SERIF = 'Fraunces', SANS = 'Inter';
const INK = '#f7f1e4', AMB = '#f0b45a', RED = '#ff6a4d', MUTE = '#c9bda8';

export const DURATION = 70;

export function makeOverlay() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const font = (px, fam = SANS, wt = 500) => {
    g.font = `${wt} ${px}px ${fam === SERIF ? SERIF : SANS}, ${fam === SERIF ? 'serif' : 'sans-serif'}`;
  };
  const text = (s, x, y, { px = 34, fam = SANS, wt = 500, c = INK, a = 1, al = 'center', sp = 0, sh = 20, bl = 4 } = {}) => {
    if (a <= 0.004) return;
    g.save(); g.globalAlpha = a; font(px, fam, wt);
    if (g.letterSpacing !== undefined) g.letterSpacing = sp + 'px';
    g.textAlign = al; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(0,0,0,.72)'; g.shadowBlur = sh; g.shadowOffsetY = bl;
    g.fillStyle = c;
    g.fillText(s, x + (al === 'center' ? sp / 2 : 0), y);
    g.restore();
  };
  const rule = (x, y, w, a, c = AMB, h = 3) => {
    if (a <= 0.004 || w <= 0) return;
    g.save(); g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); g.restore();
  };
  const pill = (x, y, w, h, a, { fill = 'rgba(12,12,16,.42)', stroke = 'rgba(240,180,90,.55)', r = 26 } = {}) => {
    if (a <= 0.004) return;
    g.save(); g.globalAlpha = a;
    g.beginPath(); g.roundRect(x, y, w, h, r);
    g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.6; g.stroke(); }
    g.restore();
  };
  const win = (t, a, b, i = 0.5, o = 0.4) => Math.min(smooth(a, a + i, t), 1 - smooth(b - o, b, t));
  const rise = (t, a, d = 0.85, dist = 26) => (1 - ease((t - a) / d)) * dist;

  /* baris teks satu per satu */
  const seq = (t, items, x, y, opts = {}) => {
    for (const [a, b, str, o = {}] of items) {
      const k = win(t, a, b, o.in ?? 0.45, o.out ?? 0.35);
      if (k <= 0.004) continue;
      text(str, x, y + rise(t, a, 0.7), { px: opts.px ?? 56, fam: opts.fam ?? SANS, wt: opts.wt ?? 700, c: opts.c ?? INK, sp: opts.sp ?? 0, a: k, al: opts.al ?? 'center', ...o });
    }
  };

  function draw(t) {
    g.clearRect(0, 0, W, H);

    /* ---- lapisan gelap untuk keterbacaan ---- */
    let gr = g.createLinearGradient(0, 0, 0, 460);
    gr.addColorStop(0, 'rgba(5,6,10,.62)'); gr.addColorStop(1, 'rgba(5,6,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, 460);
    gr = g.createLinearGradient(0, 1240, 0, H);
    gr.addColorStop(0, 'rgba(5,6,10,0)'); gr.addColorStop(0.45, 'rgba(5,6,10,.42)'); gr.addColorStop(1, 'rgba(5,6,10,.78)');
    g.fillStyle = gr; g.fillRect(0, 1240, W, H - 1240);

    /* ---- judul kecil persisten (title bug) ---- */
    const bugA = smooth(5.2, 6.4, t) * (1 - smooth(66.6, 68.2, t));
    rule(72, 96, 40, bugA, AMB, 2);
    text('10 JUTA PERTAMA DARI HP', 126, 104, { px: 21, wt: 700, sp: 4.5, al: 'left', a: bugA * 0.6, c: MUTE, sh: 12 });
    /* bab */
    const BAB = [[0, '01', 'PEMBUKAAN'], [7.0, '02', 'MODAL'], [14.0, '03', 'JUAL JASA'], [29.0, '04', 'AFFILIATE'], [44.0, '05', 'PRODUK DIGITAL'], [53.0, '06', 'PERINGATAN'], [61.0, '07', 'PENUTUP']];
    let bi = 0; BAB.forEach((b, i) => { if (t >= b[0]) bi = i; });
    const bA = smooth(0.6, 1.4, t) * (1 - smooth(DURATION - 1.4, DURATION - 0.6, t));
    text(BAB[bi][1] + ' / 07', W - 72, 104, { px: 21, wt: 700, sp: 3, al: 'right', c: AMB, a: bA * 0.8, sh: 12 });

    /* ================= SCENE 01 ================= */
    const titleA = win(t, 0.9, 5.5, 0.9, 0.9);
    if (titleA > 0.004) {
      text('SEBUAH DOKUMENTER VISUAL', W / 2, 232, { px: 25, wt: 600, sp: 8, c: AMB, a: titleA * smooth(1.5, 2.4, t), sh: 16 });
      text('10 JUTA', W / 2, 372 + rise(t, 1.0, 1.5, 40), { px: 126, fam: SERIF, wt: 600, a: titleA, sh: 42 });
      text('PERTAMA', W / 2, 500 + rise(t, 1.15, 1.5, 40), { px: 126, fam: SERIF, wt: 600, a: titleA, sh: 42 });
      rule(W / 2 - 110 * ease((t - 1.6) / 1.2), 544, 220 * ease((t - 1.6) / 1.2), titleA);
      text('HANYA DARI HP?', W / 2, 614 + rise(t, 2.6, 1.2, 22), { px: 42, wt: 700, sp: 6, a: win(t, 2.6, 5.4, 0.7, 0.7), c: INK });
    }

    /* ================= SCENE 02 ================= */
    const s2 = win(t, 7.1, 14.0, 0.6, 0.5);
    if (s2 > 0.004) {
      text('MODAL AWALMU', W / 2, 330, { px: 25, wt: 700, sp: 7, c: AMB, a: s2, sh: 14 });
      seq(t, [
        [7.9, 9.9, '1 · KEAHLIAN', { c: INK }],
        [9.9, 11.5, '2 · JAM SEHARI', { c: INK }],
        [11.5, 14.2, 'KONSISTENSI', { c: AMB }],
      ], W / 2, 1560, { px: 78, wt: 600, fam: SERIF });
      /* penanda tiga modal di bawah judul */
      const items = [[7.9, 'KEAHLIAN'], [9.9, '2 JAM'], [11.5, 'KONSISTEN']];
      items.forEach(([a, s], i) => {
        const k = win(t, a, 14.2, 0.4, 0.4);
        if (k <= 0.004) return;
        pill(W / 2 - 316 + i * 214, 392, 204, 54, k * 0.9, { stroke: i === 2 ? 'rgba(240,180,90,.7)' : 'rgba(255,255,255,.20)' });
        text(s, W / 2 - 316 + i * 214 + 102, 428, { px: 21, wt: 700, sp: 2, a: k, c: i === 2 ? AMB : MUTE });
      });
    }

    /* ================= SCENE 03 ================= */
    const s3a = win(t, 14.2, 18.0, 0.7, 0.6);
    if (s3a > 0.004) {
      text('01', 72, 300, { px: 26, wt: 700, sp: 6, al: 'left', c: AMB, a: s3a });
      text('JUAL JASA', 72, 388 + rise(t, 14.2, 0.9, 20), { px: 84, fam: SERIF, wt: 600, al: 'left', a: s3a, sh: 30 });
      rule(72, 412, 96 * ease((t - 14.4) / 0.9), s3a);
    }
    seq(t, [
      [16.3, 17.6, 'EDIT VIDEO', { c: INK }],
      [17.6, 18.9, 'DESAIN GRAFIS', { c: INK }],
      [18.9, 20.4, 'ADMIN TOKO ONLINE', { c: INK }],
    ], 84, 1486, { px: 52, wt: 600, al: 'left', sp: 1 });

    const s3b = win(t, 21.4, 28.9, 0.7, 0.7);
    if (s3b > 0.004) {
      text('100 PESANAN  ×  Rp100.000', W / 2, 1440, { px: 38, wt: 600, sp: 1, a: s3b * smooth(21.6, 22.4, t), c: MUTE });
      text('= Rp10.000.000', W / 2, 1560 + rise(t, 22.1, 0.9, 22), { px: 96, fam: SERIF, wt: 600, c: AMB, a: s3b * smooth(22.0, 22.9, t), sh: 34 });
      text('Contoh perhitungan omzet, belum dikurangi biaya.', W / 2, 1636, { px: 23, wt: 500, c: MUTE, a: s3b * smooth(22.8, 23.6, t) * 0.9, sh: 12 });
    }

    /* ================= SCENE 04 ================= */
    const s4a = win(t, 29.2, 33.4, 0.7, 0.6);
    if (s4a > 0.004) {
      text('02', 72, 300, { px: 26, wt: 700, sp: 6, al: 'left', c: AMB, a: s4a });
      text('AFFILIATE', 72, 386 + rise(t, 29.2, 0.9, 20), { px: 84, fam: SERIF, wt: 600, al: 'left', a: s4a, sh: 30 });
      text('MARKETING', 72, 452, { px: 84, fam: SERIF, wt: 600, al: 'left', a: s4a, sh: 30 });
      rule(72, 486, 96 * ease((t - 29.4) / 0.9), s4a);
    }
    const steps = [
      [31.6, 34.3, 'PROMOSIKAN', 'PRODUK'],
      [34.3, 36.9, 'TERJADI', 'PENJUALAN'],
      [36.9, 40.0, 'DAPATKAN', 'KOMISI'],
    ];
    steps.forEach(([a, b, l1, l2], i) => {
      const k = win(t, a, b, 0.45, 0.35);
      if (k <= 0.004) return;
      pill(W / 2 - 250, 1418, 500, 200, k, { fill: 'rgba(10,10,14,.38)', stroke: 'rgba(240,180,90,.30)', r: 22 });
      text('0' + (i + 1), W / 2, 1456, { px: 20, wt: 700, sp: 4, c: AMB, a: k * 0.9 });
      text(l1, W / 2, 1530, { px: 44, wt: 700, a: k, c: INK });
      text(l2, W / 2, 1580, { px: 44, wt: 700, a: k, c: AMB });
    });
    const s4n = win(t, 39.9, 43.8, 0.7, 0.7);
    if (s4n > 0.004) {
      text('Perhatikan syarat dan batas usia', W / 2, 1546, { px: 29, wt: 500, c: MUTE, a: s4n, sh: 14 });
      text('resmi platform.', W / 2, 1592, { px: 29, wt: 500, c: MUTE, a: s4n, sh: 14 });
    }

    /* ================= SCENE 05 ================= */
    const s5a = win(t, 44.2, 47.6, 0.7, 0.6);
    if (s5a > 0.004) {
      text('03', 84, 1008, { px: 26, wt: 700, sp: 6, al: 'left', c: AMB, a: s5a });
      text('PRODUK DIGITAL', 84, 1092 + rise(t, 44.2, 0.9, 20), { px: 74, fam: SERIF, wt: 600, al: 'left', a: s5a, sh: 30 });
      rule(84, 1116, 96 * ease((t - 44.4) / 0.9), s5a);
    }
    seq(t, [
      [45.7, 46.8, 'TEMPLATE', { c: INK }],
      [46.8, 47.9, 'DESAIN', { c: INK }],
      [47.9, 49.4, 'PANDUAN DIGITAL', { c: INK }],
    ], 84, 1486, { px: 52, wt: 600, al: 'left' });

    const s5b = win(t, 48.9, 52.9, 0.7, 0.7);
    if (s5b > 0.004) {
      text('200 PENJUALAN  ×  Rp50.000', W / 2, 1440, { px: 38, wt: 600, sp: 1, a: s5b * smooth(49.0, 49.8, t), c: MUTE });
      text('= Rp10.000.000', W / 2, 1560 + rise(t, 49.4, 0.9, 22), { px: 96, fam: SERIF, wt: 600, c: AMB, a: s5b * smooth(49.3, 50.2, t), sh: 34 });
      text('Contoh omzet, bukan keuntungan bersih.', W / 2, 1636, { px: 23, wt: 500, c: MUTE, a: s5b * smooth(49.9, 50.7, t) * 0.9, sh: 12 });
    }

    /* ================= SCENE 06 ================= */
    const s6 = win(t, 53.2, 61.0, 0.6, 0.7);
    if (s6 > 0.004) {
      text('HATI-HATI!', W / 2, 352 + rise(t, 53.2, 0.9, 24), { px: 106, fam: SERIF, wt: 600, c: RED, a: s6 * smooth(53.2, 53.9, t), sh: 36 });
      rule(W / 2 - 90, 392, 180, s6 * smooth(53.6, 54.4, t), RED, 3);
      seq(t, [
        [54.4, 56.5, 'JIKA DIMINTA SETOR UANG DI AWAL', { c: INK }],
        [56.6, 58.5, 'UNTUK MENDAPATKAN TUGAS BERBAYAR,', { c: INK }],
        [58.6, 61.1, 'WASPADAI PENIPUAN.', { c: RED }],
      ], W / 2, 1512, { px: 40, wt: 700, sp: 0 });
    }

    /* ================= SCENE 07 ================= */
    seq(t, [
      [61.3, 63.2, 'PILIH SATU JALAN.', { c: INK }],
      [63.3, 65.1, 'MULAI HARI INI.', { c: INK }],
      [65.2, 66.7, 'CATAT SETIAP RUPIAH.', { c: INK }],
    ], W / 2, 1640, { px: 54, wt: 600, fam: SERIF });

    const fin = win(t, 66.6, 70.6, 0.9, 0.5);
    if (fin > 0.004) {
      text('10 JUTA PERTAMA', W / 2, 1584 + rise(t, 66.6, 1.3, 30), { px: 88, fam: SERIF, wt: 600, a: fin, sh: 44 });
      text('DIMULAI HARI INI.', W / 2, 1654 + rise(t, 66.9, 1.3, 22), { px: 36, wt: 700, sp: 5, a: fin * smooth(67.0, 67.8, t), c: AMB, sh: 20 });
      rule(W / 2 - 110, 1688, 220, fin * smooth(67.2, 68.0, t));
    }
    const disc = smooth(68.4, 69.4, t);
    if (disc > 0.004) {
      g.save(); g.globalAlpha = disc * 0.55; g.strokeStyle = 'rgba(240,180,90,.35)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(W / 2 - 150, 1742); g.lineTo(W / 2 + 150, 1742); g.stroke(); g.restore();
      text('VISUALISASI ILUSTRATIF', W / 2, 1792, { px: 26, wt: 700, sp: 6, c: MUTE, a: disc, sh: 14 });
      text('bukan proyeksi keuntungan', W / 2, 1828, { px: 22, wt: 500, c: 'rgba(201,189,168,.75)', a: disc, sh: 10 });
    }

    /* ---- garis waktu ---- */
    rule(72, 1858, W - 144, 0.14, INK, 2);
    rule(72, 1858, (W - 144) * clamp(t / DURATION), 0.85, AMB, 2);
    return;
  }

  return { canvas: cv, draw };
}
