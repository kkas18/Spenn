import type { Creature } from '../actors/models';
import { Dice } from '../core/math';
import { LANES, ROWS } from './place';

/** Showtime: the whole ensemble comes on in one number after the other, only
 *  to dance and be shot at. They are not after the buns, and whoever is left
 *  when it is over is gone in a puff. */

/** How long it lasts (seconds). */
export const SHOW = 9;
/** Rockets go three at a time, and so long there is between two salvos: what flashes more than three times in a second is hard on the eyes. */
export const SALVO = 0.36;
/** What a rocket does to a boss, and how much of him one showtime can take at the most: it must not be the end of him. */
export const SPARK = 0.3,
  SINGED = 0.25;
/** So many on the stage at a time: those who come next wait for room. */
const ROOM = 15;

/** One of them: when it comes on (seconds into the show), where, how far down, and how many below each other. */
export interface Turn {
  t: number;
  kind: Creature;
  x: number;
  y: number;
  row: number;
  n: number;
}
type Number_ = (d: Dice, light: readonly Creature[]) => Omit<Turn, 't'>[];
const at = (lane: number, row: number, y: number, kind: Creature, n = 1): Omit<Turn, 't'> => ({
  kind,
  x: LANES[lane]! * ROWS[row]!.wide,
  y,
  row,
  n,
});
const five = [0, 1, 2, 3, 4];
const NUMBERS: readonly Number_[] = [
  // The chorus line: side by side.
  (d, l) => {
    const k = d.pick(l),
      r = d.i(2);
    return five.map((i) => at(i, r, 5.2, k));
  },
  // Up the stairs, or down.
  (d, l) => {
    const k = d.pick(l),
      s = d.sign();
    return five.map((i) => at(i, 1, 5.1 + s * (i - 2) * 0.85, k));
  },
  // A vee, one kind at the point and another out to the sides.
  (d, l) => {
    const a = d.pick(l),
      b = d.pick(l);
    return five.map((i) => at(i, i % 2 ? 1 : 0, 3.7 + Math.abs(i - 2) * 1.25, i % 4 ? a : b));
  },
  // Two bunches of small ones.
  (d) => [at(1, 0, 6.3, 'prikk', 3), at(3, 0, 6.3, 'prikk', 3), at(2, 2, 5.4, d.pick(['lodden', 'prikk'] as const))],
  // Two rows, those behind in the gaps.
  (d, l) => {
    const a = d.pick(l),
      b = d.pick(l);
    return [at(0, 0, 4.6, a), at(2, 0, 4.6, a), at(4, 0, 4.6, a), at(1, 2, 6.2, b), at(3, 2, 6.2, b)];
  },
];
/** Those who fall for a single rocket, as far as the audience has met them. */
const LIGHT: readonly [Creature, number][] = [
  ['lodden', 1],
  ['prikk', 1],
  ['gele', 3],
  ['dusk', 3],
  ['slenga', 4],
];

/** What this showtime consists of. */
export function revue(seed: number, act: number): Turn[] {
  const d = new Dice(seed * 1009 + act * 131 + 7),
    light = LIGHT.filter(([, from]) => from <= act).map(([k]) => k),
    out: Turn[] = [];
  let was = -1;
  for (let t = 0.35; t < SHOW - 1.7; t += 1.15) {
    let k = d.i(NUMBERS.length);
    if (k === was) k = (k + 1) % NUMBERS.length;
    was = k;
    NUMBERS[k]!(d, light).forEach((q, i) => out.push({ ...q, t: t + i * 0.09 }));
  }
  return out;
}
/** Is there room for these on the stage? */
export const room = (on: number, all: number, n: number): boolean => on + n <= ROOM && all + n <= 30;
