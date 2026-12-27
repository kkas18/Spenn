import { CAST } from '../src/actors/cast';
import { BOSSES } from '../src/sim/plot';
import { noPerks, PERK_IDS, PERKS } from '../src/sim/perks';
import { LEVER, SIDE, TRAP, WING } from '../src/sim/place';
import { PACK_IDS, packed, STARTS, startsFor } from '../src/sim/start';
import {
  ACTS,
  bestOf,
  bossAt,
  conquered,
  type Gig,
  gigAt,
  gigNo,
  GIGS,
  golden,
  heading,
  type Night,
  nightOpen,
  NIGHTS,
  onward,
  type Place,
  placeOpen,
  PLACES,
  seedOf,
  setAt,
  showOf,
  TOUR,
  verdict,
  wished,
  WISHES,
  wishOf,
  WON,
} from '../src/sim/tour';
import { type Actor, type Ev, type Mode, MODES } from '../src/sim/types';
import type { Creature } from '../src/actors/models';
import { STEP, World } from '../src/sim/world';
import { Bot, HANDS, play } from './bot';
import { done, is, it, same } from './check';
import { at as aim, type Inside, run, stage } from './stage';

/** The theatre on tour (sim/tour.ts), and the way into the play further on (sim/start.ts). */
const ALL = Array.from({ length: GIGS }, (_, i) => gigAt(i)),
  name = (g: Gig): string => `${g.place} ${g.night}`,
  of = <T extends Ev['t']>(e: Ev[], t: T): Extract<Ev, { t: T }>[] =>
    e.filter((x): x is Extract<Ev, { t: T }> => x.t === t);
/** One evening somewhere, with just those on the stage that a test is about: hanging still at the height given. */
const at = (
  place: Place,
  list: [Creature, number, number, number][] = [],
  mode: Mode = 'vanlig',
  night: Night = 0,
): { w: World; a: Actor[] } => stage(list, mode, World.on({ place, night }, mode));
/** On its feet, here, and after the buns. */
function runs(w: World, x: number, z = 1, kind: Creature = 'lodden'): Actor {
  (w as unknown as Inside).enter(kind, x, 1, 0);
  const a = w.actors[w.actors.length - 1]!;
  a.rope = null;
  a.pan = false;
  a.phase = 'run';
  a.t = 0;
  a.side = x < 0 ? -1 : 1;
  a.nextGag = 999;
  Object.assign(a, { x, y: a.foot, z, vx: 0, vy: 0, vz: 0 });
  return a;
}
/** A throw at the lever. */
function pull(w: World): Ev[] {
  const e = w.eye,
    s = e.z / (e.z - LEVER.z);
  w.reload = 0;
  w.aim = { on: true, x: e.x + (LEVER.x - e.x) * s, y: e.y + (LEVER.y - e.y) * s };
  is(w.release(), 'nothing went');
  w.aim.on = false;
  const out: Ev[] = [];
  for (let t = 0; t < 0.9 && w.shots.length; t += STEP) {
    w.update(STEP);
    out.push(...w.drain());
  }
  return out;
}

// ------------------------------------------------------------ what is on

