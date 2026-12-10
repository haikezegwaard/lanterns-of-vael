// Seasonal co-op. In December and January Brindel keeps Midwinter: the Company fetches a fir from the Whisperwood,
// sets it up in the square and decorates it together. Every decoration is a deed in the Company's chronicle, so the tree
// grows for the whole family, also when you play apart; the more decorations, the more the village itself lights up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G } from './state.js';
import { HOUSES } from './data.js';
import { height, glowSprite, glowTex, GEO } from './world.js';
import * as CO from './company.js';

const now = new Date(), forced = new URLSearchParams(location.search).get('season');
export const WINTER = forced ? forced === 'winter' : (now.getMonth() === 11 || now.getMonth() === 0);
const KEY = 'ws' + ((now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()) % 100) + ':'; // one Midwinter a year
export const FIR = [-84, -34], TREE = [5.6, -4.6], NEED = 12;
export const GIVERS = ['mara', 'bram', 'wil', 'joris', 'roos', 'tobias', 'hilde']; // each gives one decoration when asked
const STARS = [[-17, 13.3], [18.4, 18.6], [-27.8, -12.4], [4, 5.2, 2.7], [3, -4.4, 2.3]]; // frost stars to find: [x, z], or [room, x, z] indoors

// ---- what the chronicle says ----
export const tree = () => !!CO.choice(KEY + 'tree'), lit = () => !!CO.choice(KEY + 'lit');
export const count = () => Math.min(NEED, CO.countX(KEY + 'orn:'));
export const gave = id => !!CO.choice(KEY + 'orn:' + id);
export const placeTree = () => CO.deed({ k: 'ws', x: KEY + 'tree', h: 'tree' });
export const addOrn = id => { if (gave(id) || !tree()) return false; CO.deed({ k: 'ws', x: KEY + 'orn:' + id, h: 'orn' }); return true; };
export const light = () => CO.deed({ k: 'ws', x: KEY + 'lit', h: 'lit' });
export const giftKey = KEY + 'gift';

