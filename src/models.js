// Characters, creatures and props. Everything is assembled from simple shapes on a jointed rig,
// dressed with the procedural cloth / leather / metal / fur / bark textures, and animated by blending joint poses.
import * as THREE from 'three';
import { G } from './state.js';
import { GEO, glowSprite, TEX, rockGeo, boxUV } from './world.js';
import { lerp } from './util.js';
import * as CH from './chars.js';
import { NAT } from './nature.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mats = new Map(), caps = new Map();
let inited = false;
function mat(tex, color = 0xffffff, rough = .85, metal = 0, extra) {
  if (!inited) { inited = true; for (const [k, r] of [['cloth', 3], ['leather', 2], ['metal', 2], ['chain', 2.5], ['fur', 2]]) for (const t of [TEX[k].map, TEX[k].normalMap]) t.repeat.set(r, r); }
  const key = tex + '|' + color + '|' + rough + '|' + metal + (extra ? '|x' : ''); let m = mats.get(key);
  if (!m) { const T = tex && TEX[tex], hi = G.Q.high; m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal * (hi ? 1 : .25), map: T ? T.map : null, normalMap: T && hi ? T.normalMap : null, ...extra }); mats.set(key, m); }
  return m;
}
const bas = hex => { const k = 'b' + hex; let m = mats.get(k); if (!m) mats.set(k, m = new THREE.MeshBasicMaterial({ color: hex })); return m; };
const CAP = (r, len) => { const k = r + '_' + len; let g = caps.get(k); if (!g) caps.set(k, g = new THREE.CapsuleGeometry(r, len, 6, 14)); return g; };
function P(parent, geo, m, x, y, z, sx = 1, sy = sx, sz = sx) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; }
const WING = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .55, .12, .1, .5, -.25, .05, .55, .12, .1, 1.15, .02, 0, .5, -.25, .05, .5, -.25, .05, 1.15, .02, 0, .85, -.4, 0], 3)); WING.computeVertexNormals();
const BOW = new THREE.TorusGeometry(.55, .018, 5, 14, 2.2).rotateZ(-1.1), CLOAK = new THREE.CylinderGeometry(.23, .42, 1.2, 12, 3, true, Math.PI - 1, 2).translate(0, -.6, 0), ROBE = new THREE.CylinderGeometry(.19, .36, .95, 14, 1);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false }), shadowGeo = new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI / 2);
function ground(root, s) { if (G.Q.shadows) return; const m = new THREE.Mesh(shadowGeo, shadowMat); m.position.y = .06; m.scale.setScalar(s); m.renderOrder = 1; m.userData.keep = 1; root.add(m); }
// --- draw-call reduction: bake a model's many small parts into one mesh per material ---
const _im = new THREE.Matrix4();
function bakeGeo(mesh, inv) {
  let g = mesh.geometry; g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g.applyMatrix4(_im.multiplyMatrices(inv, mesh.matrixWorld));
}
// animated models: parts stay attached to their joint (rigid skinning), so a whole character is ~6 draw calls instead of ~45
function skinify(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), meshes = [], bones = [], by = new Map();
  root.traverse(o => { if (o.isMesh && !o.userData.keep && !o.userData.spin) meshes.push(o); }); if (meshes.length < 3) return;
  for (const m of meshes) {
    let bi = bones.indexOf(m.parent); if (bi < 0) { bi = bones.length; bones.push(m.parent); }
    const g = bakeGeo(m, inv), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 1; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); let a = by.get(m.material); if (!a) by.set(m.material, a = []); a.push(g);
  }
  for (const m of meshes) m.parent.remove(m);
  const ms = [...by.keys()], sk = new THREE.SkinnedMesh(mergeGeometries(ms.map(k => mergeGeometries(by.get(k))), true), ms); sk.castShadow = true; sk.geometry.computeBoundingSphere(); sk.geometry.boundingSphere.radius *= 1.7; root.add(sk); sk.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
}
// static props: one mesh per material
function compact(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), meshes = [], by = new Map(); root.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) { let a = by.get(m.material); if (!a) by.set(m.material, a = []); a.push(bakeGeo(m, inv)); } for (const m of meshes) m.parent.remove(m);
  for (const [mt, gs] of by) { const m = new THREE.Mesh(mergeGeometries(gs), mt); m.castShadow = true; root.children.unshift(m); m.parent = root; }
  return root;
}
const muted = c => new THREE.Color(c).lerp(new THREE.Color(0x6a655c), .38).multiplyScalar(.82).getHex();
const SKINS = [0xd8a680, 0xc99270, 0xe0b490, 0xb9805c];

// ---------- humanoids ----------
// look -> rigged model (chars.js) and how it is dressed; anything missing falls back to the hand-built figure below
// repaint helpers for the two peasant textures: G* = the girl (skirt, sash, blouse, hair), M* = the man (shirt, vest, beard)
const GS = (h, s, l) => ({ r: [0, .41, .752, 1], h: [345, 40], s: .2, to: [h, s, l] }), GA = (h, s, l) => ({ r: [0, .41, .752, 1], h: [150, 215], s: .15, to: [h, s, l] }),
  GC = (h, s, l) => ({ r: [.29, 0, .645, .135], h: [350, 32], s: .3, lmax: .5, to: [h, s, l] }),
  GB = (h, s, l) => ({ r: [0, 0, .23, .38], s: .1, to: [h, s, l] }), GH = (h, s, l) => ({ r: [.665, .02, 1, .322], s: .08, to: [h, s, l] });
const MS = (h, s, l) => [[.02, .02, .352, .215], [0, .478, .362, .674], [0, .674, .47, 1]].map(r => ({ r, s: .1, to: [h, s, l] })), MV = (h, s, l, sa) => [[0, .215, .336, .488], [.336, 0, .655, .372]].map(r => ({ r, s: 0, to: [h, s, l, sa] })),
  MB = (h, s, l, sa = 0) => ({ r: [.322, .372, .772, .713], grey: true, to: [h, s, l, sa] });
