// Trees with a real branch structure. The skeletons are grown by ez-tree (src/vendor/eztree, MIT, Daniel Greenheck) from
// its species presets; this file turns them into the game's own geometry: scaled to metres, with a soft "whole crown"
// shading normal, a baked inner-crown shadow, a per-leaf random number (winter drops leaves one by one) and a lighter
// far version of every tree. Materials and season shading stay in world.js.
import * as THREE from 'three';
import { Tree } from './vendor/eztree/tree.js';
import oakMedium from './vendor/eztree/presets/oak_medium.json';
import oakLarge from './vendor/eztree/presets/oak_large.json';
import oakSmall from './vendor/eztree/presets/oak_small.json';
import ashMedium from './vendor/eztree/presets/ash_medium.json';
import aspenMedium from './vendor/eztree/presets/aspen_medium.json';
import pineMedium from './vendor/eztree/presets/pine_medium.json';
import pineSmall from './vendor/eztree/presets/pine_small.json';
import bush1 from './vendor/eztree/presets/bush_1.json';
import bush2 from './vendor/eztree/presets/bush_2.json';

// remembers which triangles belong to which branch level, so the far version can drop the twigs
class Grown extends Tree {
  generate() { this.ranges = []; super.generate(); }
  generateBranchIndices(off, br) { const s = this.branches.indices.length; super.generateBranchIndices(off, br); this.ranges.push([s, this.branches.indices.length, br.level]); }
  createTrellis() { }
}
const merge = (a, b) => { const o = JSON.parse(JSON.stringify(a)); const go = (t, s) => { for (const k in s) { if (s[k] && typeof s[k] === 'object') go(t[k] = t[k] || {}, s[k]); else t[k] = s[k]; } }; go(o, b || {}); return o; };

