import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { U, V, clamp, lerp, smooth, ease } from './shared.js';
import { buildWorld } from './world.js';
import { makeSpread, makeShaft, makeDust } from './fx.js';
import { makeOverlay, W, H } from './overlay.js';
import { DURATION, BEAT } from './script.js';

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
scene.fog = new THREE.FogExp2(0x0a0f1c, 0.055);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.3;
const camera = new THREE.PerspectiveCamera(44, W / H, 0.02, 30);

const world = buildWorld(scene);
scene.add(makeSpread(), makeShaft(), makeDust());

/* ---------- kurva keadaan (detik video) ---------- */
const curve = keys => v => {
  if (v <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (v <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return lerp(x, y, (v - a) / (b - a)); }
  return keys[keys.length - 1][1];
};

/* suasana: fogCol, fogDen, exposure, saturation, hemiCol */
const MOOD = {
  malam: [[0.03, 0.045, 0.09], 0.05, 1.02, 1.08, [0.20, 0.27, 0.44]],
  tumbuh: [[0.05, 0.07, 0.12], 0.045, 1.12, 1.12, [0.26, 0.33, 0.48]],
  waspada: [[0.10, 0.035, 0.035], 0.05, 1.0, 1.06, [0.30, 0.09, 0.09]],
  emas: [[0.09, 0.07, 0.05], 0.04, 1.18, 1.05, [0.40, 0.31, 0.21]],
};
const MK = [[0, 'malam'], [10, 'malam'], [16, 'tumbuh'], [50, 'tumbuh'], [55, 'waspada'], [59, 'waspada'], [63, 'emas'], [70, 'emas']];
function mood(v) {
  let a = MK[0], b = MK[0];
  for (const k of MK) { if (k[0] <= v) a = b = k; else { b = k; break; } }
  const f = a === b ? 0 : smooth(a[0], b[0], v), A = MOOD[a[1]], B = MOOD[b[1]];
  return A.map((x, i) => Array.isArray(x) ? x.map((c, j) => lerp(c, B[i][j], f)) : lerp(x, B[i], f));
}

/* ---------- daftar shot: [mulai, posA, posB, targetA, targetB, fovA, fovB, goyang] ---------- */
const SHOTS = [
  [0, [0.30, 0.34, 0.62], [0.10, 0.16, 0.30], [0, 0.03, 0], [0, 0.02, -0.01], 42, 38, 0.15],
  [7, [0.02, 0.36, 0.86], [-0.05, 0.32, 0.78], [0, 0.05, -0.05], [0, 0.05, -0.05], 40, 38, 0.12],
  [14, [-0.34, 0.42, 0.98], [-0.40, 0.36, 0.82], [-0.10, 0.05, -0.06], [-0.10, 0.05, -0.06], 42, 42, 0.12],
  [21.5, [0.06, 0.44, 0.78], [-0.04, 0.40, 0.68], [-0.16, 0.06, -0.05], [-0.16, 0.06, -0.05], 40, 40, 0.12],
  [29, [0.30, 0.42, 0.95], [0.36, 0.36, 0.86], [0.15, 0.05, 0.00], [0.17, 0.05, 0.01], 38, 36, 0.12],
  [39.6, [0.64, 0.12, 0.34], [0.56, 0.10, 0.28], [0.30, 0.055, 0.04], [0.315, 0.06, 0.045], 40, 36, 0.10],
  [44, [0.02, 0.30, 0.92], [-0.04, 0.27, 0.84], [-0.17, 0.06, 0.17], [-0.19, 0.06, 0.19], 38, 38, 0.12],
  [53, [0.66, 0.26, 0.58], [0.52, 0.18, 0.40], [0.28, 0.06, 0.05], [0.30, 0.06, 0.05], 36, 36, 0.12],
  [56, [0.52, 0.18, 0.40], [0.40, 0.12, 0.28], [0.30, 0.06, 0.05], [0.319, 0.07, 0.044], 36, 32, 0.15],
  [61, [0.60, 0.32, 0.60], [0.68, 1.00, 1.30], [0.26, 0.07, 0.04], [0.02, 0.05, 0.01], 34, 42, 0.08],
];
const shotIndex = v => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (v >= SHOTS[i][0]) k = i; return k; };
const nz = (t, s) => Math.sin(t * 1.3 + s) * 0.6 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 6.1 + s * 5.1) * 0.1;

/* ---------- pasca-proses ---------- */
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadScene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quadScene.add(quad); quad.frustumCulled = false;
const rt = (w, h, opts = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...opts });
const main = rt(RW, RH, { samples: +(Q.get('msaa') ?? 4) });
main.depthTexture = new THREE.DepthTexture(RW, RH);
const mips = [2, 4, 8, 16, 32].map(d => ({ a: rt(RW / d | 0, RH / d | 0, { depthBuffer: false }), b: rt(RW / d | 0, RH / d | 0, { depthBuffer: false }) }));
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
  ov: { value: ovTex }, t: { value: 0 }, expo: { value: 1 }, sat: { value: 1 }, fade: { value: 1 }, focus: { value: 1 }, dof: { value: 0.55 }, near: { value: 0.02 }, far: { value: 30 } };
