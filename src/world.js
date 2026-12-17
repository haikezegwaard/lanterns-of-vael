import * as THREE from 'three';
import { buildVillage } from './village.js';
import { buildInteriors, FLOOR } from './interiors.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, fbm, vnoise, rng } from './util.js';
import { PLACES, PATHS, LANTERNS, HOUSES, TOWNS, CAUSEWAY } from './data.js';
import { makeTextures } from './tex.js';
import { growTrees } from './trees.js';
import { NAT } from './nature.js';

const dd = (x, z, p) => Math.hypot(x - p[0], z - p[1]);
export function biome(x, z) {
  return {
    forest: 1 - smooth(40, 62, dd(x, z, PLACES.wood)), marsh: 1 - smooth(34, 58, dd(x, z, PLACES.marsh)),
    crest: 1 - smooth(30, 54, dd(x, z, PLACES.crest)), hollow: 1 - smooth(24, 38, dd(x, z, PLACES.hollow)),
    village: Math.max(1 - smooth(28, 46, dd(x, z, PLACES.village)), ...TOWNS.map(T => 1 - smooth(T.r[0], T.r[1], dd(x, z, T.c)))),
    main: smooth(215, 245, x), salt: smooth(215, 245, x) * (1 - smooth(60, 95, dd(x, z, [302, -92]))), ash: smooth(215, 245, x) * (1 - smooth(60, 95, dd(x, z, [322, 106]))),
  };
}
// n: only the first n paths (the island's old roads; trees and rocks roll their dice against those so they stay where they always stood)
export function pathDist(x, z, n = 99) {
  let m = 1e9, k = 0;
  for (const p of PATHS) if (k++ < n) for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], az = p[i][1], vx = p[i + 1][0] - ax, vz = p[i + 1][1] - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const d = Math.hypot(x - ax - vx * t, z - az - vz * t); if (d < m) m = d;
  }
  return m;
}
// ---- terrain shape. heightRaw is the definition; height() reads a cached 1 m grid (fast, used every frame). ----
export function heightRaw(x, z) {
  const n = fbm(x * .014 + 10, z * .014 + 7, 4), B = biome(x, z), pd = pathDist(x, z), open = smooth(2.5, 9, pd);
  let h = 3 + (n - .5) * 8;
  h += B.forest * (fbm(x * .03 + 3, z * .03 + 9, 3) - .5) * 5;
  h += (fbm(x * .085 + 5, z * .085 + 2, 3) - .5) * 1.5 * open * (1 - B.village);
  h = lerp(h, 3.4, B.village);
  h -= (1 - smooth(8, 28, dd(x, z, PLACES.lake))) * 8;
  h = lerp(h, .4 + (fbm(x * .07, z * .07, 2) - .5) * 1.9, B.marsh * .92);
  const dc = dd(x, z, PLACES.crest);
  h += 22 * (1 - smooth(16, 50, dc));
  h += (1 - Math.abs(2 * fbm(x * .06 + 40, z * .06 + 11, 3) - 1)) * 4.5 * smooth(17, 26, dc) * (1 - smooth(46, 62, dc)) * smooth(3, 9, pd);
  const dh = dd(x, z, PLACES.hollow);
  h = lerp(h, 1.4, 1 - smooth(20, 27, dh));
  const ang = Math.atan2(x - PLACES.hollow[0], -(z - PLACES.hollow[1]));
  h += (7 + (fbm(x * .11, z * .11, 2) - .5) * 5) * Math.exp(-(((dh - 31) / 5) ** 2)) * smooth(.2, .5, Math.abs(ang));
  // the mainland in the east, the causeway that leads to it, and the cliffs that close it off (the King's Gate is the only way through, later)
  if (x > 200) { h += B.salt * (1 - Math.abs(2 * fbm(x * .05 + 7, z * .05 + 3, 3) - 1)) * 5 * (1 - B.village) * smooth(3, 9, pd); h += smooth(398, 430, x) * 30; }
  const dC = segDist(x, z, CAUSEWAY[0], CAUSEWAY[1], CAUSEWAY[2], CAUSEWAY[3]); if (x > 140 && x < 258) h = lerp(h, 1.2 + (fbm(x * .4, z * .4, 2) - .5) * .3, 1 - smooth(2.4, 5.5, dC));
  h -= Math.min(smooth(140, 178, Math.hypot(x, z)), smooth(.74, 1, Math.hypot((x - 338) / 112, z / 176)), smooth(3, 8, dC)) * 18;
  return h;
}
const HS = 384, HO = 192, HSX = 640; let HC = null; // the height cache covers x -192..448, z -192..192
export const BOUND = { x0: -186, x1: 442, z: 186 }, MAP = { x0: -170, w: 616, h: 340 };
const NOTREE = [[30.5, -104.5, 3], [-16.5, 105, 3], [-84, -34, 4], [-38, 19, 6], [-46, -30, 2.5], [-58, 8, 2.5], [40, -46, 2.5], [56, -20, 2.5], [-30, 52, 2.5], [24, 46, 2.5], [-40, -58, 2.5]];
const segDist = (x, z, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(x - ax - vx * t, z - az - vz * t); };
export function height(x, z) {
  if (z > 300) return 3.4; // the rooms inside houses stand far out here on one flat floor
  const fx = x + HO, fz = z + HO;
  if (!HC || fx < 0 || fz < 0 || fx >= HSX || fz >= HS) return heightRaw(x, z);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * (HSX + 1) + i;
  return (HC[k] * (1 - u) + HC[k + 1] * u) * (1 - v) + (HC[k + HSX + 1] * (1 - u) + HC[k + HSX + 2] * u) * v;
}
function buildHeightCache() { const c = new Float32Array((HSX + 1) * (HS + 1)); for (let j = 0; j <= HS; j++) for (let i = 0; i <= HSX; i++) c[j * (HSX + 1) + i] = heightRaw(i - HO, j - HO); HC = c; }

// ---------- geometry helpers ----------
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
export function M(x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
// box-project UVs per triangle (so any merged static geometry gets seamless-enough world-scale texturing)
export function boxUV(g, s) {
  const p = g.attributes.position.array, n = g.attributes.position.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 3) {
    const a = i * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], e1x = p[a + 3] - ax, e1y = p[a + 4] - ay, e1z = p[a + 5] - az, e2x = p[a + 6] - ax, e2y = p[a + 7] - ay, e2z = p[a + 8] - az;
    const nx = Math.abs(e1y * e2z - e1z * e2y), ny = Math.abs(e1z * e2x - e1x * e2z), nz = Math.abs(e1x * e2y - e1y * e2x), m = ny >= nx && ny >= nz ? 0 : nx > nz ? 1 : 2;
    for (let k = 0; k < 3; k++) { const b = a + k * 3, o = (i + k) * 2; uv[o] = (m === 1 ? p[b + 2] : p[b]) * s; uv[o + 1] = (m === 0 ? p[b + 2] : p[b + 1]) * s; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export function tint(geo, hex, m, uvS = .35) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (m) g.applyMatrix4(m);
  const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(hex);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return boxUV(g, uvS);
}
export class Batch {
  constructor(uvS = .35) { this.g = []; this.s = uvS; }
  add(geo, hex, m) { this.g.push(tint(geo, hex, m, this.s)); return this; }
  build(mat) { const mesh = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = null; return mesh; }
}
const TRI = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, .5, .5, 0, .5, 0, 1, .5, .5, 0, -.5, -.5, 0, -.5, 0, 1, -.5], 3)); g.computeVertexNormals(); return g; })();
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(.5, .5, 1, 16), trunk: new THREE.CylinderGeometry(.34, .5, 1, 10),
  cone: new THREE.ConeGeometry(.5, 1, 14), sph: new THREE.SphereGeometry(.5, 18, 12), blob: new THREE.IcosahedronGeometry(.5, 2),
  rock: new THREE.IcosahedronGeometry(.5, 1), oct: new THREE.OctahedronGeometry(.5, 0), tri: TRI,
};
export const TEX = {};
let _glow;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.5)'); gr.addColorStop(.6, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return _glow = new THREE.CanvasTexture(c);
}
export function glowSprite(color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
  s.scale.setScalar(size); return s;
}
// a lumpy boulder: displaced sphere with smooth normals
export function rockGeo(seed, detail = 2, flat = .72) {
  let g = mergeVertices(new THREE.IcosahedronGeometry(.5, detail).deleteAttribute('uv').deleteAttribute('normal')); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .62 * fbm(x * 2.6 + y * 1.9 + seed, z * 2.6 - y * 1.4 + seed * .7, 3) + .12 * vnoise(x * 9 + seed, z * 9 + y * 7); p.setXYZ(i, x * k, Math.max(y * k * flat, -.22), z * k); }
  g.computeVertexNormals(); return g.toNonIndexed();
}
// flat-colour map of the island (used for the minimap / world map)
export function groundColor(x, z, h, ny, out) {
  const B = biome(x, z), n = vnoise(x * .15, z * .15), n2 = fbm(x * .04, z * .04, 2);
  out.setHex(0x5d7a3a).lerp(_c2.setHex(0x7f9448), n2);
  out.lerp(_c2.setHex(0x34552f), B.forest * .85); out.lerp(_c2.setHex(0x565c40), B.marsh * .9);
  out.lerp(_c2.setHex(0x82848a), B.crest * .8); out.lerp(_c2.setHex(0x5c5674), B.hollow);
  if (h > 18) out.lerp(_c2.setHex(0xeef3fa), smooth(18, 23, h) * .92);
  const marshy = B.marsh > .4;
  out.lerp(_c2.setHex(marshy ? 0x4b4a3c : 0xc9b98a), (1 - smooth(.2, 1.1, h)) * (marshy ? .8 : 1));
  out.lerp(_c2.setHex(0x9a7f5a), (1 - smooth(1.1, 2.6, pathDist(x, z))) * .9);
  out.lerp(_c2.setHex(0xa8916c), (1 - smooth(9, 14, Math.hypot(x, z))) * .9);
  return out.multiplyScalar(.9 + n * .2);
}
export function makeMapCanvas(size) {
  const wd = Math.round(size * MAP.w / MAP.h), c = document.createElement('canvas'); c.width = wd; c.height = size; const g = c.getContext('2d'), img = g.createImageData(wd, size), col = new THREE.Color();
  for (let j = 0; j < size; j++) for (let i = 0; i < wd; i++) {
    const x = MAP.x0 + i / size * 340, z = (j / size - .5) * 340, h = height(x, z);
    if (h < 0) col.setHex(0x3a6f98).lerp(_c2.setHex(0x1c4470), clamp(-h / 6, 0, 1));
    else { const hx = height(x + 2, z), hz = height(x, z + 2); groundColor(x, z, h, 1, col); col.multiplyScalar(clamp(1 + (h - hx) * .14 + (h - hz) * .14, .55, 1.4)); }
    const s = col.clone().convertLinearToSRGB(), k = (j * wd + i) * 4;
    img.data[k] = clamp(s.r, 0, 1) * 255; img.data[k + 1] = clamp(s.g, 0, 1) * 255; img.data[k + 2] = clamp(s.b, 0, 1) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}

const KEYS = [ // hour, sky top, horizon, fog, light colour, light intensity, ambient, night
  [0, 0x070d24, 0x18244a, 0x131e38, 0x9fb4ff, 1.1, .66, 1],
  [5, 0x0b1634, 0x24305a, 0x1a2642, 0x9fb4ff, 1.1, .66, 1],
  [6.6, 0x2f4f8e, 0xe89a68, 0xb99484, 0xffb078, 2.2, .7, .25],
  [8.4, 0x2a62b0, 0xa9c4dc, 0xa3bbcf, 0xfff1dc, 3.6, .9, 0],
  [16.3, 0x2a62b0, 0xa9c4dc, 0xa3bbcf, 0xfff1dc, 3.6, .9, 0],
  [18.6, 0x3d4390, 0xee8456, 0xb7806f, 0xff9058, 2.3, .7, .25],
  [20.2, 0x0b1634, 0x24305a, 0x1a2642, 0x9fb4ff, 1.1, .66, 1],
  [24, 0x070d24, 0x18244a, 0x131e38, 0x9fb4ff, 1.1, .66, 1],
].map(k => [k[0], new THREE.Color(k[1]), new THREE.Color(k[2]), new THREE.Color(k[3]), new THREE.Color(k[4]), k[5], k[6], k[7]]);
const GLOOM_FOG = new THREE.Color(0x2b2040), GLOOM_TOP = new THREE.Color(0x150f2a);
// foliage shading: no back-face normal flip, and leaves right in front of the camera are cut away so they never block the view
export const CAMD = { value: 8 }; // camera-to-player distance: foliage between the two is dithered away
const NOFLIP = (sh, near = 1.6, cone = 2.6) => {
  sh.uniforms.uCD = CAMD;
  sh.fragmentShader = 'uniform float uCD;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float dth = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
      if (length(vViewPosition) < ${near.toFixed(1)} || (vViewPosition.z < uCD - .6 && length(vViewPosition.xy) < ${cone.toFixed(1)} * (.55 + .45 * dth) * (.4 + .6 * vViewPosition.z / uCD))) discard;`);
};

// the same cut-away for solid things that can stand between camera and hero (tree trunks and boughs), shading left alone
const CUTAWAY = (sh, cone = 1.5) => { sh.uniforms.uCD = CAMD; sh.fragmentShader = 'uniform float uCD;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  float dth = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
  if (length(vViewPosition) < .9 || (vViewPosition.z < uCD - .6 && length(vViewPosition.xy) < ${cone.toFixed(1)} * (.55 + .45 * dth) * (.4 + .6 * vViewPosition.z / uCD))) discard;`); };

