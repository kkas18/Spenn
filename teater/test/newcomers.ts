import { dress, pick } from '../src/actors/dress';
import type { Creature } from '../src/actors/models';
import { shut, sings } from '../src/sim/floor';
import type { Actor, Ev, Food, Mode } from '../src/sim/types';
import { EYE, STEP, World } from '../src/sim/world';
import { done, is, it, same } from './check';
import { at, Inside, run, stage, trouble } from './stage';
/** Those who come later on: the balloon, the troll in the box, the diva and the acrobats; and what happens when nothing weighs anything. */

/** Lets it go on until this is so (or that many seconds are over), and hands over all that happened. */
const until = (w: World, ok: () => boolean, secs = 14): Ev[] => {
  const out: Ev[] = [];
  for (let t = 0; t < secs && !ok(); t += STEP) {
    w.update(STEP);
    out.push(...w.drain());
  }
  is(ok(), `not after ${secs} s: ${w.actors.map((a) => `${a.kind} ${a.phase} ${a.stroll?.now ?? ''}`).join(', ')}`);
  return out;
};
/** One of them on its way over the floor, well in on the stage. */
const walker = (kind: Creature, mode: Mode = 'vanlig'): { w: World; a: Actor } => {
  const { w } = stage([], mode);
  (w as unknown as Inside).enter(kind, 1);
  return { w, a: w.actors[0]! };
};
const throwAt = (w: World, a: Actor, food: Food = 'tomat', hx = 0, hy = 0, secs = 0.6): Ev[] => {
  w.reload = 0;
  w.next = food;
  at(w, a, hx, hy);
  is(w.release(), 'nothing goes');
  return run(w, secs);
};

