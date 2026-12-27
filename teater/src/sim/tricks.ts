import { clamp } from '../core/math';
import { EDGE, SIDE, WING } from './place';
import { has, stout } from './recipes';
import type { Actor, Food, Ruse, RuseKind } from './types';
import type { World } from './world';

/** What some of them have up their sleeves. None of it takes quicker fingers. Each is a joke one falls for once and sees
 *  through the next time, for there is always something that gives it away. And while one looks at him, somebody else comes on:
 *
 *  - `screen` comes in over the floor behind a painted bush, and is a bush for as long as anybody looks (but its nose
 *    itches, and it cannot be one for ever);
 *  - `card` is not there at all: flat, stiff, and cut out of cardboard;
 *  - `swoon` dies beautifully, but with a flower on its chest and no stars round its head, and off it creeps when nobody
 *    looks;
 *  - `truce` waves a white flag and means it: let it go, and the house applauds;
 *  - `bluff` waves too, only that what it waves is its underpants. */

/** The bush: how fast it goes when nobody looks (metres a second in the first act, more for every act, at most), how near the sight
 *  is when it thinks itself seen (metres beside it), how long it stands after that, how long it can keep from
 *  sneezing, how long it takes to sneeze, and how long it stands there with nothing before it (seconds). */
const SCREEN = { walk: 0.92, each: 0.035, most: 1.7, near: 0.7, calm: 0.5, hold: 2.4, itch: 0.95, bare: 0.95 },
  /** A few steps on tiptoe, and a stop to listen (seconds). */ STEPS = [0.95, 0.3] as const,
  /** How far in it goes. */ LANE = -0.4;
/** The one who dies: how long it takes him to say goodbye, how fast he falls at most, how long he is dead before he has a look, how
 *  long the look is; how fast he creeps, how near one has to look, how long he stays dead after that, and how long he
 *  can keep from giggling. */
const SWOON = {
  act: 1.15,
  fall: 4.6,
  lie: 1.5,
  peep: 0.8,
  walk: 0.6,
  each: 0.02,
  most: 1.1,
  near: 0.5,
  calm: 0.5,
  hold: 3,
  giggle: 1.3,
};
/** The flag: for so long it is out when it is meant, and when it is not; it comes out when somebody has taken aim for so long, or
 *  at this height at the latest; it takes so long to see what is on it; so fast up, and so fast down. */
const FLAG = { truce: 2.5, bluff: 1.8, aimed: 0.3, low: 5.2, high: 8.5, look: 0.45, up: 3.8, down: 5.2 };
/** In Lett everything on the floor takes its time. */
const EASY = 0.66;

/** Cut out of cardboard: there is nobody to hit. */
export const dummy = (a: Actor): boolean => a.ruse?.kind === 'card';
/** Behind its bush still. */
export const screened = (a: Actor): boolean => a.ruse?.kind === 'screen' && !a.ruse.out;
/** Waves what it has to wave. */
export const waves = (a: Actor): boolean => a.ruse?.now === 'flag';
/** Busy with being looked at. Nobody waits for that to be over: it is what the others have been waiting for. */
export const decoy = (a: Actor): boolean => a.phase === 'creep' || a.phase === 'swoon' || waves(a);
/** Would it go down like anybody else, if it was hit just now? */
export function plain(a: Actor): boolean {
  const r = a.ruse;
  if (!r || r.out || r.kind === 'bluff') return true;
  if (r.kind === 'truce') return r.now !== 'flag';
  return a.phase !== 'hang' && a.phase !== 'creep' && a.phase !== 'swoon';
}
/** Has not shown yet what it is up to, and would do it now. */
const ready = (a: Actor, k: RuseKind): boolean => a.ruse?.kind === k && a.ruse.now === 'wait' && a.phase === 'hang';

