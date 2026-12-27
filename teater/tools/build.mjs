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
  define: { LINK: String(link), VERSION: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
});
cpSync('public', OUT, { recursive: true });
if (existsSync('index.html')) cpSync('index.html', `${OUT}/index.html`);
// What the ones we have borrowed from ask us to pass on, word for word. The game shows it under Settings.
const own = (f) => readFileSync(f, 'utf8').trim(),
  rule = '\n\n' + '-'.repeat(32) + '\n\n';
writeFileSync(
  `${OUT}/licenses.txt`,
  [
    own('tools/licenses.txt'),
    `three.js (threejs.org)\n\n${own('node_modules/three/LICENSE')}`,
    `Gluten\n\n${own('public/fonts/Gluten-OFL.txt')}`,
    `Nunito\n\n${own('public/fonts/Nunito-OFL.txt')}`,
  ].join(rule) + '\n',
);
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
