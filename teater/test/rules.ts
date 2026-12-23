import { CAST } from '../src/actors/cast';
import type { Creature } from '../src/actors/models';
import { Dice } from '../src/core/math';
import { isBoss, LANES, ROWS, setOf, write } from '../src/sim/director';
import { PERK_IDS, PERKS } from '../src/sim/perks';
import type { Mode } from '../src/sim/types';
import { STEP, World } from '../src/sim/world';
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
done();
