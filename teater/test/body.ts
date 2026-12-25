import type { Creature } from '../src/actors/models';
import { Dice, TAU } from '../src/core/math';
import { type Body, calm, FIRM, ground, inertia, loose, meet, reach, sail, SOFT, STUFF, tied } from '../src/sim/body';
import type { Actor } from '../src/sim/types';
import { G } from '../src/sim/place';
import { dummy } from '../src/sim/tricks';
import { MASS, STEP, World } from '../src/sim/world';
import { HANDS, play } from './bot';
import { done, is, it } from './check';
import { at, Inside, run, stage } from './stage';

/** The laws that everything falls, bounces, rolls and collides by. */
const KINDS = Object.keys(STUFF) as Creature[],
  body = (d: Dice, rx = d.f(0.3, 1), ry = d.f(0.3, 1.2)): Body => ({
    x: 0,
    y: 5,
    vx: d.f(-9, 9),
    vy: d.f(-12, 8),
    angle: d.f(TAU),
    spin: d.f(-10, 10),
    rx,
    ry,
  }),
  energy = (b: Body, m: number, g = 0): number =>
    0.5 * m * (b.vx ** 2 + b.vy ** 2) + 0.5 * inertia(b, m) * b.spin ** 2 + m * g * b.y,
  spot = { x: 0, y: 0 };