it('twenty-one evenings, and nothing on the bills that there is not', () => {
  same([GIGS, ALL.length, new Set(ALL.map(name)).size], [21, 21, 21], 'evenings');
  ALL.forEach((g, i) => same(gigNo(g), i, name(g)));
  same(new Set(ALL.map(seedOf)).size, GIGS, 'different evenings');
  // Every place has something about it that no other has.
  same(new Set(PLACES.map((p) => TOUR[p].twist)).size, PLACES.length, 'twists');
  same(new Set(PLACES.map((p) => TOUR[p].set)).size, PLACES.length, 'sets');
  for (const g of ALL) {
    const s = showOf(g),
      n = name(g);
    for (const [k, c] of Object.entries(s.kit))
      is(PERK_IDS.includes(k as never) && c >= 1 && c <= PERKS[k as keyof typeof PERKS].max, `${n}: ${c} ${k}`);
    is(s.cast.length && s.cast.every(([k, c]) => c > 0 && (k === 'tower' || CAST[k])), `${n}: the cast`);
    is(!s.star || s.cast.some(([k]) => k === s.star), `${n}: ${s.star} is not in it`);
    const [id, a, b] = s.wish;
    is(id in WISHES && a >= 1 && b >= 1, `${n}: ${id} ${a} ${b}`);
    same(wishOf(g, 'lett'), { id, goal: b }, n);
    same([wishOf(g, 'vanlig'), wishOf(g, 'vrien')], Array(2).fill({ id, goal: a }), n);
    is(s.as.every((x) => x >= 1 && x <= 20) && s.as.length === ACTS, `${n}: as hard as ${s.as}`);
    for (const [k, b] of Object.entries(s.boss ?? {}))
      is(+k >= 1 && +k <= ACTS && BOSSES.includes(b!), `${n}: ${b} in act ${k}`);
  }
  // What one asks for has to be there: the lever only in the hall, and a king to hit.
  for (const g of ALL) {
    const { id } = wishOf(g, 'vanlig');
    if (id === 'trap') same(TOUR[g.place].twist, 'hatch', `${name(g)}: nowhere to send them`);
    if (id === 'gulps')
      is(
        [1, 2, 3].some((n) => bossAt(g, n) === 'kong'),
        `${name(g)}: no king`,
      );
  }
  same(setAt({ place: 'castle', night: 2 }, 3), 'natt', 'Lusken comes at night');
});
it('the same show is the same every time, whoever was there before', () => {
  for (const mode of MODES)
    for (const g of ALL) {
      const a = World.on(g, mode),
        b = World.on(g, mode),
        bot = new Bot(HANDS.keen, 5);
      for (let n = 1; n <= ACTS; n++) {
        a.begin(n);
        b.begin(n);
        same(a.act, b.act, `${mode} ${name(g)} act ${n}`);
        // In one of them somebody plays for a while; in the other nobody does.
        for (let t = 0; t < 4; t += 1 / 60) {
          bot.step(a, 1 / 60);
          a.update(1 / 60);
        }
        a.drain();
        a.idle();
        b.idle();
      }
      same(b.perks, { ...noPerks(), ...b.perks }, 'the bag');
      is(!(mode === 'lett' && b.perks.nose), `${name(g)}: in Lett there is no use for a nose`);
    }
});
it('who comes on is on the bill: the star first, and nobody by the door who cannot walk', () => {
  let doors = 0,
    sly = 0;
  for (const mode of MODES)
    for (const g of ALL) {
      const w = World.on(g, mode),
        s = showOf(g),
        cast: string[] = s.cast.map(([k]) => k);
      for (let n = 1; n <= ACTS; n++) {
        w.begin(n);
        const { cues, boss, cap } = w.act,
          here = `${mode} ${name(g)} act ${n}`;
        same([boss, w.bossFor(n) !== null], [!!s.boss?.[n], !!s.boss?.[n]], here);
        is(cap >= 1 && cues.length >= 2, `${here}: ${cues.length} cues, ${cap} at a time`);
        if (boss) {
          same(cues[0]!.kind, s.boss![n], here);
          continue;
        }
        if (s.star && n === 1) {
          same(cues[0]!.kind, s.star, here);
          is(cues[1]!.gap > cues[2]!.gap * 0.6, `${here}: the star is not alone for long`);
        }
        for (const [i, c] of cues.entries()) {
          is(cast.includes(c.tower ? 'tower' : c.kind) || c.kind === 'lodden' || c.ruse, `${here}: ${c.kind}`);
          if (!c.door) continue;
          doors++;
          is(i && s.door && !c.ruse && !c.tower && !c.peek, `${here}: by the door`);
          is(!['flaks', 'dusk', 'pysen'].includes(c.kind), `${here}: ${c.kind} on foot`);
        }
        sly += cues.filter((c) => c.ruse).length;
      }
    }
  is(doors > 20 && sly > 60, `${doors} by the door, ${sly} with something up their sleeve`);
});
it('what is wrong at a place is wrong all evening, nobody can ask for more of it, and after the third act it is over', () => {
  for (const g of ALL) {
    const w = World.on(g);
    for (let n = 1; n <= ACTS; n++) {
      w.begin(n);
      const k = TOUR[g.place].twist;
      same([w.act.twist, w.twistsFor(n)], [k ? [k] : [], k ? [k] : []], name(g));
      same([w.daresFor(n), w.last, w.setFor(n)], [false, n === ACTS, setAt(g, n)], name(g));
      same(w.like, showOf(g).as[n - 1], name(g));
      same(w.things.filter((t) => t.kind === 'spak').length, g.place === 'hall' ? 1 : 0, `${name(g)}: levers`);
    }
  }
  // At home there is nothing of all this.
  const w = new World(3);
  for (let n = 1; n <= 30; n++) {
    w.begin(n);
    is(!w.last && !w.things.some((t) => t.kind === 'spak'), `act ${n}`);
    is(!w.act.twist.some((k) => k === 'hatch' || k === 'sea' || k === 'belt'), `act ${n}: ${w.act.twist}`);
    run(w, 1);
    same([w.heel, w.buns.x, w.hatch.open], [0, 0, 0], `act ${n}`);
  }
});

