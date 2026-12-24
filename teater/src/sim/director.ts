import { Dice } from '../core/math';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import { bossOf, isBoss } from './bosses';
import type { Mode, Twist } from './types';
export { bossOf, isBoss };

/** Who comes on, when and where: `gap` is the wait after the one before, `row`
 *  how far in (0 in front), `peek` that it does not come down on a rope but
 *  pops up from behind the hill. */
export interface Cue {
  kind: Creature;
  gap: number;
  x: number;
  n: number;
  row: number;
  peek: boolean;
}
export interface Act {
  n: number;
  cues: Cue[];
  cap: number;
  boss: boolean;
  pinata: boolean;
  /** What is wrong with it, and whether the player asked for that. */ twist: readonly Twist[];
  dared: boolean;
}

export const LANES = [-2.15, -1.1, 0, 1.1, 2.15];
/** The rows: how far in, and how much wider apart they hang there (so the lanes look the same from the seats). */
export const ROWS = [
  { z: 0.3, wide: 0.98 },
  { z: -1.9, wide: 1.09 },
  { z: -4.6, wide: 1.26 },
] as const;
/** Those who like to hide behind the scenery. */
export const PEEKERS: readonly Creature[] = ['lodden', 'klump', 'prikk', 'gele'];
/** The set changes every other act; the king always has his castle, and Lusken comes at night. */
export const setOf = (n: number): 'natt' | 'skog' | 'slott' | 'hav' | 'godteri' => {
  if (isBoss(n)) return bossOf(n) === 'lusken' ? 'natt' : 'slott';
  const k = Math.floor(((n - 1) % 20) / 5) * 2 + ((n - 1) % 5 >= 2 ? 1 : 0);
  return (['natt', 'skog', 'hav', 'godteri'] as const)[k % 4]!;
};

/** From act six on something goes wrong twice between two bosses: the lamps go out once, and once there is a storm. Never in Lett. */
export function twistOf(n: number, seed: number, mode: Mode): Twist | null {
  if (mode === 'lett' || n < 6 || isBoss(n)) return null;
  const d = new Dice(seed * 613 + Math.floor(n / 5) * 9973),
    dark = d.chance(0.5),
    k = n % 5,
    one = 1 + d.i(2),
    two = 3 + d.i(2);
  return k === one ? (dark ? 'dark' : 'storm') : k === two ? (dark ? 'storm' : 'dark') : null;
}
/** What it costs to dare: so many more of them, so many more at a time. The prize: double points, and one bun more for those who lose none.
 *  (An extra sign was too much: measured, those who always dared then got further than those who never did.) */
export const DARE = { more: 0.5, cap: 2 };
/** Can one dare to have it harder in this act? Not before one knows the play, not when a boss comes, and never in Lett. */
export const canDare = (n: number, mode: Mode): boolean => mode === 'vanlig' && n >= 4 && !isBoss(n);
/** What is wrong with an act: what the evening brings, and one thing more for those who dare. */
export function twists(n: number, seed: number, mode: Mode, dared = false): Twist[] {
  const own = twistOf(n, seed, mode);
  if (!dared || !canDare(n, mode)) return own ? [own] : [];
  return own ? ['dark', 'storm'] : [new Dice(seed * 401 + n * 7919).chance(0.5) ? 'dark' : 'storm'];
}

/** The first acts are written by hand: each brings somebody new. Who, the
 *  wait, the lane, the row (3: from behind the hill) and how many. */
const FIRST: Record<number, [Creature, number, number, number, number?][]> = {
  1: [
    ['lodden', 0, 2, 0],
    ['lodden', 2.6, 3, 1],
    ['lodden', 2.2, 1, 3],
    ['lodden', 2.0, 4, 0],
    ['lodden', 0.5, 0, 2],
    ['lodden', 2.4, 2, 1],
  ],
  2: [
    ['lodden', 0, 1, 2],
    ['prikk', 1.8, 3, 0, 3],
    ['lodden', 2.6, 2, 3],
    ['klump', 2.2, 2, 1],
    ['lodden', 2.8, 4, 2],
    ['prikk', 1.4, 1, 1, 3],
    ['lodden', 1.4, 3, 0],
    ['prikk', 1.0, 0, 3],
  ],
  3: [
    ['flaks', 0, 1, 1],
    ['lodden', 2.2, 3, 0],
    ['gele', 2.4, 2, 1],
    ['prikk', 2.2, 0, 2, 3],
    ['dusk', 2.0, 4, 1],
    ['lodden', 1.4, 1, 3],
    ['flaks', 1.6, 3, 2],
    ['klump', 2.0, 2, 0],
    ['lodden', 0.9, 0, 2],
    ['prikk', 0.6, 3, 3],
  ],
  4: [
    ['dusk', 0, 1, 1],
    ['slenga', 2.0, 3, 0],
    ['lodden', 2.2, 0, 3],
    ['blekk', 2.4, 2, 1],
    ['prikk', 1.8, 4, 0, 3],
    ['gele', 1.8, 1, 2],
    ['lodden', 1.3, 3, 1],
    ['flaks', 1.1, 0, 2],
    ['klump', 1.8, 2, 0],
    ['lodden', 0.7, 4, 2],
    ['prikk', 0.6, 1, 3],
  ],
};
/** How dear each one is when an act is put together. */
const COST: Partial<Record<Creature, number>> = {
  lodden: 1,
  prikk: 1.5,
  flaks: 1.4,
  dusk: 1.4,
  gele: 1.6,
  klump: 2,
  blekk: 2.4,
  slenga: 2.4,
  abra: 2.6,
};