function now(w: World, a: Actor, what: Ruse['now'], T = 0): void {
  const r = a.ruse!;
  r.now = what;
  r.t = 0;
  r.T = T;
  w.ev({ t: 'ruse', id: a.id, kind: r.kind, now: what });
}
/** Puts something up its sleeve. */
export function scheme(a: Actor, kind: RuseKind): void {
  a.ruse = { kind, now: 'wait', t: 0, T: 0, eyed: 0, out: false, body: [a.rx, a.ry, a.foot] };
  a.pan = false;
  a.hp = a.max = 1;
  if (kind === 'card') a.ko = true; // (it counts for nobody: not among those still to come, not as a hit)
  if (kind !== 'screen') return;
  a.phase = 'creep';
  a.rope = null;
  a.side = a.x < 0 ? -1 : 1;
  a.x = (WING + 0.6) * a.side;
  a.z = LANE;
  a.y = a.foot;
  a.ruse.now = 'walk';
}

// ------------------------------------------------------------ behind the bush

export function creep(w: World, a: Actor, h: number, still: boolean): void {
  const r = a.ruse!;
  a.y = a.foot;
  a.vx = a.vz = 0;
  if (still) return;
  r.t += h;
  const seen = w.watched(a, SCREEN.near) && Math.abs(a.x) < SIDE + 0.2;
  switch (r.now) {
    case 'walk': {
      r.eyed = Math.max(0, r.eyed - h * 0.4);
      if (seen) return now(w, a, 'still', SCREEN.calm);
      const dx = w.buns.x + (0.62 + a.rx * 0.5) * a.side - a.x,
        dz = 0.95 - a.z,
        d = Math.hypot(dx, dz);
      if (d < 0.06) {
        // Here he is, and here are the buns.
        r.out = true;
        w.ev({ t: 'ruse', id: a.id, kind: r.kind, now: 'grab' });
        w.grab(a);
        return;
      }
      if (r.t % (STEPS[0] + STEPS[1]) > STEPS[0]) return;
      const v = pace(w, a, SCREEN) * w.slope(dx);
      a.vx = (dx / d) * v;
      a.vz = (dz / d) * v;
      a.x += a.vx * h;
      a.z += a.vz * h;
      return;
    }
    case 'still':
      if (seen) {
        r.eyed += h;
        r.T = r.t + SCREEN.calm;
      }
      if (r.eyed > SCREEN.hold) now(w, a, 'sneeze', SCREEN.itch);
      else if (r.t >= r.T) now(w, a, 'walk');
      return;
    case 'sneeze':
      if (r.t < r.T) return;
      r.out = true;
      a.face = 'wow';
      now(w, a, 'burst', SCREEN.bare);
      return;
    default:
      if (r.t < r.T) return;
      off(a);
  }
}
/** How fast it goes when it goes. */
function pace(w: World, a: Actor, o: { walk: number; each: number; most: number }): number {
  return Math.min(o.most, o.walk + o.each * (w.like - 1)) * (w.mode === 'lett' ? EASY : 1) * (a.lit > 0.12 ? 0.5 : 1);
}
/** Nothing is left but to run for it. */
function off(a: Actor): void {
  a.phase = 'run';
  a.t = 0;
  a.face = 'laugh';
}
/** Food has knocked the bush out of its hands. */
export function unmask(w: World, a: Actor): void {
  const r = a.ruse!;
  r.out = true;
  a.hurt = 0;
  a.face = 'wow';
  w.sawThrough('screen');
  now(w, a, 'caught', SCREEN.bare);
}

// ------------------------------------------------------------ dead, but not very

