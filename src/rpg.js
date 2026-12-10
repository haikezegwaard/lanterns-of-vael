// Character, stats, inventory, loot, quests, saves. No rendering in here.
import { G } from './state.js';
import { CLASSES, SKILLS, QUESTS, NPCS, MAX_LVL, MAX_RANK, xpFor, eXp, makeItem, itemStat, itemValue, reinforceCost, SLOTS, ARMOR, BAG, POTION_PRICE } from './data.js';
import { t } from './i18n.js';
import { sfx } from './audio.js';
import * as FX from './fx.js';
import { rand, pick, uid } from './util.js';

export const DIFF = { easy: { taken: .5, dealt: 1.35 }, normal: { taken: 1, dealt: 1 }, hard: { taken: 1.6, dealt: .9 } };
const KEY = 'vael.save.v1';
export let store = { chars: [], set: { lang: null, quality: 'auto', sound: true, music: true, code: null, autoEquip: true } };
export function loadStore() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.chars) { store = s; store.set = Object.assign({ quality: 'auto', sound: true, music: true, autoEquip: true }, s.set); store.chars.forEach(migrate); } } catch (e) { } return store; }
// older saves had one 'armor' slot: that piece becomes the chest piece
function migrate(c) {
  const fix = it => { if (it && it.slot === 'armor') it.slot = 'chest'; return it; };
  if (c.equip.armor !== undefined) { c.equip.chest = c.equip.armor; delete c.equip.armor; }
  for (const k of SLOTS) c.equip[k] = fix(c.equip[k]) || null; c.inv.forEach(fix);
}
export function saveStore() {
  try { if (G.me) { const c = G.me.c; if (!G.me.down) { c.x = Math.round(G.me.x); c.z = Math.round(G.me.z); } c.hour = G.hour; } localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { }
}
export function newChar(name, cls, color, diff) {
  const c = { id: uid(), name, cls, color, diff, lvl: 1, xp: 0, gold: 10, potions: 3, mats: {}, inv: [], equip: Object.fromEntries(SLOTS.map(k => [k, k === 'weapon' ? makeItem('weapon', 1, 0) : null])), quests: {}, done: {}, flags: {}, lore: [], chests: [], talents: {}, x: 0, z: 7, hour: 9 };
  store.chars.push(c); saveStore(); return c;
}
export function calcStats(c) {
  const C = CLASSES[c.cls], T = c.talents; let hp = C.hp + C.hpL * (c.lvl - 1), pow = C.pow + C.powL * (c.lvl - 1), arm = C.arm + c.lvl, crit = 5;
  for (const s of SLOTS) { const it = c.equip[s]; if (it) { hp += itemStat(it, 'hp'); pow += itemStat(it, 'pow'); arm += itemStat(it, 'arm'); crit += itemStat(it, 'crit'); } }
  hp *= 1 + .08 * (T.tough || 0); pow *= 1 + .06 * (T.might || 0);
  return { hp: Math.round(hp), pow, arm, crit, red: Math.min(.6, arm / (arm + 50 + c.lvl * 8)), spd: 7 * (1 + .03 * (T.swift || 0)), cdr: 1 - .04 * (T.swift || 0) };
}
export const rankMult = (c, k) => 1 + .2 * (c.talents[k] || 0);
export const talentPoints = c => c.lvl - 1 - Object.values(c.talents).reduce((a, b) => a + b, 0);
export function spendTalent(k) { const c = G.me.c; if (talentPoints(c) < 1 || (c.talents[k] || 0) >= MAX_RANK - (SKILLS[k] ? 1 : 0)) return; if (SKILLS[k] && c.lvl < SKILLS[k].lvl) return; c.talents[k] = (c.talents[k] || 0) + 1; refreshStats(); sfx('click'); changed(); }
export function refreshStats() { const me = G.me; me.st = calcStats(me.c); me.hp = Math.min(me.hp, me.st.hp); }
function changed() { G.hooks?.changed?.(); }

// ---- items ----
export function itemName(it) {
  if (it.u) return t('u.' + it.u) + (it.plus ? ' +' + it.plus : '');
  const cls = G.me ? G.me.c.cls : 'warrior', base = it.slot === 'weapon' ? t('wep.' + cls) : ARMOR[it.slot] ? t('g.' + it.slot + '.' + cls) : t('trk.' + it.n);
  return base + t('suf.' + it.rar + '.' + it.n) + (it.plus ? ' +' + it.plus : '');
}
export const itemScore = it => it ? itemStat(it, 'pow') * 3 + itemStat(it, 'arm') + itemStat(it, 'hp') * .3 + itemStat(it, 'crit') * 2 : -1;
export const bagFull = () => G.me.c.inv.length >= BAG;
// put a thing in the bag; with a full bag it is left behind (gear can only be sold at a shop)
function stow(it, quiet) { const c = G.me.c; if (c.inv.length >= BAG) { G.ui.toast('🎒 ' + t('bagfull', itemName(it)), 'bad'); return false; } c.inv.push(it); if (!quiet) G.ui.toast('🎁 ' + itemName(it), 'r' + it.rar); return true; }
export function addItem(it, quiet) {
  const c = G.me.c;
  if (store.set.autoEquip && itemScore(it) > itemScore(c.equip[it.slot])) { const old = c.equip[it.slot]; c.equip[it.slot] = it; refreshStats(); if (!quiet) G.ui.toast('⬆️ ' + t('equipped', itemName(it)), 'r' + it.rar); if (old) stow(old, true); changed(); return; }
  stow(it, quiet); changed();
}
export function equip(it) { const c = G.me.c, i = c.inv.indexOf(it); if (i < 0) return; const old = c.equip[it.slot]; c.inv.splice(i, 1); c.equip[it.slot] = it; if (old) c.inv.push(old); refreshStats(); sfx('equip'); changed(); }
export function unequip(slot) { const c = G.me.c, it = c.equip[slot]; if (!it) return; if (c.inv.length >= BAG) { sfx('deny'); G.ui.toast('🎒 ' + t('bag.full'), 'bad'); return; } c.equip[slot] = null; c.inv.push(it); refreshStats(); sfx('equip'); changed(); }
export function sellItem(it) { const c = G.me.c, i = c.inv.indexOf(it); if (i < 0) return; c.inv.splice(i, 1); c.gold += itemValue(it); sfx('coin'); changed(); }
export function reinforce(it) { const c = G.me.c, k = reinforceCost(it); if (it.plus >= 5 || c.gold < k.gold || (c.mats.ore || 0) < k.ore) { sfx('deny'); return false; } c.gold -= k.gold; c.mats.ore -= k.ore; it.plus++; refreshStats(); sfx('forge'); changed(); return true; }
export function buyItem(it, price) { const c = G.me.c; if (c.gold < price || c.inv.length >= BAG) { sfx('deny'); if (c.inv.length >= BAG) G.ui.toast('🎒 ' + t('bag.full'), 'bad'); return false; } c.gold -= price; sfx('coin'); const ae = store.set.autoEquip; store.set.autoEquip = false; addItem(it, true); store.set.autoEquip = ae; return true; }
export function buyPotion(n) { const c = G.me.c; if (c.gold < POTION_PRICE * n) { sfx('deny'); return; } c.gold -= POTION_PRICE * n; c.potions += n; sfx('coin'); changed(); }
export const MAT_PRICE = { herb: 2, mushroom: 3, moonpetal: 8, ore: 5 };
export function sellMats() { const c = G.me.c; let g = 0; for (const k in MAT_PRICE) { let keep = 0; for (const id in c.quests) for (const o of QUESTS[id].obj) if (o.t === 'item' && o.i === k) keep = Math.max(keep, o.n); if (k === 'ore') keep = Math.max(keep, 4); const n = Math.max(0, (c.mats[k] || 0) - keep); g += n * MAT_PRICE[k]; c.mats[k] = (c.mats[k] || 0) - n; } if (g) { c.gold += g; sfx('coin'); changed(); } return g; }
export function addMat(k, n) {
  const c = G.me.c, was = Object.keys(c.quests).filter(isReady); c.mats[k] = (c.mats[k] || 0) + n;
  let used = false; for (const id in c.quests) QUESTS[id].obj.forEach((o, i) => { if (o.t === 'item' && o.i === k && c.mats[k] <= o.n) { G.ui.toast('📜 ' + objText(id, i)); used = true; } });
  if (!used) G.ui.toast('+' + n + ' ' + t('mat.' + k));
  for (const id in c.quests) if (!was.includes(id) && isReady(id)) readyToast(id);
  changed();
}
export function addGold(n, quiet) { G.me.c.gold += n; if (!quiet) G.ui.toast('🪙 +' + n); changed(); }
export function shopStock() {
  const c = G.me.c; if (G.stock && G.stock.lvl === c.lvl) return G.stock.items;
  const arm = Object.keys(ARMOR).sort(() => Math.random() - .5).slice(0, 3);
  G.stock = { lvl: c.lvl, items: [makeItem('weapon', c.lvl, 1), ...arm.map(k => makeItem(k, c.lvl, 1)), makeItem('trinket', c.lvl, 1), makeItem(pick(SLOTS), c.lvl, 2)] }; return G.stock.items;
}

// ---- xp / loot ----
export function gainXp(n) {
  const c = G.me.c; if (c.lvl >= MAX_LVL) return; c.xp += n; let up = false;
  while (c.lvl < MAX_LVL && c.xp >= xpFor(c.lvl)) {
    c.xp -= xpFor(c.lvl); c.lvl++; up = true;
    for (const k of CLASSES[c.cls].skills) if (SKILLS[k].lvl === c.lvl) G.ui.toast('✨ ' + t('newskill', t('sk.' + k)), 'gold');
  }
  if (c.lvl >= MAX_LVL) c.xp = 0;
  if (up) { refreshStats(); G.me.hp = G.me.st.hp; G.me.en = 100; FX.column(G.me.x, G.me.y, G.me.z, 0xffe08a, 50); sfx('levelup'); G.ui.banner(t('lvlup', c.lvl), t('talentpt')); saveStore(); }
  changed();
}
export function rewardKill(e) {
  const c = G.me.c, d = e.d; gainXp(Math.round(eXp(e.type, e.lvl) * (c.diff === 'hard' ? 1.15 : 1) * (e.temp ? .5 : 1)));
  c.gold += Math.round((1 + e.lvl) * rand(.6, 1.4) * (d.boss ? 10 : 1) * (e.temp ? .3 : 1));
  if (!e.temp) {
    if (d.boss) addItem(makeItem(pick(SLOTS), e.lvl, Math.random() < .2 ? 3 : 2));
    else { const r = Math.random(); if (r < .15) { const q = Math.random(); addItem(makeItem(pick(SLOTS), e.lvl, q < .6 ? 0 : q < .88 ? 1 : q < .98 ? 2 : 3)); } else if (r < .25) { c.potions++; G.ui.toast('🧪 +1 ' + t('potion')); } }
    if (e.type === 'wisp' && c.quests.m3 && (c.mats.shard || 0) < 4 && Math.random() < .7) addMat('shard', 1);
  }
  credit('kill', e.type);
}

// ---- quests ----
export function qStatus(id) {
  const c = G.me.c, q = QUESTS[id]; if (c.quests[id]) return isReady(id) ? 'ready' : 'active';
  if (c.done[id] && !q.repeat) return 'done';
  if (q.req && !q.req.every(r => c.done[r])) return 'locked';
  if (q.type === 'bounty' && c.lvl < q.lvl) return 'locked';
  return 'avail';
}
export function objCount(id, i) { const c = G.me.c, o = QUESTS[id].obj[i]; if (o.t === 'item') return c.mats[o.i] || 0; if (o.t === 'lore') return c.lore.length; return c.quests[id] ? c.quests[id].p[i] : 0; }
export const objDone = (id, i) => objCount(id, i) >= (QUESTS[id].obj[i].n || 1);
export const isReady = id => QUESTS[id].obj.every((o, i) => objDone(id, i));
export function objText(id, i) {
  const o = QUESTS[id].obj[i], n = o.n || 1, p = Math.min(objCount(id, i), n);
  switch (o.t) {
    case 'talk': return t('o.talk', t('npc.' + o.npc));
    case 'kill': return n > 1 ? t('o.kill', t('e.' + o.e), p, n) : t('o.kill1', t('e.' + o.e));
    case 'item': return t('o.item', t('mat.' + o.i), p, n);
    case 'use': return t('o.use.' + o.o);
    case 'lore': return t('o.lore', p, n);
    default: return t('o.ev.' + o.ev);
  }
}
function readyToast(id) { G.ui.toast('✅ ' + t('qready', t('q.' + id + '.name')), 'gold'); sfx('ready'); }
export function accept(id) { const c = G.me.c; c.quests[id] = { p: QUESTS[id].obj.map(() => 0) }; c.track = id; G.ui.toast('📜 ' + t('qaccept', t('q.' + id + '.name')), 'gold'); sfx('quest'); if (isReady(id)) readyToast(id); changed(); saveStore(); }
export function abandon(id) { delete G.me.c.quests[id]; changed(); }
export function canUse(key) { const c = G.me.c; for (const id in c.quests) { const q = QUESTS[id]; for (let i = 0; i < q.obj.length; i++) { const o = q.obj[i]; if (o.t === 'use' && o.o === key && !objDone(id, i)) return o.last && !q.obj.every((o2, j) => j === i || objDone(id, j)) ? 'blocked' : 'ok'; } } return null; }
export function credit(type, key, n = 1) {
  const c = G.me.c; let any = false;
  for (const id in c.quests) {
    const q = QUESTS[id];
    q.obj.forEach((o, i) => {
      if (o.t !== type || (o.e || o.npc || o.o || o.ev) !== key) return;
      if (o.last && !q.obj.every((o2, j) => j === i || objDone(id, j))) return;
      const st = c.quests[id], need = o.n || 1; if (st.p[i] >= need) return;
      const was = isReady(id); st.p[i] = Math.min(need, st.p[i] + n); any = true;
      G.ui.toast('📜 ' + objText(id, i)); if (!was && isReady(id)) readyToast(id);
    });
  }
  if (any) changed(); return any;
}
export function rewardOf(id) { const q = QUESTS[id], c = G.me.c; return { xp: q.rw.xp || Math.round(q.rw.xpL * c.lvl), gold: q.rw.gold || 0, potions: q.rw.potions || 0, item: q.rw.item }; }
export function complete(id) {
  const c = G.me.c, q = QUESTS[id]; if (!c.quests[id] || !isReady(id)) return;
  for (const o of q.obj) if (o.t === 'item') c.mats[o.i] -= o.n;
  delete c.quests[id]; c.done[id] = (c.done[id] || 0) + 1; if (c.track === id) c.track = null;
  const r = rewardOf(id); c.gold += r.gold; c.potions += r.potions; if (q.rw.flag) c.flags[q.rw.flag] = true;
  if (r.item) addItem(makeItem(r.item[0], Math.max(q.lvl, c.lvl), r.item[1], r.item[2]));
  G.ui.toast('🏆 ' + t('qdone', t('q.' + id + '.name')), 'gold'); sfx('complete'); FX.column(G.me.x, G.me.y, G.me.z, 0x9ad0ff, 30);
  gainXp(r.xp); changed(); saveStore();
}
// quests an NPC can offer / is involved in: [{id, st}]
export function npcQuests(npc) { const out = []; for (const id in QUESTS) { if (QUESTS[id].giver !== npc) continue; const st = qStatus(id); if (st !== 'done' && st !== 'locked') out.push({ id, st }); } const ord = { ready: 0, avail: 1, active: 2 }; return out.sort((a, b) => ord[a.st] - ord[b.st]); }
export function npcMarker(npc) { const q = npcQuests(npc); if (q.some(x => x.st === 'ready')) return '?'; if (q.some(x => x.st === 'avail')) return '!'; const c = G.me.c; for (const id in c.quests) if (QUESTS[id].obj.some((o, i) => o.t === 'talk' && o.npc === npc && !objDone(id, i))) return '?'; return q.length ? '.' : null; }
// where should the guide arrow point for a quest
export function questTarget(id) {
  const q = QUESTS[id]; if (!G.me.c.quests[id]) return null;
  if (isReady(id)) { const n = NPCS[q.giver]; return { x: n.x, z: n.z }; }
  for (let i = 0; i < q.obj.length; i++) { if (objDone(id, i)) continue; const o = q.obj[i]; if (o.last && !q.obj.every((o2, j) => j === i || objDone(id, j))) continue; if (o.t === 'talk') { const n = NPCS[o.npc]; return { x: n.x, z: n.z }; } if (o.at) return { x: o.at[0], z: o.at[1] }; }
  return null;
}
export function trackedQuest() { const c = G.me.c; if (c.track && c.quests[c.track]) return c.track; const ids = Object.keys(c.quests); return ids.find(i => QUESTS[i].type === 'main') || ids[0] || null; }
