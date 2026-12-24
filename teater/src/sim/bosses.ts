import { kong, lower, struckKong, sweep } from './kong';
import { lusken, struckLusken } from './lusken';
import { Boss, boss, bossOf, BOSSES, isBoss, plot } from './plot';
import { doll, hangs, perch, snorre, struckSnorre } from './snorre';
import type { Actor, Mode } from './types';
import type { World } from './world';
export { boss, bossOf, BOSSES, doll, hangs, isBoss, lower, perch, sweep };
export type { Boss };

/** The one who comes every fifth act. Each has a number of its own, and each
 *  has to be beaten in its own way. In Lett the king is the one he always was. */

/** What they take before they are beaten, and how much more for every boss there has been. */
const TOUGH: Record<Boss, Record<Mode, readonly [number, number]>> = {
  kong: { vanlig: [26, 10], lett: [9, 5], vrien: [32, 12] },
  snorre: { vanlig: [15, 3], lett: [7, 3], vrien: [18, 4] },
  lusken: { vanlig: [2, 6], lett: [7, 2], vrien: [4, 7] },
};
export const strength = (k: Boss, n: number, mode: Mode): number => {
  const [first, more] = TOUGH[k][mode];
  return first + more * Math.max(0, n / 5 - 1);
};
/** Points for each hit. */
export const WORTH: Record<Mode, number> = { vanlig: 28, lett: 40, vrien: 28 };
/** How much more a hit counts, when it is a good one. */
export const prize = (a: Actor, mouth: boolean): number =>
  !a.boss || !mouth ? 1 : a.kind === 'snorre' ? 2 : a.kind === 'kong' && a.gag === 'inhale' ? 3 : 1;

/** Comes on. */
export function cast(w: World, a: Actor): void {
  a.plot = plot(a.kind === 'lusken' ? 'sneak' : w.mode === 'lett' && a.kind === 'kong' ? 'plain' : 'greet');
}
/** What they do of themselves, a step at a time. `still`: everything stands still (showtime, the gong). */
export function play(w: World, a: Actor, h: number, still: boolean): void {
  if (a.kind === 'snorre') snorre(w, a, h, still);
  else if (a.kind === 'lusken') lusken(w, a, h, still);
  else if (!still) kong(w, a, h);
}
/** Hit: what that does to what they are up to. */
export function struck(w: World, a: Actor, dmg: number, mouth: boolean, dir: number): void {
  if (a.kind === 'snorre') struckSnorre(w, a, dmg);
  else if (a.kind === 'lusken') struckLusken(w, a, dmg, dir);
  else struckKong(w, a, dmg, mouth);
}
