// Mixamo animation GLBs (skeleton only) -> one compact binary pack of resampled bone rotations + hip motion.
import { NodeIO } from '@gltf-transform/core';
import fs from 'fs';
// usage: node build-anims.mjs <dir with a_CLIP_raw.glb from FBX2glTF>/ <output anims.bin>
const io = new NodeIO(), IN = process.argv[2] + 'a_', OUT = process.argv[3];
// name: [file, start s, end s, fps, hips: 'free' | 'inplace' (x,z pinned to first frame) | 'z' (forward travel removed), optional: how much of the hips' rise and fall to keep (1 = all)]
const CFG = JSON.parse(fs.readFileSync(new URL('./anims.json', import.meta.url)));
const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let k0 = 1 - t, k1 = t; if (d < .9995) { const th = Math.acos(d), sn = Math.sin(th); k0 = Math.sin((1 - t) * th) / sn; k1 = Math.sin(t * th) / sn; } return [0, 1, 2, 3].map(i => a[i] * k0 + b[i] * k1 * s); };
const header = { ref: 1.2438, rest: [], clips: {} }, chunks = []; let off = 0;
{ // source skeleton (the character the clips were exported on): bone, parent, rest rotation - parents first
  const doc = await io.read(IN + 'idle_raw.glb'), walk = (n, p) => { const nm = n.getName(); if (!/^mixamorig\d*:/.test(nm)) { n.listChildren().forEach(c => walk(c, null)); return; } const b = nm.replace(/^mixamorig\d*:/, ''); header.rest.push([b, p, ...n.getRotation().map(v => +v.toFixed(5))]); if (b === 'Hips') header.ref = +n.getTranslation()[1].toFixed(4); n.listChildren().forEach(c => walk(c, b)); };
  doc.getRoot().listScenes()[0].listChildren().forEach(c => walk(c, null));
}
const push = ta => { const o = off; chunks.push(Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength)); off += ta.byteLength; if (off % 4) { const pad = 4 - off % 4; chunks.push(Buffer.alloc(pad)); off += pad; } return o; };
for (const [name, [file, t0, t1, fps, mode, ys = 1]] of Object.entries(CFG)) {
  const doc = await io.read(IN + file + '_raw.glb'), an = doc.getRoot().listAnimations()[0];
  let dur = 0; for (const s of an.listSamplers()) { const i = s.getInput(); dur = Math.max(dur, i.getElement(i.getCount() - 1, [])[0]); }
  const a = t0, b = t1 > 0 ? Math.min(t1, dur) : dur, n = Math.max(2, Math.round((b - a) * fps) + 1), clip = { n, dur: +(b - a).toFixed(4), bones: {} };
  for (const ch of an.listChannels()) {
    const bone = ch.getTargetNode().getName().replace(/^mixamorig\d*:/, ''), path = ch.getTargetPath(), inp = ch.getSampler().getInput(), out = ch.getSampler().getOutput(), cnt = inp.getCount();
    const at = t => { let i = 0; while (i < cnt - 2 && inp.getElement(i + 1, [])[0] <= t) i++; const ta = inp.getElement(i, [])[0], tb = inp.getElement(Math.min(i + 1, cnt - 1), [])[0], k = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0, va = out.getElement(i, []), vb = out.getElement(Math.min(i + 1, cnt - 1), []); return path === 'rotation' ? slerp(va, vb, k) : va.map((v, j) => v + (vb[j] - v) * k); };
    if (path === 'rotation') { const q = new Int16Array(n * 4); for (let f = 0; f < n; f++) { const v = at(a + (b - a) * f / (n - 1)); for (let j = 0; j < 4; j++) q[f * 4 + j] = Math.round(v[j] * 32767); } clip.bones[bone] = push(q); }
    else if (path === 'translation' && bone === 'Hips') {
      const p = new Float32Array(n * 3), v0 = at(a); for (let f = 0; f < n; f++) { const v = at(a + (b - a) * f / (n - 1)); p[f * 3] = mode === 'free' ? v[0] - v0[0] : mode === 'z' ? v[0] - v0[0] : 0; p[f * 3 + 1] = v0[1] + (v[1] - v0[1]) * ys; p[f * 3 + 2] = mode === 'free' ? v[2] - v0[2] : 0; } clip.hips = push(p);
    }
  }
  header.clips[name] = clip; console.log(name, 'frames', n, 'dur', clip.dur, 'bones', Object.keys(clip.bones).length);
}
const hj = Buffer.from(JSON.stringify(header)), pad = (4 - (4 + hj.length) % 4) % 4, head = Buffer.alloc(4); head.writeUInt32LE(hj.length + pad);
fs.writeFileSync(OUT, Buffer.concat([head, hj, Buffer.alloc(pad, 32), ...chunks])); console.log('wrote', OUT, fs.statSync(OUT).size);
