import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rng, lerp, clamp, smooth, ease } from './shared.js';

const R = rng(51);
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
const bx = (w, h, d, c, x, y, z, ry = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), c);
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, s = 10) => paint(new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y + h / 2, z), c);
const sph = (r, c, x, y, z, s = 12) => paint(new THREE.SphereGeometry(r, s, s).translate(x, y, z), c);
function beam(a, b, r, c) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, c);
}
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05, ...o });
function mesh(parts, mat) {
  const m = new THREE.Mesh(mergeGeometries(parts), mat || std());
  m.castShadow = true; m.receiveShadow = true; return m;
}
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const n3 = (x, y, z) => Math.sin(x * 3.1 + Math.sin(y * 2.3)) * 0.5 + Math.sin(y * 2.7 + Math.sin(z * 1.9)) * 0.3 + Math.sin(z * 3.3 + Math.sin(x * 2.1)) * 0.2;

/* ---------- otak hero: dua hemisfer berlipat + serebelum + batang otak ---------- */
function brainHalf(half) {
  const g = new THREE.SphereGeometry(1, 64, 44);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const w1 = n3(x * 2.0, y * 2.0, z * 2.0);
    const w2 = n3(x * 3.4 + 5.1, y * 3.4, z * 3.4 - 2.7);
    const ridge = Math.sin(8.5 * y + 5.0 * w1) * Math.sin(6.5 * z + 4.0 * w2);
    const r = 1 + 0.055 * ridge + 0.03 * w1;
    x *= r * 0.97; y *= r * 0.84; z *= r * 1.12;
    if (x * half < 0) x = x * 0.02;      // sisi dalam dipipihkan -> permukaan medialis
    x += half * 0.055;                    // celah sulkus antar hemisfer
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildWorld(scene) {
  const W = { group: new THREE.Group() };
  scene.add(W.group);
  const G = W.group;

  /* ---------- lantai panggung ---------- */
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#171310'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      g.fillStyle = R() < 0.5 ? '#1b1613' : '#191411'; g.fillRect(0, y, w, 62);
      g.fillStyle = '#0f0c0a'; g.fillRect(0, y + 62, w, 2);
      const off = ((y / 64) % 2) * 180;
      for (let x = off; x < w; x += 360) { g.fillStyle = '#0f0c0a'; g.fillRect(x, y, 2, 62); }
    }
    for (let i = 0; i < 5200; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,225,180,.05)'; g.fillRect(R() * w, R() * h, 2 + R() * 3, 1 + R() * 2); }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
  floor.receiveShadow = true; G.add(floor);
  G.add(mesh([cyl(10, 9.7, 0.5, '#100d0b', 0, -0.5, 0, 64)], std({ roughness: 1 }), false));

  /* ---------- dinding set ---------- */
  const walls = [
    box(13.5, 5.6, 0.16, '#2a221b', 0, 0, -3.6),
    box(0.16, 5.6, 9.4, '#262019', -6.0, 0, 1.0),
    box(0.16, 5.6, 9.4, '#262019', 6.0, 0, 1.0),
    box(13.5, 0.2, 0.08, '#3a2f25', 0, 0, -3.48),
    box(0.08, 0.2, 9.4, '#3a2f25', -5.88, 0, 1.0),
    box(0.08, 0.2, 9.4, '#3a2f25', 5.88, 0, 1.0),
    box(13.5, 0.14, 0.1, '#211a15', 0, 5.6, -3.6),       // crown
  ];
  G.add(mesh(walls));

  /* ---------- meja kerja ---------- */
  const desk = [];
  desk.push(box(4.4, 0.1, 1.9, '#7a5540', 0, 0.84, 0.35));
  desk.push(box(4.5, 0.06, 2.0, '#5d3f2e', 0, 0.78, 0.35));
  for (const [x, z] of [[-2.05, -0.45], [2.05, -0.45], [-2.05, 1.15], [2.05, 1.15]]) desk.push(box(0.14, 0.78, 0.14, '#54382a', x, 0, z));
  desk.push(box(1.2, 0.62, 1.7, '#6a4a36', 1.5, 0.14, 0.35));
  desk.push(box(0.5, 0.05, 0.06, '#c9a86a', 1.5, 0.42, 1.2));
  desk.push(box(0.5, 0.05, 0.06, '#c9a86a', 1.5, 0.2, 1.2));
  // tumpukan buku kanan
  desk.push(bx(0.6, 0.09, 0.42, '#8a4a3a', 1.2, 0.94, 0.5, 0.12));
  desk.push(bx(0.56, 0.08, 0.4, '#3a5a7a', 1.24, 1.03, 0.48, -0.09));
  desk.push(bx(0.5, 0.07, 0.36, '#7a6a3a', 1.2, 1.11, 0.5, 0.05));
  // gelas pensil + pensil
  desk.push(cyl(0.085, 0.075, 0.2, '#39424a', 1.9, 0.94, 0.95, 12));
  desk.push(bx(0.02, 0.3, 0.02, '#f0b45a', 1.88, 1.0, 0.93, 0.3));
  desk.push(bx(0.02, 0.28, 0.02, '#ff7a55', 1.93, 1.0, 0.97, -0.2));
  // pena di meja
  desk.push(bx(0.03, 0.34, 0.03, '#e8e2d4', 0.2, 0.95, 1.15, 1.9));
  // buku bawah + halaman buku catatan (tutup punya engsel sendiri)
  desk.push(box(1.02, 0.02, 0.74, '#28405e', -0.5, 0.94, 0.6));
  desk.push(box(0.96, 0.03, 0.68, '#f0e8d4', -0.5, 0.96, 0.6));
  for (let i = 0; i < 6; i++) desk.push(box(0.74, 0.004, 0.02, '#c2b491', -0.55, 0.992, 0.36 + i * 0.09));
  G.add(mesh(desk));

  /* buku catatan: penutup berengsel yang menutup di metode 1 */
  const lidG = new THREE.Group(); lidG.position.set(-1.0, 0.99, 0.6);
  const lid = new THREE.Mesh(mergeGeometries([box(1.0, 0.03, 0.72, '#28405e', 0.5, 0, 0)]), std());
  lid.castShadow = lid.receiveShadow = true; lidG.add(lid);
  lidG.rotation.z = Math.PI;              // posisi terbuka
  G.add(lidG); W.nbLid = lidG;

  /* ---------- kursi ---------- */
  const chair = [];
  chair.push(bx(0.52, 0.06, 0.52, '#4a3a30', 0, 0.47, 0));
  chair.push(bx(0.52, 0.56, 0.06, '#4a3a30', 0, 0.53, 0.26));
  chair.push(bx(0.4, 0.06, 0.05, '#5d4a3c', 0, 0.78, 0.25));
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) chair.push(cyl(0.025, 0.02, 0.47, '#3a2e26', x, 0, z, 6));
  const chairM = mesh(chair); chairM.position.set(0.55, 0, 2.1); chairM.rotation.y = -0.12; G.add(chairM);

  /* ---------- lampu meja ---------- */
  const lamp = [];
  lamp.push(cyl(0.16, 0.18, 0.04, '#2c3036', -1.85, 0.94, -0.1, 16));
  lamp.push(beam(V(-1.85, 0.98, -0.1), V(-1.62, 1.78, -0.04), 0.024, '#3a4046'));
  lamp.push(beam(V(-1.62, 1.78, -0.04), V(-1.24, 1.9, 0.16), 0.024, '#3a4046'));
  G.add(mesh(lamp));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.19, 0.26, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: '#343a40', roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
  shade.position.set(-1.16, 1.86, 0.2); shade.rotation.z = 2.35; shade.rotation.x = -0.35;
  shade.castShadow = true; G.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.15) }));
  bulb.position.set(-1.1, 1.8, 0.24); G.add(bulb);
  const lampLight = new THREE.PointLight(0xffcf96, 4.5, 8, 2); lampLight.position.copy(bulb.position); G.add(lampLight);

  /* ---------- jam dinding ---------- */
  const clock = new THREE.Group(); clock.position.set(2.75, 3.55, -3.48);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40), new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.85 }));
  face.position.z = 0.05; face.receiveShadow = true; clock.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 10, 40), new THREE.MeshStandardMaterial({ color: '#2c2620', roughness: 0.6 }));
  ring.position.z = 0.05; clock.add(ring);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#241e19' }));
  back.position.z = 0.0; clock.add(back);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(i % 3 ? 0.025 : 0.04, i % 3 ? 0.07 : 0.11, 0.02), new THREE.MeshStandardMaterial({ color: '#2a241e' }));
    tick.position.set(Math.sin(a) * 0.41, Math.cos(a) * 0.41, 0.062); tick.rotation.z = -a; clock.add(tick);
  }
  const mkHand = (len, w, c, z) => { const gg = new THREE.BoxGeometry(w, len, 0.02).translate(0, len / 2 - 0.05, 0); const m = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); m.position.z = z; clock.add(m); return m; };
  W.minHand = mkHand(0.36, 0.03, '#1e1a16', 0.075);
  W.hourHand = mkHand(0.25, 0.045, '#1e1a16', 0.085);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), new THREE.MeshStandardMaterial({ color: '#c0553f' })); pin.position.z = 0.1; clock.add(pin);
  G.add(clock);

  /* ---------- kalender + penanda interval ---------- */
  const cal = new THREE.Group(); cal.position.set(-2.7, 3.3, -3.5);
  cal.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.0, 0.06), new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.9 })));
  const calHdr = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.32, 0.03), new THREE.MeshStandardMaterial({ color: '#c0553f', roughness: 0.8 }));
  calHdr.position.y = 0.83; cal.add(calHdr);
  const gridTex = canvasTex(512, 460, (g, w, h) => {
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b9ae94'; g.lineWidth = 3;
    const x0 = 26, y0 = 70, cw = (w - 52) / 7, ch = (h - 96) / 5;
    for (let i = 0; i <= 7; i++) { g.beginPath(); g.moveTo(x0 + i * cw, y0); g.lineTo(x0 + i * cw, y0 + 5 * ch); g.stroke(); }
    for (let j = 0; j <= 5; j++) { g.beginPath(); g.moveTo(x0, y0 + j * ch); g.lineTo(w - 26, y0 + j * ch); g.stroke(); }
    g.fillStyle = '#8a8069';
    for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) g.fillRect(x0 + i * cw + 8, y0 + j * ch + 8, 14, 10);
  });
  const gridP = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.44), new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.9 }));
  gridP.position.set(0, -0.26, 0.035); cal.add(gridP);
  G.add(cal);
  // penanda 1-3-7-14 hari
  W.marks = [];
  const markMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.15, 0.4), transparent: true, opacity: 0, depthWrite: false });
  [[0, 0], [2, 0], [0, 2], [3, 2]].forEach(([cIdx, rIdx]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.24), markMat());
    m.position.set(-0.8 + (cIdx + 0.5) * (1.6 / 7), 0.46 - (rIdx + 0.5) * 0.288, 0.05);
    cal.add(m); W.marks.push(m);
  });

  /* ---------- poster diagram pengetahuan ---------- */
  const posterTex = canvasTex(512, 384, (g, w, h) => {
    g.fillStyle = '#101418'; g.fillRect(0, 0, w, h);
    const nodes = [[90, 90], [250, 60], [420, 120], [160, 220], [330, 240], [440, 320], [80, 330]];
    g.strokeStyle = 'rgba(240,180,90,.75)'; g.lineWidth = 3;
    const links = [[0, 1], [1, 2], [0, 3], [1, 4], [3, 4], [4, 5], [3, 6], [2, 5]];
    links.forEach(([a, b]) => { g.beginPath(); g.moveTo(nodes[a][0], nodes[a][1]); g.lineTo(nodes[b][0], nodes[b][1]); g.stroke(); });
    nodes.forEach(([x, y], i) => {
      g.fillStyle = i % 3 === 0 ? '#f0b45a' : i % 3 === 1 ? '#4fd8c8' : '#ff7a55';
      g.beginPath(); g.arc(x, y, 14 + (i % 3) * 5, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x - 4, y - 4, 4, 0, 7); g.fill();
    });
    g.fillStyle = 'rgba(240,180,90,.5)';
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % h, 3, 3);
  });
  const poster = [];
  poster.push(box(2.1, 1.6, 0.06, '#3a3128', 0.35, 3.15, -3.53));
  const posterP = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.4), new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.85 }));
  posterP.position.set(0.35, 3.96, -3.48); G.add(posterP);
  G.add(mesh(poster));

  /* ---------- sticky notes ---------- */
  const notes = [];
  notes.push(bx(0.26, 0.26, 0.01, '#f5d76e', 1.15, 2.72, -3.5, 0.06));
  notes.push(bx(0.26, 0.26, 0.01, '#f2a76b', 1.5, 2.5, -3.5, -0.08));
  notes.push(bx(0.26, 0.26, 0.01, '#8fd3f4', 1.2, 2.3, -3.5, 0.04));
  G.add(mesh(notes));

  /* ---------- rak buku di dinding kanan ---------- */
  const shelf = [];
  for (const y of [1.45, 2.3, 3.15]) shelf.push(box(0.36, 0.05, 2.7, '#5d4230', 5.75, y, 1.2));
  shelf.push(box(0.36, 3.4, 0.07, '#5d4230', 5.75, 0, -0.12));
  shelf.push(box(0.36, 3.4, 0.07, '#5d4230', 5.75, 0, 2.52));
  const bcol = ['#8a4a3a', '#4a6a8a', '#7a6a3a', '#5a7a5a', '#6a4a6a', '#a08a5a', '#3f4f66', '#96604a'];
  for (const y of [1.5, 2.35, 3.2]) {
    let z = -0.02;
    while (z < 2.4) {
      const th = 0.05 + R() * 0.07, h = 0.34 + R() * 0.14;
      if (R() < 0.12) { shelf.push(bx(0.24, th, 0.34, bcol[(R() * bcol.length) | 0], 5.74, y + 0.05, z + 0.17, Math.PI / 2)); z += 0.36; continue; }
      shelf.push(box(0.24, h, th, bcol[(R() * bcol.length) | 0], 5.74, y + 0.05, z + th / 2));
      z += th + 0.004;
    }
  }
  G.add(mesh(shelf));

  /* ---------- otak hero ---------- */
  const brainMat = new THREE.MeshStandardMaterial({ color: '#e09a8c', roughness: 0.58, metalness: 0.0, emissive: '#41160b', emissiveIntensity: 0.4 });
  const brain = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshStandardMaterial({ color: '#2a1214', roughness: 1 }));
  core.scale.set(0.9, 0.76, 1.04); brain.add(core);
  for (const half of [-1, 1]) {
    const m = new THREE.Mesh(brainHalf(half), brainMat);
    m.castShadow = m.receiveShadow = true; brain.add(m);
  }
  // serebelum
  const cbGeo = new THREE.SphereGeometry(1, 40, 26);
  { const p = cbGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const w = n3(x * 2.5 + 9, y * 2.5, z * 2.5);
      const r = 1 + 0.05 * Math.sin(15 * y + 3 * w) + 0.02 * w;
      p.setXYZ(i, x * r * 0.5, y * r * 0.33, z * r * 0.4); }
    cbGeo.computeVertexNormals(); }
  const cb = new THREE.Mesh(cbGeo, brainMat); cb.position.set(0, -0.4, -0.66); cb.castShadow = true; brain.add(cb);
  // batang otak
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.5, 12), brainMat);
  stem.position.set(0, -0.62, -0.4); stem.rotation.x = 0.5; stem.castShadow = true; brain.add(stem);
  brain.position.set(0, 2.35, 0.05);
  G.add(brain); W.brain = brain; W.brainMat = brainMat;

  /* ---------- kartu flashcard (active recall) ---------- */
  const cardGeo = mergeGeometries([
    box(0.56, 0.36, 0.015, '#f4efe4', 0, 0, 0),
    box(0.56, 0.07, 0.02, '#f0b45a', 0, 0.29, 0),
    box(0.38, 0.03, 0.02, '#b9b1a2', -0.06, 0.16, 0),
    box(0.28, 0.03, 0.02, '#b9b1a2', -0.11, 0.08, 0),
  ]);
  const cardMat = std({ roughness: 0.85 });
  W.cards = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(cardGeo, cardMat); m.castShadow = true;
    m.userData = { sx: -0.62 + R() * 0.5, sz: 0.42 + R() * 0.4, rx: 1.7 + R() * 0.9, rz: 1.25 + R() * 0.5, hy: 1.35 + (i % 5) * 0.44, ph: R() * 6.28 };
    m.scale.setScalar(0.001); G.add(m); W.cards.push(m);
  }

  /* ---------- pita interleaving ---------- */
  W.ribs = [];
  const ribCols = [new THREE.Color(1.7, 1.1, 0.4), new THREE.Color(0.35, 1.6, 1.4), new THREE.Color(1.7, 0.6, 0.4)];
  const ribTilts = [[0, 0], [1.05, 0.5], [-1.0, 1.4]];
  for (let k = 0; k < 3; k++) {
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const a = i / 72 * Math.PI * 2;
      const r = 1.85 + 0.12 * Math.sin(a * 3 + k * 2);
      const v = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      v.applyEuler(new THREE.Euler(ribTilts[k][0], ribTilts[k][1], 0));
      v.add(new THREE.Vector3(0, 2.35, 0.05));
      pts.push(v);
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const geo = new THREE.TubeGeometry(curve, 180, 0.042, 8, true);
    const mat = new THREE.MeshStandardMaterial({ color: '#14100c', emissive: ribCols[k], emissiveIntensity: 0.9, roughness: 0.4 });
    const m = new THREE.Mesh(geo, mat);
    m.userData.total = geo.index.count;
    m.frustumCulled = false; m.visible = false;
    G.add(m); W.ribs.push(m);
  }

  /* ---------- cabang elaboration ---------- */
  W.branches = [];
  const brMat = new THREE.MeshStandardMaterial({ color: '#1a1410', emissive: '#8a5a14', emissiveIntensity: 1.1, roughness: 0.5 });
  const tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.3, 0.5) });
  const dirs = [];
  for (let i = 0; i < 16; i++) {
    const y = 1 - (i / 15) * 1.7, rad = Math.sqrt(Math.max(0, 1 - y * y));
    const th = i * 2.399963;
    dirs.push(new THREE.Vector3(Math.cos(th) * rad, y, Math.sin(th) * rad));
  }
  dirs.forEach((d, i) => {
    const p0 = new THREE.Vector3(d.x * 0.97, d.y * 0.84, d.z * 1.12).multiplyScalar(1.02).add(new THREE.Vector3(0, 2.35, 0.05));
    const dir1 = d.clone().add(new THREE.Vector3((R() - 0.5) * 0.5, (R() - 0.5) * 0.4, (R() - 0.5) * 0.5)).normalize();
    const len1 = 0.4 + R() * 0.25;
    const mkBeam = (from, dir, len, birth) => {
      const g = new THREE.CylinderGeometry(0.02, 0.03, len, 6).translate(0, len / 2, 0);
      const m = new THREE.Mesh(g, brMat);
      m.position.copy(from);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      m.scale.y = 0.001; m.visible = false;
      G.add(m);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), tipMat);
      tip.position.copy(from).addScaledVector(dir, len);
      tip.scale.setScalar(0.001); tip.visible = false;
      G.add(tip);
      W.branches.push({ mesh: m, tip, birth });
      return { end: from.clone().addScaledVector(dir, len) };
    };
    const a = mkBeam(p0, dir1, len1, i * 0.028);
    const dir2 = dir1.clone().add(new THREE.Vector3((R() - 0.5) * 0.9, (R() - 0.5) * 0.7, (R() - 0.5) * 0.9)).normalize();
    mkBeam(a.end, dir2, 0.26 + R() * 0.2, 0.34 + i * 0.028);
  });

  /* ---------- panel dual coding ---------- */
  const txtTex = canvasTex(256, 176, (g, w, h) => {
    g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0b45a'; g.fillRect(0, 0, w, 30);
    g.fillStyle = '#b9b1a2';
    const widths = [200, 170, 210, 150, 190, 120];
    widths.forEach((ww, i) => { g.fillStyle = i === 1 ? '#8a8069' : '#b9b1a2'; g.fillRect(18, 48 + i * 20, ww, 9); });
  });
  const imgTex = canvasTex(256, 176, (g, w, h) => {
    g.fillStyle = '#cfe8f6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f5c542'; g.beginPath(); g.arc(60, 46, 26, 0, 7); g.fill();
    g.fillStyle = '#4f8a5d'; g.beginPath(); g.moveTo(20, 176); g.lineTo(110, 78); g.lineTo(200, 176); g.closePath(); g.fill();
    g.fillStyle = '#3a6a8a'; g.beginPath(); g.moveTo(120, 176); g.lineTo(200, 96); g.lineTo(266, 176); g.closePath(); g.fill();
    g.fillStyle = '#5d8a4a'; g.fillRect(0, 160, w, 16);
  });
  W.panels = [txtTex, imgTex].map(tx => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.8),
      new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85, side: THREE.DoubleSide }));
    m.castShadow = true; m.visible = false; G.add(m); return m;
  });

  /* ---------- debu ---------- */
  W.motes = null;   // ditambahkan main.js

  /* ---------- pembaruan deterministik ---------- */
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  W.update = (t, st) => {
    // otak: putar, bob, denyut
    W.brain.rotation.y = t * 0.12;
    W.brain.position.y = 2.35 + Math.sin(t * 0.9) * 0.05;
    const kick = st.kick || 0;
    W.brainMat.emissiveIntensity = 0.36 + 0.16 * Math.sin(t * 2.6) + kick;
    W.glow.position.copy(W.brain.position);
    W.glow.material.opacity = 0.5 + 0.2 * Math.sin(t * 2.6) + kick * 0.55 + st.cta * 0.2;
    W.glow.scale.setScalar(5.4 + 0.4 * Math.sin(t * 1.7) + st.cta * 1.8);

    // tutup catatan
    W.nbLid.rotation.z = Math.PI * (1 - st.close);

    // kartu terbang
    W.cards.forEach((m, i) => {
      const u = m.userData, pc = clamp(st.recall * 1.45 - i * 0.05);
      if (pc <= 0.003) { m.visible = false; return; }
      m.visible = true;
      const ang = t * 0.5 + i * 0.453 + u.ph * 0.15;
      const ox = Math.cos(ang) * u.rx, oz = Math.sin(ang) * u.rz * 0.85;
      const oy = u.hy + Math.sin(t * 1.2 + u.ph) * 0.14;
      const e = ease(pc);
      m.position.set(lerp(u.sx, ox, e), lerp(1.02, oy, e) + Math.sin(pc * Math.PI) * 0.7, lerp(u.sz, oz, e));
      m.rotation.set(0.12 * Math.sin(t * 1.3 + u.ph), -ang + Math.PI / 2, 0.16 * Math.sin(t + u.ph));
      m.scale.setScalar(0.3 + 0.7 * e);
    });

    // jam
    W.minHand.rotation.z = -t * 0.85;
    W.hourHand.rotation.z = -t * 0.0708 - 1.9;

    // penanda kalender
    W.marks.forEach((m, i) => {
      const p = clamp(st.space * 2.8 - i * 0.45);
      m.visible = p > 0.01; m.scale.setScalar(Math.max(p, 0.001));
      m.material.opacity = p * 0.95;
    });

    // pita interleaving tumbuh mengikuti kata
    W.ribs.forEach((r, i) => {
      const p = clamp(st.inter * 1.7 - i * 0.17);
      if (p <= 0.004) { r.visible = false; return; }
      r.visible = true;
      const total = r.userData.total;
      r.geometry.setDrawRange(0, Math.floor(p * total / 48) * 48);
      r.material.emissiveIntensity = 0.75 + 0.5 * Math.sin(t * 3 + i * 2.1);
    });

    // cabang elaboration
    W.branches.forEach(b => {
      const p = clamp((st.elab - b.birth) / 0.3);
      const on = p > 0.004;
      b.mesh.visible = on; b.mesh.scale.y = Math.max(p, 0.001);
      const tp = clamp((p - 0.82) / 0.18);
      b.tip.visible = tp > 0.01;
      b.tip.scale.setScalar(Math.max(tp, 0.001) * (0.85 + 0.3 * Math.sin(t * 5 + b.birth * 40)));
    });

    // panel dual coding: orbit lalu menyatu ke otak
    const vis = st.dual, mrg = ease(st.merge);
    W.panels.forEach((m, k) => {
      if (vis <= 0.01) { m.visible = false; return; }
      m.visible = true;
      const ang = t * 0.7 + k * Math.PI;
      const radius = lerp(2.45, 0.3, mrg);
      const y = 2.35 + (k ? -0.55 : 0.55) * (1 - mrg) + Math.sin(t * 1.1 + k * 3) * 0.12 * (1 - mrg);
      tmpA.set(Math.cos(ang) * radius, y, Math.sin(ang) * radius * 0.85);
      m.position.copy(tmpA);
      m.scale.setScalar(Math.max(vis * (1 - mrg * 0.96), 0.001));
      tmpB.set(tmpA.x * 2, tmpA.y, tmpA.z * 2);
      m.lookAt(tmpB);
    });
  };
  return W;
}