// kind -> variants. h: height in metres, leaf/bark: which photo texture, d: preset changes, far: [leaf keep 1-in-n, leaf growth, deepest branch level kept]
const SPEC = {
  oak: [
    { p: oakMedium, h: 8.6, leaf: 'oak', bark: 'oak', d: { branch: { radius: { 0: 2.1 }, sections: { 0: 8, 1: 5, 2: 3, 3: 1 }, segments: { 0: 8, 1: 5, 2: 3, 3: 3 } }, leaves: { count: 8, size: 4.6 } }, far: [5, 2.3, 1] },
    { p: oakLarge, h: 11.5, leaf: 'oak', bark: 'oak', d: { branch: { sections: { 0: 8, 1: 5, 2: 3, 3: 1 }, segments: { 0: 8, 1: 5, 2: 3, 3: 3 } }, leaves: { count: 6, size: 5 } }, far: [5, 2.3, 1] },
    { p: ashMedium, h: 9.4, leaf: 'ash', bark: 'oak', d: { branch: { radius: { 0: 1.5 }, sections: { 0: 8, 1: 5, 2: 3, 3: 1 }, segments: { 0: 8, 1: 5, 2: 3, 3: 3 } }, leaves: { count: 8, size: 4.8 } }, far: [5, 2.3, 1] },
    { p: aspenMedium, h: 9.8, leaf: 'aspen', bark: 'birch', d: { branch: { radius: { 0: 1.05 }, sections: { 0: 10, 1: 5, 2: 3 }, segments: { 0: 8, 1: 4, 2: 3 } }, leaves: { count: 18, size: 3.8 } }, far: [5, 2.3, 1] },
    { p: oakMedium, h: 7.2, leaf: 'ash', bark: 'oak', d: { seed: 9153, branch: { radius: { 0: 2.1 }, sections: { 0: 8, 1: 5, 2: 3, 3: 1 }, segments: { 0: 8, 1: 5, 2: 3, 3: 3 } }, leaves: { count: 8, size: 4.6 } }, far: [5, 2.3, 1] },
  ],
  pine: [
    { p: pineMedium, h: 12.5, leaf: 'pine', bark: 'pine', d: { branch: { sections: { 0: 10, 1: 3 }, segments: { 0: 8, 1: 3 } }, leaves: { count: 13, size: 2.3 } }, far: [5, 2.3, 0] },
    { p: pineSmall, h: 8.5, leaf: 'pine', bark: 'pine', d: { branch: { radius: { 0: 1.1 }, sections: { 0: 8, 1: 3 }, segments: { 0: 7, 1: 3 } }, leaves: { count: 12, size: 2.2 } }, far: [5, 2.3, 0] },
    { p: pineMedium, h: 14.5, leaf: 'pine', bark: 'pine', d: { seed: 40411, branch: { sections: { 0: 10, 1: 3 }, segments: { 0: 8, 1: 3 } }, leaves: { count: 13, size: 2.3 } }, far: [5, 2.3, 0] },
  ],
  bush: [
    { p: bush1, h: 1.7, leaf: 'oak', bark: 'oak', d: { branch: { sections: { 0: 2, 1: 3, 2: 2, 3: 2 }, segments: { 0: 3, 1: 3, 2: 3, 3: 3 } }, leaves: { count: 8, size: 2.8 } }, far: [2, 1.45, 1] },
    { p: bush2, h: 2.1, leaf: 'ash', bark: 'oak', d: { branch: { sections: { 0: 2, 1: 3, 2: 3 }, segments: { 0: 4, 1: 3, 2: 3 } } }, far: [2, 1.45, 1] },
  ],
  dead: [
    { p: oakSmall, h: 5.6, leaf: null, bark: 'oak', d: { seed: 7741, branch: { radius: { 0: 1.5 }, gnarliness: { 1: .22, 2: .3, 3: .3 }, sections: { 0: 8, 1: 6, 2: 5, 3: 3 }, segments: { 0: 7, 1: 5, 2: 3, 3: 3 } } }, far: [1, 1, 2] },
    { p: oakMedium, h: 7.4, leaf: null, bark: 'oak', d: { seed: 5120, branch: { levels: 2, radius: { 0: 2.3 }, gnarliness: { 1: .2, 2: .28 }, sections: { 0: 8, 1: 6, 2: 5 }, segments: { 0: 8, 1: 5, 2: 3 } } }, far: [1, 1, 2] },
  ],
};
// phones and the "low" setting: one or two variants per kind, lighter crowns
const LOW = { oak: [0, 3], pine: [0], bush: [0], dead: [0] };

