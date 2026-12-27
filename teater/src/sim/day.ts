import { Dice } from '../core/math';
import type { PerkId } from './types';

/** The challenge of the day: one evening that is the same for everybody. The
 *  date is all there is to it, so nobody has to be asked over the net. */

/** Which day it is where the player is, as a number: 20261223. */
export const today = (d = new Date()): number => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const asDate = (day: number): Date =>
  new Date(Math.floor(day / 10000), (Math.floor(day / 100) % 100) - 1, day % 100);
export const isDay = (x: unknown): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= 20200101 && x <= 21001231 && today(asDate(x)) === x;
/** Days in order, one apart, also across months, years and summer time. */
const order = (day: number): number =>
  Math.round(Date.UTC(Math.floor(day / 10000), (Math.floor(day / 100) % 100) - 1, day % 100) / 864e5);

/** Those that make the food something else than a tomato: one of them leads every day. */
export const LEADS: readonly PerkId[] = ['cherry', 'pie', 'ice', 'melon', 'chili', 'bounce', 'twice'];
const HELPERS: readonly PerkId[] = [...LEADS, 'quick', 'calm', 'fans'];
const shuffled = (week: number): PerkId[] => {
  const d = new Dice(week * 8191 + 3),
    l = [...LEADS];
  for (let i = l.length - 1; i > 0; i--) {
    const k = d.i(i + 1);
    [l[i], l[k]] = [l[k]!, l[i]!];
  }
  return l;
};
/** All seven take their turn before any of them comes back, and never the same two days running. */
function lead(day: number): PerkId {
  const n = order(day),
    week = Math.floor(n / 7),
    l = shuffled(week),
    was = shuffled(week - 1);
  if (was[6] === l[0]) [l[0], l[1]] = [l[1]!, l[0]!];
  return l[n - week * 7]!;
}

/** What everybody starts with that day: the first is better than the second. */
export interface Kit {
  lead: PerkId;
  help: PerkId;
}
export const LEAD_LEVEL = 2,
  HELP_LEVEL = 1;
export function kit(day: number): Kit {
  const l = lead(day);
  return { lead: l, help: new Dice(day * 6151 + 17).pick(HELPERS.filter((k) => k !== l)) };
}
