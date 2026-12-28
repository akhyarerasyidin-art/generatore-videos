import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { V, U, rng, lerp, clamp, smooth, ease } from './shared.js';
import { BEAT } from './script.js';

const R = rng(1007);
const col = c => new THREE.Color(c);
function paint(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count, a = new Float32Array(n * 3), k = col(c);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, c, x = 0, y = 0, z = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, s = 10) => paint(new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y + h / 2, z), c);
const sph = (r, c, x, y, z, s = 12) => paint(new THREE.SphereGeometry(r, s, s).translate(x, y, z), c);
function beam(a, b, r, c) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, c);
}
const contactTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  rg.addColorStop(0, 'rgba(0,0,0,0.85)'); rg.addColorStop(0.55, 'rgba(0,0,0,0.42)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function contact(rx, rz, x = 0, z = 0, op = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: op }));
  m.position.set(x, 0.0011, z); m.renderOrder = 1; return m;
}
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.3, ...o });
function mesh(parts, mat, cast = true) {
  const m = new THREE.Mesh(mergeGeometries(parts), mat || std());
  m.castShadow = cast; m.receiveShadow = true; return m;
}

/* ---------- tekstur lukis kanvas ---------- */
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const woodTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#5d4026'; g.fillRect(0, 0, w, h);
  // papan: 5 jalur horizontal dengan nada berbeda
  const planks = 5, ph = h / planks;
  for (let p = 0; p < planks; p++) {
    const t = 0.86 + R() * 0.26;
    g.fillStyle = `rgb(${(93 * t) | 0},${(64 * t) | 0},${(38 * t) | 0})`;
    g.fillRect(0, p * ph, w, ph - 1);
    g.fillStyle = 'rgba(24,14,6,.55)'; g.fillRect(0, p * ph + ph - 2, w, 2);   // nat papan
  }
  // serat halus memanjang
  for (let i = 0; i < 420; i++) {
    const y = R() * h, dark = R() < 0.62;
    g.strokeStyle = dark ? `rgba(38,22,9,${0.05 + R() * 0.16})` : `rgba(168,120,72,${0.04 + R() * 0.1})`;
    g.lineWidth = 0.6 + R() * 1.8; g.beginPath(); g.moveTo(-10, y);
    for (let x = 0; x <= w + 10; x += 48) g.lineTo(x, y + Math.sin(x * 0.011 + i * 0.7) * 2.6 + (R() - 0.5) * 1.6);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {           // simpul kayu
    const x = R() * w, y = R() * h;
    for (let r = 14; r > 1; r -= 2.2) { g.strokeStyle = `rgba(34,20,8,${0.06 + (14 - r) * 0.014})`; g.beginPath(); g.ellipse(x, y, r * 2.1, r * 1.1, 0.15, 0, 7); g.stroke(); }
  }
  for (let i = 0; i < 4200; i++) { g.fillStyle = R() < 0.55 ? 'rgba(0,0,0,.05)' : 'rgba(255,224,180,.035)'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1); }
});
const wallTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#403a33'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,210,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,235,200,.05)'; g.fillRect(R() * w, R() * h, 2, 2); }
});
const floorTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#4a3524'; g.fillRect(0, 0, w, h);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const y = r * h / rows, tone = 0.85 + R() * 0.3;
    g.fillStyle = `rgb(${74 * tone | 0},${53 * tone | 0},${36 * tone | 0})`; g.fillRect(0, y, w, h / rows - 3);
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(30,18,8,${0.08 + R() * 0.14})`; g.lineWidth = 1 + R() * 2; g.beginPath(); g.moveTo(0, y + R() * h / rows); g.lineTo(w, y + R() * h / rows); g.stroke(); }
    g.fillStyle = 'rgba(15,8,4,.8)'; g.fillRect(0, y + h / rows - 3, w, 3);
    g.fillRect(R() * w, y, 3, h / rows - 3);
  }
});
const paperTex = canvasTex(512, 640, (g, w, h) => {
  g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(90,110,160,.35)'; g.lineWidth = 1.5;
  for (let y = 70; y < h - 30; y += 44) { g.beginPath(); g.moveTo(36, y); g.lineTo(w - 30, y); g.stroke(); }
  g.strokeStyle = 'rgba(60,70,110,.55)'; g.lineWidth = 2.4;   // coretan tangan
  for (let r = 0; r < 6; r++) {
    let x = 44, y = 62 + r * 44; g.beginPath(); g.moveTo(x, y);
    while (x < w - 90 - R() * 160) { x += 8 + R() * 14; g.quadraticCurveTo(x - 6, y - 6 - R() * 8, x, y - 2 + R() * 4); }
    g.stroke();
  }
  g.fillStyle = 'rgba(40,50,90,.7)'; g.font = '600 30px Inter, sans-serif'; g.fillText('10 JUTA', 44, 44);
});
const skyTex = canvasTex(512, 384, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#050a18'); gr.addColorStop(0.55, '#0a1428'); gr.addColorStop(0.85, '#16233c'); gr.addColorStop(1, '#1d2c48');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(220,230,255,${0.25 + R() * 0.7})`; const s = R() < 0.85 ? 1.4 : 2.6; g.fillRect(R() * w, R() * h * 0.8, s, s); }
  const mx = w * 0.72, my = h * 0.24;
  const mg = g.createRadialGradient(mx, my, 4, mx, my, 60); mg.addColorStop(0, 'rgba(230,238,255,.95)'); mg.addColorStop(0.25, 'rgba(200,215,245,.5)'); mg.addColorStop(1, 'rgba(200,215,245,0)');
  g.fillStyle = mg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e8eefc'; g.beginPath(); g.arc(mx, my, 15, 0, 7); g.fill();
  g.fillStyle = 'rgba(160,175,205,.5)'; g.beginPath(); g.arc(mx - 5, my - 3, 3.4, 0, 7); g.arc(mx + 4, my + 5, 2.6, 0, 7); g.fill();
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,${170 + R() * 60 | 0},90,${0.35 + R() * 0.5})`; g.fillRect(R() * w, h - 14 - R() * 26, 2.4, 2.4); }  // lampu kota jauh
  g.fillStyle = 'rgba(4,6,12,.9)'; g.fillRect(0, h - 12, w, 12);
});
const crackTex = canvasTex(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(8,6,5,.92)'; g.lineWidth = 2.6;
  const branch = (x, y, a, l, wd) => { if (l < 6) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); branch(x2, y2, a + (R() - 0.5) * 0.9, l * 0.72, wd * 0.7); if (R() < 0.6) branch(x2, y2, a - (R() - 0.5) * 1.1, l * 0.55, wd * 0.6); };
  branch(w / 2, 4, Math.PI / 2, 34, 3.2); branch(w / 2, h - 4, -Math.PI / 2, 26, 2.6);
});
const warnTex = canvasTex(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#d92b1c'; g.beginPath(); g.moveTo(w / 2, 12); g.lineTo(w - 14, h - 18); g.lineTo(14, h - 18); g.closePath(); g.fill();
  g.fillStyle = '#fff3e2'; g.font = '700 72px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('!', w / 2, h - 30);
});

/* ---------- layar HP: kanvas digambar ulang mengikuti uScreen ---------- */
const screenCv = document.createElement('canvas'); screenCv.width = 512; screenCv.height = 1024;
const screenTex = new THREE.CanvasTexture(screenCv); screenTex.colorSpace = THREE.SRGBColorSpace;
let screenDrawn = -1;
function drawScreen(a) {
  const g = screenCv.getContext('2d'), w = 512, h = 1024;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1226'); gr.addColorStop(1, '#060a18');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.save(); g.globalAlpha = 0.10 * a; g.fillStyle = '#9db8e8';   // grid aplikasi samar
  for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { g.beginPath(); g.roundRect(46 + c * 112, 120 + r * 112, 84, 84, 22); g.fill(); }
  g.restore();
  const glow = g.createRadialGradient(w / 2, h * 0.58, 20, w / 2, h * 0.58, 300);
  glow.addColorStop(0, `rgba(140,180,255,${0.30 * a})`); glow.addColorStop(1, 'rgba(140,180,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  g.save(); g.globalAlpha = a; g.textAlign = 'center';
  g.fillStyle = '#c8d6f2'; g.font = '600 30px Inter, sans-serif'; g.letterSpacing = '8px';
  g.font = '600 26px Inter, sans-serif';
  g.fillText('10 JUTA PERTAMA', w / 2, h * 0.40);
  g.fillStyle = '#f0b45a'; g.fillRect(w / 2 - 60, h * 0.435, 120, 3);
  g.fillStyle = '#f4f8ff';
  let fs = 92; g.font = `600 ${fs}px Fraunces, serif`;
  while (g.measureText('Rp10.000.000').width > 440 && fs > 40) { fs -= 4; g.font = `600 ${fs}px Fraunces, serif`; }
  g.fillText('Rp10.000.000', w / 2, h * 0.60);
  g.fillStyle = 'rgba(200,214,242,.75)'; g.font = '500 26px Inter, sans-serif';
  g.fillText('dimulai dari genggaman', w / 2, h * 0.66);
  g.restore();
  screenTex.needsUpdate = true; screenDrawn = a;
}
drawScreen(0);

/* ---------- objek modal: laptop, jam, kalender ---------- */
function uiTex(kind) {
  return canvasTex(256, 160, (g, w, h) => {
    if (kind === 'laptop') {
      g.fillStyle = '#10151f'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1c2739'; g.fillRect(0, 0, w, 26);
      g.fillStyle = '#f0b45a'; g.fillRect(10, 9, 60, 8);
      g.fillStyle = '#2a3a55'; g.fillRect(10, 38, 120, 80);
      g.fillStyle = '#3f6ea5'; g.fillRect(18, 46, 46, 34); g.fillStyle = '#c96a3a'; g.fillRect(72, 46, 46, 34);
      g.fillStyle = '#7a8aa5'; for (let i = 0; i < 4; i++) g.fillRect(18, 90 + i * 7, 100 - i * 12, 4);
      g.fillStyle = '#22314a'; g.fillRect(142, 38, 104, 80);
      g.fillStyle = '#5a9a7a'; g.fillRect(150, 46, 88, 10); g.fillStyle = '#8aa5c9'; g.fillRect(150, 62, 88, 10); g.fillStyle = '#c9a45a'; g.fillRect(150, 78, 60, 10);
      g.fillStyle = '#0c1018'; g.fillRect(0, h - 18, w, 18); g.fillStyle = '#3a4a66'; g.fillRect(10, h - 13, 200, 7);
    } else if (kind === 'clock') {
      g.fillStyle = '#0a0e16'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7fe0c0'; g.font = '700 84px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('02:00', w / 2, 96);
      g.fillStyle = 'rgba(127,224,192,.6)'; g.font = '600 22px Inter, sans-serif'; g.fillText('JAM SEHARI', w / 2, 132);
    } else {
      g.fillStyle = '#efe9da'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b03a2a'; g.fillRect(0, 0, w, 34);
      g.fillStyle = '#fff'; g.font = '700 24px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('JULI', w / 2, 25);
      g.fillStyle = '#4a4438'; g.font = '600 15px Inter, sans-serif';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.fillText(String(r * 7 + c + 1), 22 + c * 36, 62 + r * 22);
      g.strokeStyle = '#b03a2a'; g.lineWidth = 3;
      for (const d of [4, 11, 18, 25]) { const c = (d - 1) % 7, r = (d - 1) / 7 | 0; g.beginPath(); g.ellipse(22 + c * 36, 56 + r * 22, 13, 9, 0, 0, 7); g.stroke(); }
    }
  });
}

/* ---------- penempatan kota ---------- */
export const CS = 0.55;      // skala ukuran bangunan
export const CP = 0.45;      // skala tata letak kota (lebih rapat)
const S = (x, y, z) => V(x * CP, y, z * CP);
export const PLACES = {
  phone: V(0, 0.012, 0), laptop: S(-0.30, 0, -0.22), clock: S(-0.02, 0, -0.30), calendar: S(0.26, 0, -0.22),
  editing: S(-0.52, 0, -0.28), design: S(-0.38, 0, -0.44), admin: S(-0.64, 0, -0.04),
  shopA: S(0.42, 0, -0.18), shopB: S(0.58, 0, 0.08), shopC: S(0.40, 0, 0.32),
  customer: S(0.72, 0, 0.44), tray: S(0.18, 0, 0.52), rack1: S(-0.45, 0, 0.28), rack2: S(-0.28, 0, 0.44),
  pack: S(-0.28, 0, -0.06),
};

export function buildWorld(scene) {
  const W = { group: new THREE.Group() };
  scene.add(W.group);
  const G = W.group;

  /* ---------- lantai & dinding ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8, envMapIntensity: 0.15 }));
  floor.position.set(0, -0.75, 0); floor.receiveShadow = true; G.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.96, envMapIntensity: 0.08 });
  const mkWall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; G.add(m); return m; };
  mkWall(4.6, 2.9, 0, 0.7, -2.4, 0);                       // dinding belakang
  mkWall(4.6, 2.9, -2.3, 0.7, 0, Math.PI / 2);             // dinding kiri
  mkWall(4.6, 2.9, 2.3, 0.7, 0, -Math.PI / 2);             // dinding kanan
  const base = mesh([box(4.6, 0.09, 0.02, '#2c2620', 0, -0.75, -2.39), box(0.02, 0.09, 4.6, '#2c2620', -2.29, -0.75, 0), box(0.02, 0.09, 4.6, '#2c2620', 2.29, -0.75, 0)], std({ roughness: 0.9 }), false);
  G.add(base);
  // bingkai foto di dinding
  const frame = mesh([box(0.42, 0.52, 0.02, '#3a2c1c', 0.85, 1.15, -2.38), box(0.36, 0.46, 0.022, '#8a94a8', 0.85, 1.15, -2.38)], std({ roughness: 0.6 }), false);
  G.add(frame);

  /* ---------- jendela malam ---------- */
  const win = new THREE.Group(); win.position.set(-0.15, 0.95, -2.38);
  const winFrame = mesh([box(1.5, 0.07, 0.06, '#241c14', 0, 0.55, 0), box(1.5, 0.07, 0.06, '#241c14', 0, -0.55, 0),
    box(0.07, 1.17, 0.06, '#241c14', -0.72, -0.55, 0), box(0.07, 1.17, 0.06, '#241c14', 0.72, -0.55, 0),
    box(0.05, 1.1, 0.05, '#241c14', 0, -0.55, 0), box(1.44, 0.05, 0.05, '#241c14', 0, 0, 0),
    box(1.62, 0.05, 0.12, '#2e241a', 0, -0.62, 0.03)], std({ roughness: 0.7 }), false);
  win.add(winFrame);
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 1.1),
    new THREE.MeshBasicMaterial({ map: skyTex, color: new THREE.Color(0.85, 0.9, 1.05) }));
  skyPlane.position.z = -0.02; win.add(skyPlane);
  const curtain = mesh([box(0.3, 1.3, 0.05, '#5a3a44', -0.92, -0.6, 0.05), box(0.3, 1.3, 0.05, '#5a3a44', 0.92, -0.6, 0.05)], std({ roughness: 0.95 }), false);
  win.add(curtain); G.add(win);

  /* ---------- meja: reflektor planar + lapisan kayu ---------- */
  const desk = new THREE.Group(); G.add(desk);
  const reflector = new Reflector(new THREE.PlaneGeometry(2.2, 1.1), {
    clipBias: 0.003, textureWidth: 1024, textureHeight: 512, color: 0x2b3138,
  });
  reflector.rotation.x = -Math.PI / 2; reflector.position.set(0, -0.002, 0.05); desk.add(reflector);
  const deskTop = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.56, metalness: 0.0, transparent: true, opacity: 0.955, envMapIntensity: 0.32 }));
  deskTop.position.set(0, 0, 0.05); deskTop.receiveShadow = true; desk.add(deskTop);
  const deskBody = mesh([box(2.2, 0.045, 1.1, '#4a3620', 0, -0.045, 0.05), box(2.0, 0.03, 0.9, '#3d2c1c', 0, -0.09, 0.05),
    box(0.06, 0.7, 0.06, '#33241a', -1.0, -0.75, -0.4), box(0.06, 0.7, 0.06, '#33241a', 1.0, -0.75, -0.4),
    box(0.06, 0.7, 0.06, '#33241a', -1.0, -0.75, 0.5), box(0.06, 0.7, 0.06, '#33241a', 1.0, -0.75, 0.5),
    box(0.5, 0.16, 0.7, '#54381f', -0.75, -0.75, 0.05), box(0.46, 0.02, 0.66, '#c8a86a', -0.75, -0.62, 0.05)], std({ roughness: 0.7 }), false);
  desk.add(deskBody);

  /* ---------- smartphone ---------- */
  const phone = new THREE.Group(); phone.position.copy(PLACES.phone); phone.rotation.y = 0.06; G.add(phone);
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.008, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.85, roughness: 0.32, envMapIntensity: 0.9 }));
  pBody.castShadow = pBody.receiveShadow = true; phone.add(pBody);
  const pGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.069, 0.144).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: screenTex, color: new THREE.Color(1.45, 1.5, 1.6) }));
  pGlass.position.y = 0.0042; phone.add(pGlass);
  { // rangka metal tipis di tepi bodi
    const fm = new THREE.MeshStandardMaterial({ color: 0x8f97a3, metalness: 1.0, roughness: 0.3, envMapIntensity: 1.0 });
    const bw = 0.0034;
    [[0, 0.0755, 0.0022, 0.0022], [0.0755, 0, 0, 0], [0, -0.0755, 0.0022, 0.0022]].forEach(() => {});
    const bars = [
      new THREE.Mesh(new THREE.BoxGeometry(0.0768, 0.0052, bw), fm),
      new THREE.Mesh(new THREE.BoxGeometry(0.0768, 0.0052, bw), fm),
      new THREE.Mesh(new THREE.BoxGeometry(bw, 0.0052, 0.1508), fm),
      new THREE.Mesh(new THREE.BoxGeometry(bw, 0.0052, 0.1508), fm)];
    bars[0].position.set(0, 0.0012, 0.0742); bars[1].position.set(0, 0.0012, -0.0742);
    bars[2].position.set(0.0372, 0.0012, 0); bars[3].position.set(-0.0372, 0.0012, 0);
    bars.forEach(b => { b.castShadow = true; phone.add(b); });
  }
  const pCam = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20),
    new THREE.MeshStandardMaterial({ color: 0x0c0e12, metalness: 0.9, roughness: 0.2, envMapIntensity: 1.2 }));
  pCam.position.set(-0.02, 0.005, -0.062); pCam.castShadow = true; phone.add(pCam);
  phone.add(contact(0.055, 0.095, 0, 0, 0.95));
  const screenLight = new THREE.PointLight(0xdfe8ff, 0, 1.4, 1.8); screenLight.position.set(0, 0.07, 0); phone.add(screenLight);
  W.screenLight = screenLight;

  /* ---------- lampu meja ---------- */
  const lamp = new THREE.Group(); lamp.position.set(-0.44, 0, -0.34); G.add(lamp);
  const lampParts = [cyl(0.055, 0.065, 0.02, '#2a2d33', 0, 0, 0, 20), cyl(0.012, 0.012, 0.34, '#2a2d33', 0.02, 0.02, 0, 8)];
  const lampMesh = mesh(lampParts, std({ metalness: 0.6, roughness: 0.4 })); lamp.add(lampMesh);
  const arm = mesh([beam(V(0.02, 0.36, 0), V(0.10, 0.44, 0.06), 0.008, '#2a2d33')], std({ metalness: 0.6, roughness: 0.4 }));
  lamp.add(arm);
  const head = new THREE.Group(); head.position.set(0.10, 0.44, 0.06); head.lookAt(V(0.24, 0, 0.12).sub(lamp.position)); lamp.add(head);
  const shade = mesh([cyl(0.028, 0.045, 0.07, '#33373f', 0, 0, 0, 16).rotateX(Math.PI / 2)], std({ metalness: 0.55, roughness: 0.42 }));
  head.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.16, 0.1) }));
  bulb.position.z = 0.02; head.add(bulb); W.bulb = bulb;
  const spot = new THREE.SpotLight(0xffb45e, 0, 4, 0.5, 0.6, 1.4);
  spot.position.copy(head.position); spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0003; spot.shadow.normalBias = 0.01;
  spot.target.position.set(0.24, 0, 0.12); lamp.add(spot, spot.target);
  W.spot = spot;

  /* ---------- buku catatan, pulpen, gelas ---------- */
  const nb = new THREE.Group(); nb.position.set(0.72, 0, -0.14); nb.rotation.y = -0.30; G.add(nb);
  nb.add(contact(0.135, 0.175, 0, 0, 0.75));
  const nbMesh = mesh([box(0.21, 0.012, 0.29, '#7a2e2a', 0, 0, 0), box(0.2, 0.002, 0.28, '#e9e2d2', 0, 0.012, 0)], std({ roughness: 0.85 }));
  nb.add(nbMesh);
  const paperTop = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9, envMapIntensity: 0.1 }));
  paperTop.position.y = 0.0135; paperTop.receiveShadow = true; nb.add(paperTop);
  const pen = mesh([cyl(0.004, 0.004, 0.13, '#1c2a4a', 0.02, 0.016, 0.03, 8).rotateZ(Math.PI / 2).rotateY(0.5),
    cyl(0.0008, 0.004, 0.02, '#c8c8c8', 0.085, 0.016, -0.005, 8).rotateZ(Math.PI / 2).rotateY(0.5)], std({ metalness: 0.4, roughness: 0.35 }));
  nb.add(pen);
  const glass = new THREE.Group(); glass.position.set(0.80, 0, -0.30); G.add(glass);
  glass.add(contact(0.062, 0.062, 0, 0, 0.8));
  const glassMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.028, 0.11, 24, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0, envMapIntensity: 1.4, side: THREE.DoubleSide }));
  glassMesh.position.y = 0.055; glassMesh.castShadow = true; glass.add(glassMesh);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.026, 0.075, 24),
    new THREE.MeshStandardMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.55, roughness: 0.1, envMapIntensity: 1.0 }));
  water.position.y = 0.042; glass.add(water);
  const coaster = mesh([cyl(0.045, 0.045, 0.004, '#5a4632', 0, 0, 0, 20)], std({ roughness: 0.9 }), false);
  glass.add(coaster);

  /* ---------- cahaya kunci & pengisi ---------- */
  const moon = new THREE.DirectionalLight(0x7fa0d8, 0.65); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.015;
  moon.position.set(-0.4, 1.6, -2.2); moon.target.position.set(0.1, 0, 0.3);
  const mc = moon.shadow.camera; mc.left = mc.bottom = -1.6; mc.right = mc.top = 1.6; mc.near = 0.5; mc.far = 8; mc.updateProjectionMatrix();
  scene.add(moon, moon.target); W.moon = moon;
  const hemi = new THREE.HemisphereLight(0x2a3a5c, 0x1a120c, 0.45); scene.add(hemi); W.hemi = hemi;
  const redLight = new THREE.PointLight(0xff2a18, 0, 0.7, 1.8); redLight.position.set(PLACES.shopB.x, 0.10, PLACES.shopB.z); G.add(redLight); W.redLight = redLight;
  const cityLight = new THREE.PointLight(0xffc06a, 0, 0.9, 1.8); cityLight.position.set(0, 0.20, 0.06); G.add(cityLight); W.cityLight = cityLight;

  /* ---------- objek modal (S2) ---------- */
  const modal = [];
  const mkModal = (kind, t0) => {
    const g = new THREE.Group(); G.add(g);
    if (kind === 'laptop') {
      g.add(mesh([box(0.095, 0.006, 0.062, '#2a2e35', 0, 0, 0), box(0.095, 0.058, 0.004, '#2a2e35', 0, 0.006, -0.029).rotateX(-0.32)], std({ metalness: 0.55, roughness: 0.4 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.052),
        new THREE.MeshBasicMaterial({ map: uiTex('laptop'), color: new THREE.Color(1.25, 1.25, 1.3) }));
      scr.position.set(0, 0.034, -0.0268); scr.rotation.x = -0.32; g.add(scr);
    } else if (kind === 'clock') {
      g.add(mesh([box(0.075, 0.052, 0.016, '#1a1d22', 0, 0, 0)], std({ metalness: 0.4, roughness: 0.45 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.045),
        new THREE.MeshBasicMaterial({ map: uiTex('clock'), color: new THREE.Color(1.3, 1.3, 1.3) }));
      scr.position.set(0, 0.026, 0.0085); g.add(scr);
    } else {
      g.add(mesh([box(0.082, 0.06, 0.012, '#8a4a3a', 0, 0, 0)], std({ roughness: 0.7 })));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.054),
        new THREE.MeshBasicMaterial({ map: uiTex('calendar'), color: new THREE.Color(1.15, 1.15, 1.15) }));
      scr.position.set(0, 0.03, 0.0065); g.add(scr);
    }
    modal.push({ g, kind, t0, spot: PLACES[kind] });
    return g;
  };
  mkModal('laptop', BEAT.rise1); mkModal('clock', BEAT.rise2); mkModal('calendar', BEAT.rise3);

  /* ---------- bangunan kota ---------- */
  const buildings = [];
  const winMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff });
  function building({ key, w, h, d, wall, roof, t0, ry = 0, awning = null, sign = '#c8a86a', danger = false, extra = [] }) {
    const g = new THREE.Group(); g.position.copy(PLACES[key]); g.rotation.y = ry; G.add(g);
    const parts = [box(w + 0.008, 0.014, d + 0.008, '#33373d', 0, 0, 0),   // plinth
      box(w, h, d, wall), box(w - 0.006, 0.004, d - 0.006, roof, 0, h, 0),
      box(w, 0.014, 0.008, roof, 0, h, d / 2 - 0.004), box(w, 0.014, 0.008, roof, 0, h, -d / 2 + 0.004),
      box(0.008, 0.014, d, roof, w / 2 - 0.004, h, 0), box(0.008, 0.014, d, roof, -w / 2 + 0.004, h, 0),
      box(w * 0.32, 0.022, d * 0.32, '#6a7076', w * 0.18, h + 0.014, -d * 0.08),   // unit atap
      cyl(0.0035, 0.0035, 0.012, '#565c62', -w * 0.22, h + 0.014, d * 0.12, 8),       // ventilasi atap
      box(w * 0.34, h * 0.55, 0.012, '#1c222c', -w * 0.18, 0, d / 2 + 0.002),   // pintu
      box(w * 0.5, h * 0.3, 0.012, '#22303f', w * 0.2, h * 0.42, d / 2 + 0.002),
      box(w * 0.72, 0.014, 0.006, sign, 0, h * 0.80, d / 2 + 0.003),
      box(w * 0.86, h * 0.26, 0.004, '#141b24', 0, h * 0.06, d / 2 + 0.004)];              // papan tanda
    if (awning) parts.push(box(w * 0.86, 0.003, 0.026, awning, 0, h * 0.58, d / 2 + 0.013).rotateX(0.72));
    parts.push(...extra);
    g.add(mesh(parts, std({ roughness: 0.88, envMapIntensity: 0.16 })));
    // jendela: instancing per bangunan
    const wins = [];
    const cols = Math.max(2, Math.round(w / 0.035)), rows = Math.max(2, Math.round(h / 0.04));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -w / 2 + (c + 0.5) * w / cols, y = h * 0.28 + r * (h * 0.62) / Math.max(rows - 1, 1);
      if (Math.abs(x - (-w * 0.18)) < w * 0.2 && y < h * 0.6) continue;
      wins.push([x, y, d / 2 + 0.003, 0]);
      if (R() < 0.5) wins.push([x, y, -d / 2 - 0.003, Math.PI]);
    }
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.02, 0.028), winMat(), wins.length);
    const dm = new THREE.Object3D();
    wins.forEach(([x, y, z, r], i) => { dm.position.set(x, y, z); dm.rotation.set(0, r, 0); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); });
    im.userData.thr = wins.map(() => 0.15 + R() * 0.75);
    g.add(im);
    g.add(contact(w * 1.15, d * 1.15, 0, 0, 0.9));
    const b = { g, key, t0, dur: 2.1, wins: im, danger };
    buildings.push(b);
    return b;
  }
  // zona jasa (S3): studio editing (dengan monitor), studio desain, kantor admin
  const editMon = [box(0.05, 0.032, 0.004, '#14161a', 0.02, 0.02, 0.055), box(0.006, 0.02, 0.006, '#14161a', 0.02, 0, 0.055)];
  building({ key: 'editing', w: 0.11, h: 0.085, d: 0.09, wall: '#6e747c', roof: '#31363c', t0: BEAT.cityStart, ry: 0.5, sign: '#5a9a7a', extra: editMon });
  const editScr = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.027),
    new THREE.MeshBasicMaterial({ map: uiTex('laptop'), color: new THREE.Color(1.2, 1.2, 1.25) }));
  editScr.position.set(0.02, 0.038, 0.0575); editScr.rotation.y = 0.5; buildings[0].g.add(editScr);
  building({ key: 'design', w: 0.10, h: 0.075, d: 0.085, wall: '#877a68', roof: '#3b332c', t0: BEAT.cityStart + 0.8, ry: -0.3, sign: '#c96a3a' });
  building({ key: 'admin', w: 0.105, h: 0.095, d: 0.09, wall: '#646f7a', roof: '#2c3136', t0: BEAT.cityStart + 1.6, ry: 0.9, sign: '#5a8ac9' });
  // zona affiliate (S4): tiga toko, yang tengah berbahaya
  building({ key: 'shopA', w: 0.10, h: 0.08, d: 0.085, wall: '#8a6a50', roof: '#442b21', t0: BEAT.shops, ry: -0.6, awning: '#7a4a3a', sign: '#e8c85a' });
  const dangerB = building({ key: 'shopB', w: 0.11, h: 0.09, d: 0.09, wall: '#7a5f46', roof: '#38231b', t0: BEAT.shops + 0.8, ry: 0.4, awning: '#8a3a30', sign: '#e85a4a', danger: true });
  building({ key: 'shopC', w: 0.095, h: 0.07, d: 0.08, wall: '#6b7a6b', roof: '#2e382e', t0: BEAT.shops + 1.6, ry: -1.1, awning: '#4a6a4a', sign: '#7ac95a' });
  // retakan + tanda peringatan di bangunan berbahaya
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07),
    new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false }));
  crack.position.set(0.01, 0.05, 0.0465); dangerB.g.add(crack); W.crack = crack;
  const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.032),
    new THREE.MeshBasicMaterial({ map: warnTex, transparent: true, opacity: 0, depthWrite: false }));
  warn.position.set(0, 0.105, 0.0465); warn.scale.setScalar(0.01); dangerB.g.add(warn); W.warn = warn;
  // rak produk digital (S5)
  const rack = (key, t0) => {
    const g = new THREE.Group(); g.position.copy(PLACES[key]); g.scale.setScalar(CS); g.rotation.y = key === 'rack1' ? 0.7 : -0.5; G.add(g);
    const parts = [box(0.012, 0.11, 0.05, '#5a4632', -0.055, 0, 0), box(0.012, 0.11, 0.05, '#5a4632', 0.055, 0, 0),
      box(0.122, 0.008, 0.05, '#5a4632', 0, 0.104, 0), box(0.122, 0.008, 0.05, '#5a4632', 0, 0.056, 0), box(0.122, 0.008, 0.05, '#5a4632', 0, 0.008, 0)];
    g.add(mesh(parts, std({ roughness: 0.75 })));
    const b = { g, key, t0, dur: 1.8, wins: null, danger: false }; buildings.push(b); return b;
  };
  rack('rack1', BEAT.docs); rack('rack2', BEAT.docs + 0.8);
  // nampan komisi
  const tray = new THREE.Group(); tray.position.copy(PLACES.tray); tray.scale.setScalar(CS); G.add(tray);
  tray.add(contact(0.085, 0.068, 0, 0, 0.8));
  tray.add(mesh([box(0.13, 0.006, 0.10, '#3a3f46', 0, 0, 0), box(0.13, 0.012, 0.006, '#3a3f46', 0, 0.006, -0.047),
    box(0.13, 0.012, 0.006, '#3a3f46', 0, 0.006, 0.047), box(0.006, 0.012, 0.10, '#3a3f46', -0.062, 0.006, 0), box(0.006, 0.012, 0.10, '#3a3f46', 0.062, 0.006, 0)],
    std({ metalness: 0.5, roughness: 0.4 })));
  const trayB = { g: tray, key: 'tray', t0: BEAT.coins - 1.2, dur: 1.5, wins: null, danger: false }; buildings.push(trayB);

  /* ---------- jalan mini + mobil + lampu jalan ---------- */
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.042).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.92, envMapIntensity: 0.12 }));
  road.position.set(0, 0.0015, -0.245); road.receiveShadow = true; G.add(road); W.road = road;
  const car = new THREE.Group(); car.scale.setScalar(CS); G.add(car);
  car.add(mesh([box(0.055, 0.014, 0.024, '#b03a2a', 0, 0.006, 0), box(0.03, 0.012, 0.022, '#1c222c', -0.002, 0.02, 0),
    ...[-0.018, 0.018].flatMap(x => [-0.013, 0.013].map(z => cyl(0.005, 0.005, 0.004, '#101010', x, 0.005, z, 8).rotateX(Math.PI / 2)))],
    std({ metalness: 0.5, roughness: 0.35 })));
  W.car = car;
  const lampHeads = [];
  const lampPosts = [];
  for (let i = 0; i < 5; i++) {
    const x = -0.27 + i * 0.135, z = i % 2 ? -0.235 : -0.255;
    lampPosts.push(cyl(0.0012, 0.0012, 0.032, '#2a2d33', x, 0, z, 6));
    lampHeads.push([x, 0.034, z]);
  }
  const lampPostsMesh = mesh(lampPosts, std({ metalness: 0.5, roughness: 0.5 }), false); G.add(lampPostsMesh); W.lampPosts = lampPostsMesh;
  const headIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0028, 8, 8), winMat(), lampHeads.length);
  { const dm = new THREE.Object3D(); lampHeads.forEach(([x, y, z], i) => { dm.position.set(x, y, z); dm.updateMatrix(); headIM.setMatrixAt(i, dm.matrix); }); }
  headIM.userData.thr = lampHeads.map(() => 0.3 + R() * 0.4); G.add(headIM); W.lampHeads = headIM;

  /* ---------- pelanggan mini ---------- */
  const cust = new THREE.Group(); cust.position.copy(PLACES.customer); cust.scale.setScalar(CS); cust.rotation.y = -2.2; G.add(cust);
  cust.add(mesh([cyl(0.016, 0.02, 0.055, '#3f6f8f', 0, 0, 0, 10), sph(0.014, '#b97f58', 0, 0.068, 0, 10),
    cyl(0.004, 0.004, 0.04, '#3f6f8f', -0.022, 0.02, 0.01, 6).rotateZ(0.5), cyl(0.004, 0.004, 0.04, '#3f6f8f', 0.022, 0.02, 0.01, 6).rotateZ(-0.5)],
    std({ roughness: 0.8 })));
  W.cust = cust;

  /* ---------- produk mini di rak toko ---------- */
  const prodGeo = {
    bottle: mergeGeometries([cyl(0.008, 0.009, 0.03, '#3a6a8a', 0, 0, 0, 10), cyl(0.003, 0.003, 0.008, '#c8c8c8', 0, 0.03, 0, 8)]),
    jar: mergeGeometries([cyl(0.011, 0.011, 0.02, '#c96a3a', 0, 0, 0, 10), cyl(0.0115, 0.0115, 0.005, '#e8d8b0', 0, 0.02, 0, 10)]),
    boxp: mergeGeometries([box(0.026, 0.02, 0.02, '#5a7a4a', 0, 0, 0)]),
    pouch: mergeGeometries([box(0.024, 0.028, 0.01, '#8a4a6a', 0, 0, 0), box(0.024, 0.006, 0.011, '#6a3a52', 0, 0.014, 0)]),
  };
  const prodMat = std({ roughness: 0.5, envMapIntensity: 0.5 });
  const prodSpots = [
    ['bottle', PLACES.shopA.x - 0.012, 0.026, PLACES.shopA.z + 0.026], ['jar', PLACES.shopA.x + 0.011, 0.026, PLACES.shopA.z + 0.026],
    ['boxp', PLACES.shopB.x - 0.011, 0.028, PLACES.shopB.z + 0.026], ['pouch', PLACES.shopB.x + 0.011, 0.028, PLACES.shopB.z + 0.026],
    ['bottle', PLACES.shopC.x, 0.024, PLACES.shopC.z + 0.025],
  ];
  W.products = [];
  const prodT0 = [BEAT.shops, BEAT.shops, BEAT.shops + 0.8, BEAT.shops + 0.8, BEAT.shops + 1.6];
  prodSpots.forEach(([k, x, y, z], i) => {
    const p = new THREE.Mesh(prodGeo[k], prodMat); p.position.set(x, y, z); p.scale.setScalar(0.42); p.castShadow = true; G.add(p);
    W.products.push({ p, y, t0: prodT0[i] });
  });
  // produk pahlawan: terbang dari toko ke pelanggan
  const hero = new THREE.Mesh(prodGeo.bottle, prodMat); hero.scale.setScalar(0.42); hero.castShadow = true; G.add(hero); W.hero = hero;
  // cincin indikator transaksi
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0016, 8, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.3, 0.5), transparent: true, opacity: 0 }));
  ring.position.set(PLACES.shopB.x, 0.085, PLACES.shopB.z); ring.rotation.x = Math.PI / 2; G.add(ring); W.ring = ring;

  /* ---------- kotak pesanan: instancing prosedural ---------- */
  const NB = 140, boxData = [];
  {
    const R2 = rng(77);
    for (let i = 0; i < NB; i++) {
      const layer = i < 60 ? 0 : i < 105 ? 1 : 2;
      const gx = (i % 10) - 4.5, gz = ((i / 10) | 0) % 6 - 2.5;
      boxData.push({
        x: PLACES.pack.x + gx * 0.0112 + (R2() - 0.5) * 0.003,
        z: PLACES.pack.z + gz * 0.0112 + (R2() - 0.5) * 0.003,
        y: layer * 0.011, s: 0.9 + R2() * 0.2, r: (R2() - 0.5) * 0.22,
        t0: BEAT.boxes + (i / NB) * 5.5 + R2() * 0.4,
        c: ['#a87c4e', '#96703f', '#b08a55', '#8a6a42', '#9c7748', '#b58a58'][(R2() * 6) | 0],
      });
    }
  }
  const boxesIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0105, 0.0085, 0.0105),
    new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.2 }), NB);
  boxesIM.castShadow = boxesIM.receiveShadow = true; boxesIM.frustumCulled = false;
  boxData.forEach((b, i) => boxesIM.setColorAt(i, col(b.c)));
  G.add(boxesIM); W.boxes = boxesIM;

  /* ---------- koin: instancing, terbang ke nampan komisi ---------- */
  const NC = 72, coinData = [];
  {
    const R3 = rng(55);
    const shops = [PLACES.shopA, PLACES.shopB, PLACES.shopC];
    for (let i = 0; i < NC; i++) {
      const s = shops[i % 3];
      coinData.push({
        x0: s.x + (R3() - 0.5) * 0.023, z0: s.z + 0.023 + (R3() - 0.5) * 0.014,
        tx: PLACES.tray.x + ((i % 8) - 3.5) * 0.0072 + (R3() - 0.5) * 0.0022,
        tz: PLACES.tray.z + (((i / 8) | 0) % 6 - 2.5) * 0.0072 + (R3() - 0.5) * 0.0022,
        ty: 0.007 + ((i / 24) | 0) * 0.0022,
        t0: BEAT.coins + (i / NC) * 14.5 + R3() * 0.5, dur: 1.0 + R3() * 0.6,
        h: 0.022 + R3() * 0.028, ph: R3() * 6.28,
      });
    }
  }
  const coinsIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.0018, 14),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1.0, roughness: 0.27, envMapIntensity: 1.3 }), NC);
  coinsIM.castShadow = true; coinsIM.frustumCulled = false; G.add(coinsIM); W.coins = coinsIM;

  /* ---------- dokumen digital: instancing ke rak ---------- */
  const ND = 24, docData = [];
  {
    const R4 = rng(31);
    for (let i = 0; i < ND; i++) {
      const rack = i < 13 ? PLACES.rack1 : PLACES.rack2;
      const shelf = i % 3;
      docData.push({
        tx: rack.x + ((i % 5) - 2) * 0.012 + (R4() - 0.5) * 0.0025,
        ty: 0.014 + shelf * 0.029, tz: rack.z + (R4() - 0.5) * 0.01,
        t0: BEAT.docs + (i / ND) * 4.6 + R4() * 0.3, dur: 1.3 + R4() * 0.5,
        ry: (R4() - 0.5) * 0.3, ph: R4() * 6.28,
      });
    }
  }
  const docsIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 0.004, 0.036),
    new THREE.MeshStandardMaterial({ color: 0xf2ecdd, roughness: 0.55, side: THREE.DoubleSide, envMapIntensity: 0.4 }), ND);
  docsIM.castShadow = true; docsIM.frustumCulled = false; G.add(docsIM); W.docs = docsIM;

  /* ---------- pembaruan deterministik ---------- */
  const dm = new THREE.Object3D();
  const cDim = new THREE.Color(0.10, 0.12, 0.16), cLit = new THREE.Color(2.3, 1.55, 0.78), cRed = new THREE.Color(2.6, 0.32, 0.16), cTmp = new THREE.Color();
  W.update = t => {
    const uScreen = U.uScreen.value, uLamp = U.uLamp.value, uWarm = U.uWarm.value, uDanger = U.uDanger.value;
    if (Math.abs(uScreen - screenDrawn) > 0.01) drawScreen(uScreen);
    screenLight.intensity = uScreen * 0.9;
    spot.intensity = uLamp * 5.4;
    bulb.material.color.setRGB(0.2 + uLamp * 2.6, 0.16 + uLamp * 1.8, 0.1 + uLamp * 0.9);
    redLight.intensity = uDanger * 2.2;
    cityLight.intensity = uWarm * 0.5;
    moon.intensity = 0.65 * (1 - uLamp * 0.35);
    hemi.intensity = 0.45 + uLamp * 0.3 + uWarm * 0.25;

    // objek modal: naik dari layar HP dengan animasi mekanis
    for (const m of modal) {
      const u = clamp((t - m.t0) / 1.6), g = ease(u);
      m.g.visible = u > 0;
      m.g.position.set(lerp(0, m.spot.x, g), lerp(0.012, 0, g) + Math.sin(g * Math.PI) * 0.045, lerp(0, m.spot.z, g));
      m.g.scale.setScalar((0.15 + 0.85 * g) * 0.74);
      m.g.rotation.set(lerp(-1.2, 0, g), lerp(0.8, 0, g), 0);
    }
    // bangunan tumbuh dari meja
    for (const b of buildings) {
      const g = ease((t - b.t0) / b.dur);
      b.g.visible = g > 0.001;
      b.g.scale.set(CS, Math.max(g, 0.001) * CS, CS);
      if (b.danger) { b.g.rotation.z = uDanger * 0.025; b.g.rotation.x = uDanger * 0.012; }
      if (b.wins) {
        const im = b.wins, thr = im.userData.thr;
        for (let i = 0; i < thr.length; i++) {
          const k = smooth(thr[i], thr[i] + 0.35, uWarm);
          cTmp.copy(cDim).lerp(b.danger ? cRed : cLit, k);
          if (b.danger) cTmp.lerp(cRed, uDanger * 0.7);
          im.setColorAt(i, cTmp);
        }
        im.instanceColor.needsUpdate = true;
      }
    }
    { // kepala lampu jalan
      const im = W.lampHeads, thr = im.userData.thr;
      for (let i = 0; i < thr.length; i++) { cTmp.copy(cDim).lerp(cLit, smooth(thr[i], thr[i] + 0.3, uWarm)); im.setColorAt(i, cTmp); }
      im.instanceColor.needsUpdate = true;
    }
    // retakan & tanda peringatan
    crack.material.opacity = uDanger * 0.95;
    warn.material.opacity = uDanger; warn.scale.setScalar(0.01 + uDanger * 0.99);
    warn.position.y = 0.105 + Math.sin(t * 2.2) * 0.002 * uDanger;

    // kotak pesanan menumpuk
    boxData.forEach((b, i) => {
      const g = ease((t - b.t0) / 0.7);
      dm.position.set(b.x, b.y * g + 0.012 * g, b.z);
      dm.rotation.set(0, b.r, 0); dm.scale.setScalar(Math.max(g * b.s, 0.0001));
      dm.updateMatrix(); boxesIM.setMatrixAt(i, dm.matrix);
    });
    boxesIM.instanceMatrix.needsUpdate = true;

    // koin: terbang, lalu menumpuk di nampan; membeku saat bahaya
    const tEff = Math.min(t, BEAT.danger + 0.4);
    coinData.forEach((c, i) => {
      const u = clamp((tEff - c.t0) / c.dur);
      if (u <= 0) { dm.scale.setScalar(0.0001); dm.position.set(c.x0, -1, c.z0); }
      else if (u >= 1) { dm.position.set(c.tx, c.ty, c.tz); dm.rotation.set(0, c.ph, 0); dm.scale.setScalar(1); }
      else {
        const g = ease(u);
        dm.position.set(lerp(c.x0, c.tx, g), lerp(0.05, c.ty, g) + Math.sin(g * Math.PI) * c.h, lerp(c.z0, c.tz, g));
        dm.rotation.set(g * 9 + c.ph, c.ph, g * 5); dm.scale.setScalar(1);
      }
      dm.updateMatrix(); coinsIM.setMatrixAt(i, dm.matrix);
    });
    coinsIM.instanceMatrix.needsUpdate = true;

    // produk pahlawan: toko → pelanggan
    {
      const u = clamp((t - BEAT.flight) / 2.0), g = ease(u);
      hero.visible = u > 0 && u < 1;
      if (hero.visible) {
        hero.position.set(lerp(PLACES.shopB.x, PLACES.customer.x, g), 0.03 + Math.sin(g * Math.PI) * 0.04, lerp(PLACES.shopB.z + 0.026, PLACES.customer.z, g));
        hero.rotation.y = g * 6;
      }
      const rp = clamp((t - BEAT.promo) / 1.4) * (1 - clamp((t - BEAT.flight) / 1.0));
      ring.material.opacity = rp * (0.55 + 0.45 * Math.sin(t * 5));
      ring.scale.setScalar(0.7 + 0.5 * rp + Math.sin(t * 5) * 0.08);
    }

    // dokumen: dari layar ke rak
    docData.forEach((d, i) => {
      const u = clamp((t - d.t0) / d.dur), g = ease(u);
      if (u <= 0) { dm.scale.setScalar(0.0001); dm.position.set(0, -1, 0); }
      else {
        dm.position.set(lerp(0, d.tx, g), lerp(0.02, d.ty, g) + Math.sin(g * Math.PI) * 0.035, lerp(0, d.tz, g));
        dm.rotation.set(lerp(-0.9, 0, g), d.ry, lerp(0.4, 0, g));
        dm.scale.setScalar(0.4 + 0.6 * g);
      }
      dm.updateMatrix(); docsIM.setMatrixAt(i, dm.matrix);
    });
    docsIM.instanceMatrix.needsUpdate = true;

    // mobil mini berputar di jalan
    {
      const active = (t > BEAT.shops && t < BEAT.danger) || t > BEAT.calm;
      car.visible = active;
      if (active) {
        const u = (t * 0.14) % 1, x = lerp(-0.42, 0.42, u < 0.5 ? u * 2 : (1 - u) * 2);
        car.position.set(x, 0.002, -0.245 + Math.sin(t * 0.9) * 0.004);
        car.rotation.y = u < 0.5 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
    // pelanggan: anggukan halus
    cust.position.y = Math.abs(Math.sin(t * 1.4)) * 0.0015;
    // infrastruktur & pelanggan baru muncul bersama kota
    const infra = t > BEAT.cityStart - 0.6;
    W.road.visible = infra; W.lampPosts.visible = infra; W.lampHeads.visible = infra;
    cust.visible = t > BEAT.shops;
    for (const pr of W.products) {
      const g = ease((t - pr.t0) / 2.1);
      pr.p.visible = g > 0.4;
      pr.p.scale.setScalar(Math.max(g, 0.001) * 0.42);
      pr.p.position.y = pr.y * g;
    }
  };
  return W;
}
