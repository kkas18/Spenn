import { Dice } from '../src/core/math';
import { isBoss, RUSES, write } from '../src/sim/director';
import { SIDE } from '../src/sim/place';
import { dummy, scheme, screened } from '../src/sim/tricks';
import { Actor, Ev, Food, Mode, MODES, RUSE_KINDS, RuseKind } from '../src/sim/types';
import type { Creature } from '../src/actors/models';
import { STEP, World } from '../src/sim/world';
import { done, is, it, same } from './check';
import { at, Inside, run, seen, stage } from './stage';

/** What they have up their sleeves (sim/tricks.ts), one trick at a time. */
const KINDS = Object.keys(RUSES) as RuseKind[];
const of = (e: Ev[], now: string): number => e.filter((x) => x.t === 'ruse' && x.now === now).length;
/** Lets time pass until it is so. */
function until(w: World, ok: () => boolean, secs: number, each?: () => void): Ev[] {
  const e: Ev[] = [];
  for (let t = 0; t < secs && !ok(); t += STEP) {
    each?.();
    w.update(STEP);
    e.push(...w.drain());
  }
  is(ok(), `not after ${secs} s: ${w.actors.map((a) => `${a.kind} ${a.phase} ${a.ruse?.now ?? ''}`).join(', ')}`);
  return e;
}
/** Somebody on a rope at this height with a trick up its sleeve, or on its way in from the side. */
function sly(kind: RuseKind, who: Creature = 'lodden', x = 0, y = 6, mode: Mode = 'vanlig'): { w: World; a: Actor } {
  const { w, a: l } = stage([[who, x, y, 0]], mode),
    a = l[0]!;
  scheme(a, kind);
  a.nextGag = 999;
  return { w, a };
}
/** Looks the other way. */
const away = (w: World): void => {
  w.aim.on = false;
};
/** A throw at it, from where one stands. */
function hit(w: World, a: Actor, food: Food = 'tomat'): Ev[] {
  const e: Ev[] = [];
  w.next = food;
  w.reload = 0;
  at(w, a);
  is(w.release(), 'nothing went');
  away(w);
  for (let t = 0; t < 0.9 && w.shots.length; t += STEP) {
    w.update(STEP);
    e.push(...w.drain());
  }
  return e;
}

it('every act has its tricks, by those who know them, and none too early; with a boss there are none', () => {
  for (const m of MODES)
    for (let n = 1; n <= 40; n++)
      for (let s = 1; s <= 12; s++) {
        const { cues } = write(n, new Dice(s * 97 + n), m),
          l = cues.filter((c) => c.ruse);
        if (isBoss(n)) {
          same(l.length, 0, `tricks in act ${n}`);
          continue;
        }
        is(l.length >= 1 && l.length <= 5, `${l.length} tricks in act ${n}`);
        for (const c of l) {
          is(n >= RUSES[c.ruse!].from, `${c.ruse} in act ${n}`);
          is(RUSES[c.ruse!].by.includes(c.kind), `${c.kind} does ${c.ruse}`);
          is(c.n === 1 && !c.peek && !c.tower, `${c.ruse}: ${c.n} of them`);
        }
        is(cues.at(-1)!.ruse !== 'card', `act ${n} ends with one of cardboard`);
      }
});
it('each trick has an act of its own where it is sure to come', () => {
  for (const m of MODES)
    for (const k of KINDS)
      for (let s = 1; s <= 30; s++) {
        const n = RUSES[k].from;
        is(
          write(n, new Dice(s * 53 + n), m).cues.some((c) => c.ruse === k),
          `no ${k} in act ${n} (${m}, ${s})`,
        );
      }
});

// ------------------------------------------------------------ behind the bush

