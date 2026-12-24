// Bundles the game into dist/ (one script, the page and the assets).
//   --dev   with the viewer and the scene test, readable
//   --link  into dist-link/, for sharing as a page: the models as text files
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dev = process.argv.includes('--dev'),
  link = process.argv.includes('--link'),
  OUT = link ? 'dist-link' : 'dist';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
const entryPoints = [];
if (existsSync('src/main.ts')) entryPoints.push('src/main.ts');
if (dev) entryPoints.push('src/viewer.ts', 'src/scenetest.ts');
await build({
  entryPoints,
  bundle: true,
  format: 'esm',
  target: 'es2020',
  outdir: OUT,
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  legalComments: 'none',
  define: { LINK: String(link) },
});
cpSync('public', OUT, { recursive: true });
if (existsSync('index.html')) cpSync('index.html', `${OUT}/index.html`);
if (link)
  for (const f of readdirSync(`${OUT}/models`).filter((f) => f.endsWith('.glb'))) {
    writeFileSync(
      `${OUT}/models/${f.slice(0, -4)}.json`,
      JSON.stringify({ glb: readFileSync(`${OUT}/models/${f}`).toString('base64') }),
    );
    rmSync(`${OUT}/models/${f}`);
  }
if (dev)
  for (const f of ['viewer', 'scenetest'])
    writeFileSync(
      `${OUT}/${f}.html`,
      `<!doctype html><meta charset=utf-8><style>html,body{margin:0;overflow:hidden;background:#111}canvas{display:block}</style><script type=module src=${f}.js></script>`,
    );
