// Spell and weapon effects that move: blade trails, light gathering in a hand, rune circles, blasts, ice, roots, healing light,
// a shield dome, smoke, falling arrows and a falling meteor. Every effect is a small mesh (or a few) with its own clock; update() runs them all.
// No effect here decides anything about the game - damage, healing and timing live in game.js. This file only draws.
import * as THREE from 'three';
import { G } from './state.js';
import { height, glowSprite, glowTex } from './world.js';
import * as FX from './fx.js';

const live = [], rnd = (a, b) => a + Math.random() * (b - a), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3();
// run(seconds, tick(k 0..1, dt, t seconds), end): one effect with its own clock
const run = (dur, tick, end) => { const o = { t: 0, dur, tick, end }; live.push(o); tick(0, 0, 0); return o; };
export function update(dt) { for (let i = live.length - 1; i >= 0; i--) { const o = live[i]; o.t += dt; const k = Math.min(1, o.t / o.dur); o.tick(k, dt, o.t); if (k >= 1) { if (o.end) o.end(); live.splice(i, 1); } } }
export function clear() { for (const o of live) if (o.end) o.end(); live.length = 0; }
// geometries are shared and stay; materials belong to one effect and go with it
const drop = m => { if (m.parent) m.parent.remove(m); m.traverse(c => { if (c.material && c.material.dispose) c.material.dispose(); }); };
const ease = k => 1 - (1 - k) * (1 - k) * (1 - k);
// lay a flat mesh on the ground at x,z, tilted with the slope so that it does not sink into a hillside
function ground(m, x, z, lift = .14) { const h = height(x, z); _n.set(height(x - 1, z) - height(x + 1, z), 2, height(x, z - 1) - height(x, z + 1)).normalize(); m.quaternion.setFromUnitVectors(UP, _n); m.position.set(x, h + lift, z); return h; }

const VERT = 'varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vP=position; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }';
const NOISE = 'float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); } ';
const HEAD = 'uniform float uK; uniform float uT; uniform vec3 uC; varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vV; ' + NOISE;
// one material per effect (uK = its progress 0..1, uT = its age in seconds, uC = its colour); the compiled program is shared by all with the same text
const sm = (frag, color, add = true) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, fog: false, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(color) } }, vertexShader: VERT, fragmentShader: HEAD + 'void main(){ ' + frag + ' }' }); return m; };
const mesh = (geo, mat, order = 6) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.frustumCulled = false; m.userData.noAO = 1; return m; };