it('the bush comes nearer when nobody looks, and is a bush when somebody does', () => {
  const { w, a } = sly('screen', 'lodden', 2);
  same(a.phase, 'creep', 'it is');
  until(w, () => Math.abs(a.x) < SIDE - 0.4, 6);
  at(w, a);
  run(w, 0.05);
  same(a.ruse!.now, 'still', 'looked at');
  const x = a.x;
  run(w, 1.6);
  same(a.x, x, 'it has moved while one looked');
  // Beside it, but near enough for it to be on the safe side.
  at(w, a, 1.8);
  run(w, 0.3);
  same(a.x, x, 'it has moved while one looked beside it');
  away(w);
  run(w, 1.5);
  is(Math.abs(a.x) < Math.abs(x) - 0.4, `it stays at ${a.x.toFixed(2)}`);
});
it('left alone it gets to the buns, and off with one', () => {
  for (const m of MODES) {
    const { w, a } = sly('screen', 'lodden', -2, 6, m);
    let t = 0;
    const e = until(
      w,
      () => a.bun,
      14,
      () => (t += STEP),
    );
    is(t > 3.4, `after ${t.toFixed(1)} s already`);
    is(of(e, 'grab') === 1 && !screened(a), 'with the bush in its arms');
  }
});
it('it cannot be a bush for ever: it has to sneeze, and there it stands', () => {
  const { w, a } = sly('screen', 'klump', 2);
  until(w, () => Math.abs(a.x) < SIDE - 0.6, 6);
  let t = 0;
  const e = until(
    w,
    () => !screened(a),
    8,
    () => {
      at(w, a);
      t += STEP;
    },
  );
  is(t > 2.5 && t < 4.5, `it holds out for ${t.toFixed(1)} s`);
  is(of(e, 'sneeze') === 1 && of(e, 'burst') === 1, 'no sneeze');
  // And now it can be hit like anybody else.
  const f = hit(w, a);
  is(a.ko && f.some((x) => x.t === 'hit' && x.ko), 'it is still on its feet');
});
it('one throw for the bush and one for whoever is behind it; what is heavy takes both', () => {
  const { w, a } = sly('screen', 'lodden', 2);
  until(w, () => Math.abs(a.x) < 1.9, 8);
  const e = hit(w, a);
  is(
    e.some((x) => x.t === 'block' && x.by === 'screen'),
    'the bush stands',
  );
  is(!a.ko && !screened(a), 'and he is gone as well');
  is(
    e.some((x) => x.t === 'score' && x.label === 'lit'),
    'nobody says so',
  );
  hit(w, a);
  is(a.ko, 'he stands that');
  for (const food of ['melon', 'gull'] as const) {
    const q = sly('screen', 'lodden', 2);
    until(q.w, () => Math.abs(q.a.x) < 1.9, 8);
    hit(q.w, q.a, food);
    is(q.a.ko, `${food} is stopped by a bush`);
  }
});

// ------------------------------------------------------------ dead, but not very

it('he dies with a hand on his heart, lies there, has a look, and creeps off to the buns', () => {
  const { w, a } = sly('swoon', 'lodden', 1.1, 5);
  const e = hit(w, a);
  is(!a.ko && a.gag === 'ham', 'he does not play his part');
  is(
    e.some((x) => x.t === 'hit' && !x.ko),
    'and it does not show',
  );
  e.push(...until(w, () => a.ruse?.now === 'dead', 6));
  is(a.y < 0.7 && a.rx > a.ry * 1.3, `he lies at ${a.y.toFixed(2)}, ${a.rx.toFixed(2)} wide`);
  e.push(...until(w, () => a.ruse?.now === 'walk', 4));
  is(of(e, 'peep') === 1, 'without a look');
  const x = a.x;
  run(w, 1);
  is(Math.abs(a.x - 0.8) < Math.abs(x - 0.8) || a.z > 0.4, 'he does not get anywhere');
  // Looked at, he has never been so dead.
  at(w, a);
  run(w, 0.05);
  same(a.ruse!.now, 'dead', 'looked at he is');
  away(w);
  until(w, () => a.bun, 14);
  is(a.ry > 0.6 && Math.abs(a.y - a.foot) < 1e-6, 'and off he goes lying down');
});
it('hit once more he is off for good, and that counts double', () => {
  const { w, a } = sly('swoon', 'lodden', 0.4, 5);
  hit(w, a);
  until(w, () => a.ruse?.now === 'dead', 6);
  const was = w.score,
    e = hit(w, a),
    s = e.find((x) => x.t === 'score' && x.label === 'bluff');
  is(a.ko && s && s.t === 'score', 'nobody has seen through him');
  is(s.n === 40, `for ${s.n} points`);
  is(w.score > was, 'and nothing is earned');
  run(w, 0.4);
  is(a.y > a.foot, 'he does not take off');
  until(w, () => a.id < 0, 6);
});
it('while somebody looks he keeps still, until he has to giggle', () => {
  const { w, a } = sly('swoon', 'lodden', 0.4, 5);
  hit(w, a);
  until(w, () => a.ruse?.now === 'dead', 6);
  let t = 0;
  until(
    w,
    () => a.ruse?.now === 'caught',
    8,
    () => {
      at(w, a);
      t += STEP;
    },
  );
  is(t > 2.5 && t < 4, `after ${t.toFixed(1)} s`);
  until(w, () => a.phase === 'run', 3);
  is(a.ry > 0.6, 'he runs lying down');
});
it('what would fell an ox fells him too, and so does somebody who falls on him, and a rope that is shot off', () => {
  for (const food of ['melon', 'gull', 'chili'] as const) {
    const { w, a } = sly('swoon', 'lodden', 0, 5);
    hit(w, a, food);
    is(a.ko, `he gets away with ${food}`);
  }
  const { w, a } = stage([
    ['lodden', 0, 7.4, 0],
    ['lodden', 0, 4.8, 0],
  ]);
  scheme(a[1]!, 'swoon');
  hit(w, a[0]!);
  until(w, () => a[1]!.ko, 3);
  is(!a[1]!.ruse, 'and still has something up his sleeve');
});