// ------------------------------------------------------------ what there is about them

it('the lever: down go those who stand on the doors, and nobody else', () => {
  const { w } = at('hall'),
    on = runs(w, TRAP.x),
    left = runs(w, -TRAP.x),
    beside = runs(w, TRAP.x + TRAP.wide + 0.35),
    behind = runs(w, TRAP.x, TRAP.from - 0.6);
  (w as unknown as Inside).enter('gele', 1.1, 1, 0);
  const above = w.actors[4]!;
  above.nextGag = 999;
  for (const a of [on, left, beside, behind]) a.frozen = 9; // (They wait there for it.)
  const e = [...pull(w), ...run(w, 0.3)];
  same([of(e, 'hatch').length, of(e, 'hatch')[0]?.on], [1, true], 'they do not open');
  same(
    of(e, 'sink')
      .map((x) => x.id)
      .sort(),
    [on.id, left.id].sort(),
    'who goes down',
  );
  same(
    [on, left].map((a) => [a.ko, a.phase, a.exit]),
    Array(2).fill([true, 'exit', 'trap']),
    'how',
  );
  same(
    [beside, behind, above].map((a) => a.ko),
    [false, false, false],
    'the others',
  );
  same([w.tally.trap, w.hits, w.kos], [2, 1, 2], 'counted: one good shot, and two of them gone');
  is(w.whole && w.plate === 3, 'and the buns are all there');
  const s = of(e, 'score');
  is(s.length === 2 && s[1]!.n > s[0]!.n, `the second one is worth more: ${s.map((x) => x.n)}`);
});
it('the doors shut again by themselves, and the lever needs a while', () => {
  const { w } = at('hall');
  let shut = 0;
  const first = of(pull(w), 'hatch').length;
  same([first, w.lever], [1, 0], 'not open');
  for (let t = 0; t < 3 && !shut; t += STEP) {
    w.update(STEP);
    if (of(w.drain(), 'hatch').some((e) => !e.on)) shut = t;
  }
  is(shut > 0.4 && shut < 1.6 && w.hatch.open === 0, `shut after ${shut.toFixed(2)} s`);
  // Whoever walks there now walks on wood.
  const a = runs(w, TRAP.x);
  a.frozen = 1;
  is(!of(pull(w), 'hatch').length && !a.ko, 'it works at once');
  run(w, 3.6);
  same(w.lever, 1, 'ready again');
  same(of(pull(w), 'hatch').length, 1, 'it does not work again');
  // And it is no use to throw at it all the time: for a while each time it is just a lever.
  const q = at('hall').w;
  let n = 0;
  for (let i = 0; i < 30; i++) n += of([...pull(q), ...run(q, 0.4)], 'hatch').filter((x) => x.on).length;
  is(n >= 4 && n <= 9, `opened ${n} times in ${q.actTime.toFixed(0)} s`);
});
it('whoever goes down with a bun lets go of it, and whoever goes down before that never gets one', () => {
  let saved = 0,
    none = 0;
  for (const wait of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) {
    const { w } = at('hall'),
      a = runs(w, 2.6),
      buns = w.plate;
    for (let t = 0; t < 8 && a.phase !== 'grab'; t += STEP) w.update(STEP);
    w.drain();
    const e = [...run(w, wait), ...pull(w), ...run(w, 1)];
    if (!w.tally.trap) continue;
    if (of(e, 'saved').length) saved++;
    else none++;
    same([a.bun, w.plate, w.stolen, of(e, 'stolen').length], [false, buns, 0, 0], `after ${wait} s`);
  }
  is(saved && none, `${none} went down without a bun, and ${saved} with one`);
});
it('at sea everything that hangs goes to the same side, now this one and now that', () => {
  for (const night of NIGHTS)
    for (let n = 1; n <= ACTS; n++) {
      const { w, a } = at(
        'ferry',
        [
          ['lodden', -1.6, 5.5, 0],
          ['klump', 0, 5, 0],
          ['prikk', 1.6, 6, 0],
        ],
        'vanlig',
        night,
      );
      w.act.n = n;
      const home = a.map((x) => x.rope!.ax),
        long = a.map((x) => x.rope!.len);
      let left = 0,
        right = 0,
        odd = 0,
        most = 0,
        t = 0;
      const e: Ev[] = [];
      for (; t < 16; t += STEP) {
        // (They stay up there for as long as it takes.)
        a.forEach((x, i) => (x.rope!.len = long[i]!));
        w.update(STEP);
        e.push(...w.drain());
        if (t < 0.4) is(Math.abs(w.heel) < 0.02, `${w.heel} at once`);
        const d = a.map((x, i) => x.x - home[i]!);
        most = Math.max(most, Math.abs(w.heel));
        if (d.every((x) => x > 0.12)) right++;
        if (d.every((x) => x < -0.12)) left++;
        if (t > 4 && Math.max(...d) > 0.3 && Math.min(...d) < -0.3) odd++;
        is(
          a.every((x) => Math.abs(x.x) < SIDE + 0.4),
          'out of the picture',
        );
      }
      is(right > 200 && left > 200, `night ${night} act ${n}: ${left} steps to the left, ${right} to the right`);
      is(odd < 60, `night ${night} act ${n}: ${odd} steps each in its own direction`);
      is(most > 0.07 && most < 0.17, `it leans ${most.toFixed(3)}`);
      const r = of(e, 'roll').map((x) => x.to);
      is(r.length >= 4 && r.every((x, i) => !i || x === -r[i - 1]!), `it rolls ${r}`);
    }
  // Further on it leans more, and when it is over the sea is calm.
  const w = World.on({ place: 'ferry', night: 1 });
  w.begin(3);
  run(w, 7);
  w.state = 'clear';
  run(w, 3);
  is(Math.abs(w.heel) < 0.001, `it still leans ${w.heel}`);
  w.idle();
  same(w.heel, 0, 'in front of the curtain');
});
it('when the ship leans the food goes the way everything goes, and uphill is slower than downhill', () => {
  for (const to of [1, -1]) {
    const { w } = at('ferry');
    let i = 0;
    while (w.heel * to < 0.06 && i++ < 3000) w.update(STEP);
    is(w.bend * to > 1, `it does not bend: ${w.bend}`);
    is(w.slope(to) > 1.1 && w.slope(-to) < 0.9 && w.slope(-to) > 0.3, `${w.slope(1)} ${w.slope(-1)}`);
    w.reload = 0;
    w.aim = { on: true, x: 0, y: 6 };
    is(w.release(), 'nothing went');
    // It sets out to the other side, and lands where the sight was.
    let x = 0,
      most = 0;
    while (w.shots.length && w.shots[0]!.z > 0) {
      x = w.shots[0]!.x;
      if (Math.abs(x) > Math.abs(most)) most = x;
      w.update(STEP);
    }
    is(most * to < -0.012 && Math.abs(x) < 0.05, `it goes by way of ${most.toFixed(3)} and ends at ${x.toFixed(3)}`);
    // Whoever is knocked off falls to the low side, and goes on rolling that way.
    const q = at('ferry', [['gele', 0, 5.5, 0]]),
      a = q.a[0]!,
      long = a.rope!.len;
    a.small = true;
    i = 0;
    while (q.w.heel * to < 0.06 && i++ < 3000) {
      a.rope!.len = long;
      q.w.update(STEP);
    }
    const from = a.x;
    q.w.reload = 0;
    aim(q.w, a);
    is(q.w.release(), 'nothing went');
    q.w.aim.on = false;
    for (let t = 0; t < 3 && a.phase !== 'down'; t += STEP) q.w.update(STEP);
    is(
      (a.x - from) * to > 0.3,
      `it falls ${(a.x - from).toFixed(2)} to the side when the floor leans ${q.w.heel.toFixed(2)}`,
    );
  }
});
it('in the factory the buns ride from side to side, and whoever is after them keeps up', () => {
  for (const mode of ['vanlig', 'lett'] as const) {
    const { w } = at('sweets', [], mode);
    let lo = 0,
      hi = 0,
      stood = 0,
      quick = 0;
    const e: Ev[] = [];
    for (let t = 0; t < 30; t += STEP) {
      const x = w.buns.x;
      w.update(STEP);
      e.push(...w.drain());
      lo = Math.min(lo, w.buns.x);
      hi = Math.max(hi, w.buns.x);
      if (w.buns.x === x) stood += STEP;
      quick = Math.max(quick, Math.abs(w.buns.x - x) / STEP);
    }
    is(Math.abs(lo + 1.3) < 0.02 && Math.abs(hi - 1.3) < 0.02, `${mode}: from ${lo} to ${hi}`);
    is(stood > 3 && stood < 15, `${mode}: it stands still for ${stood.toFixed(1)} s of 30`);
    is(Math.abs(quick - (mode === 'lett' ? 0.3 : 0.5)) < 0.01, `${mode}: ${quick} m/s`);
    const b = of(e, 'belt').map((x) => x.to);
    is(b.length > 5 && b.every((x, i) => (i % 2 ? x === 0 : x !== 0)), `${mode}: ${b}`);
    is(
      b.filter((x) => x).every((x, i, l) => !i || x === -l[i - 1]!),
      `${mode}: ${b}`,
    );
    w.idle();
    same([w.buns.x, w.buns.v], [0, 0], 'in front of the curtain');
  }
  // Nobody at the sling: they get their buns all the same, from either side and wherever the plate is.
  let got = 0;
  for (const wait of [0.2, 1.7, 3.1, 4.8, 6.3, 7.7])
    for (const side of [1, -1]) {
      const { w } = at('sweets');
      run(w, wait);
      const a = runs(w, 2.6 * side);
      for (let t = 0; t < 9 && !a.bun && a.id > 0; t += STEP) {
        w.update(STEP);
        const g = of(w.drain(), 'grab')[0];
        if (g) is(Math.abs(a.x - w.buns.x) < 1, `${a.x.toFixed(2)} grabs a bun at ${w.buns.x.toFixed(2)}`);
      }
      got += Number(!!a.bun);
    }
  same(got, 12, 'who got one');
});
it('by the door: on tiptoe first, then at a run, and in the light all the way', () => {
  for (const x of [2.6, -2.6]) {
    const { w } = at('hall');
    w.act.cues = [{ kind: 'lodden', gap: 0, x, n: 2, row: 1, peek: false, door: true }];
    (w as unknown as { cueT: number }).cueT = 0;
    run(w, 0.05);
    same(w.actors.length, 2, 'they are not both there');
    const a = w.actors[0]!;
    is(a.sly && a.phase === 'run' && Math.abs(a.x) > WING - 0.1 && a.y === a.foot && !a.rope, `${a.phase} at ${a.x}`);
    let slow = 0,
      fast = 0,
      near = 0;
    for (let t = 0; t < 14 && a.phase === 'run'; t += STEP) {
      const [q, was] = [a.x, a.sly];
      w.update(STEP);
      const v = Math.abs(a.x - q) / STEP;
      if (was && a.sly) slow = Math.max(slow, v);
      else if (!near) near = Math.abs(a.x);
      if (!a.sly) fast = Math.max(fast, v);
    }
    is(slow > 0.3 && slow < fast * 0.6, `${slow.toFixed(2)} on tiptoe, ${fast.toFixed(2)} at a run`);
    is(near > 1.5 && near < SIDE - 0.5, `it runs from ${near.toFixed(2)}`);
    is(a.phase !== 'run', `and never gets there`);
  }
  // It can be hit on its way.
  const { w } = at('hall');
  w.act.cues = [{ kind: 'lodden', gap: 0, x: 2.6, n: 1, row: 1, peek: false, door: true }];
  (w as unknown as { cueT: number }).cueT = 0;
  while (!w.actors[0] || Math.abs(w.actors[0].x) > SIDE - 0.4) w.update(STEP);
  const a = w.actors[0]!;
  w.drain();
  w.reload = 0;
  aim(w, a);
  is(a.sly && w.release(), 'nothing went');
  w.aim.on = false;
  run(w, 1);
  is(a.ko && w.plate === 3, `on tiptoe it cannot be hit: ${a.phase}`);
});

