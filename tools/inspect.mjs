import { NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';
const io = new NodeIO();
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f); const r = doc.getRoot();
  const sc = r.listScenes()[0]; const b = getBounds(sc);
  let verts = 0, tris = 0;
  const meshes = r.listMeshes().map(m => { let v = 0; for (const p of m.listPrimitives()) { v += p.getAttribute('POSITION').getCount(); tris += (p.getIndices()?.getCount() || 0) / 3; } verts += v; return m.getName() + ':' + v + '/' + m.listPrimitives().length; });
  const tex = r.listTextures().map(t => (t.getName() || '?') + ' ' + t.getMimeType().split('/')[1] + ' ' + (t.getSize() || []).join('x') + ' ' + Math.round(t.getImage().byteLength / 1024) + 'k');
  const mats = r.listMaterials().map(m => m.getName() + '[' + (m.getBaseColorTexture() ? 'C' : '') + (m.getNormalTexture() ? 'N' : '') + (m.getMetallicRoughnessTexture() ? 'MR' : '') + (m.getEmissiveTexture() ? 'E' : '') + ' a=' + m.getAlphaMode() + ' bc=' + m.getBaseColorFactor().map(x => x.toFixed(2)).join(',') + ' m=' + m.getMetallicFactor() + ' r=' + m.getRoughnessFactor().toFixed(2) + ']');
  const joints = new Set(); r.listSkins().forEach(s => s.listJoints().forEach(j => joints.add(j.getName())));
  const anims = r.listAnimations().map(a => a.getName() + ' ch=' + a.listChannels().length + ' dur=' + Math.max(...a.listSamplers().map(s => { const i = s.getInput(); return i.getElement(i.getCount() - 1, [])[0]; })).toFixed(2));
  console.log('\n== ' + f.split('/').pop(), 'h=' + (b.max[1] - b.min[1]).toFixed(1), 'min/max', b.min.map(x => x.toFixed(0)), b.max.map(x => x.toFixed(0)), 'verts', verts, 'tris', tris, 'joints', joints.size, 'nodes', r.listNodes().length);
  console.log(' meshes', meshes.join(' | ')); console.log(' mats', mats.join(' | ')); console.log(' tex', tex.join(' | ')); if (anims.length) console.log(' anims', anims.join(' | '));
}
