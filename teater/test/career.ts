import { Dice } from '../src/core/math';
import {
  cloths,
  CLOTHS,
  Done,
  earned,
  FEATS,
  FeatId,
  Life,
  mark,
  missions,
  newQuests,
  QUEST_IDS,
  reach,
} from '../src/sim/goals';
import type { DishId, Mode } from '../src/sim/types';
import { World } from '../src/sim/world';
import { HANDS, play } from './bot';
/** Not a test: how fast the missions, the curtains and the medals come to
 *  somebody who plays one run after the other.
 *  `career.ts [vanlig|lett] [child|casual|keen] [runs] [seed]` */
const [, , mode = 'vanlig', who = 'casual', count = '40', first = '1'] = process.argv,
  N = Number(count),
  hand = HANDS[who as keyof typeof HANDS],
  t0 = Date.now(),
  roll = new Dice(Number(first) * 97 + 3);
const q = newQuests(),
  won: Partial<Record<FeatId, number>> = {},
  life: Life = { off: {}, wise: {}, days: 0, tour: [], dishes: 0 },
  book = new Set<DishId>(),
  tasted: number[] = [],
  tries: Record<string, number> = {},
  done: Record<string, number> = {},
  at: number[] = [],
  per: number[] = [];
let secs = 0,
  stale = 0;
for (let i = 1; i <= N; i++) {
  const w = new World(Number(first) * 1000 + i, mode as Mode);
  w.no = i;
  const here: Done[] = [];
  for (const s of q.slots) tries[s.id] = (tries[s.id] ?? 0) + 1;
  const look = (end: boolean): void => {
    here.push(...reach(q, w, () => roll.f()));
    for (const [m, n] of w.felled) life.off[m] = (life.off[m] ?? 0) + n;
    for (const [k, n] of w.wise) life.wise[k] = (life.wise[k] ?? 0) + n;
    w.wise.clear();
    w.felled.clear();
    for (const k of w.dishes) book.add(k);
    w.book = [...book];
    life.dishes = book.size;
    for (const f of earned(won, w, life, end)) won[f] = i;
  };
  const r = play(w.seed, hand, mode as Mode, 25, (_, e) => look(e.some((x) => x.t === 'clear' || x.t === 'over')), w);
  secs += r.acts.reduce((s, a) => s + a.secs, 0);
  const was = q.slots.map((s) => s.id);
  mark(q, w, true, () => roll.f());
  stale += q.slots.filter((s, k) => s.id !== was[k]).length;
  for (const d of here) done[d.id] = (done[d.id] ?? 0) + 1;
  per.push(here.length);
  tasted.push(book.size);
  while (at.length < cloths(missions([q]))) at.push(i);
}
console.log(
  `${mode} ${who}: ${missions([q])} missions in ${N} runs (${(secs / 60).toFixed(0)} min of play, ${((Date.now() - t0) / 1000).toFixed(0)} s here), ${stale} given up`,
);
console.log(
  `  per run: ${[0, 10, 20, 30]
    .filter((k) => k < N)
    .map(
      (k) =>
        `${k + 1}–${Math.min(N, k + 10)}: ${(per.slice(k, k + 10).reduce((s, x) => s + x, 0) / Math.min(10, N - k)).toFixed(1)}`,
    )
    .join('  ')}`,
);
console.log(`  curtains after run: ${CLOTHS.map((c, i) => `${c}→${at[i] ?? '–'}`).join('  ')}`);
console.log(`  done/tried: ${QUEST_IDS.map((k) => `${k} ${done[k] ?? 0}/${tries[k] ?? 0}`).join('  ')}`);
console.log(`  dishes after run: ${[1, 2, 5, 10, 15, 20, 30, 40].flatMap((n) => tasted[n - 1] ?? []).join(' ')}`);
console.log(`  medals in run: ${FEATS.map((f) => `${f} ${won[f] ?? '–'}`).join('  ')}`);