// ------------------------------------------------------------ what the paper makes of it

it('the die: lost, as many as the act; won, a four, and one more for each of the other two', () => {
  const g: Gig = { place: 'woods', night: 0 };
  for (const mode of MODES)
    for (const [act, state, stolen, rope, want] of [
      [1, 'over', 3, 0, 1],
      [2, 'over', 3, 99, 2],
      [3, 'over', 3, 99, 3],
      [2, 'clear', 0, 99, 2],
      [3, 'clear', 2, 0, 4],
      [3, 'clear', 0, 0, 5],
      [3, 'clear', 1, 99, 5],
      [3, 'clear', 0, 99, 6],
    ] as const) {
      const w = World.on(g, mode);
      w.begin(act);
      w.state = state;
      w.stolen = stolen;
      w.tally.rope = rope;
      const v = verdict(g, w),
        here = `${mode}: act ${act}, ${state}, ${stolen} stolen, ${rope}`;
      same(v.dice, mode === 'lett' ? Math.max(3, want) : want, here);
      same([v.won, v.dice >= WON], Array(2).fill(act === 3 && state === 'clear'), here);
      same([v.whole, v.wish], [stolen === 0, rope > 0], here);
      is(wished(g, w) <= wishOf(g, mode).goal, `${here}: more than was wished for`);
    }
});

