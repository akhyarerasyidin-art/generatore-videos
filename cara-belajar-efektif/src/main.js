import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { U, V, clamp, lerp, smooth, ease } from './shared.js';
import { buildWorld, PLACES } from './world.js';
import { makeSky, makeMotes } from './fx.js';
import { makeOverlay, W, H } from './overlay.js';
import { DURATION, CUTS } from './script.js';

/*
  Video VISUAL SAJA — tanpa suara, tanpa narasi, tanpa teks di frame.
  Satu dunia 3D yang menyatu (meja belajar -> otak -> konsep -> jam -> kalender),
  semua deterministik dari t: renderAt(t) tanpa state tersimpan (pola repo Lapindo).
  Ekspor: Chrome/Edge -> "Ekspor MP4" menghasilkan MP4 bisu 1080x1920 30fps,
  siap diisi narasi manual oleh pemilik.
*/
const Q = new URLSearchParams(location.search);
const RENDER = Q.has('render');
const SCALE = +(Q.get('scale') || 1);
const RW = Math.round(W * SCALE), RH = Math.round(H * SCALE);

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2c3e46, 0.0075);
const camera = new THREE.PerspectiveCamera(45, W / H, 0.3, 1200);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a4a30, 1.0); scene.add(hemi);
const rim = new THREE.DirectionalLight(0x9fd8ff, 0.7); rim.position.set(-30, 18, -40); scene.add(rim);

const sky = makeSky(); scene.add(sky);
const world = buildWorld(scene);
const motes = makeMotes(); scene.add(motes);

/* ---------- kurva keadaan: suasana per adegan ---------- */
/* [arah matahari, warna matahari, zenith, horizon, awan, kabut, intensitas, eksposur, saturasi] */
const MOOD = {
  hookA:   [[-0.55, 0.38, 0.45], [1.0, 0.72, 0.44], [0.07, 0.13, 0.24], [0.55, 0.42, 0.30], 0.30, 0.0090, 2.5, 1.05, 1.02], // fajar redup, bingung
  hookB:   [[-0.45, 0.42, 0.40], [1.0, 0.76, 0.48], [0.10, 0.17, 0.30], [0.68, 0.52, 0.36], 0.32, 0.0080, 2.7, 1.04, 1.05],
  paham:   [[-0.35, 0.62, 0.55], [1.0, 0.88, 0.62], [0.14, 0.34, 0.48], [0.78, 0.80, 0.62], 0.35, 0.0060, 3.3, 1.04, 1.10], // pagi cerah teal
  feynman: [[-0.30, 0.55, 0.60], [1.0, 0.80, 0.50], [0.16, 0.28, 0.40], [0.92, 0.68, 0.42], 0.40, 0.0065, 3.1, 1.02, 1.12], // amber hangat kolaboratif
  fokus:   [[ 0.25, 0.60, 0.55], [0.92, 0.94, 1.05], [0.09, 0.20, 0.36], [0.58, 0.68, 0.72], 0.30, 0.0070, 2.9, 1.00, 1.04], // biru fokus
  istirahat:[[ -0.50, 0.42, 0.50], [1.0, 0.78, 0.48], [0.12, 0.24, 0.38], [0.90, 0.64, 0.40], 0.36, 0.0068, 3.0, 1.03, 1.10], // hangat jeda
  recall:  [[-0.40, 0.45, 0.30], [0.85, 0.72, 1.05], [0.06, 0.08, 0.22], [0.42, 0.36, 0.52], 0.28, 0.0085, 2.5, 1.00, 1.08], // indigo ungu otak
  spacedA: [[-0.45, 0.48, 0.50], [1.0, 0.80, 0.52], [0.11, 0.24, 0.40], [0.80, 0.62, 0.42], 0.34, 0.0072, 2.9, 1.01, 1.08],
  spacedB: [[-0.30, 0.60, 0.55], [1.0, 0.88, 0.60], [0.15, 0.32, 0.46], [0.92, 0.74, 0.50], 0.36, 0.0062, 3.2, 1.03, 1.12],
  closing: [[-0.25, 0.50, 0.62], [1.0, 0.82, 0.50], [0.15, 0.30, 0.48], [1.00, 0.76, 0.48], 0.38, 0.0056, 3.4, 1.05, 1.14], // golden hour
};
const MK = [[0, 'hookA'], [10, 'hookB'], [16, 'paham'], [35, 'feynman'], [55, 'fokus'], [67.5, 'istirahat'],
            [75, 'recall'], [95, 'spacedA'], [106, 'spacedB'], [115, 'closing']];
