// node test/web.mjs <run|lett|goals|dare|bosses|front|screens|colours|tour|voice|house> : the real page in a real browser,
// with a finger on the glass. Needs a built dist/ (npm run build). The eleven parts
// have nothing to do with each other and can go at the same time.
import { lab } from '../tools/lab.mjs';
import { launch, serve } from '../tools/shot.mjs';
const part = process.argv[2] ?? 'run',
  t0 = Date.now();
let bad = 0,
  n = 0;
const is = (ok, what, more = '') => {
  n++;
  if (!ok) bad++;
  console.log(
    `${ok ? 'ok   ' : 'FAIL '} ${what}${ok ? '' : ` ${typeof more === 'string' ? more : JSON.stringify(more)}`}`,
  );
};
const set = { lang: 'no', volume: 0.5, music: false, pull: 1, big: false, calm: false, buzz: true, gfx: 'auto' };
/** Until what was thrown has landed, and the sling is loaded again whether it hit or not. */
const land = async (g) => {
  await g.pass(0.7);
  await g.run(() => void (window.game.probe.wd.reload = 0));
};
const see = (g) =>
  g.run(() => {
    const p = window.game.probe,
      w = p.wd;
    return {
      state: p.state,
      act: w.act.n,
      plate: w.plate,
      score: w.score,
      shots: w.shotsFired,
      actors: w.actors.length,
      paused: p.paused,
      perks: Object.values(w.perks).reduce((s, x) => s + x, 0),
      saved: JSON.parse(localStorage.getItem('spenn.teater.v1')),
    };
  });
/** What is written there. (Without the soft hyphens: they are only seen where a name is broken.) */
const words = (g, q) =>
  g.p.$$eval(q, (l) => l.filter((e) => e.getClientRects().length).map((e) => e.textContent.replaceAll('\u00ad', '')));
/** Shaders made since the doors opened. */
const linked = (g) => g.run(() => window.__linked);
const calm = async (g) => {
  is(!g.errors.filter((e) => !/KHR_parallel/.test(e)).length, 'no errors on the way', g.errors);
  is((await linked(g)) === 0, 'and no shader is made while one plays', await linked(g));
};
const until = async (g, state, most, how = (s) => g.pass(s)) => {
  for (let t = 0; t < most; t += 0.5) {
    if ((await see(g)).state === state) return true;
    await how(0.5);
  }
  return (await see(g)).state === state;
};
const pull = async (g, x0, y0, x1, y1) => {
  const m = g.p.mouse;
  await m.move(x0, y0);
  await m.down();
  for (let i = 1; i <= 4; i++) {
    await m.move(x0 + ((x1 - x0) * i) / 4, y0 + ((y1 - y0) * i) / 4);
    await g.pass(0.05);
  }
  await m.up();
};
const tap = async (g, x, y) => {
  await g.p.mouse.move(x, y);
  await g.p.mouse.down();
  await g.p.mouse.up();
};

// Two quick ones, as one thing: a slow machine must not come between them.
const twice = (g, x, y) =>
  g.run(
    ([x, y]) => {
      const c = document.getElementById('stage');
      for (const d of [0, 2])
        for (const t of ['pointerdown', 'pointerup'])
          c.dispatchEvent(
            new PointerEvent(t, {
              pointerId: 1,
              pointerType: 'mouse',
              isPrimary: true,
              button: 0,
              buttons: t === 'pointerdown' ? 1 : 0,
              clientX: x + d,
              clientY: y + d,
              bubbles: true,
              cancelable: true,
            }),
          );
    },
    [x, y],
  );

