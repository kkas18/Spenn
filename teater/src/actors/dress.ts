import type { SetName } from '../gfx/sets';
import type { Actor } from '../sim/types';
import { CAST } from './cast';
import type { Creature } from './models';
import type { Colours } from './puppet';

/** What the ensemble wears. Each set has four colours for those who play in it, chosen to go with each other and to stand
 *  out from what is painted behind: warm ones in the blue night, by the sea, down in the mine and on the moon, cool ones
 *  in the autumn wood, among the sweets, in the warm village hall and by the ovens, and both on the ferry in the evening
 *  and in the king's castle, where he is the only one in purple. All are about as light and about as
 *  strong as the others (lightness .56 to .89 and strength .12 to .2 in OKLCH), so nobody shouts louder than the rest.
 *  Whoever stands two places on in the list goes best with a colour, and is what it is trimmed with. */
type Cloth = readonly [colour: string, light: string, deep: string];
const CLOTH: Record<SetName, readonly [Cloth, Cloth, Cloth, Cloth]> = {
  natt: [
    ['#fc744f', '#feedd7', '#6e253b'], // coral
    ['#65deb5', '#d7fae6', '#004b59'], // mint
    ['#f8bf39', '#f9f1cf', '#6e2b04'], // honey
    ['#ef69a2', '#feebed', '#602a5c'], // rose
  ],
  skog: [
    ['#29bbbc', '#d4fbeb', '#00476c'], // lagoon
    ['#53a0eb', '#def5fe', '#333b79'], // sky
    ['#a676e5', '#f6ecfe', '#433675'], // lilac
    ['#b6db66', '#f1f3d1', '#024f38'], // pistachio
  ],
  slott: [
    ['#f7c23a', '#f9f1cf', '#6e2b04'], // gold
    ['#42c8bf', '#d4fbeb', '#004867'], // sea green
    ['#fb7153', '#feedd7', '#6e253b'], // coral
    ['#c5dc4f', '#f2f3d1', '#02502b'], // lime
  ],
  hav: [
    ['#fb6e4e', '#feedd7', '#6e253b'], // coral
    ['#b9db53', '#f1f3d1', '#025032'], // kiwi
    ['#fad03e', '#f8f1cf', '#6e2b04'], // sun
    ['#f67fa3', '#feebeb', '#632958'], // flamingo
  ],
  godteri: [
    ['#0dbfc1', '#d2fbee', '#00476c'], // turquoise
    ['#436de3', '#e3f3fe', '#3e3777'], // blueberry
    ['#8d4bcd', '#f8eaff', '#433675'], // grape
    ['#f0de4d', '#f7f2cf', '#643500'], // lemon
  ],
  hall: [
    ['#4a84ea', '#e0f3fe', '#343a79'], // cornflower
    ['#ef69a2', '#feebed', '#602a5c'], // rose
    ['#29bbbc', '#d4fbeb', '#00476c'], // lagoon
    ['#a676e5', '#f6ecfe', '#433675'], // lilac
  ],
  dekk: [
    ['#29bbbc', '#d4fbeb', '#00476c'], // lagoon
    ['#b9db53', '#f1f3d1', '#025032'], // kiwi
    ['#436de3', '#e3f3fe', '#3e3777'], // blueberry
    ['#fad03e', '#f8f1cf', '#6e2b04'], // sun
  ],
  gruve: [
    ['#f8bf39', '#f9f1cf', '#6e2b04'], // honey
    ['#65deb5', '#d7fae6', '#004b59'], // mint
    ['#fc7d4c', '#feedd7', '#6e253b'], // ember
    ['#f67fa3', '#feebeb', '#632958'], // flamingo
  ],
  fabrikk: [
    ['#0dbfc1', '#d2fbee', '#00476c'], // turquoise
    ['#f0de4d', '#f7f2cf', '#643500'], // lemon
    ['#53a0eb', '#def5fe', '#333b79'], // sky
    ['#a676e5', '#f6ecfe', '#433675'], // lilac
  ],
  krater: [
    ['#fb7153', '#feedd7', '#6e253b'], // coral
    ['#fad03e', '#f8f1cf', '#6e2b04'], // sun
    ['#65deb5', '#d7fae6', '#004b59'], // mint
    ['#f67fa3', '#feebeb', '#632958'], // flamingo
  ],
};
const CREAM = '#fff4e4',
  /** Hands, feet and a face without fur. */ SKIN = '#ffe2bd',
  BLACK = '#1b1226';

