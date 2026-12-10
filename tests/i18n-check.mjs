// Every text key must exist in both languages, and every key the code asks for must exist. Run: node tests/i18n-check.mjs
import fs from 'fs';
globalThis.document = { documentElement: {} };
const dir = new URL('../src/', import.meta.url), { _all } = await import(new URL('i18n.js', dir));
const en = Object.keys(_all.en);
console.log('missing in nl:', en.filter(k => !(k in _all.nl)));
console.log('missing in en:', Object.keys(_all.nl).filter(k => !(k in _all.en)));
const src = ['ui', 'game', 'rpg', 'main'].map(f => fs.readFileSync(new URL(f + '.js', dir), 'utf8')).join('\n');
const used = new Set([...src.matchAll(/\bt\('([^']+)'/g)].map(m => m[1]));
console.log('used but undefined:', [...used].filter(k => !(k in _all.en) && !k.endsWith('.')));
