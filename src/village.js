// Brindel, the home village: timber-framed cottages with sagging thatch, a cobbled square, a covered well,
// market stalls, lamp posts, benches, flower boxes, bunting and all the small things that make it feel lived in.
// Everything is static geometry merged into the world's material batches.
import * as THREE from 'three';
import { HOUSES, facing } from './data.js';
import { M, GEO, glowSprite, height } from './world.js';

const TAU = Math.PI * 2, Wd = 0x4a3b2c, Wl = 0x6b5a48, Wp = 0x7c6a54;
const _v = new THREE.Vector3();

// a gable roof with a soft sag and a little flare at the eaves; ridge along x, origin at the top of the walls
function roofGeo(len, hs, rise, th = .28, sag = .12, n = 7) {
  const top = []; for (let i = -n; i <= n; i++) { const u = Math.abs(i) / n; top.push([i / n * hs, rise * (1 - u) - sag * Math.sin(Math.PI * u) + .1 * Math.max(0, u - .8) * 5 * .5]); }
  const sh = new THREE.Shape(); sh.moveTo(top[0][0], top[0][1]); for (let i = 1; i < top.length; i++) sh.lineTo(top[i][0], top[i][1]);
  for (let i = top.length - 1; i >= 0; i--) { const [z, y] = top[i], e = Math.abs(i - n) === n; sh.lineTo(z * (e ? .985 : 1), y - th * (e ? .7 : 1)); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, steps: 1, curveSegments: 1 }); g.translate(0, 0, -len / 2); g.rotateY(Math.PI / 2); return g;
}
const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
export const BARREL = lathe([[0, 0], [.3, 0], [.36, .22], [.385, .5], [.36, .78], [.3, 1], [.27, 1], [.27, .93], [0, .93]]);
export const POT = lathe([[0, 0], [.16, 0], [.22, .14], [.2, .3], [.24, .34], [.2, .36], [0, .36]], 12);
const CONE8 = new THREE.ConeGeometry(.5, 1, 12), CONE4 = new THREE.ConeGeometry(.5, 1, 4), CYL8 = new THREE.CylinderGeometry(.5, .5, 1, 12), CYL20 = new THREE.CylinderGeometry(.5, .5, 1, 32);
// a worn flagstone: the top of a flattened ball, so it has no sharp rim
const FLAG = new THREE.SphereGeometry(.5, 14, 4, 0, 6.2832, 0, 1.5708);
const ARM = new THREE.TorusGeometry(.38, .035, 6, 10, Math.PI / 2), RING = new THREE.TorusGeometry(.5, .06, 6, 20);
export const HOOP = new THREE.TorusGeometry(.5, .025, 5, 16);
const FLOWERS = [0xe0526a, 0xf0c040, 0xf2f0e6, 0x9a6ad8, 0xf08a3a, 0x5a9ae0, 0xe87aa8];

// per house: roof colour, shutter paint, extras
const STYLE = [
  { roof: 0xd2bc86, paint: 0x3f7a86, boxes: 1, annex: -1, lantern: 1 }, { roof: 0xc9b17c, paint: 0x8a3a34, boxes: 1, lantern: 1, porch: 1 }, { roof: 0xbfa878, paint: 0x4f7a48, boxes: 1, annex: 1 },
  { roof: 0x8f8a84, paint: 0x40557a, jetty: 1, lantern: 1, round: 1 }, { roof: 0xb8683c, paint: 0x7a3030, jetty: 0, lantern: 1, porch: 1, boxes: 1, sign: 1 }, { roof: 0xd6c28c, paint: 0x587a3a, boxes: 1 },
  { roof: 0xc4ae7c, paint: 0x8a5a2a, lantern: 1, annex: -1 }, {},
];

