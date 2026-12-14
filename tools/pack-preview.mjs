// Makes a copy of docs/ for hosts that only serve web file types (the claude.ai artifact preview):
// every model becomes models/<name>.json = { "b64": ... } and the page gets <meta name="vael:packed">, which src/chars.js looks for.
// usage: node tools/pack-preview.mjs [outdir]   (default ../artifact)
import fs from 'fs'; import path from 'path';
const src = new URL('../docs/', import.meta.url).pathname, out = path.resolve(process.argv[2] || new URL('../../artifact', import.meta.url).pathname);
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'models'), { recursive: true }); fs.cpSync(path.join(src, 'fonts'), path.join(out, 'fonts'), { recursive: true });
for (const f of ['game.js', 'style.css', 'icon-180.png', 'icon.svg']) fs.copyFileSync(path.join(src, f), path.join(out, f));
for (const f of fs.readdirSync(path.join(src, 'models'))) fs.writeFileSync(path.join(out, 'models', f + '.json'), JSON.stringify({ b64: fs.readFileSync(path.join(src, 'models', f)).toString('base64') }));
fs.mkdirSync(path.join(out, 'tex'), { recursive: true }); for (const f of fs.readdirSync(path.join(src, 'tex'))) if (!f.endsWith('.txt')) fs.writeFileSync(path.join(out, 'tex', f + '.json'), JSON.stringify({ b64: fs.readFileSync(path.join(src, 'tex', f)).toString('base64') }));
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8').replace(/\?v=\d+/g, '').replace(/<meta name="vael:v"[^>]*>\n?/, '').replace(/<link rel="manifest"[^>]*>\n?/, '').replace('<title>', '<meta name="vael:packed" content="1">\n<title>');
fs.writeFileSync(path.join(out, 'index.html'), html); console.log('packed preview in', out);
