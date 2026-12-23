import * as THREE from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { U, V, clamp, lerp, smooth, ease } from './shared.js';
import { buildWorld } from './world.js';
import { makeSky, makeMotes, makeGlow } from './fx.js';
import { makeOverlay, W, H } from './overlay.js';
import { PHRASES, SEG, VO_OFFSET as O, DURATION } from './script.js';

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
scene.fog = new THREE.FogExp2(0x10131a, 0.005);
const camera = new THREE.PerspectiveCamera(45, W / H, 0.4, 2600);

const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x3a3226, 1.0); scene.add(hemi);
const rim = new THREE.DirectionalLight(0x66d0ff, 0.55); rim.position.set(5, 6, -7); scene.add(rim);

const sky = makeSky(); scene.add(sky);
const world = buildWorld(scene);
const glow = makeGlow(); scene.add(glow); world.glow = glow;
const motes = makeMotes(); scene.add(motes);

/* ---------- waktu kata kunci (untuk kejadian tepat di kata) ---------- */
const ALLW = PHRASES.flatMap(p => p.words);
const WT = pre => { const w = ALLW.find(x => x.w.startsWith(pre)); return w ? w.s : 0; };
const wTutup = WT('Tutup') || SEG.m1 + 1.1;
const wCampur = WT('Campur') || SEG.m3 + 1.2;
const wHasil = WT('Hasilnya') || SEG.m3 + 4.2;

/* ---------- kurva keadaan (detik video) ---------- */
const between = (a, b, t, fi = 0.5, fo = 0.45) => smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t));
function state(t) {
  const close = smooth(wTutup, wTutup + 0.7, t);
  const recall = between(SEG.m1, SEG.m2, t, 0.45, 0.5);
  const space = between(SEG.m2, SEG.m3, t, 0.5, 0.5);
  const inter = smooth(wCampur - 0.2, wHasil + 1.1, t) * (1 - smooth(SEG.m4 - 0.35, SEG.m4 + 0.25, t));
  const elab = between(SEG.m4, SEG.m5, t, 1.5, 0.5);
  const dual = between(SEG.m5, SEG.cta, t, 0.5, 0.45);
  const merge = smooth(SEG.m5 + 2.4, Math.min(SEG.cta - 0.3, 35.7), t);
  const cta = smooth(SEG.cta, SEG.cta + 0.9, t);
  let kick = 0;
  for (const k of [SEG.m1, SEG.m2, SEG.m3, SEG.m4, SEG.m5, SEG.cta])
    kick += 0.5 * (smooth(k, k + 0.12, t) - smooth(k + 0.18, k + 0.75, t));
  kick += 1.1 * (smooth(35.55, 35.75, t) - smooth(35.95, 36.5, t));
  return { close, recall, space, inter, elab, dual, merge, cta, kick };
}