/** Two kinds of food are stirred together: what comes out of it is a surprise, and goes into the book. */
async function kitchen() {
  const g = await lab({ q: 'low' }),
    D = () =>
      g.run(() => {
        const p = window.game.probe,
          w = p.wd,
          s = JSON.parse(localStorage.getItem('spenn.teater.v1'));
        return {
          ...{ state: p.state, signs: p.signs, next: w.next, dishes: [...w.dishes], act: w.act.n },
          ...{ book: s?.dishes, news: s?.news, run: s?.runs.vanlig },
        };
      }),
    /** The act is over, and pizza is what the cook thinks of (or whatever there is). */
    end = (n, perks, dishes = []) =>
      g.run(
        ([n, perks, dishes]) => {
          window.game.jump(n, perks, 'vanlig', 11);
          const w = window.game.probe.wd;
          w.dishes = dishes;
          w.recipe = () => (dishes.length ? null : 'pizza');
          w.upgrades = () => ['chili', 'ice', 'quick'];
          w.actors = [];
          w.act.cues = [];
        },
        [n, perks, dishes],
      ),
    hit = async (i) => {
      const q = (await D()).signs[i];
      await pull(g, q.x, q.y, q.x + 10, q.y + 10);
    },
    /** What stands on the lowest sign for as long as anything does, and what lies in the sling meanwhile. */
    watch = async (i) => {
      const l = [];
      for (let t = 0; t < 7; t += 0.1) {
        const d = await D();
        if (d.state !== 'choose' && d.state !== 'opening') break;
        const at = `${d.signs[i]?.says[0]}|${d.next}`;
        if (l.at(-1)?.at !== at) l.push({ at, t, says: d.signs[i]?.says });
        await g.pass(0.1);
      }
      return l;
    };
  await end(2, { pie: 1, chili: 1 });
  is(await until(g, 'choose', 9), 'there are signs after act 2', await D());
  await g.pass(1.4);
  let s = await D();
  is(
    s.signs[2].says.join('|') === 'Kremkake og chili|Ny!|Rør dem sammen til én ny rett, og se hva det blir',
    'the cook has an idea, and does not say what it will be',
    s.signs[2].says,
  );
  await hit(2);
  let l = await watch(2);
  const turned = l.find((q) => q.at === 'Pizza|pizza');
  is(
    l[0].at === 'Kremkake og chili|tomat' && turned?.t > 0.8 && turned.t < 2 && l.length <= 4,
    'it is stirred before the sign turns round, and not until then is it in the sling',
    l,
  );
  is(turned?.says[1] === 'Kokebok 1/10', 'it says how far one has come in the book', turned);
  s = await D();
  is(
    s.state === 'act' && s.act === 3 && s.next === 'pizza' && s.dishes.join() === 'pizza',
    'and it lies ready when the curtain goes up',
    s,
  );
  is(
    s.book.pizza === 1 && s.news.includes('d:pizza') && s.run.act === 3 && s.run.dishes.join() === 'pizza',
    'it is in the book, and in the run that waits',
    [s.book, s.news, s.run],
  );
  // The next time everybody knows what it is.
  await end(2, { pie: 1, chili: 1 });
  await until(g, 'choose', 9);
  await g.pass(1.4);
  s = await D();
  is(s.signs[2].says[0] === 'Pizza' && !s.signs[2].says[1], 'what one knows is called by its name', s.signs[2].says);
  await hit(2);
  l = await watch(2);
  s = await D();
  is(
    l.every((q) => q.at.startsWith('Pizza') || q.at.startsWith('undefined')) &&
      s.book.pizza === 2 &&
      s.next === 'pizza',
    'and is there at once',
    [l, s.book],
  );
  // More chilli, for somebody who has put it in the pizza.
  await end(3, { pie: 1, chili: 1 }, ['pizza']);
  await until(g, 'choose', 9);
  await g.pass(1.4);
  s = await D();
  is(
    s.signs[0].says.join('|') === 'Chili|★★|Pizza: rakettene flyr lenger',
    'more of what is in a dish says what that does for the dish',
    s.signs[0].says,
  );
  await calm(g);
  await g.close();
}
if (part === 'colours') await import('./colours.mjs');
if (part === 'voice') await (await import('./voice.mjs')).voice({ is, calm, set, words });
if (part === 'run') {
  const g = await lab({ q: 'low' }),
    clear = () => g.run(() => +getComputedStyle(document.querySelector('.menu .prompt')).opacity);
  await g.pass(0.5);
  const soon = await clear();
  await g.pass(1.5);
  let s = await see(g);
  is(s.state === 'menu', 'starts in the menu', s);
  is(soon < 0.1 && (await clear()) > 0.95, 'the words wait until the title hangs still', [soon, await clear()]);
  is((await words(g, '.menu .prompt'))[0] === 'Dra og slipp for å starte', 'says what to do');
  is(
    (await words(g, '.menu .go .ticket')).join() === 'Dagens utfordring,Turné',
    'nothing to go on with the first time',
    await words(g, '.menu .go .ticket'),
  );
  const calm = () =>
    g.run(() => [document.querySelector('.still')?.getAttribute('aria-checked'), window.game.th.soft].join());
  is((await calm()) === 'false,false', 'a camera that keeps still is offered', await calm());
  await g.p.click('.menu .still');
  is((await calm()) === 'true,true' && (await see(g)).saved.set.calm, 'at a press it does', await calm());
  await g.p.click('.menu .still');
  is((await calm()) === 'false,false', 'at another it does not', await calm());
  await pull(g, 206, 600, 206, 720);
  await g.pass(0.6);
  is(await until(g, 'act', 6), 'the first throw lifts the curtain');
  is((await see(g)).act === 1, 'act 1');
  await g.pass(0.6);
  const b4 = (await see(g)).shots;
  await pull(g, 206, 560, 190, 740);
  await g.pass(0.5);
  is((await see(g)).shots === b4 + 1, 'pull and let go: one shot', await see(g));
  await tap(g, 100, 500);
  await g.pass(0.5);
  is((await see(g)).shots === b4 + 1, 'a single tap neither shoots nor pauses');
  is((await words(g, '.hint'))[0] === 'Dra ned og slipp', 'but it brings a hint', await words(g, '.hint'));
  // A finger or a mouse button can be let go without anybody telling the page.
  const hand = (l) =>
      g.run((l) => {
        for (const [t, id, kind, y, held] of l)
          document.getElementById('stage').dispatchEvent(
            new PointerEvent(t, {
              pointerId: id,
              pointerType: kind,
              isPrimary: true,
              button: 0,
              buttons: held,
              clientX: 200,
              clientY: y,
              bubbles: true,
              cancelable: true,
            }),
          );
      }, l),
    n1 = (await see(g)).shots;
  await hand([
    ['pointerdown', 5, 'touch', 560, 1],
    ['pointerdown', 6, 'touch', 560, 1],
    ['pointermove', 6, 'touch', 640, 1],
    ['pointermove', 6, 'touch', 730, 1],
    ['pointerup', 6, 'touch', 730, 0],
  ]);
  await land(g);
  is(
    (await see(g)).shots === n1 + 1 && !(await see(g)).paused,
    'a finger nobody saw leave is not in the way of the next',
    await see(g),
  );
  await hand([
    ['pointerdown', 1, 'mouse', 560, 1],
    ['pointermove', 1, 'mouse', 730, 1],
    ['pointermove', 1, 'mouse', 735, 0],
  ]);
  await land(g);
  is((await see(g)).shots === n1 + 2, 'a mouse button let go outside the page throws all the same', await see(g));
  await hand([
    ['pointerdown', 7, 'touch', 560, 1],
    ['pointerup', 7, 'touch', 730, 0],
  ]);
  const quick = await g.run(() => {
    const s = window.game.probe.wd.shots.at(-1);
    return s && { vy: s.vy, y: window.game.probe.wd.aim.y };
  });
  await land(g);
  is(
    (await see(g)).shots === n1 + 3 && quick?.y > 5,
    'a pull the phone only saw the ends of goes where it should',
    quick,
  );
  // More than one finger. The first one aims, whatever the rest of the hand does.
  const touch = (l) =>
      g.run((l) => {
        for (const [t, id, x, y, first] of l)
          document.getElementById('stage').dispatchEvent(
            new PointerEvent(`pointer${t}`, {
              pointerId: id,
              pointerType: 'touch',
              isPrimary: !!first,
              button: 0,
              buttons: t === 'up' ? 0 : 1,
              clientX: x,
              clientY: y,
              bubbles: true,
              cancelable: true,
            }),
          );
      }, l),
    n2 = (await see(g)).shots,
    aims = () => g.run(() => window.game.probe.wd.aim.on);
  await touch([
    ['down', 11, 200, 560, 1],
    ['move', 11, 200, 640, 1],
    ['down', 12, 380, 800],
    ['up', 12, 380, 800],
    ['down', 13, 30, 820],
    ['move', 13, 60, 860],
  ]);
  is(await aims(), 'another finger, or the edge of a hand, does not take the aim away');
  await touch([['up', 11, 200, 730, 1]]);
  await land(g);
  is((await see(g)).shots === n2 + 1 && !(await see(g)).paused, 'and the first one throws', await see(g));
  await touch([['up', 13, 60, 860]]);
  await touch([['down', 14, 390, 840, 1]]);
  await g.p.waitForTimeout(220);
  await touch([
    ['down', 15, 200, 560],
    ['move', 15, 200, 640],
    ['up', 15, 200, 730],
  ]);
  await land(g);
  is((await see(g)).shots === n2 + 2 && !(await see(g)).paused, 'a hand that rests on the glass is not in the way', [
    n2,
    await see(g),
  ]);
  await touch([['up', 14, 390, 840]]);
  await touch([
    ['down', 16, 150, 600, 1],
    ['down', 17, 260, 600],
    ['up', 16, 150, 600, 1],
    ['up', 17, 260, 600],
  ]);
  await g.pass(0.1);
  is((await see(g)).paused && (await see(g)).shots === n2 + 2, 'a tap with two fingers pauses', await see(g));
  await g.run(() => window.spennBack());
  await touch([
    ['down', 18, 150, 600, 1],
    ['down', 19, 260, 600],
    ['move', 19, 260, 700],
    ['up', 19, 260, 760],
    ['up', 18, 150, 600, 1],
  ]);
  await land(g);
  is(
    (await see(g)).shots === n2 + 3 && !(await see(g)).paused,
    'two that come down together, and one of them pulls: that is a throw',
    await see(g),
  );
  // Children often pull upwards, towards the monster. (What is said about the buns may not come in between.)
  await g.run(() => void window.game.saved.seen.push('bun'));
  await g.pass(3.4);
  await pull(g, 206, 700, 230, 420);
  await g.pass(0.4);
  is(
    (await see(g)).shots === n2 + 3 && (await words(g, '.hint'))[0] === 'Dra ned og slipp',
    'a pull upwards throws nothing, but says how',
    [await see(g), await words(g, '.hint')],
  );
  // Chrome before 2024 draws a text stroke on top of the letters. Many phones still have that.
  const ink = await g.run(() => {
    const all = [...document.querySelectorAll('#ui *, #air *')].map((e) => [e.className, getComputedStyle(e)]);
    return {
      stroked: all.filter(([, c]) => parseFloat(c.webkitTextStrokeWidth) > 0).map(([n]) => n),
      edge: getComputedStyle(document.querySelector('.hint')).textShadow.split('rgb').length - 1,
    };
  });
  is(!ink.stroked.length && ink.edge >= 12, 'the edge of the letters lies behind them, also in older browsers', ink);
  const lean = async (to) => {
    const m = g.p.mouse;
    await m.move(206, 560);
    await m.down();
    for (let i = 1; i <= 4; i++) {
      await m.move(206 + (to * i) / 4, 560 + i * 40);
      await g.pass(0.05);
    }
    await g.pass(0.8);
    const x = await g.run(() => window.game.probe.wd.eye.x);
    await m.up();
    await g.pass(0.8);
    return x;
  };
  const left = await lean(110),
    right = await lean(-110);
  is(left < -0.7 && right > 0.7, 'the painted layers slide with the aim, to both sides', [left, right]);
  is(await until(g, 'choose', 75, (t) => g.play(t)), 'act 1 can be played to its end', await see(g));
  // Three signs come down on their ropes. Two in the same place would mix their words.
  let gap = 9;
  for (let i = 0; i < 80; i++) {
    await g.pass(1 / 50, 50);
    gap = Math.min(
      gap,
      await g.run(() => {
        const s = window.game.probe.signs;
        return Math.min(...s.slice(1).map((q, i) => s[i].at - q.at - q.tall));
      }),
    );
  }
  is(gap > 0.02, 'the signs never pass through each other on the way down', gap);
  s = await see(g);
  is(s.saved.runs.vanlig?.act === 2, 'the run is saved at act 2', s.saved.runs);
  const sign = await g.run(() => window.game.probe.signs[2]);
  await pull(g, sign.x, sign.y, sign.x + 16, sign.y + 14);
  is(await until(g, 'act', 8), 'choosing a sign starts the next act, also with a finger that slips');
  s = await see(g);
  is(s.act === 2 && s.perks === 1, 'act 2 with one thing more', s);
  await twice(g, 200, 500);
  await g.pass(0.1);
  is((await see(g)).paused && (await words(g, '.page h2'))[0] === 'Pause', 'two taps pause');
  const was = await see(g);
  await g.pass(1);
  const now = await see(g);
  is(was.score === now.score && now.paused, 'nothing moves in the pause');
  await g.p.click('.page .ticket:nth-child(2)');
  is((await words(g, '.page h2'))[0] === 'Innstillinger', 'settings from the pause');
  await g.p.click('.row:nth-of-type(1) .seg button:nth-child(2)');
  is((await words(g, '.page h2'))[0] === 'Settings', 'the language changes at once');
  is(await g.run(() => window.spennBack()), 'back once');
  is((await words(g, '.page h2'))[0] === 'Paused', 'is the pause page, in English', await words(g, '.page h2'));
  is(await g.run(() => window.spennBack()), 'back twice');
  is(!(await see(g)).paused, 'plays on');
  is(await g.run(() => window.spennBack()), 'back again');
  is((await see(g)).paused, 'pauses');
  await g.p.click('.page .pair .ticket:nth-child(2)');
  await g.pass(1.2);
  is((await see(g)).state === 'menu', 'to the menu');
  is(
    (await words(g, '.menu .go .main'))[0] === 'Continue from act 2',
    'which offers to go on',
    await words(g, '.menu .go .ticket'),
  );
  is(!(await g.run(() => window.spennBack())), 'back in the menu lets the app close');
  await g.p.reload();
  await g.p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  await g.p.addStyleTag({ content: '#boot{display:none!important}' });
  await g.run(() => {
    window.__lab = true;
  });
  await g.pass(1.2);
  is((await words(g, '.menu .go .main'))[0] === 'Continue from act 2', 'also after the page was closed');
  is(!(await words(g, '.menu .still')).length, 'the switch for the camera was for the first time only');
  is((await words(g, '.menu .prompt p'))[0] === 'Pull and let go to continue', 'a pull does the same');
  await pull(g, 206, 600, 206, 720);
  is(await until(g, 'act', 7), 'and goes on');
  s = await see(g);
  is(s.act === 2 && s.perks === 1, 'where it stopped', s);
  // Nothing throws it away without a question.
  await g.run(() => window.spennBack());
  await g.p.click('.page .pair .ticket:nth-child(1)');
  is(
    (await words(g, '.page h2, .page .lead')).join() === 'Start over?,Your run in act 2 will be lost.' &&
      (await see(g)).saved.runs.vanlig.act === 2,
    'over again from the pause: one is asked first',
    await words(g, '.page *'),
  );
  await g.p.click('.page .main');
  is((await words(g, '.page h2'))[0] === 'Paused', 'no: back to the pause', await words(g, '.page h2'));
  await g.p.click('.page .pair .ticket:nth-child(2)');
  await g.pass(1.2);
  await g.p.click('.menu .go .ticket:has-text("New run")');
  is((await words(g, '.page h2'))[0] === 'Start over?', 'and from the menu', await words(g, '.page *'));
  await g.run(() => window.spennBack());
  is(
    (await see(g)).state === 'menu' && !(await words(g, '.page')).length && (await see(g)).saved.runs.vanlig.act === 2,
    'where one may think again',
  );
  // The other way of playing has a run of its own.
  await g.p.click('.modes button:nth-child(1)');
  is(!(await words(g, '.menu .go .main')).length, 'in Easy no run waits', await words(g, '.menu .go *'));
  await g.p.click('.modes button:nth-child(2)');
  is((await words(g, '.menu .go .main'))[0] === 'Continue from act 2', 'in Normal it still does');
  await g.p.click('.menu .go .main');
  is(await until(g, 'act', 7), 'the ticket goes on with it too');
  is((await see(g)).act === 2, 'from the same act', await see(g));
  await g.run(() => {
    const w = window.game.probe.wd;
    w.plate = 1;
    w.score = 999;
  });
  is(await until(g, 'over', 80, (t) => g.pass(t)), 'without anybody at the slingshot it ends', await see(g));
  await g.pass(0.5);
  is((await words(g, '.page h2'))[0] === 'The buns are gone!', 'the result');
  s = await see(g);
  is(s.saved.runs.vanlig === null && s.saved.best.vanlig.score >= 999, 'the best is kept, the run is gone', s.saved);
  await g.p.click('.page .ticket.main');
  is(await until(g, 'act', 6), 'play again');
  s = await see(g);
  is(s.act === 1 && s.score === 0 && s.plate === 3, 'from the beginning', s);
  await twice(g, 200, 500);
  await g.pass(0.1);
  await g.p.click('.page .pair .ticket:nth-child(1)');
  is(await until(g, 'act', 6), 'start over from the pause: in the first act there is nothing to ask about');
  is(!(await see(g)).paused, 'and it runs');
  await calm(g);
  await g.close();
}
/** The three ways of playing: the hard one is shut until the King has been beaten, and whom another might suit is told so once. */
async function ways() {
  const g = await lab({ q: 'low', lang: 'en', save: { v: 1, set: { ...set, lang: 'en' }, seen: ['vanlig', 'bun'] } }),
    hard = '.modes button:nth-child(3)',
    small = async () => (await words(g, '.menu .prompt small'))[0];
  await g.pass(1.2);
  is(
    (await words(g, '.modes button')).join() === 'Easy,Normal,Tough',
    'three ways to play',
    await words(g, '.modes *'),
  );
  is((await g.p.getAttribute(hard, 'aria-disabled')) === 'true' && !(await small()), 'the last one is shut');
  await g.p.click(hard, { force: true });
  is((await small()) === 'Beat King Burp in Normal to open Tough', 'and says what opens it', await small());
  is(await g.run(() => window.game.saved.mode === 'vanlig'), 'it cannot be chosen yet');
  const king = async (mode) => {
    await g.run((m) => window.game.jump(5, {}, m, 7), mode);
    await g.pass(3);
    await g.run(() => {
      const w = window.game.probe.wd;
      w.act.cues = [];
      w.actors = [];
    });
    is(await until(g, 'choose', 14), 'the King is off', await see(g));
    return (await see(g)).saved;
  };
  is(!(await king('lett')).seen.includes('vrien'), 'in Easy that opens nothing');
  await g.run(() => {
    window.toasts = [];
    const tell = window.game.ui.tell;
    window.game.ui.tell = function (...a) {
      window.toasts.push(a[1] + ': ' + a[2]);
      return tell.apply(this, a);
    };
  });
  let s = await king('vanlig');
  is(s.seen.includes('vrien') && s.news.includes('vrien'), 'in Normal it opens the hard way', s.news);
  is(
    (await g.run(() => window.toasts)).includes('A new way to play: Tough'),
    'and that is said',
    await g.run(() => window.toasts),
  );
  await king('vanlig');
  is((await g.run(() => window.toasts)).filter((q) => /Tough/.test(q)).length === 1, 'once');
  await g.run(() => window.game.toMenu());
  await g.pass(1);
  is(!(await g.p.getAttribute(hard, 'aria-disabled')) && !!(await g.p.$(hard + ' .dot')), 'it is open, and new');
  is(!(await g.p.$('.nook.right .dot')) || (await words(g, '.nook.right .dot'))[0] !== '0', 'and no medal');
  await g.p.click(hard);
  is(
    (await small()) === 'Everything is faster, and your aim gets less help' && !(await g.p.$('.modes .dot')),
    'chosen: it says what it is, and is new no more',
    await small(),
  );
  await g.p.click('.nook.left');
  is((await words(g, '.page .eyebrow'))[0] === 'Tough', 'with missions of its own', await words(g, '.page *'));
  await g.run(() => window.spennBack());
  await pull(g, 206, 600, 206, 720);
  is(await until(g, 'act', 7), 'it starts as the others do');
  is(await g.run(() => window.game.probe.wd.mode === 'vrien'), 'in the hard way');
  /** A run that is over in act `act`. */
  const run = async (mode, act) => {
    await g.run(([m, n]) => window.game.jump(n, {}, m, 7), [mode, act]);
    await g.pass(1);
    await g.run(() => {
      const w = window.game.probe.wd;
      Object.assign(w, { kos: 4, plate: 0, state: 'over' });
      w.events.push({ t: 'over' });
    });
    await g.pass(5.5);
    return (await words(g, '.tip'))[0] ?? null;
  };
  await g.run(() => {
    Object.assign(window.game.saved, {
      brief: 0,
      best: { vanlig: { score: 1, act: 2 }, lett: { score: 0, act: 0 }, vrien: { score: 0, act: 0 } },
    });
  });
  is([await run('vanlig', 2), await run('vanlig', 3)].join() === ',', 'two short runs: nothing is said');
  const tip = await run('vanlig', 1);
  is(tip === 'Was that a bit fast?Try Easy', 'three in a row: there is a calmer way', tip);
  await g.p.click('.tip .try');
  is(await until(g, 'act', 7), 'one tap, and it begins');
  is(await g.run(() => window.game.probe.wd.mode === 'lett' && window.game.saved.mode === 'lett'), 'the calmer one');
  is([await run('vanlig', 1), await run('vanlig', 1), await run('vanlig', 1)].join() === ',,', 'and that is said once');
  is((await run('vanlig', 11)) === 'Want more of a fight?Try Tough', 'far in Normal: there is a harder way');
  await g.run(() => {
    window.game.saved.best.vanlig = { score: 0, act: 0 };
  });
  is((await run('lett', 11)) === 'You have got this! Want to aim yourself?Try Normal', 'far in Easy: there is aiming');
  is((await run('vrien', 11)) === null, 'and from the hard way there is nowhere to go');
  await calm(g);
  await g.close();
}
if (part === 'lett') {
  const g = await lab({ q: 'low', touch: true, save: { v: 1, set, mode: 'lett' } });
  await g.pass(1.5);
  is((await words(g, '.menu .prompt p'))[0] === 'Trykk for å starte', 'Lett is remembered');
  await tap(g, 206, 400);
  is(await until(g, 'act', 7), 'a tap starts it', await see(g));
  await g.pass(3);
  let s = await see(g);
  is(s.plate === 5, 'five buns', s);
  const spot = () =>
      g
        .run(() => {
          const G = window.game,
            a = G.probe.wd.actors.find((q) => !q.ko && q.phase === 'hang' && q.y < 8.6);
          return a
            ? G.th.onScreen({
                x: a.x,
                y: a.y,
                z: a.z,
                clone() {
                  return this;
                },
                isVector3: true,
              })
            : null;
        })
        .catch(() => null),
    at = await spot(),
    before = s.shots;
  await tap(g, at?.[0] ?? 206, at?.[1] ?? 300);
  await g.pass(0.6);
  s = await see(g);
  is(s.shots === before + 1, 'a tap throws', s);
  is(s.score > 0, 'and hits what was tapped', s);
  const wait = async () => {
    let a = null;
    for (let i = 0; i < 60 && !a; i++) {
      await g.pass(0.2);
      a = await spot();
    }
    return a;
  };
  let there = await wait(),
    was = await see(g);
  await pull(g, 206, 780, there?.[0] ?? 206, there?.[1] ?? 300);
  await g.pass(0.6);
  s = await see(g);
  is(s.shots === was.shots + 1 && s.score > was.score, 'a finger drawn up to a monster throws there', [there, was, s]);
  // Small fingers slip while they tap.
  there = await wait();
  was = await see(g);
  await pull(g, there?.[0] ?? 206, there?.[1] ?? 300, (there?.[0] ?? 206) + 20, (there?.[1] ?? 300) + 18);
  await g.pass(0.6);
  s = await see(g);
  is(s.shots === was.shots + 1 && s.score > was.score, 'a tap that slips a little still hits who was tapped', [
    there,
    was,
    s,
  ]);
  await tap(g, 206, 300);
  await g.pass(0.5);
  await tap(g, 206, 300);
  await g.pass(0.1);
  is(!(await see(g)).paused, 'quick taps do not pause here');
  is(await until(g, 'choose', 90, (t) => g.play(t)), 'act 1 to its end');
  await g.pass(1.6);
  is((await words(g, '.hint'))[0] === 'Trykk på skiltet du vil ha', 'asks for a tap', await words(g, '.hint'));
  // Every special event there is, one after the other: nothing may break.
  for (const n of [4, 5, 8, 10]) {
    await g.run(
      (n) =>
        window.game.jump(
          n,
          { cherry: 1, pie: 2, ice: 1, melon: 1, chili: 1, bounce: 1, twice: 1, nose: 1 },
          'vanlig',
          n * 3,
        ),
      n,
    );
    await g.play(11, { think: 0.12, rest: 0.1 });
    await g.run(() => window.game.show());
  }
  await g.run(() => {
    const w = window.game.probe.wd;
    w.applause = 1;
  });
  await g.play(6, { think: 0.05, rest: 0.05 });
  s = await see(g);
  is(s.score > 0, 'four busy acts', s);
  // In the wildest rush the words in the air stay on the screen, and off each other.
  await g.run(() => window.game.jump(8, { chili: 1, pie: 1, cherry: 1 }, 'vanlig', 9));
  await g.play(4.4);
  await g.run(() => {
    window.game.probe.wd.applause = 0.97;
  });
  const rush = { words: 0, off: 0, heaped: 0, title: 0, under: 0 };
  for (let i = 0; i < 60; i++) {
    await g.play(0.1, { miss: 0.05, think: 0.14, rest: 0.1 });
    const [l, title] = await g.run(() => {
      const at = (e) => {
          const b = e.getBoundingClientRect();
          return [b.left, b.right, b.top, b.bottom];
        },
        t = document.querySelector('.card.show');
      return [
        [...document.querySelectorAll('.pop')]
          .filter((e) => +getComputedStyle(e).opacity > 0.6)
          .map((e) => at(e.querySelector('span') ?? e)),
        t && at(t),
      ];
    });
    if (title) rush.title++;
    const area = (b) => Math.max(0, b[1] - b[0]) * Math.max(0, b[3] - b[2]);
    l.forEach((a, x) => {
      rush.words++;
      if (a[0] < 1 || a[1] > g.w - 1) rush.off++;
      if (
        title &&
        area([Math.max(a[0], title[0]), Math.min(a[1], title[1]), Math.max(a[2], title[2]), Math.min(a[3], title[3])]) >
          0.1 * area(a)
      )
        rush.under++;
      for (const b of l.slice(x + 1))
        if (
          area([Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3])]) >
          0.3 * Math.min(area(a), area(b))
        )
          rush.heaped++;
    });
  }
  is(
    rush.words > 60 && !rush.off && rush.heaped < rush.words * 0.04,
    'in a rush the words stay on the screen and off each other',
    rush,
  );
  is(rush.title > 5 && rush.under <= 1, 'and off the title of the showtime', rush);
  await g.run(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  is((await see(g)).paused || (await see(g)).state !== 'act', 'the phone is put away: pause', await see(g));
  await calm(g);
  await g.close();
  await ways();
}
if (part === 'goals') {
  // The challenge of the day, the missions with their curtains, and the medals.
  const g = await lab({ q: 'low', date: '2026-12-23T23:50:00' }),
    on = (d) => g.p.clock.setFixedTime(new Date(d)),
    click = async (q, t = 0.2) => {
      await g.p.click(q);
      await g.pass(t);
    },
    S = async () => (await see(g)).saved;
  await g.pass(1);
  const end = async (o = {}) => {
      await g.run((o) => {
        const w = window.game.probe.wd;
        Object.assign(w, o);
        w.plate = 0;
        w.state = 'over';
        w.events.push({ t: 'over' });
      }, o);
      return until(g, 'over', 9);
    },
    show = () =>
      g.run(() => {
        const w = window.game.probe.wd;
        return {
          day: w.day,
          no: w.no,
          perks: Object.entries(w.perks)
            .filter(([, l]) => l)
            .map(([k, l]) => k + l)
            .sort(),
          cues: JSON.stringify(w.act.cues),
          cloth: window.game.th.stage.curtain.cloth,
        };
      });
  is(
    (await words(g, '.menu .go .ticket')).join() === 'Dagens utfordring,Turné' &&
      (await words(g, '.nook')).join() === 'Oppdrag,Prestasjoner',
    'all three are there the first time',
    await words(g, '.menu button'),
  );
  is(!(await words(g, '.menu .dot')).length, 'and nothing is new');
  await click('.daily', 0.5);
  is(
    (await words(g, '.page .date'))[0] === 'Onsdag 23. desember' && (await words(g, '.thing')).length === 2,
    'the poster of the day, with what one starts with',
    await words(g, '.page *'),
  );
  // The picture is fetched when the page opens, and takes the time it takes.
  is(
    await g.p
      .waitForFunction(() => document.querySelector('.bill img')?.naturalWidth === 960, null, { timeout: 15000 })
      .then(
        () => true,
        () => false,
      ),
    'and its picture',
  );
  await click('.page .main');
  is(await until(g, 'act', 7), 'it starts', await see(g));
  const one = await show();
  let s = await S();
  is(
    one.day === 20261223 && one.perks.length === 2 && one.perks.some((k) => k.endsWith('2')),
    'with the day and two things to help',
    one,
  );
  is(s.day.runs.vanlig?.act === 1 && s.runs.vanlig === null, 'it waits in a place of its own', [s.day.runs, s.runs]);
  await end({ score: 777 });
  s = await S();
  is(
    s.day.best.vanlig.score === 777 && s.best.vanlig.score === 0 && !s.day.runs.vanlig && s.day.days === 1,
    'a record of the day, and none of the other kind',
    [s.day, s.best],
  );
  is(
    (await words(g, '.page .eyebrow'))[0] === 'Dagens utfordring · 23. des.' &&
      (await words(g, '.page .lead')).some((q) => q === 'Dagens rekord 777'),
    'the result says so',
    await words(g, '.page p'),
  );
  await click('.page .main');
  is(await until(g, 'act', 7), 'again');
  const two = await show();
  is(
    two.day === 20261223 && two.cues === one.cues && two.perks.join() === one.perks.join(),
    'the same show with the same monsters',
  );
  await g.run(() => window.spennBack());
  is(
    (await words(g, '.page .eyebrow'))[0] === 'Dagens utfordring' && (await words(g, '.page .task')).length === 3,
    'the pause says what this is, and how the missions go',
  );
  await click('.page .pair .ticket:nth-child(2)', 1.2);
  is(!(await words(g, '.menu .go .main')).length, 'the menu has no ordinary run to go on with');
  await click('.daily', 0.4);
  is((await words(g, '.page .main'))[0] === 'Start', 'in the first act there is none yet', await words(g, '.page *'));
  await g.run(() => {
    const s = window.game.saved.day.runs;
    s.vanlig.act = 2;
    window.spennBack();
  });
  await click('.daily', 0.4);
  is((await words(g, '.page .main'))[0] === 'Fortsett fra akt 2', 'the poster has', await words(g, '.page .ticket'));
  await click('.page .pair .ticket:nth-child(1)');
  is((await words(g, '.page .lead'))[0] === 'Runden din i akt 2 blir borte.', 'and asks before it goes');
  await click('.page .main');
  await click('.page .main');
  is(await until(g, 'act', 7), 'and goes on with it');
  is((await show()).no === two.no && (await see(g)).act === 2, 'as the same run', await show());
  // Past midnight: the run counts for the day it began. Then there is another show.
  await on('2026-12-24T00:05:00');
  await end({ score: 900 });
  s = await S();
  is(
    s.day.on === 20261223 && s.day.best.vanlig.score === 900 && s.day.days === 1,
    'a run past midnight counts for its own day',
    s.day,
  );
  await click('.page .main', 0.5);
  is(
    (await see(g)).state === 'menu' && (await words(g, '.page .date'))[0] === 'Torsdag 24. desember',
    'then there is a new poster',
    await words(g, '.page *'),
  );
  is(!(await words(g, '.page .record')).length && (await words(g, '.page .main'))[0] === 'Start', 'without a record');
  await on('2026-12-25T00:01:00');
  await click('.page .main', 0.5);
  is(
    (await see(g)).state === 'menu' && (await words(g, '.page .date'))[0] === 'Fredag 25. desember',
    'the day is never another than the poster says',
    await words(g, '.page .date'),
  );
  await click('.page .main');
  await until(g, 'act', 7);
  const three = await show();
  is(three.day === 20261225 && three.cues !== one.cues, 'another day is another show', three);
  await end();
  s = await S();
  is(s.day.days === 2 && s.day.best.vanlig.score >= 0 && s.day.on === 20261225, 'two days played', s.day);
  // Missions: paid at once, while the play goes on. The curtain changes when it is down.
  await click('.page .stack .ticket:nth-child(2)', 1.2);
  is((await see(g)).state === 'menu', 'to the menu');
  s = await S();
  const before = s.quests.vanlig.slots.map((q) => q.id).join();
  is(before === 'kos,mouth,act', 'the first three missions', before);
  await pull(g, 206, 600, 206, 720);
  is(await until(g, 'act', 7), 'an ordinary run');
  is((await S()).runs.vanlig?.act === 1 && (await show()).day === 0, 'in the ordinary place');
  await g.run(() => {
    const w = window.game.probe.wd;
    w.kos = 20;
    w.tally.mouth = 2;
  });
  await g.pass(0.5);
  is(!(await words(g, '.toast')).length, 'nothing is said while the act is played', await words(g, '.toast'));
  s = await S();
  is(
    s.quests.vanlig.done.kos === 1 &&
      s.quests.vanlig.done.mouth === 1 &&
      s.quests.vanlig.slots.length === 3 &&
      s.quests.vanlig.slots.filter((q) => q.from > s.plays).length === 2,
    'two others have come, for the next run',
    s.quests.vanlig,
  );
  is(s.cloth === 1 && s.news.includes('c1') && (await show()).cloth === 0, 'a curtain is won, but not up yet', [
    s.cloth,
    s.news,
  ]);
  is(s.won.mouth === 20261225, 'and a medal, with its day', s.won);
  await g.run(() => window.spennBack());
  is((await words(g, '.page .task.off')).length === 2, 'the pause says that the new ones wait');
  await g.run(() => window.spennBack());
  await g.run(() => {
    const w = window.game.probe.wd;
    w.actors = [];
    w.act.cues = [];
    w.quiet = 0.89;
    w.shots = [];
  });
  is(await until(g, 'clear', 9), 'the act is cleared', await see(g));
  let seen = false;
  const news = [];
  for (let i = 0; i < 16 && (await see(g)).state === 'clear'; i++) {
    await g.pass(0.25);
    seen ||= (await words(g, '.card'))[0]?.replace(/\u00a0/g, ' ') === 'Nytt teppeStjernenatt';
    const l = await words(g, '.toast');
    is(l.length < 2, 'one thing at a time', l);
    if (l[0] && news.at(-1) !== l[0]) news.push(l[0]);
  }
  is(
    news[0] === 'Oppdrag fullførtFå 20 monstre av scenen' &&
      news[1] === 'Oppdrag fullførtTreff 2 monstre midt i munnen',
    'then one is told what was done, one thing after the other',
    news,
  );
  is(seen && (await show()).cloth === 1, 'the new curtain comes down over the old one');
  is(await until(g, 'choose', 5), 'and then the signs');
  s = await S();
  is(s.won.first && s.runs.vanlig.act === 2, 'the first medal of all', s.won);
  await g.pass(1);
  await g.run(() => window.spennBack());
  await click('.page .pair .ticket:nth-child(2)', 1.4);
  const dots = await g.run(() =>
    [...document.querySelectorAll('.nook')].map((e) => e.querySelector('.dot')?.textContent),
  );
  // (Whoever has played a few times hears of the microphone as well.)
  s = await S();
  is(
    dots[0] === '1' && s.news.includes('v') && Number(dots[1]) === Object.keys(s.won).length + 1,
    'the menu tells what is new',
    [dots, s.news],
  );
  await click('.nook.left', 0.4);
  is(
    (await words(g, '.cloth[role=radio]')).join() === 'Rød fløyel,Stjernenatt' &&
      (await words(g, '.cloth[aria-checked=true]'))[0] === 'Stjernenatt' &&
      (await g.run(() => !!document.querySelector('.cloth[aria-checked=true] .dot'))),
    'the missions show the curtains',
    await words(g, '.cloth'),
  );
  await click('.cloth:nth-child(1)', 1.2);
  is(
    (await show()).cloth === 0 &&
      (await S()).cloth === 0 &&
      (await words(g, '.cloth[aria-checked=true]'))[0] === 'Rød fløyel',
    'and one can choose',
  );
  await g.run(() => window.spennBack());
  await click('.nook.right', 0.4);
  is(
    await g.run(() => {
      const l = [...document.querySelectorAll('.feat')].map((e) => !!e.querySelector('.dot'));
      return l[0] && l.lastIndexOf(true) < l.filter(Boolean).length;
    }),
    'new medals stand first',
  );
  const won = Object.keys((await S()).won).length;
  is(
    (await words(g, '.feat')).length === 21 &&
      (await words(g, '.feat.won')).length === won &&
      (await words(g, '.page .lead'))[0] === `${won} av 21`,
    'twenty-one medals, those that are won among them',
    await words(g, '.feat.won b'),
  );
  // On the back of the medals is the ensemble: those one has met, and the shadows of the others.
  const told = (await S()).news,
    faces = told.filter((k) => k.startsWith('m:'));
  is(
    faces.length &&
      faces.length + 1 === told.length &&
      told.includes('v') &&
      (await words(g, '.tabs .dot')).length === 1,
    'the medals have been seen, the new faces and the microphone not yet',
    told,
  );
  await click('.tabs button:nth-child(2)', 0.4);
  const wall = () =>
    g.run(() => ({
      all: document.querySelectorAll('.wall button').length,
      not: document.querySelectorAll('.wall .not').length,
      dots: document.querySelectorAll('.wall .dot').length,
      on: [...document.querySelectorAll('.who')]
        .filter((e) => getComputedStyle(e).visibility === 'visible')
        .map((e) => [...e.querySelectorAll('h3, p')].map((x) => x.textContent)),
      high: document.querySelector('.spot').offsetHeight,
      wide: document.querySelector('.scroll').scrollWidth - document.querySelector('.scroll').clientWidth,
      at: document.querySelector('.wall [aria-pressed=true]').ariaLabel,
      who: [...document.querySelectorAll('.wall button:not(.not)')].map((e) => e.ariaLabel),
    }));
  let w = await wall();
  const first = w;
  s = await S();
  is(
    w.all === 16 && 16 - w.not === s.seen.filter((k) => k.startsWith('m:')).length && w.dots === faces.length,
    'everybody hangs on the wall, those one has not met as shadows',
    [w, s.seen],
  );
  is(w.on.length === 1 && w.on[0].length === 3 && w.on[0][0] === w.at && !w.wide, 'one of them is on the stage', w);
  is(!s.news.length, 'and they are no longer new', s.news);
  await click('.wall button:last-child', 0.3);
  w = await wall();
  is(
    w.on.length === 1 && w.on[0].join() === 'Hvem er det?,Kommer på scenen fra akt 15' && w.high === first.high,
    'whoever one has not met is a question, on the same stage',
    w,
  );
  await click('.wall button:first-child', 0.3);
  w = await wall();
  is(w.on[0][0] === 'Lodden' && w.at === 'Lodden' && /naboen/i.test(w.on[0].join()), 'one can look at each of them', w);
  // And on the last page is the cookbook: ten dishes nobody has tasted yet.
  await click('.tabs button:nth-child(3)', 0.4);
  const book = async () => ({
    ...(await wall()),
    lead: (await words(g, '.page .lead'))[0],
    mix: await words(g, '.who.on .more'),
  });
  w = await book();
  is(
    w.all === 10 &&
      w.not === 10 &&
      w.lead === 'Du har smakt 0 av 10 retter' &&
      w.on[0][0] === 'Hva blir det?' &&
      !w.wide,
    'the cookbook is empty: ten shadows, and what each of them is made of',
    w,
  );
  is(w.mix.join() === 'Cherrytomater og kremkake', 'and what one has to stir together', w.mix);
  await click('.tabs button:nth-child(1)', 0.3);
  is((await words(g, '.feat')).length === 21 && !(await words(g, '.who')).length, 'and turn the page back');
  await g.run(() => window.spennBack());
  await g.pass(0.1);
  is(
    (await words(g, '.menu .dot')).join() === '!' &&
      (await words(g, '.trip .dot')).length === 1 &&
      !(await S()).news.length,
    'what has been looked at is no longer new, and the tour still is',
    await words(g, '.menu .dot'),
  );
  // A nose in the menu. It has to be out far enough to be hit.
  await click('.seg button:nth-child(2)');
  for (let i = 0; i < 60 && !(await S()).won.nose && (await see(g)).state === 'menu'; i++) {
    await g.pass(0.2);
    const at = await g.run(() => {
      const G = window.game,
        q = G.peek.who()[0];
      return q && q.at > 0.75 && q.at < 1.9
        ? G.th.onScreen(new G.title.group.position.constructor(q.x, q.y, q.z))
        : null;
    });
    if (at) {
      await tap(g, ...at);
      await g.pass(0.5);
    }
  }
  is((await S()).won.nose === 20261225, 'a nose in the menu is a medal', await see(g));
  is((await words(g, '.toast'))[0]?.startsWith('Ny prestasjon'), 'and that is said', await words(g, '.toast'));
  await until(g, 'act', 7);
  is((await S()).quests.lett.slots.map((q) => q.id).join() === before, 'Lett has missions of its own');
  await end();
  is(
    (await words(g, '.task.got')).some((q) => q.includes('Nysgjerrig nese')),
    'the result remembers it',
    await words(g, '.task'),
  );
  const kept = await S();
  await g.p.reload();
  await g.p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  await g.p.addStyleTag({ content: '#boot{display:none!important}' });
  await g.run(() => {
    window.__lab = true;
  });
  await g.pass(0.5);
  s = await S();
  is(
    JSON.stringify([s.won, s.quests, s.day, s.off, s.cloth]) ===
      JSON.stringify([kept.won, kept.quests, kept.day, kept.off, kept.cloth]) && (await show()).cloth === kept.cloth,
    'all of it is there after the page was closed',
    [s, kept],
  );
  await calm(g);
  await g.close();
  await kitchen();
}
if (part === 'dare') {
  // The red sign between two acts: more monsters, a blackout or a storm, and double points.
  const g = await lab({ q: 'low' }),
    D = () =>
      g.run(() => {
        const p = window.game.probe,
          w = p.wd;
        return {
          state: p.state,
          sign: p.dare,
          dared: w.dared,
          act: { n: w.act.n, dared: w.act.dared, twist: [...w.act.twist], cues: w.act.cues.length },
          plate: w.plate,
          score: w.score,
          run: JSON.parse(localStorage.getItem('spenn.teater.v1'))?.runs.vanlig,
        };
      }),
    end = (n, plate = 3) =>
      g.run(
        ([n, plate]) => {
          window.game.jump(n, { pie: 1 }, 'vanlig', 11);
          const w = window.game.probe.wd;
          w.plate = plate;
          w.actors = [];
          w.act.cues = [];
        },
        [n, plate],
      ),
    again = async () => {
      await g.p.reload();
      await g.p.waitForFunction('window.ready===true', null, { timeout: 90000 });
      await g.p.addStyleTag({ content: '#boot{display:none!important}' });
      await g.run(() => {
        window.__lab = true;
      });
      await g.pass(1);
      await g.p.click('.menu .go .main');
    };
  await end(1);
  is(await until(g, 'choose', 9), 'after act 1 there are signs');
  await g.pass(1.5);
  is((await D()).sign === null, 'but no red one before one knows the play');
  await end(4);
  await until(g, 'choose', 9);
  await g.pass(1.5);
  is((await D()).sign === null, 'and none when a boss comes');
  await end(6);
  is(await until(g, 'choose', 9), 'after act 6');
  await g.pass(2.4);
  let s = await D();
  is(s.sign && !s.sign.on && !s.dared, 'it hangs there, and is off', s);
  is(
    (await words(g, '.hint'))[0] === 'Velg et skilt. Tør du mer? Skyt på det røde først.',
    'and is explained the first time',
    await words(g, '.hint'),
  );
  const aim = async () => {
    const q = (await D()).sign;
    await pull(g, q.x + 40, q.y, q.x + 52, q.y + 12);
    await g.pass(0.9);
  };
  await aim();
  s = await D();
  is(s.sign.on && s.dared && s.state === 'choose', 'a shot at it turns it on, and one can still choose', s);
  is(s.run?.pick === true && s.run.dared === true && s.run.act === 7, 'and that is saved', s.run);
  await aim();
  s = await D();
  is(!s.sign.on && !s.dared && !s.run.dared, 'another turns it off', s);
  await aim();
  is((await D()).dared, 'and on again');
  await again();
  is(await until(g, 'choose', 8), 'closed while the signs hung there: they hang there still', await D());
  await g.pass(2.4);
  s = await D();
  is(s.sign?.on && s.dared, 'also the red one, as it was left', s);
  is((await g.run(() => window.game.probe.signs.length)) === 3, 'with three to choose from');
  const q = await g.run(() => window.game.probe.signs[1]);
  await pull(g, q.x, q.y, q.x + 10, q.y + 10);
  let said = '';
  for (let i = 0; i < 24 && (await D()).state !== 'act'; i++) {
    await g.pass(0.25);
    said ||= (await words(g, '.card'))[0]?.replace(/\u00a0/g, ' ') ?? '';
  }
  s = await D();
  is(/^Akt 7Du våger: (strømbrudd|storm|strømbrudd og storm)!$/.test(said), 'the card says what one has dared', said);
  is(
    s.state === 'act' && s.act.dared && s.act.n === 7 && s.act.twist.length > 0 && s.run.act === 7 && !s.run.pick,
    'and so it is',
    s,
  );
  is((await words(g, '.twice'))[0] === '×2', 'the points count twice', await words(g, '.hud *'));
  // Both at once, for a while, with everything that belongs to them.
  await g.run(() => {
    const w = window.game.probe.wd;
    w.act.twist = ['dark', 'storm'];
    w.gale.t = 0;
    w.bolt.t = 2;
    for (const a of w.actors) a.pan = true;
  });
  await g.play(5, { think: 0.2, rest: 0.2 });
  await g.run(() => window.game.drop());
  is(
    await g.run(() => {
      const w = window.game.probe.wd;
      return w.dark && w.wind !== 0 && w.sight.x !== w.aim.x && window.game.th.storm.wetness > 0.5;
    }),
    'dark and wet',
  );
  const b4 = await D();
  await g.run(() => {
    const w = window.game.probe.wd;
    w.plate = 4;
    w.had = 4;
    w.actors = [];
    w.act.cues = [];
    w.shots = [];
  });
  is(await until(g, 'clear', 6), 'the act ends', await D());
  said = '';
  for (let i = 0; i < 10; i++) {
    await g.pass(0.2);
    said ||= (await words(g, '.card'))[0]?.replace(/\u00a0/g, ' ') ?? '';
  }
  s = await D();
  is(s.plate === 5 && said.endsWith('Våget og vunnet: en bolle til'), 'nothing lost: one bun more', [said, s.plate]);
  is(s.score >= b4.score + 700 && !s.dared && !(await words(g, '.twice')).length, 'and that was that', [b4.score, s]);
  await g.run(() => {
    const w = window.game.probe.wd;
    w.plate = 6;
  });
  is(await until(g, 'choose', 9), 'the next signs');
  await g.pass(2.4);
  s = await D();
  is(s.sign && !s.sign.on, 'the red one is off again', s);
  await tap(g, s.sign.x, s.sign.y);
  await g.pass(0.5);
  is((await D()).sign.on, 'a tap does it too');
  await g.pass(0.4);
  await g.run(() => {
    const w = window.game.probe.wd;
    w.perks.cherry = 3;
    w.next = 'cherry';
  });
  await tap(g, s.sign.x, s.sign.y);
  await g.pass(1);
  is(!(await D()).sign.on, 'five cherries at once are one answer');
  await g.run(() => {
    const w = window.game.probe.wd;
    w.perks.twice = 3;
    w.twice = 98;
    w.next = 'tomat';
  });
  await tap(g, s.sign.x, s.sign.y);
  await g.pass(1.2);
  is((await D()).sign.on, 'and so are two tomatoes');
  await calm(g);
  await g.close();
  await thief();
}
/** Whoever gets away with a bun is back in the next act to show it off: it sings and sees what comes, it bites and does
 *  not; and the bun comes home as it is by then. */
