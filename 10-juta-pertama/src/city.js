import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, clamp, lerp, smooth, ease, rng, makeCanvas, toTex, plasterTexture, glowTexture } from './shared.js';

/* ---------- helper geometri berwarna ---------- */
const col = c => new THREE.Color(c);
function paint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, a = new Float32Array(n * 3), k = col(c);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const box = (w, h, d, c, x = 0, y = 0, z = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const rbox = (w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  return paint(g.translate(x, y + h / 2, z), c);
};
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, s = 14) => paint(new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y + h / 2, z), c);
const sph = (r, c, x, y, z, s = 12) => paint(new THREE.SphereGeometry(r, s, s).translate(x, y, z), c);

export const LAYOUT = {
  services: [
    { x: -0.158, z: -0.052, w: 0.058, d: 0.048, h: 0.058, t0: 13.9, kind: 'studio', rot: 0.62 },
    { x: -0.224, z: 0.030, w: 0.050, d: 0.044, h: 0.046, t0: 14.35, kind: 'studio', rot: 0.34 },
    { x: -0.122, z: 0.084, w: 0.046, d: 0.038, h: 0.036, t0: 14.8, kind: 'shop', rot: 0.42 },
  ],
  affiliate: [
    { x: 0.158, z: -0.060, w: 0.060, d: 0.046, h: 0.052, t0: 28.5, kind: 'shop', rot: -0.18 },
    { x: 0.228, z: 0.030, w: 0.048, d: 0.042, h: 0.046, t0: 29.0, kind: 'shop', rot: 0.22 },
    { x: 0.128, z: 0.064, w: 0.044, d: 0.034, h: 0.030, t0: 29.5, kind: 'kiosk', rot: -0.06 },
  ],
  digital: [
    { x: 0.192, z: 0.188, w: 0.070, d: 0.050, h: 0.036, t0: 43.9, kind: 'rack', rot: 0.10 },
    { x: 0.252, z: 0.132, w: 0.042, d: 0.038, h: 0.058, t0: 44.4, kind: 'tower', rot: -0.15 },
  ],
  warn: { x: -0.196, z: 0.188, w: 0.052, d: 0.046, h: 0.082, t0: 15.0, kind: 'tower', rot: 0.10, grp: 'warn' },
};

const WALL_COLS = ['#bcb2a3', '#b0a696', '#a89e8f', '#c2b9a9', '#9f968a'];
const ROOF_COLS = ['#3a3b3d', '#443f39', '#33353a', '#3f423f'];

