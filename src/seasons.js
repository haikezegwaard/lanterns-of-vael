// Seasons. Brindel has its own calendar: every in-game day counts, and after DAYS days the next season comes.
// A season is described in one place (SEASONS below): its LOOK (snow, colours of grass and leaves, light, what falls from the sky),
// its LAYOUT (the things that stand in the world only then, with their own colliders) and its FOLK (villagers who are only there then).
// A FESTIVAL is the exception: it follows the real date, lays itself over the calendar and brings its own look, layout, folk and quests.
// To add a season or a festival: add an entry here, a layout function below and the texts 'sn.<name>' in i18n.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G } from './state.js';
import { M, GEO, Batch, glowSprite, height } from './world.js';
import { BARREL, POT, HOOP } from './village.js';

export const ORDER = ['spring', 'summer', 'autumn', 'winter'], DAYS = 3;
const WINTER = { low: 1, snow: .93, grass: [.9, .95, 1], blade: [1.5, 1.5, 1.4], grow: .42, leafMix: .85, leafA: [.5, .4, .3], leafB: [.42, .36, .3], bare: 1, leafSnow: .75, pineSnow: .6, ice: 1,
  light: [1.12, .95, .76], fog: [.94, .95, 1.02], sky: [.9, .95, 1.06], fogMul: 1.05, cover: .1, fall: .85, fallA: [1, 1, 1], fallB: [.86, .92, 1], fallSize: 52, fallSpeed: 1.5, fallSway: .9, mote: [1, 1, 1], moteO: .25 };
export const SEASONS = {
  spring: { icon: '🌸', look: { grass: [.93, 1.12, .8], blade: [.95, 1.14, .78], leafMix: .8, leafA: [.6, .95, .36], leafB: [1.3, .82, .98], split: .7, soft: .03, cover: -.06, fog: [.98, 1.02, 1.03],
    fall: .7, fallA: [1, .8, .9], fallB: [1, .96, .98], fallSize: 46, fallSpeed: .75, fallSway: 1.5, mote: [1, .9, .95], moteO: .3 } },
  summer: { icon: '☀️', look: { grass: [1.02, 1.02, .92], cover: -.14, light: [1.03, 1, .95], mote: [1, .96, .82], moteO: .28 } },
  autumn: { icon: '🍂', look: { grass: [1.22, 1, .6], blade: [1.3, 1.02, .52], leafMix: .95, leafA: [1.3, .72, .08], leafB: [1.02, .2, .05], split: .5, soft: .5, bare: .22, light: [1.07, .97, .85], fog: [1.1, .98, .84], sky: [1.03, .98, .92],
    fogMul: .78, cover: .06, fall: .8, fallA: [.98, .58, .14], fallB: [.78, .24, .1], fallSize: 78, fallSpeed: 1.2, fallSway: 1.9, mote: [1, .8, .5], moteO: .25 } },
  winter: { icon: '❄️', look: WINTER },
};
// festivals follow the real calendar (month*100 + day, both ends included)
export const FESTIVALS = {
  christmas: { icon: '🎄', from: 1201, to: 106, season: 'winter', look: { ...WINTER, snow: 1, cover: .02, fall: 1, fallSize: 60, fallSpeed: 1.25, light: [1.1, .94, .76] } },
};
const q = new URLSearchParams(location.search), ps = q.get('season'), pf = q.get('festival'), now = new Date(), md = (now.getMonth() + 1) * 100 + now.getDate();
const inRange = f => f.from <= f.to ? md >= f.from && md <= f.to : md >= f.from || md <= f.to;
// ?season=autumn shows that season (and no festival); ?festival=christmas or ?festival=off forces or hides the festival
export const FORCED = ORDER.includes(ps) ? ps : null;
export const FESTIVAL = FORCED || pf === 'off' || ps === 'off' ? null : FESTIVALS[pf] ? pf : FESTIVALS[ps] ? ps : Object.keys(FESTIVALS).find(k => inRange(FESTIVALS[k])) || null;
export const seasonOf = day => ORDER[Math.floor((day || 0) / DAYS) % 4];
export const season = () => FESTIVAL ? FESTIVALS[FESTIVAL].season : FORCED || (G.me ? seasonOf(G.day) : 'summer');
export const dayOf = () => (G.day || 0) % DAYS + 1;
export const info = () => FESTIVAL ? { icon: FESTIVALS[FESTIVAL].icon, key: FESTIVAL, day: 0 } : { icon: SEASONS[season()].icon, key: season(), day: dayOf() };
export const active = key => key === season() || key === FESTIVAL;

