// Rigged characters. The models are Mixamo characters (static/models/*.glb); one shared pack of motion-captured
// clips (static/models/anims.bin) is retargeted onto each skeleton when the model is first used.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { G } from './state.js';

// model: target height in metres, melee clip, texture brightness gain (some of the source textures are very dark)
const CFG = {
  // heroes made for this game (generated in Tripo, rigged by tools/rig/rig.py): their textures are already bright, so they are left as they are (raw)
  knight: { h: 1.86, melee: 'slash', raw: 1 }, archer: { h: 1.74, melee: 'slash', raw: 1 }, wizard: { h: 1.84, melee: 'cast', raw: 1 }, shaman: { h: 1.9, melee: 'cast', raw: 1 }, thief: { h: 1.78, melee: 'slash', raw: 1 },
  gloomling: { h: 1.08, melee: 'slash', raw: 1 },
  paladin: { h: 1.84, melee: 'slash', gain: 1.3, metal: .3, grade: [.6, 1.35, 216, .34, .8] }, erika: { h: 1.74, melee: 'slash', gain: 1.12, grade: [.66, 1.3, 112, .44, .85] }, ganfaul: { h: 1.98, melee: 'cast', gain: 1.1, grade: [.68, 1.35, 268, .5, .85] }, akai: { h: 1.8, melee: 'cast', gain: 1.12, grade: [.66, 1.3, 172, .44, .85] },
  girl: { h: 1.68, melee: 'cast' }, man: { h: 1.74, melee: 'slash' }, guard: { h: 1.8, melee: 'slash' },
  nightshade: { h: 2.0, melee: 'slash', gain: 1.1, grade: [.62, 1.4, 346, .55, .8] }, dreyar: { h: 1.95, melee: 'slash', gain: 1.5 }, pumpkin: { h: 1.9, melee: 'swipe' },
};
export const MODELS = Object.keys(CFG);
export const meleeOf = key => CFG[key].melee;
// Creatures bring their own skeleton and clips (any GLB with an idle and a walk/run clip will do - see tools/build-creature.mjs).
// h: shoulder-to-ground size in metres (height of the bounding box), clips: which of the file's clips to use, yaw: turn so it faces +Z
const CREATURES = { fox: { h: 1.05, clips: { idle: 'Survey', run: 'Run' }, runRate: 1.5, smooth: true, tint: 0x8d8a86 } };
const CTPL = {};
export const hasCreature = k => !!CTPL[k];
const TPL = {}; let PACK = null;
const UPPER = /Spine|Neck|Head|Shoulder|Arm|Hand/; // these bones form the upper-body layer; hips and legs the lower one
const short = n => n.replace(/^mixamorig\d*:?/, '');
export const hasChar = k => !!(PACK && TPL[k]);

// Files are fetched as base + name; a host that can only serve web file types can add <meta name="vael:packed"> and
// provide each file as name + '.json' ({ "b64": "..." }) instead.
// the build stamp (meta vael:v, written by build.sh) keeps browsers from using an older cached copy of a model
export async function loadChars(base = 'models/', onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), packed = !!document.querySelector('meta[name="vael:packed"]'), vm = document.querySelector('meta[name="vael:v"]'), ver = vm ? '?v=' + vm.content : ''; let done = 0; const total = MODELS.length + 1, tick = () => onProgress && onProgress(++done / total);
  const get = async name => {
    const r = await fetch(base + name + (packed ? '.json' : '') + ver); if (!r.ok) throw new Error(name + ' ' + r.status); if (!packed) return r.arrayBuffer();
    const bin = atob((await r.json()).b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8.buffer;
  };
  const beasts = Object.keys(CREATURES).map(k => get(k + '.glb').then(b => loader.parseAsync(b, base)).then(g => { CTPL[k] = prepCreature(k, g); }).catch(() => { })); // optional: a missing creature falls back to the hand-built one
  await Promise.all([get('anims.bin').then(b => { PACK = parsePack(b); tick(); }), ...MODELS.map(k => get(k + '.glb').then(b => loader.parseAsync(b, base)).then(g => { TPL[k] = prep(k, g); tick(); })), ...beasts]);
}

