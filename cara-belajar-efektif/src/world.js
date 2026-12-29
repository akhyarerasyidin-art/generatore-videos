import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, rng, lerp, clamp, smooth, win, pulse } from './shared.js';
import { makeMotes, makeBurst, makeRing, makeShaft } from './fx.js';

const R = rng(1305);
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
const cyl = (r0, r1, h, c, x = 0, y = 0, z = 0, s = 12) => paint(new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y + h / 2, z), c);
const sph = (r, c, x, y, z, s = 14) => paint(new THREE.SphereGeometry(r, s, Math.max(8, s - 4)).translate(x, y, z), c);
function beam(a, b, r, c) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, c);
}
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, ...o });
function mesh(parts, mat, cast = true) {
  const m = new THREE.Mesh(mergeGeometries(parts), mat || std());
  m.castShadow = cast; m.receiveShadow = true; return m;
}
const glowMat = (c, i = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.4 });

export const PLACES = {
  desk: V(0, 2.1, 0), book: V(-0.3, 2.35, -0.9), student: V(0, 3.3, -2.75), friend: V(5.6, 3.0, -2.6),
  brain: V(-1.8, 9.8, -7.5), concept: V(0, 7.1, -1.2), morph: V(2.9, 5.0, -2.8),
  clock: V(-6.4, 2.2, 3.4), calendar: V(9.5, 7.5, -9.0), center: V(0, 4.2, -1),
};
const REVISITS = [98.5, 104, 110.5];

/* ================= manusia miniatur ================= */
function makePerson({ skin, shirt, pants, hair, bun }) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);          // origin = pinggul
  const P = { root, body };

  // torso (kemeja) + kerah
  const torso = mesh([
    paint(new THREE.CapsuleGeometry(0.54, 0.72, 6, 16).translate(0, 0.72, 0), shirt),
    paint(new THREE.TorusGeometry(0.30, 0.09, 8, 20).rotateX(Math.PI / 2).translate(0, 1.38, 0), shirt),
  ], std({ roughness: 0.9 }));
  body.add(torso);

  // kepala (pivot leher)
  const headPivot = new THREE.Group(); headPivot.position.set(0, 1.42, 0); body.add(headPivot);
  const hairParts = [
    // kubah rambut berpusat pada kepala (bukan lebih rendah -> dulu terlihat seperti jenggot)
    paint(new THREE.SphereGeometry(0.625, 22, 16, 0, Math.PI * 2, 0, 1.28).scale(1.02, 0.92, 1.02).translate(0, 0.60, -0.11), hair),
    paint(new THREE.SphereGeometry(0.27, 12, 10).translate(0, 0.82, -0.44), hair),
  ];
  if (bun) hairParts.push(paint(new THREE.CapsuleGeometry(0.125, 0.55, 4, 8).rotateX(0.35).translate(0, 0.28, -0.58), hair));
  const head = mesh([
    paint(new THREE.SphereGeometry(0.58, 26, 20).translate(0, 0.48, 0), skin),
    sph(0.09, skin, 0, 0.42, 0.56, 8),                                        // hidung
    sph(0.055, '#241a14', -0.21, 0.54, 0.53, 8), sph(0.055, '#241a14', 0.21, 0.54, 0.53, 8), // mata
    paint(new THREE.TorusGeometry(0.20, 0.028, 6, 22).translate(-0.21, 0.54, 0.56), '#2c2620'),
    paint(new THREE.TorusGeometry(0.20, 0.028, 6, 22).translate(0.21, 0.54, 0.56), '#2c2620'),
    box(0.16, 0.045, 0.045, '#2c2620', 0, 0.56, 0.56),
    sph(0.13, skin, -0.57, 0.48, 0, 8), sph(0.13, skin, 0.57, 0.48, 0, 8),    // telinga
  ], std({ roughness: 0.65 }));
  const hairM = mesh(hairParts, std({ roughness: 0.95 }));
  headPivot.add(head, hairM);
  P.head = headPivot;

  // lengan (pivot bahu, kapsul menghadap ke bawah)
  const mkArm = side => {
    const g = new THREE.Group(); g.position.set(0.60 * side, 1.22, 0);
    const m = mesh([
      paint(new THREE.CapsuleGeometry(0.165, 0.52, 4, 12).translate(0, -0.42, 0), shirt),
      sph(0.17, skin, 0, -0.92, 0.02, 10),
    ], std({ roughness: 0.85 }));
    g.add(m); body.add(g); return g;
  };
  P.armL = mkArm(-1); P.armR = mkArm(1);

  // dasar duduk: paha ke depan (+Z) lalu betis turun
  const seated = mesh([
    paint(new THREE.CapsuleGeometry(0.42, 0.34, 4, 14).scale(1.25, 0.72, 1).translate(0, -0.12, 0), pants),
    paint(new THREE.CapsuleGeometry(0.21, 0.5, 4, 12).rotateX(Math.PI / 2).translate(-0.30, -0.18, 0.45), pants),
    paint(new THREE.CapsuleGeometry(0.21, 0.5, 4, 12).rotateX(Math.PI / 2).translate(0.30, -0.18, 0.45), pants),
    paint(new THREE.CapsuleGeometry(0.17, 0.46, 4, 12).translate(-0.30, -0.62, 0.84), pants),
    paint(new THREE.CapsuleGeometry(0.17, 0.46, 4, 12).translate(0.30, -0.62, 0.84), pants),
    box(0.34, 0.18, 0.55, '#3a2d24', -0.30, -1.16, 0.86), box(0.34, 0.18, 0.55, '#3a2d24', 0.30, -1.16, 0.86),
  ], std({ roughness: 0.9 }));
  body.add(seated); P.seated = seated;

  // kaki berdiri (pivot pinggul, kapsul ke bawah)
  const mkLeg = side => {
    const g = new THREE.Group(); g.position.set(0.30 * side, -0.08, 0);
    const m = mesh([
      paint(new THREE.CapsuleGeometry(0.205, 0.95, 4, 12).translate(0, -0.72, 0), pants),
      box(0.34, 0.18, 0.58, '#3a2d24', 0, -1.78, 0.10),
    ], std({ roughness: 0.9 }));
    g.add(m); body.add(g); return g;
  };
  P.legL = mkLeg(-1); P.legR = mkLeg(1);
  return P;
}

function makeChair(color) {
  const g = new THREE.Group();
  const parts = [
    box(1.55, 0.16, 1.45, color, 0, 0.98, 0),
    box(1.55, 1.15, 0.16, color, 0, 1.12, -0.68),
    box(1.30, 0.10, 1.20, '#e8dcc4', 0, 1.14, 0.02),
  ];
  for (const x of [-0.62, 0.62]) for (const z of [-0.58, 0.58]) parts.push(cyl(0.07, 0.055, 0.98, '#5a4632', x, 0, z, 8));
  g.add(mesh(parts, std({ roughness: 0.8 })));
  return g;
}

