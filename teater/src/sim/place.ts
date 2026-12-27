/** Where everything is. Lengths are metres on the stage; the floor is y 0, the
 *  slingshot stands at z 7 and the monsters come down further in. */
export const STEP = 1 / 120;
export const TOP = 11.4,
  WING = 4.1,
  EDGE = 2.75,
  SIDE = 3.1;
export const PLATE = { x: 0, y: 0.62, z: 1.3 },
  /** On tour: the trapdoors to either side of the buns (their middle, half as wide, from and to how far in), and the lever that opens them. */
  TRAP = { x: 1.02, wide: 0.52, from: 0.3, to: 1.7 },
  LEVER = { x: -2.05, y: 1.18, z: -0.75, r: 0.5 },
  SLING = { x: 0, y: 1.55, z: 7.35 },
  EYE = { y: 6, z: 16 };
/** Snorre's bridge: where his middle is when he stands on it, the board in front of him (from, to, half as wide), how
 *  high he holds the crosses his dolls hang from, how far in he stands, his dolls, the board and the cloth behind him. */
export const BRIDGE = {
  stand: 6.85,
  low: 5.9,
  high: 6.62,
  wide: 1.92,
  cross: 6.42,
  z: -0.75,
  front: -0.25,
  board: -0.55,
  cloth: -1.0,
};
/** Where a rope is tied: in the flies, if nothing else is said. */
export const tie = (R: { top?: number }): number => R.top ?? TOP;
/** One and the same gravity for all of it: what flies, what falls and what swings. */
export const G = 20;
/** The painted sky, and the hill that hides the floor behind it. */
export const BACK = -7.5,
  HILL = -2.95;
/** How fast one that is in a hurry comes down, until it is in the picture. */
export const RUSH = 8;
/** Things look smaller further in: how much wider the stage is there than at z 0. */
export const wide = (z: number): number => (EYE.z - z) / EYE.z;
/** Where they hang, from left to right. */
export const LANES = [-2.15, -1.1, 0, 1.1, 2.15];
/** The rows: how far in, and how much wider apart they hang there (so the lanes look the same from the seats). */
export const ROWS = [
  { z: 0.3, wide: 0.98 },
  { z: -1.9, wide: 1.09 },
  { z: -4.6, wide: 1.26 },
] as const;
