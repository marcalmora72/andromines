// Ajunta src/template.html i src/js/*.js en un sol index.html (sense dependències)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const dir = new URL('./src/js/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
const js = files.map((f) => '// ---- ' + f + '\n' + readFileSync(new URL(f, dir), 'utf8')).join('\n');
const tpl = readFileSync(new URL('./src/template.html', import.meta.url), 'utf8');
const out = tpl.replace('/*__JS__*/', () => '{\n' + js + '\n}');
writeFileSync(new URL('./index.html', import.meta.url), out);
console.log('index.html:', out.length, 'bytes,', files.length, 'mòduls');
