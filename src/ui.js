// All DOM UI: title screen, HUD, panels, touch controls.
import * as THREE from 'three';
import { G } from './state.js';
import { CLASSES, SKILLS, ATTRS, ATTR_ICON, ORIGINS, AURAS, MARKS, TREES, TREE_NEED, START_PTS, QUESTS, NPCS, LANTERNS, LORE, RAR, SLOTS, SLOT_ICON, BAG, MAT_ICON, MAX_LVL, xpFor, itemStat, itemValue, reinforceCost, POTION_PRICE, ENEMIES, WARDROBE, WAYPOSTS } from './data.js';
import { t, lang, setLang } from './i18n.js';
import { sfx, initAudio, setAudio, speak } from './audio.js';
import { net } from './net.js';
import { makeMapCanvas } from './world.js';
import * as R from './rpg.js';
import * as GM from './game.js';
import { ICONS } from './icons.js';
import * as CO from './company.js';
import * as ST from './story.js';
import * as SE from './christmas.js';
import * as SN from './seasons.js';
import { VIRTUES, LIKES } from './data.js';

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  for (const c of kids.flat(3)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return e;
}
const $ = id => document.getElementById(id);
// one drawn icon from the icon set (inherits the text colour and size)
const ic = (n, cls) => { const e = document.createElement('span'); e.className = 'ic' + (cls ? ' ' + cls : ''); e.innerHTML = '<svg viewBox="0 0 512 512"><path d="' + (ICONS[n] || '') + '"/></svg>'; return e; };
// gear looks different per class: a ranger's weapon is a bow, a mage's helmet a pointed hat
const GEAR_IC = { rogue: { weapon: 'daggers', head: 'hood', chest: 'leather-armor', arms: 'gloves', legs: 'trousers', feet: 'leather-boot', trinket: 'ring' }, ranger: { weapon: 'pocket-bow', head: 'hood', chest: 'leather-armor', arms: 'gloves', legs: 'trousers', feet: 'leather-boot', trinket: 'ring' },
  mage: { weapon: 'wizard-staff', head: 'pointy-hat', chest: 'robe', arms: 'gloves', legs: 'trousers', feet: 'leather-boot' }, druid: { weapon: 'wood-stick', head: 'hood', chest: 'robe', arms: 'gloves', legs: 'trousers', feet: 'leather-boot', trinket: 'ring' } };
const slotIc = (slot, cls) => ic((GEAR_IC[cls || (G.me ? G.me.c.cls : '')] || {})[slot] || SLOT_ICON[slot]);
const pct = v => Math.round(v * 100);
// a face portrait of a model standing in the world; redrawn at most every few seconds
const faces = new Map();
function face(model, cls) {
  let f = faces.get(model); if (!f) { f = { cv: h('canvas', { class: 'face' }), t: -9 }; faces.set(model, f); if (faces.size > 24) faces.delete(faces.keys().next().value); }
  if (G.now - f.t > 2.5) { f.t = G.now; f.ok = !!(G.portrait && G.portrait(model, f.cv)); }
  f.cv.className = 'face' + (f.ok ? '' : ' none') + (cls ? ' ' + cls : ''); return f.cv;
}
// who you are talking to / trading with: face, name, and what they wear (one pip per gear slot, coloured by rarity)
function who(model, name, sub, cls, gear, side) {
  return h('div', { class: 'who ' + (side || '') }, h('div', { class: 'frame' }, face(model), ic(gear ? CLASSES[cls].ic : 'conversation', 'fb')), h('div', { class: 'wtxt' }, h('b', null, name), sub ? h('small', null, sub) : null,
    gear ? h('div', { class: 'gstrip' }, SLOTS.map((sl, i) => { const r = +gear[i] || 0; const e = slotIc(sl, cls); e.className += ' g' + (r ? ' r' + (r - 1) : ' no'); e.title = t('slot.' + sl) + (r ? ': ' + t('rar.' + (r - 1)) : ''); return e; })) : null));
}
const meWho = side => { const c = G.me.c; return who(G.me.model, c.name, t('cls.' + c.cls) + ' · ' + t('lvl') + ' ' + c.lvl, c.cls, GM.gearSig(c), side); };
const btn = (label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: e => { sfx('click'); fn(e); } }, label);
const touch = matchMedia('(pointer:coarse)').matches;
const hex = c => '#' + c.toString(16).padStart(6, '0');
const COLORS = [0xc0392b, 0xe67e22, 0xf1c40f, 0x27ae60, 0x16a085, 0x2980b9, 0x8e44ad, 0xe84393];
const DRAGONS = [0x2a78d8, 0xc0392b, 0xe67e22, 0xf1c40f, 0x27ae60, 0x16a085, 0x8e44ad, 0xe84393, 0x8a8f9c];
let heroTab = 'attr';
function talDesc(id) { const T = R.TAL[id]; return Object.keys(T.eff).map(k => { const v = T.eff[k]; return k.startsWith('sk_') ? t('ef.sk', t('sk.' + k.slice(3)), pct(v)) : k.startsWith('cd_') ? t('ef.cd', t('sk.' + k.slice(3)), pct(v)) : t('ef.' + k, k === 'crit' || k === 'frz' || k === 'rootd' ? v : pct(v)); }).join('. ') + '.' + (T.max > 1 ? ' ' + t('ef.per') : ''); }
let root, panel = null, panelArg = null, mapCv, sel = null, shopTab = 'buy', vp = new THREE.Vector3();

export function initUI() {
  root = $('ui'); root.innerHTML = '';
  root.append(
    h('div', { id: 'flash' }), h('div', { id: 'nums' }),
    h('div', { id: 'hud', class: 'hidden' },
      h('div', { id: 'pf' }), h('div', { id: 'party' }), h('div', { id: 'tf', class: 'hidden' }),
      h('div', { id: 'mmwrap' }, h('canvas', { id: 'mm', width: 150, height: 150, onclick: () => open('map') }), h('div', { id: 'mmname' }), h('div', { id: 'clock' }), h('div', { id: 'season' })),
      h('div', { id: 'menu' }), h('div', { id: 'tracker' }), h('div', { id: 'xp' }, h('i')), h('div', { id: 'actions' }),
      h('button', { id: 'prompt', class: 'hidden', onclick: () => GM.interact() }), h('div', { id: 'event', class: 'hidden' }),
      h('div', { id: 'joining', class: 'hidden' }), h('div', { id: 'chatlog' }), h('div', { id: 'down', class: 'hidden' }), h('div', { id: 'joy', class: 'hidden' }, h('i'))),
    h('div', { id: 'fade' }), h('div', { id: 'toasts' }), h('div', { id: 'banner' }), h('div', { id: 'panel', class: 'hidden' }), h('div', { id: 'title', class: 'hidden' }));
  Object.assign(G.ui, { toast, banner, num, flash, dialog: id => open('dialog', { npc: id }), travel: id => open('travel', id), lore: i => open('lore', i), down, prompt, region, event, refresh, trade: showTrade, chat: chatLine, fade, choice: (q, cb) => open('choice', { q, cb }), confirm: (text, yes, no, cb) => open('confirm', { text, yes, no, cb }), shop: id => { shopTab = 'buy'; open('shop', id); } });
}