// ------------------------------------------------------------ the flag

it('the white flag is meant: let it go and the house applauds', () => {
  const { w, a } = sly('truce', 'gele', 0.5, 6.5),
    was = w.score;
  at(w, a);
  const e = until(w, () => a.gag === 'flag', 2);
  away(w);
  e.push(...until(w, () => a.id < 0, 8));
  is(
    e.some((x) => x.t === 'score' && x.label === 'spared'),
    'nobody has seen it',
  );
  is(w.score > was && w.applause > 0, 'and it is worth nothing');
  is(!w.felled.size && !w.kos, 'it counts as one that was hit');
});
it('to hit it all the same is worth nothing, and the house lets one know; but not if the food was on its way already', () => {
  const { w, a } = sly('truce', 'lodden', 0.5, 6.5);
  w.applause = 0.5;
  at(w, a);
  until(w, () => a.gag === 'flag', 2);
  run(w, 0.6);
  const was = w.score,
    e = hit(w, a);
  is(a.ko, 'it stands there');
  is(e.some((x) => x.t === 'score' && x.label === 'shame') && of(e, 'shame') === 1, 'nobody says a word');
  same(w.score, was, 'points');
  is(w.applause < 0.5, 'and they like it');
  // Too late to do anything about it.
  const q = sly('truce', 'lodden', 0.5, 6.5);
  at(q.w, q.a);
  q.w.reload = 0;
  q.w.next = 'tomat';
  run(q.w, 0.26);
  is(q.w.release(), 'nothing went');
  const f = run(q.w, 0.8);
  is(q.a.ko && !f.some((x) => x.t === 'score' && x.label === 'shame'), 'that was not fair');
});
it('underpants are no flag: down it slides and laughs, unless one has seen through it', () => {
  const { w, a } = sly('bluff', 'lodden', 0.5, 6.5);
  at(w, a);
  const e = until(w, () => a.gag === 'flag', 2);
  away(w);
  e.push(...until(w, () => a.phase === 'run', 5));
  is(of(e, 'slide') === 1, 'it has not laughed');
  const q = sly('bluff', 'lodden', 0.5, 6.5);
  at(q.w, q.a);
  until(q.w, () => q.a.gag === 'flag', 2);
  run(q.w, 0.5);
  is(
    hit(q.w, q.a).some((x) => x.t === 'score' && x.label === 'bluff' && x.n === 40),
    'and that is worth nothing',
  );
});

// ------------------------------------------------------------ cardboard