function grow(spec, low) {
  const t = new Grown(), o = merge(spec.p, spec.d);
  if (low && spec.leaf) { o.leaves.count = Math.max(4, Math.round(o.leaves.count * .6)); o.leaves.size *= 1.3; }
  t.options.copy(o); t.generate();
  const bg = t.branchesMesh.geometry, lg = t.leavesMesh.geometry, bp = bg.attributes.position;
  bg.computeBoundingBox(); let top = bg.boundingBox.max.y, per = o.leaves.billboard === 'double' ? 8 : 4;
  const lp = lg.attributes.position, leafN = spec.leaf ? lp.count : 0;
  for (let i = 0; i < leafN; i++) top = Math.max(top, lp.getY(i));
  const k = spec.h / top;
  // trunk
  const trunk = new THREE.BufferGeometry(), P = new Float32Array(bp.count * 3); for (let i = 0; i < bp.count; i++) { P[i * 3] = bp.getX(i) * k; P[i * 3 + 1] = bp.getY(i) * k; P[i * 3 + 2] = bp.getZ(i) * k; }
  const uv = bg.attributes.uv.array.slice(); // ez-tree mirrors the bark once per trunk section
  trunk.setAttribute('position', new THREE.BufferAttribute(P, 3)); trunk.setAttribute('normal', bg.attributes.normal.clone()); trunk.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const idx = bg.index.array; trunk.setIndex(new THREE.BufferAttribute(idx.slice(), 1));
  const keep = []; for (const [a, b, lv] of t.ranges) if (lv <= spec.far[2]) for (let i = a; i < b; i++) keep.push(idx[i]);
  const trunkFar = trunk.clone(); trunkFar.setIndex(keep);
  const radius = o.branch.radius[0] * k;
  if (!spec.leaf) return { trunk, trunkFar, leaf: null, leafFar: null, radius, spec };
  // crown centre and size, for the soft shading normal and the darker inside
  let cx = 0, cy = 0, cz = 0; for (let i = 0; i < leafN; i++) { cx += lp.getX(i); cy += lp.getY(i); cz += lp.getZ(i); } cx *= k / leafN; cy *= k / leafN; cz *= k / leafN;
  let rad = 0; for (let i = 0; i < leafN; i++) rad = Math.max(rad, Math.hypot(lp.getX(i) * k - cx, (lp.getY(i) * k - cy) * .8, lp.getZ(i) * k - cz));
  const conifer = o.type === 'evergreen', luv = lg.attributes.uv, ln = lg.attributes.normal;
  let seed = (o.seed | 0) || 1; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const build = (every, growBy) => {
    const p = [], n = [], u = [], c = [], r = [], ix = [], leaves = leafN / per; let out = 0;
    for (let L = 0; L < leaves; L++) {
      const rr = rnd(), sh = .82 + rnd() * .3; if (L % every) continue;
      for (let q = 0; q < per; q += 4) { // one quad: verts 1 and 2 sit on the twig, grow outward from there
        const b = L * per + q, ox = (lp.getX(b + 1) + lp.getX(b + 2)) / 2, oy = (lp.getY(b + 1) + lp.getY(b + 2)) / 2, oz = (lp.getZ(b + 1) + lp.getZ(b + 2)) / 2;
        for (let v = 0; v < 4; v++) {
          const i = b + v, x = (ox + (lp.getX(i) - ox) * growBy) * k, y = (oy + (lp.getY(i) - oy) * growBy) * k, z = (oz + (lp.getZ(i) - oz) * growBy) * k; p.push(x, y, z);
          let nx = x - cx, ny = (y - cy) * (conifer ? .35 : .8) + rad * (conifer ? .5 : .32), nz = z - cz; if (conifer) { nx = x; nz = z; } const l = Math.hypot(nx, ny, nz) || 1;
          // mostly the crown's own roundness, a little of the leaf's own facing: reads as one soft mass with texture
          const fx = nx / l * .8 + ln.getX(i) * .2, fy = ny / l * .8 + Math.abs(ln.getY(i)) * .2, fz = nz / l * .8 + ln.getZ(i) * .2, fl = Math.hypot(fx, fy, fz) || 1; n.push(fx / fl, fy / fl, fz / fl);
          u.push(luv.getX(i), luv.getY(i));
          const depth = conifer ? Math.min(1, Math.hypot(x, z) / (rad * .55)) : Math.min(1, Math.hypot(x - cx, (y - cy) * .8, z - cz) / rad), up = Math.min(1, Math.max(0, (y - cy) / rad * .5 + .5));
          const s = sh * (.42 + .58 * Math.pow(depth, 1.2)) * (.72 + .28 * up); c.push(s, s, s); r.push(rr);
        }
        ix.push(out, out + 1, out + 2, out, out + 2, out + 3); out += 4;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 1)); g.setIndex(ix); return g;
  };
  const leaf = build(1, 1); seed = (o.seed | 0) || 1; const leafFar = build(spec.far[0], spec.far[1]);
  return { trunk: low ? trunkFar : trunk, trunkFar, leaf, leafFar, radius, spec }; // on the lighter setting the crown hides the twigs anyway, so only trunk and main boughs are drawn
}

// returns { oak: [variant...], pine: [...], bush: [...], dead: [...] }; a variant is { trunk, trunkFar, leaf, leafFar, radius, spec }
export function growTrees(high) {
  const out = {};
  for (const kind in SPEC) out[kind] = (high ? SPEC[kind].map((s, i) => i) : LOW[kind]).map(i => grow(SPEC[kind][i], !high));
  return out;
}
