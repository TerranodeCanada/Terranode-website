// Use the same target for the local size check and the static production build.
import { transform } from 'esbuild';

export async function minify(file,input) {
  const loader = file.endsWith('.css') ? 'css' : 'js';
  const {code, warnings} = await transform(input, {
    sourcefile:file, loader, minify:true, charset:'utf8', legalComments:'inline',
    target:['chrome111','edge111','firefox115','safari16.4']
  });
  if (warnings.length) throw new Error(`${file}: ${warnings.map(w=>w.text).join(', ')}`);
  return code;
}
