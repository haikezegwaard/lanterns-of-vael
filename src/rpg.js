// Character, stats, inventory, loot, quests, saves. No rendering in here.
import { G } from './state.js';
import { CLASSES, SKILLS, QUESTS, NPCS, MAX_LVL, ATTRS, START_PTS, LVL_PTS, ORIGINS, TREES, TREE_NEED, xpFor, eXp, makeItem, itemStat, itemValue, reinforceCost, SLOTS, ARMOR, BAG, POTION_PRICE } from './data.js';
import { t } from './i18n.js';
import * as CO from './company.js';
import * as SE from './christmas.js';
import { HEARTS, LIKES, LANTERNS } from './data.js';
import { sfx } from './audio.js';
import * as FX from './fx.js';
import { rand, pick, uid } from './util.js';

export const DIFF = { easy: { taken: .5, dealt: 1.35 }, normal: { taken: 1, dealt: 1 }, hard: { taken: 1.6, dealt: .9 } };
const KEY = 'vael.save.v1';
export let store = { chars: [], set: { lang: null, quality: 'auto', sound: true, music: true, code: null, autoEquip: true } };
export function loadStore() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.chars) { store = s; store.set = Object.assign({ quality: 'auto', sound: true, music: true, autoEquip: true }, s.set); store.chars.forEach(migrate); } } catch (e) { } CO.bind(store, saveStore); return store; }
// talent id -> { cls, path, i, ic, max, eff }
export const TAL = {}; for (const cls in TREES) for (const path in TREES[cls]) TREES[cls][path].forEach(([id, ic, max, eff], i) => { TAL[id] = { cls, path, i, ic, max, eff }; });
// older saves: one 'armor' slot becomes the chest piece; the old flat talents are refunded and attribute points handed out
// what a hero carries for the story: the three ways, trust per villager, what they have been told
function story(c) { c.vir = Object.assign({ brave: 0, kind: 0, clever: 0 }, c.vir); for (const k of ['trust', 'heard', 'talk', 'gift']) c[k] = c[k] || {}; c.rum = c.rum || []; c.clues = c.clues || []; return c; }
function migrate(c) {
  const fix = it => { if (it && it.slot === 'armor') it.slot = 'chest'; return it; };
  if (c.equip.armor !== undefined) { c.equip.chest = c.equip.armor; delete c.equip.armor; }
  for (const k of SLOTS) c.equip[k] = fix(c.equip[k]) || null; c.inv.forEach(fix);
  if (!c.attr) { c.attr = {}; c.auto = true; }
  story(c);
  if (Object.keys(c.talents || {}).some(k => !TAL[k] || TAL[k].cls !== c.cls)) c.talents = {};
  if (c.auto) autoSpend(c);
}
export function saveStore() {
  try { if (G.me) { const c = G.me.c; if (!G.me.down) { const rm = G.me.inside; c.x = Math.round(rm ? rm.ox : G.me.x); c.z = Math.round(rm ? rm.oz : G.me.z); } c.hour = G.hour; c.day = G.day || 0; } localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { }
}
// o: { origin, attr: {str: n, ...} points placed at creation, auto: let the game place points on level-up }
export function newChar(name, cls, color, diff, o = {}) {
  const c = { id: uid(), name, cls, color, diff, lvl: 1, xp: 0, gold: 10, potions: 3, mats: {}, inv: [], equip: Object.fromEntries(SLOTS.map(k => [k, k === 'weapon' ? makeItem('weapon', 1, 0) : null])), quests: {}, done: {}, flags: {}, lore: [], chests: [], talents: {}, attr: { ...(o.attr || {}) }, origin: o.origin || null, auto: !!o.auto, x: 0, z: 7, hour: 9 };
  if (c.auto) autoSpend(c);
  story(c); store.chars.push(c); saveStore(); return c;
}
// ---- attributes ----
export const attrOf = (c, k) => CLASSES[c.cls].attr[k] + (c.attr[k] || 0) + (c.origin && ORIGINS[c.origin].a === k ? 2 : 0);
export const attrPoints = c => START_PTS + LVL_PTS * (c.lvl - 1) - ATTRS.reduce((a, k) => a + (c.attr[k] || 0), 0);
export function spendAttr(k) { const c = G.me.c; if (attrPoints(c) < 1) return; c.attr[k] = (c.attr[k] || 0) + 1; refreshStats(); sfx('click'); changed(); }
// the recommended spread: two points in the class's main attribute for every one in its second
export function recAttr(cls, n, have = {}) { const [a, b] = CLASSES[cls].rec, out = { ...have }; for (let i = 0; i < n; i++) { const k = (out[a] || 0) <= 2 * (out[b] || 0) ? a : b; out[k] = (out[k] || 0) + 1; } return out; }
// ---- talents ----
export const pathPts = (c, path) => TREES[c.cls][path].reduce((a, n) => a + (c.talents[n[0]] || 0), 0);
export const talentPoints = c => c.lvl - 1 - Object.values(c.talents).reduce((a, b) => a + b, 0);
export function canLearn(c, id) { const T = TAL[id]; return T && T.cls === c.cls && talentPoints(c) > 0 && (c.talents[id] || 0) < T.max && pathPts(c, T.path) >= TREE_NEED[T.i]; }
export function spendTalent(id) { const c = G.me.c; if (!canLearn(c, id)) return; c.talents[id] = (c.talents[id] || 0) + 1; refreshStats(); sfx('click'); changed(); }
export function resetTalents() { G.me.c.talents = {}; refreshStats(); sfx('click'); changed(); }
// "choose for me": attributes by the recommended spread, talents down the first path, then the second, then the third
export function autoSpend(c) {
  const n = attrPoints(c); if (n > 0) c.attr = recAttr(c.cls, n, c.attr);
  for (let g = 0; g < 40 && talentPoints(c) > 0; g++) { let did = false; for (const path in TREES[c.cls]) { for (const [id] of TREES[c.cls][path]) if (canLearn(c, id)) { c.talents[id] = (c.talents[id] || 0) + 1; did = true; break; } if (did) break; } if (!did) break; }
}
export function calcStats(c) {
  const C = CLASSES[c.cls], A = {}; for (const k of ATTRS) A[k] = attrOf(c, k);
  const T = { hp: 0, pow: 0, crit: 0, critd: 0, spd: 0, cdr: 0, arm: 0, en: 0, heal: 0, leech: 0, aura: 0, combo: 0, frz: 0, rootd: 0, second: 0, multi: 0, ward: 0, echo: 0, revive: 0 };
  for (const id in c.talents) { const tl = TAL[id]; if (tl) for (const k in tl.eff) T[k] = (T[k] || 0) + tl.eff[k] * c.talents[id]; }
  let hp = C.hp + C.hpL * (c.lvl - 1), pow = C.pow + C.powL * (c.lvl - 1), arm = C.arm + c.lvl + A.str * .8, crit = 2 + A.agi * .6;
  for (const s of SLOTS) { const it = c.equip[s]; if (it) { hp += itemStat(it, 'hp'); pow += itemStat(it, 'pow'); arm += itemStat(it, 'arm'); crit += itemStat(it, 'crit'); } }
  hp *= (1 + .025 * A.vit) * (1 + T.hp) * (CO.how('m5') === 'kind' ? 1.05 : 1); pow *= (1 + .02 * A[C.main]) * (1 + T.pow); arm *= 1 + T.arm;
  return { ...T, A, hp: Math.round(hp), pow, arm, crit: Math.round((crit + T.crit) * 10) / 10, critd: 1.8 + T.critd, red: Math.min(.6, arm / (arm + 50 + c.lvl * 8)),
    spd: 7 * (1 + .004 * A.agi + T.spd + (c.origin === 'hunt' ? .05 : 0)), cdr: Math.max(.6, 1 - T.cdr), en: 100 + 2 * A.mag, enr: 10 * (1 + .012 * A.mag + T.en), regen: .06 * (1 + .02 * A.vit) };
}
export const rankMult = (c, k) => 1 + (G.me && G.me.c === c ? G.me.st['sk_' + k] || 0 : 0);
export const skillCd = k => SKILLS[k].cd * G.me.st.cdr * (1 - (G.me.st['cd_' + k] || 0));
export function refreshStats() { const me = G.me; me.st = calcStats(me.c); me.hp = Math.min(me.hp, me.st.hp); me.en = Math.min(me.en, me.st.en); }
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
  const c = G.me.c; if (c.lvl >= MAX_LVL) return; c.xp += Math.round(n * (c.origin === 'book' ? 1.08 : 1)); let up = false;
  while (c.lvl < MAX_LVL && c.xp >= xpFor(c.lvl)) {
    c.xp -= xpFor(c.lvl); c.lvl++; up = true;
    for (const k of CLASSES[c.cls].skills) if (SKILLS[k].lvl === c.lvl) G.ui.toast('✨ ' + t('newskill', t('sk.' + k)), 'gold');
  }
  if (c.lvl >= MAX_LVL) c.xp = 0;
  if (up) { if (c.auto) autoSpend(c); refreshStats(); G.me.hp = G.me.st.hp; G.me.en = G.me.st.en; FX.column(G.me.x, G.me.y, G.me.z, 0xffe08a, 50); sfx('levelup'); G.ui.banner(t('lvlup', c.lvl), t(c.auto ? 'lvlauto' : 'talentpt')); saveStore(); }
  changed();
}
export function rewardKill(e) {
  const c = G.me.c, d = e.d; gainXp(Math.round(eXp(e.type, e.lvl) * (c.diff === 'hard' ? 1.15 : 1) * (e.temp ? .5 : 1)));
  c.gold += Math.round((1 + e.lvl) * rand(.6, 1.4) * (d.boss ? 10 : 1) * (e.temp ? .3 : 1) * (c.origin === 'forge' ? 1.1 : 1));
  if (!e.temp) {
    if (d.boss) addItem(makeItem(pick(SLOTS), e.lvl, Math.random() < .2 ? 3 : 2));
    else { const r = Math.random(); if (r < .15) { const q = Math.random(); addItem(makeItem(pick(SLOTS), e.lvl, q < .6 ? 0 : q < .88 ? 1 : q < .98 ? 2 : 3)); } else if (r < .25) { c.potions++; G.ui.toast('🧪 +1 ' + t('potion')); } }
    if (e.type === 'wisp' && c.quests.m3 && (c.mats.shard || 0) < 4 && Math.random() < .7) addMat('shard', 1);
  }
  credit('kill', e.type);
}

