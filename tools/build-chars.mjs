// Mixamo GLB (from FBX2glTF) -> small game-ready GLB: no animation, fixed materials, webp textures, meshopt.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, meshopt, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// usage: node build-chars.mjs <dir with NAME_raw.glb from FBX2glTF>/ <output dir>/
const IN = process.argv[2], OUT = process.argv[3];
// name: [diffuse px, normal px, target tris, metal, rough, drop materials]
const CFG = {
  paladin: [1024, 512, 10000, .4, .55], erika: [1024, 512, 10000, 0, .8, ['phong1', 'Arrow_MAT']], ganfaul: [1024, 0, 9000, 0, .85], akai: [1024, 0, 9000, 0, .8],
  girl: [512, 512, 6000, 0, .85], man: [512, 512, 6000, 0, .85], guard: [512, 512, 6000, .25, .65],
  dreyar: [512, 512, 8000, .45, .5], pumpkin: [512, 512, 7000, 0, .9], nightshade: [512, 512, 8000, .5, .5],
};
for (const [name, [dpx, npx, tris, metal, rough, drop]] of Object.entries(CFG)) {
  const doc = await io.read(IN + name + '_raw.glb'), r = doc.getRoot();
  for (const a of r.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
  if (drop) for (const m of r.listMeshes()) for (const p of m.listPrimitives()) if (drop.includes(p.getMaterial()?.getName())) p.dispose();
  for (const n of r.listNodes()) { const m = n.getMesh(); if (m && !m.listPrimitives().length) { n.setMesh(null); n.setSkin(null); } }
  for (const m of r.listMaterials()) {
    m.setBaseColorFactor([1, 1, 1, 1]).setAlphaMode('OPAQUE').setMetallicFactor(metal).setRoughnessFactor(rough).setDoubleSided(false);
    if (!npx) m.setNormalTexture(null);
  }
  let cur = 0; for (const m of r.listMeshes()) for (const p of m.listPrimitives()) cur += p.getIndices().getCount() / 3;
  await doc.transform(dedup(), prune(), weld());
  if (cur > tris * 1.15) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: tris / cur, error: 0.002, lockBorder: false }));
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor|emissive/, resize: [dpx, dpx], quality: 82 }),
    ...(npx ? [textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, resize: [npx, npx], quality: 85 })] : []),
    prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  let now = 0; for (const m of r.listMeshes()) for (const p of m.listPrimitives()) now += p.getIndices().getCount() / 3;
  await io.write(OUT + name + '.glb', doc);
  const b = getBounds(r.listScenes()[0]);
  console.log(name, 'tris', cur, '->', now, 'h', (b.max[1] - b.min[1]).toFixed(2), 'tex', r.listTextures().map(t => t.getSize().join('x') + ':' + Math.round(t.getImage().byteLength / 1024) + 'k').join(' '));
}
