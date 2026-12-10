import * as THREE from 'three';
import { G } from './state.js';
import { height } from './world.js';

const N = 600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), siz = new Float32Array(N);
const P = []; for (let i = 0; i < N; i++) P.push({ l: 0, m: 1, vx: 0, vy: 0, vz: 0, g: 0, r: 0, gr: 0, b: 0, s: 0 });
let geo, idx = 0, scaleU = { value: 600 };
const rings = [], _c = new THREE.Color();
const ringGeo = new THREE.RingGeometry(.88, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);

export function initFx(scene) {
  geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('size', new THREE.BufferAttribute(siz, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { scale: scaleU },
    vertexShader: `attribute float size; attribute vec3 color; uniform float scale; varying vec3 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=size*scale/max(-mv.z,1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float a=smoothstep(.5,0.,length(gl_PointCoord-.5)); gl_FragColor=vec4(vC*a,1.); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 8; scene.add(pts);
}
export const setFxScale = h => { scaleU.value = h * .9; };
export function spark(x, y, z, vx, vy, vz, color, size = .5, life = .6, grav = 0) {
  const p = P[idx], i = idx; idx = (idx + 1) % N; _c.set(color);
  p.l = p.m = life; p.vx = vx; p.vy = vy; p.vz = vz; p.g = grav; p.r = _c.r; p.gr = _c.g; p.b = _c.b; p.s = size;
  pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
}
export function burst(x, y, z, color, n = 14, speed = 4, size = .5, life = .6, grav = 6) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.2 - .2, s = speed * (.4 + Math.random() * .8); spark(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + speed * .3, Math.sin(a) * Math.cos(e) * s, color, size * (.6 + Math.random() * .8), life * (.6 + Math.random() * .8), grav); }
}
// sparks that rise and drift toward a point (freed light flying home)
export function freeLight(x, y, z, n = 10) { for (let i = 0; i < n; i++) spark(x + (Math.random() - .5), y + Math.random(), z + (Math.random() - .5), (Math.random() - .5) * 2, 3 + Math.random() * 4, (Math.random() - .5) * 2, 0xffd98a, .55, 1.3 + Math.random() * .6, -2); }
export function column(x, y, z, color, n = 40) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = .4 + Math.random() * .8; spark(x + Math.cos(a) * r, y + Math.random() * .5, z + Math.sin(a) * r, 0, 4 + Math.random() * 6, 0, color, .4, .8 + Math.random() * .5, 0); } }
export function ring(x, z, r, color, dur = .45) { addRing(x, z, r, color, dur, 'grow'); }
export function tele(x, z, r, dur, color = 0xff3a4a) { addRing(x, z, r, color, dur, 'tele'); }
export function zone(x, z, r, dur, color) { addRing(x, z, r, color, dur, 'zone'); }
function addRing(x, z, r, color, dur, type) {
  const mk = (g, o) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(x, height(x, z) + .22, z); m.renderOrder = 2; G.scene.add(m); return m; };
  const a = mk(ringGeo, .9), b = type !== 'grow' ? mk(discGeo, .25) : null;
  rings.push({ a, b, t: 0, dur, r, type });
}
export function updateFx(dt) {
  for (let i = 0; i < N; i++) {
    const p = P[i]; if (p.l <= 0) { if (siz[i]) siz[i] = 0; continue; }
    p.l -= dt; p.vy -= p.g * dt; pos[i * 3] += p.vx * dt; pos[i * 3 + 1] += p.vy * dt; pos[i * 3 + 2] += p.vz * dt;
    const f = Math.max(p.l / p.m, 0); col[i * 3] = p.r * f; col[i * 3 + 1] = p.gr * f; col[i * 3 + 2] = p.b * f; siz[i] = p.s * (.5 + f * .5);
  }
  geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = true;
  for (let i = rings.length - 1; i >= 0; i--) {
    const R = rings[i]; R.t += dt; const k = Math.min(R.t / R.dur, 1);
    if (R.type === 'grow') { R.a.scale.setScalar(Math.max(.01, R.r * k)); R.a.material.opacity = .9 * (1 - k); }
    else if (R.type === 'tele') { R.a.scale.setScalar(R.r); R.b.scale.setScalar(Math.max(.01, R.r * k)); R.a.material.opacity = .6 + .4 * Math.sin(R.t * 18); }
    else { R.a.scale.setScalar(R.r); R.b.scale.setScalar(R.r); R.b.material.opacity = .12 + .06 * Math.sin(R.t * 4); R.a.material.opacity = .7 * Math.min(1, (R.dur - R.t) * 2); }
    if (k >= 1) { for (const m of [R.a, R.b]) if (m) { G.scene.remove(m); m.material.dispose(); } rings.splice(i, 1); }
  }
}