// ============ title ============
let draft = null, wantCode = (new URLSearchParams(location.search).get('join') || '').trim().toUpperCase(); // the friend's world to join once a hero is chosen (typed on the title screen or from an invite link)
export function showTitle() {
  $('hud').classList.add('hidden'); closePanel(); const T = $('title'); T.classList.remove('hidden'); T.innerHTML = '';
  const st = R.store, jc = new URLSearchParams(location.search).get('join') || '';
  const box = h('div', { class: 'tbox' });
  if (draft) {
    const D = draft, C = CLASSES[D.cls], left = START_PTS - ATTRS.reduce((a, k) => a + (D.attr[k] || 0), 0), re = () => showTitle();
    const val = k => C.attr[k] + (D.attr[k] || 0) + (ORIGINS[D.origin].a === k ? 2 : 0);
    box.classList.add('mk');
    box.append(h('h2', null, t('new.title')), wantCode.length === 4 ? h('small', { class: 'hint joinnote' }, '👥 ' + t('title.joining', wantCode)) : '', h('div', { class: 'mkg' },
      h('div', { class: 'mkc' },
        h('input', { id: 'nm', maxlength: 12, placeholder: t('new.name'), value: D.name, oninput: e => D.name = e.target.value }),
        h('h3', null, t('new.cls')),
        h('div', { class: 'classes' }, Object.keys(CLASSES).map(k => h('button', { class: 'cls' + (D.cls === k ? ' on' : ''), onclick: () => { D.cls = k; D.attr = R.recAttr(k, START_PTS); sfx('click'); re(); } }, ic(CLASSES[k].ic), h('span', null, t('cls.' + k)), h('small', null, CLASSES[k].role.map(r => t('role.' + r)).join(' · '))))),
        h('div', { class: 'clsd' }, h('p', null, t('cls.' + D.cls + '.d')),
          h('div', { class: 'skl' }, C.skills.map(k => h('span', { title: t('sk.' + k + '.d') }, ic(SKILLS[k].ic), t('sk.' + k)))),
          h('small', null, ic(AURAS[D.cls].ic), ' ', h('b', null, t('aura')), ' ' + t('aura.' + D.cls)),
          h('small', { class: 'ease' }, t('new.ease') + ' ' + '★'.repeat(C.ease) + '☆'.repeat(2 - C.ease))),
        h('h3', null, t('new.origin')),
        h('div', { class: 'origins' }, Object.keys(ORIGINS).map(k => h('button', { class: 'org' + (D.origin === k ? ' on' : ''), onclick: () => { D.origin = k; sfx('click'); re(); } }, ic(ORIGINS[k].ic), h('span', null, t('org.' + k)), h('small', null, t('org.' + k + '.d')))))),
      h('div', { class: 'mkc' },
        h('h3', null, t('new.attr') + ' ', h('em', { class: left ? 'pts on' : 'pts' }, t('attr.left', left))),
        h('div', { class: 'attrs' }, ATTRS.map(k => h('div', { class: 'attr' + (C.main === k ? ' main' : '') }, ic(ATTR_ICON[k]), h('div', null, h('span', null, t('attr.' + k)), h('small', null, t('attr.' + k + '.d'))),
          h('button', { class: 'pmb', disabled: D.attr[k] ? null : '', onclick: () => { D.attr[k]--; sfx('click'); re(); } }, '−'), h('b', null, val(k)), h('button', { class: 'pmb', disabled: left ? null : '', onclick: () => { D.attr[k] = (D.attr[k] || 0) + 1; sfx('click'); re(); } }, '+')))),
        h('div', { class: 'row' }, btn(t('attr.rec'), () => { D.attr = R.recAttr(D.cls, START_PTS); re(); }), h('small', { class: 'hint' }, t('attr.hint'))),
        h('h3', null, t('new.look')),
        h('div', { class: 'row' }, COLORS.map(c => h('button', { class: 'sw' + (D.color === c ? ' on' : ''), style: 'background:' + hex(c), onclick: () => { D.color = c; re(); } }))),
        h('div', { class: 'row' }, ['easy', 'normal', 'hard'].map(d => h('button', { class: 'chip' + (D.diff === d ? ' on' : ''), onclick: () => { D.diff = d; if (!D.autoSet) D.auto = d === 'easy'; re(); } }, t('diff.' + d)))),
        h('small', { class: 'hint' }, t('diff.' + D.diff + '.d')),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: D.auto ? '' : null, onchange: e => { D.auto = e.target.checked; D.autoSet = true; } }), t('new.auto')))),
      h('div', { class: 'row end' }, btn(t('back'), () => { draft = null; showTitle(); }, 'ghost'), btn(t('new.go'), () => { const name = (D.name || '').trim() || t('cls.' + D.cls); const c = R.newChar(name.slice(0, 12), D.cls, D.color, D.diff, { origin: D.origin, attr: D.attr, auto: D.auto }); draft = null; start(c); }, 'gold big')));
  } else {
    if (st.chars.length) box.append(h('h2', null, t('title.pick')), h('div', { class: 'chars' }, st.chars.map(c => h('div', { class: 'char' },
      h('button', { class: 'cmain', onclick: () => start(c) }, h('b', { style: 'background:' + hex(c.color) }, ic(CLASSES[c.cls].ic)), h('span', null, c.name), h('small', null, t('lvl') + ' ' + c.lvl + ' · ' + t('cls.' + c.cls))),
      h('button', { class: 'del', title: t('delete'), onclick: e => { if (e.target.dataset.sure) { st.chars.splice(st.chars.indexOf(c), 1); R.saveStore(); showTitle(); } else { e.target.dataset.sure = 1; e.target.textContent = t('sure'); } } }, '✕')))));
    else box.append(h('p', { class: 'intro' }, t('title.intro')));
    box.append(btn('＋ ' + t('title.new'), () => { draft = { name: '', cls: 'warrior', color: COLORS[Math.floor(Math.random() * COLORS.length)], diff: 'normal', origin: 'farm', attr: R.recAttr('warrior', START_PTS), auto: false }; showTitle(); }, st.chars.length ? '' : 'gold big'),
      h('label', { class: 'join' }, t('title.join'), h('input', { id: 'jc', maxlength: 4, placeholder: 'ABCD', value: wantCode, autocapitalize: 'characters', autocomplete: 'off', oninput: e => { wantCode = e.target.value.trim().toUpperCase(); } })));
  }
  T.append(h('div', { class: 'twrap' + (draft ? ' making' : '') }, h('div', { class: 'logo' }, h('h1', null, t('game')), h('p', null, t('tagline'))), box,
    h('div', { class: 'rot' }, '📱↻ ' + t('rot')), h('div', { class: 'tfoot' }, ['nl', 'en'].map(l => h('button', { class: 'chip' + (lang() === l ? ' on' : ''), onclick: () => { setLang(l); st.set.lang = l; R.saveStore(); showTitle(); } }, l === 'nl' ? 'Nederlands' : 'English')))));
}
function start(c) { initAudio(); const code = wantCode; wantCode = ''; $('title').classList.add('hidden'); $('title').innerHTML = ''; G.startGame(c, code.length === 4 ? code : null); }

