import type { Mode, PerkId } from './types';

/** Into the play further on, for those who know how it begins: three places to begin at, and at each of them a bag that somebody
 *  else has packed, with as many upgrades in it as one would have had by then. */
export const STARTS = [6, 11, 16] as const;
/** So many acts further on one has to have been. */
const KNOWN = 2;
/** Where somebody may begin who has been as far as this. */
export const startsFor = (best: number): number[] => STARTS.filter((n) => best >= n + KNOWN);

/** The bags. Who begins at act six gets the first five of them, and so on. */
export const PACKS = {
  /** Cream on everything. */ baker: [
    'pie',
    'bounce',
    'cherry',
    'pie',
    'quick',
    'ice',
    'fans',
    'pie',
    'bounce',
    'cherry',
    'ice',
    'quick',
    'twice',
    'bounce',
    'ice',
  ],
  /** One shot, one hit. */ shot: [
    'cherry',
    'quick',
    'calm',
    'bounce',
    'cherry',
    'nose',
    'twice',
    'quick',
    'cherry',
    'fans',
    'bounce',
    'twice',
    'quick',
    'nose',
    'calm',
  ],
  /** Anything that goes bang. */ chef: [
    'chili',
    'melon',
    'quick',
    'bounce',
    'chili',
    'fans',
    'melon',
    'pie',
    'quick',
    'chili',
    'bounce',
    'twice',
    'melon',
    'fans',
    'pie',
  ],
} as const satisfies Record<string, readonly PerkId[]>;
export type PackId = keyof typeof PACKS;
export const PACK_IDS = Object.keys(PACKS) as PackId[];
/** What is in it for somebody who begins here: which upgrades, and how many of each. */
export function packed(id: PackId, from: number, mode: Mode = 'vanlig'): [PerkId, number][] {
  const out = new Map<PerkId, number>();
  for (const q of PACKS[id].slice(0, from - 1)) {
    const k = mild(q, mode);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return [...out];
}
/** In Lett the food finds its own way: there is no use in seeing where it goes, and there is a melon in the bag instead. */
export const mild = (k: PerkId, mode: Mode): PerkId => (mode === 'lett' && k === 'nose' ? 'melon' : k);
