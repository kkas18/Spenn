// node art/shop.mjs [no] [en] [1 3 banner …] [--again]: the pictures for Google Play, taken in the game itself, into store/<language>/images/.
// Wants the page built (npm run build), and ffmpeg.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lab } from '../tools/lab.mjs';
import { launch, serve } from '../tools/shot.mjs';

const at = (p) => fileURLToPath(new URL(p, import.meta.url)),
  W = at('../out/shop'),
  args = process.argv.slice(2).filter((a) => a !== '--again'),
  /** --again: put together what was photographed the last time. */
  AGAIN = process.argv.includes('--again'),
  LANGS = { no: 'no-NO', en: 'en-GB' },
  langs = Object.keys(LANGS).filter((l) => !args.some((a) => a in LANGS) || args.includes(l)),
  only = args.filter((a) => !(a in LANGS)),
  want = (n) => !only.length || only.includes(String(n));
mkdirSync(W, { recursive: true });

/** Everybody there is, in the order of the page about them (src/actors/cast.ts). */
const CAST = 'lodden prikk klump gele flaks dusk blekk slenga abra pysen eskil aria tower kong snorre lusken'.split(
    ' ',
  ),
  BIG = 760;
/** The eight pictures: what stands above, what is behind it (one of the curtains), who looks on (from the left, and how tall), and
 *  the moment: an act, its dice, and how many seconds somebody has played it. Or a scene put together for the picture: who comes on,
 *  with which trick, and when the first of them is hit. */
const SHOTS = [
  {
    says: { no: 'Dra, sikt|og slipp!', en: 'Pull, aim,|let go!' },
    cloth: 0,
    act: 3,
    seed: 11,
    at: 3.25,
    score: 1240,
    perks: { cherry: 1 },
    who: [['prikk', -60, 330]],
  },
  {
    says: { no: 'De jukser!', en: 'They cheat!' },
    cloth: 1,
    act: 9,
    seed: 2,
    at: 4.75,
    score: 24380,
    perks: { cherry: 1 },
    scene: [
      { kind: 'klump', x: -1.2, ruse: 'swoon' },
      { kind: 'slenga', x: 0.7, ruse: 'bluff', gap: 0.3 },
      { kind: 'lodden', x: 1.2, ruse: 'screen', gap: 0.6 },
      { kind: 'gele', x: -0.3, ruse: 'card', gap: 0.2 },
      { kind: 'dusk', x: 0.9, row: 2, gap: 0.9 },
    ],
    hit: 1,
    who: [['lusken', -60, 380]],
  },
  {
    says: { no: 'Slå Kong Rap', en: 'Beat King Burp' },
    cloth: 5,
    act: 5,
    seed: 7,
    at: 6,
    score: 6120,
    perks: { cherry: 1 },
    who: [],
  },
  {
    says: { no: 'Velt den ene|med den andre', en: 'Topple one|with another' },
    cloth: 4,
    act: 7,
    seed: 8,
    at: 15,
    score: 14380,
    perks: { cherry: 1 },
    who: [['pysen', 760, 340]],
  },
  {
    says: { no: 'Showtime!', en: 'Showtime!' },
    cloth: 7,
    act: 11,
    seed: 4,
    at: 18.75,
    score: 48210,
    perks: { cherry: 2 },
    who: [['aria', 735, 420]],
  },
  {
    says: { no: 'Velg din|neste rett', en: 'Choose your|next dish' },
    cloth: 2,
    act: 9,
    seed: 12,
    score: 26900,
    perks: { cherry: 1, chili: 1 },
    choose: true,
    who: [['klump', -40, 380]],
  },
  {
    says: { no: 'For barn|og voksne', en: 'For kids and|grown-ups' },
    cloth: 6,
    menu: true,
    who: [],
  },
  {
    says: { no: 'Ny forestilling|hver dag', en: 'A new show|every day' },
    cloth: 3,
    day: true,
    who: [['eskil', 780, 400]],
  },
];

const KINDS = [...CAST, 'dukke'],
  save = (lang, more = {}) => ({
    v: 1,
    seen: [
      ...['vanlig', 'lett', 'vrien', 'bun', 'wipe', 'deep', 'dry', 'gold', 'dark', 'storm', 'moon'],
      ...KINDS,
      ...KINDS.map((k) => `m:${k}`),
      ...['swoon', 'screen', 'truce', 'card', 'bluff'].map((k) => `r:${k}`),
    ],
    off: Object.fromEntries(KINDS.map((k) => [k, 9])),
    plays: 40,
    best: { vanlig: { score: 86420, act: 14 }, lett: { score: 40310, act: 11 }, vrien: { score: 21870, act: 5 } },
    set: { lang, gfx: 'high', volume: 0.5, music: false, pull: 1, big: false, calm: false, buzz: true },
    ...more,
  });

