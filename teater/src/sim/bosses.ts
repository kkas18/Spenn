import { kong, lower, struckKong, sweep } from './kong';
import { Boss, boss, bossOf, BOSSES, isBoss, plot } from './plot';
import { doll, hangs, perch, snorre, struckSnorre } from './snorre';
import type { Actor, Mode } from './types';
import type { World } from './world';
export { boss, bossOf, BOSSES, doll, hangs, isBoss, lower, perch, sweep };
export type { Boss };

/** The one who comes every fifth act. Each has a number of its own, and each
 *  has to be beaten in its own way. In Lett the king is the one he always was. */

/** What they take before they are beaten, and how much more for every boss there has been. */
const TOUGH: Record<Boss, Record<Mode, readonly [number, number]>> = { kong: { vanlig: [26, 7], lett: [9, 5] }, snorre: { vanlig: [12, 6], lett: [7, 3] } };
export const strength = (k: Boss, n: number, mode: Mode): number => { const [first, more] = TOUGH[k][mode]; return first + more * Math.max(0, n / 5 - 1); };
/** Points for each hit. */
export const WORTH: Record<Mode, number> = { vanlig: 14, lett: 20 };
/** How much more a hit counts, when it is a good one. */
export const prize = (a: Actor, mouth: boolean): number => !a.boss || !mouth ? 1 : a.kind === 'snorre' ? 2 : a.gag === 'inhale' ? 3 : 1;

/** Comes on. */
export function cast(w: World, a: Actor): void { a.plot = plot(w.mode === 'lett' && a.kind === 'kong' ? 'plain' : 'greet'); }
/** What they do of themselves, a step at a time. `still`: everything stands still (showtime, the gong). */
export function play(w: World, a: Actor, h: number, still: boolean): void { if (a.kind === 'snorre') snorre(w, a, h, still); else if (!still) kong(w, a, h); }
/** Hit: what that does to what they are up to. */
export function struck(w: World, a: Actor, dmg: number, mouth: boolean): void { if (a.kind === 'snorre') struckSnorre(w, a, dmg); else struckKong(w, a, dmg, mouth); }
