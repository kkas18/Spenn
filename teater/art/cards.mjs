// node art/cards.mjs [hall woods …]: the postcards from the seven places on tour, taken in the game itself, into public/img/sted-*.webp.
// Wants the page built (npm run build).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lab } from '../tools/lab.mjs';

const at = (p) => fileURLToPath(new URL(p, import.meta.url)),
  png = process.argv.includes('--png'),
  only = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  W = 480,
  H = 320;
/** For each place: the evening and the act, who comes down, what is waited for (in the world, `a` is the first of them), what happens
 *  then, how long after that the picture is taken, and what is in the middle of it: beside the first of them, how high up, and how many
 *  units wide it is. */
const CARDS = {
  hall: {
    night: 0,
    who: [{ kind: 'lodden', x: 1.05 }],
    until: '["run","hop","tease","stroll"].includes(a.phase) && a.y < 1.2 && a.z > 0.4',
    then: 'a.x = 1.02; a.z = 1.05; a.vx = 0; w.hatch.open = 1.6; w.ev({ t: "hatch", on: true })',
    after: 0.49,
    see: { x: 0.55, y: 0.95, wide: 4 },
  },
  woods: {
    night: 1,
    act: 2,
    who: [{ kind: 'dusk', x: 0.2 }],
    until: 'a.y < 2.35',
    after: 0,
    see: { dx: 0.35, dy: 0.42, wide: 4.9 },
  },
  ferry: {
    night: 0,
    act: 2,
    who: [{ kind: 'blekk', x: 0.4 }],
    first: 'Object.defineProperty(w, "heel", { get: () => 0.15, set() {}, configurable: true })',
    until: 'a.y < 1.75 && a.phase === "hang"',
    then: 'G.th.ink?.clear?.()',
    after: 0.1,
    see: { dx: -0.75, dy: 0.32, wide: 5 },
  },
  mine: {
    night: 0,
    act: 2,
    who: [
      { kind: 'flaks', x: 0.2 },
      { kind: 'flaks', x: -1.4, row: 1, gap: 0.4 },
    ],
    until: 'w.actTime > 4.4',
    lamp: true,
    after: 0.5,
    see: { dx: -0.75, dy: -0.3, wide: 4.9 },
  },
  sweets: {
    night: 0,
    who: [{ kind: 'gele', x: 0.9 }],
    until: 'a.y < 1.25 && a.phase === "hang"',
    after: 0.05,
    see: { x: 0.25, y: 1.42, wide: 4.5 },
  },
  moon: {
    night: 0,
    who: [{ kind: 'lodden', x: -0.3 }],
    until: 'a.y < 3.5',
    after: 0,
    see: { dx: -0.7, dy: 0.1, wide: 5.4 },
  },
  castle: {
    night: 0,
    act: 3,
    until: 'a.kind === "kong" && a.y < 6.3 && a.x < -0.9',
    after: 0.3,
    see: { dx: 0.75, dy: 0.62, wide: 6.4 },
  },
};
mkdirSync(at('../out'), { recursive: true });
const g = await lab({ w: 412, h: 892, dpr: 3, q: 'high', date: '2026-12-26T18:00:00' });
await g.p.addStyleTag({ content: '#ui,#air{visibility:hidden!important}' });
for (const [place, c] of Object.entries(CARDS)) {
  if (only.length && !only.includes(place)) continue;
  // Chance is the same every time.
  const t = await g.run(
    ([place, c]) => {
      const G = window.game,
        h = 1 / 60,
        go = () => {
          G.pass(h, h);
          window.__tick(h);
        };
      let s = 11;
      Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
      G.tour({ place, night: c.night }, c.act ?? 1, 'vanlig');
      const w = G.probe.wd,
        does = (f) => new Function('w', 'G', 'a', f)(w, G, w.actors[0]);
      while (w.actTime < 0.05) go();
      if (c.who) w.act.cues = c.who.map((q) => ({ gap: 0, n: 1, row: 0, peek: false, ...q }));
      if (c.first) does(c.first);
      let t = 0;
      const lit = () => {
        const a = w.actors[0];
        go();
        if (c.lamp && a) Object.assign(w.beam, { x: a.x, y: a.y });
      };
      for (; t < 40 && !(w.actors[0] && does(`return ${c.until}`)); t += h) lit();
      if (c.then) does(c.then);
      for (let q = 0; q < c.after; q += h) lit();
      return t;
    },
    [place, c],
  );
  const clip = await g.run((v) => {
    const G = window.game,
      a = G.probe.wd.actors[0],
      cam = G.th.eye.cam,
      x = v.x ?? a.x + v.dx,
      y = v.y ?? a.y + v.dy,
      on = (x) => cam.position.clone().set(x, y, a.z).project(cam);
    G.show();
    const p = on(x),
      w = ((on(x + v.wide / 2).x - on(x - v.wide / 2).x) / 2) * innerWidth,
      h = w / 1.5,
      keep = (n, max) => Math.max(0, Math.min(max, n));
    return {
      x: keep(((p.x + 1) / 2) * innerWidth - w / 2, innerWidth - w),
      y: keep(((1 - p.y) / 2) * innerHeight - h / 2, innerHeight - h),
      width: w,
      height: h,
    };
  }, c.see);
  const shot = await g.p.screenshot({ clip }),
    out = await g.p.evaluate(
      async ([b, W, H, type]) => {
        const i = new Image();
        i.src = `data:image/png;base64,${b}`;
        await i.decode();
        const c = Object.assign(document.createElement('canvas'), { width: W, height: H }),
          x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(i, 0, 0, W, H);
        return c.toDataURL(type, 0.84).split(',')[1];
      },
      [shot.toString('base64'), W, H, png ? 'image/png' : 'image/webp'],
    ),
    d = Buffer.from(out, 'base64'),
    to = at(png ? `../out/sted-${place}.png` : `../public/img/sted-${place}.webp`);
  writeFileSync(to, d);
  console.log(to, `${(d.length / 1024).toFixed(0)} kB, after ${t.toFixed(1)} s`);
}
await g.close();
process.exit(0);
