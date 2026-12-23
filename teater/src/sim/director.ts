import type { Dice } from '../core/math';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import type { Mode } from './types';

/** Who comes on, when and where: `gap` is the wait after the one before, `row`
 *  how far in (0 in front), `peek` that it does not come down on a rope but
 *  pops up from behind the hill. */
export interface Cue { kind: Creature; gap: number; x: number; n: number; row: number; peek: boolean }
export interface Act { n: number; cues: Cue[]; cap: number; boss: boolean; pinata: boolean }

export const LANES = [-2.15, -1.1, 0, 1.1, 2.15];
/** The rows: how far in, and how much wider apart they hang there (so the lanes look the same from the seats). */
export const ROWS = [{ z: 0.3, wide: 0.98 }, { z: -1.9, wide: 1.09 }, { z: -4.6, wide: 1.26 }] as const;
/** Those who like to hide behind the scenery. */
export const PEEKERS: readonly Creature[] = ['lodden', 'klump', 'prikk', 'gele'];
export const isBoss = (n: number): boolean => n % 5 === 0;
/** The set changes every other act; the king always has his castle. */
export const setOf = (n: number): 'natt' | 'skog' | 'slott' | 'hav' | 'godteri' => { if (isBoss(n)) return 'slott'; const k = Math.floor(((n - 1) % 20) / 5) * 2 + ((n - 1) % 5 >= 2 ? 1 : 0); return (['natt', 'skog', 'hav', 'godteri'] as const)[k % 4]!; };

/** The first acts are written by hand: each brings somebody new. Who, the
 *  wait, the lane, the row (3: from behind the hill) and how many. */
const FIRST: Record<number, [Creature, number, number, number, number?][]> = {
  1: [['lodden', 0, 2, 0], ['lodden', 2.6, 3, 1], ['lodden', 2.2, 1, 3], ['lodden', 2.0, 4, 0], ['lodden', 0.5, 0, 2], ['lodden', 2.4, 2, 1]],
  2: [['lodden', 0, 1, 2], ['prikk', 1.8, 3, 0, 3], ['lodden', 2.6, 2, 3], ['klump', 2.2, 2, 1], ['lodden', 2.8, 4, 2], ['prikk', 1.4, 1, 1, 3], ['lodden', 1.4, 3, 0], ['prikk', 1.0, 0, 3]],
  3: [['flaks', 0, 1, 1], ['lodden', 2.2, 3, 0], ['gele', 2.4, 2, 1], ['prikk', 2.2, 0, 2, 3], ['dusk', 2.0, 4, 1], ['lodden', 1.4, 1, 3], ['flaks', 1.6, 3, 2], ['klump', 2.0, 2, 0], ['lodden', 0.9, 0, 2], ['prikk', 0.6, 3, 3]],
  4: [['dusk', 0, 1, 1], ['slenga', 2.0, 3, 0], ['lodden', 2.2, 0, 3], ['blekk', 2.4, 2, 1], ['prikk', 1.8, 4, 0, 3], ['gele', 1.8, 1, 2], ['lodden', 1.3, 3, 1], ['flaks', 1.1, 0, 2], ['klump', 1.8, 2, 0], ['lodden', 0.7, 4, 2], ['prikk', 0.6, 1, 3]],
};
/** How dear each one is when an act is put together. */
const COST: Partial<Record<Creature, number>> = { lodden: 1, prikk: 1.5, flaks: 1.4, dusk: 1.4, gele: 1.6, klump: 2, blekk: 2.4, slenga: 2.4, abra: 2.6 };

export function write(n: number, d: Dice, mode: Mode): Act {
  const easy = mode === 'lett', cap = Math.min(easy ? 5 : 11, (easy ? 2 : 4) + Math.floor(n / 2));
  const cue = (kind: Creature, gap: number, lane: number, row: number, k = 1): Cue => { const peek = row > 2, r = Math.min(row, 2); return { kind, gap: gap * (easy ? 1.35 : 1), x: (LANES[lane]! + d.f(-0.18, 0.18)) * ROWS[r]!.wide * (peek ? 0.8 : 1), n: peek ? 1 : k, row: r, peek }; };
  /** Somewhat more often near than far, and never the same row three times running. */
  let rows: number[] = []; const row = (kind: Creature): number => { if (PEEKERS.includes(kind) && kind !== 'klump' && d.chance(0.20)) return 3; let r = d.pick([0, 0, 0, 1, 1, 1, 2, 2]); if (rows.length > 1 && rows.every((q) => q === r)) r = (r + 1 + d.i(2)) % 3; rows = [...rows.slice(-1), r]; return r; };
  if (FIRST[n]) return { n, cap, boss: false, pinata: n >= 2, cues: FIRST[n]!.map(([k, g, l, r, m]) => cue(k, g * 1.2, l, r, m)) };
  const cues: Cue[] = [], boss = isBoss(n);
  if (boss) {
    cues.push({ kind: 'kong', gap: 0.6, x: 0, n: 1, row: 0, peek: false });
    for (let i = 0; i < 2 + Math.floor(n / 5) * 2; i++) cues.push(cue(d.pick(n > 5 ? ['lodden', 'prikk', 'flaks', 'dusk'] as const : ['lodden', 'prikk', 'flaks'] as const), 7.5, d.pick([0, 4]), i % 2, i % 2 ? 1 : 3));
    return { n, cap, boss, pinata: false, cues };
  }
  let left = 11 + n * 2.6 + Math.max(0, n - 6) * 1.2; const pool = (Object.keys(COST) as Creature[]).filter((k) => CAST[k].from <= n), gap = Math.max(0.34, 1.9 - n * 0.135); let was: Creature | null = null, lane = 2, inkers = 0;
  while (left > 0) {
    // Lodden is always about; the others in turn, never the same twice.
    let k: Creature = d.chance(0.26) ? 'lodden' : d.pick(pool); if (k === was && k !== 'lodden') k = d.pick(pool); if (k === 'blekk' && ++inkers > 2) k = 'lodden';
    was = k; let l = d.i(5); if (l === lane) l = (l + 2) % 5; lane = l; left -= COST[k]!;
    cues.push(cue(k, cues.length ? gap * d.f(0.55, 1.4) : 0, l, row(k), k === 'prikk' ? 3 : 1));
  }
  return { n, cap, boss, pinata: d.chance(0.6), cues };
}
