// ---- Map constants (shared by world + game). Extend the map by adding places, paths, spawns and quests here. ----
export const PLACES = { village: [0, 0], wood: [-88, -28], marsh: [92, 44], hollow: [-24, 112], crest: [24, -112], lake: [62, -46] };
export const LANTERNS = {
  hearth: { x: 0, z: 0, s: 1.25 },
  wood: { x: -104, z: -40, s: 1 },
  marsh: { x: 108, z: 54, s: 1 },
  crest: { x: 24, z: -121, s: 1.8 },
};
// Other settlements: the ground is levelled like Brindel's (inner, outer radius). Harrowmere lies on the mainland, across the causeway.
export const TOWNS = [{ id: 'harrow', c: [274, 18], r: [25, 40] }, { id: 'mirror', c: [92, -22], r: [9, 17] }, { id: 'woodend', c: [-50, 8], r: [8, 16] }];
export const CAUSEWAY = [148, 34, 250, 24];
export const PATHS = [
  [[0, 0], [-30, -8], [-62, -20], [-88, -30], [-104, -40]],
  [[0, 0], [34, 12], [64, 30], [92, 44], [108, 54]],
  [[0, 0], [-6, 40], [-16, 72], [-24, 84], [-24, 104]],
  [[0, 0], [10, -34], [30, -62], [27, -90], [24, -112]],
  [[30, -62], [40, -41]],
  [[108, 54], [130, 44], [148, 34], [250, 24], [274, 18]], // the causeway to Harrowmere
  [[274, 18], [290, -36], [302, -92]], [[274, 18], [296, 62], [322, 106]], [[274, 18], [332, 8], [394, 0]], // north to the Saltmarch, south to the Downs, east to the King's Gate
  [[34, 12], [62, -4], [92, -22]], [[-30, -8], [-42, 2], [-50, 8]], // to the hamlets of Mirrormere and Woodend
];
export const REGIONS = [
  { id: 'mirror', c: [92, -22], r: 15 }, { id: 'woodend', c: [-50, 8], r: 14 },
  { id: 'village', c: [0, 0], r: 38 },
  { id: 'wood', c: PLACES.wood, r: 56, lantern: 'wood' },
  { id: 'marsh', c: PLACES.marsh, r: 54, lantern: 'marsh' },
  { id: 'hollow', c: PLACES.hollow, r: 36, lantern: 'crest' },
  { id: 'crest', c: PLACES.crest, r: 50, lantern: 'crest' },
  { id: 'lake', c: PLACES.lake, r: 30 },
  { id: 'harrow', c: [274, 18], r: 40 }, { id: 'salt', c: [302, -92], r: 72 }, { id: 'downs', c: [322, 106], r: 72 }, { id: 'strait', c: [200, 28], r: 46 },
];
// which way a house looks: towards the point c it was given, else towards the middle of Brindel's square
export const facing = H => { const C = H.c || [0, 0], L = Math.hypot(C[0] - H.x, C[1] - H.z) || 1; return [(C[0] - H.x) / L, (C[1] - H.z) / L]; };
export const HOUSES = [
  // Brindel's market place: the old houses stand in four straight rows facing it (c: the point their door looks at). up: two storeys, base: stone ground floor, rf: tile | slate | wood (else thatch), steep: roof pitch
  { x: -20, z: 7.5, c: [-8, 7.5], w: 6, d: 5, h: 3.2, roof: 0xd8c8a0, wall: 0xe9cf96 },
  { x: 19.5, z: 15.2, c: [8, 15.2], w: 5, d: 5, h: 3, roof: 0xc8c0a0, wall: 0xfff6e6, base: 1 },
  { x: 8.5, z: 22, c: [8.5, 10], w: 5.5, d: 4.5, h: 3, roof: 0xe0cca0, wall: 0xd3dcc0, rf: 'wood' },
  { x: -10, z: -21.5, c: [-10, -8], w: 6, d: 6, h: 5.4, roof: 0xb8b4a8, wall: 0xe8e4dc, up: 1, rf: 'slate', steep: 1.15 },
  { x: 17.8, z: -20.5, c: [17.8, -8], w: 8.6, d: 6, h: 5.6, roof: 0xd8c098, wall: 0xf0d9b0, up: 1, rf: 'tile' }, // the inn: the biggest house on the market
  { x: -20.5, z: -14.5, c: [-8, -14.5], w: 6, d: 5, h: 3, roof: 0xe4d4a4, wall: 0xe2b79c },
  { x: -13, z: 22.5, c: [-13, 10], w: 5, d: 5, h: 3, roof: 0xccc0a4, wall: 0xf6ecd8, base: 1, rf: 'tile' },
  { x: 28, z: -4, w: 3.6, d: 3.6, h: 6.5, roof: 0xb0a890, wall: 0xcfcac0, tower: 1 },
  // Brindel's four streets: houses stand in rows along the roads out of the square, doors on the street (c: the point of the road they face; st: house style)
  { x: 31.9, z: 17.8, c: [33.9, 12], w: 5.4, d: 5, h: 3.1, roof: 0xc4b890, wall: 0xe9cf96, st: 2, rf: 'tile' }, { x: 40.8, z: 7.8, c: [38.7, 13.7], w: 5, d: 4.6, h: 5, roof: 0xd2c29a, wall: 0xf4ecd8, st: 1, up: 1, base: 1 },
  { x: 40.3, z: 20.8, c: [42.4, 15], w: 4.6, d: 4.6, h: 2.9, roof: 0xc8bc98, wall: 0xc9d6c0, st: 6 },
  { x: -30.3, z: -14.5, c: [-31.9, -8.5], w: 5, d: 4.8, h: 3, roof: 0xdccba0, wall: 0xe2b79c, st: 5, rf: 'slate', steep: 1.2 }, { x: -33.5, z: -2.5, c: [-31.9, -8.5], w: 5.6, d: 4.8, h: 5.2, roof: 0xd8c8a0, wall: 0xf6ecd6, st: 0, up: 1, rf: 'wood' },
  { x: 1.1, z: 34.5, c: [-5, 33.6], w: 5, d: 4.6, h: 3, roof: 0xcabb94, wall: 0xd9c7a2, st: 4, base: 1 }, { x: -12.3, z: 40.6, c: [-6.2, 41.5], w: 5.2, d: 5, h: 3.1, roof: 0xd0c098, wall: 0xf0e4cc, st: 2, rf: 'tile', steep: 1.15 },
  { x: 14.9, z: -29, c: [9, -30.7], w: 5, d: 4.8, h: 4.9, roof: 0xc6ba96, wall: 0xbfcbd6, st: 1, up: 1, rf: 'slate' }, { x: 3.1, z: -32.4, c: [9, -30.7], w: 4.8, d: 4.6, h: 3, roof: 0xd6c69e, wall: 0xf4ead6, st: 6 },
  // Harrowmere: grey roofs of driftwood and slate around the Star-post
  ...[[262, 6, 1], [276, 1, 2], [289, 9, 5], [292, 26, 0], [281, 36, 6], [265, 34, 4]].map(([x, z, st], i) => ({ x, z, w: 5 + (i % 3) * .5, d: 4.8, h: 3 + (i % 2) * .3, roof: [0x9aa0a6, 0xa8a69c, 0x8e969e][i % 3], wall: [0xe6e8e2, 0xdfe2dc, 0xecebe2][i % 3], st, c: [274, 18] })),
  // the hamlets: Mirrormere by the lake, Woodend at the edge of the Whisperwood
  ...[[85, -16, 1], [100, -18, 6], [93, -31, 2]].map(([x, z, st]) => ({ x, z, w: 4.8, d: 4.6, h: 2.9, roof: 0xc8bc98, wall: 0xf0e8d6, st, c: [92, -22] })),
  ...[[-57, 5, 4], [-45, 15, 1], [-55, 16, 5]].map(([x, z, st]) => ({ x, z, w: 4.8, d: 4.6, h: 2.9, roof: 0xb8a884, wall: 0xe8dcc4, st, c: [-50, 8] })),
  // three more on the market place, closing the rows (not entered; kept at the end so every older house keeps its number)
  { x: -2.2, z: -21, c: [-2.2, -8], w: 5, d: 4.8, h: 5, roof: 0xd2c29a, wall: 0xe6c88c, st: 1, up: 1, rf: 'tile' }, { x: -20.5, z: 14.6, c: [-8, 14.6], w: 4.8, d: 4.6, h: 3, roof: 0xc8bc98, wall: 0xcdd8c2, st: 6 },
  { x: 15.8, z: 22.2, c: [15.8, 10], w: 5, d: 4.8, h: 3.1, roof: 0xcabb94, wall: 0xf2e8d4, st: 2, base: 1, rf: 'slate' },
];
// places you can travel to like a lit Lantern, once you have been there
export const WAYPOSTS = { harrow: { x: 271.5, z: 20.5 } };
// home: the house (index in HOUSES) a villager goes into for the night, via: points to walk past on the way there.
// path: where a villager goes during the day: [x, z, seconds to stay, what to do there ('talk', 'sit', 'work' = hammering), x/z to face]. They stop and turn to you when you come close.
export const NPCS = {
  mara: { x: 3, z: -5, look: 'elder', color: 0x7a5aa8, home: 6, via: [[-7.5, 3]], path: [[3, -5, 16], [5.6, -2.6, 9, 'talk', 0, 0], [1.2, -7.6, 8]] },
  bram: { x: -11.5, z: 7.5, look: 'smith', color: 0x8a4b2f, shop: 'gear', home: 0, path: [[-11.3, 6.6, 14, 'work', -11.2, 5.4], [-13.3, 6.9, 6, null, -13.2, 5.2], [-10, 8.6, 5]] },
  wil: { x: 11, z: 10.5, look: 'herbal', color: 0x4f8a52, shop: 'potion', home: 1, path: [[11, 10.5, 12, null, 13, 9], [9.2, 12.4, 7], [12.4, 11.6, 6, 'talk', 13, 9]] },
  fenna: { x: 5, z: 15.5, look: 'child', color: 0xe07a9a, run: 1, home: 2, path: [[5, 15.5, 4], [0.5, 13.2, 1.5], [-2.5, 16.5, 3, 'talk'], [2, 19, 1.5]] },
  joris: { x: -23, z: -10, look: 'farmer', color: 0xb08a3a, home: 5, path: [[-23, -10, 10], [-25.6, -12.6, 7, null, -32, -18], [-25.4, -7.6, 6]] },
  roos: { x: 25, z: 2, look: 'guard', color: 0x4a6a9a, path: [[25, 2, 9, null, 40, 6], [25.2, -2.6, 6, null, 40, -3], [27, 5.2, 6, null, 40, 9]] },
  tobias: { x: -6.5, z: -15.5, look: 'scholar', color: 0x3f5f8f, home: 3, path: [[-6.5, -15.5, 12], [-4.2, -13.8, 7, 'talk', 0, 0]] },
  board: { x: 9, z: -8.5, look: 'board' },
  // Harrowmere and the hamlets
  sille: { x: 272.5, z: 16.2, look: 'tide', color: 0x4a7a9a, path: [[272.5, 16.2, 14, null, 274, 18], [268.6, 22.4, 9, null, 252, 30], [276.8, 20.4, 8]] },
  dirk: { x: 263.4, z: 25.2, look: 'man2', color: 0x6a8a9a, shop: 'potion', path: [[263.4, 25.2, 16, 'work', 262, 27], [265.6, 23.6, 6]] },
  hale: { x: 254.5, z: 24.6, look: 'guard2', color: 0x3a5a7a, path: [[254.5, 24.6, 10, null, 240, 24], [257.5, 20.6, 7, null, 240, 20], [256, 28.4, 7, null, 240, 30]] },
  nelle: { x: 91.2, z: -24.6, look: 'woman3', color: 0x5a8aa8, path: [[91.2, -24.6, 14, null, 80, -30], [94.4, -22, 8], [89, -20.6, 9, 'work', 88, -19]] },
  garn: { x: -49, z: 9.6, look: 'man2', color: 0x7a5a3a, path: [[-49, 9.6, 12, 'work', -47.6, 10.6], [-52.4, 7.4, 8], [-50.6, 11.8, 7]] },
  ilse: { x: -13.3, z: -6.9, look: 'tailor', color: 0xc46a8a, wardrobe: 1, ry: 1.09 }, // the seamstress, at her stall on the west side of the square
  hilde: { x: 676.6, z: 396.85, look: 'innkeep', color: 0x8a5a3a, shop: 'potion', ry: 0 }, // the innkeeper stands behind her bar inside the inn (room 4, see interiors.js)
};
// villagers without a name: they only make the village feel lived in
// the wardrobe at Ilse's stall: [id, price]. Outfits are looks from RIG in models.js ('' = your class's own); owned things stay yours.
export const WARDROBE = {
  outfit: [['', 0], ['man', 0], ['woman3', 0], ['farmer', 3], ['woman2', 3], ['scholar', 5], ['innkeep', 5], ['smith', 8], ['guard', 15], ['warrior', 25], ['ranger', 25], ['mage', 25], ['druid', 25], ['rogue', 25]],
  hat: [['', 0], ['straw', 0], ['wreath', 0], ['cap', 4], ['ears', 6], ['wizard', 12], ['helm', 20], ['crown', 50]],
  cape: [['', 0], ['grey', 0], ['red', 4], ['blue', 4], ['green', 4], ['black', 8], ['white', 8], ['royal', 35]],
  color: [0xc0392b, 0xe67e22, 0xf1c40f, 0x27ae60, 0x16a085, 0x2980b9, 0x8e44ad, 0xe84393, 0xecf0f1, 0x34495e, 0x8d6e4a, 0x7ed6df],
};
export const FOLK = [
  // the watch on its rounds, children at play and people in the new lanes of Brindel
  { look: 'guard', run: 0, path: [[30, 16, 5, null, 40, 20], [10, 30, 5, null, 12, 44], [-22, 26, 5, null, -34, 34], [-30, -2, 5, null, -44, -4], [-12, -30, 5, null, -14, -44], [22, -24, 5, null, 32, -34]] },
  { look: 'guard2', path: [[-4, 40, 600, null, -6, 56]] }, { look: 'guard', path: [[-34, -8, 600, null, -50, -12]] }, { look: 'guard2', path: [[10, -38, 600, null, 12, -54]] },
  { look: 'child', run: 1, rate: 1.2, path: [[8, 8, 2], [-7, 9, 1.5], [-8, -6, 2], [6, -7, 1.5], [12, 2, 3, 'talk', 0, 0]] }, { look: 'child2', run: 1, rate: 1.25, path: [[6, 9.5, 1.5], [-8.5, 7, 2], [-6, -8, 1.5], [8, -5, 2], [10.5, 3.6, 3, 'talk', 12, 2]] },
  { look: 'woman2', path: [[-27, 12.5, 14, 'work', -30, 10], [-22, 20, 8], [-12, 14, 10, 'talk', -11.5, 7.5]] }, { look: 'man2', path: [[23, 23.5, 12, 'work', 27, 27], [31, 19, 9], [20, 12, 9, 'talk', 15, 13]] }, { look: 'farmer', path: [[3, 31, 15, 'work', 6, 35], [-8, 34, 8], [-16, 33, 10, 'work', -21, 38]] },
  { look: 'woman3', path: [[21, -25, 12, 'work', 25, -29], [13, -22, 8, 'talk', 17, -14], [30, -18, 9]] },
  // Harrowmere
  { look: 'guard2', gr: 24, path: [[286, 14, 600, null, 300, 12]] }, { look: 'guard', gr: 24, path: [[270, 31, 9, null, 270, 44], [279, 28, 8, null, 290, 40], [268, 8, 8, null, 262, -6]] },
  { look: 'woman3', path: [[267, 12, 12, 'work', 262, 6], [271, 22, 9, 'talk', 263.4, 25.2], [280, 14, 8]] }, { look: 'farmer', path: [[255, 33, 20, 'work', 250, 36], [259, 29, 8], [248.5, 33.4, 14, 'work', 244, 36]] }, { look: 'man2', path: [[284, 24, 12, 'work', 292, 26], [277, 30, 9, 'talk', 281, 36], [275, 12, 9]] }, { look: 'woman2', path: [[278, 21, 16, 'talk', 274, 18], [270, 26, 9]] },
  // the hamlets
  { look: 'guard', gr: 15, path: [[96, -26, 600, null, 108, -30]] }, { look: 'farmer', path: [[88, -19.6, 15, 'work', 85, -16], [96, -21, 9], [91.6, -28, 10, 'work', 93, -31]] },
  { look: 'guard2', gr: 15, path: [[-46, 4, 600, null, -40, -6]] }, { look: 'smith', path: [[-53.4, 12.6, 14, 'work', -55, 14], [-47.6, 12, 9, 'work', -46.4, 13.4], [-51, 5, 8]] },
  { look: 'woman2', path: [[-4.2, 12.2, 7, null, -6, 10], [2.2, 8.6, 3], [10.2, 8, 8, 'talk', 13, 9], [4.5, 3.5, 5, null, 0, 0]] },
  { look: 'woman3', path: [[-2.6, -10.6, 600, 'talk', -1.1, -10.1]] }, { look: 'man2', path: [[-1.1, -10.1, 600, 'talk', -2.6, -10.6]], rate: .8 },
  { look: 'traveller', path: [[5.14, 5.98, 600, 'sit', 0, 0]], seat: 1 },
  { look: 'hunter', path: [[30.5, 6.2, 12, null, 44, 8], [33, 3.4, 8, null, 44, 3]] },
  { look: 'guard2', path: [[26.4, -7.4, 600, null, 40, -8]] },
];
export const LORE = [[-14, -29], [37, -36], [-121, -10], [-96, -57], [80, 63], [-22, 80], [45, -84], [38, 112]];
export const CHESTS = [[-58, 48], [80, -20], [-124, -46], [120, 26], [-44, 118], [-60, -76], [24, -98], [-80, 20]];

