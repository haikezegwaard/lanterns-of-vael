import { NodeIO } from '@gltf-transform/core';
const io = new NodeIO();
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f); const r = doc.getRoot();
  const names = r.listNodes().map(n => n.getName());
  const pref = new Set(names.filter(n => n.includes(':')).map(n => n.split(':')[0]));
  const hips = r.listNodes().find(n => /Hips$/.test(n.getName()));
  const sc = r.listScenes()[0]; const top = sc.listChildren().map(c => c.getName() + ' s=' + c.getScale().map(x => x.toFixed(3)) + ' r=' + c.getRotation().map(x => x.toFixed(2)) + ' kids:' + c.listChildren().map(k => k.getName() + '(s' + k.getScale()[0].toFixed(3) + ')').join(','));
  const an = r.listAnimations()[0]; let info = '';
  if (an) { const paths = {}; for (const c of an.listChannels()) paths[c.getTargetPath()] = (paths[c.getTargetPath()] || 0) + 1; const s = an.listSamplers()[0].getInput(); info = JSON.stringify(paths) + ' frames=' + s.getCount() + ' dur=' + s.getElement(s.getCount() - 1, [])[0].toFixed(2);
    const hc = an.listChannels().find(c => c.getTargetNode() === hips && c.getTargetPath() === 'translation'); if (hc) { const o = hc.getSampler().getOutput(); const a = o.getElement(0, []), b = o.getElement(o.getCount() - 1, []); info += ' hips0=' + a.map(x => x.toFixed(2)) + ' hipsEnd=' + b.map(x => x.toFixed(2)); } }
  console.log(f.split('/').pop(), [...pref].join(','), 'hipsT=' + hips.getTranslation().map(x => x.toFixed(2)), '|', top.join(' ; '), '|', info);
}
