// Procedural textures: every surface in the game is generated here at load time (no image files).
// Each tiling texture is built from a height function -> colour map + normal map.
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t, sat = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function h2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
// tileable value noise on a Px x Py lattice
function pn(x, y, Px, Py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % Px) + Px) % Px, x1 = (x0 + 1) % Px, y0 = ((yi % Py) + Py) % Py, y1 = (y0 + 1) % Py;
  return lerp(lerp(h2(x0, y0, s), h2(x1, y0, s), u), lerp(h2(x0, y1, s), h2(x1, y1, s), u), v);
}
function pf(u, v, Px, Py, oct, s) { let a = .5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * pn(u * Px, v * Py, Px, Py, s + i); n += a; a *= .5; Px *= 2; Py *= 2; } return sum / n; }
let W1 = 0, W2 = 0, WID = 0; // tileable worley -> W1 (nearest), W2 (second), WID (cell id)
function pw(u, v, P, s) {
  const x = u * P, y = v * P, xi = Math.floor(x), yi = Math.floor(y); W1 = W2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % P) + P) % P, wy = ((cy % P) + P) % P, px = cx + h2(wx, wy, s), py = cy + h2(wx, wy, s + 7), d = Math.hypot(px - x, py - y);
    if (d < W1) { W2 = W1; W1 = d; WID = h2(wx, wy, s + 13); } else if (d < W2) W2 = d;
  }
}
const hex = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
function ramp(stops) { const S = stops.map(([t, c]) => [t, hex(c)]); return (t, o) => { let i = 0; while (i < S.length - 2 && t > S[i + 1][0]) i++; const a = S[i], b = S[i + 1], k = sat((t - a[0]) / (b[0] - a[0])); o.r = lerp(a[1][0], b[1][0], k); o.g = lerp(a[1][1], b[1][1], k); o.b = lerp(a[1][2], b[1][2], k); }; }

let ANISO = 4;
function finish(canvas, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(canvas); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
// fn(u, v, o) fills o.h (height 0..1) and o.r/g/b (sRGB 0..1)
function gen(N, fn, nStr) {
  const H = new Float32Array(N * N), c = document.createElement('canvas'), c2 = document.createElement('canvas'); c.width = c.height = c2.width = c2.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, o = { h: 0, r: 0, g: 0, b: 0 };
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { fn(x / N, y / N, o); H[i] = o.h; d[i * 4] = sat(o.r) * 255; d[i * 4 + 1] = sat(o.g) * 255; d[i * 4 + 2] = sat(o.b) * 255; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const g2 = c2.getContext('2d'), im2 = g2.createImageData(N, N), n = im2.data, k = nStr * N / 256;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * k, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * k, l = 1 / Math.hypot(dx, dy, 1);
    n[i * 4] = (-dx * l * .5 + .5) * 255; n[i * 4 + 1] = (dy * l * .5 + .5) * 255; n[i * 4 + 2] = (l * .5 + .5) * 255; n[i * 4 + 3] = 255;
  }
  g2.putImageData(im2, 0, 0);
  return { map: finish(c, true), normalMap: finish(c2, false) };
}
// alpha "cards" (leaves, needles, grass) painted with canvas 2D
function card(N, draw) { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); let s = 7; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; draw(g, N, R); const t = finish(c, true, false); t.premultiplyAlpha = false; return t; }

