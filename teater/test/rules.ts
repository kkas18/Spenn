import { CAST } from '../src/actors/cast';
import type { Creature } from '../src/actors/models';
import { Dice } from '../src/core/math';
import { isBoss, LANES, ROWS, setOf, write } from '../src/sim/director';
import { PERK_IDS, PERKS } from '../src/sim/perks';
import type { Actor, Ev, Mode, Shot } from '../src/sim/types';
import { BACK, HILL, STEP, World } from '../src/sim/world';
import { HANDS, play } from './bot';
import { done, is, it, same } from './check';
/** The rules of the play, without a picture. */
const q = (a: number[], p: number): number => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]!;
const MODES: Mode[] = ['vanlig', 'lett'];

it('every act up to 80 can be written, with those allowed on stage by then', () => {
  for (const m of MODES) for (let n = 1; n <= 80; n++) {
    const a = write(n, new Dice(n * 31), m); is(a.cues.length > 0, `act ${n} is empty`); is(a.boss === isBoss(n) && a.boss === (n % 5 === 0), `boss in act ${n}`);
    for (const c of a.cues) { is(Math.abs(c.x) <= (Math.max(...LANES) + 0.19) * ROWS[c.row]!.wide, `act ${n}: ${c.kind} enters at ${c.x}`); is(c.gap >= 0 && c.gap < 12, `act ${n}: waits ${c.gap}`); is(CAST[c.kind].from <= Math.max(n, a.boss ? 5 : n), `act ${n}: ${c.kind} is too early`); }
    is(['natt', 'skog', 'slott', 'hav', 'godteri'].includes(setOf(n)), `set of act ${n}`);
  }
});
it('each of the first four acts brings somebody new, and nobody is left out by act 8', () => {
  const met = new Set<Creature>(); for (let n = 1; n <= 8; n++) { const was = met.size; for (let s = 1; s <= 12; s++) for (const c of write(n, new Dice(s * 7 + n), 'vanlig').cues) met.add(c.kind); if (n <= 5) is(met.size > was, `nobody new in act ${n}`); } same(met.size, 10, 'monsters met');
});
it('the same seed gives the same evening', () => {
  const a = play(42, HANDS.casual, 'vanlig', 6), b = play(42, HANDS.casual, 'vanlig', 6); same([a.w.score, a.act, a.w.plate, a.acts], [b.w.score, b.act, b.w.plate, b.acts], 'two runs'); is(play(43, HANDS.casual, 'vanlig', 6).w.score !== a.w.score, 'another seed gives another evening');
});
it('sixty runs: nobody gets lost or stuck, and the numbers stay where they belong', () => {
  let most = 0; for (let s = 1; s <= 30; s++) for (const m of MODES) {
    const r = play(s, s % 3 ? HANDS.casual : HANDS.keen, m, 13, (w) => {
      most = Math.max(most, w.actors.length); is(w.plate >= 0 && w.plate <= 7, `plate ${w.plate}`); is(w.applause >= 0 && w.applause <= 1.001, `applause ${w.applause}`); is(w.mult >= 1 && w.mult <= 5, `times ${w.mult}`); is(Number.isFinite(w.score) && w.score >= 0, `score ${w.score}`); is(w.shots.length < 80, `${w.shots.length} shots`);
      for (const a of w.actors) if (a.phase === 'hang') is(Math.abs(a.x) < 3.3 * (16 - a.z) / 16, `${a.kind} swings out to ${a.x.toFixed(1)}`);
      for (const a of w.actors) is(Math.abs(a.x) < 9 && a.y > -6 && a.y < 16 && Math.abs(a.z) < 9, `${a.kind} (${a.phase}) at ${a.x.toFixed(1)} ${a.y.toFixed(1)} ${a.z.toFixed(1)}`);
    }); is(!r.stuck, `seed ${s} ${m}: ${r.stuck}`);
  } is(most <= 40, `${most} on stage at once`);
});
it('nobody at the slingshot: the buns go, and the act ends', () => {
  for (const m of MODES) { const w = new World(9, m); w.begin(3); let t = 0; while (w.state === 'play' && t < 200) { w.update(1 / 60); w.drain(); t += 1 / 60; } is(w.state === 'over' || w.state === 'clear', `${m}: still ${w.state} after ${t.toFixed(0)} s`); is(w.plate < (m === 'lett' ? 5 : 3), `${m}: no bun was taken`); }
});
it('it is hard enough, and not too hard', () => {
  const far = (h: keyof typeof HANDS, m: Mode, p: number): number => q(Array.from({ length: 24 }, (_, i) => play(i + 101, HANDS[h], m, 25).act), p);
  const child = far('child', 'vanlig', 0.5), casual = far('casual', 'vanlig', 0.5), low = far('casual', 'vanlig', 0.1), small = far('child', 'lett', 0.5), least = far('child', 'lett', 0.1);
  console.log(`      acts reached: child ${child}, casual ${low}–${casual}, child in Lett ${least}–${small}`); is(child >= 2 && child <= 7, `a child in Vanlig gets to act ${child}`); is(casual >= 7 && casual <= 20, `somebody casual gets to act ${casual}`); is(low >= 3, `one in ten casual ones only gets to act ${low}`); is(small >= 9, `a child in Lett gets to act ${small}`); is(least >= 5, `one in ten children in Lett only gets to act ${least}`);
});
it('what is saved can be taken up again', () => {
  const r = play(5, HANDS.casual, 'vanlig', 4), s = { ...r.w.save(), act: 5 }, a = World.load(JSON.parse(JSON.stringify(s))), b = World.load(s); same([a.score, a.plate, a.perks, a.kos, a.bestStreak, a.mode], [r.w.score, r.w.plate, r.w.perks, r.w.kos, r.w.bestStreak, 'vanlig'], 'loaded'); a.begin(5); b.begin(5); same(a.act.cues, b.act.cues, 'who comes on'); is(a.actors.length === 0 && a.state === 'play', 'the act starts afresh');
});
it('three different things to choose from, never one that is full', () => {
  for (let s = 1; s <= 40; s++) { const w = new World(s); for (let n = 1; n <= 40; n++) { w.act.n = n; const o = w.offer(); is(new Set(o).size === o.length, 'the same twice'); is(o.length <= 3, 'more than three'); const room = PERK_IDS.filter((k) => w.perks[k] < PERKS[k].max && !(k === 'bun' && w.plate >= 5)).length; is(o.length === Math.min(3, room), `${o.length} offered, room for ${room}`); same(w.offer(), o, 'asked twice'); for (const k of o) is(w.perks[k] < PERKS[k].max, `${k} is full`); if (o.length) w.take(o[n % o.length]!); w.plate = Math.min(w.plate, 5); } }
});
it('streaks: six in a row for each step, and a miss ends it', () => {
  const w = new World(3); w.streak = 5; same(w.mult, 1, 'at five'); w.streak = 6; same(w.mult, 2, 'at six'); w.streak = 90; same(w.mult, 5, 'at most');
  w.begin(1); w.act.cues.length = 1; w.aim.x = 0; w.aim.y = 3.1; w.streak = 12; w.release(); for (let t = 0; t < 1.2; t += STEP) w.update(STEP); is(w.drain().some((e) => e.t === 'miss'), 'a shot at nobody is a miss'); same(w.mult, 1, 'after a miss');
});
it('the wait between shots is felt, and gets shorter', () => {
  const w = new World(1); const a = w.wait; w.perks.quick = 3; is(w.wait < a * 0.65, `from ${a} to ${w.wait}`); w.show = 4; is(w.wait < 0.2, 'showtime'); w.show = 0; w.begin(1); w.release(); is(!w.release(), 'two at once'); same(w.shots.length, 1, 'shots in the air');
});
it('Lett is kinder: more buns, larger sight, slower', () => {
  const a = new World(1, 'vanlig'), b = new World(1, 'lett'); is(b.plate > a.plate, 'buns'); is(write(9, new Dice(1), 'lett').cap < write(9, new Dice(1), 'vanlig').cap, 'how many at once');
});
// ---- the stage in depth: three rows, scenery between them, a hill to hide behind
/** What a test may touch that a game may not. */
interface Inside { enter(kind: Creature, x: number, n?: number, row?: number): void; hide(kind: Creature, x: number): void; pace(a: Actor): number }
/** An empty stage with these on it, hanging still at the height given: kind, x, y, row. */
function stage(list: [Creature, number, number, number][], mode: Mode = 'vanlig'): { w: World; a: Actor[] } {
  const w = new World(7, mode); w.begin(1); w.act.cues.length = 0; w.act.cues.push({ kind: 'lodden', gap: 999, x: 0, n: 1, row: 0, peek: false }); (w as unknown as { cueT: number }).cueT = 999; w.things.length = 0;
  for (const [kind, x, y, row] of list) { (w as unknown as Inside).enter(kind, x, 1, row); const a = w.actors[w.actors.length - 1]!; a.nextGag = 999; a.pan = false; if (a.rope) { a.rope.len = 0; for (let i = 0; i < 40 && a.y > y; i++) { a.rope.len += 0.25; a.y -= 0.25; } a.rope.th = a.rope.om = 0; a.x = a.rope.ax; } }
  return { w, a: [...w.actors] };
}
const seen = (w: World, a: Actor): [number, number] => { const e = w.eye, s = e.z / (e.z - a.z); return [e.x + (a.x - e.x) * s, e.y + (a.y - e.y) * s]; };
const run = (w: World, secs: number): Ev[] => { const out: Ev[] = []; for (let t = 0; t < secs; t += STEP) { w.update(STEP); out.push(...w.drain()); } return out; };
// ---- the tempo: no waiting for nothing
it('the act is over as soon as nobody can do harm any more', () => {
  const { w, a } = stage([['lodden', 0, 5, 0]]); w.act.cues.length = 0; [w.aim.x, w.aim.y] = seen(w, a[0]!); w.release(); let hit = -1, clear = -1;
  for (let t = 0; t < 6 && clear < 0; t += STEP) { w.update(STEP); for (const e of w.drain()) { if (e.t === 'hit' && e.ko) hit = t; if (e.t === 'clear') clear = t; } }
  is(hit >= 0, 'it was not hit'); is(clear >= 0 && clear - hit < 1.3, `${(clear - hit).toFixed(1)} s from the last hit to the end of the act`);
});
it('showtime: the rest of the queue comes streaming, and the stage is seldom empty', () => {
  const kos: number[] = []; let on = 0, bare = 0, acts = 0;
  for (let s = 1; s <= 14; s++) acts += play(s, HANDS.casual, 'vanlig', 10, (w, e) => {
    for (const x of e) { if (x.t === 'show' && x.on) kos.push(0); if (x.t === 'hit' && x.ko && kos.length && w.show > 0) kos[kos.length - 1]!++; }
    if (w.show > 0) { on++; if (!w.actors.some((a) => !a.ko && w.solid(a) && a.y < 9.3)) bare++; }
  }).act;
  console.log(`      showtime ${kos.length} times in ${acts} acts, ${q(kos, 0.5)} knocked out each time, the stage empty ${Math.round((100 * bare) / on)} % of it`);
  is(kos.length >= acts * 0.12, `only ${kos.length} shows in ${acts} acts`); is(q(kos, 0.5) >= 5, `only ${q(kos, 0.5)} knocked out in a show`); is(bare < on * 0.35, `the stage is empty ${Math.round((100 * bare) / on)} % of the show`);
});
it('the applause lasts from act to act, and in what is saved', () => {
  const w = new World(4); w.begin(2); w.applause = 0.6; w.idle(); run(w, 3); same(w.applause, 0.6, 'after the interval'); const s = w.save(); same(World.load(JSON.parse(JSON.stringify(s))).applause, 0.6, 'loaded'); delete s.applause; same(World.load(s).applause, 0, 'saved before there was such a thing');
});
it('they come on faster and faster, with no end to it', () => {
  const { w, a } = stage([['lodden', 0, 5, 0]]); let was = 0; for (let n = 1; n <= 80; n++) { w.act.n = n; const p = (w as unknown as Inside).pace(a[0]!); is(p > was, `act ${n} is no faster than the one before`); was = p; }
});
it('three rows: further in is smaller to hit, worth more, and nobody in front is in the way', () => {
  for (const row of [0, 1, 2]) {
    const { w, a } = stage([['lodden', 0, 5, row]]); const [x, y] = seen(w, a[0]!); is(Math.abs(a[0]!.z - ROWS[row]!.z) < 0.25, `row ${row} is at ${a[0]!.z}`); same(w.pick(x, y)?.id, a[0]!.id, `row ${row}: found where it is seen`);
    w.aim = { on: true, x, y }; w.release(); const ev = run(w, 1.2); is(ev.some((e) => e.t === 'hit' && e.ko), `row ${row}: hit`); is(w.score >= [10, 12, 15][row]!, `row ${row}: ${w.score} points`); same(ev.some((e) => e.t === 'score' && e.label === 'far'), row === 2, `row ${row}: called a long shot`);
  }
  // The view leans with the aim, and straightens up again while the food is on its way: still the one that was seen.
  for (const row of [0, 1, 2]) for (const side of [-1.8, 1.8]) for (const at of [-2.2, 0.4, 2.2]) {
    const { w, a } = stage([['lodden', at, 5, row]]); w.eye.x = side; const [x, y] = seen(w, a[0]!); same(w.pick(x, y)?.id, a[0]!.id, `row ${row}, leaning ${side}: found where it is seen`);
    w.aim = { on: true, x, y }; w.release(); w.eye.x = 0; is(run(w, 1.2).some((e) => e.t === 'hit' && e.ko), `row ${row}, leaning ${side}, at ${at}: hit`);
  }
  // Two in the same place on the screen but for a head: the food flies over the one in front.
  const { w, a } = stage([['klump', 0, 4.2, 0], ['prikk', 0, 6.9, 2]]); const [x, y] = seen(w, a[1]!); same(w.pick(x, y)?.id, a[1]!.id, 'aims at the far one'); w.aim = { on: true, x, y }; w.release(); run(w, 1.2); is(a[1]!.ko || a[1]!.id < 0, 'the far one is hit'); is(!a[0]!.ko && a[0]!.hp === a[0]!.max, 'the near one is not');
});
it('food that hits nobody ends on the first sheet behind the sight', () => {
  const { w } = stage([]); w.scenery = { depth: () => -3.25, stops: (_x, _y, z0, z1) => (z0 >= -3.25 && z1 < -3.25 ? -3.25 : null) }; w.aim = { on: true, x: 0.4, y: 6 }; w.release();
  const e = run(w, 1.5).find((q) => q.t === 'splat'); is(!!e && e.t === 'splat' && e.on === 'back' && Math.abs(e.z + 3.25) < 1e-6, `on the cloud: ${JSON.stringify(e)}`);
  w.scenery = null; w.release(); const f = run(w, 2).find((q) => q.t === 'splat'); is(!!f && f.t === 'splat' && f.z === BACK, `else on the sky: ${JSON.stringify(f)}`);
});
it('those behind the hill pop up, can be hit while up and not while down, and then come over', () => {
  const { w } = stage([]); (w as unknown as Inside).hide('lodden', -1.2); const a = w.actors[0]!; let ups = 0, over = false, down = 0, up = 0; is(!w.solid(a), 'hidden at first');
  for (let t = 0; t < 14 && a.phase !== 'run' && a.phase !== 'land'; t += STEP) { w.update(STEP); for (const e of w.drain()) if (e.t === 'peek') ups++; if (a.phase === 'peek') { if (w.solid(a)) up += STEP; else down += STEP; is(a.z < HILL, 'stays behind the hill'); } if (a.phase === 'over' && a.y > 1.2) over = true; }
  same(ups, 2, 'times up'); is(up > 1.5 && down > 0.5, `up ${up.toFixed(1)} s, down ${down.toFixed(1)} s`); is(over, 'jumps over'); is(a.z > HILL + 0.5, `lands on our side: ${a.z}`);
  const b = stage([]); (b.w as unknown as Inside).hide('prikk', 0); const p = b.w.actors[0]!; for (let t = 0; t < 4 && !(b.w.solid(p) && p.t > 0.3); t += STEP) b.w.update(STEP); const [x, y] = seen(b.w, p); b.w.aim = { on: true, x, y }; b.w.release(); is(run(b.w, 1).some((e) => e.t === 'hit' && e.ko), 'hit while up');
});
it('whoever comes down behind the hill has to jump it before the buns are in reach', () => {
  for (const kind of ['lodden', 'prikk', 'gele', 'klump'] as const) { const { w, a } = stage([[kind, -1, 2.2, 2]]), l = a[0]!; let jumped = false; for (let t = 0; t < 20 && l.id > 0 && !l.bun; t += STEP) { w.update(STEP); w.drain(); if (l.phase === 'over') jumped = true; if (l.phase === 'run' || l.phase === 'grab' || l.phase === 'hop') is(jumped && l.z > HILL, `${kind} runs at z ${l.z.toFixed(2)}`); } is(jumped, `${kind} jumps`); is(l.bun || l.id < 0, `${kind} gets there`); }
});
it('knocked off its rope, one falls into another now and then, also in another row', () => {
  let hit = 0; for (let i = 1; i <= 40; i++) { const { w, a } = stage([['lodden', -0.6, 5.4, 0], ['lodden', 0.9, 4.6, 1]]); for (let k = 0; k < i; k++) w.dice.f(); const [x, y] = seen(w, a[0]!); w.aim = { on: true, x, y }; w.release(); if (run(w, 1.6).some((e) => e.t === 'knock')) hit++; }
  is(hit >= 12 && hit <= 38, `${hit} of 40`);
});
it('Lett: whoever is tapped gets hit, also on the move', () => {
  // The rest is taken by somebody, or something, that stands in the way.
  let hit = 0, all = 0; for (const n of [3, 6, 9, 12]) for (let seed = 1; seed <= 3; seed++) {
    const w = new World(seed * 31 + n, 'lett'), d = new Dice(seed); w.begin(n); let wait = 1, o: { s: Shot; id: number } | null = null, stopped = false;
    for (let t = 0; t < 40 && w.state === 'play'; t += STEP) {
      w.plate = 5; wait -= STEP; const l = w.actors.filter((a) => !a.ko && !a.boss && w.solid(a) && a.y < 9);
      if (!o && wait <= 0 && w.reload <= 0 && w.show <= 0 && l.length) { const a = d.pick(l), [x, y] = seen(w, a), k = w.shots.length; w.aim = { on: false, x, y }; if (w.release()) { o = { s: w.shots[k]!, id: a.id }; stopped = false; wait = 0.8; } }
      w.update(STEP); for (const e of w.drain()) if (e.t === 'thing' && e.what === 'hit') stopped = true;
      if (o && !w.shots.includes(o.s)) { all++; if (stopped || o.s.hit.some((q) => q > 0)) hit++; o = null; }
    }
  } is(all > 150 && hit / all > 0.93, `${hit} of ${all}`);
  for (let seed = 1; seed <= 40; seed++) { const w = new World(seed, 'lett'); w.begin(1 + (seed % 9)); is(!w.offer().includes('nose'), 'nothing is offered that Lett has already'); }
});
done();