it('two that meet: together they have as much speed and turn after it as before, and never more energy', () => {
  const d = new Dice(5);
  let met = 0,
    lost = 0;
  for (let i = 0; i < 4000; i++) {
    const a = body(d),
      b = body(d),
      ma = d.f(0.3, 3),
      mb = d.f(0.3, 9),
      w = d.f(TAU),
      nx = Math.cos(w),
      ny = Math.sin(w),
      far = 0.85 * (reach(a, nx, ny, spot) + reach(b, -nx, -ny, spot));
    b.x = a.x + nx * far;
    b.y = a.y + ny * far;
    const sum = (): number[] => [
        ma * a.vx + mb * b.vx,
        ma * a.vy + mb * b.vy,
        ma * (a.x * a.vy - a.y * a.vx) +
          inertia(a, ma) * a.spin +
          mb * (b.x * b.vy - b.y * b.vx) +
          inertia(b, mb) * b.spin,
      ],
      p = sum(),
      e = energy(a, ma) + energy(b, mb),
      j = meet(a, loose(a, ma), b, loose(b, mb), nx, ny, { spring: d.f(), rub: d.f() }),
      q = sum(),
      left = energy(a, ma) + energy(b, mb);
    p.forEach((v, k) => is(Math.abs(v - q[k]!) < 1e-6, `${['sideways', 'upwards', 'round'][k]}: ${v} and ${q[k]}`));
    is(left <= e + 1e-6, `energy ${e} and ${left}`);
    if (!j) continue;
    met++;
    lost += (e - left) / e;
    // They do not go on into each other.
    is(
      meet({ ...a }, loose(a, ma), { ...b }, loose(b, mb), nx, ny, SOFT) < j + 1e-9,
      'they push each other harder the second time',
    );
  }
  is(met > 1200 && lost / met > 0.05, `${met} met, and lost ${((100 * lost) / met).toFixed(0)} %`);
});
it('who hangs can only be moved along the arc of the rope, and what stands fast does not move at all', () => {
  const d = new Dice(6);
  for (let i = 0; i < 1500; i++) {
    const a = body(d),
      o = body(d),
      m = d.f(0.3, 3),
      load = d.f(0.3, 5),
      th = d.f(-0.8, 0.8),
      v = d.f(-4, 4),
      w = d.f(TAU);
    o.vx = v * Math.cos(th);
    o.vy = v * Math.sin(th);
    o.spin = 0;
    o.x = a.x + Math.cos(w);
    o.y = a.y + Math.sin(w);
    const e = energy(a, m) + 0.5 * load * v * v;
    meet(a, loose(a, m), o, tied(load, th), Math.cos(w), Math.sin(w), SOFT);
    is(Math.abs(o.vy * Math.cos(th) - o.vx * Math.sin(th)) < 1e-9 && o.spin === 0, 'it leaves its arc');
    is(energy(a, m) + 0.5 * load * (o.vx ** 2 + o.vy ** 2) <= e + 1e-6, 'energy out of nothing');
    const s = { ...o };
    meet(a, loose(a, m), o, FIRM, Math.cos(w), Math.sin(w), SOFT);
    is(s.vx === o.vx && s.vy === o.vy && s.spin === o.spin, 'what stands fast has moved');
  }
});
it('let fall from anywhere and any way up: it bounces and rolls with less and less energy, and comes to rest lying down', () => {
  const d = new Dice(7),
    slow: string[] = [];
  for (const kind of KINDS)
    for (let i = 0; i < 24; i++) {
      const w = new World(1),
        size = w.make(kind, 0, 1, false),
        b = { ...body(d, size.rx, size.ry), y: d.f(1.5, 8), vx: d.f(-5, 5) },
        m = MASS[kind];
      let e = energy(b, m, G),
        t = 0,
        touched = 0;
      for (; t < 12; t += STEP) {
        sail(b, G, 20, STEP);
        const hit = ground(b, m, STUFF[kind], G, STEP) > 0,
          now = energy(b, m, G);
        is(now <= e + m * 0.02, `${kind} gets energy: ${e.toFixed(3)} and ${now.toFixed(3)}`);
        e = now;
        is(b.y > Math.min(b.rx, b.ry) * 0.8 - 1e-6, `${kind} is in the floor`);
        if (hit && !touched) touched = t;
        if (touched && hit && calm(b)) break;
      }
      const took = t - touched;
      if (took > 2.4) slow.push(`${kind} ${took.toFixed(1)}`);
      is(took < 5, `${kind} is not at rest after ${took.toFixed(1)} s`);
      // The tall ones do not stay on their heads.
      if (size.ry > size.rx * 1.45) is(Math.cos(b.angle) > -0.76, `${kind} stands on its head: ${b.angle}`);
    }
  is(slow.length < KINDS.length * 24 * 0.12, `slow to come to rest: ${slow.join(', ')}`);
});
it('sent along the floor it is held back until it rolls, and then it rolls to a stop', () => {
  const far = new Map<Creature, number>();
  for (const kind of ['lodden', 'prikk', 'gele', 'blekk'] as const) {
    const a = new World(1).make(kind, 0, 1, false),
      b: Body = { x: 0, y: 0, vx: 5, vy: 0, angle: 0, spin: 0, rx: a.rx, ry: a.rx };
    b.y = reach(b, 0, -1, spot);
    let rolls = false,
      t = 0;
    for (; t < 6 && !calm(b); t += STEP) {
      sail(b, G, 20, STEP);
      ground(b, MASS[kind], STUFF[kind], G, STEP);
      if (Math.abs(b.vx + b.spin * b.y) < 0.3 && b.vx > 1) rolls = true;
      is(b.spin <= 0.01, `${kind} turns the wrong way`);
    }
    // (Blekka is wet, and slides most of the way.)
    is(rolls || kind === 'blekk', `${kind} never rolls`);
    is(b.x > 1 && b.x < 7 && t < 3, `${kind} stops after ${b.x.toFixed(1)} m and ${t.toFixed(1)} s`);
    far.set(kind, b.x);
  }
  is(far.get('blekk')! > far.get('lodden')! + 0.4, `wet ${far.get('blekk')}, furry ${far.get('lodden')}`);
});
it('what is heavy for its width falls faster, and nothing falls faster and faster for ever', () => {
  const speed = (top: number): number => {
    const b: Body = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, rx: 1, ry: 1 };
    for (let t = 0; t < 20; t += STEP) sail(b, G, top, STEP);
    return -b.vy;
  };
  for (const v of [3.2, 12, 20, 30]) is(Math.abs(speed(v) - v) < v * 0.03, `${v}: ${speed(v).toFixed(2)}`);
  // From the same height, on the real stage: the bird after the ball of dough.
  const down = (kind: Creature): number => {
    const { w, a } = stage([[kind, 0, 7, 0]]),
      l = a[0]!;
    l.hp = 1;
    at(w, l, 0, 0);
    w.release();
    for (let t = 0; t < 4; t += STEP) {
      w.update(STEP);
      if (l.floor) return l.t;
    }
    return 9;
  };
  is(down('klump') < down('flaks') - 0.08, `klump ${down('klump').toFixed(2)}, flaks ${down('flaks').toFixed(2)}`);
});