/* ================= dunia ================= */
export function buildWorld(scene) {
  const W = { group: new THREE.Group() };
  scene.add(W.group);
  const G = W.group;

  /* ---------- lantai papan + panggung + karpet ---------- */
  const SZ = 512, cv = document.createElement('canvas'); cv.width = cv.height = SZ;
  const g2 = cv.getContext('2d');
  const planks = ['#7a5a3c', '#84643f', '#705136', '#7d5f3e', '#6b4c32'];
  for (let r = 0; r < 8; r++) {
    g2.fillStyle = planks[r % planks.length]; g2.fillRect(0, r * 64, SZ, 64);
    g2.fillStyle = 'rgba(40,26,14,.55)'; g2.fillRect(0, r * 64, SZ, 3);
    g2.fillStyle = 'rgba(40,26,14,.4)'; g2.fillRect(((r * 197) % SZ), r * 64, 3, 64);
    for (let i = 0; i < 46; i++) { g2.fillStyle = R() < 0.5 ? 'rgba(255,220,170,.06)' : 'rgba(30,18,8,.10)'; g2.fillRect(R() * SZ, r * 64 + R() * 60, 8 + R() * 30, 1.4); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 5); tex.anisotropy = 8;
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(18, 17.2, 0.7, 56), new THREE.MeshStandardMaterial({ color: '#4c3826', roughness: 0.95 }));
  platform.position.y = -0.35; platform.receiveShadow = true; G.add(platform);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  floor.position.y = 0.01; floor.receiveShadow = true; G.add(floor);
  const rug1 = new THREE.Mesh(new THREE.CircleGeometry(9.6, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8f4630', roughness: 1 }));
  rug1.position.set(0.5, 0.03, -0.6); rug1.receiveShadow = true; G.add(rug1);
  const rug2 = new THREE.Mesh(new THREE.RingGeometry(6.4, 8.4, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f6f74', roughness: 1 }));
  rug2.position.set(0.5, 0.045, -0.6); rug2.receiveShadow = true; G.add(rug2);

  // pulau melayang jauh (parallax latar)
  const isles = [];
  for (let i = 0; i < 6; i++) {
    const grp = new THREE.Group();
    const a = i / 6 * Math.PI * 2 + 0.4, rad = 30 + (i % 3) * 9;
    const cone = mesh([paint(new THREE.ConeGeometry(3.2 + R() * 2, 4 + R() * 2, 9).rotateX(Math.PI).translate(0, -1.6, 0), '#5a4a3a'),
      cyl(3.0 + R() * 2, 3.4 + R() * 2, 0.7, '#6b7a4a', 0, -0.3, 0, 12),
      cyl(0.12, 0.18, 1.6, '#5a4632', 0.5, 0.3, 0.3, 7), sph(0.9, '#4c6b34', 0.5, 2.2, 0.3, 10)], std({ roughness: 1 }));
    grp.add(cone); grp.position.set(Math.cos(a) * rad, -2 + R() * 6, Math.sin(a) * rad - 6);
    grp.userData.ph = R() * 6.28; grp.userData.baseY = grp.position.y;
    G.add(grp); isles.push(grp);
  }
  W.isles = isles;

  /* ---------- dinding belakang, jendela, rak buku, poster abstrak ---------- */
  const wall = mesh([
    box(56, 21, 0.5, '#33555c', 0, 0, -13.4),
    box(56, 1.1, 0.62, '#27424a', 0, 0, -13.35),
    box(56, 0.5, 0.62, '#7a5a3c', 0, 5.4, -13.35),
  ], std({ roughness: 0.96 }), false);
  wall.receiveShadow = true; G.add(wall);

  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 8.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.88, 0.76, 0.54) }));
  winGlow.position.set(-11.5, 11.4, -13.1); G.add(winGlow);
  const winFrame = mesh([
    box(8.0, 0.45, 0.3, '#5a4632', -11.5, 15.5, -13.05), box(8.0, 0.45, 0.5, '#5a4632', -11.5, 7.3, -13.05),
    box(0.45, 8.6, 0.3, '#5a4632', -15.35, 7.3, -13.05), box(0.45, 8.6, 0.3, '#5a4632', -7.65, 7.3, -13.05),
    box(0.28, 8.4, 0.24, '#5a4632', -11.5, 7.3, -13.08), box(7.2, 0.28, 0.24, '#5a4632', -11.5, 11.3, -13.08),
  ], std());
  G.add(winFrame);
  const shaft = makeShaft(); shaft.position.set(-7.2, 8.2, -8.6); shaft.rotation.set(0.5, 0, 0.62);
  shaft.visible = false; // siluet kerucut terbaca sebagai poligon abu acak di frame dekat — dimatikan
  G.add(shaft);

  // rak buku kanan-belakang
  const shelf = new THREE.Group(); shelf.position.set(13.5, 0, -12.2); G.add(shelf);
  const sParts = [box(0.4, 9.5, 1.5, '#4c3826', -3.4, 0, 0), box(0.4, 9.5, 1.5, '#4c3826', 3.4, 0, 0), box(7.2, 0.4, 1.5, '#4c3826', 0, 9.3, 0)];
  for (const y of [0.3, 3.3, 6.3]) sParts.push(box(7.2, 0.3, 1.5, '#5d4630', 0, y, 0));
  shelf.add(mesh(sParts, std()));
  const bookCols = ['#b5523c', '#2f7f86', '#d9a441', '#5d7a52', '#7a5fa0', '#c97e4a', '#46648c', '#a34a62'];
  const shelfBooks = [];
  for (const sy of [0.6, 3.6, 6.6]) {
    let x = -3.1;
    while (x < 2.9) { const bw = 0.32 + R() * 0.3, bh = 1.9 + R() * 0.7;
      shelfBooks.push(box(bw, bh, 1.05, bookCols[(R() * bookCols.length) | 0], x + bw / 2, sy, 0.05)); x += bw + 0.07; }
  }
  shelf.add(mesh(shelfBooks, std()));
  // poster abstrak (bentuk geometri saja, tanpa tulisan)
  const poster = new THREE.Group(); poster.position.set(-3.5, 12.2, -13.05); G.add(poster);
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), new THREE.MeshStandardMaterial({ color: '#e9dcc0', roughness: 0.9 }));
  const p1c = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshStandardMaterial({ color: '#d97642', roughness: 0.9 }));
  p1c.position.set(-0.9, 0.5, 0.03);
  const p1t = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.5, 3).rotateZ(0.4), new THREE.MeshStandardMaterial({ color: '#2f7f86', roughness: 0.9 }));
  p1t.position.set(1.2, -0.6, 0.03);
  poster.add(p1, p1c, p1t);
  poster.add(mesh([box(4.9, 0.24, 0.12, '#4c3826', 0, 1.75, 0), box(4.9, 0.24, 0.12, '#4c3826', 0, -1.95, 0), box(0.24, 3.9, 0.12, '#4c3826', -2.45, -1.95 + 0.12, 0), box(0.24, 3.9, 0.12, '#4c3826', 2.45, -1.95 + 0.12, 0)], std()));

  /* ---------- meja belajar ---------- */
  const deskG = new THREE.Group(); G.add(deskG);
  const desk = mesh([
    box(8.8, 0.38, 4.4, '#8a6544', 0, 1.78, 0),
    box(8.0, 0.5, 3.7, '#75543a', 0, 1.28, 0),
    cyl(0.22, 0.26, 1.4, '#5d4630', -4.0, 0, -1.8, 10), cyl(0.22, 0.26, 1.4, '#5d4630', 4.0, 0, -1.8, 10),
    cyl(0.22, 0.26, 1.4, '#5d4630', -4.0, 0, 1.8, 10), cyl(0.22, 0.26, 1.4, '#5d4630', 4.0, 0, 1.8, 10),
    box(1.7, 0.34, 0.14, '#c9a44a', -2.0, 1.42, 1.88), box(1.7, 0.34, 0.14, '#c9a44a', 2.0, 1.42, 1.88),
  ], std({ roughness: 0.7 }));
  deskG.add(desk);
  const DESK_Y = 2.16;

  // lampu meja kiri (dengan PointLight hangat)
  const lamp = new THREE.Group(); lamp.position.set(4.05, DESK_Y, -1.9); lamp.rotation.y = Math.PI * 0.85; lamp.scale.setScalar(0.85); G.add(lamp);
  lamp.add(mesh([
    cyl(0.55, 0.68, 0.22, '#3f4a52', 0, 0, 0, 18),
    beam(V(0, 0.2, 0), V(0.15, 1.7, 0.1), 0.09, '#3f4a52'),
    beam(V(0.15, 1.7, 0.1), V(1.15, 2.35, 0.45), 0.09, '#3f4a52'),
    sph(0.16, '#c9a44a', 0.15, 1.7, 0.1, 10),
    paint(new THREE.ConeGeometry(0.72, 0.95, 20, 1, true).rotateX(2.55).translate(1.3, 2.3, 0.55), '#2f6f74'),
  ], std({ metalness: 0.35, roughness: 0.45 })));
  const bulbM = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 0.9) }));
  bulbM.position.set(1.3, 2.12, 0.55); lamp.add(bulbM);
  const lampLight = new THREE.PointLight(0xffc98a, 26, 26, 2); lampLight.position.set(3.2, DESK_Y + 1.8, -2.2); G.add(lampLight);

  // properti meja: mug, tempat pensil, tumpukan buku, pensil raksasa
  const mug = mesh([cyl(0.34, 0.29, 0.72, '#c9552e', 0, 0, 0, 16),
    paint(new THREE.TorusGeometry(0.24, 0.06, 8, 18, Math.PI).rotateZ(-Math.PI / 2).translate(0.36, 0.42, 0), '#c9552e')], std({ roughness: 0.5 }));
  mug.position.set(-2.9, DESK_Y, 1.5); G.add(mug);
  const cup = mesh([cyl(0.30, 0.25, 0.85, '#2f7f86', 0, 0, 0, 12),
    beam(V(-0.1, 0.5, 0), V(-0.35, 1.7, 0.05), 0.05, '#d9a441'), beam(V(0.08, 0.5, 0.08), V(0.3, 1.85, -0.05), 0.05, '#c9552e'),
    beam(V(0, 0.5, -0.1), V(-0.05, 1.6, -0.3), 0.05, '#46648c')], std({ roughness: 0.6 }));
  cup.position.set(3.15, DESK_Y, 1.5); G.add(cup);
  const stack = new THREE.Group(); stack.position.set(-3.9, DESK_Y, -1.5); stack.rotation.y = 0.3; G.add(stack);
  const stCols = ['#7a3b2e', '#2f5d74', '#a3712c'];
  stCols.forEach((c, i) => stack.add(mesh([box(2.1 - i * 0.22, 0.34, 1.5 - i * 0.12, c), box(1.9 - i * 0.22, 0.10, 1.34 - i * 0.12, '#e9dcc0')], std())).children.at(-1).translateY(i * 0.36));
  const bigPencil = mesh([beam(V(-1.2, 0, 0), V(0.75, 0, 0), 0.11, '#d9a441'),
    paint(new THREE.ConeGeometry(0.11, 0.45, 10).rotateZ(-Math.PI / 2).translate(0.97, 0, 0), '#e8c9a0'),
    cyl(0.115, 0.115, 0.2, '#c98a9a', -1.25, -0.1, 0, 10)], std());
  bigPencil.rotation.set(0, -0.4, 0); bigPencil.position.set(-1.9, DESK_Y + 0.12, 1.6); G.add(bigPencil);

  /* ---------- BUKU TERBUKA (pahlawan) ---------- */
  const book = new THREE.Group(); book.position.copy(PLACES.book); book.rotation.y = 0.10; G.add(book);
  const coverMat = std({ roughness: 0.55 });
  const pageMat = new THREE.MeshStandardMaterial({ color: '#e9dcbc', roughness: 0.92, emissive: '#ffca7a', emissiveIntensity: 0.0, side: THREE.DoubleSide });
  const mkPage = side => {
    const pg = new THREE.PlaneGeometry(2.35, 3.15, 12, 6);
    const pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const x = pp.getX(i); pp.setZ(i, Math.sin((x / 2.35 + 0.5) * Math.PI) * 0.16); }
    pg.computeVertexNormals(); pg.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(pg, pageMat); m.position.x = side * 1.18; m.castShadow = m.receiveShadow = true; return m;
  };
  const coverL = mesh([box(2.5, 0.09, 3.3, '#9c3d2b', -1.22, -0.12, 0)], coverMat);
  book.add(coverL, mkPage(-1));
  const pageRPivot = new THREE.Group(); pageRPivot.position.y = 0.05; book.add(pageRPivot);
  pageRPivot.add(mkPage(1));
  // halaman membalik (hook)
  const flipPivot = new THREE.Group(); flipPivot.position.y = 0.10; book.add(flipPivot);
  const flipPage = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.05, 8, 4).rotateX(-Math.PI / 2).translate(1.15, 0, 0), pageMat);
  flipPage.castShadow = true; flipPivot.add(flipPage);
  // sampul kanan: saat terbuka berada DI BAWAH halaman kanan; saat menutup ia terbalik ke atas
  const closePivot = new THREE.Group(); closePivot.position.y = 0.16; book.add(closePivot);
  const coverR = mesh([box(2.5, 0.09, 3.3, '#9c3d2b', 1.22, -0.27, 0), box(0.5, 0.14, 3.3, '#c9552e', 2.35, -0.27, 0)], coverMat);
  closePivot.add(coverR);
  // diagram abstrak di halaman: lingkaran + segitiga + garis (bukan teks)
  const dia = new THREE.Group(); dia.position.set(-1.15, 0.13, 0.1); book.add(dia);
  const diaCircle = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 32).rotateX(Math.PI / 2), glowMat('#2f9aa5', 0.7));
  const diaTriGeo = new THREE.ConeGeometry(0.5, 0.08, 3); diaTriGeo.rotateX(-Math.PI / 2);
  const diaTri = new THREE.Mesh(diaTriGeo, glowMat('#d97642', 0.7)); diaTri.position.set(0.85, 0.02, 0.75);
  const diaBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.12), glowMat('#a3712c', 0.6)); diaBar.position.set(0.1, 0.02, -1.0);
  dia.add(diaCircle, diaTri, diaBar);
  // cahaya di atas buku yang menyala berkala (spaced)
  const bookRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.06, 10, 64).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, 0.45), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  bookRing.position.y = 0.25; book.add(bookRing);
  W.book = book;

  /* ---------- mahasiswa utama + teman ---------- */
  const main = makePerson({ skin: '#c98a5e', shirt: '#2f7f86', pants: '#31456b', hair: '#2b1c14', bun: true });
  main.root.position.set(0, 0, -2.75); G.add(main.root);
  const chair1 = makeChair('#5d7a6a'); chair1.position.set(0, 0, -2.85); G.add(chair1);
  main.body.position.y = 1.42;

  const friend = makePerson({ skin: '#a66a42', shirt: '#d9a441', pants: '#9c4a33', hair: '#17120f', bun: false });
  friend.root.position.set(5.6, 0, -2.6); friend.root.rotation.y = -1.12; G.add(friend.root);
  const chair2 = makeChair('#8a6544'); chair2.position.copy(friend.root.position); chair2.rotation.y = -1.12; chair2.translateZ(-0.15); G.add(chair2);
  friend.body.position.y = 1.42;
  // buku kecil di pangkuan teman
  const miniBook = mesh([box(1.15, 0.16, 1.55, '#46648c'), box(1.0, 0.08, 1.4, '#e9dcc0')], std({ roughness: 0.7 }));
  miniBook.position.set(0, 0.92, 0.95); miniBook.rotation.x = 0.35; friend.root.add(miniBook);

  /* ---------- lampu gantung ---------- */
  const hang = new THREE.Group(); hang.position.set(0, 16.4, -1); G.add(hang);
  hang.add(mesh([cyl(0.05, 0.05, 3.4, '#2c2620', 0, 0, 0, 8),
    paint(new THREE.ConeGeometry(1.7, 1.5, 24, 1, true).translate(0, -2.2, 0), '#b5523c')], std({ roughness: 0.6, side: THREE.DoubleSide })));
  const hangBulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.9, 0.85) }));
  hangBulb.position.y = -2.85; hang.add(hangBulb);

  /* ---------- OTAK melayang + neuron ---------- */
  const brain = new THREE.Group(); brain.position.copy(PLACES.brain); G.add(brain);
  const brainParts = [];
  const brainCols = ['#e88ca0', '#dd7386', '#f0a3ae', '#d96a7f', '#e79db0', '#d97b8f'];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 48; i++) {
      // dua hemisfer elipsoid dengan celah tengah yang jelas (tidak menembus |x|<0.4)
      let x = side * (0.45 + R() * 1.85), y = (R() * 2 - 1) * 1.28, z = (R() * 2 - 1) * 1.9;
      const en = ((Math.abs(x) - 0.45) / 2.0) ** 2 + (y / 1.35) ** 2 + (z / 1.95) ** 2;
      if (en > 1) { const k = 1 / Math.sqrt(en); x = side * 0.45 + (x - side * 0.45) * k; y *= k; z *= k; }
      y = Math.max(y, -1.05) + 0.15;
      const s = 0.38 + R() * 0.30;
      const geo = new THREE.SphereGeometry(s, 10, 8).scale(1.15, 0.85, 1.25);
      geo.translate(x, y, z); brainParts.push(paint(geo, brainCols[(R() * brainCols.length) | 0]));
    }
  }
  // bercak alur RATA di permukaan (bukan torus menonjol yang terlihat seperti cacing)
  for (let i = 0; i < 14; i++) {
    const th = R() * Math.PI * 2, ph = Math.acos(R() * 2 - 1);
    const dir = V(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    if (dir.z < -0.2) continue; // fokuskan di separuh depan yang terlihat kamera
    const surf = V(dir.x * 2.55, dir.y * 1.55 + 0.15, dir.z * 2.15);
    const patch = new THREE.SphereGeometry(0.34 + R() * 0.3, 10, 8).scale(1.35, 0.75, 0.30);
    patch.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()));
    patch.rotateZ(R() * 3.14);
    patch.translate(surf.x, surf.y, surf.z);
    brainParts.push(paint(patch, '#c25570'));
  }
  // celah tengah (fissure) di puncak
  brainParts.push(paint(new THREE.BoxGeometry(0.13, 0.45, 3.1).translate(0, 1.52, 0), '#b84d68'));
  brainParts.push(cyl(0.42, 0.55, 1.3, '#d96a7f', 0, -1.55, 0.2, 10));
  for (let i = 0; i < 7; i++) brainParts.push(sph(0.5 + R() * 0.22, '#dd7386', (R() - 0.5) * 1.8, -1.25, -1.55 - R() * 0.5, 10));
  const brainMesh = mesh(brainParts, std({ roughness: 0.5, emissive: '#57182a', emissiveIntensity: 0.35 }));
  brainMesh.castShadow = false; // jangan cetak bayangan awan raksasa di dinding
  brain.add(brainMesh);
  // batang otak + sumbu glow tengah
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.75, 0.9), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  brain.add(core);
  const brainLight = new THREE.PointLight(0xff8fb0, 24, 34, 2);
  brainLight.position.copy(PLACES.brain).add(V(1.5, 2.5, 5.5)); G.add(brainLight); // di depan-atas otak, bukan di dalamnya

  const neurons = [], neuronLines = [], neuronGeoNodes = [];
  const NN = 20;
  for (let i = 0; i < NN; i++) {
    // neuron di PERMUKAAN otak (dulu terkubur di dalam volume sehingga tak terlihat)
    const th = R() * Math.PI * 2, ph = Math.acos(R() * 2 - 1), rr = 0.86 + R() * 0.26;
    let p = V(Math.sin(ph) * Math.cos(th) * 2.75 * rr, Math.cos(ph) * 1.72 * rr + 0.15, Math.sin(ph) * Math.sin(th) * 2.3 * rr);
    if (Math.abs(p.x) < 0.42) p.x = Math.sign(p.x || 1) * 0.42;
    if (p.y < -1.15) p.y = -1.15;
    const c = ['#ffc46b', '#6be3e0', '#ff9db4', '#b79bff'][i % 4];
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.18 + R() * 0.08, 10, 8),
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.7, roughness: 0.3 }));
    m.position.copy(p); brain.add(m); neurons.push(m); neuronGeoNodes.push(p);
  }
  for (let i = 0; i < NN; i++) {
    // hubungkan ke tetangga terdekat; garis ditekuk keluar mengikuti permukaan
    let j = 0, best = 1e9;
    for (let k = 0; k < NN; k++) { if (k === i) continue; const dd = neuronGeoNodes[k].distanceToSquared(neuronGeoNodes[i]); if (dd < best) { best = dd; j = k; } }
    const a = neuronGeoNodes[i], b = neuronGeoNodes[j];
    const mid = a.clone().add(b).multiplyScalar(0.5); mid.x *= 1.22; mid.z *= 1.22; mid.y = mid.y * 1.18 + 0.08;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.15, 0.55), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const [p1, p2] of [[a, mid], [mid, b]]) {
      const d = p2.clone().sub(p1);
      const geo = new THREE.CylinderGeometry(0.035, 0.035, d.length(), 5);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
      geo.translate((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2);
      const m = new THREE.Mesh(geo, mat);
      brain.add(m); neuronLines.push(m);
    }
  }
  const thoughtPuffs = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.4 + i * 0.16, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#cfd8dd', transparent: true, opacity: 0, roughness: 1 }));
    p.position.set(0.9 + i * 0.75, 4.35 + i * 0.55, -3.0 - i * 0.7); G.add(p); thoughtPuffs.push(p);
  }

  /* ---------- jaringan konsep melayang di atas buku ---------- */
  const concept = new THREE.Group(); concept.position.copy(PLACES.concept); G.add(concept);
  const cCenter = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), glowMat('#35c4b5', 1.4));
  concept.add(cCenter);
  const cNodes = [], cLines = [];
  const palette = ['#f0b45a', '#35c4b5', '#ff7a55', '#9b8cff', '#7bc96f', '#ff9db4'];
  const nodePos = [V(0, 0, 0)];
  for (let i = 1; i <= 12; i++) {
    const a = (i - 1) / 12 * Math.PI * 2 + (i % 3) * 0.35;
    const p = V(Math.cos(a) * (2.4 + (i % 4) * 0.5), Math.sin(i * 2.4) * 1.15, Math.sin(a) * (2.4 + (i % 3) * 0.5));
    nodePos.push(p);
    let geo;
    const kind = i % 4;
    if (kind === 0) geo = new THREE.SphereGeometry(0.42, 16, 12);
    else if (kind === 1) geo = new THREE.BoxGeometry(0.68, 0.68, 0.68);
    else if (kind === 2) geo = new THREE.ConeGeometry(0.48, 0.85, 6);
    else geo = new THREE.TorusGeometry(0.36, 0.13, 10, 22);
    const m = new THREE.Mesh(geo, glowMat(palette[i % palette.length], 1.1));
    m.position.copy(p); m.userData.ph = R() * 6.28; concept.add(m); cNodes.push(m);
  }
  const addConLine = (ia, ib, main) => {
    const a = nodePos[ia], b = nodePos[ib], d = b.clone().sub(a);
    const geo = new THREE.CylinderGeometry(main ? 0.05 : 0.032, main ? 0.05 : 0.032, d.length(), 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.9, 1.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    concept.add(m); cLines.push(m);
  };
  for (let i = 1; i <= 12; i++) addConLine(0, i, true);
  for (let i = 1; i <= 12; i++) addConLine(i, 1 + (i % 12), false);

  /* ---------- objek Feynman: abstrak -> sederhana ---------- */
  const morph = new THREE.Group(); morph.position.copy(PLACES.morph); G.add(morph);
  const complexParts = [sph(0.72, '#9b8cff', 0, 0, 0, 14)];
  for (let i = 0; i < 16; i++) {
    const a = R() * 6.28, b = Math.acos(R() * 2 - 1);
    const dir = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a));
    const cone = new THREE.ConeGeometry(0.16, 0.85, 6);
    cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir));
    cone.translate(dir.x * 0.95, dir.y * 0.95, dir.z * 0.95);
    complexParts.push(paint(cone, i % 2 ? '#7a63e8' : '#b3a4ff'));
  }
  const morphComplex = mesh(complexParts, std({ roughness: 0.45, emissive: '#2c1e6e', emissiveIntensity: 0.5 }));
  const morphCube = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), glowMat('#e86a48', 0.35));
  morphCube.castShadow = true;
  const morphSphere = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 18), glowMat('#2bb3a4', 0.35));
  morphSphere.castShadow = true;
  const morphPyr = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.45, 4), glowMat('#eaa63f', 0.35));
  morphPyr.castShadow = true;
  const morphRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.4, 0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  morph.add(morphComplex, morphCube, morphSphere, morphPyr, morphRing);
  const morphLight = new THREE.PointLight(0xffb45a, 0, 18, 2);
  morphLight.position.copy(PLACES.morph).add(V(0.5, 1.8, 2.2)); G.add(morphLight); // offset: dulu tepat di dalam objek -> blowout putih
  const feyBeams = [];
  for (const [a, b] of [[V(0.8, 3.7, -2.2), PLACES.morph.clone().add(V(-0.7, 0, 0))], [PLACES.morph.clone().add(V(0.7, 0, 0)), V(5.6, 3.9, -2.4)]]) {
    const d = b.clone().sub(a);
    const geo = new THREE.CylinderGeometry(0.045, 0.045, d.length(), 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.25, 0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    G.add(m); feyBeams.push(m);
  }

  /* ---------- JAM Pomodoro ---------- */
  const clock = new THREE.Group(); clock.position.copy(PLACES.clock); clock.rotation.y = 0.38; G.add(clock); // jam lantai di kiri depan meja (tidak menghalangi Feynman)
  const clockParts = [
    paint(new THREE.TorusGeometry(1.5, 0.17, 12, 48), '#31404a'),
    paint(new THREE.CylinderGeometry(1.42, 1.42, 0.22, 40).rotateX(Math.PI / 2).translate(0, 0, -0.05), '#f0e6ce'),
    cyl(0.09, 0.13, 0.9, '#31404a', -0.85, -1.75, -0.1, 10), cyl(0.09, 0.13, 0.9, '#31404a', 0.85, -1.75, -0.1, 10),
  ];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, big = i % 3 === 0;
    const tick = new THREE.BoxGeometry(big ? 0.13 : 0.08, big ? 0.38 : 0.24, 0.06);
    tick.applyMatrix4(new THREE.Matrix4().makeRotationZ(-a));
    tick.translate(Math.sin(a) * 1.16, Math.cos(a) * 1.16, 0.10);
    clockParts.push(paint(tick, '#31404a'));
  }
  clock.add(mesh(clockParts, std({ roughness: 0.45, metalness: 0.25 })));
  const mkHand = (len, w, c, z) => {
    const piv = new THREE.Group(); piv.position.z = z;
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.05).translate(0, len / 2 - 0.16, 0), glowMat(c, 0.25));
    h.castShadow = false; piv.add(h); clock.add(piv); return piv;
  };
  const handH = mkHand(0.78, 0.15, '#31404a', 0.16);
  const handM = mkHand(1.12, 0.10, '#b5523c', 0.20);
  const handS = mkHand(1.30, 0.045, '#d97642', 0.24);
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowMat('#f0b45a', 0.8)); pin.position.z = 0.26; clock.add(pin);
  const clockZone = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.05, 8, 56),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.9, 2.0), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  clock.add(clockZone);
  // lingkaran fase istirahat (busur menyala saat jeda)
  const restArc = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.09, 8, 40, 1.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.5, 0.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  restArc.rotation.z = 2.2; clock.add(restArc);

  /* ---------- KALENDER 3D ---------- */
  const cal = new THREE.Group(); cal.position.copy(PLACES.calendar); cal.rotation.y = -0.38; G.add(cal);
  cal.add(mesh([
    box(7.4, 5.4, 0.3, '#e9dcc0', 0, -2.7, 0),
    box(7.4, 1.0, 0.38, '#b5523c', 0, -1.0, 0.02),
    cyl(0.14, 0.14, 7.8, '#5d4630', 0, 0.25, 0, 10),
  ], std({ roughness: 0.7 })));
  const calDays = [];
  const dayCols = ['#d97642', '#2f9aa5', '#7bc96f'];
  for (let i = 0; i < 35; i++) {
    const cx = (i % 7 - 3) * 0.94, cy = -1.55 - Math.floor(i / 7) * 0.94;
    const c = dayCols[i % 3];
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.16),
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.06, roughness: 0.6 }));
    m.position.set(cx, cy, 0.22); m.castShadow = false; cal.add(m); calDays.push(m);
  }
  const calSheets = [];
  for (let i = 0; i < 2; i++) {
    const piv = new THREE.Group(); piv.position.set(0, -1.15, 0.30 + i * 0.05); cal.add(piv);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 4.3).translate(0, -2.15, 0),
      new THREE.MeshStandardMaterial({ color: '#f5eedd', roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffca7a', emissiveIntensity: 0.03 }));
    sheet.castShadow = false; piv.add(sheet); calSheets.push({ piv, sheet });
  }

  /* ---------- vignet kehidupan nyata (penutup) ---------- */
  // tunas dalam pot
  const sprout = new THREE.Group(); sprout.position.set(-8.0, 0, 1.2); G.add(sprout);
  sprout.add(mesh([
    cyl(0.85, 0.62, 1.1, '#a34a2e', 0, 0, 0, 16),
    cyl(0.88, 0.88, 0.28, '#8a3b24', 0, 1.02, 0, 16),
    cyl(0.06, 0.09, 1.7, '#4c7a3a', 0, 1.2, 0, 8),
  ], std({ roughness: 0.85 })));
  const sproutTop = new THREE.Group(); sproutTop.position.y = 2.85; sprout.add(sproutTop);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8).scale(1.5, 0.32, 0.7), std({ color: '#5d9a44', roughness: 0.7 }));
    leaf.material.vertexColors = false;
    const a = i / 5 * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55); leaf.rotation.y = -a; leaf.rotation.z = 0.35;
    leaf.castShadow = true; sproutTop.add(leaf);
  }
  // roda gigi
  const mkGear = (r, c) => {
    const parts = [paint(new THREE.CylinderGeometry(r, r, 0.5, 24).rotateX(Math.PI / 2), c),
      paint(new THREE.CylinderGeometry(r * 0.34, r * 0.34, 0.66, 16).rotateX(Math.PI / 2), '#31404a')];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const tooth = new THREE.BoxGeometry(r * 0.34, r * 0.42, 0.48);
      tooth.applyMatrix4(new THREE.Matrix4().makeRotationZ(-a));
      tooth.translate(Math.sin(a) * (r + r * 0.13), Math.cos(a) * (r + r * 0.13), 0);
      parts.push(paint(tooth, c));
    }
    return mesh(parts, std({ metalness: 0.55, roughness: 0.4 }));
  };
  const gear1 = mkGear(1.5, '#c9a44a'); gear1.position.set(6.6, 1.9, 4.8); G.add(gear1);
  const gear2 = mkGear(1.0, '#b5523c'); gear2.position.set(8.3, 3.3, 4.6); G.add(gear2);
  const gearStand = mesh([box(0.4, 1.9, 0.4, '#31404a', 6.6, 0, 4.8), box(0.35, 3.2, 0.35, '#31404a', 8.3, 0, 4.6)], std({ metalness: 0.4, roughness: 0.5 }));
  G.add(gearStand);
  // globe
  const globe = new THREE.Group(); globe.position.set(-7.4, 3.1, -3.6); G.add(globe);
  const globeBall = new THREE.Mesh(new THREE.SphereGeometry(1.65, 28, 20), new THREE.MeshStandardMaterial({ color: '#3a7ca5', roughness: 0.45 }));
  globeBall.castShadow = true; globe.add(globeBall);
  const landCols = ['#6b9a4a', '#7aa653'];
  for (let i = 0; i < 9; i++) {
    const a = R() * 6.28, b = Math.acos(R() * 2 - 1);
    const dir = V(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a));
    const land = new THREE.Mesh(new THREE.SphereGeometry(0.42 + R() * 0.4, 10, 8).scale(1, 0.7, 1), std({ color: landCols[i % 2], roughness: 0.8 }));
    land.material.vertexColors = false;
    land.position.copy(dir).multiplyScalar(1.58); land.lookAt(dir.clone().multiplyScalar(3)); land.castShadow = false; globe.add(land);
  }
  const globeRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.07, 8, 48), std({ color: '#c9a44a', metalness: 0.6, roughness: 0.35 }));
  globeRing.material.vertexColors = false; globeRing.rotation.x = 1.15; globe.add(globeRing);
  const globeStand = mesh([cyl(0.14, 0.2, 1.6, '#5d4630', -7.4, 0, -3.6, 10), cyl(0.8, 0.95, 0.25, '#5d4630', -7.4, 0, -3.6, 16)], std());
  G.add(globeStand);
  // bohlam melayang
  const bulb = new THREE.Group(); bulb.position.set(0, 8.6, -4.2); G.add(bulb);
  const bulbGlassMat = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb45a', emissiveIntensity: 0.7, roughness: 0.25, transparent: true, opacity: 0.92 });
  const bulbGlass = new THREE.Mesh(new THREE.SphereGeometry(0.78, 20, 16).scale(1, 1.18, 1), bulbGlassMat);
  const bulbBase = mesh([cyl(0.30, 0.34, 0.55, '#8a8f96', 0, 0.85, 0, 14)], std({ metalness: 0.7, roughness: 0.35 }));
  bulb.add(bulbGlass, bulbBase);
  const bulbLight = new THREE.PointLight(0xffc98a, 10, 22, 2); bulbLight.position.copy(bulb.position); G.add(bulbLight);

  /* ---------- jalur titik cahaya pengetahuan (penutup) ---------- */
  const pathCurve = new THREE.CatmullRomCurve3([
    V(-0.3, 2.8, -0.9), V(-1, 5.4, -2), V(-1.8, 8.6, -5.5), V(1.5, 8.2, -2.5),
    V(0.2, 8.4, -4.0), V(6.8, 3.2, 4.8), V(2.5, 2.2, 7.2), V(-8.0, 3.2, 1.2), V(-7.4, 4.4, -1.2),
  ].map(p => p));
  const pathDots = [];
  for (let i = 0; i < 42; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, 0.55), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(pathCurve.getPoint(i / 41)); m.userData.u = i / 41; G.add(m); pathDots.push(m);
  }

  /* ---------- fx global: debu, semburan, cincin transisi ---------- */
  const motes = makeMotes(); G.add(motes);
  const bursts = [];
  const mkBurstAt = (pos, color, t0) => {
    const b = makeBurst(bursts.length + 3, color, 240);
    b.userData.u.uAt.value = { x: pos.x, y: pos.y, z: pos.z }; b.userData.u.uT0.value = t0; b.userData.u.uAmp.value = 1;
    G.add(b); bursts.push(b);
  };
  mkBurstAt(V(-1.8, 9.8, -5), '#ff9db4', 14.2);
  mkBurstAt(V(0, 7.1, -0.5), '#6be3e0', 34.0);
  mkBurstAt(PLACES.morph, '#ffb45a', 46.8);
  mkBurstAt(V(0, 5.5, -1), '#ffd27a', 124.3);
  const rings = [];
  const ringDefs = [
    [14.2, V(-1.8, 9.8, -4.3), 3.0], [34.0, V(0, 7.1, -0.2), 2.8], [51.5, PLACES.morph, 1.5],
    [67.6, PLACES.clock, 1.7], [83.0, V(-1.8, 9.8, -4.5), 3.2], [96.8, V(9.5, 4.9, -8.4), 3.4],
    [115.2, V(-0.3, 2.6, -0.6), 2.2], [124.3, V(0, 5.2, -0.6), 4.6],
  ];
  ringDefs.forEach(([at, pos, sc]) => {
    const r = makeRing(['#ff9db4', '#6be3e0', '#ffb45a', '#8fd8ff', '#c9a8ff', '#ffd27a', '#ffe2a8', '#ffd27a'][rings.length]);
    r.position.copy(pos); r.userData = { at, sc }; G.add(r); rings.push(r);
  });

  W.main = main; W.friend = friend;

  /* ================= pembaruan deterministik ================= */
  const secAngleExtra = t => { // sudut jarum detik ekstra: time-lapse Pomodoro dengan speed-ramping
    if (t < 57) return 0;
    if (t < 63) { const u = t - 57; return u * u * 2.6; }              // akselerasi (ramping naik)
    if (t < 67.5) return 93.6 + 30 * smooth(63, 67.5, t);              // deselerasi halus ke istirahat
    return 123.6;
  };
  const pose = (P, o) => {
    P.head.rotation.set(o.headX || 0, o.headY || 0, o.headZ || 0);
    P.armL.rotation.set(o.armLx ?? -0.3, 0, o.armLz ?? -0.18);
    P.armR.rotation.set(o.armRx ?? -0.3, 0, o.armRz ?? 0.18);
    P.body.rotation.x = o.lean || 0;
  };

  W.update = t => {
    /*bobot adegan*/
    const wHook = win(t, 0, 15, 0.6, 1.2), wUnd = win(t, 15, 35), wFey = win(t, 35, 55);
    const wFocus = smooth(55, 56.5, t) * (1 - smooth(66.5, 68, t));
    const wBreak = smooth(67.5, 69, t) * (1 - smooth(73.5, 75, t));
    const wRecall = win(t, 75, 95), wSpaced = win(t, 95, 115), wClose = smooth(115, 117, t);

    /* ---------- mahasiswa utama ---------- */
    const stand = smooth(114.5, 118, t);
    const walkW = (t > 118 && t < 123.5) ? 1 : 0;
    // jalan memutar ujung kiri meja (tidak menembus meja), lalu ke depan
    const wA = smooth(118, 120.6, t), wB = smooth(120.6, 123.5, t);
    const wx = lerp(lerp(0, -5.3, wA), -1.2, wB);
    const wz = lerp(-2.75, 3.5, wB);
    main.root.position.set(wx, Math.abs(Math.sin(t * 6.5)) * 0.09 * walkW, wz);
    main.root.rotation.y = lerp(lerp(0, -Math.PI / 2, wA), 0.35, wB) + 0.15 * Math.sin(t * 0.4) * (1 - stand) * (1 - wA);
    main.body.position.y = lerp(1.42, 1.92, stand);
    main.seated.scale.set(1, Math.max(0.001, 1 - stand), 1);
    main.seated.visible = stand < 0.98;
    const swing = Math.sin(t * 6.5) * 0.5 * walkW;
    main.legL.rotation.x = -swing; main.legR.rotation.x = swing;
    main.legL.visible = main.legR.visible = stand > 0.02;
    main.armL.rotation.x += -swing * 0.7; main.armR.rotation.x += swing * 0.7;

    const confused = smooth(5, 7, t) * (1 - smooth(13, 15, t));
    let hX = 0.34 * wHook + 0.30 * wUnd + 0.02 * wFey + 0.46 * wFocus - 0.22 * wBreak + 0.16 * wRecall - 0.30 * wSpaced + 0.02 * wClose;
    hX += Math.sin(t * 1.6) * 0.045 * (wHook + wUnd);
    hX += Math.sin(t * 7.2) * 0.05 * wFocus;                                 // menulis fokus
    let hY = -0.52 * wFey + 0.38 * wSpaced + 0.55 * wRecall * 0 + Math.sin(t * 0.9) * 0.06;
    let hZ = 0.20 * Math.sin(t * 0.9) * confused + 0.14 * wRecall;
    REVISITS.forEach(rt => { hX += pulse(t, rt, 1.1) * 0.16 * Math.sin((t - rt) * 7); }); // anggukan spaced
    if (t > 115) hY += 0.35 * smooth(118, 124, t);

    let aRx = -0.95 * wHook - 0.92 * wUnd - 1.35 * wFey - 0.82 * wFocus - 0.55 * wBreak - 1.95 * wRecall - 0.7 * wSpaced - 0.35 * wClose;
    let aRz = 0.30 * wHook + 0.28 * wUnd + (0.55 + Math.sin(t * 2.7) * 0.20) * wFey + (0.30 + Math.sin(t * 7.2) * 0.09) * wFocus + 2.55 * wBreak + (-0.42 + Math.sin(t * 5.2) * 0.07 * wRecall + 0.2 * wRecall) - 1.15 * smooth(124, 126, t);
    aRx = lerp(aRx, -2.3, confused);
    aRx += Math.sin(t * 2.3) * 0.16 * wHook * (1 - confused);
    aRx += Math.sin(t * 2.7) * 0.20 * wFey;
    aRx += -0.85 * smooth(123.5, 125.5, t) * (1 - smooth(128, 130, t));      // menunjuk vignet penutup
    let aLx = -0.9 * wHook - 0.88 * wUnd - 1.1 * wFey - 0.45 * wFocus - 0.55 * wBreak - 0.95 * wRecall - 0.6 * wSpaced - 0.35 * wClose;
    let aLz = -0.28 * wHook - 0.26 * wUnd - 0.5 * wFey - 0.25 * wFocus - 2.55 * wBreak - 0.3 * wRecall - 0.26 * wSpaced - 2.2 * smooth(126, 128, t) * (1 - smooth(129.2, 130, t));
    pose(main, {
      headX: hX, headY: hY, headZ: hZ,
      armRx: aRx, armRz: aRz, armLx: aLx, armLz: aLz,
      lean: 0.14 * (wHook + wUnd) + 0.05 * wFey + 0.20 * wFocus - 0.20 * wBreak + 0.06 * wRecall - 0.12 * wClose,
    });

    /* ---------- teman ---------- */
    const standF = smooth(120.5, 124.5, t);
    friend.body.position.y = lerp(1.42, 1.92, standF);
    friend.seated.scale.set(1, Math.max(0.001, 1 - standF), 1);
    friend.legL.visible = friend.legR.visible = standF > 0.02;
    const nodF = Math.sin(t * 2.4) * 0.09 * wFey;
    pose(friend, {
      headX: 0.22 * wHook + 0.38 * wFocus - 0.15 * wBreak + 0.12 * wRecall + nodF + 0.1 * wClose,
      headY: 0.45 * wFey - 0.3 * wRecall,
      armRx: -0.55 * wFey - 0.4 * wFocus - 0.5 * wBreak - 0.4 * wClose - 2.5 * smooth(125, 127, t) * (1 - smooth(129, 130, t)),
      armRz: 0.35 * wFey + 2.3 * smooth(125, 127, t) + Math.sin(t * 6) * 0.3 * smooth(125, 127, t),
      armLx: -1.15 * wFey - 0.7 * wFocus - 0.5 * wBreak - 0.5 * wClose,
      armLz: -0.35 - 0.45 * wFey - 2.0 * wBreak,
      lean: 0.08 * wFocus - 0.14 * wBreak + 0.05 * wFey,
    });
    miniBook.visible = standF < 0.5;

    /* ---------- buku: balik halaman, tutup, denyut spaced ---------- */
    const cyc = (t % 2.6) / 2.6;
    const flipA = (t < 14.5 ? Math.PI * smooth(0.52, 0.86, cyc) : 0);
    const closeAmt = smooth(75.8, 77.8, t) * (1 - smooth(94, 96.5, t));
    // halaman ikut menutup bersama sampul saat active recall (dulu putih terbuka terus)
    flipPivot.rotation.z = flipA * (1 - smooth(13.8, 15, t)) + Math.sin(t * 1.4) * 0.05 * wUnd + Math.PI * closeAmt;
    closePivot.rotation.z = Math.PI * closeAmt;
    pageRPivot.rotation.z = Math.PI * closeAmt * 0.92; // halaman kanan ikut menutup di bawah sampul
    const bookPulse = REVISITS.reduce((s, rt) => s + pulse(t, rt, 1.0), 0);
    book.scale.setScalar(1 + 0.045 * bookPulse + 0.02 * Math.sin(t * 1.8) * wUnd);
    pageMat.emissiveIntensity = 0.04 + 0.18 * wUnd + 0.5 * bookPulse + 0.9 * smooth(115, 120, t) + 0.2 * wRecall * (1 - closeAmt);
    bookRing.material.opacity = clamp(bookPulse * 0.85 + smooth(115, 119, t) * 0.5, 0, 0.9);
    bookRing.scale.setScalar(1 + 0.35 * bookPulse);

    /* ---------- otak: lupa -> menyala kembali ---------- */
    brain.rotation.y = Math.sin(t * 0.10) * 0.4 + smooth(82, 92, t) * 0.45 * (1 - smooth(95, 100, t));
    brain.rotation.z = Math.sin(t * 0.13) * 0.04;
    const bp = 1 + 0.018 * Math.sin(t * 1.7);
    brain.scale.setScalar(bp);
    core.material.opacity = 0.30 + 0.45 * wRecall + 0.3 * smooth(115, 122, t);
    neurons.forEach((m, i) => {
      let inten = 0.55 + 0.25 * Math.sin(t * 2 + i * 1.7);
      inten *= 1 - 0.88 * smooth(8.2 + i * 0.28, 10 + i * 0.28, t) * (1 - smooth(15, 20, t));   // lupa di hook
      inten += 0.7 * smooth(19, 26, t) * (1 - smooth(34, 40, t) * 0.4);                        // paham menyala lembut
      inten += 2.4 * smooth(83 + i * 0.45, 85.5 + i * 0.45, t) * (1 - smooth(94.5, 97, t) * 0.55); // recall
      REVISITS.forEach(rt => { inten += 2.0 * pulse(t, rt + i * 0.05, 1.05); });               // spaced berdenyut
      inten += 1.3 * smooth(116, 122, t);
      m.material.emissiveIntensity = clamp(inten, 0.05, 2.4);
      const ns = 0.8 + clamp((inten - 0.4) * 0.22, 0, 0.85) + 0.06 * Math.sin(t * 3 + i * 2.1);
      m.scale.setScalar(clamp(ns, 0.35, 1.9));
    });
    neuronLines.forEach((m, i) => {
      m.material.opacity = 0.10 + 0.55 * clamp(neurons[i % NN].material.emissiveIntensity / 2.4, 0, 1) * (0.6 + 0.4 * Math.sin(t * 2.6 - i));
    });
    brainLight.intensity = 42 + 75 * wRecall + 16 * Math.sin(t * 2.2) * (0.4 + wRecall) + 30 * smooth(115, 122, t);
    thoughtPuffs.forEach((p, i) => {
      const on = smooth(5.5 + i * 0.9, 7 + i * 0.9, t) * (1 - smooth(9.5 + i * 0.5, 11 + i * 0.5, t));
      p.material.opacity = on * 0.38;
      p.visible = on > 0.02;
      p.position.y = 4.35 + i * 0.55 + Math.sin(t * 1.3 + i * 2) * 0.08;
      p.scale.setScalar(1 + on * 0.25);
    });

    /* ---------- jaringan konsep ---------- */
    concept.rotation.y = t * 0.10 + smooth(19, 30, t) * 1.2;
    concept.rotation.x = Math.sin(t * 0.23) * 0.14;
    const cScale = (0.52 + 0.55 * smooth(19, 23, t)) * (1 - 0.38 * smooth(34, 38, t)) * (1 + 0.55 * smooth(115, 121, t)) * (1 - 0.45 * wRecall); // redup saat recall: fokus ke otak
    concept.scale.setScalar(cScale);
    const cAp = smooth(20, 21.5, t);
    cCenter.scale.setScalar(Math.max(0.001, cAp * (1 + 0.12 * Math.sin(t * 2.4))));
    cCenter.visible = cAp > 0.01;
    cCenter.rotation.y = t * 0.7;
    cNodes.forEach((m, i) => {
      const ap = smooth(21 + i * 0.85, 22.4 + i * 0.85, t);
      m.scale.setScalar(Math.max(0.001, ap * (1 + 0.10 * Math.sin(t * 2 + m.userData.ph))));
      m.visible = ap > 0.01;
      m.rotation.y = t * 0.5 + m.userData.ph; m.rotation.x = t * 0.22;
      m.material.emissiveIntensity = 0.7 + 1.1 * wUnd + 0.5 * Math.sin(t * 2.6 + i * 1.3) * wUnd + 0.8 * smooth(115, 122, t);
    });
    cLines.forEach((m, i) => {
      const ap = smooth(22 + i * 0.42, 24 + i * 0.42, t);
      m.material.opacity = ap * (0.14 + 0.42 * wUnd * (0.6 + 0.4 * Math.sin(t * 3.2 - i * 1.1)) + 0.3 * smooth(115, 122, t) + 0.08 * wRecall);
      m.visible = ap > 0.01;
    });

    /* ---------- Feynman morph ---------- */
    const fComplex = smooth(36, 38.5, t) * (1 - smooth(42, 45, t));
    const fCube = smooth(44, 47, t) * (1 - smooth(48.6, 50.6, t)) + 0.0;
    const fCubeFinal = smooth(52.8, 54.2, t) * (1 - smooth(56, 58, t));
    const fSphere = smooth(49.6, 51.6, t) * (1 - smooth(52.4, 54, t));
    const fPyr = smooth(52.2, 53.6, t) * (1 - smooth(54.8, 56.4, t));
    morphComplex.scale.setScalar(Math.max(0.001, fComplex * (1 + 0.06 * Math.sin(t * 3))));
    morphComplex.rotation.y = t * 0.9; morphComplex.visible = fComplex > 0.01;
    const cubeS = Math.max(0.001, Math.max(fCube, fCubeFinal));
    morphCube.scale.setScalar(cubeS); morphCube.rotation.y = t * 1.1; morphCube.rotation.x = Math.sin(t * 0.9) * 0.3;
    morphCube.visible = cubeS > 0.01;
    morphSphere.scale.setScalar(Math.max(0.001, fSphere)); morphSphere.visible = fSphere > 0.01;
    morphSphere.position.y = Math.sin(t * 2.2) * 0.12;
    morphPyr.scale.setScalar(Math.max(0.001, fPyr)); morphPyr.rotation.y = -t * 0.8; morphPyr.visible = fPyr > 0.01;
    morphRing.material.opacity = 0.75 * smooth(53.5, 55, t) * (1 - smooth(56.5, 58, t));
    morphRing.rotation.set(1.2, t * 1.4, 0);
    morphLight.intensity = 8 * wFey * (0.7 + 0.3 * Math.sin(t * 5));
    feyBeams.forEach((m, i) => { m.material.opacity = wFey * (0.35 + 0.3 * Math.sin(t * 4 - i * 2)); });

    /* ---------- jam ---------- */
    const secA = t * 0.55 + secAngleExtra(t);
    handS.rotation.z = -secA;
    handM.rotation.z = -secA / 60 - 0.9 - 0.35 * smooth(55, 63, t);
    handH.rotation.z = -secA / 720 - 2.1;
    clock.rotation.z = Math.sin(t * 1.15) * 0.025;
    clock.position.y = PLACES.clock.y + Math.sin(t * 0.8) * 0.07;
    clockZone.material.opacity = 0.65 * wFocus * (0.5 + 0.5 * Math.sin(t * 3));
    restArc.material.opacity = 0.9 * wBreak;

    /* ---------- kalender: halaman terlepas ke belakang sambil menyusut + hari menyala berkala ---------- */
    calSheets.forEach(({ piv, sheet }, i) => {
      const fp = smooth(96.5 + i * 3.2, 97.9 + i * 3.2, t);
      piv.rotation.x = Math.PI * fp;                                            // terbalik ke belakang
      sheet.scale.y = Math.max(0.001, 1 - 0.94 * smooth(0.25, 0.75, fp));       // menyusut pertengahan jalan (terlepas)
      sheet.visible = fp < 0.99;
    });
    const litDays = [[9, 103.5], [16, 107.5], [23, 111], [30, 113.5], [34, 114.6]];
    calDays.forEach((m, i) => {
      let lit = 0;
      litDays.forEach(([idx, lt]) => { if (i === idx) lit = Math.max(lit, smooth(lt, lt + 0.9, t)); });
      const pu = REVISITS.reduce((s, rt) => s + pulse(t, rt, 1.0), 0);
      m.material.emissiveIntensity = 0.06 + lit * 1.6 + (i % 5 === 2 ? pu * 0.9 : 0) + 0.5 * smooth(115, 121, t) * (1 - lit);
    });
    cal.position.y = PLACES.calendar.y + Math.sin(t * 0.6) * 0.12;
    cal.rotation.y = -0.38 + Math.sin(t * 0.17) * 0.06;

    /* ---------- vignet penutup ---------- */
    const closeGrow = smooth(116.5, 124, t);
    sprout.scale.set(0.9, 0.9 * (0.45 + 0.55 * closeGrow), 0.9);
    sproutTop.rotation.y = t * 0.05;
    sproutTop.scale.setScalar(0.5 + 0.6 * closeGrow);
    gear1.rotation.z = -(t * 0.12 + 7 * smooth(115, 128, t));
    gear2.rotation.z = t * 0.18 + 10 * smooth(115, 128, t);
    globe.rotation.y = t * 0.10 + 2.5 * smooth(115, 128, t);
    globe.position.y = 3.1 + Math.sin(t * 0.7) * 0.10;
    bulbGlassMat.emissiveIntensity = 0.55 + 0.25 * Math.sin(t * 2.1) + 3.0 * closeGrow;
    bulbLight.intensity = 8 + 34 * closeGrow + Math.sin(t * 3) * 2;
    bulb.position.y = 8.6 + Math.sin(t * 0.9) * 0.16;
    bulb.rotation.y = t * 0.16;
    pathDots.forEach(m => {
      const u = m.userData.u;
      const ap = smooth(116 + u * 7.5, 117.2 + u * 7.5, t);
      const travel = 0.65 + 0.45 * Math.sin(t * 4.2 - u * 26);
      m.scale.setScalar(Math.max(0.001, ap * travel * (1 + 0.15 * Math.sin(t * 3 + u * 40))));
      m.visible = ap > 0.01;
    });

    /* ---------- cincin transisi ---------- */
    rings.forEach(r => {
      const lt = (t - r.userData.at) / 1.7;
      if (lt < 0 || lt > 1) { r.material.opacity = 0; return; }
      r.visible = true;
      r.scale.setScalar(r.userData.sc * (0.6 + lt * 2.6));
      r.material.opacity = (1 - lt) * 0.8;
      r.rotation.z = lt * 1.2;
    });

    /* ---------- pulau latar melayang ---------- */
    isles.forEach(gi => { gi.position.y = gi.userData.baseY + Math.sin(t * 0.4 + gi.userData.ph) * 0.35; gi.rotation.y = Math.sin(t * 0.1 + gi.userData.ph) * 0.1; });

    /* ---------- lampu meja/hang.bulb ikut mood istirahat ---------- */
    lampLight.intensity = 26 + 16 * wBreak + 10 * wClose;
  };

  return W;
}
