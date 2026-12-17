// World interaction, combat, enemy AI and the multiplayer protocol.
import * as THREE from 'three';
import { G } from './state.js';
import { CLASSES, SKILLS, MARKS, FOLK, CHOICES, QUESTS, ENEMIES, SPAWNS, LANTERNS, REGIONS, NPCS, LORE, CHESTS, DEFEND, eHp, eDmg, makeItem, SLOTS, BAG, WAYPOSTS, PLACES } from './data.js';
import { height, biome, pathDist, GEO, glowSprite, BOUND } from './world.js';
import * as MD from './models.js';
import * as FX from './fx.js';
import * as SF from './spellfx.js';
import { t } from './i18n.js';
import { sfx, step, speak } from './audio.js';
import { clamp, lerp, smooth, dist, angLerp, angDiff, rand, rng, pick } from './util.js';
import { net } from './net.js';
import * as CO from './company.js';
import * as ST from './story.js';
import * as SE from './christmas.js';
import * as SN from './seasons.js';
import * as A1 from './act1.js';
import * as TW from './towns.js';
import { store, saveStore, calcStats, refreshStats, enterWorld, rankMult, skillCd, DIFF, rewardKill, credit, canUse, addMat, addItem, gainXp, isReady, objText, npcMarker, trackedQuest, questTarget } from './rpg.js';

const r2 = v => Math.round(v * 100) / 100;
export function after(s, fn) { G.timers.push({ t: G.now + s, fn }); }
function runTimers() { for (let i = G.timers.length - 1; i >= 0; i--) if (G.timers[i].t <= G.now) { const f = G.timers[i].fn; G.timers.splice(i, 1); f(); } }
function allPlayers() { const a = [G.me]; for (const o of G.others.values()) a.push(o); return a; }
const playerById = id => id === G.me.id ? G.me : G.others.get(id);
export const isLit = id => id === 'hearth' || !!(G.me && G.me.c.flags['lit_' + id]) || !!G.hostFlags[id] || CO.lit(id);
export function refreshLanterns(instant) { for (const id in LANTERNS) G.world.setLit(id, isLit(id), instant); }
export function regionAt(x, z) { for (const r of REGIONS) if (dist(x, z, r.c[0], r.c[1]) < r.r) return r.id; return 'meadow'; }
export function gloomAt(x, z) { let g = 0; for (const r of REGIONS) { if (!r.lantern || isLit(r.lantern)) continue; g = Math.max(g, 1 - smooth(r.r * .7, r.r * 1.05, dist(x, z, r.c[0], r.c[1]))); } return Math.max(g, A1.dimGloom(x, z)); }

// ================= world objects =================
export function setupObjects() {
  const W = G.world, sc = G.scene; G.npcs = {}; G.chestModels = [];
  for (const id in NPCS) {
    const n = NPCS[id], y = height(n.x, n.z), o = { id, x: n.x, z: n.z, y, h: n.look === 'board' ? 3.2 : n.look === 'child' ? 1.5 : 2.25, marker: null, mk: null };
    if (n.look !== 'board') {
      o.model = MD.makeHumanoid({ look: n.look, color: n.color, scale: n.look === 'child' ? .62 : 1 }); o.model.position.set(n.x, y, n.z); o.ry0 = o.model.rotation.y = n.ry ?? Math.atan2(-n.x, -n.z); sc.add(o.model);
      if (n.home !== undefined) o.home = { rm: W.rooms[n.home], via: n.via || [] };
      Object.assign(o, { path: n.path, pi: 0, wait: 4 + Math.random() * 6, run: n.run, sp: (n.run ? 3.4 : 1.35) * (n.look === 'child' ? .8 : 1) });
    }
    G.npcs[id] = o; o.guard = /^guard/.test(NPCS[id].look || '');
    G.inter.push(o.it = { kind: 'npc', id, x: n.x, z: n.z, r: 3.6, label: () => id === 'board' ? t('npc.board') : t('int.talk', t('npc.' + id)), on: () => { credit('talk', id); G.ui.dialog(id); } });
  }
  for (const rm of W.rooms) { // doors in and out, and the counter in a shop
    G.inter.push({ kind: 'door', x: rm.dx, z: rm.dz, r: 2, label: () => '🚪 ' + t('int.enter', t('house.' + rm.i)), on: () => enterHouse(rm) });
    G.inter.push({ kind: 'door', x: rm.x, z: rm.z + rm.d / 2 - .7, r: 1.6, label: () => '🚪 ' + t('int.leave'), on: () => leaveHouse() });
    if (rm.counter) G.inter.push({ kind: 'counter', x: rm.x + rm.counter[0], z: rm.z + rm.counter[1], r: 1.5, label: () => t('int.counter', t('npc.' + rm.keeper)), on: () => G.ui.shop(rm.keeper) });
  }
  // things in the world that depend on what the Company decided
  { const P = G.props = {}, leaf = new THREE.MeshStandardMaterial({ color: 0x8fe0a0, emissive: 0x2a8a4a, emissiveIntensity: .6, roughness: .8 }), bark = new THREE.MeshStandardMaterial({ color: 0x6a543c, roughness: .9 });
    const tree = P.sapling = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(.07, .14, 1.9, 8), bark); tr.position.y = .95; tr.castShadow = true; tree.add(tr);
    for (const [x, y, z, s] of [[0, 2.2, 0, 1.1], [.5, 1.8, .2, .7], [-.45, 1.9, -.15, .75], [.1, 2.7, -.1, .6]]) { const b = new THREE.Mesh(GEO.blob, leaf); b.position.set(x, y, z); b.scale.setScalar(s); b.castShadow = true; tree.add(b); }
    const tg = glowSprite(0x9dffb0, 4.5, .55); tg.position.y = 2.2; tree.add(tg); tree.position.set(1.6, height(1.6, 11), 11); sc.add(tree); W.addCol(1.6, 11, .3);
    const sp = P.spring = new THREE.Group(), L = LANTERNS.wood; for (let i = 0; i < 7; i++) { const s = glowSprite(0x8dffa0, 1.6, .7); s.position.set(Math.sin(i * .9) * 4.2, .7 + (i % 3) * .5, Math.cos(i * .9) * 4.2); sp.add(s); } sp.position.set(L.x, height(L.x, L.z), L.z); sc.add(sp);
    P.pebble = makePet(); P.pebble.position.set(W.rooms[3].x + 1.6, 3.4, W.rooms[3].z + .4); sc.add(P.pebble); tree.visible = sp.visible = P.pebble.visible = false; }
  // Midwinter: the fir in the wood, the tree in the square, frost stars to find
  SE.build(sc, W); SN.build(W); A1.build(W); TW.build(W);
  { const me = () => G.me, [bx, bz] = TW.BELL;
    G.inter.push({ kind: 'bell', x: bx, z: bz, r: 4.5, ok: () => canUse('bell') === 'ok', label: () => '🔔 ' + t('int.bell'), on: () => { credit('use', 'bell'); sfx('lantern'); FX.column(bx, 0, bz, 0x9fd8ff, 50); G.ui.banner(t('bell.rung'), t('bell.rung2')); } });
    for (const id in WAYPOSTS) { const P = WAYPOSTS[id]; G.inter.push({ kind: 'waypost', x: P.x, z: P.z, r: 3.2, label: () => t('int.travel'), on: () => { const c = me().c; if (!c.flags['way_' + id]) { c.flags['way_' + id] = 1; G.ui.toast('⭐ ' + t('way.found', t('lan.' + id)), 'gold'); sfx('free'); saveStore(); } G.ui.travel(id); } }); } }
  { const me = () => G.me, [cx, cz] = A1.CAIRN, [fx, fz] = A1.FORGE;
    G.inter.push({ kind: 'cairn', x: cx, z: cz, r: 3.4, ok: () => canUse('cairn') === 'ok', label: () => '🪨 ' + t('int.cairn'), on: () => { credit('use', 'cairn'); sfx('lore'); FX.column(cx, height(cx, cz), cz, 0xbfd8ff, 40); } });
    G.inter.push({ kind: 'oldforge', x: fx, z: fz, r: 3.2, ok: () => canUse('oldforge') === 'ok', label: () => '🔨 ' + t('int.oldforge'), on: () => { credit('use', 'oldforge'); sfx('forge'); FX.burst(fx, height(fx, fz) + 1.2, fz, 0xffb040, 30, 6); } });
    for (const p of A1.sparkSpots()) G.inter.push({ kind: 'spark', x: p.x, z: p.z, r: 2.6, ok: () => !!me().c.quests.f1 && !(me().c.sp || []).includes(p.i) && A1.carried(me().c) + me().c.quests.f1.p[0] < 3, label: () => '✨ ' + t('int.spark'),
      on: () => { const c = me().c; (c.sp || (c.sp = [])).push(p.i); sfx('free'); FX.burst(p.x, height(p.x, p.z) + 1.2, p.z, 0xffe9a0, 16, 4); G.ui.toast('✨ ' + t('sp.follow'), 'gold'); A1.refresh(); saveStore(); if (net.isHost) lonely(me().id, p.x, p.z); else net.send({ t: 'lon', x: p.x, z: p.z }); } });
    G.inter.push({ kind: 'sparkhome', x: 0, z: 0, r: 5.5, ok: () => !!me().c.quests.f1 && A1.carried(me().c) > 0, label: () => '✨ ' + t('int.sparkhome'), on: () => { const n = A1.carried(me().c); credit('use', 'sparkhome', n); sfx('heal'); FX.column(0, height(0, 0), 0, 0xffe9a0, 50); G.ui.toast('✨ ' + t('sp.home'), 'gold'); saveStore(); } }); }
  if (SE.WINTER) {
    const [fx, fz] = SE.FIR, [tx, tz] = SE.TREE, me = () => G.me;
    G.inter.push({ kind: 'fir', x: fx, z: fz, r: 4, ok: () => (canUse('fir') === 'ok' || canUse('stand') === 'ok') && !SE.tree() && !me().carry, label: () => '🌲 ' + t('int.fir'), on: () => { if (canUse('fir') === 'ok') credit('use', 'fir'); me().carry = true; sfx('roots'); G.ui.toast('🌲 ' + t('ws.carry'), 'gold'); SE.refresh(); if (net.isHost) ambush(me().id); else net.send({ t: 'amb' }); } });
    G.inter.push({ kind: 'stand', x: tx, z: tz, r: 5, ok: () => !!me().carry && !SE.tree(), label: () => '🌲 ' + t('int.stand'), on: () => { me().carry = false; SE.placeTree(); credit('use', 'stand'); sfx('complete'); FX.column(tx, height(tx, tz), tz, 0x9dffb0, 50); G.ui.banner(t('ws.treeup'), t('ws.treeup2')); } });
    G.inter.push({ kind: 'tree', x: tx, z: tz, r: 4.6, ok: () => SE.tree(), label: () => SE.lit() ? (me().c.flags[SE.giftKey] ? '🎄 ' + t('ws.merry') : '🎁 ' + t('int.gift')) : SE.count() >= SE.NEED ? '⭐ ' + t('int.star') : '🎄 ' + t('ws.progress', SE.count(), SE.NEED),
      on: () => { const c = me().c;
        if (SE.lit()) { if (!c.flags[SE.giftKey]) { c.flags[SE.giftKey] = 1; addItem(makeItem(pick(SLOTS), c.lvl, 2)); c.potions += 3; sfx('chest'); G.ui.toast('🎁 ' + t('ws.gift'), 'gold'); saveStore(); } else G.ui.toast('🎄 ' + t('ws.merry')); }
        else if (SE.count() >= SE.NEED) { SE.light(); credit('use', 'star'); festive(); }
        else G.ui.toast('🎄 ' + t('ws.hint'), 'gold'); } });
    for (const s of SE.starSpots()) G.inter.push({ kind: 'fstar', x: s.x, z: s.z, r: 2.4, ok: () => SE.tree() && !SE.gave(s.id) && (!s.rm || me().inside === s.rm), label: () => '❄️ ' + t('int.fstar'), on: () => { if (SE.addOrn(s.id)) { sfx('pick'); gainXp(40); FX.burst(s.x, height(s.x, s.z) + 1, s.z, 0xbfe8ff, 18, 4); G.ui.toast('❄️ ' + t('ws.found', SE.count(), SE.NEED), 'gold'); } } });
  }
  G.folk = [...FOLK, ...SN.FOLK].map(f => { const [x, z] = f.path[0], y = height(x, z), o = { x, z, y, path: f.path, pi: 0, wait: 2 + Math.random() * 5, sp: 1.3, rate: f.rate || 1, seat: f.seat, when: f.when, guard: /^guard/.test(f.look), gr: f.gr, run: !!f.run };
    if (f.run) o.sp = 3.3; o.model = MD.makeHumanoid({ look: f.look, scale: /^child/.test(f.look) ? .6 : 1 }); o.model.position.set(x, y, z); o.model.rotation.y = f.path[0][4] !== undefined ? Math.atan2(f.path[0][4] - x, f.path[0][5] - z) : 0; sc.add(o.model); return o; });
  for (const id in LANTERNS) { const L = LANTERNS[id]; G.inter.push({ kind: 'lantern', id, x: L.x, z: L.z, r: 3.4 * L.s, label: () => G.dim && G.dim.id === id ? '🕯 ' + t('int.tend', Math.round(G.dim.p * 100)) : t(isLit(id) ? 'int.travel' : 'int.lantern'), on: () => G.dim && G.dim.id === id ? G.ui.toast(t('dim.how'), 'gold') : useLantern(id) }); }
  LORE.forEach(([x, z], i) => { const m = MD.makeNode('lore'); m.position.set(x, height(x, z) - .1, z); m.rotation.y = i * 1.3; sc.add(m); W.addCol(x, z, .7); G.inter.push({ kind: 'lore', i, x, z, r: 3.2, label: () => t('int.lore'), on: () => readLore(i) }); });
  CHESTS.forEach(([x, z], i) => { const m = MD.makeNode('chest'); m.position.set(x, height(x, z), z); m.rotation.y = i * 2.1; sc.add(m); G.chestModels[i] = m; G.inter.push({ kind: 'chest', i, x, z, r: 2.8, ok: () => !G.me.c.chests.includes(i), label: () => t('int.chest'), on: () => openChest(i) }); });
  const cat = G.cat = MD.makeQuad('cat'); cat.position.set(-70, height(-70, -30), -30); sc.add(cat);
  G.inter.push({ kind: 'cat', x: -70, z: -30, r: 3.2, ok: () => canUse('cat') === 'ok', label: () => t('int.cat'), on: () => { credit('use', 'cat'); G.ui.toast('🐈 ' + t('cat.found')); sfx('meow'); FX.burst(-70, cat.position.y + .5, -30, 0xffc070, 16, 3); } });
  const R = rng(4242);
  const place = (kind, n, test) => {
    let tries = 0, c = 0;
    while (c < n && tries++ < 6000) {
      const x = (R() - .5) * 290, z = (R() - .5) * 290, h = height(x, z); if (h < .8 || pathDist(x, z) < 2.5 || !test(x, z, biome(x, z))) continue;
      const m = MD.makeNode(kind); m.position.set(x, h, z); m.rotation.y = R() * 6; sc.add(m); const nd = { kind, x, z, model: m, ready: 0 }; G.nodes.push(nd); c++;
      G.inter.push({ kind: 'node', nd, x, z, r: 2.7, ok: () => nodeAvail(nd), label: () => t('int.pick', t('mat.' + kind)), on: () => { nd.ready = G.now + 110; nd.model.visible = false; addMat(kind, 1); sfx('pick'); FX.burst(x, h + .5, z, 0xb8ff9a, 8, 2.5, .4); } });
    }
  };
  place('herb', 36, (x, z, B) => B.village < .2 && B.forest < .3 && B.marsh < .3 && B.crest < .2 && B.hollow < .1);
  place('mushroom', 28, (x, z, B) => B.forest > .55);
  place('moonpetal', 24, (x, z, B) => { const dl = dist(x, z, 62, -46); return (dl > 23 && dl < 42) || (B.village < .1 && B.forest < .2 && B.marsh < .2 && B.crest < .2 && R() < .2); });
  place('ore', 22, (x, z) => { const dh = dist(x, z, -24, 112), dc = dist(x, z, 24, -112); return (dh > 11 && dh < 19) || (dh > 37 && dh < 50) || (dc > 22 && dc < 44); });
  // target ring, guide arrow, objective beacon
  G.tRing = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: .85, depthWrite: false })); G.tRing.visible = false; sc.add(G.tRing);
  G.arrow = new THREE.Mesh(new THREE.ConeGeometry(.32, .95, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .9 })); G.arrow.scale.y = .25; G.arrow.visible = false; sc.add(G.arrow);
  G.beacon = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); G.beacon.visible = false; sc.add(G.beacon);
}
const nodeAvail = nd => G.now >= nd.ready && (nd.kind !== 'moonpetal' || G.world.night > .5);
export function updateMarkers() {
  if (!G.me) return;
  for (const id in G.npcs) {
    const o = G.npcs[id], want = npcMarker(id);
    if (!o.label && id !== 'board') { o.label = MD.makeLabel(t('npc.' + id), '#ffe9b8', 26); o.label.position.set(o.x, o.y + o.h, o.z); G.scene.add(o.label); }
    if (want === o.mk) continue; if (o.marker) G.scene.remove(o.marker); o.mk = want; o.marker = null;
    if (want) { o.marker = MD.markerSprite(want); o.marker.position.set(o.x, o.y + o.h + .6, o.z); G.scene.add(o.marker); }
  }
  G.chestModels.forEach((m, i) => { m.children[m.children.length - 1].visible = !G.me.c.chests.includes(i); });
}
export function relabel() { for (const id in G.npcs) { const o = G.npcs[id]; if (o.label) { G.scene.remove(o.label); o.label = null; } } updateMarkers(); }
function useLantern(id) {
  if (isLit(id)) { G.ui.travel(id); return; }
  const u = canUse(id);
  if (u === 'ok') { // the last step of a main quest: first the decision that belongs to it, then the light
    const light = () => { emitFx({ k: 'lit', id }); saveStore(); }, q = Object.keys(CHOICES).find(q => G.me.c.quests[q] && QUESTS[q].obj.some(o => o.t === 'use' && o.o === id));
    if (q && ST.canChoose(q)) G.ui.choice(q, light); else light();
  }
  else G.ui.toast(t(u === 'blocked' ? 'lantern.guard' : 'lantern.cold'));
}
function readLore(i) {
  const c = G.me.c;
  if (!c.lore.includes(i)) { const was = c.quests.s7 && isReady('s7'); c.lore.push(i); gainXp(30 + c.lvl * 10); sfx('lore'); if (c.quests.s7) { G.ui.toast('📜 ' + objText('s7', 0)); if (!was && isReady('s7')) G.ui.toast('✅ ' + t('qready', t('q.s7.name')), 'gold'); } G.hooks.changed(); }
  G.ui.lore(i);
}
function openChest(i) {
  const c = G.me.c; c.chests.push(i); const g = 20 + c.lvl * 8; c.gold += g; c.potions++; G.ui.toast('🪙 +' + g + '  🧪 +1'); sfx('chest'); const [x, z] = CHESTS[i]; FX.column(x, height(x, z), z, 0xffd86a, 30);
  addItem(makeItem(pick(SLOTS), c.lvl, Math.random() < .3 ? 2 : 1)); G.hooks.changed(); saveStore();
}
export function teleport(x, z) { const me = G.me; outdoors(); me.x = x; me.z = z; me.y = height(x, z); me.gy = Math.max(me.y, 0); FX.column(x, me.y, z, 0xffe08a, 30); sfx('travel'); G.cam.snap = true; }