export function buildVillage(W, B) {
  const { ST, CB, SH, WD, PL, RF, IR, put, glow } = B, sc = W.scene, R = W.rand, vy = 3.4;
  W.lamps = []; W.smokes = [];
  const lampGlow = (x, y, z, size = 5) => { const s = glowSprite(0xffb85a, size, 0); s.position.set(x, y, z); sc.add(s); W.lamps.push(s); };
  const flowers = (P, x, y, z, len, n, ry = 0) => { for (let i = 0; i < n; i++) { const u = (i + .5) / n - .5, c = Math.cos(ry), s = Math.sin(ry), px = x + u * len * c, pz = z - u * len * s; put(PL, GEO.blob, 0x4f8a3c, P, M(px, y, pz, .24, .2, .24, i)); put(PL, GEO.blob, FLOWERS[(i * 3 + Math.round(x * 7 + z * 3 + 99)) % FLOWERS.length], P, M(px + (R() - .5) * .08, y + .1 + R() * .05, pz + (R() - .5) * .06, .15)); } };
  // a hanging iron lantern: arm out from a wall or post, chain, cage with a warm pane
  const lantern = (P, x, y, z, ry, arm = true) => {
    const c = Math.cos(ry), s = Math.sin(ry), ox = x + s * .38, oz = z + c * .38;
    if (arm) put(IR, ARM, 0x33333a, P, M(x, y, z, 1, 1, 1, ry - Math.PI / 2));
    put(IR, GEO.box, 0x33333a, P, M(ox, y - .08 + (arm ? .38 : 0), oz, .025, .16, .025)); const ly = y - .34 + (arm ? .38 : 0);
    put(IR, CONE4, 0x2c2c32, P, M(ox, ly + .22, oz, .34, .16, .34, ry + Math.PI / 4)); put(IR, GEO.box, 0x2c2c32, P, M(ox, ly - .19, oz, .2, .04, .2, ry));
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(IR, GEO.box, 0x2c2c32, P, M(ox + (a * c + b * s) * .09, ly, oz + (-a * s + b * c) * .09, .022, .34, .022, ry));
    glow(0xffc070, P, M(ox, ly, oz, .15, .3, .15, ry));
    _v.set(ox, ly, oz); if (P) _v.applyMatrix4(P); lampGlow(_v.x, _v.y, _v.z, 4.4);
  };

  // ---------- houses ----------
  HOUSES.forEach((H, hi) => {
    const C = H.c || [0, 0], y = height(H.x, H.z) - .25, ry = Math.atan2(C[0] - H.x, C[1] - H.z), P = M(H.x, y, H.z, 1, 1, 1, ry), { w, d, h } = H, S = STYLE[H.st ?? hi], Y0 = h + .9;
    if (H.tower) { // the watchtower: round stone, a wooden gallery, a pointed roof and a pennant
      const r = w * .62;
      put(ST, CYL20, 0xc4beb2, P, M(0, .5, 0, r * 2 + .7, 1, r * 2 + .7)); put(ST, CYL20, 0xd2ccc0, P, M(0, 1 + h / 2, 0, r * 2, h, r * 2)); put(ST, RING, 0xbab4a8, P, M(0, 1.02, 0, r * 2 + .3, r * 2 + .3, 2.2, 0, Math.PI / 2));
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put(WD, GEO.box, Wd, P, M(Math.sin(a) * (r + .3), h + .55, Math.cos(a) * (r + .3), .16, .16, 1.1, a, -.7)); }
      put(WD, CYL20, Wl, P, M(0, h + 1.05, 0, r * 2 + 1.7, .16, r * 2 + 1.7)); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(WD, GEO.box, Wd, P, M(Math.sin(a) * (r + .78), h + 1.6, Math.cos(a) * (r + .78), .1, 1, .1, a)); }
      put(WD, new THREE.TorusGeometry(r + .78, .05, 5, 24), Wd, P, M(0, h + 2.1, 0, 1, 1, 1, 0, Math.PI / 2)); put(ST, CYL20, 0xd2ccc0, P, M(0, h + 2, 0, r * 2 - .1, 2, r * 2 - .1));
      put(RF, CONE8, 0x7a7670, P, M(0, h + 4.4, 0, r * 2 + 2.3, 3.2, r * 2 + 2.3)); put(RF, CYL8, 0x7a7670, P, M(0, h + 2.86, 0, r * 2 + 2.3, .14, r * 2 + 2.3));
      put(WD, GEO.cyl, Wd, P, M(0, h + 6.6, 0, .07, 1.6, .07)); put(PL, GEO.tri, 0xb8402c, P, M(.42, h + 7.05, 0, .5, .8, .02, 0, 0, -Math.PI / 2));
      put(WD, GEO.box, 0x5a4634, P, M(0, 2, r - .04, 1.1, 2, .2)); put(WD, GEO.cyl, 0x5a4634, P, M(0, 3, r - .04, 1.1, .2, 1.1, 0, Math.PI / 2)); put(ST, GEO.box, 0xc8c2b8, P, M(0, .7, r + .5, 1.8, .4, .9));
      for (const a of [1.2, -1.2, 2.6]) for (const yy of [3.6, 5.4]) glow(0xffc878, P, M(Math.sin(a) * (r - .02), yy, Math.cos(a) * (r - .02), .28, .8, .14, a));
      lantern(P, .9, 3.3, r, 0);
      W.addBox(H.x, H.z, w / 2 + .5, d / 2 + .5, ry, y + h + 6); return;
    }
    const hs = d / 2 + .6, rise = (d * .52 + .7) * (H.steep || 1), faces = [[0, w, d / 2], [Math.PI, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]];
    const at = (f, u, v, off) => { const c = Math.cos(f[0]), s = Math.sin(f[0]), z = f[2] + off; return [u * c + z * s, v, -u * s + z * c]; };
    const el = (b, geo, hex, f, u, v, off, sx, sy, sz, rz = 0) => put(b, geo, hex, P, M(...at(f, u, v, off), sx, sy, sz, f[0], 0, rz));
    // plinth of field stones, plaster walls
    put(ST, GEO.box, 0xcdc8be, P, M(0, .42, 0, w + .56, .84, d + .56)); put(ST, GEO.box, 0xdcd7cd, P, M(0, .88, 0, w + .36, .1, d + .36));
    for (let i = 0; i < 14; i++) { const f = faces[i % 4], u = (R() - .5) * (f[1] + .3); el(ST, GEO.rock, [0xbdb7ab, 0xd6d1c6, 0xc6c0b4][i % 3], f, u, .3 + R() * .35, .3, .5 + R() * .3, .4 + R() * .2, .16); }
    put(PL, GEO.box, H.wall, P, M(0, .9 + h / 2, 0, w, h, d));
    // timber frame: corner posts, sill, rail under the windows, top plate, studs, braces
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(WD, GEO.box, Wd, P, M(sx * (w / 2 + .01), .9 + h / 2, sz * (d / 2 + .01), .27, h, .27));
    const yM = .9 + h * (H.up ? .5 : .34), wh = H.up ? .92 : Math.min(1, h * .3), rowsY = H.up ? [.9 + h * .29, .9 + h * .76] : [.9 + h * .62];
    if (H.base) put(ST, GEO.box, 0xc6c0b4, P, M(0, .9 + (yM - .9) / 2 - .06, 0, w + .12, yM - .9 - .1, d + .12)); // ground floor of stone, timber above
    faces.forEach((f, fi) => {
      const Sp = f[1], n = fi < 2 ? (Sp > 6.5 ? 5 : 3) : (Sp > 5.4 ? 3 : 2);
      for (const [v, t] of [[.99, .2], [yM, .15], [Y0 - .1, .22]]) el(WD, GEO.box, Wd, f, 0, v, .03, Sp + .1, t, .13);
      for (let i = 1; i < n; i++) el(WD, GEO.box, Wd, f, -Sp / 2 + Sp * i / n, .9 + h / 2, .03, .14, h, .11);
      for (const e of [-1, 1]) { const bw = Sp / n - .3, bh = yM - 1.1, len = Math.hypot(bw, bh); el(WD, GEO.box, Wl, f, e * (Sp / 2 - Sp / n / 2), (yM + 1.05) / 2, .025, len, .12, .09, e * Math.atan2(bh, bw)); }
      // windows sit in the bays above the rail (the middle bay of the front holds the door)
      for (const wy of rowsY) for (let i = 0; i < n; i++) {
        const u = -Sp / 2 + Sp * (i + .5) / n, mid = n % 2 === 1 && i === (n - 1) / 2;
        if (fi === 0 && mid && wy === rowsY[0]) continue; if (fi > 1 && !mid && n === 3) continue; if (fi === 1 && mid) continue; if (fi > 1 && n === 2 && i === 1) continue;
        const ww = Math.min(.82, Sp / n - .55);
        glow(0xffc878, P, M(...at(f, u, wy, .02), ww, wh, .06, f[0]));
        for (const s of [-1, 1]) { el(WD, GEO.box, Wd, f, u + s * (ww / 2 + .04), wy, .07, .09, wh + .16, .12); el(WD, GEO.box, Wd, f, u, wy + s * (wh / 2 + .04), .07, ww + .16, .09, .12); }
        el(WD, GEO.box, Wd, f, u, wy, .06, .05, wh, .07); el(WD, GEO.box, Wd, f, u, wy + wh * .12, .06, ww, .05, .07); el(WD, GEO.box, Wp, f, u, wy - wh / 2 - .1, .12, ww + .34, .07, .2);
        if (fi === 0 || (fi > 1 && hi % 2 === 0)) for (const s of [-1, 1]) { el(WD, GEO.box, S.paint, f, u + s * (ww / 2 + .27), wy, .05, .34, wh + .1, .05); for (const k of [-.3, .3]) el(WD, GEO.box, Wd, f, u + s * (ww / 2 + .27), wy + k * wh, .08, .36, .05, .03); }
        if (S.boxes && fi === 0 && wy === rowsY[0]) { el(WD, GEO.box, Wl, f, u, wy - wh / 2 - .26, .22, ww + .2, .2, .24); const p = at(f, u, wy - wh / 2 - .12, .22); flowers(P, p[0], p[1], p[2], ww, 4, f[0]); }
      }
    });
    // gables with a king post and struts, and a little round window
    for (const sx of [-1, 1]) {
      put(PL, GEO.tri, H.wall, P, M(sx * (w / 2 - .07), Y0 - .02, 0, d, rise - .3, .14, Math.PI / 2));
      const f = sx > 0 ? faces[2] : faces[3]; el(WD, GEO.box, Wd, f, 0, Y0 + (rise - .5) / 2, .03, .15, rise - .5, .11);
      for (const e of [-1, 1]) { const bx = d * .27, len = Math.hypot(bx, rise * .5); el(WD, GEO.box, Wl, f, e * bx / 2, Y0 + rise * .25, .025, len, .12, .09, -e * Math.atan2(rise * .5, bx)); }
      el(WD, GEO.box, Wd, f, 0, Y0 + rise * .5, .03, d * .46, .12, .11);
      if (S.round) { glow(0xffc878, P, M(...at(f, 0, Y0 + rise * .3, .02), .5, .5, .05, f[0])); put(WD, RING, Wd, P, M(...at(f, 0, Y0 + rise * .3, .06), .56, .56, .8, f[0])); }
    }
    // roof: thick sagging thatch with a ridge roll, barge boards and eave poles
    // roof: thick sagging thatch with a ridge roll, or thin courses of clay tile, slate or split wood with a ridge board
    const RB = H.rf ? SH : RF, rc = H.rf ? { tile: 0xb85c3c, slate: 0x70777f, wood: 0xa48c6c }[H.rf] : S.roof;
    put(RB, H.rf ? roofGeo(w + 1.3, hs, rise, .15, .03) : roofGeo(w + 1.5, hs, rise), rc, P, M(0, Y0, 0));
    put(RB, GEO.cyl, new THREE.Color(rc).multiplyScalar(.82).getHex(), P, M(0, Y0 + rise + (H.rf ? -.02 : .02), 0, H.rf ? .26 : .5, w + (H.rf ? 1.4 : 1.7), H.rf ? .26 : .5, 0, 0, Math.PI / 2));
    if (!H.rf) for (let i = 0; i < 5; i++) put(WD, GEO.box, Wd, P, M(-w / 2 - .4 + (w + .8) * i / 4, Y0 + rise + .2, 0, .08, .08, .9, 0, 0, 0));
    for (const e of [-1, 1]) for (const s of [-1, 1]) { const len = Math.hypot(hs, rise) + .15, a = Math.atan2(rise, hs); put(WD, GEO.box, Wd, P, M(e * (w / 2 + .78), Y0 + rise / 2 - .16, s * hs / 2, .09, .2, len, 0, s * a)); }
    for (const s of [-1, 1]) put(WD, GEO.cyl, Wl, P, M(0, Y0 - .12, s * (hs - .12), .12, w + 1.3, .12, 0, 0, Math.PI / 2));
    // chimney of stone with a cap and two pots; smoke rises from it
    { const cx = w * .26, cz = -d * .2, top = Y0 + rise + .65; put(ST, GEO.box, 0xbcb6aa, P, M(cx, (Y0 + top) / 2 - .4, cz, .8, top - Y0 + .8, .8)); put(ST, GEO.box, 0xcfc9bd, P, M(cx, top + .08, cz, 1, .18, 1));
      for (const s of [-1, 1]) put(PL, POT, 0xb8623c, P, M(cx + s * .2, top + .16, cz, .7, .9, .7)); for (let i = 0; i < 5; i++) put(ST, GEO.rock, 0xa9a397, P, M(cx + (R() - .5) * .7, Y0 + rise * .5 + R() * rise * .5, cz + .4, .3, .22, .12));
      _v.set(cx, top + .5, cz).applyMatrix4(P); W.smokes.push([_v.x, _v.y, _v.z]); }
    // door: arched planks, iron bands, stone steps
    { const z = d / 2; put(WD, GEO.box, 0x5a4634, P, M(0, 1.9, z + .05, 1.1, 2, .12)); put(WD, GEO.cyl, 0x5a4634, P, M(0, 2.9, z + .05, 1.1, .12, .62, 0, Math.PI / 2));
      for (const s of [-1, 1]) put(WD, GEO.box, Wd, P, M(s * .66, 2.05, z + .1, .18, 2.4, .22)); put(WD, GEO.box, Wd, P, M(0, 3.3, z + .1, 1.6, .2, .22));
      for (const k of [1.35, 2.5]) put(IR, GEO.box, 0x2c2c32, P, M(-.1, k, z + .12, .85, .07, .03)); put(IR, GEO.sph, 0x8a7a4a, P, M(.38, 1.9, z + .14, .1));
      put(ST, GEO.box, 0xc8c2b8, P, M(0, .66, z + .62, 1.9, .44, .9)); put(ST, GEO.box, 0xbdb7ab, P, M(0, .42, z + 1.2, 2.3, .3, .7));
      if (S.porch) { for (const s of [-1, 1]) { put(RF, GEO.box, S.roof, P, M(s * .62, 3.85, z + .55, 1.5, .12, 1.3, 0, 0, s * -.55)); put(WD, GEO.box, Wd, P, M(s * 1.05, 3.2, z + .9, .09, .09, 1.1, 0, .7)); } put(WD, GEO.box, Wd, P, M(0, 4.2, z + .55, .12, .12, 1.4)); }
      if (S.lantern) lantern(P, 1.25, 2.95, z + .08, 0);
      if (S.sign) { put(IR, GEO.box, 0x2c2c32, P, M(-1.5, 3.5, z + .5, .05, .05, .9)); put(WD, GEO.box, Wp, P, M(-1.5, 3.05, z + .62, .06, .6, .7)); put(PL, GEO.sph, 0xd8a03a, P, M(-1.5, 3.05, z + .62, .1, .3, .3)); }
      for (const s of [-1, 1]) { put(PL, POT, 0xa8583a, P, M(s * 1.35, .28, z + .75, 1.2, 1.2, 1.2)); flowers(P, s * 1.35, .78, z + .75, .2, 2); } }
    // lean-to at the side with a woodpile
    if (S.annex) { const s = S.annex, ax = s * (w / 2 + 1.05), az = -d * .1, ad = d * .6;
      put(ST, GEO.box, 0xcdc8be, P, M(ax, .42, az, 2.3, .84, ad + .2)); put(PL, GEO.box, H.wall, P, M(ax, 1.85, az, 2.1, 1.9, ad)); for (const e of [-1, 1]) put(WD, GEO.box, Wd, P, M(ax + s * 1.02, 1.85, az + e * ad / 2, .2, 1.9, .2));
      put(RF, GEO.box, S.roof, P, M(ax + s * .12, 3.15, az, 2.75, .22, ad + .8, 0, 0, s * -.36)); put(WD, GEO.box, Wd, P, M(ax, 2.72, az + ad / 2 + .02, 2.2, .14, .1, 0, 0, s * -.36));
      for (let i = 0; i < 9; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, k = i - [0, 4, 7][row]; put(WD, GEO.cyl, i % 2 ? 0x8a7458 : 0x77634a, P, M(ax - .45 + k * .3 + row * .15, 1 + row * .26, az + ad / 2 + .55, .28, .9, .28, 0, Math.PI / 2)); }
      W.addBox(H.x + Math.cos(ry) * ax + Math.sin(ry) * az, H.z - Math.sin(ry) * ax + Math.cos(ry) * az, 1.25, ad / 2 + .3, ry, y + 4); }
    W.addBox(H.x, H.z, w / 2 + .3, d / 2 + .3, ry, y + Y0 + rise + 1);
  });

  // ---------- the square ----------
  // cobbles, a ring of darker setts round the well-worn middle and a low kerb; loose stones round the rim soften the edge into the grass
  put(CB, new THREE.CylinderGeometry(15.7, 15.8, .1, 96), 0x9c968b, null, M(0, vy - .012, 0)); // the market place itself, paved out to the house fronts
  put(CB, new THREE.CylinderGeometry(9.25, 9.35, .1, 72), 0xb4ada1, null, M(0, vy + .004, 0)); put(CB, new THREE.CylinderGeometry(4.4, 4.45, .1, 56), 0xcfc8bb, null, M(0, vy + .016, 0));
  put(ST, new THREE.TorusGeometry(9.25, .13, 6, 96), 0xbdb6a9, null, M(0, vy + .04, 0, 1, 1, .5, 0, Math.PI / 2)); put(ST, new THREE.TorusGeometry(4.45, .09, 5, 64), 0x8f897e, null, M(0, vy + .055, 0, 1, 1, .4, 0, Math.PI / 2));
  for (let i = 0; i < 150; i++) { const a = R() * TAU, r = 15.75 + R() * R() * .9, sz = .22 + R() * .3; put(CB, FLAG, [0x9d968a, 0xb6afa2, 0xa39c90, 0xc0b9ac][i % 4], null, M(Math.sin(a) * r, vy - .03, Math.cos(a) * r, sz, .1 + R() * .06, sz * (.7 + R() * .5), R() * 3)); }
  // stepping stones from the square to every door and along the lanes
  HOUSES.forEach((H, hi) => { if (hi >= 7) return; const [fx, fz] = facing(H), qx = H.x + fx * (H.d / 2 + 1.6), qz = H.z + fz * (H.d / 2 + 1.6), L = Math.hypot(qx, qz), ux = qx / L, uz = qz / L, r1 = L; for (let r = 16.2; r < r1; r += .85) put(B.RK, FLAG, [0xd6d2c8, 0xe4e0d6, 0xc8c4ba][Math.round(r * 3) % 3], null, M(ux * r + (R() - .5) * .3, vy - .03, uz * r + (R() - .5) * .3, .66 + R() * .22, .13, .52 + R() * .22, R() * 3)); });

  // well with a shingled round roof, bucket and crank
  { const x = -6, z = 10; put(ST, CYL20, 0xc6c0b4, null, M(x, vy + .45, z, 2.2, .9, 2.2)); put(ST, RING, 0xd6d0c4, null, M(x, vy + .9, z, 2.2, 2.2, 1.6, 0, Math.PI / 2)); put(IR, CYL20, 0x0e1c26, null, M(x, vy + .84, z, 1.6, .1, 1.6));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put(ST, GEO.rock, i % 2 ? 0xb4aea2 : 0xcfc9bd, null, M(x + Math.sin(a) * 1.1, vy + .3 + (i % 3) * .2, z + Math.cos(a) * 1.1, .5, .34, .3, a)); }
    for (const s of [-1, 1]) put(WD, GEO.box, Wl, null, M(x + s * 1.02, vy + 1.75, z, .17, 2.6, .17)); put(WD, GEO.cyl, Wd, null, M(x, vy + 2.35, z, .16, 2.2, .16, 0, 0, Math.PI / 2));
    put(IR, GEO.box, 0x2c2c32, null, M(x + 1.25, vy + 2.2, z, .05, .36, .05)); put(IR, GEO.box, 0x2c2c32, null, M(x + 1.25, vy + 2.04, z + .14, .05, .05, .3));
    put(RF, CONE8, 0x8f6a4a, null, M(x, vy + 3.6, z, 3.4, 1.3, 3.4)); put(RF, CYL8, 0x7d5c40, null, M(x, vy + 2.99, z, 3.5, .1, 3.5)); put(WD, GEO.sph, Wd, null, M(x, vy + 4.3, z, .2));
    put(WD, GEO.box, 0x8a7a66, null, M(x + .2, vy + 1.75, z, .03, 1.1, .03)); put(WD, BARREL, Wp, null, M(x + .2, vy + .95, z, .55, .4, .55)); put(IR, HOOP, 0x55555c, null, M(x + .2, vy + 1.2, z, .44, .44, 1, 0, Math.PI / 2));
    W.addCol(x, z, 1.3); }

  // lamp posts: iron, with a curled arm and a hanging lantern; bunting strung around the square
  const posts = [[7, 7], [-7, 7], [7, -7], [-7, -7], [22, 7], [-19, -4], [-3, 30], [8, -26], [30, 9]];
  for (const [x, z] of posts) {
    const y = height(x, z), ry = Math.atan2(-x, -z);
    put(ST, CYL8, 0xbdb7ab, null, M(x, y + .15, z, .6, .3, .6)); put(IR, lathe([[0, 0], [.13, 0], [.1, .12], [.06, .3], [.055, 3], [.09, 3.05], [.05, 3.12], [0, 3.12]], 8), 0x33333a, null, M(x, y + .28, z));
    put(IR, GEO.sph, 0x33333a, null, M(x, y + 3.45, z, .14)); for (const k of [1.1, 2.2]) put(IR, HOOP, 0x44444a, null, M(x, y + .28 + k, z, .16, .16, 1, 0, Math.PI / 2));
    lantern(null, x, y + 2.95, z, ry); W.addCol(x, z, .28);
  }
  const flag = [0xb8402c, 0xf0e2c0, 0x3f7a86, 0xd8a03a, 0x587a3a];
  const line = (x1, z1, x2, z2, y1, y2, sag, n, hang) => { for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 1) / n, um = (u0 + u1) / 2, yy = u => y1 + (y2 - y1) * u - sag * Math.sin(Math.PI * u), dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
    put(WD, GEO.box, 0x8a7a66, null, M(x1 + dx * um, yy(um), z1 + dz * um, L / n + .02, .025, .025, ry, 0, Math.atan2(yy(u1) - yy(u0), L / n))); hang(x1 + dx * um, yy(um), z1 + dz * um, ry, i); } };
  for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) line(posts[a][0], posts[a][1], posts[b][0], posts[b][1], vy + 3.5, vy + 3.5, .75, 22, (x, y, z, ry, i) => put(PL, GEO.tri, flag[i % 5], null, M(x, y - .02, z, .36, .42, .016, ry, 0, Math.PI)));
  // washing line between two poles behind the herbalist
  for (const [x, z] of [[11.5, 17.5], [14.5, 18.6]]) { put(WD, GEO.cyl, Wl, null, M(x, vy + 1.1, z, .1, 2.2, .1)); W.addCol(x, z, .2); }
  line(11.5, 17.5, 14.5, 18.6, vy + 2.1, vy + 2.1, .22, 7, (x, y, z, ry, i) => { if (i === 3) return; const hh = [.7, .5, .85, 0, .6, .75, .45][i]; put(PL, GEO.box, [0xf4f0e6, 0xc8d8ec, 0xf0d8d0, 0, 0xe8e0b8, 0xf4f0e6, 0xb8d0c0][i], null, M(x, y - hh / 2 - .02, z, .38, hh, .02, ry, 0, (i % 2 - .5) * .06)); });

  // benches around the square (one of them is where the traveller sits)
  const bench = (x, z, ry) => { const P = M(x, vy, z, 1, 1, 1, ry); put(WD, GEO.box, Wp, P, M(0, .47, 0, 1.7, .08, .46)); put(WD, GEO.box, Wp, P, M(0, .86, -.24, 1.7, .3, .06, 0, -.16)); for (const s of [-1, 1]) { put(ST, GEO.box, 0xbdb7ab, P, M(s * .68, .22, 0, .16, .44, .44)); put(WD, GEO.box, Wd, P, M(s * .78, .7, -.2, .07, .6, .07, 0, -.16)); } W.addBox(x, z, .9, .3, ry, vy + 1); };
  bench(5.2, 6.05, Math.atan2(-5.2, -6.05)); bench(-6.6, -4.2, Math.atan2(6.6, 4.2)); bench(-4.6, 6.6, Math.atan2(4.6, -6.6) + Math.PI);

  // market: the herbalist's stall and a produce stall, with striped awnings
  const stall = (x, z, ry, c1, c2, goods) => { const P = M(x, vy, z, 1, 1, 1, ry);
    put(WD, GEO.box, Wl, P, M(0, .5, 0, 2.7, 1, 1.15)); put(WD, GEO.box, Wp, P, M(0, 1.03, 0, 2.9, .07, 1.35)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(WD, GEO.cyl, Wd, P, M(sx * 1.32, 1.25, sz * .62, .11, 2.5, .11));
    for (let i = 0; i < 8; i++) { put(PL, GEO.box, i % 2 ? c1 : c2, P, M(-1.4 + (i + .5) * .35, 2.62, .05, .35, .05, 1.75, 0, .2)); put(PL, GEO.tri, i % 2 ? c1 : c2, P, M(-1.4 + (i + .5) * .35, 2.44, .92, .35, .22, .02, 0, 0, Math.PI)); }
    put(WD, GEO.box, Wd, P, M(0, 2.5, -.62, 2.8, .08, .08)); put(WD, GEO.box, Wd, P, M(0, 2.5, .62, 2.8, .08, .08));
    goods.forEach((c, i) => { const bx = -1.05 + i * .7; put(WD, CYL8, 0xa8885a, P, M(bx, 1.14, .1, .55, .16, .55)); for (let k = 0; k < 6; k++) put(PL, GEO.blob, c, P, M(bx + Math.sin(k * 1.05) * .14, 1.24 + (k % 2) * .07, .1 + Math.cos(k * 1.05) * .14, .17)); });
    W.addBox(x, z, 1.5, .8, ry, vy + 2.7); };
  stall(13, 9, -.6, 0x8a3a34, 0xf0e6d0, [0x6ad98a, 0xe07aa0, 0x7ab0e0, 0xe0c050]); stall(-10.6, -10.4, .79, 0x3f7a86, 0xf0e6d0, [0xd8442c, 0xe89030, 0x8ab848, 0xe8d060]);
  put(PL, POT, 0xa8583a, null, M(11.2, vy, 8.3, 1.6, 1.6, 1.6)); flowers(null, 11.2, vy + .62, 8.3, .3, 3);

  // smithy: forge with a hood and bellows, anvil on a stump, a quench trough, tools
  { const x = -13.2, z = 5.2; put(ST, GEO.box, 0xb4aea2, null, M(x, vy + .6, z, 2, 1.2, 1.6)); glow(0xff6a1a, null, M(x, vy + 1.22, z, 1.3, .12, 1)); for (let i = 0; i < 10; i++) put(ST, GEO.rock, i % 2 ? 0xa39d91 : 0xc2bcb0, null, M(x - .9 + (i % 5) * .45, vy + .3 + Math.floor(i / 5) * .5, z + .8, .5, .4, .2));
    put(ST, GEO.box, 0xaaa498, null, M(x - .7, vy + 2.2, z - .5, .6, 3.2, .6)); put(IR, CONE4, 0x3a3a40, null, M(x, vy + 2.5, z, 2.3, 1.1, 1.9, Math.PI / 4)); put(ST, GEO.box, 0xc2bcb0, null, M(x - .7, vy + 3.9, z - .5, .8, .16, .8)); W.smokes.push([x - .7, vy + 4.3, z - .5]);
    put(WD, GEO.trunk, 0x6a543c, null, M(-11.2, vy + .32, 5.4, .8, .64, .8)); put(IR, GEO.box, 0x4a4a52, null, M(-11.2, vy + .78, 5.4, .34, .3, .6)); put(IR, GEO.box, 0x5c5c66, null, M(-11.2, vy + 1, 5.4, .46, .16, 1)); put(IR, GEO.cone, 0x5c5c66, null, M(-11.2, vy + 1, 6.1, .2, .5, .16, 0, Math.PI / 2));
    put(WD, GEO.box, Wl, null, M(-9.9, vy + .3, 4.6, .7, .6, 1.5)); put(IR, GEO.box, 0x20384a, null, M(-9.9, vy + .58, 4.6, .56, .05, 1.36)); for (const k of [0, 1, 2]) put(IR, GEO.box, 0x55555c, null, M(-14.4 + k * .16, vy + .9, 6.4, .04, 1.7, .04, 0, .12));
    const fg = glowSprite(0xff7a2a, 4, .6); fg.position.set(x, vy + 1.6, z); sc.add(fg); W.addBox(x, z, 1.1, .9, 0, vy + 1.3); W.addCol(-11.2, 5.4, .55); W.addBox(-9.9, 4.6, .4, .8, 0, vy + .7); }

  // bounty board under a little roof
  { for (const s of [-1, 1]) put(WD, GEO.box, Wd, null, M(9 + s * 1, vy + 1.2, -9.5, .17, 2.5, .17)); put(WD, GEO.box, Wl, null, M(9, vy + 1.5, -9.5, 2.1, 1.3, .1));
    for (const s of [-1, 1]) put(RF, GEO.box, 0x8f6a4a, null, M(9, vy + 2.68, -9.5 + s * .28, 2.6, .08, .7, 0, s * .6)); put(PL, GEO.box, 0xfff6e0, null, M(8.6, vy + 1.6, -9.42, .5, .6, .04, 0, 0, .05)); put(PL, GEO.box, 0xf6ecd0, null, M(9.4, vy + 1.45, -9.42, .45, .55, .04, 0, 0, -.07)); put(PL, GEO.box, 0xfff6e0, null, M(9.05, vy + 1.85, -9.42, .3, .3, .04, 0, 0, .1));
    W.addBox(9, -9.5, 1.15, .2, 0, vy + 2.3); }

  // barrels, crates, sacks, a hand cart, hay, pumpkins
  const barrel = (x, z, s = 1) => { put(WD, BARREL, Wp, null, M(x, vy, z, s, s * 1.05, s, x)); for (const k of [.2, .8]) put(IR, HOOP, 0x55555c, null, M(x, vy + s * 1.05 * k, z, s * (.73 + .02 * (k < .5 ? 0 : 0)), s * .73, 1, 0, Math.PI / 2)); W.addCol(x, z, s * .42); };
  const crate = (x, z, s = 1, ry = 0) => { const P = M(x, vy, z, s, s, s, ry); put(WD, GEO.box, Wl, P, M(0, .4, 0, .8, .8, .8)); for (const e of [-1, 1]) { put(WD, GEO.box, Wd, P, M(e * .4, .4, 0, .06, .86, .86)); put(WD, GEO.box, Wd, P, M(0, .4 + e * .4, .41, .86, .08, .04)); put(WD, GEO.box, Wd, P, M(0, .4, .41, .08, 1.1, .04, 0, 0, e * .78)); } W.addCol(x, z, s * .5); };
  const sack = (x, z, r) => put(PL, GEO.blob, 0xc8b48a, null, M(x, vy + .26, z, .7, .58, .5, r, 0, .2));
  barrel(20, -9); barrel(21, -9.6, .8); crate(20.4, -8.1, .9, .3); barrel(-17, 12, .9); crate(3, 24.5, .9, .5); crate(-9, -15, .85, .2); barrel(23.5, 5.5, .9); barrel(14.8, 7.9, .8); crate(15.3, 9.2, .7, .9); sack(14.4, 9.7, 1); sack(-8.6, 6.6, 2); sack(19.6, -7.4, 3); barrel(-14.9, 4.2, .85);
  { const P = M(-2.2, vy, 22.5, 1, 1, 1, .7); put(WD, GEO.box, Wl, P, M(0, .75, 0, 2, .12, 1.1)); for (const s of [-1, 1]) { put(WD, GEO.box, Wp, P, M(0, 1, s * .55, 2, .45, .07)); put(WD, new THREE.TorusGeometry(.5, .06, 6, 16), Wd, P, M(-.2, .5, s * .68)); put(WD, GEO.cyl, Wd, P, M(-.2, .5, s * .68, .16, .1, .16, 0, Math.PI / 2)); for (const a of [0, 1.57]) put(WD, GEO.box, Wd, P, M(-.2, .5, s * .68, .9, .05, .04, 0, 0, a)); put(WD, GEO.box, Wd, P, M(1.7, .7, s * .45, 1.6, .07, .07, 0, 0, -.1)); }
    put(WD, GEO.box, Wp, P, M(-1, 1, 0, .07, .45, 1.1)); for (let i = 0; i < 5; i++) put(RF, GEO.blob, 0xd9c27a, P, M(-.6 + i * .32, 1.05, (i % 2 - .5) * .4, .6, .45, .6)); W.addBox(-2.2, 22.5, 1.1, .7, .7, vy + 1.3); }
  for (const [x, z, r] of [[-27.5, -8.5, 0], [-28.4, -9.6, 1], [-27.2, -10.3, .5], [18.5, 17.2, .3]]) { put(RF, GEO.cyl, 0xd9c27a, null, M(x, vy + .55, z, 1.1, 1.15, 1.1, r, Math.PI / 2)); W.addCol(x, z, .7); }
  for (let i = 0; i < 7; i++) { const x = -26 + (i % 4) * .8 + R() * .3, z = -14.6 - Math.floor(i / 4) * .9; put(PL, GEO.sph, i % 3 ? 0xe07a22 : 0xd8a02a, null, M(x, vy + .2, z, .5 + R() * .2, .38, .5 + R() * .2)); put(WD, GEO.cyl, 0x4f6a2c, null, M(x, vy + .42, z, .06, .12, .06)); }

  // flower beds and low picket fences in front of some houses
  for (const [x, z, len, ry] of [[-12.6, 10.8, 3, .5], [11.6, 14.6, 2.6, -2.3], [5.4, 18.2, 3, 2.6], [13.4, -9.6, 4, -.9], [-16.6, -12.6, 3, .9], [-9.4, 20.8, 2.6, 2.4]]) {
    const P = M(x, vy, z, 1, 1, 1, ry); put(WD, GEO.box, 0x3a2c20, P, M(0, .06, 0, len + .3, .14, .8)); flowers(P, 0, .22, .12, len, Math.round(len * 3)); flowers(P, .15, .22, -.16, len - .4, Math.round(len * 2.4));
    for (let i = 0; i <= Math.round(len / .32); i++) { put(WD, GEO.box, 0xe8e0cc, P, M(-len / 2 + i * .32, .36, .5, .09, .62, .04)); put(WD, GEO.tri, 0xe8e0cc, P, M(-len / 2 + i * .32, .67, .5, .09, .1, .04)); } for (const k of [.22, .5]) put(WD, GEO.box, 0xddd4be, P, M(0, k, .47, len + .2, .05, .03));
  }
}