// ---- Classes, skills, talents ----
// Four attributes (classic RPG): str = weapon damage + armour, agi = crits + speed, mag = spell power + energy, vit = life.
// Fighters (warrior, ranger) hit hard with Strength and have 3 skills; casters (mage, druid) are weak with a weapon but get 4 skills driven by Magic.
export const ATTRS = ['str', 'agi', 'mag', 'vit'];
export const ATTR_ICON = { str: 'biceps', agi: 'sprint', mag: 'crystal-wand', vit: 'heart-plus' };
export const START_PTS = 4, LVL_PTS = 2;
export const ORIGINS = { farm: { a: 'vit', ic: 'wheat' }, hunt: { a: 'agi', ic: 'deer-track' }, book: { a: 'mag', ic: 'spell-book' }, forge: { a: 'str', ic: 'anvil' } };
export const CLASSES = {
  warrior: { icon: '⚔️', ic: 'crossed-swords', wep: 'broadsword', role: ['tank', 'melee'], ease: 1, main: 'str', mark: 'w', attr: { str: 8, agi: 3, mag: 1, vit: 8 }, rec: ['str', 'vit'], hp: 112, hpL: 18.4, pow: 9.5, powL: 2.07, basic: 1, range: 3, melee: true, atkCd: .55, arm: 12, skills: ['cleave', 'shield', 'whirl'] },
  ranger: { icon: '🏹', ic: 'bowman', wep: 'pocket-bow', role: ['dps', 'far'], ease: 1, main: 'str', mark: 'r', attr: { str: 7, agi: 8, mag: 2, vit: 3 }, rec: ['str', 'agi'], hp: 93, hpL: 14.9, pow: 8.8, powL: 2.02, basic: 1, range: 20, atkCd: .62, arm: 5, skills: ['power', 'volley', 'eagle'], proj: 0xffe9a8 },
  mage: { icon: '🔮', ic: 'wizard-face', wep: 'wizard-staff', role: ['burst', 'control'], ease: 2, main: 'mag', mark: 'm', attr: { str: 1, agi: 4, mag: 10, vit: 5 }, rec: ['mag', 'vit'], hp: 82, hpL: 12.4, pow: 9.2, powL: 2.08, basic: .72, range: 18, atkCd: .78, arm: 3, skills: ['fireball', 'nova', 'meteor', 'blink'], proj: 0x8fd0ff },
  rogue: { icon: '🗡️', ic: 'hooded-assassin', wep: 'daggers', role: ['dps', 'melee'], ease: 2, main: 'agi', mark: 'g', attr: { str: 5, agi: 10, mag: 1, vit: 4 }, rec: ['agi', 'vit'], hp: 88, hpL: 14, pow: 8.4, powL: 1.95, basic: .8, range: 2.7, melee: true, atkCd: .42, arm: 6, skills: ['stab', 'fan', 'smoke'] },
  druid: { icon: '🌿', ic: 'oak-leaf', wep: 'wood-stick', role: ['heal', 'support'], ease: 2, main: 'mag', mark: 'd', attr: { str: 3, agi: 3, mag: 8, vit: 6 }, rec: ['mag', 'vit'], hp: 94, hpL: 14.8, pow: 8.2, powL: 1.9, basic: .72, range: 16, atkCd: .72, arm: 6, skills: ['mend', 'roots', 'bloom', 'bark'], proj: 0x9dff8a },
};
export const SKILLS = {
  cleave: { ic: 'axe-swing', cd: 4, cost: 20, lvl: 1 }, shield: { ic: 'vibrating-shield', cd: 14, cost: 15, lvl: 3 }, whirl: { ic: 'whirlwind', cd: 15, cost: 35, lvl: 6 },
  power: { ic: 'on-target', cd: 5, cost: 20, lvl: 1 }, volley: { ic: 'arrow-cluster', cd: 11, cost: 30, lvl: 3 }, eagle: { ic: 'eagle-emblem', cd: 20, cost: 25, lvl: 6 },
  fireball: { ic: 'fireball', cd: 4, cost: 22, lvl: 1 }, nova: { ic: 'ice-spell-cast', cd: 13, cost: 30, lvl: 3 }, meteor: { ic: 'meteor-impact', cd: 18, cost: 40, lvl: 6 }, blink: { ic: 'teleport', cd: 9, cost: 15, lvl: 2 },
  stab: { ic: 'backstab', cd: 6, cost: 20, lvl: 1 }, fan: { ic: 'thrown-daggers', cd: 10, cost: 30, lvl: 3 }, smoke: { ic: 'smoke-bomb', cd: 18, cost: 20, lvl: 6 },
  mend: { ic: 'healing', cd: 6, cost: 25, lvl: 1 }, roots: { ic: 'plant-roots', cd: 11, cost: 25, lvl: 3 }, bloom: { ic: 'lotus-flower', cd: 20, cost: 40, lvl: 6 }, bark: { ic: 'tree-branch', cd: 16, cost: 25, lvl: 2 },
};
// Party auras: every hero strengthens all friends within 30 m. Two heroes of the same class give the same aura once, so mixed parties are stronger.
export const AURAS = { warrior: { ic: 'checked-shield', c: '#8ab8ff' }, ranger: { ic: 'targeting', c: '#ffd060' }, mage: { ic: 'crystal-ball', c: '#b08aff' }, druid: { ic: 'oak-leaf', c: '#7adf6a' }, rogue: { ic: 'running-ninja', c: '#c8ccd8' } };
// Combo marks: a skill leaves its class's mark on an enemy for a few seconds; a hit from a hero of ANOTHER class sets off a combo.
export const MARKS = { w: { cls: 'warrior', c: 0xffb070 }, r: { cls: 'ranger', c: 0xffe060 }, m: { cls: 'mage', c: 0x8fe0ff }, d: { cls: 'druid', c: 0x7adf6a }, g: { cls: 'rogue', c: 0xc8ccd8 } };
// Talent trees: 3 paths per class, 3 talents per path: [id, icon, max rank, effect per rank]. The 2nd needs 2 points in its path, the 3rd needs 5.
export const TREES = {
  rogue: {
    shadow: [['g_edge', 'plain-dagger', 3, { pow: .05 }], ['g_ambush', 'backstab', 2, { sk_stab: .2, cd_stab: .1 }], ['g_vein', 'bleeding-wound', 1, { leech: .06 }]],
    trick: [['g_feet', 'sprint', 3, { spd: .03, cdr: .03 }], ['g_smoke', 'smoke-bomb', 2, { cd_smoke: .15, sk_smoke: .25 }], ['g_knives', 'thrown-daggers', 1, { sk_fan: .35 }]],
    luck: [['g_eye', 'targeting', 3, { crit: 3 }], ['g_crew', 'domino-mask', 2, { aura: .5 }], ['g_open', 'cracked-shield', 1, { combo: .3 }]],
  },
  warrior: {
    guard: [['w_skin', 'heart-plus', 3, { hp: .05 }], ['w_wall', 'vibrating-shield', 2, { cd_shield: .12, sk_shield: .25 }], ['w_second', 'heart-wings', 1, { second: 1 }]],
    fury: [['w_edge', 'broadsword', 3, { pow: .05 }], ['w_butcher', 'axe-swing', 2, { sk_cleave: .2, sk_whirl: .15 }], ['w_blood', 'bleeding-wound', 1, { leech: .06 }]],
    lead: [['w_rhythm', 'sprint', 3, { cdr: .04, spd: .02 }], ['w_rally', 'checked-shield', 2, { aura: .5 }], ['w_sunder', 'cracked-shield', 1, { combo: .3 }]],
  },
  ranger: {
    marks: [['r_aim', 'targeting', 3, { crit: 3 }], ['r_dead', 'on-target', 2, { sk_power: .25 }], ['r_head', 'headshot', 1, { critd: .5 }]],
    hunt: [['r_keen', 'pocket-bow', 3, { pow: .05 }], ['r_storm', 'arrow-cluster', 2, { sk_volley: .2, cd_volley: .1 }], ['r_double', 'double-shot', 1, { multi: .3 }]],
    scout: [['r_feet', 'sprint', 3, { spd: .03, cdr: .03 }], ['r_gift', 'eagle-emblem', 2, { cd_eagle: .15, sk_eagle: .25 }], ['r_pack', 'wolf-howl', 1, { aura: .5, combo: .25 }]],
  },
  mage: {
    fire: [['m_kindle', 'small-fire', 3, { pow: .05 }], ['m_blaze', 'fireball', 2, { sk_fireball: .2, sk_meteor: .15 }], ['m_shower', 'meteor-impact', 1, { cd_meteor: .4 }]],
    frost: [['m_frost', 'heart-plus', 3, { hp: .05 }], ['m_deep', 'ice-spell-cast', 2, { sk_nova: .2, frz: .5 }], ['m_ward', 'ice-cube', 1, { ward: 1 }]],
    arcane: [['m_flow', 'crystal-ball', 3, { en: .08 }], ['m_quick', 'teleport', 2, { cdr: .05, cd_blink: .15 }], ['m_echo', 'echo-ripples', 1, { echo: .2 }]],
  },
  druid: {
    life: [['d_hands', 'healing', 3, { heal: .08 }], ['d_deep', 'heart-plus', 2, { sk_mend: .2, cd_mend: .1 }], ['d_rebirth', 'angel-wings', 1, { revive: 1 }]],
    grove: [['d_bark', 'tree-branch', 3, { hp: .04, arm: .06 }], ['d_vines', 'plant-roots', 2, { sk_roots: .2, rootd: .5 }], ['d_keeper', 'oak-leaf', 1, { aura: 1 }]],
    wild: [['d_wild', 'thorny-vine', 3, { pow: .05 }], ['d_bloom', 'lotus-flower', 2, { sk_bloom: .2, cd_bloom: .1 }], ['d_wrath', 'lightning-tree', 1, { combo: .3 }]],
  },
};
export const TREE_NEED = [0, 2, 5];
export const MAX_LVL = 15;
export const xpFor = l => 60 + l * l * 40;