it('the balloon: his stopper goes, and off he flies, first where he was sent and then into whoever is near', () => {
  const { w, a } = stage([
      ['pysen', 0, 4.4, 0],
      ['lodden', 1.5, 5.4, 0],
      ['lodden', -1.2, 6.4, 0],
      ['lodden', 0.4, 7.2, 0],
    ]),
    p = a[0]!,
    e = throwAt(w, p, 'tomat', -0.5, -0.4, 0.45);
  same([p.ko, e.filter((x) => x.t === 'pop').length], [true, 1], 'the stopper');
  is(p.hot > 0.8, `out of breath after ${p.hot}`);
  let far = 0,
    x = p.x,
    y = p.y;
  const more: Ev[] = [];
  for (let t = 0; t < 1.6; t += STEP) {
    w.update(STEP);
    more.push(...w.drain());
    far += Math.hypot(p.x - x, p.y - y);
    x = p.x;
    y = p.y;
    is(Math.abs(p.x) < 3 && p.y < 9.2 && p.y > 0.3, `he is at ${p.x} ${p.y}`);
  }
  is(far > 5, `he gets only ${far.toFixed(1)} m about`);
  is(more.filter((q) => q.t === 'knock' && q.by === p.id).length >= 2, 'he takes hardly anybody with him');
  is(p.hot <= 0 && p.phase === 'fall', 'he never runs out of air');
  until(w, () => p.phase === 'down' || p.phase === 'exit', 5);
});
it('the balloon gives one knock at a time, and bounces off whoever stands it; frozen he has no air to let out', () => {
  const { w, a } = stage([
      ['pysen', 0, 5, 0],
      ['klump', 1.3, 5, 0],
    ]),
    [p, k] = [a[0]!, a[1]!];
  k.hp = k.max = 50;
  throwAt(w, p, 'tomat', -0.6, 0, 2.4);
  is(k.hp < 50 && k.hp >= 42, `the heavy one has ${k.hp} of 50 left`);
  const f = stage([['pysen', 0, 5, 0]]);
  f.a[0]!.frozen = 3;
  same(
    throwAt(f.w, f.a[0]!, 'tomat')
      .filter((x) => x.t === 'pop' || x.t === 'shatter')
      .map((x) => x.t),
    ['shatter'],
    'frozen',
  );
});
it('one with a chilli in it hurts a boss once, not in every step', () => {
  const w = new World(3);
  w.begin(5);
  until(w, () => !!w.actors.find((a) => a.boss && a.y < 7), 20);
  const k = w.actors.find((a) => a.boss)!,
    a = w.make('lodden', k.x + 1.9);
  Object.assign(a, { y: k.y, z: k.z, phase: 'float', hp: 1 });
  w.actors.push(a);
  w.act.cues = [];
  const was = k.hp;
  (w as unknown as Inside).strike(a, 'chili', 1, 0.3, 0, a.x, a.y, a.z, false);
  run(w, 2.2);
  is(k.hp < was && k.hp >= was - 8, `from ${was} to ${k.hp}`);
});
it('the troll in the box: food bounces off the lid, and up he comes to see who that was; then he can be hit', () => {
  for (const m of ['vanlig', 'lett'] as const) {
    const { w, a } = walker('eskil', m);
    until(w, () => Math.abs(a.x) < 2.6);
    is(shut(a) && a.y < 1 && w.solid(a), 'he is not in his box');
    w.streak = 3;
    const was = w.score,
      e = throwAt(w, a, 'tomat', 0, 0, 0.48);
    same([a.ko, e.some((x) => x.t === 'block' && x.by === 'box')], [false, true], 'the lid');
    is(w.streak === 4 && w.score > was - 1 && w.reload <= 0.02, 'a knock is no hit');
    until(w, () => !shut(a), 1);
    until(w, () => a.stroll!.out > 0.99, 0.6);
    is(a.y > 1.9 && a.gag === 'boo', `he looks out at ${a.y.toFixed(1)}`);
    is(throwAt(w, a).some((x) => x.t === 'hit' && x.ko) && a.ko, 'he does not mind being hit');
    until(w, () => a.phase === 'down' || a.phase === 'exit', 5);
  }
});
it('the troll opens by himself on his way, comes nearer from side to side, and in the end he gets his bun', () => {
  for (const [m, stay] of [
    ['vanlig', 1.7],
    ['lett', 2.55],
  ] as const) {
    const { w, a } = walker('eskil', m);
    let ups = 0,
      open = 0,
      was = false,
      t = 0;
    const z: number[] = [];
    for (; t < 60 && a.phase === 'stroll'; t += STEP) {
      w.update(STEP);
      const o = !shut(a);
      if (o && !was) {
        ups++;
        z.push(a.z);
        is(Math.abs(a.x) < 2.2, `he looks out at the edge (${a.x.toFixed(1)})`);
      }
      if (o) open += STEP;
      was = o;
    }
    is(ups === 3 + (a.phase === 'grab' ? 1 : 0) || ups === 3, `he looks out ${ups} times`);
    is(open > 2.6 * stay && open < 3.6 * stay, `out of the box for ${open.toFixed(1)} s`);
    is(z[1]! > z[0]! + 0.4 && z[2]! > z[1]! + 0.4, `he does not come nearer: ${z.map((q) => q.toFixed(1)).join()}`);
    const plate = w.plate;
    run(w, 1);
    same([a.bun, w.plate], [true, plate - 1], 'the bun');
    until(w, () => a.id < 0, 12);
  }
});
it('what is heavy goes through the lid, and a splash beside it does not', () => {
  for (const food of ['melon', 'rakett', 'gull'] as const) {
    const { w, a } = walker('eskil');
    until(w, () => Math.abs(a.x) < 2.4);
    is(shut(a), 'he is out');
    throwAt(w, a, food);
    is(a.ko, `${food} does not get in`);
  }
  const { w, a: l } = stage([['klump', 1.6, 2.6, 1]]),
    o = l[0]!;
  (w as unknown as Inside).enter('eskil', 1);
  const a = w.actors[1]!;
  until(w, () => Math.abs(a.x) < 2.1);
  o.hp = 1;
  w.perks.pie = 1;
  throwAt(w, o, 'pai', 0, 0, 0.6);
  is(o.ko && !a.ko && a.stroll!.now !== 'walk', `a pie beside the box: ${o.ko} ${a.ko} ${a.stroll!.now}`);
});
it('while the diva sings all the others hurry; a hit ends it, and one in the open mouth is worth two', () => {
  const down = (song: boolean, m: Mode = 'vanlig'): number => {
    const { w } = stage([['lodden', 1.8, 8, 0]], m),
      l = w.actors[0]!;
    if (song) (w as unknown as Inside).enter('aria', -1);
    const d = w.actors[1];
    if (d) until(w, () => sings(d));
    else run(w, 1);
    const y = l.rope!.len;
    run(w, 1);
    return l.rope!.len - y;
  };
  const [quiet, loud] = [down(false), down(true)];
  is(loud > quiet * 1.7 && loud < quiet * 1.9, `${quiet.toFixed(2)} m in a second, with her ${loud.toFixed(2)}`);
  is(down(true, 'lett') < down(false, 'lett') * 1.55, 'in Lett as much');
  const { w, a } = walker('aria');
  until(w, () => sings(a));
  same([a.hp, a.gag, a.face], [2, 'sing', 'scream'], 'she sings');
  const e = throwAt(w, a, 'tomat', 0, -0.4, 0.5);
  same([a.hp, sings(a), a.gag], [1, false, 'cough'], 'a hit in the dress');
  is(
    e.some((x) => x.t === 'score' && x.label === 'note' && x.n > 0),
    'there is nothing for it',
  );
  until(w, () => sings(a));
  a.hp = 2;
  throwAt(w, a, 'tomat', 0, 0.8, 0.5);
  same([a.ko, w.tally.mouth], [true, 1], 'in the mouth');
});
it('the gong puts an end to a song too, and left alone she sings three times and takes a bun', () => {
  const { w, a } = walker('aria');
  until(w, () => sings(a));
  w.hush = 1;
  run(w, 0.1);
  is(!sings(a), 'she sings on');
  const b = walker('aria');
  let songs = 0,
    was = false;
  until(
    b.w,
    () => {
      const s = sings(b.a);
      if (s && !was) songs++;
      was = s;
      return b.a.bun;
    },
    60,
  );
  same(songs, 3, 'songs');
});
/** Three acrobats, from below. */
const tower = (mode: Mode = 'vanlig'): { w: World; l: Actor[] } => {
  const { w } = stage([], mode);
  (w as unknown as { stack(x: number): void }).stack(1);
  const l = [...w.actors];
  until(w, () => Math.abs(l[0]!.x) < 2.2);
  return { w, l };
};
it('the acrobats: hit the lowest one and all three come down, hit the one on top and the others go on', () => {
  for (const [i, n] of [
    [0, 3],
    [1, 2],
    [2, 1],
  ] as const) {
    const { w, l } = tower();
    is(l[1]!.y - l[0]!.y > 1.1 && l[2]!.y - l[1]!.y > 1.1, 'they do not stand on each other');
    for (let t = 0; t < 1.5; t += STEP) {
      w.update(STEP);
      is(Math.abs(l[2]!.x - l[0]!.x) < 0.7, `the one on top is ${(l[2]!.x - l[0]!.x).toFixed(2)} m out`);
    }
    const e = [...w.drain(), ...throwAt(w, l[i]!)];
    same(l.filter((o) => o.ko).length, n, `down when number ${i + 1} from below is hit`);
    same(e.filter((x) => x.t === 'score' && x.label === 'tower').length, n - 1, 'points for the tower');
    if (n === 3) is(w.tally.most >= 3, 'that was no domino');
    if (n < 3) {
      run(w, 1);
      is(l[0]!.phase === 'stroll' && !l[0]!.ko, 'the lowest one stops');
    }
  }
});
it('left alone the acrobats jump down at the buns, and all three take one; a frozen one holds the whole tower up', () => {
  const { w, l } = tower();
  w.plate = 5;
  l[1]!.frozen = 1;
  const x = l[0]!.x;
  run(w, 0.8);
  is(Math.abs(l[0]!.x - x) < 0.01, 'they walk on with one of them frozen');
  until(w, () => l.some((o) => o.bun), 60);
  is(
    l.every((o) => !o.tower && !o.under),
    'still on each other',
  );
  let most = 0;
  until(
    w,
    () => {
      most = Math.max(most, l.filter((o) => o.bun).length);
      return l.every((o) => o.id < 0);
    },
    20,
  );
  same(w.stolen, 3, 'buns gone');
});
it('weightless: those that are hit fall up and take those above with them, and nobody gets lost', () => {
  const { w, a } = trouble(
      ['moon'],
      [
        ['lodden', 0, 3.4, 0],
        ['lodden', 0.1, 5.2, 0],
        ['lodden', 0, 7, 0],
      ],
    ),
    y = a[0]!.y;
  is(w.moon, 'as heavy as ever');
  throwAt(w, a[0]!, 'tomat', 0, -0.6, 0.6);
  is(a[0]!.ko && a[0]!.y > y + 0.2, `it goes from ${y} to ${a[0]!.y}`);
  run(w, 1.6);
  same(a.map((o) => o.ko).join(), 'true,true,true', 'who is off');
  until(w, () => a.every((o) => o.id < 0), 8);
  // Food lands where one aims, near and far, high and low.
  let hit = 0,
    all = 0;
  for (const [x, h, row] of [
    [0, 3, 0],
    [1.4, 6.5, 0],
    [-1.2, 5, 1],
    [0.8, 7, 2],
    [-0.6, 3.6, 2],
  ] as const) {
    const s = trouble(['moon'], [['klump', x, h, row]]);
    all++;
    if (throwAt(s.w, s.a[0]!).some((q) => q.t === 'hit' && q.id === s.a[0]!.id)) hit++;
  }
  same(hit, all, 'hits');
});
it('weightless ropes swing far and slowly, but not out of the picture, and those who come down hop to the buns', () => {
  const { w, a } = trouble(
    ['moon'],
    [
      ['lodden', -1, 5.5, 0],
      ['klump', 1.1, 6, 1],
    ],
  );
  let far = 0,
    turns = 0,
    om = 0;
  for (let t = 0; t < 6; t += STEP) {
    w.update(STEP);
    const R = a[0]!.rope!;
    far = Math.max(far, Math.abs(a[0]!.x - R.ax));
    if (R.om * om < 0) turns++;
    om = R.om || om;
    for (const o of a) is(Math.abs(o.x) < (3.3 * (EYE.z - o.z)) / EYE.z, `${o.kind} at ${o.x.toFixed(1)}`);
  }
  is(far > 0.8 && turns >= 2 && turns <= 6, `it swings ${far.toFixed(1)} m, and turns ${turns} times in 6 s`);
  until(w, () => a[0]!.phase === 'hop', 30);
  let high = 0;
  until(
    w,
    () => {
      high = Math.max(high, a[0]!.y);
      return a[0]!.bun;
    },
    20,
  );
  is(high > a[0]!.foot + 0.5, 'it runs as if nothing had happened');
});
// ---- the bosses come round again, with something new each
/** A boss on an empty stage, in the act it comes in, when its number has begun. */
const chief = (kind: Creature, act: number): { w: World; b: Actor } => {
  const { w } = stage([]);
  w.act = { ...w.act, n: act };
  (w as unknown as Inside).enter(kind, 0);
  return { w, b: w.actors[0]! };
};
const smack = (w: World, a: Actor, mouth = false): void =>
  (w as unknown as Inside).strike(a, 'tomat', 1, 0, 0, a.x, a.y, a.z + a.rx, mouth);
