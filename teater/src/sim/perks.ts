import type { Food, PerkId } from './types';

/** What can be picked between the acts. `every` is how often a special food
 *  comes up at each level. */
export interface Perk {
  max: number;
  every?: [number, number, number];
  food?: Food;
  weight: number;
}
export const PERKS: Record<PerkId, Perk> = {
  cherry: { max: 3, every: [3, 2, 2], food: 'cherry', weight: 1.1 },
  pie: { max: 3, every: [4, 4, 3], food: 'pai', weight: 1.1 },
  ice: { max: 3, every: [5, 4, 3], food: 'iskrem', weight: 1 },
  melon: { max: 3, every: [6, 5, 4], food: 'melon', weight: 1 },
  chili: { max: 3, every: [6, 5, 4], food: 'chili', weight: 1 },
  bounce: { max: 3, weight: 1 },
  quick: { max: 3, weight: 1 },
  calm: { max: 2, weight: 0.8 },
  bun: { max: 9, weight: 0.9 },
  fans: { max: 3, weight: 0.9 },
  nose: { max: 3, weight: 0.8 },
  twice: { max: 3, every: [5, 4, 3], weight: 0.9 },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
export const noPerks = (): Record<PerkId, number> =>
  Object.fromEntries(PERK_IDS.map((k) => [k, 0])) as Record<PerkId, number>;