// ---- Story depth: three ways to be a hero, trust, and decisions the whole Company lives with ----
export const VIRTUES = { brave: { ic: 'sword-clash', c: '#ff9a6a' }, kind: { ic: 'heart-plus', c: '#ff8ab0' }, clever: { ic: 'spell-book', c: '#8ac8ff' } };
// trust points needed for 1..5 hearts with a villager
export const HEARTS = [2, 5, 9, 14, 20];
// what each villager likes to be given, and which kind of hero they warm to
export const LIKES = { mara: ['mushroom', 'kind'], bram: ['ore', 'brave'], wil: ['moonpetal', 'kind'], fenna: ['herb', 'brave'], joris: ['herb', 'kind'], roos: ['ore', 'brave'], tobias: ['moonpetal', 'clever'], hilde: ['mushroom', 'kind'] };
// the decision at the heart of each main quest. need: how strong in that way a hero must be (anyone of the party who is present counts)
export const CHOICES = { m1: { need: 0 }, m2: { need: 0 }, m3: { need: 1 }, m4: { need: 2 }, m5: { need: 3 } };
// villagers with a story of their own to tell (three parts, opening with 1, 2 and 3 hearts)
export const TALKERS = ['mara', 'bram', 'wil', 'fenna', 'joris', 'roos', 'tobias'];