// ---------------- seasons: every look of the world hangs on these few numbers, so a season can fade in while you play ----------------
export const LOOK0 = { low: 0, snow: 0, grass: [1, 1, 1], blade: [1, 1, 1], grow: 1, leafMix: 0, leafA: [1, 1, 1], leafB: [1, 1, 1], split: .5, soft: .5, leafSnow: 0, pineSnow: 0, bare: 0, ice: 0,
  light: [1, 1, 1], fog: [1, 1, 1], sky: [1, 1, 1], fogMul: 1, cover: 0, fall: 0, fallA: [1, 1, 1], fallB: [1, 1, 1], fallSize: 60, fallSpeed: 1, fallSway: 1, mote: [1, .96, .82], moteO: .2 };
const SEA = { snow: { value: 0 }, grassT: { value: new THREE.Color(1, 1, 1) }, grow: { value: 1 } };
const leafU = () => ({ uBare: { value: 0 }, uLMix: { value: 0 }, uLA: { value: new THREE.Color() }, uLB: { value: new THREE.Color() }, uLSplit: { value: .5 }, uLSoft: { value: .5 }, uLSnow: { value: 0 } });
// snow settles on whatever faces the sky: roofs, stall tops, cobbles, rocks, grass tufts
function snowy(mat, amt = 1) {
  const prev = mat.onBeforeCompile, U = { value: amt };
  mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); sh.uniforms.uSnow = SEA.snow; sh.uniforms.uSnowAmt = U;
    sh.vertexShader = 'varying float vUp;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      #ifdef USE_INSTANCING
        vUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;
      #else
        vUp = normalize(mat3(modelMatrix) * objectNormal).y;
      #endif`);
    sh.fragmentShader = 'uniform float uSnow, uSnowAmt; varying float vUp;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .92), uSnow * uSnowAmt * smoothstep(.3, .72, vUp));`); };
  mat.customProgramCacheKey = () => 'snowy' + (prev ? prev.toString().length : 0); return mat;
}
const lerpA = (a, b, k) => { for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k; };

