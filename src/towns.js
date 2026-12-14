// What stands in and around the settlements besides their houses: Brindel's outer lanes (windmill, training yard, market),
// Harrowmere on the mainland (the Star-post, the harbour), and the hamlets of Mirrormere and Woodend. Houses themselves are HOUSES in data.js.
import * as THREE from 'three';
import { M, GEO, height, glowSprite } from './world.js';
import { BARREL, HOOP } from './village.js';
import { kit, stall, brazier } from './seasons.js';
import { HOUSES } from './data.js';

export const BELL = [62, -46]; // the drowned bell in the middle of Mirror Lake: you have to swim (or cross the ice) to reach it
const CYL = new THREE.CylinderGeometry(.5, .5, 1, 10), CONE = new THREE.ConeGeometry(.5, 1, 10), Wd = 0x4a3b2c, Wl = 0x6b5a48, Wp = 0x7c6a54;
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const MILL = lathe([[0, 0], [2.5, 0], [2.3, 2], [1.9, 5], [1.6, 7.4], [0, 7.4]]), CAP = lathe([[0, 1.9], [.9, 1.5], [1.75, .5], [1.95, 0], [0, 0]]), HULL = (() => { const g = new THREE.SphereGeometry(.5, 14, 8, 0, 6.283, 1.571, 1.571); g.scale(1, 1, 1); return g; })();
let sails = null, bellGlow = null;
const fence = (K, x1, z1, x2, z2) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(L / 1.6)), ry = Math.atan2(-(z2 - z1), x2 - x1); for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n; K.put(K.WD, GEO.cyl, Wd, null, M(x, height(x, z) + .5, z, .1, 1, .1)); } for (const yy of [.45, .82]) K.put(K.WD, GEO.box, Wl, null, M((x1 + x2) / 2, height((x1 + x2) / 2, (z1 + z2) / 2) + yy, (z1 + z2) / 2, L, .07, .05, ry)); K.W.addBox((x1 + x2) / 2, (z1 + z2) / 2, L / 2, .12, ry, height((x1 + x2) / 2, (z1 + z2) / 2) + 1); };
// ---- streets: a paved ribbon that follows the ground, with loose stones along both edges so it never ends in a ruled line ----
const EDGE = new THREE.SphereGeometry(.5, 9, 4, 0, 6.2832, 0, 1.5708), COB = [0xaaa397, 0xbab3a6, 0x9f988c, 0xb2ab9e, 0xa49d90];
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const edgeStone = (K, x, z) => { const px = x + (rnd() - .5) * .3, pz = z + (rnd() - .5) * .3, s = .26 + rnd() * .3; K.put(K.CB, EDGE, COB[Math.floor(rnd() * 5)], null, M(px, height(px, pz) - .02, pz, s, .09 + rnd() * .06, s * (.7 + rnd() * .5), rnd() * 6)); };
const strip = (K, rows) => { // rows: [[x,z] left, centre, right] across the street; two quads between neighbouring rows, laid a finger above the ground
  const P = [], put3 = q => P.push(q[0], height(q[0], q[1]) + .045, q[1]);
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 2; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; put3(a); put3(c); put3(b); put3(b); put3(c); put3(d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const nr = g.attributes.normal; if (nr.getY(0) < 0) { g.index = null; for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); }
  K.put(K.CB, g, 0xb9b2a6, null, new THREE.Matrix4());
};
const street = (K, pts, w = 2.3) => {
  const C = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.1)); for (let k = 0; k < n; k++) C.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } C.push(pts[pts.length - 1]);
  const rows = C.map((c, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, h = w / 2 + (rnd() - .5) * .12; return [[c[0] - nx * h, c[1] - nz * h], c, [c[0] + nx * h, c[1] + nz * h]]; });
  strip(K, rows);
  for (let i = 0; i < rows.length - 1; i++) for (const j of [0, 2]) for (let k = 0; k < 3; k++) { const t = (k + rnd() * .6) / 3, a = rows[i][j], b = rows[i + 1][j]; if (rnd() < .82) edgeStone(K, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); }
};
const plaza = (K, x, z, r0, r1) => { const n = 40, rows = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, sx = Math.sin(a), cz = Math.cos(a), rm = (r0 + r1) / 2; rows.push([[x + sx * r0, z + cz * r0], [x + sx * rm, z + cz * rm], [x + sx * r1, z + cz * r1]]); } strip(K, rows); const m = Math.round(6.2832 * r1 / .4); for (let i = 0; i < m; i++) { const a = i / m * 6.2832; if (rnd() < .85) edgeStone(K, x + Math.sin(a) * r1, z + Math.cos(a) * r1); } };
// from a house's door a few steps towards the square it faces
const doorLane = (K, H, len, w = 1.7) => { const C = H.c || [0, 0], L = Math.hypot(C[0] - H.x, C[1] - H.z), ux = (C[0] - H.x) / L, uz = (C[1] - H.z) / L, d0 = H.d / 2 + .7; street(K, [[H.x + ux * d0, H.z + uz * d0], [H.x + ux * (d0 + len), H.z + uz * (d0 + len)]], w); };
const crate = (K, x, z, s = .7, ry = 0) => { K.put(K.WD, GEO.box, 0xa8885a, null, M(x, height(x, z) + s / 2, z, s, s, s, ry)); K.W.addCol(x, z, s * .6); };
const barrel = (K, x, z) => { K.put(K.WD, BARREL, Wp, null, M(x, height(x, z), z, 1, 1, 1)); K.W.addCol(x, z, .45); };
const boat = (K, x, z, ry, hex = 0x5a4634) => { const y = height(x, z), P = M(x, Math.max(y, .05) + .45, z, 1, 1, 1, ry); K.put(K.WD, HULL, hex, P, M(0, 0, 0, 4.2, 1.5, 1.5)); K.put(K.WD, GEO.box, Wl, P, M(0, -.12, 0, .12, .06, 1.2)); K.put(K.WD, GEO.box, Wl, P, M(-.9, -.12, 0, .12, .06, 1.05)); K.put(K.WD, GEO.box, Wl, P, M(.9, -.12, 0, .12, .06, 1.05)); K.W.addBox(x, z, 2, .7, ry, y + 1.2); };
const rack = (K, x, z, ry) => { const y = height(x, z), P = M(x, y, z, 1, 1, 1, ry); for (const s of [-1, 1]) { K.put(K.WD, GEO.cyl, Wd, P, M(s * 1.2, .9, .25, .07, 1.9, .07, 0, .14)); K.put(K.WD, GEO.cyl, Wd, P, M(s * 1.2, .9, -.25, .07, 1.9, .07, 0, -.14)); } K.put(K.WD, GEO.cyl, Wl, P, M(0, 1.78, 0, .05, 2.6, .05, 0, 0, Math.PI / 2)); for (let i = 0; i < 7; i++) K.put(K.CL, GEO.sph, i % 2 ? 0xb8c4cc : 0x9aa8b4, P, M(-1 + i * .33, 1.5, 0, .09, .32, .16)); K.W.addBox(x, z, 1.3, .35, ry, y + 1.9); };
const logs = (K, x, z, ry) => { const y = height(x, z), P = M(x, y, z, 1, 1, 1, ry); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) K.put(K.WD, GEO.cyl, [0x8a6a48, 0x7a5a3c, 0x9a7a56][(i + r) % 3], P, M(-.6 + i * .42 + r * .21, .2 + r * .37, 0, .4, 2.6, .4, 0, Math.PI / 2)); K.W.addBox(x, z, 1, 1.4, ry, y + 1.3); };
const dummy = (K, x, z, ry) => { const y = height(x, z), P = M(x, y, z, 1, 1, 1, ry); K.put(K.WD, GEO.cyl, Wd, P, M(0, .9, 0, .11, 1.8, .11)); K.put(K.WD, GEO.cyl, Wd, P, M(0, 1.35, 0, .08, 1.5, .08, 0, 0, Math.PI / 2)); K.put(K.RF, GEO.sph, 0xd8bc6a, P, M(0, 1.2, 0, .62, .9, .5)); K.put(K.RF, GEO.sph, 0xe0c890, P, M(0, 1.95, 0, .42)); K.put(K.CL, GEO.cyl, 0xc8322c, P, M(0, 1.25, .26, .3, .02, .3, 0, Math.PI / 2)); K.put(K.CL, GEO.cyl, 0xf4efe2, P, M(0, 1.25, .275, .16, .02, .16, 0, Math.PI / 2)); K.W.addCol(x, z, .45); };

