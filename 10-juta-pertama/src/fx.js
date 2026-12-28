import * as THREE from 'three';
import { V, NOISE, glowTexture } from './shared.js';

/* ================= BERKAS CAHAYA (light shaft) ================= */
export function makeBeam(apex, dir, length, radiusTop, radiusBottom, { color = 0xffd9a6, strength = 0.5, seed = 3 } = {}) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 40, 12, true);
  geo.translate(0, -length / 2, 0);   // ujung atas (apex) di origin
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {
      uT: { value: 0 }, uA: { value: strength }, uCol: { value: new THREE.Color(color) }, uSeed: { value: seed },
    },
    vertexShader: /* glsl */`
      uniform float uT; varying vec2 vUv; varying vec3 vWp; varying float vD;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position,1.);
        vWp = wp.xyz;
        vD = length(position.y);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uT, uA, uSeed; uniform vec3 uCol; varying vec2 vUv; varying vec3 vWp; varying float vD;
      ${NOISE}
      void main(){
        float edge = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float n = fbm(vec2(vUv.x*7.0 + uSeed, vUv.y*2.2 - uT*0.06));
        float n2 = fbm(vec2(vUv.x*19.0 - uSeed*2.0, vUv.y*5.0 + uT*0.03));
        float a = edge * along * (0.55 + 0.55*n) * (0.6 + 0.4*n2);
        a *= 0.055 * uA;
        gl_FragColor = vec4(uCol * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().normalize());
  mesh.quaternion.copy(q);
  mesh.position.copy(apex);
  mesh.frustumCulled = false;
  mesh.userData.u = mat.uniforms;
  return mesh;
}

/* ================= DEBU HALUS ================= */
export function makeDust({ count = 520, area = [-0.42, 0.16, 0.03, 0.55, -0.52, 0.16], depthBoost = 0 } = {}) {
  const rnd = (() => { let s = 12345; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const pos = new Float32Array(count * 3), seed = new Float32Array(count), size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = area[0] + rnd() * (area[1] - area[0]);
    pos[i * 3 + 1] = area[2] + rnd() * (area[3] - area[2]);
    pos[i * 3 + 2] = area[4] + rnd() * (area[5] - area[4]);
    seed[i] = rnd();
    size[i] = 0.6 + rnd() * 2.1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uT: { value: 0 }, uA: { value: 1 }, uCol: { value: new THREE.Color(0xffd6a2) },
      uPx: { value: 1920 }, uBoost: { value: depthBoost },
      uBeamA: { value: V(-0.295, 0.5, -0.34) }, uBeamB: { value: V(-0.02, 0.0, -0.03) },
    },
    vertexShader: /* glsl */`
      uniform float uT, uPx, uBoost; uniform vec3 uBeamA, uBeamB;
      attribute float aSeed; attribute float aSize;
      varying float vA;
      void main(){
        vec3 p = position;
        float s = aSeed * 6.2831;
        p.x += sin(uT*0.13 + s)*0.010 + sin(uT*0.31 + s*2.1)*0.004;
        p.y += sin(uT*0.09 + s*1.7)*0.012 + sin(uT*0.23 + s*3.1)*0.004;
        p.z += cos(uT*0.11 + s*1.3)*0.010;
        vec4 mv = viewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        float dist = -mv.z;
        gl_PointSize = aSize * (uPx * 0.0014) / max(dist, 0.02);
        /* kedekatan dengan berkas lampu */
        vec3 ab = uBeamB - uBeamA; vec3 ap = p - uBeamA;
        float h = clamp(dot(ap,ab)/dot(ab,ab), 0., 1.);
        float d = length(ap - ab*h);
        float inBeam = smoothstep(0.26, 0.02, d);
        vA = (0.18 + 0.82*inBeam) * smoothstep(0.02, 0.20, dist) * (1.0 - smoothstep(1.1, 1.8, dist)) * (1.0 + uBoost);
        vA *= 0.55 + 0.45*sin(uT*0.7 + s*4.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uA; varying float vA;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float r = length(q);
        if(r > 0.5) discard;
        float a = smoothstep(0.5, 0.0, r);
        a = pow(a, 2.2) * vA * uA * 0.9;
        gl_FragColor = vec4(uCol * a, a);
      }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.userData.u = mat.uniforms;
  return pts;
}