// ============ HUD ============
export function showHud() {
  $('hud').classList.remove('hidden'); const c = G.me.c, C = CLASSES[c.cls];
  if (!mapCv) mapCv = makeMapCanvas(256);
  const pf = $('pf'); pf.innerHTML = ''; portT = .7;
  pf.append(h('div', { class: 'port', style: '--pc:' + hex(c.color), onclick: () => open('hero') }, h('canvas', { id: 'pface', class: 'face none' }), ic(C.ic, 'fb'), h('em', { id: 'plvl' })),
    h('div', { class: 'bars' }, h('div', { class: 'nm' }, c.name), h('div', { class: 'bar hp' }, h('i', { id: 'hpb' }), h('span', { id: 'hpt' })), h('div', { class: 'bar en' }, h('i', { id: 'enb' })), h('div', { id: 'auras' })));
  const m = $('menu'); m.innerHTML = '';
  for (const [icn, p, key] of [['conversation', 'chat', 'T'], ['knapsack', 'bag', 'I'], ['scroll-unfurled', 'quests', 'L'], ['rank-3', 'hero', 'C'], ['three-friends', 'social', 'P'], ['cog', 'settings', '']]) m.append(h('button', { class: 'mb', id: 'mb-' + p, title: t('p.' + p) + (key ? ' (' + key + ')' : ''), onclick: () => { sfx('click'); open(p); } }, ic(icn), h('em')));
  const a = $('actions'); a.innerHTML = ''; a.className = 'c-' + c.cls + ' n' + C.skills.length;
  const hold = (el, on, off) => { el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); initAudio(); on(); }); if (off) for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, off); };
  const ab = h('button', { class: 'ab atk' }, ic(C.wep), !touch && h('kbd', null, '␣')); hold(ab, () => { G.input.btn = true; }, () => { G.input.btn = false; }); a.append(ab);
  C.skills.forEach((k, i) => { const b = h('button', { class: 'ab sk s' + i, id: 'sk' + i, title: t('sk.' + k) }, ic(SKILLS[k].ic), h('i'), !touch && h('kbd', null, i + 1), h('em')); hold(b, () => GM.useSkill(i)); a.append(b); });
  const pb = h('button', { class: 'ab pot', id: 'potb' }, ic('health-potion'), h('i'), !touch && h('kbd', null, 'Q'), h('em', { id: 'potn' })); hold(pb, () => GM.usePotion()); a.append(pb);
  const wb = h('button', { class: 'ab petb', id: 'petb', title: t('pet.name') }, ic('wolf-howl'), h('i'), !touch && h('kbd', null, 'F')); hold(wb, () => GM.callPet()); a.append(wb);
  const fb = h('button', { class: 'ab flyb', id: 'flyb', title: t('fly.name') }, ic('dragon-head'), h('i'), !touch && h('kbd', null, 'G')); hold(fb, () => GM.toggleDragon()); a.append(fb);
  const db = h('button', { class: 'ab dodge', id: 'dodb' }, ic('dodging'), h('i'), !touch && h('kbd', null, '⇧')); hold(db, () => GM.roll()); a.append(db);
  refresh();
}
export function refresh() {
  if (!$('mb-quests')) return; // the HUD is not on screen yet
  if (!G.me) return; const c = G.me.c;
  $('plvl').textContent = c.lvl; $('potn').textContent = c.potions;
  const tp = R.talentPoints(c) + R.attrPoints(c); $('mb-hero').lastChild.textContent = tp > 0 ? tp : '';
  const au = $('auras'); au.innerHTML = ''; for (const k in G.me.aura) { const e = ic(AURAS[k].ic); e.style.color = AURAS[k].c; e.title = t('cls.' + k) + ': ' + t('aura.' + k); au.append(e); } $('mb-social').lastChild.textContent = G.others.size ? G.others.size + 1 : ''; $('mb-chat').style.display = G.others.size ? '' : 'none';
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
  for (const o of G.others.values()) pa.append(h('div', { class: 'pm', 'data-id': o.id }, h('b', { style: '--pc:' + hex(o.color) }, face(o.model), ic(CLASSES[o.cls].ic, 'fb'), h('em', null, o.lvl)), h('div', null, h('span', null, o.name), h('div', { class: 'bar hp' }, h('i')))));
  if (panel && !['dialog', 'lore', 'map'].includes(panel)) render();
}
let mmT = 0, lastTf = null, lastMk = 0, portT = 0;
export function frame(dt) {
  const me = G.me; if (!me) return; const c = me.c, st = me.st;
  $('hpb').style.width = (me.hp / st.hp * 100) + '%'; $('hpt').textContent = Math.ceil(me.hp) + ' / ' + st.hp; $('enb').style.width = (me.en / st.en * 100) + '%';
  portT -= dt; if (portT <= 0) { portT = 15; const pc = $('pface'); if (G.portrait && G.portrait(me.model, pc)) pc.classList.remove('none'); }
  $('xp').firstChild.style.width = (c.lvl >= MAX_LVL ? 100 : c.xp / xpFor(c.lvl) * 100) + '%';
  CLASSES[c.cls].skills.forEach((k, i) => { const cd = Math.max(0, (me.cds[k] || 0) - G.now) / R.skillCd(k), b = $('sk' + i); b.children[0].style.setProperty('--cd', cd); b.classList.toggle('noen', me.en < SKILLS[k].cost); });
  { const b = $('petb'); b.children[0].style.setProperty('--cd', me.wolf ? 0 : Math.max(0, (me.petCd || 0) - G.now) / 25); b.classList.toggle('on', !!me.wolf); } $('flyb').classList.toggle('on', !!me.mount);
  $('potb').children[0].style.setProperty('--cd', Math.max(0, me.potCd - G.now) / 6); $('dodb').children[0].style.setProperty('--cd', Math.max(0, me.rollCd - G.now) / 1.4);
  for (const el of $('party').children) { const o = G.others.get(el.dataset.id); if (o) { el.querySelector('i').style.width = Math.max(0, o.hp / o.mhp * 100) + '%'; el.classList.toggle('dn', o.down); } }
  const tg = me.target && G.enemies.get(me.target), tf = $('tf');
  if (tg && !tg.dead) {
    if (lastTf !== tg.id) { lastTf = tg.id; tf.innerHTML = ''; tf.append(h('div', { class: 'tn' }, (tg.d.boss ? '💀 ' : '') + t('e.' + tg.type) + ' · ' + t('lvl') + ' ' + tg.lvl), h('div', { class: 'bar hp' }, h('i'), h('span')), h('div', { class: 'tmk' })); lastMk = -1; tf.classList.toggle('boss', !!tg.d.boss); tf.classList.remove('hidden'); }
    tf.querySelector('i').style.width = Math.max(0, tg.hp / tg.mhp * 100) + '%'; tf.querySelector('span').textContent = Math.max(0, Math.ceil(tg.hp)) + ' / ' + tg.mhp;
    if ((tg.mk || 0) !== lastMk) { lastMk = tg.mk || 0; const e = tf.querySelector('.tmk'); e.innerHTML = ''; if (tg.mk) { const mine = CLASSES[c.cls].mark === tg.mk, cl = MARKS[tg.mk].cls; e.append(ic(CLASSES[cl].ic), ' ' + t(mine ? 'mark.mine' : 'mark.hit', t('cls.' + cl))); e.className = 'tmk' + (mine ? '' : ' go'); e.style.color = hex(MARKS[tg.mk].c); } }
  } else if (lastTf !== null) { lastTf = null; tf.classList.add('hidden'); }
  if (me.down) { const b = $('down').querySelector('i'); if (b) b.style.width = (me.reviveT / 2.5 * 100) + '%'; }
  mmT -= dt; if (mmT <= 0) { mmT = .1; drawMini(); }
}
function drawMini() {
  const M0 = G.me, me = M0.inside ? { x: M0.inside.ox, z: M0.inside.oz, ry: M0.ry } : M0, cv = $('mm'), g = cv.getContext('2d'), S = 150, Rw = 62, k = S / (Rw * 2), ms = 256 / 340;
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
  const hr = G.hour, night = hr < 5.5 || hr > 19.5; { const i = SN.info(), f = { winter: 'saturate(.5) brightness(1.35)', christmas: 'saturate(.5) brightness(1.35)', autumn: 'sepia(.45) saturate(1.35)', spring: 'saturate(1.15) brightness(1.06)' }[i.key] || ''; if ($('mm').style.filter !== f) $('mm').style.filter = f; $('season').textContent = i.icon + ' ' + t('sn.' + i.key) + (i.day ? ' · ' + t('sn.day', i.day, SN.DAYS) : ''); } $('clock').textContent = (night ? '🌙 ' : '☀️ ') + String(Math.floor(hr)).padStart(2, '0') + ':' + String(Math.floor(hr % 1 * 6) * 10).padStart(2, '0');
  const gd = $('tracker').querySelector('.tq.on b'); if (gd && G.guide) gd.dataset.d = Math.round(G.guide.d) + ' m';
}
function toast(text, cls = '') { const T = $('toasts'), e = h('div', { class: 'toast ' + cls }, text); T.append(e); while (T.children.length > 5) T.firstChild.remove(); setTimeout(() => e.classList.add('out'), 3200); setTimeout(() => e.remove(), 3700); }
let banT = 0;
function banner(title, sub) { const b = $('banner'); b.innerHTML = ''; b.append(h('h2', null, title), sub && h('p', null, sub)); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('show'), 3600); }
function num(x, y, z, text, cls) {
  vp.set(x, y, z).project(G.camera); if (vp.z > 1) return;
  const e = h('div', { class: 'num ' + cls, style: `left:${(vp.x * .5 + .5) * innerWidth + (Math.random() - .5) * 30}px;top:${(-vp.y * .5 + .5) * innerHeight}px` }, text); $('nums').append(e); setTimeout(() => e.remove(), 900);
}
// a line of chat: shown for a while under the party frames, and kept for the chat window
const chatHist = [];
function chatLine(name, text, mine, color) {
  chatHist.push({ name, text, mine, color }); if (chatHist.length > 30) chatHist.shift(); sfx('click');
  const L = $('chatlog'), e = h('div', { class: 'cl' + (mine ? ' me' : '') }, h('b', { style: 'color:' + hex(color || 0xffffff) }, name + ': '), text); L.append(e); while (L.children.length > 4) L.firstChild.remove(); setTimeout(() => e.remove(), 9000);
  if (panel === 'chat') render();
}
// a quick dip to black around a change of place (going through a door)
function fade(fn) { const f = $('fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 140); }, 190); }
function flash() { const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function down(on) { const d = $('down'); d.classList.toggle('hidden', !on); d.innerHTML = ''; if (on) d.append(h('h2', null, t('down.title')), h('p', null, t(G.others.size ? 'down.coop' : 'down.solo')), h('div', { class: 'bar' }, h('i')), btn(t('down.respawn'), () => GM.respawn(), 'gold')); }
function prompt(label) { const p = $('prompt'); p.classList.toggle('hidden', !label); if (label) { p.innerHTML = ''; if (!touch) p.append(h('kbd', null, 'E')); p.append(label); } }
const RLV = { village: '', meadow: '1–3', lake: '1–3', wood: '3–5', marsh: '5–7', hollow: '7–8', crest: '9–10' };
function region(id) { $('mmname').textContent = t('reg.' + id); if (G.now > 3) banner(t('reg.' + id), RLV[id] ? t('lvl') + ' ' + RLV[id] : null); }
function event(ev) { const e = $('event'); e.classList.toggle('hidden', !ev || ev.s !== 'run'); if (ev) e.textContent = '📯 ' + t('ev.wave', Math.max(1, ev.w), ev.n) + (ev.alive > 0 ? '  ·  ' + ev.alive : ''); }

// ============ panels ============
export function open(name, arg) { if (!G.me) return; if (panel === name && arg === undefined) { closePanel(); return; } panel = name; panelArg = arg; sel = null; $('panel').classList.remove('hidden'); G.input.x = G.input.y = 0; G.input.btn = false; render(); }
export function closePanel() { const was = panel; panel = null; $('panel').classList.add('hidden'); G.fitting = false; if (was === 'wardrobe' && G.me && G.me.try) { G.me.try = null; GM.wear(); } if (was === 'trade' && G.trade) GM.tradeCancel(); }
// the trade window follows G.trade: opens when a trade starts (or someone asks), refreshes on every change, closes when it ends
function showTrade() { if (!G.me) return; if (G.trade) { if (panel !== 'trade') { panel = 'trade'; panelArg = undefined; sel = null; $('panel').classList.remove('hidden'); G.input.x = G.input.y = 0; G.input.btn = false; } render(); } else if (panel === 'trade') closePanel(); }
export const panelOpen = () => !!panel;
function render() {
  const P = $('panel'); P.innerHTML = ''; const body = h('div', { class: 'pbody' });
  P.classList.toggle('side', panel === 'wardrobe'); G.fitting = panel === 'wardrobe';
  const win = h('div', { class: 'win w-' + panel }, h('button', { class: 'x', onclick: closePanel }, '✕'), body); P.append(win); P.onclick = e => { if (e.target === P) closePanel(); };
  VIEWS[panel](body, panelArg);
}
const title = s => h('h2', null, s);
const statLine = (it, cmp) => ['pow', 'arm', 'hp', 'crit'].filter(k => it[k] || (cmp && cmp[k])).map(k => { const v = itemStat(it, k), d = cmp !== undefined ? v - (cmp ? itemStat(cmp, k) : 0) : 0; return h('div', { class: 'st' }, t('stat.' + k) + ' ', h('b', null, '+' + v + (k === 'crit' ? '%' : '')), d ? h('em', { class: d > 0 ? 'up' : 'dn' }, (d > 0 ? ' ▲' : ' ▼') + Math.abs(d)) : null); });
const itemTile = (it, on, extra) => h('button', { class: 'it r' + it.rar + (sel === it ? ' on' : ''), onclick: () => { sfx('click'); on(it); } }, slotIc(it.slot), h('small', null, it.lvl), it.plus ? h('em', null, '+' + it.plus) : null, extra);
const itemCard = (it, cmp) => [h('b', { class: 'c' + it.rar }, R.itemName(it)), h('small', null, t('rar.' + it.rar) + ' · ' + t('slot.' + it.slot) + ' · ' + t('lvl') + ' ' + it.lvl), statLine(it, cmp)];
const rewards = id => { const r = R.rewardOf(id); return h('div', { class: 'rw' }, h('span', null, '✨ ' + r.xp + ' XP'), r.gold ? h('span', null, '🪙 ' + r.gold) : null, r.potions ? h('span', null, '🧪 ×' + r.potions) : null, r.item ? h('span', { class: 'c' + r.item[1] }, slotIc(r.item[0]), ' ' + t('rar.' + r.item[1])) : null); };
const objs = id => h('ul', { class: 'objs' }, QUESTS[id].obj.map((o, i) => h('li', { class: G.me.c.quests[id] && R.objDone(id, i) ? 'ok' : '' }, R.objText(id, i))));

// the parts of a conversation beyond quests: a villager's own story, gifts, news, and naming who opened the door
function dialogSub(b, a, npc, back) {
  const c = G.me.c, say = text => open('dialog', { npc, hi: a.hi, v: 'say', text }), backBtn = btn(t('back'), back, 'ghost');
  if (a.v === 'say') b.append(h('p', { class: 'say' }, a.text), h('div', { class: 'row' }, backBtn));
  else if (a.v === 'talk') {
    const p = a.part; b.append(h('p', { class: 'say' }, p.text)); if (!a.spoke) { a.spoke = 1; speak(npc, 9); }
    if (p.ask) b.append(h('div', { class: 'opts' }, p.ask.map(([w, label]) => h('button', { class: 'opt way', onclick: () => { sfx('click'); say(ST.heard(npc, p, w)); } }, h('b', { style: 'color:' + VIRTUES[w].c }, ic(VIRTUES[w].ic)), h('span', null, label), h('em', null, t('vir.' + w))))));
    else { ST.heard(npc, p); b.append(h('div', { class: 'row' }, backBtn)); }
  } else if (a.v === 'gift') {
    const have = ST.GIFTS.filter(k => c.mats[k] > 0);
    b.append(h('p', { class: 'say' }, t(have.length ? 'gift.pick' : 'gift.none')), h('div', { class: 'opts' }, have.map(k => h('button', { class: 'opt', onclick: () => { toast(ST.gift(npc, k), 'gold'); open('dialog', { npc, hi: a.hi, v: 'gift' }); } }, h('b', null, MAT_ICON[k]), t('mat.' + k), h('em', null, '×' + c.mats[k])))), h('div', { class: 'row' }, backBtn));
  } else if (a.v === 'rk') {
    b.append(h('h3', null, t('rk.t')), h('p', { class: 'say' }, t('rk.ask', c.name)), h('h3', null, t('rk.clues')), c.clues.length ? h('ul', { class: 'objs' }, c.clues.map(id => h('li', null, ST.clueText(id)))) : h('small', { class: 'hint' }, t('rk.none')),
      h('div', { class: 'opts' }, CO.SUSPECTS.map(s => h('button', { class: 'opt', onclick: () => { sfx('click'); open('dialog', { npc, hi: a.hi, v: 'rk2', who: s }); } }, h('b', null, ic('padlock')), t('npc.' + s)))), h('div', { class: 'row' }, btn(t('rk.wait'), back, 'ghost')));
  } else if (a.v === 'rk2') {
    b.append(h('p', { class: 'say' }, t('rk.how', t('npc.' + a.who))), h('div', { class: 'opts' }, Object.keys(VIRTUES).map(w => h('button', { class: 'opt way', onclick: () => { const out = ST.judge(a.who, w); say(out || t('ch.taken')); } }, h('b', { style: 'color:' + VIRTUES[w].c }, ic(VIRTUES[w].ic)), h('span', null, t('rk.' + w)), h('em', null, t('vir.' + w))))),
      h('small', { class: 'hint' }, t('ch.co')), h('div', { class: 'row' }, btn(t('rk.wait'), back, 'ghost')));
  }
}
const deedText = d => { const who = CO.names(d.w && d.w.length ? d.w : [d.by], null); return d.k === 'ws' ? who + ' ' + t('ws.d.' + d.h) : d.k === 'done' ? t('co.d.done', who, QUESTS[d.q] ? t('q.' + d.q + '.name') : d.q) : d.k === 'lit' ? t('co.d.lit', who, t('lan.' + d.l)) : d.x === 'verdict' ? t('co.d.verdict', who, t('npc.' + d.who)) : t('co.d.q', who, t('ch.' + d.x.slice(2) + '.' + d.h)); };
const virRow = v => h('div', { class: 'virs' }, Object.keys(VIRTUES).map(k => h('span', { style: 'color:' + VIRTUES[k].c, title: t('vir.' + k) }, ic(VIRTUES[k].ic), ' ' + t('vir.' + k) + ' ', h('b', null, (v || {})[k] || 0))));
const VIEWS = {
  // a decision inside a main quest, taken once for the whole Company
  choice(b, a) {
    const q = a.q, c = G.me.c, done = () => { closePanel(); if (a.cb) a.cb(); };
    if (a.out) { b.append(title(t('ch.' + q + '.t')), h('p', { class: 'say' }, a.out), h('div', { class: 'row' }, btn(t('close'), done, 'gold big'))); return; }
    b.append(title(t('ch.' + q + '.t')), h('p', { class: 'say' }, t('ch.' + q, c.name)), h('div', { class: 'opts' }, ST.options(q).map(o => h('button', { class: 'opt way' + (o.ok ? '' : ' off'), onclick: () => { if (!o.ok) { sfx('deny'); return; } const out = ST.decide(q, o.k); if (out == null) { toast(t('ch.taken')); done(); return; } a.out = out; render(); } },
      h('b', { style: 'color:' + VIRTUES[o.k].c }, ic(VIRTUES[o.k].ic)), h('span', null, t('ch.' + q + '.' + o.k)), h('em', null, o.ok ? t('vir.' + o.k) : t('ch.need', t('vir.' + o.k), o.need))))),
      h('small', { class: 'hint' }, t('ch.co') + (G.others.size ? ' ' + t('ch.with', CO.names(CO.present(), c.id)) : '')), h('div', { class: 'row' }, btn(t('ch.later'), closePanel, 'ghost')));
  },
  chat(b) {
    const send = () => { const i = $('chatin'); if (i && i.value.trim()) { GM.chat(null, i.value); i.value = ''; i.focus(); } };
    b.append(title(t('chat.title')), h('div', { class: 'phrases' }, GM.PHRASES.map(q => h('button', { class: 'chip', onclick: () => { GM.chat(q); closePanel(); } }, t('chat.' + q)))),
      h('div', { class: 'row chatrow' }, h('input', { id: 'chatin', maxlength: 80, placeholder: t('chat.type'), autocomplete: 'off', onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter') send(); else if (e.key === 'Escape') closePanel(); } }), btn(t('chat.send'), send, 'gold')),
      h('div', { class: 'chathist' }, chatHist.length ? chatHist.slice(-12).map(m => h('div', { class: 'cl' + (m.mine ? ' me' : '') }, h('b', { style: 'color:' + hex(m.color || 0xffffff) }, m.name + ': '), m.text)) : h('small', { class: 'hint' }, t(G.others.size ? 'chat.empty' : 'chat.alone'))));
    if (!touch) setTimeout(() => { const i = $('chatin'); if (i) i.focus(); }, 30);
  },
  // Ilse's wardrobe: try anything on for free, pay once for what you keep, and change back whenever you like
  wardrobe(b) {
    const me = G.me, c = me.c, own = c.ward || (c.ward = []), KEY = { outfit: 'o', hat: 'h', cape: 'c' }, T = me.try || (me.try = { o: '', h: '', c: '', ...(c.look || {}), col: c.color });
    const has = (slot, id, price) => !price || own.includes(slot + ':' + id), slots = ['outfit', 'hat', 'cape'], price = slot => { const e = WARDROBE[slot].find(x => x[0] === T[KEY[slot]]); return e && !has(slot, e[0], e[1]) ? e[1] : 0; }, total = slots.reduce((a, s) => a + price(s), 0);
    b.append(title(t('wd.title')), h('p', { class: 'hint' }, t('wd.hint')));
    for (const slot of slots) b.append(h('h3', null, t('wd.' + slot)), h('div', { class: 'wrow' }, WARDROBE[slot].filter(([id]) => !(slot === 'outfit' && id === c.cls)).map(([id, pr]) => h('button', { class: 'chip wd' + (T[KEY[slot]] === id ? ' on' : ''), onclick: () => { sfx('equip'); T[KEY[slot]] = id; GM.wear(); render(); } }, t('wd.' + slot[0] + '.' + (id || 'none')), has(slot, id, pr) ? null : h('em', null, ' ' + pr + ' 🪙')))));
    b.append(h('h3', null, t('wd.color')), h('div', { class: 'row wcol' }, WARDROBE.color.map(col => h('button', { class: 'sw' + (T.col === col ? ' on' : ''), style: 'background:' + hex(col), onclick: () => { sfx('click'); T.col = col; GM.wear(); render(); } }))));
    b.append(h('div', { class: 'row' }, btn(t('wd.undo'), () => closePanel()), btn(total ? t('wd.buy', total) : t('wd.wear'), () => {
      if (c.gold < total) { sfx('deny'); toast(t('wd.poor', total - c.gold)); return; } c.gold -= total; for (const s of slots) { const id = T[KEY[s]], e = WARDROBE[s].find(x => x[0] === id); if (e && !has(s, id, e[1])) own.push(s + ':' + id); }
      c.look = { o: T.o, h: T.h, c: T.c }; c.color = T.col; me.try = null; GM.wear(); sfx(total ? 'coin' : 'equip'); R.saveStore(); closePanel(); toast('🪞 ' + t('wd.done'), 'gold'); }, 'gold big')), h('small', { class: 'hint' }, '🪙 ' + c.gold));
  },
  confirm(b, a) { b.append(h('p', { class: 'say' }, a.text), h('div', { class: 'row' }, btn(a.no, () => { closePanel(); a.cb(false); }, 'ghost'), btn(a.yes, () => { closePanel(); a.cb(true); }, 'gold big'))); },
  bag(b) {
    const c = G.me.c, st = G.me.st, worn = sel && SLOTS.find(k => c.equip[k] === sel);
    b.append(title(t('p.bag')), h('div', { class: 'cols' },
      h('div', { class: 'col' }, h('div', { class: 'eqg' }, SLOTS.map(s => { const it = c.equip[s]; return h('div', { class: 'eqc' }, it ? itemTile(it, x => { sel = x; render(); }) : h('div', { class: 'it empty' }, slotIc(s)), h('small', null, t('slot.' + s))); })),
        h('div', { class: 'stats' }, [['❤️', st.hp], ['⚔️', Math.round(st.pow)], ['🛡️', Math.round(st.red * 100) + '%'], ['🎯', st.crit + '%']].map(([i, v]) => h('span', null, i + ' ' + v))),
        worn ? h('div', { class: 'detail' }, itemCard(sel), h('div', { class: 'row' }, btn(t('unequip'), () => { R.unequip(worn); sel = null; render(); }))) : null),
      h('div', { class: 'col' }, h('div', { class: 'res' }, h('span', null, '🪙 ' + c.gold), h('span', null, '🧪 ' + c.potions), Object.keys(MAT_ICON).filter(k => c.mats[k]).map(k => h('span', { title: t('mat.' + k) }, MAT_ICON[k] + ' ' + c.mats[k])), h('span', { class: c.inv.length >= BAG ? 'bad' : '' }, '🎒 ' + c.inv.length + '/' + BAG)),
        h('div', { class: 'grid' }, c.inv.map(it => itemTile(it, x => { sel = x; render(); })), Array.from({ length: Math.max(0, BAG - c.inv.length) }, () => h('div', { class: 'it empty' }))),
        sel && c.inv.includes(sel) ? h('div', { class: 'detail' }, itemCard(sel, c.equip[sel.slot] || null), h('div', { class: 'row' }, btn(t('equip'), () => { R.equip(sel); sel = null; render(); }, 'gold'), h('small', { class: 'hint' }, t('bag.sellat', itemValue(sel))))) : h('small', { class: 'hint' }, t('bag.hint')),
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: R.store.set.autoEquip ? '' : null, onchange: e => { R.store.set.autoEquip = e.target.checked; R.saveStore(); } }), t('set.auto')))));
  },
  hero(b) {
    const c = G.me.c, st = G.me.st, tp = R.talentPoints(c), ap = R.attrPoints(c), C = CLASSES[c.cls];
    b.append(h('div', { class: 'faces' }, meWho('l'), h('div', { class: 'stats big' }, [['heart-plus', t('stat.hp'), st.hp], [C.wep, t('stat.pow'), Math.round(st.pow)], ['checked-shield', t('stat.arm'), Math.round(st.red * 100) + '%'], ['targeting', t('stat.crit'), st.crit + '%'], ['crystal-ball', t('stat.en'), st.en], ['sprint', t('stat.spd'), Math.round(st.spd / 7 * 100) + '%']].map(([i, n, v]) => h('span', { title: n }, ic(i), ' ' + n + ' ', h('b', null, v))))),
      h('div', { class: 'row tabs' }, [['attr', ap], ['tal', tp], ['team', 0]].map(([x, n]) => h('button', { class: 'chip' + (heroTab === x ? ' on' : ''), onclick: () => { heroTab = x; sel = null; render(); } }, t('hero.' + x), n > 0 ? h('em', { class: 'dot' }, n) : null))));
    if (heroTab === 'attr') {
      b.append(h('h3', null, t('new.attr') + ' ', h('em', { class: ap ? 'pts on' : 'pts' }, t('attr.left', ap))),
        h('div', { class: 'attrs' }, ATTRS.map(k => h('div', { class: 'attr' + (C.main === k ? ' main' : '') }, ic(ATTR_ICON[k]), h('div', null, h('span', null, t('attr.' + k)), h('small', null, t('attr.' + k + '.d'))), h('b', null, st.A[k]),
          h('button', { class: 'plus', disabled: ap ? null : '', onclick: () => R.spendAttr(k) }, '+')))),
        h('div', { class: 'row' }, ap ? btn(t('attr.rec'), () => { c.attr = R.recAttr(c.cls, ap, c.attr); R.refreshStats(); G.hooks.changed(); }, 'gold') : null, btn(t('respec'), () => { c.attr = {}; R.refreshStats(); G.hooks.changed(); }, 'ghost'),
          h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: c.auto ? '' : null, onchange: e => { c.auto = e.target.checked; if (c.auto) { R.autoSpend(c); R.refreshStats(); G.hooks.changed(); } } }), t('new.auto'))),
        h('small', { class: 'hint' }, t('attr.hint2', t('attr.' + C.main))), h('h3', null, t('vir.title')), virRow(c.vir), h('small', { class: 'hint' }, t('vir.hint')));
    } else if (heroTab === 'tal') {
      const T = sel && R.TAL[sel] ? R.TAL[sel] : null;
      b.append(h('h3', null, t('tal.title') + ' ', h('em', { class: tp ? 'pts on' : 'pts' }, t('tal.pts', tp))),
        h('div', { class: 'tree' }, Object.keys(TREES[c.cls]).map(path => { const pp = R.pathPts(c, path); return h('div', { class: 'path' }, h('b', null, t('path.' + path)), h('small', null, pp + ' / 6'),
          TREES[c.cls][path].map(([id, icn, max], i) => { const r = c.talents[id] || 0, open = pp >= TREE_NEED[i]; return [i ? h('i', { class: 'link' + (open ? ' on' : '') }) : null,
            h('button', { class: 'node' + (r ? ' has' : '') + (r >= max ? ' max' : '') + (open ? '' : ' shut') + (sel === id ? ' on' : '') + (R.canLearn(c, id) ? ' can' : ''), onclick: () => { sfx('click'); sel = id; render(); } }, ic(icn), h('em', null, r + '/' + max))]; })); })),
        T ? h('div', { class: 'detail' }, h('b', null, t('tl.' + sel)), h('small', null, t('path.' + T.path) + ' · ' + (c.talents[sel] || 0) + '/' + T.max + (R.pathPts(c, T.path) < TREE_NEED[T.i] ? ' · ' + t('tal.need', TREE_NEED[T.i], t('path.' + T.path)) : '')), h('p', null, talDesc(sel)),
          h('div', { class: 'row' }, btn(t('tal.learn'), () => R.spendTalent(sel), R.canLearn(c, sel) ? 'gold' : 'off'))) : h('small', { class: 'hint' }, t('tal.hint')),
        h('div', { class: 'row' }, btn(t('respec'), () => { sel = null; R.resetTalents(); }, 'ghost')));
    } else {
      b.append(h('h3', null, t('team.aura')), h('div', { class: 'tlist' }, Object.keys(AURAS).map(k => h('div', { class: 'trow' + (G.me.aura[k] ? ' on' : '') }, h('span', { class: 'ti', style: 'color:' + AURAS[k].c }, ic(AURAS[k].ic)), h('div', null, h('b', null, t('cls.' + k)), h('small', null, t('aura.' + k))), h('em', null, G.me.aura[k] ? '✔' : '—')))),
        h('small', { class: 'hint' }, t('team.aura.d')),
        h('h3', null, t('team.combo')), h('div', { class: 'tlist' }, Object.keys(MARKS).map(k => h('div', { class: 'trow on' }, h('span', { class: 'ti', style: 'color:' + hex(MARKS[k].c) }, ic(CLASSES[MARKS[k].cls].ic)), h('div', null, h('b', null, t('combo.' + k)), h('small', null, t('combo.' + k + '.d', t('cls.' + MARKS[k].cls))))))),
        h('small', { class: 'hint' }, t('team.combo.d')));
    }
    b.append(h('h3', null, '🐉 ' + t('fly.color')), h('div', { class: 'row' }, DRAGONS.map(col => h('button', { class: 'sw' + (GM.dragonHue() === col ? ' on' : ''), style: 'background:' + hex(col), onclick: () => { sfx('click'); GM.dragonColor(col); render(); } }))));
  },
  quests(b) {
    const c = G.me.c, ids = Object.keys(c.quests), tq = R.trackedQuest();
    b.append(title(t('p.quests')));
    b.append(h('div', { class: 'guide' }, face(G.npcs.fenna.model), h('p', null, h('b', null, t('npc.fenna') + ': '), '“' + ST.guide() + '”')));
    if (!ids.length) b.append(h('p', null, t('q.none')));
    for (const id of ids) { const q = QUESTS[id]; b.append(h('div', { class: 'qcard' + (id === tq ? ' on' : '') }, h('h3', null, (q.coop ? '👥 ' : '') + t('q.' + id + '.name'), h('em', null, t('qt.' + q.type) + ' · ' + t('lvl') + ' ' + q.lvl)), h('p', null, t(q.type === 'bounty' ? 'bounty.offer' : 'q.' + id + '.offer', c.name)), objs(id), rewards(id), h('div', { class: 'row' }, id !== tq ? btn(t('q.track'), () => { c.track = id; refresh(); }) : h('small', null, '📍 ' + t('q.tracking')), q.type !== 'main' ? btn(t('q.abandon'), () => R.abandon(id), 'ghost') : null))); }
    const rum = c.rum.filter(ST.rumourOpen); if (rum.length) b.append(h('h3', null, t('jr.rum')), h('ul', { class: 'objs' }, rum.map(r => h('li', null, ST.rumourText(r)))));
    if (c.clues.length) b.append(h('h3', null, t('jr.clues')), h('ul', { class: 'objs' }, c.clues.map(id => h('li', null, ST.clueText(id)))));
    const done = Object.keys(c.done).length; if (done) b.append(h('small', { class: 'hint' }, t('q.done', done) + ' · ' + t('o.lore', c.lore.length, LORE.length)));
  },
  map(b) {
    const S = 512, SW = Math.round(S * 616 / 340), cv = h('canvas', { width: SW, height: S, class: 'bigmap' }), g = cv.getContext('2d'), k = S / 340, P = (x, z) => [(x + 170) * k, (z + 170) * k], me = G.me;
    g.drawImage(mapCv, 0, 0, SW, S); g.textAlign = 'center'; g.font = '700 15px Cinzel, serif'; g.lineWidth = 4; g.strokeStyle = 'rgba(10,10,20,.8)'; g.fillStyle = '#ffeec8';
    const lab = (s, x, z, dy = 0) => { const [px, py] = P(x, z); g.strokeText(s, px, py + dy); g.fillText(s, px, py + dy); };
    lab(t('reg.village'), 0, 0, -14); lab(t('reg.wood'), -88, -28, 30); lab(t('reg.marsh'), 92, 44, -22); lab(t('reg.hollow'), -24, 112, -34); lab(t('reg.crest'), 24, -112, 34); lab(t('reg.lake'), 62, -46, 4);
    const dot = (x, z, col, r = 5) => { const [px, py] = P(x, z); g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#000'; g.stroke(); };
    for (const id in LANTERNS) dot(LANTERNS[id].x, LANTERNS[id].z, GM.isLit(id) ? '#ffd76a' : '#6a5a8a', 6);
    me.c.lore.forEach(i => dot(LORE[i][0], LORE[i][1], '#7fe0ff', 3));
    for (const id in me.c.quests) { const tg = R.questTarget(id); if (tg) { const [px, py] = P(tg.x, tg.z); g.strokeStyle = '#ffd23a'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 8, 0, 7); g.stroke(); } }
    for (const o of G.others.values()) dot(o.x, o.z, '#5fe0ff');
    { const rm = me.inside; dot(rm ? rm.ox : me.x, rm ? rm.oz : me.z, '#fff', 6); }
    b.append(title(t('p.map')), cv, h('small', { class: 'hint' }, t('map.hint')));
  },
  social(b) {
    const st = R.store, link = location.origin + location.pathname + '?join=' + st.set.code;
    const C = CO.co(), mem = CO.members(), rec = CO.recent(8);
    b.append(title(t('co.title')), h('input', { class: 'coname', maxlength: 24, placeholder: t('co.name'), value: C.name || '', onchange: e => { CO.setName(e.target.value.trim().slice(0, 24)); } }),
      h('div', { class: 'list' }, mem.map(m => h('div', { class: 'srow' }, h('div', null, ic(CLASSES[m.cls].ic), ' ', h('b', null, m.name), ' · ' + t('lvl') + ' ' + m.lvl), virRow(m.v)))),
      h('h3', null, t('co.chron')), rec.length ? h('ul', { class: 'objs chron' }, rec.map(d => h('li', null, deedText(d), h('em', null, ' · ' + new Date(d.t).toLocaleDateString(lang(), { day: 'numeric', month: 'short' }))))) : h('small', { class: 'hint' }, t('co.empty')),
      h('small', { class: 'hint' }, t('co.hint')), h('h3', null, t('p.social')));
    if (net.isHost) {
      b.append(h('p', null, t('so.code')), h('div', { class: 'code' }, st.set.code, h('small', null, net.online ? '🟢 ' + t('so.online') : '🔴 ' + t('so.offline'))),
        btn('🔗 ' + t('so.copy'), e => { navigator.clipboard && navigator.clipboard.writeText(link).then(() => { e.target.textContent = '✓ ' + t('so.copied'); }, () => { }); }),
        h('p', null, t('so.joinh')), h('div', { class: 'row' }, h('input', { id: 'jc2', maxlength: 4, placeholder: 'ABCD', autocapitalize: 'characters' }), btn(t('so.join'), () => join($('jc2').value), 'gold')));
    } else b.append(h('p', null, t('so.in', net.code) + (net.via === 'relay' ? ' ' + t('so.relay') : '')), btn(t('so.leave'), () => { GM.hostOwn(); closePanel(); }));
    if (G.others.size) b.append(h('h3', null, t('so.party')), h('div', { class: 'list' }, [...G.others.values()].map(o => h('div', { class: 'srow' }, h('div', null, CLASSES[o.cls].icon + ' ' + o.name + ' · ' + t('lvl') + ' ' + o.lvl), btn('🤝 ' + t('tr.trade'), () => { closePanel(); GM.tradeAsk(o.id); })))));
    b.append(h('small', { class: 'hint' }, t('so.hint')), h('details', { class: 'netlog' }, h('summary', null, t('so.details')), h('pre', null, (net.isHost ? 'host ' : 'guest ') + (net.code || '') + ' · direct ' + (net.direct ? 'open' : 'closed') + ' · relays ' + net.relays.filter(r => r.up).length + (net.via ? ' · via ' + net.via : '') + '\n' + net.diary.join('\n'))));
  },
  settings(b) {
    const st = R.store.set, c = G.me.c, tog = (label, val, fn) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: val ? '' : null, onchange: e => fn(e.target.checked) }), label);
    b.append(title(t('p.settings')),
      h('div', { class: 'row' }, ['nl', 'en'].map(l => h('button', { class: 'chip' + (lang() === l ? ' on' : ''), onclick: () => { setLang(l); st.lang = l; R.saveStore(); GM.relabel(); showHud(); render(); region(G.region); } }, l === 'nl' ? 'Nederlands' : 'English'))),
      h('h3', null, t('set.diff')), h('div', { class: 'row' }, ['easy', 'normal', 'hard'].map(d => h('button', { class: 'chip' + (c.diff === d ? ' on' : ''), onclick: () => { c.diff = d; render(); } }, t('diff.' + d)))), h('small', { class: 'hint' }, t('diff.' + c.diff + '.d')),
      h('h3', null, t('set.gfx')), h('div', { class: 'row' }, ['auto', 'low', 'high'].map(q => h('button', { class: 'chip' + (st.quality === q ? ' on' : ''), onclick: () => { st.quality = q; R.saveStore(); location.reload(); } }, t('gfx.' + q)))),
      tog(t('set.sound'), st.sound, v => { st.sound = v; setAudio(st.sound, st.music); R.saveStore(); }), tog(t('set.music'), st.music, v => { st.music = v; setAudio(st.sound, st.music); R.saveStore(); }), tog(t('set.auto'), st.autoEquip, v => { st.autoEquip = v; R.saveStore(); }),
      h('h3', null, t('set.keys')), h('p', { class: 'keys' }, t(touch ? 'keys.touch' : 'keys.desk')),
      h('div', { class: 'row' }, document.documentElement.requestFullscreen ? btn('⛶ ' + t('set.full'), () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); }) : null, btn(t('set.exit'), () => G.exitToTitle(), 'ghost')),
      h('small', { class: 'hint credits' }, t('credits')));
  },
  dialog(b, a) {
    const c = G.me.c, npc = a.npc, N = NPCS[npc];
    const hearts = LIKES[npc] ? '♥'.repeat(R.hearts(npc)) + '♡'.repeat(5 - R.hearts(npc)) : null, back0 = () => open('dialog', { npc, hi: a.hi });
    b.append(h('div', { class: 'faces' }, who(G.npcs[npc] && G.npcs[npc].model, t('npc.' + npc), hearts, 'warrior', null, 'l'), meWho('r')));
    if (a.v) { dialogSub(b, a, npc, back0); return; }
    if (a.q) {
      const id = a.q, q = QUESTS[id], st = R.qStatus(id), back = btn(t('back'), () => open('dialog', { npc }), 'ghost'), bt = q.type === 'bounty';
      b.append(h('h3', null, (q.coop ? '👥 ' : '') + t('q.' + id + '.name'), h('em', null, t('qt.' + q.type))));
      if (st === 'told') b.append(h('p', { class: 'say' }, ST.tale(id)), h('div', { class: 'row' }, back, btn(t('told.ok'), () => { R.tell(id); open('dialog', { npc }); }, 'gold big')));
      else if (st === 'ready') b.append(h('p', { class: 'say' }, t(bt ? 'bounty.done' : 'q.' + id + '.done', c.name)), rewards(id), h('div', { class: 'row' }, back, btn(t('q.complete'), () => { const fin = () => { R.complete(id); open('dialog', { npc }); }; if (ST.canChoose(id)) open('choice', { q: id, cb: fin }); else fin(); }, 'gold big')));
      else if (st === 'avail') b.append(h('p', { class: 'say' }, t(bt ? 'bounty.offer' : 'q.' + id + '.offer', c.name)), objs(id), rewards(id),
        h('small', { class: 'hint' + (c.lvl < q.lvl ? ' warn' : '') }, t('q.rec', q.lvl) + (q.coop ? ' · 👥 ' + t('q.coop') : '')), h('div', { class: 'row' }, back, btn(t('q.accept'), () => { R.accept(id); closePanel(); }, 'gold big')));
      else b.append(h('p', { class: 'say' }, t('q.wait')), objs(id), h('div', { class: 'row' }, back));
      return;
    }
    if (!a.hi) { a.hi = ST.greeting(npc); speak(npc); } b.append(h('p', { class: 'say' }, a.hi));
    const opts = h('div', { class: 'opts' });
    for (const { id, st } of R.npcQuests(npc)) opts.append(h('button', { class: 'opt ' + st, onclick: () => { sfx('click'); open('dialog', { npc, q: id }); } }, h('b', null, st === 'ready' || st === 'told' ? '?' : st === 'avail' ? '!' : '…'), (st === 'told' ? t('q.told') + ': ' : '') + (QUESTS[id].coop ? '👥 ' : '') + t('q.' + id + '.name'), h('em', null, t('lvl') + ' ' + QUESTS[id].lvl)));
    if (npc === 'roos' && c.quests.c1 && !R.isReady('c1') && !(G.ev && G.ev.s === 'run')) opts.append(h('button', { class: 'opt gold', onclick: () => { GM.startDefend(); closePanel(); } }, h('b', null, '📯'), t('ev.start')));
    if (NPCS[npc].wardrobe) opts.append(h('button', { class: 'opt gold', onclick: () => { sfx('equip'); open('wardrobe'); } }, h('b', null, ic('shiny-purse')), t('wd.open')));
    if (npc === 'fenna') opts.append(h('button', { class: 'opt gold', onclick: () => { sfx('click'); speak(npc); open('dialog', { npc, hi: a.hi, v: 'say', text: '“' + ST.guide() + '”' }); } }, h('b', null, '🧭'), t('gd.opt')));
    if (npc === 'mara' && CO.choice('verdict')) opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); open('dialog', { npc, hi: a.hi, v: 'say', text: t('mo.mara', t('npc.' + CO.culprit())) + ' ' + t('mo.' + CO.culprit()) }); } }, h('b', null, ic('padlock')), t('mo.opt')));
    if (npc === 'mara' && ST.verdictOpen()) opts.append(h('button', { class: 'opt gold', onclick: () => { sfx('click'); open('dialog', { npc, hi: a.hi, v: 'rk' }); } }, h('b', null, ic('padlock')), t('rk.opt')));
    if (LIKES[npc]) {
      const tk = ST.talk(npc);
      if (tk) opts.append(h('button', { class: 'opt' + (tk.locked ? ' off' : ''), onclick: () => { if (tk.locked) { toast(t('tk.more')); return; } sfx('click'); open('dialog', { npc, hi: a.hi, v: 'talk', part: tk }); } }, h('b', null, ic('conversation')), t('dlg.talk'), tk.locked ? h('em', null, '♥') : null));
      opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); open('dialog', { npc, hi: a.hi, v: 'say', text: ST.rumour(npc) || t('dlg.nonews') }); } }, h('b', null, ic('scroll-unfurled')), t('dlg.news')));
      opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); open('dialog', { npc, hi: a.hi, v: 'gift' }); } }, h('b', null, ic('heart-plus')), t('dlg.gift')));
    }
    if (SE.WINTER && SE.GIVERS.includes(npc) && SE.tree() && !SE.gave(npc)) opts.append(h('button', { class: 'opt gold', onclick: () => { SE.addOrn(npc); R.addTrust(npc, 1); sfx('ready'); open('dialog', { npc, hi: a.hi, v: 'say', text: t('ws.give', t('npc.' + npc), t('ws.item.' + npc)) + ' (' + SE.count() + '/' + SE.NEED + ')' }); } }, h('b', null, '🎄'), t('ws.ask')));
    if (N.shop) opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); shopTab = 'buy'; open('shop', npc); } }, h('b', null, ic('shiny-purse')), t('shop.open')));
    if (npc === 'hilde') opts.append(h('button', { class: 'opt', onclick: () => { sfx('heal'); G.me.hp = G.me.st.hp; G.me.en = G.me.st.en; toast(t('inn.rested'), 'gold'); closePanel(); } }, h('b', null, ic('small-fire')), t('inn.rest')));
    if (npc === 'bram' && c.flags.forge) opts.append(h('button', { class: 'opt', onclick: () => { sfx('click'); shopTab = 'forge'; open('shop', npc); } }, h('b', null, ic('anvil')), t('shop.forge')));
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
    if (shopTab === 'buy') { const stock = R.shopStock(); b.append(h('div', { class: 'list' }, stock.map(it => h('div', { class: 'srow' }, itemTile(it, () => { }), h('div', null, itemCard(it, c.equip[it.slot] || null)), btn('🪙 ' + Math.round(itemValue(it) * 4 * R.priceMul(npc)), () => { if (R.buyItem(it, Math.round(itemValue(it) * 4 * R.priceMul(npc)))) { stock.splice(stock.indexOf(it), 1); toast('🎁 ' + R.itemName(it), 'r' + it.rar); } render(); }, c.gold >= Math.round(itemValue(it) * 4 * R.priceMul(npc)) ? 'gold' : 'off'))), stock.length ? null : h('p', null, t('shop.empty')))); }
    else if (shopTab === 'sell') b.append(h('div', { class: 'list' }, c.inv.length ? c.inv.map(it => h('div', { class: 'srow' }, itemTile(it, () => { }), h('div', null, itemCard(it)), btn(t('sell') + ' 🪙' + itemValue(it), () => R.sellItem(it)))) : h('p', null, t('shop.nothing'))));
    else b.append(h('p', null, t('forge.d')), h('div', { class: 'list' }, SLOTS.filter(s => c.equip[s]).map(s => { const it = c.equip[s], k = reinforceCost(it), ok = it.plus < 5 && c.gold >= k.gold && (c.mats.ore || 0) >= k.ore; return h('div', { class: 'srow' }, itemTile(it, () => { }), h('div', null, itemCard(it)), it.plus >= 5 ? h('small', null, 'MAX') : btn('🔨 🪙' + k.gold + ' ⛏️' + k.ore, () => { R.reinforce(it); }, ok ? 'gold' : 'off')); })));
  },
  trade(b) {
    const T = G.trade, c = G.me.c; if (!T) return;
    if (T.pending) { b.append(title('🤝 ' + t('tr.title', T.name)), h('p', null, t(T.pending === 'in' ? 'tr.wants' : 'tr.wait', T.name)), h('div', { class: 'row' }, T.pending === 'in' ? btn(t('tr.accept'), () => GM.tradeAnswer(true), 'gold') : null, btn(t(T.pending === 'in' ? 'tr.decline' : 'tr.stop'), () => T.pending === 'in' ? GM.tradeAnswer(false) : GM.tradeCancel(), 'ghost'))); return; }
    const mine = T.give.items.map(id => c.inv.find(i => i.id === id)).filter(Boolean), lock = T.ready, chg = f => { if (lock) return; f(); GM.tradeOffer(); };
    const step = (k, max, icon) => h('div', { class: 'trn' }, h('span', null, icon + ' ' + T.give[k]), [-10, -1, 1, 10].map(d => h('button', { class: 'chip' + (lock ? ' off' : ''), onclick: () => chg(() => { sfx('click'); T.give[k] = Math.max(0, Math.min(max, T.give[k] + d)); }) }, (d > 0 ? '+' : '') + d)));
    { const o = G.others.get(T.id); b.append(title(t('tr.title', T.name)), h('div', { class: 'faces' }, meWho('l'), ic('shaking-hands', 'mid'), o ? who(o.model, o.name, t('cls.' + o.cls) + ' · ' + t('lvl') + ' ' + o.lvl, o.cls, o.g, 'r') : null)); }
    b.append(h('div', { class: 'cols tr' },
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
    const P = { ...LANTERNS, ...WAYPOSTS }, lit = [...Object.keys(LANTERNS).filter(id => GM.isLit(id)), ...Object.keys(WAYPOSTS).filter(id => G.me.c.flags['way_' + id])].filter(id => id !== from);
    b.append(h('h2', null, t('lan.' + from)), h('p', { class: 'say' }, t(lit.length ? 'travel.d' : 'travel.none')), h('div', { class: 'opts' }, lit.map(id => h('button', { class: 'opt gold', onclick: () => { const L = P[id]; GM.teleport(L.x + 1, L.z + 3.6 * (L.s || .8)); closePanel(); } }, h('b', null, LANTERNS[id] ? '🏮' : '⭐'), t('lan.' + id)))), btn(t('close'), closePanel, 'ghost'));
  },
};
// join a friend's world by its code; always says what is happening, and why it did not work
function join(code, wait) {
  code = (code || '').trim().toUpperCase(); if (code.length !== 4) { toast(t('so.badcode'), 'bad'); return; }
  if (code === R.store.set.code) { // our own code: only a mistake if we really are the one hosting it (a second tab of the same browser shares the code)
    if (wait) { setTimeout(() => { if (G.me) join(code); }, 3500); return; } if (net.isHost && net.online) { toast(t('so.owncode'), 'bad'); return; }
  }
  const J = $('joining'); J.textContent = '⏳ ' + t('so.joining', code); J.classList.remove('hidden'); closePanel();
  GM.joinWorld(code, (ok, why) => { J.classList.add('hidden'); if (ok) { toast('👥 ' + t('so.joined', code), 'gold'); banner(t('so.joined', code)); } else toast(t(why === 'peer-unavailable' ? 'so.fail' : 'so.fail2', code) + ' [' + why + ']', 'bad'); });
}
export { join as joinCode };

// ============ touch joystick ============
export function joyShow(x, y) { const j = $('joy'); j.classList.remove('hidden'); j.style.left = x + 'px'; j.style.top = y + 'px'; j.firstChild.style.transform = 'translate(-50%,-50%)'; }
export function joyMove(dx, dy) { $('joy').firstChild.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; }
export function joyHide() { $('joy').classList.add('hidden'); }