// ------------------------------------------------------------ the route

it('the road opens one stop at a time, and every stop can be reached by going where it says', () => {
  const l: number[] = Array(GIGS).fill(0),
    open = (): string[] => ALL.filter((g) => nightOpen(l, g)).map(name);
  same(open(), ['hall 0'], 'to begin with');
  l[0] = 3;
  same(open(), ['hall 0'], 'it did not go well');
  l[0] = WON;
  same(open(), ['hall 0', 'hall 1', 'woods 0'], 'after a Friday that went well');
  same([placeOpen(l, 'woods'), placeOpen(l, 'ferry')], [true, false], 'places');
  // Somebody who always goes where it says, and always gets a four, is everywhere; and then after sixes; and then nowhere.
  for (const from of [0, 5]) {
    const best: number[] = Array(GIGS).fill(0),
      been: number[] = [];
    let g = gigAt(from);
    if (from) best[0] = WON;
    for (const n of [WON, 6]) {
      for (let i = 0; i < GIGS + 5 && best.some((x) => x < n); i++) {
        g = heading(best, best, g);
        is(nightOpen(best, g), `${name(g)} is not open`);
        best[gigNo(g)] = n;
        been.push(gigNo(g));
      }
      is(
        best.every((x) => x >= n),
        `${best}`,
      );
    }
    is(been.length <= 2 * GIGS, `${been.length} evenings`);
    same([onward(best, best, g), heading(best, best, g)], [null, g], 'and when all of it is gold');
  }
  // What did not go well is tried again, and what is open counts for all ways of playing.
  const all = Array(GIGS).fill(WON),
    none = Array(GIGS).fill(0);
  same(heading(all, none, { place: 'mine', night: 1 }), { place: 'mine', night: 1 }, 'once more');
  same(onward(all, none, { place: 'mine', night: 1 }), { place: 'mine', night: 2 }, 'or on');
  same(onward(all, all, { place: 'castle', night: 2 }), { place: 'hall', night: 0 }, 'round again, for the sixes');
  same(bestOf([[1, 5], [4, 2], []]).slice(0, 3), [4, 5, 0], 'the best of several');
});
it('three good evenings conquer a place, and three sixes make it gold', () => {
  for (const p of PLACES) {
    const l: number[] = Array(GIGS).fill(0);
    for (const night of NIGHTS) {
      same([conquered(l, p), golden(l, p)], [false, false], `${p} before ${night}`);
      l[gigNo({ place: p, night })] = night ? 6 : WON;
    }
    same([conquered(l, p), golden(l, p)], [true, false], p);
    l[gigNo({ place: p, night: 0 })] = 6;
    same([conquered(l, p), golden(l, p)], [true, true], p);
    same(
      PLACES.filter((q) => conquered(l, q)),
      [p],
      'and no other',
    );
  }
});

