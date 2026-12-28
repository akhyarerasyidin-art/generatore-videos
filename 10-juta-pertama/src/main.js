import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { U, V, clamp, lerp, smooth, ease, scurve } from './shared.js';
import { buildMaterials, buildRoom } from './world.js';
import { buildCity } from './city.js';
import { makeBeam, makeDust, makeMirror, mirrorPatch } from './fx.js';
import { makeOverlay, W, H, DURATION } from './overlay.js';

const Q = new URLSearchParams(location.search);
let PROBE = Q.get('cam') ? Q.get('cam').split(',').map(Number) : null;
const RENDER = Q.has('render');
const SCALE = +(Q.get('scale') || 1);
const RW = Math.round(W * SCALE), RH = Math.round(H * SCALE);
const MSAA = Q.has('msaa') ? +Q.get('msaa') : 4;
const NOPOST = Q.has('nopost');

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
const camera = new THREE.PerspectiveCamera(36, W / H, 0.008, 40);

/* ---------- material & dunia ---------- */
const { M } = buildMaterials();
const room = buildRoom(scene, { M });
const phone = room.phone;
const city = buildCity(scene, { blobMat: room.blobMat });

/* ---------- lingkungan (refleksi PBR) ---------- */
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.20;
pmrem.dispose();

/* ---------- refleksi meja ---------- */
const mirror = makeMirror(renderer, scene, camera, Math.min(0.36, Math.max(0.18, 0.9 * Math.min(1, SCALE * 2))));
const reflU = mirrorPatch(M.desk, mirror, { strength: 0.55, tint: [0.90, 0.82, 0.70] });

/* ---------- cahaya ---------- */
const lampPos = new THREE.Vector3(-0.295, 0.498, -0.342);
const spot = new THREE.SpotLight(0xffd7a3, 1.6, 4.2, 0.80, 0.92, 2);
spot.position.copy(lampPos);
spot.target.position.set(0.0, 0.0, 0.0);
spot.castShadow = true;
spot.shadow.mapSize.set(SCALE < 0.3 ? 512 : 2048, SCALE < 0.3 ? 512 : 2048);
spot.shadow.bias = -0.0006;
spot.shadow.normalBias = 0.0022;
spot.shadow.camera.near = 0.06;
spot.shadow.camera.far = 2.4;
spot.shadow.focus = 1.0;
spot.shadow.radius = 3;
scene.add(spot, spot.target);

const winLight = new THREE.SpotLight(0x9cbce8, 0.55, 6.0, 1.0, 1.0, 2);
winLight.position.set(0.30, 1.30, -0.95);
winLight.target.position.set(0.0, 0.05, 0.15);
scene.add(winLight, winLight.target);

const hemi = new THREE.HemisphereLight(0x2b3a55, 0x1a120c, 0.06);
scene.add(hemi);

const bounce = new THREE.PointLight(0xffc89a, 0.006, 1.4, 2);
bounce.position.set(0.12, 0.09, 0.34);
scene.add(bounce);

const cityLight = new THREE.PointLight(0xffb877, 0.0, 1.1, 2);
cityLight.position.set(0.0, 0.075, 0.04);
scene.add(cityLight);
const cityLightL = new THREE.PointLight(0xffb877, 0.0, 0.7, 2);
cityLightL.position.set(-0.145, 0.055, 0.025);
scene.add(cityLightL);
const cityLightR = new THREE.PointLight(0xffb877, 0.0, 0.7, 2);
cityLightR.position.set(0.145, 0.055, 0.025);
scene.add(cityLightR);

/* ---------- berkas cahaya + debu ---------- */
const lampDir = new THREE.Vector3(0, -1, 0).applyEuler(new THREE.Euler(0.30, 0.0, -0.62)).normalize();
const beamApex = new THREE.Vector3(-0.295, 0.475, -0.342);
const beamLen = Math.min(0.70, (beamApex.y - 0.004) / Math.abs(lampDir.y));
const beam = makeBeam(beamApex, lampDir, beamLen, 0.062, 0.235, { color: 0xffd8a4, strength: 1.0, seed: 3 });
scene.add(beam);
const beam2 = makeBeam(new THREE.Vector3(0.35, 1.42, -0.86), new THREE.Vector3(-0.14, -1.0, 0.42).normalize(), 1.55, 0.36, 0.62, { color: 0x9dbcf0, strength: 0.55, seed: 9 });
scene.add(beam2);
const dust = makeDust({ count: 620 });
scene.add(dust);

