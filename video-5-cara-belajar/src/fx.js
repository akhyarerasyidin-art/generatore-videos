import * as THREE from 'three';
import { U, NOISE, SKYFN, rng } from './shared.js';

const shared = () => ({ uT: U.uT, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uZenith: U.uZenith, uHorizon: U.uHorizon, uCloud: U.uCloud, uFog: U.uFog });

/* ---------- langit studio ---------- */
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: shared(),
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uT; ${NOISE} ${SKYFN} varying vec3 vD; void main(){ gl_FragColor=vec4(skyColor(normalize(vD),1.),1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 24), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}

/* ---------- debu cahaya ---------- */
export function makeMotes() {
  const R = rng(9), N = 380, p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) p.set([(R() - 0.5) * 19, R() * 7.2, (R() - 0.5) * 13 - 1], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: shared(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT; varying float vA; void main(){ vec3 p=position; p.x+=sin(uT*.21+p.z)*.5; p.y+=sin(uT*.16+p.x)*.35;
      vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=clamp(70./-mv.z,1.,6.); vA=smoothstep(1.5,9.,-mv.z)*(.4+.6*sin(uT*1.1+position.x*7.)); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uSunCol; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uSunCol*.75, smoothstep(1.,0.,r)*vA*.30); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}

/* ---------- halo di balik otak ---------- */
export function makeGlow() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,214,150,0.90)');
  gr.addColorStop(0.35, 'rgba(255,160,90,0.38)');
  gr.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75 });
  const s = new THREE.Sprite(m); s.scale.setScalar(5.4); s.renderOrder = 4; return s;
}