// ------------------------------------------------------------ into the play further on

it('whoever knows how it begins may begin further on, with a bag that is as full as it would have been', () => {
  same(
    [0, 7, 8, 12, 13, 17, 18, 99].map((n) => startsFor(n).length),
    [0, 0, 1, 1, 2, 2, 3, 3],
    'where one may begin',
  );
  for (const mode of MODES)
    for (const from of STARTS)
      for (const id of PACK_IDS) {
        const l = packed(id, from, mode),
          here = `${mode} ${id} from ${from}`;
        same(
          l.reduce((s, [, n]) => s + n, 0),
          from - 1,
          `${here}: how many`,
        );
        same(new Set(l.map(([k]) => k)).size, l.length, here);
        for (const [k, n] of l) is(n <= PERKS[k].max, `${here}: ${n} ${k}`);
        is(!(mode === 'lett' && l.some(([k]) => k === 'nose')), `${here}: a nose`);
        const w = World.hurry(from, id, 77, mode);
        same([w.from, w.score, w.plate, w.mode], [from, 0, new World(1, mode).plate, mode], here);
        w.begin(from);
        // It is the play itself, and it is remembered where it began.
        const q = new World(77, mode);
        q.begin(from);
        same([w.act, w.gig, w.last], [q.act, null, false], here);
        same(World.load(JSON.parse(JSON.stringify(w.save()))).from, from, `${here}: put away and taken up again`);
      }
  const w = new World(5);
  w.begin(1);
  is(!('from' in w.save()) && World.load(w.save()).from === 1, 'who began at the beginning is not marked');
  for (const id of PACK_IDS) is(packed(id, 11).length >= 5, `${id}: a bag of one thing only`);
});