function mood(v) {
  let a = MK[0], b = MK[0];
  for (const k of MK) { if (k[0] <= v) a = b = k; else { b = k; break; } }
  const f = a === b ? 0 : smooth(a[0], b[0], v), A = MOOD[a[1]], B = MOOD[b[1]];
  return A.map((x, i) => Array.isArray(x) ? x.map((c, j) => lerp(c, B[i][j], f)) : lerp(x, B[i], f));
}

/* ---------- daftar shot: [mulai, posA, posB, targetA, targetB, fovA, fovB, goyang] ---------- */
const P = { desk: PLACES.desk, book: PLACES.book, student: PLACES.student, friend: PLACES.friend,
            brain: PLACES.brain, concept: PLACES.concept, morph: PLACES.morph, clock: PLACES.clock,
            calendar: PLACES.calendar, center: PLACES.center };
const SHOTS = [
  // 01 HOOK 0-7: dolly-in ke mahasiswa membaca berulang (subjek besar)
  [0,   [-6.5, 5.2, 10.5], [-0.8, 3.7, 2.6], [0, 3.05, -3.0], [0, 3.2, -3.15], 46, 40, 0.10],
  // 01 HOOK 7-11: pan naik dari kepala ke otak melayang
  [7,   [-0.8, 3.7, 2.6], [-2, 8.2, 11.5], [0, 3.15, -3.1], [P.brain.x, 8.9, -7], 40, 48, 0.12],
  // 01 HOOK 11-15: zoom masuk ke otak (neuron memudar = lupa)
  [11,  [-2, 8.2, 11.5], [-1.2, 9.6, -1.6], [P.brain.x, 9.2, -7], [P.brain.x, 9.8, -7.3], 48, 56, 0.08],
  // 02 PAHAM 15-20: terjun ke halaman buku (transisi menyatu dengan buku)
  [15,  [2.2, 4.8, 6.5], [0.3, 3.4, 2.4], [P.book.x, 2.5, -0.8], [P.book.x, 2.45, -0.9], 44, 52, 0.06],
  // 02 PAHAM 20-27: tarik mundur naik, jaringan konsep terbuka
  [20,  [0.3, 3.4, 2.4], [6.5, 8.1, 7.2], [P.book.x, 2.45, -0.9], [P.concept.x, 7.1, -1.2], 52, 44, 0.10],
  // 02 PAHAM 27-35: orbit mengelilingi jaringan konsep
  [27,  [6.5, 8.1, 7.2], [-6.5, 7.6, 6.8], [P.concept.x, 7.1, -1.2], [P.concept.x, 7.1, -1.2], 44, 42, 0.12],
  // 03 FEYNMAN 35-44: busur dua mahasiswa (orbit tracking)
  [35,  [-4.5, 5.0, 11], [7, 5.4, 10], [2.5, 3.9, -2.7], [2.5, 4.1, -2.6], 50, 48, 0.12],
  // 03 FEYNMAN 44-55: push-in ke objek yang menyederhanakan diri (melewati atas jam)
  [44,  [7, 5.4, 10], [5.2, 5.4, 2.6], [2.5, 4.1, -2.6], [P.morph.x, 5.0, -2.8], 48, 38, 0.10],
  // 04 POMODORO 55-63: tracking ke jam, jarum time-lapse (speed ramping)
  [55,  [1.2, 4.6, 8.5], [-2.6, 3.2, 8.2], [P.clock.x, 2.2, 3.4], [P.clock.x, 2.2, 3.4], 44, 40, 0.08],
  // 04 POMODORO 63-75: pan ke mahasiswa meregang saat istirahat
  [63,  [-2.6, 3.2, 8.2], [-1.4, 4.7, 5.8], [-3.2, 2.6, 1.5], [0, 3.3, -3.0], 40, 46, 0.14],
  // 05 RECALL 75-83: push-in mahasiswa menutup buku & berpikir
  [75,  [-1.4, 4.7, 5.8], [1.6, 3.9, 2.8], [0, 3.0, -3.1], [0, 3.1, -3.2], 46, 40, 0.08],
  // 05 RECALL 83-89: naik dari mahasiswa menuju otak
  [83,  [1.6, 3.9, 2.8], [-3.5, 8.5, 4.5], [0, 3.1, -3.2], [-1, 6.0, -5.5], 40, 46, 0.10],
  // 05 RECALL 89-95: orbit depan hemisfer otak yang menyala
  [89,  [-3.5, 8.5, 4.5], [-7.5, 10.8, 1.0], [-1, 6.0, -5.5], [P.brain.x, 9.4, -7.2], 46, 48, 0.08],
  // 06 SPACED 95-105: tracking menyusuri kalender, halaman terlepas
  [95,  [-3, 7.0, 7], [9.5, 7.2, 2.5], [P.book.x, 2.8, -0.9], [P.calendar.x, 4.6, -8.8], 46, 43, 0.12],
  // 06 SPACED 105-115: tarik mundur orbit lebar (hari menyala berkala)
  [105, [9.5, 7.2, 2.5], [-10, 12, 14], [P.calendar.x, 4.6, -8.8], [P.center.x, 4.4, -1], 43, 48, 0.10],
  // 07 CLOSING 115-122: mengikuti mahasiswa berdiri, berjalan memutar meja, menerapkan ilmu
  [115, [-10, 12, 14], [4.5, 5.0, 12], [P.center.x, 4.4, -1], [-1.2, 3.0, 3.4], 48, 42, 0.10],
  // 07 CLOSING 122-130: crane naik final — seluruh dunia menyala keemasan
  [122, [4.5, 5.0, 12], [0, 17, 31], [-1.2, 3.0, 3.4], [P.center.x, 3.2, -0.5], 42, 56, 0.05],
];
const shotIndex = v => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (v >= SHOTS[i][0]) k = i; return k; };
const nz = (t, s) => Math.sin(t * 1.3 + s) * 0.6 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 6.1 + s * 5.1) * 0.1;