export function build(W) {
  const g = W.group('towns'), K = kit(W, g), { put, ST, WD, PL, RF, IR, CL } = K;
  // ---------------- streets ----------------
  // Brindel: a crossroads village. Four paved streets leave the square; the newer houses stand in rows along them, each with a path from its door to the street
  for (const [dx, dz] of [[-30, -8], [34, 12], [-6, 40], [10, -34]]) { const L = Math.hypot(dx, dz); street(K, [[dx / L * 15.2, dz / L * 15.2], [dx / L * 47, dz / L * 47]], 2.9); }
  // behind every street house a fenced back garden
  HOUSES.forEach((H, i) => { if (i < 8 || i > 16) return; const C = H.c, L = Math.hypot(C[0] - H.x, C[1] - H.z), nx = (C[0] - H.x) / L, nz = (C[1] - H.z) / L, bx = H.x - nx * (H.d / 2 + 3.4), bz = H.z - nz * (H.d / 2 + 3.4), hw = H.w / 2 + 1.3, ax = bx - nz * hw, az = bz + nx * hw, cx = bx + nz * hw, cz = bz - nx * hw; fence(K, ax, az, cx, cz); fence(K, ax, az, ax + nx * 2.6, az + nz * 2.6); fence(K, cx, cz, cx + nx * 2.6, cz + nz * 2.6); barrel(K, H.x - nz * (H.w / 2 + .7), H.z + nx * (H.w / 2 + .7)); });
  HOUSES.forEach((H, i) => { if (i < 8) return; const C = H.c || [0, 0]; if (C[0] === 0 && C[1] === 0) doorLane(K, H, Math.max(3, Math.hypot(H.x, H.z) - H.d / 2 - 31.5)); else if (C[0] === 274) doorLane(K, H, Math.max(2, Math.hypot(H.x - 274, H.z - 18) - H.d / 2 - 8.2)); else doorLane(K, H, 3.2, 1.4); });
  // Harrowmere: a paved round about the Star-post and the street up from the causeway
  plaza(K, 274, 18, 2.9, 7.6); street(K, [[251, 24], [262, 21], [267, 19.4]], 2.9); plaza(K, 92, -22, 1.2, 3.4); plaza(K, -50.6, 7.6, 1.2, 3);
  // ---------------- Brindel: the windmill on the west rise, the training yard by the east road, two more stalls on the square ----------------
  { const x = -38, z = 19, y = height(x, z) - .2; put(ST, MILL, 0xcfc8ba, null, M(x, y, z, 1, 1, 1)); put(RF, CAP, 0xb8a884, null, M(x, y + 7.3, z, 1, 1, 1)); put(WD, GEO.box, Wd, null, M(x + 1.9, y + 1.1, z + 1.3, .12, 2.2, 1.1, -.95)); put(WD, GEO.cyl, Wd, null, M(x + 1.7, y + 6.6, z + 1.16, .22, 1.6, .22, -.97, 0, Math.PI / 2));
    for (const [wy, a] of [[3.2, .6], [5, 2.6], [3.6, 4.4]]) put(PL, GEO.box, 0x3a3026, null, M(x + Math.sin(a) * 2.1, y + wy, z + Math.cos(a) * 2.1, .7, .9, .12, a));
    W.addCol(x, z, 2.7); for (let i = 0; i < 5; i++) { const sx = x + 3.4 + (i % 2) * .5, sz = z - 2.6 + i * .55; put(PL, GEO.sph, 0xe8dcc0, null, M(sx, height(sx, sz) + .28 + (i > 2 ? .4 : 0), sz, .75, .5, .55, i)); } W.addCol(x + 3.6, z - 1.6, .9);
    // the sails turn: one mesh of four lattices on the axle
    const s = new THREE.Group(), lat = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: .9 }), cloth = new THREE.MeshStandardMaterial({ color: 0xece4d0, roughness: 1, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) { const a = new THREE.Group(), spar = new THREE.Mesh(new THREE.BoxGeometry(.14, 5.6, .1), lat), sail = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 4.2), cloth); spar.position.y = 2.8; sail.position.set(.72, 3.3, .02); spar.castShadow = sail.castShadow = true; a.add(spar, sail); for (let k = 0; k < 5; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.3, .06, .06), lat); r.position.set(.72, 1.3 + k * 1, 0); a.add(r); } a.rotation.z = i * Math.PI / 2; s.add(a); }
    s.position.set(x + Math.sin(.97) * 2.75, y + 6.6, z + Math.cos(.97) * 2.75); s.rotation.y = .97; g.node.add(s); sails = s; }
  { fence(K, 31.5, -8, 31.5, -15); fence(K, 31.5, -15, 40, -15); fence(K, 40, -15, 40, -8); dummy(K, 34, -12.6, 3.6); dummy(K, 36.6, -13.2, 3.1); dummy(K, 38.6, -11.4, 2.6); put(WD, GEO.box, Wl, null, M(33, height(33, -9.2) + .5, -9.2, 1.6, 1, .4, .2)); for (let i = 0; i < 3; i++) put(IR, GEO.box, 0x9a9aa4, null, M(32.5 + i * .5, height(33, -9.2) + 1.3, -9.2, .06, .9, .12, .2, 0, .12 * (i - 1))); W.addBox(33, -9.2, .9, .3, .2, height(33, -9.2) + 1.6); }
  stall(K, 3.6, -12.4, 2.9, 0xd8a23a, 0xf4efe2, [0xc89858, 0xe0b878, 0xa87840, 0xd8a868]); stall(K, -4.8, 12.6, -.25, 0x4a7a9a, 0xf4efe2, [0xb86a4a, 0x8a5a3a, 0xc88a5a, 0x9a6a4a]);
  // ---------------- Harrowmere: the Star-post where a Lantern would stand, the harbour, the fish market ----------------
  { const [x, z] = [274, 18], y = height(x, z); put(ST, CYL, 0xb4b8bc, null, M(x, y + .2, z, 2.6, .4, 2.6)); put(ST, CYL, 0xc4c8cc, null, M(x, y + .5, z, 1.6, .3, 1.6)); put(WD, GEO.cyl, 0x8a8478, null, M(x, y + 4, z, .26, 7.4, .26)); put(WD, GEO.cyl, 0x8a8478, null, M(x, y + 6.6, z, .12, 3.2, .12, 0, 0, Math.PI / 2));
    put(IR, HOOP, 0x9aa4ae, null, M(x, y + 7.9, z, 1.5, 1.5, 1)); put(IR, HOOP, 0x9aa4ae, null, M(x, y + 7.9, z, 1.5, 1.5, 1, Math.PI / 2)); K.glow(0xbfe4ff, null, M(x, y + 7.9, z, .34), GEO.oct); K.lamp(x, y + 7.9, z, 6.5, 0x9fd0ff);
    for (const s of [-1, 1]) { put(IR, lathe([[0, 0], [.2, 0], [.26, .12], [.2, .42], [.06, .5], [0, .5]], 10), 0xb89a4a, null, M(x + s * 1.45, y + 5.9, z, 1, 1, 1)); } W.addCol(x, z, 1.5);
    stall(K, 262, 27, 1.2, 0x3a6a8a, 0xe8ecec, [0xb8c4cc, 0x9aa8b4, 0xc8d0d4, 0x8a9aa8]); rack(K, 257, 31.6, .5); rack(K, 259.6, 35.4, .5); rack(K, 285, 31, -.6);
    // the pier and the boats
    { const ax = 252, az = 30, bx = 236.5, bz = 37.5, L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax), n = 9; put(WD, GEO.box, Wl, null, M((ax + bx) / 2, .62, (az + bz) / 2, L, .14, 2.2, ry)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const u = i / n, px = ax + (bx - ax) * u + Math.sin(ry) * s * 1.05, pz = az + (bz - az) * u + Math.cos(ry) * s * 1.05; put(WD, GEO.cyl, Wd, null, M(px, -.4, pz, .16, 2.6, .16)); }
      put(WD, GEO.cyl, Wd, null, M(bx, 1.3, bz, .18, 1.4, .18)); K.glow(0xffd9a0, null, M(bx, 2.1, bz, .2), GEO.sph); K.lamp(bx, 2.1, bz, 4.2); }
    boat(K, 248.6, 37.6, .5); boat(K, 246.4, 14.4, -.4, 0x3f5a6a); boat(K, 244, 28.4, 1.4, 0x6a4a3a);
    for (const [cx, cz] of [[258.5, 22.6], [259.4, 23.6], [266.8, 29.4], [283.4, 14.6], [270, 8.6]]) crate(K, cx, cz, .7, cx); for (const [cx, cz] of [[260.6, 21.6], [267.6, 28], [287, 20.6], [279, 6.6]]) barrel(K, cx, cz);
    brazier(K, 266.6, 16.4); brazier(K, 281, 23.6); brazier(K, 254, 21.4); fence(K, 296, 14, 296, 4); fence(K, 296, 31, 296, 40); }
  // the King's Gate at the end of the east road: shut, for now
  { const x = 395, z = 0, y = height(x, z); for (const s of [-1, 1]) { put(ST, GEO.box, 0x8a8a94, null, M(x, y + 5, z + s * 5.2, 3.4, 10, 3.4)); put(ST, CONE, 0x6a6a74, null, M(x, y + 11.2, z + s * 5.2, 4.6, 2.6, 4.6)); W.addBox(x, z + s * 5.2, 1.8, 1.8, 0, y + 12); }
    put(ST, GEO.box, 0x7c7c88, null, M(x, y + 8.6, z, 2.6, 2.4, 7.4)); put(IR, GEO.box, 0x2c2c32, null, M(x, y + 3.7, z, .5, 7.4, 7)); for (let i = 0; i < 6; i++) put(IR, GEO.box, 0x4a4a52, null, M(x - .3, y + 3.7, z - 2.9 + i * 1.16, .12, 7.2, .14)); W.addBox(x, z, .6, 3.6, 0, y + 9); }
  // ---------------- Mirrormere, by the lake ----------------
  { rack(K, 88, -18.6, 1.2); boat(K, 82.4, -27, .9); barrel(K, 97, -24.4); crate(K, 96, -25.4, .7, .4); put(ST, CYL, 0xbdb7ab, null, M(92, height(92, -22) + .4, -22, 1.5, .8, 1.5)); put(WD, GEO.cyl, Wd, null, M(92.7, height(92, -22) + 1.3, -22, .08, 1.8, .08)); put(WD, GEO.cyl, Wd, null, M(91.3, height(92, -22) + 1.3, -22, .08, 1.8, .08)); put(RF, CONE, 0xb8a884, null, M(92, height(92, -22) + 2.5, -22, 2.2, .9, 2.2)); W.addCol(92, -22, .9); fence(K, 100, -26, 100, -33); }
  // the drowned bell: its frame stands out of the water in the middle of the lake
  { const [x, z] = BELL; for (const s of [-1, 1]) put(WD, GEO.cyl, 0x4a4438, null, M(x + s * .9, .3, z, .2, 3.4, .2, 0, 0, s * .12)); put(WD, GEO.cyl, 0x4a4438, null, M(x, 1.9, z, .16, 2.3, .16, 0, 0, Math.PI / 2)); put(IR, lathe([[0, 0], [.55, 0], [.62, .14], [.46, .7], [.2, .95], [0, 1]], 14), 0x8a7a4a, null, M(x, .85, z, 1, 1, 1)); bellGlow = glowSprite(0x9fd8ff, 3, .5); bellGlow.position.set(x, 1.4, z); g.node.add(bellGlow); }
  // ---------------- Woodend, at the edge of the wood ----------------
  { logs(K, -53, 2.6, .3); logs(K, -44.4, 8.6, 1.4); put(WD, GEO.cyl, 0x7a5a3c, null, M(-48.4, height(-48.4, 12) + .3, 12, .9, .6, .9)); put(IR, GEO.box, 0x9a9aa4, null, M(-48.4, height(-48.4, 12) + .78, 12, .08, .5, .3, .4, 0, .5)); W.addCol(-48.4, 12, .5);
    const fx = -50.6, fz = 7.6, fy = height(fx, fz); for (let i = 0; i < 7; i++) put(ST, GEO.rock, 0x8a8a90, null, M(fx + Math.sin(i * .9) * .7, fy + .1, fz + Math.cos(i * .9) * .7, .34, .26, .34, i)); for (let i = 0; i < 3; i++) put(WD, GEO.cyl, 0x3a2a20, null, M(fx, fy + .3, fz, .12, .8, .12, i * 2.1, 1.05)); K.glow(0xff8a2a, null, M(fx, fy + .3, fz, .4, .22, .4), GEO.sph); K.fire(fx, fy + .7, fz, 2.8); K.lamp(fx, fy + .8, fz, 7, 0xff9a4a); W.addCol(fx, fz, .7); barrel(K, -56.6, 9); fence(K, -60, 0, -60, 10); }
  K.done(); W.endGroup(); W.show(g, true);
}
export function tick(T) { if (sails) sails.rotation.z = T * .55; if (bellGlow) bellGlow.material.opacity = .35 + .2 * Math.sin(T * 1.3); }