// ================= enemies =================
const EH = { blob: 1.3, wolf: 1.5, boar: 1.45, wisp: 2.3, thorn: 2.35, bat: 2.7, hollow: 2.35, golem: 5.2, warden: 5.2 };
function mkEnemy(id, type, lvl, x, z) {
  const d = ENEMIES[type], sc = d.model === 'warden' ? 1 : (d.scale || 1);
  const e = { id, type, lvl, d, x, z, y: height(x, z), ry: Math.random() * 6.28, sx: x, sz: z, hp: eHp(type, lvl), mhp: eHp(type, lvl), dead: false, deadT: 0, target: null, threat: {}, atkCd: rand(.2, d.atk), teleCd: d.tele ? d.tele.every * .6 : 0, frozen: 0, rooted: 0, ac: 0, moving: false, wx: x, wz: z, wt: rand(0, 5), scan: Math.random() * .3, sumI: 0, pop: 0, nx: x, nz: z, nry: 0, fz: 0, combat: false, mk: 0, mkT: 0 };
  e.rad = (d.model === 'golem' ? 1.5 : d.model === 'warden' ? 1.1 : .6) * (d.model === 'warden' ? 1 : (d.scale || 1)); e.h = EH[d.model] * sc;
  e.model = MD.makeEnemyModel(d); e.model.position.set(x, e.y, z); G.scene.add(e.model);
  e.bar = MD.makeBar(); e.bar.visible = false; if (d.boss) e.bar.scale.setScalar(2); G.scene.add(e.bar);
  G.enemies.set(id, e); return e;
}
function removeEnemy(e) { G.scene.remove(e.model); G.scene.remove(e.bar); G.enemies.delete(e.id); }
export function clearEnemies() { for (const e of [...G.enemies.values()]) removeEnemy(e); }
export function buildEnemies() {
  clearEnemies(); let id = 1; const R = rng(77); G.tempId = 10000;
  for (const [type, lvl, x, z, n, r] of SPAWNS) for (let i = 0; i < n; i++) {
    let ex = x, ez = z; for (let k = 0; k < 8; k++) { const a = R() * 6.28, rr = R() * r; ex = x + Math.sin(a) * rr; ez = z + Math.cos(a) * rr; if (height(ex, ez) > .3) break; }
    mkEnemy(id++, type, lvl, ex, ez);
  }
}
const encE = e => [e.id, e.type, e.lvl, r2(e.x), r2(e.z), Math.round(e.hp), e.mhp, e.dead ? 1 : 0, e.temp ? 1 : 0];
export function spawnTemp(type, lvl, x, z, target) { const e = mkEnemy(G.tempId++, type, lvl, x, z); e.temp = true; e.target = target || null; if (target) e.threat[target] = 1; FX.burst(x, e.y + .6, z, 0x9060ff, 14, 3); return e; }
function simEnemy(e, dt) {
  const d = e.d, now = G.now;
  if (e.dead) {
    if (!e.temp && now >= e.respawnAt) { Object.assign(e, { dead: false, x: e.sx, z: e.sz, target: null, threat: {}, combat: false, sumI: 0, pop: 0 }); e.hp = e.mhp = eHp(e.type, e.lvl); net.send({ t: 'sp', l: [encE(e)] }); }
    return;
  }
  e.moving = false; e.fz = now < e.frozen ? 1 : now < e.rooted ? 2 : 0;
  let tg = e.target && playerById(e.target);
  const leash = e.temp ? 400 : 50;
  if (e.target && (!tg || tg.down || tg.alt > 2.5 || dist(e.x, e.z, e.sx, e.sz) > leash || dist(e.x, e.z, tg.x, tg.z) > (e.temp ? 400 : 46))) { delete e.threat[e.target]; e.target = null; tg = null; e.scan = 0; }
  e.scan -= dt;
  if (e.scan <= 0) {
    e.scan = .35; let best = null, bs = -1;
    for (const p of allPlayers()) {
      if (p.down || p.alt > 2.5 || (e.blind === p.id && G.now < e.blindT)) continue; const dd = dist(e.x, e.z, p.x, p.z), th = e.threat[p.id] || 0; let s = -1;
      if (th > 0 && dd < 46) s = 1000 + th; else if (dd < (e.ev ? 400 : d.aggro) && !(G.peace && G.peace[e.type])) s = 500 - dd; // wisps and bats that the Company made peace with only fight back
      if (s > bs) { bs = s; best = p; }
    }
    if (best && (!tg || bs >= 1000)) { e.target = best.id; tg = best; }
    if (tg && !e.combat) {
      e.combat = true;
      if (d.boss) { let n = 0; for (const p of allPlayers()) if (dist(e.x, e.z, p.x, p.z) < 60) n++; e.mhp = Math.round(eHp(e.type, e.lvl) * (1 + .6 * (Math.max(1, n) - 1))); e.hp = e.mhp; }
    }
  }
  if (e.fz === 1) return;
  if (tg) {
    const dx = tg.x - e.x, dz = tg.z - e.z, dd = Math.hypot(dx, dz) || .01, reach = d.range;
    e.ry = angLerp(e.ry, Math.atan2(dx, dz), Math.min(1, dt * 8));
    const stop = Math.max(reach * .8, e.rad + .95); if (dd > stop + .1 && e.fz !== 2) { const s = Math.min(d.spd * dt, dd - stop); eMove(e, e.x + dx / dd * s, e.z + dz / dd * s); e.moving = true; }
    e.atkCd -= dt;
    if (dd <= Math.max(reach, stop + .3) && e.atkCd <= 0) {
      e.atkCd = d.atk; e.ac++; const pid = tg.id, dmg = eDmg(e.type, e.lvl) * rand(.85, 1.15);
      if (d.ranged) emitFx({ k: 'proj', x: r2(e.x), y: r2(e.y + 1.3), z: r2(e.z), to: pid, c: d.ranged, d: .45 });
      after(d.ranged ? .45 : .35, () => { if (e.dead || G.now < e.frozen) return; const p = playerById(pid); if (p && !p.down && dist(e.x, e.z, p.x, p.z) < Math.max(reach, stop) * 1.5 + 1) hitPlayer(pid, dmg); });
    }
    if (d.tele) {
      e.teleCd -= dt;
      if (e.teleCd <= 0) {
        e.teleCd = d.tele.every; e.ac++; const dm = Math.round(eDmg(e.type, e.lvl) * d.tele.mult), spots = [[tg.x, tg.z]];
        if (d.tele.multi) { for (const p of allPlayers()) if (p !== tg && !p.down && dist(e.x, e.z, p.x, p.z) < 40) spots.push([p.x, p.z]); while (spots.length < d.tele.multi) { const a = rand(0, 6.28), r = rand(5, 11); spots.push([tg.x + Math.sin(a) * r, tg.z + Math.cos(a) * r]); } }
        for (const [x, z] of spots) emitFx({ k: 'tele', x: r2(x), z: r2(z), r: d.tele.r, d: 1.35, dmg: dm });
      }
    }
    if (d.summon && e.sumI < d.summon.at.length && e.hp / e.mhp < d.summon.at[e.sumI]) {
      e.sumI++; const l = []; for (let i = 0; i < d.summon.n; i++) { const a = rand(0, 6.28); l.push(spawnTemp(d.summon.type, Math.max(1, e.lvl - 1), e.x + Math.sin(a) * 4, e.z + Math.cos(a) * 4, tg.id)); }
      net.send({ t: 'sp', l: l.map(encE) }); emitFx({ k: 'ring', x: r2(e.x), z: r2(e.z), r: 6, c: 0x9060ff });
    }
  } else {
    if (e.combat) { e.threat = {}; e.hp = Math.min(e.mhp, e.hp + e.mhp * .3 * dt); if (e.hp >= e.mhp) { e.combat = false; e.sumI = 0; } }
    const home = dist(e.x, e.z, e.sx, e.sz);
    if (home > 9 || (e.combat && home > 1)) { e.wx = e.sx; e.wz = e.sz; } else if (!d.boss && !e.temp) { e.wt -= dt; if (e.wt <= 0) { e.wt = rand(3, 9); const a = rand(0, 6.28); e.wx = e.sx + Math.sin(a) * 4; e.wz = e.sz + Math.cos(a) * 4; } }
    const dx = e.wx - e.x, dz = e.wz - e.z, dd = Math.hypot(dx, dz);
    if (dd > .6) { const s = d.spd * (home > 9 ? 1.4 : .35) * dt; eMove(e, e.x + dx / dd * s, e.z + dz / dd * s, home > 30); e.ry = angLerp(e.ry, Math.atan2(dx, dz), Math.min(1, dt * 5)); e.moving = true; }
  }
  if (height(e.x, e.z) < -.6 && !e.d.ranged && e.d.model !== 'bat') { e.x = lerp(e.x, e.sx, .05); e.z = lerp(e.z, e.sz, .05); }
  e.y = height(e.x, e.z);
}
function separate() {
  const act = []; for (const e of G.enemies.values()) if (!e.dead && e.target) act.push(e);
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
    const a = act[i], b = act[j], dx = b.x - a.x, dz = b.z - a.z, dd = Math.hypot(dx, dz), min = a.rad + b.rad + .3;
    if (dd < min && dd > .001) { const p = (min - dd) * .5 / dd; if (!a.d.boss) { a.x -= dx * p; a.z -= dz * p; } if (!b.d.boss) { b.x += dx * p; b.z += dz * p; } }
  }
}
function hitPlayer(pid, dmg) { if (pid === G.me.id) hurtMe(dmg); else net.sendTo(pid, { t: 'ph', d: Math.round(dmg) }); }
export function applyDamage(e, dmg, pid, eff) {
  if (e.dead) return; e.hp -= dmg; if (pid !== 'guard') e.threat[pid] = (e.threat[pid] || 0) + dmg + 1;
  if (eff) { if (eff.c) e.mk = 0; if (eff.m) { e.mk = eff.m; e.mkT = G.now + 7; } if (eff.f) e.frozen = G.now + eff.f; if (eff.r) e.rooted = G.now + eff.r; if (eff.k && !e.d.boss) eMove(e, e.x + eff.k[0], e.z + eff.k[1]); if (eff.t) { e.threat[pid] += e.mhp; e.target = pid; } if (eff.v) { e.threat[pid] = 0; e.blind = pid; e.blindT = G.now + 3.5; if (e.target === pid) { e.target = null; e.scan = 0; } } }
  if (!e.target) e.scan = 0;
  if (e.hp <= 0) { e.respawnAt = G.now + (e.d.respawn || 42); net.send({ t: 'die', id: e.id }); onEnemyDeath(e); if (e.ev && G.ev) { G.ev.alive--; if (G.ev.alive <= 0) G.ev.next = G.now + 3.5; sendEv(); } }
}
function onEnemyDeath(e) {
  if (e.dead) return; e.dead = true; e.hp = 0; e.deadT = 1.5; e.moving = false; e.bar.visible = false;
  FX.freeLight(e.x, e.y + .6, e.z, e.d.boss ? 50 : 10); FX.burst(e.x, e.y + .8, e.z, 0x8a5aff, e.d.boss ? 40 : 10, 4, .5, .5); sfx(e.d.boss ? 'boss' : 'free');
  if (G.me.target === e.id) G.me.target = null;
  if (dist(G.me.x, G.me.z, e.x, e.z) < 50) { rewardKill(e); if (e.type === 'golem' && G.me.c.quests.m4 && ST.canChoose('m4')) after(2.4, () => { if (G.me && ST.canChoose('m4')) G.ui.choice('m4'); }); }
}
function updateEnemyViews(dt) {
  const me = G.me, host = net.isHost;
  for (const e of G.enemies.values()) {
    const m = e.model;
    if (e.dead) { e.deadT -= dt; if (e.deadT <= 0) { if (e.temp) { removeEnemy(e); continue; } m.visible = false; continue; } }
    else if (!host) { const k = Math.min(1, dt * 10); e.x = lerp(e.x, e.nx, k); e.z = lerp(e.z, e.nz, k); e.ry = angLerp(e.ry, e.nry, k); e.y = height(e.x, e.z); }
    if (dist(me.x, me.z, e.x, e.z) > (e.d.boss ? 150 : 85)) { if (m.visible) { m.visible = false; e.bar.visible = false; } continue; } // too far to see: skip drawing + animating
    m.visible = true; if (e.kx || e.kz) { const f = Math.exp(-dt * 9); e.kx *= f; e.kz *= f; if (Math.abs(e.kx) + Math.abs(e.kz) < .01) e.kx = e.kz = 0; }
    m.position.set(e.x + (e.kx || 0), e.y, e.z + (e.kz || 0)); m.rotation.y = e.ry; m.userData.anim(dt, { moving: e.moving && !e.fz, dead: e.dead });
    e.pop = Math.max(0, e.pop - dt * 5); m.scale.setScalar(m.userData.baseScale * (1 + e.pop * .12) * (e.dead ? Math.max(.05, Math.min(1, e.deadT / .3)) : 1));
    if (e.fz && Math.random() < dt * 14) FX.spark(e.x + rand(-.6, .6), e.y + rand(.2, 1.4), e.z + rand(-.6, .6), 0, 1, 0, e.fz === 1 ? 0x8fe0ff : 0x7adf6a, .4, .5);
    if (host && e.mk && G.now > e.mkT) e.mk = 0;
    if (e.mk && !e.dead && Math.random() < dt * 16) { const a = rand(0, 6.28), rr = e.rad + .5; FX.spark(e.x + Math.sin(a) * rr, e.y + .2, e.z + Math.cos(a) * rr, 0, 2.2, 0, MARKS[e.mk].c, .34, .7); }
    const show = !e.dead && (e.hp < e.mhp || me.target === e.id); e.bar.visible = show;
    if (show) { e.bar.position.set(e.x, e.y + e.h, e.z); e.bar.userData.set(e.hp / e.mhp); }
  }
  const tg = me.target && G.enemies.get(me.target);
  if (tg && !tg.dead && dist(me.x, me.z, tg.x, tg.z) < 45) { G.tRing.visible = true; G.tRing.position.set(tg.x, tg.y + .15, tg.z); G.tRing.scale.setScalar(tg.rad + .7); } else { G.tRing.visible = false; me.target = null; }
}

