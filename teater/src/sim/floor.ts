import { CAST } from '../actors/cast';
import { clamp, lerp } from '../core/math';
import { WING } from './place';
import type { Actor, Stroll } from './types';
import type { World } from './world';

/** Those who come over the floor and not down a rope, and each of them has to be found out: a troll in a box that is
 *  open only now and then, a diva who makes all the others hurry for as long as she sings, and three acrobats on each
 *  other's shoulders. They cross the stage from side to side, a little nearer every time, and stop on the way. */

/** Where they stop: on the side they came from (more than 0) or the other one, and how far in. The next stop is the buns. */
const STOPS = [
  [1.45, -1.9],
  [-1.3, -1.15],
  [1.6, -0.35],
] as const;
/** How fast they walk, next to somebody on a rope, and at most (metres a second). */
const WALK = { eskil: 1.15, aria: 0.9, lodden: 0.72 } as const,
  FASTEST = 2.3;
/** What they do when they stop (seconds; in Lett it is `EASY` times as long): gather themselves, and do it. */
const NUMBER = { eskil: [0.6, 1.7], aria: [0.75, 3.2], lodden: [0, 0.55] } as const,
  EASY = 1.5;
/** Somebody has knocked: so soon he is up to see who it was, and so long he looks. */
const KNOCKED = [0.2, 1.6] as const;
/** How much faster all the others come down while she sings. */
export const TEMPO = 1.8;
/** The troll: the middle of what can be hit above the floor, and half its height, with the lid shut and with him out of
 *  the box; and how long it takes him to get there (seconds). */
const SHUT = [0.67, 0.55] as const,
  OUT = [2.02, 0.64] as const,
  UP = 0.13;
/** From the feet of one acrobat to the feet of the next, and how far each sways further out than the one below. */
const SHOULDER = 1.22,
  SWAY = 0.055;

export const strolls = (a: Actor): a is Actor & { stroll: Stroll } => !!a.stroll;
type Walker = keyof typeof WALK;
const who = (a: Actor): Walker => a.kind as Walker;

/** In from the wings. */
export function stride(a: Actor, x: number): void {
  a.side = x < 0 ? -1 : 1;
  a.phase = 'stroll';
  a.rope = null;
  a.x = (WING + 0.2) * a.side;
  a.z = STOPS[0][1];
  a.stroll = { now: 'walk', t: 0, T: 0, leg: 0, x: STOPS[0][0] * a.side, z: STOPS[0][1], on: 0, out: 0 };
  shape(a, 0);
  a.y = a.foot;
}
/** What there is to hit: the box, or whoever looks out of it. */
function shape(a: Actor, k: number): void {
  if (a.kind !== 'eskil') return;
  a.stroll!.out = k;
  a.foot = lerp(SHUT[0], OUT[0], k) * a.size;
  a.ry = lerp(SHUT[1], OUT[1], k) * a.size;
}
/** Already out of the box, or half way over the floor: on its feet like anybody else who has a bun to run with. */
export function unpack(a: Actor): void {
  if (a.kind !== 'eskil' && a.kind !== 'aria') return;
  a.stroll = { now: 'walk', t: 0, T: 0, leg: STOPS.length, x: 0, z: 0, on: 0, out: 0 };
  shape(a, 1);
}
/** Nothing gets at him in there but what is heavy. */
export const shut = (a: Actor): boolean => a.kind === 'eskil' && !a.ko && a.frozen <= 0 && a.stroll!.out < 0.5;
/** Is this one singing just now? */
export const sings = (a: Actor): boolean => a.stroll?.now === 'on' && a.kind === 'aria' && !a.ko;

function now(a: Actor, what: Stroll['now'], T: number): void {
  const s = a.stroll!;
  s.now = what;
  s.t = 0;
  s.T = T;
  a.vx = a.vz = 0;
}
function gather(w: World, a: Actor, [ready, on]: readonly [number, number] = NUMBER[who(a)]): void {
  const k = w.mode === 'lett' ? EASY : 1;
  now(a, 'wind', ready * k);
  a.stroll!.on = on * k;
  a.yaw = 0;
  if (a.kind === 'eskil') w.setGag(a, 'crank', ready * k);
  if (a.kind === 'aria') {
    w.setGag(a, 'breath', ready * k);
    a.face = 'wow';
  }
}
/** So far from the middle of the plate one stands to take a bun. */
const beside = (a: Actor): number => 0.62 + a.rx * 0.5;
/** On to the next stop. */
function on(w: World, a: Actor): void {
  const s = a.stroll!,
    to = STOPS[++s.leg];
  now(a, 'walk', 0);
  a.gag = null;
  a.face = w.dice.pick(CAST[a.kind].moods);
  if (to) {
    s.x = to[0] * a.side + w.dice.f(-0.2, 0.2);
    s.z = to[1];
  } else {
    s.x = w.buns.x + beside(a) * (a.x < w.buns.x ? -1 : 1);
    s.z = 0.95;
  }
}

