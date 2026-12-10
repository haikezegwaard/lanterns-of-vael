// ---- Map constants (shared by world + game). Extend the map by adding places, paths, spawns and quests here. ----
export const PLACES = { village: [0, 0], wood: [-88, -28], marsh: [92, 44], hollow: [-24, 112], crest: [24, -112], lake: [62, -46] };
export const LANTERNS = {
  hearth: { x: 0, z: 0, s: 1.25 },
  wood: { x: -104, z: -40, s: 1 },
  marsh: { x: 108, z: 54, s: 1 },
  crest: { x: 24, z: -121, s: 1.8 },
};
export const PATHS = [
  [[0, 0], [-30, -8], [-62, -20], [-88, -30], [-104, -40]],
  [[0, 0], [34, 12], [64, 30], [92, 44], [108, 54]],
  [[0, 0], [-6, 40], [-16, 72], [-24, 84], [-24, 104]],
  [[0, 0], [10, -34], [30, -62], [27, -90], [24, -112]],
  [[30, -62], [40, -41]],
];
export const REGIONS = [
  { id: 'village', c: [0, 0], r: 38 },
  { id: 'wood', c: PLACES.wood, r: 56, lantern: 'wood' },
  { id: 'marsh', c: PLACES.marsh, r: 54, lantern: 'marsh' },
  { id: 'hollow', c: PLACES.hollow, r: 36, lantern: 'crest' },
  { id: 'crest', c: PLACES.crest, r: 50, lantern: 'crest' },
  { id: 'lake', c: PLACES.lake, r: 30 },
];
export const HOUSES = [
  { x: -16, z: 8, w: 6, d: 5, h: 3.2, roof: 0xd8c8a0, wall: 0xf2ead8 },
  { x: 15, z: 13, w: 5, d: 5, h: 3, roof: 0xc8c0a0, wall: 0xfff6e6 },
  { x: 8, z: 21, w: 5.5, d: 4.5, h: 3, roof: 0xe0cca0, wall: 0xf0e4cc },
  { x: -10, z: -21, w: 6, d: 6, h: 4.4, roof: 0xb8b4a8, wall: 0xe8e4dc },
  { x: 17, z: -14, w: 8, d: 6, h: 3.6, roof: 0xd8c098, wall: 0xfff2dc },
  { x: -20, z: -16, w: 6, d: 5, h: 3, roof: 0xe4d4a4, wall: 0xf4e8d0 },
  { x: -13, z: 24, w: 5, d: 5, h: 3, roof: 0xccc0a4, wall: 0xf6ecd8 },
  { x: 28, z: -4, w: 3.6, d: 3.6, h: 6.5, roof: 0xb0a890, wall: 0xcfcac0 },
];
export const NPCS = {
  mara: { x: 3, z: -5, look: 'elder', color: 0x7a5aa8 },
  bram: { x: -11.5, z: 7.5, look: 'smith', color: 0x8a4b2f, shop: 'gear' },
  wil: { x: 11, z: 10.5, look: 'herbal', color: 0x4f8a52, shop: 'potion' },
  fenna: { x: 5, z: 15.5, look: 'child', color: 0xe07a9a },
  joris: { x: -23, z: -10, look: 'farmer', color: 0xb08a3a },
  roos: { x: 25, z: 2, look: 'guard', color: 0x4a6a9a },
  tobias: { x: -6.5, z: -15.5, look: 'scholar', color: 0x3f5f8f },
  board: { x: 9, z: -8.5, look: 'board' },
};
export const LORE = [[-14, -29], [37, -36], [-121, -10], [-96, -57], [80, 63], [-22, 80], [45, -84], [38, 112]];
export const CHESTS = [[-58, 48], [80, -20], [-124, -46], [120, 26], [-44, 118], [-60, -76], [24, -98], [-80, 20]];