// ================= player =================
export function spawnPlayer(c) {
  if (G.me) { G.scene.remove(G.me.model); if (G.me.dragon) G.scene.remove(G.me.dragon); }
  const me = G.me = { c, id: c.id, st: calcStats(c), x: c.x || 0, z: c.z || 7, y: 0, ry: Math.PI, hp: 1, en: 100, cds: {}, aura: {}, secondAt: 0, combos: 0, atkCd: 0, faceT: 0, rollT: 0, rollCd: 0, potCd: 0, buffs: { shield: 0, eagle: 0, spin: 0, bark: 0, ward: 0 }, target: null, down: false, reviveT: 0, lastCombat: -99, moving: false, seq: 0, kind: '', vx: 0, vz: 0, vry: Math.PI };
  me.hp = me.st.hp; me.y = height(me.x, me.z); G.hour = c.hour || 9; G.day = c.day || 0; SN.apply(true); dress();
  me.model = MD.makeHumanoid({ look: c.cls, color: c.color, ...lookOf(c) }); G.scene.add(me.model); me.lk = lookSig(c); G.world.gcx = null;
  enterWorld(c); applyWorld();
  G.cam.yaw = 0; G.cam.snap = true;
}
// ---- what a move looks like besides the body motion ----
// A move travels to the other players as text - clip[#colour as hex][@seconds] - and everybody draws it with swing(): the bright wake of a
// blade or a boot, a light that gathers in the hand for a spell. Returns the seconds until the blow lands / the spell leaves the hand.
const WAKE = { melee: 1, slash: 1, swipe: 1, backhand: 1, chop: 1, round: 1, kick: 1, stab: 1, dual: 1, dual2: 1, leap: 1 }, STEEL = { warrior: 0xffe6b0, rogue: 0xd4e2ff };
const HANDS = { cast: ['RightHand'], shoot: ['LeftHand'], bolt: ['RightHand', 'LeftHand'], cast2: ['RightHand', 'LeftHand'], area: ['RightHand', 'LeftHand'], summon: ['RightHand', 'LeftHand'], heal: ['RightHand'], cry: [] };
function swing(model, spec, cls) {
  const [a, ds] = String(spec || 'melee').split('@'), [kind, cs] = a.split('#'), dur = +ds || .35, u = model.userData, d = (u.attack && u.attack(kind, dur)) || .16, col = cs ? parseInt(cs, 16) : null;
  if (kind === 'spin') { for (let i = 0; i < Math.round(dur / .42); i++) after(.08 + i * .42, () => { if (model.parent) SF.swoosh(model, 'round', col ?? STEEL.warrior, .3); }); }
  else if (WAKE[kind]) after(Math.max(0, d - .1), () => { if (model.parent) SF.swoosh(model, kind, col ?? STEEL[cls] ?? 0xffe6b0, kind === 'round' ? .3 : .24); });
  else if (HANDS[kind] && col != null) { for (const h of HANDS[kind]) SF.charge(model, col, d, h, kind === 'cast' ? .8 : 1); if (kind === 'cry') SF.shout(model, col); }
  return d;
}
function anim(kind, dur, col) { const me = G.me; me.seq++; me.kind = kind + (col != null ? '#' + col.toString(16) : '') + '@' + dur; return swing(me.model, me.kind, me.c.cls); }
// run fn after a wind-up, unless the hero went down (or left the world) in the meantime
const wind = (d, fn) => { const me = G.me; after(d, () => { if (G.me === me && !me.down) fn(); }); };
// the basic attack is a chain of three moves; the third is the finisher
const CHAIN = { warrior: ['melee', 'backhand', 'chop'], rogue: ['dual', 'dual2', 'round'], ranger: ['shoot', 'shoot', 'shoot'], mage: ['cast', 'cast', 'bolt'], druid: ['cast', 'cast', 'bolt'] };
function pickTarget(range) {
  const me = G.me; let best = null, bs = 1e9;
  for (const e of G.enemies.values()) {
    if (e.dead) continue; const dd = dist(me.x, me.z, e.x, e.z) - e.rad; if (dd > range) continue;
    let s = dd + Math.abs(angDiff(me.ry, Math.atan2(e.x - me.x, e.z - me.z))) * 3; if (e.id === me.target) s -= 6; if (s < bs) { bs = s; best = e; }
  }
  return best;
}
function face(e) { const me = G.me; me.target = e.id; me.ry = Math.atan2(e.x - me.x, e.z - me.z); me.faceT = G.now + .35; }
function inRange(x, z, r, fn) { for (const e of G.enemies.values()) if (!e.dead && dist(x, z, e.x, e.z) - e.rad < r) fn(e); }
function aimPos(range) { const me = G.me, e = pickTarget(range); if (e) { face(e); return [e.x, e.z]; } return [me.x + Math.sin(me.ry) * 8, me.z + Math.cos(me.ry) * 8]; }
export function attack() {
  if (G.me.swim || G.me.alt > 0) return; // no fighting while you swim or fly
  const me = G.me, cls = me.c.cls, C = CLASSES[cls]; if (me.down || me.atkCd > 0 || me.rollT > 0 || G.now < me.buffs.spin) return;
  const eagle = G.now < me.buffs.eagle; me.atkCd = C.atkCd * (eagle ? .55 : 1);
  const tg = pickTarget(C.range + (C.melee ? 2 : 4)); if (tg) { face(tg); me.lastCombat = G.now; }
  // each blow is the next step of the chain; a pause starts it again. The finisher hits a third harder.
  const st = G.now - (me.chainAt ?? -9) < 1.25 ? ((me.chain ?? -1) + 1) % 3 : 0, fin = st === 2; me.chain = st; me.chainAt = G.now;
  if (C.melee) {
    const d = anim(CHAIN[cls][st], .42); sfx('swing'); me.swing = true;
    if (tg) { const dd = dist(me.x, me.z, tg.x, tg.z) - tg.rad; if (dd > 1.5) { me.vx += Math.sin(me.ry) * Math.min(9, dd * 5); me.vz += Math.cos(me.ry) * Math.min(9, dd * 5); } } // small lunge toward the target
    const round = fin && cls === 'rogue'; // the rogue's finisher is a full turn: it cuts everything around her
    wind(d, () => { if (fin) G.shake = Math.max(G.shake || 0, .1); inRange(me.x, me.z, C.range + (fin ? .4 : 0), e => { if (round || Math.abs(angDiff(me.ry, Math.atan2(e.x - me.x, e.z - me.z))) < 1.15) hitEnemy(e, C.basic * (fin ? 1.35 : 1)); }); });
  } else {
    const bow = cls === 'ranger';
    // an archer with an enemy right on top of her kicks it away instead of shooting point-blank
    if (bow && tg && !tg.d.boss && dist(me.x, me.z, tg.x, tg.z) - tg.rad < 2.1) {
      const d = anim('kick', .4); sfx('swing'); me.swing = true; me.chain = -1;
      wind(d, () => { if (tg.dead) return; const dd = dist(me.x, me.z, tg.x, tg.z) || 1; if (dd - tg.rad > 3.2) return; hitEnemy(tg, C.basic * .8, { k: [r2((tg.x - me.x) / dd * 3.4), r2((tg.z - me.z) / dd * 3.4)], r: .5 }); });
      return;
    }
    const d = anim(CHAIN[cls][st], .3, bow ? null : C.proj), o = { mult: C.basic * (fin ? 1.35 : 1), c: C.proj, te: tg, s: bow ? 44 : 25, arrow: bow, leaf: cls === 'druid', size: fin ? 1.5 : 1 };
    loose(bow, o, d); if (me.st.multi && Math.random() < me.st.multi) after(.12, () => loose(bow, o, d));
  }
}
// the arrow leaves the string / the bolt leaves the hand a moment after the animation starts
function loose(bow, o, d) { const me = G.me; after(d ?? (bow ? .17 : .15), () => { if (me.down || G.me !== me) return; sfx(bow ? 'bow' : o.snd || 'zap'); shoot(o); }); }
const ARROW = (() => { const g = new THREE.Group(), wood = new THREE.MeshBasicMaterial({ color: 0x8a6a48 }), tip = new THREE.MeshBasicMaterial({ color: 0xd8dde4 }), fl = new THREE.MeshBasicMaterial({ color: 0xf2efe6, side: THREE.DoubleSide });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 5).rotateX(Math.PI / 2), wood), hd = new THREE.Mesh(new THREE.ConeGeometry(.045, .16, 6).rotateX(Math.PI / 2), tip); hd.position.z = .56;
  g.add(sh, hd); for (const r of [0, Math.PI / 2]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.11, .22).rotateY(Math.PI / 2), fl); f.position.z = -.4; f.rotation.z = r; g.add(f); } return g; })();
