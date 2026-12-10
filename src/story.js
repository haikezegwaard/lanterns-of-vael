// The story layer: the decisions inside the main quests, what villagers tell a hero they trust, gifts, rumours,
// clues about who opened the door of the Great Lantern, and the Company's verdict. No rendering in here.
import { G } from './state.js';
import { QUESTS, CHOICES, VIRTUES, LIKES, CHESTS, LORE, NPCS, LANTERNS, makeItem } from './data.js';
import { t } from './i18n.js';
import { sfx } from './audio.js';
import * as CO from './company.js';
import * as R from './rpg.js';
import { regionAt } from './game.js';

const me = () => G.me.c, nm = id => t('npc.' + id);
const innocents = () => CO.SUSPECTS.filter(x => x !== CO.culprit());

// ---- decisions in the main quests ----
export const canChoose = q => !!CHOICES[q] && !CO.how(q);
// a way is open when the party is strong enough in it; the way the party is best at is always open, so there is never no choice
export const options = q => { const have = Object.keys(VIRTUES).map(k => R.partyVirtue(k)), top = Math.max(...have); return Object.keys(VIRTUES).map((k, i) => ({ k, need: CHOICES[q].need, ok: have[i] >= CHOICES[q].need || have[i] === top })); };
export function addClue(id) { const c = me(); if (!c.clues.includes(id)) { c.clues.push(id); G.ui.toast('🔎 ' + clueText(id), 'gold'); } }
export function clueText(id) {
  const [i1, i2] = innocents(), cu = CO.culprit(), [k, who] = id.split(':');
  switch (k) {
    case 'ca': return t('cl.ca', nm(i1)); case 'cb': return t('cl.cb', nm(i2)); case 'cc': return t('cl.cc', t('cl.trait.' + cu)); case 'cd': return t('cl.cd', nm(cu));
    case 'ti': return t('cl.ti', nm(who)); case 'tg': return t('cl.tg', nm(who)); case 'roos': return t('cl.roos', nm(i1), nm(i2)); default: return t('cl.' + k);
  }
}
// take the decision for the whole Company; returns the text of what follows (null if someone else was first)
export function decide(q, k) {
  if (!canChoose(q)) return null; const c = me();
  CO.deed({ k: 'q', x: 'q:' + q, h: k }); R.addVirtue(k, 1); sfx('quest');
  const lvl = Math.max(c.lvl, QUESTS[q].lvl), f = {
    m1: { clever: () => addClue('c0') },
    m2: { clever: () => { addClue('ca'); R.gainXp(150); } },
    m3: { brave: () => R.addItem(makeItem('trinket', lvl, 3)), kind: () => R.addTrust('wil', 3), clever: () => { addClue('cb'); if (c.mats.moonpetal > 0) c.mats.moonpetal--; } },
    m4: { brave: () => R.addGold(150), kind: () => { c.flags.pet = 1; }, clever: () => { R.addTrust('tobias', 4); addClue('cc'); } },
    m5: { brave: () => R.addItem(makeItem('weapon', lvl, 3, 'oath')), kind: () => R.refreshStats(), clever: () => addClue('cd') },
  }[q][k];
  if (f) f(); G.hooks.changed(); R.saveStore(); return t('out.' + q + '.' + k, c.name);
}
// what the giver tells a hero who was away when the Company finished a main quest
export function tale(q) { const d = CO.doneBy(q)[0], h = CO.how(q); return t('told.text', me().name, CO.names(d ? d.w : [], null), t('q.' + q + '.name')) + (h ? ' ' + t('told.how', t('ch.' + q + '.' + h)) : ''); }