// ---------- blade trails ----------
// a slice of a flat ring: uv.x runs along the sweep, uv.y from the inner to the outer edge. Angles are measured from straight ahead (+z) toward the left hand (+x).
function sector(a0, a1, r0 = .55, r1 = 1, n = 28) {
  const p = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) { const f = i / n, a = a0 + (a1 - a0) * f, s = Math.sin(a), c = Math.cos(a); p.push(s * r0, 0, c * r0, s * r1, 0, c * r1); uv.push(f, 0, f, 1); if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// a straight streak along +z, one unit long: uv.x along it, uv.y across
function streak(w = .5) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w, 0, 1, w, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2)); g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals(); return g; }
const ARC = sector(-1.7, 1.25, .5, 1), RING = sector(-3.5, 3.5, .5, 1, 60), LINE = streak();
const TRAIL = 'float d=uK*1.6-vUv.x; float q=clamp(d/.62,0.,1.); float a=smoothstep(0.,.03,d)*(1.-q)*(1.-q); float v=vUv.y; a*=smoothstep(q*.8,q*.8+.22,v)*smoothstep(1.,.9,v); a*=1.-smoothstep(.6,1.,uK); vec3 c=mix(uC,vec3(1.),pow(max(1.-q,0.),3.)*.8*v); gl_FragColor=vec4(c*2.,a);';
const THRUST = 'float d=uK*1.7-vUv.x; float a=smoothstep(0.,.05,d)*smoothstep(.7,0.,d); a*=pow(max(1.-abs(vUv.y*2.-1.),0.),1.6); a*=1.-smoothstep(.6,1.,uK); vec3 c=mix(uC,vec3(1.),smoothstep(.2,0.,d)*.7); gl_FragColor=vec4(c*1.7,a);';
// per move: pieces of [geometry, x, y, z, turn about z (the way you look), size, start as share of the sweep, mirrored, shader]
const Q = Math.PI / 2, SWEEPS = {
  slash: [[ARC, 0, 1.25, .1, -.35, 1.75, 0, 0]], melee: [[ARC, 0, 1.25, .1, -.35, 1.75, 0, 0]], swipe: [[ARC, 0, 1.3, .1, .3, 1.9, 0, 1]],
  backhand: [[ARC, 0, 1.3, .1, .3, 1.75, 0, 1]], chop: [[ARC, -.22, 1.3, .15, -Q, 1.7, 0, 0]], round: [[RING, 0, 1.2, 0, -.12, 1.95, 0, 0]],
  kick: [[ARC, -.15, .8, .2, Q, .95, 0, 0]], stab: [[LINE, -.18, 1.28, .35, 0, [.34, 1, 2.3], 0, 0, THRUST], [LINE, -.18, 1.28, .35, Q, [.34, 1, 2.3], 0, 0, THRUST]],
  dual: [[ARC, 0, 1.3, .1, .6, 1.5, 0, 1], [ARC, 0, 1.3, .1, -.6, 1.5, .45, 0]], dual2: [[ARC, 0, 1.3, .1, -.7, 1.7, 0, 0], [ARC, 0, 1.3, .1, .7, 1.7, 0, 1]],
  leap: [[ARC, -.2, 1.3, .2, -Q, 2.3, 0, 0], [ARC, .2, 1.3, .2, -Q, 2.3, 0, 0]],
};
// swoosh(model, move, colour, seconds): the bright wake of a blade (or a boot), fixed to the fighter so it turns with them
export function swoosh(model, kind, color = 0xffe6b0, dur = .22) {
  const parts = SWEEPS[kind] || SWEEPS.slash, ms = parts.map(([geo, x, y, z, rz, sc, , mir, fr]) => { const m = mesh(geo, sm(fr || TRAIL, color)); m.position.set(x, y, z); m.rotation.z = rz; if (Array.isArray(sc)) m.scale.set(...sc); else m.scale.set(mir ? -sc : sc, sc, sc); model.add(m); return m; });
  run(dur, k => { ms.forEach((m, i) => { const d = parts[i][6]; m.material.uniforms.uK.value = Math.max(0, Math.min(1, (k - d) / (1 - d))); }); }, () => ms.forEach(drop));
}

// ---------- light gathering in a hand ----------
const handOf = (model, hand) => { const u = model.userData; if (!u.bone) return null; const c = u.hb || (u.hb = {}); return hand in c ? c[hand] : (c[hand] = u.bone(hand)); };
// where a hand is in the world (or, for a model without bones, a point in front of the chest)
export function handPos(model, hand = 'RightHand', out = _p) { const b = handOf(model, hand); if (b) b.getWorldPosition(out); else { out.copy(model.position); out.y += 1.3; } return out; }
// charge(model, colour, seconds, hand, size): a spark of light that swells in the hand while motes rush into it
export function charge(model, color, dur, hand = 'RightHand', size = 1) {
  const g = glowSprite(color, .1, .9); g.renderOrder = 7; G.scene.add(g); let acc = 0;
  run(dur, (k, dt) => {
    handPos(model, hand); g.position.copy(_p); g.scale.setScalar((.3 + 1.6 * k * k) * size); g.material.opacity = .4 + .6 * k; acc += dt * 70;
    while (acc > 1) { acc -= 1; const a = rnd(0, 6.283), e = rnd(-1.2, 1.2), r = rnd(.45, .85) * size, x = Math.cos(a) * Math.cos(e) * r, y = Math.sin(e) * r, z = Math.sin(a) * Math.cos(e) * r; FX.spark(_p.x + x, _p.y + y, _p.z + z, -x / .2, -y / .2, -z / .2, color, .28, .2); }
  }, () => drop(g));
}