/** Hit for good, or so it seems: is this one to have his great moment? Not when it is something that would fell an ox. */
export function dies(w: World, a: Actor, food: Food): boolean {
  if (!ready(a, 'swoon') || stout(food) || food === 'rakett' || food === 'gull' || has(food, 'chili')) return false;
  a.hp = 1;
  now(w, a, 'act');
  w.setGag(a, 'ham', SWOON.act);
  a.face = 'ouch';
  return true;
}
/** He has said what he had to say, and lets go of the rope. */
export function sinks(w: World, a: Actor): void {
  a.rope = null;
  a.phase = 'swoon';
  a.t = 0;
  a.vx = a.vz = 0;
  a.vy = 2.2;
  a.face = 'shut';
  now(w, a, 'drop');
}
/** Down on its side: what was high is wide now. */
function lie(a: Actor, down: boolean): void {
  const [rx, ry, foot] = a.ruse!.body;
  a.rx = down ? (ry + foot) / 2 : rx;
  a.ry = a.foot = down ? rx * 0.92 : 0;
  if (!down) {
    a.ry = ry;
    a.foot = foot;
  }
  a.y = a.foot;
}
export function swoon(w: World, a: Actor, h: number, still: boolean): void {
  const r = a.ruse!;
  if (r.now === 'drop') {
    // Down he goes, round and round and with a hand to his brow. It takes longer than it has to.
    r.t += h;
    const low = r.body[0] * 0.92;
    a.vy = Math.max(a.vy - 15 * h, -SWOON.fall);
    a.y += a.vy * h;
    a.vx = 0.7 * Math.cos(r.t * 4.4) * a.side;
    a.x = clamp(a.x + a.vx * h, -EDGE + 0.4, EDGE - 0.4);
    a.z += (clamp(a.z, -1.5, 0.15) - a.z) * Math.min(1, 3 * h);
    if (a.y > low) return;
    lie(a, true);
    a.vx = a.vy = 0;
    a.side = a.x < 0 ? -1 : 1;
    now(w, a, 'dead', SWOON.lie);
    return;
  }
  a.vx = a.vz = 0;
  if (still) return;
  r.t += h;
  const seen = w.watched(a, SWOON.near);
  switch (r.now) {
    case 'dead':
      // For as long as anybody looks nobody has ever been so dead. (But it tickles.)
      if (seen) {
        r.eyed += h;
        r.T = Math.max(r.T, r.t + SWOON.calm);
      }
      if (r.eyed > SWOON.hold) {
        r.out = true;
        a.face = 'laugh';
        now(w, a, 'caught', SWOON.giggle);
        w.ev({ t: 'laugh', id: a.id });
      } else if (r.t >= r.T) {
        a.face = 'smug';
        now(w, a, 'peep', r.out ? 0.3 : SWOON.peep);
        r.out = true;
      }
      return;
    case 'peep':
      if (seen) return dead(w, a);
      if (r.t >= r.T) now(w, a, 'walk');
      return;
    case 'walk': {
      r.eyed = Math.max(0, r.eyed - h * 0.4);
      if (seen) return dead(w, a);
      const dx = w.buns.x + 0.8 * a.side - a.x,
        dz = 0.95 - a.z,
        d = Math.hypot(dx, dz);
      if (d < 0.06) {
        lie(a, false);
        w.ev({ t: 'ruse', id: a.id, kind: r.kind, now: 'grab' });
        w.grab(a);
        return;
      }
      // Like a caterpillar: a heave, and a rest.
      const v = pace(w, a, SWOON) * 2 * Math.max(0, Math.sin(r.t * 5.5)) ** 0.7;
      a.vx = (dx / d) * v;
      a.vz = (dz / d) * v;
      a.x += a.vx * h;
      a.z += a.vz * h;
      return;
    }
    default:
      if (r.t < r.T) return;
      lie(a, false);
      off(a);
  }
}
function dead(w: World, a: Actor): void {
  a.face = 'shut';
  now(w, a, 'dead', SWOON.calm);
}

// ------------------------------------------------------------ the flag