// ---- quests ----
export function qStatus(id) {
  const c = G.me.c, q = QUESTS[id];
  if (q.season && !SE.WINTER) return 'locked'; // seasonal quests exist only in their season
  if (q.type === 'main' && !c.done[id] && CO.doneBy(id).length) return 'told'; // the Company already did this without me: the giver tells the tale
  if (c.quests[id]) return isReady(id) ? 'ready' : 'active';
  if (c.done[id] && !q.repeat) return 'done';
  if (q.req && !q.req.every(r => c.done[r])) return 'locked';
  if (q.trust && hearts(q.trust[0]) < q.trust[1]) return 'locked'; // a villager's own story opens when they trust you
  if (q.type === 'bounty' && c.lvl < q.lvl) return 'locked';
  return 'avail';
}
export function objCount(id, i) { const c = G.me.c, o = QUESTS[id].obj[i]; if (o.t === 'item') return c.mats[o.i] || 0; if (o.t === 'lore') return c.lore.length; if (o.t === 'orn') return SE.count(); return c.quests[id] ? c.quests[id].p[i] : 0; }
export const objDone = (id, i) => objCount(id, i) >= (QUESTS[id].obj[i].n || 1);
export const isReady = id => QUESTS[id].obj.every((o, i) => objDone(id, i));
export function objText(id, i) {
  const o = QUESTS[id].obj[i], n = o.n || 1, p = Math.min(objCount(id, i), n);
  switch (o.t) {
    case 'talk': return t('o.talk', t('npc.' + o.npc));
    case 'kill': return n > 1 ? t('o.kill', t('e.' + o.e), p, n) : t('o.kill1', t('e.' + o.e));
    case 'item': return t('o.item', t('mat.' + o.i), p, n);
    case 'use': return t('o.use.' + o.o, p, n);
    case 'lore': return t('o.lore', p, n);
    case 'orn': return t('o.orn', p, n);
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
  if (!q.repeat) { CO.deed({ k: 'done', q: id }); if (q.giver !== 'board') addTrust(q.giver, 3, true); }
  const r = rewardOf(id); c.gold += r.gold; c.potions += r.potions; if (q.rw.flag) c.flags[q.rw.flag] = true;
  if (r.item) addItem(makeItem(r.item[0], Math.max(q.lvl, c.lvl), r.item[1], r.item[2]));
  G.ui.toast('🏆 ' + t('qdone', t('q.' + id + '.name')), 'gold'); sfx('complete'); FX.column(G.me.x, G.me.y, G.me.z, 0x9ad0ff, 30);
  gainXp(r.xp); changed(); saveStore();
}
// the Company finished a main quest while this hero was away: hear the tale, share in a part of the reward, and move on with the story
export function tell(id) {
  const c = G.me.c, q = QUESTS[id]; if (c.done[id]) return; delete c.quests[id]; c.done[id] = 1; if (c.track === id) c.track = null; if (q.rw.flag) c.flags[q.rw.flag] = true;
  for (const o of q.obj) if (o.t === 'use' && LANTERNS[o.o]) c.flags['lit_' + o.o] = true;
  sfx('complete'); gainXp(Math.round((q.rw.xp || 0) * .5)); changed(); saveStore();
}
// ---- the three ways, and trust ----
export const hearts = (npc, c = G.me.c) => { const p = c.trust[npc] || 0; let n = 0; while (n < 5 && p >= HEARTS[n]) n++; return n; };
export function addTrust(npc, pts, quiet) {
  const c = G.me.c, was = hearts(npc); c.trust[npc] = Math.max(0, (c.trust[npc] || 0) + pts); const now = hearts(npc);
  if (now > was && !quiet) { G.ui.toast('♥ ' + t('trust.up', t('npc.' + npc)), 'gold'); sfx('ready'); } else if (now > was) G.ui.toast('♥ ' + t('trust.up', t('npc.' + npc)), 'gold');
  CO.card(c); changed();
}
export function addVirtue(k, n = 1) { const c = G.me.c; c.vir[k] = (c.vir[k] || 0) + n; G.ui.toast(t('vir.up', t('vir.' + k)), 'gold'); CO.card(c); changed(); }
// a villager warms to the kind of hero they like
export const likes = (npc, k) => (LIKES[npc] || [])[1] === k;
// how strong the party is in one of the three ways: the best of the heroes who are present
export function partyVirtue(k) { let v = G.me.c.vir[k] || 0; for (const o of G.others.values()) { const h = CO.hero(o.id); if (h && h.v && Math.hypot(o.x - G.me.x, o.z - G.me.z) < 45) v = Math.max(v, h.v[k] || 0); } return v; }
// prices: friends pay less; a shop whose keeper was sent away, or wrongly accused, charges more
export function priceMul(npc) { const v = CO.verdict(); let m = 1 - .04 * hearts(npc); if (v) { if (v.gone && v.culprit === npc) m += .25; if (!v.right && v.d.who === npc) m += .25; if (v.forgiven && v.culprit === npc) m -= .15; } return Math.max(.5, m); }
// a hero steps into the world: what they already did before the Company kept a chronicle is written into it
export function enterWorld(c) {
  for (const id in LANTERNS) if (c.flags['lit_' + id] && !CO.lit(id)) CO.deed({ k: 'lit', l: id });
  for (const id in c.done) if (QUESTS[id] && !QUESTS[id].repeat && !CO.doneBy(id).some(d => d.by === c.id)) CO.deed({ k: 'done', q: id });
  CO.card(c);
}
// quests an NPC can offer / is involved in: [{id, st}]
export function npcQuests(npc) { const out = []; for (const id in QUESTS) { if (QUESTS[id].giver !== npc) continue; const st = qStatus(id); if (st !== 'done' && st !== 'locked') out.push({ id, st }); } const ord = { told: -1, ready: 0, avail: 1, active: 2 }; return out.sort((a, b) => ord[a.st] - ord[b.st]); }
export function npcMarker(npc) { const q = npcQuests(npc); if (q.some(x => x.st === 'ready' || x.st === 'told')) return '?'; if (q.some(x => x.st === 'avail')) return '!'; const c = G.me.c; for (const id in c.quests) if (QUESTS[id].obj.some((o, i) => o.t === 'talk' && o.npc === npc && !objDone(id, i))) return '?'; return q.length ? '.' : null; }
// where should the guide arrow point for a quest
// where a villager is for the guide arrow: indoors they are found through their front door
const npcAt = id => { const o = G.npcs && G.npcs[id]; if (!o) return NPCS[id]; return { x: o.x, z: o.z, rm: o.in ? o.home.rm : null }; };
export function questTarget(id) {
  const p = questSpot(id), rm = G.me.inside; if (!p) return p;
  if (p.rm) return p.rm === rm ? p : rm ? { x: rm.x, z: rm.z + rm.d / 2 - .7 } : { x: p.rm.dx, z: p.rm.dz };
  return rm ? { x: rm.x, z: rm.z + rm.d / 2 - .7 } : p;
}
function questSpot(id) {
  const q = QUESTS[id]; if (!G.me.c.quests[id]) return null;
  if (isReady(id)) return npcAt(q.giver);
  for (let i = 0; i < q.obj.length; i++) { if (objDone(id, i)) continue; const o = q.obj[i]; if (o.last && !q.obj.every((o2, j) => j === i || objDone(id, j))) continue; if (o.t === 'talk') return npcAt(o.npc); if (o.at) return { x: o.at[0], z: o.at[1] }; }
  return null;
}
export function trackedQuest() { const c = G.me.c; if (c.track && c.quests[c.track]) return c.track; const ids = Object.keys(c.quests); return ids.find(i => QUESTS[i].type === 'main') || ids[0] || null; }