function parsePack(buf) {
  const dv = new DataView(buf), hl = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
  for (const c of Object.values(head.clips)) { c.q = {}; for (const b in c.bones) c.q[b] = new Int16Array(buf, base + c.bones[b], c.n * 4); c.h = new Float32Array(buf, base + c.hips, c.n * 3); }
  return head;
}

// Heroes and villagers come with dark, grey textures. Once per model: lift the darks, strengthen what colour there is, and give the grey and black
// cloth and metal the model's own colour (skin and anything already coloured keeps its hue). Then let the texture glow very faintly by itself so
// no one turns into a silhouette in the shade, and add a soft light along the outline that sets the figure off from the world behind.
const RIM = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  #if NUM_DIR_LIGHTS > 0
  totalEmissiveRadiance += vec3(.95, .97, 1.) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.2) * .1 * dot(directionalLights[0].color, vec3(.333));
  #endif`); };
function polish(mt, C) {
  if (mt.transparent) { mt.transparent = false; mt.alphaTest = Math.max(mt.alphaTest, .45); mt.depthWrite = true; } // a see-through hero is a ghost
  const [gam, vib, H = -1, S = 0, amt = 0] = C.grade || [.82, 1.2], src = !C.raw && mt.map && mt.map.image;
  if (src && src.width) {
    const w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(src, 0, 0); const img = ctx.getImageData(0, 0, w, h), d = img.data;
    const hsl = (hh, ss, l) => { const c = (1 - Math.abs(2 * l - 1)) * ss, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2, k = Math.floor(hh / 60) % 6; return k === 0 ? [c + m, x + m, m] : k === 1 ? [x + m, c + m, m] : k === 2 ? [m, c + m, x + m] : k === 3 ? [m, x + m, c + m] : k === 4 ? [x + m, m, c + m] : [c + m, m, x + m]; };
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dl = mx - mn; let hh = 0, ss = 0;
      if (dl > 1e-4) { ss = dl / (1 - Math.abs(2 * l - 1) + 1e-6); hh = mx === r ? ((g - b) / dl + 6) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; hh *= 60; }
      ss *= Math.min(1, l / .24); // near-black has no real colour: without this the lifted shadows come out as blotches of red
      const warm = (hh <= 50 || hh >= 345) && ss > .09 && l > .18, l2 = Math.pow(l, warm ? (gam + 1) / 2 : gam), [r1, g1, b1] = hsl(hh, Math.min(1, ss * (warm ? 1.1 : vib)), l2); let R = r1, G2 = g1, B = b1; // skin, leather and gold are warm: they keep their own colour
      if (H >= 0 && ss < .3 && !warm) { const wt = amt * (1 - ss / .3) * Math.min(1, Math.max(0, (l - .03) / .12)) * Math.min(1, Math.max(0, (.92 - l) / .2)), [r2, g2, b2] = hsl(H, S, l2); R += (r2 - R) * wt; G2 += (g2 - G2) * wt; B += (b2 - B) * wt; }
      d[i] = R * 255; d[i + 1] = G2 * 255; d[i + 2] = B * 255;
    }
    ctx.putImageData(img, 0, 0); const tx = new THREE.CanvasTexture(cv), o = mt.map; tx.flipY = o.flipY; tx.colorSpace = o.colorSpace; tx.wrapS = o.wrapS; tx.wrapT = o.wrapT; tx.channel = o.channel; tx.anisotropy = o.anisotropy; mt.map = tx;
  }
  if (!mt.emissiveMap && mt.map) { mt.emissive.setScalar(1); mt.emissiveMap = mt.map; mt.emissiveIntensity = .1; }
  mt.roughness = Math.max(mt.roughness, .55); mt.envMapIntensity = 1.2; mt.onBeforeCompile = RIM; mt.customProgramCacheKey = () => 'rim';
}

