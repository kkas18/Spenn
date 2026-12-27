import type { Creature } from '../actors/models';
import type { Antic } from './silly';
import { loud, RATE, type Word } from './synth';

/** Sounds somebody has made with a mouth of their own, for the monsters to use. They are kept on this phone, and
 *  nowhere else. */

/** What there is to record. */
export type Slot = 'laugh' | 'ouch' | 'burp';
export const SLOTS: readonly Slot[] = ['laugh', 'ouch', 'burp'];
/** Whose voice it is: one of them, or all of those who have none of their own. */
export type Whose = Creature | '*';
export type OwnKey = `${Whose}:${Slot}`;
export const ownKey = (who: Whose, s: Slot): OwnKey => `${who}:${s}`;

/** All of them, as they are played. */
export class Voices {
  private all = new Map<OwnKey, Float32Array>();
  /** Something is new, or gone (null). */ changed: (k: OwnKey, a: Float32Array | null) => void = () => {};
  get(k: OwnKey): Float32Array | undefined {
    return this.all.get(k);
  }
  set(k: OwnKey, a: Float32Array | null): void {
    if (a) this.all.set(k, a);
    else this.all.delete(k);
    this.changed(k, a);
  }
  get keys(): OwnKey[] {
    return [...this.all.keys()];
  }
  /** What this one has for it: a sound of its own, or the one that is for everybody. */
  of(c: Creature, s: Slot): OwnKey | null {
    return [ownKey(c, s), ownKey('*', s)].find((k) => this.all.has(k)) ?? null;
  }
}

/** What is heard instead of what they say, and how often: not every little giggle. */
export const INSTEAD: Partial<Record<Word | Antic, readonly [Slot, number]>> = {
  laugh: ['laugh', 1],
  tease: ['laugh', 0.6],
  giggle: ['laugh', 0.6],
  ouch: ['ouch', 1],
  fall: ['ouch', 1],
};
/** How fast somebody with so high a voice plays it: deep and slow, or like a mouse, but always so that one knows oneself. */
export const tone = (pitch: number): number => Math.max(0.72, Math.min(1.45, pitch ** 0.45));

/** The longest sound (seconds), … */
export const LONGEST = 2.4;
/** … and the shortest. */
const SHORTEST = 0.07,
  /** A finger on the glass is heard as well: what comes this soon is left out (seconds). */ TAP = 0.12,
  /** Quieter than this is nobody (part of full strength). */ NOBODY = 0.004,
  /** No voice is as even as this. */ STEADY = 1.6,
  /** How it is cut in pieces to find where it begins (samples). */ BIT = Math.round(RATE / 100);

/** The same without what is deeper than this (Hz), so many times over. */
function without(a: Float32Array, deep: number, times: number): Float32Array {
  const o = Float32Array.from(a),
    r = Math.exp((-2 * Math.PI * deep) / RATE);
  for (; times > 0; times--) {
    let was = 0,
      y = 0;
    for (let i = 0; i < o.length; i++) {
      const x = o[i]!;
      y = r * (y + x - was);
      was = x;
      o[i] = y;
    }
  }
  return o;
}

/** Out of all the microphone has heard, the one sound that was meant: without the rumble, with nothing before it and nothing
 *  after it, and as loud as the others on the stage. Null: there was nobody there. */
export function tidy(heard: Float32Array, stopped = false): Float32Array | null {
  // Away with what is deeper than a voice: wind, a bus, a hand on the phone. (To find it, away with the hum of a fridge as well.)
  const a = without(heard, 85, 2),
    b = without(a, 160, 3);
  const first = Math.ceil((TAP * RATE) / BIT),
    n = Math.floor(a.length / BIT) - (stopped ? Math.ceil((TAP * RATE) / BIT) : 0),
    e: number[] = [];
  for (let k = first; k < n; k++) {
    let s = 0;
    for (let i = k * BIT; i < (k + 1) * BIT; i++) s += b[i]! * b[i]!;
    e.push(Math.sqrt(s / BIT));
  }
  if (e.length < 3) return null;
  const order = [...e].sort((p, q) => p - q),
    part = (k: number): number => order[Math.floor(order.length * k)]!,
    quiet = part(0.15),
    top = part(0.97);
  // (Something that is there all the time and never louder or quieter is a fan, or a car.)
  if (top < NOBODY || top < part(0.1) * STEADY) return null;
  // Somebody who fills all of it leaves no quiet to go by: then a third of the loudest will do.
  const over = Math.max(Math.min(quiet * 2.5, top * 0.35), top * 0.07, NOBODY * 0.5),
    /** One knock is not a voice: three of five have to be there. */
    there = (k: number, way: number): boolean =>
      e[k]! > over && [1, 2, 3, 4].filter((d) => (e[k + d * way] ?? 0) > over).length >= 2;
  let from = 0,
    to = e.length - 1;
  while (from < to && !there(from, 1)) from++;
  while (to > from && !there(to, -1)) to--;
  if ((to - from) * BIT < SHORTEST * RATE) return null;
  const s = Math.max(0, (first + from - 2) * BIT),
    end = Math.min(a.length, (first + to + 8) * BIT, s + Math.round(LONGEST * RATE)),
    o = loud(a.slice(s, end)),
    fade = Math.min(o.length >> 1, Math.round(RATE * 0.05));
  for (let i = 0; i < 90; i++) o[i]! *= i / 90;
  for (let i = 0; i < fade; i++) o[o.length - 1 - i]! *= i / fade;
  return o;
}

/** How it looks: so many bars, each as high as it is loud there, 0..1. */
export function shape(a: Float32Array, bars: number): number[] {
  const o = Array.from({ length: bars }, (_, k) => {
      let p = 0;
      for (let i = Math.floor((k * a.length) / bars); i < ((k + 1) * a.length) / bars; i++)
        p = Math.max(p, Math.abs(a[i]!));
      return p;
    }),
    top = Math.max(...o, 1e-6);
  return o.map((p) => p / top);
}