it('Kong Rap comes back with a chilli: one burp of it burns a bun, and it takes one in the mouth or three anywhere to stop him', () => {
  const breath = (act: number): { w: World; k: Actor; spiced: boolean } => {
    const { w, b: k } = chief('kong', act);
    Object.assign(k.plot!, { now: 'rest', t: 0, T: 0, n: 1 });
    k.b = 2;
    k.gag = null;
    k.rope!.len = 2.4;
    const e = until(w, () => k.gag === 'inhale', 8);
    e.push(...run(w, 0.1));
    return { w, k, spiced: e.some((x) => x.t === 'spice') };
  };
  for (const act of [5, 20, 35]) same(breath(act).spiced, act > 5, `a chilli in act ${act}`);
  const { w, k } = breath(20),
    plate = w.plate,
    e = until(w, () => k.gag !== 'inhale' && k.gag !== 'burp', 6);
  same([w.plate, w.stolen, e.filter((x) => x.t === 'scorch').length], [plate - 1, 1, 1], 'left alone');
  for (const [mouth, n] of [
    [true, 1],
    [false, 3],
  ] as const) {
    const q = breath(20);
    for (let i = 1; i <= n; i++) {
      same(q.k.gag, 'inhale', `stopped after ${i - 1}`);
      smack(q.w, q.k, mouth);
    }
    same([q.k.gag, q.w.tally.gulps], ['cough', 1], `after ${n}, in the mouth: ${mouth}`);
    run(q.w, 1.5);
    same(q.w.plate, plate, 'and the buns');
  }
});
it('Snorre comes back without dolls, and has strung up the others: they can be hit, and their threads shot off', () => {
  const on = (act: number): { w: World; l: Actor[] } => {
    const { w } = chief('snorre', act);
    until(w, () => w.actors.some((a) => a.doll?.job === 'hang') && !w.actors.some((a) => a.doll?.job === 'come'), 9);
    return { w, l: w.actors.filter((a) => a.doll) };
  };
  is(
    on(10).l.every((a) => a.kind === 'dukke'),
    'they were of wood the first time',
  );
  const { w, l } = on(25);
  same([l.length, new Set(l.map((a) => a.kind)).size], [4, 4], 'four of them, all different');
  is(!l.some((a) => a.kind === 'dukke'), 'wood');
  const a = l.find((o) => o.kind === 'lodden')!;
  a.pan = false;
  a.hp = 1;
  smack(w, a);
  is(a.ko && a.phase === 'fall', 'hitting one of them is of no use');
  const b = l.find((o) => o.kind === 'klump')!,
    R = b.rope!;
  is((w as unknown as { grip(a: Actor): number }).grip(b) > 0.5, 'it holds on to nothing');
  w.reload = 0;
  w.next = 'tomat';
  const y = R.top! - R.len * 0.6,
    s = EYE.z / (EYE.z - b.z);
  w.aim = { on: true, x: (R.ax + Math.tan(R.th) * R.len * 0.6) * s, y: EYE.y + (y - EYE.y) * s };
  w.release();
  run(w, 0.7);
  is(b.ko, 'its threads hold');
  // Left alone they fetch buns, as dolls do.
  const q = on(25),
    plate = q.w.plate;
  run(q.w, 9);
  is(q.w.plate < plate, 'nobody goes for the buns');
});
it('Lusken comes back in company from the start: there are always other shadows about, and light on them is wasted', () => {
  const on = (act: number): { w: World; s: Actor } => {
    const { w, b } = chief('lusken', act);
    until(w, () => b.phase === 'shade', 9);
    return { w, s: b };
  };
  same([on(15).s.plot!.twins.length, on(30).s.plot!.twins.length], [0, 2], 'shadows that are nobody’s');
  const { w, s } = on(30);
  s.hp = Math.floor(s.max / 2);
  s.a = 99;
  s.phase = 'bare';
  s.plot!.now = 'bare';
  s.plot!.T = 0;
  until(w, () => s.phase === 'shade', 4);
  same(s.plot!.twins.length, 3, 'when half of him is gone');
});
it('the four colours of a set are shared evenly by those on the stage, and those who belong together are dressed alike', () => {
  const on: { a: Actor; slot: number }[] = [],
    come = (kind: Creature, more: Partial<Actor> = {}): number => {
      const a = { id: on.length + 1, kind, suit: on.length % 4, small: false, ko: false, ...more } as Actor,
        slot = pick(a, on);
      on.push({ a, slot });
      return slot;
    },
    worn = (): number[] => [0, 1, 2, 3].map((k) => on.filter((o) => o.slot === k).length);
  for (const kind of ['lodden', 'flaks', 'gele', 'lodden', 'dusk', 'blekk', 'abra', 'klump', 'lodden'] as const) {
    come(kind);
    is(Math.max(...worn()) - Math.min(...worn()) <= 1, `one colour takes over: ${worn()}`);
  }
  const jelly = on.find((o) => o.a.kind === 'gele')!;
  same(come('gele', { small: true, suit: jelly.a.suit }), jelly.slot, 'the halves of a jelly');
  const rope = { ax: 0, len: 2, th: 0, om: 0, drive: 0, tick: 0 } as Actor['rope'],
    first = come('prikk', { rope, suit: 1 });
  same(
    [come('prikk', { rope, suit: 1 }), come('prikk', { rope, suit: 1 })],
    [first, first],
    'all who hang in one rope',
  );
  same(come('kong'), -1, 'the king has only the clothes he came in');
  for (const set of [
    ...(['natt', 'skog', 'slott', 'hav', 'godteri'] as const),
    ...(['hall', 'dekk', 'gruve', 'fabrikk', 'krater'] as const),
  ]) {
    const l = [0, 1, 2, 3].map((k) => dress('lodden', 0, set, k).a);
    same(new Set(l).size, 4, `four colours in ${set}`);
  }
});
done();
