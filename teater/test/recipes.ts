import { done, is, it, same } from './check';
Object.assign(globalThis, { matchMedia: undefined });
import type { Creature } from '../src/actors/models';
import { Dice } from '../src/core/math';
import { PERKS, SPLASH } from '../src/sim/perks';
import {
  COOKS,
  DISH_IDS,
  girth,
  has,
  inDish,
  isDish,
  large,
  often,
  type Raw,
  RAWS,
  RECIPES,
  stout,
} from '../src/sim/recipes';
import { type Actor, type DishId, type Ev, type Food, MODES, type Offer } from '../src/sim/types';
import { World } from '../src/sim/world';
import { HANDS, play } from './bot';
import { at, run, stage } from './stage';

/** Two kinds of food that can be stirred together (sim/recipes.ts). */
const dishOf = (l: readonly Offer[]): DishId | undefined => l.find((k): k is DishId => isDish(k));
/** Somebody who has so much of these. */
function larder(seed: number, of: Partial<Record<Raw, number>>, dishes: DishId[] = []): World {
  const w = new World(seed);
  Object.assign(w.perks, of);
  w.dishes = dishes;
  return w;
}
/** On from one act to the next, as in the game. */
function on(w: World, k: Offer): void {
  const { n } = w.act;
  w.idle();
  w.act.n = n;
  w.take(k);
  w.idle();
  w.act.n = n + 1;
}
/** This dish, thrown at somebody. */
function serve(
  k: Food,
  list: [Creature, number, number, number][],
  level = 1,
  aim = 0,
  more: Partial<Record<Raw, number>> = {},
): { w: World; a: Actor[]; e: Ev[]; cold: number; hot: number } {
  const { w, a } = stage(list);
  if (isDish(k)) for (const s of RECIPES[k]) w.perks[s] = more[s] ?? level;
  w.next = k;
  w.reload = 0;
  at(w, a[aim]!);
  is(w.release(), 'nothing went');
  w.aim.on = false;
  const e: Ev[] = [];
  let [cold, hot] = [0, 0];
  for (let i = 0; i < 22; i++) {
    e.push(...run(w, 0.05));
    cold = Math.max(cold, ...w.actors.map((x) => x.frozen));
    hot = Math.max(hot, ...w.actors.map((x) => x.hot));
  }
  return { w, a, e, cold, hot };
}

