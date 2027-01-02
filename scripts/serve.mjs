import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { readFile, stat } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const production = process.argv.includes('--production');
const compress = promisify(gzip);
const root = resolve(dirname(fileURLToPath(import.meta.url)), production ? '../build' : '../dist');
const port = Number(process.env.PORT || 4317);
const types = {
  '.vcf': 'text/vcard; charset=utf-8', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2':'font/woff2', '.woff': 'font/woff', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.avif': 'image/avif', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8', '.ico': 'image/x-icon', '.json': 'application/json'
};
const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }); response.end(); return;
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403); response.end('Forbidden'); return;
    }
    // Match the static host's extensionless HTML lookup.
    if (/^\/(?:contacts\/)?[a-z][a-z0-9-]*$/.test(pathname)) file += '.html';
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    const content = await readFile(file);
    const headers = { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' };
    let body = content;
    // Model compressed static delivery for production previews. Keep binary
    // assets, especially byte-range video, in their original representation.
    if (production && /\.(html|css|js|json|svg)$/.test(file)) {
      headers.Vary = 'Accept-Encoding';
      const acceptsGzip = (request.headers['accept-encoding'] || '').split(',').some(
        value => /^gzip(?:\s*;\s*q=(?!0(?:\.0+)?$)[01](?:\.\d+)?)?$/i.test(value.trim()));
      if (acceptsGzip) {
        body = await compress(content);
        headers['Content-Encoding'] = 'gzip';
      }
    }
    // The native video controls request individual byte ranges when seeking.
    if (extname(file) === '.mp4') {
      headers['Accept-Ranges'] = 'bytes';
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || '');
      if (request.method === 'GET' && range && (range[1] || range[2])) {
        const size = content.length;
        const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
        if (start > end) {
          response.writeHead(416, { 'Content-Range': 'bytes */' + size });
          response.end();
          return;
        }
        body = content.subarray(start, end + 1);
        headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
      }
    }
    headers['Content-Length'] = body.length;
    response.writeHead(headers['Content-Range'] ? 206 : 200, headers);
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : 404);
    response.end(error instanceof URIError ? 'Bad request' : 'Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Terranode preview: http://127.0.0.1:${port}`));