/* ---------- pasca-proses (pola Lapindo: DOF + bloom + ACES + grain, tanpa overlay teks) ---------- */
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadScene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quadScene.add(quad); quad.frustumCulled = false;
const rt = (w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...opts });
const main = rt(RW, RH, { samples: +(Q.get('msaa') ?? 4) });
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
const ovTex = new THREE.CanvasTexture(overlay.canvas); ovTex.minFilter = ovTex.magFilter = THREE.LinearFilter; ovTex.generateMipmaps = false;
const FU = { tex: { value: main.texture }, depth: { value: main.depthTexture }, b1: { value: mips[1].a.texture }, b2: { value: mips[2].a.texture }, b3: { value: mips[3].a.texture }, b4: { value: mips[4].a.texture }, soft: { value: mips[0].a.texture },
  ov: { value: ovTex }, t: { value: 0 }, expo: { value: 1 }, sat: { value: 1 }, fade: { value: 1 }, focus: { value: 30 }, dof: { value: 1 }, near: { value: 0.3 }, far: { value: 1200 } };
const final = pass(/* glsl */`
  uniform sampler2D tex,depth,b1,b2,b3,b4,soft,ov; uniform float t,expo,sat,fade,focus,dof,near,far; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float lin(float d){ return near*far/(far-d*(far-near)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec2 q=vUv-.5; float r2=dot(q,q);
    float d=lin(texture2D(depth,vUv).x);
    float coc=clamp(abs(d-focus)/(focus*1.9+5.)-.12,0.,1.)*dof;
    coc=max(coc, smoothstep(.34,.5,abs(q.y))*.4*dof);
    vec2 ca=q*r2*.006;
    vec3 sharp=vec3(texture2D(tex,vUv-ca).r, texture2D(tex,vUv).g, texture2D(tex,vUv+ca).b);
    vec3 c=mix(sharp, texture2D(soft,vUv).rgb, smoothstep(0.,.7,coc));
    vec3 bloom=texture2D(b1,vUv).rgb*.34+texture2D(b2,vUv).rgb*.3+texture2D(b3,vUv).rgb*.26+texture2D(b4,vUv).rgb*.24;
    c+=bloom*.38;
    c=aces(c*expo*.92);
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,sat);
    c*=mix(vec3(.93,1.0,1.08), vec3(1.07,1.0,.92), smoothstep(.05,.65,l));
    c=pow(max(c,0.),vec3(1./2.2));
    c=mix(c, c*c*(3.-2.*c), .22);
    c*=1.-smoothstep(.12,.62,r2*vec2(1.).x+q.x*q.x*.6)*.5;
    c+=(h(vUv*vec2(1080.,1920.)+fract(t*7.13))-.5)*.032*(1.-l*.6);
    c*=fade;
    vec4 o=texture2D(ov,vUv);
    c=mix(c,o.rgb,o.a);
    gl_FragColor=vec4(c,1.);
  }`, FU);