function prep(key, gltf) {
  const scene = gltf.scene, C = CFG[key], meshes = []; let hips = null; scene.updateMatrixWorld(true);
  scene.traverse(o => { if (o.isBone && !hips && short(o.name) === 'Hips') hips = o; if (o.isSkinnedMesh) meshes.push(o); });
  const box = new THREE.Box3();
  for (const m of meshes) {
    m.computeBoundingBox(); box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld)); m.computeBoundingSphere(); m.boundingSphere.radius *= 2.2;
    m.castShadow = true; const mt = m.material; if (!mt.userData.done) { mt.userData.done = 1; if (C.metal !== undefined) mt.metalness = C.metal; if (!G.Q.high) { mt.normalMap = null; mt.metalness *= .3; } mt.color.setScalar(C.gain || 1); polish(mt, C); }
  }
  const s = C.h / (box.max.y - box.min.y), fit = new THREE.Group(); scene.scale.setScalar(s); scene.position.y = -box.min.y * s; fit.add(scene);
  // a grip in the right fist (metres, +Y along whatever is held) so props can be put in the hand
  let hand = null; scene.traverse(o => { if (o.isBone && short(o.name) === 'RightHand') hand = o; });
  if (hand) { fit.updateMatrixWorld(true); const g = new THREE.Object3D(); g.name = 'gripR'; hand.getWorldPosition(g.position); g.position.x -= .085 * C.h / 1.8; g.position.y -= .03; g.rotation.x = Math.PI / 2; fit.add(g); fit.updateMatrixWorld(true); hand.attach(g); }
  { let lh = null; scene.traverse(o => { if (o.isBone && short(o.name) === 'LeftHand') lh = o; }); if (lh) { fit.updateMatrixWorld(true); const g = new THREE.Object3D(); g.name = 'gripL'; lh.getWorldPosition(g.position); g.position.x += .085 * C.h / 1.8; g.position.y -= .03; g.rotation.x = Math.PI / 2; fit.add(g); fit.updateMatrixWorld(true); lh.attach(g); } } // and one in the left fist (bow, second dagger)
  return { key, C, fit, hipsName: hips.name, clips: null, mats: new Map() };
}

// Retarget: every source bone's world-space turn away from its T-pose is applied to the matching bone's own T-pose.
function buildClips(T) {
  let hips = null; T.fit.traverse(o => { if (o.name === T.hipsName) hips = o; });
  const bones = []; hips.traverse(o => { if (o.isBone) bones.push(o); });
  const Q = () => new THREE.Quaternion(), src = PACK.rest, sRestL = {}, sRestWi = {}, sCur = {}, sPar = {};
  { const w = {}; for (const [b, p, x, y, z, ww] of src) { const l = new THREE.Quaternion(x, y, z, ww); sRestL[b] = l; w[b] = p ? w[p].clone().multiply(l) : l.clone(); sRestWi[b] = w[b].clone().invert(); sCur[b] = Q(); sPar[b] = p; } }
  const idx = new Map(bones.map((b, i) => [b, i])), tPar = bones.map(b => b === hips ? -1 : idx.get(b.parent)), tName = bones.map(b => short(b.name)), tRestL = bones.map(b => b.quaternion.clone()), tRestW = [], tCur = bones.map(Q);
  bones.forEach((b, i) => { tRestW[i] = tPar[i] < 0 ? tRestL[i].clone() : tRestW[tPar[i]].clone().multiply(tRestL[i]); });
  const ratio = hips.position.y / PACK.ref, hx = hips.position.x, hz = hips.position.z, q = Q(), pi = Q(), clips = {};
  for (const [name, c] of Object.entries(PACK.clips)) {
    const n = c.n, times = new Float32Array(n), out = bones.map((b, i) => sRestWi[tName[i]] ? new Float32Array(n * 4) : null), pos = new Float32Array(n * 3);
    for (let f = 0; f < n; f++) {
      times[f] = c.dur * f / (n - 1);
      for (const [b, p] of src) { const a = c.q[b], l = a ? q.set(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]).normalize() : sRestL[b]; if (p) sCur[b].multiplyQuaternions(sCur[p], l); else sCur[b].copy(l); }
      for (let i = 0; i < bones.length; i++) {
        const nm = tName[i], par = tPar[i], w = tCur[i];
        if (out[i]) { w.multiplyQuaternions(sCur[nm], sRestWi[nm]).multiply(tRestW[i]); if (par < 0) q.copy(w); else q.multiplyQuaternions(pi.copy(tCur[par]).invert(), w); out[i].set([q.x, q.y, q.z, q.w], f * 4); }
        else if (par < 0) w.copy(tRestL[i]); else w.multiplyQuaternions(tCur[par], tRestL[i]);
      }
      pos[f * 3] = hx + c.h[f * 3] * ratio; pos[f * 3 + 1] = c.h[f * 3 + 1] * ratio; pos[f * 3 + 2] = hz + c.h[f * 3 + 2] * ratio;
    }
    const up = [], low = [new THREE.VectorKeyframeTrack(hips.name + '.position', times, pos)];
    bones.forEach((b, i) => { if (out[i]) (UPPER.test(tName[i]) ? up : low).push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, out[i])); });
    clips[name] = { dur: c.dur, U: new THREE.AnimationClip(name + 'U', c.dur, up), L: new THREE.AnimationClip(name + 'L', c.dur, low) };
  }
  T.clips = clips;
}