/* suasana: sunDir, sunCol, zenith, horizon, cloud, fog, sunInt, exposure, saturation */
const MOOD = {
  hook:   [[-0.55, 0.45, 0.45], [1.0, 0.75, 0.55], [0.030, 0.055, 0.085], [0.085, 0.11, 0.14], 0.35, 0.006, 2.2, 1.00, 1.05],
  netral: [[-0.50, 0.50, 0.50], [1.0, 0.82, 0.62], [0.045, 0.070, 0.100], [0.130, 0.15, 0.17], 0.30, 0.005, 2.6, 1.02, 1.05],
  waktu:  [[-0.35, 0.55, 0.60], [0.75, 0.85, 1.0], [0.040, 0.070, 0.130], [0.100, 0.14, 0.20], 0.30, 0.005, 2.4, 1.00, 1.00],
  campur: [[-0.50, 0.50, 0.40], [1.0, 0.80, 0.70], [0.060, 0.060, 0.110], [0.150, 0.13, 0.18], 0.35, 0.005, 2.6, 1.03, 1.12],
  hangat: [[-0.60, 0.40, 0.50], [1.0, 0.74, 0.45], [0.050, 0.050, 0.070], [0.160, 0.12, 0.10], 0.30, 0.005, 2.8, 1.05, 1.10],
  hijau:  [[-0.45, 0.50, 0.55], [0.80, 0.95, 0.8], [0.040, 0.075, 0.075], [0.110, 0.16, 0.15], 0.30, 0.005, 2.5, 1.02, 1.08],
  cta:    [[-0.50, 0.42, 0.55], [1.0, 0.78, 0.50], [0.050, 0.060, 0.090], [0.170, 0.14, 0.12], 0.35, 0.004, 3.0, 1.08, 1.15],
};
const MK = [[0, 'hook'], [SEG.m1, 'netral'], [SEG.m2, 'waktu'], [SEG.m3, 'campur'], [SEG.m4, 'hangat'], [SEG.m5, 'hijau'], [SEG.cta, 'cta']];
function mood(t) {
  let a = MK[0], b = MK[0];
  for (const k of MK) { if (k[0] <= t) a = b = k; else { b = k; break; } }
  const f = a === b ? 0 : smooth(a[0], b[0], t), A = MOOD[a[1]], B = MOOD[b[1]];
  return A.map((x, i) => Array.isArray(x) ? x.map((c, j) => lerp(c, B[i][j], f)) : lerp(x, B[i], f));
}

/* ---------- daftar shot: [mulai, posA, posB, targetA, targetB, fovA, fovB, goyang] ---------- */
const SHOTS = [
  [-0.5, [3.8, 3.3, 6.6], [2.6, 2.9, 5.6], [0, 2.3, 0], [0, 2.35, 0], 46, 43, 0.10],
  [SEG.m1, [-3.2, 2.4, 6.8], [-4.2, 3.2, 5.8], [0, 2.3, 0], [0, 2.35, 0], 45, 43, 0.22],
  [SEG.m2, [4.6, 3.2, 6.4], [3.6, 3.5, 5.2], [-0.35, 2.6, -0.8], [-0.25, 2.7, -1.0], 47, 45, 0.18],
  [SEG.m3, [0.3, 1.9, 7.2], [-1.2, 3.0, 6.0], [0, 2.3, 0], [0, 2.4, 0], 45, 43, 0.20],
  [SEG.m4, [3.8, 3.7, 5.8], [3.1, 3.3, 5.0], [0, 2.35, 0], [0, 2.35, 0], 44, 42, 0.16],
  [SEG.m5, [1.4, 4.4, 6.6], [-1.0, 3.8, 7.8], [0, 2.25, 0], [0, 2.3, 0], 45, 48, 0.14],
  [SEG.cta, [0, 3.0, 8.6], [0, 4.0, 11.2], [0, 2.3, 0], [0, 2.4, 0], 47, 50, 0.10],
];
const shotIndex = t => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i][0]) k = i; return k; };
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
  ov: { value: ovTex }, t: { value: 0 }, expo: { value: 1 }, sat: { value: 1 }, fade: { value: 1 }, focus: { value: 30 }, dof: { value: 1 }, near: { value: 0.4 }, far: { value: 2600 } };
