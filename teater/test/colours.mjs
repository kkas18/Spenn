// node test/colours.mjs [all] : every suit against every set it may be worn in.
// The sets are photographed as they are lit in the game, without anybody on.
// A suit is too like a set when a fifth of the picture or more is close to its
// colour (OKLab, where equal steps look equal). With "all" also those that may
// not be worn there. Needs a built dist/.
import { build } from 'esbuild';
import { lab } from '../tools/lab.mjs';
const all = process.argv[2] === 'all',
  js = await build({
    stdin: {
      contents:
        "export { CAST } from './src/actors/cast'; export { dress } from './src/actors/dress'; export { TOUR } from './src/sim/tour';",
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    logLevel: 'error',
  });
const { CAST, dress, TOUR } = await import(
  `data:text/javascript;base64,${Buffer.from(js.outputFiles[0].contents).toString('base64')}`
);
const ACT = { natt: 1, skog: 3, slott: 5, hav: 7, godteri: 9 },
  /** The sets there are only on tour, and who may come on there. */ ROAD = Object.fromEntries(
    Object.entries(TOUR)
      .filter(([, v]) => !(v.set in ACT))
      .map(([place, v]) => [
        v.set,
        { place, cast: new Set(['lodden', ...v.shows.flatMap((s) => s.cast.map(([k]) => k))]) },
      ]),
  ),
  NEAR = 0.13,
  MOST = 20,
  t0 = Date.now();
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
  LAB = (r, g, b) => {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
      m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
      s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
const hex = (h) => LAB(...[1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255))),
  mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
const g = await lab({
    q: 'high',
    save: {
      v: 1,
      seen: ['vanlig', 'lett', 'bun', 'wipe', ...Object.keys(CAST).map((k) => `m:${k}`)],
      set: { lang: 'no', gfx: 'high' },
    },
  }),
  ground = {};
for (const [set, n] of [...Object.entries(ACT), ...Object.entries(ROAD).map(([set, r]) => [set, r.place])]) {
  await g.run((n) => {
    const G = window.game;
    if (typeof n === 'number') G.jump(n, { cherry: 1 }, 'vanlig', 11);
    else G.tour({ place: n, night: 0 });
    // (In the mine it is as bright as it gets where the lamp is.)
    G.probe.wd.act.twist = [];
  }, n);
  await g.pass(n === 5 ? 1.6 : 4.5);
  await g.run(() => {
    const T = window.game.th;
    for (const a of T.actors.values()) a.p.group.visible = false;
    T.stage.lights.follow(null);
    T.stage.lights.update(1, 1, 0, { cam: T.eye.cam, tan: T.eye.tan, w: innerWidth, h: innerHeight });
    for (const e of document.querySelectorAll('#ui, #air')) e.style.visibility = 'hidden';
    window.game.show();
  });
  if (process.env.OUT) await g.p.screenshot({ path: `${process.env.OUT}/${set}.png` });
  const shot = (await g.p.screenshot({ clip: { x: 40, y: 95, width: 332, height: 405 } })).toString('base64');
  const px = await g.run(async (b) => {
    const im = await createImageBitmap(await (await fetch(`data:image/png;base64,${b}`)).blob()),
      c = new OffscreenCanvas(im.width, im.height).getContext('2d');
    c.drawImage(im, 0, 0);
    const d = c.getImageData(0, 0, im.width, im.height).data,
      o = [];
    for (let y = 0; y < im.height; y += 3)
      for (let x = 0; x < im.width; x += 3) {
        const i = (y * im.width + x) * 4;
        o.push(d[i], d[i + 1], d[i + 2]);
      }
    return o;
  }, shot);
  ground[set] = [];
  for (let i = 0; i < px.length; i += 3)
    ground[set].push(LAB(lin(px[i] / 255), lin(px[i + 1] / 255), lin(px[i + 2] / 255)));
}
await g.close();
const sets = [...Object.keys(ACT), ...Object.keys(ROAD)],
  pad = (s, n) => String(s).padStart(n);
console.log(`${''.padEnd(12)}${sets.map((s) => pad(s, 9)).join('')}`);
let bad = 0,
  n = 0;
console.log(
  `${'light'.padEnd(12)}${sets.map((s) => pad(mid(ground[s].map((c) => c[0])).toFixed(2), 9)).join('')}\n${'colour'.padEnd(12)}${sets.map((s) => pad(mid(ground[s].map((c) => Math.hypot(c[1], c[2]))).toFixed(3), 9)).join('')}`,
);
// The bosses, and what they bring, have a set of their own, and the bosses only the clothes they came in.
const HOME = { kong: ['slott'], snorre: ['slott'], dukke: ['slott'], lusken: ['natt'] },
  BOSS = ['kong', 'snorre', 'lusken'],
  /** What most of somebody is painted with. */ MOSTLY = { aria: 'b', dukke: 'b' };
for (const kind of Object.keys(CAST))
  for (const k of BOSS.includes(kind) ? [-1] : [0, 1, 2, 3])
    console.log(
      `${`${kind} ${k < 0 ? '' : k}`.padEnd(12)}${sets
        .map((s) => {
          const worn = s in ROAD ? ROAD[s].cast.has(kind) : (HOME[kind] ?? sets).includes(s);
          if (!worn && !all) return pad('-', 9);
          const v = hex(dress(kind, 0, s, k)[MOSTLY[kind] ?? 'a']),
            p =
              (100 * ground[s].filter((c) => Math.hypot(c[0] - v[0], c[1] - v[1], c[2] - v[2]) < NEAR).length) /
              ground[s].length;
          if (worn) {
            n++;
            if (p >= MOST) bad++;
          }
          return pad(`${Math.round(p)}${worn ? (p >= MOST ? '!' : ' ') : 'x'}`, 9);
        })
        .join('')}`,
    );
console.log(
  `${bad ? 'FAIL' : 'ok  '} ${n} suits in their sets, ${bad} hard to see (${Math.round((Date.now() - t0) / 1000)} s)`,
);
process.exit(bad ? 1 : 0);