it('any two of the five make a dish, and each dish is made of just those two', () => {
  const pairs = RAWS.flatMap((a, i) => RAWS.slice(i + 1).map((b) => [a, b].sort().join(' ')));
  same(DISH_IDS.map((k) => [...RECIPES[k]].sort().join(' ')).sort(), pairs.sort(), 'pairs');
  for (const k of DISH_IDS)
    same(
      RAWS.filter((s) => has(k, s)),
      RAWS.filter((s) => RECIPES[k].includes(s)),
      k,
    );
});
it('the cook suggests what can be made of what there is, one dish at a time, and each kind of food goes into one dish only', () => {
  let met = 0,
    asked = 0;
  for (let s = 1; s <= 160; s++) {
    const w = new World(s);
    for (let n = 1; n <= 24; n++) {
      w.act.n = n;
      const o = w.offer(),
        k = dishOf(o),
        used = w.dishes.flatMap((d) => RECIPES[d]),
        loose = RAWS.filter((x) => w.perks[x] && !used.includes(x));
      same(new Set(used).size, used.length, 'a kind of food in two dishes');
      same([o.length, new Set(o).size], [3, 3], 'three different ones');
      is(o.filter((x) => isDish(x)).length <= 1, 'two dishes at once');
      if (loose.length > 1) {
        asked++;
        met += Number(!!k);
      } else is(!k, `${k} out of ${loose.length}`);
      if (k)
        is(
          RECIPES[k].every((x) => loose.includes(x)),
          `${k} out of ${loose.join(', ')}`,
        );
      w.take(o[(s + n) % 3]!);
      w.plate = Math.min(w.plate, 5);
    }
    is(w.dishes.length <= 2, 'more than two dishes in one run');
  }
  is(Math.abs(met / asked - COOKS) < 0.06, `${met} of ${asked}`);
});
it('it is the same one when it is asked for again, and when the game has been put away in between', () => {
  for (let s = 1; s <= 60; s++) {
    const w = larder(s, { cherry: 1, pie: 2, melon: 1, chili: 1 });
    w.act.n = 6;
    const v = World.load(JSON.parse(JSON.stringify(w.save())));
    w.book = v.book = ['pizza', 'roll'];
    same([w.offer(), v.offer()], [w.offer(), w.offer()], `seed ${s}`);
  }
});
it('what nobody has tasted comes first; in the challenge of the day it is the same for all of them', () => {
  const book: DishId[] = ['puffs', 'roll', 'salad'],
    more = { cherry: 1, pie: 1, ice: 1, melon: 1 },
    seen = new Set<string>();
  for (let s = 1; s <= 200; s++) {
    const w = larder(s, more);
    w.act.n = 5;
    w.book = book;
    const k = dishOf(w.offer());
    if (k) {
      seen.add(k);
      is(!book.includes(k), `${k} again`);
    }
    w.book = DISH_IDS;
    const all = dishOf(w.offer());
    same(!!all, !!k, 'as often as before when all of them are known');
  }
  same([...seen].sort(), ['icecake', 'scoops', 'sorbet'], 'the others');
  for (let d = 20270101; d <= 20270128; d++) {
    const [a, b] = [World.of(d, 'vanlig'), World.of(d, 'vanlig')];
    for (const w of [a, b]) {
      Object.assign(w.perks, more);
      w.act.n = 5;
    }
    b.book = book;
    same(a.offer(), b.offer(), String(d));
  }
});
it('the first of them lies in the sling when the curtain goes up, also when the game has been put away', () => {
  for (const k of DISH_IDS) {
    const w = larder(3, { cherry: 1, pie: 1, ice: 1, melon: 1, chili: 1 });
    w.begin(3);
    on(w, k);
    same(w.next, k, 'while the curtain is down');
    const v = World.load(JSON.parse(JSON.stringify({ ...w.save(), act: 4 })));
    for (const x of [w, v]) {
      x.begin(4);
      same([x.next, x.dishes], [k, [k]], 'in the act');
      x.idle();
      same(x.next, 'tomat', 'and that was that');
    }
  }
});
it('it comes instead of the two, and no more rarely than either of them did', () => {
  for (const k of DISH_IDS)
    for (const level of [1, 2, 3]) {
      const w = larder(5, Object.fromEntries(RECIPES[k].map((s) => [s, level])), [k]),
        n = often(k, w.perks),
        got: Record<string, number> = {};
      w.begin(2);
      for (let i = 0; i < 120; i++) {
        const f = (w as unknown as { draw(): Food }).draw();
        got[f] = (got[f] ?? 0) + 1;
      }
      same(Object.keys(got).sort(), [k, 'tomat'].sort(), `${k}: what there is`);
      for (const s of RECIPES[k])
        is(n <= PERKS[s].every![level - 1]!, `${k} ${level}: every ${n}, ${s} came more often`);
      is(Math.abs(got[k]! - 120 / n) <= 2, `${k} ${level}: ${got[k]} of 120, every ${n}`);
    }
  // The others go on as before.
  const w = larder(5, { cherry: 1, pie: 1, ice: 1 }, ['puffs']);
  w.begin(2);
  const all = new Set(Array.from({ length: 60 }, () => (w as unknown as { draw(): Food }).draw()));
  same([...all].sort(), ['iskrem', 'puffs', 'tomat'], 'and the ice cream');
});
it('three small ones, one more for each star', () => {
  for (const k of DISH_IDS) {
    const { w } = stage([['klump', 0, 2.6, 0]]);
    for (const [level, n] of [
      [1, 3],
      [2, 4],
      [3, 5],
    ] as const) {
      for (const s of RECIPES[k]) w.perks[s] = level;
      w.shots = [];
      w.next = k;
      w.reload = 0;
      at(w, w.actors[0]!);
      w.release();
      same(w.shots.length, has(k, 'cherry') ? n : 1, `${k}, ${level}`);
      same(w.shots.filter((s) => s.prey).length, 1, `${k}, ${level}: one of them is after somebody`);
    }
  }
});
it('the fruit salad takes a whole row, one fruit to each rope', () => {
  const { a, e } = serve(
    'salad',
    [
      ['lodden', -1.1, 2.6, 0],
      ['lodden', 0, 2.6, 0],
      ['lodden', 1.1, 2.6, 0],
    ],
    1,
    1,
  );
  same(
    a.map((x) => e.some((q) => q.t === 'hit' && q.id === x.id && q.food === 'salad')),
    [true, true, true],
    'all three of them',
  );
});
it('more of what is in a dish always does something for the dish', () => {
  // (Chilli is for those who fall, ice for those who do not.)
  const near = (who: Creature): [Creature, number, number, number][] => [
    [who, 0, 2.6, 0],
    [who, 0.95, 2.6, 0],
  ];
  for (const k of DISH_IDS)
    for (const s of RECIPES[k])
      for (const level of [2, 3]) {
        const got = [level - 1, level].map((l) => {
            const { w, e, cold, hot } = serve(k, near(s === 'chili' ? 'lodden' : 'klump'), 1, 0, { [s]: l }),
              boom = e.find((x) => x.t === 'boom'),
              of = Object.fromEntries(RECIPES[k].map((x) => [x, 1])) as Record<Raw, number>;
            return {
              cherry: e.filter((x) => x.t === 'shoot').length,
              pie: boom?.t === 'boom' ? boom.r : 0,
              ice: cold,
              melon: girth(k, { ...w.perks, ...of, [s]: l }),
              chili: hot,
            }[s];
          }),
          [less, more] = got as [number, number];
        is(more > less, `${k}, ${s} ${level}: ${less} and then ${more}`);
      }
  same(
    [inDish('pie', ['pizza']), inDish('ice', ['pizza']), inDish('bun', ['pizza'])],
    ['pizza', undefined, undefined],
    'in which',
  );
});
it('cream splashes, ice freezes and chilli sends them off, whatever it is stirred together with', () => {
  const by = (e: Ev[], t: Ev['t'], a: Actor): boolean => e.some((x) => x.t === t && 'id' in x && x.id === a.id);
  for (const k of DISH_IDS) {
    // One who falls at the first hit, and beside him one who does not.
    const { a, e } = serve(k, [
        ['lodden', 0, 2.6, 0],
        ['klump', 0.95, 2.6, 0],
      ]),
      [hit, near] = a as [Actor, Actor];
    is(by(e, 'hit', hit), `${k}: not hit`);
    same(
      e.some((x) => x.t === 'boom' && x.food === k),
      has(k, 'pie'),
      `${k}: cream`,
    );
    if (has(k, 'pie')) is(by(e, 'hit', near), `${k}: nothing on the one beside him`);
    same(by(e, 'freeze', near), has(k, 'ice'), `${k}: ice`);
    same(by(e, 'heat', hit), has(k, 'chili'), `${k}: chilli`);
  }
  const both = serve('pizza', [
    ['lodden', 0, 2.6, 0],
    ['lodden', 0.95, 2.6, 0],
  ]);
  is(
    both.a.every((x) => by(both.e, 'heat', x)),
    'pizza: they both take off',
  );
  const boom = (k: Food): number => {
    const b = serve(k, [['klump', 0, 2.6, 0]]).e.find((x) => x.t === 'boom');
    return b?.t === 'boom' ? b.r : 0;
  };
  same([boom('icecake'), boom('puffs') < boom('icecake')], [SPLASH[1], true], 'the small ones do not reach as far');
});
it('what is made with melon goes through one after the other, and through umbrellas and lids as well', () => {
  for (const k of DISH_IDS) {
    const { a, e } = serve(k, [
      ['prikk', 0, 2.6, 0],
      ['klump', 0, 2.9, 1],
    ]);
    is(
      e.some((x) => x.t === 'hit' && x.id === a[0]!.id),
      `${k}: not hit`,
    );
    // (Cream reaches the one behind, too, and so do those of the three that come after the first.)
    if (has(k, 'melon') || !(has(k, 'pie') || has(k, 'cherry')))
      same(
        e.some((x) => x.t === 'hit' && x.id === a[1]!.id),
        has(k, 'melon'),
        `${k}: the one behind`,
      );
    same([stout(k), large(k)], [has(k, 'melon'), has(k, 'melon') && !has(k, 'cherry')], `${k}: heavy, and large`);
    // An umbrella, and it is held up.
    const { w, a: b } = stage([['dusk', 0, 3, 0]]),
      o = b[0]!;
    for (const s of RECIPES[k]) w.perks[s] = 1;
    Object.assign(o, { y: 3, vy: 0, gag: 'shield', gagT: 9, gagLen: 9 });
    w.next = k;
    w.reload = 0;
    at(w, o);
    w.release();
    w.aim.on = false;
    const u = run(w, 0.8);
    same(
      u.some((x) => x.t === 'block' && x.by === 'umbrella'),
      !stout(k),
      `${k}: the umbrella`,
    );
  }
});
it('the book fills up, though not in an evening: sooner for whoever wants to know what it will be', () => {
  /** So many runs until all ten are in it, for somebody who gets as far as this. */
  const runs = (seed: number, curious: boolean, acts: number): number => {
    const d = new Dice(seed),
      book = new Set<DishId>();
    for (let r = 1; r < 200; r++) {
      const w = new World(seed * 1000 + r);
      w.book = [...book];
      for (let n = 1; n < acts; n++) {
        w.act.n = n;
        const o = w.offer(),
          k = dishOf(o),
          x = curious && k && !book.has(k) ? k : d.pick(o);
        w.take(x);
        if (isDish(x)) book.add(x);
        w.book = [...book];
      }
      if (book.size === DISH_IDS.length) return r;
    }
    return 200;
  };
  const mid = (curious: boolean, acts: number): number =>
      Array.from({ length: 41 }, (_, i) => runs(i + 1, curious, acts)).sort((a, b) => a - b)[20]!,
    all = [mid(true, 13), mid(false, 13), mid(true, 7), mid(false, 7)];
  console.log(`      runs until it is full: to act 13 ${all[0]} (${all[1]} by chance), to act 7 ${all[2]} (${all[3]})`);
  is(all[0]! >= 8 && all[0]! <= 20 && all[0]! < all[1]!, `${all[0]} runs`);
  is(all[2]! <= 45 && all[2]! < all[3]!, `${all[2]} short runs`);
});
it('nobody gets stuck, whatever is on the stove', () => {
  for (const [i, k] of DISH_IDS.entries()) {
    const mode = MODES[i % MODES.length]!,
      w = new World(700 + i, mode);
    for (const s of RECIPES[k]) w.perks[s] = 1 + (i % 3);
    w.take(k);
    let served = 0;
    const r = play(
      700 + i,
      HANDS.keen,
      mode,
      4,
      (_, e) => (served += e.filter((x) => x.t === 'shoot' && x.food === k).length),
      w,
    );
    is(!r.stuck, `${k} in ${mode}: ${r.stuck}`);
    is(served > 0, `${k} in ${mode}: never thrown`);
    is(Number.isFinite(w.score) && w.dishes.includes(k), `${k}: ${w.score}`);
  }
});
done();
