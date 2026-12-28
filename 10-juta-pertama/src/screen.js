import * as THREE from 'three';
import { makeCanvas, clamp, lerp, smooth, rng } from './shared.js';

/* Layar HP: kanvas 2D yang digambar ulang per frame (deterministik dari t) */
export function makeScreen() {
  const W = 512, H = 1080;
  const cv = makeCanvas(W, H);
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const sans = (px, wt = 600) => `${wt} ${px}px Inter, sans-serif`;
  const serif = (px, wt = 600) => `${wt} ${px}px Fraunces, serif`;
  const text = (s, x, y, { px = 30, wt = 600, fam = 'sans', c = '#eef2ff', a = 1, al = 'left', sp = 0 } = {}) => {
    if (a <= 0.004) return;
    g.save(); g.globalAlpha = a;
    g.font = fam === 'serif' ? serif(px, wt) : sans(px, wt);
    g.letterSpacing = sp + 'px';
    g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillStyle = c;
    g.fillText(s, x, y); g.restore();
  };
  const rr = (x, y, w, h, r, fill, a = 1, stroke) => {
    if (a <= 0.004) return;
    g.save(); g.globalAlpha = a; g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
    g.restore();
  };
  /* teks palsu (bar) untuk daftar */
  const bar = (x, y, w, h, a, c = 'rgba(226,234,255,.55)') => { if (a <= 0.004) return; g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); g.restore(); };

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070b17'); bg.addColorStop(0.5, '#0a1020'); bg.addColorStop(1, '#0d1424');

  function chrome(a) {
    text('21:48', 44, 62, { px: 22, wt: 600, a, c: 'rgba(232,240,255,.85)' });
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(232,240,255,.8)';
    for (let i = 0; i < 4; i++) g.fillRect(398 + i * 12, 54 - i * 4, 7, 8 + i * 4);
    g.beginPath(); g.roundRect(452, 43, 26, 15, 4); g.strokeStyle = 'rgba(232,240,255,.75)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(232,240,255,.9)'; g.fillRect(455, 46, 17, 9); g.restore();
    /* notch */
    rr(W / 2 - 54, 26, 108, 20, 10, '#03050b', 1);
  }

  function draw(t, state) {
    const { on = 1, phase = 0, count = 0 } = state;
    g.clearRect(0, 0, W, H);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);

    /* glow lembut di tengah layar */
    const gl = g.createRadialGradient(W / 2, H * 0.46, 20, W / 2, H * 0.46, H * 0.62);
    gl.addColorStop(0, 'rgba(64,104,190,.20)'); gl.addColorStop(1, 'rgba(10,16,32,0)');
    g.fillStyle = gl; g.fillRect(0, 0, W, H);

    const wake = clamp(on);
    if (wake < 0.02) { tex.needsUpdate = true; return; }

    if (phase === 0) {
      const a = smooth(0.15, 0.75, wake);
      chrome(0.55 * a);
      text('SALDO DOMPET', 44, 300, { px: 20, wt: 700, sp: 6, c: 'rgba(150,178,226,.9)', a });
      const n = Math.round(10000000 * smooth(0.25, 0.95, wake));
      text('Rp' + n.toLocaleString('id-ID'), 44, 400 + (1 - smooth(0.2, 0.8, wake)) * 18, { px: 58, wt: 600, fam: 'serif', a });
      text('dari HP ini', 46, 442, { px: 24, wt: 500, c: 'rgba(196,212,244,.7)', a: a * 0.9 });
      /* grafik naik */
      g.save(); g.globalAlpha = a; g.strokeStyle = 'rgba(255,196,120,.95)'; g.lineWidth = 4; g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, x = 44 + u * 424;
        const y = 700 - Math.pow(u, 1.5) * 190 - Math.sin(u * 9) * 5;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke(); g.restore();
      g.save(); g.globalAlpha = a * 0.9; g.fillStyle = 'rgba(255,196,120,.14)';
      g.beginPath(); g.moveTo(44, 700); for (let i = 0; i <= 40; i++) { const u = i / 40; g.lineTo(44 + u * 424, 700 - Math.pow(u, 1.5) * 190 - Math.sin(u * 9) * 5); } g.lineTo(468, 760); g.lineTo(44, 760); g.closePath(); g.fill(); g.restore();
      text('30 HARI TERAKHIR', 44, 640, { px: 18, wt: 700, sp: 5, c: 'rgba(150,178,226,.75)', a });
      ['JASA', 'AFFILIATE', 'DIGITAL'].forEach((s, i) => {
        rr(44 + i * 146, 880, 130, 96, 22, 'rgba(255,255,255,.05)', a, 'rgba(255,255,255,.09)');
        text(s, 44 + i * 146 + 65, 940, { px: 17, wt: 700, al: 'center', sp: 2, c: 'rgba(220,232,255,.85)', a });
      });
    } else if (phase === 1) {
      const a = smooth(0, 0.4, wake);
      chrome(0.5 * a);
      text('MODAL AWAL', 44, 190, { px: 20, wt: 700, sp: 6, c: 'rgba(150,178,226,.9)', a });
      const rows = [['1', 'KEAHLIAN', 8.4], ['2', 'JAM SEHARI', 10.0], ['3', 'KONSISTENSI', 11.6]];
      rows.forEach(([n, label, at], i) => {
        const k = smooth(at, at + 0.7, t) * a;
        if (k <= 0.01) return;
        const y = 260 + i * 190;
        rr(44, y, 424, 150, 26, 'rgba(255,255,255,.05)', k, 'rgba(255,255,255,.10)');
        g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(255,196,120,.95)'; g.beginPath(); g.roundRect(68, y + 34, 82, 82, 22); g.fill(); g.restore();
        text(n, 109, y + 94, { px: 44, wt: 700, fam: 'serif', al: 'center', c: '#10141f', a: k });
        text(label, 176, y + 74, { px: 27, wt: 700, a: k });
        bar(176, y + 94, 210 * k, 9, k * 0.55);
        bar(176, y + 114, 140 * k, 9, k * 0.3);
      });
    } else if (phase === 2) {
      chrome(0.45);
      text('PESANAN JASA', 44, 170, { px: 20, wt: 700, sp: 6, c: 'rgba(150,178,226,.9)' });
      text(String(Math.round(count)).padStart(3, '0'), 44, 300, { px: 104, wt: 600, fam: 'serif' });
      text('SELESAI', 250, 296, { px: 22, wt: 700, sp: 4, c: 'rgba(255,196,120,.95)' });
      bar(44, 330, 424, 10, 1, 'rgba(255,255,255,.10)');
      bar(44, 330, 424 * clamp(count / 100), 10, 1, 'rgba(255,196,120,.9)');
      for (let i = 0; i < 9; i++) {
        const y = 396 + i * 68, on = clamp((count - i * 6) / 10);
        rr(44, y, 424, 56, 16, 'rgba(255,255,255,.045)', 0.9 * on, 'rgba(255,255,255,.06)');
        g.save(); g.globalAlpha = 0.9 * on; g.fillStyle = 'rgba(120,220,170,.9)'; g.beginPath(); g.arc(76, y + 28, 9, 0, 7); g.fill(); g.restore();
        bar(100, y + 22, 190, 10, 0.8 * on);
        bar(100, y + 38, 120, 8, 0.4 * on);
        bar(360, y + 24, 84, 10, 0.7 * on, 'rgba(255,196,120,.75)');
      }
    } else if (phase === 3) {
      chrome(0.45);
      text('KOMISI AFFILIATE', 44, 170, { px: 20, wt: 700, sp: 6, c: 'rgba(150,178,226,.9)' });
      text('Rp' + Math.round(10000000 * smooth(29.6, 42, t) / 1000 * 1000).toLocaleString('id-ID'), 44, 268, { px: 50, wt: 600, fam: 'serif' });
      text('dari 1.240 klik', 46, 306, { px: 22, wt: 500, c: 'rgba(196,212,244,.65)' });
      g.save(); g.strokeStyle = 'rgba(255,196,120,.95)'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48, x = 44 + u * 424;
        const y = 640 - (0.25 * u + 0.75 * Math.pow(u, 2.2) + Math.sin(u * 12) * 0.02) * 250;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke(); g.restore();
      for (let i = 0; i < 4; i++) { bar(44, 720 + i * 78, 424, 62, 0.55, 'rgba(255,255,255,.045)'); bar(66, 742 + i * 78, 170, 9, 0.55); bar(66, 760 + i * 78, 110, 8, 0.32); }
    } else if (phase === 4) {
      chrome(0.45);
      text('PRODUK DIGITAL', 44, 170, { px: 20, wt: 700, sp: 6, c: 'rgba(150,178,226,.9)' });
      text('200', 44, 278, { px: 92, wt: 600, fam: 'serif' });
      text('TERJUAL', 236, 274, { px: 21, wt: 700, sp: 4, c: 'rgba(255,196,120,.95)' });
      for (let i = 0; i < 6; i++) {
        const x = 44 + (i % 2) * 218, y = 330 + ((i / 2) | 0) * 210, k = smooth(44.6 + i * 0.35, 45.6 + i * 0.35, t);
        if (k <= 0.01) continue;
        rr(x, y, 200, 186, 20, 'rgba(255,255,255,.05)', k, 'rgba(255,255,255,.09)');
        g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(230,238,255,.9)';
        g.beginPath(); g.roundRect(x + 24, y + 26, 72, 90, 6); g.fill();
        g.fillStyle = 'rgba(120,150,205,.65)';
        for (let r = 0; r < 5; r++) g.fillRect(x + 34, y + 42 + r * 14, 52, 4);
        g.restore();
        bar(x + 24, y + 136, 128, 10, k * 0.6);
        bar(x + 24, y + 156, 84, 8, k * 0.3);
      }
    } else if (phase === 5) {
      chrome(0.3);
      const blink = 0.72 + 0.28 * Math.sin(t * 5.2);
      g.save(); g.globalAlpha = 0.9; g.fillStyle = 'rgba(120,20,18,.20)'; g.fillRect(0, 0, W, H); g.restore();
      rr(44, 220, 424, 300, 30, 'rgba(140,28,24,.35)', 1, 'rgba(255,110,90,.5)');
      text('WASPADA', 256, 300, { px: 22, wt: 700, sp: 8, al: 'center', c: 'rgba(255,170,150,.95)' });
      text('!', 256, 430, { px: 120, wt: 600, fam: 'serif', al: 'center', c: `rgba(255,${Math.round(120 * blink)},${Math.round(100 * blink)},1)` });
      text('Jangan setor uang', 256, 480, { px: 24, wt: 600, al: 'center', c: 'rgba(255,220,214,.9)' });
      for (let i = 0; i < 5; i++) { bar(78, 590 + i * 74, 356, 54, 0.5, 'rgba(255,255,255,.04)'); bar(100, 610 + i * 74, 200, 9, 0.45, 'rgba(255,190,180,.35)'); bar(100, 628 + i * 74, 130, 8, 0.25, 'rgba(255,190,180,.25)'); }
      text('Modus tugas berbayar', 256, 1010, { px: 21, wt: 500, al: 'center', c: 'rgba(255,180,168,.75)' });
    } else {
      chrome(0.5);
      text('10 JUTA PERTAMA', 44, 250, { px: 20, wt: 700, sp: 5, c: 'rgba(255,200,140,.95)' });
      text('Rp10.000.000', 44, 366, { px: 56, wt: 600, fam: 'serif' });
      text('dari HP ini', 46, 408, { px: 24, wt: 500, c: 'rgba(196,212,244,.7)' });
      ['JUAL JASA', 'AFFILIATE', 'PRODUK DIGITAL'].forEach((s, i) => {
        const k = smooth(61 + i * 0.7, 61.6 + i * 0.7, t);
        rr(44, 500 + i * 118, 424, 98, 20, 'rgba(255,255,255,.05)', k, 'rgba(255,255,255,.09)');
        text('0' + (i + 1), 82, 562 + i * 118, { px: 26, wt: 700, fam: 'serif', c: 'rgba(255,196,120,.95)', a: k });
        text(s, 140, 562 + i * 118, { px: 24, wt: 700, a: k });
      });
      text('MULAI HARI INI', 256, 950, { px: 22, wt: 700, sp: 7, al: 'center', c: 'rgba(255,196,120,.95)' });
    }

    /* kilau kaca */
    const sheen = g.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, 'rgba(255,255,255,.055)'); sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.7, 'rgba(255,255,255,.02)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fillRect(0, 0, W, H);
    tex.needsUpdate = true;
  }
  return { canvas: cv, texture: tex, draw };
}
