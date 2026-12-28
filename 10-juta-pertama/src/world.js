import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { V, clamp, lerp, smooth, ease, rng, U, woodMaps, wallMaps, nightCityTexture, paperTexture, clothTexture, blobTexture, glowTexture } from './shared.js';
import { makeScreen } from './screen.js';

const R = rng(4242);

/* ---------- geometri dasar ---------- */
export function boxGeo(w, h, d, x = 0, y = 0, z = 0) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
}
export function roundedShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
/* plat rounded-rect tidur di bidang XZ, tebal t, dari y0 */
export function plate(w, d, t, r, y0 = 0, seg = 6) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w, d, r), { depth: t, bevelEnabled: false, curveSegments: seg });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

/* ---------- material ---------- */
export function buildMaterials() {
  const wood = woodMaps(11);
  const wall = wallMaps(5);
  const M = {};
  M.desk = new THREE.MeshStandardMaterial({
    map: wood.map, roughnessMap: wood.rough, bumpMap: wood.bump, bumpScale: 0.0012,
    roughness: 0.66, metalness: 0.0, color: 0xffffff,
  });
  M.deskEdge = new THREE.MeshStandardMaterial({ map: wood.map, roughness: 0.62, metalness: 0, color: 0xbda98f });
  M.wall = new THREE.MeshStandardMaterial({
    map: wall.map, roughnessMap: wall.rough, bumpMap: wall.bump, bumpScale: 0.004, roughness: 0.95, metalness: 0,
  });
  M.floor = new THREE.MeshStandardMaterial({ map: wood.map, roughness: 0.5, metalness: 0, color: 0x8a6a4e, roughnessMap: wood.rough });
  M.ceiling = new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 1, metalness: 0 });
  M.trim = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.55, metalness: 0 });
  M.phoneFrame = new THREE.MeshPhysicalMaterial({ color: 0x8f8f96, metalness: 1, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  M.phoneGlass = new THREE.MeshPhysicalMaterial({ color: 0x05060a, metalness: 0, roughness: 0.58, clearcoat: 0.0, clearcoatRoughness: 0.3, envMapIntensity: 1.4 });
  M.lampMetal = new THREE.MeshStandardMaterial({ color: 0x2b2c2e, metalness: 0.85, roughness: 0.34 });
  M.lampInner = new THREE.MeshStandardMaterial({ color: 0xf3e2c4, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 0.85, roughness: 0.5, metalness: 0, side: THREE.BackSide });
  M.bulb = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xffe0b0), emissiveIntensity: 6, roughness: 0.4 });
  M.paper = new THREE.MeshStandardMaterial({ map: paperTexture(3), roughness: 0.92, metalness: 0 });
  M.cloth = new THREE.MeshStandardMaterial({ map: clothTexture(9), roughness: 0.86, metalness: 0 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xdfe9f0, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.24, side: THREE.DoubleSide, envMapIntensity: 1.4, depthWrite: false });
  M.water = new THREE.MeshPhysicalMaterial({ color: 0x7fa8c0, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.42, envMapIntensity: 1.2 });
  M.dust = null;
  return { M, wood };
}