// what a projectile looks like: a real arrow, or a ball of magic with a glow
function projMesh(c, size = 1, arrow) {
  if (arrow) { const m = ARROW.clone(); m.scale.setScalar(1.15 * (size > 1 ? 1.25 : 1)); if (size > 1) m.add(glowSprite(c, 1.6, .55)); m.userData.arrow = 1; return m; }
  const m = new THREE.Mesh(GEO.sph, new THREE.MeshBasicMaterial({ color: c })); m.scale.setScalar(.3 * size); m.add(glowSprite(c, 6, .85)); return m;
}
// player projectile. o: mult, c(olor), te (target enemy), s(peed), pierce, size, arrow, leaf, onEnd(x,z)
function shoot(o) {
  const me = G.me, m = projMesh(o.c, o.size, o.arrow), f = o.arrow ? .6 : .85, side = o.arrow ? 0 : -.22;
  const p = { x: me.x + Math.sin(me.ry) * f + Math.cos(me.ry) * side, y: me.y + (o.arrow ? 1.42 : 1.3), z: me.z + Math.cos(me.ry) * f - Math.sin(me.ry) * side, dx: Math.sin(me.ry), dz: Math.cos(me.ry), s: o.s, life: (o.range || 26) / o.s, m, hit: new Set(), ...o, te: o.te ? o.te.id : null };
  if (!o.arrow) FX.burst(p.x, p.y, p.z, o.c, 9, 2.2, .45, .28, 0); // flash at the casting hand
  m.position.set(p.x, p.y, p.z); G.scene.add(m); G.projs.push(p);
  net.send({ t: 'fx', m: { k: 'pp', x: r2(p.x), y: r2(p.y), z: r2(p.z), dx: r2(p.dx), dz: r2(p.dz), s: o.s, c: o.c, te: p.te, l: r2(p.life), z2: o.size || 1, a: o.arrow ? 1 : 0 } });
}
function updateProjs(dt) {
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i]; let ty = p.y, gone = false;
    if (p.te != null) { const e = G.enemies.get(p.te); if (e && !e.dead) { const dx = e.x - p.x, dz = e.z - p.z, dd = Math.hypot(dx, dz) || 1; p.dx = dx / dd; p.dz = dz / dd; ty = e.y + Math.min(1.2, e.h * .5); } }
    else if (p.tp) { const o = playerById(p.tp); if (o) { const dx = o.x - p.x, dz = o.z - p.z, dd = Math.hypot(dx, dz) || 1; p.dx = dx / dd; p.dz = dz / dd; ty = o.y + 1.2; if (dd < .9) gone = true; } }
    p.x += p.dx * p.s * dt; p.z += p.dz * p.s * dt; p.y = lerp(p.y, Math.max(ty, height(p.x, p.z) + .5), Math.min(1, dt * 8)); p.life -= dt;
    p.m.position.set(p.x, p.y, p.z);
    if (p.m.userData.arrow) { p.m.rotation.y = Math.atan2(p.dx, p.dz); if (Math.random() < .35) FX.spark(p.x, p.y, p.z, 0, .1, 0, 0xcfc8b8, .16, .16); }
    else { p.m.rotation.y += dt * 9; for (let k = 0; k < 2; k++) FX.spark(p.x + rand(-.12, .12), p.y + rand(-.12, .12), p.z + rand(-.12, .12), rand(-.6, .6) - p.dx * 2, rand(-.2, .8), rand(-.6, .6) - p.dz * 2, p.c, .42, .38); }
    if (!p.vis) for (const e of G.enemies.values()) {
      if (e.dead || p.hit.has(e.id) || dist(p.x, p.z, e.x, e.z) > e.rad + .7) continue;
      p.hit.add(e.id); if (p.mult) (p.sk ? sHit : hitEnemy)(e, p.mult); if (!p.pierce) { gone = true; break; }
    }
    if (gone || p.life <= 0) { if (p.onEnd) p.onEnd(p.x, p.z); else if (p.m.userData.arrow) FX.burst(p.x, p.y, p.z, 0xd8d0c0, 4, 1.6, .22, .2); else FX.burst(p.x, p.y, p.z, p.c, 10, 3, .42, .35); G.scene.remove(p.m); if (p.m.material) p.m.material.dispose(); G.projs.splice(i, 1); }
  }
}
// a skill hit: leaves this hero's class mark on the enemy (the primer for a friend's combo)
function sHit(e, mult, eff) { hitEnemy(e, mult, { ...(eff || {}), m: CLASSES[G.me.c.cls].mark }); }
// an enemy's step: around trees, rocks, walls and props like everyone else, and not into deep water (so a swimmer gets away).
// Flyers and bosses only mind buildings; an enemy far from home may cut through, so it can never get stuck for good.
function eMove(e, nx, nz, free) {
  const W = G.world; if (free || e.d.fly || e.d.boss) { W.pushBoxes(nx, nz, .5); e.x = W.ox; e.z = W.oz; return; }
  const [x, z] = W.resolve(nx, nz, Math.min(.6, e.rad || .5)); if (height(x, z) < -.75 && height(e.x, e.z) >= -.75) return; e.x = x; e.z = z;
}
// ---- the watch: guards go for any enemy that comes near their post (every client moves them; only the host's blows count) ----
function guardDuty(o, dt) {
  if (o.in || o.gone) return false; const post = o.post || (o.post = [o.path[0][0], o.path[0][1]]), m = o.model;
  let best = null, bd = 26; for (const e of G.enemies.values()) { if (e.dead || e.hp <= 0 || dist(e.x, e.z, post[0], post[1]) > (o.gr || 34)) continue; const d = dist(e.x, e.z, o.x, o.z); if (d < bd) { bd = d; best = e; } }
  if (!best) { if (o.fight) { o.fight = false; o.pi = 0; } return false; }
  if (dist(G.me.x, G.me.z, o.x, o.z) > 90) return true; if (!o.fight) { o.fight = true; o.gcd = .4; o.route = null; }
  const dx = best.x - o.x, dz = best.z - o.z, dd = Math.hypot(dx, dz) || .01, reach = (best.rad || .5) + 1.5; let moving = false, act = null; o.gcd -= dt;
  if (dd > reach) { const s = Math.min(dd - reach + .1, 5 * dt); [o.x, o.z] = G.world.resolve(o.x + dx / dd * s, o.z + dz / dd * s, .4); moving = true; }
  else if (o.gcd <= 0) { o.gcd = 1.25; o.swingT = G.now + .55; sfx3(o.x, o.z, 'swing'); if (net.isHost) { const dmg = Math.round((14 + best.lvl * 9) * rand(.85, 1.15)); applyDamage(best, dmg, 'guard', null); FX.burst(best.x, best.y + best.h * .5, best.z, 0xffe0a0, 5, 3, .35, .3); } }
  if (G.now < o.swingT) act = 'slash';
  o.y = height(o.x, o.z); m.visible = true; m.rotation.y = angLerp(m.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 9)); m.position.set(o.x, o.y, o.z); m.userData.anim(dt, { moving, ...(act ? { act, actUpper: moving } : {}) });
  if (o.it) { o.it.x = o.x; o.it.z = o.z; } if (o.label) { o.label.position.x = o.x; o.label.position.z = o.z; } if (o.marker) { o.marker.position.x = o.x; o.marker.position.z = o.z; }
  return true;
}
const sfx3 = (x, z, n) => { if (dist(G.me.x, G.me.z, x, z) < 22) sfx(n); };
export function hitEnemy(e, mult, eff) {
  const me = G.me, st = me.st, eagle = G.now < me.buffs.eagle; let dmg = 0;
  if (mult > 0) {
    dmg = st.pow * mult * rand(.9, 1.1) * DIFF[me.c.diff].dealt * (eagle ? 1.25 : 1); let crit = Math.random() * 100 < st.crit + (eagle ? 15 : 0) + 8 * (me.aura.ranger || 0); if (me.nextCrit) { crit = true; me.nextCrit = false; }
    // combo: the enemy carries the mark of a different class
    const mk = net.isHost ? (G.now < e.mkT ? e.mk : 0) : e.mk;
    if (mk && mk !== CLASSES[me.c.cls].mark) {
      dmg *= 1.35 + st.combo + (mk === 'w' ? .15 : 0); if (mk === 'r') crit = true; if (mk === 'd') healMe(st.hp * .08); if (mk === 'g') me.en = Math.min(st.en, me.en + 18); eff = { ...(eff || {}), c: 1 }; if (mk === 'm') eff.f = Math.max(eff.f || 0, 1.2);
      e.mk = 0; me.combos++; G.ui.num(e.x, e.y + e.h + .5, e.z, t('combo.' + mk), 'combo'); FX.ring(e.x, e.z, 2.6, MARKS[mk].c, .35); FX.burst(e.x, e.y + e.h * .6, e.z, MARKS[mk].c, 16, 6, .5, .5); sfx('combo');
      if (!me.c.flags.comboTip) { me.c.flags.comboTip = 1; G.ui.toast(t('combo.tip'), 'gold'); }
    }
    if (crit) dmg *= st.critd; dmg = Math.max(1, Math.round(dmg));
    G.ui.num(e.x, e.y + e.h * .8, e.z, dmg, crit ? 'crit' : 'dmg'); e.pop = 1; if (e.model.userData.flinch) e.model.userData.flinch(); FX.burst(e.x, e.y + e.h * .45, e.z, 0xffe0a0, 5, 3, .35, .3); sfx('hit');
    if (!e.d.boss) { const d = dist(me.x, me.z, e.x, e.z) || 1, kb = crit ? .6 : .35; e.kx = (e.x - me.x) / d * kb; e.kz = (e.z - me.z) / d * kb; }
    if (me.swing) { me.swing = false; G.hitstop = crit ? .09 : .055; if (crit) G.shake = Math.max(G.shake || 0, .18); }
    if (st.leech && me.hp < st.hp) me.hp = Math.min(st.hp, me.hp + dmg * st.leech);
    if (eff && eff.m && !net.isHost) { e.mk = eff.m; }
  }
  me.lastCombat = G.now;
  if (net.isHost) applyDamage(e, dmg, me.id, eff); else { net.send({ t: 'hit', id: e.id, d: dmg, e: eff }); e.hp = Math.max(1, e.hp - dmg); }
}
const SK = {
  cleave(me, rm) { const R = CLASSES.warrior.range + 1.6, d = anim('leap', .56); sfx('swing'); me.swing = true; wind(d, () => { sfx('boom'); G.shake = Math.max(G.shake || 0, .22); emitFx({ k: 'slam', x: r2(me.x), z: r2(me.z), r: R, c: 0xffe0a0 }); inRange(me.x, me.z, R, e => { if (Math.abs(angDiff(me.ry, Math.atan2(e.x - me.x, e.z - me.z))) < 1.9) sHit(e, 1.9 * rm); }); }); },
  shield(me, rm) { anim('cry', .6, 0x7ab8ff); me.buffs.shield = G.now + 3 + rm; sfx('shield'); emitFx({ k: 'ring', x: r2(me.x), z: r2(me.z), r: 11, c: 0x7ab8ff }); emitFx({ k: 'dome', id: me.id, d: r2(3 + rm), c: 0x7ab8ff }); inRange(me.x, me.z, 11, e => sHit(e, 0, { t: 1 })); },
  whirl(me, rm) { me.buffs.spin = G.now + 1.7; anim('spin', 1.7); for (let i = 0; i < 4; i++) after(.15 + i * .4, () => { if (me.down) return; sfx('swing'); emitFx({ k: 'ring', x: r2(me.x), z: r2(me.z), r: 4.6, c: 0xffe0a0 }); inRange(me.x, me.z, 4.6, e => sHit(e, .95 * rm)); }); },
  // rogue: slip behind the nearest enemy in front of you and strike; it hurts most when the enemy is busy with someone else
  stab(me, rm) {
    let best = null, bd = 9.5; inRange(me.x, me.z, 9.5, e => { const d = dist(me.x, me.z, e.x, e.z); if (d < bd && Math.abs(angDiff(me.ry, Math.atan2(e.x - me.x, e.z - me.z))) < 1.7) { bd = d; best = e; } });
    const d = anim('stab', .35); sfx('swing'); me.swing = true;
    if (!best) { wind(d, () => inRange(me.x, me.z, CLASSES.rogue.range + 1, e => { if (Math.abs(angDiff(me.ry, Math.atan2(e.x - me.x, e.z - me.z))) < 1.5) sHit(e, 1.6 * rm); })); return; }
    const a = Math.atan2(best.x - me.x, best.z - me.z), ox = me.x, oz = me.z, [bx, bz] = G.world.resolve(best.x + Math.sin(a) * (best.rad + 1.15), best.z + Math.cos(a) * (best.rad + 1.15), .45), hh = height(bx, bz), rm_ = me.inside;
    if (hh > -.9 && !G.world.inBox(bx, hh + 1, bz, .3) && (!rm_ || (Math.abs(bx - rm_.x) < rm_.w / 2 - .5 && Math.abs(bz - rm_.z) < rm_.d / 2 - .5))) { emitFx({ k: 'blink', x: r2(ox), z: r2(oz), x2: r2(bx), z2: r2(bz) }); me.x = bx; me.z = bz; me.y = hh; me.vx = me.vz = 0; me.ry = me.vry = a + Math.PI; me.faceT = G.now + .5; }
    wind(d, () => { if (!best.dead) sHit(best, (best.target && best.target !== me.id ? 3 : 2.2) * rm); });
  },
  fan(me, rm) { const d = anim('round', .4); sfx('swing'); wind(d, () => { emitFx({ k: 'fan', x: r2(me.x), z: r2(me.z), r: 6.5, c: 0xd0d6e6 }); sfx('ice'); inRange(me.x, me.z, 6.5, e => sHit(e, 1.25 * rm, { r: .9 })); }); },
  smoke(me, rm) { const d = anim('area', .4); me.buffs.haste = G.now + 4 + rm; me.nextCrit = true; wind(d, () => { sfx('roll'); emitFx({ k: 'smoke', x: r2(me.x), z: r2(me.z), r: 7 }); inRange(me.x, me.z, 7, e => sHit(e, 0, { v: 1, r: 2.5 })); }); },
  power(me, rm) { const d = anim('shoot', .62, 0xffd060); loose(true, { sk: 1, mult: 2.6 * rm, c: 0xffd060, s: 52, pierce: true, size: 1.8, range: 30, arrow: true }, d); },
  volley(me, rm) { const [x, z] = aimPos(20); anim('shoot', .4); emitFx({ k: 'zone', x: r2(x), z: r2(z), r: 5.5, d: 1.5, c: 0xffe9a8 }); for (let i = 0; i < 3; i++) after(.3 + i * .4, () => { sfx('bow'); emitFx({ k: 'rain', x: r2(x), z: r2(z), r: 5.5, c: 0xffe9a8 }); inRange(x, z, 5.5, e => sHit(e, .95 * rm)); }); },
  eagle(me, rm) { anim('cry', .6, 0xffd060); me.buffs.eagle = G.now + 6 + rm * 2; sfx('buff'); emitFx({ k: 'col', x: r2(me.x), z: r2(me.z), c: 0xffd060 }); emitFx({ k: 'aura', id: me.id, c: 0xffd060 }); },
  fireball(me, rm) { const tg = pickTarget(22); if (tg) face(tg); const d = anim('cast', .7, 0xff7a2a); loose(false, { snd: 'fire', mult: 0, c: 0xff7a2a, s: 25, size: 2, te: tg, onEnd: (x, z) => { sfx('boom'); emitFx({ k: 'fire', x: r2(x), z: r2(z), r: 4.5 }); inRange(x, z, 4.5, e => sHit(e, 2.2 * rm)); } }, d); },
  nova(me, rm) { const d = anim('area', .55, 0x8fe0ff); wind(d, () => { sfx('ice'); emitFx({ k: 'nova', x: r2(me.x), z: r2(me.z), r: 7.5 }); inRange(me.x, me.z, 7.5, e => sHit(e, 1.3 * rm, { f: 3 + me.st.frz })); if (me.st.ward) me.buffs.ward = G.now + 4; }); },
  meteor(me, rm) { const [x, z] = aimPos(20); anim('summon', .8, 0xff7a2a); sfx('fire'); emitFx({ k: 'meteor', x: r2(x), z: r2(z), r: 6.5 }); after(1.1, () => { sfx('boom'); G.shake = .5; inRange(x, z, 6.5, e => sHit(e, 4.2 * rm)); }); },
  mend(me, rm) { const d = anim('heal', .6, 0x7dff8a); wind(d, () => emitFx({ k: 'heal', x: r2(me.x), z: r2(me.z), r: 12, a: Math.round(me.st.pow * 3.2 * rm * (1 + me.st.heal)), rv: me.st.revive ? 1 : 0 })); },
  roots(me, rm) { const [x, z] = aimPos(18), d = anim('area', .5, 0x6adf5a); wind(d, () => { sfx('roots'); emitFx({ k: 'roots', x: r2(x), z: r2(z), r: 5, d: 3.5 }); inRange(x, z, 5, e => sHit(e, 1.5 * rm, { r: 3.5 + me.st.rootd })); }); },
  bloom(me, rm) { const x = me.x, z = me.z; anim('summon', .7, 0xff9ad0); emitFx({ k: 'zone', x: r2(x), z: r2(z), r: 6, d: 8, c: 0xff9ad0 }); for (let i = 0; i < 8; i++) after(.4 + i, () => { emitFx({ k: 'heal', x: r2(x), z: r2(z), r: 6, a: Math.round(me.st.pow * 1.1 * rm * (1 + me.st.heal)), q: 1 }); inRange(x, z, 6, e => sHit(e, .7 * rm)); }); },
  // mage: step through the air up to 10 m, leaving a burst of frost where you stood
  blink(me, rm) {
    const ox = me.x, oz = me.z, I = G.input, len = Math.hypot(I.x, I.y), yaw = G.cam.yaw; let dx = Math.sin(me.ry), dz = Math.cos(me.ry);
    if (len > .15) { dx = (Math.cos(yaw) * I.x - Math.sin(yaw) * I.y) / len; dz = (-Math.sin(yaw) * I.x - Math.cos(yaw) * I.y) / len; me.ry = Math.atan2(dx, dz); }
    anim('cast', .3, 0x8fd0ff); sfx('travel'); let bx = ox, bz = oz;
    for (let d = 1; d <= 10; d += .5) { const [nx, nz] = G.world.resolve(ox + dx * d, oz + dz * d, .45), hh = height(nx, nz); if (hh < -.9 || (!me.inside && offMap(nx, nz)) || G.world.inBox(nx, hh + 1, nz, .3) || (me.inside && (Math.abs(nx - me.inside.x) > me.inside.w / 2 - .5 || Math.abs(nz - me.inside.z) > me.inside.d / 2 - .5))) break; bx = nx; bz = nz; }
    emitFx({ k: 'blink', x: r2(ox), z: r2(oz), x2: r2(bx), z2: r2(bz) }); me.x = bx; me.z = bz; me.y = height(bx, bz); me.vx = me.vz = 0; me.rollT = .12; me.rdx = 0; me.rdz = 0; G.cam.snap = true;
    inRange(ox, oz, 4.5, e => sHit(e, .9 * rm, { f: 1.5 }));
  },
  // druid: bark grows over every friend nearby; they take a third less damage for a while
  bark(me, rm) { anim('cry', .6, 0x8ac06a); sfx('roots'); emitFx({ k: 'bark', x: r2(me.x), z: r2(me.z), r: 14, d: r2(8 + 4 * (rm - 1)) }); },
};
export function useSkill(i) {
  if (G.me.swim || G.me.alt > 0) return;
  const me = G.me, c = me.c, k = CLASSES[c.cls].skills[i], S = SKILLS[k]; if (me.down || !S) return;
  if (c.lvl < S.lvl) { G.ui.toast(t('locked', S.lvl)); return; }
  if ((me.cds[k] || 0) > G.now) return;
  if (me.en < S.cost) { G.ui.toast(t('noenergy')); sfx('deny'); return; }
  if (me.st.echo && Math.random() < me.st.echo) { G.ui.num(me.x, me.y + 2.4, me.z, t('echo'), 'combo'); sfx('buff'); } else { me.en -= S.cost; me.cds[k] = G.now + skillCd(k); }
  me.lastCombat = G.now;
  if (!['mend', 'shield', 'bloom', 'eagle', 'whirl', 'nova', 'blink', 'bark'].includes(k)) { const tg = pickTarget(CLASSES[c.cls].range + 8); if (tg) face(tg); }
  SK[k](me, rankMult(c, k));
}
export function usePotion() { const me = G.me, c = me.c; if (me.down || c.potions < 1 || me.potCd > G.now || me.hp >= me.st.hp) return; c.potions--; me.potCd = G.now + 6; healMe(Math.round(me.st.hp * .45 * (c.origin === 'farm' ? 1.25 : 1))); sfx('potion'); G.hooks.changed(); }
export function roll() {
  if (G.me.swim || G.me.alt > 0) return;
  const me = G.me, I = G.input; if (me.down || me.rollCd > G.now) return; me.rollT = .38; me.rollCd = G.now + 1.4; sfx('roll');
  const len = Math.hypot(I.x, I.y), yaw = G.cam.yaw;
  if (len > .15) { me.rdx = (Math.cos(yaw) * I.x - Math.sin(yaw) * I.y) / len; me.rdz = (-Math.sin(yaw) * I.x - Math.cos(yaw) * I.y) / len; me.ry = Math.atan2(me.rdx, me.rdz); } else { me.rdx = Math.sin(me.ry); me.rdz = Math.cos(me.ry); }
}
export function hurtMe(dmg) {
  const me = G.me; if (me.down || me.rollT > 0 || me.alt > 2.5) return;
  dmg = Math.max(1, Math.round(dmg * (1 - me.st.red) * DIFF[me.c.diff].taken * (G.now < me.buffs.shield ? .3 : 1) * (G.now < me.buffs.bark ? .67 : 1) * (G.now < me.buffs.ward ? .5 : 1) * (1 - .1 * Math.min(2, me.aura.warrior || 0)) * (me.wolf ? .65 : 1)));
  me.hp -= dmg; me.lastCombat = G.now; G.ui.num(me.x, me.y + 2, me.z, dmg, 'hurt'); G.ui.flash(); sfx('hurt'); if (me.model.userData.flinch) me.model.userData.flinch();
  if (me.st.second && me.hp > 0 && me.hp < me.st.hp * .3 && G.now > me.secondAt) { me.secondAt = G.now + 60; healMe(Math.round(me.st.hp * .35)); FX.column(me.x, me.y, me.z, 0xffd27a, 24); sfx('revive'); G.ui.toast(t('tl.w_second'), 'gold'); }
  if (me.hp <= 0) { me.hp = 0; me.down = true; me.reviveT = 0; me.downAt = G.now; sfx('down'); G.ui.down(true); }
}
export function healMe(a) { const me = G.me; if (me.down || a <= 0) return; const b = me.hp; me.hp = Math.min(me.st.hp, me.hp + a); if (me.hp - b >= 1) G.ui.num(me.x, me.y + 2, me.z, '+' + Math.round(me.hp - b), 'heal'); }
export function revive(frac) { const me = G.me; me.down = false; me.hp = Math.round(me.st.hp * frac); me.lastCombat = G.now; G.ui.down(false); FX.column(me.x, me.y, me.z, 0x9dff8a, 30); sfx('revive'); }
export function respawn() {
  const me = G.me; let best = 'hearth', bd = 1e9; for (const id in LANTERNS) { if (!isLit(id)) continue; const d = dist(me.x, me.z, LANTERNS[id].x, LANTERNS[id].z); if (d < bd) { bd = d; best = id; } }
  const L = LANTERNS[best]; teleport(L.x + 1, L.z + 3.6 * L.s); revive(1); me.en = me.st.en;
}
// ---- water: deeper than SWIM you swim (or, when the lake is frozen, walk on the ice) ----
const SWIM = -.95, iced = (x, z) => G.world.look.ice > .6 && dist(x, z, PLACES.lake[0], PLACES.lake[1]) < 29; // in winter Mirror Lake freezes over; the sea never does
export const swimAt = (x, z) => z < 300 && height(x, z) < SWIM && !iced(x, z);
const offMap = (x, z) => x < BOUND.x0 || x > BOUND.x1 || Math.abs(z) > BOUND.z;
const feetY = (x, z, h) => h < SWIM ? (iced(x, z) ? .04 : -.38) : h;
// lay a swimmer flat on the water, kicking; stand everyone else up
function pose(m, o, dt) { if (m.rotation.order !== 'YXZ') m.rotation.order = 'YXZ'; const want = o.swim && !o.down ? 1.12 : 0; m.rotation.x += (want - m.rotation.x) * Math.min(1, dt * 7); if (o.swim) m.position.y = -.38 + Math.sin(G.now * 2.4) * .05; }
// villagers and other heroes are solid: step around them (they never trap you: the push is soft and only sideways out of their circle)
function bump(x, z) {
  const push = (ox, oz, r) => { const dx = x - ox, dz = z - oz, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-6) { const d = Math.sqrt(d2), k = Math.min(1, (r - d) / r * 1.6 + .25); x = ox + dx / d * (d + (r - d) * k); z = oz + dz / d * (d + (r - d) * k); } };
  for (const id in G.npcs) { const o = G.npcs[id]; if (o.model && o.model.visible && !o.gone && Math.abs(o.x - x) < 2 && Math.abs(o.z - z) < 2) push(o.x, o.z, .78); }
  for (const o of G.folk) if (o.model.visible && Math.abs(o.x - x) < 2 && Math.abs(o.z - z) < 2) push(o.x, o.z, .72);
  for (const o of G.others.values()) if (!o.down && Math.abs(o.x - x) < 2 && Math.abs(o.z - z) < 2) push(o.x, o.z, .7);
  return G.world.resolve(x, z, .45);
}
function tryMove(nx, nz) {
  const me = G.me, rm = me.inside; [nx, nz] = G.world.resolve(nx, nz, .45); [nx, nz] = bump(nx, nz); if (rm) { nx = clamp(nx, rm.x - rm.w / 2 + .5, rm.x + rm.w / 2 - .5); nz = clamp(nz, rm.z - rm.d / 2 + .5, rm.z + rm.d / 2 - .5); }
  const h = height(nx, nz), y = rm ? h : feetY(nx, nz, h); if (!rm && offMap(nx, nz)) return false;
  const step = Math.hypot(nx - me.x, nz - me.z); if (step > 1e-4 && h >= SWIM && !me.swim && (h - me.y) / step > 1.3) return false;
  const sw = !rm && h < SWIM && !iced(nx, nz); if (!rm && h < SWIM && !sw && !me.onIce) { me.onIce = true; if (!me.c.flags.iceTip) { me.c.flags.iceTip = 1; G.ui.toast('⛸ ' + t('swim.ice'), 'gold'); } } else if (h >= SWIM) me.onIce = false; if (sw && !me.swim) { if (!me.c.flags.swimTip) { me.c.flags.swimTip = 1; G.ui.toast('🏊 ' + t('swim.tip'), 'gold'); } sfx('splash'); FX.burst(nx, .1, nz, 0xd8ecff, 22, 4.5, .6, .5); } me.swim = sw;
  me.x = nx; me.z = nz; me.y = y; return true;
}
// ================= the dragon: call it, climb on, fly =================
// me.mount: riding (or taking off); me.alt: metres above the ground under the dragon, eased up to CRUISE and back to 0 on landing.
// In the air nothing on the ground can hurt or follow you, you cannot fight on foot or use things, and the attack button breathes fire.
const CRUISE = 17, DSPEED = 15, DBLUE = 0x2a78d8;
// the rider picks the dragon's colour (hero panel); until then it is blue
export function dragonColor(col) { const me = G.me; me.c.dragon = col; if (me.dragon) { G.scene.remove(me.dragon); me.dragon = null; } saveStore(); G.ui.refresh(); }
export const dragonHue = () => G.me.c.dragon ?? DBLUE;
export function toggleDragon() {
  const me = G.me; if (!me || me.down) return;
  if (me.mount) { // land: only where a hero can stand
    const h = height(me.x, me.z); if (h < SWIM || offMap(me.x, me.z) || G.world.inBox(me.x, h + 1, me.z, .8)) { G.ui.toast('🐉 ' + t('fly.noland')); sfx('deny'); return; }
    me.mount = false; sfx('roll'); return;
  }
  if (me.alt > 0) return; if (me.inside) { G.ui.toast('🐉 ' + t('fly.inside')); sfx('deny'); return; } if (me.carry || me.swim) { G.ui.toast('🐉 ' + t('fly.busy')); sfx('deny'); return; }
  me.mount = true; me.alt = .01; me.gy = Math.max(me.y, 0); me.rollT = 0; me.vx = me.vz = 0; sfx('buff'); FX.column(me.x, me.y, me.z, 0xffd27a, 26); SF.smoke(me.x, me.y, me.z, 2.2, 8, 0xc8c0b0, 1.2);
  if (!me.c.flags.flyTip) { me.c.flags.flyTip = 1; G.ui.toast('🐉 ' + t('fly.tip'), 'gold'); saveStore(); }
}
function flyStep(dt) {
  const me = G.me, I = G.input, len = Math.hypot(I.x, I.y), yaw = G.cam.yaw; let tvx = 0, tvz = 0;
  if (me.mount && me.alt > 2 && len > .15) { const k = Math.min(1, len) / len, wx = (Math.cos(yaw) * I.x - Math.sin(yaw) * I.y) * k, wz = (-Math.sin(yaw) * I.x - Math.cos(yaw) * I.y) * k, sp = DSPEED * (I.sprint ? 1.35 : 1); tvx = wx * sp; tvz = wz * sp; me.ry = angLerp(me.ry, Math.atan2(wx, wz), Math.min(1, dt * 3.4)); }
  const a = Math.min(1, dt * (len > .15 ? 2.4 : 1.6)); me.vx += (tvx - me.vx) * a; me.vz += (tvz - me.vz) * a;
  const nx = me.x + me.vx * dt, nz = me.z + me.vz * dt; if (offMap(nx, nz)) me.vx = me.vz = 0; else { me.x = nx; me.z = nz; } me.moving = Math.hypot(me.vx, me.vz) > .7; me.gait = 1;
  // the ground below and a little ahead, so that a hill is climbed before it arrives; never lower than the water
  const g0 = Math.max(height(me.x, me.z), 0), g = me.mount ? Math.max(g0, height(me.x + me.vx * .7, me.z + me.vz * .7)) : height(me.x, me.z);
  me.gy += (g - me.gy) * Math.min(1, dt * (g > me.gy ? 4 : 1.6)); me.alt += ((me.mount ? CRUISE : 0) - me.alt) * Math.min(1, dt * (me.mount ? 1.3 : 2.4));
  if (!me.mount && me.alt < .15) { me.alt = 0; me.vx = me.vz = 0; me.y = height(me.x, me.z); SF.smoke(me.x, me.y, me.z, 2, 6, 0xc8c0b0, 1); return; } // down: the dragon lets you off
  me.y = me.gy + me.alt; if (I.attack) breath();
}
// dragon fire: a gout of flame at whatever is below and ahead
function breath() {
  const me = G.me; if (!me.mount || me.alt < 6 || G.now < (me.breathCd || 0) || !me.dragon) return; if (me.en < 12) { me.breathCd = G.now + .5; sfx('deny'); return; }
  me.breathCd = G.now + 1.1; me.en -= 12; const tg = pickTarget(22), x = tg ? tg.x : me.x + Math.sin(me.ry) * 11, z = tg ? tg.z : me.z + Math.cos(me.ry) * 11, mp = me.dragon.userData.mouth.getWorldPosition(new THREE.Vector3());
  sfx('fire'); emitFx({ k: 'breath', id: me.id, x1: r2(mp.x), y1: r2(mp.y), z1: r2(mp.z), x: r2(x), z: r2(z) });
  after(.32, () => { if (G.me !== me) return; sfx('boom'); inRange(x, z, 4.2, e => hitEnemy(e, 1.5 * (e.d.boss ? .3 : 1))); });
}
// a rider and their dragon: the dragon carries the hero in its saddle, leans into its turns and noses up and down as it climbs and sinks
const _sp = new THREE.Vector3();
function ride(o, m, dt, mine) {
  if (!((o.alt || 0) > 0)) { if (o.dragon && o.dragon.visible) { o.dragon.visible = false; m.rotation.x = m.rotation.z = 0; } return false; }
  let d = o.dragon; if (!d) { d = o.dragon = MD.makeDragon((mine ? o.c.dragon : o.dc) ?? DBLUE); G.scene.add(d); } d.visible = true;
  const ry = mine ? o.vry : o.ry, f = clamp(o.alt / 3.5, 0, 1), idt = 1 / Math.max(dt, 1e-3), tr = angDiff(o.dry ?? ry, ry) * idt, vy = (o.y - (o.dy ?? o.y)) * idt, spd = Math.hypot(o.x - (o.dx ?? o.x), o.z - (o.dz ?? o.z)) * idt; o.dry = ry; o.dy = o.y; o.dx = o.x; o.dz = o.z;
  o.bank = lerp(o.bank || 0, clamp(-tr * .3, -.55, .55) * f, Math.min(1, dt * 4)); o.pit = lerp(o.pit || 0, clamp(-vy * .045, -.32, .32), Math.min(1, dt * 3));
  d.position.set(o.x, o.y, o.z); d.rotation.order = 'YXZ'; d.rotation.set(o.pit, ry, o.bank); d.userData.anim(dt, { fly: f, speed: clamp(spd / DSPEED, 0, 1), fire: G.now < (o.fireT || 0) ? 1 : 0 });
  d.updateMatrixWorld(true); d.userData.seat.getWorldPosition(_sp); m.position.copy(_sp); m.position.y -= .5; m.rotation.order = 'YXZ'; m.rotation.set(o.pit, ry, o.bank); m.userData.anim(dt, { moving: false, act: 'sit', dead: false });
  return true;
}
function updateMe(dt) {
  const me = G.me, I = G.input, st = me.st; me.atkCd -= dt;
  if (me.down) {
    let near = false; for (const o of G.others.values()) if (!o.down && dist(o.x, o.z, me.x, me.z) < 3) near = true;
    me.reviveT = clamp(me.reviveT + (near ? dt : -dt), 0, 3); if (me.reviveT >= 2.5) revive(.45);
    me.moving = false; return;
  }
  me.en = Math.min(st.en, me.en + st.enr * (1 + .25 * (me.aura.mage || 0)) * dt);
  if (me.hp < st.hp) me.hp = Math.min(st.hp, me.hp + st.hp * ((G.now - me.lastCombat > 5 ? st.regen : 0) + .01 * (me.aura.druid || 0)) * dt);
  if (me.mount || me.alt > 0) { flyStep(dt); return; }
  const len = Math.hypot(I.x, I.y), yaw = G.cam.yaw; let dx = 0, dz = 0;
  let tvx = 0, tvz = 0; // ease velocity toward the input direction (smooth starts, stops and turns)
  if (me.rollT > 0) { me.rollT -= dt; me.vx = me.rdx * st.spd * 2.4; me.vz = me.rdz * st.spd * 2.4; }
  else {
    if (len > .15) { const k = Math.min(1, len) / len, wx = (Math.cos(yaw) * I.x - Math.sin(yaw) * I.y) * k, wz = (-Math.sin(yaw) * I.x - Math.cos(yaw) * I.y) * k; // three gaits: a stroll (light push on the stick, or X on the keyboard), the usual run, and a sprint (Shift, or the stick held right out for a moment)
      me.pushT = len > .93 ? (me.pushT || 0) + dt : 0; const free = !me.carry && !me.swim, sprint = free && (I.sprint || (I.stick && me.pushT > 1)), stroll = !sprint && (I.walk || (I.stick && len < .5));
      me.gait = sprint ? 2 : stroll ? 0 : 1; const gf = sprint ? 1.38 : I.walk && !I.stick ? .36 : 1;
      const sp = st.spd * gf * (me.carry ? .62 : 1) * (me.swim ? .58 : 1) * (G.now < me.buffs.haste ? 1.4 : 1) * (1 + .06 * (me.aura.rogue || 0)); tvx = wx * sp; tvz = wz * sp; if (G.now > me.faceT) me.ry = angLerp(me.ry, Math.atan2(wx, wz), Math.min(1, dt * 11)); }
    const a = Math.min(1, dt * (len > .15 ? 11 : 15)); me.vx += (tvx - me.vx) * a; me.vz += (tvz - me.vz) * a;
  }
  dx = me.vx * dt; dz = me.vz * dt; me.moving = Math.hypot(me.vx, me.vz) > .7;
  if (me.moving && me.rollT <= 0) { me.stepD = (me.stepD || 0) + Math.hypot(dx, dz); if (me.stepD > 2.1) { me.stepD = 0; (me.swim ? sfx('swim') : step(me.inside ? 'wood' : Math.hypot(me.x, me.z)) < 9.3 ? 'stone' : 'grass'); } }
  if ((dx || dz) && !tryMove(me.x + dx, me.z + dz) && !tryMove(me.x + dx, me.z) && !tryMove(me.x, me.z + dz)) me.vx = me.vz = 0;
  { const h = height(me.x, me.z); me.y = me.inside ? h : feetY(me.x, me.z, h); }
  if (G.props && G.props.spring.visible && me.hp < st.hp && dist(me.x, me.z, LANTERNS.wood.x, LANTERNS.wood.z) < 12) me.hp = Math.min(st.hp, me.hp + st.hp * .04 * dt); // the spirit of the wood heals
  if (I.attack) attack();
}
// ---- chat: a quick phrase (sent as a key, so everyone reads it in their own language) or a typed line ----
export const PHRASES = ['hi', 'help', 'come', 'follow', 'wait', 'look', 'thanks', 'well', 'yes', 'no', 'heal', 'sorry'];
export function chat(q, x) { const me = G.me; if (!me) return; x = x ? String(x).trim().slice(0, 80) : ''; if (!q && !x) return; const m = { t: 'chat', from: me.id, q: q || undefined, x: q ? undefined : x }; net.send(m); showChat(m); }
function showChat(m) {
  const mine = m.from === G.me.id, who = mine ? G.me : G.others.get(m.from); if (!who) return; if (m.q && !PHRASES.includes(m.q)) return;
  const name = mine ? G.me.c.name : who.name, text = m.q ? t('chat.' + m.q) : String(m.x || '').slice(0, 80); if (!text) return;
  G.ui.chat(name, text, mine, mine ? G.me.c.color : who.color); if (!mine) speak(name, 5);
  if (who.bub) { G.scene.remove(who.bub); who.bub.material.map.dispose(); who.bub.material.dispose(); }
  who.bub = MD.makeBubble(text.length > 30 ? text.slice(0, 29) + '…' : text); who.bubT = G.now + 6; G.scene.add(who.bub);
}
// the speech bubble floats over the head of whoever spoke, for a few seconds
function bubble(o) {
  const b = o.bub; if (!b) return; if (G.now > o.bubT) { G.scene.remove(b); b.material.map.dispose(); b.material.dispose(); o.bub = null; return; }
  const k = clamp(Math.hypot(G.camera.position.x - o.x, G.camera.position.z - o.z), 3.5, 30), h = k * .05; b.scale.set(b.userData.asp * h, h, 1); b.position.set(o.x, o.y + (o === G.me ? 2.3 : 2.25 + k * .05) + h * .5, o.z);
}

