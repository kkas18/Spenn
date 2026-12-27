import { CAST } from '../src/actors/cast';
import type { Creature } from '../src/actors/models';
import { Dice } from '../src/core/math';
import {
  Act,
  bossOf,
  canDare,
  Cue,
  depth,
  isBoss,
  MOON,
  setOf,
  TOWER,
  twistOf,
  twists,
  write,
} from '../src/sim/director';
import { boss, strength } from '../src/sim/bosses';
import { LANES, ROWS } from '../src/sim/place';
import { isTreat, PERK_IDS, PERKS, TREAT } from '../src/sim/perks';
import { isDish } from '../src/sim/recipes';
import { SHOW, SINGED } from '../src/sim/revue';
import { Actor, Ev, Food, Mode, MODES, Shot } from '../src/sim/types';
import { BACK, HILL, MASS, STEP, TOP, World } from '../src/sim/world';
import { HANDS, play } from './bot';
import { done, is, it, same } from './check';
import { at, Inside, run, seen, Sky, stage, trouble } from './stage';
/** The rules of the play, without a picture. */
const q = (a: number[], p: number): number =>
  [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]!;

it('every act up to 80 can be written, with those allowed on stage by then', () => {
  for (const m of MODES)
    for (let n = 1; n <= 80; n++) {
      const a = write(n, new Dice(n * 31), m);
      is(a.cues.length > 0, `act ${n} is empty`);
      is(a.boss === isBoss(n) && a.boss === (n % 5 === 0), `boss in act ${n}`);
      for (const c of a.cues) {
        is(Math.abs(c.x) <= (Math.max(...LANES) + 0.19) * ROWS[c.row]!.wide, `act ${n}: ${c.kind} enters at ${c.x}`);
        is(c.gap >= 0 && c.gap < 12, `act ${n}: waits ${c.gap}`);
        is(CAST[c.kind].from <= Math.max(n, a.boss ? 5 : n), `act ${n}: ${c.kind} is too early`);
      }
      is(['natt', 'skog', 'slott', 'hav', 'godteri'].includes(setOf(n)), `set of act ${n}`);
    }
});
it('each of the first four acts brings somebody new, and nobody is left out by act 8', () => {
  const met = new Set<Creature>();
  for (let n = 1; n <= 8; n++) {
    const was = met.size;
    for (let s = 1; s <= 12; s++) for (const c of write(n, new Dice(s * 7 + n), 'vanlig').cues) met.add(c.kind);
    if (n <= 5) is(met.size > was, `nobody new in act ${n}`);
  }
  same(met.size, 11, 'monsters met');
});
it('later on somebody new comes in every other act: on first, alone for a while, and once more at least before it is over', () => {
  for (const m of MODES)
    for (const [kind, n] of [
      ['pysen', 7],
      ['eskil', 9],
      ['aria', 11],
      [null, TOWER.from],
    ] as const) {
      same(kind ? CAST[kind].from : n, n, `${kind ?? 'the tower'} is for act`);
      for (let s = 1; s <= 40; s++) {
        const is_ = (c: Cue): boolean => (kind ? c.kind === kind : !!c.tower);
        for (let e = 1; e < n; e++) is(!write(e, new Dice(s * 31 + e), m).cues.some(is_), `${kind} in act ${e}`);
        const { cues } = write(n, new Dice(s * 31 + n), m);
        is(is_(cues[0]!) && cues[0]!.gap === 0, `act ${n} does not begin with ${kind ?? 'the tower'}`);
        is(cues[1]!.gap > 4, `and is alone for just ${cues[1]!.gap.toFixed(1)} s`);
        if (kind) is(cues.filter(is_).length >= 2, `${kind} comes only once in act ${n}`);
      }
      for (let s = 1; s <= 40; s++) same(twistOf(n, s, m), null, `something goes wrong in act ${n} as well`);
    }
});
it('the same seed gives the same evening', () => {
  const a = play(42, HANDS.casual, 'vanlig', 6),
    b = play(42, HANDS.casual, 'vanlig', 6);
  same([a.w.score, a.act, a.w.plate, a.acts], [b.w.score, b.act, b.w.plate, b.acts], 'two runs');
  is(play(43, HANDS.casual, 'vanlig', 6).w.score !== a.w.score, 'another seed gives another evening');
});
it('seventy runs: nobody gets lost or stuck, and the numbers stay where they belong', () => {
  let most = 0;
  for (let s = 1; s <= 30; s++)
    for (const m of MODES) {
      if (m === 'vrien' && s % 3 !== 1) continue;
      const r = play(s, s % 3 ? HANDS.casual : HANDS.keen, m, 13, (w) => {
        most = Math.max(most, w.actors.length);
        is(w.plate >= 0 && w.plate <= 7, `plate ${w.plate}`);
        is(w.applause >= 0 && w.applause <= 1.001, `applause ${w.applause}`);
        is(w.mult >= 1 && w.mult <= 5, `times ${w.mult}`);
        is(Number.isFinite(w.score) && w.score >= 0, `score ${w.score}`);
        is(w.shots.length < 80, `${w.shots.length} shots`);
        for (const a of w.actors)
          if (a.phase === 'hang')
            is(Math.abs(a.x) < (3.3 * (16 - a.z)) / 16, `${a.kind} swings out to ${a.x.toFixed(1)}`);
        for (const a of w.actors)
          is(
            Math.abs(a.x) < 9 && a.y > -6 && a.y < 16 && Math.abs(a.z) < 9,
            `${a.kind} (${a.phase}) at ${a.x.toFixed(1)} ${a.y.toFixed(1)} ${a.z.toFixed(1)}`,
          );
      });
      is(!r.stuck, `seed ${s} ${m}: ${r.stuck}`);
    }
  is(most <= 40, `${most} on stage at once`);
});
it('nobody at the slingshot: the buns go, and the act ends', () => {
  for (const m of MODES) {
    const w = new World(9, m);
    w.begin(3);
    let t = 0;
    while (w.state === 'play' && t < 200) {
      w.update(1 / 60);
      w.drain();
      t += 1 / 60;
    }
    is(w.state === 'over' || w.state === 'clear', `${m}: still ${w.state} after ${t.toFixed(0)} s`);
    is(w.plate < (m === 'lett' ? 5 : 3), `${m}: no bun was taken`);
  }
});
it('it is hard enough, and not too hard', () => {
  const far = (h: keyof typeof HANDS, m: Mode, p: number): number =>
    q(
      Array.from({ length: 24 }, (_, i) => play(i + 101, HANDS[h], m, 25).act),
      p,
    );
  const child = far('child', 'vanlig', 0.5),
    casual = far('casual', 'vanlig', 0.5),
    low = far('casual', 'vanlig', 0.1),
    small = far('child', 'lett', 0.5),
    least = far('child', 'lett', 0.1),
    hard = far('casual', 'vrien', 0.5),
    good = far('keen', 'vrien', 0.5);
  console.log(
    `      acts reached: child ${child}, casual ${low}–${casual}, child in Lett ${least}–${small}; in Vrien casual ${hard}, keen ${good}`,
  );
  is(child >= 2 && child <= 7, `a child in Vanlig gets to act ${child}`);
  is(casual >= 7 && casual <= 20, `somebody casual gets to act ${casual}`);
  is(low >= 3, `one in ten casual ones only gets to act ${low}`);
  is(small >= 9, `a child in Lett gets to act ${small}`);
  is(least >= 5, `one in ten children in Lett only gets to act ${least}`);
  is(hard >= 3 && hard <= 9 && hard < casual, `somebody casual in Vrien gets to act ${hard}`);
  is(good >= 9 && good <= 20, `somebody keen in Vrien gets to act ${good}`);
});
it('what is saved can be taken up again', () => {
  const r = play(5, HANDS.casual, 'vanlig', 4),
    s = { ...r.w.save(), act: 5 },
    a = World.load(JSON.parse(JSON.stringify(s))),
    b = World.load(s);
  same(
    [a.score, a.plate, a.perks, a.kos, a.bestStreak, a.mode],
    [r.w.score, r.w.plate, r.w.perks, r.w.kos, r.w.bestStreak, 'vanlig'],
    'loaded',
  );
  a.begin(5);
  b.begin(5);
  same(a.act.cues, b.act.cues, 'who comes on');
  is(a.actors.length === 0 && a.state === 'play', 'the act starts afresh');
});
it('three different things to choose from, never one that is full; when nearly all of them are, something for the next act instead', () => {
  for (let s = 1; s <= 40; s++) {
    const w = new World(s);
    for (let n = 1; n <= 40; n++) {
      w.act.n = n;
      const o = w.offer();
      is(new Set(o).size === o.length, 'the same twice');
      is(o.length <= 3, 'more than three');
      const room = PERK_IDS.filter((k) => w.perks[k] < PERKS[k].max && !(k === 'bun' && w.plate >= 5)).length,
        dish = o.some(isDish) ? 1 : 0; // (Something from the cook does not take up any room.)
      same(
        [o.length, o.filter((k) => !isTreat(k)).length],
        [3, Math.min(3, room + dish)],
        `offered, with room for ${room}`,
      );
      same(w.offer(), o, 'asked twice');
      for (const k of o) if (!isTreat(k) && !isDish(k)) is(w.perks[k] < PERKS[k].max, `${k} is full`);
      w.take(o[n % o.length]!);
      w.plate = Math.min(w.plate, 5);
    }
  }
  const w = new World(4);
  for (const k of PERK_IDS) w.perks[k] = PERKS[k].max;
  w.dishes = ['puffs', 'sorbet'];
  for (let n = 40; n < 44; n++) {
    w.act.n = n;
    same([...w.offer()].sort(), ['clap', 'gilt', 'purse'], `act ${n}`);
  }
  const { score } = w;
  for (const k of ['gilt', 'clap', 'purse'] as const) w.take(k);
  same([w.save().gold, w.applause, w.score - score], [TREAT.gilt, TREAT.clap, TREAT.purse * 43], 'what they are worth');
  const v = World.load(JSON.parse(JSON.stringify({ ...w.save(), act: 44 })));
  v.begin(44);
  same([v.next, v.after, v.applause], ['gull', 'gull', TREAT.clap], 'in the next act');
});
it('aim pays: whoever takes the time to hit gets further than whoever throws as fast as possible', () => {
  const far = (h: keyof typeof HANDS): number =>
    q(
      Array.from({ length: 24 }, (_, i) => play(i + 201, HANDS[h], 'vanlig', 25).act),
      0.5,
    );
  const sure = far('sure'),
    casual = far('casual'),
    hasty = far('hasty');
  console.log(`      acts reached: accurate ${sure}, ordinary ${casual}, fast and wild ${hasty}`);
  is(sure > casual, `accurate ${sure}, ordinary ${casual}`);
  is(casual >= hasty, `ordinary ${casual}, fast and wild ${hasty}`);
  is(sure >= hasty * 1.3, `accurate ${sure}, fast and wild ${hasty}`);
});
it('streaks: five in a row for each step, and a miss ends it', () => {
  const w = new World(3);
  w.streak = 4;
  same(w.mult, 1, 'at four');
  w.streak = 5;
  same(w.mult, 2, 'at five');
  w.streak = 90;
  same(w.mult, 5, 'at most');
  w.begin(1);
  w.act.cues.length = 1;
  w.aim.x = 0;
  w.aim.y = 3.1;
  w.streak = 12;
  w.release();
  for (let t = 0; t < 1.2; t += STEP) w.update(STEP);
  is(
    w.drain().some((e) => e.t === 'miss'),
    'a shot at nobody is a miss',
  );
  same(w.mult, 1, 'after a miss');
});
it('the wait between shots is felt, and gets shorter', () => {
  const w = new World(1);
  const a = w.wait;
  w.perks.quick = 3;
  is(w.wait < a * 0.65, `from ${a} to ${w.wait}`);
  w.begin(1);
  w.release();
  is(!w.release(), 'two at once');
  same(w.shots.length, 1, 'shots in the air');
});
it('Lett is kinder: more buns, larger sight, slower', () => {
  const a = new World(1, 'vanlig'),
    b = new World(1, 'lett');
  is(b.plate > a.plate, 'buns');
  is(write(9, new Dice(1), 'lett').cap < write(9, new Dice(1), 'vanlig').cap, 'how many at once');
});
// ---- the stage in depth: three rows, scenery between them, a hill to hide behind
// ---- aim pays
/** Throws `n` times, each as soon as the sling is ready and nothing is in the air, and says what was thrown. (Nobody swings meanwhile.) */
const volley = (w: World, n: number, at: () => [number, number]): Food[] => {
  const out: Food[] = [];
  for (let t = 0; t < 60 && out.length < n; t += STEP) {
    if (w.reload <= 0 && !w.shots.length) {
      [w.aim.x, w.aim.y] = at();
      const f = w.next;
      if (w.release()) out.push(f);
    }
    for (const a of w.actors) if (a.rope) a.rope.th = a.rope.om = 0;
    w.update(STEP);
    w.drain();
  }
  return out;
};
/** Somebody who can be hit all evening, and does nothing. */
const dummy = (): { w: World; a: Actor } => {
  const { w, a } = stage([['klump', 0, 5, 0]]);
  a[0]!.hp = a[0]!.max = 9999;
  return { w, a: a[0]! };
};
const nobody = (): [number, number] => [-2.4, 3.2];
it('Vrien: the same cast as in Vanlig, but more of them, sooner, faster and tougher; and the sight helps less', () => {
  const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / l.length;
  let more = 0;
  for (let n = 1; n <= 40; n++) {
    is(depth(n, 'vrien') - n > (n > 1 ? depth(n - 1, 'vrien') - n + 1 : 1), `act ${n} is as act ${depth(n, 'vrien')}`);
    same([depth(n, 'vanlig'), depth(n, 'lett')], [n, n], 'only there');
    const l = (['vanlig', 'vrien'] as const).map((m) =>
        Array.from({ length: 24 }, (_, s) => write(n, new Dice(s * 31 + n), m, [], false, true)),
      ),
      [a, b] = l as [Act[], Act[]],
      count = (x: Act[]): number => mean(x.map((q) => q.cues.length)),
      wait = (x: Act[]): number => mean(x.flatMap((q) => q.cues.slice(1).map((c) => c.gap)));
    is(b[0]!.cap >= a[0]!.cap, `act ${n}: ${a[0]!.cap}, ${b[0]!.cap} at a time`);
    more += b[0]!.cap - a[0]!.cap;
    is(isBoss(n) || count(b) > count(a), `act ${n}: ${count(a)}, ${count(b)} of them`);
    is(wait(b) <= wait(a) + 0.02, `act ${n}: every ${wait(a).toFixed(2)}, ${wait(b).toFixed(2)} s`);
    for (const c of b.flatMap((q) => q.cues)) is(boss(c.kind) || CAST[c.kind].from <= n, `${c.kind} in act ${n}`);
    if (isBoss(n)) is(strength(bossOf(n), n, 'vrien') > strength(bossOf(n), n, 'vanlig'), `${bossOf(n)} in act ${n}`);
  }
  is(more >= 15, `only ${more} more at a time in forty acts`);
  // The lamps go out and the wind blows from the first evening on, one of each before the King.
  for (let s = 1; s <= 30; s++) {
    same(
      [1, 3, 5].map((n) => twistOf(n, s, 'vrien')),
      [null, null, null],
      'nothing wrong',
    );
    same([2, 4].map((n) => twistOf(n, s, 'vrien')).sort(), ['dark', 'storm'], 'one of each');
    same(
      [2, 4].map((n) => twistOf(n, s, 'vanlig')),
      [null, null],
      'not in Vanlig',
    );
    for (let n = 6; n <= 40; n++) same(twistOf(n, s, 'vrien'), twistOf(n, s, 'vanlig'), `later on the same: act ${n}`);
  }
  const near = (m: Mode): number => {
    const { w, a } = stage([['lodden', 0, 5, 0]], m);
    a[0]!.z = 0;
    let x = 0;
    while (w.pick(x, a[0]!.y)) x += 0.01;
    return x - a[0]!.rx;
  };
  const [lett, vanlig, vrien] = (['lett', 'vanlig', 'vrien'] as const).map(near) as [number, number, number];
  is(lett > vanlig + 0.2 && vanlig > vrien + 0.05 && vrien > 0.1, `beside it: ${lett}, ${vanlig}, ${vrien}`);
  const fast = (m: Mode): number => {
    const { w, a } = stage([['lodden', 0, 5, 0]], m);
    w.act.n = 4;
    return w.pace(a[0]!);
  };
  is(fast('vrien') > fast('vanlig') * 1.15 && fast('vanlig') > fast('lett') * 1.3, 'how fast they come');
});
it('a hit loads the sling at once; after a miss one waits, and pulling in vain says so', () => {
  const { w, a } = dummy();
  [w.aim.x, w.aim.y] = seen(w, a);
  is(w.release(), 'nothing goes');
  let t = 0,
    hit = false;
  for (; t < 1.5 && !hit; t += STEP) {
    w.update(STEP);
    hit = w.drain().some((e) => e.t === 'hit');
  }
  is(hit && t < w.wait * 0.75, `the hit comes after ${t.toFixed(2)} s`);
  run(w, 0.05);
  is(w.reload <= 0, `${w.reload} s left to wait after a hit`);
  [w.aim.x, w.aim.y] = nobody();
  is(w.release(), 'not ready');
  run(w, 0.5);
  is(!w.release() && w.drain().some((e) => e.t === 'dry'), 'an empty sling says nothing');
  same(w.shotsFired, 2, 'something went all the same');
  run(w, w.wait - 0.5 - 0.2);
  is(!w.release() && !w.drain().some((e) => e.t === 'dry'), 'too early');
  same(w.shotsFired, 2, 'before it is ready');
  run(w, 0.3);
  same(w.shotsFired, 3, 'what was asked for just before it was ready goes when it is');
});
it('pies, ice and the rest are brought by hits, not by shots', () => {
  for (const k of PERK_IDS) {
    const food = PERKS[k].food;
    if (!food) continue;
    const all = (at: 'hit' | 'miss'): number => {
      const { w, a } = dummy();
      w.perks[k] = 1;
      return volley(w, 16, at === 'hit' ? () => seen(w, a) : nobody).filter((f) => f === food).length;
    };
    const good = all('hit'),
      bad = all('miss');
    is(good >= 3, `${k}: ${good} in sixteen hits`);
    is(bad <= 1, `${k}: ${bad} in sixteen misses`);
  }
});
it('ten in a row: a golden tomato comes next, and it takes everybody around with it', () => {
  const { w, a } = dummy();
  w.streak = 8;
  volley(w, 1, () => seen(w, a));
  run(w, 1);
  same([w.streak, w.after, w.tally.gold], [9, 'tomat', 0], 'after nine');
  [w.aim.x, w.aim.y] = seen(w, a);
  w.release();
  is(
    run(w, 1).some((e) => e.t === 'gold'),
    'nothing is said about it',
  );
  same([w.streak, w.after, w.tally.gold], [10, 'gull', 1], 'after ten');
  const s = JSON.parse(JSON.stringify({ ...w.save(), gold: 2 })) as ReturnType<World['save']>;
  same(World.load(s).save().gold, 2, 'what is owed is kept');
  const { w: v, a: b } = stage([
    ['lodden', -0.9, 5, 0],
    ['lodden', 0, 5, 0],
    ['lodden', 0.9, 5, 0],
  ]);
  v.next = 'gull';
  [v.aim.x, v.aim.y] = seen(v, b[1]!);
  v.release();
  run(v, 0.8);
  same(b.map((o) => o.ko).join(), 'true,true,true', 'who is off');
});
it('one on top: it finds somebody else by itself, and is nobody\u2019s miss', () => {
  const { w, a } = stage([
    ['klump', -1.4, 5, 0],
    ['klump', 1.4, 5, 0],
  ]);
  for (const o of a) o.hp = o.max = 9999;
  w.perks.twice = 3;
  const [l, r] = a as [Actor, Actor];
  volley(w, 12, () => seen(w, l));
  run(w, 1);
  is(9999 - r.hp >= 3, `the other one was hit ${9999 - r.hp} times`);
  same([w.tally.aimed, w.tally.missed], [12, 0], 'aimed and missed');
});
it('showtime: a number after the other, nobody of them after the buns, and gone in a puff when it is over', () => {
  for (let s = 1; s <= 6; s++) {
    const w = new World(s, s % 2 ? 'vanlig' : 'lett');
    w.begin(3 + s);
    w.act.cues.length = 0;
    const plate = w.plate,
      extra = new Set<number>();
    (w as unknown as Inside).party();
    let most = 0,
      clear = -1,
      t = 0;
    for (; t < SHOW + 4 && clear < 0; t += STEP) {
      // Half of them with a finger that sweeps over the stage, half of them with nobody there.
      w.aim = { on: s % 2 > 0, x: 2.2 * Math.sin(t * 2.1), y: 5.2 + 1.6 * Math.sin(t * 1.3) };
      w.update(STEP);
      for (const a of w.actors) if (a.extra) extra.add(a.id);
      most = Math.max(most, w.actors.length);
      if (w.drain().some((e) => e.t === 'clear')) clear = t;
      if (t > SHOW + 1.2)
        is(!w.actors.some((a) => extra.has(a.id)), `seed ${s}: one is still there ${(t - SHOW).toFixed(1)} s after`);
    }
    is(extra.size >= (s % 2 ? 26 : 12), `seed ${s}: only ${extra.size} on the stage`);
    is(most <= 30, `seed ${s}: ${most} at once`);
    same(w.plate, plate, `seed ${s}: buns`);
    is(clear >= SHOW, `seed ${s}: the act was over after ${clear.toFixed(1)} s`);
  }
});
it('showtime: rockets go three at a time, to different ones, and never as many as three salvos in a second', () => {
  const w = new World(2);
  w.begin(6);
  w.act.cues.length = 0;
  (w as unknown as Inside).party();
  const at: number[] = [],
    prey: number[][] = [];
  for (let t = 0; t < SHOW - 0.1; t += STEP) {
    w.aim = { on: true, x: 0.8 * Math.sin(t), y: 5.4 };
    w.update(STEP);
    const n = w.drain().filter((e) => e.t === 'shoot').length;
    if (!n) continue;
    same(n, 3, `after ${t.toFixed(2)} s`);
    at.push(t);
    prey.push(
      w.shots
        .slice(-3)
        .map((s) => s.prey)
        .filter(Boolean),
    );
  }
  is(at.length > 20, `${at.length} salvos`);
  for (let i = 3; i < at.length; i++)
    is(at[i]! - at[i - 3]! > 1, `four salvos in ${(at[i]! - at[i - 3]!).toFixed(2)} s`);
  for (const p of prey) same(new Set(p).size, p.length, 'two rockets for the same one');
});
it('the fans bring back a bun after showtime, but never more than there were from the start', () => {
  for (const m of MODES)
    for (const fans of [0, 1]) {
      const { w } = stage([], m),
        full = w.plate;
      w.perks.fans = fans;
      for (const plate of [full - 2, full - 1, full, full + 2]) {
        w.plate = plate;
        (w as unknown as Inside).party();
        const ev = run(w, SHOW + 0.5),
          more = fans && plate < full ? 1 : 0;
        same([w.plate, ev.filter((e) => e.t === 'gift').length], [plate + more, more], `${m}, ${fans}, ${plate} buns`);
      }
    }
});
it('ice that breaks takes the ice beside it along, and only that', () => {
  const { w, a } = stage([
      ['lodden', -1, 4.6, 0],
      ['klump', 0.2, 4.6, 0],
      ['lodden', 1.6, 4.6, 0],
      ['prikk', -1, 6.6, 0],
      ['lodden', -2.2, 1.9, 0],
    ]),
    [first, big, next, warm, away] = a as [Actor, Actor, Actor, Actor, Actor];
  for (const o of a) {
    o.z = 0.3;
    o.hp = o === big ? 2 : 1;
    o.frozen = o === warm ? 0 : 3;
  }
  (w as unknown as Inside).strike(first, 'tomat', 1, 0, 0, first.x, first.y, first.z, false);
  const ev = w.drain().filter((e) => e.t === 'shatter');
  same(ev.map((e) => (e as { id: number }).id).sort(), [first.id, big.id, next.id].sort(), 'what breaks');
  same([first.ko, big.ko, next.ko, warm.ko, away.ko], [true, false, true, false, false], 'who falls');
  same(
    [big.hp, big.frozen > 0, away.frozen > 0],
    [1, false, true],
    'the big one holds on, and the one far off is still frozen',
  );
});
it('showtime takes no more than a quarter of a boss, and the hits in it count for no streak', () => {
  for (const n of [5, 10, 15]) {
    const w = new World(4);
    w.begin(n);
    let t = 0;
    while (t < 20 && !w.actors.some((a) => a.boss && w.solid(a))) {
      w.update(STEP);
      w.drain();
      t += STEP;
    }
    const b = w.actors.find((a) => a.boss)!,
      hp = b.hp;
    w.streak = 7;
    (w as unknown as Inside).party();
    w.aim.on = true;
    for (let k = 0; k < SHOW + 0.5; k += STEP) {
      [w.aim.x, w.aim.y] = seen(w, b);
      w.update(STEP);
      w.drain();
    }
    is(hp - b.hp <= b.max * SINGED + 1e-6, `${b.kind}: ${hp} to ${b.hp} of ${b.max}`);
    is(!b.ko, `${b.kind} is beaten by rockets alone`);
    same(w.streak, 7, `${b.kind}: in a row`);
  }
});
it('whoever has been far before gets the first acts without the waiting, and nobody in the show of the day', () => {
  const w = new World(12);
  w.brisk = true;
  const secs = (b: boolean): number => {
    let s = 0;
    for (let n = 1; n <= 4; n++) s += write(n, new Dice(n), 'vanlig', [], false, b).cues.reduce((k, c) => k + c.gap, 0);
    return s;
  };
  is(secs(true) < secs(false) * 0.6, `${secs(true).toFixed(0)} s of waiting against ${secs(false).toFixed(0)}`);
  same(write(5, new Dice(5), 'vanlig', [], false, true), write(5, new Dice(5), 'vanlig'), 'from act five on');
  is(World.load(JSON.parse(JSON.stringify(w.save())) as ReturnType<World['save']>).brisk, 'it is forgotten');
  is(!World.of(20000, 'vanlig').brisk, 'the show of the day');
});
// ---- the tempo: no waiting for nothing
it('the act is over as soon as nobody can do harm any more', () => {
  const { w, a } = stage([['lodden', 0, 5, 0]]);
  w.act.cues.length = 0;
  [w.aim.x, w.aim.y] = seen(w, a[0]!);
  w.release();
  let hit = -1,
    clear = -1;
  for (let t = 0; t < 6 && clear < 0; t += STEP) {
    w.update(STEP);
    for (const e of w.drain()) {
      if (e.t === 'hit' && e.ko) hit = t;
      if (e.t === 'clear') clear = t;
    }
  }
  is(hit >= 0, 'it was not hit');
  is(clear >= 0 && clear - hit < 1.3, `${(clear - hit).toFixed(1)} s from the last hit to the end of the act`);
});
it('showtime: the rest of the queue comes streaming, and the stage is seldom empty', () => {
  const kos: number[] = [];
  let on = 0,
    bare = 0,
    acts = 0;
  for (let s = 1; s <= 14; s++)
    acts += play(s, HANDS.casual, 'vanlig', 10, (w, e) => {
      for (const x of e) {
        if (x.t === 'show' && x.on) kos.push(0);
        if (x.t === 'hit' && x.ko && kos.length && w.show > 0) kos[kos.length - 1]!++;
      }
      if (w.show > 0) {
        on++;
        if (!w.actors.some((a) => !a.ko && w.solid(a) && a.y < 9.3)) bare++;
      }
    }).act;
  console.log(
    `      showtime ${kos.length} times in ${acts} acts, ${q(kos, 0.5)} knocked out each time, the stage empty ${Math.round((100 * bare) / on)} % of it`,
  );
  is(kos.length >= acts * 0.12, `only ${kos.length} shows in ${acts} acts`);
  is(q(kos, 0.5) >= 5, `only ${q(kos, 0.5)} knocked out in a show`);
  is(bare < on * 0.35, `the stage is empty ${Math.round((100 * bare) / on)} % of the show`);
});
it('the applause lasts from act to act, and in what is saved', () => {
  const w = new World(4);
  w.begin(2);
  w.applause = 0.6;
  w.idle();
  run(w, 3);
  same(w.applause, 0.6, 'after the interval');
  const s = w.save();
  same(World.load(JSON.parse(JSON.stringify(s))).applause, 0.6, 'loaded');
  delete s.applause;
  same(World.load(s).applause, 0, 'saved before there was such a thing');
});
it('they come on faster and faster, with no end to it', () => {
  const { w, a } = stage([['lodden', 0, 5, 0]]);
  let was = 0;
  for (let n = 1; n <= 80; n++) {
    w.act.n = n;
    const p = (w as unknown as Inside).pace(a[0]!);
    is(p > was, `act ${n} is no faster than the one before`);
    was = p;
  }
});
it('three rows: further in is smaller to hit, worth more, and nobody in front is in the way', () => {
  for (const row of [0, 1, 2]) {
    const { w, a } = stage([['lodden', 0, 5, row]]);
    const [x, y] = seen(w, a[0]!);
    is(Math.abs(a[0]!.z - ROWS[row]!.z) < 0.25, `row ${row} is at ${a[0]!.z}`);
    same(w.pick(x, y)?.id, a[0]!.id, `row ${row}: found where it is seen`);
    w.aim = { on: true, x, y };
    w.release();
    const ev = run(w, 1.2);
    is(
      ev.some((e) => e.t === 'hit' && e.ko),
      `row ${row}: hit`,
    );
    is(w.score >= [10, 12, 15][row]!, `row ${row}: ${w.score} points`);
    same(
      ev.some((e) => e.t === 'score' && e.label === 'far'),
      row === 2,
      `row ${row}: called a long shot`,
    );
  }
  // The view leans with the aim, and straightens up again while the food is on its way: still the one that was seen.
  for (const row of [0, 1, 2])
    for (const side of [-1.8, 1.8])
      for (const at of [-2.2, 0.4, 2.2]) {
        const { w, a } = stage([['lodden', at, 5, row]]);
        w.eye.x = side;
        const [x, y] = seen(w, a[0]!);
        same(w.pick(x, y)?.id, a[0]!.id, `row ${row}, leaning ${side}: found where it is seen`);
        w.aim = { on: true, x, y };
        w.release();
        w.eye.x = 0;
        is(
          run(w, 1.2).some((e) => e.t === 'hit' && e.ko),
          `row ${row}, leaning ${side}, at ${at}: hit`,
        );
      }
  // Two in the same place on the screen but for a head: the food flies over the one in front.
  const { w, a } = stage([
    ['klump', 0, 4.2, 0],
    ['prikk', 0, 6.9, 2],
  ]);
  const [x, y] = seen(w, a[1]!);
  same(w.pick(x, y)?.id, a[1]!.id, 'aims at the far one');
  w.aim = { on: true, x, y };
  w.release();
  const hits = run(w, 1.2).filter((e) => e.t === 'hit');
  is(
    hits.some((e) => e.t === 'hit' && e.id === a[1]!.id && e.ko),
    'the far one is hit',
  );
  is(!hits.some((e) => e.t === 'hit' && e.id === a[0]!.id), 'the near one is not');
});
it('food that hits nobody ends on the first sheet behind the sight', () => {
  const { w } = stage([]);
  w.scenery = { depth: () => -3.25, stops: (_x, _y, z0, z1) => (z0 >= -3.25 && z1 < -3.25 ? -3.25 : null) };
  w.aim = { on: true, x: 0.4, y: 6 };
  w.release();
  const e = run(w, 1.5).find((q) => q.t === 'splat');
  is(!!e && e.t === 'splat' && e.on === 'back' && Math.abs(e.z + 3.25) < 1e-6, `on the cloud: ${JSON.stringify(e)}`);
  w.scenery = null;
  w.release();
  const f = run(w, 2).find((q) => q.t === 'splat');
  is(!!f && f.t === 'splat' && f.z === BACK, `else on the sky: ${JSON.stringify(f)}`);
});
it('those behind the hill pop up, can be hit while up and not while down, and then come over', () => {
  const { w } = stage([]);
  (w as unknown as Inside).hide('lodden', -1.2);
  const a = w.actors[0]!;
  let ups = 0,
    over = false,
    down = 0,
    up = 0;
  is(!w.solid(a), 'hidden at first');
  for (let t = 0; t < 14 && a.phase !== 'run' && a.phase !== 'land'; t += STEP) {
    w.update(STEP);
    for (const e of w.drain()) if (e.t === 'peek') ups++;
    if (a.phase === 'peek') {
      if (w.solid(a)) up += STEP;
      else down += STEP;
      is(a.z < HILL, 'stays behind the hill');
    }
    if (a.phase === 'over' && a.y > 1.2) over = true;
  }
  same(ups, 2, 'times up');
  is(up > 1.5 && down > 0.5, `up ${up.toFixed(1)} s, down ${down.toFixed(1)} s`);
  is(over, 'jumps over');
  is(a.z > HILL + 0.5, `lands on our side: ${a.z}`);
  const b = stage([]);
  (b.w as unknown as Inside).hide('prikk', 0);
  const p = b.w.actors[0]!;
  for (let t = 0; t < 4 && !(b.w.solid(p) && p.t > 0.3); t += STEP) b.w.update(STEP);
  const [x, y] = seen(b.w, p);
  b.w.aim = { on: true, x, y };
  b.w.release();
  is(
    run(b.w, 1).some((e) => e.t === 'hit' && e.ko),
    'hit while up',
  );
});
it('whoever comes down behind the hill has to jump it before the buns are in reach', () => {
  for (const kind of ['lodden', 'prikk', 'gele', 'klump'] as const) {
    const { w, a } = stage([[kind, -1, 2.2, 2]]),
      l = a[0]!;
    let jumped = false;
    for (let t = 0; t < 20 && l.id > 0 && !l.bun; t += STEP) {
      w.update(STEP);
      w.drain();
      if (l.phase === 'over') jumped = true;
      if (l.phase === 'run' || l.phase === 'grab' || l.phase === 'hop')
        is(jumped && l.z > HILL, `${kind} runs at z ${l.z.toFixed(2)}`);
    }
    is(jumped, `${kind} jumps`);
    is(l.bun || l.id < 0, `${kind} gets there`);
  }
});
// ---- weight, direction, ropes: what one can plan with
/** How it sets off when it is hit there. */
const off = (kind: Creature, hx: number, hy = 0, food: Food = 'tomat', mode: Mode = 'vanlig'): Actor => {
  const { w, a } = stage([[kind, 0, 5, 0]], mode),
    l = a[0]!;
  l.hp = 1;
  if (l.rope) l.rope.drive = 0;
  w.next = food;
  at(w, l, hx, hy);
  w.release();
  for (let t = 0; t < 1.5 && !l.ko; t += STEP) w.update(STEP);
  is(l.ko, `${kind} is not hit at ${hx} ${hy}`);
  return l;
};
it('hit on one side it flies to the other, from below it goes up, and the light ones go further', () => {
  for (const kind of ['lodden', 'prikk', 'klump', 'blekk', 'slenga'] as const) {
    const l = off(kind, -0.7),
      r = off(kind, 0.7),
      m = off(kind, 0);
    is(l.vx > 0.8 && r.vx < -0.8, `${kind}: ${l.vx.toFixed(1)} and ${r.vx.toFixed(1)}`);
    is(Math.abs(m.vx) < Math.min(l.vx, -r.vx) * 0.6, `${kind}: in the middle ${m.vx.toFixed(1)}`);
    is(off(kind, 0, -0.6).vy > off(kind, 0, 0.6).vy + 1, `${kind}: from below and from above`);
  }
  const go = (k: Creature, f: Food = 'tomat'): number => off(k, -0.7, 0, f).vx;
  is(
    go('prikk') > go('lodden') + 0.5 && go('lodden') > go('klump') + 0.5,
    `prikk ${go('prikk').toFixed(1)}, lodden ${go('lodden').toFixed(1)}, klump ${go('klump').toFixed(1)}`,
  );
  is(go('klump', 'melon') > go('klump') + 1.5, 'a melon pushes harder');
  is(off('lodden', -0.7, 0, 'tomat', 'lett').vx > 0.8, 'also in Lett, where the food goes for the middle');
  for (const k of Object.keys(CAST) as Creature[]) is(MASS[k] > 0, `${k} weighs nothing`);
});
it('what the sight shows is what happens', () => {
  // Two that hang still: exactly the one that is shown.
  let shown = 0;
  for (const [x, y, row] of [
    [1.5, 4.4, 0],
    [1.2, 3.4, 1],
    [-1.5, 4.6, 0],
    [-1.2, 3.8, 2],
    [0.9, 6.1, 1],
  ] as const) {
    const { w, a } = stage([
      ['lodden', 0, 5, 0],
      ['lodden', x, y, row],
    ]);
    at(w, a[0]!, -0.6 * Math.sign(x), 0);
    const o = w.omen();
    is(!!o && o.who === a[0], 'nothing is shown');
    if (!o?.f.to) continue;
    shown++;
    same(o.f.to, a[1]!.id, 'into whom');
    w.release();
    is(
      run(w, 1.8).some((e) => e.t === 'knock' && e.id === a[1]!.id && e.by === a[0]!.id),
      `at ${x} ${y}, row ${row}: it did not get there`,
    );
  }
  is(shown >= 3, `shown ${shown} times of 5`);
  // In the thick of it, with everybody on the move: nearly always, and also when a rope is to be shot off.
  let fall = 0,
    fell = 0,
    into = 0,
    met = 0,
    ropes = 0,
    cut = 0;
  for (let s = 1; s <= 48; s++)
    for (const n of [4, 7, 9]) {
      const w = new World(s * 17),
        d = new Dice(s * 3 + n),
        l: { who: number; to: number; t: number; ko: boolean; ok: boolean; rope: boolean }[] = [];
      w.begin(n);
      let wait = 1;
      for (let t = 0; t < 20 && w.state === 'play'; t += 1 / 60) {
        if ((wait -= 1 / 60) <= 0) {
          const c = w.actors.filter((a) => !a.ko && !a.boss && w.solid(a) && a.y < 9),
            g = c.length ? d.pick(c) : null;
          if (g) {
            const R = d.chance(0.3) ? g.rope : null,
              h = R ? TOP - Math.cos(R.th) * (R.len - g.off) + 0.7 : 0,
              k = 16 / (16 - g.z);
            if (R) w.aim = { on: true, x: (R.ax + Math.tan(R.th) * (TOP - h)) * k, y: 6 + (h - 6) * k };
            else at(w, g, d.f(-0.8, 0.8) + (g.vx * 0.45) / g.rx, d.f(-0.6, 0.6) + (g.vy * 0.45) / g.ry);
            w.aim.x -= w.sight.x - w.aim.x;
            const S = w.sight,
              o = w.omen(),
              id = w.target(S.x, S.y)[4];
            if ((o || id) && w.release()) {
              wait = 1.4;
              w.aim.on = false;
              l.push({ who: o?.who.id ?? id, to: o?.f.to ?? 0, t, ko: false, ok: false, rope: !o });
            }
          }
        }
        w.update(1 / 60);
        for (const e of w.drain())
          for (const q of l)
            if (t - q.t < 2.2) {
              if (e.t === 'hit' && e.id === q.who && e.ko) q.ko = true;
              if (e.t === 'cut' && e.ids.includes(q.who)) q.ok ||= q.rope;
              if (e.t === 'knock' && e.id === q.to && e.by === q.who) q.ok = true;
            }
      }
      for (const q of l)
        if (q.rope) {
          ropes++;
          if (q.ok) cut++;
        } else {
          fall++;
          if (q.ko) {
            fell++;
            if (q.to) {
              into++;
              if (q.ok) met++;
            }
          }
        }
    }
  const pc = (a: number, b: number): number => Math.round((100 * a) / b);
  console.log(
    `      kept: falls ${pc(fell, fall)} % of ${fall}, into that one ${pc(met, into)} % of ${into}, ropes ${pc(cut, ropes)} % of ${ropes}`,
  );
  is(fall > 150 && pc(fell, fall) >= 80, 'falls');
  is(into > 25 && pc(met, into) >= 75, 'into that one');
  is(ropes > 50 && pc(cut, ropes) >= 88, 'ropes');
});
it('whoever comes down under an umbrella sails in, and does not jump to where he is to be', () => {
  for (let s = 1; s <= 30; s++) {
    const w = new World(s * 13);
    w.begin(1);
    w.actors.length = 0;
    (w as unknown as Inside).enter('dusk', s % 2 ? 1 : -0.6);
    const a = w.actors[0]!;
    for (let t = 0; t < 1; t += STEP) {
      w.update(STEP);
      is(Math.abs(a.vx) < 2, `he goes sideways at ${a.vx.toFixed(1)} m/s`);
    }
  }
});
it('a rope shot off: everybody on it comes down, however tough, and looks at the end of it on the way', () => {
  const { w } = stage([]);
  (w as unknown as Inside).enter('prikk', 0.5, 3, 0);
  for (let t = 0; t < 1.6; t += STEP) w.update(STEP);
  w.drain();
  const l = [...w.actors];
  same(l.length, 3, 'on the rope');
  const R = l[0]!.rope!,
    y = TOP - (R.len - Math.max(...l.map((a) => a.off))) + 0.6;
  w.aim = {
    on: true,
    x: ((R.ax + Math.tan(R.th) * (TOP - y)) * 16) / (16 - l[0]!.z),
    y: 6 + ((y - 6) * 16) / (16 - l[0]!.z),
  };
  is(w.target(w.aim.x, w.aim.y)[4] > 0, 'the sight does not rest on the rope');
  w.release();
  const ev = run(w, 0.75),
    c = ev.find((e) => e.t === 'cut');
  is(!!c && c.t === 'cut' && c.ids.length === 3, 'all three');
  is(
    l.every((a) => a.ko && a.rope === null),
    'not all of them let go',
  );
  is(
    l.some((a) => a.gape > 0),
    'nobody looks at it',
  );
  same(w.tally.rope, 1, 'ropes counted');
  is(run(w, 2.5).filter((e) => e.t === 'land').length >= 3, 'they never land');
  const t = stage([['klump', 0, 4.6, 1]]),
    k = t.a[0]!;
  k.pan = true;
  const z = 16 / (16 - k.z),
    h = TOP - k.rope!.len + 0.6;
  t.w.aim = { on: true, x: 0, y: 6 + (h - 6) * z };
  t.w.release();
  run(t.w, 1);
  is(k.ko, 'a saucepan and a thick hide do not help');
  // The king's trapeze is not held by a rope one can shoot off.
  const b = stage([['kong', 0, 5.6, 0]]);
  for (let y = 5; y < 9; y += 0.1)
    for (let x = -2; x <= 2; x += 0.2) same(b.w.target(x, y)[4], 0, `the king's rope at ${x} ${y}`);
});
it('side by side in a row they swing into each other; the heavy one hardly notices, and it calms down again', () => {
  const { w, a } = stage([
      ['prikk', -0.75, 5, 0],
      ['klump', 0.35, 5, 0],
    ]),
    [p, k] = [a[0]!, a[1]!];
  p.z = k.z = 0.3;
  p.rope!.om = 1.1;
  let far = 0,
    bumps = 0;
  for (let t = 0; t < 8; t += STEP) {
    w.update(STEP);
    far = Math.max(far, Math.abs(k.rope?.th ?? 0));
    for (const e of w.drain()) if (e.t === 'dunk') bumps++;
    for (const o of a) is(Number.isFinite(o.x) && Math.abs(o.rope?.th ?? 0) < 0.6, `${o.kind} swings ${o.rope?.th}`);
  }
  is(bumps >= 1 && bumps < 25, `${bumps} bumps`);
  is(far < 0.14, `the heavy one swings ${far.toFixed(2)}`);
  is(Math.abs(p.rope?.om ?? 0) < 0.7, 'it does not calm down');
  // In different rows they pass each other.
  const c = stage([
    ['lodden', -0.5, 5, 0],
    ['lodden', 0.5, 5, 1],
  ]);
  c.a[0]!.rope!.om = 1.2;
  is(!run(c.w, 4).some((e) => e.t === 'dunk'), 'they bump into somebody in another row');
});
it('from act six on it goes wrong twice between two bosses: one blackout and one storm, later on one weightless act instead of either; in Lett only that', () => {
  let first = 0;
  for (let seed = 1; seed <= 60; seed++)
    for (let n = 1; n <= 40; n++) {
      const t = twistOf(n, seed, 'vanlig');
      const l = twistOf(n, seed, 'lett');
      is(l === null || (l === 'moon' && n >= MOON.lett), `Lett, act ${n}: ${l}`);
      same(twists(n, seed, 'lett', true), l ? [l] : [], `Lett, act ${n}`);
      same(twists(n, seed, 'vanlig'), t ? [t] : [], 'what the act gets');
      if (n < 6 || isBoss(n)) same(t, null, `act ${n}`);
      if (n === 6 || n === 7) first += t === 'dark' ? 1 : 0;
      if (n > 5 && n % 5 === 4)
        for (const m of MODES) {
          const l = [3, 2, 1, 0]
              .map((k) => twistOf(n - k, seed, m))
              .filter(Boolean)
              .sort()
              .join(),
            moon = n >= MOON[m];
          is(
            m === 'lett'
              ? l === (moon ? 'moon' : '')
              : moon
                ? l === 'dark,moon' || l === 'moon,storm'
                : l === 'dark,storm',
            `${m}, acts ${n - 3} to ${n}, seed ${seed}: ${l}`,
          );
        }
    }
  is(first > 18 && first < 42, `the dark comes first ${first} times of 60`);
  for (let seed = 1; seed <= 20; seed++)
    same([twistOf(16, seed, 'vanlig'), twistOf(8, seed, 'lett')], ['moon', 'moon'], 'the first time');
  for (const n of [6, 7, 8, 9]) {
    const w = new World(11);
    w.begin(n);
    same(w.act.cues, write(n, new Dice(11 * 7919 + n * 104729), 'vanlig').cues, `act ${n} has other monsters`);
  }
});
it('a blackout: the lamp goes where one aims, and those it dazzles come down more slowly; in showtime all the lamps are lit', () => {
  const down = (hold: boolean): number => {
    const { w, a } = trouble(['dark'], [['lodden', -1.2, 7, 0]]),
      l = a[0]!,
      y = l.y;
    for (let t = 0; t < 2.5; t += STEP) {
      if (hold) at(w, l);
      else w.aim = { on: true, x: 2, y: 2.5 };
      w.update(STEP);
    }
    is(w.dark && w.lights(l) === hold && l.lit > 0.12 === hold, `held on it: ${hold}, lit ${l.lit}`);
    return y - l.y;
  };
  const lit = down(true),
    not = down(false);
  is(not > 0.4 && lit < not * 0.7, `${lit.toFixed(2)} in the light, ${not.toFixed(2)} in the dark`);
  const { w } = trouble(['dark'], [['klump', 0, 7, 0]]);
  const e = run(w, 0.1);
  is(
    e.some((q) => q.t === 'dark' && q.on),
    'nobody is told',
  );
  w.show = 1;
  is(!w.dark && run(w, 0.1).some((q) => q.t === 'dark' && !q.on), 'dark in showtime');
  run(w, 1.2);
  is(w.dark, 'and then dark again');
  w.aim.on = false;
  let far = 0;
  for (let t = 0; t < 8; t += STEP) {
    w.update(STEP);
    far = Math.max(far, Math.abs(w.beam.x));
    is(Math.abs(w.beam.x) < 2.5 && w.beam.y > 1 && w.beam.y < 8, `the lamp is at ${w.beam.x} ${w.beam.y}`);
  }
  is(far > 0.8, 'the lamp does not look about by itself');
  is(!trouble(['storm'], []).w.dark, 'dark in a storm');
});
it('a storm: the sight drifts and the food bends, but it lands where the sight shows', () => {
  let hit = 0,
    all = 0,
    off = 0;
  for (const wind of [-1, -0.7, 0.5, 1])
    for (const [x, y, row] of [
      [0, 5, 0],
      [1.1, 4.2, 1],
      [-1.2, 6, 2],
      [0.6, 3.2, 0],
    ] as const)
      for (const mend of [true, false]) {
        const { w, a } = trouble(['storm'], [['lodden', x - wind * 0.8, y, row]], wind),
          l = a[0]!;
        run(w, 3.5);
        is(Math.abs(l.x) < (3.1 * (16 - l.z)) / 16, `blown out to ${l.x}`);
        at(w, l, (l.vx * 0.4) / l.rx, (l.vy * 0.4) / l.ry);
        if (mend) w.aim.x -= w.sight.x - w.aim.x;
        w.release();
        same(w.shots.length, 1, 'thrown');
        is(Math.sign(w.shots[0]!.ax) === Math.sign(wind), 'the food does not bend with the wind');
        const far = w.shots[0]!.prey === 0,
          ok = run(w, 1.4).some((e) => e.t === 'hit' && e.id === l.id);
        if (mend) {
          all++;
          if (ok) hit++;
        } else if (Math.abs(wind) >= 0.7) {
          is(far, 'the sight has not left it');
          if (!ok) off++;
        }
      }
  is(hit >= all - 1, `${hit} of ${all} landed where the sight was`);
  is(off >= 6, `without thinking of the wind only ${off} of 12 went astray`);
  // It comes in gusts from both sides, with calm in between, and dies down when the act is over.
  const w = new World(7);
  w.begin(8);
  w.act = { ...w.act, twist: ['storm'], cues: [{ ...w.act.cues[0]!, gap: 999 }] };
  const wait = w.act.cues;
  let most = 0,
    least = 0,
    calm = 0;
  for (let t = 0; t < 40; t += STEP) {
    w.plate = 3;
    w.act.cues = [...wait];
    w.actors = w.actors.filter((a) => a.phase === 'hang');
    w.update(STEP);
    most = Math.max(most, w.wind);
    least = Math.min(least, w.wind);
    if (Math.abs(w.wind) < 0.12) calm += STEP;
    is(Math.abs(w.wind) < 1.2, `wind ${w.wind}`);
  }
  is(
    most > 0.5 && least < -0.5 && calm > 4,
    `wind from ${least.toFixed(2)} to ${most.toFixed(2)}, ${calm.toFixed(1)} s of calm`,
  );
  w.act.cues = [];
  w.actors = [];
  run(w, 4);
  is(w.state === 'clear' && Math.abs(w.wind) < 0.02, `state ${w.state}, wind ${w.wind}`);
});
it('lightning goes for a saucepan, one second after the hair has risen, and otherwise for the hills', () => {
  const { w, a } = trouble(
      ['storm'],
      [
        ['klump', -1.1, 5, 0],
        ['klump', 1.1, 5, 0],
      ],
    ),
    [no, yes] = [a[0]!, a[1]!];
  yes.pan = true;
  const sky = w as unknown as Sky;
  sky.bolt = { t: 0.1, wait: 0, id: 0 };
  const one = run(w, 0.9);
  is(one.some((e) => e.t === 'static' && e.id === yes.id) && !yes.ko && !one.some((e) => e.t === 'bolt'), 'no warning');
  const two = run(w, 0.4);
  is(two.some((e) => e.t === 'bolt' && e.id === yes.id) && yes.ko && !yes.pan && !no.ko, 'it did not strike');
  is(
    two.some((e) => e.t === 'score' && e.label === 'zap' && e.n > 0),
    'no points for it',
  );
  sky.bolt = { t: 0.1, wait: 0, id: 0 };
  const three = run(w, 1.3);
  is(three.some((e) => e.t === 'bolt' && e.id === 0) && !no.ko, 'it struck somebody without one');
});
it('who dares gets half as many again, double points, and a bun if none is lost; and only for the one act', () => {
  for (const m of MODES)
    for (let n = 1; n <= 30; n++) same(canDare(n, m), m !== 'lett' && n >= 4 && !isBoss(n), `${m}, act ${n}`);
  for (const n of [4, 6, 9, 13])
    for (let s = 1; s <= 12; s++) {
      const w = new World(s),
        v = new World(s);
      w.begin(n);
      v.dared = true;
      v.begin(n);
      same(
        [v.act.cues.length, v.act.cap, v.act.dared],
        [w.act.cues.length + Math.ceil(w.act.cues.length * 0.5), w.act.cap + 2, true],
        `act ${n}`,
      );
      const own = twistOf(n, s, 'vanlig');
      same(v.act.twist.length, own ? 2 : 1, 'what goes wrong');
      is(
        v.act.cues.every((c) => CAST[c.kind].from <= n && c.gap >= 0),
        'somebody is too early',
      );
      is(v.act.cues[0]!.gap === 0, 'it does not begin at once');
    }
  const pay = (dared: boolean): number => {
    const { w, a } = stage([['lodden', 0, 5, 0]]);
    w.act = { ...w.act, dared };
    a[0]!.hp = 1;
    at(w, a[0]!, -0.5);
    w.release();
    run(w, 1);
    is(a[0]!.ko, 'not hit');
    return w.score;
  };
  same(pay(true), pay(false) * 2, 'the points');
  const end = (plate: number, lose = 0): [string | null, number, boolean] => {
    const w = new World(3);
    w.plate = plate;
    w.dared = true;
    w.begin(7);
    w.plate -= lose;
    w.act.cues = [];
    w.actors = [];
    const c = run(w, 1.5).find((e) => e.t === 'clear');
    is(c?.t === 'clear', 'it does not end');
    return [c.won, w.plate, w.dared];
  };
  same(
    [end(3), end(5), end(6), end(3, 1)],
    [
      ['bun', 4, false],
      ['bun', 6, false],
      ['bonus', 6, false],
      [null, 2, false],
    ],
    'the prize',
  );
  const w = new World(5);
  w.dared = true;
  const s = World.load(JSON.parse(JSON.stringify(w.save())) as ReturnType<World['save']>);
  is(s.dared, 'it is forgotten when the page is closed');
  s.begin(8);
  is(s.act.dared, 'and does not count');
  s.dared = false;
  s.begin(9);
  is(!s.act.dared, 'it goes on for ever');
});
it('a jelly splits once, however much hits it at the same moment', () => {
  // (Hit twice in one step it was taken away twice, which brought it back: unseen, and it went on splitting.)
  let both = 0;
  for (const [perk, food] of [
    ['cherry', 'cherry'],
    ['pie', 'pai'],
  ] as const)
    for (let i = 0; i < 12; i++) {
      const { w, a } = stage([['gele', 0, 4.4, i % 3]]),
        g = a[0]!;
      w.perks[perk] = 3;
      w.next = food;
      [w.aim.x, w.aim.y] = seen(w, g);
      w.aim.y += (i - 6) * 0.05;
      w.release();
      const first = w.shots.find((s) => s.prey) ?? w.shots[0]!;
      for (const s of w.shots) {
        s.vx = first.vx;
        s.vy = first.vy;
        s.vz = first.vz;
      }
      const ev = run(w, 1.4),
        n = ev.filter((e) => e.t === 'split').length;
      both += n;
      is(n <= 1, `${food} ${i}: splits ${n} times`);
      is(!n || w.actors.every((o) => o.small), `${food} ${i}: the large one is still there`);
      is(w.actors.length <= 2, `${food} ${i}: ${w.actors.length} of them`);
    }
  is(both >= 16, `only ${both} of 24 were hit`);
});
// ---- the bosses
const smack = (w: World, a: Actor, mouth = false): void =>
  (w as unknown as Inside).strike(a, 'tomat', 1, 0, 0, a.x, a.y, a.z + a.rx, mouth);
