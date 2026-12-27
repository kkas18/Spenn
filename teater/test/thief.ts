import { done, is, it, same } from './check';
Object.assign(globalThis, { matchMedia: undefined });
import type { Creature } from '../src/actors/models';
import { EIGHTH, pace, SONG, TUNE } from '../src/audio/tune';
import { shut } from '../src/sim/floor';
import { earned, FEAT } from '../src/sim/goals';
import { SIDE, WING } from '../src/sim/place';
import { BITES, ENTERS, LASTS, thieves } from '../src/sim/thief';
import { type Actor, type Ev, type Mode, MODES } from '../src/sim/types';
import { STEP, World } from '../src/sim/world';
import { mend } from '../src/store';
import { at, type Inside, run, stage } from './stage';

/** Whoever got away with a bun comes back to show it off (sim/thief.ts). */
const of = (e: Ev[], now: string): number => e.filter((x) => x.t === 'loot' && x.now === now).length;
/** Lets time pass until it is so. */
function until(w: World, ok: () => boolean, secs: number, each?: () => void): Ev[] {
  const e: Ev[] = [];
  for (let t = 0; t < secs && !ok(); t += STEP) {
    each?.();
    w.update(STEP);
    e.push(...w.drain());
  }
  is(ok(), `not after ${secs} s: ${w.actors.map((a) => `${a.kind} ${a.phase} ${a.loot?.now ?? ''}`).join(', ')}`);
  return e;
}
/** One of them has just run off with a bun, in the first act. */
function robbed(kind: Creature = 'lodden', mode: Mode = 'vanlig'): { w: World; a: Actor } {
  const { w, a } = stage([[kind, 1.2, 4, 0]], mode),
    o = a[0]!;
  Object.assign(o, { phase: 'flee', rope: null, bun: true, y: o.foot, t: 0, side: 1, pan: false, umbrella: false });
  w.plate--;
  until(w, () => o.id < 0, 12);
  return { w, a: o };
}
/** On to act n: nobody on the ropes and no gong, but one is still to come (or the act would be over). */
function next(w: World, n = 2): void {
  w.begin(n);
  w.act.twist = [];
  w.act.cues = [{ kind: 'lodden', gap: 9999, x: 0, n: 1, row: 0, peek: false }];
  w.actors = [];
  w.things = w.things.filter((t) => t.kind === 'spak');
  (w as unknown as { cueT: number }).cueT = 9999;
  w.drain();
}
const thief = (w: World): Actor | undefined => w.actors.find((a) => a.loot);
/** There it is again. */
function back(kind: Creature = 'lodden', mode: Mode = 'vanlig'): { w: World; a: Actor; e: Ev[] } {
  const { w } = robbed(kind, mode);
  next(w);
  const e = until(w, () => !!thief(w), ENTERS[1] + 0.1);
  return { w, a: thief(w)!, e };
}
/** A throw at it from where one stands, without any looking first. */
function hit(w: World, a: Actor): Ev[] {
  w.next = 'tomat';
  w.reload = 0;
  at(w, a);
  is(w.release(), 'nothing went');
  w.aim.on = false;
  const e: Ev[] = [];
  for (let t = 0; t < 0.9 && w.shots.length; t += STEP) {
    w.update(STEP);
    e.push(...w.drain());
  }
  return e;
}