// ---- the Gloom pushes back: a lit Lantern flickers until someone stands by it (host decides, see act1.js) ----
function lonely(pid, x, z) { const l = [], lvl = clamp(G.me.c.lvl, 1, 5); for (let i = 0; i < 2; i++) l.push(spawnTemp('gloomling', lvl, x + rand(-9, 9), z + rand(-9, 9), pid)); net.send({ t: 'sp', l: l.map(encE) }); }
function setDim(d) { const was = G.dim; G.dim = d; if (d && (!was || was.id !== d.id)) { G.ui.banner('🕯 ' + t('dim.start', t('lan.' + d.id)), t('dim.sub', t('reg.' + A1.dimRegion(d.id)))); sfx('horn'); } }
function tickDim() {
  const lit = ['wood', 'marsh', 'crest'].filter(isLit), d = G.dim;
  if (!d) { if (G.hour > 18.5 && G.hour < 19.5 && G.dimDay !== G.day && lit.length) { G.dimDay = G.day; if (Math.random() < .6) setDim({ id: pick(lit), p: 0, next: 0 }); } return; }
  const L = LANTERNS[d.id], near = allPlayers().filter(p => !p.down && dist(p.x, p.z, L.x, L.z) < 8);
  if (near.length) { d.p = Math.min(1, d.p + .25 / 24); if (G.now > d.next) { d.next = G.now + 7; let alive = 0; for (const e of G.enemies.values()) if (e.temp && !e.dead) alive++; const l = [], n = alive > 6 ? 0 : Math.min(5, 1 + allPlayers().length); for (let i = 0; i < n; i++) { const a = rand(0, 6.28); l.push(spawnTemp(A1.DIM_FOE[d.id], A1.DIM_LVL[d.id], L.x + Math.sin(a) * 13, L.z + Math.cos(a) * 13, pick(near).id)); } net.send({ t: 'sp', l: l.map(encE) }); } }
  if (d.p >= 1) { G.dim = null; emitFx({ k: 'tend', id: d.id }); }
}
// ---- Midwinter helpers ----
function ambush(pid) { const l = [], [x, z] = SE.FIR, lvl = Math.max(1, Math.min(4, G.me.c.lvl)); const n = Math.min(5, 2 + G.others.size); for (let i = 0; i < n; i++) { const a = i * 6.283 / n + .6; l.push(spawnTemp('wolf', lvl, x + Math.sin(a) * 11, z + Math.cos(a) * 11, pid)); } net.send({ t: 'sp', l: l.map(encE) }); G.ui.toast('🐺 ' + t('ws.wolves'), 'bad'); }
function festive() { const [x, z] = SE.TREE, y = height(x, z); sfx('lantern'); G.ui.banner(t('ws.lit'), t('ws.lit2')); for (let i = 0; i < 8; i++) after(i * .35, () => { FX.column(x + rand(-6, 6), y, z + rand(-6, 6), [0xff5a4a, 0xffd23a, 0x5ad0ff, 0x7dff8a][i % 4], 30); FX.burst(x + rand(-5, 5), y + rand(6, 10), z + rand(-5, 5), 0xffe9a0, 26, 7, .9, .7); }); }
// a hero who carries the fir shows it on their back
// the season on the calendar has changed (or a game just began): dress the world and the people for it
function dress() { const x = SN.FESTIVAL === 'christmas'; for (const id in G.npcs) if (G.npcs[id].model) MD.santaHat(G.npcs[id].model, x); for (const o of G.folk) MD.santaHat(o.model, x); }
// ---- the spirit wolf: a helper any hero can call (F, or the wolf button). It bites what attacks you, pins it for a moment,
// and while it is with you, you take a quarter less damage. Each player runs their own wolf; the others see one follow that hero. ----
const PET = { time: { easy: 150, normal: 70, hard: 45 }, cd: 25 };
function spiritWolf() { const m = MD.makeEnemyModel(ENEMIES.wolf); m.traverse(o => { if (o.isMesh && o.material) { const k = o.material.clone(); k.color.setRGB(.62, .86, 1.2); k.emissive = new THREE.Color(0x2a6ac0); k.emissiveIntensity = .9; k.transparent = true; k.opacity = .86; o.material = k; o.castShadow = false; } }); const g = glowSprite(0x8fd0ff, 2.6, .5); g.position.y = .8; m.add(g); return m; }
export function callPet() {
  const me = G.me; if (!me || me.down || me.inside || me.swim) return; if (me.wolf) { G.ui.toast('🐺 ' + t('pet.here')); return; } if (G.now < (me.petCd || 0)) { sfx('deny'); G.ui.toast('🐺 ' + t('pet.wait', Math.ceil(me.petCd - G.now))); return; }
  const a = me.ry + 2.4, x = me.x + Math.sin(a) * 2, z = me.z + Math.cos(a) * 2; me.wolf = { x, z, y: height(x, z), ry: me.ry, until: G.now + PET.time[me.c.diff], bite: 0, model: spiritWolf() }; G.scene.add(me.wolf.model);
  sfx('horn'); FX.column(x, me.wolf.y, z, 0x8fd0ff, 40); G.ui.toast('🐺 ' + t('pet.come'), 'gold'); if (!me.c.flags.petTip) { me.c.flags.petTip = 1; }
}
function endPet(o, mine) { if (!o.wolf) return; FX.burst(o.wolf.x, o.wolf.y + .8, o.wolf.z, 0x8fd0ff, 20, 4, .6, .5); G.scene.remove(o.wolf.model); o.wolf = null; if (mine) { o.petCd = G.now + PET.cd; G.ui.toast('🐺 ' + t('pet.gone')); } }
function stepPet(o, dt, mine) {
  const p = o.wolf; if (!p) return; if (mine && (G.now > p.until || o.inside || o.swim)) { endPet(o, true); return; }
  let tg = null, bd = 15; for (const e of G.enemies.values()) { if (e.dead || e.hp <= 0) continue; const d = dist(e.x, e.z, o.x, o.z); if (d < bd && (e.target === o.id || d < 9)) { bd = d - (e.target === o.id ? 6 : 0); tg = e; } }
  let gx, gz, stop = 1.2; if (tg) { gx = tg.x; gz = tg.z; stop = (tg.rad || .5) + 1.1; } else { const a = o.ry + 2.5; gx = o.x + Math.sin(a) * 2.2; gz = o.z + Math.cos(a) * 2.2; stop = .5; }
  const dx = gx - p.x, dz = gz - p.z, dd = Math.hypot(dx, dz) || .01; let moving = false;
  if (dd > 34) { p.x = gx; p.z = gz; } else if (dd > stop) { const s = Math.min(dd - stop + .05, (tg ? 9.5 : dd > 6 ? 10 : 5.5) * dt); [p.x, p.z] = G.world.resolve(p.x + dx / dd * s, p.z + dz / dd * s, .4); moving = true; }
  if (dd > .3) p.ry = angLerp(p.ry, Math.atan2(dx, dz), Math.min(1, dt * 9)); p.y = Math.max(height(p.x, p.z), -.3); p.bite -= dt;
  if (tg && dd <= stop + .4 && p.bite <= 0) { p.bite = .9; p.lunge = G.now + .25; if (dist(G.me.x, G.me.z, p.x, p.z) < 25) sfx('hit');
    if (mine) { const dmg = Math.max(1, Math.round(G.me.st.pow * .9 * DIFF[G.me.c.diff].dealt * rand(.9, 1.1))); G.ui.num(tg.x, tg.y + tg.h * .7, tg.z, dmg, 'dmg'); FX.burst(tg.x, tg.y + tg.h * .5, tg.z, 0x8fd0ff, 6, 3, .35, .3); if (net.isHost) applyDamage(tg, dmg, 'guard', { r: .8, f: .55 }); else { net.send({ t: 'hit', id: tg.id, d: dmg, e: { r: .8, f: .55 }, g: 1 }); tg.hp = Math.max(1, tg.hp - dmg); } } }
  const k = G.now < p.lunge ? .5 : 0; p.model.position.set(p.x + Math.sin(p.ry) * k, p.y, p.z + Math.cos(p.ry) * k); p.model.rotation.y = p.ry; p.model.userData.anim(dt, { moving, dead: false });
}
// ---- the wardrobe: what a hero wears (c.look = { o: outfit, h: hat, c: cape }) ----
export const lookOf = c => { const L = (G.me && G.me.c === c && G.me.try) || c.look || {}; return { outfit: L.o || '', hat: L.h || '', cape: L.c || '' }; };
const lookSig = c => { const L = c.look || {}; return [L.o || '', L.h || '', L.c || ''].join('|'); };
const unsig = s => { const [o, h, c] = String(s || '').split('|'); return { outfit: o || '', hat: h || '', cape: c || '' }; };
// build the model again in other clothes, standing where the old one stood
function redress(o, spec) { const old = o.model, m = MD.makeHumanoid(spec); m.position.copy(old.position); m.rotation.y = old.rotation.y; G.scene.remove(old); G.scene.add(m); o.model = m; o.carryM = null; }
export function wear() { const me = G.me, c = me.c; redress(me, { look: c.cls, color: (me.try && me.try.col) ?? c.color, ...lookOf(c) }); G.ui.refresh(); }
function tow(o, model) { MD.swayCape(model, G.now, o.moving); { const n = o.sparks || 0; if ((o.sparkM ? o.sparkM.children.length : 0) !== n) { if (o.sparkM) G.scene.remove(o.sparkM); o.sparkM = null; if (n) { o.sparkM = new THREE.Group(); for (let i = 0; i < n; i++) o.sparkM.add(glowSprite(0xffe9a0, 1.2, .9)); G.scene.add(o.sparkM); } }
    if (o.sparkM) { o.sparkM.position.set(o.x, o.y + 1.5, o.z); o.sparkM.children.forEach((s, i) => s.position.set(Math.sin(G.now * 2 + i * 2.1) * .85, Math.sin(G.now * 3 + i) * .25, Math.cos(G.now * 2 + i * 2.1) * .85)); } } MD.santaHat(model, SE.WINTER && !!(o === G.me ? o.c.flags[SE.giftKey] : o.xh) && !(o === G.me ? lookOf(o.c).hat : unsig(o.lk).hat)); if (o.carry && !o.carryM) { o.carryM = SE.carryMesh(); model.add(o.carryM); } else if (!o.carry && o.carryM) { model.remove(o.carryM); o.carryM = null; } }
