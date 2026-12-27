// node tools/shot.mjs <path?query> <out.png> [w] [h] : a picture of a page in dist/.
import { createRequire } from 'node:module';
import http from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// The browser that is there already, or the one the project has installed (CI).
const here = existsSync('/opt/node-tools/'),
  { chromium } = createRequire(here ? '/opt/node-tools/' : import.meta.url)(here ? 'playwright' : 'playwright-core');
const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
};
export async function serve(root = DIST) {
  const s = http.createServer(async (q, r) => {
    try {
      const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      const f = await readFile(join(root, p === '/' ? 'index.html' : p));
      r.writeHead(200, { 'content-type': MIME[extname(p) || '.html'] ?? 'application/octet-stream' });
      r.end(f);
    } catch {
      r.writeHead(404);
      r.end();
    }
  });
  await new Promise((k) => s.listen(0, k));
  return { url: `http://localhost:${s.address().port}/`, close: () => s.close() };
}
/** CHROME: another browser than the one that belongs to Playwright. */
export const launch = (args = []) =>
  chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      ...args,
    ],
  });
if (process.argv[1].endsWith('shot.mjs')) {
  const [, , path, out, w = 900, h = 900] = process.argv;
  const s = await serve(),
    b = await launch(),
    p = await b.newPage({ viewport: { width: +w, height: +h } });
  const seen = new Set();
  p.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type()) || /GPU stall|useProgram/.test(m.text())) return;
    // Shader errors come with the whole program: keep the lines that say what is wrong.
    const t = m.text(),
      e = t.match(/ERROR: .*/g),
      at = t.match(/^> .*$/m),
      s = e ? [...e.slice(0, 3), at?.[0]].join('\n') : t.slice(0, 600);
    if (!seen.has(s)) {
      seen.add(s);
      console.log(m.type(), s);
    }
  });
  p.on('pageerror', (e) => {
    console.log('PAGEERROR', e.message);
    process.exit(1);
  });
  const t = Date.now();
  await p.goto(s.url + path);
  await p.waitForFunction('window.ready===true', null, { timeout: 45000 });
  await p.screenshot({ path: out });
  console.log('shot', out, Date.now() - t, 'ms');
  await b.close();
  s.close();
}
