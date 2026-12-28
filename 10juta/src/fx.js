import * as THREE from 'three';
import { U, NOISE, rng, V, lerp } from './shared.js';

const shared = () => ({ uT: U.uT, uSpread: U.uSpread, uWarm: U.uWarm, uLamp: U.uLamp, uScreen: U.uScreen });

/* ---------- sebaran cahaya layar di permukaan meja ---------- */
export function makeSpread() {
  const m = new THREE.ShaderMaterial({
    uniforms: shared(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform float uSpread, uWarm, uScreen, uT;
      varying vec2 vP;
      void main(){
        float d = length(vP);
        float r = max(uSpread, 0.001);
        float body = smoothstep(r, r*0.25, d);
        float vein = fbm(vP*26.0 + vec2(0.0, -uT*0.02));
        float streak = smoothstep(0.55, 0.95, vein) * body;
        vec3 cool = vec3(0.55, 0.68, 1.0);
        vec3 warm = vec3(1.0, 0.72, 0.42);
        vec3 col = mix(cool, warm, uWarm*0.7);
        float a = body*0.16 + streak*0.10;
        a *= uScreen;
        gl_FragColor = vec4(col, a);
      }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0).rotateX(-Math.PI / 2), m);
  p.position.y = 0.0035; p.renderOrder = 2; p.frustumCulled = false; return p;
}

/* ---------- sorot volumetrik lampu meja ---------- */
export function makeShaft() {
  const uni = shared();
  const m = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN, vV;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix*vec4(position,1.);
        vN = normalize(mat3(modelMatrix)*normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform float uLamp, uT;
      varying vec2 vUv; varying vec3 vN, vV;
      void main(){
        float fres = abs(dot(normalize(vN), normalize(vV)));
        float n = fbm(vec2(vUv.x*7.0, vUv.y*3.0 - uT*0.05));
        float a = (1.0 - vUv.y) * smoothstep(0.0, 0.25, vUv.y) * (0.35 + 0.65*fres) * (0.55 + 0.45*n);
        a *= uLamp * 0.09;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.42), a);
      }`,
  });
  const geo = new THREE.CylinderGeometry(0.025, 0.20, 0.55, 24, 1, true);
  const cone = new THREE.Mesh(geo, m);
  const from = V(-0.52, 0.44, -0.34), to = V(-0.05, 0.0, 0.05);
  const dir = to.clone().sub(from), len = dir.length();
  cone.position.copy(from).addScaledVector(dir, 0.5);
  cone.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  cone.scale.y = len / 0.55;
  cone.renderOrder = 4; cone.frustumCulled = false; return cone;
}

/* ---------- debu halus di dalam sorot lampu ---------- */
export function makeDust() {
  const R = rng(41), N = 420, p = new Float32Array(N * 3), s = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = R(), v = R(), a = R() * 6.283;
    const cx = lerp(-0.52, -0.05, u), cy = lerp(0.44, 0.0, u), cz = lerp(-0.34, 0.05, u);
    const rad = 0.02 + u * 0.22;
    p.set([cx + Math.cos(a) * rad * R(), cy + (R() - 0.5) * 0.05, cz + Math.sin(a) * rad * R()], i * 3);
    s[i] = R();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: shared(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uT, uLamp;
      attribute float seed;
      varying float vA;
      void main(){
        vec3 p = position;
        p.x += sin(uT*0.16 + seed*40.0)*0.012;
        p.y += sin(uT*0.11 + seed*27.0)*0.010 - mod(uT*0.004 + seed, 1.0)*0.03;
        p.z += cos(uT*0.13 + seed*33.0)*0.012;
        vec4 mv = viewMatrix*vec4(p,1.);
        gl_PointSize = clamp(26.0/-mv.z, 1.0, 5.0);
        vA = uLamp * (0.35 + 0.65*seed) * smoothstep(0.05, 0.4, -mv.z);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.0,0.78,0.5), smoothstep(1.,0.,r)*vA*0.5); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