/* ---------- pasca-proses ---------- */
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadScene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false; quadScene.add(quad);
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
const main = rt(RW, RH, { samples: MSAA });
main.depthTexture = new THREE.DepthTexture(RW, RH);
const mips = [2, 4, 8, 16, 32].map(d => ({ a: rt(Math.max(2, RW / d | 0), Math.max(2, RH / d | 0), { depthBuffer: false }), b: rt(Math.max(2, RW / d | 0), Math.max(2, RH / d | 0), { depthBuffer: false }) }));
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
const pass = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
const down = pass(`uniform sampler2D tex; uniform vec2 px; uniform float thr; varying vec2 vUv; void main(){
  vec3 c=vec3(0.); for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2) c+=texture2D(tex,vUv+vec2(x,y)*px).rgb; c*=.25;
  if(thr>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-thr,0.)/max(l,1e-4); c=min(c,vec3(8.)); }
  gl_FragColor=vec4(c,1.); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 0 } });
const blur = pass(`uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv; void main(){
  vec3 c=texture2D(tex,vUv).rgb*.227;
  c+=(texture2D(tex,vUv+dir*1.385).rgb+texture2D(tex,vUv-dir*1.385).rgb)*.316;
  c+=(texture2D(tex,vUv+dir*3.231).rgb+texture2D(tex,vUv-dir*3.231).rgb)*.070;
  gl_FragColor=vec4(c,1.); }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });

const overlay = makeOverlay();
const ovTex = new THREE.CanvasTexture(overlay.canvas);
ovTex.minFilter = ovTex.magFilter = THREE.LinearFilter;
ovTex.generateMipmaps = false;
ovTex.colorSpace = THREE.NoColorSpace;

const FU = {
  tex: { value: main.texture }, depth: { value: main.depthTexture },
  b1: { value: mips[1].a.texture }, b2: { value: mips[2].a.texture }, b3: { value: mips[3].a.texture }, b4: { value: mips[4].a.texture },
  soft: { value: mips[0].a.texture }, ov: { value: ovTex },
  t: { value: 0 }, expo: { value: 1 }, sat: { value: 1 }, fade: { value: 1 },
  focus: { value: 0.4 }, dof: { value: 0.8 }, near: { value: 0.008 }, far: { value: 40 },
  gain: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3(0, 0, 0) },
  warnT: { value: 0 },
};
const final = pass(/* glsl */`
  uniform sampler2D tex,depth,b1,b2,b3,b4,soft,ov;
  uniform float t,expo,sat,fade,focus,dof,near,far,warnT;
  uniform vec3 gain, lift;
  varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float lin(float d){ return near*far/(far-d*(far-near)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec2 q = vUv - .5;
    float r2 = dot(q,q);
    float d = lin(texture2D(depth,vUv).x);
    float coc = clamp(abs(d-focus)/(focus*1.7+0.045)-.16,0.,1.)*dof;
    coc = max(coc, smoothstep(.37,.52,abs(q.y))*.40*dof);
    vec2 ca = q*r2*.0055;
    vec3 sharp = vec3(texture2D(tex,vUv-ca).r, texture2D(tex,vUv).g, texture2D(tex,vUv+ca).b);
    vec3 c = mix(sharp, texture2D(soft,vUv).rgb, smoothstep(0.,.85,coc));
    vec3 bloom = texture2D(b1,vUv).rgb*.34 + texture2D(b2,vUv).rgb*.30 + texture2D(b3,vUv).rgb*.26 + texture2D(b4,vUv).rgb*.24;
    c += bloom*.62;
    c *= expo;
    c = c*gain + lift;
    c = aces(c);
    float l = dot(c, vec3(.2126,.7152,.0722));
    c = mix(vec3(l), c, sat);
    c *= mix(vec3(.92,1.0,1.10), vec3(1.08,1.0,.90), smoothstep(.05,.65,l));
    c = pow(max(c,0.), vec3(1./2.2));
    c = mix(c, c*c*(3.-2.*c), .20);
    c *= 1. - smoothstep(.10,.60, r2 + q.x*q.x*.55)*.58;
    c += (h(vUv*vec2(1080.,1920.)+fract(t*7.13))-.5)*.030*(1.-l*.55);
    c *= fade;
    vec4 o = texture2D(ov, vUv);
    c = mix(c, o.rgb, o.a);
    gl_FragColor = vec4(c,1.);
  }`, FU);