/** Which of the four suits each of them best, first to last. The bosses have only the clothes they came in. */
const LIKES: Partial<Record<Creature, readonly number[]>> = {
  lodden: [0, 1, 2, 3],
  prikk: [2, 3, 1, 0],
  klump: [1, 3, 0, 2],
  gele: [3, 1, 0, 2],
  flaks: [3, 0, 2, 1],
  dusk: [1, 2, 3, 0],
  blekk: [0, 2, 3, 1],
  slenga: [2, 0, 1, 3],
  abra: [3, 1, 0, 2],
  pysen: [0, 3, 1, 2],
  eskil: [1, 2, 0, 3],
  aria: [3, 0, 2, 1],
  dukke: [0, 1, 2, 3],
};
/** The colour somebody comes on in: the one that fewest of those on the stage are wearing just now, so that all four are
 *  there and none of them takes over. Those who belong together are dressed alike: the halves of a jelly, a tower, and all
 *  who hang in one rope. */
export function pick(a: Actor, stage: Iterable<{ readonly a: Actor; readonly slot: number }>): number {
  const likes = LIKES[a.kind];
  if (!likes) return -1;
  const worn = [0, 0, 0, 0];
  for (const o of stage) {
    if (o.slot < 0) continue;
    const kin = a.small || (a.tower && a.tower === o.a.tower) || (a.rope && a.rope === o.a.rope);
    if (kin && o.a.kind === a.kind && o.a.suit === a.suit) return o.slot;
    worn[o.slot]! += o.a.ko ? 0.4 : 1;
  }
  const few = Math.min(...worn),
    free = likes.filter((k) => worn[k] === few);
  return free[a.suit % free.length]!;
}
/** Between the colour and the deep one. */
const half = (a: string, b: string, k: number): string =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

/** What this one wears in this set, when it has got colour number `k`. */
export function dress(kind: Creature, suit: number, set: SetName, k: number): Colours {
  const own = CAST[kind].suits[suit % CAST[kind].suits.length]!;
  if (k < 0) return own;
  const [a, light, deep] = CLOTH[set][k]!,
    [trim, , trimDeep] = CLOTH[set][(k + 2) % 4]!,
    [third, , thirdDeep] = CLOTH[set][(k + 1) % 4]!,
    wears = (b: string, c: string, more: Partial<Colours> = {}): Colours => ({
      ...own,
      a,
      b,
      c,
      iris: trim,
      ...(own.brow && { brow: deep }),
      ...more,
    });
  switch (kind) {
    case 'prikk':
    case 'pysen':
      return wears(kind === 'prikk' ? light : CREAM, trim, { iris: third });
    case 'gele':
      return wears(half(a, light, 0.55), half(a, deep, 0.55)); // (one sees through it, and a pale one is hard to see)
    case 'klump':
      return wears(CREAM, trim);
    case 'dusk':
      return wears(CREAM, half(trim, trimDeep, 0.5), { holds: [trim, CREAM, trimDeep] });
    case 'dukke':
      return { ...own, b: a };
    case 'blekk':
      return wears(light, half(a, deep, 0.6));
    case 'slenga':
      return wears(SKIN, deep);
    case 'abra':
      return wears(light, trim, { brow: BLACK });
    case 'eskil':
      return wears(trim, third, { iris: thirdDeep, brow: thirdDeep });
    case 'aria':
      // (On the moon the night itself is as dark as her gown would be.)
      return { ...own, a: CREAM, b: half(a, deep, set === 'krater' ? 0.3 : 0.55), c: a, iris: trim, brow: CREAM };
    default:
      return wears(light, deep);
  }
}