// ---- Enemies ----
export const ENEMIES = {
  gloomling: { model: 'blob', hp: 38, dmg: 5, spd: 3.2, range: 1.8, atk: 1.5, aggro: 11, xp: 1 },
  mireling: { model: 'blob', skin: 'mire', tint: 0x2f6b4a, eye: 0xb8ff6a, hp: 46, dmg: 6, spd: 3.4, range: 1.8, atk: 1.5, aggro: 12, xp: 1.1 },
  boar: { model: 'boar', hp: 58, dmg: 6.5, spd: 4.6, range: 2, atk: 1.6, aggro: 8, xp: 1.1 },
  wolf: { model: 'wolf', hp: 50, dmg: 7.5, spd: 5.4, range: 2, atk: 1.3, aggro: 14, xp: 1.2 },
  thornling: { model: 'thorn', hp: 62, dmg: 7.5, spd: 2.8, range: 2.1, atk: 1.6, aggro: 11, xp: 1.3 },
  thornguard: { model: 'thorn', scale: 2.5, hp: 1300, dmg: 12, spd: 3, range: 3.6, atk: 1.9, aggro: 17, xp: 7, boss: true, tele: { r: 5.5, every: 7, mult: 2 }, respawn: 120 },
  wisp: { model: 'wisp', hp: 42, dmg: 8.5, spd: 3, range: 13, atk: 2.1, aggro: 15, xp: 1.3, ranged: 0x9fe8ff },
  marshmother: { model: 'blob', skin: 'marsh', tint: 0x234f3c, eye: 0xd8ff6a, crown: true, scale: 4.2, hp: 2400, dmg: 12, spd: 2.5, range: 5, atk: 2, aggro: 20, xp: 14, boss: true, coop: true, tele: { r: 7.5, every: 6.5, mult: 1.8 }, summon: { type: 'mireling', n: 2, at: [.75, .5, .25] }, respawn: 240 },
  bat: { model: 'bat', hp: 36, dmg: 6.5, spd: 5.6, range: 1.9, atk: 1.1, aggro: 13, xp: 1.1 },
  tidecrawler: { model: 'blob', skin: 'tide', tint: 0x2a6a78, eye: 0xa8f4ff, hp: 52, dmg: 6.5, spd: 3.7, range: 1.8, atk: 1.4, aggro: 12, xp: 1.2 },
  ashling: { model: 'blob', skin: 'ash', tint: 0x4a4444, eye: 0xff9a4a, hp: 58, dmg: 7, spd: 3.4, range: 1.8, atk: 1.5, aggro: 12, xp: 1.3 },
  hollow: { model: 'hollow', hp: 84, dmg: 9.5, spd: 3.6, range: 2.5, atk: 1.5, aggro: 13, xp: 1.6 },
  golem: { model: 'golem', hp: 2700, dmg: 13, spd: 2.6, range: 4.4, atk: 2.2, aggro: 20, xp: 14, boss: true, coop: true, tele: { r: 7.5, every: 6.5, mult: 2 }, respawn: 240 },
  warden: { model: 'warden', hp: 3800, dmg: 13, spd: 3.5, range: 4.4, atk: 1.9, aggro: 26, xp: 22, boss: true, coop: true, tele: { r: 8, every: 6, mult: 2, multi: 3 }, summon: { type: 'gloomling', n: 3, at: [.66, .33] }, respawn: 300 },
};
export const eHp = (type, lvl) => Math.round(ENEMIES[type].hp * (1 + .28 * (lvl - 1)));
export const eDmg = (type, lvl) => ENEMIES[type].dmg * (1 + .2 * (lvl - 1));
export const eXp = (type, lvl) => Math.round((10 + lvl * 5) * ENEMIES[type].xp);