function blit(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
const copyMat = pass(`uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = vec4(pow(texture2D(tex,vUv).rgb, vec3(1./2.2)), 1.); }`, { tex: { value: main.texture } });
function post() {
  if (NOPOST) { renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera); return; }
  let src = main.texture, sw = RW, sh = RH;
  mips.forEach((m, i) => {
    down.uniforms.tex.value = src;
    down.uniforms.px.value.set(0.7 / sw, 0.7 / sh);
    down.uniforms.thr.value = i === 1 ? 1.05 : 0;
    blit(down, m.a);
    blur.uniforms.tex.value = m.a.texture;
    blur.uniforms.dir.value.set((i ? 1 : 0.8) / m.a.width, 0);
    blit(blur, m.b);
    blur.uniforms.tex.value = m.b.texture;
    blur.uniforms.dir.value.set(0, (i ? 1 : 0.8) / m.a.height);
    blit(blur, m.a);
    src = m.a.texture; sw = m.a.width; sh = m.a.height;
  });
  blit(final, null);
}

/* ---------- kurva keadaan ---------- */
const screenOn = scurve([[0.6, 0], [2.0, 0.5], [3.2, 1]]);
const lampI = scurve([[0, 0.45], [4, 1.25], [7, 1.6], [50, 1.6], [54, 1.2], [57, 0.85], [61, 0.95], [64.5, 1.5], [70, 1.55]]);
const winI = scurve([[0, 0.62], [7, 0.58], [50, 0.52], [55, 0.34], [58, 0.24], [62, 0.28], [66, 0.38]]);
const warmK = scurve([[0, 0], [19, 0.12], [29, 0.26], [44, 0.34], [52.5, 0.32], [55, 0.06], [60.5, 0.10], [64, 0.85], [70, 1.0]]);
const redK = scurve([[53.1, 0], [55.3, 1], [60.0, 1], [61.4, 0]]);
const expoK = scurve([[0, 1.08], [6.5, 1.04], [14, 1.05], [29, 1.05], [44, 1.06], [53, 1.0], [55.5, 0.98], [60.5, 1.0], [64, 1.05], [70, 1.06]]);

const GRADE = [
  [0.0, { gain: [0.84, 0.93, 1.16], lift: [0.004, 0.008, 0.020], sat: 0.90 }],
  [6.0, { gain: [0.92, 0.97, 1.08], lift: [0.002, 0.004, 0.012], sat: 0.97 }],
  [13.0, { gain: [1.05, 1.01, 0.95], lift: [0.000, 0.000, 0.004], sat: 1.04 }],
  [44.0, { gain: [1.06, 1.01, 0.95], lift: [0.000, 0.000, 0.005], sat: 1.05 }],
  [53.0, { gain: [1.06, 1.00, 0.96], lift: [0.000, 0.000, 0.003], sat: 1.0 }],
  [55.3, { gain: [1.12, 0.80, 0.74], lift: [0.018, 0.002, 0.000], sat: 0.86 }],
  [60.2, { gain: [1.08, 0.82, 0.76], lift: [0.015, 0.002, 0.000], sat: 0.88 }],
  [62.6, { gain: [1.16, 1.02, 0.85], lift: [0.012, 0.005, 0.000], sat: 1.08 }],
  [70.0, { gain: [1.14, 1.02, 0.86], lift: [0.012, 0.005, 0.000], sat: 1.08 }],
];
function gradeAt(t) {
  let a = GRADE[0], b = GRADE[0];
  for (const k of GRADE) { if (k[0] <= t) a = b = k; else { b = k; break; } }
  const f = a === b ? 0 : smooth(a[0], b[0], t), A = a[1], B = b[1];
  return {
    gain: A.gain.map((x, i) => lerp(x, B.gain[i], f)),
    lift: A.lift.map((x, i) => lerp(x, B.lift[i], f)),
    sat: lerp(A.sat, B.sat, f),
  };
}

