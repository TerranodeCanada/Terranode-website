// Assemble the same directory tree as the authoring preview. Keep ES module
// boundaries, worker URLs and the static fallback pages exactly as authored.
import { transform } from 'esbuild';
import { cp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = resolve(root, 'dist');
const output = resolve(root, 'build');
const entries = await readdir(source);
const files = entries.filter(file => /\.(js|css)$/.test(file));
const results = await Promise.all(files.map(async file => {
  const input = await readFile(join(source,file), 'utf8');
  const loader = file.endsWith('.css') ? 'css' : 'js';
  const {code, warnings} = await transform(input, {
    sourcefile:file, loader, minify:true, charset:'utf8', legalComments:'inline',
    target:['chrome111','edge111','firefox115','safari16.4']
  });
  if (warnings.length) throw new Error(`${file}: ${warnings.map(w=>w.text).join(', ')}`);
  return {file,code,bytes:Buffer.byteLength(input)};
}));
// Only the generated output directory is disposable. A clean copy avoids
// publishing stale gallery files when a photo is retired from the catalog.
await rm(output, {recursive:true, force:true});
await cp(source, output, {recursive:true, filter:path=>!files.includes(path.slice(source.length+1))});
await Promise.all(results.map(({file,code}) => writeFile(join(output,file),code)));
const sum = fn => results.reduce((total,file) => total+fn(file), 0);
console.log(`Static build ready in build/ · ${files.length} JS/CSS files · ${sum(f=>f.bytes)} to ${sum(f=>Buffer.byteLength(f.code))} bytes`);