/* ---------- ruangan ---------- */
export function buildRoom(scene, { M }) {
  const G = new THREE.Group(); scene.add(G);
  const noReflect = [];
  const add = (geo, mat, { cast = true, recv = true } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; G.add(m); return m;
  };

  /* lantai & langit-langit */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.6).rotateX(-Math.PI / 2), M.floor);
  floor.position.set(0, -0.75, 0.6); floor.receiveShadow = true; G.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.6).rotateX(Math.PI / 2), M.ceiling);
  ceil.position.set(0, 1.95, 0.6); G.add(ceil);
  noReflect.push(floor, ceil);

  /* dinding */
  const BZ = -0.86, T = 0.08, WH = 1.95, WF = -0.75;
  // jendela: x -0.22..0.80, sill 0.70, tinggi 1.16
  const wx0 = -0.22, wx1 = 0.80, wy0 = 0.70, wy1 = 1.86;
  add(boxGeo(-1.75 - (wx0), WH - WF, T, (-1.75 + wx0) / 2, WF, BZ), M.wall);          // kiri jendela
  add(boxGeo(1.75 - wx1, WH - WF, T, (1.75 + wx1) / 2, WF, BZ), M.wall);              // kanan jendela
  add(boxGeo(wx1 - wx0, wy0 - WF, T, (wx0 + wx1) / 2, WF, BZ), M.wall);               // bawah jendela
  add(boxGeo(wx1 - wx0, WH - wy1, T, (wx0 + wx1) / 2, wy1, BZ), M.wall);              // atas jendela
  add(boxGeo(T, WH - WF, 6.6, -1.75, WF, 0.6), M.wall);                               // dinding kiri
  add(boxGeo(T, WH - WF, 6.6, 1.75, WF, 0.6), M.wall);                                // dinding kanan
  add(boxGeo(3.5, WH - WF, T, 0, WF, 3.0), M.wall);                                   // dinding depan
  /* skirting */
  add(boxGeo(3.4, 0.09, 0.02, 0, -0.75, BZ + T / 2 + 0.01), M.trim);
  add(boxGeo(0.02, 0.09, 3.6, -1.74 + 0.055, -0.75, 0.6), M.trim);
  add(boxGeo(0.02, 0.09, 3.6, 1.74 - 0.055, -0.75, 0.6), M.trim);

  /* kusen jendela */
  const fr = 0.045;
  const frameMat = M.trim;
  add(boxGeo(wx1 - wx0 + fr * 2, fr, 0.10, (wx0 + wx1) / 2, wy1, BZ + 0.03), frameMat);
  add(boxGeo(wx1 - wx0 + fr * 2, fr, 0.10, (wx0 + wx1) / 2, wy0 - fr, BZ + 0.03), frameMat);
  add(boxGeo(fr, wy1 - wy0 + fr, 0.10, wx0 - fr / 2, wy0 - fr, BZ + 0.03), frameMat);
  add(boxGeo(fr, wy1 - wy0 + fr, 0.10, wx1 + fr / 2, wy0 - fr, BZ + 0.03), frameMat);
  add(boxGeo(0.035, wy1 - wy0, 0.085, (wx0 + wx1) / 2, wy0, BZ + 0.03), frameMat);   // mullion
  add(boxGeo(wx1 - wx0, 0.03, 0.085, (wx0 + wx1) / 2, (wy0 + wy1) / 2, BZ + 0.03), frameMat);
  add(boxGeo(wx1 - wx0 + 0.16, 0.03, 0.20, (wx0 + wx1) / 2, wy0 - fr - 0.03, BZ + 0.07), frameMat); // ambang
  /* kaca jendela */
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0), new THREE.MeshPhysicalMaterial({ color: 0x9fb6c9, transparent: true, opacity: 0.08, roughness: 0.02, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
  pane.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, BZ + 0.035); G.add(pane);

  /* pemandangan malam di luar */
  const night = nightCityTexture(21);
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), new THREE.MeshBasicMaterial({ map: night, color: 0xb9c8e4, fog: false, toneMapped: false }));
  backdrop.position.set(0.1, 1.35, -2.1); G.add(backdrop);

  /* tirai tipis di kiri jendela */
  const curtainGeo = new THREE.PlaneGeometry(0.42, 1.5, 40, 4);
  const pos = curtainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, Math.sin((x + 0.21) * 46) * 0.022 + Math.sin((x + 0.21) * 17 + 1.3) * 0.014);
    pos.setX(i, x * (1 + (y + 0.75) * 0.04));
  }
  curtainGeo.computeVertexNormals();
  const curtain = new THREE.Mesh(curtainGeo, new THREE.MeshStandardMaterial({ color: 0x2f3540, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
  curtain.position.set(-0.44, 1.28, BZ + 0.14); curtain.castShadow = false; curtain.receiveShadow = true; G.add(curtain);

  /* ---------- meja ---------- */
  const DESK = { w: 1.70, d: 1.10, top: 0.042, z: -0.17 };
  const desk = add(boxGeo(DESK.w, DESK.top, DESK.d, 0, -DESK.top, DESK.z), M.desk);
  desk.receiveShadow = true; desk.castShadow = true;
  noReflect.push(desk);
  M.desk.side = THREE.FrontSide;
  // tepi depan sedikit membulat
  add(new THREE.CylinderGeometry(DESK.top / 2, DESK.top / 2, DESK.w, 12).rotateZ(Math.PI / 2).translate(0, -DESK.top / 2, DESK.z + DESK.d / 2), M.deskEdge);
  // apron & kaki
  add(boxGeo(DESK.w - 0.18, 0.09, 0.03, 0, -0.135, DESK.z + DESK.d / 2 - 0.04), M.deskEdge);
  for (const sx of [-1, 1]) for (const sz of [0, 1]) {
    const x = sx * (DESK.w / 2 - 0.07), z = DESK.z + (sz ? DESK.d / 2 - 0.07 : -DESK.d / 2 + 0.07);
    add(boxGeo(0.055, 0.75 - DESK.top, 0.055, x, -0.75, z), M.deskEdge);
  }
  add(boxGeo(DESK.w - 0.24, 0.02, 0.02, 0, -0.72, DESK.z - DESK.d / 2 + 0.09), M.deskEdge);

  /* ---------- lampu meja ---------- */
  const lamp = new THREE.Group(); lamp.position.set(-0.50, 0, -0.44); G.add(lamp);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.016, 40), M.lampMetal);
  base.position.y = 0.008; base.castShadow = true; base.receiveShadow = true; lamp.add(base);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.004, 40), M.lampMetal);
  rim.position.y = 0.018; lamp.add(rim);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.42, 16), M.lampMetal);
  arm1.position.set(0.0, 0.22, 0.0); arm1.rotation.z = 0.045; arm1.castShadow = true; lamp.add(arm1);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 18, 14), M.lampMetal);
  joint.position.set(0.01, 0.435, 0); lamp.add(joint);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.005, 0.34, 14), M.lampMetal);
  arm2.position.set(0.115, 0.485, 0.055); arm2.rotation.z = -0.62; arm2.rotation.x = 0.30; arm2.castShadow = true; lamp.add(arm2);
  /* shade kerucut menghadap meja */
  const shadeG = new THREE.Group();
  shadeG.position.set(0.205, 0.505, 0.098);
  shadeG.rotation.set(0.30, 0.0, -0.62);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.048, 0.115, 44, 1, true), M.lampMetal);
  shade.castShadow = true; shade.receiveShadow = true; shadeG.add(shade);
  const shadeIn = new THREE.Mesh(new THREE.CylinderGeometry(0.0825, 0.046, 0.112, 44, 1, true), M.lampInner);
  shadeIn.position.y = -0.001; shadeG.add(shadeIn);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 12), M.bulb);
  bulb.position.y = 0.012; shadeG.add(bulb);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffcf94, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(0.34); glow.position.y = 0.005; shadeG.add(glow);
  lamp.add(shadeG);

  /* ---------- buku catatan + pulpen ---------- */
  const nb = new THREE.Group(); nb.position.set(0.50, 0, 0.235); nb.rotation.y = -0.26; G.add(nb);
  const nbW = 0.145, nbD = 0.205, covT = 0.0022;
  const coverGeo = plate(nbW, nbD, covT, 0.004, 0);
  const pagesGeo = plate(nbW - 0.008, nbD - 0.008, 0.011, 0.003, covT);
  const coverTopGeo = plate(nbW, nbD, covT, 0.004, covT + 0.011);
  const cb = new THREE.Mesh(coverGeo, M.cloth); cb.castShadow = true; cb.receiveShadow = true; nb.add(cb);
  const pg = new THREE.Mesh(pagesGeo, M.paper); pg.castShadow = true; pg.receiveShadow = true; nb.add(pg);
  const ct = new THREE.Mesh(coverTopGeo, M.cloth); ct.castShadow = true; ct.receiveShadow = true; nb.add(ct);
  /* band karet */
  const band = new THREE.Mesh(boxGeo(0.006, 0.0026, nbD + 0.004, nbW * 0.30, covT * 2 + 0.010, 0), new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.7 }));
  band.castShadow = true; nb.add(band);
  const pen = new THREE.Group();
  const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0042, 0.128, 20), new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.5, roughness: 0.32 }));
  penBody.rotation.z = Math.PI / 2; pen.add(penBody);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0034, 0.017, 18), new THREE.MeshStandardMaterial({ color: 0xc9a76a, metalness: 1, roughness: 0.3 }));
  tip.rotation.z = -Math.PI / 2; tip.position.x = 0.072; pen.add(tip);
  const clip = new THREE.Mesh(boxGeo(0.028, 0.0016, 0.005, -0.052, 0.0034, 0), new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.28 }));
  pen.add(clip);
  pen.position.set(0.012, covT * 2 + 0.0128, 0.028); pen.rotation.y = 0.16;
  pen.traverse(o => { o.castShadow = true; });
  nb.add(pen);

  /* ---------- gelas air ---------- */
  const glass = new THREE.Group(); glass.position.set(0.615, 0, -0.26); G.add(glass);
  const cupPts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    cupPts.push(new THREE.Vector2(0.032 + u * 0.006 + Math.sin(u * 3.1) * 0.0008, u * 0.108));
  }
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 48), M.glass);
  cup.castShadow = true; cup.receiveShadow = true; glass.add(cup);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.0315, 0.0315, 0.004, 40), M.glass);
  bottom.position.y = 0.002; glass.add(bottom);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.0335, 0.0318, 0.072, 44), M.water);
  water.position.y = 0.038; glass.add(water);
  const meniscus = new THREE.Mesh(new THREE.CircleGeometry(0.0336, 44).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0x8fb6ca, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.5, envMapIntensity: 1.4 }));
  meniscus.position.y = 0.0745; glass.add(meniscus);

  /* ---------- tumpukan buku kecil di kiri ---------- */
  const books = new THREE.Group(); books.position.set(-0.60, 0, 0.30); books.rotation.y = 0.12; G.add(books);
  const bookCols = [0x4a3630, 0x2c3a44, 0x55402f];
  for (let i = 0; i < 3; i++) {
    const bw = 0.155 - i * 0.008, bd = 0.112 - i * 0.006, bt = 0.019 + R() * 0.006;
    const cover = new THREE.Mesh(plate(bw, bd, bt, 0.002, 0), new THREE.MeshStandardMaterial({ color: bookCols[i], roughness: 0.72, metalness: 0.02 }));
    cover.position.y = i * 0.0215; cover.rotation.y = (R() - 0.5) * 0.16;
    cover.castShadow = true; cover.receiveShadow = true; books.add(cover);
    const pages = new THREE.Mesh(plate(bw - 0.006, bd - 0.005, bt * 0.7, 0.001, 0.002), M.paper);
    pages.position.y = i * 0.0215 + 0.0012; pages.rotation.y = cover.rotation.y; books.add(pages);
  }

  /* ---------- bayangan kontak lembut (decal) ---------- */
  const blob = blobTexture(0.9);
  const blobMat = new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: 0.5, color: 0x000000, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const contact = (x, z, w, d, a = 0.5) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), blobMat.clone());
    m.material.opacity = a; m.position.set(x, 0.0006, z); m.renderOrder = 1; G.add(m); return m;
  };
  contact(0, 0, 0.20, 0.26, 0.5);            // HP
  contact(0.50, 0.235, 0.30, 0.35, 0.42);    // buku catatan
  contact(0.615, -0.26, 0.16, 0.16, 0.4);    // gelas
  contact(-0.50, -0.44, 0.20, 0.20, 0.45);   // lampu
  contact(-0.60, 0.30, 0.28, 0.24, 0.4);     // buku

  /* ---------- HP ---------- */
  const phone = buildPhone(M);
  phone.group.position.set(0, 0, 0.0);
  phone.group.rotation.y = -0.14;
  G.add(phone.group);

  const blobs = G.children.filter(o => o.isMesh && o.material && o.material.map === blob && o.geometry.type === 'PlaneGeometry');
  noReflect.push(...blobs, phone.spill);
  return { group: G, phone, lamp: { group: lamp, shade: shadeG, glow }, desk: DESK, backdrop, blobMat, contact, noReflect };
}

