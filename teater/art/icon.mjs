// node art/icon.mjs: draws the app's icon with the game's own monster and curtain.
import { build } from 'esbuild';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, serve } from '../tools/shot.mjs';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)),
  W = at('../out/icon');
mkdirSync(W, { recursive: true });
await build({
  entryPoints: [at('icon.ts')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: `${W}/icon.js`,
  logLevel: 'error',
});
cpSync(at('../public'), W, { recursive: true });
writeFileSync(`${W}/index.html`, '<!doctype html><meta charset=utf-8><script type=module src=icon.js></script>');
const s = await serve(W),
  b = await launch(),
  p = await b.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(s.url);
await p.waitForFunction('window.ready===true', null, { timeout: 60000 });
// One layer over the other, in the sizes the phone wants; `mask` rounds the corners.
const make = (size, layers, mask) =>
  p.evaluate(
    async ([size, layers, mask]) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      if (mask) {
        g.beginPath();
        g.roundRect(0, 0, size, size, size * 0.22);
        g.clip();
      }
      for (const [name, zoom] of layers) {
        const i = new Image();
        i.src = window[name];
        await i.decode();
        const w = size * zoom;
        g.drawImage(i, (size - w) / 2, (size - w) / 2, w, w);
      }
      return c.toDataURL('image/png').split(',')[1];
    },
    [size, layers, mask],
  );
const put = async (f, ...a) => {
  writeFileSync(at(f), Buffer.from(await make(...a), 'base64'));
  console.log(f);
};
mkdirSync(at('../android/res/mipmap-xxxhdpi'), { recursive: true });
mkdirSync(at('../public/img'), { recursive: true });
await put('../android/res/mipmap-xxxhdpi/ic_front.png', 432, [['front', 1]], false);
await put('../android/res/mipmap-xxxhdpi/ic_back.png', 432, [['back', 1]], false);
await put(
  '../android/res/mipmap-xxxhdpi/ic_launcher.png',
  192,
  [
    ['back', 1.2],
    ['front', 1.42],
  ],
  true,
);
await put(
  '../public/img/icon.png',
  192,
  [
    ['back', 1.2],
    ['front', 1.42],
  ],
  true,
);
// The shop's own: with its corners, which the shop rounds off itself.
for (const l of ['no-NO', 'en-GB']) {
  mkdirSync(at(`../store/${l}/images`), { recursive: true });
  await put(
    `../store/${l}/images/icon.png`,
    512,
    [
      ['back', 1.2],
      ['front', 1.42],
    ],
    false,
  );
}
await b.close();
s.close();