/* ---------- shot list ----------
   [mulai, posA, posB, targetA, targetB, fovA, fovB, dofFocus]
   semua dalam meter; meja y=0, HP di (0,0,0) */
const SHOTS = [
  { t: 0.0, a: [0.46, 0.44, 0.98], b: [0.075, 0.265, 0.315], ta: [0.02, 0.05, 0.02], tb: [0.00, 0.008, 0.000], fa: 36, fb: 30, dof: 0.8 },
  { t: 7.0, a: [0.245, 0.395, 0.455], b: [0.155, 0.355, 0.365], ta: [0.008, 0.020, 0.048], tb: [0.000, 0.020, 0.052], fa: 42, fb: 40, dof: 0.8 },
  { t: 14.0, a: [0.075, 0.238, 0.362], b: [-0.010, 0.230, 0.392], ta: [0.010, 0.020, 0.040], tb: [-0.150, 0.018, 0.030], fa: 41, fb: 39, dof: 0.75 },
  { t: 21.0, a: [0.140, 0.224, 0.516], b: [0.126, 0.206, 0.482], ta: [0.078, 0.016, 0.202], tb: [0.078, 0.016, 0.202], fa: 40, fb: 38, dof: 0.8 },
  { t: 29.0, a: [0.115, 0.235, 0.395], b: [0.300, 0.176, 0.300], ta: [0.045, 0.020, 0.030], tb: [0.176, 0.016, 0.004], fa: 42, fb: 41, dof: 0.85 },
  { t: 37.0, a: [0.204, 0.116, 0.302], b: [0.186, 0.108, 0.272], ta: [0.112, 0.032, 0.014], tb: [0.108, 0.032, 0.014], fa: 40, fb: 38, dof: 0.9 },
  { t: 44.0, a: [0.130, 0.186, 0.330], b: [0.286, 0.126, 0.414], ta: [0.045, 0.020, 0.060], tb: [0.186, 0.020, 0.184], fa: 43, fb: 42, dof: 0.85 },
  { t: 53.0, a: [-0.084, 0.129, 0.429], b: [-0.106, 0.122, 0.400], ta: [-0.196, 0.042, 0.188], tb: [-0.194, 0.044, 0.186], fa: 39, fb: 37, dof: 0.88 },
  { t: 61.0, a: [0.280, 0.300, 0.620], b: [0.620, 0.660, 1.560], ta: [0.000, 0.040, 0.030], tb: [0.000, 0.220, -0.080], fa: 44, fb: 48, dof: 0.35 },
];
const shotIndex = t => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i].t) k = i; return k; };
const nz = (t, s) => Math.sin(t * 1.1 + s) * 0.6 + Math.sin(t * 2.3 + s * 2.3) * 0.3 + Math.sin(t * 5.7 + s * 5.1) * 0.1;

const tmp = V(), tg = V();
const project = (x, y, z) => { tmp.set(x, y, z).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; };

const mirrorHide = [...room.noReflect, city.spread];
city.mirrorHide = mirrorHide;

const screenPhase = t => t < 7 ? 0 : t < 14 ? 1 : t < 29 ? 2 : t < 44 ? 3 : t < 53 ? 4 : t < 61 ? 5 : 6;
const orderCount = t => Math.round(100 * smooth(20.6, 27.6, t));