it('whoever gets away with a bun is back with it in the next act, whoever it is and however one plays', () => {
  for (const m of MODES)
    for (const k of thieves) {
      const { w, a: was } = robbed(k, m);
      same([w.rogue?.kind, w.rogue?.act, w.stolen], [k, 1, 1], `${k} is not remembered`);
      is(run(w, ENTERS[1] + 1).every((e) => e.t !== 'loot') && !thief(w), `${k} is back in the same act`);
      next(w);
      const plate = w.plate,
        e = until(w, () => !!thief(w), ENTERS[1] + 0.1),
        a = thief(w)!;
      is(w.actTime >= ENTERS[0] - 0.01, `${k} is there after ${w.actTime.toFixed(1)} s`);
      same(
        [a.kind, a.suit, a.side, a.bun, a.hp, a.pan],
        [k, was.suit, was.side, true, 1, false],
        'it is somebody else',
      );
      same([of(e, 'in'), w.rogue], [1, null], 'and that is that');
      is(!w.solid(a) && Math.abs(a.x) > WING - 0.2, 'it is in the picture at once');
      if (a.stroll) is(!shut(a), `${k} is still in its box`);
      let n = 0;
      run(w, 0.6);
      until(
        w,
        () => a.id < 0,
        25,
        () => {
          if (a.id > 0 && a.loot!.now === 'sing') {
            n++;
            is(Math.abs(a.x) < SIDE && w.solid(a), `${k} cannot be hit where it sings (${a.x.toFixed(1)})`);
          }
        },
      );
      is(n > 100, `${k} does not sing`);
      same([w.plate, w.rogue], [plate, null], 'it is back for more');
    }
});
it('it sings, takes a bite and goes on to the next place; the third bite is the last, and then it is gone', () => {
  const took: Record<string, number> = {};
  for (const m of MODES) {
    const { w, a, e } = back('lodden', m),
      t = w.actTime,
      where: number[] = [];
    let had = -1;
    const l = [
      ...e,
      ...until(
        w,
        () => a.id < 0,
        25,
        () => {
          if (a.loot!.now === 'sing' && a.loot!.n !== had) {
            had = a.loot!.n;
            where.push(a.x * a.side);
          }
          is(a.bun === a.loot!.n < BITES, `${a.loot!.n} bites, and the bun ${a.bun ? 'is there' : 'is gone'}`);
        },
      ),
    ].flatMap((x) => (x.t === 'loot' ? [`${x.now} ${x.n}`] : []));
    same(
      l,
      [
        'in 0',
        'sing 0',
        'bite 0',
        'crunch 1',
        'skip 1',
        'sing 1',
        'bite 1',
        'crunch 2',
        'skip 2',
        'sing 2',
        'bite 2',
      ].concat(['crunch 3', 'burp 3', 'off 3']),
      m,
    );
    is(where[0]! > 1 && where[1]! < -1 && where[2]! > 0.8, `it sings at ${where.map((x) => x.toFixed(1)).join()}`);
    took[m] = w.actTime - t;
    is(w.stolen === 1, 'the same bun is lost twice');
  }
  is(took.vanlig! > 12 && took.vanlig! < 16, `it stays for ${took.vanlig!.toFixed(1)} s`);
  is(took.lett! > took.vanlig! * 1.25 && took.vrien! < took.vanlig! * 0.95, 'and as long however one plays');
});
it('one hit, and it has to let go: the bun comes home, for twice the points', () => {
  for (const m of MODES)
    for (const k of thieves) {
      const { w, a } = back(k, m);
      until(w, () => a.loot!.now === 'bite', 9);
      const plate = w.plate,
        had = w.whole,
        e = hit(w, a);
      same([a.ko || a.id < 0, a.bun, w.plate, w.stolen, w.tally.nabbed], [true, false, plate + 1, 0, 1], `${k}, ${m}`);
      same(
        [e.filter((x) => x.t === 'saved').length, e.filter((x) => x.t === 'score' && x.label === 'nabbed').length],
        [1, 1],
        `${k}: what is said`,
      );
      is(had && w.whole, 'nothing was lost in this act');
      w.plate--;
      is(!w.whole, 'one won back makes up for one that is lost');
    }
});
it('while it sings it sees what is thrown at it and hops aside, there and back; with its mouth full it sees nothing', () => {
  for (const m of ['vanlig', 'vrien'] as const)
    for (const k of thieves) {
      const { w, a } = back(k, m);
      until(w, () => a.loot!.now === 'sing', 6);
      const x = a.x,
        t = a.loot!.T;
      let e = hit(w, a);
      same([of(e, 'hop'), a.bun, a.ko], [1, true, false], `${k}, ${m}: the first throw`);
      is((x - a.x) * a.side > 0.9, `${k} hops ${((x - a.x) * a.side).toFixed(1)} m`);
      e = hit(w, a);
      same([of(e, 'hop'), a.bun, a.ko], [1, true, false], `${k}, ${m}: the second throw`);
      is(Math.abs(x - a.x) < 0.15, `${k} is not back where it was`);
      is(a.loot!.T - t < 2, 'it sings for as long as somebody throws');
      until(w, () => a.loot!.now === 'bite', 6);
      e = hit(w, a);
      same([of(e, 'hop'), a.bun, w.tally.nabbed], [0, false, 1], `${k}, ${m}: with its mouth full`);
    }
  for (const k of thieves) {
    const { w, a } = back(k, 'lett');
    until(w, () => a.loot!.now === 'sing', 6);
    same([of(hit(w, a), 'hop'), a.bun], [0, false], `${k} hops in Lett`);
  }
});
it('it has breath for three hops in one place, and a throw at where it is about to land hits', () => {
  const { w, a } = back('lodden');
  until(w, () => a.loot!.now === 'sing', 5);
  const l: boolean[] = [];
  for (let i = 0; i < 4; i++) {
    a.loot!.t = 0;
    hit(w, a);
    l.push(a.bun);
  }
  same(l, [true, true, true, false], 'four throws in a row');
  const o = back('lodden'),
    b = o.a,
    v = o.w;
  until(v, () => b.loot!.now === 'sing', 5);
  v.next = 'tomat';
  v.reload = 0;
  at(v, b);
  v.release();
  until(
    v,
    () => b.loot!.leap > 0,
    0.4,
    () => (v.aim.on = false),
  );
  const e = v.eye,
    s = e.z / (e.z - b.z);
  v.next = 'tomat';
  v.reload = 0;
  v.aim = { on: true, x: e.x + (b.loot!.to - e.x) * s, y: e.y + (b.foot - e.y) * s };
  is(v.release(), 'nothing went');
  v.aim.on = false;
  run(v, 0.8);
  same([b.bun, v.tally.nabbed], [false, 1], 'where it lands');
});
it('nobody comes to show off while a boss is on, or in showtime; it waits', () => {
  const { w } = robbed();
  next(w, 5);
  is(run(w, 9).every((e) => e.t !== 'loot') && !!w.rogue, 'it is on together with the King');
  next(w, 6);
  w.show = 5;
  const e = until(w, () => !!thief(w), 14);
  is(w.show <= 0, 'it comes in the middle of the show');
  is(of(e, 'in') === 1, 'once');
});
it('the song is over before the mouth is full, and each verse is a little quicker than the one before', () => {
  const [at, long] = TUNE[TUNE.length - 1]!;
  is((at + long) * EIGHTH <= SONG + 1e-9, 'the last note is longer than the song');
  for (const small of [false, true])
    for (let verse = 0; verse < BITES; verse++) {
      const p = pace(small, verse);
      is(SONG / p <= LASTS.sing, `verse ${verse + 1} takes ${(SONG / p).toFixed(2)} s of ${LASTS.sing}`);
      if (verse) is(p > pace(small, verse - 1), `verse ${verse + 1} is no quicker`);
    }
});
it('three of them caught in one run is a medal, and two are not', () => {
  const life = { off: {}, wise: {}, days: 0, tour: [], dishes: 0 },
    { w } = back(),
    has = (): boolean => earned({}, w, life, false).includes('nabbed');
  w.tally.nabbed = FEAT.nabbed - 1;
  is(!has(), 'too early');
  until(w, () => thief(w)!.loot!.now === 'bite', 9);
  hit(w, thief(w)!);
  same([w.tally.nabbed, has()], [FEAT.nabbed, true], 'the third');
});
it('of several who got away it is the last who comes, and a new one waits until the act after', () => {
  const { w } = robbed('prikk');
  w.plate = 3;
  const o = w.make('slenga', 1.2);
  Object.assign(o, { phase: 'flee', bun: true, y: o.foot, pan: false, side: -1 });
  w.actors.push(o);
  until(w, () => o.id < 0, 12);
  same(w.rogue?.kind, 'slenga', 'the last one');
  next(w);
  until(w, () => !!thief(w), 9);
  const p = w.make('abra', 1.2);
  Object.assign(p, { phase: 'flee', bun: true, y: p.foot, side: 1 });
  w.actors.push(p);
  until(w, () => p.id < 0, 12);
  same([w.rogue?.kind, w.rogue?.act], ['abra', 2], 'the new one');
  const e = until(w, () => !thief(w), 25);
  same([of(e, 'in'), w.rogue?.kind], [0, 'abra'], 'both of them in one act');
});
it('as long as it has a bun of ours all is not lost, and the act is not over before it is gone', () => {
  const { w, a } = back();
  w.plate = 0;
  w.act.cues = [];
  run(w, 3);
  is(w.state === 'play', `it is ${w.state}`);
  until(w, () => a.loot!.now === 'bite', 9);
  hit(w, a);
  is(w.plate === 1, 'the last bun is not home');
  until(w, () => w.state !== 'play', 8);
  same(w.state, 'clear', 'and the act is won');
  const o = back();
  o.w.plate = 0;
  o.w.act.cues = [];
  until(o.w, () => o.w.state !== 'play', 20);
  is(o.w.state === 'over' && o.a.loot!.n === BITES, 'it goes on although the last bun is eaten');
});
it('frozen it does not sing, and neither does it when the gong has gone', () => {
  const { w, a } = back();
  until(w, () => a.loot!.now === 'sing', 5);
  const was = { ...a.loot! };
  a.frozen = 2;
  run(w, 1.5);
  same(a.loot!.t, was.t, 'it goes on in the ice');
  a.frozen = 0;
  w.hush = 1.5;
  run(w, 1.2);
  same(a.loot!.t, was.t, 'it goes on though the gong has gone');
  // (Which is another way to get at it.)
  w.hush = 1.5;
  same([a.bun, of(hit(w, a), 'hop'), a.bun], [true, 0, false], 'a throw at one that stands and listens');
});
it('a big jelly that is hit with a bun falls into two, and neither half has it', () => {
  const { w, a } = stage([['gele', 1.5, 4, 0]]),
    o = a[0]!,
    plate = w.plate;
  Object.assign(o, { phase: 'flee', rope: null, bun: true, y: o.foot, side: 1, hp: 1 });
  w.plate--;
  (w as unknown as Inside).strike(o, 'tomat', 9, 0, 0, o.x, o.y, o.z, false);
  same([w.plate, w.actors.filter((q) => q.bun).length, w.actors.filter((q) => q.small).length], [plate, 0, 2], 'jelly');
});
it('on tour the trapdoor is good for it as well, and a bun that comes home was never lost', () => {
  const w = World.on({ place: 'castle', night: 0 }, 'vanlig');
  w.begin(1);
  const o = w.make('lodden', 1.2);
  Object.assign(o, { phase: 'flee', bun: true, y: o.foot, side: 1, pan: false });
  w.plate--;
  w.actors.push(o);
  until(w, () => o.id < 0, 12);
  next(w);
  w.act.twist = ['hatch'];
  until(w, () => !!thief(w), 9);
  const a = thief(w)!;
  until(w, () => a.loot!.now === 'sing' && a.loot!.n === 1, 12);
  is(w.stolen === 1, 'nothing is lost');
  w.hatch.open = 0.5;
  run(w, 0.1);
  same([a.exit, a.bun, w.stolen, w.tally.nabbed], ['trap', false, 0, 1], 'the trapdoor');
});
it('it is remembered when one stops for today, and what makes no sense is forgotten', () => {
  const { w } = robbed('dusk');
  next(w);
  const s = w.save();
  same(s.rogue, w.rogue, 'saved');
  const kept = mend({ ...mend(null), runs: { vanlig: JSON.parse(JSON.stringify(s)) } }).runs.vanlig!;
  same(kept.rogue, w.rogue, 'read again');
  const v = World.load(kept);
  v.begin(2);
  until(v, () => !!thief(v), ENTERS[1] + 0.2);
  same(thief(v)!.kind, 'dusk', 'and there it is');
  for (const bad of [{ kind: 'kong' }, { kind: 'dukke' }, { kind: 'tower' }, { kind: 7 }, 'lodden', null, []]) {
    const r = mend({ ...mend(null), runs: { vanlig: { ...JSON.parse(JSON.stringify(s)), rogue: bad } } }).runs.vanlig!;
    is(r && r.rogue === undefined, `${JSON.stringify(bad)} is taken for a thief`);
  }
  const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  delete old.rogue;
  delete (old.tally as Record<string, unknown>).nabbed;
  const r = mend({ ...mend(null), runs: { vanlig: old } }).runs.vanlig!;
  same([r.rogue, r.tally!.nabbed, World.load(r).rogue], [undefined, 0, null], 'a run from before');
});
done();