export function buildCity(scene, { blobMat }) {
  const G = new THREE.Group(); scene.add(G);
  const rnd = rng(31337);

  const facTex = plasterTexture(17);
  const matBody = new THREE.MeshStandardMaterial({ vertexColors: true, map: facTex, roughness: 0.80, metalness: 0.04 });
  const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true });
  const matRoad = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.80, metalness: 0.02 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xd9a94a, metalness: 1, roughness: 0.28, envMapIntensity: 1.5 });
  const matCard = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 });
  const pcv = makeCanvas(64, 84), pc = pcv.getContext('2d');
  pc.fillStyle = '#f4eee1'; pc.fillRect(0, 0, 64, 84);
  pc.fillStyle = '#c8bda6'; pc.fillRect(0, 0, 64, 7);
  pc.fillStyle = 'rgba(120,110,96,.55)';
  for (let i = 0; i < 9; i++) pc.fillRect(7, 18 + i * 6.4, 50 - (i % 3) * 9, 1.6);
  pc.fillStyle = 'rgba(150,120,80,.8)'; pc.fillRect(7, 74, 22, 3);
  const paperTex = toTex(pcv, { repeat: [1, 1] });
  const matPaper = new THREE.MeshStandardMaterial({ color: 0xffffff, map: paperTex, roughness: 0.90, metalness: 0 });
  const matMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.75 });

  /* tekstur jendela (kaca + kusen gelap) */
  const wcv = makeCanvas(64, 64), wc = wcv.getContext('2d');
  wc.fillStyle = '#2d2a26'; wc.fillRect(0, 0, 64, 64);
  const wg = wc.createLinearGradient(0, 6, 0, 58);
  wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.55, '#e8dcc6'); wg.addColorStop(1, '#b9a88c');
  wc.fillStyle = wg; wc.fillRect(7, 7, 50, 50);
  wc.fillStyle = 'rgba(40,34,26,.85)'; wc.fillRect(30, 7, 4, 50); wc.fillRect(7, 29, 50, 3);
  const winTex = toTex(wcv, { repeat: [1, 1] });
  const matWin = new THREE.MeshBasicMaterial({ color: 0xffffff, map: winTex, side: THREE.DoubleSide, toneMapped: true });

  const grow = [];
  const addGrow = (obj, x, z, t0, blobSpec) => {
    obj.position.set(x, 0, z);
    G.add(obj);
    let blob = null;
    if (blobSpec) {
      blob = new THREE.Mesh(new THREE.PlaneGeometry(blobSpec[0], blobSpec[1]).rotateX(-Math.PI / 2), blobMat.clone());
      blob.material.opacity = 0;
      blob.position.set(x, 0.0012, z);
      blob.renderOrder = 2;
      G.add(blob);
    }
    const it = { obj, x, z, t0, blob, target: blobSpec ? blobSpec[2] : 0 };
    grow.push(it);
    return it;
  };

  /* ---------- jalan ---------- */
  const roads = [];
  function road(x1, z1, x2, z2, w, t0) {
    const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const g = new THREE.Group();
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0006, len), matRoad);
    strip.position.y = 0.0003; strip.receiveShadow = true; g.add(strip);
    const line = new THREE.Mesh(paint(new THREE.BoxGeometry(0.0006, 0.0002, len * 0.92).translate(0, 0.0008, 0), '#6e5230'), matGlow);
    g.add(line);
    g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    g.rotation.y = Math.atan2(dx, dz);
    G.add(g);
    roads.push({ g, t0 });
  }
  road(-0.038, 0.004, -0.120, -0.030, 0.0068, 9.8);
  road(0.038, 0.004, 0.128, -0.030, 0.0068, 10.1);
  road(-0.014, 0.076, -0.130, 0.170, 0.0064, 10.4);
  road(0.018, 0.076, 0.140, 0.170, 0.0064, 10.7);
  road(-0.120, -0.030, -0.165, -0.108, 0.0060, 17.2);
  road(0.128, -0.030, 0.175, -0.116, 0.0060, 30.2);

  /* ---------- generator bangunan ---------- */
  let bodyParts = [], glowParts = [], winRecs = [];
  const win = (x, y, z, ry, w, h, ta, kind = 'warm') => {
    /* geser sedikit ke luar bidang dinding supaya tidak tertelan geometri */
    const off = 0.0007;
    const dx = Math.abs(Math.sin(ry)) > 0.5 ? Math.sign(Math.sin(ry)) * off : 0;
    const dz = Math.abs(Math.cos(ry)) > 0.5 ? Math.sign(Math.cos(ry)) * off : 0;
    winRecs.push({ x: x + dx, y, z: z + dz, ry, w, h, ta, kind });
  };

  function shell(cfg, wallC, roofC, openFront = true) {
    const { w, d, h } = cfg, t = 0.0032;
    bodyParts.push(box(w + 0.003, 0.0042, d + 0.003, '#6d675e', 0, 0, 0));      // plinth
    bodyParts.push(box(w, 0.0018, d, '#91897d', 0, 0.0030, 0));                 // lantai
    bodyParts.push(box(w, h, t, wallC, 0, 0, -d / 2 + t / 2));                  // belakang
    bodyParts.push(box(t, h, d, wallC, -w / 2 + t / 2, 0, 0));
    bodyParts.push(box(t, h, d, wallC, w / 2 - t / 2, 0, 0));
    if (!openFront) bodyParts.push(box(w, h, t, wallC, 0, 0, d / 2 - t / 2));
    /* pita lantai & cornice */
    if (h > 0.040) bodyParts.push(box(w + 0.0016, 0.0016, d + 0.0016, '#e4dccd', 0, h * 0.56, 0));
    bodyParts.push(box(w + 0.0024, 0.0020, d + 0.0024, '#efe8d9', 0, h - 0.0024, 0));
    /* atap: slab lebih + parapet */
    bodyParts.push(box(w + 0.0055, 0.0028, d + 0.0055, roofC, 0, h, 0));
    const ph = 0.0032, pw = w + 0.0055, pd = d + 0.0055;
    bodyParts.push(box(pw, ph, 0.0016, roofC, 0, h + 0.0028, pd / 2 - 0.0008));
    bodyParts.push(box(pw, ph, 0.0016, roofC, 0, h + 0.0028, -pd / 2 + 0.0008));
    bodyParts.push(box(0.0016, ph, pd, roofC, -pw / 2 + 0.0008, h + 0.0028, 0));
    bodyParts.push(box(0.0016, ph, pd, roofC, pw / 2 - 0.0008, h + 0.0028, 0));
    /* unit atap */
    bodyParts.push(box(0.0088, 0.0034, 0.0072, '#8e8b83', w * 0.20, h + 0.0028, -d * 0.18));
    bodyParts.push(box(0.010, 0.0014, 0.0082, '#6f6c65', w * 0.20, h + 0.0062, -d * 0.18));
    bodyParts.push(cyl(0.0011, 0.0011, 0.0075, '#5d5a54', -w * 0.30, h + 0.0028, d * 0.20, 8));
    if (openFront) {
      bodyParts.push(box(0.0020, h, 0.0020, '#e8e0d0', -w / 2 + 0.0010, 0, d / 2 - 0.0010));
      bodyParts.push(box(0.0020, h, 0.0020, '#e8e0d0', w / 2 - 0.0010, 0, d / 2 - 0.0010));
      bodyParts.push(box(w, 0.0020, 0.0020, '#e8e0d0', 0, h - 0.0020, d / 2 - 0.0010));
      /* panel lampu plafon: interior terasa hidup */
      glowParts.push(paint(new THREE.BoxGeometry(w * 0.50, 0.0006, d * 0.52).translate(0, h - 0.0034, 0), '#ffd7a0'));
    }
  }

  function deskInside(x, z, w = 0.020, d = 0.009, screen = '#9fe0ff') {
    const topY = 0.0118;
    bodyParts.push(box(w, 0.0018, d, '#b3a894', x, topY, z));
    bodyParts.push(box(w * 0.9, 0.0014, d * 0.8, '#8f877a', x, topY - 0.0016, z));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bodyParts.push(box(0.0011, topY, 0.0011, '#7c746a', x + sx * (w / 2 - 0.0018), 0, z + sz * (d / 2 - 0.0014)));
    /* monitor */
    bodyParts.push(box(0.0110, 0.0074, 0.0008, '#14161a', x, topY + 0.0044, z - d / 2 + 0.0038));
    bodyParts.push(box(0.0015, 0.0030, 0.0015, '#2b2f36', x, topY + 0.0018, z - d / 2 + 0.0050));
    glowParts.push(paint(new THREE.BoxGeometry(0.0098, 0.0064, 0.0004).translate(x, topY + 0.0048, z - d / 2 + 0.0043), screen));
    /* keyboard & kertas */
    bodyParts.push(box(0.0072, 0.0006, 0.0024, '#2f3238', x, topY + 0.0002, z + 0.0006));
    bodyParts.push(box(0.0030, 0.0003, 0.0040, '#e9e1d0', x + w * 0.28, topY + 0.00025, z + 0.0006));
    /* kursi */
    bodyParts.push(box(0.0058, 0.0052, 0.0058, '#2e3138', x, 0.0, z + 0.0042));
    bodyParts.push(box(0.0058, 0.0016, 0.0034, '#3a3e46', x, 0.0058, z + 0.0060));
    bodyParts.push(box(0.0010, 0.0030, 0.0010, '#4a4e57', x, 0.0016, z + 0.0042));
  }

  const kinds = {
    studio(cfg, wallC, roofC) {
      shell(cfg, wallC, roofC, true);
      const { w, d, h } = cfg;
      /* panel dinding belakang */
      bodyParts.push(box(w * 0.6, h * 0.5, 0.0006, '#c8bda9', 0, 0.012, -d / 2 + 0.0038));
      deskInside(-w * 0.23, 0.001, 0.019, 0.0092, '#ffcf8f');
      deskInside(w * 0.23, 0.001, 0.017, 0.0092, '#a8d8ff');
      /* tanaman + rak kecil */
      bodyParts.push(cyl(0.0020, 0.0026, 0.0024, '#7d5638', w * 0.38, 0.004, d * 0.28));
      bodyParts.push(sph(0.0030, '#41593a', w * 0.38, 0.0084, d * 0.28));
      bodyParts.push(box(w * 0.28, 0.0012, 0.005, '#a89d8a', -w * 0.25, h * 0.72, -d * 0.32));
      /* lampu gantung */
      bodyParts.push(box(0.0006, 0.006, 0.0006, '#4a4640', 0, h - 0.006, 0));
      glowParts.push(paint(new THREE.BoxGeometry(0.0072, 0.0007, 0.0014).translate(0, h - 0.0065, 0), '#ffe0ad'));
      /* papan nama menyala */
      glowParts.push(paint(new THREE.BoxGeometry(w * 0.40, 0.0026, 0.0004).translate(0, h - 0.0115, d / 2 - 0.0008), '#ffbe77'));
      if (h > 0.040) for (let i = 0; i < 2; i++) win(-w * 0.24 + i * w * 0.44, h - 0.0105, d / 2 - 0.0002, 0, 0.0056, 0.0044, cfg.t0 + 0.9 + i * 0.15, i ? 'cool' : 'warm');
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) win(s * (w / 2 - 0.0002), 0.013 + i * 0.0125, -d * 0.16, s * Math.PI / 2, 0.0042, 0.0050, cfg.t0 + 1.1 + i * 0.2, 'warm');
    },
    shop(cfg, wallC, roofC) {
      shell(cfg, wallC, roofC, true);
      const { w, d, h } = cfg;
      const awn = ['#8e3b2c', '#38605a', '#7a5027'][Math.abs(Math.round(cfg.x * 1000)) % 3];
      /* rak dalam */
      for (let r = 0; r < 2; r++) {
        bodyParts.push(box(w * 0.78, 0.0013, 0.0055, '#b8ab95', 0, 0.0062 + r * 0.0105, -d * 0.15));
        for (let i = 0; i < 5; i++) {
          const c = ['#b8644a', '#3f7062', '#b79448', '#6c5680', '#a04c46'][i];
          bodyParts.push(box(0.0032, 0.0038, 0.0032, c, -w * 0.30 + i * (w * 0.15), 0.0075 + r * 0.0105, -d * 0.15));
        }
      }
      /* meja kasir + layar */
      bodyParts.push(box(0.011, 0.0075, 0.0065, '#7a5c42', w * 0.24, 0, d * 0.10));
      bodyParts.push(box(0.005, 0.0036, 0.0006, '#c9c1b0', w * 0.24, 0.0088, d * 0.10 + 0.0037));
      glowParts.push(paint(new THREE.BoxGeometry(0.0044, 0.0028, 0.0003).translate(w * 0.24, 0.0090, d * 0.10 + 0.0041), '#8fe6c0'));
      /* papan nama toko gelap dengan huruf menyala */
      bodyParts.push(box(w * 0.70, 0.0072, 0.0012, '#2c2a28', 0, h - 0.0048, d / 2 + 0.0006));
      for (let i = 0; i < 4; i++) glowParts.push(paint(new THREE.BoxGeometry(w * 0.11, 0.0018, 0.0003).translate(-w * 0.24 + i * w * 0.16, h - 0.0044, d / 2 + 0.0013), '#ffc47a'));
      glowParts.push(paint(new THREE.BoxGeometry(w * 0.72, 0.0026, 0.0004).translate(0, 0.0024, d / 2 - 0.0008), '#ffcf8d'));
      /* peti di depan */
      bodyParts.push(box(0.0062, 0.0048, 0.0055, '#8a6a4a', -w * 0.36, 0, d * 0.20));
      bodyParts.push(box(0.0052, 0.0040, 0.0048, '#7d6144', -w * 0.36, 0.0048, d * 0.20));
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) win(s * (w / 2 - 0.0002), 0.014 + i * 0.0115, -d * 0.10, s * Math.PI / 2, 0.0040, 0.0046, cfg.t0 + 1.2 + i * 0.2, i ? 'cool' : 'warm');
    },
    rack(cfg, wallC, roofC) {
      const { w, d, h } = cfg, t = 0.0032;
      /* rak terbuka: tanpa atap agar tumpukan dokumen terbaca */
      bodyParts.push(box(w + 0.003, 0.0042, d + 0.003, '#6d675e', 0, 0, 0));
      bodyParts.push(box(w, 0.0018, d, '#a49b8c', 0, 0.0030, 0));
      bodyParts.push(box(w, h * 0.82, t, wallC, 0, 0, -d / 2 + t / 2));
      bodyParts.push(box(t, h * 0.82, d, wallC, -w / 2 + t / 2, 0, 0));
      bodyParts.push(box(t, h * 0.82, d, wallC, w / 2 - t / 2, 0, 0));
      /* tiang sudut depan */
      for (const sx of [-1, 1]) bodyParts.push(box(0.0022, h * 0.86, 0.0022, '#8f8677', sx * (w / 2 - 0.0012), 0, d / 2 - 0.0012));
      bodyParts.push(box(w + 0.0016, 0.0022, 0.0018, '#d8cfbe', 0, h * 0.82 - 0.0016, d / 2 - 0.0011));
      /* papan rak */
      for (let s2 = 0; s2 < 2; s2++) {
        const z = -d * 0.16 + s2 * d * 0.32;
        for (let r = 0; r < 3; r++) {
          const y = 0.010 + r * 0.0082;
          bodyParts.push(box(w * 0.80, 0.0012, 0.0076, '#8b8377', 0, y, z));
        }
      }
      glowParts.push(paint(new THREE.BoxGeometry(w * 0.52, 0.0026, 0.0004).translate(0, h * 0.82 - 0.0060, -d / 2 + 0.0026), '#bfe4ff'));
    },
    tower(cfg, wallC, roofC) {
      shell(cfg, wallC, roofC, false);
      const { w, d, h } = cfg;
      const cols = Math.max(2, Math.round(w / 0.0102)), rows = Math.max(2, Math.round((h - 0.016) / 0.0102));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = -w / 2 + (i + 0.5) * (w / cols), y = 0.010 + j * ((h - 0.022) / rows);
        const ww = w / cols * (0.44 + rnd() * 0.20);
        const k1 = rnd() < 0.24 ? 'dark' : (rnd() < 0.62 ? 'warm' : 'cool');
        const k2 = rnd() < 0.28 ? 'dark' : (rnd() < 0.62 ? 'warm' : 'cool');
        win(x, y, d / 2 - 0.0002, 0, ww, 0.0050, cfg.t0 + 1.0 + rnd() * 1.8, k1);
        win(x, y, -d / 2 + 0.0002, Math.PI, ww, 0.0050, cfg.t0 + 1.2 + rnd() * 1.8, k2);
      }
      for (const s of [-1, 1]) for (let j = 0; j < rows; j++) win(s * (w / 2 - 0.0002), 0.010 + j * ((h - 0.022) / rows), 0, s * Math.PI / 2, d / cols * (0.42 + rnd() * 0.2), 0.0048, cfg.t0 + 1.0 + rnd() * 2.0, rnd() < 0.22 ? 'dark' : 'warm');
      bodyParts.push(cyl(0.0046, 0.0046, 0.0068, '#75726b', w * 0.22, h + 0.0056, -d * 0.2));
      for (const sx of [-0.28, -0.05]) bodyParts.push(box(0.0072, 0.0034, 0.0058, '#84817a', w * sx, h + 0.0056, d * 0.16));
      bodyParts.push(box(0.0016, 0.0095, 0.0016, '#6a665f', -w * 0.34, h + 0.0056, d * 0.24));
      glowParts.push(paint(new THREE.SphereGeometry(0.0010, 8, 6).translate(-w * 0.34, h + 0.0155, d * 0.24), '#ff5a4a'));
      /* kanopi pintu masuk */
      bodyParts.push(box(w * 0.34, 0.0016, 0.0085, '#3c3f42', 0, 0.0105, d / 2 + 0.0035));
      glowParts.push(paint(new THREE.BoxGeometry(w * 0.16, 0.0062, 0.0004).translate(0, 0.0075, d / 2 - 0.0001), '#ffcb8b'));
    },
    kiosk(cfg, wallC, roofC) {
      shell(cfg, wallC, roofC, true);
      const { w, d, h } = cfg;
      bodyParts.push(box(0.010, 0.0085, 0.006, '#7a5c42', 0, 0, d * 0.10));
      glowParts.push(paint(new THREE.BoxGeometry(w * 0.44, 0.0024, 0.0004).translate(0, h - 0.0095, d / 2 - 0.0008), '#ffd08a'));
      deskInside(0, -0.002, 0.016, 0.008, '#ffd9a0');
      win(w / 2 - 0.0002, 0.012, 0, Math.PI / 2, 0.0040, 0.0044, cfg.t0 + 1.4, 'warm');
    },
  };

  /* bangunan pelengkap: mengisi kota supaya tidak terasa kosong */
  const extra = [
    { x: -0.288, z: -0.148, w: 0.046, d: 0.040, h: 0.068, t0: 18.4, kind: 'tower', rot: 0.22 },
    { x: 0.286, z: -0.138, w: 0.050, d: 0.038, h: 0.046, t0: 19.2, kind: 'shop', rot: -0.24 },
    { x: -0.100, z: 0.212, w: 0.038, d: 0.032, h: 0.024, t0: 21.0, kind: 'kiosk', rot: 0.30 },
    { x: -0.044, z: 0.286, w: 0.040, d: 0.032, h: 0.024, t0: 22.2, kind: 'kiosk', rot: 0.12 },
    { x: 0.290, z: 0.206, w: 0.040, d: 0.034, h: 0.034, t0: 44.6, kind: 'kiosk', rot: -0.30 },
  ];
  const all = [...LAYOUT.services, ...LAYOUT.affiliate, ...LAYOUT.digital, LAYOUT.warn, ...extra];
  const buildings = [];
  const winMeshes = [];
  const winData = [];
  const dummy = new THREE.Object3D();

  all.forEach((cfg, i) => {
    bodyParts = []; glowParts = []; winRecs = [];
    kinds[cfg.kind](cfg, WALL_COLS[i % WALL_COLS.length], ROOF_COLS[i % ROOF_COLS.length]);

    const grp = new THREE.Group();
    const bodyMesh = new THREE.Mesh(mergeGeometries(bodyParts), matBody);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; grp.add(bodyMesh);
    let glowMesh = null;
    if (glowParts.length) { glowMesh = new THREE.Mesh(mergeGeometries(glowParts), matGlow); grp.add(glowMesh); }
    if (winRecs.length) {
      const wm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), matWin, winRecs.length);
      wm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      wm.frustumCulled = false;
      winRecs.forEach((r, k) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, r.ry, 0);
        dummy.scale.set(r.w, r.h, 1);
        dummy.updateMatrix();
        wm.setMatrixAt(k, dummy.matrix);
        wm.setColorAt(k, new THREE.Color(0, 0, 0));
      });
      wm.instanceMatrix.needsUpdate = true;
      grp.add(wm);
      winMeshes.push(wm);
      winData.push({ mesh: wm, recs: winRecs, grp: cfg.grp || '' });
    }
    grp.rotation.y = cfg.rot || 0;
    grp.userData.cfg = cfg;
    grp.userData.glow = glowMesh;
    grp.userData.win = winMeshes.length ? winMeshes[winMeshes.length - 1] : null;
    addGrow(grp, cfg.x, cfg.z, cfg.t0, [cfg.w * 1.9, cfg.d * 1.9, 0.5]);
    buildings.push(grp);
  });

  /* ---------- kotak pesanan (dengan lakban) ---------- */
  const boxCount = 150;
  const parcelGeo = mergeGeometries([
    paint(new THREE.BoxGeometry(1, 1, 1), '#ffffff'),
    paint(new THREE.BoxGeometry(0.20, 1.004, 1.004), '#ffffff'),
  ]);
  /* vertex color: kardus 1.0, lakban lebih terang */
  {
    const cA = boxColor(1.0), cP = boxColor(1.45);
    const arr = parcelGeo.attributes.color.array;
    const per = arr.length / 2;
    for (let i = 0; i < arr.length / 3; i++) {
      const k = i * 3;
      const src = i < per / 3 ? cA : cP;
      arr[k] = src.r; arr[k + 1] = src.g; arr[k + 2] = src.b;
    }
  }
  function boxColor(m) { return new THREE.Color(1.0 * m, 1.0 * m, 1.0 * m); }
  const boxMesh = new THREE.InstancedMesh(parcelGeo, matCard, boxCount);
  boxMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boxMesh.castShadow = true; boxMesh.receiveShadow = true; boxMesh.frustumCulled = false;
  const boxes = [];
  {
    const rb = rng(99);
    let n = 0;
    for (let s = 0; s < 40 && n < boxCount; s++) {
      const gx = s % 8, gz = (s / 8) | 0;
      const cx = 0.020 + gx * 0.0152 + (rb() - 0.5) * 0.0042;
      const cz = 0.158 + gz * 0.0212 + (rb() - 0.5) * 0.0042;
      const stack = 1 + ((rb() * 3) | 0);
      for (let k = 0; k < stack && n < boxCount; k++, n++) {
        const sz = 0.0058 + rb() * 0.0030;
        boxes.push({
          x: cx, z: cz,
          y: 0.0008 + k * (sz * 0.92), sx: sz, sy: sz * (0.60 + rb() * 0.24), sz2: sz * (0.88 + rb() * 0.26),
          rot: (rb() - 0.5) * 0.34, ta: 20.4 + s * 0.16 + k * 0.04, tint: 0.80 + rb() * 0.30,
        });
      }
    }
    for (let i = 0; i < boxCount; i++) boxMesh.setColorAt(i, new THREE.Color(1, 1, 1));
  }
  boxMesh.count = boxes.length;
  { const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < boxCount; i++) boxMesh.setMatrixAt(i, z); }
  G.add(boxMesh);

  /* ---------- koin ---------- */
  const coinCount = 40;
  const coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.0008, 20), matGold, coinCount);
  coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  coinMesh.castShadow = true; coinMesh.frustumCulled = false; coinMesh.visible = false;
  G.add(coinMesh);
  const coinPaths = [];
  {
    const rc = rng(555);
    for (let i = 0; i < coinCount; i++) {
      const shop = LAYOUT.affiliate[(rc() * 3) | 0];
      coinPaths.push({
        a: V(shop.x + (rc() - 0.5) * 0.02, 0.013, shop.z + 0.006),
        b: V(0.045 + (rc() - 0.5) * 0.02, 0.005, 0.0 + (rc() - 0.5) * 0.05),
        h: 0.020 + rc() * 0.020, phase: rc(), speed: 0.17 + rc() * 0.1, spin: rc() * 6.28,
      });
    }
  }

  /* ---------- dokumen digital ---------- */
  const docCount = 24;
  const docMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0112, 0.0006, 0.0142), matPaper, docCount);
  docMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  docMesh.castShadow = true; docMesh.receiveShadow = true; docMesh.frustumCulled = false; docMesh.visible = false;
  G.add(docMesh);
  const docs = [];
  {
    const rd = rng(2024);
    for (let i = 0; i < docCount; i++) {
      const row = (i / 8) | 0, side = ((i / 4) | 0) % 2, slot = i % 4;
      docs.push({
        rack: true,
        x: 0.1700 + slot * 0.0140 + (rd() - 0.5) * 0.0014,
        z: 0.1800 + side * 0.0160 + (rd() - 0.5) * 0.0012,
        y: 0.0112 + row * 0.0082 + (slot % 2) * 0.0007,
        rot: (rd() - 0.5) * 0.16,
        ta: 44.9 + i * 0.14, rise: true,
      });
    }
  }

  /* ---------- pot tanaman & peti kecil ---------- */
  const propParts = [];
  [[-0.056, 0.146, 1], [0.062, 0.150, 0], [-0.180, 0.132, 1], [0.176, 0.150, 0]].forEach(([x, z, f]) => {
    propParts.push(box(0.0085, 0.0060, 0.0085, '#5d5148', x, 0, z));
    propParts.push(sph(0.0040, f ? '#3f5a35' : '#48663d', x, 0.0088, z, 8));
  });
  propParts.push(box(0.010, 0.0075, 0.0075, '#7c6144', -0.246, 0, -0.072));
  propParts.push(box(0.0085, 0.0060, 0.0065, '#8a6c4b', -0.246, 0.0075, -0.072));
  propParts.push(box(0.009, 0.007, 0.0068, '#75593f', 0.232, 0, 0.086));
  const props = new THREE.Mesh(mergeGeometries(propParts), matBody);
  props.castShadow = true; props.receiveShadow = true;
  addGrow(props, 0, 0, 20.8);

  /* ---------- tiang lampu + pohon ---------- */
  const postParts = [], postGlow = [];
  [[-0.085, 0.052], [0.086, 0.050], [-0.112, 0.140], [0.118, 0.142], [0.010, 0.096], [-0.048, 0.176], [0.058, 0.178], [0.212, 0.108], [-0.186, 0.122]].forEach(([x, z]) => {
    postParts.push(cyl(0.00055, 0.0008, 0.0145, '#34373c', x, 0, z, 8));
    postParts.push(cyl(0.0016, 0.0008, 0.0016, '#3d4046', x, 0.0145, z, 8));
    postGlow.push(paint(new THREE.SphereGeometry(0.0012, 8, 6).translate(x, 0.0148, z), '#ffc987'));
  });
  const postsMesh = new THREE.Mesh(mergeGeometries(postParts), matBody);
  postsMesh.castShadow = false; postsMesh.visible = false; G.add(postsMesh);
  const postsGlow = new THREE.Mesh(mergeGeometries(postGlow), matGlow);
  postsGlow.visible = false;
  G.add(postsGlow);

  const treeParts = [];
  [[-0.305, -0.078], [0.305, 0.080], [-0.072, -0.104], [0.100, -0.112], [-0.292, 0.118]].forEach(([x, z], i) => {
    treeParts.push(cyl(0.0010, 0.0014, 0.010 + (i % 2) * 0.004, '#4c3b2a', x, 0, z, 7));
    treeParts.push(sph(0.0050 + (i % 3) * 0.0011, i % 2 ? '#36502f' : '#3f5a35', x, 0.0122 + (i % 2) * 0.0038, z, 9));
  });
  const trees = new THREE.Mesh(mergeGeometries(treeParts), matBody);
  trees.castShadow = true; trees.receiveShadow = true;
  addGrow(trees, 0, 0, 19.6);

  /* ---------- papan peringatan ---------- */
  const warnSign = new THREE.Group();
  {
    const pole = new THREE.Mesh(cyl(0.0011, 0.0015, 0.030, '#4e5259', 0, 0, 0, 8), matBody);
    pole.castShadow = true; warnSign.add(pole);
    const tri = new THREE.Shape();
    tri.moveTo(-0.012, 0); tri.lineTo(0.012, 0); tri.lineTo(0, 0.019); tri.lineTo(-0.012, 0);
    const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.0024, bevelEnabled: false });
    const triMesh = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0x3d1210, roughness: 0.45, metalness: 0.25, emissive: new THREE.Color(0x7a120e), emissiveIntensity: 0.55 }));
    triMesh.position.set(0, 0.026, -0.0012); warnSign.add(triMesh);
    const barMat = new THREE.MeshBasicMaterial({ color: 0xffb4a2 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.0058, 0.0006), barMat);
    bar.position.set(0, 0.0332, 0.0015); warnSign.add(bar);
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.0024, 0.0024, 0.0006), barMat);
    dot.position.set(0, 0.0304, 0.0015); warnSign.add(dot);
  }
  warnSign.rotation.y = 0.55;
  warnSign.visible = false;
  addGrow(warnSign, -0.158, 0.130, 53.1);

  /* ---------- retak & serpihan pada menara peringatan ---------- */
  const warnGrp = buildings.find(b => b.userData.cfg && b.userData.cfg.grp === 'warn');
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x120d0b, transparent: true, opacity: 0, toneMapped: true });
  const crack = new THREE.Group();
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0x8d8578, roughness: 0.9, metalness: 0.02 });
  const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.0105, 0.0088, 0.0042), chunkMat);
  if (warnGrp) {
    const { w, d, h } = warnGrp.userData.cfg;
    const rc = rng(4242);
    let y = h - 0.006, x = w * 0.10;
    const segs = [];
    while (y > 0.006) {
      const len = 0.0055 + rc() * 0.006;
      const nx = x + (rc() - 0.5) * 0.008;
      const g = new THREE.BoxGeometry(0.00105, Math.hypot(len, nx - x) * 1.05, 0.00030);
      g.rotateZ(Math.atan2(nx - x, -len));
      g.translate((x + nx) / 2, y - len / 2, d / 2 + 0.0004);
      segs.push(g);
      x = nx; y -= len;
      if (rc() < 0.3) {
        /* cabang */
        const g2 = new THREE.BoxGeometry(0.00045, 0.0035 + rc() * 0.003, 0.0003);
        g2.rotateZ((rc() - 0.5) * 1.3);
        g2.translate(x + (rc() - 0.5) * 0.005, y, d / 2 + 0.0004);
        segs.push(g2);
      }
    }
    crack.add(new THREE.Mesh(mergeGeometries(segs), crackMat));
    chunk.position.set(w / 2 - 0.009, h - 0.004, d / 2 - 0.004);
    crack.add(chunk);
    crack.position.set(0, 0, 0);
    warnGrp.add(crack);
  }

  /* ---------- cahaya peringatan ---------- */
  const redLight = new THREE.PointLight(0xff4526, 0, 1.0, 2);
  redLight.position.set(-0.222, 0.064, 0.196);
  G.add(redLight);

  /* ---------- tiga modal awal ---------- */
  function makeLaptop() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.0016, 0.021), new THREE.MeshStandardMaterial({ color: 0x9fa1a7, metalness: 1, roughness: 0.34 }));
    base.position.y = 0.0008; base.castShadow = true; base.receiveShadow = true; g.add(base);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.0005, 0.015), new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.75 }));
    kb.position.set(0, 0.0017, 0.001); g.add(kb);
    const lid = new THREE.Group();
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.0011, 0.019), new THREE.MeshStandardMaterial({ color: 0x919399, metalness: 1, roughness: 0.32 }));
    scr.position.y = 0.0006; lid.add(scr);
    const cv = makeCanvas(256, 160), c2 = cv.getContext('2d');
    c2.fillStyle = '#0d1b2c'; c2.fillRect(0, 0, 256, 160);
    c2.fillStyle = '#2b5b8a'; c2.fillRect(14, 14, 90, 10);
    for (let i = 0; i < 5; i++) { c2.fillStyle = 'rgba(120,190,255,.5)'; c2.fillRect(14, 40 + i * 16, 100 + (i * 23) % 90, 7); }
    c2.fillStyle = '#ffcf8a'; c2.fillRect(180, 30, 56, 100);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.0255, 0.0165), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }));
    face.rotation.x = -Math.PI / 2; face.position.set(0, 0.00118, 0); lid.add(face);
    lid.position.set(0, 0.0017, -0.0102); lid.rotation.x = -1.34;
    lid.traverse(o => { o.castShadow = true; });
    g.add(lid);
    return g;
  }
  function makeClock() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.013, 0.011), new THREE.MeshStandardMaterial({ color: 0x212327, roughness: 0.5, metalness: 0.3 }));
    body.position.y = 0.0065; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const cv = makeCanvas(256, 120), c2 = cv.getContext('2d');
    c2.fillStyle = '#070d14'; c2.fillRect(0, 0, 256, 120);
    c2.fillStyle = '#ffca82'; c2.font = '600 76px Inter, sans-serif'; c2.textAlign = 'center';
    c2.fillText('2:00', 128, 86);
    c2.font = '700 20px Inter, sans-serif'; c2.fillStyle = 'rgba(160,180,210,.8)';
    c2.fillText('FOKUS', 128, 112);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.0235, 0.0108), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }));
    face.position.set(0, 0.0070, 0.00561); g.add(face);
    return g;
  }
  function makeCalendar() {
    const g = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.0011, 0.030), new THREE.MeshStandardMaterial({ color: 0xd9cfba, roughness: 0.9 }));
    cover.position.y = 0.00055; cover.castShadow = true; cover.receiveShadow = true; g.add(cover);
    const cv = makeCanvas(256, 300), c3 = cv.getContext('2d');
    c3.fillStyle = '#efe7d6'; c3.fillRect(0, 0, 256, 300);
    c3.fillStyle = '#2b3140'; c3.font = '700 32px Inter, sans-serif'; c3.textAlign = 'center';
    c3.fillText('30 HARI', 128, 44);
    for (let i = 0; i < 28; i++) {
      const x = 30 + (i % 7) * 30, y = 84 + ((i / 7) | 0) * 38;
      c3.fillStyle = i < 14 ? '#c89a5c' : '#c2b8a4';
      c3.beginPath(); c3.arc(x, y, 8, 0, 7); c3.fill();
      if (i % 3 === 0) { c3.strokeStyle = '#a86c36'; c3.lineWidth = 3; c3.beginPath(); c3.arc(x, y, 11, 0, 7); c3.stroke(); }
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.021, 0.025), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 }));
    face.rotation.x = -Math.PI / 2; face.position.y = 0.00115; g.add(face);
    g.rotation.x = -0.04;
    return g;
  }
  const laptop = makeLaptop(); laptop.rotation.y = 3.34; laptop.scale.setScalar(1.35); addGrow(laptop, -0.070, 0.108, 7.50);
  const clock = makeClock(); clock.rotation.y = 0.20; addGrow(clock, 0.002, 0.134, 9.30);
  const cal = makeCalendar(); cal.rotation.y = -0.10; addGrow(cal, 0.086, 0.100, 11.1);

  /* ---------- pendar cahaya dari layar ---------- */
  const spreadMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x9fc0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const spread = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), spreadMat);
  spread.position.set(0, 0.0006, 0.045);
  G.add(spread);

  /* ---------- update ---------- */
  const tmpM = new THREE.Object3D();
  const warmC = new THREE.Color(1.85, 1.26, 0.68);
  const coolC = new THREE.Color(0.66, 0.96, 1.55);
  const redC = new THREE.Color(2.4, 0.28, 0.15);
  const cc = new THREE.Color();

  function update(t, st) {
    const warn = st.warn || 0, warm = st.warm || 0, cityGlow = smooth(20, 26, t);

    spreadMat.opacity = 0.13 * smooth(5.6, 9.0, t) * (0.78 + 0.22 * Math.sin(t * 0.9)) * (1 - 0.45 * warn) * (1 + warm * 0.6);
    spread.scale.setScalar(0.10 + 0.60 * ease(clamp((t - 5.8) / 16)));

    roads.forEach(r => {
      const p = smooth(r.t0, r.t0 + 1.6, t);
      r.g.visible = p > 0.01;
      r.g.scale.set(Math.max(0.001, p), 1, Math.max(0.001, p));
    });

    grow.forEach(it => {
      const p = clamp((t - it.t0) / 1.55);
      const e = ease(p);
      it.obj.visible = p > 0.002;
      if (!it.obj.visible) return;
      const k = 0.20;
      it.obj.position.set(lerp(it.x * k, it.x, e), lerp(0.0093, 0, e), lerp(it.z * k, it.z, e));
      const s = 0.30 + 0.70 * e + 0.05 * Math.sin(Math.PI * p);
      it.obj.scale.set(s, Math.max(0.02, e), s);
      if (it.obj.userData && it.obj.userData.glow) it.obj.userData.glow.visible = p > 0.45;
      if (it.obj.userData && it.obj.userData.win) it.obj.userData.win.visible = p > 0.45;
      if (it.blob) it.blob.material.opacity = it.target * smooth(0.86, 1.0, p);
    });

    for (const wd of winData) {
      const { mesh, recs } = wd;
      for (let i = 0; i < recs.length; i++) {
        const w = recs[i];
        const p = smooth(w.ta, w.ta + 0.6, t);
        const base = w.kind === 'cool' ? coolC : warmC;
        const dim = w.kind === 'dark' ? 0.05 : 1;
        const flick = 0.84 + 0.16 * Math.sin(t * 2.3 + i * 1.7);
        let k = p * flick * dim;
        let r = base.r * k, g2 = base.g * k, b = base.b * k;
        if (wd.grp === 'warn' && warn > 0.001) {
          const blink = 0.5 + 0.5 * Math.sin(t * 4.4 + i * 0.8);
          const wgt = clamp(warn) * (0.45 + 0.55 * blink);
          r = lerp(r, redC.r * (0.55 + 0.45 * blink), wgt);
          g2 = lerp(g2, redC.g * blink, wgt);
          b = lerp(b, redC.b * blink, wgt);
        }
        mesh.setColorAt(i, cc.setRGB(r, g2, b));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const p = clamp((t - b.ta) / 0.55);
      const e = ease(p);
      tmpM.position.set(b.x, b.y + (1 - e) * 0.030, b.z);
      tmpM.rotation.set(0, b.rot, 0);
      const sc = p > 0.002 ? e : 0.0001;
      tmpM.scale.set(b.sx * sc, b.sy * sc, b.sz2 * sc);
      tmpM.updateMatrix();
      boxMesh.setMatrixAt(i, tmpM.matrix);
      const c = b.tint;
      boxMesh.setColorAt(i, cc.setRGB(0.52 * c, 0.36 * c, 0.22 * c));
    }
    boxMesh.instanceMatrix.needsUpdate = true;
    if (boxMesh.instanceColor) boxMesh.instanceColor.needsUpdate = true;

    coinMesh.visible = t > 32.6;
    if (coinMesh.visible) {
      for (let i = 0; i < coinCount; i++) {
        const cp = coinPaths[i];
        const active = smooth(33.0 + cp.phase * 2.5, 35.0 + cp.phase * 2.5, t) * (1 - 0.8 * warn);
        let u = ((t * cp.speed + cp.phase) % 1);
        u = u * u * (3 - 2 * u);
        const x = lerp(cp.a.x, cp.b.x, u), z = lerp(cp.a.z, cp.b.z, u);
        const y = lerp(cp.a.y, cp.b.y, u) + Math.sin(Math.PI * u) * cp.h;
        tmpM.position.set(x, y, z);
        tmpM.rotation.set(Math.PI / 2, cp.spin + t * 2.4, 0);
        tmpM.scale.setScalar(Math.max(0.0001, active));
        tmpM.updateMatrix();
        coinMesh.setMatrixAt(i, tmpM.matrix);
      }
      coinMesh.instanceMatrix.needsUpdate = true;
    }

    docMesh.visible = t > 44.4;
    if (docMesh.visible) {
      for (let i = 0; i < docs.length; i++) {
        const d = docs[i];
        const p = clamp((t - d.ta) / (d.rise ? 1.5 : 0.7));
        const e = ease(p);
        let x = d.x, z = d.z, y = d.y, rot = d.rot;
        if (d.rise) {
          x = lerp(0.018, d.x, e); z = lerp(0.030, d.z, e);
          y = lerp(0.013, d.y + 0.002, e) + Math.sin(Math.PI * e) * 0.020;
          rot = d.rot * e;
        }
        tmpM.position.set(x, y, z);
        tmpM.rotation.set(0, rot, 0);
        tmpM.scale.setScalar(Math.max(0.0001, e));
        tmpM.updateMatrix();
        docMesh.setMatrixAt(i, tmpM.matrix);
      }
      docMesh.instanceMatrix.needsUpdate = true;
    }

    postsGlow.visible = cityGlow > 0.02;
    postsMesh.visible = cityGlow > 0.02;
    postsGlow.material.color.setRGB(1.8 * cityGlow * (1 + warm * 0.45), 1.25 * cityGlow, 0.66 * cityGlow);
    redLight.intensity = warn * 2.0 * (0.7 + 0.3 * Math.sin(t * 5.0));
    crackMat.opacity = smooth(53.8, 55.6, t) * (0.86 + 0.14 * Math.sin(t * 6.2));
    if (warnGrp) {
      const k = smooth(54.0, 56.2, t);
      chunk.position.set(warnGrp.userData.cfg.w / 2 - 0.009 + k * 0.0022, warnGrp.userData.cfg.h - 0.004 + k * 0.0016, warnGrp.userData.cfg.d / 2 - 0.004 + k * 0.0012);
      chunk.rotation.set(k * 0.22, k * 0.16, k * 0.30);
    }
    warnSign.visible = t > 52.9;
  }

  return { group: G, update, spread, warnSign, redLight, buildings };
}