/** Out with the flag, if it is time. */
export function pleads(w: World, a: Actor): boolean {
  const k = a.ruse?.kind;
  if ((k !== 'truce' && k !== 'bluff') || !ready(a, k) || a.gag || a.y > FLAG.high) return false;
  if (a.aimed < FLAG.aimed && a.y > FLAG.low) return false;
  now(w, a, 'flag');
  w.setGag(a, 'flag', FLAG[k]);
  a.face = k === 'truce' ? 'scared' : 'glad';
  return true;
}
/** It has been waved for long enough. */
export function flagged(w: World, a: Actor): void {
  if (a.ruse!.kind === 'bluff') {
    // Ha ha!
    a.face = 'laugh';
    now(w, a, 'slide');
    w.ev({ t: 'laugh', id: a.id });
    return;
  }
  // Spared: up it goes and home, and will not do it again.
  a.ko = true;
  a.face = 'glad';
  w.points(a, 'spared', 2);
  w.sawThrough('truce');
  w.please(0.07);
  now(w, a, 'climb');
}
/** How fast its rope is paid out (metres a second; less than 0: up it goes). Null: as fast as anybody's. */
export function hauled(a: Actor): number | null {
  return a.ruse?.now === 'climb' ? -FLAG.up : a.ruse?.now === 'slide' ? FLAG.down : null;
}
/** Was the flag out, and to be seen, when this was let go of (`ago` seconds)? */
export const pitiless = (a: Actor, ago: number): boolean =>
  a.ruse?.kind === 'truce' && a.ruse.now === 'flag' && a.ruse.t - ago > FLAG.look;

// ------------------------------------------------------------ cardboard

/** That was no monster. It comes off its string, and sails to the floor. */
export function tear(w: World, a: Actor, dir: number): void {
  a.phase = 'fall';
  a.t = 0;
  a.rope = null;
  a.vx = 3.2 * dir;
  a.vy = 2.6;
  a.side = a.x < 0 ? -1 : 1;
  now(w, a, 'torn');
}
/** Nobody has thrown anything at it: so much for that. */
export function outed(w: World, a: Actor): void {
  w.points(a, 'bluff', 0.5);
  w.sawThrough('card');
  tear(w, a, 0);
}
/** From side to side, like any other sheet of paper. */
export function flutter(w: World, a: Actor, h: number): void {
  const r = a.ruse!,
    E = EDGE - 0.2;
  r.t += h;
  const s = Math.sin(r.t * 4.6);
  a.vy += (-3.1 + 0.9 * Math.abs(s) - a.vy) * Math.min(1, 2.6 * h);
  a.vx *= 1 - 1.6 * h;
  a.x = clamp(a.x + (a.vx + 1.5 * Math.cos(r.t * 4.6) * Math.min(1, r.t * 2)) * h, -E, E);
  a.y += a.vy * h;
  a.angle = 0.42 * s * Math.min(1, r.t * 2);
  if (a.y <= a.foot && a.vy < 0) flop(w, a);
}
/** It stands there for a moment, and then it falls flat on its face. */
export function flop(w: World, a: Actor): void {
  a.phase = 'down';
  a.exit = 'hook';
  a.t = 0;
  a.rope = null;
  a.y = a.foot;
  a.angle = a.vx = a.vy = a.vz = 0;
  now(w, a, 'flop');
}

// ------------------------------------------------------------

/** The time a trick has taken so far, for those who hang on a rope with it. What Abra leaves behind has had its day after a while. */
export function ticks(w: World, a: Actor, h: number): void {
  const r = a.ruse!;
  r.t += h;
  if (r.kind === 'card' && r.now === 'wait' && r.T && r.t > r.T) outed(w, a);
}
/** Knocked off its feet whatever it was up to. What it is worth to have seen through it: that much more, and what one says to that. */
export function foiled(a: Actor, cruel: boolean): { k: number; label: 'bluff' | 'shame' } | null {
  const r = a.ruse;
  if (!r) return null;
  const up = r.now !== 'wait';
  if (a.phase === 'swoon') {
    // It is a whole monster that takes off.
    const y = a.y - a.foot;
    lie(a, false);
    a.y += y;
  }
  delete a.ruse;
  if (cruel) return { k: 0, label: 'shame' };
  return up && (r.kind === 'swoon' || r.kind === 'bluff') ? { k: 2, label: 'bluff' } : null;
}