// attack kind -> clip: 'melee' is the model's own blow, 'spin' the whirl (the body turns round and round); any other kind names its clip.
// MIN: the shortest time each clip may be squeezed into. FULL: clips that need the legs too, even on the run.
const ONE = { melee: null, spin: 'slash' }, MIN = { slash: .6, swipe: .75, shoot: .66, cast: .62, cast2: .9, backhand: .6, chop: .62, round: .7, kick: .6, stab: .6, leap: .8, dual: .62, dual2: .6, bolt: .7, area: .8, summon: 1, heal: .9, cry: .9 };
const FULL = { round: 1, kick: 1, leap: 1, area: 1, summon: 1 };
// time warp per clip: [point in the clip where the blow / release happens, share of the play time it is reached in] - quick wind-up, slower follow-through
const HIT = { shoot: [.62, .3], cast: [.42, .27], slash: [.5, .34], swipe: [.36, .36], backhand: [.375, .34], chop: [.47, .36], round: [.42, .36], kick: [.36, .34], stab: [.28, .3], leap: [.56, .5], dual: [.3, .3], dual2: [.42, .34],
  bolt: [.49, .36], area: [.44, .42], summon: [.63, .55], heal: [.27, .3], cry: [.25, .28], cast2: [.4, .35] };
const warp = (name, p) => { const h = HIT[name]; return !h ? p : p < h[1] ? p / h[1] * h[0] : h[0] + (p - h[1]) / (1 - h[1]) * (1 - h[0]); };
const _v = new THREE.Vector3();