async function thief() {
  const g = await lab({ q: 'low', save: { v: 1, set, seen: ['vanlig', 'lett', 'bun', 'wipe'], plays: 9 } }),
    T = () =>
      g.run(() => {
        const G = window.game,
          w = G.probe.wd,
          a = w.actors.find((x) => x.loot),
          box = (q) => {
            const r = document.querySelector(q)?.getBoundingClientRect();
            return r && [r.left, r.top, r.right, r.bottom].map(Math.round);
          };
        let on = null;
        const m = a && G.th.actors.get(a.id)?.bun;
        if (m) {
          // Where its bun and its feet are on the glass.
          const b = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox),
            y = [];
          m.updateWorldMatrix(true, false);
          for (let i = 0; i < 8; i++) {
            const p = m.position.clone();
            p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
            y.push(G.th.onScreen(p.applyMatrix4(m.matrixWorld))[1]);
          }
          const f = m.position.clone().set(a.x, a.y - a.foot, a.z);
          on = { bun: [Math.min(...y), Math.max(...y)], feet: G.th.onScreen(f)[1], seen: m.visible };
        }
        return {
          state: G.probe.state,
          act: w.act.n,
          plate: w.plate,
          stolen: w.stolen,
          nabbed: w.tally.nabbed,
          rogue: w.rogue?.kind ?? null,
          cast: [...G.snd.on],
          loot: a ? { ...a.loot, has: a.bun, ko: a.ko } : null,
          on,
          feasts: G.feasts,
          bites: [...G.th.plate.bites],
          won: { ...G.saved.won },
          hint: document.querySelector('.hint')?.textContent.replaceAll('\u00a0', ' ') ?? null,
          hintAt: box('.hint'),
          bubble: document.querySelector('.pop.bubble')?.textContent ?? null,
          bubbleAt: box('.pop.bubble'),
          air: [...document.querySelectorAll('.pop')].map((e) => e.textContent),
        };
      }),
    till = async (ok, most = 9) => {
      let s = await T();
      for (let t = 0; t < most && !ok(s); t += 0.1) {
        await g.pass(0.1);
        s = await T();
      }
      return s;
    },
    // Nobody else is on, and nobody comes, but the act is not over either.
    alone = () =>
      g.run(() => {
        const w = window.game.probe.wd;
        w.act.twist = [];
        w.act.cues = [{ kind: 'lodden', gap: 9999, x: 0, n: 1, row: 0, peek: false }];
        w.cueT = 9999;
        w.actors = [];
      }),
    /** A throw at it from where one stands. */
    shoot = () =>
      g.run(() => {
        const w = window.game.probe.wd,
          a = w.actors.find((x) => x.loot),
          e = w.eye,
          s = e.z / (e.z - a.z);
        w.reload = 0;
        w.next = 'tomat';
        w.aim = { ...w.aim, on: true, x: e.x + (a.x - e.x) * s, y: e.y + (a.y - e.y) * s };
        w.release();
        w.aim.on = false;
      }),
    /** Somebody runs off with a bun; then the act is over, a sign is chosen, and the next one begins. */
    robbed = async (kind) => {
      await alone();
      await g.run((kind) => {
        const w = window.game.probe.wd,
          o = w.make(kind, 1.2);
        Object.assign(o, { phase: 'flee', bun: true, y: o.foot, side: 1, pan: false });
        w.plate--;
        w.actors.push(o);
      }, kind);
      const s = await till((s) => s.rogue === kind);
      await g.run(() => {
        const w = window.game.probe.wd;
        w.act.cues = [];
      });
      await until(g, 'choose', 9);
      await g.pass(2.4);
      const q = await g.run(() => window.game.probe.signs[1]);
      await pull(g, q.x, q.y, q.x + 10, q.y + 10);
      await until(g, 'act', 9, (t) => g.pass(t / 2));
      return s;
    };
  await g.run(() => window.game.jump(1, {}, 'vanlig', 11));
  let s = await robbed('dusk');
  is(s.rogue === 'dusk' && s.stolen === 1, 'who has got away with a bun is remembered', s);
  s = await T();
  is(s.act === 2 && s.cast.includes('dusk'), 'its voice is there before the act begins', s);
  await alone();
  s = await till((s) => s.loot?.now === 'sing' && s.loot.t > 0.5);
  is(s.loot?.has && s.on.seen && s.rogue === null, 'and in the next act it is back, with the bun', s);
  is(s.hint === 'Der er bollen din! Treff tyven.', 'the first time one is told what to do', s.hint);
  is(s.hintAt[1] >= s.on.feet, 'below the stage, so that one sees who it is about', s);
  is(s.bubble && s.bubbleAt[3] <= s.on.bun[0] + 6, 'and what it says does not hide what it has on its head', s);
  await shoot();
  s = await till((s) => s.loot?.hops === 1, 0.6);
  is(s.loot?.hops === 1 && s.bubble === null, 'a throw while it sings: it hops, and stops talking', s);
  s = await till((s) => s.hint?.startsWith('Den ser deg!'), 1);
  is(s.hint === 'Den ser deg! Vent til den tar en bit.', 'and one is told when to throw', s.hint);
  s = await till((s) => s.loot?.now === 'bite' && s.loot.n === 1);
  is(s.loot?.has, 'it takes a bite', s);
  s = await till((s) => s.loot?.now === 'bite' && s.loot.at === 1 && s.loot.n === 1);
  const { plate } = s;
  await shoot();
  s = await till((s) => s.nabbed === 1, 1);
  is(s.nabbed === 1 && s.plate === plate + 1 && s.stolen === 0, 'with its mouth full it is hit: the bun is ours', s);
  is(
    s.air.some((x) => x.startsWith('Tatt på fersken!')),
    'and it is said why',
    s.air,
  );
  s = await till((s) => s.bites.some((n) => n > 0), 4);
  is(s.bites.length === s.plate && s.bites.filter((n) => n > 0).length === 1, 'it lies there with the bites in it', s);
  await robbed('prikk');
  await alone();
  s = await till((s) => s.loot?.now === 'burp' && s.loot.t > 0.6, 25);
  is(s.loot?.now === 'burp' && !s.loot.has && s.feasts === 1, 'if nobody does anything it eats it all up', s);
  is(
    s.air.some((x) => /^(BØØØRP|RAAAAP|BUUURP)!$/.test(x)),
    'and one hears that it is full',
    s.air,
  );
  s = await till((s) => !s.loot, 6);
  is(s.stolen === 1 && !s.rogue, 'that was that', s);
  await g.run(() => (window.game.probe.wd.tally.nabbed = 2));
  await robbed('lodden');
  await alone();
  await till((s) => s.loot?.now === 'bite');
  await shoot();
  s = await till((s) => s.won.nabbed > 0, 3);
  is(s.won.nabbed > 0, 'the third one is a medal', s);
  is(
    s.bites.some((n) => n > 0),
    'a bun that is bitten stays so',
    s.bites,
  );
  await calm(g);
  await g.run(() => window.game.toMenu());
  await g.pass(1.2);
  // (The run that waits would go on with what is left of the buns.)
  await g.p.click('.menu .go .ticket:has-text("Ny runde")');
  await g.p.click('.page .ticket:not(.main)');
  is(await until(g, 'act', 9), 'another evening');
  s = await T();
  is(s.act === 1 && s.bites.join() === '0,0,0', 'with three whole buns', s);
  await g.close();
}
if (part === 'bosses') {
  // Every fifth act somebody comes who cannot be beaten like the others: what is said, what is seen, and that he goes again.
  const g = await lab({
      q: 'low',
      save: { v: 1, set, seen: ['vanlig', 'lett', 'bun', 'wipe', 'dark', 'storm', 'wind', 'dare'], plays: 9 },
    }),
    ERR = () => g.errors.filter((e) => !/KHR_parallel/.test(e));
  await g.run(() => {
    // Food at a point on the stage, from where one stands, as if the pull had been just right.
    window.at = (x, y, z) => {
      const w = window.game.probe.wd,
        e = w.eye,
        s = e.z / (e.z - z);
      w.aim.on = false;
      w.aim.x = e.x + (x - e.x) * s;
      w.aim.y = e.y + (y - e.y) * s;
      w.reload = 0;
      return w.release();
    };
    window.boss = () => window.game.probe.wd.actors.find((a) => a.boss);
  });
  const boss = () =>
    g.run(() => {
      const w = window.game.probe.wd,
        a = window.boss();
      return {
        state: window.game.probe.state,
        act: w.act.n,
        plate: w.plate,
        boss: a && { kind: a.kind, phase: a.phase, hp: a.hp, ko: a.ko, now: a.plot?.now },
        dolls: w.actors.filter((o) => o.doll && !o.ko).length,
      };
    });
  const see1 = async (cond, most, step = 0.1) => {
    for (let t = 0; t < most; t += step) {
      if (await g.run(([c]) => !!new Function('a', 'w', `return (${c});`)(window.boss(), window.game.probe.wd), [cond]))
        return true;
      await g.pass(step);
    }
    return false;
  };
  const said = async (what, most = 1.5) => {
    for (let t = 0; t < most; t += 0.1) {
      if ((await words(g, '.pop')).some((q) => q.includes(what))) return true;
      await g.pass(0.1);
    }
    return false;
  };
  const icons = [],
    WHO = [
      [
        'kong',
        5,
        'Kong Rap',
        'Kongen tar fart! Treff ham før han slipper seg ned.',
        'Kongen er slått!',
        async () => {
          is(await see1("a.plot?.now === 'swing'", 30), 'the king takes a run-up', await boss());
        },
      ],
      [
        'snorre',
        10,
        'Dukkefører Snorre',
        'Dukkene er av tre. Skyt av trådene deres!',
        'Dukkeføreren er slått!',
        async () => {
          is(
            await see1("a.phase === 'bridge' && w.actors.filter((o) => o.doll?.job === 'hang').length > 1", 12),
            'the puppeteer stands on his bridge, with his puppets',
            await boss(),
          );
          is(await g.run(() => !!window.game.th.bridge?.group.visible), 'which is there');
          const n = (await boss()).dolls;
          for (let i = 0; i < 9 && (await boss()).dolls; i++) {
            await see1("w.actors.some((o) => o.doll && !o.ko && o.doll.job !== 'come')", 4);
            await g.run(() => {
              const w = window.game.probe.wd,
                o = w.actors.find((q) => q.doll && !q.ko && q.doll.job !== 'come'),
                R = o?.rope;
              if (R) window.at(R.ax + (o.x - R.ax) * 0.45, R.top + (o.y - R.top) * 0.45, o.z);
            });
            await g.pass(0.7);
          }
          is(!(await boss()).dolls, `their strings can be shot off (${n})`, await boss());
          is(await said('Nå detter han!', 2), 'and then he falls');
          is(await see1("a.phase === 'dangle'", 4), 'and hangs there by a foot', await boss());
          await g.pass(0.5);
          const b4 = await boss();
          await g.run(() => {
            const a = window.boss();
            window.at(a.x, a.y, a.z);
          });
          await g.pass(0.7);
          is((await boss()).boss.hp < b4.boss.hp, 'where he can be hit', [b4, await boss()]);
        },
      ],
      [
        'lusken',
        15,
        'Skyggen Lusken',
        'Hold lyset på skyggen til den sprekker. Da kan du treffe ham.',
        'Skyggen er slått!',
        async () => {
          const seen = () =>
            g.run(() => {
              const a = window.boss(),
                T = window.game.th;
              return { own: T.actors.get(a.id).p.group.visible, dark: window.game.probe.wd.dark, shadow: !!T.umbra };
            });
          is(
            await see1("a.phase === 'shade' && a.plot.now !== 'slip'", 12),
            'the lamps are out and there is only a shadow',
            await boss(),
          );
          await g.pass(0.3);
          const s = await seen();
          is(!s.own && s.dark && s.shadow, 'nobody but the shadow is to be seen', s);
          const b4 = await boss();
          await g.run(() => {
            const a = window.boss();
            window.at(a.x, a.y, a.z);
          });
          await g.pass(0.5);
          is(
            (await boss()).boss.hp === b4.boss.hp &&
              (await g.run(() => window.game.probe.wd.shots.every((q) => q.z < window.boss().z - 0.5 || q.dead))),
            'food goes right through it',
            [b4, await boss()],
          );
          // The lamp follows the aim: a finger that holds it there.
          const hold = () =>
            g.run(() => {
              const w = window.game.probe.wd,
                a = window.boss(),
                e = w.eye,
                s = e.z / (e.z - a.z);
              w.aim.on = true;
              w.aim.x = e.x + (a.x - e.x) * s;
              w.aim.y = e.y + (a.y - e.y) * s;
              return a.phase;
            });
          let ph = '';
          for (let i = 0; i < 90 && ph !== 'bare'; i++) {
            ph = await hold();
            await g.pass(0.05);
          }
          is(ph === 'bare', 'the light bursts it', await boss());
          is(await said('Avslørt!', 1), 'and that is said', await words(g, '.pop'));
          await g.run(() => window.game.drop());
          is((await seen()).own, 'and there he is himself', await seen());
          const b5 = await boss();
          for (let i = 0; i < 4 && (await boss()).boss.hp === b5.boss.hp; i++) {
            await g.run(() => {
              const a = window.boss();
              a.plot.T = 99;
              window.at(a.x, a.y, a.z);
            });
            await g.pass(0.6);
          }
          is((await boss()).boss.hp < b5.boss.hp, 'where he can be hit', [b5, await boss()]);
        },
      ],
    ];
  for (const [kind, n, card, hint, end, how] of WHO) {
    await g.run((n) => {
      window.game.jump(n - 1, { cherry: 1 }, 'vanlig', 11);
      const w = window.game.probe.wd;
      w.plate = w.had = 5;
      w.actors = [];
      w.act.cues = [];
    }, n);
    is(await until(g, 'choose', 9), `before act ${n}`);
    await g.pass(1.2);
    const q = await g.run(() => window.game.probe.signs[0]);
    await pull(g, q.x, q.y, q.x + 10, q.y + 10);
    let text = '';
    for (let i = 0; i < 36 && (await boss()).state !== 'act'; i++) {
      await g.pass(0.25);
      text ||= (await words(g, '.card'))[0] ?? '';
    }
    is(text === `Akt ${n} ${card}`, 'the card says who is coming', text);
    is(await see1('a && a.y < 7.6', 9), `${kind} is there`, await boss());
    is((await boss()).boss?.kind === kind, 'it is he', await boss());
    await g.pass(0.3);
    const bar = await g.run(() => {
      const b = document.querySelector('.boss, .king, .bar');
      return b && !b.hidden && b.querySelector('svg').outerHTML;
    });
    is(bar && !icons.includes(bar), 'with a bar of his own', String(bar).slice(0, 60));
    icons.push(bar);
    let tip = '';
    for (let i = 0; i < 90 && !tip; i++) {
      await g.pass(0.2);
      tip = (await words(g, '.hint'))[0] ?? '';
      await g.run(() => {
        const w = window.game.probe.wd;
        w.plate = Math.max(w.plate, 3);
      });
    }
    is(tip === hint, 'the first time one is told what to do', tip);
    await g.run(() => {
      const w = window.game.probe.wd;
      w.plate = 5;
      w.act.cues = [];
      for (const o of w.actors) if (!o.boss && !o.doll) o.hp = 0;
      w.actors = w.actors.filter((o) => o.boss || o.doll);
    });
    await how();
    await g.run(() => {
      const a = window.boss(),
        w = window.game.probe.wd;
      a.hp = 1;
      w.strike(a, 'tomat', 1, 0.3, 0.2, a.x, a.y, a.z + 0.4, false);
    });
    is(await said(end, 2), 'beaten, and that is said', await words(g, '.pop'));
    is((await boss()).boss?.ko !== false, 'he is', await boss());
    await g.pass(0.3);
    is(
      await g.run(() =>
        [...document.querySelectorAll('.boss, .king, .bar')].every((b) => b.hidden || !b.getClientRects().length),
      ),
      'and the bar goes',
    );
    await g.run(() => {
      const w = window.game.probe.wd;
      w.act.cues = [];
    });
    is(await until(g, 'choose', 14), 'the act ends', await boss());
    is(
      await g.run(() => !window.game.th.bridge && !window.game.th.umbra && !window.game.probe.wd.dark),
      'and the stage is empty and lit again',
    );
    await g.run((n) => window.game.jump(n, { cherry: 1 }, 'vanlig', 12), n);
    let again = 0;
    for (let i = 0; i < 40; i++) {
      await g.pass(0.25);
      if ((await words(g, '.hint'))[0] === hint) again++;
    }
    is(!again, 'the second time one knows', again);
    is(!ERR().length, 'no errors on the way', ERR());
    is((await linked(g)) === 0, 'and no shader is made while one plays', await linked(g));
  }
  await g.close();
}
if (part === 'front') {
  // What goes on in front of the closed curtain: the joke before the lights go up, and the bosses, one by one, in the lamp.
  const LONG = { v: 1, set, seen: ['vanlig', 'bun'], plays: 9 },
    front = (g) =>
      g.run(() => {
        const G = window.game,
          F = G.th.stage.lights.front;
        return {
          on: G.th.fore.on,
          state: G.probe.state,
          dark: F.dark,
          wide: F.r,
          menu: !document.querySelector('.menu').classList.contains('away'),
          hud: !document.querySelector('.hud').classList.contains('away'),
          shut: G.th.stage.curtain.open.x < 0.05,
        };
      }),
    /** Nobody peeks just now, and it begins again from the beginning. */
    clearRoom = async (g) => {
      const n = await things(g);
      await g.run(() => window.game.peek.start());
      return n;
    },
    /** Everything that hangs on the stage, when nobody happens to peek. */
    things = (g) =>
      g.run(() => {
        window.game.peek.clear();
        return window.game.th.scene.children.length;
      });
  const p = await lab({ q: 'low', save: LONG });
  await p.pass(0.2);
  let q = await front(p);
  is(!q.on && q.menu && !q.dark, 'the clock stands still: no joke', q);
  await p.pass(5);
  const bare = await things(p);
  await p.close();
  for (const [n, who] of ['the thief', 'the missing letter', 'a full mouth'].entries()) {
    const g = await lab({ q: 'low', save: LONG, query: `&joke=${n}` });
    await g.pass(0.1);
    q = await front(g);
    is(q.on && q.dark === 1 && !q.menu && q.shut && q.state === 'menu', `${who}: at first the house is dark`, q);
    await g.pass(1);
    q = await front(g);
    is(q.wide > 0.8, 'then there is a lamp', q);
    let t = 1.1;
    for (; (await front(g)).on && t < 9; t += 0.1) await g.pass(0.1);
    q = await front(g);
    is(t > 2.5 && t < 4.4, 'it is soon over', t);
    is(q.menu && !q.dark && q.state === 'menu', 'and there is the menu, and light', q);
    await g.pass(1.6);
    is(await g.run(() => window.game.title.still), 'the title hangs where it should');
    is((await things(g)) === bare, 'and nothing is left behind', [await things(g), bare]);
    await calm(g);
    await g.close();
  }
  // Whoever cannot wait need not. (In the menu any throw begins the show: this touch is none.)
  let g = await lab({ q: 'low', save: LONG, query: '&joke=0' });
  await g.pass(1.4);
  await tap(g, 206, 412);
  await g.pass(0.5);
  q = await front(g);
  is(!q.on && q.menu && !q.dark, 'a touch, and it is over', q);
  const flies = await g.run(() => window.game.probe.wd.shots.length);
  await g.pass(3);
  q = await front(g);
  is(!flies && q.menu && q.state === 'menu', 'and nothing else happens', [flies, q]);
  await tap(g, 206, 412);
  is(await until(g, 'act', 6), 'the next one is a throw, like any other in the menu', await see(g));
  await g.close();
  g = await lab({ q: 'low', save: LONG, query: '&joke=1' });
  await g.pass(1.4);
  await pull(g, 206, 600, 206, 720);
  is(await until(g, 'act', 6), 'and that touch may be a pull already', await see(g));
  q = await front(g);
  is(!q.on && !q.dark && q.hud, 'then one plays, in the light', q);
  is((await things(g)) <= bare + 12, 'and those from before are gone', [await things(g), bare]);
  await calm(g);
  await g.close();
  // Not every time one looks in.
  g = await lab({ q: 'low', save: LONG, query: '&joke' });
  await g.pass(0.1);
  is((await front(g)).on, 'the first time there is one');
  const { joke } = (await see(g)).saved;
  is(joke.n === 1 && joke.at > 0, 'and the next will be another', joke);
  await g.close();
  g = await lab({ q: 'low', save: { ...LONG, joke }, query: '&joke' });
  await g.pass(0.1);
  is(!(await front(g)).on, 'but not at once');
  await g.close();
  g = await lab({ q: 'low', save: { ...LONG, joke: { n: 2, at: joke.at - 4 * 3600e3 } }, query: '&joke' });
  await g.pass(0.1);
  is((await front(g)).on && (await see(g)).saved.joke.n === 0, 'later there is one again', (await see(g)).saved.joke);
  await g.close();
  g = await lab({ q: 'low', save: { ...LONG, set: { ...set, calm: true } }, query: '&joke' });
  await g.pass(0.1);
  q = await front(g);
  is(!q.on && q.menu, 'and none for whoever wants it calm', q);
  await g.close();

  // While the house waits: they peek out, and have something to say; and somebody walks about behind the curtain.
  g = await lab({ q: 'low', save: { ...LONG, off: { lodden: 100 } } });
  let talk = '',
    came = '',
    bless = '';
  // (What bulges out for less than a tenth of a second is not found by looking ten times a second.)
  await g.run(() => {
    const { who } = window.game.th.stage.curtain,
      { set } = who;
    window.bulge = 0;
    who.set = function (x, y, z, w) {
      window.bulge = Math.max(window.bulge, w);
      return set.call(this, x, y, z, w);
    };
  });
  const quiet = await clearRoom(g);
  for (let t = 0; t < 14 && !bless; t += 0.1) {
    await g.pass(0.1);
    const l = await words(g, '.pop.bubble');
    talk ||= l[0] ?? '';
    came ||= l.find((x) => x.startsWith('Aa')) ?? '';
    bless ||= l.find((x) => x === 'Prosit!') ?? '';
  }
  const bump = await g.run(() => window.bulge);
  is(talk.length > 3, 'the first who peeks out says something', talk);
  is(bump > 2 && came, 'somebody goes by behind the curtain, and draws his breath', [bump, came]);
  is(bless, 'he sneezes, and somebody wishes him well');
  is(quiet === (await things(g)), 'nobody is left behind', [quiet, await things(g)]);
  // Food at the bulge.
  await g.run(() => {
    const P = window.game.peek;
    P.clear();
    P.turns = 0;
    P.start();
  });
  for (let t = 0; t < 4 && (await g.run(() => window.game.th.stage.curtain.who.w)) < 0.9; t += 0.1) await g.pass(0.1);
  const [found, twice2] = await g.run(() => {
    const P = window.game.peek,
      x = window.game.th.stage.curtain.who.x;
    return [P.poke(x, 1.4), P.poke(x, 1.4)];
  });
  is(found && !twice2, 'one can hit him there, once');
  await g.pass(1.6);
  is((await g.run(() => window.game.th.stage.curtain.who.w)) === 0, 'and off he goes');
  // The programme is of paper.
  await g.run(() => {
    const S = window.game.snd,
      make = S.make;
    window.rustle = [];
    S.make = function (k, ...o) {
      if (k === 'paper' || k === 'lay') window.rustle.push(k);
      return make.call(this, k, ...o);
    };
  });
  await g.p.click('.nook.left');
  await g.pass(0.3);
  await g.run(() => window.spennBack());
  await g.pass(0.3);
  const rustle = await g.run(() => window.rustle.join());
  is(rustle === 'paper,lay', 'one hears a page being turned up, and put away', rustle);
  await calm(g);
  await g.close();

  // The bosses.
  g = await lab({ q: 'low', save: LONG });
  await g.run(() => {
    window.before = (n) => {
      const G = window.game;
      G.jump(n);
      G.th.empty();
      G.wd.idle();
      G.th.stage.curtain.open.set(-0.03);
      G.after = [];
      G.open(n);
    };
  });
  const long = [];
  for (const [n, name, hint] of [
    [5, 'Kong Rap', ''],
    [10, 'Dukkefører Snorre', ''],
    [15, 'Skyggen Lusken', ''],
    [20, 'Kong Rap', 'nå med chili'],
    [25, 'Dukkefører Snorre', 'nå med alle i trådene'],
    [30, 'Skyggen Lusken', 'nå med flere skygger'],
  ]) {
    await g.run((n) => window.before(n), n);
    await g.pass(0.5);
    q = await front(g);
    is(q.on && q.dark === 1 && !q.hud && q.shut, `act ${n}: he comes out before the curtain`, q);
    let t = 0.5,
      card = '',
      out = '';
    for (; (await front(g)).on && t < 9; t += 0.1) {
      await g.pass(0.1);
      card ||= (await words(g, '.card'))[0] ?? '';
      // (Not what is on its way in or out.)
      if (!out && t > 1.9)
        out = await g.run(() => {
          for (const e of document.querySelectorAll('.card.marquee:not(.gone) b')) {
            const r = e.getBoundingClientRect();
            if (r.left < 0 || r.right > innerWidth) return `${e.textContent} ${r.left} ${r.right}`;
          }
          return '';
        });
    }
    long.push(t);
    is(card === `Akt ${n} ${name}${hint ? ` ${hint}` : ''}`, 'with his name in big letters', card);
    is(!out, 'and there is room for it', out);
    is(await until(g, 'act', 2), 'and then up goes the curtain', await see(g));
    await g.pass(0.5);
    q = await front(g);
    is(!q.on && !q.dark && q.hud, 'and there is light', q);
    // The next time one knows him.
    await g.run((k) => window.game.saved.seen.push(k), `m:${['kong', 'snorre', 'lusken'][(n / 5 - 1) % 3]}`);
  }
  is(
    long.slice(0, 3).every((t) => t < 5.3) && long.slice(3).every((t, i) => t < long[i] - 0.8 && t < 3.6),
    'all of it once, and after that it is short',
    long,
  );
  await g.run(() => window.before(5));
  await g.pass(0.6);
  await tap(g, 206, 500);
  await g.pass(0.3);
  q = await front(g);
  is(!q.on, 'a touch, and he gets on with it', q);
  is((await words(g, '.card'))[0] === 'Akt 5 Kong Rap', 'but one is told who it was', await words(g, '.card'));
  is(await until(g, 'act', 2), 'and one plays');
  await g.run(() => {
    window.game.saved.mode = 'lett';
    window.before(5);
  });
  await g.pass(0.6);
  await tap(g, 206, 500);
  await g.pass(0.2);
  const thrown = await g.run(() => window.game.probe.wd.shots.length);
  is(!(await front(g)).on && !thrown, 'also where a tap is a throw: that one is none', thrown);
  await g.run(() => (window.game.saved.mode = 'vanlig'));
  await g.run(() => window.before(10));
  await g.pass(1.7);
  await g.run(() => window.spennBack());
  await g.pass(0.3);
  is((await see(g)).paused && (await front(g)).on, 'one can stop him in the middle of it', await front(g));
  await g.run(() => [...document.querySelectorAll('.page button')].find((b) => /meny/i.test(b.textContent)).click());
  await g.pass(1.5);
  q = await front(g);
  is(q.state === 'menu' && !q.on && !q.dark && q.menu, 'and leave', q);
  is((await things(g)) === bare, 'and nobody is left standing there', [await things(g), bare]);
  await calm(g);
  await g.run(() => (window.game.saved.set.calm = true));
  await g.run(() => window.before(5));
  await g.pass(0.5);
  q = await front(g);
  is(!q.on && !q.dark && q.hud, 'whoever wants it calm gets a card, as for any act', q);
  is(
    (await words(g, '.card'))[0]?.replace(/\u00a0/g, ' ') === 'Akt 5Kongen kommer',
    'which says it',
    await words(g, '.card'),
  );
  await g.close();
}
if (part === 'screens') {
  const PUFF = 'Full av luft. Ett treff, så suser han rundt og velter de andre!',
    PUFF_EN = 'Full of air. One hit and he whizzes about, bowling the others over!';
  // Nothing may stick out, whatever the screen, language and size of text.
  const ALL = 'lodden prikk klump gele flaks dusk blekk slenga abra pysen eskil aria tower kong snorre lusken'.split(
    ' ',
  );
  const peeps = [];
  for (const [w, h, lang, big] of [
    [320, 568, 'en', true],
    [360, 640, 'no', true],
    [412, 915, 'en', false],
    [844, 390, 'no', false],
    [768, 1024, 'en', true],
  ]) {
    const g = await lab({
      w,
      h,
      q: 'low',
      save: {
        v: 1,
        set: { ...set, lang, big },
        best: { vanlig: { score: 1234560, act: 38 } },
        quests: {
          vanlig: {
            slots: [
              { id: 'knock', goal: 25, top: 24, runs: 3, from: 0 },
              { id: 'clean', goal: 11, top: 9, runs: 3, from: 0 },
              { id: 'score', goal: 40000, top: 39999, runs: 3, from: 0 },
            ],
            done: { kos: 9, shows: 7, bag: 9 },
            far: 38,
          },
        },
        won: { king: 20261220 },
        off: Object.fromEntries(ALL.map((k, i) => [k, i % 3 ? 88 * i : 0])),
        news: ['c3', 'king', 't5', 's3'],
        // A long way along the road, with a bit of everything.
        tour: {
          vanlig: {
            dice: [6, 6, 6, 4, 5, 1, 4, 4, 5, 6, 4, 4, 5, 5, 0, 2, 0, 0, 0, 0, 0],
            top: [123450, 99990, 88880, 77770, 66660, 0, 0, 0, 0, 0, 0, 0, 123456, 98760, 0, 0, 0, 0, 0, 0, 0],
          },
        },
        gig: 13,
        sling: 3,
        cloth: 3,
        run: {
          v: 1, // as version 9 kept it: it is taken along
          mode: 'vanlig',
          act: 27,
          score: 987650,
          plate: 4,
          perks: {},
          seed: 5,
          hits: 900,
          shots: 1300,
          kos: 640,
          bestStreak: 77,
          time: 2000,
        },
        seen: ['vanlig', 'bun', ...ALL.filter((k) => k !== 'pysen').map((k) => `m:${k}`)],
        plays: 9,
      },
    });
    const name = `${w}×${h} ${lang}${big ? ' large' : ''}`;
    const out = () =>
      g.run(() => {
        const bad = [];
        for (const e of document.querySelectorAll(
          '.menu *, .hud *, .page, .page *, .hint, .card, .toast, .toast *, .fresh, .fresh *',
        )) {
          const r = e.getBoundingClientRect();
          if (
            !r.width ||
            getComputedStyle(e).visibility === 'hidden' ||
            e.closest('.away') ||
            e.closest('details:not([open]) > :not(summary)')
          )
            continue;
          if (r.left < -1.5 || r.right > innerWidth + 1.5)
            bad.push(
              `${e.className || e.tagName} ${Math.round(r.left)}–${Math.round(r.right)} «${e.textContent.slice(0, 24)}»`,
            );
          if (
            e.scrollWidth > e.clientWidth + 2 &&
            getComputedStyle(e).overflowX === 'hidden' &&
            !/^(way|sr)$/.test(e.className)
          )
            bad.push(`${e.className} cuts «${e.textContent.slice(0, 24)}»`);
          // (What sticks out on the left cannot be scrolled to, and nobody counts it.)
          const c = e.closest('.scroll')?.getBoundingClientRect();
          if (
            c &&
            e.matches('button, p, b, small, span, h2, h3, summary') &&
            (r.left < c.left - 1 || r.right > c.right + 1)
          )
            bad.push(`${e.className || e.tagName} is cut off at the side «${e.textContent.slice(0, 24)}»`);
        }
        return bad.slice(0, 4);
      });
    const small = () =>
      g.run(() =>
        [...document.querySelectorAll('.menu button, .page button, .page summary')]
          .filter(
            (e) =>
              e.getClientRects().length &&
              Math.min(e.getBoundingClientRect().height, e.getBoundingClientRect().width) < 47.5,
          )
          .map(
            (e) =>
              `«${e.textContent}» ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`,
          )
          .slice(0, 5),
      );
    const page = async (what) => {
      const a = await out(),
        b = await small();
      is(!a.length, `${name}: ${what} is on the screen`, a);
      is(!b.length, `${name}: ${what} has buttons a thumb can hit`, b);
    };
    await g.pass(1.5);
    await page('the menu');
    // Nothing there lies on top of anything else: what is written, and what can be pressed. (The seal on the ticket of the day sits on its
    // corner.)
    const heaped = await g.run(() => {
      const l = [
          ...document.querySelectorAll('.menu .prompt > *, .menu .ticket, .menu .seg, .menu .nook > *, .menu .top > *'),
        ]
          .filter((e) => e.getClientRects().length && !e.matches('.dot'))
          .map((e) => [e, e.getBoundingClientRect()]),
        bad = [];
      l.forEach(([a, p], i) => {
        for (const [b, q] of l.slice(i + 1))
          if (
            !a.contains(b) &&
            Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 &&
            Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1
          )
            bad.push(`«${a.textContent}» and «${b.textContent}»`);
      });
      return bad;
    });
    is(!heaped.length, `${name}: nothing in the menu lies on anything else`, heaped);
    // Everybody on the wall, one after the other: is there room for what is said about them?
    const room = () =>
      g.run(async () => {
        const bad = [],
          s = document.querySelector('.spot');
        for (const b of document.querySelectorAll('.wall button')) {
          b.click();
          const on = s.querySelector('.who.on'),
            box = s.getBoundingClientRect();
          for (const e of on.querySelectorAll('h3, p, small, .stars')) {
            const r = e.getBoundingClientRect();
            if (e.scrollWidth > e.clientWidth + 2 || r.right > box.right || r.top < box.top || r.bottom > box.bottom)
              bad.push(`${b.ariaLabel}: ${e.textContent}`);
          }
        }
        return bad;
      });
    for (const [q, what] of [
      ['.daily', 'the poster'],
      ['.nook.left', 'the missions'],
      ['.nook.right', 'the medals'],
    ]) {
      await g.p.click(q);
      await g.pass(0.5);
      await page(what);
      if (q !== '.nook.right') {
        await g.run(() => window.spennBack());
        continue;
      }
      await g.p.click('.tabs button:nth-child(2)');
      await g.pass(0.3);
      await page('the ensemble');
      const cut = await room();
      is(!cut.length, `${name}: there is room for what is said about each of them`, cut);
      // The cookbook, with everything in it.
      await g.run(() => {
        const s = window.game.saved;
        s.dishes = Object.fromEntries(
          ['puffs', 'scoops', 'salad', 'salsa', 'icecake', 'roll', 'pizza', 'sorbet', 'alaska', 'grill'].map((k, i) => [
            k,
            i + 1,
          ]),
        );
      });
      await g.p.click('.tabs button:nth-child(3)');
      await g.pass(0.3);
      await page('the cookbook');
      const burnt = await room();
      is(!burnt.length, `${name}: there is room for each of the dishes`, burnt);
      await g.run(() => {
        window.game.saved.dishes = {};
        window.spennBack();
      });
    }
    // The road, one of the places there, and the bags for whoever is in a hurry.
    await g.p.click('.menu .trip');
    await g.pass(0.5);
    await page('the road');
    await g.p.click('.stop:nth-of-type(5)');
    await g.pass(0.3);
    await page('one of the places');
    is((await g.p.$$('.night')).length === 3, `${name}: with its three evenings`);
    await g.run(() => window.spennBack());
    await g.run(() => window.spennBack());
    await g.p.click('.menu .go .left.up');
    await g.pass(0.3);
    await g.p.click('.from button:nth-child(3)');
    await g.pass(0.2);
    await page('the quick start');
    is((await g.p.$$('.bag')).length === 3, `${name}: with three bags`, await words(g, '.page *'));
    await g.run(() => window.spennBack());
    await g.p.click('.gear');
    await g.pass(0.5);
    await page('settings');
    const last = await g.run(() => {
      const p = document.querySelector('.page'),
        b = p.querySelector('.ticket:last-of-type');
      b.scrollIntoView();
      const r = b.getBoundingClientRect();
      return r.bottom <= innerHeight + 1 && r.top >= 0;
    });
    is(last, `${name}: the settings can be closed`);
    await g.run(() => window.spennBack());
    await g.p.click('.menu .go .main');
    await g.pass(0.6);
    await page('the act card');
    await g.pass(3);
    await g.run(() => {
      const w = window.game.probe.wd;
      w.tally.knock = 25;
      w.tally.clean = 11;
    });
    await g.pass(0.4);
    await g.run(() => {
      const w = window.game.probe.wd;
      w.actors = [];
      w.act.cues = [];
      w.shots = [];
      w.quiet = 0.89;
    });
    is(await until(g, 'clear', 9), `${name}: the act is cleared`, await see(g));
    await g.pass(1.3);
    await page('the news of a mission');
    is((await words(g, '.toast')).length === 1, `${name}: which is there`);
    await g.run(() => window.spennBack());
    await page('the pause');
    const edge = await g.run(() => {
      for (const a of document.getAnimations()) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
      const p = document.querySelector('.page'),
        e = p.querySelector('.peeper'),
        l = e && [...e.querySelectorAll('.over, p')].map((x) => x.getBoundingClientRect());
      return {
        room: p.offsetTop / parseFloat(getComputedStyle(document.documentElement).fontSize),
        hid: e?.getAttribute('aria-hidden'),
        says: e?.querySelector('p').textContent,
        top: e && Math.min(...l.map((r) => r.top)),
        over: e && Math.max(...l.map((r) => r.bottom)) - p.getBoundingClientRect().top,
      };
    });
    is(
      edge.hid ? edge.hid === 'true' && edge.says.length > 3 && edge.top >= 0 && edge.over < 1 : edge.room < 4.75,
      `${name}: somebody looks over the edge of it, if there is room`,
      edge,
    );
    peeps.push(!!edge.hid);
    await g.run(() => window.spennBack());
    await g.run(() => {
      const w = window.game.probe.wd;
      w.plate = 0;
      w.state = 'over';
      w.events.push({ t: 'over' });
    });
    await until(g, 'over', 8);
    await g.pass(0.4);
    await page('the result');
    // Somebody new comes on: the slip of paper is on the screen, and not in front of the one it is about.
    await g.run(() => window.game.jump(7, {}, 'vanlig', 11));
    is(await until(g, 'act', 7), `${name}: act 7`);
    let slip = null;
    for (let i = 0; i < 30 && !slip; i++) {
      await g.pass(0.2);
      slip = (await words(g, '.fresh p'))[0] ?? null;
    }
    await g.pass(1.2);
    is(slip === (lang === 'no' ? PUFF : PUFF_EN), `${name}: somebody new comes on, and one is told about him`, slip);
    await page('that');
    const over = await g.run(() => {
      const G = window.game,
        a = G.probe.wd.actors.find((q) => q.kind === 'pysen'),
        [, y] = G.th.onScreen(new G.title.group.position.constructor(a.x, a.y, a.z)),
        r = document.querySelector('.fresh').getBoundingClientRect();
      return [y, r.top, r.bottom].map(Math.round);
    });
    is(over[0] < over[1] || over[0] > over[2], `${name}: which does not hide his face`, over);
    // An evening on tour: what they wish for, and a paper with as much in it as there can be.
    await g.run(() => window.game.toMenu());
    await g.pass(1.2);
    await g.run(() => window.game.travel({ place: 'sweets', night: 2 }));
    await g.pass(1);
    await page('the playbill');
    await until(g, 'act', 9);
    await g.pass(0.5);
    await page('an act on tour');
    await g.run(() => window.spennBack());
    await page('the pause there');
    await g.run(() => window.spennBack());
    await g.run(() => {
      const w = window.game.probe.wd;
      w.act.n = 3;
      w.act.cues = [];
      w.actors = [];
      w.score = 123456;
      w.quiet = 0.89;
      window.game.saved.set.calm = true; // nobody bows
    });
    is(await until(g, 'over', 12), `${name}: it is won`, await see(g));
    await g.pass(0.5);
    await page('the paper there');
    is(
      (await words(g, '.page .got')).length >= 1,
      `${name}: with the news of what was won`,
      await words(g, '.page .got'),
    );
    is(!g.errors.filter((e) => !/KHR_parallel/.test(e)).length, `${name}: no errors`, g.errors);
    await g.close();
  }
  is(peeps.includes(true) && peeps.includes(false), 'there is room on some of them, and not on all', peeps);
}
/** What goes wrong is written down, and can be read and copied; one picture that comes to nothing is not the end, and none at all is a
 *  new beginning. */
