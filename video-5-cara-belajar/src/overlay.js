import { PHRASES, SEG, VO_OFFSET as O, DURATION } from './script.js';
import { clamp, smooth, ease } from './shared.js';

export const W = 1080, H = 1920;
const SERIF = 'Fraunces', SANS = 'Inter';
const INK = '#f6efe2', AMB = '#f0b45a', RED = '#ff7a55', TEAL = '#4fd8c8', DIM = '#d8cdba';

const METHODS = [
  { n: '01', term: 'ACTIVE RECALL', gloss: 'TUTUP CATATAN · PAKSA NGINGET', stat: 'NGETES DIRI > BACA ULANG' },
  { n: '02', term: 'SPACED REPETITION', gloss: 'DIKIT TIAP HARI, BUKAN NGEBUT', stat: '1 > 3 > 7 > 14 HARI' },
  { n: '03', term: 'INTERLEAVING', gloss: 'CAMPUR TOPIK, JANGAN SATU BAB', stat: 'TES KEJUTAN: 61% VS 38%' },
  { n: '04', term: 'ELABORATION', gloss: 'TIAP FAKTA: TANYA KENAPA', stat: 'NGEJELASIN: 90% VS 30%' },
  { n: '05', term: 'DUAL CODING', gloss: 'BACA + GAMBAR SEKALIGUS', stat: 'DUA JALUR, NEMPEL LAMA' },
];
const MSEG = [SEG.m1, SEG.m2, SEG.m3, SEG.m4, SEG.m5, SEG.cta];