// ---- the ensemble, large
const cast = async () => {
  const P = `${W}/cast`;
  mkdirSync(P, { recursive: true });
  await build({
    entryPoints: [at('pictures.ts')],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    outfile: `${P}/pictures.js`,
    logLevel: 'error',
    define: { LINK: 'false' },
  });
  cpSync(at('../public'), P, { recursive: true });
  writeFileSync(`${P}/index.html`, '<!doctype html><meta charset=utf-8><script type=module src=pictures.js></script>');
  const s = await serve(P),
    b = await launch(),
    p = await b.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto(`${s.url}?png&only=troupe&big=${BIG}`);
  await p.waitForFunction('window.ready===true', null, { timeout: 180000 });
  writeFileSync(`${W}/cast.png`, Buffer.from((await p.evaluate('window.troupe')).split(',')[1], 'base64'));
  await b.close();
  s.close();
};
// ---- the closed curtains
const cloths = async () => {
  const g = await lab({ w: 360, h: 640, dpr: 4.5, q: 'high', save: save('no') });
  await g.pass(0.5);
  for (const i of new Set(SHOTS.map((s) => s.cloth))) {
    await g.run((i) => {
      const G = window.game;
      G.peek.clear();
      G.title.show(false);
      G.th.stage.curtain.dress(i);
      G.th.stage.curtain.open.set(0);
      G.state = 'over';
    }, i);
    await g.pass(1.5);
    await g.run(() => {
      for (const e of document.querySelectorAll('#ui, #air')) e.style.visibility = 'hidden';
      window.game.title.group.visible = false;
      window.game.th.stage.curtain.open.set(0);
      window.game.show();
    });
    await g.shot(`${W}/cloth${i}.png`);
  }
  await g.close();
};
/** Somebody shoots straight at the first who came on. */
const shoot = () => {
  const G = window.game,
    w = G.probe.wd,
    h = 1 / 60,
    a = w.actors[0],
    { x, y, z } = w.eye,
    k = z / (z - a.z);
  w.reload = 0;
  for (let i = 0; i < 12; i++) {
    w.aim = { on: true, x: x + (a.x + a.vx * 0.3 - x) * k, y: Math.max(0.5, y + (a.y - y) * k) };
    G.aim = { ...w.aim, pull: i / 12 };
    G.pass(h, h);
    window.__tick(h);
  }
  w.release();
  G.aim.on = w.aim.on = false;
};
// ---- a moment of the game
const moment = async (lang, n, s) => {
  const g = await lab({ w: 360, h: 640, dpr: 3, q: 'high', save: save(lang), date: '2026-12-26T18:00:00' });
  if (s.act) {
    await g.run(
      ([n, perks, seed, score]) => {
        window.game.jump(n, perks, 'vanlig', seed);
        const w = window.game.probe.wd;
        w.plate = 3;
        w.score = score;
      },
      [s.act, s.perks ?? {}, s.seed, s.score],
    );
    if (s.choose) {
      await g.run(() => {
        const w = window.game.probe.wd;
        w.act.cues.length = 0;
        for (const a of w.actors) a.gone = true;
      });
      await g.pass(6.2);
    } else if (s.scene) {
      await g.run((l) => {
        const w = window.game.probe.wd;
        w.act.cues = l.map((c) => ({ gap: 0, n: 1, row: 1, peek: false, ...c }));
        w.act.twist = [];
      }, s.scene);
      for (let t = 0; t < s.at; t += 0.25) {
        if (t === s.hit) await g.run(shoot);
        await g.pass(0.25, 60);
      }
    } else for (let t = 0; t < s.at; t += 0.25) await g.play(0.25);
  } else {
    await g.pass(3);
    if (s.day) {
      await g.p.click('.menu .daily');
      await g.pass(1.2);
    }
  }
  await g.run(() => window.game.show());
  await g.shot(`${W}/${lang}${n}.png`);
  const bad = g.errors.filter((e) => !/KHR_parallel/.test(e));
  if (bad.length) console.log(lang, n, bad);
  await g.close();
};
// ---- the stage with the curtain down, wide
const stage = async () => {
  const g = await lab({ w: 1024, h: 500, dpr: 3, q: 'high', save: save('no') });
  await g.pass(0.5);
  await g.run(() => {
    window.game.peek.clear();
    window.game.state = 'over';
    window.game.th.stage.curtain.open.set(0);
  });
  await g.pass(3);
  await g.run(() => {
    document.getElementById('ui').style.visibility = 'hidden';
    window.game.th.stage.curtain.open.set(0);
    window.game.show();
  });
  await g.shot(`${W}/stage.png`);
  await g.close();
};
const sharp = { stdio: ['ignore', 'ignore', 'inherit'] },
  jpg = (from, to) =>
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', from, '-pix_fmt', 'yuvj444p', '-q:v', '4', to], sharp);

