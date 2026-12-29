import * as THREE from 'three';
import { U, NOISE, SKYFN, rng, V } from './shared.js';

const shared = () => ({ uT: U.uT, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uZenith: U.uZenith, uHorizon: U.uHorizon, uCloud: U.uCloud, uFog: U.uFog });

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: shared(),
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uT; ${NOISE} ${SKYFN} varying vec3 vD; void main(){ gl_FragColor=vec4(skyColor(normalize(vD),1.),1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), m);
  s.renderOrder = -10; s.frustumCulled = false; return s;
}

/* ---------- debu cahaya melayang di ruang belajar ---------- */
export function makeMotes() {
  const R = rng(9), N = 900, p = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) { p.set([(R() - 0.5) * 44, R() * 18, (R() - 0.5) * 36 - 2], i * 3); sd[i] = R(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: shared(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT; attribute float seed; varying float vA;
      void main(){ vec3 p=position;
        p.x += sin(uT*.21 + p.z*.7 + seed*20.)*1.4;
        p.y += sin(uT*.3 + p.x*.5 + seed*9.)*.8;
        p.z += cos(uT*.17 + p.x*.4)*1.1;
        vec4 mv = viewMatrix*vec4(p,1.);
        gl_PointSize = clamp(120./-mv.z, 1.5, 9.) * (.6+seed*.8);
        vA = smoothstep(2.,10.,-mv.z) * (.45+.55*sin(uT*1.3 + seed*40.));
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uSunCol; varying float vA;
      void main(){ float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor = vec4(uSunCol*.75, smoothstep(1.,0.,r)*vA*.32); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}

/* ---------- partikel berhamburan saat transisi / ledakan konsep ---------- */
export function makeBurst(dest, color, n = 260) {
  const R = rng(dest * 977 + 13);
  const base = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = R();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = n;
  const uni = { ...shared(), uAt: { value: { x: 0, y: 0, z: 0 } }, uT0: { value: 0 }, uAmp: { value: 0 }, uCol: { value: new THREE.Color(color) } };
  const m = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uT, uT0, uAmp; uniform vec3 uAt;
      attribute vec4 seed; varying vec2 vUv; varying float vA;
      void main(){
        vUv = uv;
        float lt = (uT - uT0) / 1.6;                       // umur 0..1 (lewat = tak terlihat)
        float a = seed.z*6.2831, b = acos(seed.w*2.-1.);
        float sp = (.6 + pow(seed.x,1.6)*.9) * uAmp;
        vec3 dir = vec3(sin(b)*cos(a), cos(b)*.8+.35, sin(b)*sin(a));
        vec3 c = uAt + dir * sp * lt * 9.;
        c.y -= lt*lt*2.2;                                  // gravitasi lembut
        float size = (.14 + seed.y*.3) * (1.-lt*.5);
        vec4 mv = viewMatrix*vec4(c,1.);
        float cr = sin(seed.x*40. + uT*2.), cc = cos(seed.x*40. + uT*2.);
        mv.xy += mat2(cc,cr,-cr,cc)*position.xy*size*1.2;
        vA = step(0.,lt)*step(lt,1.) * (1.-lt)*(1.-lt);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying float vA;
      void main(){ float r = length(vUv-.5)*2.;
        float a = vA * smoothstep(1.,.1,r) * .38;
        if(a<.004) discard;
        gl_FragColor = vec4(uCol*1.8, a); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.userData.u = uni;
  return mesh;
}

/* ---------- cincin energi transisi (menyatu dengan objek adegan) ---------- */
export function makeRing(color) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 10, 80), mat);
  m.renderOrder = 8; m.frustumCulled = false;
  return m;
}

/* ---------- berkas cahaya jendela (kerucut tipis, aditif) ---------- */
export function makeShaft() {
  const mat = new THREE.ShaderMaterial({
    uniforms: shared(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uT; uniform vec3 uSunCol; varying vec2 vUv;
      void main(){
        float a = smoothstep(0.,.25,vUv.y)*(1.-smoothstep(.55,1.,vUv.y));
        a *= smoothstep(0.,.3,vUv.x)*(1.-smoothstep(.7,1.,vUv.x));
        a *= .75 + .25*sin(uT*.7 + vUv.y*9.);
        gl_FragColor = vec4(uSunCol*.55, a*.10);
      }`,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 4.2, 17, 20, 1, true), mat);
  m.renderOrder = 4; m.frustumCulled = false; return m;
}

export { V };