// ---------- rune circle on the ground ----------
const DISC = new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2);
const RUNE = 'vec2 p=vP.xz; float r=length(p); float a=atan(p.y,p.x); float ring=smoothstep(.03,0.,abs(r-.96))+smoothstep(.02,0.,abs(r-.78))+smoothstep(.015,0.,abs(r-.42)); float ticks=step(.5,fract((a+uT*.5)*3.8197))*smoothstep(.07,.04,abs(r-.87)); float a1=a-uT*.35; float hx=cos(floor(.5+a1/1.0472)*1.0472-a1)*r; float star=smoothstep(.022,0.,abs(hx-.36))*step(r,.78); float a2=a+uT*.6; float tr=cos(floor(.5+a2/2.0944)*2.0944-a2)*r; float tri=smoothstep(.016,0.,abs(tr-.2))*step(r,.42); float env=smoothstep(0.,.12,uK)*smoothstep(1.,.75,uK); float al=(ring+ticks*.8+star*.8+tri*.7+(1.-r)*.1)*env*step(r,1.); gl_FragColor=vec4(uC*1.4,al);';
// rune(x, z, radius, colour, seconds): a turning circle of light on the ground - under a caster, or where a spell is about to land
export function rune(x, z, r, color, dur, follow) {
  const m = mesh(DISC, sm(RUNE, color), 3); ground(m, x, z); G.scene.add(m);
  run(dur, (k, dt, t) => { const u = m.material.uniforms; u.uK.value = k; u.uT.value = t; m.scale.setScalar(r * (.6 + .4 * Math.min(1, k * 8))); if (follow) ground(m, follow.position.x, follow.position.z); }, () => drop(m));
}

// ---------- blast: a ball of fire or frost that swells and thins out ----------
const BALL = new THREE.SphereGeometry(1, 22, 14);
const BLAST = 'float n=n3(vP*2.6+vec3(0.,-uT*2.5,0.))*.65+n3(vP*6.+vec3(0.,-uT*4.,uT))*.35; float face=abs(dot(normalize(vN),normalize(vV))); float young=1.-uK; float cut=smoothstep(uK*1.05-.1,uK*1.05+.3,n+young*.35); float a=pow(face,1.3)*cut*(1.-uK*uK); vec3 hot=mix(uC,mix(uC,vec3(1.),.4)+vec3(.1,.07,0.),smoothstep(.5,.95,n+young*.35)); vec3 c=mix(hot,uC*.3,smoothstep(.25,1.,uK)); gl_FragColor=vec4(c*1.15,a*.8);';
export function blast(x, y, z, r, color, dur = .55) {
  const m = mesh(BALL, sm(BLAST, color)), g = glowSprite(color, r * 1.6, .5); m.position.set(x, y, z); g.position.set(x, y + .3, z); g.renderOrder = 7; G.scene.add(m, g);
  run(dur, (k, dt, t) => { const u = m.material.uniforms; u.uK.value = k; u.uT.value = t; m.scale.setScalar(r * (.2 + .8 * ease(k))); g.material.opacity = Math.max(0, .5 - k * 1.8); g.scale.setScalar(r * (1.5 + 1.5 * k)); }, () => { drop(m); drop(g); });
}
// a dark burn mark that fades from the ground
export function scorch(x, z, r, dur = 5) {
  const m = mesh(DISC, sm('float r=length(vP.xz); float a=smoothstep(1.,.25,r)*(.55+.45*n3(vP*5.))*(1.-uK)*.62; float e=smoothstep(.5,.9,n3(vP*9.+2.))*smoothstep(.8,.1,r)*pow(max(1.-uK,0.),3.); gl_FragColor=vec4(mix(vec3(.02,.015,.01),uC,e),a);', 0xff6a1a, false), 1);
  ground(m, x, z, .1); m.scale.setScalar(r); G.scene.add(m); run(dur, k => { m.material.uniforms.uK.value = k; }, () => drop(m));
}

