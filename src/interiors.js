// Inside the houses of Brindel. Every room is a small stage far outside the island (x > 300, where the ground is one flat floor):
// floor, furniture and four walls. A wall hides itself while the camera is behind it, so you always look into the room.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOUSES } from './data.js';
import { M, GEO, Batch } from './world.js';
import { BARREL, POT, HOOP } from './village.js';

export const FLOOR = 3.4;
// one room per house (same order as HOUSES; the watchtower stays shut). keeper: whose shop counter stands here
export const ROOMS = [
  { kind: 'smithy', w: 9.5, d: 7.5, keeper: 'bram' }, { kind: 'herbs', w: 9, d: 7, keeper: 'wil' }, { kind: 'home', w: 8.5, d: 7 }, { kind: 'library', w: 10.5, d: 8 },
  { kind: 'inn', w: 13, d: 9 }, { kind: 'farm', w: 9, d: 7 }, { kind: 'elder', w: 8.5, d: 7 },
];
export const roomAt = i => [400 + i * 70, 400];
const Wd = 0x4a3b2c, Wl = 0x6b5a48, Wp = 0x8a745a, PLASTER = 0xeadfc8, BOOKS = [0x8a3a34, 0x3f5f8f, 0x4f7a48, 0xb08a3a, 0x6a4a7a, 0x2f5a5a, 0xa8583a];
const RING = new THREE.TorusGeometry(.5, .05, 6, 18);

