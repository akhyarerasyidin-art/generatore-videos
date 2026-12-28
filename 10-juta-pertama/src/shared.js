import * as THREE from 'three';

/* ---------- util ---------- */
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = t => Math.pow(clamp(t), 2.2);

export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* kurva linear antar keyframe -> fungsi waktu */
export const curve = keys => v => {
  if (v <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (v <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return lerp(x, y, clamp((v - a) / (b - a))); }
  }
  return keys[keys.length - 1][1];
};
/* kurva dengan easing halus di tiap segmen */
export const scurve = keys => v => {
  if (v <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (v <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return lerp(x, y, smooth(a, b, v)); }
  }
  return keys[keys.length - 1][1];
};

/* --- knob global: animasi & pencahayaan dibaca shader --- */
export const U = {
  uT: { value: 0 },
  uLamp: { value: 1 },     // intensitas sorot lampu meja
  uWin: { value: 1 },      // cahaya jendela (biru malam)
  uScreen: { value: 0 },   // emisi layar HP
  uWarm: { value: 0 },     // cahaya kota mini (keemasan)
  uRed: { value: 0 },      // peringatan
  uBeam: { value: 0.55 },  // kepadatan berkas cahaya lampu
};

/* ---------- kanvas & tekstur ---------- */
export function makeCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
export function toTex(cv, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/* ---------- kayu meja: albedo, roughness, bump (tile seamless) ---------- */
export function woodMaps(seed = 11) {
  const R = rng(seed), W = 2048, H = 2048, np = 6;
  const planks = [];
  for (let i = 0; i < np; i++) planks.push({ y0: (i * H) / np, y1: ((i + 1) * H) / np, tint: 0.82 + R() * 0.34 });
  const grain = [];
  for (let i = 0; i < 2600; i++) {
    const p = planks[(R() * np) | 0];
    grain.push({ y: lerp(p.y0 + 4, p.y1 - 4, R()), amp: 0.8 + R() * 7, f: 0.006 + R() * 0.03, ph: R() * 120,
      w: 0.6 + R() * 2.4, a: 0.02 + R() * 0.13, light: R() < 0.26, x0: -W * 0.5, x1: W * 1.5 });
  }
  const pores = [];
  for (let i = 0; i < 22000; i++) pores.push({ x: R() * W, y: R() * H, w: 1 + R() * 6, h: 0.7 + R() * 1.6, a: 0.03 + R() * 0.12, dark: R() < 0.74 });
  const knots = [];
  for (let i = 0; i < 5; i++) {
    const p = planks[(R() * np) | 0];
    knots.push({ x: 200 + R() * (W - 400), y: lerp(p.y0 + 60, p.y1 - 60, R()), rx: 6 + R() * 13, ry: 22 + R() * 46, rot: R() * 0.4 - 0.2 });
  }
  const grainPath = (g, ctx) => {
    ctx.beginPath();
    for (let x = g.x0; x <= g.x1; x += 12) {
      const y = g.y + Math.sin(x * g.f + g.ph) * g.amp + Math.sin(x * g.f * 2.7 + g.ph * 1.7) * g.amp * 0.34;
      x === g.x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.lineWidth = g.w; ctx.stroke();
  };
  /* albedo */
  const cv = makeCanvas(W, H), c = cv.getContext('2d');
  for (const p of planks) {
    const r = Math.round(104 * p.tint), g2 = Math.round(68 * p.tint), b = Math.round(43 * p.tint);
    c.fillStyle = `rgb(${r},${g2},${b})`;
    c.fillRect(0, p.y0 - 1, W, p.y1 - p.y0 + 2);
    for (let i = 0; i < 40; i++) {
      const y = lerp(p.y0, p.y1, R()), h = 4 + R() * 52;
      c.fillStyle = R() < 0.5 ? `rgba(34,20,11,${0.02 + R() * 0.07})` : `rgba(186,138,92,${0.02 + R() * 0.06})`;
      c.fillRect(0, y, W, h);
    }
  }
  for (const g of grain) { c.strokeStyle = g.light ? `rgba(206,166,118,${g.a})` : `rgba(26,14,7,${g.a})`; grainPath(g, c); }
  for (const knt of knots) {
    c.save(); c.translate(knt.x, knt.y); c.rotate(knt.rot);
    for (let i = 0; i < 18; i++) {
      const f = 1 - i / 18;
      c.beginPath(); c.ellipse(0, 0, knt.rx * f + 2, knt.ry * f + 2, 0, 0, 7);
      c.strokeStyle = `rgba(30,17,9,${0.08 + 0.16 * (1 - f)})`; c.lineWidth = 1.3; c.stroke();
    }
    c.beginPath(); c.ellipse(0, 0, knt.rx * 0.2, knt.ry * 0.2, 0, 0, 7);
    c.fillStyle = 'rgba(24,13,7,.7)'; c.fill(); c.restore();
  }
  for (const p of pores) { c.fillStyle = p.dark ? `rgba(24,13,7,${p.a})` : `rgba(190,150,104,${p.a * 0.65})`; c.fillRect(p.x, p.y, p.w, p.h); }
  /* sambungan papan: alur gelap + kilau tepi */
  for (const p of planks) {
    c.fillStyle = 'rgba(12,7,3,.82)'; c.fillRect(0, p.y1 - 1.6, W, 2.6);
    c.fillStyle = 'rgba(224,190,150,.16)'; c.fillRect(0, p.y1 + 1.0, W, 1.2);
    c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(0, p.y1 + 2.2, W, 5);
  }
  /* roughness */
  const rv = makeCanvas(W, H), rc = rv.getContext('2d');
  rc.fillStyle = '#a8a8a8'; rc.fillRect(0, 0, W, H);
  for (const p of planks) { rc.fillStyle = 'rgba(120,120,120,.35)'; rc.fillRect(0, p.y1 - 2, W, 4); }
  for (const g of grain) { rc.strokeStyle = g.light ? `rgba(214,214,214,${g.a * 1.2})` : `rgba(150,150,150,${g.a * 1.5})`; grainPath(g, rc); }
  for (const knt of knots) { rc.save(); rc.translate(knt.x, knt.y); rc.rotate(knt.rot); rc.beginPath(); rc.ellipse(0, 0, knt.rx, knt.ry, 0, 0, 7); rc.fillStyle = 'rgba(112,112,112,.55)'; rc.fill(); rc.restore(); }
  for (const p of pores) { rc.fillStyle = `rgba(232,232,232,${p.a * 0.85})`; rc.fillRect(p.x, p.y, p.w, p.h); }
  /* bump */
  const bv = makeCanvas(W, H), bc = bv.getContext('2d');
  bc.fillStyle = '#808080'; bc.fillRect(0, 0, W, H);
  for (const p of planks) { bc.fillStyle = 'rgba(30,30,30,.9)'; bc.fillRect(0, p.y1 - 2, W, 4); }
  for (const g of grain) { bc.strokeStyle = `rgba(46,46,46,${Math.min(0.55, g.a * 2.4)})`; grainPath(g, bc); }
  for (const knt of knots) { bc.save(); bc.translate(knt.x, knt.y); bc.rotate(knt.rot); bc.beginPath(); bc.ellipse(0, 0, knt.rx, knt.ry, 0, 0, 7); bc.fillStyle = 'rgba(40,40,40,.7)'; bc.fill(); bc.restore(); }
  for (const p of pores) { bc.fillStyle = `rgba(28,28,28,${p.a * 2})`; bc.fillRect(p.x, p.y, p.w, p.h); }
  return { map: toTex(cv, { repeat: [2, 2] }), rough: toTex(rv, { srgb: false, repeat: [2, 2] }), bump: toTex(bv, { srgb: false, repeat: [2, 2] }) };
}

/* ---------- dinding: plester gelap malam ---------- */
export function wallMaps(seed = 5) {
  const R = rng(seed), W = 1024, H = 1024;
  const cv = makeCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#3d4049'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    const x = R() * W, y = R() * H, r = 20 + R() * 190;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const dark = R() < 0.55;
    g.addColorStop(0, dark ? `rgba(38,40,47,${0.10 + R() * 0.16})` : `rgba(84,88,98,${0.06 + R() * 0.12})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = R() < 0.5 ? `rgba(24,26,32,${0.03 + R() * 0.09})` : `rgba(120,124,134,${0.02 + R() * 0.07})`;
    c.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 3);
  }
  const rv = makeCanvas(W, H), rc = rv.getContext('2d');
  rc.fillStyle = '#e6e6e6'; rc.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) { rc.fillStyle = `rgba(200,200,200,${0.05 + R() * 0.2})`; rc.fillRect(R() * W, R() * H, 2 + R() * 5, 2 + R() * 5); }
  const bv = makeCanvas(W, H), bc = bv.getContext('2d');
  bc.fillStyle = '#808080'; bc.fillRect(0, 0, W, H);
  for (let i = 0; i < 30000; i++) { bc.fillStyle = `rgba(${R() < 0.5 ? 40 : 210},${R() < 0.5 ? 40 : 210},${R() < 0.5 ? 40 : 210},${0.05 + R() * 0.12})`; bc.fillRect(R() * W, R() * H, 1 + R() * 4, 1 + R() * 4); }
  return { map: toTex(cv, { repeat: [2, 1.2] }), rough: toTex(rv, { srgb: false, repeat: [2, 1.2] }), bump: toTex(bv, { srgb: false, repeat: [2, 1.2] }) };
}

/* ---------- plester/beton untuk fasad bangunan & properti ---------- */
export function plasterTexture(seed = 17, base = [244, 241, 235], amt = 1) {
  const R = rng(seed), W = 512, H = 512;
  const cv = makeCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 700; i++) {
    const x = R() * W, y = R() * H, r = 8 + R() * 90;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const d = R() < 0.55;
    g.addColorStop(0, d ? `rgba(120,114,104,${0.03 + R() * 0.05 * amt})` : `rgba(255,253,246,${0.03 + R() * 0.06 * amt})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = R() < 0.5 ? `rgba(90,84,74,${0.02 + R() * 0.05})` : `rgba(255,255,250,${0.02 + R() * 0.05})`;
    c.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2);
  }
  return toTex(cv, { repeat: [1, 1] });
}

/* ---------- pemandangan malam di luar jendela ---------- */
export function nightCityTexture(seed = 21) {
  const R = rng(seed), W = 1600, H = 1000;
  const cv = makeCanvas(W, H), c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#060910'); g.addColorStop(0.45, '#0b1220'); g.addColorStop(0.72, '#16202f'); g.addColorStop(1, '#0d1119');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  /* bulan pucat + halo */
  const mx = W * 0.74, my = H * 0.22;
  const halo = c.createRadialGradient(mx, my, 4, mx, my, 190);
  halo.addColorStop(0, 'rgba(196,214,255,.55)'); halo.addColorStop(0.25, 'rgba(140,166,214,.14)'); halo.addColorStop(1, 'rgba(120,150,200,0)');
  c.fillStyle = halo; c.beginPath(); c.arc(mx, my, 190, 0, 7); c.fill();
  c.fillStyle = 'rgba(226,234,248,.85)'; c.beginPath(); c.arc(mx, my, 26, 0, 7); c.fill();
  /* silhouette gedung */
  for (let layer = 0; layer < 3; layer++) {
    const base = H * (0.76 + layer * 0.05);
    let x = -60;
    while (x < W + 80) {
      const w = 40 + R() * (layer === 0 ? 120 : 90), h = (layer === 0 ? 90 : layer === 1 ? 170 : 260) * (0.45 + R());
      const top = base - h;
      c.fillStyle = ['#0a0f18', '#080c13', '#05080d'][layer];
      c.fillRect(x, top, w, H - top);
      /* jendela menyala */
      const cols = Math.max(1, Math.floor(w / 13)), rows = Math.max(2, Math.floor(h / 15));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        if (R() > (layer === 0 ? 0.42 : 0.3)) continue;
        const warm = R() < 0.72;
        c.fillStyle = warm ? `rgba(255,198,124,${0.25 + R() * 0.6})` : `rgba(180,214,255,${0.2 + R() * 0.45})`;
        c.fillRect(x + 4 + i * 13, top + 6 + j * 15, 4.5, 5.5);
      }
      x += w + 6 + R() * 22;
    }
  }
  /* bokeh lampu jauh */
  for (let i = 0; i < 130; i++) {
    const x = R() * W, y = H * (0.62 + R() * 0.3), r = 4 + R() * 22;
    const warm = R() < 0.6;
    const bg = c.createRadialGradient(x, y, 0, x, y, r);
    bg.addColorStop(0, warm ? 'rgba(255,206,142,.5)' : 'rgba(170,206,255,.42)');
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = bg; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  /* kabut bawah */
  const hz = c.createLinearGradient(0, H * 0.62, 0, H);
  hz.addColorStop(0, 'rgba(30,44,66,0)'); hz.addColorStop(1, 'rgba(46,64,90,.55)');
  c.fillStyle = hz; c.fillRect(0, H * 0.62, W, H * 0.38);
  return toTex(cv);
}

/* ---------- kertas / buku catatan ---------- */
export function paperTexture(seed = 3, { ruled = true, lines = 26 } = {}) {
  const R = rng(seed), W = 768, H = 1024;
  const cv = makeCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = '#efe7d6'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 7000; i++) { c.fillStyle = `rgba(${R() < 0.5 ? 120 : 255},${R() < 0.5 ? 110 : 250},${R() < 0.5 ? 96 : 235},${0.02 + R() * 0.05})`; c.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 3); }
  if (ruled) {
    c.strokeStyle = 'rgba(96,126,160,.30)'; c.lineWidth = 1.6;
    for (let i = 1; i < lines; i++) { const y = 90 + i * ((H - 130) / lines); c.beginPath(); c.moveTo(48, y); c.lineTo(W - 44, y); c.stroke(); }
    c.strokeStyle = 'rgba(190,90,80,.35)'; c.beginPath(); c.moveTo(64, 60); c.lineTo(64, H - 40); c.stroke();
    /* coretan pensil samar */
    for (let i = 0; i < 16; i++) {
      const y = 120 + i * ((H - 180) / 16) + R() * 10, x = 92 + R() * 60;
      c.strokeStyle = `rgba(48,52,66,${0.22 + R() * 0.3})`; c.lineWidth = 1.4 + R() * 1.3;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 1; k < 7; k++) c.lineTo(x + k * (26 + R() * 34), y + Math.sin(k * 1.7 + i) * 2.4);
      c.stroke();
    }
  }
  return toTex(cv);
}

/* ---------- cover buku catatan (kain) ---------- */
export function clothTexture(seed = 9, base = [46, 54, 52]) {
  const R = rng(seed), W = 512, H = 512;
  const cv = makeCanvas(W, H), c = cv.getContext('2d');
  c.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 12000; i++) {
    const v = R();
    c.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.04 + R() * 0.1})` : `rgba(255,255,255,${0.02 + R() * 0.06})`;
    c.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 2);
  }
  c.strokeStyle = 'rgba(0,0,0,.13)'; c.lineWidth = 1;
  for (let i = 0; i < W; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < H; i += 4) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
  return toTex(cv);
}

/* bulat lembut untuk bayangan kontak & glow */
export function blobTexture(inner = 0.85) {
  const S = 256, cv = makeCanvas(S, S), c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, S * 0.06, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, `rgba(0,0,0,${inner})`); g.addColorStop(0.45, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.needsUpdate = true; return t;
}
export function glowTexture() {
  const S = 256, cv = makeCanvas(S, S), c = cv.getContext('2d');
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.5);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,238,208,.55)'); g.addColorStop(1, 'rgba(255,220,170,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.needsUpdate = true; return t;
}

/* noise GLSL kecil untuk shader */
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5;} return s; }
`;
