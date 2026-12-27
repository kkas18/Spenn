import { PERKS } from './perks';
import type { DishId, Food, PerkId } from './types';

/** The five kinds of food that can be stirred together, two and two. */
export type Raw = Extract<PerkId, 'cherry' | 'pie' | 'ice' | 'melon' | 'chili'>;
export const RAWS: readonly Raw[] = ['cherry', 'pie', 'ice', 'melon', 'chili'];

/** Any two of them make a dish of their own. It does what both of them did, comes instead of the two, and comes more often. */
export const RECIPES: Record<DishId, readonly [Raw, Raw]> = {
  /** Three small ones, and each of them splashes. */ puffs: ['cherry', 'pie'],
  /** Three scoops, and each of them freezes. */ scoops: ['cherry', 'ice'],
  /** Three kinds of fruit that nothing can stop. */ salad: ['cherry', 'melon'],
  /** Three at once, and they all make rockets. */ salsa: ['cherry', 'chili'],
  /** Cream on everybody, and those who can take it freeze. */ icecake: ['pie', 'ice'],
  /** Rolls right through, and splashes on the way. */ roll: ['pie', 'melon'],
  /** Whoever gets some of it takes off. */ pizza: ['pie', 'chili'],
  /** Rolls right through, and freezes on the way. */ sorbet: ['ice', 'melon'],
  /** One of them takes off, and the others freeze. */ alaska: ['ice', 'chili'],
  /** Rolls right through, and sets fire to them all. */ grill: ['melon', 'chili'],
};
export const DISH_IDS = Object.keys(RECIPES) as DishId[];
export const isDish = (k: string): k is DishId => k in RECIPES;

const PLAIN: Partial<Record<Food, Raw>> = {
  cherry: 'cherry',
  pai: 'pie',
  iskrem: 'ice',
  melon: 'melon',
  chili: 'chili',
};
/** Is there any of this in it? */
export const has = (f: Food, s: Raw): boolean => (isDish(f) ? RECIPES[f].includes(s) : PLAIN[f] === s);

/** Nothing stops it: no umbrella, no lid of a box and no doll of wood. */
export const stout = (f: Food): boolean => has(f, 'melon');
/** And large and slow as well. (Three pieces of fruit are not.) */
export const large = (f: Food): boolean => stout(f) && !has(f, 'cherry');

/** How many hits there are between two of them, with so much of each. */
export const often = (k: Raw | DishId, perks: Record<PerkId, number>): number =>
  isDish(k)
    ? Math.max(2, Math.min(...RECIPES[k].map((s) => often(s, perks))) - 1)
    : PERKS[k].every![Math.max(0, perks[k] - 1)]!;

/** How likely the cook is to suggest something when there is anything to stir together. */
export const COOKS = 0.7;
/** Three small ones do not reach as far as a large one (part of how far cream splashes and cold goes). */
export const spread = (f: Food): number => (has(f, 'cherry') ? 0.7 : 1);
/** Nor is there as much chilli in each of them, or in something that goes through one after another (part of how long they fly about). */
export const spice = (f: Food): number => (f === 'grill' ? 0.5 : has(f, 'cherry') ? 0.7 : 1);

/** Where they go when there are several at once: so far to the side (in steps), and up (metres). */
const ONE = [[0, 0]] as const,
  THREE = [
    [-1, 0.12],
    [0, 0],
    [1, 0.12],
  ] as const,
  FOUR = [...THREE, [0, 0.62]] as const,
  FIVE = [
    [-2, 0.12],
    [-1, 0.12],
    [0, 0],
    [1, 0.12],
    [2, 0.12],
  ] as const;
export const fan = (f: Food, perks: Record<PerkId, number>): readonly (readonly [number, number])[] =>
  !has(f, 'cherry') ? ONE : perks.cherry >= 3 ? FIVE : perks.cherry === 2 && isDish(f) ? FOUR : THREE;
/** How long such a step is (metres). What nothing can stop is thrown at a whole row of them, one to each rope. */
export const apart = (f: Food): number => (f === 'salad' ? 1.05 : 0.42);
/** More melon in a dish makes it larger: so much for each star. (By itself it comes more often; but a dish comes often enough.) */
const GIRTH = 0.14;
export const girth = (f: Food, perks: Record<PerkId, number>): number =>
  isDish(f) && has(f, 'melon') ? 1 + GIRTH * Math.max(0, perks.melon - 1) : 1;
/** The dish this kind of food has gone into. */
export const inDish = (k: string, dishes: readonly DishId[]): DishId | undefined =>
  dishes.find((d) => RECIPES[d].some((s) => s === k));