// Repaint parts of a character's texture so that villagers sharing a model wear different clothes and hair.
// rc: { id, ops: [{ r: [x0, y0, x1, y1] as fractions of the texture, h: [from, to] hue range in degrees (optional),
//   grey: true = only washed-out light pixels such as white hair, to: [hue or -1 to keep, saturation x, lightness x, saturation +] }] }
function recolored(T, mat, rc) {
  const id = mat.uuid + '|rc|' + rc.id; let mm = T.mats.get(id); if (mm) return mm;
  mm = mat.clone(); mm.onBeforeCompile = mat.onBeforeCompile; mm.customProgramCacheKey = mat.customProgramCacheKey; const src = mat.map && mat.map.image;
  if (src && src.width) {
    const w = src.width, h = src.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(src, 0, 0);
    for (const op of rc.ops) {
      const x0 = Math.round(op.r[0] * w), y0 = Math.round(op.r[1] * h), bw = Math.round((op.r[2] - op.r[0]) * w), bh = Math.round((op.r[3] - op.r[1]) * h), img = ctx.getImageData(x0, y0, bw, bh), d = img.data, [th, sm, lm, sa = 0] = op.to;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dl = mx - mn; let hh = 0, ss = 0;
        if (dl > 1e-4) { ss = dl / (1 - Math.abs(2 * l - 1) + 1e-6); hh = mx === r ? ((g - b) / dl + 6) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; hh *= 60; }
        if (op.grey) { if (ss > .22 || l < .42) continue; } else { if (ss < (op.s ?? .12) || l > (op.lmax ?? 2)) continue; if (op.h) { const [a, e] = op.h; if (a <= e ? (hh < a || hh > e) : (hh < a && hh > e)) continue; } }
        const nh = th < 0 ? hh : th, ns = Math.min(1, Math.max(0, ss * sm + sa)), nl = Math.min(1, Math.max(0, l * lm)), c = (1 - Math.abs(2 * nl - 1)) * ns, x = c * (1 - Math.abs((nh / 60) % 2 - 1)), m = nl - c / 2, k = Math.floor(nh / 60) % 6;
        const [R, G2, B] = k === 0 ? [c, x, 0] : k === 1 ? [x, c, 0] : k === 2 ? [0, c, x] : k === 3 ? [0, x, c] : k === 4 ? [x, 0, c] : [c, 0, x];
        d[i] = (R + m) * 255; d[i + 1] = (G2 + m) * 255; d[i + 2] = (B + m) * 255;
      }
      ctx.putImageData(img, x0, y0);
    }
    const tx = new THREE.CanvasTexture(cv), o = mat.map; tx.flipY = o.flipY; tx.colorSpace = o.colorSpace; tx.wrapS = o.wrapS; tx.wrapT = o.wrapT; tx.channel = o.channel; tx.anisotropy = o.anisotropy; mm.map = tx;
  }
  T.mats.set(id, mm); return mm;
}
// o: { tint, emissive, emissiveIntensity, scale, melee, recolor }
export function makeChar(key, o = {}) {
  const T = TPL[key]; if (!T.clips) buildClips(T);
  const root = new THREE.Group(), body = cloneSkinned(T.fit); root.add(body);
  if (o.recolor) body.traverse(m => { if (m.isSkinnedMesh) m.material = recolored(T, m.material, o.recolor); });
  if (o.tint !== undefined || o.emissive !== undefined) {
    const mk = (o.tint ?? 'n') + '|' + (o.emissive ?? 'n') + '|' + (o.emissiveIntensity ?? 1);
    body.traverse(m => { if (!m.isSkinnedMesh) return; const id = m.material.uuid + mk; let mm = T.mats.get(id); if (!mm) { mm = m.material.clone(); mm.onBeforeCompile = m.material.onBeforeCompile; mm.customProgramCacheKey = m.material.customProgramCacheKey; if (o.tint !== undefined) mm.color.set(o.tint).multiplyScalar(T.C.gain || 1); if (o.emissive !== undefined) { mm.emissive.set(o.emissive); mm.emissiveIntensity = o.emissiveIntensity ?? 1; } T.mats.set(id, mm); } m.material = mm; });
  }
  const mixer = new THREE.AnimationMixer(body), acts = new Map(), live = new Set(), C = T.clips, scale = o.scale || 1; root.scale.setScalar(scale);
  const set = (name, layer, w, t) => { // weight + time for one layer of one clip this frame
    if (w <= .001) return; const k = name + layer; let a = acts.get(k); if (!a) { a = mixer.clipAction(C[name][layer]); a.play(); acts.set(k, a); }
    a.enabled = true; a.setEffectiveWeight(w); a.time = t; live.add(a);
  };
  const melee = o.melee || T.C.melee;
  const u = { baseScale: scale, sp: 0, ti: Math.random() * 9, tr: Math.random(), one: null, oneT: 0, oneDur: 1, oneFull: true, ov: 0, aw: 0, an: null, at: 0, tw: Math.random(), dead: 0, deadT: 0, rollOv: 0, rollP: 0, blk: 0, spin: 0, acc: 0, fr: 0, fl: 0, bones: null };
  u.anim = (dt, s) => {
    if (!root.visible) return;
    // far-away characters animate at a third of the frame rate
    u.acc += dt; if (G.camera && (u.fr++ % 3) && _v.copy(root.position).sub(G.camera.position).lengthSq() > 1600) return; dt = u.acc; u.acc = 0;
    u.sp += ((s.moving ? 1 : 0) - u.sp) * Math.min(1, dt * 10); const k = u.sp; u.ti = (u.ti + dt) % C.idle.dur; u.tr = (u.tr + dt * (s.runRate || o.runRate || 1.2) * (.55 + .45 * k)) % C.run.dur; u.tw = (u.tw + dt * (s.walkRate || 1)) % C.walk.dur;
    // villagers: s.walk = stroll instead of run; s.act = a looping clip that replaces the idle (talk, sit, or a work motion), s.actUpper = arms only
    const act = s.act && C[s.act] ? s.act : null; if (act && u.an !== act) { if (u.aw < .05) u.at = Math.random() * C[act].dur; u.an = act; }
    u.aw += ((act ? 1 : 0) - u.aw) * Math.min(1, dt * 4); if (u.an) u.at = (u.at + dt * (s.actRate || 1)) % C[u.an].dur;
    let ovU = 0, ovL = 0; const prev = new Set(live); live.clear();
    // death (hold the last frame), roll, attack, block - in that order of priority
    u.dead += ((s.dead ? 1 : 0) - u.dead) * Math.min(1, dt * 12); u.deadT = s.dead ? Math.min(C.death.dur - .001, u.deadT + dt * 2) : u.dead < .02 ? 0 : u.deadT;
    if (u.dead > .01) { set('death', 'U', u.dead, u.deadT); set('death', 'L', u.dead, u.deadT); ovU = ovL = u.dead; }
    const rolling = s.roll > 0; if (rolling) u.rollP = 1 - s.roll; u.rollOv += ((rolling ? 1 : 0) - u.rollOv) * Math.min(1, dt * (rolling ? 30 : 9));
    if (u.rollOv > .01 && ovU < .99) { const w = u.rollOv * (1 - ovU), t = Math.min(.999, u.rollP) * C.roll.dur; set('roll', 'U', w, t); set('roll', 'L', w, t); ovU += w; ovL += w; }
    let spin = 0;
    if (u.one) {
      u.oneT += dt / u.oneDur; const p = u.oneT;
      if (p >= 1) u.one = null; else {
        const env = Math.min(1, p / .1, (1 - p) / .28), w = env * (1 - ovU), cl = C[u.one], t = u.spinning ? cl.dur * .5 : Math.min(.999, warp(u.one, p)) * cl.dur;
        set(u.one, 'U', w, t); ovU += w; if (u.oneFull) { const wl = env * (1 - ovL); set(u.one, 'L', wl, t); ovL += wl; }
        if (u.spinning) spin = p * Math.PI * 2 * Math.max(1, Math.round(u.oneDur / .42));
      }
    }
    if (u.fl > 0) { u.fl -= dt / .5; if (u.fl > 0 && ovU < .99) { const q = 1 - u.fl, w = Math.min(1, q / .12, u.fl / .5) * .85 * (1 - ovU); set('hit', 'U', w, Math.min(.999, q * .75) * C.hit.dur); ovU += w; } }
    u.blk += ((s.block ? 1 : 0) - u.blk) * Math.min(1, dt * 12);
    if (u.blk > .01 && ovU < .99) { const w = u.blk * (1 - ovU); set('block', 'U', w, u.ti % C.block.dur); ovU += w; }
    const bu = 1 - ovU, bl = 1 - ovL;
    const loco = s.walk ? 'walk' : 'run', lt = s.walk ? u.tw : u.tr, aU = u.an ? u.aw : 0, aL = u.an && !s.actUpper ? u.aw : 0;
    set('idle', 'U', bu * (1 - k) * (1 - aU), u.ti); set('idle', 'L', bl * (1 - k) * (1 - aL), u.ti); if (u.an) { set(u.an, 'U', bu * (1 - k) * aU, u.at); set(u.an, 'L', bl * (1 - k) * aL, u.at); }
    set(loco, 'U', bu * k, lt); set(loco, 'L', bl * k, lt);
    for (const a of prev) if (!live.has(a)) a.setEffectiveWeight(0);
    body.rotation.y = spin; mixer.update(0);
  };
  // starts a one-off move and returns the time in seconds until its blow lands / its spell leaves the hand
  u.attack = (kind = 'melee', dur = .42) => {
    const name = kind === 'melee' ? melee : ONE[kind] || (C[kind] ? kind : melee); u.one = name; u.oneT = 0; u.spinning = kind === 'spin';
    u.oneDur = u.spinning ? dur : Math.max(MIN[name] || .6, dur * 1.4); u.oneFull = u.sp < .5 || u.spinning || !!FULL[name];
    return u.spinning ? .15 : u.oneDur * (HIT[name] ? HIT[name][1] : .3);
  };
  u.flinch = () => { if (u.fl <= 0) u.fl = 1; }; // a blow lands on this character: the upper body jerks back for a moment
  u.pose = (name, t) => { for (const a of live) a.setEffectiveWeight(0); live.clear(); set(name, 'U', 1, t); set(name, 'L', 1, t); mixer.update(0); }; // debug / previews
  u.bone = n => { let r = null; body.traverse(b => { if (!r && b.isBone && short(b.name) === n) r = b; }); return r; };
  u.grip = body.getObjectByName('gripR') || null; u.gripL = body.getObjectByName('gripL') || null; root.userData = u;
  return root;
}

