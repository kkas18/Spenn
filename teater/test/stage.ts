import type { Creature } from '../src/actors/models';
import type { Actor, Ev, Food, Mode, Twist } from '../src/sim/types';
import { STEP, TOP, World } from '../src/sim/world';
/** An empty stage for the tests, with just those on it that a test is about. */

/** What a test may touch that a game may not. */
export interface Inside {
  party(): void;
  enter(kind: Creature, x: number, n?: number, row?: number): void;
  hide(kind: Creature, x: number): void;
  pace(a: Actor): number;
  grip(a: Actor): number;
  hangAt(a: Actor): void;
  strike(
    a: Actor,
    food: Food,
    dmg: number,
    hx: number,
    hy: number,
    x: number,
    y: number,
    z: number,
    mouth: boolean,
  ): void;
}
/** An empty stage with these on it, hanging still at the height given: kind, x, y, row. */
export function stage(
  list: [Creature, number, number, number][],
  mode: Mode = 'vanlig',
  w = new World(7, mode),
): { w: World; a: Actor[] } {
  w.begin(1);
  w.act.cues.length = 0;
  w.act.cues.push({ kind: 'lodden', gap: 999, x: 0, n: 1, row: 0, peek: false });
  (w as unknown as { cueT: number }).cueT = 999;
  // (The lever belongs to the house.)
  w.things = w.things.filter((t) => t.kind === 'spak');
  for (const [kind, x, y, row] of list) {
    (w as unknown as Inside).enter(kind, x, 1, row);
    const a = w.actors[w.actors.length - 1]!;
    a.nextGag = 999;
    a.pan = false;
    const I = w as unknown as Inside;
    if (a.rope) {
      a.rush = 0;
      a.rope.th = a.rope.om = 0;
      a.rope.len = TOP - y - I.grip(a);
      I.hangAt(a);
      I.hangAt(a);
    }
  }
  return { w, a: [...w.actors] };
}
export const seen = (w: World, a: Actor): [number, number] => {
  const e = w.eye,
    s = e.z / (e.z - a.z);
  return [e.x + (a.x - e.x) * s, e.y + (a.y - e.y) * s];
};
export const run = (w: World, secs: number): Ev[] => {
  const out: Ev[] = [];
  for (let t = 0; t < secs; t += STEP) {
    w.update(STEP);
    out.push(...w.drain());
  }
  return out;
};
/** Aims at a place on somebody (in half widths and heights from its middle). */
export const at = (w: World, a: Actor, hx = 0, hy = 0): void => {
  const e = w.eye,
    s = e.z / (e.z - a.z);
  w.aim = { on: true, x: e.x + (a.x + hx * a.rx - e.x) * s, y: e.y + (a.y + hy * a.ry - e.y) * s };
};
export interface Sky {
  gale: { to: number; t: number; side: number };
  bolt: { t: number; wait: number; id: number };
}
/** Somebody on the stage, and something wrong with the act. The wind blows steadily, and there is no lightning unless it is asked for. */
export function trouble(
  twist: Twist[],
  list: [Creature, number, number, number][],
  wind = 0,
): { w: World; a: Actor[] } {
  const s = stage(list);
  s.w.act = { ...s.w.act, twist };
  s.w.actTime = 2;
  s.w.wind = wind;
  Object.assign(s.w as unknown as Sky, { gale: { to: wind, t: 999, side: 1 }, bolt: { t: 999, wait: 0, id: 0 } });
  return s;
}
