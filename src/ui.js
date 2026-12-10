// All DOM UI: title screen, HUD, panels, touch controls.
import * as THREE from 'three';
import { G } from './state.js';
import { CLASSES, SKILLS, PASSIVES, QUESTS, NPCS, LANTERNS, LORE, RAR, SLOTS, SLOT_ICON, BAG, MAT_ICON, MAX_RANK, MAX_LVL, xpFor, itemStat, itemValue, reinforceCost, POTION_PRICE, ENEMIES } from './data.js';
import { t, lang, setLang } from './i18n.js';
import { sfx, initAudio, setAudio } from './audio.js';
import { net } from './net.js';
import { makeMapCanvas } from './world.js';
import * as R from './rpg.js';
import * as GM from './game.js';

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
const $ = id => document.getElementById(id);
const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: e => { sfx('click'); fn(e); } }, label);
const touch = matchMedia('(pointer:coarse)').matches;
const hex = c => '#' + c.toString(16).padStart(6, '0');
const COLORS = [0xc0392b, 0xe67e22, 0xf1c40f, 0x27ae60, 0x16a085, 0x2980b9, 0x8e44ad, 0xe84393];
let root, panel = null, panelArg = null, mapCv, sel = null, shopTab = 'buy', vp = new THREE.Vector3();

export function initUI() {
  root = $('ui'); root.innerHTML = '';
  root.append(
    h('div', { id: 'flash' }), h('div', { id: 'nums' }),
    h('div', { id: 'hud', class: 'hidden' },
      h('div', { id: 'pf' }), h('div', { id: 'party' }), h('div', { id: 'tf', class: 'hidden' }),
      h('div', { id: 'mmwrap' }, h('canvas', { id: 'mm', width: 150, height: 150, onclick: () => open('map') }), h('div', { id: 'mmname' }), h('div', { id: 'clock' })),
      h('div', { id: 'menu' }), h('div', { id: 'tracker' }), h('div', { id: 'xp' }, h('i')), h('div', { id: 'actions' }),
      h('button', { id: 'prompt', class: 'hidden', onclick: () => GM.interact() }), h('div', { id: 'event', class: 'hidden' }),
      h('div', { id: 'down', class: 'hidden' }), h('div', { id: 'joy', class: 'hidden' }, h('i'))),
    h('div', { id: 'toasts' }), h('div', { id: 'banner' }), h('div', { id: 'panel', class: 'hidden' }), h('div', { id: 'title', class: 'hidden' }));
  Object.assign(G.ui, { toast, banner, num, flash, dialog: id => open('dialog', { npc: id }), travel: id => open('travel', id), lore: i => open('lore', i), down, prompt, region, event, refresh, trade: showTrade });
}

// ============ title ============
let draft = null;
export function showTitle() {
  $('hud').classList.add('hidden'); closePanel(); const T = $('title'); T.classList.remove('hidden'); T.innerHTML = '';
  const st = R.store, jc = new URLSearchParams(location.search).get('join') || '';
  const box = h('div', { class: 'tbox' });
  if (draft) {
    box.append(h('h2', null, t('new.title')),
      h('input', { id: 'nm', maxlength: 12, placeholder: t('new.name'), value: draft.name, oninput: e => draft.name = e.target.value }),
      h('div', { class: 'classes' }, Object.keys(CLASSES).map(k => h('button', { class: 'cls' + (draft.cls === k ? ' on' : ''), onclick: () => { draft.cls = k; sfx('click'); showTitle(); } }, h('b', null, CLASSES[k].icon), h('span', null, t('cls.' + k)), h('small', null, t('cls.' + k + '.d'))))),
      h('div', { class: 'row' }, COLORS.map(c => h('button', { class: 'sw' + (draft.color === c ? ' on' : ''), style: 'background:' + hex(c), onclick: () => { draft.color = c; showTitle(); } }))),
      h('div', { class: 'row' }, ['easy', 'normal', 'hard'].map(d => h('button', { class: 'chip' + (draft.diff === d ? ' on' : ''), onclick: () => { draft.diff = d; showTitle(); } }, t('diff.' + d)))),
      h('small', { class: 'hint' }, t('diff.' + draft.diff + '.d')),
      h('div', { class: 'row' }, btn(t('back'), () => { draft = null; showTitle(); }, 'ghost'), btn(t('new.go'), () => { const name = (draft.name || '').trim() || t('cls.' + draft.cls); const c = R.newChar(name.slice(0, 12), draft.cls, draft.color, draft.diff); draft = null; start(c); }, 'gold big')));
  } else {
    if (st.chars.length) box.append(h('h2', null, t('title.pick')), h('div', { class: 'chars' }, st.chars.map(c => h('div', { class: 'char' },
      h('button', { class: 'cmain', onclick: () => start(c) }, h('b', { style: 'background:' + hex(c.color) }, CLASSES[c.cls].icon), h('span', null, c.name), h('small', null, t('lvl') + ' ' + c.lvl + ' · ' + t('cls.' + c.cls))),
      h('button', { class: 'del', title: t('delete'), onclick: e => { if (e.target.dataset.sure) { st.chars.splice(st.chars.indexOf(c), 1); R.saveStore(); showTitle(); } else { e.target.dataset.sure = 1; e.target.textContent = t('sure'); } } }, '✕')))));
    else box.append(h('p', { class: 'intro' }, t('title.intro')));
    box.append(btn('＋ ' + t('title.new'), () => { draft = { name: '', cls: 'warrior', color: COLORS[Math.floor(Math.random() * COLORS.length)], diff: 'normal' }; showTitle(); }, st.chars.length ? '' : 'gold big'),
      h('label', { class: 'join' }, t('title.join'), h('input', { id: 'jc', maxlength: 4, placeholder: 'ABCD', value: jc, autocapitalize: 'characters' })));
  }
  T.append(h('div', { class: 'twrap' + (draft ? ' making' : '') }, h('div', { class: 'logo' }, h('h1', null, t('game')), h('p', null, t('tagline'))), box,
    h('div', { class: 'rot' }, '📱↻ ' + t('rot')), h('div', { class: 'tfoot' }, ['nl', 'en'].map(l => h('button', { class: 'chip' + (lang() === l ? ' on' : ''), onclick: () => { setLang(l); st.set.lang = l; R.saveStore(); showTitle(); } }, l === 'nl' ? 'Nederlands' : 'English')))));
}
function start(c) { initAudio(); const code = ($('jc') ? $('jc').value : '').trim().toUpperCase(); $('title').classList.add('hidden'); $('title').innerHTML = ''; G.startGame(c, code.length === 4 ? code : null); }

