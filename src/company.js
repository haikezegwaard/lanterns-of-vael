// The Company: the family of heroes that shares one world.
// Every device keeps its own copy of the Company's chronicle: a list of deeds that only ever grows, plus one card per hero
// (who they are, what kind of hero they have become, who trusts them). Whenever two devices meet, the copies are combined:
// deeds are united, the newest card per hero wins, and where two deeds decide the same thing the earlier one stands.
// The state of the world (which Lanterns burn, what was decided, who is remembered for what) is read from the chronicle.
import { G } from './state.js';
import { uid } from './util.js';

let S = null, save = () => { }, idx = null;
export const hooks = { deed: null, card: null, changed: null }; // set by the game: send to friends / refresh the world

export function bind(store, saveFn) { S = store; save = saveFn; if (!S.co) S.co = { id: uid() + uid(), name: null, deeds: [], heroes: {} }; idx = null; }
export const co = () => S.co;
function index() {
  if (idx) return idx; idx = { x: {}, lit: {}, done: {} };
  for (const d of [...S.co.deeds].sort((a, b) => a.t - b.t || (a.i < b.i ? -1 : 1))) {
    if (d.x && !idx.x[d.x]) idx.x[d.x] = d; // the first decision stands
    if (d.k === 'lit') idx.lit[d.l] = d; if (d.k === 'done') (idx.done[d.q] || (idx.done[d.q] = [])).push(d);
  }
  return idx;
}
// who of the party stands close enough to share in a deed
export function present() { const me = G.me, ids = [me.id]; for (const o of G.others.values()) if (Math.hypot(o.x - me.x, o.z - me.z) < 45) ids.push(o.id); return ids; }
// write a deed into the chronicle. d.x = a decision that can be taken only once: if it was already taken, that earlier deed is returned.
export function deed(d) {
  if (d.x && index().x[d.x]) return index().x[d.x];
  const e = { i: uid(), t: Date.now(), by: G.me.id, w: present(), ...d }; S.co.deeds.push(e); idx = null; save();
  if (hooks.deed) hooks.deed(e); if (hooks.changed) hooks.changed(); return e;
}
// this hero's card: seen by the rest of the Company, remembered by the villagers
export function card(c, extra) {
  const h = { t: Date.now(), name: c.name, cls: c.cls, color: c.color, lvl: c.lvl, v: { ...c.vir }, tr: { ...c.trust }, ...extra }, old = S.co.heroes[c.id];
  if (old && JSON.stringify({ ...old, t: 0 }) === JSON.stringify({ ...h, t: 0 })) return; S.co.heroes[c.id] = h; save(); if (hooks.card) hooks.card(c.id, h);
}
// combine another copy of the chronicle into ours; true if ours changed
export function merge(o) {
  if (!o || !o.deeds) return false; let ch = false; const have = new Set(S.co.deeds.map(d => d.i));
  for (const d of o.deeds) if (d && d.i && !have.has(d.i)) { S.co.deeds.push(d); have.add(d.i); ch = true; }
  for (const id in o.heroes || {}) { const h = o.heroes[id], mine = S.co.heroes[id]; if (!mine || h.t > mine.t) { S.co.heroes[id] = h; ch = true; } }
  if (o.name && (o.nt || 0) > (S.co.nt || 0)) { S.co.name = o.name; S.co.nt = o.nt; ch = true; }
  if (ch) { idx = null; save(); if (hooks.changed) hooks.changed(); } return ch;
}
export function addDeed(d) { return merge({ deeds: [d] }); }
export function addCard(id, h) { return merge({ deeds: [], heroes: { [id]: h } }); }
// leave our own Company for a friend's (their chronicle and ours are combined under their name)
export function adopt(o) { S.co.id = o.id; idx = null; merge(o); save(); }
export function setName(n) { S.co.name = n; S.co.nt = Date.now(); save(); if (hooks.full) hooks.full(); }
export const hasStory = () => S.co.deeds.length > 0;

// ---- reading the chronicle ----
export const choice = x => index().x[x] || null;
export const countX = p => Object.keys(index().x).filter(k => k.startsWith(p)).length;
export const how = q => { const d = index().x['q:' + q]; return d ? d.h : null; };
export const lit = id => !!index().lit[id];
export const doneBy = q => index().done[q] || [];
export const hero = id => S.co.heroes[id] || null;
export const heroName = id => (G.me && id === G.me.id ? G.me.c.name : (S.co.heroes[id] || {}).name) || '?';
// "Thije", "Thije and Mila", "Thije, Mila and Papa" - leaving out one hero (the one being spoken to)
export function names(ids, skip, and = ' & ') { const n = [...new Set(ids)].filter(i => i !== skip).map(heroName); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + and + n[n.length - 1]; }
// the villager who opened the door of the Great Lantern: different in every Company's world
export const SUSPECTS = ['bram', 'wil', 'tobias'];
export function culprit() { let h = 0; for (const ch of S.co.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return SUSPECTS[h % 3]; }
// what became of the culprit once the Company has spoken its verdict: null = not judged yet
export function verdict() { const d = choice('verdict'); if (!d) return null; const c = culprit(), right = d.who === c; return { d, right, culprit: c, gone: !right || d.h === 'brave', forgiven: right && d.h === 'kind', mends: right && d.h === 'clever' }; }
export const gone = npc => { const v = verdict(); return !!v && v.gone && v.culprit === npc; };
// deeds another hero did for (or with) this villager that this hero has not been told about yet
export function news(npc, giverOf, heard) { return S.co.deeds.filter(d => d.k === 'done' && giverOf(d.q) === npc && !heard[d.i] && d.by !== G.me.id).sort((a, b) => b.t - a.t); }
export const members = () => Object.keys(S.co.heroes).map(id => ({ id, ...S.co.heroes[id] })).sort((a, b) => b.lvl - a.lvl);
export const recent = n => [...S.co.deeds].sort((a, b) => b.t - a.t).slice(0, n);
