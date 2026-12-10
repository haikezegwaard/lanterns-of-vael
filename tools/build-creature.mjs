// A creature GLB that brings its own skeleton and clips -> small game-ready GLB (webp textures, meshopt), clips kept.
// usage: node build-creature.mjs in.glb out.glb [texture px] [gray]   (gray: desaturate the textures, e.g. fox -> wolf)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, textureCompress, meshopt, weld, unweld, normals } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const [inp, out, px = 512, gray] = process.argv.slice(2), doc = await io.read(inp);
if (gray) for (const t of doc.getRoot().listTextures()) { t.setImage(new Uint8Array(await sharp(Buffer.from(t.getImage())).modulate({ saturation: .22, brightness: .82 }).png().toBuffer())); t.setMimeType('image/png'); }
// low-poly sources are faceted: drop their normals and recompute smooth ones
if (gray) { for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('NORMAL', null); await doc.transform(weld(), normals({ overwrite: true })); }
await doc.transform(dedup(), resample(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+px, +px], quality: 85 }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(out, doc); console.log('wrote', out);