// ------------------------------------------------------------ is it any good?

/** So many times each evening is played by each of them; and so often it has to go well (of all evenings, and of each one). */
const N = 6,
  middle = (l: number[]): number => l.sort((a, b) => a - b)[l.length >> 1]!;
for (const [who, mode, all, each] of [
  ['casual', 'vanlig', 0.72, 0.33],
  ['child', 'lett', 0.82, 0.5],
  ['keen', 'vrien', 0.55, 0.16],
] as const)
  it(`on tour one can win: ${who} in ${mode}, all the evenings`, () => {
    const secs: number[] = [],
      odd: string[] = [];
    let won = 0,
      six = 0;
    for (const g of ALL) {
      let here = 0;
      for (let i = 0; i < N; i++) {
        const r = play(100 + i * 7, HANDS[who], mode, ACTS, undefined, World.on(g, mode), 0, wishOf(g, mode).id),
          v = verdict(g, r.w);
        is(!r.stuck, `${name(g)}: ${r.stuck}`);
        here += Number(v.won);
        six += Number(v.dice === 6);
        if (v.won) secs.push(r.acts.reduce((s, a) => s + a.secs, 0));
      }
      won += here;
      if (here < N * each) odd.push(`${name(g)} ${here} of ${N}`);
    }
    const k = won / (N * GIGS),
      m = middle(secs);
    console.log(
      `      ${(100 * k).toFixed(0)} % won, ${((100 * six) / (N * GIGS)).toFixed(0)} % sixes, ${m.toFixed(0)} s (${secs[0]!.toFixed(0)}–${secs[secs.length - 1]!.toFixed(0)})`,
    );
    is(k >= all, `only ${(100 * k).toFixed(0)} % won`);
    same(odd, [], 'too hard');
    is(m > 50 && m < 150 && secs[secs.length - 1]! < 300, `it takes ${m.toFixed(0)} s`);
    if (who === 'casual') is(six > 0.08 * N * GIGS && six < 0.45 * N * GIGS, `${six} sixes`);
  });