// ---------- creatures with their own rig ----------
function prepCreature(key, gltf) {
  const scene = gltf.scene, C = CREATURES[key], box = new THREE.Box3(); scene.updateMatrixWorld(true);
  scene.traverse(m => { if (!m.isMesh) return; if (m.isSkinnedMesh) { m.computeBoundingBox(); m.computeBoundingSphere(); m.boundingSphere.radius *= 2; } else m.geometry.computeBoundingBox(); box.union((m.boundingBox || m.geometry.boundingBox).clone().applyMatrix4(m.matrixWorld)); m.castShadow = true; if (!G.Q.high) m.material.normalMap = null; });
  scene.traverse(m => { if (!m.isMesh) return; if (C.smooth) smoothNormals(m.geometry); if (C.tint !== undefined) m.material.color.set(C.tint); });
  const s = C.h / (box.max.y - box.min.y), fit = new THREE.Group(); scene.scale.setScalar(s); scene.position.y = -box.min.y * s; scene.rotation.y = C.yaw || 0; fit.add(scene);
  const clip = n => gltf.animations.find(a => a.name === n) || null;
  return { C, fit, idle: clip(C.clips.idle), run: clip(C.clips.run), len: (box.max.z - box.min.z) * s };
}
// low-poly models are faceted because every face has its own corners: average the normals of corners that sit on the same spot
function smoothNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => p.getX(i) + '|' + p.getY(i) + '|' + p.getZ(i);
  for (let i = 0; i < p.count; i++) { const k = key(i), a = sum.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); sum.set(k, a); }
  const out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const a = sum.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}