// ---- conversations ----
export function greeting(npc) {
  const c = me(), giver = q => QUESTS[q] && QUESTS[q].giver, news = CO.news(npc, giver, c.heard)[0];
  if (news) { c.heard[news.i] = 1; return t('mem.done', CO.names(news.w, c.id) || CO.heroName(news.by), t('q.' + news.q + '.name')); }
  const tog = CO.co().deeds.find(d => d.k === 'done' && giver(d.q) === npc && d.w.length > 1 && d.w.includes(c.id) && !c.heard[d.i]);
  if (tog && Math.random() < .5) { c.heard[tog.i] = 1; return t('mem.you', CO.names(tog.w, c.id), t('q.' + tog.q + '.name')); }
  const h = R.hearts(npc), k = 'npc.' + npc + (h >= 4 ? '.hi3' : h >= 2 ? '.hi2' : '.hi'), s = t(k, c.name); return s === k ? t('npc.' + npc + '.hi', c.name) : s;
}
// the next part of a villager's own story: { n, text, ask: [[way, label]...] } or { locked: true } or null (nothing left / no story)
export function talk(npc) {
  const c = me(), n = (c.talk[npc] || 0) + 1; if (n > 3 || t('tk.' + npc + '.1') === 'tk.' + npc + '.1') return null; if (R.hearts(npc) < n) return { locked: true };
  if (n === 2) return { n, text: t('tk.' + npc + '.2'), ask: [['brave', 'b'], ['kind', 'k'], ['clever', 'c']].map(([w, s]) => [w, t('tk.' + npc + '.2' + s)]) };
  if (n === 1) return { n, text: t('tk.' + npc + '.1') };
  const guilty = CO.culprit() === npc, [i1, i2] = innocents();
  return { n, text: npc === 'roos' ? t('tk.roos.3', nm(i1), nm(i2)) : t('tk.' + npc + (guilty ? '.3g' : '.3'), c.name), clue: npc === 'mara' ? 'c0' : CO.SUSPECTS.includes(npc) ? (guilty ? 'tg:' : 'ti:') + npc : npc };
}
// hearing a part (for part 2: giving an answer in one of the three ways); returns the villager's reaction, if any
export function heard(npc, part, way) {
  const c = me(); c.talk[npc] = part.n; let say = null;
  if (part.n === 2 && way) { R.addVirtue(way, 1); const like = R.likes(npc, way); R.addTrust(npc, like ? 2 : 1); say = like ? t('tk.like', nm(npc)) : t('tk.ok'); } else R.addTrust(npc, 1, true);
  if (part.clue) addClue(part.clue); R.saveStore(); return say;
}
// gifts: things gathered in the wild; each villager has a favourite. A few per visit.
export const GIFTS = ['herb', 'mushroom', 'moonpetal', 'ore'];
export function gift(npc, mat) {
  const c = me(), g = c.gift[npc] && Date.now() - c.gift[npc].t < 6e5 ? c.gift[npc] : (c.gift[npc] = { t: Date.now(), n: 0 });
  if (g.n >= 2) return t('gift.day'); if (!(c.mats[mat] > 0)) return t('gift.none');
  c.mats[mat]--; g.n++; const like = (LIKES[npc] || [])[0] === mat; R.addTrust(npc, like ? 2 : 1); sfx(like ? 'ready' : 'click'); R.saveStore(); return t(like ? 'gift.like' : 'gift.ok', nm(npc));
}
// rumours: a trusted hero hears where things are hidden (one rumour per heart)
const DIR = (x, z) => 'dir.' + ((Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8);
export function rumourText(r) { const [x, z] = (r.k === 'chest' ? CHESTS : LORE)[r.i]; return t('rum.' + r.k, t('reg.' + regionAt(x, z)), t(DIR(x, z))); }
export const rumourOpen = r => r.k === 'chest' ? !me().chests.includes(r.i) : !me().lore.includes(r.i);
export function rumour(npc) {
  const c = me(), key = npc + ':r', given = c.talk[key] || 0; if (given >= R.hearts(npc)) return null;
  const has = (k, i) => c.rum.some(r => r.k === k && r.i === i); let r = null;
  for (let i = 0; i < CHESTS.length && !r; i++) { const j = (i + npc.length * 3) % CHESTS.length; if (!c.chests.includes(j) && !has('chest', j)) r = { k: 'chest', i: j }; }
  for (let i = 0; i < LORE.length && !r; i++) if (!c.lore.includes(i) && !has('lore', i)) r = { k: 'lore', i };
  if (!r) return null; c.rum.push(r); c.talk[key] = given + 1; R.saveStore(); return rumourText(r);
}
// a rumoured thing is close by?
export function rumourNear() { const c = me(), p = G.me; for (const r of c.rum) { if (r.near || !rumourOpen(r)) continue; const [x, z] = (r.k === 'chest' ? CHESTS : LORE)[r.i]; if (Math.hypot(p.x - x, p.z - z) < 26) { r.near = 1; return true; } } return false; }

// ---- the open door: the Company names who did it, and what becomes of them ----
// Fenna, the guide: what are we doing, why, and where is it. Any hero can ask her, anywhere (the quest panel) or face to face.
export function guide() {
  const c = me(), P = G.me, px = P.inside ? P.inside.ox : P.x, pz = P.inside ? P.inside.oz : P.z, out = [];
  const where = (x, z) => { const d = Math.hypot(x - px, z - pz); return d < 14 ? t('gd.near') : t('gd.where', t(DIR(x - px, z - pz)), t('reg.' + regionAt(x, z)), Math.round(d / 10) * 10); };
  if (G.dim) { const L = LANTERNS[G.dim.id]; out.push(t('gd.dim', t('lan.' + G.dim.id)) + ' ' + where(L.x, L.z)); }
  const id = R.trackedQuest();
  if (id) { const q = QUESTS[id], nm_ = t('q.' + id + '.name');
    if (R.isReady(id)) { const n = NPCS[q.giver]; out.push(t('gd.ready', nm_, nm(q.giver)) + ' ' + where(n.x > 300 ? 17 : n.x, n.x > 300 ? -14 : n.z)); }
    else { const i = q.obj.findIndex((o, k) => !R.objDone(id, k)), key = 'gd.' + id + '.' + i, tg = q.obj[i].at; out.push((t(key) !== key ? t(key) : t('gd.do', nm_, R.objText(id, i))) + (tg ? ' ' + where(tg[0], tg[1]) : '')); } }
  else { let best = null; for (const n in NPCS) for (const q of R.npcQuests(n)) if (q.st !== 'active' && (!best || QUESTS[q.id].type === 'main')) best = { n, q }; out.push(best ? t('gd.ask', nm(best.n)) + ' ' + where(NPCS[best.n].x > 300 ? 17 : NPCS[best.n].x, NPCS[best.n].x > 300 ? -14 : NPCS[best.n].z) : t('gd.free')); }
  // a villager who would tell more if they knew you better
  let hint = null; for (const qid in QUESTS) { const q = QUESTS[qid]; if (!q.trust || c.done[qid] || c.quests[qid] || (q.req && !q.req.every(r => c.done[r]))) continue; const hv = R.hearts(q.trust[0]); if (hv < q.trust[1] && (!hint || hv > hint.h)) hint = { n: q.trust[0], h: hv }; }
  if (hint && !id && !G.dim) out.push(t('gd.trust', nm(hint.n)));
  return out.join(' ');
}
export const verdictOpen = () => CO.lit('crest') && !CO.choice('verdict');
export function judge(who, h) {
  if (!verdictOpen()) return null; const c = me(), cu = CO.culprit(), right = who === cu;
  CO.deed({ k: 'q', x: 'verdict', who, h }); R.addVirtue(h, 2);
  if (!right) c.trust[who] = 0; else if (h === 'kind') { c.trust[cu] = 20; R.addItem(makeItem('trinket', c.lvl, 3)); } else if (h === 'clever') R.addGold(250);
  G.hooks.changed(); R.saveStore(); return (right ? t('rk.right.' + h, nm(who)) : t('rk.wrong', nm(who), nm(cu))) + ' ' + t(right ? 'mo.says' : 'mo.letter', nm(cu)) + ' ' + t('mo.' + cu);
}