// ---------------- building kit: the same batches and materials as the village, so seasonal things take snow and light like the rest ----------------
const lathe = (pts, seg = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
const CYL8 = new THREE.CylinderGeometry(.5, .5, 1, 8), CONE8 = new THREE.ConeGeometry(.5, 1, 8), RING = new THREE.TorusGeometry(.5, .11, 7, 18), DOME = new THREE.SphereGeometry(.5, 14, 8, 0, 6.283, 0, 1.571);
const BOWL = lathe([[0, 0], [.2, 0], [.42, .12], [.5, .34], [.46, .36], [.38, .16], [0, .1]], 12), SKEP = lathe([[0, 0], [.42, 0], [.45, .12], [.42, .3], [.34, .5], [.2, .66], [0, .72]], 14);
const Wd = 0x4a3b2c, Wl = 0x6b5a48, Wp = 0x7c6a54, GREEN = 0x2f6a3a, RED = 0xc8322c, SNOW = 0xd4dae6, vy = 3.4;
const FL = [0xe0526a, 0xf0c040, 0xf2f0e6, 0x9a6ad8, 0xf08a3a, 0x5a9ae0, 0xe87aa8];
const fires = []; // glow sprites that flicker
export function kit(W, g) {
  const B = { ST: new Batch(.3), CB: new Batch(.4), WD: new Batch(.45), PL: new Batch(.28), RF: new Batch(.4), IR: new Batch(.8), CL: new Batch(.28) }, GL = [], c = new THREE.Color();
  if (!W.mat.cloth) W.mat.cloth = new THREE.MeshStandardMaterial({ map: W.mat.plaster.map, vertexColors: true, roughness: .9 }); // cloth and paint: snow does not settle on it
  const K = { ...B, W, g,
    put: (b, geo, hex, P, L) => b.add(geo, hex, P ? P.clone().multiply(L) : L),
    glow: (hex, P, L, geo = GEO.box) => { const q = geo.toNonIndexed(); q.applyMatrix4(P ? P.clone().multiply(L) : L); const n = q.attributes.position.count, a = new Float32Array(n * 3); c.set(hex); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); GL.push(q); },
    lamp: (x, y, z, size = 4.4, hex = 0xffb85a) => { const s = glowSprite(hex, size, 0); s.position.set(x, y, z); g.node.add(s); W.lamps.push(s); },
    fire: (x, y, z, size = 3) => { const s = glowSprite(0xff9a3a, size, .7); s.position.set(x, y, z); g.node.add(s); fires.push(s); },
    done: () => { for (const [b, k] of [[B.ST, 'stone'], [B.CB, 'cobble'], [B.WD, 'wood'], [B.PL, 'plaster'], [B.RF, 'thatch'], [B.IR, 'iron'], [B.CL, 'cloth']]) if (b.g.length) { const m = b.build(W.mat[k]); m.castShadow = m.receiveShadow = true; g.node.add(m); }
      if (GL.length) g.node.add(new THREE.Mesh(mergeGeometries(GL), W.glowMat)); },
  };
  return K;
}
// ---- pieces ----
export const stall = (K, x, z, ry, c1, c2, goods, trim) => { const { WD, CL: PL, put, W } = K, P = M(x, height(x, z), z, 1, 1, 1, ry);
  put(WD, GEO.box, Wl, P, M(0, .5, 0, 2.7, 1, 1.15)); put(WD, GEO.box, Wp, P, M(0, 1.03, 0, 2.9, .07, 1.35)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(WD, GEO.cyl, Wd, P, M(sx * 1.32, 1.25, sz * .62, .11, 2.5, .11));
  for (let i = 0; i < 8; i++) { put(PL, GEO.box, i % 2 ? c1 : c2, P, M(-1.4 + (i + .5) * .35, 2.62, .05, .35, .05, 1.75, 0, .2)); put(PL, GEO.tri, i % 2 ? c1 : c2, P, M(-1.4 + (i + .5) * .35, 2.44, .92, .35, .22, .02, 0, 0, Math.PI)); }
  put(WD, GEO.box, Wd, P, M(0, 2.5, -.62, 2.8, .08, .08)); put(WD, GEO.box, Wd, P, M(0, 2.5, .62, 2.8, .08, .08));
  goods.forEach((c, i) => { const bx = -1.05 + i * .7; put(WD, CYL8, 0xa8885a, P, M(bx, 1.14, .1, .55, .16, .55)); for (let k = 0; k < 6; k++) put(PL, GEO.blob, c, P, M(bx + Math.sin(k * 1.05) * .14, 1.24 + (k % 2) * .07, .1 + Math.cos(k * 1.05) * .14, .17)); });
  if (trim) { for (let i = 0; i < 9; i++) { const u = i / 8, gx = -1.36 + u * 2.72, gy = 2.3 - Math.sin(Math.PI * u) * .2; put(PL, GEO.blob, GREEN, P, M(gx, gy, .9, .3, .24, .26, i)); if (i % 2) put(PL, GEO.sph, i % 4 === 1 ? RED : 0xf0c040, P, M(gx, gy - .12, .98, .11)); }
    K.glow(0xffd9a0, P, M(0, 2.2, .3, .16, .26, .16)); const v = new THREE.Vector3(0, 2.2, .3).applyMatrix4(P); K.lamp(v.x, v.y, v.z, 4); }
  W.addBox(x, z, 1.5, .8, ry, height(x, z) + 2.7); };
export const brazier = (K, x, z) => { const { IR, WD, put, W } = K, y = height(x, z);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; put(IR, GEO.cyl, 0x2c2c32, null, M(x + Math.sin(a) * .26, y + .42, z + Math.cos(a) * .26, .05, .9, .05, a, .32)); }
  put(IR, BOWL, 0x33333a, null, M(x, y + .78, z, 1.05, 1, 1.05)); put(IR, HOOP, 0x55555c, null, M(x, y + 1.13, z, 1.04, 1.04, 1, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) put(WD, GEO.cyl, 0x3a2a20, null, M(x + Math.sin(i * 1.7) * .12, y + 1.08, z + Math.cos(i * 1.7) * .12, .1, .5, .1, i * 1.7, 1.2));
  K.glow(0xff8a2a, null, M(x, y + 1.14, z, .5, .16, .5), GEO.sph); K.glow(0xffd070, null, M(x, y + 1.24, z, .26, .3, .26), GEO.cone); K.fire(x, y + 1.5, z, 3.4); K.lamp(x, y + 1.4, z, 7, 0xff9a4a); W.addCol(x, z, .5); };
const snowman = (K, x, z, ry, hat) => { const { PL, CL, WD, IR, put, W } = K, P = M(x, height(x, z), z, 1, 1, 1, ry);
  put(PL, GEO.sph, SNOW, P, M(0, .5, 0, 1.15, 1.05, 1.15)); put(PL, GEO.sph, SNOW, P, M(0, 1.28, 0, .84, .8, .84)); put(PL, GEO.sph, SNOW, P, M(0, 1.9, 0, .58));
  put(CL, GEO.cone, 0xf08a2a, P, M(0, 1.9, .36, .1, .34, .1, 0, Math.PI / 2)); for (const s of [-1, 1]) { put(IR, GEO.sph, 0x1c1c20, P, M(s * .12, 2, .25, .06)); put(WD, GEO.cyl, Wd, P, M(s * .62, 1.42, 0, .035, .8, .035, 0, 0, s * -1.1)); }
  for (let i = 0; i < 3; i++) put(IR, GEO.sph, 0x1c1c20, P, M(0, 1.05 + i * .2, .4 - Math.abs(i - 1) * .03, .06));
  put(CL, RING, hat ? RED : 0x3f7a86, P, M(0, 1.62, 0, .66, .66, .9, 0, Math.PI / 2)); put(CL, GEO.box, hat ? RED : 0x3f7a86, P, M(.2, 1.42, .3, .14, .4, .05, 0, 0, .2));
  if (hat) { put(CL, GEO.cone, RED, P, M(.04, 2.36, -.02, .5, .5, .5, 0, 0, -.25)); put(PL, RING, SNOW, P, M(0, 2.13, 0, .5, .5, .8, 0, Math.PI / 2)); put(PL, GEO.sph, SNOW, P, M(.12, 2.62, -.02, .13)); }
  else { put(IR, CYL8, 0x26262c, P, M(0, 2.16, 0, .62, .04, .62)); put(IR, CYL8, 0x26262c, P, M(0, 2.34, 0, .38, .34, .38)); }
  W.addCol(x, z, .6); };
const drift = (K, x, z, s) => { for (let i = 0; i < 4; i++) { const a = i * 1.9 + x, px = x + Math.sin(a) * s * .55, pz = z + Math.cos(a) * s * .5, r = s * (1.1 - i * .17); K.put(K.PL, GEO.blob, SNOW, null, M(px, height(px, pz) - r * .06, pz, r * 1.7, r * (.34 + (i % 2) * .12), r * 1.4, a)); } };
const pumpkin = (K, x, z, s, hex = 0xe07a1e) => { const y = height(x, z); K.put(K.CL, GEO.sph, hex, null, M(x, y + s * .36, z, s, s * .76, s, x)); K.put(K.WD, GEO.cyl, 0x4f6a2a, null, M(x, y + s * .76, z, s * .1, s * .22, s * .1, 0, .2)); };
const bale = (K, x, z, ry, round) => { const y = height(x, z); if (round) K.put(K.RF, GEO.cyl, 0xd8bc6a, null, M(x, y + .6, z, 1.25, 1.1, 1.25, ry, 0, Math.PI / 2)); else K.put(K.RF, GEO.box, 0xd8bc6a, null, M(x, y + .35, z, 1.3, .7, .75, ry)); K.W.addCol(x, z, .7); };
const flowers = (K, x, z, r, n, seed = 0) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, d = r * Math.sqrt((i + .5) / n), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, y = height(px, pz); K.put(K.PL, GEO.blob, 0x4f8a3c, null, M(px, y + .1, pz, .3, .22, .3, i)); K.put(K.PL, GEO.blob, FL[(i * 3 + seed) % FL.length], null, M(px + .04, y + .26, pz, .17, .14, .17, i)); } };
const garland = (K, x, z, yy) => { const y = height(x, z) + yy; K.put(K.CL, RING, GREEN, null, M(x, y, z, .5, .5, 1.6, 0, Math.PI / 2)); K.put(K.CL, GEO.sph, RED, null, M(x + .2, y - .04, z + .16, .13)); K.put(K.CL, GEO.sph, RED, null, M(x - .2, y - .04, z - .16, .13)); };
const POSTS = [[7, 7], [-7, 7], [7, -7], [-7, -7], [22, 7], [-19, -4], [-3, 30], [8, -26], [30, 9]];

