// Photo textures and scanned-style models for the landscape (static/tex, static/models/rocks.glb; see static/tex/NOTICE.txt).
// Everything here is optional: if a file is missing the world falls back to its painted textures and hand-built rocks.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const NAT = { bark: {}, leaf: {}, ground: {}, mat: {}, rocks: null, rockMat: null };
const TYPES = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

export async function loadNature(maxAniso = 4, hi = true, onProgress) {
  const packed = !!document.querySelector('meta[name="vael:packed"]'), vm = document.querySelector('meta[name="vael:v"]'), ver = vm ? '?v=' + vm.content : '';
  const bin = async path => {
    const r = await fetch(path + (packed ? '.json' : '') + ver); if (!r.ok) throw new Error(path + ' ' + r.status); if (!packed) return r.arrayBuffer();
    const s = atob((await r.json()).b64), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); return u8.buffer;
  };
  const aniso = Math.min(8, maxAniso || 4);
  const tex = async (path, srgb, repeat = true) => {
    const url = URL.createObjectURL(new Blob([await bin(path)], { type: TYPES[path.split('.').pop()] })), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('image ' + path)); img.src = url; }); URL.revokeObjectURL(url);
    let pic = img; if (!hi && img.width > 512) { pic = document.createElement('canvas'); pic.width = pic.height = 512; pic.getContext('2d').drawImage(img, 0, 0, 512, 512); } // phones: a quarter of the picture memory
    const t = new THREE.Texture(pic); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; return t;
  };
  const jobs = [], add = (p, done) => jobs.push(p.then(done).catch(e => console.warn('nature asset skipped:', e.message)));
  const pair = (name, done) => add(Promise.all([tex(`tex/${name}.jpg`, true), hi ? tex(`tex/${name}_n.jpg`, false) : null]), ([map, normalMap]) => done({ map, normalMap })); // the lighter setting leaves the relief maps on the server
  for (const k of ['oak', 'pine', 'birch']) pair('bark_' + k, t => { NAT.bark[k] = t; });
  for (const k of ['wood', 'plaster', 'rock', 'stone', 'cobble']) pair(k, t => { NAT.mat[k] = t; });
  for (const k of ['forest', 'moss']) add(tex(`tex/ground_${k}.jpg`, true), t => { NAT.ground[k] = t; });
  for (const k of ['oak', 'ash', 'aspen', 'pine']) add(tex(`tex/leaf_${k}.webp`, true, false), t => { NAT.leaf[k] = t; });
  add(tex('tex/ground_grass.jpg', true), t => { NAT.ground.grass = t; });
  pair('ground_dirt', t => { NAT.ground.dirt = t.map; NAT.ground.dirtN = t.normalMap; });
  add(bin('models/rocks.glb').then(b => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b, 'models/')), g => {
    const geos = []; let mat = null; g.scene.updateMatrixWorld(true); // the file stores whole numbers; the world wants plain floats
    g.scene.traverse(o => { if (!o.isMesh) return; const geo = new THREE.BufferGeometry(), src = o.geometry; for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k], n = a.itemSize, f = new Float32Array(a.count * n); for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = a.getComponent(i, j); geo.setAttribute(k, new THREE.BufferAttribute(f, n)); } geo.setIndex(src.index.clone()); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), s = 2 / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); geo.translate(-c.x, -c.y, -c.z).scale(s, s, s); geo.computeBoundingBox(); geo.computeBoundingSphere(); geos.push(geo); mat = mat || o.material; });
    if (geos.length) { NAT.rocks = geos; NAT.rockMat = mat; for (const k of ['map', 'normalMap', 'roughnessMap']) if (mat[k]) mat[k].anisotropy = aniso; }
  });
  let n = 0; await Promise.all(jobs.map(j => j.then(() => onProgress && onProgress(++n / jobs.length))));
  return NAT;
}