// ---- all of it put together
const page = (w, h, body, more = '') => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Gluten; src: url(fonts/${FONT}); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { position: relative; width: ${w}px; height: ${h}px; overflow: hidden; background: #2a0b26; }
img { display: block; }
h1 { position: absolute; font: 800 118px/1.02 Gluten; text-align: center; color: #ffc247; white-space: nowrap; }
h1 span { display: inline-block; -webkit-text-stroke: 22px #3d0820; paint-order: stroke fill; }
h1 i { font-style: normal; display: inline-block; white-space: pre; }
.who { position: absolute; filter: drop-shadow(0 10px 0 #2a0b2666); }
${more}</style>${body}`;
const FONT = 'gluten.woff2';
/** Letters that do not quite keep in line, as in the game. */
const dance = (s) =>
  [...s]
    .map(
      (c, i) =>
        `<i style="transform:rotate(${[-3, 2, -1.5, 3, -2][i % 5]}deg) translateY(${[0, -5, 3, -2, 4][i % 5]}px)">${c}</i>`,
    )
    .join('');
const who = ([k, x, h], base, w = h) => {
  const i = CAST.indexOf(k);
  return `<div class="who" style="left:${x}px;bottom:${base}px;width:${w}px;height:${h}px;background:url(cast.png) -${(i % 4) * w}px -${Math.floor(i / 4) * h}px / ${4 * w}px auto"></div>`;
};
const OWN = `page-${langs.join('-')}`,
  put = async (p, url, w, h, html, to) => {
    writeFileSync(`${W}/${OWN}.html`, html);
    await p.setViewportSize({ width: w, height: h });
    await p.goto(new URL(`${OWN}.html`, url).href);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
    await p.screenshot({ path: `${W}/${OWN}.png` });
    mkdirSync(to.slice(0, to.lastIndexOf('/')), { recursive: true });
    jpg(`${W}/${OWN}.png`, to);
    console.log(to.slice(at('..').length));
  };

if (want('cast') || !existsSync(`${W}/cast.png`)) await cast();
if (want('cloth') || !existsSync(`${W}/cloth0.png`)) await cloths();
cpSync(at('../public/fonts'), `${W}/fonts`, { recursive: true });
for (const l of langs) for (const [i, s] of SHOTS.entries()) if (want(i + 1) && !AGAIN) await moment(l, i + 1, s);
const s = await serve(W),
  b = await launch(),
  p = await b.newPage();
for (const l of langs)
  for (const [i, q] of SHOTS.entries())
    if (want(i + 1)) {
      const lines = q.says[l].split('|');
      await put(
        p,
        s.url,
        1080,
        1920,
        page(
          1080,
          1920,
          `<img class="cloth" src="cloth${q.cloth}.png"><div class="shade"></div>
<h1>${lines.map((t) => `<span>${dance(t)}</span>`).join('<br>')}</h1>
<div class="frame"><img src="${l}${i + 1}.png"></div>${q.who.map((w) => who(w, 0)).join('')}`,
          `.cloth { position: absolute; left: -270px; top: 0; width: 1620px; }
.shade { position: absolute; inset: 0; background: linear-gradient(#2a0b2600 0 60%, #2a0b2699); }
h1 { color: ${[5, 7].includes(q.cloth) ? '#fff3cf' : '#ffc247'}; font-size: ${Math.min(118, 1500 / Math.max(...lines.map((t) => t.length)))}px; left: 0; right: 0; top: 0; height: 330px; display: flex; flex-direction: column; justify-content: center; }
h1 br { display: none; }
.frame { position: absolute; left: 88px; top: 326px; width: 904px; padding: 12px; border-radius: 52px; background: linear-gradient(#ffe08c, #ffc247 30%, #e58a1c); box-shadow: 0 0 0 7px #3d0820, 0 22px 0 4px #2a0b2670; }
.frame img { width: 880px; height: 1564px; border-radius: 40px; box-shadow: 0 0 0 5px #3d0820; }`,
        ),
        at(`../store/${LANGS[l]}/images/phoneScreenshots/${i + 1}.jpg`),
      );
    }
// The picture above the page in the shop: everybody before the curtain. (Its middle can be covered by a play button.)
if (want('banner')) {
  if (!existsSync(`${W}/stage.png`)) await stage();
  const Z = 1.4;
  for (const l of langs)
    await put(
      p,
      s.url,
      1024,
      500,
      page(
        1024,
        500,
        `<img class="stage" src="stage.png">${[
          ['tower', 36, 300],
          ['dusk', 196, 300],
          ['abra', 724, 268],
          ['blekk', 268, 244],
          ['gele', 548, 250],
          ['klump', 640, 262],
          ['lodden', 128, 262],
          ['kong', 350, 330],
          ['slenga', 796, 250],
          ['prikk', 14, 190],
        ]
          .map((w) => who(w, -6))
          .join('')}`,
        `.stage { position: absolute; left: ${512 - 512 * Z}px; top: ${-22 * Z}px; width: ${1024 * Z}px; }`,
      ),
      at(`../store/${LANGS[l]}/images/featureGraphic.jpg`),
    );
}
await b.close();
s.close();
