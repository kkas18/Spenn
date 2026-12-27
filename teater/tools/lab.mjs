// The game in a browser without a clock: time passes when asked to. Used for
// pictures, films and the tests in test/web.mjs.
import { createRequire } from 'node:module';
import { launch, serve } from './shot.mjs';
void createRequire;
export async function lab({
  w = 412,
  h = 892,
  q = 'high',
  dpr = 1,
  query = '',
  save = null,
  lang = 'nb-NO',
  touch = false,
  date = null,
  /** Flags for the browser, and what is to be there before the page is (a function, and what it gets). */ args = [],
  init = null,
} = {}) {
  const s = await serve(),
    b = await launch(args),
    c = await b.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: dpr,
      locale: lang,
      hasTouch: touch,
    }),
    p = await c.newPage(),
    errors = [];
  p.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type()) || /GPU stall|useProgram|AudioContext|swiftshader/i.test(m.text()))
      return;
    const t = m.text(),
      e = t.match(/ERROR: .*/g),
      at = t.match(/^> .*$/m);
    const line = e ? [...e.slice(0, 3), at?.[0]].join('\n') : t.slice(0, 500);
    if (!errors.includes(line)) {
      errors.push(line);
      console.log(m.type(), line);
    }
  });
  p.on('pageerror', (e) => {
    const line = `PAGEERROR ${e.message}\n${(e.stack ?? '').split('\n').slice(1, 5).join('\n')}`;
    if (!errors.includes(line)) {
      errors.push(line);
      console.log(line);
    }
  });
  // SLOW=6: as if the machine were six times slower.
  if (process.env.SLOW)
    await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
  // The day it is, when that matters. Before our own clock, which lies outside this one.
  if (date) await p.clock.setFixedTime(new Date(date));
  // Words fly by the page's own clock; here they follow the game's.
  await p.addInitScript(() => {
    const real = window.setTimeout.bind(window),
      due = [];
    let now = 0;
    window.setTimeout = (f, ms = 0, ...a) => {
      if (!window.__lab) return real(f, ms, ...a);
      due.push({ at: now + ms, f: () => f(...a) });
      return 1e6 + due.length;
    };
    // Shaders made after the doors have opened: each is felt as a jerk.
    window.__linked = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (p) {
      if (window.ready) window.__linked++;
      return link.call(this, p);
    };
    window.__tick = (dt) => {
      now += dt * 1000;
      for (const a of document.getAnimations()) {
        if (a.__at === undefined) {
          a.pause();
          a.__at = 0;
        } else a.__at += dt * 1000;
        a.currentTime = a.__at;
      }
      const go = due.filter((d) => d.at <= now);
      for (const d of go) {
        due.splice(due.indexOf(d), 1);
        d.f();
      }
    };
  });
  if (save) await p.addInitScript((v) => localStorage.setItem('spenn.teater.v1', JSON.stringify(v)), save);
  if (init) await p.addInitScript(...[init].flat());
  await p.goto(`${s.url}?still&q=${q}${query}`);
  await p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  await p.evaluate(() => {
    window.__lab = true;
  });
  await p.addStyleTag({ content: '#boot{display:none!important}' });
  return {
    p,
    errors,
    w,
    h,
    pass: (t, hz = 60) =>
      p.evaluate(
        ([t, hz]) => {
          for (let k = Math.round(t * hz); k > 0; k--) {
            window.game.pass(1 / hz, 1 / hz);
            window.__tick(1 / hz);
          }
        },
        [t, hz],
      ),
    run: (f, a) => p.evaluate(f, a),
    // Somebody who plays: aims at who is nearest the buns, a little off now and then.
    play: (t, o = {}) =>
      p.evaluate(
        ([t, o]) => {
          const G = window.game,
            B = (window.__bot ??= { t: 0, on: 0, x: 0, y: 0, n: 0 }),
            h = 1 / 60;
          for (let k = Math.round(t / h); k > 0; k--) {
            const w = G.probe.wd;
            B.t -= h;
            if (w.state === 'play' && !w.lobby) {
              const l = w.actors.filter((a) => !a.ko && a.y < 8.6 && w.solid(a));
              const pri = (a) =>
                (a.bun ? 30 : 0) +
                (['run', 'grab', 'hop', 'eat', 'dive'].includes(a.phase) ? 20 : 0) +
                (9 - a.y) +
                (a.pan || a.umbrella ? -3 : 0);
              l.sort((a, b) => pri(b) - pri(a));
              if (!B.on && B.t <= 0 && w.reload <= 0.05 && l[0]) {
                B.on = 1;
                B.t = o.think ?? 0.28;
                B.id = l[0].id;
                B.e = [Math.sin(++B.n * 7.7) * (o.miss ?? 0.25), Math.cos(B.n * 5.1) * (o.miss ?? 0.25)];
              }
              if (B.on) {
                const a = w.find(B.id) ?? l[0];
                if (a) {
                  const e = w.eye,
                    s = e.z / (e.z - a.z);
                  B.x = e.x + (a.x + a.vx * 0.4 - e.x) * s + B.e[0];
                  B.y = Math.max(0.6, e.y + (a.y + (a.phase === 'fall' ? -2 : 0) - e.y) * s + B.e[1]);
                }
                w.aim = { on: true, x: B.x, y: B.y };
                G.aim = { on: true, pull: Math.min(1, 0.9 - B.t), x: B.x, y: B.y };
                if (B.t <= 0) {
                  w.release();
                  B.on = 0;
                  B.t = o.rest ?? 0.35;
                  G.aim.on = false;
                  G.aim.pull = 0;
                  w.aim.on = false;
                }
              }
            } else if (B.on) {
              B.on = 0;
              G.aim.on = false;
              G.aim.pull = 0;
              w.aim.on = false;
            }
            G.pass(h, h);
            window.__tick(h);
          }
        },
        [t, o],
      ),
    shot: async (out) => {
      await p.evaluate(() => window.game.show());
      await p.screenshot({ path: out });
      console.log('shot', out);
    },
    close: async () => {
      await b.close();
      s.close();
    },
  };
}