// ---------- things that grow out of the ground: ice and roots ----------
const SPIKE = new THREE.ConeGeometry(.5, 1, 6).translate(0, .5, 0);
const THORN = (() => { // a root: thick at the foot, twisting to a point, bark-brown below and fresh green at the tip
  const g = new THREE.CylinderGeometry(.008, .12, 1, 7, 12).translate(0, .5, 0), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(0x3d2a17), b = new THREE.Color(0x587a2a), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 4.2) * .13 * y + y * y * .3); p.setZ(i, p.getZ(i) + Math.sin(y * 3.1 + 1) * .11 * y); c.copy(a).lerp(b, Math.max(0, y * 1.5 - .6)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })();
// grow(geometry, material, x, z, radius, seconds, count, make(i) -> { a angle, d distance 0..1, h height, w width, lean, sway }): a ring of things that rise, stand and sink
function grow(geo, mat, x, z, r, dur, n, make, rise = .12, sink = .35) {
  const im = new THREE.InstancedMesh(geo, mat, n), it = []; im.frustumCulled = false; im.castShadow = false;
  for (let i = 0; i < n; i++) { const o = make(i), px = x + Math.sin(o.a) * o.d * r, pz = z + Math.cos(o.a) * o.d * r; it.push({ ...o, px, pz, py: height(px, pz) - .06, ph: rnd(0, 6.28) }); }
  G.scene.add(im);
  run(dur, (k, dt, t) => {
    for (let i = 0; i < n; i++) {
      const o = it[i], up = Math.max(0, Math.min(1, (t - o.d * .16) / rise)), s = (up < 1 ? up * (1.25 - .25 * up) : 1) * Math.min(1, (dur - t) / sink), sw = o.sway ? Math.sin(t * 2.6 + o.ph) * o.sway : 0;
      _e.set(o.lean + sw, o.a, sw * .6, 'YXZ'); _q.setFromEuler(_e); _p.set(o.px, o.py, o.pz); _s.set(o.w, Math.max(.001, o.h * s), o.w); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
  }, () => drop(im));
}
// frost(x, z, radius, colour): a crown of ice spikes bursts outward and melts away again
export function frost(x, z, r, color = 0x8fe0ff, dur = 1.6, n = 36) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8cc8f4, emissive: 0x1f6aa8, emissiveIntensity: .5, roughness: .18, metalness: .25, transparent: true, opacity: .86, flatShading: true });
  grow(SPIKE, mat, x, z, r, dur, n, i => { const ring = i % 3; return { a: i / n * 6.283 + rnd(-.12, .12), d: [.34, .62, .9][ring] + rnd(-.06, .06), h: [1, 1.5, 2.1][ring] * rnd(.8, 1.2), w: rnd(.45, .8), lean: rnd(.2, .6) }; });
}
// roots(x, z, radius, seconds): thorny roots twist up out of the soil, sway while they hold, and sink back
export function roots(x, z, r, dur, n = 30) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x1c3a10, emissiveIntensity: .35, roughness: .95 });
  grow(THORN, mat, x, z, r, dur, n, i => ({ a: i / n * 6.283 + rnd(-.25, .25), d: Math.sqrt(rnd(.05, 1)), h: rnd(1.3, 2.9), w: rnd(.9, 1.7), lean: rnd(-.25, .4), sway: rnd(.06, .16) }), .28, .5);
}