it('what the audience wishes for can be had: every one of the evenings is a six for somebody, sooner or later', () => {
  const never: string[] = [];
  for (const mode of ['vanlig', 'lett'] as const)
    for (const g of ALL) {
      let ok = false;
      // (Some are too quick for their own good: whoever wants the King to breathe in has to let him.)
      for (let i = 0; i < 32 && !ok; i++) {
        const hand = [HANDS.keen, HANDS.sure, HANDS.casual, HANDS.child][i % 4]!,
          { w } = play(500 + i, hand, mode, ACTS, undefined, World.on(g, mode), 0, wishOf(g, mode).id);
        ok = verdict(g, w).dice === 6;
      }
      if (!ok) never.push(`${mode} ${name(g)}`);
    }
  same(never, [], 'no six in thirty-two evenings');
});
it('in a hurry one gets further on in a few minutes, but nobody gets anything for nothing', () => {
  for (const from of STARTS) {
    const on: number[] = [];
    for (let i = 0; i < 12; i++) {
      const w = World.hurry(from, PACK_IDS[i % 3]!, 900 + i, 'vanlig'),
        bot = new Bot(HANDS.casual, 900 + i);
      let n = from;
      for (; n < from + 12; n++) {
        w.begin(n);
        for (let t = 0; t < 200 && w.state === 'play'; t += 1 / 60) {
          bot.step(w, 1 / 60);
          w.update(w.calm / 60);
          w.drain();
        }
        if (w.state !== 'clear') break;
        w.take(w.offer()[0]!);
        w.idle();
      }
      on.push(n - from);
    }
    const m = middle(on);
    console.log(`      from ${from}: ${on.join(' ')} acts`);
    is(m >= 1 && m <= 11, `from ${from} one gets ${m} acts further`);
  }
});
done();