// ---- the world as the Company made it ----
function makePet() { const m = MD.makeEnemyModel(ENEMIES.golem); m.scale.setScalar((m.userData.baseScale || 1) * .17); m.userData.baseScale = m.scale.x; return m; }
export function applyWorld() {
  if (!G.me || !G.props) return; const me = G.me, h2 = CO.how('m2'), h4 = CO.how('m4'), h3 = CO.how('m3');
  refreshLanterns(); G.props.sapling.visible = h2 === 'brave'; G.props.spring.visible = h2 === 'kind'; G.props.pebble.visible = h4 === 'clever';
  G.peace = { wisp: h3 === 'kind' || h3 === 'clever', bat: h4 === 'brave' };
  for (const id of CO.SUSPECTS) { const o = G.npcs[id]; o.gone = CO.gone(id); }
  SE.refresh();
  if (me.c.flags.pet && !me.pet) { me.pet = makePet(); me.pet.position.set(me.x, me.y, me.z); G.scene.add(me.pet); }
  const hp = me.st.hp; refreshStats(); if (me.st.hp > hp) me.hp += me.st.hp - hp;
}
// someone else's deed arrived: tell the player about the ones that matter
function announce(d) {
  if (!G.me || d.by === G.me.id) return;
  if (d.k === 'ws') { G.ui.toast('🎄 ' + (d.h === 'tree' ? t('ws.treeup') : d.h === 'lit' ? t('ws.lit') : t('ws.ornby', CO.heroName(d.by), SE.count(), SE.NEED)), 'gold'); if (d.h === 'lit' && dist(G.me.x, G.me.z, SE.TREE[0], SE.TREE[1]) < 60) festive(); }
  else if (d.k === 'q') G.ui.toast('📜 ' + t('ch.news', CO.names(d.w, null), d.x === 'verdict' ? t('npc.' + d.who) : t('ch.' + d.x.slice(2) + '.' + d.h)), 'gold');
  else if (d.k === 'done' && QUESTS[d.q]) G.ui.toast('📜 ' + t('co.d.done', CO.heroName(d.by), t('q.' + d.q + '.name')));
}
CO.hooks.deed = d => { if (!G.guest) net.send({ t: 'cd', d }); };
CO.hooks.card = (id, h) => { if (!G.guest) net.send({ t: 'ch', id, h }); };
CO.hooks.full = () => { if (!G.guest) net.send({ t: 'co', c: CO.co() }); };
CO.hooks.changed = () => { applyWorld(); if (G.me) G.ui.refresh(); };
// meeting another device: same Company -> the chronicles are combined; another Company -> join it, or stay a visitor
function meetCompany(c, conn) {
  const mine = CO.co(), join = () => { CO.adopt(c); G.guest = false; G.ui.toast('🏮 ' + t('co.joined', c.name || t('co.unnamed')), 'gold'); net.send({ t: 'co', c: CO.co() }); };
  if (c.id === mine.id) { const n = mine.deeds.length; CO.merge(c); if (mine.deeds.length > n) G.ui.toast('📜 ' + t('co.sync', mine.deeds.length - n), 'gold'); net.send({ t: 'co', c: CO.co() }); }
  else if (!CO.hasStory()) join();
  else G.ui.confirm(t('co.join', c.name || t('co.unnamed')), t('co.join.y'), t('co.join.n'), yes => { if (yes) join(); else { G.guest = true; G.ui.toast(t('co.visit')); } });
}

// ---- going indoors ----
function outdoors() { const rm = G.world.inside; if (rm) rm.g.visible = false; if (G.me) G.me.inside = null; G.world.inside = null; }
export function enterHouse(rm) {
  const me = G.me; if (!me || me.down || me.inside) return; sfx('door');
  G.ui.fade(() => { if (G.me !== me) return; me.inside = G.world.inside = rm; rm.g.visible = true; me.x = rm.x; me.z = rm.z + rm.d / 2 - 1.5; me.y = height(me.x, me.z); me.ry = me.vry = Math.PI; me.vx = me.vz = 0; me.target = null; G.cam.yaw = 0; G.cam.snap = true; G.ui.banner(t('house.' + rm.i)); });
}
export function leaveHouse() {
  const me = G.me, rm = me && me.inside; if (!rm) return; sfx('door');
  G.ui.fade(() => { if (G.me !== me) return; outdoors(); [me.x, me.z] = G.world.resolve(rm.ox, rm.oz, .45); me.y = height(me.x, me.z); me.ry = me.vry = rm.ory; me.vx = me.vz = 0; G.cam.yaw = rm.ory + Math.PI; G.cam.snap = true; });
}
// A villager's day: walk to the next spot of the path, stay a while doing what belongs there, move on.
// Named villagers stop and turn to you when you come close, so you can always talk to them.
const ACT = { talk: { act: 'talk' }, sit: { act: 'sit' }, work: { act: 'slash', actUpper: true, actRate: .55 } };
function stepFolk(o, dt, named) {
  const me = G.me, m = o.model, H = o.home;
  if (o.gone) { m.visible = false; if (o.label) o.label.visible = false; if (o.marker) o.marker.visible = false; o.it.x = 1e5; return; }
  if (H) { // evening: walk home and go in; morning: come out again and back to work
    const night = G.hour > 20 || G.hour < 6.5, rm = H.rm, far = dist(me.x, me.z, o.x, o.z) > 80;
    if (night && !o.in && !o.route) { o.route = [...H.via, [rm.dx, rm.dz]]; o.going = true; }
    if (!night && (o.in || o.going)) { if (o.in) { o.in = false; o.x = rm.dx; o.z = rm.dz; o.route = [...H.via].reverse(); o.route.push([o.path[0][0], o.path[0][1]]); } else o.route = null; o.going = false; o.pi = 0; }
    if (o.route && far) { const e = o.route[o.route.length - 1]; o.x = e[0]; o.z = e[1]; o.route = []; }
    if (o.route && !o.route.length) { o.route = null; if (o.going) { o.going = false; o.in = true; const sp = rm.spot || [0, 0]; o.x = rm.x + sp[0]; o.z = rm.z + sp[1]; m.rotation.y = sp[3] !== undefined ? Math.atan2(sp[3] - sp[0], sp[4] - sp[1]) : 0; } }
  }
  const d = dist(me.x, me.z, o.x, o.z); if (d > 80) { if (m.visible) m.visible = false; if (named) { o.it.x = o.x; o.it.z = o.z; } return; } m.visible = true;
  const P = o.path, p = P && P[o.pi], near = named && d < (o.in ? 3 : 5.5); let moving = false, st = null, face = null; o.y = height(o.x, o.z);
  if (o.in) { const sp = H.rm.spot || []; st = ACT[sp[2]] || null; if (near && !st) face = Math.atan2(me.x - o.x, me.z - o.z); else if (sp[3] !== undefined) face = Math.atan2(sp[3] - sp[0], sp[4] - sp[1]); }
  else if (near) face = Math.atan2(me.x - o.x, me.z - o.z);
  else if (o.route) { const q = o.route[0], dx = q[0] - o.x, dz = q[1] - o.z, dd = Math.hypot(dx, dz); if (dd > .25) { const step = Math.min(dd, o.sp * dt); o.x += dx / dd * step; o.z += dz / dd * step; moving = true; face = Math.atan2(dx, dz); } else o.route.shift(); }
  else if (p) {
    const dx = p[0] - o.x, dz = p[1] - o.z, dd = Math.hypot(dx, dz);
    if (dd > .12) { const step = Math.min(dd, o.sp * dt); o.x += dx / dd * step; o.z += dz / dd * step; moving = true; face = Math.atan2(dx, dz); o.wait = p[2] * (.7 + Math.random() * .6); }
    else { o.wait -= dt; st = ACT[p[3]] || null; if (p[4] !== undefined) face = Math.atan2(p[4] - o.x, p[5] - o.z); if (o.wait <= 0 && P.length > 1) o.pi = (o.pi + 1) % P.length; }
  }
  if (face !== null) m.rotation.y = angLerp(m.rotation.y, face, Math.min(1, dt * (moving ? 7 : 3)));
  m.position.set(o.x, o.y - (st && st.act === 'sit' ? .06 : 0), o.z);
  m.userData.anim(dt, { moving, walk: !o.run, walkRate: o.sp / 1.35 * 1.05, ...(st || {}), actRate: (st && st.actRate || 1) * (o.rate || 1) });
  if (named) { o.it.x = o.x; o.it.z = o.z; if (o.label) { o.label.position.x = o.x; o.label.position.z = o.z; } if (o.marker) { o.marker.position.x = o.x; o.marker.position.z = o.z; } }
}
function updateViews(dt) {
  SE.tick(G.now); SN.tick(G.now); A1.tick(G.now); TW.tick(G.now); stepPet(G.me, dt, true); for (const o of G.others.values()) { if (o.pt && !o.wolf) { o.wolf = { x: o.x, z: o.z, y: o.y, ry: o.ry, bite: 0, model: spiritWolf() }; G.scene.add(o.wolf.model); } else if (!o.pt && o.wolf) endPet(o, false); stepPet(o, dt, false); }
  if (!G.me.wolf && !G.me.down && G.me.hp < G.me.st.hp * .45 && G.now > (G.me.petCd || 0) && G.now - G.me.lastCombat < 3 && G.now > (G.me.petHint || 0)) { G.me.petHint = G.now + 40; G.ui.toast('🐺 ' + t('pet.hint'), 'gold'); } G.me.sparks = A1.carried(G.me.c); tow(G.me, G.me.model); for (const o of G.others.values()) tow(o, o.model);
  if (G.me.pet) { const p = G.me.pet, me = G.me, tx = me.x - Math.sin(me.ry) * 1.3 + Math.cos(me.ry) * .8, tz = me.z - Math.cos(me.ry) * 1.3 - Math.sin(me.ry) * .8, d = dist(p.position.x, p.position.z, tx, tz), mv = d > .5;
    if (d > 14) p.position.set(tx, 0, tz); else if (mv) { const k = Math.min(1, dt * (2 + d * 1.5)); p.position.x += (tx - p.position.x) * k; p.position.z += (tz - p.position.z) * k; p.rotation.y = angLerp(p.rotation.y, Math.atan2(tx - p.position.x, tz - p.position.z), Math.min(1, dt * 8)); }
    p.position.y = height(p.position.x, p.position.z); p.userData.anim(dt, { moving: mv, dead: false }); }
  const me = G.me, m = me.model; me.vry = angLerp(me.vry, me.ry, Math.min(1, dt * 16)); m.position.set(me.x, Math.max(me.y, -.5), me.z); m.rotation.y = me.vry; pose(m, me, dt);
  if (me.swim && me.moving && Math.random() < dt * 5) FX.spark(me.x + rand(-.5, .5), .08, me.z + rand(-.5, .5), rand(-1, 1), 1.6, rand(-1, 1), 0xd8ecff, .35, .4);
  if (!ride(me, m, dt, true)) { const gs = Math.hypot(me.vx || 0, me.vz || 0); m.userData.anim(dt, { moving: (me.moving || me.swim) && me.rollT <= 0, walk: me.gait === 0 && !me.swim && gs < 3.4, walkRate: Math.max(.6, gs / 1.35 * .78), runRate: me.gait === 2 ? 1.55 : 1.2, dead: me.down, roll: me.rollT > 0 ? me.rollT / .38 : 0, block: G.now < me.buffs.shield }); }
  if (G.now < me.buffs.shield && Math.random() < dt * 20) FX.spark(me.x + rand(-.8, .8), me.y + rand(.3, 1.8), me.z + rand(-.8, .8), 0, 1, 0, 0x7ab8ff, .4, .4);
  if (G.now < me.buffs.eagle && Math.random() < dt * 20) FX.spark(me.x + rand(-.5, .5), me.y + rand(.3, 1.8), me.z + rand(-.5, .5), 0, 1.5, 0, 0xffd060, .4, .4);
  for (const o of G.others.values()) {
    const k = Math.min(1, dt * 10); if (o.fresh) { o.x = o.nx; o.z = o.nz; o.fresh = false; }
    o.x = lerp(o.x, o.nx, k); o.z = lerp(o.z, o.nz, k); o.ry = angLerp(o.ry, o.nry, k); o.y = height(o.x, o.z);
    if (o.ny) { o.fy = lerp(o.fy ?? o.ny, o.ny, k); o.alt = Math.max(.02, o.fy - Math.max(o.y, 0)); o.y = o.fy; } else { o.alt = 0; o.fy = undefined; } // on a dragon: the height comes from the rider
    o.swim = !o.alt && swimAt(o.x, o.z); if (!o.alt && o.y < SWIM) o.y = feetY(o.x, o.z, o.y); o.model.position.set(o.x, Math.max(o.y, -.5), o.z); o.model.rotation.y = o.ry; pose(o.model, o, dt); if (!ride(o, o.model, dt, false)) o.model.userData.anim(dt, { moving: o.moving || o.swim, dead: o.down });
    { const k = clamp(Math.hypot(G.camera.position.x - o.x, G.camera.position.z - o.z), 3.5, 30) * .045; o.label.scale.set(o.label.userData.asp * k, k, 1); o.label.position.set(o.x, o.y + 2.2 + k * .5, o.z); } bubble(o);
  }
  bubble(G.me);
  for (const id in G.npcs) { const o = G.npcs[id]; if (!o.model) continue; if (o.guard && guardDuty(o, dt)) continue; stepFolk(o, dt, true); }
  for (const o of G.folk) { if (o.when) { const on = SN.active(o.when); if (o.model.visible !== on) o.model.visible = on; if (!on) continue; } if (o.guard && guardDuty(o, dt)) continue; stepFolk(o, dt, false); }
  for (const id in G.npcs) { // keep name plates and quest markers a readable size at any distance
    const o = G.npcs[id], cd = Math.hypot(G.camera.position.x - o.x, G.camera.position.z - o.z), k = clamp(cd, 3.5, 30);
    if (o.label) { const h = k * .048; o.label.scale.set(o.label.userData.asp * h, h, 1); o.label.position.y = o.y + o.h + (id === 'board' ? 0 : -.25) + h * .5; }
    if (o.marker) { o.marker.scale.setScalar(k * .085); o.marker.position.y = o.y + o.h + k * .1; }
  }
  // guide arrow + beacon toward the tracked quest objective
  const q = trackedQuest(), tgt = q && questTarget(q);
  if (tgt) {
    const d = dist(me.x, me.z, tgt.x, tgt.z), a = Math.atan2(tgt.x - me.x, tgt.z - me.z);
    G.arrow.visible = d > 7 && !me.down; G.arrow.position.set(me.x + Math.sin(a) * 2.1, me.y + .35 + Math.sin(G.now * 4) * .06, me.z + Math.cos(a) * 2.1); G.arrow.rotation.y = a;
    G.beacon.visible = d > 9; G.beacon.position.set(tgt.x, height(tgt.x, tgt.z) + 30, tgt.z); G.beacon.material.opacity = .16 + .08 * Math.sin(G.now * 2); G.guide = { d, a };
  } else { G.arrow.visible = G.beacon.visible = false; G.guide = null; }
  if (G.cat) { const show = canUse('cat') === 'ok'; G.cat.visible = show; if (show) G.cat.userData.anim(dt, { moving: false }); }
}
let slowT = 0, lastRegion = '';
function slowTick(dt) {
  slowT -= dt; if (slowT > 0) return; slowT = .25; const me = G.me;
  for (const nd of G.nodes) nd.model.visible = nodeAvail(nd);
  let best = null, bd = 1e9;
  if (!me.down && !(me.alt > 0)) for (const it of G.inter) { const d = dist(me.x, me.z, it.x, it.z); if (d < it.r && (!it.ok || it.ok())) { const sc = d - (it.kind === 'npc' || it.kind === 'door' ? 4 : 0); if (sc < bd) { bd = sc; best = it; } } }
  if (!me.down && !best && !G.trade) for (const o of G.others.values()) { const d = dist(me.x, me.z, o.x, o.z); if (d < 3.2 && d < bd) { bd = d; best = o.inter || (o.inter = { kind: 'player', label: () => '🤝 ' + t('int.trade', o.name), on: () => tradeAsk(o.id) }); } }
  if (best !== G.near) { G.near = best; G.ui.prompt(best ? best.label() : null); }
  // party auras: one per class present within 30 m (own aura can be stronger through talents)
  { const a = { [me.c.cls]: 1 + me.st.aura }; for (const o of G.others.values()) if (!o.down && dist(me.x, me.z, o.x, o.z) < 30 && !a[o.cls]) a[o.cls] = 1; const sig = Object.keys(a).sort().join(); me.aura = a; if (sig !== me.auraSig) { me.auraSig = sig; G.ui.refresh(); } }
  A1.refresh(); if (net.isHost) tickDim(); if (G.dim) G.world.lanterns[G.dim.id].k = .25 + Math.random() * .45;
  if (SN.apply()) { dress(); const i = SN.info(); G.ui.banner(i.icon + ' ' + t('sn.' + i.key), t('sn.' + i.key + '.sub')); sfx('lantern'); }
  if (SE.WINTER) { const c = me.c; if (c.quests.w1 && SE.tree()) { credit('use', 'fir'); credit('use', 'stand'); } if (c.quests.w2 && SE.lit()) credit('use', 'star'); SE.refresh(); }
  if (ST.rumourNear()) G.ui.toast('👂 ' + t('rum.near'), 'gold');
  const r = me.inside ? regionAt(me.inside.ox, me.inside.oz) : regionAt(me.x, me.z); if (r !== lastRegion) { lastRegion = r; G.region = r; G.ui.region(r); }
}
export function interact() { if (G.near && !G.me.down && !(G.me.alt > 0)) G.near.on(); }

