import type { Food, Offer, PerkId, TreatId } from './types';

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
  pie: { max: 3, every: [3, 2, 2], food: 'pai', weight: 1.1 },
  ice: { max: 3, every: [3, 3, 2], food: 'iskrem', weight: 1 },
  melon: { max: 3, every: [4, 3, 2], food: 'melon', weight: 1 },
  chili: { max: 3, every: [4, 3, 2], food: 'chili', weight: 1 },
  bounce: { max: 3, weight: 1 },
  quick: { max: 3, weight: 1 },
  calm: { max: 2, weight: 0.8 },
  bun: { max: 9, weight: 0.9 },
  fans: { max: 3, weight: 0.9 },
  nose: { max: 3, weight: 0.8 },
  twice: { max: 3, every: [5, 4, 3], weight: 0.9 },
};
/** For each level of `quick`: what is left of the wait after a shot that hit nothing, and of the time in the air. */
export const QUICK = 0.86,
  TIGHT = 0.84;
/** How much more the audience claps for each level of `fans`. */
export const FANS = 1.2;
/** How fast the world goes while somebody takes aim, for each level of `calm`. */
export const CALM = [1, 0.84, 0.71];
/** How far the cream splashes, how far the cold goes (metres), and for how long they are frozen (seconds). */
export const SPLASH = [0, 1.4, 1.75, 2.1],
  FROST = [0, 1.3, 1.7, 2.2],
  ICY = [0, 3.4, 4.0, 4.6],
  /** Ice that breaks takes the ice beside it along: so far off (metres). */ CRACK = 1.5;
/** For how long a monster full of chilli flies about, for each level (seconds; first without the upgrade). */
export const HEAT = [1.1, 2.3, 2.9, 3.5];
/** How far food bounces on to somebody else (metres). */
export const REACH = 2.2;
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
/** They fill up the signs when there are not three upgrades left to choose from: so many golden tomatoes, so much of the applause, so many points for each act there has been. */
export const TREAT = { gilt: 2, clap: 0.5, purse: 150 } as const satisfies Record<TreatId, number>;
export const TREAT_IDS = Object.keys(TREAT) as TreatId[];
export const isTreat = (k: Offer): k is TreatId => k in TREAT;
export const noPerks = (): Record<PerkId, number> =>
  Object.fromEntries(PERK_IDS.map((k) => [k, 0])) as Record<PerkId, number>;