export function makeOverlay() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const font = (px, fam = SANS, wt = 500) => { g.font = `${wt} ${px}px ${fam}, ${fam === SERIF ? 'serif' : 'sans-serif'}`; };
  const text = (s, x, y, { px = 34, fam = SANS, wt = 500, c = INK, a = 1, al = 'center', sp = 0, sh = 18 } = {}) => {
    if (a <= 0.003) return;
    g.save(); g.globalAlpha = a; font(px, fam, wt); g.letterSpacing = sp + 'px'; g.textAlign = al; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = sh; g.shadowOffsetY = 3; g.fillStyle = c;
    g.fillText(s, x + (al === 'center' ? sp / 2 : 0), y); g.restore();
  };
  const rule = (x, y, w, a, c = AMB, h = 3) => { if (a <= 0) return; g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); g.globalAlpha = 1; };
  const win = (t, a, b, i = 0.45, o = 0.4) => Math.min(smooth(a, a + i, t), 1 - smooth(b - o, b, t));
  const rise = (t, a, d = 0.8) => (1 - ease((t - a) / d)) * 46;
  const pill = (s, x, y, { px = 34, wt = 700, c = AMB, fill = 'rgba(8,6,5,.62)', stroke = AMB, a = 1, al = 'left', pad = 26, h = 62 } = {}) => {
    if (a <= 0.003) return;
    font(px, SANS, wt);
    const w = g.measureText(s).width + pad * 2;
    const x0 = al === 'center' ? x - w / 2 : x;
    g.save(); g.globalAlpha = a;
    g.fillStyle = fill; g.beginPath(); g.roundRect(x0, y, w, h, h / 2); g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); }
    g.restore();
    text(s, x0 + (al === 'center' ? w / 2 : pad), y + h / 2 + px * 0.36, { px, wt, c, a, al, sh: 10 });
    return w;
  };

  function draw(t) {
    g.clearRect(0, 0, W, H);

    // lapisan gelap agar teks terbaca
    let gr = g.createLinearGradient(0, 0, 0, 480); gr.addColorStop(0, 'rgba(6,5,4,.62)'); gr.addColorStop(1, 'rgba(6,5,4,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, 480);
    gr = g.createLinearGradient(0, 1220, 0, H); gr.addColorStop(0, 'rgba(6,5,4,0)'); gr.addColorStop(0.55, 'rgba(6,5,4,.58)'); gr.addColorStop(1, 'rgba(6,5,4,.84)');
    g.fillStyle = gr; g.fillRect(0, 1220, W, H - 1220);

    /* ---------- kepala ---------- */
    const head = smooth(0.8, 1.4, t);
    rule(72, 118, 54, head);
    text('BELAJAR BERBASAR BUKTI', 72, 170, { px: 26, wt: 700, al: 'left', sp: 6, a: head });
    let ci = 0; for (let i = 0; i < MSEG.length; i++) if (t >= MSEG[i]) ci = i;
    const chipA = head * smooth(MSEG[Math.min(ci, MSEG.length - 1)], MSEG[Math.min(ci, MSEG.length - 1)] + 0.4, t) * (t < SEG.cta ? 1 : 1 - smooth(SEG.cta, SEG.cta + 0.5, t));
    text(ci < 5 ? `0${ci + 1} / 05` : 'CTA', W - 72, 170, { px: 26, wt: 700, al: 'right', sp: 5, c: AMB, a: chipA });

    /* ---------- hook 0–3 dtk ---------- */
    const ha = win(t, 0.12, SEG.m1 - 0.1, 0.55, 0.4);
    if (ha > 0) {
      g.globalAlpha = ha * 0.22; g.fillStyle = '#060504'; g.fillRect(0, 360, W, 640); g.globalAlpha = 1;
      pill('BERDASAR BUKTI & DATA', W / 2, 430, { px: 30, al: 'center', a: ha * smooth(0.45, 1.0, t), h: 58 });
      text('OTAK LU', W / 2, 660 + rise(t, 0.2, 0.8), { px: 132, wt: 700, a: ha, sh: 34 });
      text('BUKAN LEMOT', W / 2, 810 + rise(t, 0.45, 0.8), { px: 132, wt: 700, a: ha, sh: 34 });
      rule(W / 2 - 150 * ease((t - 0.7) / 1.2), 862, 300 * ease((t - 0.7) / 1.2), ha);
      text('NIH LIMA CARANYA · DIBUKTIKAN RISET', W / 2, 934, { px: 40, wt: 500, sp: 4, c: AMB, a: ha * smooth(0.85, 1.5, t) });
    }

    /* ---------- kartu metode ---------- */
    for (let i = 0; i < 5; i++) {
      const a = MSEG[i], b = MSEG[i + 1];
      if (t < a - 0.05 || t >= b) continue;
      const k = win(t, a, b, 0.5, 0.4);
      if (k <= 0) continue;
      const M = METHODS[i];
      text(M.n, 1010, 660, { px: 330, fam: SERIF, wt: 300, al: 'right', a: k * 0.10, sh: 0 });
      text(M.n, 72, 468 + rise(t, a, 0.7), { px: 148, fam: SERIF, wt: 600, c: AMB, a: k, al: 'left', sh: 30 });
      text(M.term, 72, 580 + rise(t, a + 0.1, 0.7), { px: 74, wt: 700, a: k, al: 'left', sh: 26 });
      text(M.gloss, 72, 628, { px: 30, wt: 500, sp: 2, c: DIM, a: k * smooth(a + 0.2, a + 0.6, t), al: 'left' });
      pill(M.stat, 72, 672, { px: 33, a: k * smooth(a + 0.45, a + 0.95, t), h: 64 });
    }

    /* ---------- kartu penutup / CTA ---------- */
    const ca = win(t, SEG.cta, DURATION + 1, 0.5, 0.3);
    if (ca > 0) {
      g.globalAlpha = ca * 0.5; g.fillStyle = '#060504'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      text('NOMOR BERAPA', W / 2, 615 + rise(t, SEG.cta, 0.8), { px: 78, wt: 700, a: ca, sh: 30 });
      text('YANG BELUM LU COBA?', W / 2, 725 + rise(t, SEG.cta + 0.18, 0.8), { px: 78, wt: 700, a: ca, sh: 30 });
      const bubbles = [
        ['nomor 3 parah, gue katrok', '#f0b45a'],
        ['elaboration best banget', '#4fd8c8'],
        ['derr... nyesel dari dulu', '#ff7a55'],
      ];
      bubbles.forEach(([s, cCol], i) => {
        const ba = smooth(SEG.cta + 0.5 + i * 0.45, SEG.cta + 0.85 + i * 0.45, t);
        if (ba <= 0.003) return;
        font(36, SANS, 500);
        const tw = g.measureText(s).width, bw = tw + 150, bh = 96;
        const by = 850 + i * 128 + (1 - ba) * 30;
        g.save(); g.globalAlpha = ba;
        g.fillStyle = 'rgba(18,15,12,.9)'; g.beginPath(); g.roundRect(W / 2 - bw / 2, by, bw, bh, 48); g.fill();
        g.strokeStyle = 'rgba(90,75,58,.8)'; g.lineWidth = 3; g.stroke();
        g.fillStyle = cCol; g.beginPath(); g.arc(W / 2 - bw / 2 + 50, by + bh / 2, 27, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(W / 2 - bw / 2 + 50, by + bh / 2, 27, 0, 7); g.fill();
        g.restore();
        text(s, W / 2 - bw / 2 + 96, by + bh / 2 + 13, { px: 36, wt: 500, al: 'left', a: ba, sh: 8 });
      });
      const pa = smooth(SEG.cta + 1.5, SEG.cta + 1.9, t);
      if (pa > 0) {
        const pw = 620, ph = 116, px0 = W / 2 - pw / 2, py0 = 1300;
        const sc = 1 + 0.035 * Math.sin(t * 6);
        g.save(); g.globalAlpha = pa; g.translate(W / 2, py0 + ph / 2); g.scale(sc, sc); g.translate(-W / 2, -(py0 + ph / 2));
        g.fillStyle = AMB; g.beginPath(); g.roundRect(px0, py0, pw, ph, ph / 2); g.fill();
        g.shadowColor = 'rgba(240,180,90,.55)'; g.shadowBlur = 34; g.beginPath(); g.roundRect(px0, py0, pw, ph, ph / 2); g.fill();
        g.restore();
        text('TULIS DI KOMEN', W / 2, py0 + 76, { px: 50, wt: 700, c: '#1a1209', a: pa, sh: 6 });
      }
      text('Sumber: Dunlosky dkk. 2013 · Donoghue & Hattie 2021 (242 studi) · ilustrasi visual',
        W / 2, 1735, { px: 25, a: ca * smooth(SEG.cta + 0.8, SEG.cta + 1.4, t) * 0.75, sh: 8 });
    }

    /* ---------- teks narasi, kata aktif menyala ---------- */
    const p = PHRASES.find((ph, i) => t >= ph.s - 0.12 && t < Math.min(ph.e + 0.5, (PHRASES[i + 1]?.s ?? 999) - 0.12));
    if (p) {
      font(58, SANS, 700); g.letterSpacing = '0px';
      const sp = g.measureText(' ').width, lines = [[]]; let lw = 0;
      for (const w of p.words) { const ww = g.measureText(w.w).width; if (lw + ww > 900 && lines.at(-1).length) { lines.push([]); lw = 0; } lines.at(-1).push([w, ww]); lw += ww + sp; }
      const y0 = 1560 - (lines.length - 1) * 38, ap = smooth(p.s - 0.12, p.s + 0.08, t);
      lines.forEach((ln, i) => {
        let x = W / 2 - (ln.reduce((s, [, w]) => s + w, 0) + sp * (ln.length - 1)) / 2;
        for (const [w, ww] of ln) {
          const on = t >= w.s - 0.03, cur = on && t < w.e + 0.08;
          text(w.w, x, y0 + i * 78, { px: 58, wt: 700, al: 'left', c: cur ? AMB : INK, a: ap * (on ? 1 : 0.42), sh: 22 });
          x += ww + sp;
        }
      });
    }

    /* ---------- garis waktu ---------- */
    rule(72, 1846, W - 144, 0.22, INK, 3);
    rule(72, 1846, (W - 144) * clamp(t / DURATION), 0.95, AMB, 3);
  }
  return { canvas: cv, draw };
}