/* ================= REFLEKSI BIDANG DATAR ================= */
export function makeMirror(renderer, scene, camera, mul = 0.34) {
  const w = Math.max(160, Math.round(1080 * mul)), h = Math.max(280, Math.round(1920 * mul));
  const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
  const rtA = new THREE.WebGLRenderTarget(w, h, opts);
  const rtB = new THREE.WebGLRenderTarget(w, h, opts);
  const cam = new THREE.PerspectiveCamera();
  const texMat = new THREE.Matrix4();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; quadScene.add(quad);
  const blurMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tex, vUv).rgb * 0.2270;
        c += (texture2D(tex, vUv + dir*1.3846).rgb + texture2D(tex, vUv - dir*1.3846).rgb) * 0.3162;
        c += (texture2D(tex, vUv + dir*3.2308).rgb + texture2D(tex, vUv - dir*3.2308).rgb) * 0.0702;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });

  function update(cam0) {
    cam.copy(cam0);
    cam.position.set(cam0.position.x, -cam0.position.y, cam0.position.z);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam0.quaternion).add(cam0.position);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam0.quaternion);
    cam.up.set(up.x, -up.y, up.z);
    cam.lookAt(fwd.x, -fwd.y, fwd.z);
    cam.fov = cam0.fov; cam.aspect = cam0.aspect;
    cam.near = Math.max(0.004, cam0.near); cam.far = cam0.far;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    texMat.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }

  function render(hideList) {
    const vis = hideList.map(o => o.visible);
    hideList.forEach(o => { o.visible = false; });
    const prevRT = renderer.getRenderTarget();
    const prevAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rtA);
    renderer.clear();
    renderer.render(scene, cam);
    // blur H -> rtB, blur V -> rtA
    quad.material = blurMat;
    blurMat.uniforms.tex.value = rtA.texture; blurMat.uniforms.dir.value.set(1 / w, 0);
    renderer.setRenderTarget(rtB); renderer.render(quadScene, quadCam);
    blurMat.uniforms.tex.value = rtB.texture; blurMat.uniforms.dir.value.set(0, 1.35 / h);
    renderer.setRenderTarget(rtA); renderer.render(quadScene, quadCam);
    renderer.shadowMap.autoUpdate = prevAuto;
    renderer.setRenderTarget(prevRT);
    hideList.forEach((o, i) => { o.visible = vis[i]; });
  }

  return { texture: rtA.texture, matrix: texMat, update, render };
}

/* tempelkan refleksi ke material meja */
export function mirrorPatch(mat, mirror, { strength = 0.5, tint = [0.92, 0.84, 0.74] } = {}) {
  const u = {
    tRefl: { value: mirror.texture },
    uReflMat: { value: mirror.matrix },
    uReflStr: { value: strength },
    uReflTint: { value: new THREE.Color(...tint) },
  };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform mat4 uReflMat;
        varying vec4 vRefl; varying vec3 vWPos;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp0 = modelMatrix * vec4(transformed,1.0);
        vWPos = wp0.xyz;
        vRefl = uReflMat * wp0;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tRefl; uniform float uReflStr; uniform vec3 uReflTint;
        varying vec4 vRefl; varying vec3 vWPos;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec2 ruv = vRefl.xy / max(vRefl.w, 1e-4);
          vec3 refl = texture2D(tRefl, clamp(ruv, vec2(0.001), vec2(0.999))).rgb;
          vec3 Vv = normalize(cameraPosition - vWPos);
          float fres = pow(1.0 - clamp(Vv.y, 0.0, 1.0), 3.0);
          float s = uReflStr * (0.10 + 0.90 * fres) * (1.0 - roughnessFactor * 0.55);
          totalEmissiveRadiance += refl * uReflTint * s;
        }`);
  };
  mat.customProgramCacheKey = () => 'mirror-desk';
  return u;
}

/* pendar lembut untuk lampu (sprite) */
export function glowSprite(color = 0xffcf94, size = 0.3, opacity = 0.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}