it('one of cardboard hangs there like anybody, takes a tomato, and is worth nothing', () => {
  const { w, a } = sly('card', 'klump', 0.4, 5);
  same(w.pick(...seen(w, a))?.id, a.id, 'the sight is on');
  w.streak = 4;
  const was = w.score,
    e = hit(w, a);
  is(of(e, 'torn') === 1 && a.phase === 'fall', 'it hangs there still');
  same([w.score, w.streak, w.kos, w.tally.missed], [was, 4, 0, 0], 'points, hits in a row, monsters, misses');
  is(w.reload > 0.3, 'and the next one is there at once');
  until(w, () => a.id < 0, 9);
});
it('it takes nobody with it and nobody waits for it: when the last one is gone it comes down by itself', () => {
  const { w, a } = stage([
    ['lodden', 0.1, 7, 0],
    ['klump', 0, 5, 0],
    ['lodden', 0, 3, 0],
  ]);
  scheme(a[1]!, 'card');
  w.act.cues.length = 0;
  hit(w, a[1]!);
  run(w, 1.4);
  is(!a[2]!.ko, 'it has knocked somebody down');
  const q = stage([
    ['lodden', 1, 6, 0],
    ['lodden', -1, 6, 0],
  ]);
  scheme(q.a[1]!, 'card');
  q.w.act.cues.length = 0;
  q.w.act.cues.push({ kind: 'lodden', gap: 99, x: 0, n: 1, row: 0, peek: false, ruse: 'card' });
  hit(q.w, q.a[0]!);
  until(q.w, () => q.w.state === 'clear', 5);
  is(dummy(q.a[1]!) && q.a[1]!.phase !== 'hang', 'it still hangs there');
});
it('all the way down it falls flat on its face, and takes nothing', () => {
  const { w, a } = sly('card', 'lodden', 0.4, 2.2),
    plate = w.plate;
  const e = until(w, () => a.id < 0, 12);
  is(of(e, 'flop') === 1, 'it has got to its feet');
  same(w.plate, plate, 'buns');
});
it('when Abra is gone something may hang there still, but it is not he', () => {
  let left = 0;
  for (let s = 0; s < 24; s++) {
    const { w, a } = stage([['abra', 0, 5, 1]]),
      I = w as unknown as Inside & { dice: Dice; vanish(a: Actor): void };
    I.dice.seed(s * 31 + 1);
    const x = a[0]!.x;
    I.vanish(a[0]!);
    const c = w.actors.find((o) => dummy(o));
    is(Math.abs(a[0]!.x - x) > 0.5, 'he has not moved');
    if (!c) continue;
    left++;
    is(Math.abs(c.x - x) < 0.05 && c.rope !== a[0]!.rope && c.suit === a[0]!.suit, 'that is not what he looks like');
    until(w, () => c.id < 0, 9);
  }
  is(left > 8 && left < 20, `${left} times out of 24`);
});

it('left alone until there is nobody else, somebody has seen what it is; if it has only just come, nobody has', () => {
  for (const wait of [3, 0.5]) {
    const { w, a } = stage([
      ['lodden', 1, 6, 0],
      ['lodden', -1, 6, 0],
    ]);
    scheme(a[1]!, 'card');
    w.act.cues.length = 0;
    run(w, wait);
    const e = hit(w, a[0]!);
    e.push(...until(w, () => a[1]!.phase !== 'hang', 4));
    const seen = wait > 1 ? 1 : 0;
    same(e.filter((x) => x.t === 'score' && x.label === 'bluff').length, seen, `what is said after ${wait} s`);
    same([w.tally.wise, w.wise.get('card') ?? 0], [seen, seen], `what is counted after ${wait} s`);
  }
  // What Abra has left behind does not wait that long.
  const { w, a } = sly('card', 'abra', 0.4, 5);
  a.ruse!.T = 2;
  until(w, () => a.phase !== 'hang', 3);
  same(w.tally.wise, 1, 'his copy');
});

// ------------------------------------------------------------ all of them