/** One that falls straight down on another that hangs still below it. */
const onto = (above: Creature, below: Creature, x = 0.12, hp = 1): { w: World; a: Actor; o: Actor } => {
  const { w, a } = stage([
      [above, x, 6.4, 0],
      [below, 0, 3.4, 0],
    ]),
    [p, q] = [a[0]!, a[1]!];
  q.z = p.z;
  q.hp = q.max = hp;
  p.hp = 0;
  const T = w as unknown as { topple(a: Actor, dir: number, chain: number, f: object): void };
  T.topple(p, 0, 0, { vx: 0, vy: 0, vz: 0, spin: 0, to: 0, T: 0 });
  return { w, a: p, o: q };
};
it('one that falls on another: the light one flies further from it, and together they have what the first one had', () => {
  const after = (above: Creature, below: Creature): [number, number] => {
    const { w, a, o } = onto(above, below);
    let before = 0;
    for (let t = 0; t < 2 && !o.ko; t += STEP) {
      before = MASS[above] * a.vy + MASS[below] * o.vy;
      w.update(STEP);
    }
    is(o.ko, `${above} does not take ${below} with it`);
    const m = MASS[above] * a.vy + MASS[below] * o.vy;
    is(
      Math.abs(m - before) < 0.3 * MASS[above] + 0.2,
      `${above} on ${below}: ${before.toFixed(1)} before, ${m.toFixed(1)} after`,
    );
    return [a.vy, o.vy];
  };
  const [k, p] = after('klump', 'prikk'),
    [l, m] = after('lodden', 'lodden');
  is(p < k - 1.5, `the light one ${p.toFixed(1)}, the heavy one ${k.toFixed(1)}`);
  is(m < l - 1, `the lower ${m.toFixed(1)}, the upper ${l.toFixed(1)}`);
  // A small one bounces off a heavy one that can stand it, and that one hardly swings.
  const { w, a, o } = onto('prikk', 'klump', 0.3, 3);
  let up = false,
    far = 0;
  for (let t = 0; t < 2; t += STEP) {
    w.update(STEP);
    if (a.vy > 0.5) up = true;
    far = Math.max(far, Math.abs(o.rope?.th ?? 9));
  }
  is(up && far < 0.2, `up again ${up}, it swings ${far.toFixed(2)}`);
});
it('nobody lies inside somebody else, and whoever is hit once more is thrown up, the light ones highest', () => {
  const { w, a } = stage([
    ['lodden', -0.3, 6, 0],
    ['blekk', 0.25, 4.6, 0],
    ['prikk', 0, 3, 0],
  ]);
  for (const o of a) {
    o.z = -0.4;
    o.hp = 1;
  }
  at(w, a[0]!, 0, 0);
  w.release();
  run(w, 2.6);
  const l = a.filter((o) => o.id > 0 && o.ko);
  for (const p of l)
    for (const q of l)
      if (p.id < q.id && Math.abs(p.z - q.z) < 0.4) {
        const far = Math.hypot(q.x - p.x, q.y - p.y);
        is(far > 0.45 * (Math.min(p.rx, p.ry) + Math.min(q.rx, q.ry)), `${p.kind} in ${q.kind}: ${far.toFixed(2)}`);
      }
  const up = (kind: Creature): number => {
    const s = stage([[kind, 0, 6, 0]]),
      o = s.a[0]!;
    o.hp = 0;
    const T = s.w as unknown as { topple(a: Actor, dir: number, chain: number, f: object): void } & Inside;
    T.topple(o, 0, 0, { vx: 0, vy: 0, vz: 0, spin: 0, to: 0, T: 0 });
    run(s.w, 0.3);
    T.strike(o, 'tomat', 1, 0, 0, o.x, o.y, o.z, false);
    return o.vy;
  };
  is(up('prikk') > up('lodden') + 0.5 && up('lodden') > up('klump') + 0.5, 'thrown up again');
});
it('in the thick of it: whoever is knocked off is on the floor and gone in good time, and nobody goes through it', () => {
  const late: string[] = [];
  let n = 0;
  for (const seed of [3, 14, 25]) {
    const w = new World(seed),
      born = new Map<number, number>(),
      turned = new Map<number, number>(),
      air = new Set<number>();
    let t = 0;
    const step = w.update.bind(w);
    w.update = (h: number): void => {
      // (The world goes by whole steps of its own: now two of them, now three.)
      const before = w.time;
      step(h);
      const dt = w.time - before;
      t += h;
      if (!dt) return;
      for (const a of w.actors) {
        // (Cardboard counts for nobody from the start: see test/tricks.ts.)
        if (a.id < 0 || !a.ko || dummy(a)) continue;
        is(Number.isFinite(a.x + a.y + a.angle + a.spin), `${a.kind} is nowhere`);
        is(a.y > 0.1 && Math.abs(a.x) < 4.2, `${a.kind} at ${a.x.toFixed(1)}, ${a.y.toFixed(1)}`);
        // (Not so fast that it is only a blur. Full of air is another matter: it turns where it goes.)
        const round = Math.abs(a.angle - (turned.get(a.id) ?? a.angle)) / dt;
        if (a.hot > 0) air.add(a.id);
        else if (air.delete(a.id)) turned.delete(a.id);
        else {
          is(round < 14.1 || a.phase !== 'fall', `${a.kind} goes round at ${round.toFixed(0)}`);
          turned.set(a.id, a.angle);
        }
        if (!born.has(a.id)) {
          born.set(a.id, t);
          n++;
        }
        // (Not those that are hit again and again, or are full of air.)
        if (a.air || a.boss || a.hot > 0 || w.moon) born.set(a.id, t);
        if (t - born.get(a.id)! > 6) late.push(`${a.kind} ${a.phase}`);
      }
    };
    play(seed, HANDS.casual, 'vanlig', 9, () => {}, w);
  }
  is(n > 300, `only ${n}`);
  is(!late.length, `still there: ${[...new Set(late)].join(', ')}`);
});
done();