// ================= trading with another player =================
// Both sides put gear, gold and potions on the table and both must press Ready; then the swap happens on both sides at once.
// G.trade = { id, name, give: { items: [ids of my bag items], gold, potions }, get: { items: [item objects], gold, potions }, ready, theirReady, sig, pending: 'out' | 'in' | null }
const trSend = (to, m) => { m.t = 'tr'; m.to = to; m.from = G.me.id; if (net.isHost) net.sendTo(to, m); else net.send(m); };
const trNew = (o, pending) => ({ id: o.id, name: o.name, give: { items: [], gold: 0, potions: 0 }, get: { items: [], gold: 0, potions: 0 }, ready: false, theirReady: false, sig: '', pending });
const trSig = T => { const a = [...T.give.items].sort().join(',') + '/' + T.give.gold + '/' + T.give.potions, b = T.get.items.map(i => i.id).sort().join(',') + '/' + T.get.gold + '/' + T.get.potions; return G.me.id < T.id ? a + '|' + b : b + '|' + a; };
const nat = v => Math.max(0, Math.floor(+v || 0));
export function tradeAsk(id) { const o = G.others.get(id); if (!o || G.trade || G.me.down) return; G.trade = trNew(o, 'out'); trSend(id, { a: 'ask' }); G.ui.trade(); }
export function tradeAnswer(yes) { const T = G.trade; if (!T || T.pending !== 'in') return; trSend(T.id, { a: yes ? 'yes' : 'no' }); if (yes) T.pending = null; else G.trade = null; G.ui.trade(); }
// call after changing G.trade.give: tells the other side and un-readies both
export function tradeOffer() {
  const T = G.trade, c = G.me.c; if (!T || T.pending) return; T.give.items = T.give.items.filter(id => c.inv.some(i => i.id === id)); T.give.gold = Math.min(nat(T.give.gold), c.gold); T.give.potions = Math.min(nat(T.give.potions), c.potions);
  T.ready = T.theirReady = false; trSend(T.id, { a: 'off', items: T.give.items.map(id => c.inv.find(i => i.id === id)), gold: T.give.gold, potions: T.give.potions }); G.ui.trade();
}
export const tradeFits = () => { const T = G.trade; return G.me.c.inv.length - T.give.items.length + T.get.items.length <= BAG; };
export function tradeReady(v) { const T = G.trade; if (!T || T.pending) return; if (v && !tradeFits()) { sfx('deny'); G.ui.toast('🎒 ' + t('bag.full'), 'bad'); return; } T.ready = v; trSend(T.id, { a: 'rdy', v, sig: trSig(T) }); trCheck(); G.ui.trade(); }
export function tradeCancel() { const T = G.trade; if (!T) return; trSend(T.id, { a: 'cancel' }); G.trade = null; G.ui.trade(); }
// the player with the smaller id gives the final go, so the swap cannot run on one side only
function trCheck() { const T = G.trade; if (T && T.ready && T.theirReady && T.sig === trSig(T) && G.me.id < T.id) { trSend(T.id, { a: 'go', sig: T.sig }); trDo(); } }
function trDo() {
  const T = G.trade, c = G.me.c, ids = new Set(T.give.items); c.inv = c.inv.filter(i => !ids.has(i.id)); for (const it of T.get.items) c.inv.push(it);
  c.gold += T.get.gold - T.give.gold; c.potions += T.get.potions - T.give.potions; G.trade = null; saveStore(); sfx('coin'); G.ui.toast('🤝 ' + t('tr.done', T.name), 'gold'); G.hooks.changed(); G.ui.trade();
}
function onTrade(m) {
  const me = G.me, o = G.others.get(m.from), T = G.trade;
  if (m.a === 'ask') { if (!o) return; if (T || me.down) { trSend(m.from, { a: 'no', busy: 1 }); return; } G.trade = trNew(o, 'in'); sfx('join'); G.ui.trade(); return; }
  if (!T || T.id !== m.from) return;
  switch (m.a) {
    case 'yes': T.pending = null; break;
    case 'no': G.trade = null; G.ui.toast(t(m.busy ? 'tr.busy' : 'tr.no', T.name)); break;
    case 'off': T.get = { items: (Array.isArray(m.items) ? m.items : []).filter(i => i && i.id && SLOTS.includes(i.slot)).slice(0, BAG), gold: nat(m.gold), potions: nat(m.potions) }; T.ready = T.theirReady = false; break;
    case 'rdy': T.theirReady = !!m.v; T.sig = m.sig; trCheck(); break;
    case 'go': if (T.ready && m.sig === trSig(T)) { trDo(); return; } trSend(T.id, { a: 'cancel' }); G.trade = null; G.ui.toast(t('tr.fail'), 'bad'); break;
    case 'cancel': G.trade = null; G.ui.toast(t('tr.cancel', T.name)); break;
  }
  G.ui.trade();
}

// ================= shared effects (played locally and relayed to other players) =================
export function emitFx(m) { playFx(m, true); net.send({ t: 'fx', m }); }
function playFx(m, mine) {
  const y = m.x != null ? height(m.x, m.z) : 0, me = G.me;
  switch (m.k) {
    case 'ring': FX.ring(m.x, m.z, m.r, m.c); break;
    case 'boom': FX.ring(m.x, m.z, m.r, m.c, .4); FX.burst(m.x, y + 1, m.z, m.c, 30, 7, .7, .6); SF.blast(m.x, y + 1, m.z, m.r * .55, m.c, .45); break;
    case 'fire': FX.ring(m.x, m.z, m.r, 0xff7a2a, .4); FX.burst(m.x, y + 1, m.z, 0xffb040, 34, 8, .7, .7); SF.blast(m.x, y + 1, m.z, m.r * .62, 0xff6a1a, .6); SF.scorch(m.x, m.z, m.r * .75, 4.5); if (dist(me.x, me.z, m.x, m.z) < 14) G.shake = Math.max(G.shake || 0, .15); break;
    case 'nova': FX.ring(m.x, m.z, m.r, 0x8fe0ff, .45); FX.burst(m.x, y + 1, m.z, 0xdff6ff, 26, 8, .6, .6, 2); SF.frost(m.x, m.z, m.r); SF.blast(m.x, y + .8, m.z, m.r * .34, 0x3f9cff, .35); break;
    case 'slam': FX.ring(m.x, m.z, m.r, m.c, .4); FX.burst(m.x, y + .3, m.z, 0xcbb08a, 24, 6, .6, .5); SF.smoke(m.x, y - .3, m.z, m.r * .7, 7, 0xa0907a, 1.1); break;
    case 'fan': FX.ring(m.x, m.z, m.r, m.c, .3); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; for (let j = 0; j < 3; j++) FX.spark(m.x + Math.sin(a) * j * .25, y + 1.15, m.z + Math.cos(a) * j * .25, Math.sin(a) * 20, .4, Math.cos(a) * 20, 0xe6eeff, .5 - j * .1, .3); } break;
    case 'smoke': FX.ring(m.x, m.z, m.r, 0x8a8a96, .4); SF.smoke(m.x, y, m.z, m.r * .6, 18); break;
    case 'roots': SF.rune(m.x, m.z, m.r, 0x6adf5a, m.d); SF.roots(m.x, m.z, m.r, m.d); FX.burst(m.x, y + .3, m.z, 0x8a6a40, 20, 5, .5, .5); break;
    case 'dome': { const o = m.id === me.id ? me : G.others.get(m.id); if (o && o.model) SF.dome(o.model, 1.5, m.c, m.d); break; }
    case 'aura': { const o = m.id === me.id ? me : G.others.get(m.id); if (o && o.model) { SF.pillar(o.model, 1, m.c, 1.3, 3.2); SF.rune(o.x, o.z, 1.7, m.c, 1.3, o.model); } break; }
    case 'zone': SF.rune(m.x, m.z, m.r, m.c, m.d); break;
    case 'breath': { const o = m.id === me.id ? me : G.others.get(m.id), gy = Math.max(y, 0); if (o) o.fireT = G.now + .45;
      for (let i = 0; i < 16; i++) after(i * .018, () => { const f = i / 15; for (let j = 0; j < 3; j++) FX.spark(lerp(m.x1, m.x, f) + rand(-.25, .25), lerp(m.y1, gy + .5, f) + rand(-.25, .25), lerp(m.z1, m.z, f) + rand(-.25, .25), rand(-1, 1), rand(0, 2), rand(-1, 1), j ? 0xff7a2a : 0xffd060, 1.2, .4); });
      after(.32, () => { FX.ring(m.x, m.z, 4.2, 0xff7a2a, .4); FX.burst(m.x, gy + 1, m.z, 0xffb040, 26, 7, .7, .6); SF.blast(m.x, gy + 1, m.z, 2.6, 0xff6a1a, .55); SF.scorch(m.x, m.z, 3, 4); if (!mine) sfx3(m.x, m.z, 'boom'); }); break; }
    case 'col': FX.column(m.x, y, m.z, m.c, 30); break;
    case 'tend': { const L = LANTERNS[m.id]; G.dim = null; FX.column(L.x, height(L.x, L.z), L.z, 0xffe2a0, 60); if (dist(me.x, me.z, L.x, L.z) < 60) { sfx('lantern'); G.ui.banner(t('dim.done'), t('dim.done2')); gainXp(40 + 30 * me.c.lvl); me.c.gold += 20; me.c.tended = (me.c.tended || 0) + 1; G.hooks.changed(); saveStore(); } else G.ui.toast('🕯 ' + t('dim.done')); break; }
    case 'rain': SF.rain(m.x, m.z, m.r, () => { const a = ARROW.clone(); a.scale.setScalar(1.15); return a; }, 10, m.c); for (let i = 0; i < 6; i++) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * m.r; FX.spark(m.x + Math.sin(a) * r, y + 9, m.z + Math.cos(a) * r, 0, -26, 0, m.c, .45, .34); } break;
    case 'meteor': SF.rune(m.x, m.z, m.r, 0xff7a2a, 1.15); SF.meteor(m.x, m.z, 1.1); after(1.1, () => { FX.ring(m.x, m.z, m.r, 0xff7a2a, .5); FX.burst(m.x, y + 1, m.z, 0xffb040, 50, 10, .9, .9); SF.blast(m.x, y + 1.2, m.z, m.r * .7, 0xff6a1a, .8); SF.scorch(m.x, m.z, m.r * .8, 7); SF.smoke(m.x, y + .5, m.z, m.r * .6, 10, 0x4a4240, 2.8); if (!mine) sfx('boom'); }); break;
    case 'heal': FX.ring(m.x, m.z, m.r, 0x7dff8a, .6); if (!m.q) { sfx('heal'); SF.rune(m.x, m.z, Math.min(m.r, 5), 0x7dff8a, 1); SF.pillar([m.x, y, m.z], 1.2, 0x7dff8a, 1.1); } if (dist(me.x, me.z, m.x, m.z) < m.r) { if (!me.down && me.hp < me.st.hp) SF.pillar(me.model, .75, 0x9dffa0, .9, 2.6); if (m.rv && me.down && !mine) revive(.4); healMe(m.a); for (let i = 0; i < 8; i++) FX.spark(me.x + rand(-.6, .6), me.y + rand(0, 1), me.z + rand(-.6, .6), 0, 2.5, 0, 0x7dff8a, .45, .8); } break;
    case 'bark': FX.ring(m.x, m.z, m.r, 0x9a7a4a, .6); if (dist(me.x, me.z, m.x, m.z) < m.r && !me.down) { me.buffs.bark = G.now + m.d; FX.column(me.x, me.y, me.z, 0x8ac06a, 18); SF.shout(me.model, 0x8ac06a, 4); if (!mine) G.ui.toast(t('sk.bark'), 'gold'); } break;
    case 'blink': FX.burst(m.x, y + 1, m.z, 0x8fd0ff, 26, 5, .6, .5); FX.ring(m.x, m.z, 4.5, 0x8fe0ff, .4); FX.column(m.x2, height(m.x2, m.z2), m.z2, 0xb08aff, 22); break;
    case 'tele': FX.tele(m.x, m.z, m.r, m.d); sfx('warn'); after(m.d, () => { FX.ring(m.x, m.z, m.r, 0xff5a4a, .35); FX.burst(m.x, y + .5, m.z, 0xff5a4a, 24, 6, .6, .5); sfx('boom'); if (dist(me.x, me.z, m.x, m.z) < m.r) hurtMe(m.dmg); }); break;
    case 'proj': case 'pp': {
      const mesh = projMesh(m.c, m.z2 || 1, m.a); mesh.position.set(m.x, m.y, m.z); G.scene.add(mesh);
      if (m.k === 'proj') { const o = playerById(m.to), dd = o ? dist(m.x, m.z, o.x, o.z) : 5; G.projs.push({ x: m.x, y: m.y, z: m.z, dx: 0, dz: 0, s: Math.max(8, dd / m.d), life: m.d + .2, m: mesh, c: m.c, vis: true, tp: m.to, hit: new Set() }); }
      else G.projs.push({ x: m.x, y: m.y, z: m.z, dx: m.dx, dz: m.dz, s: m.s, life: m.l, m: mesh, c: m.c, vis: true, te: m.te, hit: new Set() });
      break;
    }
    case 'lit': {
      const L = LANTERNS[m.id]; G.hostFlags[m.id] = true; G.world.setLit(m.id, true); if (mine) CO.deed({ k: 'lit', l: m.id });
      FX.column(L.x, height(L.x, L.z) + 3, L.z, 0xffe08a, 80); FX.ring(L.x, L.z, 30, 0xffd27a, 1.6); sfx('lantern');
      if (dist(me.x, me.z, L.x, L.z) < 60) { if (credit('use', m.id)) { me.c.flags['lit_' + m.id] = true; saveStore(); } G.ui.banner(t('lantern.lit', t('lan.' + m.id))); }
      break;
    }
  }
}

