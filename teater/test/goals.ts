import { asDate, isDay, kit, LEADS, today } from '../src/sim/day';
import {
  CLOTHS,
  cloths,
  counts,
  deal,
  earned,
  FEAT,
  FeatId,
  FEATS,
  fill,
  goalOf,
  LATE,
  Life,
  mark,
  missions,
  nearest,
  newQuests,
  owed,
  QUEST_IDS,
  QuestId,
  QUESTS,
  Quests,
  reach,
  Sent,
  Slot,
  SLOTS,
  SOON,
  STALE,
  STARS,
  stars,
  type Wise,
} from '../src/sim/goals';
import { Dice } from '../src/core/math';
import { noPerks, PERK_IDS, PERKS } from '../src/sim/perks';
import { GIGS, WON } from '../src/sim/tour';
import { isDish, RECIPES } from '../src/sim/recipes';
import { type DishId, Mode, MODES, type Offer, PerkId, RUSE_KINDS } from '../src/sim/types';
import { CAST, ENSEMBLE, TROUPE } from '../src/actors/cast';
import type { Creature } from '../src/actors/models';
import { noTally, World } from '../src/sim/world';
import { HANDS, play } from './bot';
import { done, is, it, same } from './check';
/** The challenge of the day, the missions and the medals. */
const after = (day: number, n: number): number => {
  const d = asDate(day);
  return today(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
const DAYS = Array.from({ length: 800 }, (_, i) => after(20261020, i));

// ------------------------------------------------------------ the challenge of the day

it('a day is a day: also at new year, in leap years and when the clocks change', () => {
  same(today(new Date(2026, 11, 23, 0, 0, 1)), 20261223, 'just after midnight');
  same(today(new Date(2026, 11, 23, 23, 59, 59)), 20261223, 'just before it');
  same(after(20261231, 1), 20270101, 'new year');
  same(after(20280228, 1), 20280229, 'leap year');
  same(new Set(DAYS).size, DAYS.length, 'days in a row');
  for (const x of [0, 20261301, 20260230, 20261200, -20261223, 2026.5, NaN, '20261223', null, undefined, 99999999])
    is(!isDay(x), `${x} is no day`);
  is(isDay(20261223), 'but this is');
});
it('every day somebody else leads: all seven in a week, and never the same two days running', () => {
  let was = '';
  for (const d of DAYS) {
    const k = kit(d);
    is(LEADS.includes(k.lead), `${d}: ${k.lead}`);
    is(k.help !== k.lead && k.help !== 'bun' && k.help !== 'nose', `${d}: ${k.lead} and ${k.help}`);
    is(k.lead !== was, `${d}: ${k.lead} again`);
    was = k.lead;
  }
  for (let i = 0; i + 14 <= DAYS.length; i += 7)
    same(new Set(DAYS.slice(i, i + 14).map((d) => kit(d).lead)).size, 7, `fourteen days from ${DAYS[i]}`);
});
it('the evening of a day is the same for everybody, however they play', () => {
  for (const m of MODES)
    for (const d of DAYS.slice(0, 12)) {
      const seen: Record<string, string[]> = {};
      for (const [who, h] of [
        ['child', HANDS.child],
        ['keen', HANDS.keen],
      ] as const) {
        const l: string[] = (seen[who] = []);
        play(
          who === 'child' ? 3 : 99,
          h,
          m,
          6,
          (w) => {
            const n = w.act.n;
            if (l[n - 1]) return;
            const x = new World(d, m);
            x.begin(n);
            l[n - 1] = JSON.stringify([w.act.n, x.act.cues]);
          },
          World.of(d, m),
        );
      }
      // Whoever gets furthest has seen the same as the other one, and then some.
      const n = Math.min(seen.child!.length, seen.keen!.length);
      is(n > 0, 'nobody played');
      same(seen.child!.slice(0, n), seen.keen!.slice(0, n), `${m} ${d}`);
    }
  // What comes on in an act does not depend on what happened in the one before.
  for (const d of DAYS.slice(0, 40))
    for (const m of MODES) {
      const a = World.of(d, m),
        b = World.of(d, m);
      for (let i = 0; i < 77; i++) a.dice.f();
      a.score = 9000;
      a.plate = 1;
      a.perks.pie = 3;
      a.begin(4);
      b.begin(4);
      same(a.act, b.act, `${m} ${d}, act 4`);
      a.begin(7);
      b.begin(7);
      same(a.act, b.act, `${m} ${d}, act 7`);
    }
});
it('the signs of a day are the same for everybody, but for those that are full, and what the cook makes of what one has', () => {
  // (What the cook thinks of comes instead of the third.)
  const plain = (w: World): Offer[] => (w as unknown as { upgrades(): Offer[] }).upgrades();
  for (const m of MODES)
    for (const d of DAYS.slice(0, 60))
      for (let n = 1; n <= 9; n++) {
        const a = World.of(d, m),
          b = World.of(d, m);
        a.act.n = b.act.n = n;
        b.plate = 1;
        a.plate = 4;
        b.perks.fans = 1;
        b.perks.quick = 2;
        b.perks.pie = Math.max(1, Math.min(2, b.perks.pie));
        const x = plain(a),
          y = plain(b);
        same(x, y, `${m} ${d}, act ${n}`);
        for (const w of [a, b]) {
          const o = w.offer(),
            k = o[2]!;
          is(o.length === 3 && new Set(o).size === 3, 'three of them');
          same(o.slice(0, 2), x.slice(0, 2), `${m} ${d}, act ${n}: the first two`);
          is(isDish(k) ? RECIPES[k].every((s) => w.perks[s] > 0) : k === x[2], `${m} ${d}, act ${n}: ${k}`);
        }
        const c = World.of(d, m);
        c.act.n = n;
        c.perks[x[0] as PerkId] = 99;
        const z = plain(c);
        same(z.slice(0, 2), x.slice(1), `${m} ${d}, act ${n}: the full one steps aside`);
        is(!z.includes(x[0]!), 'it is not offered');
      }
});
it('another day is another evening, and starts with what the day says', () => {
  for (const m of MODES) {
    const l = DAYS.slice(0, 60).map((d) => {
      const w = World.of(d, m),
        k = kit(d);
      same(
        [w.day, w.mode, w.perks[k.lead], w.perks[k.help], Object.values(w.perks).reduce((s, x) => s + x, 0)],
        [d, m, 2, 1, 3],
        `${d}`,
      );
      w.begin(6);
      return JSON.stringify(w.act.cues);
    });
    same(new Set(l).size, l.length, 'different evenings');
  }
});

// ------------------------------------------------------------ what is counted

it('what is counted is what is seen', () => {
  for (let s = 1; s <= 8; s++)
    for (const m of MODES) {
      const n: Record<string, number> = {},
        add = (k: string): void => {
          n[k] = (n[k] ?? 0) + 1;
        };
      let crash = 0;
      const r = play(s + 40, HANDS.casual, m, 9, (_, e) => {
          for (const x of e) {
            if (x.t === 'score' && x.label) add(x.label);
            if (x.t === 'saved' || x.t === 'miss') add(`${x.t}!`);
            if (x.t === 'show' && x.on) add('show');
            if (x.t === 'gag' && x.gag === 'cough') add('cough');
          }
          crash = n.crash ?? 0;
        }),
        t = r.w.tally;
      same(
        [t.bag, t.saved, t.missed, t.shows, t.air, t.knock, t.kings],
        [
          n.bag ?? 0,
          n['saved!'] ?? 0,
          n['miss!'] ?? 0,
          n.show ?? 0,
          n.air ?? 0,
          (n.chain ?? 0) + crash,
          r.act > 5 ? 1 : 0,
        ],
        `seed ${s} ${m}`,
      );
      // (Whoever is found out with his mouth open is told that he is found out.)
      const more = t.mouth - (n.mouth ?? 0);
      is(more >= 0 && more <= (n.bluff ?? 0) + (n.shame ?? 0) + (n.note ?? 0), `${m}: mouths ${t.mouth}, ${n.mouth}`);
      same(t.rope, n.rope ?? 0, `${m}: ropes`);
      is(t.far >= (n.far ?? 0), `${m}: long shots`);
      is(
        t.clean <= r.act &&
          t.clean === r.acts.filter((a) => a.lost <= 0 && !(a.n === r.act && r.w.state === 'over')).length,
        `${m}: ${t.clean} acts without a loss`,
      );
      is(t.missed <= t.aimed && t.aimed <= r.w.shotsFired, 'shots');
    }
});
it('the counts follow the run when it is put away and taken up again', () => {
  const r = play(5, HANDS.casual, 'vanlig', 4);
  r.w.no = 12;
  r.w.day = 20261223;
  const s = JSON.parse(JSON.stringify(r.w.save())),
    w = World.load(s);
  same([w.tally, w.no, w.day, w.shows], [r.w.tally, 12, 20261223, r.w.tally.shows], 'loaded');
  is(w.tally !== r.w.tally, 'a copy');
  delete s.tally;
  delete s.no;
  delete s.day;
  const o = World.load(s);
  same([o.tally, o.no, o.day], [noTally(), 0, 0], 'saved before there was such a thing');
});
it('missions and medals never change how the run goes', () => {
  for (const m of MODES)
    for (let s = 1; s <= 4; s++) {
      const q = newQuests(),
        won = {},
        plain = play(s, HANDS.casual, m, 7),
        with_ = play(s, HANDS.casual, m, 7, (w, e) => {
          reach(q, w);
          mark(
            q,
            w,
            e.some((x) => x.t === 'over'),
          );
          earned(won, w, { off: {}, wise: {}, days: 0, tour: [], dishes: 0 }, false);
          nearest(q, w);
        });
      same([with_.w.score, with_.act, with_.acts], [plain.w.score, plain.act, plain.acts], `seed ${s} ${m}`);
    }
});

// ------------------------------------------------------------ the missions

const all = (q: Quests): void => {
  is(q.slots.length === SLOTS, `${q.slots.length} missions`);
  same(new Set(q.slots.map((s) => s.id)).size, SLOTS, 'different ones');
  const k = q.slots.filter((s) => QUESTS[s.id].skill).length;
  is(k > 0 && k < SLOTS, `${k} of ${SLOTS} about shooting`);
};
it('the goals rise, and stop where they can still be reached', () => {
  for (const id of QUEST_IDS) {
    const g: readonly number[] = QUESTS[id].goals;
    g.forEach((x, i) => is(Number.isInteger(x) && x > (g[i - 1] ?? 0), `${id}: ${g.join(' ')}`));
    same(goalOf(id, 500), g[g.length - 1], `${id}: the last one stays`);
  }
});
it('three different missions at a time, for a thousand of them', () => {
  const d = new Dice(5),
    q = newQuests();
  all(q);
  const met = new Set<string>();
  let king = false;
  q.far = 1;
  for (let i = 0; i < 1000; i++) {
    if (i === 500) {
      is(!king, 'the King before one has met him');
      q.far = 6;
    }
    const k = d.i(SLOTS),
      was = q.slots[k]!;
    q.slots.splice(k, 1);
    const s = deal(q, i, () => d.f(), was.id);
    q.slots.splice(k, 0, s);
    all(q);
    is(s.id !== was.id, 'the same again');
    same([s.from, s.runs, s.top], [i, 0, 0], 'a new one');
    met.add(s.id);
    if (s.id === 'king') king = true;
  }
  same(met.size, QUEST_IDS.length, 'kinds');
  const p: Quests = { slots: [], done: { kos: 2 }, far: 0, most: {} };
  fill(p, 3);
  all(p);
  for (const r of [0, 0.999999]) {
    const z = newQuests();
    z.slots.pop();
    is(deal(z, 0, () => r).id, 'at the ends of the dice');
  }
});
it('a mission is paid the moment it is reached, and the next one starts with the next run', () => {
  const q = newQuests(),
    w = new World(1);
  w.no = 4;
  same(reach(q, w), [], 'nothing yet');
  w.kos = 19;
  same(reach(q, w), [], 'one short');
  w.kos = 300;
  w.tally.mouth = 50;
  w.bestStreak = 60;
  w.score = 1e6;
  w.tally.air =
    w.tally.far =
    w.tally.saved =
    w.tally.knock =
    w.tally.bag =
    w.tally.clean =
    w.tally.shows =
    w.tally.kings =
      200;
  w.act.n = 2;
  same(
    reach(q, w),
    [
      { id: 'kos', goal: 20 },
      { id: 'mouth', goal: 2 },
    ],
    'two at once',
  );
  same([q.done.kos, q.done.mouth, missions([q])], [1, 1, 2], 'counted');
  all(q);
  same(reach(q, w), [], 'the new ones do not count in this run');
  same(
    q.slots.filter((s) => counts(s, w)).map((s) => s.id),
    ['act'],
    'only the old one does',
  );
  const v = new World(2);
  v.no = 5;
  same(q.slots.filter((s) => counts(s, v)).length, SLOTS, 'in the next one all do');
  const old = new World(3);
  old.no = 3;
  same(q.slots.filter((s) => counts(s, old)).length, 1, 'nor in an older run that is taken up again');
  same(goalOf('kos', 1), 40, 'next time more is asked for');
});
it('one that gets nowhere is replaced after a while, one that is nearly done is not', () => {
  const q = newQuests(),
    d = new Dice(2),
    w = new World(1);
  q.slots[0]!.goal = 100;
  q.slots[1]!.goal = 100;
  w.act.n = 2;
  for (let i = 1; i <= STALE; i++) {
    w.no = i;
    w.kos = 69;
    w.tally.mouth = 70;
    w.act.n = 2;
    mark(q, w, false, () => d.f());
    if (i < STALE) {
      mark(q, w, true, () => d.f());
      same(
        q.slots.map((s) => s.id),
        ['kos', 'mouth', 'act'],
        `after ${i}`,
      );
      same(q.slots[0]!.runs, i, 'runs');
    }
  }
  same(q.slots[0]!.top, 69, 'the best so far');
  mark(q, w, true, () => d.f());
  is(q.slots[0]!.id !== 'kos' && q.slots[2]!.id !== 'act', 'two are gone');
  same([q.slots[1]!.id, q.slots[1]!.runs, q.slots[1]!.top], ['mouth', STALE, 70], 'one stays');
  all(q);
  same(q.slots[0]!.from, STALE + 1, 'from the next run on');
  same(missions([q]), 0, 'nothing was paid');
  // But nearly is not for ever.
  for (let i = STALE + 1; i <= LATE; i++) {
    same(q.slots[1]!.id, 'mouth', `nearly done, before run ${i}`);
    w.no = i;
    mark(q, w, true, () => d.f());
  }
  is(q.slots[1]!.id !== 'mouth', 'the last one is gone too');
  same(q.most.mouth, 70, 'and what there was of it is remembered');
});
it('what is far out of reach goes sooner, and what was too much comes back as far as one can get', () => {
  const q = newQuests(),
    w = new World(1),
    kinds = (): string[] => q.slots.map((s) => s.id),
    again = (id: QuestId): Slot => {
      for (let i = 0; i < 100; i++) {
        const s = deal(q, 9, () => i / 100);
        if (s.id === id) return s;
      }
      throw new Error(`${id} never comes back`);
    };
  q.slots[1] = { id: 'streak', goal: 15, top: 0, runs: 0, from: 0 };
  // Put down before anybody was hit: that was no try.
  for (let i = 0; i < 9; i++) mark(q, w, true, () => 0);
  same([kinds(), q.slots.map((s) => s.runs), q.most], [['kos', 'streak', 'act'], [0, 0, 0], {}], 'runs without a hit');
  w.kos = 14;
  w.act.n = 2;
  for (let i = 1; i <= SOON; i++) {
    same(kinds(), ['kos', 'streak', 'act'], `after ${i - 1}`);
    w.no = i;
    w.bestStreak = 3 + (i % 3);
    mark(q, w, true, () => 0);
  }
  is(!kinds().includes('streak') && kinds().includes('kos') && kinds().includes('act'), `there: ${kinds()}`);
  same(q.most, { streak: 5 }, 'what is remembered');
  // Only just more than there has been, and more again when that is done; but never more than everybody else is asked for.
  q.slots.splice(1, 1);
  same(again('streak').goal, 7, 'the first time');
  q.slots.splice(1, 0, again('streak'));
  w.no = 9;
  w.bestStreak = 9;
  same(
    reach(q, w, () => 0).map((x) => [x.id, x.goal]),
    [['streak', 7]],
    'reached',
  );
  q.slots.splice(1, 1);
  same([again('streak').goal, q.most.streak], [12, 9], 'the second time');
  q.most.streak = 200;
  same(again('streak').goal, goalOf('streak', 1), 'as for everybody');
  // Somebody who has never had to give up goes the ordinary way.
  for (const id of ['mouth', 'air', 'knock'] as const) same(again(id).goal, goalOf(id, 0), id);
  // The King does not come back to somebody he has been too much for, until he has been beaten.
  const kings = (far: number, most: Quests['most']): number =>
    Array.from({ length: 100 }, (_, i) => deal({ ...q, slots: [], far, most }, 9, () => i / 100)).filter(
      (s) => s.id === 'king',
    ).length;
  same([kings(4, {}), kings(5, { king: 0 })], [0, 0], 'no King');
  is(kings(5, {}) > 0 && kings(6, { king: 0 }) > 0, 'the King');
  // Numbers one can remember.
  q.slots = [];
  for (const [had, times, goal] of [
    [410, 0, 520],
    [1210, 1, 1600],
    [13000, 0, 1000],
  ] as const) {
    q.most.score = had;
    q.done.score = times;
    same(again('score').goal, goal, `${had} points`);
  }
});
it('the nearest one is the nearest', () => {
  const q = newQuests(),
    w = new World(1);
  w.kos = 15;
  w.act.n = 1;
  same([nearest(q, w)!.s.id, nearest(q, w)!.now], ['kos', 15], 'monsters');
  w.tally.mouth = 1;
  w.kos = 3;
  same(nearest(q, w)!.s.id, 'mouth', 'mouths');
  for (const s of q.slots) s.from = 9;
  same(nearest(q, w), null, 'none that counts');
});
it('curtains: one from the start, and each new one takes more', () => {
  same(cloths(0), 1, 'from the start');
  same(cloths(CLOTHS[7]), 8, 'all of them');
  for (let i = 1; i < CLOTHS.length; i++) {
    same(cloths(CLOTHS[i]! - 1), i, `before number ${i + 1}`);
    same(cloths(CLOTHS[i]!), i + 1, `with number ${i + 1}`);
    if (i > 1)
      is(
        CLOTHS[i]! - CLOTHS[i - 1]! > CLOTHS[i - 1]! - CLOTHS[i - 2]!,
        `number ${i + 1} takes more than the one before`,
      );
  }
});

// ------------------------------------------------------------ the medals

it('each medal is won by just what it says, and by no less', () => {
  const life: Life = { off: {}, wise: {}, days: 0, tour: [], dishes: 0 },
    get = (f: (w: World) => void, end = false, l = life, m: Mode = 'vanlig'): FeatId[] => {
      const w = new World(1, m);
      w.act.n = 1;
      w.state = 'play';
      f(w);
      return earned({}, w, l, end);
    };
  same(
    get(() => {}),
    [],
    'nothing',
  );
  same(
    get((w) => {
      w.state = 'clear';
    }, true),
    ['first'],
    'the first act',
  );
  same(
    get((w) => {
      w.state = 'over';
    }, true),
    [],
    'the first act is lost',
  );
  same(
    get((w) => {
      w.tally.mouth = 1;
    }),
    ['mouth'],
    'mouth',
  );
  same(
    get((w) => {
      w.tally.bag = 1;
    }),
    ['bag'],
    'bag',
  );
  same(
    get((w) => {
      w.tally.shows = 1;
    }),
    ['show'],
    'show',
  );
  same(
    get((w) => {
      w.tally.kings = 1;
    }),
    ['king'],
    'king',
  );
  same(
    get((w) => {
      w.tally.gulps = 1;
    }),
    ['burp'],
    'burp',
  );
  same(
    get((w) => {
      w.tally.most = FEAT.chain - 1;
      w.tally.high = FEAT.air - 1;
    }),
    [],
    'nearly',
  );
  same(
    get((w) => {
      w.tally.most = FEAT.chain;
    }),
    ['chain'],
    'chain',
  );
  same(
    get((w) => {
      w.tally.high = FEAT.air;
    }),
    ['air'],
    'air',
  );
  const all: Sent = Object.fromEntries(ENSEMBLE.map((k) => [k, 1])),
    five =
      (k: number) =>
      (w: World): void => {
        w.act.n = FEAT.clean;
        w.state = 'clear';
        w.tally.clean = k;
      };
  same(get(five(FEAT.clean), true), ['first', 'clean'], 'clean');
  same(get(five(FEAT.clean - 1), true), ['first'], 'not quite clean');
  same(
    get((w) => {
      w.perks = { ...noPerks(), bun: 5, pie: 2 };
    }),
    [],
    'many buns are no stars',
  );
  same(
    get((w) => {
      w.perks.pie = 3;
    }),
    ['chef'],
    'chef',
  );
  same(
    get(() => {}, false, { off: all, wise: {}, days: 0, tour: [], dishes: 0 }),
    ['cast'],
    'cast',
  );
  same(
    get(() => {}, false, {
      off: { ...all, aria: 0, tower: 9, snorre: 9 },
      wise: {},
      days: FEAT.days - 1,
      tour: [],
      dishes: 0,
    }),
    [],
    'one of them never, six days',
  );
  same(
    get(() => {}, false, { off: {}, wise: {}, days: FEAT.days, tour: [], dishes: 0 }),
    ['guest'],
    'guest',
  );
  const tricks = Object.fromEntries(RUSE_KINDS.map((k) => [k, 1]));
  same(
    get(() => {}, false, { off: {}, wise: tricks, days: 0, tour: [], dishes: 0 }),
    ['wise'],
    'wise',
  );
  same(
    get(() => {}, false, { off: {}, wise: { ...tricks, bluff: 0, swoon: 9 }, days: 0, tour: [], dishes: 0 }),
    [],
    'one of the tricks never',
  );
  const road = (n: number, k = WON, both = false): number[][] =>
    Array.from({ length: both ? 2 : 1 }, (_, m) =>
      Array.from({ length: GIGS }, (_, i) => (i % 3 === m && i < n * 3 ? k : 0)),
    );
  for (const [tour, want, why] of [
    [road(6), [], 'on tour: six places'],
    [road(7, WON - 1), [], 'on tour: nowhere did it go well'],
    [road(7), ['road'], 'on tour: all seven'],
    [road(1, 6), ['six'], 'a six'],
    [road(1, 5), [], 'a five'],
    [[Array(GIGS).fill(6)], ['six', 'road', 'gilt'], 'all of them sixes'],
    [[Array(GIGS).fill(6).fill(5, 20)], ['six', 'road'], 'all but one'],
    [
      [Array(GIGS).fill(6).fill(4, 9), Array(GIGS).fill(6).fill(4, 0, 9)],
      ['six', 'road'],
      'all of them, but some in one way of playing and some in another',
    ],
  ] as [number[][], FeatId[], string][])
    same(
      get(() => {}, false, { off: {}, wise: {}, days: 0, tour, dishes: 0 }),
      want,
      why,
    );
  for (const n of [FEAT.dishes - 1, FEAT.dishes])
    same(
      get(() => {}, false, { ...life, dishes: n }),
      n < FEAT.dishes ? [] : ['cook'],
      `${n} dishes`,
    );
  const aim =
    (a: number, b: number) =>
    (w: World): void => {
      w.tally.aimed = a;
      w.tally.missed = b;
      w.state = 'over';
    };
  same(get(aim(40, 4), true), ['sharp'], 'sharp');
  same(get(aim(40, 5), true), [], 'one too many');
  same(get(aim(39, 0), true), [], 'too few shots');
  same(get(aim(40, 4)), [], 'not before the act is over');
  same(get(aim(40, 0), true, life, 'lett'), [], 'not in Lett');
  same(
    get((w) => {
      w.act.n = FEAT.late - 1;
    }),
    ['first'],
    'act 14',
  );
  same(
    get((w) => {
      w.act.n = FEAT.late;
    }),
    ['first', 'late'],
    'act 15',
  );
  same(earned({ first: 20261223 }, Object.assign(new World(1), { state: 'clear' }), life, true), [], 'only once');
});
it('every upgrade can get the stars the chef asks for', () => {
  is(PERK_IDS.filter((k) => PERKS[k].max >= FEAT.stars && k !== 'bun').length >= 9, 'most of them');
});
it('what the old records show is not asked for again', () => {
  same(owed(0), [], 'new here');
  same(owed(1), [], 'lost in act 1');
  same(owed(2), ['first'], 'act 2');
  same(owed(6), ['first', 'king'], 'past the King');
  same(owed(20), ['first', 'king', 'late'], 'far');
});
it('somebody good wins all that can be won by shooting in a dozen runs', () => {
  const won: Partial<Record<FeatId, number>> = {},
    off: Sent = {},
    wise: Wise = {},
    book = new Set<DishId>();
  for (let i = 1; i <= 12; i++)
    // (One who is quick, one who takes the time, and one who loses a bun now and then: the quick one is done with the king
    // before he can burp, and nobody comes back to tease somebody who has all of them.)
    play(i + 900, [HANDS.casual, HANDS.keen, HANDS.sure][i % 3]!, 'vanlig', 16, (w, e) => {
      for (const k of w.dishes) book.add(k);
      w.book = [...book];
      for (const [m, n] of w.felled) off[m] = (off[m] ?? 0) + n;
      w.felled.clear();
      for (const [k, n] of w.wise) wise[k] = (wise[k] ?? 0) + n;
      w.wise.clear();
      for (const f of earned(
        won,
        w,
        { off, wise, days: 0, tour: [], dishes: book.size },
        e.some((x) => x.t === 'clear' || x.t === 'over'),
      ))
        won[f] = i;
    });
  console.log(
    `      ${Object.keys(won).length} of ${FEATS.length}: ${Object.entries(won)
      .map(([k, v]) => `${k} ${v}`)
      .join('  ')}`,
  );
  // (Those of the road are won on the road, and the cookbook takes the time it takes: test/recipes.ts.)
  for (const f of FEATS)
    if (!['nose', 'sharp', 'guest', 'six', 'road', 'gilt', 'cook'].includes(f)) is(won[f], `${f} was not won`);
});
it('everybody on the page of the ensemble has three stars to win, one after the other', () => {
  for (const m of TROUPE) {
    const [a, b, c] = STARS[m];
    is(a > 0 && a < b && b < c, m);
    same(
      [0, a - 1, a, b, c - 1, c, c * 9].map((n) => stars(m, { [m]: n })),
      [0, 0, 1, 2, 2, 3, 3],
      m,
    );
  }
  same(stars('lodden', {}), 0, 'nobody yet');
  same(TROUPE.length, new Set(TROUPE).size, 'nobody twice');
  same(
    (Object.keys(CAST) as Creature[]).filter((k) => !(TROUPE as readonly string[]).includes(k)),
    ['dukke'],
    'nobody left out but the dolls',
  );
});
it('how many of each go is counted, and a tower only when all of it goes', () => {
  const n: Sent = {},
    w = new World(3, 'vanlig'),
    count = (): void => {
      for (const [m, k] of w.felled) n[m] = (n[m] ?? 0) + k;
      w.felled.clear();
    };
  play(3, HANDS.sure, 'vanlig', 4, count, w);
  const all = Object.values(n).reduce((s, k) => s + k, 0);
  same(all, w.kos, 'together they are all that have been sent off, as long as there are no dolls');
  is((n.lodden ?? 0) > 5 && !n.tower && !n.kong, `the usual ones: ${JSON.stringify(n)}`);
  play(3, HANDS.sure, 'vanlig', 5, count, w);
  same(n.kong, 1, 'and the King');
});
done();
