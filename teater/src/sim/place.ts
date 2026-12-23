/** Where everything is. Lengths are metres on the stage; the floor is y 0, the
 *  slingshot stands at z 7 and the monsters come down further in. */
export const STEP = 1 / 120;
export const TOP = 11.4, WING = 4.1, EDGE = 2.75, SIDE = 3.1;
export const PLATE = { x: 0, y: 0.62, z: 1.3 }, SLING = { x: 0, y: 1.55, z: 7.35 }, EYE = { y: 6, z: 16 };
/** The painted sky, and the hill that hides the floor behind it. */
export const BACK = -7.5, HILL = -2.95;
/** How fast one that is in a hurry comes down, until it is in the picture. */
export const RUSH = 8;
/** Things look smaller further in: how much wider the stage is there than at z 0. */
export const wide = (z: number): number => (EYE.z - z) / EYE.z;