/* ---------- satu frame deterministik ---------- */
function renderAt(t) {
  t = clamp(t, 0, DURATION);
  const si = shotIndex(t), s = SHOTS[si];
  const end = si + 1 < SHOTS.length ? SHOTS[si + 1].t : DURATION;
  const raw = clamp((t - s.t) / (end - s.t));
  const u = lerp(raw, ease(raw), si === SHOTS.length - 1 ? 0.85 : 0.6);

  const amp = 0.00055;
  camera.position.set(
    lerp(s.a[0], s.b[0], u) + nz(t, 1) * amp,
    lerp(s.a[1], s.b[1], u) + nz(t, 4) * amp * 0.7,
    lerp(s.a[2], s.b[2], u) + nz(t, 7) * amp,
  );
  tg.set(lerp(s.ta[0], s.tb[0], u), lerp(s.ta[1], s.tb[1], u), lerp(s.ta[2], s.tb[2], u));
  camera.fov = lerp(s.fa, s.fb, u);
  if (PROBE) {
    camera.position.set(PROBE[0], PROBE[1], PROBE[2]);
    tg.set(PROBE[3], PROBE[4], PROBE[5]);
    camera.fov = PROBE[6] || 40;
  }
  camera.updateProjectionMatrix();
  camera.lookAt(tg);
  camera.updateMatrixWorld();

  /* cahaya & suasana */
  const li = lampI(t), wi = winI(t), wk = warmK(t), rk = redK(t);
  spot.intensity = li;
  spot.position.set(lampPos.x + wk * 0.0, lampPos.y, lampPos.z);
  winLight.intensity = wi;
  hemi.intensity = 0.20 + wk * 0.10;
  bounce.intensity = 0.004 + li * 0.006;
  cityLight.intensity = wk * 0.02;
  cityLightL.intensity = wk * 0.012 + smooth(14, 22, t) * 0.004;
  cityLightR.intensity = wk * 0.012 + smooth(29, 35, t) * 0.004;
  cityLight.color.setRGB(1.0, 0.72, 0.44);
  U.uT.value = t;

  const on = screenOn(t);
  phone.screenLight.intensity = 0.0016 * on;
  phone.spill.material.opacity = 0.16 * on * (1 - wk * 0.5);
  phone.screenMat.emissiveIntensity = 1.22 * on;
  phone.screen.draw(t, { on, phase: screenPhase(t), count: orderCount(t) });

  beam.userData.u.uT.value = t; beam.userData.u.uA.value = 0.35 + 0.65 * (li / 1.6);
  beam2.userData.u.uT.value = t; beam2.userData.u.uA.value = 0.30 * (wi / 0.6);
  dust.userData.u.uT.value = t; dust.userData.u.uPx.value = RH;
  dust.userData.u.uA.value = 0.55 + 0.45 * (li / 1.6);

  city.update(t, { warn: rk, warm: wk });
  M.lampInner.emissiveIntensity = 0.55 + 0.45 * (li / 1.6);
  M.bulb.emissiveIntensity = 2.0 + 2.2 * (li / 1.6);

  /* warna akhir */
  const g = gradeAt(t);
  FU.t.value = t;
  FU.expo.value = expoK(t);
  FU.sat.value = g.sat;
  FU.gain.value.set(g.gain[0], g.gain[1], g.gain[2]);
  FU.lift.value.set(g.lift[0], g.lift[1], g.lift[2]);
  FU.warnT.value = rk;
  FU.focus.value = camera.position.distanceTo(tg);
  FU.dof.value = s.dof;
  let fade = smooth(0, 0.9, t) * (1 - smooth(DURATION - 1.0, DURATION - 0.05, t) * 0.06);
  for (const cut of [7, 14, 21, 29, 37, 44, 53, 61]) fade *= lerp(0.86, 1, smooth(0, 0.14, Math.abs(t - cut)));
  FU.fade.value = fade;

  overlay.draw(t);
  ovTex.needsUpdate = true;

  /* render */
  renderer.setRenderTarget(main);
  renderer.clear();
  renderer.render(scene, camera);
  mirror.update(camera);
  mirror.render(mirrorHide);
  reflU.uReflStr.value = 0.38 + 0.16 * (1 - smooth(14, 30, t));
  post();
}