const GL = (h, sm, lm) => [{ r: [0, 0, 1, 1], h: [200, 325], to: [h, sm, lm] }], GE = h => [{ r: [0, 0, 1, 1], h: [28, 72], s: .3, to: [h, 1, 1] }];
const RIG = {
  rogue: ['thief', { daggers: 1 }],
  warrior: ['knight', { blade: 1 }], ranger: ['archer', { bow: 1 }], mage: ['wizard', { orb: 1, staff: 1 }], druid: ['shaman', { orb: 1 }],
  elder: ['girl', { scale: .96, rc: [GS(275, .8, .72), GA(42, 1.1, 1.2), GB(265, .5, 1), GH(-1, .08, 1.3), GC(270, .5, .9)] }],
  herbal: ['girl', { rc: [GS(112, .85, .8), GA(45, .5, 1.5), GB(80, .8, .9), GH(24, .9, .5), GC(95, .8, .9)], basket: 1 }],
  child: ['girl', { rc: [GS(48, 1.3, 1.25), GA(205, 1, 1.2), GB(-1, .2, 1.35), GH(14, 1.7, .85)], head: 1.22 }],
  woman2: ['girl', { scale: 1.02, wide: .97, rc: [GS(215, .9, .85), GA(-1, .1, 1.7), GB(205, .5, 1.1), GH(28, .5, .28), GC(-1, .12, 2)] }],
  woman3: ['girl', { scale: .99, wide: 1.06 }],
  innkeep: ['girl', { scale: 1.03, wide: 1.1, rc: [GS(22, .7, .55), GA(40, .6, 1.4), GB(-1, .15, 1.5), GH(16, 1.3, .62), GC(-1, .1, 1.9)] }],
  smith: ['man', { scale: 1.08, wide: 1.1, rc: [MS(14, .9, .55), MV(28, 1, 1, .35), MB(26, 1, .42, .42)], hammer: 1 }],
  tide: ['girl', { scale: .98, rc: [GS(205, .7, .75), GA(30, .5, 1.3), GB(200, .4, 1.05), GH(-1, .06, 1.35), GC(205, .5, .85)] }],
  child2: ['girl', { rc: [GS(8, 1.2, 1.1), GA(120, .9, 1.1), GB(40, .5, 1.2), GH(28, 1.3, .6)], head: 1.22 }],
  tailor: ['girl', { rc: [GS(330, 1.1, .95), GA(190, .9, 1.1), GB(20, .4, 1.1), GH(8, 1.4, .7), GC(330, .7, .95)] }],
  farmer: ['man', { rc: [MS(45, 1.1, 1.15), MV(95, 1, 1.1, .25)], hat: 1 }],
  scholar: ['man', { scale: .98, wide: .88, rc: [MS(222, 1, .78), MV(252, 1, .8, .3), MB(-1, 1, .72)] }],
  man2: ['man', { scale: 1.01, rc: [MS(175, .8, .9), MV(30, 1, .9, .3), MB(22, 1, .58, .55)] }],
  guard: ['guard', { rc: [{ r: [.03, 0, .31, 1], h: [340, 25], to: [215, .9, .9] }] }], guard2: ['guard', { scale: 1.04 }],
  hunter: ['erika', { scale: .98 }], traveller: ['akai', { tint: 0xd8d0c0, scale: 1.02 }],
  // gloomlings: one generated imp; its cousins are the same body with the violet skin and the yellow eyes turned to another colour
  gloom: ['gloomling', { arm: 'club', armSize: 1.25 }], mire: ['gloomling', { rc: [GL(135, .9, .7), GE(82)], arm: 'cleaver', armSize: 1.25 }], tide: ['gloomling', { rc: [GL(190, .95, .72), GE(186)], arm: 'trident', armSize: 1.15 }], ash: ['gloomling', { rc: [GL(-1, .1, .55), GE(22)], arm: 'ember', armSize: 1.25 }],
  marsh: ['gloomling', { rc: [GL(150, .8, .62), GE(74)], crown: 1, arm: 'root' }],
  hollow: ['nightshade', { tint: 0xb4a8cc, melee: 'slash', arm: 'scythe' }], warden: ['dreyar', { tint: 0xb0a4b8, emissive: 0x16040a, sword: 0xff4a6a }], thorn: ['pumpkin', { tint: 0xa8c886, melee: 'slash', arm: 'thorn' }],
};
const PLAYER = { warrior: 1, ranger: 1, mage: 1, druid: 1, rogue: 1 }, _c1 = new THREE.Color(), _c2 = new THREE.Color();
// ---- the wardrobe: what a hero can wear on top of their class (data in WARDROBE, src/data.js) ----
const WM = {}, wm = (hex, rough = .85, metal = 0) => WM[hex + '/' + metal] || (WM[hex + '/' + metal] = new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, side: THREE.DoubleSide }));
const mesh = (g, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; return o; };
const bentCone = (r, hgt, bx, drop, seg = 16) => { const g = new THREE.ConeGeometry(r, hgt, seg, 6, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + hgt / 2) / hgt; p.setX(i, p.getX(i) + bx * t * t); p.setY(i, p.getY(i) - drop * t * t * t); } g.computeVertexNormals(); return g; };
const WG = {}; // geometries, built once
const wg = (k, f) => WG[k] || (WG[k] = f());
const HATS = {
  straw: h => { const s = wm(0xf2dc9a, 1), brim = mesh(wg('brim', () => new THREE.CylinderGeometry(.36, .4, .03, 20)), s), top = mesh(wg('crownS', () => new THREE.SphereGeometry(.17, 16, 10, 0, 6.3, 0, 1.75)), s, 0, -.02, 0, 1, .9, 1), band = mesh(wg('bandS', () => new THREE.CylinderGeometry(.171, .171, .04, 16)), wm(0x8a3a2a), 0, .035, 0); brim.rotation.x = -.08; h.add(brim, top, band); },
  wreath: h => { const ring = mesh(wg('ringW', () => new THREE.TorusGeometry(.15, .032, 8, 20)), wm(0x3f7a3a), 0, .02, 0); ring.rotation.x = Math.PI / 2; h.add(ring); [0xe0526a, 0xf0c040, 0xf2f0e6, 0x9a6ad8, 0xf08a3a, 0x5a9ae0, 0xe87aa8].forEach((c, i) => h.add(mesh(wg('bud', () => new THREE.SphereGeometry(.036, 8, 6)), wm(c), Math.sin(i * .9) * .155, .04, Math.cos(i * .9) * .155))); },
  cap: h => { const felt = wm(0x2f6a3a), dome = mesh(wg('dome', () => new THREE.SphereGeometry(.16, 16, 10, 0, 6.3, 0, 1.6)), felt, 0, -.01, 0, 1, .8, 1.1), peak = mesh(wg('peak', () => new THREE.ConeGeometry(.16, .3, 14, 1)), felt, 0, 0, .15, .9, 1, .45), f = mesh(wg('feather', () => bentCone(.022, .4, .1, 0, 6)), wm(0xc8322c), -.13, .16, -.02); peak.rotation.x = Math.PI / 2; f.rotation.z = .4; h.add(dome, peak, f); },
  ears: h => { const band = mesh(wg('bandE', () => new THREE.TorusGeometry(.14, .014, 6, 18, Math.PI)), wm(0x3a3030), 0, -.04, 0), fur = wm(0x4a4040), pink = wm(0xe8a0b0); h.add(band); for (const s of [-1, 1]) { const e = mesh(wg('ear', () => new THREE.ConeGeometry(.055, .11, 4)), fur, s * .09, .12, 0, 1, 1, .5), i = mesh(WG.ear, pink, s * .09, .11, .012, .6, .7, .3); e.rotation.z = i.rotation.z = -s * .25; h.add(e, i); } },
  wizard: (h, col) => { const c = wm(col), brim = mesh(wg('brimW', () => new THREE.CylinderGeometry(.3, .32, .02, 22)), c), cone = mesh(wg('coneW', () => bentCone(.16, .52, -.14, .1)), c, 0, .26, 0), band = mesh(wg('bandW', () => new THREE.CylinderGeometry(.155, .162, .05, 18)), wm(0xe8c468, .5, .6), 0, .035, 0), star = mesh(wg('oct', () => new THREE.OctahedronGeometry(.04)), wm(0xe8c468, .5, .6), 0, .12, .15, 1, 1.4, .4); h.add(brim, cone, band, star); },
  helm: h => { const st = wm(0x8a8a94, .4, .8), dome = mesh(wg('domeH', () => new THREE.SphereGeometry(.172, 18, 12, 0, 6.3, 0, 1.75)), st, 0, -.03, 0), rim = mesh(wg('rimH', () => new THREE.TorusGeometry(.17, .016, 6, 22)), wm(0x5a5a64, .4, .8), 0, -.04, 0), nose = mesh(wg('box', () => new THREE.BoxGeometry(1, 1, 1)), st, 0, -.1, .165, .03, .14, .02); rim.rotation.x = Math.PI / 2; h.add(dome, rim, nose);
    for (const s of [-1, 1]) { const horn = mesh(wg('horn', () => bentCone(.04, .26, .1, 0, 10)), wm(0xe8e0cc, .6), s * .17, .1, 0); horn.scale.x = s; horn.rotation.z = -s * .9; h.add(horn); } },
  crown: h => { const gold = wm(0xe8c468, .35, .9), ring = mesh(wg('ringC', () => new THREE.CylinderGeometry(.135, .13, .07, 20, 1, true)), gold, 0, .03, 0); h.add(ring); for (let i = 0; i < 8; i++) { const a = i * .785; h.add(mesh(wg('pt', () => new THREE.ConeGeometry(.026, .08, 4)), gold, Math.sin(a) * .132, .1, Math.cos(a) * .132)); if (i % 2 === 0) h.add(mesh(wg('gem', () => new THREE.SphereGeometry(.018, 8, 6)), wm([0xc8322c, 0x3a7ac8, 0x3aa860, 0x9a5ad8][i / 2], .2, .3), Math.sin(a) * .138, .035, Math.cos(a) * .138)); } },
};
const CAPES = { grey: [0x7a7a80], red: [0xb02a26], blue: [0x2a5a9a], green: [0x2f6a3a], black: [0x1e1c24], white: [0xeeeae0], royal: [0x6a2a8a, 0xe8c468] };
const capeGeo = () => wg('cape', () => { const g = new THREE.PlaneGeometry(.62, 1.08, 6, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = .5 - p.getY(i) / 1.08; p.setXYZ(i, x * (1 + t * .28), p.getY(i), Math.abs(x) * (1 - t) * (1 - t) * .3 - t * t * .13 + Math.sin(x * 19) * .014 * t); } g.computeVertexNormals(); return g; });
// put the chosen hat and cape on a rigged hero (anchors are made in rigged())
function dressUp(root, o) {
  const u = root.userData;
  if (o.hat && HATS[o.hat] && u.hatAnchor) { const h = new THREE.Group(); HATS[o.hat](h, o.color ?? 0x6a2a8a); u.hatAnchor.add(h); u.wornHat = h; if (u.ownHat) u.ownHat.visible = false; }
  if (o.cape && CAPES[o.cape] && u.capeAnchor) { const [col, trim] = CAPES[o.cape], g = new THREE.Group(), c = mesh(capeGeo(), wm(col, .9), 0, -.42, 0); g.add(c); if (trim) { g.add(mesh(wg('trimC', () => new THREE.BoxGeometry(.78, .035, .02)), wm(trim, .4, .8), 0, -.955, -.135)); }
    g.add(mesh(wg('clasp', () => new THREE.SphereGeometry(.028, 8, 6)), wm(0xe8c468, .4, .8), .21, .1, .09), mesh(WG.clasp, wm(0xe8c468, .4, .8), -.21, .1, .09)); u.capeAnchor.add(g); u.cape = g; }
}
export function swayCape(root, T, moving) { const c = root.userData.cape; if (c) c.rotation.x = (moving ? .4 : .06) + Math.sin(T * (moving ? 9 : 1.6)) * (moving ? .09 : .03); }
function rigged(o, [key, r = {}]) {
  // a hero in another outfit: the body of that look, but still fighting like their own class
  if (PLAYER[o.look] && o.outfit && RIG[o.outfit] && o.outfit !== o.look) { const own = RIG[o.look][1] || {}, [k2, r2 = {}] = RIG[o.outfit]; key = k2; r = { ...r2, orb: own.orb, hammer: r2.hammer, basket: 0, head: 0, melee: CH.meleeOf(RIG[o.look][0]), rcId: o.outfit }; }
  let tint = r.tint; if (PLAYER[o.look] && o.color !== undefined) tint = _c1.set(r.tint ?? 0xffffff).lerp(_c2.set(o.color).lerp(new THREE.Color(0xffffff), .35), .3).getHex();
  const sc = (o.scale || 1) * (r.scale || 1), root = CH.makeChar(key, { tint, emissive: r.emissive, scale: sc, melee: r.melee, recolor: r.rc ? { id: r.rcId || o.look, ops: r.rc.flat() } : undefined }), u = root.userData, g = u.grip;
  if (r.wide) root.scale.set(sc * r.wide, sc, sc * r.wide);
  if (r.head) { const hb = u.bone('Head'); if (hb) hb.scale.setScalar(r.head); }
  if (g && r.sword) { // the Gloomwarden's blade
    const steel = mat('metal', 0x565262, .5, .9); P(g, GEO.box, steel, 0, .62, 0, .085, 1.15, .022); P(g, GEO.box, steel, 0, .04, 0, .3, .05, .05); P(g, GEO.cyl, mat('leather', 0x2a262c, .8), 0, -.07, 0, .035, .2, .035);
    P(g, GEO.box, bas(r.sword), 0, .62, 0, .03, 1.1, .026); const gl = glowSprite(r.sword, 1.3, .5); gl.position.y = .7; g.add(gl);
  }
  if (g && r.blade) { // the knight's own sword: broad bright blade, gold guard and pommel, blue grip
    const steel = mat('metal', 0xd4dae4, .3, .9), gold = mat('metal', 0xe2b24a, .35, .9), sw = new THREE.Group(); g.add(sw); sw.rotation.x = r.bladeTurn ?? Math.PI;
    P(sw, GEO.box, steel, 0, .66, 0, .1, 1.02, .024); const tipB = P(sw, GEO.cone, steel, 0, 1.24, 0, .1, .15, .024); tipB.rotation.y = Math.PI / 4; P(sw, GEO.box, mat('metal', 0x9aa4b4, .3, .9), 0, .62, 0, .022, .9, .03);
    P(sw, GEO.box, gold, 0, .13, 0, .34, .055, .07); for (const sd of [-1, 1]) P(sw, GEO.sph, gold, sd * .17, .13, 0, .075); P(sw, GEO.cyl, mat('leather', 0x2a4a9a, .7), 0, .01, 0, .045, .2, .045); P(sw, GEO.sph, gold, 0, -.11, 0, .08);
  }
  if (g && r.arm && ARMS[r.arm]) { const w = new THREE.Group(); g.add(w); if (POLES[r.arm]) w.rotation.set(0, .34, -Math.PI / 2 + .1); else w.rotation.x = r.armTurn ?? 0; w.scale.setScalar(r.armSize ?? 1); ARMS[r.arm](w); } // an enemy's weapon
  const gL = u.gripL;
  if (gL && r.bow) { // a recurve bow in the left fist: upright when the arm points at the target, string towards the archer
    const R = .62, arc = 1.9, b = new THREE.Group(), wood = mat('wood', 0x9a6230, .7); gL.add(b); b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    const limb = new THREE.Mesh(wg('bowLimb', () => new THREE.TorusGeometry(R, .024, 7, 22, arc)), wood); limb.rotation.z = -arc / 2; limb.position.x = -R; limb.castShadow = true; b.add(limb);
    const ex = R * Math.cos(arc / 2) - R, ey = R * Math.sin(arc / 2); P(b, GEO.cyl, bas(0xe8e0c8), ex, 0, 0, .008, ey * 2, .008); P(b, GEO.cyl, mat('leather', 0x4a3020, .8), 0, 0, 0, .06, .16, .06); for (const sd of [-1, 1]) P(b, GEO.sph, mat('metal', 0xe2b24a, .4, .8), ex, sd * ey, 0, .05);
  }
  if (g && r.staff) { // a wizard's staff: dark wood, gold bands, a crystal in the player's colour that glows
    const st = new THREE.Group(), wood = mat('wood', 0x6a4426, .7), gold = mat('metal', 0xe2b24a, .35, .9), col = o.color ?? 0xb48cff; g.add(st); st.rotation.set(0, .34, -Math.PI / 2 + .1); // along the fist's own up-axis: upright beside a hanging arm, pointed at the target when the arm is stretched out
    P(st, GEO.cyl, wood, 0, .42, 0, .05, 1.95, .05); for (const y of [-.4, .2, 1.22]) P(st, GEO.cyl, gold, 0, y, 0, .062, .05, .062); P(st, GEO.sph, gold, 0, -.57, 0, .075);
    for (let i = 0; i < 3; i++) { const pr = P(st, GEO.cone, gold, Math.sin(i * 2.094) * .07, 1.36, Math.cos(i * 2.094) * .07, .035, .2, .035); pr.rotation.set(Math.cos(i * 2.094) * -.3, 0, Math.sin(i * 2.094) * .3); }
    P(st, GEO.oct || GEO.sph, bas(col), 0, 1.5, 0, .14, .2, .14); const gl = glowSprite(col, .9, .6); gl.position.y = 1.5; st.add(gl);
  }
  if (r.daggers) for (const [gg, sd] of [[g, 1], [gL, -1]]) { if (!gg) continue; // a rogue's pair, held point down
    const d = new THREE.Group(), steel = mat('metal', 0xccd2dc, .3, .9); gg.add(d); d.rotation.x = Math.PI;
    P(d, GEO.box, steel, 0, .3, 0, .07, .42, .016); const tp = P(d, GEO.cone, steel, 0, .56, 0, .07, .11, .016); tp.rotation.y = Math.PI / 4; P(d, GEO.box, mat('metal', 0x3a3a44, .4, .8), 0, .08, 0, .17, .035, .045); P(d, GEO.cyl, mat('leather', 0x6a1a20, .8), 0, 0, 0, .04, .15, .04); P(d, GEO.sph, mat('metal', 0xb02a34, .4, .8), 0, -.09, 0, .045);
  }
  if (g && r.orb) { const gl = glowSprite(o.color ?? 0xb48cff, .42, .55); gl.position.y = .02; g.add(gl); }
  if (g && r.hammer) { P(g, GEO.cyl, mat('wood', 0x8a6a48, .8), 0, .16, 0, .035, .42, .035); P(g, GEO.box, mat('metal', 0x6a6a72, .5, .8), 0, .36, 0, .2, .1, .1); }
  // things worn on the head or carried: fixed to the bone in its rest pose
  const wear = (bone, y, build) => { const hb = u.bone(bone); if (!hb) return; root.updateMatrixWorld(true); const h = new THREE.Group(); hb.getWorldPosition(h.position); root.worldToLocal(h.position); h.position.y += y; root.add(h); build(h); root.updateMatrixWorld(true); hb.attach(h); }; // in the model's own measure, so that a giant's crown grows with the giant
  wear('Head', .17, h => { u.hatAnchor = h; }); wear('Spine2', .16, h => { u.capeAnchor = h; h.position.z -= .12; }); if (PLAYER[o.look]) dressUp(root, o);
  if (r.hat) wear('Head', .17, h => { u.ownHat = h; HATS.straw(h); });
  if (r.crown) wear('Head', .25, h => { const bk = mat('bark', 0x8a9a80, .9); for (let i = 0; i < 7; i++) { const an = i / 7 * 6.283, sp = P(h, GEO.cone, bk, Math.sin(an) * .15, 0, Math.cos(an) * .15 - .02, .05, .24, .05); sp.rotation.set(Math.cos(an) * .6, 0, -Math.sin(an) * .6); } });
  if (r.basket) wear('LeftHand', -.16, h => { const wick = mat('thatch', 0xb08a52, 1), b = new THREE.Mesh(new THREE.CylinderGeometry(.16, .12, .15, 14, 1, true), wick), bot = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .02, 14), wick), hd = new THREE.Mesh(new THREE.TorusGeometry(.15, .012, 6, 14, Math.PI), wick);
    b.material.side = THREE.DoubleSide; bot.position.y = -.07; hd.position.y = .06; h.add(b, bot, hd); for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(GEO.sph, mat('cloth', [0x6ad98a, 0xe07aa0, 0xe0c050, 0x7ab0e0, 0x5ab868][i], .9)); f.scale.setScalar(.075); f.position.set(Math.sin(i * 1.3) * .07, .05, Math.cos(i * 1.3) * .07); h.add(f); } });
  ground(root, 1.1);
  return root;
}
// a red Christmas hat, put on and taken off while the game runs
const SANTA = {};
export function santaHat(root, on) {
  const u = root.userData; if (!u.hatAnchor || (!on && !u.santa)) return; if (u.santa) { if (u.santa.visible !== on) { u.santa.visible = on; if (u.ownHat) u.ownHat.visible = !on; } return; }
  if (!SANTA.red) { SANTA.red = new THREE.MeshStandardMaterial({ color: 0xc8322c, roughness: .85 }); SANTA.fur = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 1 });
    const cg = new THREE.ConeGeometry(.15, .4, 16, 6, true), p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + .2) / .4; p.setX(i, p.getX(i) - .2 * t * t); p.setY(i, p.getY(i) - .12 * t * t * t); } cg.computeVertexNormals();
    SANTA.cone = cg; SANTA.band = new THREE.TorusGeometry(.15, .05, 8, 18); SANTA.pom = new THREE.SphereGeometry(.06, 10, 8); }
  const g = u.santa = new THREE.Group(), cone = new THREE.Mesh(SANTA.cone, SANTA.red), band = new THREE.Mesh(SANTA.band, SANTA.fur), pom = new THREE.Mesh(SANTA.pom, SANTA.fur);
  SANTA.red.side = THREE.DoubleSide; cone.position.y = .2; band.rotation.x = Math.PI / 2; band.position.y = .01; pom.position.set(-.2, .28, 0); g.add(cone, band, pom); g.position.y = -.05; g.rotation.x = -.12; g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  u.hatAnchor.add(g); if (u.ownHat) u.ownHat.visible = false;
}
export function makeHumanoid(o) {
  const rig = RIG[o.look]; if (rig && CH.hasChar(rig[0])) return rigged(o, rig);
  const root = new THREE.Group(), body = new THREE.Group(), inner = new THREE.Group(); body.position.y = .9; inner.position.y = -.9; body.add(inner); root.add(body);
  const J = {}, j = (n, p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return J[n] = g; };
  j('hips', inner, 0, .96, 0); j('spine', J.hips, 0, .1, 0); j('chest', J.spine, 0, .2, 0); j('neck', J.chest, 0, .3, 0); j('head', J.neck, 0, .08, 0);
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) { j('sh' + n, J.chest, s * .2, .22, 0); j('el' + n, J['sh' + n], 0, -.29, 0); j('ha' + n, J['el' + n], 0, -.26, 0); j('hip' + n, J.hips, s * .095, -.04, 0); j('kn' + n, J['hip' + n], 0, -.45, 0); j('ft' + n, J['kn' + n], 0, -.42, 0); }
  const look = o.look, dark = look === 'hollow' || look === 'warden', tree = look === 'thorn', col = muted(o.color || 0x777777);
  const robed = ['mage', 'elder', 'scholar', 'herbal'].includes(look), mail = look === 'warrior' || look === 'guard';
  const barkM = mat('bark', 0xc8beb0, .95), skin = tree ? barkM : dark ? mat(null, 0x14121a, .8) : mat(null, o.skin || SKINS[(o.color || 0) % 4], .7);
  const cloth = tree ? barkM : mat('cloth', dark ? 0x2a2630 : col, .95), cloth2 = mat('cloth', dark ? 0x1c1a22 : 0x4a4338, .95), leather = tree ? barkM : mat('leather', dark ? 0x2a262c : 0x5c4632, .8), leatherD = tree ? barkM : mat('leather', dark ? 0x1c1a1e : 0x3a2c20, .8);
  const steel = mat('metal', dark ? 0x565262 : 0xc2c6cc, dark ? .55 : .4, .9), chain = mat('chain', dark ? 0x4a4656 : 0x9a9ea6, .5, .8), wood = mat('wood', 0xe6dccb, .85), fur = mat('fur', 0x7a6a55, 1);
  const torso = mail ? chain : dark ? steel : look === 'ranger' || look === 'smith' ? leather : cloth, sleeve = mail ? chain : dark ? chain : look === 'smith' ? skin : cloth, fore = mail || dark ? steel : look === 'ranger' ? leatherD : robed ? cloth : look === 'smith' || look === 'farmer' ? skin : cloth;
  // body
  P(J.hips, GEO.sph, robed ? cloth : leather, 0, -.02, 0, .34, .26, .25); P(J.spine, CAP(.125, .12), torso, 0, .08, 0, 1.2, 1, .92); P(J.chest, GEO.sph, torso, 0, .1, .005, .44, .4, .29); P(J.neck, GEO.cyl, skin, 0, .02, 0, .1, .12, .1);
  if (!tree) P(J.spine, GEO.cyl, leatherD, 0, .01, 0, .32, .06, .25);
  for (const n of ['L', 'R']) {
    P(J['sh' + n], CAP(.055, .2), sleeve, 0, -.15, 0); P(J['el' + n], CAP(robed ? .062 : .047, .17), fore, 0, -.13, 0); P(J['ha' + n], GEO.sph, skin, 0, -.05, 0, .085, .11, .06);
    P(J['hip' + n], CAP(.085, .27), robed ? cloth : mail || dark ? chain : leatherD, 0, -.22, 0); P(J['kn' + n], CAP(.063, .25), mail || dark ? steel : leather, 0, -.2, 0); P(J['ft' + n], GEO.box, leatherD, 0, -.03, .055, .1, .09, .27);
  }
  const H = J.head; P(H, GEO.sph, skin, 0, .1, 0, .2, .245, .22);
  if (!tree) { P(H, GEO.box, skin, 0, .075, .11, .03, .055, .04); const e = dark ? bas(look === 'warden' ? 0xff4a6a : 0x9a7aff) : mat(null, 0x1a1410, .5); P(H, GEO.sph, e, -.045, .115, .098, dark ? .035 : .024); P(H, GEO.sph, e, .045, .115, .098, dark ? .035 : .024); }
  const hair = c => P(H, GEO.sph, mat('fur', c, 1), 0, .135, -.02, .215, .2, .235), beard = c => { const b = P(H, GEO.cone, mat('fur', c, 1), 0, -.03, .075, .15, .22, .1); b.rotation.x = Math.PI; };
  const hood = m => { P(H, GEO.sph, m, 0, .11, -.035, .27, .3, .285); P(J.neck, GEO.sph, m, 0, .0, -.02, .36, .18, .3); };
  const helm = horns => { P(H, GEO.sph, steel, 0, .15, -.005, .236, .215, .255); P(H, GEO.cyl, steel, 0, .1, 0, .245, .035, .262); P(H, GEO.box, steel, 0, .075, .125, .03, .12, .02); if (horns) for (const s of [-1, 1]) { const h1 = P(H, GEO.cone, mat(null, 0xd8ccb0, .6), s * .15, .2, 0, .06, .2, .06); h1.rotation.z = -s * 1.05; const h2 = P(H, GEO.cone, mat(null, 0xd8ccb0, .6), s * .235, .29, 0, .04, .16, .04); h2.rotation.z = -s * .25; } };
  const wep = j('wep', J.haR, 0, -.06, .03);
  const sword = (len, edge) => { P(wep, GEO.box, steel, 0, 0, len / 2 + .08, .05, .014, len); const tip = P(wep, GEO.cone, steel, 0, 0, len + .13, .05, .1, .014); tip.rotation.x = Math.PI / 2; P(wep, GEO.box, steel, 0, 0, .07, .24, .035, .04); const g = P(wep, GEO.cyl, leatherD, 0, 0, -.03, .035, .17, .035); g.rotation.x = Math.PI / 2; P(wep, GEO.sph, steel, 0, 0, -.13, .055); if (edge) P(wep, GEO.box, bas(edge), 0, 0, len / 2 + .08, .012, .02, len * .92); };
  const staff = orb => { const s = P(wep, GEO.cyl, wood, 0, .38, 0, .045, 1.95, .045); s.rotation.z = .02; P(wep, GEO.sph, wood, 0, 1.36, 0, .09, .07, .09); if (orb) { const c = P(wep, GEO.oct, bas(orb), 0, 1.5, 0, .1, .2, .1); c.userData.spin = 1; const g = glowSprite(orb, 1.3, .7); g.position.y = 1.5; wep.add(g); } };
  const cloak = (m, len = 1) => { const c = j('cloak', J.chest, 0, .2, -.02); const mm = mat('cloth', m, .95, 0, { side: THREE.DoubleSide }); P(c, CLOAK, mm, 0, 0, 0, 1, len, 1); return c; };
  if (robed) { P(J.hips, ROBE, cloth, 0, -.5, 0); P(J.spine, GEO.cyl, leatherD, 0, .0, 0, .33, .07, .27); }
  if (look === 'warrior') {
    helm(true); P(J.chest, GEO.sph, steel, 0, .1, .03, .43, .38, .27); P(J.neck, GEO.sph, fur, 0, -.01, -.02, .42, .16, .34); P(J.spine, GEO.box, cloth, 0, -.28, .135, .22, .62, .03);
    for (const n of ['L', 'R']) { P(J['sh' + n], GEO.sph, steel, 0, .0, 0, .2, .16, .2); P(J['hip' + n], GEO.box, leather, 0, -.12, .0, .2, .3, .22); }
    sword(.88); const sh = j('shield', J.elL, -.085, -.12, .02); const d = P(sh, GEO.cyl, wood, 0, 0, 0, .86, .05, .86); d.rotation.z = Math.PI / 2; const rim = P(sh, new THREE.TorusGeometry(.43, .022, 6, 20), steel, 0, 0, 0); rim.rotation.y = Math.PI / 2; P(sh, GEO.sph, steel, -.04, 0, 0, .1, .2, .2); const pt = P(sh, GEO.cyl, cloth, -.03, 0, 0, .6, .01, .6); pt.rotation.z = Math.PI / 2;
  } else if (look === 'ranger') {
    hood(cloth); cloak(col); P(J.chest, GEO.box, leatherD, .06, .1, .0, .06, .5, .34).rotation.z = .5; const q = P(J.chest, GEO.cyl, leatherD, .1, .12, -.18, .1, .5, .1); q.rotation.z = -.35; for (let i = 0; i < 3; i++) P(J.chest, GEO.cyl, wood, .19 + i * .02, .42, -.18 + (i - 1) * .02, .012, .2, .012).rotation.z = -.35;
    const bow = j('bow', J.haL, 0, -.06, .04); P(bow, BOW, wood, 0, 0, 0).rotation.y = Math.PI / 2; P(bow, GEO.cyl, mat(null, 0xe8e0d0, .6), 0, 0, -.1, .006, .98, .006);
  } else if (look === 'mage') { hood(cloth); P(J.chest, GEO.box, cloth2, 0, .0, .14, .1, .5, .02); staff(o.orb || 0x8fd0ff); }
  else if (look === 'druid') {
    hair(0x4a3a28); P(J.neck, GEO.sph, fur, 0, 0, -.02, .5, .2, .4); for (const n of ['L', 'R']) P(J['sh' + n], GEO.sph, fur, 0, .0, 0, .2, .17, .2); P(J.hips, GEO.cyl, cloth, 0, -.16, 0, .37, .3, .29);
    for (const s of [-1, 1]) { const a = P(H, GEO.cyl, mat(null, 0xd8ccb0, .7), s * .13, .32, 0, .018, .26, .018); a.rotation.z = -s * .6; const b = P(H, GEO.cyl, mat(null, 0xd8ccb0, .7), s * .22, .4, 0, .014, .15, .014); b.rotation.z = -s * 1.3; const c = P(H, GEO.cyl, mat(null, 0xd8ccb0, .7), s * .17, .43, .0, .012, .13, .012); c.rotation.z = s * .15; }
    staff(o.orb || 0x9dff8a);
  } else if (look === 'elder') { hair(0xe4e4e8); beard(0xe4e4e8); staff(0xffd27a); }
  else if (look === 'smith') { P(J.spine, GEO.box, leatherD, 0, -.12, .13, .3, .75, .03); beard(0x3a2a1c); P(wep, GEO.cyl, wood, 0, 0, .18, .025, .4, .025).rotation.x = Math.PI / 2; P(wep, GEO.box, steel, 0, 0, .4, .2, .09, .09); }
  else if (look === 'herbal') { hood(cloth2); P(J.elL, GEO.cyl, wood, 0, -.32, .08, .24, .13, .24); }
  else if (look === 'child') hair(0x5a3a22);
  else if (look === 'farmer') { P(H, GEO.cyl, mat('thatch', 0xfff0c8, 1), 0, .22, 0, .56, .02, .56); P(H, GEO.sph, mat('thatch', 0xfff0c8, 1), 0, .23, 0, .26, .18, .27); P(wep, GEO.cyl, wood, 0, .35, 0, .03, 1.9, .03); for (let i = -1; i <= 1; i++) P(wep, GEO.cyl, steel, i * .06, 1.42, 0, .012, .28, .012); }
  else if (look === 'guard') { helm(false); P(J.spine, GEO.box, cloth, 0, -.2, .135, .24, .78, .03); for (const n of ['L', 'R']) P(J['sh' + n], GEO.sph, steel, 0, .0, 0, .19, .15, .19); P(wep, GEO.cyl, wood, 0, .45, 0, .03, 2.4, .03); P(wep, GEO.cone, steel, 0, 1.78, 0, .07, .3, .03); }
  else if (look === 'scholar') { hair(0x55555c); P(J.haL, GEO.box, mat('leather', 0x6a2c2c, .7), 0, -.1, .08, .2, .05, .27); }
  else if (dark) {
    helm(true); cloak(0x1a161e, look === 'warden' ? 1.1 : .9); for (const n of ['L', 'R']) { const s = P(J['sh' + n], GEO.cone, steel, 0, .06, 0, .22, .24, .22); s.rotation.z = n === 'L' ? .3 : -.3; }
    if (look === 'warden') { for (let i = 0; i < 5; i++) { const a = (i - 2) * .5, s = P(H, GEO.cone, steel, Math.sin(a) * .16, .33, Math.cos(a) * .1 - .03, .04, .16, .04); s.rotation.z = -Math.sin(a) * .5; } P(J.chest, GEO.sph, bas(0xff4a6a), 0, .1, .135, .09); const g = glowSprite(0xff4a6a, .9, .8); g.position.set(0, .1, .16); J.chest.add(g); sword(1.25, 0xff4a6a); } else sword(.85, 0x9a7aff);
  } else if (tree) {
    for (const [x, y, z, rz, len] of [[-.1, .24, 0, .5, .34], [.11, .25, 0, -.45, .4], [0, .27, -.03, .05, .3], [-.17, .2, .02, 1.1, .2], [.18, .21, .02, -1.2, .22]]) { const b = P(H, GEO.cyl, barkM, x, y, z, .03, len, .03); b.rotation.z = rz; }
    const lm = mat(null, 0xffffff, .85, 0, { map: TEX.leaf, alphaTest: .4, side: THREE.DoubleSide }), pg = new THREE.PlaneGeometry(1, 1);
    for (const [p, x, y, z, s] of [[H, 0, .42, 0, .5], [H, .15, .35, .05, .4], [J.shL, 0, .08, 0, .5], [J.shR, 0, .08, 0, .5], [J.chest, 0, .2, -.15, .6], [J.elL, 0, -.1, 0, .35], [J.elR, 0, -.1, 0, .35]]) { const l = P(p, pg, lm, x, y, z, s); l.rotation.set(x * 9, y * 7, z * 5 + s); l.castShadow = false; }
    P(J.chest, GEO.sph, bas(0x9dff6a), 0, .08, .13, .07); const g = glowSprite(0x9dff6a, .8, .7); g.position.set(0, .08, .16); J.chest.add(g); for (const s of [-1, 1]) P(H, GEO.sph, bas(0xd8ff7a), s * .05, .11, .1, .035);
    for (const n of ['L', 'R']) { const c = P(J['ha' + n], GEO.cone, barkM, 0, -.2, 0, .05, .3, .05); c.rotation.x = Math.PI; }
  } else hair(0x5a4630);
  skinify(root); ground(root, 1.1);
  if (o.scale) root.scale.setScalar(o.scale);
  const u = root.userData = { J, baseScale: o.scale || 1, phase: Math.random() * 6, t: Math.random() * 9, sp: 0, atkT: 0, atkKind: '', atkDur: .35, dead: 0, c: {}, tg: {} }, legAmp = robed ? .5 : 1, c = u.c, t = u.tg, spinners = []; root.traverse(x => { if (x.userData.spin) spinners.push(x); });
  for (const k of ['hipLx', 'hipRx', 'knLx', 'knRx', 'shLx', 'shRx', 'shLz', 'shRz', 'elLx', 'elRx', 'spx', 'chy', 'hy', 'hpy', 'nk', 'clk']) c[k] = 0;
  u.anim = (dt, s) => {
    u.sp += ((s.moving ? 1 : 0) - u.sp) * Math.min(1, dt * 9); const k = u.sp, kl = k * legAmp; u.phase += dt * (2 + 9.2 * k); u.t += dt;
    const sn = Math.sin(u.phase), cs = Math.cos(u.phase), br = Math.sin(u.t * 1.7); let rate = 15, spin = 0;
    t.hipLx = -sn * .8 * kl; t.hipRx = sn * .8 * kl; t.knLx = Math.max(0, cs) * 1.25 * kl + .04; t.knRx = Math.max(0, -cs) * 1.25 * kl + .04;
    t.shLx = sn * .65 * k; t.shRx = -sn * .65 * k; t.shLz = -.08; t.shRz = .08; t.elLx = -.2 - .6 * k - Math.max(0, -sn) * .25 * k; t.elRx = -.2 - .6 * k - Math.max(0, sn) * .25 * k;
    t.spx = .03 + .14 * k + br * .012; t.chy = sn * .15 * k; t.hy = -sn * .1 * k; t.hpy = -Math.abs(cs) * .035 * k + br * .004; t.nk = -.06 * k; t.clk = .05 + .55 * k + sn * .06 * k;
    if (u.atkT > 0) {
      u.atkT -= dt / u.atkDur; const q = 1 - Math.max(0, u.atkT), K = u.atkKind; rate = 30;
      if (K === 'melee') {
        const w = Math.min(1, q / .28), st = q < .28 ? 0 : Math.min(1, (q - .28) / .26), e = 1 - (1 - st) ** 3, out = q > .6 ? (q - .6) / .4 : 0, kp = 1 - out;
        t.shRx = lerp(lerp(lerp(-.4, -2.75, w), -.5, e), t.shRx, out); t.shRz = lerp(.3, -.4, e) * kp; t.elRx = lerp(lerp(lerp(-.4, -1.5, w), -.15, e), t.elRx, out); t.chy = lerp(lerp(lerp(0, .6, w), -.65, e), t.chy, out); t.spx += lerp(-.05, .28, e) * kp; t.shLx = lerp(t.shLx, -.5, kp); t.elLx = lerp(t.elLx, -1.1, kp);
      } else if (K === 'shoot') { t.shLx = -1.52; t.elLx = -.06; t.shLz = -.12; t.shRx = -1.4; t.elRx = q < .45 ? -2.05 : -1.1; t.chy = .35; t.spx = .02; }
      else if (K === 'cast') { const e = 1 - (1 - q) ** 2; t.shRx = lerp(-2.3, -1.3, e); t.elRx = -.3; t.shLx = -.7; t.elLx = -1; t.chy = lerp(.3, -.3, e); t.spx += .08; }
      else if (K === 'spin') { spin = q * Math.PI * 4; t.shLz = -1.35; t.shRz = 1.35; t.shLx = t.shRx = -.2; t.elLx = t.elRx = -.1; }
      else { const up = Math.sin(Math.min(1, q * 1.3) * Math.PI); t.shLx = t.shRx = lerp(-.6, -2.85, up); t.elLx = t.elRx = -.35; t.shLz = -.25; t.shRz = .25; t.spx -= .12 * up; }
    }
    if (s.block) { t.shLx = -1.2; t.elLx = -1.25; t.shLz = .35; }
    if (s.roll > 0) { t.knLx = t.knRx = 1.9; t.hipLx = t.hipRx = -1.5; t.spx = .9; rate = 30; }
    const a = Math.min(1, dt * rate); for (const key in t) c[key] += (t[key] - c[key]) * a;
    J.hipL.rotation.x = c.hipLx; J.hipR.rotation.x = c.hipRx; J.knL.rotation.x = c.knLx; J.knR.rotation.x = c.knRx;
    J.shL.rotation.set(c.shLx, 0, c.shLz); J.shR.rotation.set(c.shRx, 0, c.shRz); J.elL.rotation.x = c.elLx; J.elR.rotation.x = c.elRx;
    J.spine.rotation.x = c.spx; J.chest.rotation.y = c.chy; J.hips.rotation.y = c.hy + spin; J.hips.position.y = .96 + c.hpy; J.neck.rotation.x = c.nk; if (J.cloak) J.cloak.rotation.x = c.clk;
    u.dead += ((s.dead ? 1 : 0) - u.dead) * Math.min(1, dt * 6);
    body.rotation.x = s.roll > 0 ? (1 - s.roll) * Math.PI * 2 : -u.dead * 1.5; body.position.y = s.roll > 0 ? .55 : lerp(.9, .17, u.dead);
    for (const x of spinners) x.rotation.y += dt * 2;
  };
  u.attack = (kind = 'melee', dur = .42) => { u.atkT = 1; u.atkKind = kind; u.atkDur = dur; };
  return root;
}