// ================= co-op event: Night Watch =================
function sendEv() { const ev = G.ev; net.send({ t: 'ev', w: ev.w, n: ev.n, s: ev.s, a: ev.alive }); G.ui.event(ev); }
export function startDefend() {
  if (!net.isHost) { net.send({ t: 'evs' }); return; }
  if (G.ev && G.ev.s === 'run') return;
  G.ev = { w: 0, n: DEFEND.waves.length, s: 'run', alive: 0, next: G.now + 2.5 }; sendEv(); sfx('horn');
}
function tickEvent() {
  const ev = G.ev; if (!ev || ev.s !== 'run' || ev.alive > 0 || G.now < ev.next) return;
  if (ev.w >= ev.n) { ev.s = 'done'; sendEv(); evDone(); return; }
  const [type, cnt] = DEFEND.waves[ev.w]; ev.w++; const ps = allPlayers(), n = cnt + (ps.length - 1) * 2, lvl = clamp(Math.round(ps.reduce((a, p) => a + (p.lvl || p.c.lvl), 0) / ps.length), 1, 10), l = [];
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = rand(2, 8), e = spawnTemp(type, lvl, DEFEND.x + Math.sin(a) * r, DEFEND.z + Math.cos(a) * r); e.ev = true; l.push(e); }
  ev.alive = n; net.send({ t: 'sp', l: l.map(encE) }); sendEv(); sfx('horn');
}
function evDone() { if (dist(G.me.x, G.me.z, DEFEND.x, DEFEND.z) < 90) credit('event', 'defend'); G.ui.banner(t('ev.done')); sfx('complete'); after(4, () => { if (G.ev && G.ev.s === 'done') { G.ev = null; G.ui.event(null); } }); }

// ================= multiplayer protocol =================
const myInfo = () => { const c = G.me.c; return { id: c.id, name: c.name, cls: c.cls, color: c.color, lvl: c.lvl, g: gearSig(c), carry: G.me.carry ? 1 : 0, xh: c.flags[SE.giftKey] ? 1 : 0, sk: A1.carried(c), lk: lookSig(c), pt: G.me.wolf ? 1 : 0, dc: c.dragon }; };
export const gearSig = c => SLOTS.map(k => c.equip[k] ? c.equip[k].rar + 1 : 0).join('');
function addOther(p) {
  let o = G.others.get(p.id); if (o) { if (p.dc !== o.dc) { o.dc = p.dc; if (o.dragon) { G.scene.remove(o.dragon); o.dragon = null; } } o.carry = !!p.carry; o.xh = !!p.xh; o.sparks = p.sk || 0; o.pt = !!p.pt; if ((p.lk || '') !== (o.lk || '') || p.color !== o.color) { o.lk = p.lk; o.color = p.color; redress(o, { look: o.cls, color: p.color, ...unsig(p.lk) }); G.scene.remove(o.label); o.label = MD.makePlate(o.name, o.lvl, p.color); G.scene.add(o.label); G.ui.refresh(); } if (p.g && o.g !== p.g) { o.g = p.g; G.ui.refresh(); } if (o.lvl !== p.lvl) { o.lvl = p.lvl; G.scene.remove(o.label); o.label = MD.makePlate(p.name, p.lvl, p.color); G.scene.add(o.label); } return; }
  o = { ...p, sparks: p.sk || 0, x: 0, z: 0, y: 0, ry: 0, nx: 0, nz: 7, nry: 0, hp: 1, mhp: 1, down: false, moving: false, seq: 0, fresh: true };
  o.model = MD.makeHumanoid({ look: p.cls, color: p.color, ...unsig(p.lk) }); o.lk = p.lk; o.label = MD.makePlate(p.name, p.lvl, p.color); G.scene.add(o.model, o.label); G.others.set(p.id, o);
}
function removeOther(id) { const o = G.others.get(id); if (!o) return; if (o.dragon) G.scene.remove(o.dragon); if (o.wolf) G.scene.remove(o.wolf.model); if (o.sparkM) G.scene.remove(o.sparkM); if (o.bub) G.scene.remove(o.bub); if (G.trade && G.trade.id === id) { G.trade = null; G.ui.trade(); } G.scene.remove(o.model, o.label); G.others.delete(id); }
function clearOthers() { for (const id of [...G.others.keys()]) removeOther(id); }
const roster = () => [myInfo(), ...[...G.others.values()].map(o => ({ id: o.id, name: o.name, cls: o.cls, color: o.color, lvl: o.lvl, g: o.g, carry: o.carry ? 1 : 0, xh: o.xh ? 1 : 0, sk: o.sparks || 0, lk: o.lk || '', pt: o.pt ? 1 : 0, dc: o.dc }))];
function setP(o, d) { o.nx = d[1]; o.nz = d[2]; o.nry = d[3]; o.ny = d[10] || 0; o.moving = !!d[4]; if (d[5] < o.hp - .5 && !d[7] && !o.fresh && o.model.userData.flinch) o.model.userData.flinch(); o.hp = d[5]; o.mhp = d[6]; o.down = !!d[7]; if (d[8] !== o.seq) { if (o.seq !== undefined && !o.fresh) swing(o.model, d[9], o.cls); o.seq = d[8]; } }
const meState = () => { const me = G.me; return [me.id, r2(me.x), r2(me.z), r2(me.ry), me.moving ? 1 : 0, Math.round(me.hp), me.st.hp, me.down ? 1 : 0, me.seq, me.kind, me.alt > 0 ? r2(me.y) : 0]; };
let netT = 0, lastLvl = 0, codeTries = 0;
function netTick(dt) {
  netT += dt; if (netT < .1) return; netT = 0; const me = G.me;
  { const sg = me.c.lvl + gearSig(me.c) + (me.carry ? 'c' : '') + (me.c.flags[SE.giftKey] ? 'h' : '') + A1.carried(me.c) + lookSig(me.c) + me.c.color + (me.wolf ? 'p' : '') + (me.c.dragon ?? ''); if (sg !== lastLvl) { lastLvl = sg; if (net.isHost) net.send({ t: 'roster', l: roster() }); else net.send({ t: 'info', p: myInfo() }); } }
  if (0) { if (net.isHost) net.send({ t: 'roster', l: roster() }); else net.send({ t: 'info', p: myInfo() }); }
  if (net.isHost) {
    if (!net.conns.size) return;
    const p = [meState()]; for (const o of G.others.values()) p.push([o.id, r2(o.nx), r2(o.nz), r2(o.nry), o.moving ? 1 : 0, o.hp, o.mhp, o.down ? 1 : 0, o.seq, o.kind, o.ny || 0]);
    const es = [], ps = allPlayers();
    for (const e of G.enemies.values()) { if (e.dead) continue; if (e.target || e.moving || e.hp < e.mhp || ps.some(q => dist(q.x, q.z, e.x, e.z) < 70)) es.push([e.id, r2(e.x), r2(e.z), r2(e.ry), Math.round(e.hp), e.mhp, e.ac, e.fz, e.moving ? 1 : 0, G.now < e.mkT ? e.mk : 0]); }
    net.send({ t: 's', h: r2(G.hour), d: G.day, dm: G.dim ? [G.dim.id, r2(G.dim.p)] : 0, p, e: es });
  } else net.send({ t: 'p', d: meState() });
}
function applySpawn(l) {
  for (const a of l) {
    let e = G.enemies.get(a[0]); if (!e) e = mkEnemy(a[0], a[1], a[2], a[3], a[4]);
    e.x = e.nx = a[3]; e.z = e.nz = a[4]; e.hp = a[5]; e.mhp = a[6]; e.temp = !!a[8];
    if (a[7]) { e.dead = true; e.deadT = 0; e.model.visible = false; } else e.dead = false;
  }
}
export function initNet() {
  net.on.msg = (m, conn) => {
    if (!G.me) return; const me = G.me;
    switch (m.t) {
      // ---- host side ----
      case 'hello': conn.pid = m.p.id; addOther(m.p); conn.send({ t: 'co', c: CO.co(), ask: 1 });
        { const f = { ...G.hostFlags }; for (const id in LANTERNS) if (me.c.flags['lit_' + id]) f[id] = true; conn.send({ t: 'w', h: G.hour, d: G.day, f, ev: G.ev && { w: G.ev.w, n: G.ev.n, s: G.ev.s, a: G.ev.alive } }); }
        conn.send({ t: 'sp', l: [...G.enemies.values()].map(encE) }); net.send({ t: 'roster', l: roster() }); G.ui.toast('👋 ' + t('joined', m.p.name), 'gold'); sfx('join'); G.ui.refresh(); break;
      case 'p': { const o = G.others.get(conn.pid); if (o) { o.kind = m.d[9]; setP(o, m.d); } break; }
      case 'info': addOther(m.p); net.send({ t: 'roster', l: roster() }); break;
      case 'hit': { const e = G.enemies.get(m.id); if (e) applyDamage(e, m.d, m.g ? 'guard' : conn.pid, m.e); break; }
      case 'evs': startDefend(); break;
      case 'amb': ambush(conn.pid); break;
      case 'lon': lonely(conn.pid, +m.x || 0, +m.z || 0); break;
      // ---- client side ----
      case 'w': G.hour = m.h; if (m.d !== undefined) G.day = m.d; G.hostFlags = m.f || {}; refreshLanterns(true); G.ev = m.ev ? { w: m.ev.w, n: m.ev.n, s: m.ev.s, alive: m.ev.a } : null; G.ui.event(G.ev); break;
      case 'sp': if (!net.isHost) applySpawn(m.l); break;
      case 'roster': { const ids = new Set(); for (const p of m.l) { if (p.id === me.id) continue; ids.add(p.id); addOther(p); } for (const id of [...G.others.keys()]) if (!ids.has(id)) removeOther(id); G.ui.refresh(); break; }
      case 's':
        G.hour = m.h; if (m.d !== undefined) G.day = m.d; if (m.dm !== undefined) setDim(m.dm ? { id: m.dm[0], p: m.dm[1] } : null);
        for (const d of m.p) { if (d[0] === me.id) continue; const o = G.others.get(d[0]); if (o) { o.kind = d[9]; setP(o, d); } }
        for (const a of m.e) { const e = G.enemies.get(a[0]); if (!e || e.dead) continue; e.nx = a[1]; e.nz = a[2]; e.nry = a[3]; e.hp = a[4]; e.mhp = a[5]; if (a[6] !== e.ac) { e.ac = a[6]; e.model.userData.attack(); } e.fz = a[7]; e.moving = !!a[8]; e.mk = a[9] || 0; }
        break;
      case 'die': { const e = G.enemies.get(m.id); if (e) onEnemyDeath(e); break; }
      case 'ph': hurtMe(m.d); break;
      case 'ev': G.ev = { w: m.w, n: m.n, s: m.s, alive: m.a }; G.ui.event(G.ev); if (m.s === 'done') evDone(); else if (m.a > 0 && m.w !== G.lastWave) { G.lastWave = m.w; sfx('horn'); } break;
      // ---- the Company's chronicle ----
      case 'co':
        if (m.ask) { meetCompany(m.c, conn); break; }
        if (!G.guest && m.c.id === CO.co().id) { const n = CO.co().deeds.length; if (CO.merge(m.c) && net.isHost) net.send({ t: 'co', c: CO.co() }); if (net.isHost && CO.co().deeds.length > n) G.ui.toast('📜 ' + t('co.sync', CO.co().deeds.length - n), 'gold'); }
        break;
      case 'cd': if (!G.guest && CO.addDeed(m.d)) announce(m.d); if (net.isHost) net.send(m, conn); break;
      case 'ch': if (!G.guest) CO.addCard(m.id, m.h); if (net.isHost) net.send(m, conn); break;
      // ---- both ----
      case 'fx': playFx(m.m); if (net.isHost) net.send(m, conn); break;
      case 'chat': if (net.isHost) { m.from = conn.pid; net.send(m, conn); } showChat(m); break;
      case 'tr': if (net.isHost) { m.from = conn.pid; if (m.to !== me.id) { net.sendTo(m.to, m); break; } } onTrade(m); break;
    }
  };
  net.on.leave = conn => { const o = G.others.get(conn.pid); if (!o) return; G.ui.toast(t('left', o.name)); removeOther(conn.pid); net.send({ t: 'roster', l: roster() }); G.ui.refresh(); };
  net.on.hostLost = () => { G.ui.toast(t('hostlost'), 'gold'); hostOwn(); };
  net.on.status = () => G.ui.refresh(); net.on.hosted = () => { codeTries = 0; };
  // our code is still registered (quick reload) or genuinely taken: retry a few times, then pick a new one
  net.on.codeTaken = () => { codeTries++; if (codeTries > 3) { store.set.code = newCode(); saveStore(); codeTries = 0; net.host(store.set.code); G.ui.refresh(); } else setTimeout(() => { if (G.me && net.isHost && !net.online) net.host(store.set.code); }, 2500); };
}
export function newCode() { const C = 'BDFGHJKLMNPRSTVWZ', V = 'AEIOU', p = s => s[Math.floor(Math.random() * s.length)]; return p(C) + p(V) + p(C) + p(V); }
// (re)start our own world and host it under our room code
export function hostOwn() {
  G.guest = false;
  clearOthers(); G.hostFlags = {}; G.ev = null; G.ui.event(null); buildEnemies(); refreshLanterns(true);
  if (!store.set.code) { store.set.code = newCode(); saveStore(); }
  net.host(store.set.code); G.ui.refresh();
}
export function joinWorld(code, cb) {
  net.join(code, (ok, why) => {
    if (!ok) { cb(false, why); hostOwn(); return; }
    G.guest = false;
    clearOthers(); clearEnemies(); G.hostFlags = {}; G.ev = null; net.send({ t: 'hello', p: myInfo() }); cb(true); G.ui.refresh();
  });
}

export function shutdown() {
  clearEnemies(); clearOthers(); for (const p of G.projs) G.scene.remove(p.m); G.projs.length = 0; G.timers.length = 0; SF.clear();
  if (G.me) { G.scene.remove(G.me.model); if (G.me.dragon) G.scene.remove(G.me.dragon); if (G.me.pet) G.scene.remove(G.me.pet); if (G.me.bub) G.scene.remove(G.me.bub); } G.me = null; G.near = null; G.ev = null; G.hostFlags = {}; G.trade = null;
  outdoors(); G.tRing.visible = G.arrow.visible = G.beacon.visible = false; G.ui.prompt(null); G.ui.event(null); G.ui.down(false); refreshLanterns(true);
}

// ================= master update =================
export function update(dt) {
  G.now += dt; if (!G.me) return;
  runTimers();
  if (net.isHost) { const h = G.hour + dt * 24 / 840; if (h >= 24) G.day = (G.day || 0) + 1; G.hour = h % 24; for (const e of G.enemies.values()) simEnemy(e, dt); separate(); tickEvent(); }
  updateMe(dt); updateEnemyViews(dt); updateProjs(dt); SF.update(dt); updateViews(dt); slowTick(dt); netTick(dt);
}