// ---- Classes, skills, talents ----
export const CLASSES = {
  warrior: { icon: '⚔️', hp: 135, hpL: 22, pow: 11, powL: 2.4, range: 3, melee: true, atkCd: .55, arm: 12, skills: ['cleave', 'shield', 'whirl'] },
  ranger: { icon: '🏹', hp: 100, hpL: 16, pow: 10, powL: 2.3, range: 20, atkCd: .62, arm: 5, skills: ['power', 'volley', 'eagle'], proj: 0xffe9a8 },
  mage: { icon: '🔮', hp: 92, hpL: 14, pow: 11, powL: 2.5, range: 18, atkCd: .78, arm: 3, skills: ['fireball', 'nova', 'meteor'], proj: 0x8fd0ff },
  druid: { icon: '🌿', hp: 108, hpL: 17, pow: 9.5, powL: 2.2, range: 16, atkCd: .72, arm: 6, skills: ['mend', 'roots', 'bloom'], proj: 0x9dff8a },
};
export const SKILLS = {
  cleave: { icon: '🪓', cd: 4, cost: 20, lvl: 1 }, shield: { icon: '🛡️', cd: 14, cost: 15, lvl: 3 }, whirl: { icon: '🌀', cd: 15, cost: 35, lvl: 6 },
  power: { icon: '🎯', cd: 5, cost: 20, lvl: 1 }, volley: { icon: '🌧️', cd: 11, cost: 30, lvl: 3 }, eagle: { icon: '🦅', cd: 20, cost: 25, lvl: 6 },
  fireball: { icon: '🔥', cd: 4, cost: 22, lvl: 1 }, nova: { icon: '❄️', cd: 13, cost: 30, lvl: 3 }, meteor: { icon: '☄️', cd: 18, cost: 40, lvl: 6 },
  mend: { icon: '💚', cd: 6, cost: 25, lvl: 1 }, roots: { icon: '🌱', cd: 11, cost: 25, lvl: 3 }, bloom: { icon: '🌸', cd: 20, cost: 40, lvl: 6 },
};
export const PASSIVES = { tough: { icon: '❤️' }, might: { icon: '💪' }, swift: { icon: '💨' } };
export const MAX_RANK = 5, MAX_LVL = 12;
export const xpFor = l => 60 + l * l * 40;

// ---- Enemies ----
export const ENEMIES = {
  gloomling: { model: 'blob', hp: 38, dmg: 5, spd: 3.2, range: 1.8, atk: 1.5, aggro: 11, xp: 1 },
  mireling: { model: 'blob', tint: 0x2f6b4a, eye: 0xb8ff6a, hp: 46, dmg: 6, spd: 3.4, range: 1.8, atk: 1.5, aggro: 12, xp: 1.1 },
  boar: { model: 'boar', hp: 58, dmg: 6.5, spd: 4.6, range: 2, atk: 1.6, aggro: 8, xp: 1.1 },
  wolf: { model: 'wolf', hp: 50, dmg: 7.5, spd: 5.4, range: 2, atk: 1.3, aggro: 14, xp: 1.2 },
  thornling: { model: 'thorn', hp: 62, dmg: 7.5, spd: 2.8, range: 2.1, atk: 1.6, aggro: 11, xp: 1.3 },
  thornguard: { model: 'thorn', scale: 2.5, hp: 1300, dmg: 12, spd: 3, range: 3.6, atk: 1.9, aggro: 17, xp: 7, boss: true, tele: { r: 5.5, every: 7, mult: 2 }, respawn: 120 },
  wisp: { model: 'wisp', hp: 42, dmg: 8.5, spd: 3, range: 13, atk: 2.1, aggro: 15, xp: 1.3, ranged: 0x9fe8ff },
  marshmother: { model: 'blob', tint: 0x234f3c, eye: 0xd8ff6a, crown: true, scale: 4.2, hp: 2400, dmg: 12, spd: 2.5, range: 5, atk: 2, aggro: 20, xp: 14, boss: true, coop: true, tele: { r: 7.5, every: 6.5, mult: 1.8 }, summon: { type: 'mireling', n: 2, at: [.75, .5, .25] }, respawn: 240 },
  bat: { model: 'bat', hp: 36, dmg: 6.5, spd: 5.6, range: 1.9, atk: 1.1, aggro: 13, xp: 1.1 },
  hollow: { model: 'hollow', hp: 84, dmg: 9.5, spd: 3.6, range: 2.5, atk: 1.5, aggro: 13, xp: 1.6 },
  golem: { model: 'golem', hp: 2700, dmg: 13, spd: 2.6, range: 4.4, atk: 2.2, aggro: 20, xp: 14, boss: true, coop: true, tele: { r: 7.5, every: 6.5, mult: 2 }, respawn: 240 },
  warden: { model: 'warden', hp: 3800, dmg: 13, spd: 3.5, range: 4.4, atk: 1.9, aggro: 26, xp: 22, boss: true, coop: true, tele: { r: 8, every: 6, mult: 2, multi: 3 }, summon: { type: 'gloomling', n: 3, at: [.66, .33] }, respawn: 300 },
};
export const eHp = (type, lvl) => Math.round(ENEMIES[type].hp * (1 + .28 * (lvl - 1)));
export const eDmg = (type, lvl) => ENEMIES[type].dmg * (1 + .2 * (lvl - 1));
export const eXp = (type, lvl) => Math.round((10 + lvl * 5) * ENEMIES[type].xp);