export class World {
  constructor(scene, Q, renderer) {
    this.scene = scene; this.Q = Q; this.cols = new Map(); this.boxes = []; this.uTime = { value: 0 }; this.lanterns = {}; this.night = 0; this.dyn = []; this.look = JSON.parse(JSON.stringify(LOOK0)); this.lookT = this.look; this.rand = rng(20261209);
    buildHeightCache();
    Object.assign(TEX, makeTextures(Q.high, renderer.capabilities.getMaxAnisotropy()));
    for (const k in NAT.mat) TEX[k] = NAT.mat[k]; // photo surfaces replace the painted ones where they loaded (wood, plaster, rock, stone, cobbles)
    const S = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: Q.high ? t.normalMap : null, vertexColors: true, roughness: .92, metalness: 0, ...o });
    this.mat = { stone: S(TEX.stone), cobble: S(TEX.cobble || TEX.stone, { roughness: .88 }), shingle: S(TEX.shingle, { roughness: .82 }), wood: S(TEX.wood, { roughness: .85 }), plaster: S(TEX.plaster), thatch: S(TEX.thatch, { roughness: 1 }), rock: S(TEX.rock), bark: S(TEX.bark), iron: S(TEX.metal, { roughness: .55, metalness: Q.high ? .7 : .2 }) };
    this.buildSky(renderer); this.buildTerrain(); this.buildWater(); this.buildLights();
    this.buildTrees(); this.buildRocks(); this.buildStructures(); buildInteriors(this); this.buildSmoke(); this.buildLanterns(); this.buildMotes(); this.buildFall(); this.initGrass();
    for (const [k, a] of [['thatch', 1], ['wood', .9], ['stone', .62], ['cobble', .7], ['shingle', 1], ['plaster', .85], ['rock', .9], ['iron', .5]]) snowy(this.mat[k], a);
  }
  addCol(x, z, r) { if (this._grp) { this._grp.cols.push(x, z, r); return; } const k = (Math.floor(x / 8)) + ',' + (Math.floor(z / 8)); let a = this.cols.get(k); if (!a) this.cols.set(k, a = []); a.push(x, z, r); }
  // a solid rectangle (half-sizes hw x hd, turned by rot about Y) - walls, stalls, fences; top = how high it blocks the camera
  addBox(x, z, hw, hd, rot = 0, top = 0) { this.boxes.push({ x, z, hw, hd, c: Math.cos(rot), s: Math.sin(rot), top, R: Math.hypot(hw, hd), g: this._grp || null }); }
  // everything built between group() and endGroup() (meshes, colliders) can be switched on and off as one: the layout of a season
  group(name) { const g = { name, on: false, cols: [], node: new THREE.Group() }; g.node.visible = false; this.scene.add(g.node); this.dyn.push(g); this._grp = g; return g; }
  endGroup() { this._grp = null; }
  show(g, on) { g.on = on; g.node.visible = on; }
  pushBoxes(x, z, r) { // -> this.ox, this.oz
    for (const b of this.boxes) {
      if (b.g && !b.g.on) continue; const dx = x - b.x, dz = z - b.z, lim = b.R + r; if (dx * dx + dz * dz > lim * lim) continue;
      let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c; const px = Math.max(-b.hw, Math.min(b.hw, lx)), pz = Math.max(-b.hd, Math.min(b.hd, lz)), ex = lx - px, ez = lz - pz, d2 = ex * ex + ez * ez;
      if (d2 > 1e-9) { if (d2 >= r * r) continue; const d = Math.sqrt(d2); lx = px + ex / d * r; lz = pz + ez / d * r; }
      else if (b.hw - Math.abs(lx) < b.hd - Math.abs(lz)) lx = (lx < 0 ? -1 : 1) * (b.hw + r); else lz = (lz < 0 ? -1 : 1) * (b.hd + r);
      x = b.x + lx * b.c + lz * b.s; z = b.z - lx * b.s + lz * b.c;
    }
    this.ox = x; this.oz = z;
  }
  inBox(x, y, z, pad = .5) { for (const b of this.boxes) { if (y > b.top || (b.g && !b.g.on)) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hw + pad && Math.abs(dx * b.s + dz * b.c) < b.hd + pad) return true; } return false; }
  resolve(x, z, r) { // push a circle out of static obstacles (two passes, so one obstacle cannot push you into another)
    for (let pass = 0; pass < 2; pass++) {
      const cx = Math.floor(x / 8), cz = Math.floor(z / 8);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = this.cols.get((cx + i) + ',' + (cz + j)); if (!a) continue;
        for (let k = 0; k < a.length; k += 3) { const dx = x - a[k], dz = z - a[k + 1], rr = r + a[k + 2], d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); x = a[k] + dx / d * rr; z = a[k + 1] + dz / d * rr; } }
      }
      for (const g of this.dyn) if (g.on) { const a = g.cols; for (let k = 0; k < a.length; k += 3) { const dx = x - a[k], dz = z - a[k + 1], rr = r + a[k + 2], d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-6) { const d = Math.sqrt(d2); x = a[k] + dx / d * rr; z = a[k + 1] + dz / d * rr; } } }
      this.pushBoxes(x, z, r); x = this.ox; z = this.oz;
    }
    return [x, z];
  }
  // ---------------- terrain: 4 blended ground textures (grass / dirt / rock / snow-sand) + per-vertex tint ----------------
  buildTerrain() {
    const N = this.Q.high ? HS : HS / 2, g = new THREE.PlaneGeometry(HSX, HS, N * HSX / HS, N); g.rotateX(-Math.PI / 2); g.translate(HSX / 2 - HO, 0, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const col = new Float32Array(p.count * 3), sp = new Float32Array(p.count * 4), nrm = g.attributes.normal, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = p.getY(i), ny = nrm.getY(i), B = biome(x, z), pd = pathDist(x, z), n = fbm(x * .05, z * .05, 3), n2 = vnoise(x * .31, z * .31);
      const marshy = B.marsh > .4, shore = 1 - smooth(.15, 1.2, h);
      let rock = Math.max(smooth(.84, .66, ny), B.crest * smooth(.35, .7, n) * .8, smooth(26, 31, dd(x, z, PLACES.hollow)) * (1 - smooth(33, 38, dd(x, z, PLACES.hollow))) * .7);
      let snow = smooth(16.5, 21, h + n * 3) * (1 - rock * .5), sand = marshy ? 0 : shore;
      let dirt = Math.max(smooth(.62, .74, fbm(x * .13 + 9, z * .13 + 4, 2)) * .55 * (1 - B.village), (1 - smooth(1.0, 2.8, pd + n2 * .8)) * .95, 1 - smooth(8, 13.5, Math.hypot(x, z) + n2 * 2), marshy ? shore * .9 + B.marsh * .35 : 0, B.hollow * .75, B.forest * smooth(.45, .7, n) * .7, h < 0 ? .8 : 0);
      rock *= 1 - Math.max(snow, sand) * .92; dirt *= 1 - Math.max(snow, sand); const grain = Math.max(snow, sand), grass = Math.max(0, 1 - rock - dirt - grain);
      sp[i * 4] = grass; sp[i * 4 + 1] = dirt; sp[i * 4 + 2] = rock; sp[i * 4 + 3] = grain;
      c.setRGB(1.05, 1.03, .95).lerp(_c2.setRGB(.66, .8, .68), B.forest * .9).lerp(_c2.setRGB(.82, .78, .58), B.marsh * .9).lerp(_c2.setRGB(.9, .92, .96), B.crest * .7).lerp(_c2.setRGB(.62, .56, .86), B.hollow);
      if (sand > .05) c.lerp(_c2.setRGB(1.05, .93, .68), sand); if (h < 0) c.multiplyScalar(lerp(1, .45, clamp(-h / 3, 0, 1)));
      c.multiplyScalar(.86 + n * .3); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('splat', new THREE.BufferAttribute(sp, 4));
    const wild = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const B = biome(p.getX(i), p.getZ(i)); wild[i] = clamp(Math.max(B.forest, B.marsh * .8, B.hollow) * (1 - smooth(1.2, 3.4, pathDist(p.getX(i), p.getZ(i)))) + B.forest * .6, 0, 1); } g.setAttribute('wild', new THREE.BufferAttribute(wild, 1)); // bare ground under trees is forest floor; on the roads it is trodden earth
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 }), hi = this.Q.high;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { tG: { value: NAT.ground.grass || TEX.grass.map }, tD: { value: NAT.ground.dirt || TEX.dirt.map }, tF: { value: NAT.ground.forest || NAT.ground.dirt || TEX.dirt.map }, tM: { value: NAT.ground.moss || NAT.ground.grass || TEX.grass.map }, uGG: { value: NAT.ground.grass ? new THREE.Vector3(.76, 1.1, .54) : new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector2(1, NAT.ground.dirt ? 1.45 : 1) }, tR: { value: TEX.rock.map }, tS: { value: TEX.grain.map }, nG: { value: TEX.grass.normalMap }, nD: { value: NAT.ground.dirtN || TEX.dirt.normalMap }, nR: { value: TEX.rock.normalMap }, nS: { value: TEX.grain.normalMap }, uSnow: SEA.snow, uGrassT: SEA.grassT });
      sh.vertexShader = 'attribute vec4 splat; attribute float wild; varying vec4 vSplat; varying vec2 vTuv; varying float vWild;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSplat = splat; vWild = wild; vTuv = position.xz * .23;');
      sh.fragmentShader = 'uniform sampler2D tG,tD,tR,tS,tF,tM,nG,nD,nR,nS; varying float vWild; float gSnw = 0.; uniform vec2 uGain; uniform vec3 uGG; uniform float uSnow; uniform vec3 uGrassT; varying vec4 vSplat; varying vec2 vTuv;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `vec4 sw = vSplat / (vSplat.x + vSplat.y + vSplat.z + vSplat.w + .0001); vec2 uB = vTuv * .19 + .37;
          vec3 alb = sw.x * uGG * ${hi ? 'mix(texture2D(tG, vTuv * .9).rgb, texture2D(tM, uB * .9).rgb, .12 + .3 * smoothstep(.35, .7, texture2D(tS, vTuv * .041).r))' : 'texture2D(tG, vTuv * .9).rgb'} + sw.y * uGain.y * mix(${hi ? 'mix(texture2D(tD, vTuv * 1.3).rgb, texture2D(tD, uB * 1.1).rgb, .35)' : 'texture2D(tD, vTuv * 1.3).rgb'}, texture2D(tF, vTuv * .8).rgb * 1.05, vWild) + sw.z * ${hi ? 'mix(texture2D(tR, vTuv * .45).rgb, texture2D(tR, uB * .6).rgb, .4)' : 'texture2D(tR, vTuv * .45).rgb'} + sw.w * texture2D(tS, vTuv).rgb;
          diffuseColor.rgb *= alb * 1.05 * mix(vec3(1.), uGrassT, sw.x);
          float snw = uSnow * clamp(sw.x * 1.15 + sw.w + sw.z * .7 + sw.y * .6 + (texture2D(tS, vTuv * .37).r - .5) * .4, 0., 1.);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .81, .9) * (.86 + .2 * texture2D(tS, vTuv * 1.7).r) * (.93 + .1 * texture2D(tS, vTuv * .05).r), snw); gSnw = snw;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          #if NUM_DIR_LIGHTS > 0
          { vec2 gc = floor(vTuv * 240.); float gh = fract(sin(dot(gc, vec2(127.1, 311.7))) * 43758.5453), tw = fract(gh * 91.7 + dot(normalize(vViewPosition), vec3(13., 7., 5.)) * 5.);
            totalEmissiveRadiance += vec3(1., .97, .92) * step(.991, gh) * smoothstep(.7, 1., tw) * gSnw * .55 * dot(directionalLights[0].color, vec3(.333)) * (1. - smoothstep(10., 34., vViewPosition.z)); } // sun or moon glinting off single crystals
          #endif`)
        .replace('#include <normal_fragment_maps>', hi ? `vec3 tn = (sw.x * texture2D(nG, vTuv).xyz + sw.y * texture2D(nD, vTuv * 1.3).xyz + sw.z * texture2D(nR, vTuv * .45).xyz + sw.w * texture2D(nS, vTuv).xyz) * 2. - 1.;
          tn = mix(tn, (texture2D(nS, vTuv * .055).xyz * 2. - 1.) * 2.2 + tn * .25, gSnw * .85); // under snow the ground detail gives way to soft drifts
          normal = normalize(normal + mat3(viewMatrix) * vec3(tn.x, 0., -tn.y) * (.8 + sw.z * .7));` : '');
    };
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.scene.add(m); this.terrain = m;
  }
  buildWater() {
    const U = this.skyU, mat = new THREE.ShaderMaterial({
      transparent: true, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { deep: { value: new THREE.Color(0x1a4654) }, time: { value: 0 }, ice: { value: 0 } }]),
      vertexShader: `#include <fog_pars_vertex>
        varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `#include <fog_pars_fragment>
        uniform vec3 deep, top, horizon, sunDir, sunCol; uniform float time, night, ice, cover; uniform sampler2D tH; varying vec3 vW;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }
        float fw(vec2 p){ return noise(p)*.5+noise(p*2.07+7.)*.27+noise(p*4.3+13.)*.15+noise(p*8.9+3.)*.08; }
        // the surface: two long swells, wind chop drifting one way and fine ripples drifting another - never the same pattern twice
        float hgt(vec2 p){ return sin(dot(p,vec2(.86,.5))*.33+time*.85)*.2+sin(dot(p,vec2(-.42,.9))*.52-time*1.05)*.12+fw(p*.42+vec2(time*.11,time*.06))*1.15+fw(p*1.9-vec2(time*.21,-time*.15))*.3; }
        // what the water mirrors: the same sky, clouds included
        vec3 skyc(vec3 R){ vec3 c=mix(horizon,top,pow(max(R.y,0.),.42)); vec2 cuv=R.xz/(max(R.y,0.)+.22)*1.25+time*.005; float cl=fbm(cuv), dens=smoothstep(.62-cover*.3,.92-cover*.3,cl)*smoothstep(0.,.2,R.y);
          vec3 cc=mix(horizon*.5+top*.25,mix(vec3(1.),sunCol,.4),.72)*(1.-night*.82)+top*night*.6; return mix(c,cc,dens*.85); }
        void main(){ vec2 p=vW.xz; float dist=distance(cameraPosition,vW), icy=ice*(1.-smoothstep(27.,31.,distance(p,vec2(62.,-46.)))), e=.1+dist*.004, wv=(1.-icy*.95)*clamp(60./dist,.07,1.)*.3;
          float h0=hgt(p); vec3 n=normalize(vec3((h0-hgt(p+vec2(e,0.)))/e*wv, 1., (h0-hgt(p+vec2(0.,e)))/e*wv));
          vec3 V=normalize(cameraPosition-vW); float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 sky=skyc(R);
          float inMap=step(-190.,p.x)*step(p.x,446.)*step(-190.,p.y)*step(p.y,190.), dp=mix(4.,max(4.-texture2D(tH,(p+192.)/vec2(640.,384.)).r*8.,0.),inMap), day=.3+.7*(1.-night);
          // the body of the water: light passes through the shallows and is swallowed further out; crests let a little green light through
          vec3 body=mix(vec3(.2,.6,.56),deep,smoothstep(0.,3.2,dp))*day+vec3(.03,.14,.12)*smoothstep(.75,1.3,h0)*day*(1.-icy);
          float sd=max(dot(R,sunDir),0.); vec3 col=mix(body,sky,fr)+sunCol*(pow(sd,420.)*6.+pow(sd,48.)*.3)*(1.-night*.8);
          float fn=fw(p*1.5+vec2(time*.3,-time*.2))*2.-1., surf=clamp(smoothstep(.36,0.,dp-fn*.2+.06*sin(time*.9+p.x*.2+p.y*.13))*(.45+.55*fn)+smoothstep(.07,0.,dp),0.,1.)*(1.-icy);
          col=mix(col,vec3(.93,.97,1.)*day,surf*.85);
          float crk=smoothstep(.985,1.,sin(p.x*.31+sin(p.y*.17)*3.)*sin(p.y*.27+sin(p.x*.21)*3.)*.5+.5+.49*sin(p.x*1.7+p.y*2.3));
          vec3 icec=mix(vec3(.6,.74,.84),sky,.25+.5*fr)*(.4+.6*(1.-night))+vec3(.25)*crk+sunCol*pow(sd,90.)*.5*(1.-night);
          icec=mix(icec,vec3(.86,.9,.95)*(.5+.5*(1.-night)),.45+.3*smoothstep(.3,.7,sin(p.x*.9)*sin(p.y*.7)*.5+.5));
          col=mix(col,icec,icy); gl_FragColor=vec4(col,mix(clamp(mix(.5,.97,max(fr*1.4,smoothstep(0.,2.4,dp)))+surf*.5,0.,1.),.99,icy));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    { // how deep the water is, read by the shader from a small picture of the sea bed (2 m a dot, -4..4 m)
      const w = 320, h = 192, d = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = clamp((height(-192 + (i + .5) * 2, -192 + (j + .5) * 2) + 4) / 8, 0, 1) * 255;
      const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; mat.uniforms.tH = { value: t }; }
    Object.assign(mat.uniforms, { top: U.top, horizon: U.horizon, sunDir: U.sunDir, sunCol: U.sunCol, night: U.night, cover: U.cover });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), mat); this.scene.add(m); this.water = m;
  }
  buildSky(renderer) {
    this.skyU = { top: { value: new THREE.Color(0x2a62b0) }, horizon: { value: new THREE.Color(0xa9c4dc) }, sunDir: { value: new THREE.Vector3(.4, .8, .35).normalize() }, sunCol: { value: new THREE.Color(0xfff1dc) }, night: { value: 0 }, cover: { value: .5 }, aurora: { value: 0 }, time: this.uTime };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: `varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vDir; uniform vec3 top,horizon,sunDir,sunCol; uniform float night,time,cover,aurora;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }
        void main(){ vec3 d=normalize(vDir); float h=max(d.y,0.);
          vec3 col=mix(horizon,top,pow(h,.42));
          float s=max(dot(d,sunDir),0.); col+=sunCol*(pow(s,600.)*4.+pow(s,140.)*1.6+pow(s,24.)*.24+pow(s,4.)*.09)*(1.-night*.9);
          float m=max(dot(d,-sunDir),0.); col+=vec3(.82,.88,1.)*(smoothstep(.9990,.9994,m)*1.2+pow(m,60.)*.12)*night;
          vec2 uv=d.xz/(d.y+.12)*42.; vec2 id=floor(uv); float r=hash(id);
          col+=vec3(step(.985,r)*smoothstep(.4,0.,length(fract(uv)-.5))*(.5+.5*sin(time*2.+r*90.)))*night*smoothstep(0.,.3,d.y);
          if(aurora>.01){ float ax=atan(d.x,-d.z), cur=smoothstep(.04,.22,d.y)*(1.-smoothstep(.3,.8,d.y))*smoothstep(-.35,.45,-d.z+d.x*.3); // winter nights: curtains of northern light
            float fold=fbm(vec2(ax*2.3+time*.011,d.y*1.3+4.)), ray=.72+.28*sin(ax*24.+fbm(vec2(ax*5.,time*.04))*12.+d.y*4.);
            col+=mix(vec3(.12,1.,.5),vec3(.5,.28,1.),smoothstep(.18,.62,d.y+fold*.2-.1))*smoothstep(.4,.78,fold)*cur*ray*aurora*.75; }
          vec2 cuv=d.xz/(d.y+.22)*1.25+time*.005; float c=fbm(cuv), c2=fbm(cuv+sunDir.xz*.09);
          float dens=smoothstep(.62-cover*.3,.92-cover*.3,c)*smoothstep(.0,.2,d.y);
          float lit=clamp(.55+(c-c2)*3.2,0.,1.);
          vec3 cc=mix(horizon*.5+top*.25,mix(vec3(1.),sunCol,.4)*1.05,lit)*(1.-night*.82)+top*night*.6;
          col=mix(col,cc,dens*.9);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), mat); this.sky.frustumCulled = false;
    if (this.Q.high) { // one-time environment map from the daytime sky, for believable metal + soft fill light
      const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(this.sky); this.scene.environment = pm.fromScene(es, 0, 1, 3000).texture; pm.dispose();
    }
    this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog(0xa3bbcf, 30, 260);
    // the far shores: real mountains standing in the sea all round, lit by the same sun, paled by the air between (a ring of land 640 to 1300 m out)
    { const NA = 320, NR = 26, pos = [], idx = [], c = new THREE.Color(), TAU = Math.PI * 2;
      for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
        const a = i / NA * TAU, t = j / NR, r = 640 + 660 * t, x = Math.sin(a) * r, z = Math.cos(a) * r, env = Math.pow(Math.sin(Math.min(1, t * 1.2) * Math.PI), .8);
        const mass = smooth(.4, .6, fbm(x * .0012 + 5, z * .0012 + 9, 3)), rd = 1 - Math.abs(2 * fbm(x * .004 + 3, z * .004 + 7, 5) - 1), fine = fbm(x * .017 + 1, z * .017 + 4, 3);
        pos.push(x, -8 + env * (26 + 330 * mass) * (.2 + rd * rd * .85) + env * mass * fine * 26, z);
        if (j < NR && i < NA) { const k = j * (NA + 1) + i; idx.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); } }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.setIndex(idx); mg.computeVertexNormals();
      const col = [], nr = mg.attributes.normal; for (let k = 0; k < pos.length / 3; k++) { const h = pos[k * 3 + 1], up = Math.abs(nr.getY(k)), n = fbm(pos[k * 3] * .02, pos[k * 3 + 2] * .02, 2);
        c.setRGB(.3, .31, .3).lerp(_c2.setRGB(.13, .2, .12), smooth(95, 30, h + n * 40) * smooth(.5, .8, up)).lerp(_c2.setRGB(.46, .42, .34), smooth(9, 1, h)).lerp(_c2.setRGB(.95, .96, 1), smooth(125, 175, h + n * 50) * smooth(.45, .75, up)); col.push(c.r, c.g, c.b); }
      mg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, fog: false, side: THREE.DoubleSide }); this.mtnU = { amb: { value: 1 }, uHaze: { value: this.scene.fog.color }, uSnowM: SEA.snow };
      mm.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.mtnU); sh.vertexShader = 'varying float vMH;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMH = position.y;');
        sh.fragmentShader = 'uniform vec3 uHaze; uniform float uSnowM; varying float vMH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .93, .98), uSnowM * smoothstep(-20., 60., vMH) * .85);')
          .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, clamp(.34 + (length(vViewPosition) - 600.) / 1500. + .42 * (1. - smoothstep(0., 70., vMH)), 0., .93));\n#include <tonemapping_fragment>'); };
      this.mtn = new THREE.Mesh(mg, mm); this.mtn.frustumCulled = false; this.mtn.userData.noAO = true; this.scene.add(this.mtn); }
  }
  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x4a5a3a, 1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.scene.add(this.sun, this.sun.target);
    if (this.Q.shadows) {
      this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.radius = 2.5;
      Object.assign(s.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 240 }); s.bias = -.0005; s.normalBias = .35;
    }
    this.torch = new THREE.PointLight(0xffc58a, 0, 36, 1.2); this.scene.add(this.torch);
    this.lanternLight = new THREE.PointLight(0xffd27a, 0, 60, 1.2); this.scene.add(this.lanternLight);
  }
  // ---------------- trees: bark-textured trunks + alpha "leaf card" canopies, instanced per map cell ----------------
  buildTrees() {
    const R = this.rand, Q = this.Q, uT = this.uTime, T = { oak: [], pine: [], dead: [], bush: [] }, c = new THREE.Color();
    const KINDS = growTrees(Q.high), hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
    // x,z: where the detailed trees were last gathered around, y: how far out they reach. Trees inside the ring are drawn in full, the rest as their lighter far version.
    const NEAR = this.treeNear = { value: new THREE.Vector3(1e6, Q.high ? 50 : 30, 1e6) };
    const HIDE = 'if (distance(ip.xz, uNear.xz) < uNear.y) transformed = vec3(0.);';
    const sway = (LU, far) => sh => { NOFLIP(sh); sh.uniforms.uTime = uT; sh.uniforms.uNear = NEAR; Object.assign(sh.uniforms, LU);
      sh.fragmentShader = 'uniform float uLMix, uLSplit, uLSoft, uLSnow; uniform vec3 uLA, uLB; varying float vSeed, vLUp, vUvY;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float lum = dot(diffuseColor.rgb, vec3(.35, .55, .1)); vec3 sc = mix(uLA, uLB, smoothstep(uLSplit - uLSoft, uLSplit + uLSoft, vSeed));
        diffuseColor.rgb = mix(diffuseColor.rgb, sc * (.06 + lum * 2.2), uLMix);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .87, .95), min(1., uLSnow * 1.25) * smoothstep(.04, .2, lum + (fract(vSeed * 7.31) - .5) * .1) * smoothstep(-.25, .5, vLUp + vUvY * .5 - .2)); // snow lies on the upper, outer side of a bough
        diffuseColor.a *= 1. + clamp((vViewPosition.z - 16.) / 70., 0., 1.3);`); // far leaves keep their cover although their texture blurs
      sh.vertexShader = 'uniform float uTime, uBare; uniform vec3 uNear; attribute float aR; varying float vSeed, vLUp, vUvY;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vLUp = normal.y; vUvY = uv.y; vec4 ip = instanceMatrix * vec4(0., 0., 0., 1.); vSeed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453); float sk = position.y * .011;
        transformed.x += sin(uTime * 1.3 + ip.x * .21 + position.y * .7 + position.z) * sk + sin(uTime * 3.1 + aR * 40.) * .012 * uv.y; transformed.z += cos(uTime * 1.1 + ip.z * .23 + position.y * .6 + position.x) * sk + cos(uTime * 2.7 + aR * 33.) * .012 * uv.y;
        if (aR < uBare) transformed = vec3(0.); ${far ? HIDE : ''}`); };
    const leafMat = (key, U, far) => { const pine = key === 'pine', m = new THREE.MeshStandardMaterial({ map: NAT.leaf[key] || (pine ? TEX.pine : TEX.leaf), alphaTest: pine ? .3 : .38, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .74, envMapIntensity: .5 }); m.onBeforeCompile = sway(U, far); m.customProgramCacheKey = () => 'leaf' + (far ? 'F' : 'N'); return m; };
    const barkMat = (key, far) => { const b = NAT.bark[key] || TEX.bark, m = new THREE.MeshStandardMaterial({ map: b.map, normalMap: Q.high ? b.normalMap : null, roughness: .94, envMapIntensity: .4 }); if (!far) { m.onBeforeCompile = sh => CUTAWAY(sh); m.customProgramCacheKey = () => 'barkN'; } else { m.onBeforeCompile = sh => { sh.uniforms.uNear = NEAR; sh.vertexShader = 'uniform vec3 uNear;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vec4 ip = instanceMatrix * vec4(0., 0., 0., 1.); ${HIDE}`); }; m.customProgramCacheKey = () => 'barkF'; } snowy(m, .9); m.customProgramCacheKey = () => 'bark' + (far ? 'F' : 'N'); return m; };
    this.leafU = leafU(); this.pineU = leafU(); const LM = {}, BM = {}, DM = {};
    const leafOf = (key, far) => LM[key + far] || (LM[key + far] = leafMat(key, key === 'pine' ? this.pineU : this.leafU, far)), barkOf = (key, far) => BM[key + far] || (BM[key + far] = barkMat(key, far));
    const depthOf = key => DM[key] || (DM[key] = (() => { const U = key === 'pine' ? this.pineU : this.leafU, m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: NAT.leaf[key] || (key === 'pine' ? TEX.pine : TEX.leaf), alphaTest: .4 }); m.onBeforeCompile = sh => { sh.uniforms.uBare = U.uBare; sh.vertexShader = 'uniform float uBare; attribute float aR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n if (aR < uBare) transformed = vec3(0.);'); }; m.customProgramCacheKey = () => 'leafD'; return m; })());
    const clear = [[...PLACES.hollow, 22], [PLACES.crest[0], PLACES.crest[1], 17], [100, 76, 9], [-100, -47, 8], [34, 4, 10], [39, -39, 4]];
    for (const k in LANTERNS) clear.push([LANTERNS[k].x, LANTERNS[k].z, 7]); this.clear = clear;
    const free = (x, z) => clear.every(q => Math.hypot(x - q[0], z - q[1]) > q[2]);
    for (let i = 0; i < (Q.high ? 4200 : 2800); i++) {
      const x = (R() - .5) * 320, z = (R() - .5) * 320, h = height(x, z); if (h < .9 || pathDist(x, z, 5) < 3.8 || !free(x, z)) continue;
      const B = biome(x, z); if (1 - smooth(28, 46, dd(x, z, PLACES.village)) > .25 || B.hollow > .6) continue;
      const r = R(); let kind = null;
      if (B.marsh > .5) { if (r < .2) kind = 'dead'; else if (r < .26) kind = 'bush'; }
      else if (B.forest > .35) { if (r < .7 * B.forest) kind = R() < .82 ? 'pine' : 'oak'; else if (r < .8 * B.forest) kind = 'bush'; }
      else if (B.crest > .3) { if (r < .2 && h < 19) kind = 'pine'; }
      else if (r < .1) kind = R() < .6 ? 'oak' : R() < .6 ? 'pine' : 'bush';
      if (!kind) continue;
      const s = (kind === 'bush' ? .8 : .75) + R() * .65;
      if (kind === 'pine') c.setRGB(.8 + R() * .25, .95 + R() * .15, .95 + R() * .2); else if (R() < .12 && B.forest < .3) c.setRGB(1.7, 1.05 + R() * .3, .55); else c.setRGB(.85 + R() * .4, .95 + R() * .25, .7 + R() * .3);
      if (h > 15) c.lerp(_c2.setRGB(1.9, 2, 2.2), .55);
      const vi = Math.floor(hash(x, z) * KINDS[kind].length), V = KINDS[kind][vi], ss = kind === 'bush' ? s : .82 + (s - .75) * .55, tm = M(x, h - .12, z, ss, ss * (.92 + R() * .2), ss, R() * 6.3); if (B.village > .25 || pathDist(x, z) < 3.8 || NOTREE.some(q => Math.hypot(x - q[0], z - q[1]) < q[2])) continue; // new lanes, hamlets and story spots stay clear
      T[kind].push([tm, c.clone(), x, z, vi]); if (kind !== 'bush') this.addCol(x, z, Math.max(.3, V.radius * ss * 1.1 + .1));
    }
    { const R2 = rng(4711); for (let i = 0; i < (Q.high ? 2600 : 1700); i++) {
        const x = 226 + R2() * 216, z = (R2() - .5) * 360, h = height(x, z); if (h < .9 || h > 16 || pathDist(x, z) < 3.8) continue; const B = biome(x, z); if (B.village > .25) continue;
        const r = R2(), wood = fbm(x * .02 + 31, z * .02 + 17, 3); let kind = null;
        if (B.ash > .4) { if (r < .1) kind = 'dead'; else if (r < .15) kind = 'bush'; }
        else if (B.salt > .4) { if (r < .1) kind = 'pine'; else if (r < .16) kind = 'bush'; }
        else if (wood > .56) { if (r < .7) kind = R2() < .5 ? 'oak' : 'pine'; else if (r < .8) kind = 'bush'; }
        else if (r < .08) kind = R2() < .7 ? 'oak' : 'bush';
        if (!kind) continue; const s = kind === 'bush' ? .8 + R2() * .7 : kind === 'pine' ? .85 + R2() * .7 : .8 + R2() * .6; c.setRGB(.85 + R2() * .35, .95 + R2() * .2, .75 + R2() * .3);
        const vi = Math.floor(hash(x, z) * KINDS[kind].length), V = KINDS[kind][vi], ss = kind === 'bush' ? s : .82 + (s - .8) * .55;
        T[kind].push([M(x, h - .12, z, ss, ss * (.92 + R2() * .2), ss, R2() * 6.3), c.clone(), x, z, vi]); if (kind !== 'bush') this.addCol(x, z, Math.max(.3, V.radius * ss * 1.1 + .1));
      } }
    // far versions: instanced per map cell, never casting shadows; near versions: one refillable batch per tree shape
    const trunkTint = new THREE.Color(), sets = this.treeSets = [];
    for (const kind in T) KINDS[kind].forEach((V, vi) => {
      const all = T[kind].filter(e => e[4] === vi); if (!all.length) return; const sp = V.spec, tint = kind === 'dead' ? [.62, .6, .6] : kind === 'bush' ? [.8, .8, .78] : [1, 1, 1];
      for (let cx = 0; cx < 6; cx++) for (let cz = 0; cz < 4; cz++) {
        const list = all.filter(e => Math.min(5, Math.max(0, Math.floor((e[2] + 192) / 107))) === cx && Math.min(3, Math.max(0, Math.floor((e[3] + 192) / 96))) === cz); if (!list.length) continue;
        const tm = new THREE.InstancedMesh(V.trunkFar, barkOf(sp.bark, 'F'), list.length); list.forEach((e, i) => { tm.setMatrixAt(i, e[0]); tm.setColorAt(i, trunkTint.setRGB(tint[0], tint[1], tint[2])); }); tm.computeBoundingSphere(); tm.userData.noAO = true; this.scene.add(tm);
        if (V.leafFar) { const lm = new THREE.InstancedMesh(V.leafFar, leafOf(sp.leaf, 'F'), list.length); list.forEach((e, i) => { lm.setMatrixAt(i, e[0]); lm.setColorAt(i, e[1]); }); lm.computeBoundingSphere(); this.scene.add(lm); }
      }
      const cap = Math.min(all.length, Q.high ? 260 : 110), tn = new THREE.InstancedMesh(V.trunk, barkOf(sp.bark, ''), cap); tn.castShadow = tn.receiveShadow = true; tn.count = 0; tn.frustumCulled = false; this.scene.add(tn);
      for (let i = 0; i < cap; i++) tn.setColorAt(i, trunkTint.setRGB(tint[0], tint[1], tint[2]));
      let ln = null; if (V.leaf) { ln = new THREE.InstancedMesh(V.leaf, leafOf(sp.leaf, ''), cap); ln.castShadow = true; ln.customDepthMaterial = depthOf(sp.leaf); ln.count = 0; ln.frustumCulled = false; ln.setColorAt(0, trunkTint); this.scene.add(ln); }
      sets.push({ all, tn, ln, cap });
    });
    this.leafMats = Object.values(LM);
  }
  // the detailed trees are the ones around the player; they are gathered again whenever the player has walked a few metres
  gatherTrees(px, pz) {
    const N = this.treeNear.value, r2 = N.y * N.y; N.x = px; N.z = pz; const fx = Math.fround(px), fz = Math.fround(pz);
    for (const S of this.treeSets) {
      let n = 0; for (const e of S.all) { const el = e[0].elements, dx = Math.fround(el[12]) - fx, dz = Math.fround(el[14]) - fz; if (dx * dx + dz * dz >= r2 || n >= S.cap) continue; S.tn.setMatrixAt(n, e[0]); if (S.ln) { S.ln.setMatrixAt(n, e[0]); S.ln.setColorAt(n, e[1]); } n++; }
      S.tn.count = n; S.tn.instanceMatrix.needsUpdate = true; if (S.ln) { S.ln.count = n; S.ln.instanceMatrix.needsUpdate = true; S.ln.instanceColor.needsUpdate = true; }
    }
  }
  buildRocks() {
    const R = this.rand, c = new THREE.Color(), geos = [rockGeo(1), rockGeo(7.3), rockGeo(13.9)].map(g => boxUV(g, 1.3)), lists = [[], [], []];
    const mat = snowy(new THREE.MeshStandardMaterial({ map: TEX.rock.map, normalMap: this.Q.high ? TEX.rock.normalMap : null, roughness: .93 }));
    const free = (x, z) => this.clear.every(q => Math.hypot(x - q[0], z - q[1]) > q[2]);
    for (let i = 0; i < 900; i++) {
      const x = (R() - .5) * 320, z = (R() - .5) * 320, h = height(x, z), B = biome(x, z);
      if (h < .2 || pathDist(x, z, 5) < 2.8 || 1 - smooth(28, 46, dd(x, z, PLACES.village)) > .3 || !free(x, z)) continue;
      const rocky = B.crest > .2 || (B.hollow > .05 && B.hollow < .8); if (!rocky && R() > .25) continue;
      const s = (rocky ? 1.2 : .6) + R() * R() * (rocky ? 4.5 : 2.4); c.setHSL(.6, .03 + B.hollow * .25, .75 + R() * .3); if (h > 17) c.lerp(_c2.setRGB(1.7, 1.8, 2), .5);
      const rk = [M(x, h + s * .05, z, s * (1 + R() * .5), s * (.7 + R() * .6), s * (1 + R() * .5), R() * 6.3, R() * .3, R() * .3), c.clone()]; if (B.village > .3 || pathDist(x, z) < 2.8) continue;
      lists[i % 3].push(rk);
      if (s > 1) this.addCol(x, z, s * .5);
    }
    { const R2 = rng(815); for (let i = 0; i < 520; i++) { const x = 228 + R2() * 214, z = (R2() - .5) * 360, h = height(x, z), B = biome(x, z); if (h < .2 || pathDist(x, z) < 2.8 || B.village > .3) continue; const rocky = B.salt > .3 || x > 392; if (!rocky && R2() > .22) continue;
        const sz = (rocky ? 1 : .6) + R2() * R2() * (rocky ? 3.6 : 2.2); c.setHSL(.58, .04, .7 + R2() * .3); lists[i % 3].push([M(x, h + sz * .05, z, sz * (1 + R2() * .5), sz * (.7 + R2() * .6), sz * (1 + R2() * .5), R2() * 6.3, R2() * .3, R2() * .3), c.clone()]); if (sz > 1) this.addCol(x, z, sz * .5); } }
    this.rockGeos = geos; this.rockMat = mat;
    let sGeos = geos, sMat = mat; // scattered rocks: the modelled ones with their photo surface when they loaded
    if (NAT.rocks) { sGeos = NAT.rocks; sMat = NAT.rockMat.clone(); sMat.side = THREE.FrontSide; sMat.envMapIntensity = .5; if (!this.Q.high) sMat.normalMap = null; snowy(sMat); }
    // one batch per rock shape and map cell, so rocks behind the camera cost nothing
    const _v = new THREE.Vector3(); lists.forEach((list, k) => { for (let cx = 0; cx < 6; cx++) for (let cz = 0; cz < 4; cz++) {
      const part = list.filter(e => { _v.setFromMatrixPosition(e[0]); return Math.min(5, Math.max(0, Math.floor((_v.x + 192) / 107))) === cx && Math.min(3, Math.max(0, Math.floor((_v.z + 192) / 96))) === cz; }); if (!part.length) continue;
      const m = new THREE.InstancedMesh(sGeos[k % sGeos.length], sMat, part.length); part.forEach((e, i) => { m.setMatrixAt(i, e[0]); m.setColorAt(i, e[1]); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); } });
    // glowing mushrooms + crystals
    const shrooms = [], cry = [], glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const inst = (geo, list) => { const m = new THREE.InstancedMesh(geo, glowMat, list.length); list.forEach((e, i) => { m.setMatrixAt(i, e[0]); m.setColorAt(i, e[1]); }); m.frustumCulled = false; this.scene.add(m); };
    for (let i = 0; i < 900 && shrooms.length < 140; i++) {
      const x = PLACES.wood[0] + (R() - .5) * 120, z = PLACES.wood[1] + (R() - .5) * 120, h = height(x, z); if (h < 1 || biome(x, z).forest < .5 || pathDist(x, z) < 1.5) continue;
      c.setHex(R() < .7 ? 0x3fd9b8 : 0x7f8bef).multiplyScalar(.8); const s = .14 + R() * .16; shrooms.push([M(x, h + s * .35, z, s, s * .55, s), c.clone()]);
    }
    inst(GEO.rock, shrooms);
    const addCry = (x, z, big) => {
      const h = height(x, z), n = 2 + Math.floor(R() * 3); c.setHex(R() < .5 ? 0xa57cf0 : 0x6fc8f0);
      for (let k = 0; k < n; k++) { const s = (big ? 1 : .5) * (.5 + R() * .9); cry.push([M(x + (R() - .5) * 1.3, h + s * .8, z + (R() - .5) * 1.3, s * .55, s * 2.8, s * .55, R() * 6, (R() - .5) * .8, (R() - .5) * .8), c.clone()]); }
      if (big) { const g = glowSprite(c.getHex(), 8, .4); g.position.set(x, h + 2, z); this.scene.add(g); this.addCol(x, z, .9); }
    };
    for (let i = 0; i < 34; i++) { const a = R() * 6.3, r = 6 + R() * 26; addCry(PLACES.hollow[0] + Math.sin(a) * r, PLACES.hollow[1] + Math.cos(a) * r, r > 16 && r < 22 || i < 5); }
    for (let i = 0; i < 9; i++) { const a = R() * 6.3, r = 18 + R() * 16; addCry(PLACES.crest[0] + Math.sin(a) * r, PLACES.crest[1] + Math.cos(a) * r, i < 3); }
    inst(new THREE.CylinderGeometry(.12, .5, 1, 6), cry);
  }
  buildStructures() {
    const ST = new Batch(.3), CB = new Batch(.4), SH = new Batch(.5), WD = new Batch(.45), PL = new Batch(.28), RF = new Batch(.4), IR = new Batch(.8), RK = new Batch(.5), G = [], sc = this.scene, R = this.rand;
    const put = (b, geo, hex, P, L) => b.add(geo, hex, P ? P.clone().multiply(L) : L);
    const glow = (hex, P, L) => { const g = GEO.box.toNonIndexed(); g.applyMatrix4(P ? P.clone().multiply(L) : L); const n = g.attributes.position.count, a = new Float32Array(n * 3); _c.set(hex); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); G.push(g); };
    const W = 0x6b5a48, Wd = 0x4a3b2c;
    buildVillage(this, { ST, CB, SH, WD, PL, RF, IR, RK, put, glow });
    const vy = 3.4;
    // farm field + fence
    for (let i = 0; i < 6; i++) put(WD, GEO.box, 0x4a3828, null, M(-32, vy + .08, -22 + i * 1.6, 9, .22, .9));
    for (let i = 0; i < 8; i++) for (const z of [-24, -12]) put(WD, GEO.box, W, null, M(-37.5 + i * 1.6, vy + .55, z, .14, 1.1, .14, i));
    for (const z of [-24, -12]) for (const y of [.45, .85]) put(WD, GEO.box, W, null, M(-32, vy + y, z, 11.4, .1, .08)); for (const z of [-24, -12]) this.addBox(-32, z, 5.75, .12, 0, vy + 1);
    // Stormcrest ruins
    const [cx, cz] = PLACES.crest, cy = height(cx, cz);
    put(ST, GEO.cyl, 0xb8b8c4, null, M(cx, cy - .15, cz, 28, .6, 28)); put(ST, GEO.cyl, 0xd0d0dc, null, M(cx, cy + .1, cz, 12.5, .5, 12.5));
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283 + .26, x = cx + Math.sin(a) * 13.5, z = cz + Math.cos(a) * 13.5; if (Math.abs(Math.sin(a)) < .3) continue;
      const hh = i % 3 === 0 ? 2 + R() * 1.5 : 5.8; put(ST, GEO.cyl, 0xd8d8e4, null, M(x, cy + hh / 2 + .2, z, 1.25, hh, 1.25, 0, i % 3 === 0 ? .06 : 0)); put(ST, GEO.box, 0xc8c8d4, null, M(x, cy + .35, z, 1.9, .5, 1.9));
      if (hh > 5) { put(ST, GEO.box, 0xc8c8d4, null, M(x, cy + hh + .4, z, 1.8, .45, 1.8)); if (i % 2) put(ST, GEO.box, 0xc0c0cc, null, M(cx + Math.sin(a + .26) * 13.5, cy + hh + .85, cz + Math.cos(a + .26) * 13.5, 7.2, .5, 1.3, a + .26 + Math.PI / 2)); } this.addCol(x, z, .85);
    }
    // standing stones around the Whisperwood + Mistmoor lanterns
    const sg = rockGeo(4.4, 2, 1);
    for (const k of ['wood', 'marsh']) for (let i = 0; i < 7; i++) {
      const L = LANTERNS[k], a = i / 7 * 6.283 + .4, x = L.x + Math.sin(a) * 5.5, z = L.z + Math.cos(a) * 5.5, hh = 2.2 + R() * 2;
      put(RK, sg, k === 'wood' ? 0xd8e4d4 : 0xd0d8c4, null, M(x, height(x, z) + hh * .35, z, 1.3, hh, .9, a, R() * .2 - .1, R() * .2 - .1)); this.addCol(x, z, .6);
    }
    // lake pier
    const [lx, lz] = PLACES.lake, dx = -.96, dz = .27, ry = Math.atan2(-dz, dx);
    for (let i = 0; i < 14; i++) put(WD, GEO.box, i % 2 ? W : 0x7a6652, null, M(lx + dx * (14.4 + i * .8), .58, lz + dz * (14.4 + i * .8), .74, .1, 1.9, ry));
    for (const r of [15, 19, 23]) for (const s of [-1, 1]) put(WD, GEO.cyl, Wd, null, M(lx + dx * r - dz * s * .9, .1, lz + dz * r + dx * s * .9, .22, 1.9, .22));
    for (const [b, k] of [[ST, 'stone'], [CB, 'cobble'], [SH, 'shingle'], [WD, 'wood'], [PL, 'plaster'], [RF, 'thatch'], [IR, 'iron'], [RK, 'rock']]) { if (!b.g.length) continue; const m = b.build(this.mat[k]); m.castShadow = m.receiveShadow = true; sc.add(m); }
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true }); sc.add(new THREE.Mesh(mergeGeometries(G.map(g => g.index ? g.toNonIndexed() : g)), this.glowMat));
  }
  // chimney smoke: a handful of soft puffs per chimney in one draw call, each fading as it rises
  buildSmoke() {
    const n = this.smokes.length * 6, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    this.smoke = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.1, map: glowTex(), transparent: true, depthWrite: false, vertexColors: true, sizeAttenuation: true })); this.smoke.frustumCulled = false; this.scene.add(this.smoke);
  }
  buildLanterns() {
    for (const id in LANTERNS) {
      const L = LANTERNS[id], g = new THREE.Group(), b = new Batch(.5), ir = new Batch(.8);
      b.add(GEO.cyl, 0xcfcac4, M(0, .25, 0, 3, .5, 3)).add(GEO.cyl, 0xd8d4ce, M(0, .7, 0, 2.2, .4, 2.2)).add(GEO.cyl, 0xc4c0ba, M(0, 2, 0, .95, 2.4, .95)).add(GEO.cyl, 0xd8d4ce, M(0, 3.3, 0, 1.7, .25, 1.7));
      for (let i = 0; i < 4; i++) ir.add(GEO.box, 0x55555c, M(Math.sin(i * 1.571 + .785) * .68, 4.1, Math.cos(i * 1.571 + .785) * .68, .09, 1.5, .09));
      ir.add(GEO.cyl, 0x55555c, M(0, 4.9, 0, 1.6, .12, 1.6)).add(GEO.cone, 0x4a4a52, M(0, 5.35, 0, 1.5, .8, 1.5));
      const base = b.build(this.mat.stone), cage = ir.build(this.mat.iron); base.castShadow = base.receiveShadow = cage.castShadow = true; g.add(base, cage);
      const crystal = new THREE.Mesh(GEO.oct, new THREE.MeshBasicMaterial({ color: 0x3a2f55 })); crystal.scale.set(.75, 1.15, .75); crystal.position.y = 4.1; g.add(crystal);
      const glow = glowSprite(0xffc46a, 13, 0); glow.position.y = 4.1; g.add(glow);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.25, .7, 90, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      beam.position.y = 50; g.add(beam);
      g.position.set(L.x, height(L.x, L.z) - .1, L.z); g.scale.setScalar(L.s); this.scene.add(g); this.addCol(L.x, L.z, 1.6 * L.s);
      this.lanterns[id] = { g, crystal, glow, beam, lit: false, k: 0, x: L.x, z: L.z };
    }
  }
  setLit(id, lit, instant) { const L = this.lanterns[id]; L.lit = lit; if (instant) L.k = lit ? 1 : 0; }
  buildMotes() {
    const n = this.Q.high ? 260 : 130, pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = Math.random() * 50;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.moteU = { cam: { value: new THREE.Vector3() }, time: this.uTime, size: { value: 60 }, color: { value: new THREE.Color(0xffffff) }, opacity: { value: .3 } };
    this.motes = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.moteU,
      vertexShader: `uniform vec3 cam; uniform float time,size; varying float vA;
        void main(){ vec3 p=position; p.y+=sin(time*.6+position.x*3.)*.7; p.x+=sin(time*.3+position.z*2.)*1.4; p.z+=cos(time*.25+position.x*2.)*1.4;
          vec3 rel=mod(p-cam+vec3(25.,6.,25.),vec3(50.,12.,50.))-vec3(25.,6.,25.);
          vec4 mv=viewMatrix*vec4(cam+rel,1.); gl_Position=projectionMatrix*mv;
          vA=(.45+.55*sin(time*2.3+position.y*40.))*smoothstep(25.,14.,length(rel))*smoothstep(3.,8.,-mv.z); gl_PointSize=min(size/max(-mv.z,1.),size*.11); }`,
      fragmentShader: `uniform vec3 color; uniform float opacity; varying float vA;
        void main(){ float a=smoothstep(.5,0.,length(gl_PointCoord-.5)); gl_FragColor=vec4(color*a*a*vA*opacity,1.); }`,
    })); this.motes.frustumCulled = false; this.scene.add(this.motes);
  }
  buildFall() {
    const n = this.Q.high ? 900 : 450, pos = new Float32Array(n * 3), seed = new Float32Array(n); for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * 44; pos[i * 3 + 1] = Math.random() * 16; pos[i * 3 + 2] = Math.random() * 44; seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.fallU = { cam: { value: new THREE.Vector3() }, time: this.uTime, size: { value: 60 }, speed: { value: 1 }, sway: { value: 1 }, colA: { value: new THREE.Color() }, colB: { value: new THREE.Color() }, opacity: { value: 0 } };
    this.fall = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.fallU,
      vertexShader: `uniform vec3 cam; uniform float time,size,speed,sway; attribute float seed; varying float vA, vS;
        void main(){ vec3 p=position; p.y-=time*speed*(.7+.6*seed); p.x+=sin(time*(.5+seed)+position.z*3.)*sway+time*.35*sway; p.z+=cos(time*(.4+seed*.7)+position.x*3.)*sway;
          vec3 rel=mod(p-cam+vec3(22.,8.,22.),vec3(44.,16.,44.))-vec3(22.,8.,22.);
          vec4 mv=viewMatrix*vec4(cam+rel,1.); gl_Position=projectionMatrix*mv; vS=seed;
          vA=smoothstep(22.,14.,length(rel.xz))*smoothstep(1.2,3.,-mv.z); gl_PointSize=size*(.55+.9*seed)/max(-mv.z,1.); }`,
      fragmentShader: `uniform vec3 colA,colB; uniform float opacity; varying float vA, vS;
        void main(){ float a=smoothstep(.5,.18,length(gl_PointCoord-.5)); gl_FragColor=vec4(mix(colA,colB,vS),a*vA*opacity); }`,
    })); this.fall.frustumCulled = false; this.fall.visible = false; this.scene.add(this.fall);
  }
  // a season's look: the numbers of LOOK0, changed where the season differs. It fades in over a few seconds unless instant.
  setLook(L, instant) { this.lookT = { ...LOOK0, ...L }; if (instant) this.look = JSON.parse(JSON.stringify(this.lookT)); }
  applyLook(dt, night) {
    const C = this.look, T = this.lookT, k = Math.min(1, dt * .45);
    if (C !== T) for (const key in LOOK0) { if (Array.isArray(C[key])) lerpA(C[key], T[key], k); else C[key] += (T[key] - C[key]) * k; }
    SEA.snow.value = this.inside ? 0 : C.snow; SEA.grassT.value.fromArray(C.grass); SEA.grow.value = C.grow; this.grassMat.color.fromArray(C.blade);
    const L = this.leafU, P = this.pineU; L.uLMix.value = C.leafMix; L.uLA.value.fromArray(C.leafA); L.uLB.value.fromArray(C.leafB); L.uLSplit.value = C.split; L.uLSoft.value = C.soft; L.uLSnow.value = C.leafSnow; P.uLSnow.value = C.pineSnow;
    L.uBare.value = C.bare * .94; this.water.material.uniforms.ice.value = C.ice;
    const F = this.fallU, dimF = 1 - night * .5; this.fall.visible = C.fall > .02 && !this.inside; F.opacity.value = C.fall; F.colA.value.fromArray(C.fallA).multiplyScalar(dimF); F.colB.value.fromArray(C.fallB).multiplyScalar(dimF); F.size.value = C.fallSize * (this.px || 1); F.speed.value = C.fallSpeed; F.sway.value = C.fallSway;
  }
  // ---------------- grass: dense textured tufts, generated in 16 m chunks around the player ----------------
  initGrass() {
    const P = [], U = [], N = [], I = [];
    for (let k = 0; k < 3; k++) { const a = k * 1.047 + .3, cx = Math.cos(a) * .5, cz = Math.sin(a) * .5, o = k * 4; P.push(-cx, 0, -cz, cx, 0, cz, cx, .62, cz, -cx, .62, -cz); U.push(0, 0, 1, 0, 1, 1, 0, 1); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    this.grassR = this.Q.high ? 46 : 32; this.grassU = { uCam: { value: new THREE.Vector3() }, uR: { value: this.grassR } };
    const mat = new THREE.MeshStandardMaterial({ map: TEX.blade, alphaTest: .3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .4 }), uT = this.uTime, GU = this.grassU;
    mat.onBeforeCompile = sh => {
      NOFLIP(sh, 1.1, .9); sh.uniforms.uTime = uT; sh.uniforms.uCam = GU.uCam; sh.uniforms.uR = GU.uR; sh.uniforms.uGrow = SEA.grow;
      sh.vertexShader = 'uniform float uTime, uR, uGrow; uniform vec3 uCam; varying float vGust;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip = instanceMatrix * vec4(0., 0., 0., 1.); float wv = position.y;
        transformed.x += (sin(uTime * 1.7 + ip.x * .4 + ip.z * .3) * .16 + sin(uTime * .6 + ip.x * .05) * .1) * wv; transformed.z += cos(uTime * 1.3 + ip.z * .35) * .12 * wv;
        float gust = sin(uTime * .8 + ip.x * .11 + ip.z * .07 + sin(ip.z * .05 + uTime * .23) * 2.) * .5 + .5; gust *= gust * gust; transformed.x += gust * .2 * wv; transformed.z += gust * .12 * wv; vGust = gust * wv;
        transformed.y *= uGrow; transformed *= 1. - smoothstep(uR * .7, uR, distance(ip.xz, uCam.xz));`);
      sh.fragmentShader = 'varying float vGust;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 1. + vGust * .2;');
    };
    snowy(mat, 1);
    this.grassGeo = g; this.grassMat = mat; this.chunks = new Map(); this.gq = [];
  }
  buildChunk(cx, cz) {
    const S = 16, R = rng((cx * 73856093) ^ (cz * 19349663) ^ 0x5bd1), n = Math.round(S * S * (this.Q.high ? 3.4 : 1.5)), list = [], c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = (cx + R()) * S, z = (cz + R()) * S, h = height(x, z), r1 = R(), r2 = R(), r3 = R(); if (h < .5 || h > 17.5) continue;
      const pd = pathDist(x, z); if (pd < 1.7 + r1 * .8 || Math.hypot(x, z) < 16.6) continue;
      const B = biome(x, z); if (B.hollow > .45 || (B.crest > .55 && r1 < .75) || (B.forest > .5 && r1 < .35)) continue;
      if (Math.abs(height(x + .7, z) - h) + Math.abs(height(x, z + .7) - h) > .95) continue;
      const tall = B.marsh > .4 ? 1.9 : B.forest > .5 ? .8 : 1, s = (.55 + r2 * .65);
      c.setRGB(1.0, 1.0, .9).lerp(_c2.setRGB(.6, .78, .62), B.forest * .9).lerp(_c2.setRGB(1.0, .92, .6), B.marsh * .9).multiplyScalar(.8 + r3 * .4);
      list.push(M(x, h - .04, z, s, s * tall * (.6 + r3 * .7), s, r1 * 6.3), c.clone());
    }
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(this.grassGeo, this.grassMat, list.length / 2); for (let i = 0; i < list.length; i += 2) { m.setMatrixAt(i / 2, list[i]); m.setColorAt(i / 2, list[i + 1]); }
    m.receiveShadow = true; m.frustumCulled = true; m.computeBoundingSphere(); this.scene.add(m); return m;
  }
  updateGrass(px, pz) {
    const S = 16, R = this.grassR, cx0 = Math.floor(px / S), cz0 = Math.floor(pz / S), k = Math.ceil(R / S); this.grassU.uCam.value.set(px, 0, pz);
    if (cx0 !== this.gcx || cz0 !== this.gcz) {
      this.gcx = cx0; this.gcz = cz0; this.gq.length = 0;
      for (const [key, m] of this.chunks) { const [x, z] = key.split(',').map(Number); if (Math.abs(x - cx0) > k + 1 || Math.abs(z - cz0) > k + 1) { if (m) { this.scene.remove(m); m.dispose(); } this.chunks.delete(key); } }
      for (let x = cx0 - k; x <= cx0 + k; x++) for (let z = cz0 - k; z <= cz0 + k; z++) if (!this.chunks.has(x + ',' + z) && Math.hypot((x + .5) * S - px, (z + .5) * S - pz) < R + S) this.gq.push([x, z]);
      this.gq.sort((a, b) => Math.hypot(b[0] - cx0, b[1] - cz0) - Math.hypot(a[0] - cx0, a[1] - cz0));
    }
    for (let i = 0; i < 2 && this.gq.length; i++) { const [x, z] = this.gq.pop(); this.chunks.set(x + ',' + z, this.buildChunk(x, z)); }
  }
  // hour 0..24, gloom 0..1 (inside an unlit region), mist 0..1 (marsh), cam + player positions
  update(dt, hour, gloom, mist, cam, px, py, pz) {
    this.uTime.value += dt; const T = this.uTime.value;
    if (this.treeSets && Math.hypot(px - this.treeNear.value.x, pz - this.treeNear.value.z) > 6) this.gatherTrees(px, pz);
    { const ins = !!this.inside; if (ins !== this._ins) { this._ins = ins; this.scene.background = ins ? this.inBg : null; this.sky.visible = this.mtn.visible = this.motes.visible = this.smoke.visible = !ins; if (ins) this.fall.visible = false; } }
    let i = 0; while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++;
    const A = KEYS[i], Bk = KEYS[i + 1], t = clamp((hour - A[0]) / (Bk[0] - A[0]), 0, 1), U = this.skyU;
    const LK = this.look, cover = U.cover.value = clamp(.42 + LK.cover + .3 * Math.sin(T * .011) + .15 * Math.sin(T * .037 + 2) + gloom * .5 + mist * .25, 0, 1), dim = 1 - cover * .35;
    U.top.value.lerpColors(A[1], Bk[1], t).lerp(_c.setHex(0x55606c), cover * .35 * (1 - A[7])).lerp(GLOOM_TOP, gloom * .75);
    U.horizon.value.lerpColors(A[2], Bk[2], t).lerp(GLOOM_FOG, gloom * .75); _c.fromArray(LK.sky); U.top.value.multiply(_c); U.horizon.value.multiply(_c);
    const night = this.night = lerp(A[7], Bk[7], t); U.night.value = night;
    const fog = this.scene.fog; fog.color.lerpColors(A[3], Bk[3], t).multiply(_c.fromArray(LK.fog)).lerp(GLOOM_FOG, gloom * .8);
    fog.near = lerp(lerp(55, 8, mist), 6, gloom * .8) * (1 - cover * .5); fog.far = lerp(lerp(360, 125, mist), 100, gloom * .85) * (1 - night * .15) * (1 - cover * .3) * LK.fogMul; fog.near *= LK.fogMul;
    const a = (hour - 5.5) / 14 * Math.PI, sx = Math.cos(a), sy = Math.sin(a), k = sy > 0 ? 1 : -1;
    const sl = sy > 0 ? sy * (1 - .55 * LK.low) : sy; // winter: the sun stays low and the shadows long
    U.sunDir.value.set(sx * .9, sl, .35).normalize(); _p.set(sx * .9 * k, sl * k, .35).normalize();
    this.sun.color.lerpColors(A[4], Bk[4], t).multiply(_c.fromArray(LK.light)); U.sunCol.value.copy(this.sun.color); this.applyLook(dt, night);
    this.sun.intensity = lerp(A[5], Bk[5], t) * smooth(0, .16, _p.y) * (1 - gloom * .45) * dim;
    this.sun.target.position.set(px, py, pz); this.sun.position.set(px + _p.x * 100, py + _p.y * 100, pz + _p.z * 100);
    this.hemi.intensity = lerp(A[6], Bk[6], t) * (1 - gloom * .12) * (this.Q.high ? 1.75 : 2.9) + night * gloom * .5;
    this.hemi.color.copy(U.top.value).lerp(_c.setHex(0xffffff), .5 - .28 * LK.snow); U.aurora.value = night * LK.snow; // over snow the sky light stays blue: blue shadows beside sunlit white this.hemi.groundColor.copy(fog.color).multiplyScalar(.45);
    this.scene.environmentIntensity = lerp(.75, .16, night) * (1 - gloom * .45) * dim;
    this.water.material.uniforms.time.value = T; this.mtnU.amb.value = lerp(1, .22, night) * (1 - gloom * .5);
    this.sky.position.copy(cam); this.mtn.position.set(cam.x * .9, 0, cam.z * .9);
    const dark = clamp(night + gloom * .7, 0, 1);
    this.torch.position.set(px, py + 5, pz); this.torch.intensity = dark * 24;
    this.glowMat.color.setScalar(.12 + dark * 1.2);
    for (const s of this.lamps) s.material.opacity = dark * .75;
    { const P = this.smoke.geometry.attributes.position, C = this.smoke.geometry.attributes.color, g = .6 - dark * .42;
      for (let i = 0; i < P.count; i++) { const b = this.smokes[i / 6 | 0], age = (T * .16 + (i % 6) / 6 + (i / 6 | 0) * .37) % 1, wob = Math.sin(T * .7 + i * 2.1) * .35 * age;
        P.setXYZ(i, b[0] + age * 1.9 + wob, b[1] + age * 4.6, b[2] + age * .8 + Math.cos(T * .5 + i) * .25 * age); C.setXYZW(i, g, g, g * 1.03, Math.sin(Math.PI * Math.min(1, age * 1.15)) * .3 * (1 - age * .5)); }
      P.needsUpdate = C.needsUpdate = true; }
    let best = null, bd = 1e9;
    for (const id in this.lanterns) {
      const L = this.lanterns[id]; L.k = clamp(L.k + (L.lit ? dt * .5 : -dt), 0, 1);
      L.crystal.material.color.setHex(0x3a2f55).lerp(_c.setHex(0xffe2a0), L.k); L.crystal.rotation.y += dt * (.3 + L.k);
      L.crystal.position.y = 4.1 + Math.sin(T * 1.5 + L.x) * .08 * L.k;
      L.glow.material.opacity = L.k * (.75 + .15 * Math.sin(T * 2 + L.z)) * (.45 + .55 * this.night) * (.2 + .8 * smooth(6, 20, Math.hypot(cam.x - L.x, cam.z - L.z))); // a glow you stand inside would wash the whole picture out L.beam.material.opacity = L.k * (.08 + dark * .12);
      const d = Math.hypot(px - L.x, pz - L.z); if (L.k > 0 && d < bd) { bd = d; best = L; }
    }
    if (best && bd < 70) { this.lanternLight.position.set(best.x, best.g.position.y + 4.5 * best.g.scale.y, best.z); this.lanternLight.intensity = best.k * (6 + dark * 18); } else this.lanternLight.intensity = 0;
    if (this.inside) { // indoors: a dark surround, steady warm light from above, the hearth as the lamp, and walls that step aside for the camera
      const rm = this.inside, fog = this.scene.fog; fog.color.copy(this.inBg); fog.near = 20; fog.far = 52;
      this.sun.color.setHex(0xfff0dc); this.sun.intensity = 1.7; this.sun.target.position.set(px, py, pz); this.sun.position.set(px + 16, py + 60, pz + 24);
      this.hemi.intensity = this.Q.high ? 2 : 3; this.hemi.color.setHex(0xffeccc); this.hemi.groundColor.setHex(0x5a4634); this.scene.environmentIntensity = .35;
      this.torch.position.set(px, py + 3.4, pz); this.torch.intensity = 9;
      this.lanternLight.position.set(rm.x + rm.fire[0], FLOOR + 1.1, rm.z + rm.fire[1]); this.lanternLight.intensity = 34 + Math.sin(T * 9) * 5 + Math.sin(T * 23.7) * 3;
      this.roomWin.color.setHex(0xd6eaff).lerp(_c.setHex(0x1a2238), night);
      for (const w of rm.walls) w.g.visible = (cam.x - rm.x - w.px) * w.nx + (cam.z - rm.z - w.pz) * w.nz > 0;
      return;
    }
    const mu = this.moteU, pxs = this.px || 1; mu.cam.value.copy(cam);
    if (gloom > .3) { mu.color.value.setHex(0xa070ff); mu.opacity.value = .55 * gloom; mu.size.value = 70 * pxs; }
    else if (night > .5) { mu.color.value.setHex(0xd6ff6a); mu.opacity.value = .95 * night; mu.size.value = 85 * pxs; }
    else { mu.color.value.fromArray(LK.mote); mu.opacity.value = LK.moteO; mu.size.value = 40 * pxs; }
    this.updateGrass(px, pz);
  }
}