// ---------- healing light, shield dome, battle cry ----------
const TUBE = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, .5, 0);
const PILLAR = 'float s=.6+.4*sin(vUv.y*14.-uT*9.+vUv.x*12.566); float a=pow(max(1.-vUv.y,0.),1.4)*s*smoothstep(0.,.15,uK)*smoothstep(1.,.5,uK)*.8*pow(abs(dot(normalize(vN),normalize(vV))),.9); gl_FragColor=vec4(uC*1.3,a);';
// pillar(follow or [x, y, z], radius, colour, seconds, height): a column of light with motes spiralling up around it
export function pillar(at, r, color, dur = 1, h = 3.4) {
  const m = mesh(TUBE, sm(PILLAR, color)), fol = !Array.isArray(at) ? at : null; if (!fol) m.position.set(at[0], at[1], at[2]); G.scene.add(m); let acc = 0;
  run(dur, (k, dt, t) => {
    if (fol) m.position.copy(fol.position); const u = m.material.uniforms; u.uK.value = k; u.uT.value = t; m.scale.set(r * (.7 + .3 * k), h, r * (.7 + .3 * k)); acc += dt * 46;
    while (acc > 1) { acc -= 1; const a = t * 9 + (acc > .5 ? Math.PI : 0) + rnd(-.2, .2), y = m.position.y + (t * 2.6 + rnd(0, .4)) % h; FX.spark(m.position.x + Math.cos(a) * r, y, m.position.z + Math.sin(a) * r, -Math.sin(a) * 1.2, 1.4, Math.cos(a) * 1.2, color, .4, .55); }
  }, () => drop(m));
}
const DOME = 'float f=pow(max(1.-abs(dot(normalize(vN),normalize(vV))),0.),2.2); vec2 h=vec2(atan(vP.z,vP.x)*4.,vP.y*7.); float hex=smoothstep(.42,.5,abs(fract(h.x+floor(h.y)*.5)-.5))+smoothstep(.42,.5,abs(fract(h.y)-.5)); float a=(f*.8+hex*.07+.015)*smoothstep(0.,.05,uK)*smoothstep(1.,.88,uK)*(.82+.18*sin(uT*5.)); gl_FragColor=vec4(uC*1.3,a);';
// dome(follow, radius, colour, seconds): a shell of light that snaps shut around someone and stays with them
export function dome(fol, r, color, dur) {
  const m = mesh(BALL, sm(DOME, color)); G.scene.add(m);
  run(dur, (k, dt, t) => { m.position.copy(fol.position); m.position.y += 1; const u = m.material.uniforms, pop = Math.min(1, t / .16); u.uK.value = k; u.uT.value = t; m.scale.setScalar(r * (pop < 1 ? pop * (1.3 - .3 * pop) : 1)); m.visible = fol.visible !== false; }, () => drop(m));
}
const RINGLET = sector(-3.2, 3.2, .78, 1, 40);
// shout(follow, colour): rings of force rolling up a body - a battle cry, a blessing taking hold
export function shout(fol, color, n = 3) {
  for (let i = 0; i < n; i++) { const m = mesh(RINGLET, sm('float a=smoothstep(0.,.3,vUv.y)*smoothstep(1.,.7,vUv.y)*(1.-uK)*smoothstep(0.,.1,uK); gl_FragColor=vec4(uC*1.4,a);', color)), d = i * .16; m.visible = false; G.scene.add(m);
    run(.7 + d, (k, dt, t) => { const q = Math.max(0, (t - d) / .7); m.visible = q > 0; m.position.copy(fol.position); m.position.y += .15 + q * 2.1; m.scale.setScalar(.55 + q * 1.2); m.material.uniforms.uK.value = Math.min(1, q); }, () => drop(m)); }
}