it('while one looks at him somebody else comes on: nobody waits for a trick to be over', () => {
  // There is room for one at a time, and the next one is ready.
  const next = (w: World): void => {
      w.act.cap = 1;
      w.act.cues.length = 0;
      w.act.cues.push({ kind: 'lodden', gap: 0.5, x: 1.5, n: 1, row: 0, peek: false });
      (w as unknown as { cueT: number }).cueT = 0.5;
    },
    others = (w: World, a: Actor): number => w.actors.filter((q) => q !== a && !q.ko).length;
  for (const [kind, now] of [
    ['swoon', 'dead'],
    ['screen', 'still'],
    ['truce', 'flag'],
    ['bluff', 'flag'],
  ] as const) {
    const { w, a } = sly(kind, 'lodden', kind === 'screen' ? 2 : 0.4);
    if (kind === 'swoon') hit(w, a);
    else {
      if (kind === 'screen') until(w, () => Math.abs(a.x) < SIDE - 0.4, 6);
      at(w, a);
    }
    until(w, () => a.ruse?.now === now, 6);
    next(w);
    run(w, 1);
    is(!a.ko && others(w, a) === 1, `${kind}: nobody comes on`);
  }
  // As long as it hangs there like anybody else it takes up as much room as anybody else.
  const { w, a } = sly('truce', 'lodden', 0.4);
  away(w);
  next(w);
  run(w, 1);
  is(a.ruse?.now === 'wait' && !others(w, a), 'two at a time');
});
it('whoever sees through one has it counted, by its kind, and whoever is taken in has not', () => {
  const done: Partial<Record<RuseKind, World>> = {};
  {
    const { w, a } = sly('screen', 'lodden', 2);
    until(w, () => Math.abs(a.x) < 1.9, 8);
    same(w.tally.wise, 0, 'for looking at it');
    hit(w, a);
    done.screen = w;
  }
  {
    const { w, a } = sly('swoon', 'lodden', 0.4, 5);
    hit(w, a);
    until(w, () => a.ruse?.now === 'dead', 6);
    same(w.tally.wise, 0, 'for the first throw');
    hit(w, a);
    done.swoon = w;
  }
  {
    const { w, a } = sly('bluff', 'lodden', 0.5, 6.5);
    at(w, a);
    until(w, () => a.gag === 'flag', 2);
    run(w, 0.5);
    hit(w, a);
    done.bluff = w;
  }
  {
    const { w, a } = sly('truce', 'gele', 0.5, 6.5);
    at(w, a);
    until(w, () => a.gag === 'flag', 2);
    away(w);
    until(w, () => a.id < 0, 8);
    done.truce = w;
  }
  {
    const { w, a } = sly('card', 'lodden', 0.4, 5);
    a.ruse!.T = 2;
    until(w, () => a.id < 0, 20);
    done.card = w;
  }
  for (const k of RUSE_KINDS) same([done[k]!.tally.wise, [...done[k]!.wise]], [1, [[k, 1]]], k);
  // The flag that was meant, a bush that gets there, and cardboard that is shot at.
  const t = sly('truce', 'lodden', 0.5, 6.5);
  at(t.w, t.a);
  until(t.w, () => t.a.gag === 'flag', 2);
  run(t.w, 0.6);
  hit(t.w, t.a);
  const b = sly('screen', 'lodden', -2);
  until(b.w, () => b.a.bun, 14);
  const c = sly('card', 'lodden', 0.4, 5);
  hit(c.w, c.a);
  until(c.w, () => c.a.id < 0, 9);
  same([t.w.tally.wise, b.w.tally.wise, c.w.tally.wise], [0, 0, 0], 'taken in');
});
it('knocked over, frozen, in showtime and with the gong going: nobody gets stuck in a trick', () => {
  for (const kind of KINDS)
    for (const m of MODES)
      for (const what of ['nothing', 'show', 'gong', 'ice', 'pie', 'king'] as const) {
        const { w, a } = sly(kind, 'lodden', 1.2, 6, m);
        w.act.cues.length = 0;
        if (kind === 'screen') until(w, () => Math.abs(a.x) < 2.4, 9);
        if (kind === 'swoon') {
          hit(w, a);
          run(w, 2);
        }
        if (what === 'show') (w as unknown as Inside).party();
        if (what === 'gong') w.hush = 2.3;
        if (what === 'ice') hit(w, a, 'iskrem');
        if (what === 'pie') hit(w, a, 'pai');
        if (what === 'king') a.frozen = 2;
        until(w, () => a.id < 0 || a.phase === 'flee', 40);
        is([a.x, a.y, a.z, a.rx, a.ry].every(Number.isFinite), `${kind}: it is nowhere`);
      }
});
done();