export function stroll(w: World, a: Actor, h: number, still: boolean): void {
  const s = a.stroll!,
    up = a.gag === 'boo';
  if (a.kind === 'eskil') shape(a, clamp(s.out + ((up ? 1 : -1) * h) / UP));
  a.y = a.foot;
  if (still || (a.tower && w.actors.some((o) => o.tower === a.tower && o.frozen > 0))) {
    a.vx = a.vz = 0;
    // The gong puts an end to any song.
    if (a.kind === 'aria' && s.now !== 'walk' && w.hush > 0) now(a, 'rest', 0.6);
    return;
  }
  s.t += h;
  if (s.now === 'walk') {
    // (The buns may be on their way somewhere else by now.)
    const last = s.leg >= STOPS.length;
    if (last) s.x = w.buns.x + beside(a) * (a.x < w.buns.x ? -1 : 1);
    const dx = s.x - a.x,
      dz = s.z - a.z,
      d = Math.hypot(dx, dz),
      v = Math.min(FASTEST, w.pace(a) * WALK[who(a)]) * w.slope(dx);
    a.yaw = clamp(dx * 1.4, -0.75, 0.75);
    if (d > v * h + 0.01) {
      a.vx = (dx / d) * v;
      a.vz = (dz / d) * v;
      a.x += a.vx * h;
      a.z += a.vz * h;
      return;
    }
    a.x = s.x;
    if (!last) gather(w, a);
    else {
      if (a.tower) dismount(w, a);
      if (a.kind === 'eskil') shape(a, 1);
      a.vz = 0;
      w.grab(a);
    }
    return;
  }
  if (s.t < s.T) return;
  if (s.now !== 'wind') {
    on(w, a);
    return;
  }
  now(a, 'on', s.on);
  if (a.kind === 'eskil') {
    w.setGag(a, 'boo', s.on);
    a.face = w.dice.pick(['tease', 'laugh', 'smug'] as const);
  }
  if (a.kind === 'aria') {
    w.setGag(a, 'sing', s.on);
    a.face = 'scream';
  }
}

/** Food on the lid: he has to see who that was. Says whether it was the first knock. */
export function knock(w: World, a: Actor): boolean {
  const s = a.stroll!;
  if (s.now === 'wind' && s.T <= KNOCKED[0] * EASY) return false;
  gather(w, a, KNOCKED);
  s.leg--; // (he still has to get to where he was going)
  return true;
}
/** Hit, and still on its feet: that is the end of this number. Says whether it stopped a song. */
export function interrupt(w: World, a: Actor): boolean {
  const song = sings(a) || a.gag === 'breath',
    s = a.stroll!;
  if (s.now === 'walk') s.leg--;
  now(a, 'rest', a.kind === 'aria' ? 1.1 : 0.45);
  a.gag = null;
  if (song) w.setGag(a, 'cough', 1.0);
  a.face = 'ouch';
  return song;
}
/** Knocked off its feet: from now on it turns about its own middle. */
export function unbox(a: Actor): void {
  if (a.kind !== 'eskil') return;
  const mid = 1.09 * a.size;
  a.y += mid - a.foot;
  a.foot = mid;
  a.ry = 0.85 * a.size;
}

// ------------------------------------------------------------ the acrobats

/** The one on top of somebody goes where that one goes, and a little further out. */
export function shoulders(w: World, a: Actor, h: number): void {
  const b = w.find(a.under!);
  if (!b || b.ko || b.tower !== a.tower) {
    a.phase = 'hop';
    a.under = a.tower = 0;
    a.b = 1;
    a.vy = 0;
    return;
  }
  let n = 1;
  for (let o = b; o.under; n++) {
    const q = w.find(o.under);
    if (!q) break;
    o = q;
  }
  const x = b.x + Math.sin(w.time * 2.4 + a.tower! * 1.7 - n * 0.35) * SWAY * n - clamp(b.vx, -2, 2) * 0.035 * n,
    y = b.y - b.foot + SHOULDER * a.size + a.foot;
  a.vx = clamp((x - a.x) / h, -4, 4);
  a.vy = 0;
  a.x = x;
  a.y = y;
  a.z = b.z - 0.02;
  a.yaw = b.yaw * 0.6;
}
/** They are there: down they jump, each to its own side, and all three are after the buns. */
function dismount(w: World, a: Actor): void {
  let s = a.x < 0 ? -1 : 1;
  for (const o of w.actors)
    if (o.tower === a.tower) {
      if (o !== a) {
        o.phase = 'hop';
        o.t = 0;
        o.b = 1;
        o.vx = (s = -s) * 1.9;
        o.vy = 4;
        o.face = 'laugh';
      }
      o.under = 0;
    }
  for (const o of w.actors) if (o !== a && o.tower === a.tower) o.tower = 0;
  a.tower = 0;
}
