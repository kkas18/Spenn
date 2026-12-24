import type { Creature } from '../actors/models';
import type { Actor, Move, Plot } from './types';
import type { World } from './world';

/** What the bosses have in common: who they are, and that each goes through
 *  its number one part at a time. The numbers are in kong.ts, snorre.ts and lusken.ts. */
export const BOSSES = ['kong', 'snorre', 'lusken'] as const;
export type Boss = (typeof BOSSES)[number];
export const isBoss = (n: number): boolean => n % 5 === 0;
/** Who it is this time: one after the other, and round again. */
export const bossOf = (n: number): Boss => BOSSES[(n / 5 - 1) % BOSSES.length]!;
export const boss = (k: Creature): k is Boss => (BOSSES as readonly Creature[]).includes(k);
/** How many times all of them have been round before. */
export const laps = (w: World): number => Math.max(0, Math.floor((w.act.n / 5 - 1) / BOSSES.length));

export const plot = (now: Move, T = 0): Plot => ({
  now,
  t: 0,
  T,
  need: 0,
  n: 0,
  x: 0,
  y: 0,
  z: 0,
  over: false,
  burn: 0,
  twins: [],
});
/** On to the next part. */
export function go(a: Actor, now: Move, T: number, need = 0): Plot {
  const p = a.plot!;
  p.now = now;
  p.t = 0;
  p.T = T;
  p.need = need;
  p.over = false;
  return p;
}