const final = pass(/* glsl */`
  uniform sampler2D tex,depth,b1,b2,b3,b4,soft,ov; uniform float t,expo,sat,fade,focus,dof,near,far; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  float lin(float d){ return near*far/(far-d*(far-near)); }
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    vec2 q=vUv-.5; float r2=dot(q,q);
    float d=lin(texture2D(depth,vUv).x);
    float coc=clamp(abs(d-focus)/(focus*1.9+5.)-.12,0.,1.)*dof;
    coc=max(coc, smoothstep(.34,.5,abs(q.y))*.45*dof);
    vec2 ca=q*r2*.006;
    vec3 sharp=vec3(texture2D(tex,vUv-ca).r, texture2D(tex,vUv).g, texture2D(tex,vUv+ca).b);
    vec3 c=mix(sharp, texture2D(soft,vUv).rgb, smoothstep(0.,.7,coc));
    vec3 bloom=texture2D(b1,vUv).rgb*.34+texture2D(b2,vUv).rgb*.3+texture2D(b3,vUv).rgb*.26+texture2D(b4,vUv).rgb*.24;
    c+=bloom*.55;
    c=aces(c*expo*.92);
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
function renderAt(t) {
  t = clamp(t, 0, DURATION);
  const si = shotIndex(t), s = SHOTS[si], end = si + 1 < SHOTS.length ? SHOTS[si + 1][0] : DURATION;
  const [start, pa, pb, ta, tb, fa, fb, shake] = s;
  const uRaw = clamp((t - start) / (end - start)), u = lerp(uRaw, ease(uRaw), 0.6);

  U.uT.value = t;
  camera.position.set(lerp(pa[0], pb[0], u), lerp(pa[1], pb[1], u), lerp(pa[2], pb[2], u));
  tg.set(lerp(ta[0], tb[0], u), lerp(ta[1], tb[1], u), lerp(ta[2], tb[2], u));
  const amp = shake * 0.12;
  camera.position.x += nz(t, 1) * amp; camera.position.y += nz(t, 4) * amp * 0.6; tg.x += nz(t, 7) * amp * 0.6; tg.y += nz(t, 9) * amp * 0.4;
  camera.fov = lerp(fa, fb, u); camera.updateProjectionMatrix(); camera.lookAt(tg); camera.updateMatrixWorld();
  sky.position.copy(camera.position);

  const [sd, sc, zen, hor, cloud, fog, sint, expo, sat] = mood(t);
  U.uSunDir.value.set(...sd).normalize(); U.uSunCol.value.setRGB(...sc); U.uZenith.value.setRGB(...zen); U.uHorizon.value.setRGB(...hor); U.uCloud.value = cloud;
  U.uFog.value = fog; scene.fog.density = fog; scene.fog.color.setRGB(...hor);
  sun.color.setRGB(...sc); sun.intensity = sint; hemi.intensity = 1.0;
  hemi.color.setRGB(lerp(zen[0], 1, .45), lerp(zen[1], 1, .45), lerp(zen[2], 1, .45));
  const focusPt = tg.clone();
  sun.target.position.copy(focusPt); sun.position.copy(focusPt).addScaledVector(V(sd[0], Math.max(sd[1], 0.2), sd[2]).normalize(), 30);
  const c = sun.shadow.camera; c.left = c.bottom = -14; c.right = c.top = 14; c.near = 5; c.far = 90; c.updateProjectionMatrix();

  world.update(t, state(t));

  // warna & transisi
  FU.t.value = t; FU.expo.value = expo; FU.sat.value = sat;
  let fade = smooth(0, 0.9, t);
  for (const cutAt of [SEG.m1, SEG.m2, SEG.m3, SEG.m4, SEG.m5, SEG.cta]) fade *= lerp(0.1, 1, smooth(0, 0.24, Math.abs(t - cutAt)));
  fade *= 1 - smooth(DURATION - 0.7, DURATION, t) * 0.9;
  FU.fade.value = fade;
  FU.focus.value = camera.position.distanceTo(tg);
  FU.dof.value = 0.8;

  overlay.draw(t); ovTex.needsUpdate = true;
  renderer.setRenderTarget(main); renderer.render(scene, camera);
  post();
}

/* ---------- pemutar, narasi, ekspor ---------- */
const $ = id => document.getElementById(id);
let playing = false, T = 0, last = 0, voBuf = null, voEl = null, busy = false;
window.DURATION = DURATION;
window.renderAt = renderAt;
window.ready = document.fonts.load('600 100px Fraunces').then(() => Promise.all([document.fonts.load('300 40px Fraunces'), document.fonts.load('500 30px Inter'), document.fonts.load('700 30px Inter'), document.fonts.ready])).then(() => { renderAt(+(Q.get('t') || 0)); return true; });

function setPlay(p) {
  playing = p; $('play').textContent = p ? 'Jeda' : 'Putar';
  if (voEl) { if (p && T >= O && T < O + voEl.duration) { voEl.currentTime = T - O; voEl.play(); } else voEl.pause(); }
  last = performance.now();
}
function loop(now) {
  requestAnimationFrame(loop);
  if (!playing || busy) return;
  const dt = Math.min((now - last) / 1000, 0.5); last = now; T += dt;
  if (voEl) {
    const v = T - O;
    if (v >= 0 && v < voEl.duration) { if (voEl.paused) { voEl.currentTime = v; voEl.play(); } else if (!voEl.seeking) T = O + voEl.currentTime; }
  }
  if (T >= DURATION) { T = DURATION; setPlay(false); }
  renderAt(T); $('seek').value = T; stamp();
}
const stamp = () => { $('time').textContent = `${T.toFixed(1)} / ${DURATION} dtk`; };

async function loadVO(file) {
  const bytes = await file.arrayBuffer();
  const ac = new AudioContext(); voBuf = await ac.decodeAudioData(bytes.slice(0)); ac.close();
  voEl = new Audio(URL.createObjectURL(file)); voEl.preload = 'auto';
  const off = Math.abs(voBuf.duration - (DURATION - O));
  $('status').textContent = `Narasi dimuat: ${voBuf.duration.toFixed(1)} dtk` + (off > 1.5 ? ' — durasinya beda dari naskah, timing bisa meleset.' : '. Timing cocok.');
}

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
    let acfg = null, aName = 'aac';
    if (voBuf && 'AudioEncoder' in window) for (const [codec, name] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
      const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 };
      if ((await AudioEncoder.isConfigSupported(c)).supported) { acfg = c; aName = name; break; }
    }
    const withAudio = !!acfg;
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: vName, width: RW, height: RH, frameRate: fps }, ...(withAudio ? { audio: { codec: aName, sampleRate: 48000, numberOfChannels: 2 } } : {}), fastStart: 'in-memory' });
    let err = null;
    const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; } }); ve.configure(vcfg);
    if (withAudio) {
      const off = new OfflineAudioContext(2, Math.ceil(dur * 48000), 48000), src = off.createBufferSource(); src.buffer = voBuf; src.connect(off.destination); src.start(O);
      const mix = await off.startRendering();
      const ae = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => { err = e; } }); ae.configure(acfg);
      for (let i = 0; i < mix.length; i += 4800) {
        const n = Math.min(4800, mix.length - i), data = new Float32Array(n * 2);
        data.set(mix.getChannelData(0).subarray(i, i + n), 0); data.set(mix.getChannelData(1).subarray(i, i + n), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data }); ae.encode(ad); ad.close();
      }
      await ae.flush();
    }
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
    const a = Object.assign(document.createElement('a'), { href: url, download: '5 Cara Belajar 1080x1920.mp4' }); a.click();
    $('status').textContent = `Selesai: MP4 ${RW}×${RH}, 30 fps` + (withAudio ? ', dengan narasi.' : ', tanpa suara.');
  } catch (e) { $('status').textContent = 'Ekspor gagal: ' + e.message; }
  busy = false; $('export').disabled = false;
}

if (RENDER) document.body.classList.add('render');
else {
  $('play').onclick = () => { if (T >= DURATION - 0.05) T = 0; setPlay(!playing); };
  $('seek').max = DURATION;
  $('seek').oninput = e => { if (busy) return; T = +e.target.value; setPlay(false); renderAt(T); stamp(); };
  $('vo').onchange = e => e.target.files[0] && loadVO(e.target.files[0]).catch(() => { $('status').textContent = 'File audio tidak bisa dibaca.'; });
  $('export').onclick = exportMP4;
  stamp(); requestAnimationFrame(loop);
  if (window.VO_B64) loadVO(new File([Uint8Array.from(atob(window.VO_B64), c => c.charCodeAt(0))], 'narasi.mp3', { type: 'audio/mpeg' }))
    .catch(() => { $('status').textContent = 'Narasi tertanam tidak bisa dibaca. Pakai tombol Ganti narasi.'; });
}