// type, level, x, z, count, scatter radius
export const SPAWNS = [
  ['gloomling', 1, 38, -18, 4, 9], ['gloomling', 1, -34, 30, 4, 9], ['gloomling', 2, 22, 52, 4, 10], ['gloomling', 2, -44, -34, 3, 8],
  ['boar', 2, -50, 60, 3, 10], ['boar', 3, 34, 80, 3, 10], ['boar', 3, -70, 44, 2, 8],
  ['wolf', 3, -68, -8, 3, 8], ['wolf', 4, -84, -54, 3, 8], ['wolf', 4, -112, -14, 3, 8], ['wolf', 3, -74, -40, 2, 6],
  ['thornling', 4, -96, -30, 3, 6], ['thornling', 5, -114, -44, 2, 5], ['thornguard', 5, -100, -47, 1, 0],
  ['mireling', 5, 72, 30, 4, 9], ['mireling', 6, 100, 30, 3, 8], ['mireling', 6, 82, 50, 3, 7],
  ['wisp', 6, 94, 58, 3, 7], ['wisp', 6, 114, 40, 3, 7], ['wisp', 7, 84, 68, 2, 6], ['marshmother', 7, 100, 76, 1, 0],
  ['bat', 7, -32, 104, 3, 5], ['bat', 7, -12, 116, 3, 5], ['hollow', 8, -34, 114, 2, 4], ['hollow', 8, -14, 106, 2, 4], ['golem', 8, -24, 121, 1, 0],
  ['hollow', 9, 31, -86, 3, 6], ['hollow', 9, 8, -96, 3, 6], ['wisp', 9, 42, -104, 2, 5], ['hollow', 10, 10, -116, 2, 4], ['warden', 10, 24, -109, 1, 0],
  ['bat', 8, 27, -80, 3, 5],
];

// ---- Items ----
export const RAR = [{ k: 'common', c: '#d5dbe0', m: 1 }, { k: 'uncommon', c: '#6fe06f', m: 1.18 }, { k: 'rare', c: '#5ab0ff', m: 1.38 }, { k: 'epic', c: '#d08bff', m: 1.62 }];
export const SLOTS = ['weapon', 'head', 'chest', 'arms', 'legs', 'feet', 'trinket'];
export const ARMOR = { head: .18, chest: .34, arms: .12, legs: .24, feet: .12 }; // each piece's share of a full suit's protection
export const SLOT_ICON = { weapon: '🗡️', head: '⛑️', chest: '🥋', arms: '🧤', legs: '👖', feet: '🥾', trinket: '📿' };
export const BAG = 30;
export const MAT_ICON = { herb: '🌿', mushroom: '🍄', moonpetal: '🌸', ore: '⛏️', shard: '💠' };
export function makeItem(slot, lvl, rar, uname) {
  const m = RAR[rar].m, it = { id: Math.random().toString(36).slice(2, 9), slot, lvl, rar, plus: 0, n: Math.floor(Math.random() * 2) };
  if (uname) it.u = uname;
  if (slot === 'weapon') it.pow = Math.round((3 + lvl * 2.2) * m);
  const w = ARMOR[slot];
  if (w) { // a full suit is a little stronger than the old single armour piece; gloves add some power, helmets some crit
    it.arm = Math.max(1, Math.round((6 + lvl * 3) * m * 1.2 * w)); it.hp = Math.max(1, Math.round((8 + lvl * 5) * m * 1.2 * w));
    if (slot === 'arms') it.pow = Math.max(1, Math.round((.6 + lvl * .22) * m)); if (slot === 'head') it.crit = 1 + (rar > 1 ? 1 : 0);
  }
  if (slot === 'trinket') { it.hp = Math.round((6 + lvl * 4) * m); it.crit = Math.round(2 + rar * 1.5); }
  for (let i = 0; i < rar; i++) {
    const k = ['pow', 'hp', 'crit', 'arm'][Math.floor(Math.random() * 4)];
    it[k] = (it[k] || 0) + Math.max(1, Math.round({ pow: lvl * .5, hp: lvl * 4, crit: 2, arm: lvl }[k] * (w ? .3 + w : 1)));
  }
  return it;
}
export const itemStat = (it, k) => Math.round((it[k] || 0) * (1 + .1 * (it.plus || 0)));
export const itemValue = it => Math.round((5 + it.lvl * 3) * (1 + it.rar) * (1 + .2 * (it.plus || 0)) * (ARMOR[it.slot] ? .45 + ARMOR[it.slot] : 1));
export const reinforceCost = it => ({ gold: 20 * (it.plus + 1) * (1 + it.rar), ore: 2 });
export const POTION_PRICE = 12;

