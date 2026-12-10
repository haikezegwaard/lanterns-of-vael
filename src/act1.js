// Step 1 of the story plan (STORY.md), on the island we already have:
// - the Gloom pushes back: now and then a lit Lantern starts to flicker, and someone has to stand by it until it burns steady (a co-op job);
// - lost sparks that follow you home to the Hearth (Fenna's thread, the job for the youngest);
// - what the first chapters of the villagers' threads leave behind in the world.
import * as THREE from 'three';
import { G } from './state.js';
import { LANTERNS, REGIONS, PLACES, QUESTS } from './data.js';
import { height, glowSprite, M, GEO } from './world.js';
import { kit, brazier, stall } from './seasons.js';
import * as CO from './company.js';

// ---------------- what the threads leave behind ----------------
export const CAIRN = [30.5, -104.5], FORGE = [-16.5, 105], SPARKS = [[-46, -30], [-58, 8], [40, -46], [56, -20], [-30, 52], [24, 46], [-40, -58]];
const groups = {}, sparks = [];
export function build(W) {
  const mk = (id, fn) => { const g = groups[id] = W.group(id), K = kit(W, g); fn(K); K.done(); W.endGroup(); return g; };
  // always there: the Lanternwrights' cold forge in the Hollow
  W.show(mk('base', K => { const [x, z] = FORGE, y = height(x, z); K.put(K.ST, GEO.box, 0x8a8a94, null, M(x, y + .35, z, 1.5, .7, 1.1, .4)); K.put(K.IR, GEO.box, 0x3a3a42, null, M(x, y + .86, z, 1.1, .3, .46, .4)); K.put(K.IR, GEO.cone, 0x3a3a42, null, M(x + .66, y + .88, z - .28, .3, .6, .3, .4, 0, -Math.PI / 2));
    for (let i = 0; i < 5; i++) K.put(K.ST, GEO.rock, 0x7c7c88, null, M(x - 1.6 + Math.sin(i * 1.4) * .7, y + .25, z + 1.3 + Math.cos(i * 1.4) * .6, .7 - i * .08, .5, .6, i)); K.W.addCol(x, z, .9);
    // Ilse's stall: bolts of cloth on the counter, a rail of clothes and a looking glass
    { const sx = -14.9, sz = -7.7, ry = 1.09, P = M(sx, height(sx, sz), sz, 1, 1, 1, ry); stall(K, sx, sz, ry, 0xc46a8a, 0xf4efe2, [0x8e44ad, 0x2980b9, 0xc0392b, 0xf1c40f]);
      for (const s of [-1, 1]) K.put(K.WD, GEO.cyl, 0x4a3b2c, P, M(2.3, .9, s * .7, .07, 1.8, .07)); K.put(K.WD, GEO.cyl, 0x4a3b2c, P, M(2.3, 1.78, 0, .05, 1.5, .05, 0, Math.PI / 2));
      [0xb02a26, 0x2a5a9a, 0x2f6a3a, 0xeeeae0, 0x6a2a8a].forEach((c, i) => K.put(K.CL, GEO.box, c, P, M(2.3, 1.22, -.52 + i * .26, .5, 1.02, .06)));
      K.put(K.WD, GEO.box, 0x6b5a48, P, M(-2.2, 1, .1, .7, 1.9, .08, .5)); K.put(K.IR, GEO.box, 0xcfe0ea, P, M(-2.18, 1.05, .15, .56, 1.6, .03, .5)); K.W.addBox(sx + Math.cos(ry) * 2.3, sz - Math.sin(ry) * 2.3, .35, .8, ry, height(sx, sz) + 1.9); } }), true);
  // t1: a cairn for Sir Aldric on Stormcrest, with moonpetals and a light that does not go out
  mk('t1', K => { const [x, z] = CAIRN, y = height(x, z); for (let i = 0; i < 9; i++) { const r = i < 5 ? .62 : i < 8 ? .34 : 0, a = i * 1.26, s = i < 5 ? .7 : i < 8 ? .56 : .44; K.put(K.ST, GEO.rock, [0xb8b8c4, 0xa8a8b6, 0xc6c6d0][i % 3], null, M(x + Math.sin(a) * r, y + (i < 5 ? .22 : i < 8 ? .62 : .98), z + Math.cos(a) * r, s, s * .7, s, a)); }
    for (let i = 0; i < 6; i++) K.put(K.CL, GEO.blob, 0xbfd8ff, null, M(x + Math.sin(i * 1.05) * 1.15, y + .12, z + Math.cos(i * 1.05) * 1.15, .2, .14, .2, i)); K.glow(0xffe2a0, null, M(x, y + 1.32, z, .14, .22, .14), GEO.sph); K.fire(x, y + 1.4, z, 1.6); K.lamp(x, y + 1.4, z, 5); K.W.addCol(x, z, .8); });
  // t2: the first light Bram made himself, burning in front of the smithy day and night
  mk('t2', K => { const x = -10.4, z = 10.2, y = height(x, z); K.put(K.ST, GEO.cyl, 0xbdb7ab, null, M(x, y + .12, z, .6, .24, .6)); K.put(K.IR, GEO.cyl, 0x33333a, null, M(x, y + 1.1, z, .09, 2, .09)); for (let i = 0; i < 4; i++) K.put(K.IR, GEO.box, 0x2c2c32, null, M(x + Math.sin(i * 1.571) * .16, y + 2.36, z + Math.cos(i * 1.571) * .16, .03, .5, .03));
    K.put(K.IR, GEO.cone, 0x2c2c32, null, M(x, y + 2.72, z, .5, .26, .5)); K.put(K.IR, GEO.cyl, 0x2c2c32, null, M(x, y + 2.1, z, .4, .05, .4)); K.glow(0xffc060, null, M(x, y + 2.36, z, .22, .36, .22), GEO.sph); K.fire(x, y + 2.4, z, 2.6); K.lamp(x, y + 2.4, z, 6); K.W.addCol(x, z, .3); });
  // t5: the watch fire at the east road, kept by the new watch
  mk('t5', K => { brazier(K, 27.4, 4.6); for (const [dx, dz] of [[1.1, .5], [-.4, 1.2]]) K.put(K.WD, GEO.cyl, 0x6b5a48, null, M(27.4 + dx, height(27.4, 4.6) + .25, 4.6 + dz, .5, .5, .5)); });
  // t6: Joris's field carries a crop again
  mk('t6', K => { for (let r = 0; r < 6; r++) for (let i = 0; i < 11; i++) { const x = -36 + i * .8 + (r % 2) * .3, z = -22 + r * 1.6, y = height(x, z); K.put(K.CL, GEO.blob, i % 3 ? 0x5a9a3c : 0x7ab848, null, M(x, y + .28, z, .34, .5 + ((i * 7 + r) % 3) * .1, .34, i)); } });
  // the lost sparks
  for (const [x0, z0] of SPARKS) { let x = x0, z = z0; for (let k = 0; k < 8 && height(x, z) < 1.2; k++) { x *= .92; z *= .92; } const s = glowSprite(0xffe9a0, 2.2, .9); s.position.set(x, height(x, z) + 1.1, z); s.visible = false; W.scene.add(s); sparks.push({ s, x, z, i: sparks.length }); }
}
export const sparkSpots = () => sparks;
export const carried = c => Math.max(0, (c.sp || []).length - (c.quests.f1 ? c.quests.f1.p[0] : c.done.f1 ? 99 : 0));
export function refresh() { if (!G.world || !G.me) return; for (const id of ['t1', 't2', 't5', 't6']) if (groups[id]) { const on = CO.doneBy(id).length > 0 || !!G.me.c.done[id]; if (groups[id].on !== on) G.world.show(groups[id], on); } const c = G.me.c; for (const p of sparks) p.s.visible = !!c.quests.f1 && !(c.sp || []).includes(p.i); }
export function tick(T) { for (const p of sparks) if (p.s.visible) { p.s.position.y = height(p.x, p.z) + 1.1 + Math.sin(T * 1.7 + p.i) * .3; p.s.material.opacity = .6 + .3 * Math.sin(T * 3 + p.i * 2); } }

// ---------------- the Gloom pushes back ----------------
// G.dim = { id, p } while a Lantern flickers; the host decides, everyone sees it.
export const DIM_FOE = { wood: 'thornling', marsh: 'mireling', crest: 'hollow' }, DIM_LVL = { wood: 4, marsh: 6, crest: 9 };
export const dimGloom = (x, z) => { const d = G.dim; if (!d) return 0; const L = LANTERNS[d.id], r = Math.hypot(x - L.x, z - L.z); return r > 46 ? 0 : .55 * (1 - Math.max(0, (r - 26) / 20)) * (1 - d.p * .6); };
export const dimRegion = id => (REGIONS.find(r => r.lantern === id && r.id !== 'hollow') || REGIONS.find(r => r.lantern === id)).id;