// type, level, x, z, count, scatter radius
export const SPAWNS = [
  ['gloomling', 1, 58, -14, 4, 9], ['gloomling', 1, -52, 42, 4, 9], ['gloomling', 2, 22, 52, 4, 10], ['gloomling', 2, -44, -34, 3, 8],
  ['boar', 2, -50, 60, 3, 10], ['boar', 3, 34, 80, 3, 10], ['boar', 3, -70, 44, 2, 8],
  ['wolf', 3, -68, -8, 3, 8], ['wolf', 4, -84, -54, 3, 8], ['wolf', 4, -112, -14, 3, 8], ['wolf', 3, -74, -40, 2, 6],
  ['thornling', 4, -96, -30, 3, 6], ['thornling', 5, -114, -44, 2, 5], ['thornguard', 5, -100, -47, 1, 0],
  ['mireling', 5, 72, 30, 4, 9], ['mireling', 6, 100, 30, 3, 8], ['mireling', 6, 82, 50, 3, 7],
  ['wisp', 6, 94, 58, 3, 7], ['wisp', 6, 114, 40, 3, 7], ['wisp', 7, 84, 68, 2, 6], ['marshmother', 7, 100, 76, 1, 0],
  ['bat', 7, -32, 104, 3, 5], ['bat', 7, -12, 116, 3, 5], ['hollow', 8, -34, 114, 2, 4], ['hollow', 8, -14, 106, 2, 4], ['golem', 8, -24, 121, 1, 0],
  ['hollow', 9, 31, -86, 3, 6], ['hollow', 9, 8, -96, 3, 6], ['wisp', 9, 42, -104, 2, 5], ['hollow', 10, 10, -116, 2, 4], ['warden', 10, 24, -109, 1, 0],
  ['bat', 8, 27, -80, 3, 5],
  // the mainland: the Saltmarch in the north, the Ashen Downs in the south
  ['tidecrawler', 11, 262, -40, 4, 9], ['tidecrawler', 11, 300, -58, 4, 9], ['tidecrawler', 12, 280, -96, 4, 9], ['wolf', 12, 322, -72, 3, 8], ['wolf', 12, 340, -110, 3, 8], ['wisp', 12, 300, -124, 3, 7], ['tidecrawler', 13, 318, -140, 4, 8], ['hollow', 13, 352, -40, 2, 5],
  ['boar', 11, 300, 58, 3, 9], ['ashling', 12, 276, 84, 4, 9], ['ashling', 12, 318, 92, 4, 9], ['bat', 12, 344, 70, 3, 6], ['ashling', 13, 300, 128, 4, 9], ['hollow', 13, 336, 124, 3, 6], ['hollow', 14, 322, 150, 3, 6], ['wisp', 13, 362, 96, 2, 5],
  ['hollow', 14, 372, 10, 3, 6], ['hollow', 14, 380, -14, 2, 5],
];