// ---- what you see ----
const fir = (s, col = 0x2f6a3a) => { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: .9 }), tr = new THREE.Mesh(new THREE.CylinderGeometry(.12 * s, .2 * s, 1.2 * s, 8), new THREE.MeshStandardMaterial({ color: 0x5a4634, roughness: 1 })); tr.position.y = .6 * s; g.add(tr);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.5 - i * .32) * s, 1.9 * s, 12), m); c.position.y = (1.5 + i * 1.05) * s; c.castShadow = true; g.add(c); } return g; };
export const carryMesh = () => { const g = fir(.42); g.rotation.x = -1.15; g.position.set(0, 1.25, -.45); return g; };
const pts = (n, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: glowTex(), transparent: true, depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, sizeAttenuation: true })); p.frustumCulled = false; return p; };
const HUES = [0xff5a4a, 0xffd23a, 0x5ad0ff, 0x7dff8a, 0xff8ad0, 0xffffff];
let V = null;
export function build(sc, W) {
  if (!WINTER) return; V = { stars: [] };
  // the fir waiting in the wood
  V.fir = fir(1.25, 0x2a6a40); V.fir.position.set(FIR[0], height(FIR[0], FIR[1]), FIR[1]); const fg = glowSprite(0xbfe8ff, 7, .6); fg.position.y = 3; V.fir.add(fg); sc.add(V.fir);
  // the Midwinter tree in the square
  const T = V.tree = fir(1.6, 0x245a36), ty = height(TREE[0], TREE[1]); T.position.set(TREE[0], ty, TREE[1]); sc.add(T); V.W = W;
  const spot = k => { const tt = k / 36, a = k * 2.4, y = 1.9 + tt * 6.2, r = (2.25 - tt * 1.95) * 1.02; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  V.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.15, 10, 8), new THREE.MeshStandardMaterial({ roughness: .25, metalness: .6 }), 36); const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let k = 0; k < 36; k++) { const [x, y, z] = spot((k * 7) % 36 + .5); m4.makeTranslation(x, y, z); V.balls.setMatrixAt(k, m4); V.balls.setColorAt(k, c.setHex(HUES[k % 5])); } V.balls.count = 0; T.add(V.balls);
  V.tl = pts(48, .55); { const p = V.tl.geometry.attributes.position; for (let k = 0; k < 48; k++) { const [x, y, z] = spot(k * .75 + .2); p.setXYZ(k, x * 1.04, y - .12, z * 1.04); } } T.add(V.tl);
  V.top = new THREE.Group(); const st = new THREE.Mesh(GEO.oct, new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); st.scale.set(.5, .75, .2); V.top.add(st, glowSprite(0xffd97a, 5, .9)); V.top.position.y = 8.9; T.add(V.top);
  V.gifts = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: HUES[k % 5], roughness: .6 })), s = .4 + (k % 3) * .12; b.scale.set(s, s * .8, s); b.position.set(Math.sin(k * 1.05) * 1.7, s * .4, Math.cos(k * 1.05) * 1.7); b.rotation.y = k; b.castShadow = true; const rb = new THREE.Mesh(GEO.box, new THREE.MeshStandardMaterial({ color: 0xfff2c0 })); rb.scale.set(1.03, 1.03, .16); b.add(rb); V.gifts.add(b); } T.add(V.gifts);
  // wreaths on every front door
  { const gs = [], add = (geo, hex, m) => { const q = geo.index ? geo.toNonIndexed() : geo.clone(); q.applyMatrix4(m); const n = q.attributes.position.count, a = new Float32Array(n * 3); c.setHex(hex); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); gs.push(q); }, ring = new THREE.TorusGeometry(.34, .1, 6, 14);
    HOUSES.forEach((H, i) => { if (i === 7) return; const L = Math.hypot(H.x, H.z), ux = -H.x / L, uz = -H.z / L, ry = Math.atan2(ux, uz), x = H.x + ux * (H.d / 2 + .16), z = H.z + uz * (H.d / 2 + .16), y = height(H.x, H.z) - .25 + 2.45, M = (dx, dy, s, sy = s) => new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(ry) * dx, y + dy, z - Math.sin(ry) * dx), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, sy, s));
      add(ring, 0x2f7a3a, M(0, 0, 1)); add(GEO.sph, 0xd8322c, M(0, -.34, .2)); for (const d of [-.24, .24]) add(GEO.sph, 0xd8322c, M(d, .2, .1)); });
    V.wreaths = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 })); sc.add(V.wreaths); }
  // strings of lights around the square
  { const P = [[7, 7], [-7, 7], [-7, -7], [7, -7]], n = 22; V.sl = pts(n * 4, .5); const p = V.sl.geometry.attributes.position; let k = 0;
    for (let a = 0; a < 4; a++) { const [x1, z1] = P[a], [x2, z2] = P[(a + 1) % 4]; for (let i = 0; i < n; i++) { const u = (i + .5) / n; p.setXYZ(k++, x1 + (x2 - x1) * u, 3.4 + 3.42 - .75 * Math.sin(Math.PI * u), z1 + (z2 - z1) * u); } } sc.add(V.sl); }
  // frost stars to find
  STARS.forEach((s, i) => { const rm = s.length === 3 ? W.rooms[s[0]] : null, x = rm ? rm.x + s[1] : s[0], z = rm ? rm.z + s[2] : s[1], g = new THREE.Group(), m = new THREE.Mesh(GEO.oct, new THREE.MeshBasicMaterial({ color: 0xcfeeff })); m.scale.set(.34, .5, .12); g.add(m, glowSprite(0x9fd8ff, 2.6, .8)); g.position.set(x, height(x, z) + .9, z); sc.add(g); V.stars.push({ g, x, z, id: 's' + i, rm }); });
  refresh();
}
export const starSpots = () => V ? V.stars : [];
export function refresh() {
  if (!V) return; const tr = tree(), n = count(), on = lit();
  if (tr && !V.col) { V.col = 1; V.W.addCol(TREE[0], TREE[1], .9); }
  V.fir.visible = !tr && !(G.me && G.me.carry); V.tree.visible = tr; V.balls.count = Math.min(36, n * 3); V.tl.visible = tr && n >= 2; V.top.visible = on; V.gifts.visible = on;
  V.wreaths.visible = tr && n >= 3; V.sl.visible = tr && n >= 6; for (const s of V.stars) s.g.visible = tr && !gave(s.id) && (!s.rm || (G.me && G.me.inside === s.rm));
}
// twinkle
export function tick(T) {
  if (!V || !V.tree.visible) return; const on = lit();
  for (const [P, f] of [[V.tl, 1], [V.sl, 1.3]]) { if (!P.visible) continue; const C = P.geometry.attributes.color, c = new THREE.Color(); for (let k = 0; k < C.count; k++) { const b = (on ? .75 : .45) + .4 * Math.sin(T * (2 + (k % 5) * .7) * f + k * 1.7); c.setHex(HUES[k % 6]).multiplyScalar(Math.max(.1, b)); C.setXYZ(k, c.r, c.g, c.b); } C.needsUpdate = true; }
  V.top.rotation.y = T * .8; for (const s of V.stars) if (s.g.visible) { s.g.rotation.y = T * 1.5; s.g.position.y = height(s.x, s.z) + .9 + Math.sin(T * 2 + s.x) * .12; }
}