export function makeTextures(hi, maxAniso) {
  ANISO = Math.min(8, maxAniso || 4); const N = hi ? 512 : 256, T = {};
  const rGrass = ramp([[0, 0x1c2612], [.3, 0x33421c], [.55, 0x4c5c26], [.8, 0x6c7636], [1, 0x8f8f50]]);
  T.grass = gen(N, (u, v, o) => { const b = pf(u, v, 6, 6, 4, 1), h = .4 * b + .35 * pf(u, v, 64, 16, 2, 5) + .25 * pf(u, v, 20, 80, 2, 9); rGrass((h - .5) * 1.9 + .5, o); const dry = ss(.5, .75, pf(u, v, 3, 3, 3, 20)) * .45; o.r = lerp(o.r, .5, dry); o.g = lerp(o.g, .46, dry); o.b = lerp(o.b, .25, dry); o.h = h; }, 3);
  const rDirt = ramp([[0, 0x231a11], [.45, 0x44352a], [.75, 0x66543f], [1, 0x8a775c]]);
  T.dirt = gen(N, (u, v, o) => { pw(u, v, 44, 3); const id = WID, peb = id > .62 ? ss(.4, .16, W1) : 0, base = pf(u, v, 8, 8, 5, 11), fine = pf(u, v, 80, 80, 2, 13); rDirt(base * .9 + fine * .25, o); const g = .3 + id * .16; o.r = lerp(o.r, g * 1.04, peb * .7); o.g = lerp(o.g, g, peb * .7); o.b = lerp(o.b, g * .92, peb * .7); o.h = base * .5 + fine * .2 + peb * .45; }, 4);
  const rRock = ramp([[0, 0x2e2f33], [.4, 0x55565a], [.7, 0x77766f], [1, 0x9a978c]]);
  T.rock = gen(N, (u, v, o) => { const n = pf(u, v, 4, 4, 6, 21), rd = 1 - Math.abs(2 * pf(u, v, 6, 6, 4, 31) - 1); pw(u, v, 9, 40); const cr = ss(0, .05, W2 - W1 + (n - .5) * .08); rRock(n * .7 + rd * .4, o); const li = ss(.6, .72, pf(u, v, 5, 5, 3, 50)) * .4; o.r = lerp(o.r, .42, li); o.g = lerp(o.g, .45, li); o.b = lerp(o.b, .27, li); const k = .88 + .12 * cr; o.r *= k; o.g *= k; o.b *= k; o.h = (n * .5 + rd * .5) * (.85 + .15 * cr); }, 5);
  const rGrain = ramp([[0, 0xb9bfc9], [1, 0xf6f8fb]]);
  T.grain = gen(N, (u, v, o) => { const h = pf(u, v, 40, 40, 3, 60) * .45 + pf(u, v, 6, 6, 4, 61) * .55; rGrain(h, o); o.h = h; }, 1.6);
  const rStone = ramp([[0, 0x625f5a], [.5, 0x86827a], [1, 0xa9a398]]);
  T.stone = gen(N, (u, v, o) => {
    const vy = v * 6, row = Math.floor(vy), fy = vy - row, ux = u * 3 + (row % 2) * .5 + h2(row, 0, 70) * .25, fx = ux - Math.floor(ux), col = ((Math.floor(ux) % 3) + 3) % 3, id = h2(col, row, 71);
    const m = ss(.015, .1, Math.min(Math.min(fx, 1 - fx) * 2.1, Math.min(fy, 1 - fy))), sf = pf(u, v, 24, 24, 4, 72); rStone(id * .7 + sf * .5, o);
    const k = (.3 + .7 * m) * (.8 + .4 * sf); o.r *= k * (1 + (id - .5) * .12); o.g *= k; o.b *= k * (1 - (id - .5) * .1); o.h = m * (.55 + .25 * id + .2 * sf);
  }, 5);
  const rWood = ramp([[0, 0x241a12], [.5, 0x46331f], [1, 0x6e553a]]);
  T.wood = gen(N, (u, v, o) => { const ux = u * 5, b = Math.floor(ux), fx = ux - b, gap = ss(0, .07, Math.min(fx, 1 - fx)), gr = pf(u + h2(b, 0, 80) * .37, v, 48, 3, 3, 81), gr2 = pf(u, v, 96, 6, 2, 83); rWood(gr * .65 + h2(b, 1, 82) * .35, o); const k = (.35 + .65 * gap) * (.85 + gr2 * .3); o.r *= k; o.g *= k; o.b *= k; o.h = gap * (.5 + .3 * gr + .2 * gr2); }, 4);
  const rPlaster = ramp([[0, 0x8a8170], [.5, 0xb3aa95], [1, 0xcdc5b1]]);
  T.plaster = gen(N, (u, v, o) => { const n = pf(u, v, 6, 6, 5, 90), f = pf(u, v, 56, 56, 2, 91); pw(u, v, 4, 92); const cr = ss(0, .03, W2 - W1); rPlaster(n * .8 + f * .25, o); const k = .7 + .3 * cr; o.r *= k; o.g *= k; o.b *= k; o.h = (n * .5 + f * .5) * (.6 + .4 * cr); }, 2.2);
  const rThatch = ramp([[0, 0x3d3320], [.5, 0x6c5d36], [1, 0x9a8953]]);
  T.thatch = gen(N, (u, v, o) => { const vy = v * 7 + pf(u, v, 6, 1, 2, 100) * .4, fy = vy - Math.floor(vy), st = pf(u, v, 110, 5, 2, 101), st2 = pf(u, v, 40, 3, 2, 103); rThatch(st * .6 + st2 * .45, o); const k = .5 + .5 * fy; o.r *= k; o.g *= k; o.b *= k; o.h = fy * .55 + st * .45; }, 5);
  // roof covering laid in courses: clay tiles or slates, each a little different, the lower edge of every course standing proud
  T.shingle = gen(N, (u, v, o) => { const vy = v * 9, row = Math.floor(vy), fy = vy - row, ux = u * 7 + (row % 2) * .5 + h2(row, 3, 150) * .1, colI = Math.floor(ux), fx = ux - colI, id = h2(((colI % 7) + 7) % 7, row, 151), gap = ss(0, .06, Math.min(fx, 1 - fx)), lip = ss(0, .1, fy), n = pf(u, v, 40, 40, 3, 152);
    const g = (.62 + id * .3 + n * .14) * (.55 + .45 * gap) * (.6 + .4 * lip); o.r = g; o.g = g; o.b = g; o.h = (.25 + .6 * (1 - fy)) * gap * lip + n * .12; }, 5);
  const rBark = ramp([[0, 0x17130f], [.5, 0x3a3128], [1, 0x655849]]);
  T.bark = gen(N, (u, v, o) => { const w = pf(u, v, 4, 4, 2, 110) * .12, r = 1 - Math.abs(2 * pf(u + w, v, 18, 3, 3, 111) - 1), f = pf(u, v, 60, 12, 2, 113); rBark(r * .8 + f * .25, o); o.h = r * .75 + f * .25; }, 6);
  const grey = ramp([[0, 0x8a8a8a], [1, 0xf2f2f2]]), TAU = 6.2832;
  T.cloth = gen(256, (u, v, o) => { const h = .5 + .22 * Math.sin(u * TAU * 72) + .22 * Math.sin(v * TAU * 72) + (pf(u, v, 12, 12, 3, 120) - .5) * .5; grey(sat(h), o); o.h = h; }, 2);
  T.leather = gen(256, (u, v, o) => { pw(u, v, 20, 121); const wr = ss(0, .14, W2 - W1), n = pf(u, v, 10, 10, 4, 122); grey(wr * .5 + n * .5, o); o.h = wr * .6 + n * .4; }, 3);
  const rMetal = ramp([[0, 0x6d7076], [1, 0xd4d8dd]]);
  T.metal = gen(256, (u, v, o) => { const s = pf(u, v, 4, 110, 2, 130), n = pf(u, v, 8, 8, 4, 131); rMetal(n * .6 + s * .4, o); o.h = s * .4 + n * .6; }, 1.6);
  T.chain = gen(256, (u, v, o) => { const row = Math.floor(v * 30), a = Math.sin((u * 30 + (row % 2) * .5) * TAU), b = Math.sin(v * 30 * TAU), h = sat(.5 + .5 * a * b + .25 * Math.abs(a)); rMetal(h * .8, o); o.h = h; }, 5);
  T.fur = gen(256, (u, v, o) => { const s = pf(u, v, 90, 8, 3, 140), n = pf(u, v, 6, 6, 3, 141); grey(s * .7 + n * .35, o); o.h = s; }, 4);

  T.leaf = card(256, (g, N, R) => {
    for (let i = 0; i < 330; i++) {
      const a = R() * 6.283, r = Math.pow(R(), .6) * N * .46, x = N / 2 + Math.cos(a) * r, y = N / 2 + Math.sin(a) * r, l = N * (.024 + R() * .022), w = l * (.4 + R() * .18), dark = i < 150;
      g.save(); g.translate(x, y); g.rotate(R() * 6.283);
      g.fillStyle = `hsl(${78 + R() * 30},${32 + R() * 18}%,${dark ? 13 + R() * 8 : 22 + R() * 14}%)`; g.beginPath(); g.ellipse(0, 0, l, w, 0, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(190,200,130,.2)'; g.lineWidth = .6; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
    }
  });
  T.pine = card(256, (g, N, R) => {
    const twig = (x0, y0, x1, y1, n, len) => { g.strokeStyle = '#2a2018'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t), L = len * (1 - t * .55); for (const s of [-1, 1]) { g.strokeStyle = `hsl(${128 + R() * 28},${26 + R() * 14}%,${11 + R() * 13}%)`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L * (.45 + R() * .3), y + s * L * (.7 + R() * .4) + L * .2); g.stroke(); } } };
    twig(4, N * .5, N - 6, N * .52, 90, N * .2); twig(N * .2, N * .5, N * .75, N * .2, 50, N * .13); twig(N * .25, N * .5, N * .8, N * .82, 50, N * .13); twig(N * .5, N * .5, N * .95, N * .36, 30, N * .09); twig(N * .5, N * .52, N * .95, N * .68, 30, N * .09);
  });
  T.blade = card(hi ? 512 : 256, (g, N, R) => { // a tuft: many thin blades, dark at the root, a few dry stalks and seed heads
    const n = hi ? 70 : 44;
    for (let i = 0; i < n; i++) {
      const back = i < n * .45, x = N * (.06 + R() * .88), h = N * (back ? .3 + R() * .4 : .45 + R() * .52), bend = (R() - .5) * N * .5, w = (.7 + R() * 1.15) * N / 128, gr = g.createLinearGradient(0, N, 0, N - h), dry = R() < .16, k = back ? .7 : 1;
      const col = (r, gg, b) => `rgb(${Math.round(r * k)},${Math.round(gg * k)},${Math.round(b * k)})`;
      gr.addColorStop(0, col(34, 48, 22)); gr.addColorStop(.5, dry ? col(112, 112, 58) : col(70, 98, 36)); gr.addColorStop(1, dry ? col(168, 158, 96) : col(118, 146, 62)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - w, N); g.quadraticCurveTo(x + bend * .25 - w * .4, N - h * .6, x + bend, N - h); g.quadraticCurveTo(x + bend * .25 + w, N - h * .6, x + w, N); g.fill();
      if (dry && !back && R() < .6) { g.fillStyle = col(176, 160, 104); for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x + bend * (1 - j * .035) + (j % 2 ? 1 : -1) * N * .006, N - h + j * N * .014, N * .007, N * .012, 0, 0, 6.3); g.fill(); } }
    }
  });
  T.glowRing = null;
  return T;
}