// ---------- smoke ----------
let _soft; const softTex = () => { if (_soft) return _soft; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return _soft = new THREE.CanvasTexture(c); };
// smoke(x, y, z, radius): grey puffs that swell, drift up and thin out (real, light-blocking smoke - not glowing sparks)
export function smoke(x, y, z, r, n = 14, color = 0x74747e, dur = 2.4) {
  const ps = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color, transparent: true, opacity: 0, depthWrite: false })), a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * r * .7; s.position.set(x + Math.cos(a) * d, y + rnd(.3, 1.4), z + Math.sin(a) * d); s.renderOrder = 5; G.scene.add(s); ps.push({ s, vx: Math.cos(a) * rnd(.3, 1.3), vz: Math.sin(a) * rnd(.3, 1.3), vy: rnd(.25, .8), s0: rnd(1.2, 2), d: rnd(0, .25), l: rnd(.7, 1) }); }
  run(dur, (k, dt, t) => { for (const p of ps) { const q = Math.max(0, Math.min(1, (t - p.d) / (dur * p.l - p.d))); p.s.position.x += p.vx * dt * (1 - q); p.s.position.z += p.vz * dt * (1 - q); p.s.position.y += p.vy * dt; p.s.scale.setScalar(p.s0 * (1 + q * 1.9)); p.s.material.opacity = Math.min(1, q * 8) * (1 - q) * .62; } }, () => ps.forEach(p => drop(p.s)));
}

// ---------- things that fall from the sky ----------
// rain(x, z, radius, make() -> mesh pointing along +z, count): arrows drop in a slant, stand in the ground for a moment and are gone
export function rain(x, z, r, make, n = 9, color = 0xffe9a8) {
  const ps = []; for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * r, tx = x + Math.sin(a) * d, tz = z + Math.cos(a) * d, m = make(); m.rotation.order = 'YXZ'; m.rotation.set(Math.PI / 2 - .22, rnd(-.3, .3), 0); m.visible = false; G.scene.add(m); ps.push({ m, tx, tz, ty: height(tx, tz), d: rnd(0, .16), hit: false }); }
  run(1.25, (k, dt, t) => { for (const p of ps) { const q = (t - p.d) / .26; if (q < 0) continue; p.m.visible = true; const f = Math.min(1, q), h = (1 - f) * 11; p.m.position.set(p.tx - h * .2, p.ty + h + .28, p.tz); if (f >= 1 && !p.hit) { p.hit = true; FX.burst(p.tx, p.ty + .1, p.tz, color, 4, 2, .3, .25); } if (f < 1 && Math.random() < .6) FX.spark(p.m.position.x, p.m.position.y + .5, p.m.position.z, 0, 2, 0, color, .25, .16); } }, () => ps.forEach(p => { G.scene.remove(p.m); }));
}
const ROCK = new THREE.IcosahedronGeometry(1, 1);
// meteor(x, z, seconds): a burning rock comes down out of the sky, dragging fire and smoke; the landing is drawn by the caller
export function meteor(x, z, dur = 1.1) {
  const y = height(x, z), rock = new THREE.Mesh(ROCK, new THREE.MeshStandardMaterial({ color: 0x3a2418, emissive: 0xff5a1a, emissiveIntensity: 1.7, roughness: 1, flatShading: true })), g = glowSprite(0xff8a3a, 9, .95); rock.add(g); rock.scale.setScalar(.95); rock.userData.noAO = 1; G.scene.add(rock);
  run(dur, (k, dt) => {
    const f = k * (.55 + .45 * k), px = x + 9 * (1 - f), py = y + .4 + 24 * (1 - f); rock.position.set(px, py, z); rock.rotation.x += dt * 7; rock.rotation.z += dt * 5;
    for (let i = 0; i < 5; i++) FX.spark(px + rnd(-.5, .5) + 1.2, py + rnd(-.5, .5) + 2.8, z + rnd(-.5, .5), rnd(1, 4), rnd(3, 9), rnd(-1, 1), i % 2 ? 0xff7a2a : 0xffd060, rnd(.8, 1.5), rnd(.4, .9));
  }, () => drop(rock));
}
