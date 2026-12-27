// node art/pictures.mjs: draws the pictures of the medals, missions, upgrades, curtains, slings, ensemble and dishes, and the
// posters of the day. (The postcards from the tour are taken in the game itself: art/cards.mjs.)
import { build } from 'esbuild';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, serve } from '../tools/shot.mjs';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)),
  W = at('../out/pictures'),
  png = process.argv.includes('--png');
mkdirSync(W, { recursive: true });
await build({
  entryPoints: [at('pictures.ts')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: `${W}/pictures.js`,
  logLevel: 'error',
  define: { LINK: 'false' },
});
cpSync(at('../public'), W, { recursive: true });
writeFileSync(`${W}/index.html`, '<!doctype html><meta charset=utf-8><script type=module src=pictures.js></script>');
const s = await serve(W),
  b = await launch(),
  p = await b.newPage();
let bad = 0;
p.on('pageerror', (e) => {
  bad++;
  console.log('PAGEERROR', e.message);
});
p.on('console', (m) => {
  if (m.type() === 'error') {
    bad++;
    console.log(m.text().slice(0, 800));
  }
});
await p.goto(`${s.url}${png ? '?png' : ''}`);
for (let i = 0; i < 120 && !bad && !(await p.evaluate('window.ready===true')); i++)
  await new Promise((k) => setTimeout(k, 500));
if (!bad)
  for (const [k, f] of [
    ['sheet', 'tegn'],
    ['cloth', 'tepper'],
    ['arms', 'sprett'],
    ['troupe', 'trupp'],
    ['dishes', 'retter'],
  ]) {
    const d = Buffer.from((await p.evaluate(`window.${k}`)).split(',')[1], 'base64'),
      to = png ? `${W}/${f}.png` : at(`../public/img/${f}.webp`);
    writeFileSync(to, d);
    console.log(to, (d.length / 1024).toFixed(0), 'kB');
  }
if (!bad)
  for (const [k, d] of Object.entries(await p.evaluate('window.bills'))) {
    const b = Buffer.from(d.split(',')[1], 'base64'),
      to = png ? `${W}/dag-${k}.png` : at(`../public/img/dag-${k}.webp`);
    writeFileSync(to, b);
    console.log(to, (b.length / 1024).toFixed(0), 'kB');
  }
await b.close();
s.close();
process.exit(bad ? 1 : 0);