// same contract as makeChar: userData = { baseScale, anim(dt, { moving, dead }), attack() }. Attack and death are done by moving the whole body.
export function makeCreature(key, o = {}) {
  const T = CTPL[key], root = new THREE.Group(), tilt = new THREE.Group(), body = cloneSkinned(T.fit), scale = o.scale || 1; tilt.add(body); root.add(tilt); root.scale.setScalar(scale);
  if (o.tint !== undefined) body.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(o.tint); } });
  const mixer = new THREE.AnimationMixer(body), idle = T.idle && mixer.clipAction(T.idle), run = T.run && mixer.clipAction(T.run); if (idle) idle.play(); if (run) run.play();
  const u = { baseScale: scale, sp: 0, atk: 0, dead: 0, acc: 0, fr: 0 };
  u.anim = (dt, s) => {
    if (!root.visible) return;
    u.acc += dt; if (G.camera && (u.fr++ % 3) && _v.copy(root.position).sub(G.camera.position).lengthSq() > 1600) return; dt = u.acc; u.acc = 0;
    u.sp += ((s.moving ? 1 : 0) - u.sp) * Math.min(1, dt * 8); const k = run ? u.sp : 0;
    if (idle) idle.setEffectiveWeight(1 - k); if (run) { run.setEffectiveWeight(k); run.timeScale = T.C.runRate || 1; }
    mixer.update(s.dead ? 0 : dt);
    if (u.atk > 0) u.atk = Math.max(0, u.atk - dt * 2.6); const a = Math.sin(u.atk * Math.PI); // lunge: rear up a little and snap forward
    u.dead += ((s.dead ? 1 : 0) - u.dead) * Math.min(1, dt * 7);
    tilt.position.set(0, a * .12 + u.dead * .12, a * T.len * .28); tilt.rotation.set(-a * .32, 0, u.dead * 1.45);
  };
  u.attack = () => { u.atk = 1; };
  root.userData = u; return root;
}

