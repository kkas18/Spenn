import { ENSEMBLE } from '../actors/cast';
import type { Creature } from '../actors/models';
import { clamp, lerp } from '../core/math';
import { unpack } from './floor';
import { SIDE, WING } from './place';
import { boss } from './plot';
import type { Actor, Loot, Mode } from './types';
import type { World } from './world';

/** Whoever has got away with a bun cannot keep quiet about it. In the next act it is back, with the bun on its head: in it
 *  dances, right up in front, sings what children everywhere sing when they have got hold of something, and takes a bite.
 *  Then it does it all again on the other side. Three bites, and there was a bun. Hit before that it has to let go, and
 *  the bun comes home.
 *
 *  What there is to see through: as long as it sings and dances it has its eyes open. It sees what comes flying, and hops
 *  out of the way: first to the side it is going to, then back again. With a bite of bun in its mouth it sees nothing. */

/** Who it was, and in which act: this is what is remembered. */
export interface Rogue {
  kind: Creature;
  suit: number;
  small: boolean;
  side: 1 | -1;
  act: number;
}
export const rogue = (a: Actor, act: number): Rogue => ({
  kind: a.kind,
  suit: a.suit,
  small: a.small,
  side: a.side,
  act,
});
/** Those who take a bun and run. (A boss eats where he stands, and his dolls do as they are told.) */
export const thieves: readonly Creature[] = ENSEMBLE.filter((k) => !boss(k));

/** So many bites there are in a bun. */
export const BITES = 3;
/** When it comes on: so long into the act (seconds, from and to). */
export const ENTERS = [3, 6] as const;
/** Where it stops: on the side it came in at (more than 0) or the other. It dances out by the footlights, in front of the
 *  plate, where nobody falls on its head by chance. */
const SPOTS = [1.55, -1.3, 1.15] as const,
  LANE = 1.7;
/** How long it sings, chews and is proud of itself (seconds), and when in a bite its teeth meet. */
export const LASTS = { sing: 1.9, bite: 0.95, burp: 1.2 } as const,
  TEETH = 0.42;
/** How fast it goes: in, across the stage, and off (metres a second). */
const V = { in: 3, skip: 2.1, off: 3.2 } as const;
/** So long it takes to see what comes, and so often it gets out of the way in one place; how far and how high it hops, how long that takes, and so long it sings on afterwards at least. */
export const HOP = { sees: 0.05, most: { lett: 0, vanlig: 3, vrien: 9 }, far: 1.2, high: 0.75, T: 0.42, more: 0.5 };
/** In Lett everything takes its time, and in Vrien nobody has any. */
export const SLOW: Record<Mode, number> = { lett: 1.45, vanlig: 1, vrien: 0.82 };
/** Flaksa does not walk: so high up she keeps. */
const BAT = 2.5;

/** In from the wings it left by. */
export function boast(a: Actor, r: Rogue): void {
  a.suit = r.suit;
  a.side = r.side;
  a.phase = 'prance';
  a.rope = null;
  a.umbrella = a.pan = false;
  a.hp = a.max = 1;
  a.bun = true;
  a.face = 'laugh';
  unpack(a);
  a.x = (WING + 0.2) * a.side;
  a.y = a.kind === 'flaks' ? BAT : a.foot;
  a.z = LANE;
  a.loot = { now: 'in', t: 0, T: 0, at: 0, n: 0, x: SPOTS[0] * a.side, from: 0, to: 0, leap: 0, hops: 0 };
}
function now(w: World, a: Actor, what: Loot['now'], T = 0): void {
  const l = a.loot!;
  l.now = what;
  l.t = 0;
  l.T = T * SLOW[w.mode];
  w.ev({ t: 'loot', id: a.id, now: what, n: l.n });
}
/** Up on the toes, and over there; the next time back again. */
function hop(w: World, a: Actor): void {
  const l = a.loot!,
    next = l.at + 1 < SPOTS.length ? SPOTS[l.at + 1]! * a.side : (SIDE + 1) * a.side,
    on = Math.sign(next - SPOTS[l.at]! * a.side) * (l.hops++ % 2 ? -1 : 1);
  l.leap = HOP.T;
  l.from = a.x;
  l.to = clamp(a.x + on * HOP.far, -SIDE + 0.5, SIDE - 0.5);
  // (It has started, and it means to finish.)
  l.T = Math.max(l.T, l.t + HOP.more);
  w.ev({ t: 'loot', id: a.id, now: 'hop', n: l.n });
}
/** Does something come flying at it that it can see, and has it not hopped enough here? */
const spots = (w: World, a: Actor): boolean =>
  a.loot!.hops < HOP.most[w.mode] &&
  Math.abs(a.x) < SIDE &&
  w.shots.some((s) => s.prey === a.id && s.vz < 0 && s.t > HOP.sees && s.z > a.z);

export function prance(w: World, a: Actor, h: number, still: boolean): void {
  const l = a.loot!,
    x = a.x,
    low = a.kind === 'flaks' ? BAT + 0.22 * Math.sin(w.time * 3.4) : a.foot;
  a.vz = 0;
  if (l.leap > 0) {
    // (Whoever is in the air comes down, whatever happens.)
    l.leap = Math.max(0, l.leap - h);
    const k = 1 - l.leap / HOP.T;
    a.x = lerp(l.from, l.to, k);
    a.y = low + HOP.high * 4 * k * (1 - k);
    a.vx = (a.x - x) / h;
    a.vy = (HOP.high * 4 * (1 - 2 * k)) / HOP.T;
    return;
  }
  a.y = low;
  a.vx = a.vy = 0;
  if (still) return;
  l.t += h;
  switch (l.now) {
    case 'in':
    case 'skip':
    case 'off': {
      if (l.now !== 'off' && spots(w, a)) return hop(w, a);
      const to = l.now === 'off' ? (WING + 0.2) * a.side : l.x,
        d = to - x,
        v = ((V[l.now] * (a.small ? 1.1 : 1)) / (w.mode === 'lett' ? SLOW.lett : 1)) * w.slope(d);
      a.yaw = clamp(d * 1.6, -0.8, 0.8);
      if (Math.abs(d) > v * h) {
        a.vx = v * Math.sign(d);
        a.x += a.vx * h;
        return;
      }
      a.x = to;
      if (l.now === 'off') return w.away(a);
      a.yaw = 0;
      now(w, a, 'sing', LASTS.sing);
      return;
    }
    case 'sing':
      if (spots(w, a)) return hop(w, a);
      if (l.t < l.T) return;
      now(w, a, 'bite', LASTS.bite);
      return;
    case 'bite': {
      const eats = TEETH * SLOW[w.mode];
      if (l.t >= eats && l.t - h < eats) {
        l.n++;
        if (l.n >= BITES) a.bun = false;
        w.ev({ t: 'loot', id: a.id, now: 'crunch', n: l.n });
      }
      if (l.t < l.T) return;
      if (l.n >= BITES) {
        now(w, a, 'burp', LASTS.burp);
        return;
      }
      l.x = SPOTS[++l.at]! * a.side;
      l.hops = 0;
      now(w, a, 'skip');
      return;
    }
    case 'burp':
      if (l.t < l.T) return;
      now(w, a, 'off');
  }
}