// ---------- creatures ----------
function finish(root, u, scale, shadow) { skinify(root); ground(root, shadow); root.scale.setScalar(scale); u.baseScale = scale; u.atkT = 0; if (!u.attack) u.attack = () => { u.atkT = 1; }; root.userData = u; return root; }
// a gloomling: a lump of living shadow around a trapped spark of light
export function makeShade(d) {
  const root = new THREE.Group(), b = new THREE.Group(), u = { phase: Math.random() * 6, dead: 0 }; root.add(b);
  const m = mat(null, d.tint || 0x130d22, .32), lumps = [];
  for (const [x, y, z, s] of [[0, .46, 0, 1.15], [.22, .62, -.1, .72], [-.24, .5, .12, .68], [.05, .86, .02, .6], [-.1, .3, -.25, .7]]) { const l = new THREE.Group(); l.position.set(x, y, z); l.scale.set(s, s * .85, s); b.add(l); P(l, GEO.blob, m, 0, 0, 0); l.userData.o = [x, y, z, s]; lumps.push(l); }
  const eyeC = d.eye || 0xd9a8ff; for (const s of [-1, 1]) P(b, GEO.sph, bas(eyeC), s * .19, .62, .5, .16, .06, .06).rotation.z = s * .35;
  P(b, GEO.sph, bas(0xfff0c8), 0, .5, 0, .2); const g = glowSprite(eyeC, 2.6, .35); g.position.y = .55; b.add(g);
  const wisps = [0, 1, 2].map(i => { const w = new THREE.Group(); w.position.set((i - 1) * .22, .85, -.05); b.add(w); P(w, GEO.cone, m, 0, .27, 0, .16, .55, .16); return w; });
  if (d.crown) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, s = P(b, GEO.cone, mat('bark', 0x8a9a80, .9), Math.sin(a) * .42, 1.05, Math.cos(a) * .42, .1, .5, .1); s.rotation.set(Math.cos(a) * .7, 0, -Math.sin(a) * .7); }
  u.anim = (dt, s) => {
    u.phase += dt * (s.moving ? 8 : 2.6); const p = u.phase; if (u.atkT > 0) u.atkT -= dt * 3; const a = Math.max(u.atkT, 0); u.dead += ((s.dead ? 1 : 0) - u.dead) * Math.min(1, dt * 6);
    lumps.forEach((l, i) => { const o = l.userData.o, k = Math.sin(p + i * 1.7); l.position.set(o[0] + Math.sin(p * .7 + i) * .05, o[1] + k * .06, o[2] + Math.cos(p * .6 + i * 2) * .05 + (i ? 0 : a * .2)); l.scale.set(o[3] * (1 + k * .07), o[3] * .85 * (1 - k * .09), o[3] * (1 + k * .07)); });
    wisps.forEach((w, i) => { w.rotation.z = Math.sin(p * .9 + i * 2) * .35; w.rotation.x = -.2 - (s.moving ? .5 : 0) + Math.cos(p * .7 + i) * .2; });
    b.position.y = s.moving ? Math.abs(Math.sin(p * .5)) * .12 : 0; b.position.z = a * .55; b.scale.set(1 + u.dead * .5, 1 - u.dead * .8, 1 + u.dead * .5);
  };
  return finish(root, u, d.scale || 1, 1.5);
}
export function makeQuad(kind) {
  const root = new THREE.Group(), b = new THREE.Group(), u = { phase: Math.random() * 6, sp: 0, dead: 0 }; root.add(b);
  const C = { wolf: [0x8a8478, 0x5a554c, 1, .2, .78, .72], boar: [0x5a4434, 0x33261c, 1.05, .3, .7, .62], cat: [0xd8964e, 0xf0e2c8, .4, .16, .6, .6] }[kind], fur = mat('fur', C[0], 1), fur2 = mat('fur', C[1], 1), gi = C[3], len = C[4], hy = C[5], boar = kind === 'boar';
  if (boar) { // one smooth hide: high bristled shoulders falling away to narrow hindquarters, turned on a lathe and then pressed into shape
    const g = new THREE.LatheGeometry([[0, -.66], [.14, -.64], [.25, -.52], [.3, -.3], [.325, -.05], [.36, .2], [.365, .38], [.31, .54], [.2, .64], [0, .68]].map(q => new THREE.Vector2(q[0], q[1])), 22).rotateX(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sh = Math.max(0, 1 - Math.abs(z - .3) / .45); p.setXYZ(i, x * (.8 + (y < 0 ? .06 : 0)), y * (y > 0 ? 1 + sh * .22 : .92) , z); } g.computeVertexNormals();
    P(b, g, fur, 0, hy + .02, 0);
    for (let i = 0; i < 9; i++) { const z = .5 - i * .1, br = P(b, GEO.cone, fur2, 0, hy + .36 + Math.max(0, 1 - Math.abs(z - .3) / .45) * .08 - (i > 5 ? (i - 5) * .025 : 0), z, .05, .13 + (i < 5 ? .05 : 0), .11); br.rotation.x = -.5; }
  } else { const tr = P(b, CAP(gi, len), fur, 0, hy, 0); tr.rotation.x = Math.PI / 2; P(b, GEO.sph, fur, 0, hy + .03, len * .42, gi * 2.5, gi * 2.6, gi * 2.9); P(b, GEO.sph, fur, 0, hy, -len * .45, gi * 2.3, gi * 2.3, gi * 2.6); }
  const neck = new THREE.Group(); neck.position.set(0, hy + (boar ? -.02 : .1), len * .55); b.add(neck); const nk = P(neck, CAP(gi * .62, .2), fur, 0, .06, .1); nk.rotation.x = boar ? 1.4 : .9;
  const head = new THREE.Group(); head.position.set(0, boar ? .03 : .2, .27); neck.add(head);
  if (boar) { // a long wedge of a head ending in a flat snout disc
    const g = new THREE.LatheGeometry([[0, -.16], [.17, -.14], [.215, -.02], [.2, .12], [.15, .28], [.105, .42], [.098, .5], [.085, .525], [0, .53]].map(q => new THREE.Vector2(q[0], q[1])), 18).rotateX(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * .82); g.computeVertexNormals(); const hd = P(head, g, fur, 0, -.02, -.02); hd.rotation.x = .3;
    P(head, GEO.cyl, mat(null, 0x2a1c18, .5), 0, -.175, .485, .16, .02, .14).rotation.x = Math.PI / 2 + .3; for (const s of [-1, 1]) P(head, GEO.sph, mat(null, 0x0c0808, .4), s * .035, -.18, .5, .028);
  } else { P(head, GEO.sph, fur, 0, 0, 0, gi * 1.75, gi * 1.6, gi * 2.1); const sn = P(head, CAP(gi * .3, .16), fur2, 0, -.04, gi * 1.15); sn.rotation.x = Math.PI / 2; P(head, GEO.sph, mat(null, 0x15100c, .4), 0, -.03, gi * 1.15 + .14, .06); }
  for (const s of [-1, 1]) {
    const ear = P(head, GEO.cone, fur2, s * gi * (boar ? .5 : .55), gi * (boar ? .62 : .75), boar ? 0 : -.04, boar ? .11 : .08, boar ? .17 : .14, .05); ear.rotation.z = -s * (boar ? .6 : .25); if (boar) ear.rotation.x = -.3;
    P(head, GEO.sph, kind === 'cat' ? mat(null, 0x1a1a1a, .3) : bas(kind === 'wolf' ? 0xffd86a : 0xff8a4a), s * gi * (boar ? .44 : .52), boar ? .05 : .04, gi * (boar ? .62 : .78), boar ? .026 : .035);
    if (boar) { const tk = P(head, new THREE.TorusGeometry(.075, .017, 6, 10, 2.1), mat(null, 0xe8dcc0, .45), s * .105, -.13, .33); tk.rotation.set(.2, s * 1.2, .9); }
  }
  const tail = new THREE.Group(); tail.position.set(0, hy + .05, -len * .5 - gi * .9); b.add(tail); const tl = P(tail, GEO.cone, fur2, 0, 0, boar ? -.08 : -.22, .1, boar ? .18 : .5, .1); tl.rotation.x = kind === 'cat' ? -.4 : -2;
  const legs = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const up = new THREE.Group(); up.position.set(x * gi * .75, hy - gi * .3, z * len * .43); b.add(up); const L = (hy - gi * .3) / 2; P(up, CAP(.06, L - .08), fur, 0, -L / 2, 0); const lo = new THREE.Group(); lo.position.y = -L; up.add(lo); P(lo, CAP(.042, L - .08), fur2, 0, -L / 2 + .02, 0); P(lo, GEO.sph, fur2, 0, -L + .04, .03, .1, .07, .14); legs.push([up, lo, z]); }
  u.anim = (dt, s) => {
    u.sp += ((s.moving ? 1 : 0) - u.sp) * Math.min(1, dt * 9); const k = u.sp; u.phase += dt * (2 + 12 * k); const p = u.phase; if (u.atkT > 0) u.atkT -= dt * 3; const a = Math.max(u.atkT, 0);
    legs.forEach(([up, lo, z], i) => { const ph = p + (i === 0 || i === 3 ? 0 : Math.PI) + (z < 0 ? .4 : 0), sv = Math.sin(ph); up.rotation.x = -sv * .7 * k; lo.rotation.x = (z > 0 ? -1 : 1) * Math.max(0, Math.cos(ph)) * .9 * k; });
    tail.rotation.y = Math.sin(p * .6) * .35; neck.rotation.x = Math.sin(p * 2) * .05 * k - a * .5 + Math.sin(p * .3) * .04; head.rotation.x = a * .6;
    b.position.y = Math.abs(Math.sin(p)) * .05 * k; b.position.z = Math.sin(a * Math.PI) * .5;
    u.dead += ((s.dead ? 1 : 0) - u.dead) * Math.min(1, dt * 6); b.rotation.z = u.dead * 1.5; b.position.y += u.dead * gi;
  };
  return finish(root, u, C[2], 1.5);
}
export function makeWisp(color = 0x9fe8ff) {
  const root = new THREE.Group(), b = new THREE.Group(), u = { phase: Math.random() * 6 }; b.position.y = 1.3; root.add(b);
  P(b, GEO.sph, bas(0xffffff), 0, 0, 0, .34); b.add(glowSprite(color, 3.4, .9)); const orb = new THREE.Group(); b.add(orb);
  for (let i = 0; i < 4; i++) P(orb, GEO.sph, bas(color), Math.sin(i * 1.57) * .6, Math.cos(i * 2.1) * .15, Math.cos(i * 1.57) * .6, .09);
  u.anim = (dt, s) => { u.phase += dt * 2; if (u.atkT > 0) u.atkT -= dt * 2; b.position.y = s.dead ? .3 : 1.3 + Math.sin(u.phase) * .25; orb.rotation.y += dt * (2 + Math.max(u.atkT, 0) * 14); orb.rotation.x = Math.sin(u.phase * .6) * .5; b.scale.setScalar(s.dead ? .3 : 1 + Math.max(u.atkT, 0) * .4); };
  return finish(root, u, 1, .8);
}
export function makeBat() {
  const root = new THREE.Group(), b = new THREE.Group(), u = { phase: Math.random() * 6 }, fur = mat('fur', 0x3a3038, 1), skin = mat('leather', 0x4a3a40, .7, 0, { side: THREE.DoubleSide }); b.position.y = 1.8; root.add(b);
  P(b, GEO.sph, fur, 0, 0, 0, .3, .34, .3); P(b, GEO.sph, fur, 0, .2, .08, .2, .18, .2);
  for (const s of [-1, 1]) { P(b, GEO.cone, fur, s * .07, .34, .06, .07, .16, .04); P(b, GEO.sph, bas(0xff4a4a), s * .05, .22, .17, .03); }
  u.w = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * .12, .08, 0); b.add(w); const m = P(w, WING, skin, 0, 0, 0, s * .95, .95, .95); m.castShadow = false; return w; });
  u.anim = (dt, s) => { u.phase += dt * 15; if (u.atkT > 0) u.atkT -= dt * 3; const k = Math.sin(u.phase); u.w[0].rotation.z = -k * .8; u.w[1].rotation.z = k * .8; b.position.y = s.dead ? .25 : 1.8 + Math.sin(u.phase * .2) * .2 - Math.max(u.atkT, 0) * .6; b.position.z = Math.max(u.atkT, 0) * .5; };
  return finish(root, u, 1, .7);
}
let golemGeos = null, golemMats = null;
// The Hollow's golem: a giant stacked from real boulders (the photo-surfaced rocks of the landscape when they loaded, hand-built ones otherwise),
// with joints at shoulders, elbows, hips and knees, a crystal heart in the chest and crystals growing out of its back.
export function makeGolem() {
  if (!golemGeos) {
    if (NAT.rocks) { golemGeos = NAT.rocks.map(g => g.clone().scale(.5, .5, .5)); const a = NAT.rockMat.clone(), b = NAT.rockMat.clone(); a.color.setRGB(1.5, 1.44, 1.8); b.color.setRGB(1.02, .97, 1.32); for (const m of [a, b]) { m.side = THREE.FrontSide; m.envMapIntensity = .5; if (!G.Q.high) m.normalMap = null; } golemMats = [a, b]; }
    else { golemGeos = [3.1, 8.2, 11.7, 17.4].map(s => boxUV(rockGeo(s, 2, 1), 1.1)); golemMats = [mat('rock', 0xb8aee0, .9), mat('rock', 0x8a82b0, .9)]; }
  }
  const root = new THREE.Group(), b = new THREE.Group(), u = { phase: 0, dead: 0, br: Math.random() * 6 }, [m, m2] = golemMats, cr = bas(0xb58cff), cg = new THREE.CylinderGeometry(.1, .5, 1, 6), n = golemGeos.length; root.add(b); let ri = 0;
  // one boulder: a different rock each time, turned a different way, so no two look alike
  const R = (p, x, y, z, sx, sy, sz, mm = m) => { const o = P(p, golemGeos[ri % n], mm, x, y, z, sx, sy, sz); o.rotation.set(ri * 1.7, ri * 2.3, ri * .9); ri++; return o; };
  const J = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const shard = (p, x, y, z, s, rx, rz) => { const c = P(p, cg, cr, x, y, z, s * .6, s * 2.2, s * .6); c.rotation.set(rx, 0, rz); return c; };
  R(b, 0, 1.55, 0, 1.7, 1, 1.35, m2);                                        // pelvis
  const torso = J(b, 0, 1.9, 0); R(torso, 0, .35, 0, 1.9, 1.1, 1.5, m2); R(torso, 0, 1.15, 0, 2.9, 2, 2.1); R(torso, -.75, 1.75, .1, 1.2, .9, 1.2, m2); R(torso, .75, 1.75, .1, 1.2, .9, 1.2, m2);
  const heart = P(torso, GEO.oct, cr, 0, 1.15, .95, .34, .5, .22), hg = glowSprite(0xb58cff, 1.9, .6); hg.position.set(0, 1.15, 1.12); torso.add(hg);
  for (const [x, y, z, s] of [[-.6, 1.9, -.75, .5], [.5, 2.1, -.85, .7], [0, 1.5, -1.05, .6], [.95, 1.7, -.6, .4], [-1.05, 1.8, -.35, .45], [.3, 1.1, -1.05, .4]]) shard(torso, x, y, z, s, -.5, -x * .5);
  const bg = glowSprite(0xb58cff, 5, .4); bg.position.set(0, 1.8, -.9); torso.add(bg);
  const head = J(torso, 0, 2.3, .2); R(head, 0, 0, 0, 1.15, 1, 1.15); R(head, 0, -.32, .28, .8, .45, .7, m2); for (const s of [-1, 1]) P(head, GEO.sph, bas(0x9feaff), s * .2, .05, .5, .1, .05, .05); const eg = glowSprite(0x7fe0ff, 1.5, .6); eg.position.set(0, .05, .56); head.add(eg);
  u.arms = [-1, 1].map(s => {
    const sh = J(torso, s * 1.75, 1.6, 0); R(sh, 0, 0, 0, 1.35, 1.2, 1.35, m2); R(sh, s * .05, -.8, 0, .9, 1.2, .9);
    const el = J(sh, s * .05, -1.45, 0); shard(el, s * .3, .05, -.1, .28, -.4, -s * .9); R(el, 0, -.55, .05, 1.05, 1.3, 1.05, m2); R(el, 0, -1.4, .1, 1.35, 1.2, 1.35);
    return [sh, el];
  });
  u.legs = [-1, 1].map(s => {
    const hip = J(b, s * .62, 1.45, 0); R(hip, 0, -.4, 0, 1, 1.1, 1.05);
    const kn = J(hip, 0, -.82, .02); R(kn, 0, -.3, 0, .9, 1, .95, m2); R(kn, 0, -.56, .18, 1.1, .32, 1.4);
    return [hip, kn];
  });
  u.anim = (dt, s) => {
    u.phase += dt * (s.moving ? 4.6 : 0); u.br += dt; if (u.atkT > 0) u.atkT -= dt * 1.6; const a = Math.max(u.atkT, 0), up = Math.sin(a * Math.PI), sw = Math.sin(u.phase), k = s.moving ? 1 : 0, breath = Math.sin(u.br * 1.3);
    u.legs.forEach(([hip, kn], i) => { const q = i ? -sw : sw; hip.rotation.x = q * .5 * k; kn.rotation.x = Math.max(0, -q) * .7 * k; });
    u.arms.forEach(([sh, el], i) => { const q = i ? sw : -sw; sh.rotation.x = q * .4 * k - up * 2.7; sh.rotation.z = (i ? 1 : -1) * (.08 + breath * .02 - up * .25); el.rotation.x = -.25 - Math.max(0, q) * .3 * k - up * .5 + Math.max(0, .5 - a) * (a > 0 ? 1.2 : 0); });
    torso.rotation.y = sw * .12 * k; torso.rotation.z = Math.cos(u.phase) * .04 * k; torso.rotation.x = .06 + breath * .015 - up * .28 + (a > 0 && a < .45 ? (.45 - a) * 1.5 : 0); head.rotation.y = Math.sin(u.br * .5) * .12; head.rotation.x = -up * .2;
    b.position.y = Math.abs(sw) * .1 * k - (a > 0 && a < .45 ? (.45 - a) * .5 : 0); const pulse = .75 + .25 * Math.sin(u.br * 2.4) + up * .6; hg.material.opacity = .6 * pulse; heart.scale.set(.34 * (1 + up * .3), .5 * (1 + up * .3), .22);
    u.dead += ((s.dead ? 1 : 0) - u.dead) * Math.min(1, dt * 4); b.rotation.x = -u.dead * 1.45; if (u.dead > .01) { hg.material.opacity *= 1 - u.dead; bg.material.opacity = .4 * (1 - u.dead); eg.material.opacity = .6 * (1 - u.dead); }
  };
  return finish(root, u, 1, 3.4);
}
// ---------- what enemies carry ----------
const POLES = { trident: 1, root: 1, scythe: 1 }; // long things are carried upright, like a staff; the rest points out of the thumb side of the fist
// Each builder fills a group that sits in the right fist with its long axis along +y (the hand holds it at y = 0).
const ARMS = {
  club(w) { const wood = mat('wood', 0x6a4a2c, .85), bone = mat(null, 0xe6dcc2, .5); P(w, GEO.trunk, wood, 0, .14, 0, .06, .42, .06).rotation.x = Math.PI; P(w, GEO.sph, wood, 0, .4, 0, .17, .26, .17); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, sp = P(w, GEO.cone, bone, Math.sin(a) * .08, .4 + (i % 2 ? .05 : -.04), Math.cos(a) * .08, .035, .1, .035); sp.rotation.set(Math.cos(a) * 1.4, 0, -Math.sin(a) * 1.4); } },
  cleaver(w) { const iron = mat('metal', 0x66705e, .55, .7), bone = mat(null, 0xe0d6bc, .5); P(w, GEO.cyl, bone, 0, .04, 0, .04, .22, .04); P(w, GEO.sph, bone, 0, -.08, 0, .07); P(w, GEO.box, iron, 0, .3, .07, .018, .3, .2); P(w, GEO.box, mat('metal', 0x9aa890, .4, .8), 0, .3, .17, .01, .3, .03); },
  trident(w) { const shaft = mat('wood', 0x8aa6a0, .7), coral = mat(null, 0xdff2ee, .4); P(w, GEO.cyl, shaft, 0, .16, 0, .032, .86, .032); P(w, GEO.box, coral, 0, .58, 0, .2, .03, .03); for (const x of [-.09, 0, .09]) P(w, GEO.cone, coral, x, .7 + (x ? 0 : .05), 0, .035, x ? .22 : .3, .035); },
  ember(w) { const coal = mat('wood', 0x2a2320, .95); P(w, GEO.trunk, coal, 0, .14, 0, .055, .44, .055).rotation.x = Math.PI; P(w, GEO.rock, coal, 0, .4, 0, .2, .22, .2); P(w, GEO.rock, bas(0xff7a2a), 0, .41, 0, .15, .17, .15); const g = glowSprite(0xff8a3a, .7, .7); g.position.y = .42; w.add(g); },
  root(w) { const bk = mat('wood', 0x8f7a4e, .9); P(w, GEO.trunk, bk, 0, .22, 0, .07, .95, .07).rotation.x = Math.PI; P(w, GEO.rock, bk, .03, .7, 0, .17, .12, .17); for (let i = 0; i < 4; i++) { const a = i * 1.7, t = P(w, GEO.cone, bk, Math.sin(a) * .07, .6 + i * .05, Math.cos(a) * .07, .035, .2, .035); t.rotation.set(Math.cos(a) * .9, 0, -Math.sin(a) * .9); } P(w, GEO.sph, bas(0xd8ff6a), .03, .76, 0, .16); const g = glowSprite(0xd8ff6a, .9, .7); g.position.set(.03, .74, 0); w.add(g); },
  scythe(w) { const wood = mat('wood', 0x2e2830, .8), steel = mat('metal', 0x6a6478, .4, .9); P(w, GEO.cyl, wood, 0, .3, 0, .04, 1.5, .04); const b1 = P(w, GEO.box, steel, 0, 1.02, .2, .02, .11, .46); b1.rotation.x = .25; const b2 = P(w, GEO.cone, steel, 0, .93, .56, .02, .36, .09); b2.rotation.x = 1.95; P(w, GEO.box, bas(0xb48cff), 0, .975, .22, .008, .02, .44).rotation.x = .25; },
  thorn(w) { const bk = mat('bark', 0xc8beb0, .95); P(w, GEO.trunk, bk, 0, .3, 0, .1, .95, .1).rotation.x = Math.PI; P(w, GEO.rock, bk, 0, .78, 0, .26, .3, .26); for (let i = 0; i < 7; i++) { const a = i * 2.4, t = P(w, GEO.cone, mat(null, 0x3a2a1c, .6), Math.sin(a) * .1, .5 + i * .06, Math.cos(a) * .1, .04, .16, .04); t.rotation.set(Math.cos(a) * 1.3, 0, -Math.sin(a) * 1.3); } },
};
// ---------- the dragon you ride ----------
// Built by hand: a body turned on a lathe, a neck and a tail of segments that sway, four legs that tuck in on the wing, and wings of skin
// stretched over finger bones that beat in two parts (arm and hand). It wears the colour of its rider.
// userData: anim(dt, { fly: 0 on the ground .. 1 in the air, speed: 0..1, fire: 0..1 }), seat (where the rider sits), mouth (where the fire comes from)
let dragonTex = null;
function dragonSkins() {
  if (dragonTex) return dragonTex;
  const mk = draw => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
  const scale = mk(g => { g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 18; r++) for (let i = -1; i < 9; i++) { const x = i * 32 + (r % 2 ? 16 : 0) + 16, y = r * 16 - 10, gr = g.createRadialGradient(x, y, 2, x, y + 5, 21); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.7, '#c2c2c2'); gr.addColorStop(1, '#7c7c7c'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 17, 0, Math.PI); g.fill(); g.strokeStyle = 'rgba(30,30,30,.5)'; g.lineWidth = 1.4; g.stroke(); } });
  const skin = mk(g => { const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(.5, '#f4f4f4'); gr.addColorStop(1, '#b0b0b0'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(60,40,40,.28)'; for (let i = 0; i < 26; i++) { g.lineWidth = .6 + (i % 3) * .5; g.beginPath(); g.moveTo(150 + Math.sin(i * 7.1) * 30, 40 + Math.cos(i * 3.3) * 20); g.quadraticCurveTo(128 + Math.sin(i * 1.7) * 90, 128, Math.sin(i * 2.9) * 128 + 128, 256); g.stroke(); } });
  scale.repeat.set(5, 4); return dragonTex = { scale, skin };
}
const dragonMats = new Map();
export function makeDragon(color = 0xd0432a) {
  let M = dragonMats.get(color);
  if (!M) {
    const T = dragonSkins(), hsl = {}, c = new THREE.Color(color); c.getHSL(hsl); const body = new THREE.Color().setHSL(hsl.h, Math.max(.62, hsl.s), .4), wing = new THREE.Color().setHSL((hsl.h + (hsl.h > .5 && hsl.h < .75 ? -.05 : .045) + 1) % 1, Math.max(.6, hsl.s), .52); // a blue dragon's wings lean to sky blue, the others a step warmer
    M = { skin: new THREE.MeshStandardMaterial({ color: body, map: T.scale, roughness: .5, metalness: .1 }), belly: new THREE.MeshStandardMaterial({ color: 0xf0dcae, map: T.scale, roughness: .7 }), wing: new THREE.MeshStandardMaterial({ color: wing, map: T.skin, roughness: .75, side: THREE.DoubleSide, emissive: wing, emissiveIntensity: .16 }),
      horn: new THREE.MeshStandardMaterial({ color: 0xefe4c8, roughness: .4 }), claw: new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: .5 }), leather: mat('leather', 0x6a4426, .8), eye: bas(0xffd23a), dark: bas(0x120c0a) };
    dragonMats.set(color, M);
  }
  const root = new THREE.Group(), b = new THREE.Group(), u = { ph: Math.random() * 6, f: 0, fire: 0 }; root.add(b);
  const J = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const lathe = (pts, sx, sy) => { const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), 22).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) * sx, p.getY(i) * sy); g.computeVertexNormals(); return g; };
  // a tapering bone or horn from a to b
  const _a = new THREE.Vector3(), _d = new THREE.Vector3(), UPY = new THREE.Vector3(0, 1, 0);
  const limb = (p, a, e, r0, r1, m) => { _a.set(...a); _d.set(...e).sub(_a); const len = _d.length(), o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 7), m); o.position.copy(_a).addScaledVector(_d, .5); o.quaternion.setFromUnitVectors(UPY, _d.normalize()); o.castShadow = true; p.add(o); return o; };
  const fin = (p, y, z, s) => { const f = P(p, GEO.cone, M.wing, 0, y, z, .05 * s, .3 * s, .22 * s); f.rotation.x = -.5; return f; };
  // body, belly and saddle
  const trunk = J(b, 0, .8, 0); P(trunk, lathe([[0, -1.15], [.12, -1.1], [.27, -.85], [.4, -.45], [.47, 0], [.46, .4], [.38, .8], [.27, 1.05], [.16, 1.18], [0, 1.2]], 1, .92), M.skin, 0, 0, 0);
  P(trunk, lathe([[0, -1.05], [.2, -.85], [.33, -.4], [.39, 0], [.37, .45], [.28, .85], [.15, 1.12], [0, 1.16]], .82, .9), M.belly, 0, -.1, .02);
  for (let i = 0; i < 6; i++) fin(trunk, .5 - Math.abs(i - 2) * .035, -.85 + i * .3 + (i > 2 ? .35 : 0), i > 2 ? .8 : 1);
  P(trunk, GEO.sph, M.leather, 0, .4, .12, .62, .2, .66); P(trunk, GEO.box, M.leather, 0, .2, .12, .98, .05, .16); u.seat = J(trunk, 0, .47, .1);
  // neck and head
  const neck = [], NR = [.27, .24, .215, .195, .18], NP = [-.85, -.3, 0, .3, .4]; let np = J(trunk, 0, .18, .98);
  for (let i = 0; i < 5; i++) { const g = J(np, 0, 0, i ? .27 : 0); g.rotation.x = NP[i]; g.userData.r = NP[i]; P(g, GEO.sph, M.skin, 0, 0, .13, NR[i] * 2, NR[i] * 2, .52); P(g, GEO.sph, M.belly, 0, -NR[i] * .3, .15, NR[i] * 1.5, NR[i] * 1.55, .46); fin(g, NR[i] * .95, .12, .62); neck.push(g); np = g; }
  const head = J(np, 0, 0, .27); head.rotation.x = .45; head.userData.r = .45;
  P(head, GEO.sph, M.skin, 0, .03, .1, .5, .44, .58); P(head, GEO.sph, M.skin, 0, -.02, .4, .34, .27, .58); P(head, GEO.sph, M.skin, 0, -.01, .64, .26, .2, .22);
  const jaw = J(head, 0, -.1, .08); P(jaw, GEO.sph, M.belly, 0, -.03, .28, .29, .11, .58); P(jaw, GEO.sph, M.dark, 0, .02, .3, .2, .03, .44);
  for (const s of [-1, 1]) {
    P(head, GEO.sph, M.skin, s * .14, .15, .2, .17, .11, .24); P(head, GEO.sph, M.eye, s * .175, .09, .27, .1, .1, .1); P(head, GEO.sph, M.dark, s * .212, .09, .285, .03, .085, .04); P(head, GEO.sph, M.dark, s * .06, .04, .735, .04, .03, .03);
    limb(head, [s * .12, .18, -.02], [s * .2, .42, -.42], .065, .012, M.horn); limb(head, [s * .2, .02, 0], [s * .38, .06, -.22], .045, .01, M.horn);
    for (let i = 0; i < 3; i++) { const tth = P(jaw, GEO.cone, M.horn, s * (.11 - i * .012), .035, .2 + i * .13, .03, .07, .03); }
  }
  u.mouth = J(head, 0, -.06, .8);
  // tail
  const tail = []; let tp = J(trunk, 0, .02, -1.05); tp.rotation.y = Math.PI;
  for (let i = 0; i < 8; i++) { const r = .25 - i * .027, g = J(tp, 0, 0, i ? .3 : 0); P(g, GEO.sph, M.skin, 0, 0, .15, r * 2, r * 1.9, .6); if (i < 7) fin(g, r * .9, .15, .55 - i * .04).rotation.x = .5; tail.push(g); tp = g; }
  P(tp, GEO.oct, M.wing, 0, 0, .42, .46, .05, .56);
  // legs
  const legs = [];
  for (const [sx, z, front] of [[-1, .55, 1], [1, .55, 1], [-1, -.5, 0], [1, -.5, 0]]) {
    const hip = J(trunk, sx * (front ? .3 : .34), -.16, z); P(hip, GEO.sph, M.skin, 0, -.14, 0, front ? .26 : .34, .42, front ? .3 : .4);
    const kn = J(hip, 0, -.31, .02); P(kn, CAP(.07, .2), M.skin, 0, -.14, 0); P(kn, GEO.sph, M.skin, 0, -.3, .07, .2, .1, .32); for (let i = -1; i <= 1; i++) { const cl = P(kn, GEO.cone, M.claw, i * .065, -.31, .25, .045, .13, .045); cl.rotation.x = 1.45; }
    legs.push([hip, kn, front]);
  }
  // wings: an arm (shoulder - elbow - wrist) and a hand of three fingers, each with its sheet of skin
  const S = [0, 0, .1], E = [1.05, .28, -.05], W = [2, .1, .25], Pt = [2, .1, -1.5], Bd = [.15, -.05, -1.25], T1 = [1.35, 0, .5], T2 = [1.25, 0, -.85], T3 = [.65, 0, -1.72];
  const sheet = (pts, sag) => { // a fan of skin over the given outline; the listed edges hang in a little, like cloth between tent poles
    const out = []; pts.forEach((q, i) => { out.push(q); const n = pts[(i + 1) % pts.length]; if (sag.includes(i)) out.push([(q[0] + n[0]) / 2 * .9 + pts[0][0] * .1, (q[1] + n[1]) / 2, (q[2] + n[2]) / 2 * .9 + pts[0][2] * .1]); });
    const cx = out.reduce((a, q) => a + q[0], 0) / out.length, cy = out.reduce((a, q) => a + q[1], 0) / out.length, cz = out.reduce((a, q) => a + q[2], 0) / out.length, pos = [], uv = [];
    out.forEach((q, i) => { const n = out[(i + 1) % out.length]; for (const v of [[cx, cy, cz], q, n]) { pos.push(v[0], v[1], v[2]); uv.push(Math.abs(v[0]) / 3.4, (v[2] + 1.8) / 2.6); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  };
  const wings = [-1, 1].map(s => {
    const X = q => [q[0] * s, q[1], q[2]], sh = J(trunk, s * .26, .3, .42), hand = J(sh, W[0] * s, W[1], W[2]);
    limb(sh, X(S), X(E), .075, .055, M.skin); limb(sh, X(E), X(W), .055, .04, M.skin); limb(sh, X(W), X(Pt), .03, .01, M.skin); const m1 = new THREE.Mesh(sheet([S, E, W, Pt, Bd].map(X), [3]), M.wing); m1.castShadow = true; sh.add(m1);
    const O = [0, 0, 0], PtL = [0, 0, Pt[2] - W[2]]; for (const t of [T1, T2, T3]) limb(hand, O, X(t), .03, .008, M.skin); limb(hand, O, [0, .16, .12], .03, .005, M.claw);
    const m2 = new THREE.Mesh(sheet([O, T1, T2, T3, PtL].map(X), [1, 2, 3]), M.wing); m2.castShadow = true; hand.add(m2);
    return [sh, hand, s];
  });
  const glow = glowSprite(0xff8a2a, 1.1, 0); u.mouth.add(glow);
  u.anim = (dt, s) => {
    const want = s.fly || 0; u.f += (want - u.f) * Math.min(1, dt * 3.2); const f = u.f, sp = s.speed || 0; u.ph += dt * (2.2 + 3.4 * f - 1.2 * f * sp); const p = u.ph; u.fire += (((s.fire || 0) > 0 ? 1 : 0) - u.fire) * Math.min(1, dt * 14);
    const amp = (.62 - .26 * sp) * f, beat = Math.sin(p), lag = Math.sin(p - 1);
    for (const [sh, hand, sd] of wings) { sh.rotation.z = sd * (1.12 * (1 - f) + (.12 + beat * amp) * f); sh.rotation.y = sd * .9 * (1 - f); sh.rotation.x = -.12 * f * beat; hand.rotation.z = sd * (-2.4 * (1 - f) + (lag * amp * .85 - .08) * f); }
    b.position.y = -beat * .13 * f; b.rotation.x = Math.cos(p) * .03 * f;
    neck.forEach((g, i) => { g.rotation.x = g.userData.r + Math.sin(p * .5 + i * .7) * .05 + f * (i < 2 ? .22 : -.06) + beat * .03 * f; g.rotation.y = Math.sin(p * .35 + i * .6) * .07 * (1 - f * .5); });
    head.rotation.x = head.userData.r - f * .22 - u.fire * .25; jaw.rotation.x = .04 + u.fire * .6 + Math.max(0, Math.sin(p * .23)) * .05; glow.material.opacity = u.fire * .9;
    tail.forEach((g, i) => { g.rotation.y = Math.sin(p * .6 - i * .55) * (.1 + i * .018); g.rotation.x = (i < 2 ? .05 : -.06) * (1 - f) + Math.sin(p - i * .5) * .05 * f + (i === 0 ? -.1 * f : 0); });
    for (const [hip, kn, front] of legs) { hip.rotation.x = f * (front ? .95 : 1.1); kn.rotation.x = -f * (front ? 1.5 : 1.2); }
  };
  u.anim(0, {});
  return finish(root, u, .9, 2.6);
}
export function makeEnemyModel(d) {
  // an enemy's blow: its own move, and for those that carry a weapon one of three swings, so that no two blows in a row need look alike
  const melee = (m, dur, armed) => { const at = m.userData.attack, K = armed ? ['melee', 'backhand', 'chop'] : ['melee']; m.userData.attack = () => at(K[Math.floor(Math.random() * K.length)], dur); return m; };
  switch (d.model) {
    case 'blob': return CH.hasChar('gloomling') ? melee(makeHumanoid({ look: d.skin || 'gloom', scale: d.scale || 1 }), .5, true) : makeShade(d);
    case 'wolf': if (CH.hasCreature('fox')) { const m = CH.makeCreature('fox', { scale: (d.scale || 1) * 1.15 }); ground(m, 1.3); return m; } return makeQuad('wolf');
    case 'boar': return makeQuad(d.model);
    case 'wisp': return makeWisp(d.ranged);
    case 'thorn': return melee(makeHumanoid({ look: 'thorn', scale: d.scale || 1 }), .55, true);
    case 'bat': return makeBat();
    case 'golem': return makeGolem();
    case 'warden': return melee(makeHumanoid({ look: 'warden', scale: 2.3 }), .7, true);
    default: return melee(makeHumanoid({ look: 'hollow' }), .5, true);
  }
}

// ---------- world objects ----------
export function makeNode(kind) {
  const g = new THREE.Group();
  if (kind === 'herb') { const lm = mat(null, 0xc8e8a0, .85, 0, { map: TEX.leaf, alphaTest: .4, side: THREE.DoubleSide }), pg = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < 4; i++) { const l = P(g, pg, lm, Math.sin(i * 1.6) * .12, .3, Math.cos(i * 1.6) * .12, .75); l.rotation.set(-.5, i * 1.6, 0); l.castShadow = false; } for (let i = 0; i < 5; i++) P(g, GEO.sph, mat(null, 0xf2e6a0, .6), Math.sin(i * 1.3) * .2, .5 + (i % 2) * .08, Math.cos(i * 1.3) * .2, .07); }
  else if (kind === 'mushroom') { for (const [x, z, s] of [[0, 0, 1], [.28, .14, .6], [-.2, .24, .72]]) { P(g, GEO.cyl, mat(null, 0xe8dcc4, .8), x, .17 * s, z, .1 * s, .34 * s, .1 * s); P(g, GEO.sph, mat('leather', 0xb8663a, .6), x, .37 * s, z, .44 * s, .26 * s, .44 * s); } }
  else if (kind === 'moonpetal') { P(g, GEO.cyl, mat(null, 0x3a6a4a, .8), 0, .3, 0, .03, .6, .03); for (let i = 0; i < 6; i++) { const a = i * 1.047, p = P(g, GEO.sph, bas(0xa8c8ff), Math.sin(a) * .15, .62, Math.cos(a) * .15, .2, .03, .1); p.rotation.y = a + 1.57; } P(g, GEO.sph, bas(0xffffff), 0, .64, 0, .08); const s = glowSprite(0x9ab8ff, 2.4, .8); s.position.y = .6; g.add(s); }
  else if (kind === 'ore') { if (!golemGeos) makeGolem(); P(g, golemGeos[1 % golemGeos.length], mat('rock', 0xffffff, .9), 0, .35, 0, 1.4, 1.1, 1.2); for (const [x, y, z] of [[.34, .62, .3], [-.38, .5, .12], [0, .82, -.2], [.12, .36, .55], [-.2, .7, .35]]) P(g, GEO.rock, mat('metal', 0xd08a4a, .35, .9), x, y, z, .22); }
  else if (kind === 'chest') { const w = mat('wood', 0xd8c4a8, .8), ir = mat('metal', 0x8a8a90, .5, .8); P(g, GEO.box, w, 0, .3, 0, 1.05, .6, .7); const lid = P(g, GEO.cyl, w, 0, .6, 0, .7, 1.05, .7); lid.rotation.z = Math.PI / 2; for (const s of [-1, 0, 1]) { P(g, GEO.box, ir, s * .44, .3, 0, .07, .62, .73); const b = P(g, GEO.cyl, ir, s * .44, .6, 0, .73, .07, .73); b.rotation.z = Math.PI / 2; } P(g, GEO.box, mat('metal', 0xe0b850, .35, .9), 0, .52, .37, .16, .2, .05); const s = glowSprite(0xffd86a, 2.2, .45); s.position.y = .8; g.add(s); }
  else if (kind === 'lore') { if (!golemGeos) makeGolem(); const r = P(g, golemGeos[0], mat('rock', 0xe0e4ec, .9), 0, 1.15, 0, 1.25, 3, .6); r.rotation.z = .06; P(g, golemGeos[2 % golemGeos.length], mat('rock', 0xd0d4dc, .9), .65, .2, .15, .9, .6, .8); for (let i = 0; i < 5; i++) P(g, GEO.box, bas(0x7fe0ff), (i % 2 ? .1 : -.12), .65 + i * .36, .3, .26 + (i % 3) * .08, .05, .04); const s = glowSprite(0x7fe0ff, 3.6, .4); s.position.set(0, 1.4, .35); g.add(s); }
  return compact(g);
}

const texCache = new Map();
export function makeLabel(text, color = '#fff', size = 30) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = `800 ${size}px Nunito, system-ui, sans-serif`;
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 16; c.width = w; c.height = size + 14;
  g.font = font; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = 'rgba(10,8,20,.85)'; g.lineJoin = 'round'; g.strokeText(text, 8, c.height / 2); g.fillStyle = color; g.fillText(text, 8, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(w / c.height * .5, .5, 1); s.userData.asp = w / c.height; s.renderOrder = 5; return s;
}
const sprite = (c, hgt) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(c.width / c.height * hgt, hgt, 1); s.userData.asp = c.width / c.height; s.renderOrder = 5; return s; };
// the nameplate over another player's head: a dark pill with the level in a badge of the hero's own colour
export function makePlate(name, lvl, color) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), H = 56, font = '800 30px Nunito, system-ui, sans-serif'; g.font = font; const tw = Math.ceil(g.measureText(name).width), w = tw + H + 30; c.width = w; c.height = H;
  g.fillStyle = 'rgba(12,10,22,.78)'; g.beginPath(); g.roundRect(1, 4, w - 2, H - 8, (H - 8) / 2); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(232,196,104,.75)'; g.stroke();
  const col = '#' + new THREE.Color(color).getHexString(); g.fillStyle = col; g.beginPath(); g.arc(H / 2, H / 2, H / 2 - 3, 0, 6.283); g.fill(); g.lineWidth = 3; g.strokeStyle = '#f4dc9c'; g.stroke();
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '800 27px Nunito, system-ui, sans-serif'; g.lineWidth = 5; g.strokeStyle = 'rgba(10,8,20,.8)'; g.strokeText(lvl, H / 2, H / 2 + 1); g.fillStyle = '#fff'; g.fillText(lvl, H / 2, H / 2 + 1);
  g.font = font; g.textAlign = 'left'; g.fillStyle = '#fff'; g.fillText(name, H + 8, H / 2 + 1); return sprite(c, .46);
}
// a speech bubble: light, rounded, with a little tail
export function makeBubble(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), H = 64, font = '800 30px Nunito, system-ui, sans-serif'; g.font = font; const w = Math.ceil(g.measureText(text).width) + 44; c.width = w; c.height = H;
  g.fillStyle = 'rgba(255,250,238,.96)'; g.beginPath(); g.roundRect(2, 2, w - 4, H - 16, 20); g.fill(); g.beginPath(); g.moveTo(w / 2 - 10, H - 15); g.lineTo(w / 2, H - 2); g.lineTo(w / 2 + 10, H - 15); g.fill();
  g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#1a1424'; g.fillText(text, w / 2, (H - 14) / 2 + 2); return sprite(c, .56);
}
export function markerSprite(kind) { // '!' available, '?' ready, '.' in progress
  let t = texCache.get(kind);
  if (!t) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.font = '900 56px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#2a1a05'; g.lineJoin = 'round';
    const ch = kind === '!' ? '!' : '?'; g.strokeText(ch, 32, 34); g.fillStyle = kind === '.' ? '#b9b9b9' : '#ffd23a'; g.fillText(ch, 32, 34);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(kind, t);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.setScalar(.9); s.renderOrder = 6; return s;
}
export function makeBar() {
  const g = new THREE.Group(), mk = (c, o) => new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthWrite: false, fog: false, transparent: true, opacity: o }));
  const bg = mk(0x1a1020, .7), fg = mk(0xe0453a, 1); bg.scale.set(1.5, .16, 1); fg.scale.set(1.42, .1, 1); fg.renderOrder = 4; bg.renderOrder = 3; g.add(bg, fg);
  g.userData.set = f => { f = Math.max(.02, Math.min(1, f)); fg.scale.x = 1.42 * f; fg.center.x = .5 / f; }; return g;
}
