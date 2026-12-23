import type { Dice } from '../core/math';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import type { Mode } from './types';

/** Who comes on, when and where. `gap` is the wait after the one before. */
export interface Cue { kind: Creature; gap: number; x: number; n: number }
export interface Act { n: number; cues: Cue[]; cap: number; boss: boolean; pinata: boolean }

export const LANES = [-2.15, -1.1, 0, 1.1, 2.15];
export const isBoss = (n: number): boolean => n % 5 === 0;
/** The set changes every other act; the king always has his castle. */
export const setOf = (n: number): 'natt' | 'skog' | 'slott' | 'hav' | 'godteri' => { if (isBoss(n)) return 'slott'; const k = Math.floor(((n - 1) % 20) / 5) * 2 + ((n - 1) % 5 >= 2 ? 1 : 0); return (['natt', 'skog', 'hav', 'godteri'] as const)[k % 4]!; };

/** The first acts are written by hand: each brings somebody new. */
const FIRST: Record<number, [Creature, number, number, number?][]> = {
  1: [['lodden', 0, 2], ['lodden', 2.6, 3], ['lodden', 2.2, 1], ['lodden', 1.8, 4], ['lodden', 0.4, 0], ['lodden', 2.6, 2]],
  2: [['lodden', 0, 1], ['prikk', 2.0, 3, 3], ['lodden', 3.0, 0], ['klump', 2.4, 2], ['lodden', 3.2, 4], ['prikk', 1.6, 1, 3], ['lodden', 1.4, 3]],
  3: [['flaks', 0, 1], ['lodden', 2.4, 3], ['gele', 2.6, 2], ['prikk', 2.6, 0, 3], ['dusk', 2.2, 4], ['lodden', 1.6, 1], ['flaks', 1.6, 3], ['klump', 2.2, 2], ['lodden', 1.0, 0]],
  4: [['dusk', 0, 1], ['slenga', 2.2, 3], ['lodden', 2.6, 0], ['blekk', 2.8, 2], ['prikk', 2.0, 4, 3], ['gele', 2.0, 1], ['lodden', 1.4, 3], ['flaks', 1.2, 0], ['klump', 2.0, 2], ['lodden', 0.8, 4]],
};
/** How dear each one is when an act is put together. */
const COST: Partial<Record<Creature, number>> = { lodden: 1, prikk: 1.5, flaks: 1.4, dusk: 1.4, gele: 1.6, klump: 2, blekk: 2.4, slenga: 2.4, abra: 2.6 };

export function write(n: number, d: Dice, mode: Mode): Act {
  const easy = mode === 'lett', cap = Math.min(easy ? 5 : 11, (easy ? 2 : 4) + Math.floor(n / 2));
  const cue = (kind: Creature, gap: number, lane: number, k = 1): Cue => ({ kind, gap: gap * (easy ? 1.35 : 1), x: LANES[lane]! + d.f(-0.18, 0.18), n: k });
  if (FIRST[n]) return { n, cap, boss: false, pinata: n >= 2, cues: FIRST[n]!.map(([k, g, l, m]) => cue(k, g, l, m)) };
  const cues: Cue[] = [], boss = isBoss(n);
  if (boss) {
    cues.push({ kind: 'kong', gap: 0.6, x: 0, n: 1 });
    for (let i = 0; i < 2 + Math.floor(n / 5) * 2; i++) cues.push(cue(d.pick(n > 5 ? ['lodden', 'prikk', 'flaks', 'dusk'] as const : ['lodden', 'prikk', 'flaks'] as const), 7.5, d.pick([0, 4]), i % 2 ? 1 : 3));
    return { n, cap, boss, pinata: false, cues };
  }
  let left = 9 + n * 2.1 + Math.max(0, n - 6) * 1.2; const pool = (Object.keys(COST) as Creature[]).filter((k) => CAST[k].from <= n), gap = Math.max(0.34, 1.9 - n * 0.135); let was: Creature | null = null, lane = 2, inkers = 0;
  while (left > 0) {
    // Lodden is always about; the others in turn, never the same twice.
    let k: Creature = d.chance(0.26) ? 'lodden' : d.pick(pool); if (k === was && k !== 'lodden') k = d.pick(pool); if (k === 'blekk' && ++inkers > 2) k = 'lodden';
    was = k; let l = d.i(5); if (l === lane) l = (l + 2) % 5; lane = l; left -= COST[k]!;
    cues.push(cue(k, cues.length ? gap * d.f(0.55, 1.4) : 0, l, k === 'prikk' ? 3 : 1));
  }
  return { n, cap, boss, pinata: d.chance(0.6), cues };
}