export function buildInteriors(W) {
  W.rooms = []; const sc = W.scene, glowMat = new THREE.MeshBasicMaterial({ vertexColors: true }); W.roomWin = new THREE.MeshBasicMaterial({ color: 0xcfe6ff }); W.inBg = new THREE.Color(0x0d0a08);
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x0d0a08, fog: false });
  ROOMS.forEach((S, i) => {
    const H = HOUSES[i], [cx, cz] = roomAt(i), { w, d } = S, hh = 3.1, g = new THREE.Group(); g.position.set(cx, FLOOR, cz); g.visible = false; sc.add(g);
    const L = Math.hypot(H.x, H.z), ux = -H.x / L, uz = -H.z / L; // from the house toward the square: that is where its door is
    const rm = { i, kind: S.kind, keeper: S.keeper, g, x: cx, z: cz, w, d, dx: H.x + ux * (H.d / 2 + 1), dz: H.z + uz * (H.d / 2 + 1), ox: H.x + ux * (H.d / 2 + 2.4), oz: H.z + uz * (H.d / 2 + 2.4), ory: Math.atan2(ux, uz), walls: [], fire: [0, 0], counter: null };
    const set = () => ({ wood: new Batch(.45), plaster: new Batch(.28), stone: new Batch(.3), iron: new Batch(.8), thatch: new Batch(.4), glow: [], win: [] });
    const finish = (B, parent) => {
      for (const k of ['wood', 'plaster', 'stone', 'iron', 'thatch']) if (B[k].g.length) { const m = B[k].build(W.mat[k]); m.castShadow = m.receiveShadow = true; parent.add(m); }
      if (B.glow.length) parent.add(new THREE.Mesh(mergeGeometries(B.glow), glowMat)); if (B.win.length) parent.add(new THREE.Mesh(mergeGeometries(B.win), W.roomWin));
    };
    const lit = (list, geo, hex, m) => { const q = geo.index ? geo.toNonIndexed() : geo.clone(); q.applyMatrix4(m); const n = q.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(hex); for (let k = 0; k < n; k++) { a[k * 3] = c.r; a[k * 3 + 1] = c.g; a[k * 3 + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'color') q.deleteAttribute(k); list.push(q); };
    const F = set();
    const box = (b, hex, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => F[b].add(GEO.box, hex, M(x, y, z, sx, sy, sz, ry, rx, rz));
    const cyl = (b, hex, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => F[b].add(GEO.cyl, hex, M(x, y, z, sx, sy, sz, ry, rx, rz));
    const blob = (hex, x, y, z, sx, sy = sx, sz = sx) => F.plaster.add(GEO.blob, hex, M(x, y, z, sx, sy, sz));
    const blk = (x, z, hw, hd, ry = 0) => W.addBox(cx + x, cz + z, hw, hd, ry, FLOOR + 1.3), col = (x, z, r) => W.addCol(cx + x, cz + z, r);
    const flame = (x, y, z, s = 1) => { lit(F.glow, GEO.cone, 0xffb040, M(x, y + .07 * s, z, .07 * s, .16 * s, .07 * s)); lit(F.glow, GEO.sph, 0xfff0b0, M(x, y + .03 * s, z, .05 * s)); };
    const candle = (x, y, z) => { cyl('plaster', 0xf2ead6, x, y + .08, z, .06, .16, .06); flame(x, y + .16, z); };

    // ---- floor, a doormat, darkness around the room ----
    box('wood', 0xa48a68, 0, -.06, 0, w + .3, .12, d + .3); for (let k = 1; k < w / .9; k++) box('wood', 0x7a6248, -w / 2 + k * .9, .002, 0, .03, .01, d);
    box('plaster', 0x7a5a3a, 0, .015, d / 2 - .75, 1.5, .03, .9);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2), voidMat); dark.position.y = -.13; g.add(dark);

    // ---- furniture ----
    const rug = (x, z, rw, rd, hex, round) => { if (round) { cyl('plaster', 0x3a2c22, x, .012, z, rw + .3, .02, rw + .3); cyl('plaster', hex, x, .022, z, rw, .025, rw); cyl('plaster', 0xe6d8b8, x, .03, z, rw * .55, .02, rw * .55); } else { box('plaster', 0x3a2c22, x, .012, z, rw + .25, .02, rd + .25); box('plaster', hex, x, .022, z, rw, .025, rd); box('plaster', 0xe6d8b8, x, .03, z, rw * .7, .02, rd * .6); } };
    const table = (x, z, tw, td, ry = 0) => { const P = M(x, 0, z, 1, 1, 1, ry); F.wood.add(GEO.box, Wp, P.clone().multiply(M(0, .78, 0, tw, .08, td))); for (const a of [-1, 1]) for (const b of [-1, 1]) F.wood.add(GEO.box, Wd, P.clone().multiply(M(a * (tw / 2 - .1), .38, b * (td / 2 - .1), .1, .76, .1))); blk(x, z, tw / 2, td / 2, ry); };
    const stool = (x, z) => { cyl('wood', Wp, x, .45, z, .44, .06, .44); for (let k = 0; k < 3; k++) box('wood', Wd, x + Math.sin(k * 2.1) * .13, .21, z + Math.cos(k * 2.1) * .13, .06, .42, .06); };
    const chair = (x, z, ry) => { const P = M(x, 0, z, 1, 1, 1, ry), a = (geo, hex, m) => F.wood.add(geo, hex, P.clone().multiply(m)); a(GEO.box, Wp, M(0, .45, 0, .52, .06, .5)); a(GEO.box, Wp, M(0, .85, -.24, .52, .7, .06, 0, -.1)); for (const s of [-1, 1]) for (const b of [-1, 1]) a(GEO.box, Wd, M(s * .22, .21, b * .2, .06, .42, .06)); for (const s of [-1, 1]) a(GEO.box, Wd, M(s * .29, .62, 0, .05, .05, .5)); };
    const bed = (x, z, hex) => { box('wood', Wl, x, .25, z, 1.15, .36, 2.15); box('wood', Wd, x, .62, z - 1.06, 1.2, 1.05, .1); box('wood', Wd, x, .42, z + 1.06, 1.2, .6, .08); box('plaster', 0xf0e8d6, x, .5, z, 1.02, .16, 2); box('plaster', hex, x, .56, z + .32, 1.06, .12, 1.36); blob(0xfaf4e6, x, .64, z - .72, .7, .2, .4); blk(x, z, .6, 1.1); };
    const counter = (x, z, len) => { box('wood', Wl, x, .475, z, len, .95, .7); box('wood', Wp, x, .985, z, len + .16, .07, .86); for (let k = 0; k <= len / .8; k++) box('wood', Wd, x - len / 2 + k * .8, .475, z + .36, .06, .9, .03); blk(x, z, len / 2 + .05, .42); };
    const barrel = (x, z, s = 1) => { F.wood.add(BARREL, Wp, M(x, 0, z, s, s * 1.05, s, x)); for (const k of [.2, .8]) F.iron.add(HOOP, 0x55555c, M(x, s * 1.05 * k, z, s * .73, s * .73, 1, 0, Math.PI / 2)); col(x, z, s * .42); };
    const crate = (x, z, s = 1, ry = 0) => { box('wood', Wl, x, .4 * s, z, .8 * s, .8 * s, .8 * s, ry); box('wood', Wd, x, .81 * s, z, .86 * s, .04, .86 * s, ry); col(x, z, s * .5); };
    const plant = (x, z, s = 1) => { F.plaster.add(POT, 0xa8583a, M(x, 0, z, 1.3 * s, 1.3 * s, 1.3 * s)); for (let k = 0; k < 5; k++) blob([0x4f8a3c, 0x5a9a48, 0x3f7a34][k % 3], x + Math.sin(k * 1.3) * .14 * s, (.6 + (k % 3) * .16) * s, z + Math.cos(k * 1.3) * .14 * s, .36 * s); col(x, z, .3); };
    const sack = (x, z, r = 0) => F.plaster.add(GEO.blob, 0xc8b48a, M(x, .27, z, .7, .6, .52, r, 0, .2));
    const chest = (x, z, ry = 0) => { box('wood', Wl, x, .28, z, 1, .56, .6, ry); F.wood.add(GEO.cyl, Wp, M(x, .56, z, .6, 1, .6, ry, 0, Math.PI / 2)); box('iron', 0x8a7a4a, x, .4, z, 1.04, .08, .64, ry); blk(x, z, .5, .3, ry); };
    const mug = (x, y, z) => cyl('wood', 0x9a7a52, x, y + .07, z, .1, .14, .1);

    // ---- walls: each is its own group so it can step out of the way of the camera ----
    const WS = [{ nx: 0, nz: 1, len: w, at: (u, v, o) => [u, v, -d / 2 + o], ry: 0 }, { nx: 0, nz: -1, len: w, at: (u, v, o) => [-u, v, d / 2 - o], ry: Math.PI },
      { nx: 1, nz: 0, len: d, at: (u, v, o) => [-w / 2 + o, v, -u], ry: Math.PI / 2 }, { nx: -1, nz: 0, len: d, at: (u, v, o) => [w / 2 - o, v, u], ry: -Math.PI / 2 }].map(q => ({ ...q, B: set() }));
    const wl = (k, b, geo, hex, u, v, o, sx, sy, sz, rz = 0, rx = 0) => WS[k].B[b].add(geo, hex, M(...WS[k].at(u, v, o), sx, sy, sz, WS[k].ry, rx, rz));
    const wglow = (k, list, geo, hex, u, v, o, sx, sy, sz) => lit(WS[k].B[list], geo, hex, M(...WS[k].at(u, v, o), sx, sy, sz, WS[k].ry));
    WS.forEach((q, k) => {
      wl(k, 'plaster', GEO.box, PLASTER, 0, hh / 2, -.07, q.len + .3, hh, .14); wl(k, 'wood', GEO.box, Wl, 0, .48, .025, q.len, .96, .05); wl(k, 'wood', GEO.box, Wd, 0, .99, .05, q.len, .08, .1); wl(k, 'wood', GEO.box, Wd, 0, hh - .1, .08, q.len + .2, .22, .16);
      const n = Math.round(q.len / 2.6); for (let j = 0; j <= n; j++) wl(k, 'wood', GEO.box, Wd, -q.len / 2 + q.len * j / n, hh / 2, .06, .18, hh, .12);
    });
    const win = (k, u, curtain) => { wglow(k, 'win', GEO.box, 0xffffff, u, 1.95, .02, .95, 1.05, .04); for (const s of [-1, 1]) { wl(k, 'wood', GEO.box, Wd, u + s * .52, 1.95, .05, .1, 1.25, .1); wl(k, 'wood', GEO.box, Wd, u, 1.95 + s * .57, .05, 1.14, .1, .1); wl(k, 'plaster', GEO.box, curtain, u + s * .68, 1.92, .1, .26, 1.35, .05); }
      wl(k, 'wood', GEO.box, Wd, u, 1.95, .05, .05, 1.05, .06); wl(k, 'wood', GEO.box, Wd, u, 1.95, .05, .95, .05, .06); wl(k, 'wood', GEO.box, Wp, u, 1.36, .14, 1.3, .06, .26); wl(k, 'wood', GEO.box, Wd, u, 2.68, .12, 1.7, .05, .05); };
    const fireplace = (k, u, big = 1) => { const fw = 1.5 * big;
      for (const s of [-1, 1]) wl(k, 'stone', GEO.box, 0xb4aea2, u + s * (fw / 2 + .2), .8, .28, .4, 1.6, .56); wl(k, 'stone', GEO.box, 0xc6c0b4, u, 1.72, .32, fw + 1, .26, .7); wl(k, 'stone', GEO.box, 0xaaa498, u, (hh + 1.85) / 2, .2, fw + .3, hh - 1.85, .4);
      wl(k, 'stone', GEO.box, 0x9d978b, u, .05, .5, fw + 1, .1, 1); wl(k, 'iron', GEO.box, 0x1c1814, u, .8, .03, fw, 1.6, .05); for (const s of [-1, 1]) wl(k, 'wood', GEO.cyl, 0x4a3828, u, .16 + (s + 1) * .07, .26 + s * .08, .16, fw * .62, .16, Math.PI / 2);
      for (let j = 0; j < 5; j++) wglow(k, 'glow', GEO.cone, j % 2 ? 0xff8a2a : 0xffc04a, u - .4 + j * .2, .42 + (j % 2) * .08, .3 + (j % 3) * .04, .2, .5 + (j % 3) * .12, .2); wglow(k, 'glow', GEO.box, 0xff5a1a, u, .14, .3, fw * .7, .08, .3);
      const p = WS[k].at(u, 0, .9); rm.fire = [p[0], p[2]]; const c = WS[k].at(u, 0, .35); blk(c[0], c[2], k < 2 ? fw / 2 + .5 : .4, k < 2 ? .4 : fw / 2 + .5); };
    const shelves = (k, u, kind, sw = 1.7) => { wl(k, 'wood', GEO.box, Wd, u, 1.2, .03, sw, 2.3, .06); for (const s of [-1, 1]) wl(k, 'wood', GEO.box, Wd, u + s * sw / 2, 1.2, .2, .07, 2.3, .38); for (let r = 0; r < 5; r++) wl(k, 'wood', GEO.box, Wl, u, .08 + r * .55, .2, sw, .05, .38);
      for (let r = 0; r < 4; r++) for (let j = 0; j < 9; j++) { const uu = u - sw / 2 + .14 + j * (sw - .28) / 8, hsh = (i * 7 + r * 13 + j * 5 + Math.round(u * 3)) % 11;
        if (kind === 'books') { if (hsh === 3) continue; const bh = .3 + (hsh % 4) * .04; wl(k, 'plaster', GEO.box, BOOKS[hsh % 7], uu, .11 + r * .55 + bh / 2, .2, .13 + (hsh % 3) * .02, bh, .26, hsh === 7 ? .25 : 0); }
        else if (j % 2 === 0) { if (hsh % 3 === 0) wl(k, 'plaster', POT, [0x7ab0e0, 0x6ad98a, 0xe07aa0, 0xe0c050, 0xb888e0][hsh % 5], uu, .11 + r * .55, .2, .6, .8, .6); else wl(k, 'plaster', GEO.cyl, [0x9ac8a0, 0xc8a0c8, 0xd8c890, 0x90b8d0][hsh % 4], uu, .11 + r * .55 + .12, .2, .14, .24, .14); } }
      const c = WS[k].at(u, 0, .22); blk(c[0], c[2], k < 2 ? sw / 2 : .22, k < 2 ? .22 : sw / 2); };
    const herbs = (k, u, n = 6) => { wl(k, 'wood', GEO.box, Wd, u, 2.5, .2, n * .32 + .2, .05, .05); for (let j = 0; j < n; j++) { wl(k, 'plaster', GEO.cone, [0x6a9a4a, 0x8a6aa8, 0xb0a04a, 0x5a8a5a][j % 4], u - n * .16 + .16 + j * .32, 2.2, .2, .2, .5, .2, Math.PI); wl(k, 'wood', GEO.box, 0x8a7a66, u - n * .16 + .16 + j * .32, 2.46, .2, .02, .08, .02); } };
    // the door back out, in the middle of the front wall
    wl(1, 'wood', GEO.box, 0x5a4634, 0, 1.08, .05, 1.15, 2.15, .09); for (const s of [-1, 1]) wl(1, 'wood', GEO.box, Wd, s * .68, 1.15, .08, .16, 2.3, .16); wl(1, 'wood', GEO.box, Wd, 0, 2.3, .08, 1.55, .18, .16); for (const v of [.6, 1.6]) wl(1, 'iron', GEO.box, 0x2c2c32, -.1, v, .1, .9, .07, .03); wl(1, 'iron', GEO.sph, 0x8a7a4a, .4, 1.1, .12, .1, .1, .1);
    for (const u of [-w * .3, w * .3]) win(1, u, 0x8a3a34);

    const K = S.kind;
    if (K === 'smithy') {
      counter(-1.6, -1.5, 4.2); rm.counter = [-1.6, -.75]; fireplace(0, 3, 1.1); win(2, 0, 0x7a5a3a); win(3, 0, 0x7a5a3a);
      wl(0, 'wood', GEO.box, Wl, -2.4, 1.9, .04, 2.6, 1.2, .06); for (let j = 0; j < 5; j++) { wl(0, 'iron', GEO.box, 0x9aa0a8, -3.4 + j * .5, 1.95, .1, .07, .95, .02, j % 2 ? .12 : -.1); wl(0, 'iron', GEO.box, 0x6a5a3a, -3.4 + j * .5, 1.5, .1, .26, .05, .05, j % 2 ? .12 : -.1); }
      for (const [u, c] of [[.2, 0x8a3a34], [1.1, 0x3f5f8f]]) { wl(0, 'plaster', GEO.cyl, c, u, 2, .08, .7, .08, .7, 0, Math.PI / 2); wl(0, 'iron', GEO.sph, 0x9aa0a8, u, 2, .14, .2, .2, .1); }
      box('wood', 0x6a543c, 2.6, .3, -1.1, .7, .6, .7); box('iron', 0x4a4a52, 2.6, .74, -1.1, .34, .28, .6); box('iron', 0x5c5c66, 2.6, .95, -1.1, .46, .16, 1); col(2.6, -1.1, .5);
      for (const [x, z] of [[-4.1, -3], [4.1, 1.6]]) { box('wood', Wd, x, .9, z, .08, 1.8, .08); box('wood', Wd, x, .05, z, .6, .1, .6); box('iron', 0x8a9098, x, 1.3, z, .56, .7, .3); F.iron.add(GEO.sph, 0x9aa0a8, M(x, 1.92, z, .34)); box('iron', 0x6a7078, x, 1.6, z, .9, .12, .34); col(x, z, .4); }
      barrel(-4, 2.7); for (let j = 0; j < 4; j++) box('iron', 0x9aa0a8, -4 + Math.sin(j * 1.6) * .12, 1.3, 2.7 + Math.cos(j * 1.6) * .12, .05, 1, .02, j, .1); crate(-2.9, 3, .8, .3); table(2.6, 1.8, 1.1, 1.6); stool(1.6, 1.8); stool(3.5, 2.2); mug(2.5, .82, 1.5); candle(2.7, .82, 2.2);
      rug(-.6, 1.4, 2.6, 1.6, 0x7a3030); for (let j = 0; j < 3; j++) box('iron', 0x9aa0a8, -2.6 + j * .8, 1.04, -1.5, .5, .04, .1, .4 + j); rm.spot = [1.6, 1.8, 'sit', 2.6, 1.8];
    } else if (K === 'herbs') {
      counter(-1.2, -1.3, 3.8); rm.counter = [-1.2, -.55]; shelves(0, -2.9, 'jars'); shelves(0, -1, 'jars'); herbs(0, 2.2, 7); herbs(3, -1.6, 5); fireplace(2, 0); win(3, 1.2, 0x4f7a48);
      F.iron.add(GEO.sph, 0x2c2c32, M(3, .6, -1.7, 1.1, .9, 1.1)); F.iron.add(RING, 0x3a3a40, M(3, .98, -1.7, 1, 1, 1, 0, Math.PI / 2)); lit(F.glow, GEO.cyl, 0x6aff9a, M(3, .96, -1.7, .82, .03, .82)); for (let j = 0; j < 3; j++) box('iron', 0x2c2c32, 3 + Math.sin(j * 2.1) * .4, .12, -1.7 + Math.cos(j * 2.1) * .4, .07, .24, .07); col(3, -1.7, .65);
      plant(-3.9, 2.8, 1.1); plant(3.9, 2.8); plant(3.9, -3, .9); plant(-3.9, -.2, .8); table(2.5, 1.5, 1.5, 1); stool(1.5, 1.5); F.stone.add(GEO.sph, 0xb4aea2, M(2.4, .88, 1.5, .3, .2, .3)); for (let j = 0; j < 4; j++) F.plaster.add(POT, [0x7ab0e0, 0xe07aa0, 0xe0c050, 0x6ad98a][j], M(-2.4 + j * .7, 1.02, -1.3, .5, .7, .5));
      rug(0, 1.4, 1.3, 0, 0x4f7a48, true); sack(-3.6, 1.2, 1); sack(-3.2, 1.9, 2); rm.spot = [-1.2, -2.25, null, -1.2, 0];
    } else if (K === 'home') {
      fireplace(0, 0); bed(-3.4, -2, 0xa8403a); bed(3.4, -2, 0x3f6a9a); table(0, .7, 1.9, 1.05); for (const [x, z] of [[-1.3, .7], [1.3, .7], [0, 1.55], [0, -.15]]) stool(x, z); for (const x of [-.4, .4]) { cyl('plaster', 0xe8dcc0, x, .83, .7, .26, .03, .26); } candle(0, .82, .7);
      win(2, 0, 0xb85a4a); win(3, 0, 0xb85a4a); chest(3.5, 2.6, -.3); blob(0xd8442c, -2.6, .16, 2.2, .32); for (let j = 0; j < 4; j++) box('plaster', [0x3f7a86, 0xd8a03a, 0x8a3a34, 0x587a3a][j], -3.2 + j * .22, .08 + (j % 2) * .16, 2.7, .16, .16, .16, j);
      rug(0, 2.3, 2, 1.1, 0x8a5a3a); shelves(2, -1.9, 'jars', 1.3); plant(-3.8, .9, .8); rm.spot = [-1.3, .7, 'sit', 0, .7];
    } else if (K === 'library') {
      for (const u of [-4.2, -2.4, 2.4, 4.2]) shelves(0, u, 'books'); for (const u of [-2.6, -.8, 1]) shelves(2, u, 'books'); fireplace(3, 0, 1.1); win(0, 0, 0x40557a);
      for (const s of [-1, 1]) wl(0, 'wood', GEO.box, Wp, -.6 + s * .22, 1.3, .5, .06, 2.7, .06, 0, -.16); for (let j = 0; j < 7; j++) wl(0, 'wood', GEO.box, Wp, -.6, .3 + j * .36, .46 + j * -.058 + .2, .5, .05, .05);
      table(-.2, -1.5, 2.3, 1.05); box('plaster', 0xf4eedc, -.4, .84, -1.5, .5, .04, .36, .15); box('plaster', 0x8a3a34, .5, .86, -1.3, .32, .08, .24, -.4); candle(.3, .82, -1.8); chair(-.2, -2.35, 0);
      cyl('wood', Wd, -3.2, .5, 1.2, .1, 1, .1); cyl('wood', Wd, -3.2, .04, 1.2, .5, .08, .5); F.plaster.add(GEO.sph, 0x3f6a9a, M(-3.2, 1.28, 1.2, .62)); F.wood.add(RING, 0x8a7a4a, M(-3.2, 1.28, 1.2, .72, .72, .5, 0, .4)); col(-3.2, 1.2, .4);
      chair(3.2, 1.4, -1.9); chair(3.3, -1.3, -1.2); rug(1, .9, 1.9, 0, 0x40557a, true); for (let j = 0; j < 5; j++) box('plaster', BOOKS[j], 3.9, .05 + j * .09, 2.9, .34, .09, .26, j * .5); crate(-4.5, 3.2, .7, .4); rm.spot = [-.2, -2.45, 'talk', -.2, 0];
    } else if (K === 'inn') {
      counter(-3.4, -2.3, 5.2); for (let j = 0; j < 4; j++) mug(-5.2 + j * 1.2, 1.02, -2.3 + (j % 2) * .16); fireplace(3, 0, 1.4); win(0, 3.4, 0x8a3a34); win(2, 1.5, 0x8a3a34);
      for (let j = 0; j < 3; j++) { const u = -5 + j * 1.25; wl(0, 'wood', BARREL, Wp, u, 1.55, .12, 1.05, 1.1, 1.05, 0, Math.PI / 2); wl(0, 'wood', GEO.box, Wd, u, .95, .5, 1.1, .1, .9); for (const s of [-1, 1]) wl(0, 'wood', GEO.box, Wd, u + s * .45, .47, .5, .1, .95, .8); wl(0, 'iron', GEO.cyl, 0x8a7a4a, u, 1.3, 1.28, .06, .16, .06, 0, Math.PI / 2); }
      shelves(0, -.4, 'jars', 1.6); for (const [x, z, r] of [[1.6, -1.8, .85], [2.2, 2.1, .85], [-2.4, 1.9, .95]]) { cyl('wood', Wp, x, .78, z, r * 2, .08, r * 2); cyl('wood', Wd, x, .38, z, .16, .76, .16); cyl('wood', Wd, x, .04, z, .7, .08, .7); col(x, z, r * .9); for (let j = 0; j < 4; j++) stool(x + Math.sin(j * 1.57 + .4) * (r + .45), z + Math.cos(j * 1.57 + .4) * (r + .45)); mug(x + .2, .82, z + .1); mug(x - .25, .82, z - .15); candle(x, .82, z); }
      box('wood', Wp, -6, .46, 1.4, .46, .08, 3.4); for (const z of [0, 2.8]) box('wood', Wd, -6, .22, z, .4, .44, .1); blk(-6, 1.4, .25, 1.7); barrel(5.8, 3.6); barrel(5, 3.9, .8); rug(-.2, .1, 3.4, 1.8, 0x8a3a34); plant(-5.9, 3.8); rm.spot = null;
    } else if (K === 'farm') {
      fireplace(0, -2.2); bed(3.6, -2.1, 0x587a3a); table(1.2, .5, 2, 1.05); for (const [x, z] of [[1.2, 1.35], [1.2, -.35], [.0, .5]]) stool(x, z); cyl('plaster', 0xd8a02a, 1.5, .98, .5, .5, .4, .5); mug(.8, .82, .6); candle(1.9, .82, .3);
      win(2, 0, 0xd8b85a); win(3, 1.4, 0xd8b85a); sack(-3.8, 2.6, 1); sack(-3.3, 3, 2); sack(-3.9, 1.9, .5); barrel(-3.8, .6, .9); for (let j = 0; j < 4; j++) F.plaster.add(GEO.sph, j % 2 ? 0xe07a22 : 0xd8a02a, M(-2.6 + j * .5, .2, 3 - (j % 2) * .4, .46, .36, .46));
      cyl('wood', Wp, 3.7, .5, 1.6, .5, 1, .5); cyl('wood', Wd, 3.7, 1.25, 1.6, .06, 1.1, .06); col(3.7, 1.6, .35); herbs(2, -1.8, 4); rug(.8, 2.3, 2, 1, 0xb08a3a); chest(-1.4, -3, 0); rm.spot = [1.2, 1.35, 'sit', 1.2, 0];
    } else {
      fireplace(0, 0); bed(3.3, -2, 0x7a5aa8); chair(0, -1.3, Math.PI); rug(0, -.9, 1.5, 0, 0x7a5aa8, true); shelves(2, 1.2, 'books', 1.5); win(3, 1.3, 0x7a5aa8); win(2, -1.6, 0x7a5aa8);
      F.wood.add(new THREE.TorusGeometry(.5, .04, 6, 20), Wp, M(-3, .8, -2.2, 1, 1, 1, .5)); for (let j = 0; j < 4; j++) F.wood.add(GEO.box, Wd, M(-3, .8, -2.2, .95, .03, .03, .5, 0, j * .785)); box('wood', Wd, -3, .25, -2.2, 1.2, .08, .4, .5); for (const s of [-1, 1]) box('wood', Wd, -3 + s * .45, .45, -2.2 - s * .25, .07, .9, .07); col(-3, -2.2, .6);
      table(2.9, 1.9, 1, 1); stool(1.9, 1.9); F.plaster.add(POT, 0xe6dccc, M(2.9, .82, 1.9, .8, .7, .8)); mug(2.6, .82, 2.2); plant(-3.8, 2.8, 1.1); plant(-3.8, 1.6, .8); plant(3.8, 3, .9); chest(-1.2, 3, 0); rm.spot = [0, -1.3, 'sit', 0, -3.5];
    }
    finish(F, g);
    WS.forEach(q => { const wg = new THREE.Group(); finish(q.B, wg); g.add(wg); const p = q.at(0, 0, 0); rm.walls.push({ g: wg, nx: q.nx, nz: q.nz, px: p[0], pz: p[2] }); });
    W.rooms.push(rm);
  });
}