/** Kong Rap on his swing, when he has greeted the house. */
function king(mode: Mode = 'vanlig', hp = 0): { w: World; k: Actor } {
  const { w, a } = stage([['kong', 0, 6.1, 0]], mode),
    k = a[0]!;
  if (hp) k.hp = hp;
  k.b = 2;
  k.gag = null;
  if (mode === 'vanlig') Object.assign(k.plot!, { now: 'rest', t: 0, T: 0 });
  return { w, k };
}
it('the king takes a run-up: enough hits stop him, else he comes for a bun, and more hits make him let go of it', () => {
  const swing = (hits: number, mouth = false): { w: World; k: Actor; ev: Ev[]; had: number } => {
    const { w, k } = king(),
      had = w.plate,
      ev = run(w, 0.1);
    is(k.plot!.now === 'swing' && ev.some((e) => e.t === 'huff'), 'he takes no run-up');
    for (let i = 0; i < hits; i++) {
      smack(w, k, mouth);
      ev.push(...run(w, 0.2));
    }
    return { w, k, ev, had };
  };
  for (const [n, mouth] of [
    [5, false],
    [3, true],
  ] as const) {
    const { w, k, ev, had } = swing(n, mouth);
    same(k.plot!.now, 'giddy', `${n} hits${mouth ? ' in the mouth' : ''}`);
    is(
      ev.some((e) => e.t === 'brake'),
      'nobody is told',
    );
    is(!run(w, 3).some((e) => e.t === 'sweep') && w.plate === had, 'he comes all the same');
  }
  const { w, k, ev, had } = swing(1);
  for (let t = 0; t < 8 && k.plot!.now !== 'gloat'; t += STEP) ev.push(...run(w, STEP));
  const s = ev.findIndex((e) => e.t === 'sweep'),
    g = ev.findIndex((e) => e.t === 'grab');
  is(s >= 0 && g > s && k.bun && w.plate === had - 1, `one hit is enough: ${JSON.stringify(k.plot)}`);
  is(k.plot!.now === 'gloat' && k.phase === 'hang', 'he does not show it off');
  for (let i = 0; i < 5; i++) {
    smack(w, k);
    ev.push(...run(w, 0.05));
  }
  is(!k.bun && ev.some((e) => e.t === 'saved') && w.plate === had, 'the bun is not back');
  const b = swing(0);
  let eaten = false;
  for (let t = 0; t < 9 && !eaten; t += STEP) eaten = run(b.w, STEP).some((e) => e.t === 'stolen');
  is(eaten && !b.k.bun && b.w.plate === b.had - 1, 'nobody hits him, and he does not eat it');
  // On his way down it is not too late.
  const c = swing(4),
    P = (): string => c.k.phase;
  for (let t = 0; t < 6 && P() !== 'swoop'; t += STEP) c.w.update(STEP);
  same([P(), c.k.plot!.need], ['swoop', 1], 'after four hits');
  smack(c.w, c.k);
  run(c.w, 2);
  is(!c.k.bun && c.w.plate === c.had, 'hit on the way down he takes one all the same');
  is(Math.abs(c.k.x) < 2.2 && P() === 'hang', 'he does not come up again');
});
it('when he has had enough he jumps down and goes for the buns; when he falls the act is over', () => {
  const { w, k } = king('vanlig', 7);
  const ev = run(w, 2.6);
  is(
    k.plot!.now === 'stomp' && ev.some((e) => e.t === 'land' && e.id === k.id),
    `still up there: ${k.phase} ${k.plot!.now}`,
  );
  const t0 = run(w, 12);
  is(
    t0.some((e) => e.t === 'stolen'),
    'he does not eat',
  );
  const b = king('vanlig', 1);
  (b.w as unknown as Inside).enter('lodden', 1.5);
  b.w.act.cues.push({ kind: 'lodden', gap: 9, x: 0, n: 1, row: 0, peek: false });
  smack(b.w, b.k);
  is(b.k.ko && b.w.actors.every((a) => a.ko), 'the others stay on');
  is(
    run(b.w, 6).some((e) => e.t === 'clear'),
    'the act goes on without him',
  );
  same(b.w.tally.kings, 1, 'bosses counted');
});
it('the prize for a boss is paid once: hit again on the way down he is worth about what the others are', () => {
  for (const [kind, prize] of [
    ['kong', 500],
    ['lodden', 20],
  ] as const) {
    const { w, a } = stage([[kind, 0, 6, 0]]),
      hit = (): number => {
        const was = w.score;
        smack(w, a[0]!);
        return w.score - was;
      };
    a[0]!.hp = 1;
    const first = hit(),
      again = [hit(), hit(), hit()];
    is(a[0]!.ko && first >= prize, `${kind} is off: ${first}`);
    is(again[0]! >= 40 && again[2]! > again[0]! && again[2]! <= 200, `${kind} again: ${again}`);
  }
});
it('Lett: the king is the one he always was, and only burps', () => {
  for (let s = 1; s <= 6; s++) {
    const { w, k } = king('lett');
    for (let i = 0; i < s; i++) w.dice.f();
    const ev = run(w, 16);
    is(!ev.some((e) => e.t === 'huff' || e.t === 'sweep' || e.t === 'grab'), 'he comes for a bun');
    is(ev.filter((e) => e.t === 'inhale').length >= 1 && !k.ko, 'he does not burp');
  }
});
/** Snorre on his bridge, with new dolls out and none of them sent for a bun yet. */
function puppets(mode: Mode = 'vanlig'): { w: World; s: Actor; dolls: () => Actor[] } {
  const { w } = stage([], mode);
  (w as unknown as Inside).enter('snorre', 0);
  const s = w.actors[0]!,
    dolls = (): Actor[] => w.actors.filter((a) => a.doll && !a.ko);
  for (let t = 0; t < 6 && (s.plot!.now !== 'dolls' || dolls().some((a) => a.doll!.job === 'come')); t += STEP) {
    w.update(STEP);
    w.drain();
  }
  s.plot!.T = 99;
  run(w, 0.7);
  return { w, s, dolls };
}
/** Lets go with the sight on this place, and tells what came of it. */
const shoot = (w: World, x: number, y: number, z: number, secs = 0.8): Ev[] => {
  const e = w.eye,
    k = e.z / (e.z - z);
  w.aim = { on: false, x: e.x + (x - e.x) * k, y: e.y + (y - e.y) * k };
  w.reload = 0;
  w.next = 'tomat';
  w.release();
  return run(w, secs);
};
const thread = (a: Actor): [number, number, number] => {
  const R = a.rope!,
    up = R.len * 0.6;
  return [R.ax + Math.tan(R.th) * up, R.top! - up, a.z];
};
it('Snorre: out of reach on his bridge, and his dolls are of wood; but their threads can be shot off', () => {
  const { w, s, dolls } = puppets();
  same(dolls().length, 3, 'dolls');
  is(
    dolls().every((a) => Math.abs(a.y - 3.65) < 0.3),
    'they do not hang where they should',
  );
  for (let y = 5.9; y < 8.4; y += 0.2) {
    const l = w.target((s.x * 16) / 16.75, 6 + ((y - 6) * 16) / 16.75);
    is(l[3] !== s.id, 'he can be aimed at');
  }
  let ev = shoot(w, s.x, s.y + 0.5, s.z, 1.4);
  is(
    ev.some((e) => e.t === 'duck'),
    'he does not duck',
  );
  is(!ev.some((e) => e.t === 'hit'), 'he is hit on his bridge');
  is(
    ev.some((e) => e.t === 'miss'),
    'that was no miss',
  );
  ev = shoot(w, 0.8, 6.2, -0.55);
  is(
    ev.some((e) => e.t === 'wood' && e.id === 0),
    'the front of the bridge does not stop food',
  );
  const d = dolls()[1]!;
  w.streak = 7;
  ev = shoot(w, d.x, d.y - 0.1, d.z);
  is(
    ev.some((e) => e.t === 'wood' && e.id === d.id),
    'no sound of wood',
  );
  is(
    !d.ko && !ev.some((e) => e.t === 'hit' || e.t === 'miss') && w.streak === 7,
    'a doll can be hurt, or the streak is lost',
  );
  for (let n = 3; n > 0; n--) {
    const a = dolls()[0]!,
      was = w.tally.rope,
      l = w.target(
        ...((): [number, number] => {
          const [x, y, z] = thread(a),
            k = 16 / (16 - z);
          return [x * k, 6 + (y - 6) * k];
        })(),
      );
    same(l[4], a.id, 'the sight does not take the thread');
    ev = shoot(w, ...thread(a), 0.62);
    is(
      ev.some((e) => e.t === 'cut' && e.ids.includes(a.id)) && a.ko && w.tally.rope === was + 1,
      `thread ${4 - n} holds`,
    );
  }
  is(s.plot!.now === 'totter' || s.plot!.now === 'dangle', `he stands as safely as before: ${s.plot!.now}`);
});
it('Snorre: a doll sent for a bun comes up with it unless its thread is cut', () => {
  const send = (): ReturnType<typeof puppets> & { d: Actor; had: number } => {
    const p = puppets(),
      had = p.w.plate;
    p.s.plot!.T = 0;
    run(p.w, 0.05);
    const d = p.dolls().find((a) => a.doll!.job === 'down')!;
    is(!!d, 'none is sent');
    p.s.plot!.T = 99;
    run(p.w, 1.9);
    is(d.bun && p.w.plate === had - 1, `no bun: ${d.doll!.job}`);
    return { ...p, d, had };
  };
  const a = send(),
    lost = run(a.w, 3);
  is(
    lost.some((e) => e.t === 'stolen' && e.id === a.s.id) && a.w.plate === a.had - 1 && !a.d.bun,
    'he does not get the bun',
  );
  is(run(a.w, 1) && a.d.doll!.job === 'hang' && Math.abs(a.d.y - 3.65) < 0.4, 'it does not go back to its place');
  const b = send(),
    ev = shoot(b.w, ...thread(b.d), 0.7);
  is(ev.some((e) => e.t === 'cut') && ev.some((e) => e.t === 'saved') && b.w.plate === b.had, 'the bun is not saved');
  // A knock on the wood holds it up.
  const c = puppets();
  c.s.plot!.T = 0;
  run(c.w, 0.05);
  const d = c.dolls().find((q) => q.doll!.job === 'down')!,
    u = d.doll!.t;
  smack(c.w, d);
  run(c.w, 0.3);
  is(d.doll!.t - u < 0.02, 'it is not held up');
});
/** With all his threads cut. */
const fallen = (mode: Mode = 'vanlig', hp = 0): ReturnType<typeof puppets> => {
  const p = puppets(mode);
  if (hp) p.s.hp = hp;
  for (const a of p.dolls()) {
    a.ko = true;
    a.id = -a.id;
  }
  run(p.w, 1.5);
  is(p.s.phase === 'dangle' && p.w.solid(p.s), `he does not hang there: ${p.s.phase} ${p.s.plot!.now}`);
  return p;
};
it('Snorre: with the last thread he falls, hangs upside down for a while, and is up again with new dolls', () => {
  const a = fallen();
  run(a.w, 0.6);
  is(
    Math.cos(a.s.angle) < -0.8 && a.s.y > 3.2 && a.s.y < 4.8,
    `not upside down: ${a.s.angle.toFixed(1)} at ${a.s.y.toFixed(1)}`,
  );
  const ev = run(a.w, 7);
  is(ev.some((e) => e.t === 'climb') && a.s.phase === 'bridge' && a.s.plot!.now === 'dolls', 'he stays there');
  same(a.dolls().length, 4, 'dolls the second time');
  const b = fallen(),
    full = b.s.hp;
  let n = 0;
  while (b.s.plot!.now === 'dangle' && n < 40) {
    smack(b.w, b.s);
    n++;
    run(b.w, 0.1);
  }
  is(n >= full / 2 && n <= full / 2 + 1, `up again after ${n} hits of ${full}`);
  is(b.s.hp > 0 && b.s.hp <= full / 2, `${b.s.hp} left`);
  const c = fallen('vanlig', 1);
  (c.w as unknown as Inside).enter('lodden', 1.5);
  c.w.act.cues.push({ kind: 'lodden', gap: 9, x: 0, n: 1, row: 0, peek: false });
  smack(c.w, c.s);
  is(c.s.ko && c.w.actors.every((q) => q.ko), 'the others stay on');
  is(run(c.w, 6).some((e) => e.t === 'clear') && c.w.act.cues.length === 0, 'the act goes on');
  same(c.w.tally.kings, 1, 'bosses counted');
});
it('Snorre: a melon or a rocket tears a doll off, ice stops it, and in showtime he falls as soon as the last is gone', () => {
  const a = puppets(),
    [d, e, f] = a.dolls() as [Actor, Actor, Actor],
    I = a.w as unknown as Inside;
  I.strike(d, 'melon', 2, 0.3, 0, d.x, d.y, d.z, false);
  is(d.ko, 'a melon does not');
  e.frozen = 2;
  const y = e.y;
  run(a.w, 1);
  is(Math.abs(e.y - y) < 0.15, 'ice does not stop it');
  a.w.show = 5;
  I.strike(e, 'rakett', 1, 0.3, 0, e.x, e.y, e.z, false);
  I.strike(f, 'rakett', 1, 0.3, 0, f.x, f.y, f.z, false);
  run(a.w, 1.2);
  is(a.w.show > 3 && a.s.phase === 'dangle', `showtime: he is still up there (${a.s.plot!.now})`);
  a.s.hp = 99;
  for (let i = 0; i < 12; i++) smack(a.w, a.s);
  run(a.w, 1);
  is(a.s.phase === 'dangle' && a.s.plot!.now === 'dangle', 'he gets himself up in showtime');
});
it('Lett: Snorre has two dolls and all the time in the world, and a tap on a doll is a tap on its thread', () => {
  const { w, dolls, s } = puppets('lett');
  same(dolls().length, 2, 'dolls');
  let on = 0,
    all = 0;
  for (const a of dolls())
    for (let i = 0; i < 40; i++) {
      const k = 16 / (16 - a.z),
        x = (a.x + Math.cos(i) * a.rx * 0.9 * (i / 40)) * k,
        y = 6 + (a.y + Math.sin(i) * a.ry * 0.9 * (i / 40) - 6) * k;
      all++;
      if (w.target(x, y)[4] === a.id) on++;
    }
  same(on, all, 'taps that take the thread');
  const a = dolls()[0]!,
    ev = shoot(w, a.x, a.y, a.z, 0.7);
  is(
    ev.some((e) => e.t === 'cut'),
    'the thread holds',
  );
  s.plot!.T = 0;
  run(w, 1.5);
  is(w.plate === 5, 'the bun is gone already');
});
it('three bosses take turns, each in its own place', () => {
  same([5, 10, 15, 20, 25, 30].map(bossOf), ['kong', 'snorre', 'lusken', 'kong', 'snorre', 'lusken'], 'who');
  same([5, 10, 15, 30].map(setOf), ['slott', 'slott', 'natt', 'natt'], 'where');
  for (const m of MODES)
    for (let n = 5; n <= 45; n += 5)
      same(write(n, new Dice(n), m).cues[0]!.kind, bossOf(n), `first on stage in act ${n}`);
});
/** Lusken when he has put the lamps out, with nothing in mind just yet, and the lamp turned away from him. */
function shadow(
  mode: Mode = 'vanlig',
  hp = 0,
): { w: World; s: Actor; light: (on: boolean, x?: number, y?: number) => void } {
  const { w } = stage([], mode);
  w.act.n = 15;
  (w as unknown as Inside).enter('lusken', 0);
  const s = w.actors[0]!,
    light = (on: boolean, x = s.x, y = s.y): void => {
      const k = 16 / (16 - s.z);
      w.aim = { on: true, x: on ? x * k : -s.x || 3, y: on ? 6 + (y - 6) * k : s.y > 4 ? 0.9 : 8 };
    };
  light(false);
  for (let t = 0; t < 8 && s.phase !== 'shade'; t += STEP) {
    w.update(STEP);
    w.drain();
  }
  if (hp) s.hp = hp;
  s.a = 99;
  light(false);
  run(w, 0.7);
  return { w, s, light };
}
/** Follows him with the lamp until something has happened, or the time is up. */
const follow = (q: ReturnType<typeof shadow>, end: () => boolean, secs = 4, on = true): Ev[] => {
  const out: Ev[] = [];
  for (let t = 0; t < secs && !end(); t += STEP) {
    q.light(on);
    q.w.update(STEP);
    out.push(...q.w.drain());
  }
  return out;
};
it('Lusken: comes on tiptoe with the lamps on, puts them out, and then food goes right through him', () => {
  const { w } = stage([]);
  (w as unknown as Inside).enter('lusken', 0);
  const s = w.actors[0]!;
  is(w.solid(s) && Math.abs(s.x) > 3.5 && !w.dark, 'he is not in the wings');
  let ev = run(w, 2.2);
  is(Math.abs(s.x) < 0.1 && w.solid(s) && !w.dark, `on his way: ${s.x.toFixed(1)}`);
  ev = run(w, 1.6);
  is(ev.some((e) => e.t === 'dark' && e.on) && ev.some((e) => e.t === 'shade') && w.dark, 'the lamps are on');
  is(s.phase === 'shade' && !w.solid(s), `he can be hit: ${s.phase}`);
  const q = shadow(),
    hp = q.s.hp;
  for (let y = 0.5; y < 8; y += 0.25)
    for (let x = -3; x <= 3; x += 0.25) is(q.w.target(x, y)[3] !== q.s.id, 'he can be aimed at');
  same(q.w.omen(), null, 'an omen');
  q.s.plot!.now = 'lurk';
  q.s.plot!.t = 0;
  q.s.plot!.T = 99;
  ev = shoot(q.w, q.s.x, q.s.y, q.s.z, 0.9);
  is(
    ev.some((e) => e.t === 'through' && e.id === q.s.id),
    'it does not go through him',
  );
  is(!ev.some((e) => e.t === 'hit') && ev.some((e) => e.t === 'miss') && q.s.hp === hp, 'he is hurt');
  // Hit on his way in he has no time to wave.
  const b = stage([]);
  (b.w as unknown as Inside).enter('lusken', 0);
  const c = b.w.actors[0]!;
  run(b.w, 1);
  smack(b.w, c);
  run(b.w, 0.1);
  is(c.phase === 'shade' && b.w.dark && c.hp === c.max - 1, 'he goes on as if nothing had happened');
});
it('Lusken: the lamp bursts his shadow, not at once, and only while it is on him; then he can be hit until he has got it back', () => {
  const q = shadow(),
    { w, s } = q;
  same([w.beam.r < 1.6, s.plot!.twins.length], [true, 0], "the lamp, and shadows that are nobody's");
  follow(q, () => s.plot!.burn > 0.4);
  is(s.phase === 'shade', 'gone already');
  const was = s.plot!.burn;
  follow(q, () => false, 0.3, false);
  is(s.plot!.burn < was, 'it does not cool off');
  const ev = follow(q, () => s.phase === 'bare', 3);
  is(
    ev.some((e) => e.t === 'bare') && ev.some((e) => e.t === 'score' && e.label === 'lit') && w.solid(s),
    `the lamp does nothing: ${s.plot!.burn.toFixed(2)}`,
  );
  is(w.pick(...seen(w, s)) === s, 'he cannot be aimed at');
  run(w, 0.4);
  const hp = s.hp,
    hit = shoot(w, s.x, s.y, s.z, 0.6);
  is(hit.some((e) => e.t === 'hit' && e.id === s.id) && s.hp === hp - 1, 'he is not hit');
  is(run(w, 2.2).some((e) => e.t === 'shade') && s.phase === 'shade' && !w.solid(s), 'he does not get it back');
  const y = shadow(),
    P = (): string => y.s.phase;
  follow(y, () => P() === 'bare');
  let n = 0;
  while (P() === 'bare' && n < 20) {
    smack(y.w, y.s);
    n++;
    run(y.w, 0.05);
  }
  is(n >= 3 && n <= 10 && y.s.hp > 0, `${n} hits in one go of ${y.s.max}`);
});
it('Lusken: he sneaks up on the buns, and drops what he has got when the light takes him', () => {
  const go = (): ReturnType<typeof shadow> & { had: number; ev: Ev[] } => {
    const q = shadow(),
      had = q.w.plate;
    q.s.a = 0;
    const ev = follow(q, () => q.s.bun, 5, false);
    is(ev.some((e) => e.t === 'prowl') && ev.some((e) => e.t === 'grab') && q.w.plate === had - 1, 'he takes none');
    return { ...q, had, ev };
  };
  const a = go(),
    lost = follow(a, () => !a.s.bun, 4, false);
  is(
    lost.some((e) => e.t === 'stolen' && e.id === a.s.id) && a.w.plate === a.had - 1,
    'nobody lights him, and he does not eat it',
  );
  const b = go(),
    ev = follow(b, () => b.s.phase === 'bare', 2);
  is(b.s.phase === 'bare' && ev.some((e) => e.t === 'saved') && !b.s.bun && b.w.plate === b.had, 'the bun is not back');
});
it("Lusken: when half of him is gone there are three shadows, and two of them are nobody's (never in Lett)", () => {
  for (const mode of MODES) {
    const q = shadow(mode, 1),
      { w, s } = q;
    s.hp = Math.floor(s.max / 2);
    follow(q, () => s.phase === 'bare');
    run(w, mode === 'lett' ? 4 : 2.2);
    is(s.phase === 'shade', 'he has not got it back');
    if (mode === 'lett') {
      same(s.plot!.twins.length, 0, 'others in Lett');
      continue;
    }
    same(s.plot!.twins.length, 2, 'others');
    s.a = 99;
    q.light(false);
    run(w, 1.5);
    const t = s.plot!.twins[0]!,
      had = w.plate,
      ev: Ev[] = [];
    for (let k = 0; k < 2 && t.gone <= 0; k += STEP) {
      q.light(true, t.x, t.y);
      w.update(STEP);
      ev.push(...w.drain());
    }
    is(
      ev.some((e) => e.t === 'fake') && t.gone > 0 && s.phase === 'shade' && w.plate === had,
      'the light does nothing to it',
    );
    q.light(false);
    run(w, 3.6);
    is(t.gone <= 0, 'it stays away');
  }
});
it('Lusken: showtime bares him for as long as it lasts, and when he is beaten the lamps come on again', () => {
  const q = shadow(),
    { w, s } = q,
    P = (): string => s.phase;
  w.show = 3;
  run(w, 0.1);
  is(P() === 'bare' && !w.dark, `showtime: ${P()}`);
  s.hp = 99;
  for (let i = 0; i < 8; i++) {
    smack(w, s);
    run(w, 0.2);
  }
  is(P() === 'bare', 'he hides in showtime');
  is(run(w, 4).some((e) => e.t === 'dark' && e.on) && w.dark && P() === 'shade', 'no dark after it');
  const b = shadow('vanlig', 1);
  follow(b, () => b.s.phase === 'bare');
  (b.w as unknown as Inside).enter('lodden', 1.5);
  b.w.act.cues.push({ kind: 'lodden', gap: 9, x: 0, n: 1, row: 0, peek: false });
  smack(b.w, b.s);
  const ev = run(b.w, 0.1);
  is(
    b.s.ko && b.w.actors.every((a) => a.ko) && !b.w.gloom && !b.w.dark && ev.some((e) => e.t === 'dark' && !e.on),
    'the lamps stay out, or the others stay on',
  );
  is(
    run(b.w, 6).some((e) => e.t === 'clear'),
    'the act goes on without him',
  );
  same(
    [b.w.tally.kings, b.w.things.filter((t) => t.kind === 'krone' || t.kind === 'lue').length],
    [1, 0],
    'bosses counted, and hats',
  );
  // And out of the way the dark does not come along to the next act.
  const c = shadow();
  c.w.idle();
  is(!c.w.dark, 'dark in front of the curtain');
  c.w.begin(16);
  run(c.w, 0.5);
  is(!c.w.gloom && c.w.beam.r === 1.7, 'the next act has his lamp');
});
it('Lett: the lamp finds Lusken by itself', () => {
  for (let s = 1; s <= 5; s++) {
    const q = shadow('lett');
    for (let i = 0; i < s * 3; i++) q.w.dice.f();
    q.w.aim.on = false;
    is(
      run(q.w, 6).some((e) => e.t === 'bare'),
      'it does not',
    );
    is(q.w.beam.r >= 2, 'it is no bigger');
  }
});
it('Lett: whoever is tapped gets hit, also on the move', () => {
  // The rest is taken by somebody, or something, that stands in the way.
  let hit = 0,
    all = 0;
  for (const n of [3, 6, 9, 12])
    for (let seed = 1; seed <= 3; seed++) {
      const w = new World(seed * 31 + n, 'lett'),
        d = new Dice(seed);
      w.begin(n);
      let wait = 1,
        o: { s: Shot; id: number } | null = null,
        stopped = false;
      for (let t = 0; t < 40 && w.state === 'play'; t += STEP) {
        w.plate = 5;
        wait -= STEP;
        const l = w.actors.filter((a) => !a.ko && !a.boss && w.solid(a) && a.y < 9);
        if (!o && wait <= 0 && w.reload <= 0 && w.show <= 0 && l.length) {
          const a = d.pick(l),
            [x, y] = seen(w, a),
            k = w.shots.length;
          w.aim = { on: false, x, y };
          if (w.release()) {
            o = { s: w.shots[k]!, id: a.id };
            stopped = false;
            wait = 0.8;
          }
        }
        w.update(STEP);
        for (const e of w.drain()) if (e.t === 'thing' && e.what === 'hit') stopped = true;
        if (o && !w.shots.includes(o.s)) {
          all++;
          if (stopped || o.s.hit.some((q) => q > 0)) hit++;
          o = null;
        }
      }
    }
  is(all > 150 && hit / all > 0.93, `${hit} of ${all}`);
  for (let seed = 1; seed <= 40; seed++) {
    const w = new World(seed, 'lett');
    w.begin(1 + (seed % 9));
    is(!w.offer().includes('nose'), 'nothing is offered that Lett has already');
  }
});
/** Somebody on a rope in the middle, alone, with nothing else to come. */
const alone = (kind: Creature, act = 7): [World, Actor] => {
  const w = new World(3);
  w.begin(act);
  w.act.cues = [];
  w.actors = [];
  const a = w.make(kind, 0, 1);
  a.pan = false;
  a.y = 5;
  a.rope = { ax: 0, len: TOP - a.y - w.grip(a), th: 0, om: 0, drive: 0, tick: 0 };
  w.actors.push(a);
  return [w, a];
};
/** Time passes with the sight held on somebody, or on nobody. The one on the rope comes no nearer. */
const wait = (w: World, a: Actor, secs: number, held: boolean): Ev[] => {
  const ev: Ev[] = [],
    len = a.rope!.len;
  for (let t = 0; t < secs; t += STEP) {
    if (a.rope) a.rope.len = len;
    a.nextGag = 9;
    w.aim.on = held;
    if (held) {
      const s = 16 / (16 - a.z);
      w.aim.x = w.eye.x + (a.x - w.eye.x) * s;
      w.aim.y = w.eye.y + (a.y - w.eye.y) * s;
    }
    w.update(STEP);
    ev.push(...w.drain());
  }
  return ev;
};
it('Slenga catches what is thrown, once in a while, and throws it back', () => {
  let caught = 0;
  for (let s = 0; s < 12; s++) {
    const [w, a] = alone('slenga');
    a.hp = a.max = 9;
    wait(w, a, 5.5, false);
    is(a.phase === 'hang' && a.a <= 0, `ready after a while: ${a.phase}, ${a.a.toFixed(1)}`);
    a.gag = null;
    a.nextGag = 9;
    const ev = [...shoot(w, a.x, a.y, a.z, 0.7), ...wait(w, a, 1.3, false)];
    if (ev.some((e) => e.t === 'caught') && ev.some((e) => e.t === 'throw')) caught++;
    is(a.a > 0, 'and then not for a while');
  }
  same(caught, 12, 'times caught and thrown back');
});
it('Abra does not wait for a sight that hangs on him too long', () => {
  let gone = 0,
    left = 0;
  for (let s = 0; s < 40; s++) {
    const w0 = alone('abra'),
      [w, a] = w0;
    w.dice.seed(s * 7 + 1);
    a.hp = a.max = 2;
    wait(w, a, 5.2, false);
    is(a.a <= 0, 'he is ready');
    if (wait(w, a, 0.9, true).some((e) => e.t === 'puff')) gone++;
    const [v, b] = alone('abra');
    v.dice.seed(s * 7 + 1);
    if (wait(v, b, 6, false).some((e) => e.t === 'puff')) left++;
  }
  is(gone >= 14 && gone <= 34, `gone in ${gone} of 40`);
  same(left, 0, 'and he stays while nobody aims');
});
done();