// ============ HUD ============
export function showHud() {
  $('hud').classList.remove('hidden'); const c = G.me.c, C = CLASSES[c.cls];
  if (!mapCv) mapCv = makeMapCanvas(256);
  const pf = $('pf'); pf.innerHTML = ''; pf.append(h('div', { class: 'port', style: 'background:' + hex(c.color), onclick: () => open('hero') }, C.icon, h('em', { id: 'plvl' })), h('div', { class: 'bars' }, h('div', { class: 'nm' }, c.name), h('div', { class: 'bar hp' }, h('i', { id: 'hpb' }), h('span', { id: 'hpt' })), h('div', { class: 'bar en' }, h('i', { id: 'enb' }))));
  const m = $('menu'); m.innerHTML = '';
  for (const [ic, p, key] of [['🎒', 'bag', 'I'], ['📜', 'quests', 'L'], ['⭐', 'hero', 'C'], ['👥', 'social', 'P'], ['⚙️', 'settings', '']]) m.append(h('button', { class: 'mb', id: 'mb-' + p, title: t('p.' + p) + (key ? ' (' + key + ')' : ''), onclick: () => { sfx('click'); open(p); } }, ic, h('em')));
  const a = $('actions'); a.innerHTML = '';
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); on(); }); if (off) for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, off); };
  const ab = h('button', { class: 'ab atk' }, C.icon, !touch && h('kbd', null, '␣')); hold(ab, () => { G.input.btn = true; }, () => { G.input.btn = false; }); a.append(ab);
  C.skills.forEach((k, i) => { const b = h('button', { class: 'ab sk s' + i, id: 'sk' + i }, SKILLS[k].icon, h('i'), !touch && h('kbd', null, i + 1), h('em')); hold(b, () => GM.useSkill(i)); a.append(b); });
  const pb = h('button', { class: 'ab pot', id: 'potb' }, '🧪', h('i'), !touch && h('kbd', null, 'Q'), h('em', { id: 'potn' })); hold(pb, () => GM.usePotion()); a.append(pb);
  const db = h('button', { class: 'ab dodge', id: 'dodb' }, '💨', h('i'), !touch && h('kbd', null, '⇧')); hold(db, () => GM.roll()); a.append(db);
  refresh();
}
export function refresh() {
  if (!G.me) return; const c = G.me.c;
  $('plvl').textContent = c.lvl; $('potn').textContent = c.potions;
  const tp = R.talentPoints(c); $('mb-hero').lastChild.textContent = tp > 0 ? tp : ''; $('mb-social').lastChild.textContent = G.others.size ? G.others.size + 1 : '';
  $('mb-quests').lastChild.textContent = Object.keys(c.quests).some(R.isReady) ? '✓' : '';
  CLASSES[c.cls].skills.forEach((k, i) => $('sk' + i).classList.toggle('locked', c.lvl < SKILLS[k].lvl));
  // tracker
  const tr = $('tracker'); tr.innerHTML = ''; const tq = R.trackedQuest();
  const ids = Object.keys(c.quests).sort((a, b) => (a === tq ? -1 : b === tq ? 1 : 0)).slice(0, touch ? 2 : 4);
  for (const id of ids) {
    const q = QUESTS[id], rdy = R.isReady(id);
    tr.append(h('div', { class: 'tq' + (id === tq ? ' on' : ''), onclick: () => { c.track = id; refresh(); } }, h('b', null, (q.coop ? '👥 ' : '') + t('q.' + id + '.name')),
      rdy ? h('span', { class: 'ok' }, '✓ ' + t('q.return', t('npc.' + q.giver))) : q.obj.map((o, i) => h('span', { class: R.objDone(id, i) ? 'ok' : '' }, (R.objDone(id, i) ? '✓ ' : '• ') + R.objText(id, i)))));
  }
  // party
  const pa = $('party'); pa.innerHTML = '';
  for (const o of G.others.values()) pa.append(h('div', { class: 'pm', 'data-id': o.id }, h('b', { style: 'background:' + hex(o.color) }, CLASSES[o.cls].icon), h('div', null, h('span', null, o.name + ' · ' + o.lvl), h('div', { class: 'bar hp' }, h('i')))));
  if (panel && !['dialog', 'lore', 'map'].includes(panel)) render();
}
let mmT = 0, lastTf = null;
export function frame(dt) {
  const me = G.me; if (!me) return; const c = me.c, st = me.st;
  $('hpb').style.width = (me.hp / st.hp * 100) + '%'; $('hpt').textContent = Math.ceil(me.hp) + ' / ' + st.hp; $('enb').style.width = me.en + '%';
  $('xp').firstChild.style.width = (c.lvl >= MAX_LVL ? 100 : c.xp / xpFor(c.lvl) * 100) + '%';
  CLASSES[c.cls].skills.forEach((k, i) => { const cd = Math.max(0, (me.cds[k] || 0) - G.now) / (SKILLS[k].cd * st.cdr), b = $('sk' + i); b.children[0].style.setProperty('--cd', cd); b.classList.toggle('noen', me.en < SKILLS[k].cost); });
  $('potb').children[0].style.setProperty('--cd', Math.max(0, me.potCd - G.now) / 6); $('dodb').children[0].style.setProperty('--cd', Math.max(0, me.rollCd - G.now) / 1.4);
  for (const el of $('party').children) { const o = G.others.get(el.dataset.id); if (o) { el.querySelector('i').style.width = Math.max(0, o.hp / o.mhp * 100) + '%'; el.classList.toggle('dn', o.down); } }
  const tg = me.target && G.enemies.get(me.target), tf = $('tf');
  if (tg && !tg.dead) {
    if (lastTf !== tg.id) { lastTf = tg.id; tf.innerHTML = ''; tf.append(h('div', { class: 'tn' }, (tg.d.boss ? '💀 ' : '') + t('e.' + tg.type) + ' · ' + t('lvl') + ' ' + tg.lvl), h('div', { class: 'bar hp' }, h('i'), h('span'))); tf.classList.toggle('boss', !!tg.d.boss); tf.classList.remove('hidden'); }
    tf.querySelector('i').style.width = Math.max(0, tg.hp / tg.mhp * 100) + '%'; tf.querySelector('span').textContent = Math.max(0, Math.ceil(tg.hp)) + ' / ' + tg.mhp;
  } else if (lastTf !== null) { lastTf = null; tf.classList.add('hidden'); }
  if (me.down) { const b = $('down').querySelector('i'); if (b) b.style.width = (me.reviveT / 2.5 * 100) + '%'; }
  mmT -= dt; if (mmT <= 0) { mmT = .1; drawMini(); }
}
function drawMini() {
  const me = G.me, cv = $('mm'), g = cv.getContext('2d'), S = 150, Rw = 62, k = S / (Rw * 2), ms = 256 / 340;
  g.fillStyle = '#1f4a78'; g.fillRect(0, 0, S, S);
  g.drawImage(mapCv, (me.x - Rw + 170) * ms, (me.z - Rw + 170) * ms, Rw * 2 * ms, Rw * 2 * ms, 0, 0, S, S);
  const P = (x, z) => [(x - me.x) * k + S / 2, (z - me.z) * k + S / 2];
  const dot = (x, z, col, r = 3, clampEdge) => { let [px, py] = P(x, z); const dx = px - S / 2, dy = py - S / 2, d = Math.hypot(dx, dy); if (d > S / 2 - 6) { if (!clampEdge) return; px = S / 2 + dx / d * (S / 2 - 7); py = S / 2 + dy / d * (S / 2 - 7); } g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1; g.stroke(); };
  for (const e of G.enemies.values()) if (!e.dead) dot(e.x, e.z, e.d.boss ? '#ff3a3a' : '#e0605a', e.d.boss ? 4 : 2);
  for (const id in LANTERNS) dot(LANTERNS[id].x, LANTERNS[id].z, GM.isLit(id) ? '#ffd76a' : '#6a5a8a', 4);
  for (const id in G.npcs) { const o = G.npcs[id]; if (o.mk === '!' || o.mk === '?') dot(o.x, o.z, '#ffd23a', 3.5); }
  for (const o of G.others.values()) dot(o.x, o.z, '#5fe0ff', 4, true);
  const q = R.trackedQuest(), tg = q && R.questTarget(q); if (tg) { let [px, py] = P(tg.x, tg.z); const dx = px - S / 2, dy = py - S / 2, d = Math.hypot(dx, dy); if (d > S / 2 - 8) { px = S / 2 + dx / d * (S / 2 - 8); py = S / 2 + dy / d * (S / 2 - 8); } g.strokeStyle = '#ffd23a'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, 5.5, 0, 7); g.stroke(); }
  g.save(); g.translate(S / 2, S / 2); g.rotate(-me.ry + Math.PI); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke(); g.restore();
  const hr = G.hour, night = hr < 5.5 || hr > 19.5; $('clock').textContent = (night ? '🌙 ' : '☀️ ') + String(Math.floor(hr)).padStart(2, '0') + ':' + String(Math.floor(hr % 1 * 6) * 10).padStart(2, '0');
  const gd = $('tracker').querySelector('.tq.on b'); if (gd && G.guide) gd.dataset.d = Math.round(G.guide.d) + ' m';
}
function toast(text, cls = '') { const T = $('toasts'), e = h('div', { class: 'toast ' + cls }, text); T.append(e); while (T.children.length > 5) T.firstChild.remove(); setTimeout(() => e.classList.add('out'), 3200); setTimeout(() => e.remove(), 3700); }
let banT = 0;
function banner(title, sub) { const b = $('banner'); b.innerHTML = ''; b.append(h('h2', null, title), sub && h('p', null, sub)); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('show'), 3600); }
function num(x, y, z, text, cls) {
  vp.set(x, y, z).project(G.camera); if (vp.z > 1) return;
  const e = h('div', { class: 'num ' + cls, style: `left:${(vp.x * .5 + .5) * innerWidth + (Math.random() - .5) * 30}px;top:${(-vp.y * .5 + .5) * innerHeight}px` }, text); $('nums').append(e); setTimeout(() => e.remove(), 900);
}
function flash() { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function down(on) { const d = $('down'); d.classList.toggle('hidden', !on); d.innerHTML = ''; if (on) d.append(h('h2', null, t('down.title')), h('p', null, t(G.others.size ? 'down.coop' : 'down.solo')), h('div', { class: 'bar' }, h('i')), btn(t('down.respawn'), () => GM.respawn(), 'gold')); }
function prompt(label) { const p = $('prompt'); p.classList.toggle('hidden', !label); if (label) { p.innerHTML = ''; if (!touch) p.append(h('kbd', null, 'E')); p.append(label); } }
const RLV = { village: '', meadow: '1–3', lake: '1–3', wood: '3–5', marsh: '5–7', hollow: '7–8', crest: '9–10' };
function region(id) { $('mmname').textContent = t('reg.' + id); if (G.now > 3) banner(t('reg.' + id), RLV[id] ? t('lvl') + ' ' + RLV[id] : null); }
function event(ev) { const e = $('event'); e.classList.toggle('hidden', !ev || ev.s !== 'run'); if (ev) e.textContent = '📯 ' + t('ev.wave', Math.max(1, ev.w), ev.n) + (ev.alive > 0 ? '  ·  ' + ev.alive : ''); }

// ============ panels ============
export function open(name, arg) { if (!G.me) return; if (panel === name && arg === undefined) { closePanel(); return; } panel = name; panelArg = arg; sel = null; $('panel').classList.remove('hidden'); G.input.x = G.input.y = 0; G.input.btn = false; render(); }
export function closePanel() { const was = panel; panel = null; $('panel').classList.add('hidden'); if (was === 'trade' && G.trade) GM.tradeCancel(); }
// the trade window follows G.trade: opens when a trade starts (or someone asks), refreshes on every change, closes when it ends
function showTrade() { if (!G.me) return; if (G.trade) { if (panel !== 'trade') { panel = 'trade'; panelArg = undefined; sel = null; $('panel').classList.remove('hidden'); G.input.x = G.input.y = 0; G.input.btn = false; } render(); } else if (panel === 'trade') closePanel(); }
export const panelOpen = () => !!panel;
function render() {
  const P = $('panel'); P.innerHTML = ''; const body = h('div', { class: 'pbody' });
  const win = h('div', { class: 'win w-' + panel }, h('button', { class: 'x', onclick: closePanel }, '✕'), body); P.append(win); P.onclick = e => { if (e.target === P) closePanel(); };
  VIEWS[panel](body, panelArg);
}
const title = s => h('h2', null, s);
const statLine = (it, cmp) => ['pow', 'arm', 'hp', 'crit'].filter(k => it[k] || (cmp && cmp[k])).map(k => { const v = itemStat(it, k), d = cmp !== undefined ? v - (cmp ? itemStat(cmp, k) : 0) : 0; return h('div', { class: 'st' }, t('stat.' + k) + ' ', h('b', null, '+' + v + (k === 'crit' ? '%' : '')), d ? h('em', { class: d > 0 ? 'up' : 'dn' }, (d > 0 ? ' ▲' : ' ▼') + Math.abs(d)) : null); });
const itemTile = (it, on, extra) => h('button', { class: 'it r' + it.rar + (sel === it ? ' on' : ''), onclick: () => { sfx('click'); on(it); } }, SLOT_ICON[it.slot], h('small', null, it.lvl), it.plus ? h('em', null, '+' + it.plus) : null, extra);
const itemCard = (it, cmp) => [h('b', { class: 'c' + it.rar }, R.itemName(it)), h('small', null, t('rar.' + it.rar) + ' · ' + t('slot.' + it.slot) + ' · ' + t('lvl') + ' ' + it.lvl), statLine(it, cmp)];
const rewards = id => { const r = R.rewardOf(id); return h('div', { class: 'rw' }, h('span', null, '✨ ' + r.xp + ' XP'), r.gold ? h('span', null, '🪙 ' + r.gold) : null, r.potions ? h('span', null, '🧪 ×' + r.potions) : null, r.item ? h('span', { class: 'c' + r.item[1] }, SLOT_ICON[r.item[0]] + ' ' + t('rar.' + r.item[1])) : null); };
const objs = id => h('ul', { class: 'objs' }, QUESTS[id].obj.map((o, i) => h('li', { class: G.me.c.quests[id] && R.objDone(id, i) ? 'ok' : '' }, R.objText(id, i))));

const VIEWS = {
  bag(b) {
    const c = G.me.c, st = G.me.st, worn = sel && SLOTS.find(k => c.equip[k] === sel);
    b.append(title(t('p.bag')), h('div', { class: 'cols' },
      h('div', { class: 'col' }, h('div', { class: 'eqg' }, SLOTS.map(s => { const it = c.equip[s]; return h('div', { class: 'eqc' }, it ? itemTile(it, x => { sel = x; render(); }) : h('div', { class: 'it empty' }, SLOT_ICON[s]), h('small', null, t('slot.' + s))); })),
        h('div', { class: 'stats' }, [['❤️', st.hp], ['⚔️', Math.round(st.pow)], ['🛡️', Math.round(st.red * 100) + '%'], ['🎯', st.crit + '%']].map(([i, v]) => h('span', null, i + ' ' + v))),
        worn ? h('div', { class: 'detail' }, itemCard(sel), h('div', { class: 'row' }, btn(t('unequip'), () => { R.unequip(worn); sel = null; render(); }))) : null),
      h('div', { class: 'col' }, h('div', { class: 'res' }, h('span', null, '🪙 ' + c.gold), h('span', null, '🧪 ' + c.potions), Object.keys(MAT_ICON).filter(k => c.mats[k]).map(k => h('span', { title: t('mat.' + k) }, MAT_ICON[k] + ' ' + c.mats[k])), h('span', { class: c.inv.length >= BAG ? 'bad' : '' }, '🎒 ' + c.inv.length + '/' + BAG)),
        h('div', { class: 'grid' }, c.inv.map(it => itemTile(it, x => { sel = x; render(); })), Array.from({ length: Math.max(0, BAG - c.inv.length) }, () => h('div', { class: 'it empty' }))),
        sel && c.inv.includes(sel) ? h('div', { class: 'detail' }, itemCard(sel, c.equip[sel.slot] || null), h('div', { class: 'row' }, btn(t('equip'), () => { R.equip(sel); sel = null; render(); }, 'gold'), h('small', { class: 'hint' }, t('bag.sellat', itemValue(sel))))) : h('small', { class: 'hint' }, t('bag.hint')),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: R.store.set.autoEquip ? '' : null, onchange: e => { R.store.set.autoEquip = e.target.checked; R.saveStore(); } }), t('set.auto')))));
  },
  hero(b) {
    const c = G.me.c, st = G.me.st, tp = R.talentPoints(c), C = CLASSES[c.cls];
    b.append(title(c.name + ' — ' + t('cls.' + c.cls) + ' · ' + t('lvl') + ' ' + c.lvl), h('div', { class: 'stats big' }, [['❤️ ' + t('stat.hp'), st.hp], ['⚔️ ' + t('stat.pow'), Math.round(st.pow)], ['🛡️ ' + t('stat.arm'), Math.round(st.red * 100) + '%'], ['🎯 ' + t('stat.crit'), st.crit + '%']].map(([i, v]) => h('span', null, i + ': ', h('b', null, v)))),
      h('h3', null, t('tal.title') + ' ', h('em', { class: tp ? 'pts on' : 'pts' }, t('tal.pts', tp))),
      h('div', { class: 'tals' }, [...C.skills, ...Object.keys(PASSIVES)].map(k => {
        const S = SKILLS[k], rank = (c.talents[k] || 0) + (S ? 1 : 0), locked = S && c.lvl < S.lvl, max = rank >= MAX_RANK;
        return h('div', { class: 'tal' + (locked ? ' locked' : '') }, h('b', { class: 'ti' }, (S || PASSIVES[k]).icon), h('div', null, h('span', null, t('sk.' + k) + ' ', h('em', null, locked ? t('locked', S.lvl) : rank + '/' + MAX_RANK)), h('small', null, t('sk.' + k + '.d'))),
          h('button', { class: 'plus', disabled: (!tp || locked || max) ? '' : null, onclick: () => R.spendTalent(k) }, '+'));
      })), h('small', { class: 'hint' }, t('tal.hint')));
  },
  quests(b) {
    const c = G.me.c, ids = Object.keys(c.quests), tq = R.trackedQuest();
    b.append(title(t('p.quests')));
    if (!ids.length) b.append(h('p', null, t('q.none')));
    for (const id of ids) { const q = QUESTS[id]; b.append(h('div', { class: 'qcard' + (id === tq ? ' on' : '') }, h('h3', null, (q.coop ? '👥 ' : '') + t('q.' + id + '.name'), h('em', null, t('qt.' + q.type) + ' · ' + t('lvl') + ' ' + q.lvl)), h('p', null, t(q.type === 'bounty' ? 'bounty.offer' : 'q.' + id + '.offer', c.name)), objs(id), rewards(id), h('div', { class: 'row' }, id !== tq ? btn(t('q.track'), () => { c.track = id; refresh(); }) : h('small', null, '📍 ' + t('q.tracking')), q.type !== 'main' ? btn(t('q.abandon'), () => R.abandon(id), 'ghost') : null))); }
    const done = Object.keys(c.done).length; if (done) b.append(h('small', { class: 'hint' }, t('q.done', done) + ' · ' + t('o.lore', c.lore.length, LORE.length)));
  },
  map(b) {
    const S = 512, cv = h('canvas', { width: S, height: S, class: 'bigmap' }), g = cv.getContext('2d'), k = S / 340, P = (x, z) => [(x + 170) * k, (z + 170) * k], me = G.me;
    g.drawImage(mapCv, 0, 0, S, S); g.textAlign = 'center'; g.font = '700 15px Cinzel, serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(10,10,20,.8)'; g.fillStyle = '#ffeec8';
    const lab = (s, x, z, dy = 0) => { const [px, py] = P(x, z); g.strokeText(s, px, py + dy); g.fillText(s, px, py + dy); };
    lab(t('reg.village'), 0, 0, -14); lab(t('reg.wood'), -88, -28, 30); lab(t('reg.marsh'), 92, 44, -22); lab(t('reg.hollow'), -24, 112, -34); lab(t('reg.crest'), 24, -112, 34); lab(t('reg.lake'), 62, -46, 4);
    const dot = (x, z, col, r = 5) => { const [px, py] = P(x, z); g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#000'; g.stroke(); };
    for (const id in LANTERNS) dot(LANTERNS[id].x, LANTERNS[id].z, GM.isLit(id) ? '#ffd76a' : '#6a5a8a', 6);
    me.c.lore.forEach(i => dot(LORE[i][0], LORE[i][1], '#7fe0ff', 3));
    for (const id in me.c.quests) { const tg = R.questTarget(id); if (tg) { const [px, py] = P(tg.x, tg.z); g.strokeStyle = '#ffd23a'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 8, 0, 7); g.stroke(); } }
    for (const o of G.others.values()) dot(o.x, o.z, '#5fe0ff');
    dot(me.x, me.z, '#fff', 6);
    b.append(title(t('p.map')), cv, h('small', { class: 'hint' }, t('map.hint')));
  },
  social(b) {
    const st = R.store, link = location.origin + location.pathname + '?join=' + st.set.code;
    b.append(title(t('p.social')));
    if (net.isHost) {
      b.append(h('p', null, t('so.code')), h('div', { class: 'code' }, st.set.code, h('small', null, net.online ? '🟢 ' + t('so.online') : '🔴 ' + t('so.offline'))),
        btn('🔗 ' + t('so.copy'), e => { navigator.clipboard && navigator.clipboard.writeText(link).then(() => { e.target.textContent = '✓ ' + t('so.copied'); }, () => { }); }),
        h('p', null, t('so.joinh')), h('div', { class: 'row' }, h('input', { id: 'jc2', maxlength: 4, placeholder: 'ABCD', autocapitalize: 'characters' }), btn(t('so.join'), () => { const v = $('jc2').value.trim().toUpperCase(); if (v.length === 4 && v !== st.set.code) join(v); }, 'gold')));
    } else b.append(h('p', null, t('so.in', net.code)), btn(t('so.leave'), () => { GM.hostOwn(); closePanel(); }));
    if (G.others.size) b.append(h('h3', null, t('so.party')), h('div', { class: 'list' }, [...G.others.values()].map(o => h('div', { class: 'srow' }, h('div', null, CLASSES[o.cls].icon + ' ' + o.name + ' · ' + t('lvl') + ' ' + o.lvl), btn('🤝 ' + t('tr.trade'), () => { closePanel(); GM.tradeAsk(o.id); })))));
    b.append(h('small', { class: 'hint' }, t('so.hint')));
  },
  settings(b) {
    const st = R.store.set, c = G.me.c, tog = (label, val, fn) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: val ? '' : null, onchange: e => fn(e.target.checked) }), label);
    b.append(title(t('p.settings')),
      h('div', { class: 'row' }, ['nl', 'en'].map(l => h('button', { class: 'chip' + (lang() === l ? ' on' : ''), onclick: () => { setLang(l); st.lang = l; R.saveStore(); GM.relabel(); showHud(); render(); region(G.region); } }, l === 'nl' ? 'Nederlands' : 'English'))),
      h('h3', null, t('set.diff')), h('div', { class: 'row' }, ['easy', 'normal', 'hard'].map(d => h('button', { class: 'chip' + (c.diff === d ? ' on' : ''), onclick: () => { c.diff = d; render(); } }, t('diff.' + d)))), h('small', { class: 'hint' }, t('diff.' + c.diff + '.d')),
      h('h3', null, t('set.gfx')), h('div', { class: 'row' }, ['auto', 'low', 'high'].map(q => h('button', { class: 'chip' + (st.quality === q ? ' on' : ''), onclick: () => { st.quality = q; R.saveStore(); location.reload(); } }, t('gfx.' + q)))),
      tog(t('set.sound'), st.sound, v => { st.sound = v; setAudio(st.sound, st.music); R.saveStore(); }), tog(t('set.music'), st.music, v => { st.music = v; setAudio(st.sound, st.music); R.saveStore(); }), tog(t('set.auto'), st.autoEquip, v => { st.autoEquip = v; R.saveStore(); }),
      h('h3', null, t('set.keys')), h('p', { class: 'keys' }, t(touch ? 'keys.touch' : 'keys.desk')),
      h('div', { class: 'row' }, document.documentElement.requestFullscreen ? btn('⛶ ' + t('set.full'), () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); }) : null, btn(t('set.exit'), () => G.exitToTitle(), 'ghost')));
  },
  dialog(b, a) {
    const c = G.me.c, npc = a.npc, N = NPCS[npc];
    b.append(h('h2', null, t('npc.' + npc)));
    if (a.q) {
      const id = a.q, q = QUESTS[id], st = R.qStatus(id), back = btn(t('back'), () => open('dialog', { npc }), 'ghost'), bt = q.type === 'bounty';
      b.append(h('h3', null, (q.coop ? '👥 ' : '') + t('q.' + id + '.name'), h('em', null, t('qt.' + q.type))));
      if (st === 'ready') b.append(h('p', { class: 'say' }, t(bt ? 'bounty.done' : 'q.' + id + '.done', c.name)), rewards(id), h('div', { class: 'row' }, back, btn(t('q.complete'), () => { R.complete(id); open('dialog', { npc }); }, 'gold big')));
      else if (st === 'avail') b.append(h('p', { class: 'say' }, t(bt ? 'bounty.offer' : 'q.' + id + '.offer', c.name)), objs(id), rewards(id),
        h('small', { class: 'hint' + (c.lvl < q.lvl ? ' warn' : '') }, t('q.rec', q.lvl) + (q.coop ? ' · 👥 ' + t('q.coop') : '')), h('div', { class: 'row' }, back, btn(t('q.accept'), () => { R.accept(id); closePanel(); }, 'gold big')));
      else b.append(h('p', { class: 'say' }, t('q.wait')), objs(id), h('div', { class: 'row' }, back));
      return;
    }
    b.append(h('p', { class: 'say' }, t('npc.' + npc + '.hi', c.name)));
    const opts = h('div', { class: 'opts' });
    for (const { id, st } of R.npcQuests(npc)) opts.append(h('button', { class: 'opt ' + st, onclick: () => { sfx('click'); open('dialog', { npc, q: id }); } }, h('b', null, st === 'ready' ? '?' : st === 'avail' ? '!' : '…'), (QUESTS[id].coop ? '👥 ' : '') + t('q.' + id + '.name'), h('em', null, t('lvl') + ' ' + QUESTS[id].lvl)));
    if (npc === 'roos' && c.quests.c1 && !R.isReady('c1') && !(G.ev && G.ev.s === 'run')) opts.append(h('button', { class: 'opt gold', onclick: () => { GM.startDefend(); closePanel(); } }, h('b', null, '📯'), t('ev.start')));
    if (N.shop) opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); shopTab = 'buy'; open('shop', npc); } }, h('b', null, '🛒'), t('shop.open')));
    if (npc === 'bram' && c.flags.forge) opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); shopTab = 'forge'; open('shop', npc); } }, h('b', null, '🔨'), t('shop.forge')));
    b.append(opts, btn(t('bye'), closePanel, 'ghost'));
  },
  shop(b, npc) {
    const c = G.me.c; b.append(title(t('npc.' + npc)), h('div', { class: 'res' }, h('span', null, '🪙 ' + c.gold), h('span', null, '🧪 ' + c.potions), c.mats.ore ? h('span', null, '⛏️ ' + c.mats.ore) : null));
    const potion = NPCS[npc].shop === 'potion', tabs = ['buy', 'sell']; if (c.flags.forge && !potion) tabs.push('forge'); if (!tabs.includes(shopTab)) shopTab = 'buy';
    b.append(h('div', { class: 'row tabs' }, tabs.map(x => h('button', { class: 'chip' + (shopTab === x ? ' on' : ''), onclick: () => { shopTab = x; sel = null; render(); } }, t('shop.' + x)))));
    if (potion && shopTab === 'buy') {
      const worth = Object.keys(R.MAT_PRICE).reduce((a, k) => a + (c.mats[k] || 0) * R.MAT_PRICE[k], 0);
      b.append(h('div', { class: 'row' }, btn('🧪 ×1 — 🪙' + POTION_PRICE, () => R.buyPotion(1), 'gold'), btn('🧪 ×5 — 🪙' + POTION_PRICE * 5, () => R.buyPotion(5), 'gold')), h('p', null, t('shop.mats')),
        btn(t('shop.sellmats'), () => { const g = R.sellMats(); toast(g ? '🪙 +' + g : t('shop.nomats')); }), h('small', { class: 'hint' }, t('shop.matsworth', worth)));
      return;
    }
    if (shopTab === 'buy') { const stock = R.shopStock(); b.append(h('div', { class: 'list' }, stock.map(it => h('div', { class: 'srow' }, itemTile(it, () => { }), h('div', null, itemCard(it, c.equip[it.slot] || null)), btn('🪙 ' + itemValue(it) * 4, () => { if (R.buyItem(it, itemValue(it) * 4)) { stock.splice(stock.indexOf(it), 1); toast('🎁 ' + R.itemName(it), 'r' + it.rar); } render(); }, c.gold >= itemValue(it) * 4 ? 'gold' : 'off'))), stock.length ? null : h('p', null, t('shop.empty')))); }
    else if (shopTab === 'sell') b.append(h('div', { class: 'list' }, c.inv.length ? c.inv.map(it => h('div', { class: 'srow' }, itemTile(it, () => { }), h('div', null, itemCard(it)), btn(t('sell') + ' 🪙' + itemValue(it), () => R.sellItem(it)))) : h('p', null, t('shop.nothing'))));
    else b.append(h('p', null, t('forge.d')), h('div', { class: 'list' }, SLOTS.filter(s => c.equip[s]).map(s => { const it = c.equip[s], k = reinforceCost(it), ok = it.plus < 5 && c.gold >= k.gold && (c.mats.ore || 0) >= k.ore; return h('div', { class: 'srow' }, itemTile(it, () => { }), h('div', null, itemCard(it)), it.plus >= 5 ? h('small', null, 'MAX') : btn('🔨 🪙' + k.gold + ' ⛏️' + k.ore, () => { R.reinforce(it); }, ok ? 'gold' : 'off')); })));
  },
  trade(b) {
    const T = G.trade, c = G.me.c; if (!T) return;
    if (T.pending) { b.append(title('🤝 ' + t('tr.title', T.name)), h('p', null, t(T.pending === 'in' ? 'tr.wants' : 'tr.wait', T.name)), h('div', { class: 'row' }, T.pending === 'in' ? btn(t('tr.accept'), () => GM.tradeAnswer(true), 'gold') : null, btn(t(T.pending === 'in' ? 'tr.decline' : 'tr.stop'), () => T.pending === 'in' ? GM.tradeAnswer(false) : GM.tradeCancel(), 'ghost'))); return; }
    const mine = T.give.items.map(id => c.inv.find(i => i.id === id)).filter(Boolean), lock = T.ready, chg = f => { if (lock) return; f(); GM.tradeOffer(); };
    const step = (k, max, icon) => h('div', { class: 'trn' }, h('span', null, icon + ' ' + T.give[k]), [-10, -1, 1, 10].map(d => h('button', { class: 'chip' + (lock ? ' off' : ''), onclick: () => chg(() => { sfx('click'); T.give[k] = Math.max(0, Math.min(max, T.give[k] + d)); }) }, (d > 0 ? '+' : '') + d)));
    b.append(title('🤝 ' + t('tr.title', T.name)), h('div', { class: 'cols tr' },
      h('div', { class: 'col' }, h('h3', null, t('tr.give'), T.ready ? h('em', { class: 'pts on' }, ' ✔') : null),
        h('div', { class: 'grid' }, mine.map(it => itemTile(it, x => chg(() => { T.give.items = T.give.items.filter(id => id !== x.id); }))), mine.length ? null : h('small', { class: 'hint' }, t('tr.pick'))), step('gold', c.gold, '🪙'), step('potions', c.potions, '🧪')),
      h('div', { class: 'col' }, h('h3', null, t('tr.get', T.name), T.theirReady ? h('em', { class: 'pts on' }, ' ✔') : null),
        h('div', { class: 'grid' }, T.get.items.map(it => itemTile(it, x => { sel = x; render(); })), T.get.items.length ? null : h('small', { class: 'hint' }, '—')), h('div', { class: 'trn' }, h('span', null, '🪙 ' + T.get.gold), h('span', null, '🧪 ' + T.get.potions)),
        sel && T.get.items.includes(sel) ? h('div', { class: 'detail' }, itemCard(sel, c.equip[sel.slot] || null)) : null)),
      h('h3', null, t('p.bag')), h('div', { class: 'grid' }, c.inv.filter(it => !T.give.items.includes(it.id)).map(it => itemTile(it, x => chg(() => { T.give.items.push(x.id); })))),
      h('div', { class: 'row' }, btn(T.ready ? t('tr.change') : '✔ ' + t('tr.ready'), () => GM.tradeReady(!T.ready), T.ready ? '' : 'gold'), btn(t('tr.stop'), () => GM.tradeCancel(), 'ghost'), h('small', { class: 'hint' }, t(T.ready ? (T.theirReady ? 'tr.swapping' : 'tr.waitthem') : 'tr.hint', T.name))));
  },
  lore(b, i) { b.append(h('h2', null, t('lore.title', i + 1, LORE.length)), h('p', { class: 'say lore' }, t('lore.' + i)), h('small', { class: 'hint' }, t('o.lore', G.me.c.lore.length, LORE.length)), btn(t('close'), closePanel, 'gold')); },
  travel(b, from) {
    const lit = Object.keys(LANTERNS).filter(id => id !== from && GM.isLit(id));
    b.append(h('h2', null, t('lan.' + from)), h('p', { class: 'say' }, t(lit.length ? 'travel.d' : 'travel.none')), h('div', { class: 'opts' }, lit.map(id => h('button', { class: 'opt gold', onclick: () => { const L = LANTERNS[id]; GM.teleport(L.x + 1, L.z + 3.6 * L.s); closePanel(); } }, h('b', null, '🏮'), t('lan.' + id)))), btn(t('close'), closePanel, 'ghost'));
  },
};
function join(code) { toast(t('so.joining', code)); closePanel(); GM.joinWorld(code, (ok) => toast(ok ? '👥 ' + t('so.joined', code) : t('so.fail', code), 'gold')); }
export { join as joinCode };

// ============ touch joystick ============
export function joyShow(x, y) { const j = $('joy'); j.classList.remove('hidden'); j.style.left = x + 'px'; j.style.top = y + 'px'; j.firstChild.style.transform = 'translate(-50%,-50%)'; }
export function joyMove(dx, dy) { $('joy').firstChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; }
export function joyHide() { $('joy').classList.add('hidden'); }