window.__ray = (nx=0, ny=0) => {
  const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
  return rc.intersectObjects(scene.children, true).slice(0, 4).map(h => ({ d: +h.distance.toFixed(3), g: h.object.geometry && h.object.geometry.type, p: h.object.position.toArray().map(v=>+v.toFixed(3)), par: h.object.parent && h.object.parent.type + ':' + h.object.parent.position.toArray().map(v=>+v.toFixed(2)), gp: h.object.geometry && h.object.geometry.parameters ? JSON.stringify(h.object.geometry.parameters).slice(0,90) : '' }));
};
window.__dbg = { renderer, scene, camera, room, city, phone, M, mirror, FU, spot, winLight, hemi, dust, beam, SHOTS };

/* ---------- pemutar & ekspor ---------- */
const $ = id => document.getElementById(id);
let playing = false, T = 0, last = 0, busy = false;
window.DURATION = DURATION;
window.renderAt = renderAt;
window.setProbe = v => { PROBE = v; };
window.ready = Promise.all([
  document.fonts.load('600 100px Fraunces'), document.fonts.load('300 100px Fraunces'),
  document.fonts.load('500 30px Inter'), document.fonts.load('700 30px Inter'),
]).then(() => document.fonts.ready).then(() => { renderAt(+(Q.get('t') || 0)); return true; });

function setPlay(p) {
  playing = p;
  if ($('play')) $('play').textContent = p ? 'Jeda' : 'Putar';
  last = performance.now();
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!playing || busy) return;
  const dt = Math.min((now - last) / 1000, 0.5);
  last = now; T += dt;
  if (T >= DURATION) { T = DURATION; setPlay(false); }
  renderAt(T);
  if ($('seek')) $('seek').value = T;
  stamp();
}
const stamp = () => { if ($('time')) $('time').textContent = `${T.toFixed(1)} / ${DURATION.toFixed(0)} dtk`; };

async function exportMP4() {
  if (busy) return;
  if (!('VideoEncoder' in window)) { $('status').textContent = 'Browser ini tidak mendukung ekspor. Pakai Chrome atau Edge terbaru di komputer.'; return; }
  setPlay(false); busy = true; $('export').disabled = true;
  try {
    const fps = 30, dur = Math.min(DURATION, +(Q.get('limit') || DURATION)), total = Math.round(dur * fps);
    let vcfg = null, vName = 'avc';
    for (const codec of ['avc1.640032', 'avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
      const c = { codec, width: RW, height: RH, bitrate: 14e6, framerate: fps };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; break; }
    }
    if (!vcfg) {
      const c = { codec: 'vp09.00.40.08', width: RW, height: RH, bitrate: 14e6, framerate: fps };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; vName = 'vp9'; }
    }
    if (!vcfg) throw new Error('Encoder video tidak tersedia di browser ini.');
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: vName, width: RW, height: RH, frameRate: fps }, fastStart: 'in-memory' });
    let err = null;
    const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; } });
    ve.configure(vcfg);
    for (let i = 0; i < total; i++) {
      if (err) throw err;
      renderAt(i / fps);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      ve.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      while (ve.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
      if (i % 4 === 0) {
        $('status').textContent = `Merender frame ${i} / ${total} (${(i / total * 100).toFixed(0)}%) — biarkan tab ini terbuka.`;
        await new Promise(r => setTimeout(r, 0));
      }
    }
    await ve.flush(); if (err) throw err; muxer.finalize();
    const url = URL.createObjectURL(new Blob([muxer.target.buffer], { type: 'video/mp4' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `10 Juta Pertama dari HP ${RW}x${RH}.mp4` }); a.click();
    $('status').textContent = `Selesai: MP4 ${RW}×${RH}, 30 fps, tanpa audio.`;
  } catch (e) { $('status').textContent = 'Ekspor gagal: ' + e.message; }
  busy = false; $('export').disabled = false;
}

if (RENDER) document.body.classList.add('render');
else {
  $('play').onclick = () => { if (T >= DURATION - 0.05) T = 0; setPlay(!playing); };
  $('seek').max = DURATION;
  $('seek').oninput = e => { if (busy) return; T = +e.target.value; setPlay(false); renderAt(T); stamp(); };
  $('export').onclick = exportMP4;
  stamp(); requestAnimationFrame(loop);
  window.addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); $('play').click(); } });
}