// ---------------- the layouts ----------------
export const LAYOUT = {
  spring(K) { // flower beds round the square and along the lanes, a maypole on the green, beehives by the herbalist
    for (const [x, z, r, n] of [[9.5, 3, 1.1, 9], [-9.2, 4.5, 1.1, 9], [3.2, 10.4, 1, 8], [-3.5, -10.2, .9, 7], [10.4, -3.4, 1, 8], [-10, -4.6, .9, 7], [16, 3.2, 1.3, 10], [-2, 17, 1.2, 9], [6, -14, 1.2, 9], [-15.5, -1, 1.2, 9], [20, 11.5, 1.4, 11], [-6.5, 21, 1.3, 10]]) flowers(K, x, z, r, n, Math.round(x * 3 + z));
    const [mx, mz] = [-3.2, 24.5], my = height(mx, mz); K.put(K.WD, GEO.cyl, 0xe8dcc0, null, M(mx, my + 3, mz, .16, 6, .16)); K.put(K.PL, RING, 0x4f8a3c, null, M(mx, my + 5.6, mz, 1.5, 1.5, 1.2, 0, Math.PI / 2)); K.put(K.PL, GEO.sph, 0xf0c040, null, M(mx, my + 6.1, mz, .3));
    for (let i = 0; i < 8; i++) { const a = i * .785, c = FL[i % FL.length]; K.put(K.PL, GEO.box, c, null, M(mx + Math.sin(a) * 1.35, my + 3.2, mz + Math.cos(a) * 1.35, .09, 5.6, .02, a, -.5)); K.put(K.PL, GEO.blob, c, null, M(mx + Math.sin(a) * .7, my + 5.62, mz + Math.cos(a) * .7, .24)); }
    K.W.addCol(mx, mz, .35); flowers(K, mx, mz, 3.2, 16, 5);
    for (const [x, z] of [[17.6, 16.4], [18.9, 17.2]]) { const y = height(x, z); K.put(K.WD, GEO.box, Wl, null, M(x, y + .3, z, .8, .6, .8)); K.put(K.RF, SKEP, 0xe0c070, null, M(x, y + .6, z, 1, 1, 1)); K.W.addCol(x, z, .5); }
  },
  summer(K) { // sunflowers along the field, a washing line, a hay cart, crates of fruit at the square
    for (let i = 0; i < 11; i++) { const x = -37 + i * 1.05, z = -25.2 - (i % 2) * .5, y = height(x, z), hh = 1.9 + (i % 3) * .25; K.put(K.WD, GEO.cyl, 0x5a8a34, null, M(x, y + hh / 2, z, .07, hh, .07)); K.put(K.PL, GEO.cyl, 0xf2c21e, null, M(x, y + hh, z + .08, .62, .06, .62, 0, 1.2)); K.put(K.PL, GEO.cyl, 0x5a3a1a, null, M(x, y + hh, z + .12, .3, .07, .3, 0, 1.2)); K.put(K.PL, GEO.blob, 0x4f8a3c, null, M(x + .15, y + hh * .5, z, .34, .1, .2, i)); }
    { const [x1, z1, x2, z2] = [-19.5, 12.6, -14.6, 15.4], y = height(x1, z1), ry = Math.atan2(-(z2 - z1), x2 - x1), L = Math.hypot(x2 - x1, z2 - z1); for (const [x, z] of [[x1, z1], [x2, z2]]) { K.put(K.WD, GEO.cyl, Wl, null, M(x, y + 1.1, z, .09, 2.2, .09)); K.W.addCol(x, z, .2); }
      K.put(K.WD, GEO.box, 0xd8d0c0, null, M((x1 + x2) / 2, y + 2.1, (z1 + z2) / 2, L, .02, .02, ry)); [0xf2f0e6, 0x8ab0d8, 0xe07a6a, 0xf2f0e6, 0xe8d080].forEach((c, i) => { const u = (i + 1) / 6; K.put(K.PL, GEO.box, c, null, M(x1 + (x2 - x1) * u, y + 1.72 - (i % 2) * .08, z1 + (z2 - z1) * u, .62, .72 - (i % 2) * .16, .03, ry)); }); }
    { const x = -26.5, z = -9.2, y = height(x, z), P = M(x, y, z, 1, 1, 1, .5); K.put(K.WD, GEO.box, Wl, P, M(0, .75, 0, 2.6, .12, 1.4)); for (const s of [-1, 1]) { K.put(K.WD, GEO.box, Wp, P, M(0, 1.05, s * .68, 2.6, .5, .06)); K.put(K.WD, GEO.cyl, Wd, P, M(.5, .5, s * .8, 1, .1, 1, 0, Math.PI / 2)); K.put(K.IR, HOOP, 0x55555c, P, M(.5, .5, s * .86, 1.02, 1.02, 1)); }
      K.put(K.WD, GEO.box, Wd, P, M(-2, .7, 0, 1.6, .08, .08)); K.put(K.RF, GEO.sph, 0xd8bc6a, P, M(0, 1.35, 0, 2.4, 1.2, 1.3)); K.W.addBox(x, z, 1.5, .9, .5, y + 2); }
    for (const [x, z, c] of [[11.4, 5.6, 0xd8442c], [12.2, 6.2, 0xe89030], [-8.6, -8.9, 0x8ab848], [-9.5, -8.4, 0xe8d060]]) { const y = height(x, z); K.put(K.WD, GEO.box, 0xa8885a, null, M(x, y + .22, z, .7, .44, .55, x)); for (let k = 0; k < 6; k++) K.put(K.PL, GEO.blob, c, null, M(x + Math.sin(k * 1.05) * .16, y + .5 + (k % 2) * .06, z + Math.cos(k * 1.05) * .13, .19)); K.W.addCol(x, z, .45); }
    flowers(K, 16, 3.2, 1.2, 9, 3); flowers(K, -2, 17, 1.1, 8, 7);
  },
  autumn(K) { // the harvest: pumpkins at every door, hay bales, heaps of leaves, a scarecrow in the field
    for (const [x, z, n] of [[-12.6, 9.6, 3], [12.4, 11.2, 3], [9.6, 18.4, 2], [-8, -17.4, 3], [13.5, -10.5, 4], [-17.2, -13.4, 3], [-10.6, 21.2, 2], [10.2, 3.4, 3], [-9.4, 5, 2]]) for (let i = 0; i < n; i++) pumpkin(K, x + Math.sin(i * 2.2) * .55, z + Math.cos(i * 2.2) * .5, .5 + (i % 3) * .14, i % 3 === 2 ? 0xe8b838 : 0xe07a1e);
    for (const [x, z, ry, r] of [[-25, -8.2, .3, 1], [-27.4, -7.4, 1.2, 1], [-26.2, -10, .8, 0], [15.6, 2.2, .4, 0], [16.2, 3.3, 1.1, 0], [-14.4, -.6, .2, 1]]) bale(K, x, z, ry, r);
    for (const [x, z, s] of [[5.5, 9.6, 1], [-6.8, 8.6, .8], [8.8, -1.6, .9], [-4.2, -8.6, .8], [18.5, 9.5, 1.1], [-16, 3, 1], [1.6, 18.6, 1.1], [6.4, -17, 1], [-22, -3.4, 1], [24, 4.6, .9]]) for (let i = 0; i < 5; i++) K.put(K.PL, GEO.blob, [0xd8802a, 0xb8461e, 0xe0a832, 0x9a5a22][i % 4], null, M(x + Math.sin(i * 2.4) * .5 * s, height(x, z) + .1 + (i % 2) * .08, z + Math.cos(i * 2.4) * .5 * s, s * (1 - i * .1), s * .3, s * (.9 - i * .08), i));
    { const x = -32, z = -18, y = height(x, z); K.put(K.WD, GEO.cyl, Wl, null, M(x, y + 1.3, z, .09, 2.6, .09)); K.put(K.WD, GEO.cyl, Wl, null, M(x, y + 1.9, z, .07, 1.9, .07, 0, 0, Math.PI / 2)); K.put(K.PL, GEO.box, 0x8a5a3a, null, M(x, y + 1.6, z, .6, .8, .3)); K.put(K.RF, GEO.sph, 0xe0c890, null, M(x, y + 2.35, z, .42)); K.put(K.RF, CONE8, 0xb08a4a, null, M(x, y + 2.7, z, .8, .4, .8));
      for (const s of [-1, 1]) K.put(K.RF, GEO.blob, 0xd8bc6a, null, M(x + s * .95, y + 1.9, z, .24, .2, .2)); K.W.addCol(x, z, .3); }
    for (const [x, z] of [[11.6, 5.8], [-9, -8.6]]) { const y = height(x, z); K.put(K.WD, BARREL, Wp, null, M(x, y, z, 1.1, .9, 1.1)); for (let k = 0; k < 7; k++) K.put(K.PL, GEO.sph, k % 2 ? 0xc8322c : 0x9ab83a, null, M(x + Math.sin(k) * .18, y + .9 + (k % 3) * .05, z + Math.cos(k) * .18, .16)); K.W.addCol(x, z, .45); }
  },
  winter(K) { // snow heaped where it was swept, firewood by the doors, a snowman on the green
    for (const [x, z, s] of [[9.8, 2.6, 1.2], [-9.6, 4.2, 1.1], [2.8, 10.6, 1], [-3.8, -10.3, 1], [10.6, -2.4, .9], [-10.3, -4.8, 1], [15.5, 5.4, 1.3], [-14, 4.2, 1.2], [6.6, -15, 1.3], [-18, -9.6, 1.4], [12.4, 17.6, 1.2], [-9.6, 19.8, 1.3], [21, -9, 1.5], [-2.2, 26, 1.4], [26, 6.4, 1.2], [-24, 2, 1.5]]) drift(K, x, z, s);
    for (const [x, z, ry] of [[-12.2, 9.4, .5], [12.6, 16.6, 2.2], [-7.2, -17, .9], [-17, -12.4, .3], [13.2, -10.6, -.4]]) { const y = height(x, z), P = M(x, y, z, 1, 1, 1, ry); for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) K.put(K.WD, GEO.cyl, [0x8a6a48, 0x7a5a3c, 0x9a7a56][(i + r) % 3], P, M(-.45 + i * .3 + r * .15, .15 + r * .27, 0, .29, .9, .29, 0, Math.PI / 2)); K.W.addBox(x, z, .7, .5, ry, y + 1); }
    snowman(K, 2.6, 17.4, .4, false);
  },
  christmas(K) { // the Christmas market: stalls in red and green, fire baskets, garlands on every lamp post, snowmen with red hats
    stall(K, 14.2, -3.6, -1.9, RED, 0xf4efe2, [0xc8322c, 0xf0c040, 0x8a5a2a, 0xf2f0e6], true); stall(K, 16.4, 1.2, -1.45, 0x2f6a3a, 0xf4efe2, [0x8a5a2a, 0xe89030, 0xc8322c, 0xe8d0a0], true); stall(K, -13.6, 1, 1.5, RED, 0x2f6a3a, [0xf2f0e6, 0xc8322c, 0x2f6a3a, 0xf0c040], true);
    brazier(K, -1.9, -11.8); brazier(K, 11.4, -.8); brazier(K, -10.4, -1.2); brazier(K, 2.4, 12.2);
    for (const [x, z] of POSTS) { garland(K, x, z, 2.35); garland(K, x, z, 1.3); }
    snowman(K, 2.6, 17.4, .4, true); snowman(K, 19.4, 10.6, -2.2, true); snowman(K, -20.6, -6.4, 1.2, true);
    for (const [x, z] of [[12.4, -1.6], [-11.8, 3], [15, 3.4]]) { const y = height(x, z); K.put(K.WD, BARREL, Wp, null, M(x, y, z, 1, .9, 1)); K.put(K.IR, POT, 0x33333a, null, M(x, y + .9, z, 1.5, 1.2, 1.5)); K.glow(0x7a2a1a, null, M(x, y + 1.3, z, .5, .04, .5), CYL8); K.W.addCol(x, z, .45); }
    // candy-striped posts with lanterns along the lane to the tree
    for (const [x, z] of [[2.6, -8.6], [8.6, -6.6], [8.9, -1.2]]) { const y = height(x, z); for (let i = 0; i < 6; i++) K.put(K.CL, GEO.cyl, i % 2 ? RED : 0xf4efe2, null, M(x, y + .2 + i * .36, z, .13, .36, .13)); K.put(K.PL, GEO.sph, 0xf0c040, null, M(x, y + 2.4, z, .22)); K.glow(0xffd9a0, null, M(x, y + 2.4, z, .26), GEO.sph); K.lamp(x, y + 2.4, z, 3.6); K.W.addCol(x, z, .2); }
  },
};
// villagers who are only around in one season or festival
export const FOLK = [
  { when: 'christmas', look: 'woman3', hat: 1, path: [[7.2, -6.6, 600, 'talk', 5.6, -4.6]] }, { when: 'christmas', look: 'man2', hat: 1, path: [[7.9, -5, 600, 'talk', 5.6, -4.6]], rate: .9 },
  { when: 'christmas', look: 'woman2', hat: 1, path: [[15.6, -2.4, 30, 'talk', 14.2, -3.6], [12.2, -.2, 14, null, 11.4, -.8], [14.6, 2.6, 20, 'talk', 16.4, 1.2]] },
  { when: 'autumn', look: 'man2', path: [[-23.6, -5.6, 16, 'work', -26, -8], [-28.6, -9, 12, 'work', -26, -8]] },
  { when: 'summer', look: 'woman3', path: [[-17, 14.8, 22, 'work', -17, 13.8], [-13.4, 11.4, 8]] },
  { when: 'spring', look: 'woman2', path: [[-1.4, 21.4, 20, 'talk', -3.2, 24.5], [-5.6, 23.2, 14, null, -3.2, 24.5]] },
];

const groups = {};
let applied = null;
export function build(W) {
  for (const k in LAYOUT) { const g = groups[k] = W.group(k), K = kit(W, g); LAYOUT[k](K); K.done(); W.endGroup(); }
  apply(true);
}
// make the world match the calendar; called often, does work only when something changed
export function apply(instant) {
  const s = season(), key = s + '/' + (FESTIVAL || ''); if (key === applied || !G.world) return false; const first = applied === null; applied = key;
  G.world.setLook(FESTIVAL ? FESTIVALS[FESTIVAL].look : SEASONS[s].look, instant || first);
  for (const k in groups) G.world.show(groups[k], active(k));
  return !first;
}
export function tick(T) { for (let i = 0; i < fires.length; i++) { const s = fires[i]; s.material.opacity = .55 + .2 * Math.sin(T * 9 + i * 2) + .12 * Math.sin(T * 23.7 + i); const k = 1 + .08 * Math.sin(T * 13 + i); s.scale.setScalar(s.userData.s0 ? s.userData.s0 * k : (s.userData.s0 = s.scale.x)); } }