export function write(n: number, d: Dice, mode: Mode, twist: readonly Twist[] = [], dared = false): Act {
  const easy = mode === 'lett',
    cap = Math.min(easy ? 5 : 11, (easy ? 2 : 4) + Math.floor(n / 2));
  const cue = (kind: Creature, gap: number, lane: number, row: number, k = 1): Cue => {
    const peek = row > 2,
      r = Math.min(row, 2);
    return {
      kind,
      gap: gap * (easy ? 1.35 : 1),
      x: (LANES[lane]! + d.f(-0.18, 0.18)) * ROWS[r]!.wide * (peek ? 0.8 : 1),
      n: peek ? 1 : k,
      row: r,
      peek,
    };
  };
  /** Somewhat more often near than far, and never the same row three times running. */
  let rows: number[] = [];
  const row = (kind: Creature): number => {
    if (PEEKERS.includes(kind) && kind !== 'klump' && d.chance(0.2)) return 3;
    let r = d.pick([0, 0, 0, 1, 1, 1, 2, 2]);
    if (rows.length > 1 && rows.every((q) => q === r)) r = (r + 1 + d.i(2)) % 3;
    rows = [...rows.slice(-1), r];
    return r;
  };
  const pool = (Object.keys(COST) as Creature[]).filter((k) => CAST[k].from <= n);
  /** Those who dare get more of them, in between the others. */
  const act = (cues: Cue[], boss: boolean, pinata: boolean): Act => {
    if (dared)
      for (let i = Math.ceil(cues.length * DARE.more); i > 0; i--) {
        const at = 1 + d.i(cues.length - 1),
          k = d.pick(pool);
        cues.splice(at, 0, cue(k, cues[at]!.gap * 0.5, d.i(5), row(k)));
      }
    return { n, cap: cap + (dared ? DARE.cap : 0), boss, pinata, cues, twist, dared };
  };
  if (FIRST[n])
    return act(
      FIRST[n]!.map(([k, g, l, r, m]) => cue(k, g * 1.2, l, r, m)),
      false,
      n >= 2,
    );
  const cues: Cue[] = [],
    boss = isBoss(n);
  if (boss) {
    cues.push({ kind: bossOf(n), gap: 0.6, x: 0, n: 1, row: 0, peek: false });
    const k = Math.floor(n / 5);
    // (In Lusken's dark they come fewer at a time: there it is he one has to look out for.)
    const alone = bossOf(n) === 'lusken';
    for (let i = 0; i < (easy ? 2 + k * 2 : 5 + k * 3); i++)
      cues.push(
        cue(
          d.pick(n > 5 ? (['lodden', 'prikk', 'flaks', 'dusk'] as const) : (['lodden', 'prikk', 'flaks'] as const)),
          easy ? 7.5 : (i ? Math.max(2.2, 4.8 - n * 0.11) : 6) * (alone ? 1.6 : 1),
          d.pick([0, 4]),
          i % 2,
          alone ? 1 + (n > 20 ? i % 2 : 0) : i % 2 ? 1 : 3,
        ),
      );
    return { ...act(cues, true, false), ...(easy ? {} : { cap: Math.min(cap, 4 + Math.floor(n / 10)) }) };
  }
  let left = 11 + n * 2.6 + Math.max(0, n - 6) * 1.2;
  const gap = Math.max(0.34, 1.9 - n * 0.135);
  let was: Creature | null = null,
    lane = 2,
    inkers = 0;
  while (left > 0) {
    // Lodden is always about; the others in turn, never the same twice.
    let k: Creature = d.chance(0.26) ? 'lodden' : d.pick(pool);
    if (k === was && k !== 'lodden') k = d.pick(pool);
    if (k === 'blekk' && ++inkers > 2) k = 'lodden';
    was = k;
    let l = d.i(5);
    if (l === lane) l = (l + 2) % 5;
    lane = l;
    left -= COST[k]!;
    cues.push(cue(k, cues.length ? gap * d.f(0.55, 1.4) : 0, l, row(k), k === 'prikk' ? 3 : 1));
  }
  return act(cues, false, d.chance(0.6));
}