async function trouble() {
  const run = {
      v: 1,
      mode: 'vanlig',
      act: 4,
      score: 900,
      plate: 3,
      perks: {},
      seed: 5,
      hits: 9,
      shots: 13,
      kos: 7,
      bestStreak: 3,
      time: 90,
    },
    g = await lab({
      w: 360,
      h: 640,
      q: 'low',
      save: { v: 1, set: { ...set, lang: 'en' }, seen: ['vanlig', 'bun'], runs: { vanlig: run } },
    }),
    boot = () => words(g, '#boot:not(.done) .say, #boot:not(.done) button');
  await g.p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  // From here on the page has its own clock, as when somebody plays.
  const go = () =>
    g.run(() => {
      window.__lab = false;
      window.game.frame(performance.now());
    });
  await go();
  await g.run(() => {
    const G = window.game,
      step = G.step;
    let n = 0;
    G.step = function (...a) {
      if (++n === 4) throw new TypeError('one bad picture');
      return step.apply(this, a);
    };
  });
  const t = await g.run(() => window.game.t);
  await g.p.waitForFunction((t) => window.game.t > t + 0.5, t, { timeout: 20000 });
  is(await g.run(() => window.game.failed === 0 && !!window.ready), 'one bad picture, and the game goes on');
  await g.p.click('.gear');
  await g.p.click('.page summary:has-text("not working")');
  const told = (await words(g, '.page pre'))[0] ?? '';
  is(
    /^Spenn Teater \d+\.\d+\.\d+ · 20/.test(told) &&
      /low ×/.test(told) &&
      /menu\n  TypeError: one bad picture\n  \S/.test(told),
    'and it is written down, with the phone it was on',
    told,
  );
  is(!/https?:|127\.0\.0/.test(told), 'but not where the page lies', told);
  await g.p.click('.page button:has-text("Copy")');
  await g.p.waitForSelector('.page button:has-text("Copied!")', { timeout: 5000 });
  is(
    await g.run(async () => (await navigator.clipboard.readText()) === document.querySelector('.page pre').textContent),
    'one tap copies it',
  );
  await g.p.click('.page summary:has-text("Privacy")');
  is((await words(g, '.page')).join().includes('collects nothing about you'), 'what is kept about whom');
  await g.p.click('.page summary:has-text("Credits")');
  await g.p.click('.page button:has-text("Licences")');
  await g.p.waitForSelector('.page h2:has-text("Licences")');
  const law = (await words(g, '.page pre'))[0] ?? '';
  is(
    [
      'three.js authors',
      'Permission is hereby granted, free of charge',
      'SIL OPEN FONT LICENSE',
      'Kevin MacLeod',
    ].every((s) => law.includes(s)),
    'the licences, word for word',
    law.slice(0, 300),
  );
  // Now nothing works any more.
  const never = () =>
    g.run(() => {
      window.old = true;
      window.game.step = () => {
        throw new Error('for ever');
      };
    });
  await never();
  await g.p.waitForFunction(() => !window.old && window.ready === true, null, { timeout: 60000 });
  is(
    (await g.run(() => window.game.probe.state)) === 'menu' && /for ever/.test(await g.run(() => window.game.report())),
    'when nothing comes any more, it begins again',
  );
  await go();
  await never();
  await g.p.waitForSelector('#boot:not(.done) button', { timeout: 20000 });
  is(
    (await boot()).join() === 'Something went wrong. Your run is saved.,Try again',
    'and if that was no help, it says so',
    await boot(),
  );
  await g.p.addInitScript(() => {
    window.told = [];
    window.moves = new Set();
    window.glances = new Set();
    new MutationObserver(() => {
      const s = document.querySelector('#boot .say')?.textContent;
      if (s && s !== window.told.at(-1)) window.told.push(s);
      window.glances.add(document.querySelector('#boot .peepers')?.dataset.look ?? '');
      if (!window.ready)
        for (const a of document.getAnimations()) window.moves.add(a.animationName ?? a.transitionProperty);
    }).observe(document, { childList: true, subtree: true, characterData: true, attributes: true });
  });
  await g.p.click('#boot button');
  await g.p.waitForFunction(() => !window.old && window.ready === true, null, { timeout: 60000 });
  is(true, 'and one can try again');
  const read = await g.run(() => window.told);
  is(
    read.length && read.every((s) => s.length > 8 && s.includes('…')) && new Set(read).size === read.length,
    'while one waits one reads what they are up to in there',
    read,
  );
  // What moves by itself has the phone draw all the time, and everything takes longer: twice as long here, five times on a phone.
  const [moves, glances] = await g.run(() => [[...window.moves], [...window.glances]]);
  is(!moves.length && glances.length > 1, 'and two eyes look about, but nothing moves by itself', [moves, glances]);
  const other = g.errors.filter((e) => !/KHR_parallel|one bad picture|for ever/.test(e));
  is(!other.length, 'nothing else went wrong', other);
  await g.close();
}
if (part === 'tour') {
  await road();
  await places();
  await quick();
}
/** Off on tour from the menu: an evening that goes well, one that does not, and what comes of three good ones. */
async function road() {
  const run = {
      v: 1,
      mode: 'vanlig',
      act: 4,
      score: 900,
      plate: 2,
      perks: {},
      seed: 5,
      hits: 9,
      shots: 13,
      kos: 7,
      bestStreak: 3,
      time: 90,
      no: 3,
      day: 0,
      tally: {},
    },
    g = await lab({
      q: 'low',
      save: {
        v: 1,
        set: { ...set, calm: false },
        seen: ['vanlig', 'bun'],
        plays: 3,
        best: { vanlig: { score: 5000, act: 5 } },
        runs: { vanlig: run },
      },
    }),
    S = async () => (await see(g)).saved,
    gig = () =>
      g.run(() => {
        const w = window.game.probe.wd;
        return [w.gig?.place, w.gig?.night, w.act.n].join(' ');
      }),
    /** Everybody is off, and the act is over. */
    off = (o = {}) =>
      g.run((o) => {
        const w = window.game.probe.wd;
        Object.assign(w, o);
        w.act.cues = [];
        w.actors = [];
        w.shots = [];
        w.quiet = 0.89;
      }, o),
    /** The whole show, from where the first act begins. */
    show = async (o) => {
      for (let n = 1; n <= 3; n++) {
        if (!(await until(g, 'act', 9))) return `act ${n} does not begin: ${(await see(g)).state}`;
        await g.pass(0.4);
        await off(n === 3 ? o : {});
        if (n === 3) return (await until(g, 'bows', 9)) ? '' : `nobody bows: ${(await see(g)).state}`;
        if (!(await until(g, 'choose', 9))) return `no signs after act ${n}: ${(await see(g)).state}`;
        await g.pass(1.4);
        const q = await g.run(() => window.game.probe.signs[0]);
        await tap(g, q.x, q.y);
        await g.pass(0.3);
      }
      return '';
    };
  await g.pass(1.2);
  is(
    (await words(g, '.menu .go .ticket')).map((x) => x.replace('!', '')).join() ===
      'Fortsett fra akt 4,Dagens utfordring,Ny runde,Turné',
    'the menu has the tour, beside the run that waits',
    await words(g, '.menu .go .ticket'),
  );
  is((await words(g, '.menu .trip .dot')).join() === '!', 'and it is new', await words(g, '.menu .trip *'));
  await g.p.click('.menu .trip');
  await g.pass(0.5);
  const stops = () =>
    g.p.$$eval('.stop', (l) =>
      l.map((e) => `${e.querySelector('b').textContent.replaceAll('\u00ad', '')}${e.matches('.shut') ? ' shut' : ''}`),
    );
  is(
    (await stops()).join() ===
      'Samfunnshuset,Skogteateret shut,Ferga shut,Gruva shut,Karamellfabrikken shut,Månen shut,Slottet shut',
    'the road: seven places, and the first one is open',
    await stops(),
  );
  is(
    (await g.p.$$('.stop .wagon')).length === 1 && (await g.p.$$('.stop.here .wagon')).length === 1,
    'the wagon stands there',
  );
  is(
    (await words(g, '.facts b')).join() === '0 av 21,0 av 21' && (await g.p.$$('.cloths .cloth.shut')).length === 7,
    'nothing is won yet',
    await words(g, '.facts *'),
  );
  // One that is shut says what opens it.
  await g.p.click('.stop:nth-of-type(3)');
  is(
    (await words(g, '.page .lead')).some((x) => /Skogteateret/.test(x)) && !(await g.p.$$('button.night')).length,
    'one may look at a place that is shut',
    await words(g, '.page *'),
  );
  await g.run(() => window.spennBack());
  await g.p.click('.stop:nth-of-type(1)');
  is(
    (await words(g, '.night b')).join() === 'Loddens store luketrøbbel,Prikkene kommer,Bingokveld med Klumpen' &&
      (await g.p.$$('button.night')).length === 1,
    'three evenings at the hall, and Friday is open',
    await words(g, '.night *'),
  );
  is(
    (await words(g, '.night p'))[0] === 'Publikum roper: Send 3 monstre rett i kjelleren!',
    'one sees what they would like to see',
    await words(g, '.night p'),
  );
  await g.p.click('button.night');
  is(await until(g, 'act', 9), 'off one goes');
  is((await gig()) === 'hall 0 1', 'to the hall on a Friday', await gig());
  await g.pass(0.4);
  let s = await S();
  is(s.runs.vanlig?.act === 4 && s.runs.vanlig.score === 900, 'the run that waits is still there', s.runs);
  is(
    (await words(g, '.hud .wish, .hud .want')).length > 0 || (await g.p.$$('.hud .medal')).length > 0,
    'what they wish for is on the screen',
    await g.run(() => document.querySelector('.hud').innerHTML.slice(0, 600)),
  );
  // ---- the lever
  const e = await g.run(() => {
    const w = window.game.probe.wd,
      t = w.things.find((x) => x.kind === 'spak'),
      [x, y] = window.game.th.onScreen(new window.game.title.group.position.constructor(t.x, t.y, t.z));
    return { x, y };
  });
  is(e.x > 0 && e.x < 412 && e.y > 0 && e.y < 892, 'the lever is in the picture', e);
  // ---- the pause says what this is
  await g.run(() => window.spennBack());
  is(
    (await words(g, '.page .eyebrow')).join().includes('Samfunnshuset · Fredag') &&
      (await words(g, '.page .lead'))[0].startsWith('Akt 1 av 3') &&
      (await words(g, '.page .task')).length === 1,
    'the pause says where one is, and what they wish for',
    await words(g, '.page *'),
  );
  await g.p.click('.page .main');
  await g.pass(0.3);
  // ---- it goes well: all of the buns, and what they had wished for
  await g.run(() => (window.game.probe.wd.tally.trap = 3));
  const how = await show({});
  is(!how, 'three acts, with two signs to choose in between, and then they bow', how);
  is(!(await words(g, '.page')).length, 'there is no page in front of it');
  await tap(g, 200, 400);
  is(await until(g, 'over', 14), 'and then comes the paper', await see(g));
  await g.pass(1.5);
  s = await S();
  is(
    s.tour.vanlig.dice[0] === 6 && s.tour.lett.dice[0] === 0 && s.tour.vanlig.top[0] >= 0,
    'a six is a six',
    s.tour.vanlig,
  );
  is(
    (await words(g, '.page .marks p')).join() ===
      'Alle tre aktene er spilt,Alle bollene ligger der ennå,Send 3 monstre rett i kjelleren' &&
      (await g.p.$$('.marks .yes')).length === 3,
    'three marks',
    await words(g, '.page .marks *'),
  );
  const news = await words(g, '.page .got');
  is(
    news.some((x) => x.includes('Skogteateret')) && news.some((x) => x.includes('Terningkast seks')),
    'the next place is open, and there is a medal',
    news,
  );
  is(
    s.runs.vanlig?.act === 4 && s.best.vanlig.score === 5000 && s.best.vanlig.act === 5 && s.gig === 0,
    'neither the run that waits nor the record has changed',
    [s.runs, s.best],
  );
  is(s.news.includes('t1') && s.won.six > 0, 'it is remembered', [s.news, s.won]);
  // ---- on to the next evening, and there it goes wrong
  is(
    (await words(g, '.page .main'))[0].includes('lørdag'),
    'the ticket goes on to Saturday',
    await words(g, '.page .ticket'),
  );
  await g.p.click('.page .main');
  is(await until(g, 'act', 9), 'Saturday');
  is((await gig()) === 'hall 1 1', 'at the same place', await gig());
  await g.pass(0.5);
  await g.run(() => {
    const w = window.game.probe.wd;
    w.plate = 0;
    w.stolen = 3;
    w.state = 'over';
    w.events.push({ t: 'over' });
  });
  is(await until(g, 'over', 12), 'the buns are gone');
  await g.pass(1.5);
  s = await S();
  is(s.tour.vanlig.dice[1] === 1, 'a one, for the first act', s.tour.vanlig.dice);
  is(
    (await words(g, '.page .main'))[0] === 'Prøv igjen' && !(await words(g, '.page .got')).length,
    'one may try again',
    await words(g, '.page *'),
  );
  // ---- three good evenings: a sling of one's own
  for (const night of [1, 2]) {
    await g.run((night) => window.game.travel({ place: 'hall', night }), night);
    const w = await show({ stolen: 1, plate: 2 });
    is(!w, `evening ${night + 1}`, w);
    await tap(g, 200, 400);
    await until(g, 'over', 14);
    await g.pass(1);
  }
  s = await S();
  is(
    s.tour.vanlig.dice.slice(0, 3).join() === '6,4,4' && s.sling === 1 && s.news.includes('s1'),
    'three good evenings give a sling, and it is on at once',
    [s.tour.vanlig.dice, s.sling, s.news],
  );
  is(
    (await words(g, '.page .got')).some((x) => x.includes('Festspretterten')),
    'which the paper tells of',
    await words(g, '.page .got'),
  );
  await g.p.click('.page .ticket:has-text("Turné")');
  await g.pass(1.2);
  is(
    (await see(g)).state === 'menu' && (await stops()).filter((x) => x.endsWith('shut')).length === 5,
    'back on the road, two places are open',
    await stops(),
  );
  is(
    (await words(g, '.stop .dot')).length === 1 && (await words(g, '.cloths .dot')).length === 1,
    'the news have a dot',
    [await words(g, '.stop .dot'), await words(g, '.cloths .dot')],
  );
  const worn = () => g.run(() => [window.game.saved.sling, window.game.th.sling.worn ?? -1].join());
  await g.p.click('.cloths .cloth:nth-child(1)');
  await g.pass(0.3);
  is((await S()).sling === 0, 'one may take the old one again', [await worn(), (await S()).sling]);
  await g.p.click('.cloths .cloth:nth-child(2)');
  await g.pass(0.3);
  is((await S()).sling === 1, 'and the new one', await worn());
  // ---- and away from it all
  is(await g.run(() => window.spennBack()), 'back');
  await g.pass(0.4);
  is(
    !(await words(g, '.page')).length && (await words(g, '.menu .go .main'))[0] === 'Fortsett fra akt 4',
    'in the menu the old run waits as it did',
    await words(g, '.menu .go *'),
  );
  is(!(await words(g, '.menu .trip .dot')).length, 'and what one has seen is no longer new', (await S()).news);
  // To give up in the middle costs nothing.
  await g.run(() => window.game.travel({ place: 'woods', night: 0 }));
  await until(g, 'act', 9);
  await g.pass(0.4);
  is((await gig()) === 'woods 0 1', 'in the woods', await gig());
  await g.run(() => window.spennBack());
  await g.p.click('.page .pair .ticket:nth-child(2)');
  await g.pass(1.2);
  s = await S();
  is(
    (await see(g)).state === 'menu' && s.tour.vanlig.dice[3] === 0 && s.runs.vanlig?.act === 4 && s.gig === 3,
    'gone home early: nothing is written, and the wagon stands there next time',
    [s.tour.vanlig.dice, s.runs, s.gig],
  );
  await calm(g);
  await g.close();
}
/** Every place: what is painted there and what there is about it is up, and nothing had to be made ready while one looks. */
async function places() {
  const g = await lab({ w: 320, h: 640, q: 'low', save: { v: 1, set, seen: ['vanlig', 'bun'], plays: 3 } }),
    WHAT = {
      hall: (w) => w.things.some((t) => t.kind === 'spak'),
      woods: (w) => w.act.twist.includes('storm'),
      ferry: (w) => Math.abs(w.heel) > 0.03,
      mine: (w) => w.dark,
      sweets: (w) => Math.abs(w.buns.x) > 0.1,
      moon: (w) => w.moon,
      castle: (w) => !w.act.twist.length,
    },
    seen = [];
  await g.pass(0.5);
  for (const [i, [place, f]] of Object.entries(WHAT).entries()) {
    const night = i % 3;
    await g.run(([place, night]) => window.game.tour({ place, night }), [place, night]);
    await g.play(4.5, { think: 0.3, rest: 0.15 });
    await g.run(() => window.game.show());
    const r = await g.run(
      ([f]) => {
        const w = window.game.probe.wd;
        return [new Function('w', `return (${f})(w)`)(w), w.shotsFired, window.game.mounted];
      },
      [f.toString()],
    );
    is(r[0] && r[1] > 2, `${place}: what there is about it is there`, r);
    seen.push(r[2]);
  }
  is(new Set(seen).size === 7, 'seven different sets', seen);
  // The bosses at the castle, and those who bow.
  for (const [night, n] of [
    [0, 3],
    [1, 3],
    [2, 3],
  ]) {
    await g.run(([night, n]) => window.game.tour({ place: 'castle', night }, n), [night, n]);
    await g.play(3, { think: 0.3, rest: 0.15 });
    await g.run(() => {
      window.game.show();
      const w = window.game.probe.wd;
      w.act.cues = [];
      w.actors = [];
      w.quiet = 0.89;
    });
    is(await until(g, 'bows', 9), `the castle, evening ${night + 1}: they bow`, await see(g));
    for (let t = 0; t < 7 && (await see(g)).state === 'bows'; t += 0.5) {
      await g.pass(0.5);
      await g.run(() => window.game.show());
    }
    is(await until(g, 'over', 9), 'and go', await see(g));
  }
  for (let i = 0; i < 8; i++) {
    await g.run((i) => window.game.th.sling.dress(i), i);
    await g.pass(0.1);
    await g.run(() => window.game.show());
  }
  await calm(g);
  await g.close();
}
/** Into the play further on: for those who have been there, with a bag. */
async function quick() {
  const g = await lab({
      q: 'low',
      lang: 'en',
      save: {
        v: 1,
        set: { ...set, lang: 'en' },
        seen: ['vanlig', 'bun'],
        plays: 9,
        best: { vanlig: { score: 9000, act: 13 }, lett: { score: 10, act: 3 } },
      },
    }),
    bags = () => words(g, '.bag b:first-child');
  await g.pass(1.2);
  is(
    (await words(g, '.menu .go .ticket')).map((x) => x.replace('!', '')).join() ===
      'Daily challenge,Quick start,On tour',
    'whoever has been far may begin further on',
    await words(g, '.menu .go .ticket'),
  );
  await g.p.click('.menu .ticket:has-text("Quick start")');
  await g.pass(0.4);
  const from = () =>
    g.p.$$eval('.from button', (l) =>
      l.map(
        (e) =>
          `${e.textContent}${e.getAttribute('aria-disabled') === 'true' ? ' shut' : ''}${e.getAttribute('aria-checked') === 'true' ? ' *' : ''}`,
      ),
    );
  is((await from()).join() === 'Act 1,Act 6,Act 11 *,Act 16 shut', 'as far on as one may', await from());
  is((await bags()).join() === 'The Pastry Cook,The Sharpshooter,The Head Chef', 'three bags', await bags());
  await g.p.click('.from button:nth-child(4)', { force: true });
  is(
    (await words(g, '.page .lead')).some((x) => /18/.test(x) && /16/.test(x)),
    'what is shut says what opens it',
    await words(g, '.page .lead'),
  );
  await g.p.click('.from button:nth-child(2)');
  await g.p.click('.bag:nth-child(2)');
  is((await words(g, '.page .main'))[0].includes('6'), 'from act six', await words(g, '.page .ticket'));
  await g.p.click('.page .main');
  is(await until(g, 'act', 9), 'off it goes');
  const s = await see(g);
  is(
    s.act === 6 && s.perks === 5 && s.score === 0 && (await g.run(() => window.game.probe.wd.from)) === 6,
    'act six, with five upgrades and no points',
    s,
  );
  is(s.saved.runs.vanlig?.from === 6, 'and that is what waits', s.saved.runs);
  // In Easy she has not been far enough.
  await g.run(() => window.spennBack());
  await g.p.click('.page .pair .ticket:nth-child(2)');
  await g.pass(1.2);
  await g.p.click('.menu .ticket:has-text("New run")');
  await g.pass(0.4);
  is(
    (await words(g, '.page .lead'))[0] === 'Your run in act 6 will be lost.' && (await from()).length === 4,
    'a new one asks first, and offers the same',
    await words(g, '.page *'),
  );
  await g.run(() => window.spennBack());
  await g.p.click('.modes button:nth-child(1)');
  await g.pass(0.3);
  is(
    !(await words(g, '.menu .go .ticket')).some((x) => /Quick start/.test(x)),
    'in Easy it is not there yet',
    await words(g, '.menu .go .ticket'),
  );
  await calm(g);
  await g.close();
}
if (part === 'house') {
  const { readdirSync, readFileSync } = await import('node:fs'),
    index = JSON.parse(readFileSync('src/audio/made.json', 'utf8')),
    files = readdirSync('dist/sfx').filter((f) => f.endsWith('.mp3')).length,
    count = (l) => l.reduce((s, [, f]) => s + Object.keys(f).length, 0),
    silly = Object.entries(index).filter(([k]) => k.endsWith('_x')),
    base = Object.entries(index).filter(([k]) => !k.endsWith('_x')),
    made = count(base),
    g = await lab({ w: 320, h: 640, dpr: 0.5, q: 'low' });
  await g.pass(0.5);
  // ---- the sounds lie ready, and each piece is cut where it should be
  // (Beside what is always there: the silly half of those who are on, or were on not long ago.)
  const fetched = (who = []) =>
    g.run(
      async ([n, many, who]) => {
        const S = window.game.snd,
          t = performance.now();
        S.wake();
        if (who.length) S.cast(who);
        const want = n + [...S.heard].reduce((s, c) => s + (many[`${c}_x`] ?? 0), 0);
        while (S.bufs.size !== want && performance.now() - t < 20000)
          await new Promise((k) => {
            const m = new MessageChannel();
            m.port1.onmessage = () => k();
            m.port2.postMessage(0);
          });
        return [S.bufs.size - want, S.heard.size, who.every((c) => S.heard.has(c))];
      },
      [made + files, Object.fromEntries(silly.map((q) => [q[0], count([q])])), who],
    );
  const had = await fetched();
  is(
    had[0] === 0 && had[1] === 8,
    `${made} made sounds and ${files} recorded ones, and the voices of those who peek`,
    had,
  );
  const loops = [.../LOOPS = \[(.*?)\]/.exec(readFileSync('src/audio/made.ts', 'utf8'))[1].matchAll(/'(.*?)'/g)].map(
    (m) => m[1],
  );
  const heard = (l) =>
    g.run(
      ([index, loops]) => {
        const S = window.game.snd,
          out = [];
        for (const [, f] of index)
          for (const [k, [, , loud]] of Object.entries(f)) {
            const c = S.bufs.get(k),
              d = c.b.getChannelData(0),
              R = c.b.sampleRate,
              rms = (a, b) => {
                let s = 0;
                const i0 = Math.max(0, Math.round(a * R)),
                  i1 = Math.min(d.length, Math.round(b * R));
                for (let i = i0; i < i1; i++) s += d[i] * d[i];
                return Math.sqrt(s / Math.max(1, i1 - i0)) / loud;
              },
              round = loops.includes(k),
              l = [
                rms(c.at, c.at + c.len),
                round ? 0 : rms(c.at - 0.04, c.at - 0.006),
                round ? 0 : rms(c.at + c.len + 0.02, c.at + c.len + 0.06),
              ];
            if (Math.abs(l[0] - 1) > 0.12 || l[1] > 0.04 || l[2] > 0.06) out.push([k, ...l.map((x) => +x.toFixed(3))]);
          }
        return out;
      },
      [l, loops],
    );
  const wrong = await heard(base);
  is(!wrong.length, 'each is as loud as it was made, with silence before and after', wrong.slice(0, 6));
  // ---- the silly half of a voice comes with whoever has it, and is forgotten again when others take the stage
  const got = [];
  for (let i = 0; i < silly.length; i += 7) {
    const l = silly.slice(i, i + 7);
    got.push(await fetched(l.map(([k]) => k.slice(0, -2))));
    wrong.push(...(await heard(l)));
  }
  // (There is room for nine: the last ones who were there before may stay.)
  is(
    got.every(([d, n, all]) => !d && n <= 9 && all) && !wrong.length,
    `${count(silly)} silly ones, fetched when they are wanted`,
    [got, wrong.slice(0, 6)],
  );
  // ---- the scenery is changed where nobody sees it
  await g.run(() => {
    const G = window.game;
    G.jump(2, {}, 'vanlig', 5);
    const w = G.probe.wd;
    w.act.cues.length = 0;
    for (const a of w.actors) a.gone = true;
  });
  const chink = await g.run(() => {
    const G = window.game,
      was = G.mounted;
    for (let i = 0; i < 1200 && G.mounted === was; i++) {
      G.pass(1 / 60, 1 / 60);
      window.__tick(1 / 60);
    }
    return G.mounted === was ? 'never changed' : G.th.stage.curtain.open.x;
  });
  is(chink <= 0, 'the next scenery goes up behind a curtain without a chink', chink);
  // ---- one sees in from the side when the phone is turned a little, and not in calm pictures
  await g.p.context().grantPermissions(['accelerometer', 'gyroscope', 'magnetometer']);
  const phone = await g.p.context().newCDPSession(g.p),
    turn = async (gamma) => {
      await phone.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: 50, gamma });
      const want = -Math.cos((50 * Math.PI) / 180) * Math.sin((gamma * Math.PI) / 180);
      await g.p.waitForFunction((want) => Math.abs((window.game.th.eye.tilt.up?.[0] ?? 9) - want) < 1e-3, want);
      await g.pass(0.4);
      return g.run(() => window.game.th.eye.cam.position.x);
    },
    straight = await turn(0),
    right = await turn(18);
  await g.run(() => (window.game.th.soft = true));
  await g.pass(0.5);
  const still = await turn(-18);
  await g.run(() => (window.game.th.soft = false));
  await g.pass(0.2);
  const left = await turn(-18);
  await turn(0);
  is(
    right < straight - 0.5 && left > straight + 0.5 && still === 0,
    'the picture follows how the phone is held, and not when it is to be calm',
    { straight, right, left, still },
  );
  // ---- what is put up is taken down again: every set, every boss, twice round
  const held = [];
  for (let r = 0; r < 3; r++) {
    for (const n of [1, 3, 6, 8, 5, 10, 15]) {
      await g.run((n) => window.game.jump(n, { cherry: 1, pie: 1, ice: 1 }, 'vanlig', n * 7), n);
      await g.play(1.4, { think: 0.12, rest: 0.1 });
      await g.run(() => window.game.show());
    }
    await g.run(() => window.game.toMenu());
    await g.pass(2.5);
    held.push(
      await g.run(() => {
        window.game.show();
        const { geometries, textures } = window.game.r.info.memory;
        return `${geometries} shapes, ${textures} pictures`;
      }),
    );
  }
  is(held[1] === held[2], 'nothing piles up on the graphics card', held);
  await calm(g);
  await g.close();
  await trouble();
  // ---- the doors open on a picture that is finished, by the real clock and without a graphics card
  const s = await serve(),
    b = await launch(),
    p = await b.newPage({ viewport: { width: 320, height: 640 } });
  await p.addInitScript(() => {
    const seen = (window.seen = []),
      look = () => {
        seen.push([performance.now(), !!window.ready, document.querySelectorAll('.lamps .on').length]);
        requestAnimationFrame(look);
      };
    requestAnimationFrame(look);
    window.linked = [];
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (x) {
      if (window.ready) window.linked.push(window.game.probe.wd.act?.n ?? 0);
      return link.call(this, x);
    };
  });
  await p.goto(s.url);
  await p.waitForFunction(
    () => window.ready === true && window.seen.at(-1)[0] > window.seen.find((x) => x[1])?.[0] + 6500,
    null,
    {
      timeout: 90000,
    },
  );
  const [stop, lamps] = await p.evaluate(() => {
    const l = window.seen,
      at = l.findIndex((x) => x[1]);
    return [
      Math.round(Math.max(...l.slice(at).map((x, i) => x[0] - l[at + i - 1][0]))),
      [...new Set(l.slice(0, at).map((x) => x[2]))],
    ];
  });
  // (It was six seconds once. A phone that has to wait five for an answer says that the app does not answer.)
  is(stop < 2000, 'the doors do not open on a picture that stands still', `${stop} ms`);
  is(lamps.filter((n) => n > 6).length > 1, 'one lamp after the other is lit until the last moment', lamps);
  // (Each would be felt as a jerk. Here the card has been told a little at a time, as on a phone; the other pages do it in one go.)
  const late = await p.evaluate(async () => {
    const G = window.game;
    G.r.setSize(40, 80, false);
    for (const n of [1, 2, 3, 5, 6, 8, 10, 13, 15, 20]) {
      G.jump(n, { cherry: 1, pie: 1, ice: 1, helium: 1 }, 'vanlig', n * 7);
      for (let i = 1; i <= 270; i++) {
        G.pass(1 / 30, 1 / 30);
        if (i % 15 === 0) G.probe.wd.release();
        if (i % 15 === 7) G.show();
      }
      await G.th.settled();
    }
    return window.linked;
  });
  is(late.length === 0, 'everything that is drawn in the acts was made ready before the doors opened', late);
  await p.close();
  // ---- a phone that takes its time to draw even the page one waits at is not asked for it all the time
  const idle = await b.newPage({ viewport: { width: 320, height: 640 } });
  await idle.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (window.ready ? raf(f) : setTimeout(() => raf(f), 300));
    window.changes = [];
    document.addEventListener('DOMContentLoaded', () =>
      new MutationObserver(() => window.changes.push(Math.round(performance.now()))).observe(
        document.querySelector('.peepers'),
        { attributes: true },
      ),
    );
  });
  await idle.goto(s.url);
  await idle.waitForFunction(() => window.ready === true, null, { timeout: 90000 });
  const gaps = await idle.evaluate(() => window.changes.slice(1).map((t, i) => t - window.changes[i]));
  is(!gaps.some((t) => t < 5000), 'the page one waits at does not take the power from what is to be got ready', gaps);
  await idle.close();
  // ---- some go out again while it loads, and it must not begin to play in their pocket
  const o = await b.newPage({ viewport: { width: 320, height: 640 } });
  await o.addInitScript(() => {
    // As in the app: there it may be heard before it is touched.
    window.SpennHost = { music: () => false };
    localStorage.setItem('spenn.teater.v1', JSON.stringify({ v: 1, joke: { n: 0, at: Date.now() } }));
    const { play } = HTMLMediaElement.prototype;
    window.played = [];
    HTMLMediaElement.prototype.play = function () {
      window.played.push(document.hidden);
      return play.call(this);
    };
    window.hide = (value) => {
      Object.defineProperty(document, 'hidden', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await o.goto(s.url);
  const early = await o.evaluate(() => {
    const was = [!!window.ready, window.spennBack()];
    window.hide(true);
    return was.join();
  });
  is(early === 'false,false', 'back while it loads: the app may close', early);
  await o.waitForFunction(() => window.ready === true, null, { timeout: 90000 });
  const alone = await o.evaluate(() => [window.played.length, window.game.gov.scale].join());
  is(alone === '0,1', 'nobody is there: no music, and nothing is learnt about the phone', alone);
  await o.evaluate(() => window.hide(false));
  await o.waitForFunction(() => window.played.length, null, { timeout: 10000 }).catch(() => {});
  is((await o.evaluate(() => window.played.join())) === 'false', 'and there it is when they are back');
  await b.close();
  s.close();
}
console.log(
  `${part}: ${bad ? `${bad} of ${n} failed` : `${n} checks passed`} (${((Date.now() - t0) / 1000).toFixed(0)} s)`,
);
process.exit(bad ? 1 : 0);