function blit(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); }
function post() {
  let src = main.texture, sw = RW, sh = RH;
  mips.forEach((m, i) => {
    down.uniforms.tex.value = src; down.uniforms.px.value.set(0.7 / sw, 0.7 / sh); down.uniforms.thr.value = i === 1 ? 1.15 : 0; blit(down, m.a);
    blur.uniforms.tex.value = m.a.texture; blur.uniforms.dir.value.set((i ? 1 : 0.8) / m.a.width, 0); blit(blur, m.b);
    blur.uniforms.tex.value = m.b.texture; blur.uniforms.dir.value.set(0, (i ? 1 : 0.8) / m.a.height); blit(blur, m.a);
    src = m.a.texture; sw = m.a.width; sh = m.a.height;
  });
  blit(final, null);
}

/* ---------- satu frame, sepenuhnya deterministik ---------- */
const tg = V();
function renderAt(t) {
  t = clamp(t, 0, DURATION);
  const si = shotIndex(t), s = SHOTS[si], end = si + 1 < SHOTS.length ? SHOTS[si + 1][0] : DURATION;
  const [start, pa, pb, ta, tb, fa, fb, shake] = s;
  const uRaw = clamp((t - start) / (end - start));
  const u = lerp(uRaw, ease(uRaw), 0.55); // speed-ramping kamera: halus di awal/akhir shot

  U.uT.value = t;
  camera.position.set(lerp(pa[0], pb[0], u), lerp(pa[1], pb[1], u), lerp(pa[2], pb[2], u));
  tg.set(lerp(ta[0], tb[0], u), lerp(ta[1], tb[1], u), lerp(ta[2], tb[2], u));
  const amp = shake * 0.10;
  camera.position.x += nz(t, 1) * amp; camera.position.y += nz(t, 4) * amp * 0.6;
  tg.x += nz(t, 7) * amp * 0.6; tg.y += nz(t, 9) * amp * 0.4;
  camera.fov = lerp(fa, fb, u); camera.updateProjectionMatrix(); camera.lookAt(tg); camera.updateMatrixWorld();
  sky.position.copy(camera.position);

  const [sd, sc, zen, hor, cloud, fog, sint, expo, sat] = mood(t);
  U.uSunDir.value.set(...sd).normalize(); U.uSunCol.value.setRGB(...sc); U.uZenith.value.setRGB(...zen); U.uHorizon.value.setRGB(...hor); U.uCloud.value = cloud;
  const high = camera.position.y > 26 ? 0.55 : 1;
  U.uFog.value = fog * high; scene.fog.density = fog * high; scene.fog.color.setRGB(...hor);
  sun.color.setRGB(...sc); sun.intensity = sint;
  hemi.intensity = 1.3; hemi.color.setRGB(lerp(zen[0], 1, .45), lerp(zen[1], 1, .45), lerp(zen[2], 1, .45));
  rim.intensity = 0.55 + 0.5 * smooth(75, 85, t) * (1 - smooth(110, 118, t));
  const focusPt = tg.clone();
  sun.target.position.copy(focusPt); sun.position.copy(focusPt).addScaledVector(V(sd[0], Math.max(sd[1], 0.2), sd[2]).normalize(), 120);
  const c = sun.shadow.camera; c.left = c.bottom = -26; c.right = c.top = 26; c.near = 20; c.far = 300; c.updateProjectionMatrix();

  world.update(t);

  FU.t.value = t; FU.expo.value = expo; FU.sat.value = sat;
  let fade = smooth(0, 1.0, t);
  for (const cutAt of CUTS) fade *= lerp(0.10, 1, smooth(0, 0.28, Math.abs(t - cutAt)));
  fade *= 1 - smooth(DURATION - 0.9, DURATION, t) * 0.8;
  FU.fade.value = fade;
  FU.focus.value = camera.position.distanceTo(tg);
  FU.dof.value = camera.position.y > 26 ? 0.18 : 0.55;

  overlay.draw(t, {}); ovTex.needsUpdate = false;
  renderer.setRenderTarget(main); renderer.render(scene, camera);
  post();
}