// ---- Items ----
export const RAR = [{ k: 'common', c: '#d5dbe0', m: 1 }, { k: 'uncommon', c: '#6fe06f', m: 1.18 }, { k: 'rare', c: '#5ab0ff', m: 1.38 }, { k: 'epic', c: '#d08bff', m: 1.62 }];
export const SLOTS = ['weapon', 'head', 'chest', 'arms', 'legs', 'feet', 'trinket'];
export const ARMOR = { head: .18, chest: .34, arms: .12, legs: .24, feet: .12 }; // each piece's share of a full suit's protection
export const SLOT_ICON = { weapon: 'broadsword', head: 'visored-helm', chest: 'breastplate', arms: 'gauntlet', legs: 'armored-pants', feet: 'boots', trinket: 'gem-pendant' };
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
  // Midwinter (December and January): fetch the fir together, then decorate it and the village
  w1: { type: 'coop', coop: true, season: 'winter', giver: 'fenna', lvl: 1, obj: [{ t: 'use', o: 'fir', at: [-84, -34] }, { t: 'use', o: 'stand', last: true, at: [5.6, -4.6] }], rw: { xp: 260, gold: 30, potions: 2 } },
  w2: { type: 'coop', coop: true, season: 'winter', giver: 'fenna', lvl: 1, req: ['w1'], obj: [{ t: 'orn', n: 12, at: [5.6, -4.6] }, { t: 'use', o: 'star', last: true, at: [5.6, -4.6] }], rw: { xp: 700, gold: 120, item: ['trinket', 3, 'wstar'] } },
  // the first chapter of each villager's own thread: opens when they trust you (hearts), leaves something behind in the world
  f1: { type: 'side', coop: true, giver: 'fenna', lvl: 1, obj: [{ t: 'use', o: 'sparkhome', n: 3, at: [0, 0] }], rw: { xp: 220, gold: 20, potions: 2 } },
  t1: { type: 'side', giver: 'mara', lvl: 10, req: ['m5'], trust: ['mara', 2], obj: [{ t: 'item', i: 'moonpetal', n: 3, at: [38, -38] }, { t: 'use', o: 'cairn', last: true, at: [30.5, -104.5] }], rw: { xp: 900, gold: 80 } },
  t2: { type: 'side', giver: 'bram', lvl: 7, req: ['m3'], trust: ['bram', 2], obj: [{ t: 'item', i: 'ore', n: 6 }, { t: 'use', o: 'oldforge', last: true, at: [-16.5, 105] }], rw: { xp: 700, gold: 60, item: ['weapon', 2] } },
  t3: { type: 'side', giver: 'wil', lvl: 3, trust: ['wil', 2], obj: [{ t: 'item', i: 'moonpetal', n: 2, at: [38, -38] }, { t: 'item', i: 'herb', n: 4 }, { t: 'talk', npc: 'hilde' }], rw: { xp: 320, gold: 30, potions: 6 } },
  t4: { type: 'side', giver: 'tobias', lvl: 3, trust: ['tobias', 2], obj: [{ t: 'lore', n: 4 }, { t: 'talk', npc: 'mara' }], rw: { xp: 380, gold: 40 } },
  t5: { type: 'side', coop: true, giver: 'roos', lvl: 3, trust: ['roos', 2], obj: [{ t: 'talk', npc: 'joris' }, { t: 'talk', npc: 'bram' }, { t: 'talk', npc: 'hilde' }, { t: 'event', ev: 'defend', n: 1, at: [25, 2] }], rw: { xp: 450, gold: 60 } },
  t6: { type: 'side', giver: 'joris', lvl: 2, trust: ['joris', 2], obj: [{ t: 'kill', e: 'boar', n: 5, at: [-46, -4] }, { t: 'item', i: 'herb', n: 3 }], rw: { xp: 280, gold: 35, potions: 2 } },
  t7: { type: 'side', giver: 'hilde', lvl: 2, trust: ['hilde', 1], obj: [{ t: 'item', i: 'mushroom', n: 4 }, { t: 'talk', npc: 'wil' }], rw: { xp: 240, gold: 45 } },
  // act 2 begins: the road east
  m6: { type: 'main', giver: 'mara', lvl: 10, req: ['m5'], obj: [{ t: 'talk', npc: 'sille', at: [272.5, 16.2] }], rw: { xp: 900, gold: 80 } },
  m7: { type: 'main', giver: 'sille', lvl: 11, req: ['m6'], obj: [{ t: 'kill', e: 'tidecrawler', n: 8, at: [290, -70] }, { t: 'talk', npc: 'hale' }], rw: { xp: 1400, gold: 120, item: ['weapon', 3] } },
  x1: { type: 'side', giver: 'nelle', lvl: 3, obj: [{ t: 'use', o: 'bell', at: [62, -46] }], rw: { xp: 420, gold: 50, potions: 3 } },
  x2: { type: 'side', coop: true, giver: 'garn', lvl: 3, obj: [{ t: 'kill', e: 'wolf', n: 6, at: [-72, -14] }, { t: 'kill', e: 'thornling', n: 4, at: [-98, -32] }], rw: { xp: 480, gold: 55, item: ['chest', 2] } },
  x3: { type: 'side', giver: 'dirk', lvl: 11, req: ['m6'], obj: [{ t: 'kill', e: 'ashling', n: 6, at: [296, 88] }, { t: 'item', i: 'ore', n: 4 }], rw: { xp: 1100, gold: 110, potions: 4 } },
  c1: { type: 'coop', coop: true, repeat: true, giver: 'roos', lvl: 2, obj: [{ t: 'event', ev: 'defend', n: 1, at: [25, 2] }], rw: { xpL: 45, gold: 40 } },
  c2: { type: 'coop', coop: true, giver: 'roos', lvl: 7, req: ['m2'], obj: [{ t: 'kill', e: 'marshmother', n: 1, at: [100, 76] }], rw: { xp: 900, gold: 120, item: ['head', 2] } },
  b1: { type: 'bounty', repeat: true, giver: 'board', lvl: 1, obj: [{ t: 'kill', e: 'gloomling', n: 8, at: [22, 52] }], rw: { xpL: 28, gold: 15 } },
  b2: { type: 'bounty', repeat: true, giver: 'board', lvl: 3, obj: [{ t: 'kill', e: 'wolf', n: 6, at: [-84, -54] }], rw: { xpL: 30, gold: 25 } },
  b3: { type: 'bounty', repeat: true, giver: 'board', lvl: 6, obj: [{ t: 'kill', e: 'wisp', n: 6, at: [114, 40] }], rw: { xpL: 32, gold: 40 } },
  b4: { type: 'bounty', repeat: true, giver: 'board', lvl: 9, obj: [{ t: 'kill', e: 'hollow', n: 6, at: [31, -86] }], rw: { xpL: 34, gold: 60 } },
};
export const DEFEND = { x: 34, z: 4, waves: [['gloomling', 4], ['gloomling', 5], ['wolf', 4], ['mireling', 5], ['hollow', 3]] };