/* ---------- smartphone ---------- */
function buildPhone(M) {
  const g = new THREE.Group();
  const W = 0.0745, H = 0.1525, bodyT = 0.0062;
  const bodyShape = roundedShape(W, H, 0.0125);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(bodyShape, { depth: bodyT, bevelEnabled: true, bevelThickness: 0.0011, bevelSize: 0.0011, bevelSegments: 4, curveSegments: 14 }), M.phoneFrame);
  body.rotateX(-Math.PI / 2);
  body.position.y = 0.0011;
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  /* kaca depan hitam */
  const glass = new THREE.Mesh(plate(W + 0.0006, H + 0.0006, 0.0009, 0.0128, 0.0083, 12), M.phoneGlass);
  glass.castShadow = true; glass.receiveShadow = true; g.add(glass);
  /* layar */
  const screen = makeScreen();
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: screen.texture, emissiveIntensity: 1.0,
    roughness: 1.0, metalness: 0.0, clearcoat: 0.0, clearcoatRoughness: 0.3,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.0678, 0.1442).rotateX(-Math.PI / 2), screenMat);
  screenMesh.position.y = 0.00925;
  g.add(screenMesh);
  /* tombol samping */
  const btnMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa0, metalness: 1, roughness: 0.3 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0024, 0.020), btnMat);
  b1.position.set(W / 2 + 0.0004, 0.0052, -0.028); g.add(b1);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0024, 0.012), btnMat);
  b2.position.set(W / 2 + 0.0004, 0.0052, 0.006); g.add(b2);
  const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.0012, 0.0024, 0.026), btnMat);
  b3.position.set(-W / 2 - 0.0004, 0.0052, -0.012); g.add(b3);
  /* kamera depan kecil (titik) */
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.0016, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x020305, roughness: 0.05, metalness: 0.4 }));
  cam.position.set(0, 0.0093, -H / 2 + 0.0045); g.add(cam);

  /* cahaya layar: titik tepat di atas layar */
  const screenLight = new THREE.PointLight(0xbcd2ff, 0.0, 1.2, 2);
  screenLight.position.set(0, 0.05, 0.0);
  g.add(screenLight);
  /* pendar lembut layar */
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x9fc0ff, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
  spill.position.y = 0.0009;
  g.add(spill);

  return { group: g, screen, screenMat, screenMesh, screenLight, spill, W, H };
}