/* ---------- pemutar & ekspor MP4 bisu (tanpa audio sama sekali) ---------- */
const $ = id => document.getElementById(id);
let playing = false, T = 0, last = 0, busy = false;
window.DURATION = DURATION;
window.renderAt = renderAt;
window.ready = Promise.resolve(renderAt(+(Q.get('t') || 0)));

function setPlay(p) { playing = p; $('play').textContent = p ? 'Jeda' : 'Putar'; last = performance.now(); }
function loop(now) {
  requestAnimationFrame(loop);
  if (!playing || busy) return;
  const dt = Math.min((now - last) / 1000, 0.5); last = now; T += dt;
  if (T >= DURATION) { T = DURATION; setPlay(false); }
  renderAt(T); $('seek').value = T; stamp();
}
const stamp = () => { $('time').textContent = `${T.toFixed(1)} / ${DURATION} dtk`; };

async function exportMP4() {
  if (busy) return;
  if (!('VideoEncoder' in window)) { $('status').textContent = 'Browser ini tidak mendukung ekspor. Pakai Chrome atau Edge terbaru di komputer.'; return; }
  setPlay(false); busy = true; $('export').disabled = true;
  try {
    const fps = 30, dur = Math.min(DURATION, +(Q.get('limit') || DURATION)), total = Math.round(dur * fps);
    let vcfg = null;
    for (const codec of ['avc1.640032', 'avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
      const c = { codec, width: RW, height: RH, bitrate: (+(Q.get('bitrate') ?? 16)) * 1e6, framerate: fps };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; break; }
    }
    let vName = 'avc';
    if (!vcfg) {
      const c = { codec: 'vp09.00.40.08', width: RW, height: RH, bitrate: (+(Q.get('bitrate') ?? 16)) * 1e6, framerate: fps };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; vName = 'vp9'; }
    }
    if (!vcfg) throw new Error('Encoder video tidak tersedia di browser ini.');
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: vName, width: RW, height: RH, frameRate: fps }, fastStart: 'in-memory' });
    let err = null;
    const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; } }); ve.configure(vcfg);
    for (let i = 0; i < total; i++) {
      if (err) throw err;
      renderAt(i / fps);
      const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      ve.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      while (ve.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
      if (i % 10 === 0) { $('status').textContent = `Merender frame ${i} / ${total} (${(i / total * 100).toFixed(0)}%) — biarkan tab ini terbuka.`; await new Promise(r => setTimeout(r, 0)); }
    }
    await ve.flush(); if (err) throw err; muxer.finalize();
    const url = URL.createObjectURL(new Blob([muxer.target.buffer], { type: 'video/mp4' }));
    const fname = '5-Cara-Belajar-Efektif-Visual-1080x1920.mp4';
    const a = Object.assign(document.createElement('a'), { href: url, download: fname });
    document.body.appendChild(a); a.click(); a.remove();
    // Bila browser/pratinjau memblokir unduhan otomatis, video tetap tampil di bawah:
    // putar lalu simpan lewat menu video, atau klik tombol Unduh MP4 secara manual.
    const box = $('result');
    if (box) {
      box.style.display = 'flex';
      const v = $('outv'); v.src = url; v.load();
      const a2 = $('outa'); a2.href = url; a2.setAttribute('download', fname);
    }
    $('status').textContent = `Selesai: MP4 ${RW}×${RH}, 30 fps, tanpa suara — silakan tambahkan narasi manual Anda.`;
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
}