// ---- Quests. obj types: talk(npc) kill(e,n) item(i,n) use(o) lore(n) event(ev). `last` = needs earlier objectives done. ----
export const QUESTS = {
  m1: { type: 'main', giver: 'mara', lvl: 1, obj: [{ t: 'talk', npc: 'bram' }, { t: 'kill', e: 'gloomling', n: 5, at: [38, -18] }], rw: { xp: 120, gold: 15, item: ['weapon', 1] } },
  m2: { type: 'main', giver: 'mara', lvl: 4, req: ['m1'], obj: [{ t: 'kill', e: 'thornguard', n: 1, at: [-100, -47] }, { t: 'use', o: 'wood', last: true, at: [-104, -40] }], rw: { xp: 420, gold: 40, item: ['chest', 1] } },
  m3: { type: 'main', giver: 'mara', lvl: 6, req: ['m2'], obj: [{ t: 'item', i: 'shard', n: 4, at: [94, 58] }, { t: 'use', o: 'marsh', last: true, at: [108, 54] }], rw: { xp: 650, gold: 60, item: ['trinket', 2] } },
  m4: { type: 'main', coop: true, giver: 'mara', lvl: 8, req: ['m3'], obj: [{ t: 'kill', e: 'golem', n: 1, at: [-24, 121] }], rw: { xp: 950, gold: 100, item: ['legs', 2] } },
  m5: { type: 'main', coop: true, giver: 'mara', lvl: 10, req: ['m4'], obj: [{ t: 'kill', e: 'warden', n: 1, at: [24, -109] }, { t: 'use', o: 'crest', last: true, at: [24, -121] }], rw: { xp: 1600, gold: 250, item: ['weapon', 3] } },
  s1: { type: 'side', giver: 'fenna', lvl: 1, obj: [{ t: 'use', o: 'cat', at: [-70, -30] }], rw: { xp: 90, gold: 5, item: ['trinket', 1, 'ribbon'] } },
  s2: { type: 'side', giver: 'joris', lvl: 3, obj: [{ t: 'kill', e: 'wolf', n: 6, at: [-68, -8] }], rw: { xp: 300, gold: 35 } },
  s3: { type: 'side', giver: 'wil', lvl: 1, obj: [{ t: 'item', i: 'herb', n: 5 }, { t: 'item', i: 'mushroom', n: 3, at: [-62, -20] }], rw: { xp: 150, gold: 10, potions: 3 } },
  s4: { type: 'side', giver: 'wil', lvl: 3, req: ['s3'], obj: [{ t: 'item', i: 'moonpetal', n: 4, at: [38, -38] }], rw: { xp: 350, gold: 30, potions: 5 } },
  s5: { type: 'side', giver: 'bram', lvl: 2, req: ['m1'], obj: [{ t: 'item', i: 'ore', n: 5, at: [-22, 70] }], rw: { xp: 300, gold: 50, flag: 'forge' } },
  s6: { type: 'side', giver: 'joris', lvl: 2, obj: [{ t: 'kill', e: 'boar', n: 5, at: [-50, 60] }], rw: { xp: 180, gold: 20 } },
  s7: { type: 'side', giver: 'tobias', lvl: 1, obj: [{ t: 'lore', n: 8 }], rw: { xp: 800, gold: 100, item: ['trinket', 3, 'tome'] } },
  c1: { type: 'coop', coop: true, repeat: true, giver: 'roos', lvl: 2, obj: [{ t: 'event', ev: 'defend', n: 1, at: [25, 2] }], rw: { xpL: 45, gold: 40 } },
  c2: { type: 'coop', coop: true, giver: 'roos', lvl: 7, req: ['m2'], obj: [{ t: 'kill', e: 'marshmother', n: 1, at: [100, 76] }], rw: { xp: 900, gold: 120, item: ['head', 2] } },
  b1: { type: 'bounty', repeat: true, giver: 'board', lvl: 1, obj: [{ t: 'kill', e: 'gloomling', n: 8, at: [22, 52] }], rw: { xpL: 28, gold: 15 } },
  b2: { type: 'bounty', repeat: true, giver: 'board', lvl: 3, obj: [{ t: 'kill', e: 'wolf', n: 6, at: [-84, -54] }], rw: { xpL: 30, gold: 25 } },
  b3: { type: 'bounty', repeat: true, giver: 'board', lvl: 6, obj: [{ t: 'kill', e: 'wisp', n: 6, at: [114, 40] }], rw: { xpL: 32, gold: 40 } },
  b4: { type: 'bounty', repeat: true, giver: 'board', lvl: 9, obj: [{ t: 'kill', e: 'hollow', n: 6, at: [31, -86] }], rw: { xpL: 34, gold: 60 } },
};
export const DEFEND = { x: 34, z: 4, waves: [['gloomling', 4], ['gloomling', 5], ['wolf', 4], ['mireling', 5], ['hollow', 3]] };
