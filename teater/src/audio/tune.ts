/** What children everywhere sing when they have got hold of something: when each note comes and how long it lasts (in
 *  eighths), and how far it is from the first one (in semitones). The voices (silly.ts) and the dance (view/gloat.ts) keep
 *  to it. */
export const TUNE = [
  [0, 1, 0],
  [1, 1, 0],
  [2, 2, -3],
  [4, 1, 2],
  [5, 1, 0],
  [6, 2, -3],
] as const;
/** An eighth, and the whole of it (seconds). */
export const EIGHTH = 0.2,
  SONG = 8 * EIGHTH;
/** How fast (and so how high) it goes: the small ones have a small voice, and every verse is a little cheekier than the last. */
export const pace = (small: boolean, verse: number): number => (small ? 1.35 : 1) * 2 ** (verse / 12);