const final = pass(/* glsl */`
  uniform sampler2D tex,depth,b1,b2,b3,b4,soft,ov; uniform float t,expo,sat,fade,focus,dof,near,far; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float lin(float d){ return near*far/(far-d*(far-near)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec2 q=vUv-.5; float r2=dot(q,q);
    float d=lin(texture2D(depth,vUv).x);
    float coc=clamp(abs(d-focus)/(focus*1.9+0.05)-.12,0.,1.)*dof;
    coc=max(coc, smoothstep(.34,.5,abs(q.y))*.45*dof);
    vec2 ca=q*r2*.006;
    vec3 sharp=vec3(texture2D(tex,vUv-ca).r, texture2D(tex,vUv).g, texture2D(tex,vUv+ca).b);
    vec3 c=mix(sharp, texture2D(soft,vUv).rgb, smoothstep(0.,.7,coc));
    vec3 bloom=texture2D(b1,vUv).rgb*.34+texture2D(b2,vUv).rgb*.3+texture2D(b3,vUv).rgb*.26+texture2D(b4,vUv).rgb*.24;
    c+=bloom*.42;
    c=aces(c*expo*.88);
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,sat);
    c*=mix(vec3(.93,1.0,1.08), vec3(1.07,1.0,.92), smoothstep(.05,.65,l));
    c=pow(max(c,0.),vec3(1./2.2));
    c=mix(c, c*c*(3.-2.*c), .22);
    c*=1.-smoothstep(.12,.62,r2*vec2(1.).x+q.x*q.x*.6)*.55;
    c+=(h(vUv*vec2(1080.,1920.)+fract(t*7.13))-.5)*.035*(1.-l*.6);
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
const tmp = V(), tg = V();
const project = (x, y, z) => { tmp.set(x, y, z).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; };
function renderAt(t) {
  t = clamp(t, 0, DURATION);
  const si = shotIndex(t), s = SHOTS[si], end = si + 1 < SHOTS.length ? SHOTS[si + 1][0] : DURATION;
  const [start, pa, pb, ta, tb, fa, fb, shake] = s;
  const uRaw = clamp((t - start) / (end - start)), u = lerp(uRaw, ease(uRaw), 0.6);

  U.uT.value = t;
  U.uScreen.value = smooth(BEAT.screenOn, BEAT.screenOn + 1.3, t);
  U.uLamp.value = smooth(BEAT.lampOn, BEAT.lampOn + 1.3, t);
  U.uSpread.value = smooth(BEAT.spread, 17, t) * 0.95;
  const warmBase = smooth(BEAT.cityStart, 20, t) * 0.45 + smooth(BEAT.shops, 36, t) * 0.35 + smooth(BEAT.calm, 66, t) * 0.65;
  const dip = smooth(BEAT.danger, BEAT.danger + 2.1, t) * (1 - smooth(60.5, 62.5, t)) * 0.7;
  U.uWarm.value = warmBase * (1 - dip * 0.75);
  U.uDanger.value = smooth(BEAT.danger, BEAT.danger + 2.1, t) * (1 - smooth(60.5, 62.5, t));

  camera.position.set(lerp(pa[0], pb[0], u), lerp(pa[1], pb[1], u), lerp(pa[2], pb[2], u));
  tg.set(lerp(ta[0], tb[0], u), lerp(ta[1], tb[1], u), lerp(ta[2], tb[2], u));
  const amp = shake * 0.004;
  camera.position.x += nz(t, 1) * amp; camera.position.y += nz(t, 4) * amp * 0.6; tg.x += nz(t, 7) * amp * 0.6; tg.y += nz(t, 9) * amp * 0.4;
  camera.fov = lerp(fa, fb, u); camera.updateProjectionMatrix(); camera.lookAt(tg); camera.updateMatrixWorld();

  const [fogCol, fogDen, expo, sat, hemiCol] = mood(t);
  scene.fog.color.setRGB(...fogCol); scene.fog.density = fogDen;
  world.hemi.color.setRGB(...hemiCol);

  world.update(t);

  FU.t.value = t; FU.expo.value = expo; FU.sat.value = sat;
  let fade = smooth(0, 1.0, t);
  for (const cutAt of [7, 14, 21.5, 29, 39.6, 44, 53, 61]) fade *= lerp(0.08, 1, smooth(0, 0.22, Math.abs(t - cutAt)));
  fade *= 1 - smooth(DURATION - 0.8, DURATION, t) * 0.85;
  FU.fade.value = fade;
  FU.focus.value = camera.position.distanceTo(tg);
  FU.dof.value = camera.position.y > 1.0 ? 0.3 : 0.55;

  overlay.draw(t, { project }); ovTex.needsUpdate = true;
  renderer.setRenderTarget(main); renderer.render(scene, camera);
  post();
}

/* ---------- pemutar & ekspor (tanpa audio) ---------- */
const $ = id => document.getElementById(id);
let playing = false, T = 0, last = 0, busy = false;
window.DURATION = DURATION;
window.renderAt = renderAt;
window.__dbg = { camera, scene, world, U, renderer };
window.ready = document.fonts.load('600 100px Fraunces').then(() => Promise.all([document.fonts.load('300 40px Fraunces'), document.fonts.load('500 30px Inter'), document.fonts.load('700 30px Inter'), document.fonts.ready])).then(() => { renderAt(+(Q.get('t') || 0)); return true; });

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
      const c = { codec, width: RW, height: RH, bitrate: 14e6, framerate: fps };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; break; }
    }
    let vName = 'avc';
    if (!vcfg) {
      const c = { codec: 'vp09.00.40.08', width: RW, height: RH, bitrate: 14e6, framerate: fps };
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
      if (i % 5 === 0) { $('status').textContent = `Merender frame ${i} / ${total} (${(i / total * 100).toFixed(0)}%) — biarkan tab ini terbuka.`; await new Promise(r => setTimeout(r, 0)); }
    }
    await ve.flush(); if (err) throw err; muxer.finalize();
    const url = URL.createObjectURL(new Blob([muxer.target.buffer], { type: 'video/mp4' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: '10 Juta Pertama dari HP 1080x1920.mp4' }); a.click();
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
}
