import {
  band,
  bell,
  level,
  loud,
  mix,
  noise,
  RATE,
  reseed,
  rnd,
  say,
  type Say,
  type Vowel,
  voice,
  crowd,
} from './synth';
import { EIGHTH, SONG, TUNE } from './tune';

/** The silly half of what is heard: sneezes, hiccups, giggles and talk that means nothing, and the odd things a small
 *  theatre keeps in a drawer for when somebody falls on his behind. Pure arithmetic, as in synth.ts. */

export type Antic =
  | 'chat'
  | 'giggle'
  | 'hic'
  | 'sniff'
  | 'sneeze'
  | 'yawn'
  | 'snore'
  | 'strain'
  | 'ham'
  | 'plead'
  | 'whee'
  | 'rasp'
  | 'hum'
  | 'uhoh'
  | 'relief'
  | 'taunt';
type P = [number, number];
type V = [number, Vowel];
const VOWELS = ['a', 'æ', 'e', 'i', 'o', 'u', 'ø'] as const;

/** Syllable after syllable: when, how long, how high (times its own pitch, from and to), how loud, the vowel, and what is before it: the lips
 *  shut (m), a puff of air (h), or nothing. */
type Bit = readonly [number, number, number, number, number, Vowel, ('m' | 'h' | '')?];
function talk(dur: number, b: number, bits: readonly Bit[], more: Partial<Say>): Float32Array {
  const f: P[] = [],
    a: P[] = [[0, 0]],
    h: P[] = [],
    v: V[] = [];
  for (const [t, d, p, q, g, w, c = ''] of bits) {
    const on = c === 'm' ? 0.035 : 0.012;
    f.push([t, b * p * (c === 'm' ? 0.94 : 1)], [t + on, b * p], [t + d, b * q]);
    if (c === 'm') {
      a.push([t + 0.004, 0.24 * g], [t + on, 0.34 * g], [t + on + 0.018, g]);
      v.push([t, 'm'], [t + on, 'm'], [t + on + 0.024, w]);
    } else {
      a.push([t + 0.004, c === 'h' ? 0.3 * g : 0.1 * g], [t + 0.03, g]);
      v.push([t, w]);
    }
    h.push([t, c === 'h' ? 0.95 : 0.12], [t + 0.045, 0.1], [t + d * 0.8, 0.14], [t + d, c === 'h' ? 0.9 : 0.2]);
    a.push([t + d * 0.72, g * 0.8], [t + d, 0.03 * g]);
    v.push([t + d, w]);
  }
  a.push([dur, 0]);
  return voice({ dur, f0: f, amp: a, breath: h, says: v, ...more });
}

/** `p` is how high it speaks (1 = 200 Hz), `growl` how rough it is. */
export function antic(w: Antic, p: number, growl: number, take = 0): Float32Array {
  reseed(4001 + Math.round(p * 100) * 37 + take * 1013 + w.charCodeAt(0) * 91 + w.length * 13);
  const b = 200 * p,
    head = 0.72 + 0.38 * Math.min(1.9, p) ** 0.9,
    q = { growl, head },
    j = 1 + (rnd() - 0.5) * 0.12;
  switch (w) {
    case 'chat': {
      // A remark (falls at the end), a question (rises), and something very important (all of it high).
      const n = 4 + Math.floor(rnd() * 2),
        bits: Bit[] = [];
      let t = 0;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1),
          last = i === n - 1,
          d = last ? 0.2 + rnd() * 0.07 : 0.1 + rnd() * 0.05,
          tune =
            take % 3 === 0 ? 1.5 - 0.5 * u : take % 3 === 1 ? 1.05 + 0.75 * u * u : 1.7 - 0.25 * Math.abs(2 * u - 1),
          k = tune * (0.88 + 0.26 * rnd());
        bits.push([
          t,
          d,
          k,
          k * (last ? (take % 3 === 1 ? 1.45 : 0.68) : 0.92 + rnd() * 0.16),
          0.75 + 0.25 * rnd(),
          VOWELS[Math.floor(rnd() * 7)]!,
          rnd() < 0.72 ? 'm' : rnd() < 0.4 ? 'h' : '',
        ]);
        t += d + (rnd() < 0.2 ? 0.05 : 0.012);
      }
      return talk(t + 0.02, b * j, bits, { ...q, growl: growl * 0.7, vib: [6, 0.012] });
    }
    case 'giggle': {
      // Behind a hand: quick, high, and through the nose.
      const n = 6 + take,
        bits: Bit[] = Array.from({ length: n }, (_, i): Bit => {
          const k = (take ? 1.9 + 0.09 * i : 2.25 - 0.1 * i) * (0.97 + 0.06 * rnd());
          return [i * 0.082, 0.07, k, k * 0.88, 0.95 - 0.07 * i, take ? 'i' : 'e', 'h'];
        });
      return talk(n * 0.082 + 0.03, b * j, bits, { ...q, growl: growl * 0.35, vib: [0, 0] });
    }
    case 'hic':
      return voice({
        dur: 0.2,
        f0: [
          [0, b * 1.15],
          [0.05, b * 1.9 * j],
          [0.13, b * (take ? 3.2 : 2.7)],
          [0.19, b * 2.2],
        ],
        amp: [
          [0, 0],
          [0.01, 0.7],
          [0.1, 1],
          [0.128, 0.9],
          [0.14, 0.05],
          [0.2, 0],
        ],
        breath: [
          [0, 0.5],
          [0.04, 0.08],
          [0.12, 0.1],
          [0.14, 1],
        ],
        says: [
          [0, 'i'],
          [0.13, 'i'],
          [0.2, 'm'],
        ],
        ...q,
        growl: growl * 0.3,
        drive: 2.2,
      });
    case 'sniff': {
      // Aah … aaah … AAAAH …
      const f: P[] = [],
        a: P[] = [[0, 0]],
        h: P[] = [];
      for (let i = 0; i < 3; i++) {
        const t = i * 0.34;
        f.push([t, b * (1 + 0.28 * i)], [t + 0.28, b * (1.35 + 0.42 * i) * j]);
        a.push([t + 0.05, 0.4 + 0.16 * i], [t + 0.24, 0.6 + 0.2 * i], [t + 0.31, 0.04]);
        h.push([t, 0.95], [t + 0.2, 0.55 - 0.1 * i], [t + 0.32, 1]);
      }
      a.push([1.03, 0]);
      return voice({
        dur: 1.04,
        f0: f,
        amp: a,
        breath: h,
        says: [
          [0, 'ø'],
          [0.5, 'æ'],
          [1, 'a'],
        ],
        ...q,
        vib: [13, 0.05],
      });
    }
    case 'sneeze': {
      // … TSJU! And the rest of it through the nose.
      const s = noise(
        0.62,
        (t) => (t < 0.012 ? t / 0.012 : Math.exp(-(t - 0.012) / 0.055)) + 0.16 * Math.exp(-(((t - 0.36) / 0.07) ** 2)),
      );
      band(s, (t) => 3400 * Math.exp(-t * 3) * Math.min(1.35, 0.7 + 0.35 * p), 0.55);
      const u = voice({
        dur: 0.5,
        f0: [
          [0, b * 2.5 * j],
          [0.1, b * 1.9],
          [0.4, b * 0.8],
        ],
        amp: [
          [0, 0],
          [0.02, 0.9],
          [0.16, 1],
          [0.42, 0],
        ],
        breath: [
          [0, 0.8],
          [0.08, 0.2],
          [0.4, 0.6],
        ],
        says: [
          [0, 'i'],
          [0.12, 'u'],
          [0.4, 'u'],
        ],
        ...q,
        drive: 2.8,
      });
      return loud(
        level(
          mix(0.62, [
            [level(s, 1), 0, 0.8],
            [u, 0.035, 1.2],
          ]),
          1,
        ),
      );
    }
    case 'yawn':
      return voice({
        dur: 1.45,
        f0: [
          [0, b * 0.85],
          [0.45, b * 1.75 * j],
          [0.8, b * 1.5],
          [1.4, b * 0.62],
        ],
        amp: [
          [0, 0],
          [0.2, 0.55],
          [0.55, 1],
          [1.0, 0.7],
          [1.24, 0.12],
          [1.28, 0.5],
          [1.44, 0],
        ],
        breath: [
          [0, 1],
          [0.3, 0.55],
          [0.7, 0.3],
          [1.4, 0.8],
        ],
        says: [
          [0, 'ø'],
          [0.35, 'a'],
          [0.85, 'a'],
          [1.15, 'o'],
          [1.24, 'm'],
          [1.3, 'a'],
          [1.44, 'm'],
        ],
        ...q,
        growl: growl * 0.5,
        vib: [4, 0.03],
      });
    case 'snore': {
      // In with a saw, out with a whistle.
      const a = say('snore', p * 0.95 + 0.08, 0.9),
        n = Math.floor(0.42 * RATE),
        o = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        ph += (2 * Math.PI * (900 + 500 * p + 420 * Math.sin(t * 3.0) - 260 * t)) / RATE;
        o[i] = Math.sin(ph) * Math.sin(Math.PI * t) ** 1.3;
      }
      return loud(
        level(
          mix(1.16, [
            [a, 0, 1],
            [level(o, 1), 0.68, 0.22],
          ]),
          1,
        ),
      );
    }
    case 'strain': {
      const f: P[] = [],
        a: P[] = [[0, 0]];
      for (let i = 0; i < 9; i++) {
        const t = i * 0.08;
        f.push([t, b * (0.95 + 0.075 * i) * (i % 2 ? 1.06 : 0.97)]);
        a.push([t + 0.02, 0.55 + 0.05 * i], [t + 0.06, 0.4 + 0.05 * i]);
      }
      a.push([0.72, 0.9], [0.76, 0]);
      return voice({
        dur: 0.77,
        f0: f,
        amp: a,
        breath: [[0, 0.2]],
        says: [
          [0, 'm'],
          [0.3, 'ø'],
          [0.75, 'i'],
        ],
        ...q,
        growl: Math.min(1, growl + 0.45),
        vib: [21, 0.05],
        drive: 3,
      });
    }
    case 'ham':
      // Aaah! Åååh … and a last little «blæ».
      return voice({
        dur: 1.72,
        f0: [
          [0, b * 1.5],
          [0.12, b * 2.3 * j],
          [0.42, b * 2.0],
          [0.5, b * 1.45],
          [0.62, b * 1.85],
          [0.95, b * 1.55],
          [1.05, b * 1.1],
          [1.3, b * 0.92],
          [1.42, b * 0.8],
          [1.5, b * 1.0],
          [1.7, b * 0.55],
        ],
        amp: [
          [0, 0],
          [0.03, 0.9],
          [0.36, 1],
          [0.47, 0.12],
          [0.56, 0.9],
          [0.9, 0.85],
          [1.02, 0.12],
          [1.1, 0.7],
          [1.32, 0.3],
          [1.4, 0.02],
          [1.46, 0.7],
          [1.6, 0.5],
          [1.71, 0],
        ],
        breath: [
          [0, 0.4],
          [0.06, 0.08],
          [0.44, 0.6],
          [0.55, 0.12],
          [1.0, 0.7],
          [1.1, 0.25],
          [1.4, 0.9],
          [1.5, 0.3],
        ],
        says: [
          [0, 'a'],
          [0.4, 'a'],
          [0.52, 'o'],
          [0.95, 'o'],
          [1.08, 'u'],
          [1.38, 'm'],
          [1.44, 'm'],
          [1.5, 'æ'],
          [1.7, 'æ'],
        ],
        ...q,
        growl: growl * 0.6,
        vib: [7, 0.055],
        drive: 2,
      });
    case 'plead':
      // No, no, no, no …
      return talk(
        0.98,
        b * j,
        [
          [0, 0.17, 1.9, 1.7, 0.9, 'æ', 'm'],
          [0.21, 0.15, 2.05, 1.8, 1, 'æ', 'm'],
          [0.4, 0.15, 1.85, 1.6, 0.9, 'æ', 'm'],
          [0.6, 0.35, 1.7, 1.05, 0.85, 'e', 'm'],
        ],
        { ...q, growl: growl * 0.4, vib: [9.5, 0.05] },
      );
    case 'whee':
      return voice({
        dur: 1.0,
        f0: [
          [0, b * 1.3],
          [0.16, b * 2.7 * j],
          [0.55, b * 2.45],
          [0.96, b * 1.5],
        ],
        amp: [
          [0, 0],
          [0.05, 0.8],
          [0.6, 1],
          [0.99, 0],
        ],
        breath: [
          [0, 0.25],
          [0.2, 0.08],
          [0.9, 0.3],
        ],
        says: [
          [0, 'u'],
          [0.12, 'i'],
          [0.98, 'i'],
        ],
        ...q,
        growl: growl * 0.5,
        vib: [7.5, 0.03],
      });
    case 'rasp': {
      // The tongue out, and blow.
      const dur = 0.66,
        n = Math.floor(dur * RATE),
        o = new Float32Array(n);
      let ph = 0,
        lp = 0,
        hp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / RATE,
          u = t / dur,
          f = (27 + 9 * p) * (1.15 - 0.45 * u + 0.12 * Math.sin(t * 41)) * (1 + (rnd() - 0.5) * 0.3);
        ph = (ph + f / RATE) % 1;
        const flap = ph < 0.34 ? Math.sin((Math.PI * ph) / 0.34) ** 0.7 : 0.02;
        const x = flap * ((rnd() * 2 - 1) * 0.85 + Math.sin(2 * Math.PI * (210 + 90 * p) * t) * 0.6);
        lp += (x - lp) * (0.34 + 0.16 * p);
        hp += (lp - hp) * 0.05;
        o[i] = (lp - hp) * Math.min(1, t * 50) * Math.min(1, (1 - u) * 5);
      }
      return loud(level(o, 1));
    }
    case 'hum': {
      // Dum di dum. Who, me?
      const tune = [
          [1.5, 1.26, 1.5, 1.68, 1.26],
          [1.26, 1.5, 1.68, 1.5, 1.0],
          [1.68, 1.5, 1.26, 1.5, 1.89],
        ][Math.floor(rnd() * 3)]!,
        len = [0.18, 0.13, 0.18, 0.13, 0.34];
      let t = 0;
      const bits = tune.map((k, i): Bit => {
        const c: Bit = [t, len[i]!, k, k * (i === 4 ? 0.98 : 1), 0.85, i % 2 ? 'i' : 'u', 'm'];
        t += len[i]! + 0.05;
        return c;
      });
      return talk(t, b, bits, { ...q, growl: growl * 0.25, vib: [6, 0.02] });
    }
    case 'uhoh':
      return talk(
        0.5,
        b * j,
        [
          [0, 0.13, 1.75, 1.65, 1, 'a'],
          [0.19, 0.3, 1.25, 1.05, 0.95, 'o'],
        ],
        { ...q, growl: growl * 0.5, vib: [8, 0.02] },
      );
    case 'taunt':
      // Nyah nyah nyah, nyah nyah nyah: through the nose, and very nearly in tune.
      return talk(
        SONG + 0.03,
        b * j,
        TUNE.map(([at, long, up], i): Bit => {
          const k = 1.7 * 2 ** ((up + (rnd() - 0.5) * 0.36) / 12),
            last = i === TUNE.length - 1;
          return [
            at * EIGHTH,
            long * EIGHTH * (long > 1 ? 0.94 : 0.86),
            k * 0.97,
            k * (last ? 0.94 : 1),
            long > 1 ? 1 : 0.88,
            'æ',
            'm',
          ];
        }),
        { ...q, growl: growl * 0.3, vib: [6.4, 0.016], drive: 2 },
      );
    case 'relief':
      // Puh!
      return voice({
        dur: 0.6,
        f0: [
          [0, b * 1.6],
          [0.14, b * 1.4 * j],
          [0.55, b * 0.75],
        ],
        amp: [
          [0, 0],
          [0.02, 0.9],
          [0.12, 1],
          [0.3, 0.6],
          [0.59, 0],
        ],
        breath: [
          [0, 1],
          [0.05, 0.35],
          [0.25, 0.7],
          [0.55, 1],
        ],
        says: [
          [0, 'm'],
          [0.03, 'u'],
          [0.3, 'ø'],
          [0.6, 'u'],
        ],
        ...q,
        growl: growl * 0.4,
      });
  }
}

// ------------------------------------------------------------------ out of the drawer

/** Teeth through a crust: they meet, and it crackles. */
export function chomp(take = 0): Float32Array {
  reseed(7001 + take * 59);
  const dur = 0.34,
    n = Math.floor(dur * RATE),
    o = new Float32Array(n),
    snap = noise(0.05, (t) => Math.exp(-t / 0.007));
  band(snap, () => 1500 + 260 * take, 0.5);
  // The crumbs that spring: each its own little click.
  const bits = 15 + 4 * take;
  for (let k = 0; k < bits; k++) {
    const at = Math.floor((0.012 + 0.2 * rnd() ** 1.6) * RATE),
      f = 1700 + rnd() * 3300,
      g = (0.3 + 0.7 * rnd()) * (1 - at / n),
      len = Math.floor(RATE * (0.004 + 0.007 * rnd()));
    for (let i = 0; i < len * 4 && at + i < n; i++)
      o[at + i]! += Math.sin((2 * Math.PI * f * i) / RATE) * Math.exp(-i / len) * g * 0.75;
  }
  // And the soft of it, giving way.
  const dough = noise(0.26, (t) => Math.sin(Math.PI * Math.min(1, t / 0.24)) ** 2);
  band(dough, (t) => 620 - 1300 * t, 0.42);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    ph += (2 * Math.PI * (175 - 330 * Math.min(t, 0.2))) / RATE;
    o[i] = o[i]! + Math.sin(ph) * Math.exp(-t / 0.045) * Math.min(1, t * 700) * 0.85;
  }
  return loud(
    level(
      mix(dur, [
        [level(snap, 1), 0, 0.9],
        [o, 0, 0.8],
        [level(dough, 1), 0.03, 0.34],
      ]),
      1,
    ),
    0.2,
  );
}
/** The mouth full, and shut, and very pleased. */
export function nom(take = 0): Float32Array {
  reseed(7103 + take * 83);
  const steps = [
      [1.18, 1.36, 1.24, 1.02],
      [1.0, 1.26, 1.5, 1.12],
      [1.42, 1.18, 1.3, 0.94],
    ][take % 3]!,
    b = 176,
    beat = 0.17,
    dur = steps.length * beat + 0.08,
    parts: [Float32Array, number, number][] = [];
  steps.forEach((k, i) => {
    const wet = noise(0.07, (t) => Math.exp(-t / 0.016) * Math.min(1, t * 400));
    band(wet, (t) => 1150 + 5200 * t + 240 * i, 0.3);
    parts.push([
      voice({
        dur: beat,
        f0: [
          [0, b * k * 0.9],
          [0.06, b * k],
          [beat, b * k * 0.88],
        ],
        amp: [
          [0, 0],
          [0.025, 0.8],
          [0.07, 1],
          [0.13, 0.5],
          [beat - 0.005, 0],
        ],
        breath: [[0, 0.1]],
        says: [
          [0, 'm'],
          [0.05, 'm'],
          [0.085, i % 2 ? 'o' : 'ø'],
          [0.13, 'm'],
        ],
        growl: 0.35,
        head: 0.95,
      }),
      i * beat,
      1,
    ]);
    parts.push([level(wet, 1), i * beat + 0.07, 0.3]);
  });
  return loud(level(mix(dur, parts), 1), 0.2);
}
/** After a whole bun: a long one, one that had to be fetched, one that asks a question, and one with a tune in it. */
export function belch(take = 0): Float32Array {
  reseed(7207 + take * 47);
  const low = 96,
    roll = (
      dur: number,
      f: readonly P[],
      says: readonly V[],
      amp: readonly P[] = [
        [0, 0],
        [0.03, 1],
        [dur * 0.55, 0.9],
        [dur * 0.85, 0.75],
        [dur - 0.01, 0],
      ],
      /** With this much of a tone in it (0 .. 1). */ clear = 0,
    ): Float32Array =>
      voice({
        dur,
        f0: f.map(([t, k]): P => [t, k * low]),
        amp: [...amp],
        breath: [
          [0, 0.2 - 0.12 * clear],
          [dur, 0.45 - 0.3 * clear],
        ],
        says: [...says],
        growl: 1 - 0.55 * clear,
        head: 0.8,
        vib: [27, 0.15 - 0.105 * clear],
        drive: 3.4,
      });
  switch (take % 4) {
    case 0:
      return loud(
        roll(
          1.15,
          [
            [0, 0.8],
            [0.12, 1.25],
            [0.5, 0.95],
            [0.8, 1.15],
            [1.14, 0.6],
          ],
          [
            [0, 'u'],
            [0.12, 'o'],
            [0.45, 'æ'],
            [0.8, 'ø'],
            [1.1, 'u'],
          ],
        ),
        0.24,
      );
    case 1:
      // (Something small first, and a breath.)
      return loud(
        mix(1.02, [
          [
            roll(
              0.13,
              [
                [0, 1.3],
                [0.12, 1.8],
              ],
              [
                [0, 'ø'],
                [0.12, 'u'],
              ],
            ),
            0,
            0.55,
          ],
          [
            roll(
              0.74,
              [
                [0, 0.9],
                [0.1, 1.5],
                [0.4, 1.05],
                [0.73, 0.55],
              ],
              [
                [0, 'o'],
                [0.1, 'a'],
                [0.5, 'o'],
                [0.72, 'u'],
              ],
            ),
            0.27,
            1,
          ],
        ]),
        0.24,
      );
    case 2:
      return loud(
        roll(
          0.78,
          [
            [0, 0.8],
            [0.2, 1.0],
            [0.5, 1.35],
            [0.77, 2.5],
          ],
          [
            [0, 'o'],
            [0.3, 'ø'],
            [0.55, 'e'],
            [0.75, 'i'],
          ],
        ),
        0.24,
      );
    default: {
      // The end of what it has been singing.
      const beat = 0.19,
        notes = TUNE.slice(2);
      return loud(
        mix(
          6 * beat + 0.08,
          notes.map(([at, long, up]): [Float32Array, number, number] => {
            const d = long * beat * 0.94,
              k = 1.55 * 2 ** (up / 12);
            return [
              roll(
                d,
                [
                  [0, k * 0.92],
                  [0.04, k],
                  [d, k * (long > 1 ? 0.9 : 1)],
                ],
                [
                  [0, 'o'],
                  [d * 0.4, 'ø'],
                  [d, 'o'],
                ],
                undefined,
                1,
              ),
              (at - 2) * beat,
              1,
            ];
          }),
        ),
        0.24,
      );
    }
  }
}

/** Beans. */
export function toot(take = 0): Float32Array {
  reseed(5003 + take * 71);
  const [dur, f0, bend, flap] = (
      [
        [0.62, 118, -0.5, 0.1],
        [0.36, 172, 0.7, 0.05],
        [0.98, 96, -0.25, 0.42],
        [0.24, 236, 1.1, 0.02],
      ] as const
    )[take % 4]!,
    n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  let ph = 0,
    lp = 0,
    hp = 0,
    a1 = 0,
    a2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      u = t / dur,
      f = f0 * 2 ** (bend * u) * (1 + 0.09 * Math.sin(2 * Math.PI * 9.5 * t) + (rnd() - 0.5) * 0.22);
    ph = (ph + f / RATE) % 1;
    const x = (ph < 0.3 ? Math.sin((Math.PI * ph) / 0.3) ** 0.6 : 0) * (0.85 + 0.3 * (rnd() * 2 - 1)) - 0.17,
      c = 2 * 0.9 * Math.cos((2 * Math.PI * (430 + 260 * u)) / RATE),
      y = x + c * a1 - 0.81 * a2;
    a2 = a1;
    a1 = y;
    lp += (y - lp) * 0.5;
    hp += (lp - hp) * 0.045;
    const sputter = 1 - flap * 2 * Math.max(0, Math.sin(2 * Math.PI * (13 - 5 * u) * t)) * u;
    o[i] = (lp - hp) * Math.min(1, t * 90) * Math.min(1, (1 - u) * 9) * Math.max(0, sputter);
  }
  return level(loud(o, 0.2), 0.75);
}
/** Whistled by somebody who has nothing to hide. */
export function whistle(take = 0): Float32Array {
  reseed(5101 + take * 13);
  const tune = [
      [
        [1, 0.14],
        [1.26, 0.14],
        [1.5, 0.14],
        [1.26, 0.14],
        [1.68, 0.34],
      ],
      [
        [1.5, 0.2],
        [1.42, 0.1],
        [1.5, 0.1],
        [1.0, 0.36],
      ],
    ][take % 2]!,
    dur = tune.reduce((s, q) => s + q[1]! + 0.03, 0.02),
    n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  let ph = 0,
    f = 1180;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let s = 0,
      k = 0;
    while (k < tune.length - 1 && t > s + tune[k]![1]! + 0.03) s += tune[k++]![1]! + 0.03;
    const [m, d] = tune[k]! as [number, number],
      u = clamp01((t - s) / d);
    f += (1180 * m - f) * 0.004;
    ph += (2 * Math.PI * f * (1 + 0.012 * Math.sin(2 * Math.PI * 6 * t))) / RATE;
    o[i] =
      (Math.sin(ph) + 0.06 * Math.sin(2 * ph) + (rnd() - 0.5) * 0.14) * Math.min(1, u * 9) * Math.min(1, (1 - u) * 7);
  }
  return level(o, 0.32);
}
const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));
/** A comb and a piece of paper, and all the pride in the world. */
export function kazoo(): Float32Array {
  reseed(5201);
  const tune = [
      [392, 0, 0.13],
      [392, 0.15, 0.08],
      [392, 0.25, 0.08],
      [523, 0.35, 0.2],
      [494, 0.57, 0.1],
      [523, 0.69, 0.42],
    ] as const,
    dur = 1.14,
    n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  let ph = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let g = 0,
      f = 392;
    for (const [q, s, d] of tune)
      if (t >= s && t < s + d) {
        f = q * (1 - 0.08 * Math.exp(-(t - s) * 60));
        g = Math.min(1, (t - s) * 70) * Math.min(1, (s + d - t) * 40);
      }
    ph = (ph + (f * (1 + 0.012 * Math.sin(2 * Math.PI * 7 * t) + (rnd() - 0.5) * 0.02)) / RATE) % 1;
    const saw = ph * 2 - 1,
      buzz = saw * (0.55 + 0.45 * Math.sin(2 * Math.PI * 61 * t)) + (Math.abs(saw) > 0.8 ? (rnd() - 0.5) * 0.9 : 0),
      c = 2 * 0.86 * Math.cos((2 * Math.PI * 1350) / RATE),
      y = buzz + c * b1 - 0.74 * b2;
    b2 = b1;
    b1 = y;
    o[i] = Math.tanh(y * 0.8) * g;
  }
  return level(o, 0.4);
}
/** A trombone feels sorry for you: wah, wah, wah, waaaah. */
export function trombone(): Float32Array {
  reseed(5301);
  const tune = [
      [233, 0, 0.26],
      [220, 0.3, 0.26],
      [208, 0.6, 0.26],
      [196, 0.9, 0.9],
    ] as const,
    n = Math.floor(1.84 * RATE),
    o = new Float32Array(n);
  let ph = 0,
    lp = 0,
    l2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let g = 0,
      f = 233,
      wah = 0;
    for (const [q, s, d] of tune)
      if (t >= s && t < s + d) {
        const u = (t - s) / d,
          long = d > 0.5;
        f = q * (long ? 1 - 0.05 * u * u + 0.02 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, u * 3) : 1);
        g = Math.min(1, (t - s) * 28) * Math.min(1, (s + d - t) * (long ? 6 : 16));
        wah = long ? 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.1 * (t - s) - 1.2) : Math.sin(Math.PI * u) ** 0.8;
      }
    ph += (2 * Math.PI * f) / RATE;
    let x = 0;
    for (let h = 1; h < 12; h++) x += Math.sin(ph * h) / h ** 0.85;
    const k = 0.07 + 0.32 * wah;
    lp += (x - lp) * k;
    l2 += (lp - l2) * k * 1.5;
    o[i] = (l2 + 0.35 * (lp - l2)) * g;
  }
  return level(o, 0.5);
}
/** Ba-dum … tssh. For after a joke. */
export function rimshot(): Float32Array {
  reseed(5401);
  const drum = (f: number): Float32Array => {
      const n = Math.floor(0.2 * RATE),
        a = new Float32Array(n);
      let p = 0;
      for (let i = 0; i < n; i++) {
        const t = i / RATE;
        p += (2 * Math.PI * f * (1 + 0.7 * Math.exp(-t * 45))) / RATE;
        a[i] = Math.sin(p) * Math.exp(-t / 0.055) + (rnd() * 2 - 1) * Math.exp(-t / 0.012) * 0.6;
      }
      return a;
    },
    hat = noise(0.75, (t) => (1 - Math.exp(-t * 500)) * Math.exp(-t / 0.2));
  let p = 0;
  for (let i = 0; i < hat.length; i++) {
    const x = hat[i]!;
    hat[i] = x - p;
    p = x;
  }
  return level(
    mix(1.05, [
      [drum(238), 0, 1],
      [drum(168), 0.15, 1.1],
      [hat, 0.31, 0.75],
      [drum(120), 0.31, 0.55],
    ]),
    0.6,
  );
}
/** The horn of a very small car. */
export function honk(): Float32Array {
  reseed(5501);
  const one = (f: number, d: number): Float32Array => {
    const n = Math.floor(d * RATE),
      a = new Float32Array(n);
    let ph = 0,
      lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      ph = (ph + (f * (1 + 0.1 * Math.exp(-t * 40) - 0.06 * clamp01((t - d + 0.06) / 0.06))) / RATE) % 1;
      const x = (ph < 0.4 ? 1 : -0.67) + 0.3 * Math.sin(4 * Math.PI * ph);
      lp += (x - lp) * 0.42;
      a[i] = lp * Math.min(1, t * 120) * Math.min(1, (d - t) * 45);
    }
    return a;
  };
  return level(
    mix(0.44, [
      [one(330, 0.13), 0, 0.9],
      [one(262, 0.23), 0.18, 1],
    ]),
    0.42,
  );
}
/** A rubber duck that is stepped on. */
export function quack(): Float32Array {
  reseed(5601);
  const n = Math.floor(0.34 * RATE),
    o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      out = t > 0.17,
      u = out ? (t - 0.17) / 0.17 : t / 0.15;
    ph += (2 * Math.PI * (out ? 760 + 260 * u : 1050 + 640 * Math.sin(Math.PI * clamp01(u) * 0.8))) / RATE;
    o[i] =
      (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.35 * Math.sin(3 * ph)) *
      (u < 1 ? Math.sin(Math.PI * clamp01(u)) ** 0.5 : 0) *
      (out ? 0.45 : 1) *
      (0.75 + 0.25 * Math.sin(t * 900));
  }
  return level(o, 0.34);
}
/** Cardboard: in the air (it flaps), and flat on the floor (it does not). */
export function flap(): Float32Array {
  reseed(5701);
  const o = noise(0.8, (t) => Math.max(0, Math.sin(2 * Math.PI * (5.5 + 5 * t) * t)) ** 3 * (1 - t / 0.86));
  band(o, (t) => 620 + 500 * Math.sin(t * 27) ** 2, 0.7);
  return level(o, 0.45);
}
export function smack(): Float32Array {
  reseed(5711);
  const o = noise(0.24, (t) => Math.exp(-t / 0.011) + 0.22 * Math.exp(-t / 0.06));
  band(o, (t) => 2100 * Math.exp(-t * 26) + 380, 0.75);
  for (let i = 0; i < RATE * 0.12; i++) {
    const t = i / RATE;
    o[i]! += Math.sin(2 * Math.PI * (310 + 160 * Math.exp(-t * 60)) * t) * Math.exp(-t / 0.02) * 0.7;
  }
  return level(o, 0.72);
}
/** One corner of a die against wood: a click with a short, dry note in it. */
function knock(f: number, g: number): Float32Array {
  const n = Math.floor(0.09 * RATE),
    a = new Float32Array(n);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    lp += (rnd() * 2 - 1 - lp) * 0.55;
    a[i] =
      g *
      (lp * Math.exp(-t / 0.0035) * 1.5 +
        Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.013) +
        0.6 * Math.sin(2 * Math.PI * f * 2.31 * t) * Math.exp(-t / 0.007) +
        0.5 * Math.sin(2 * Math.PI * 212 * t) * Math.exp(-t / 0.026));
  }
  return a;
}
/** A die in a cup: round and round it goes. */
export function rattle(): Float32Array {
  reseed(5721);
  const bits: [Float32Array, number, number][] = [];
  for (let t = 0.01; t < 0.74; t += 0.034 + rnd() * 0.022)
    bits.push([knock(1150 + rnd() * 900, 0.45 + rnd() * 0.55), t, 0.55 + 0.45 * Math.sin(2 * Math.PI * 6.5 * t) ** 2]);
  return level(mix(0.84, bits), 0.34);
}
/** … and out on the table: three hops, a wobble, and there it lies. */
export function dice(): Float32Array {
  reseed(5731);
  return level(
    mix(0.6, [
      [knock(980, 1), 0, 1],
      [knock(1180, 1), 0.125, 0.75],
      [knock(1060, 1), 0.215, 0.55],
      [knock(1240, 1), 0.275, 0.34],
      [knock(1120, 1), 0.315, 0.22],
      [knock(1300, 1), 0.342, 0.13],
      [knock(1200, 1), 0.362, 0.08],
    ]),
    0.6,
  );
}
/** Leaves, or whatever it is one hides behind. */
export function rustle(): Float32Array {
  reseed(5801);
  const o = noise(0.42, (t) => (0.25 + 0.75 * rnd() ** 3) * Math.sin(Math.PI * clamp01(t / 0.42)) ** 0.8);
  band(o, (t) => 3300 + 1300 * Math.sin(t * 40), 0.75);
  return level(o, 0.34);
}
/** A big sheet of paper is turned: it lifts, crackles all the way, and falls flat. */
export function paper(take = 0): Float32Array {
  reseed(5851 + take * 7);
  const dur = 0.36 + 0.03 * take,
    top = dur * (0.34 + 0.05 * take),
    fall = dur * 0.66,
    o = noise(dur, (t) => {
      const lift = t < top ? (t / top) ** 1.6 : Math.exp(-(t - top) / 0.075);
      return lift * (0.35 + 0.65 * rnd());
    });
  band(o, (t) => 1700 + 3600 * Math.min(1, t / fall), 0.62);
  // The crackling: small creases that give way, one by one.
  for (let t = 0.015; t < fall + 0.05; t += 0.006 + 0.026 * rnd() ** 2) {
    const at = Math.floor(t * RATE),
      g = (0.1 + 0.5 * rnd() ** 3) * Math.sin(Math.PI * clamp01(t / (fall + 0.05))),
      long = 0.0012 + 0.003 * rnd();
    for (let i = 0; i < 6 * long * RATE && at + i < o.length; i++)
      o[at + i]! += g * (rnd() * 2 - 1) * Math.exp(-i / RATE / long);
  }
  // Flat again, with the air under it.
  const at = Math.floor(fall * RATE);
  for (let i = 0; at + i < o.length; i++) {
    const t = i / RATE;
    o[at + i]! +=
      0.55 * Math.sin(2 * Math.PI * (205 - 420 * t) * t) * Math.exp(-t / 0.028) * Math.min(1, t * 500) +
      0.2 * (rnd() * 2 - 1) * Math.exp(-t / 0.012);
  }
  for (let i = 0; i < 220; i++) o[o.length - 1 - i]! *= i / 220;
  return level(o, 0.36);
}
/** … and put down on the others. */
export function lay(): Float32Array {
  reseed(5871);
  const dur = 0.24,
    o = noise(dur, (t) => (t < 0.05 ? t / 0.05 : Math.exp(-(t - 0.05) / 0.045)) * (0.4 + 0.6 * rnd()));
  band(o, (t) => 4300 * Math.exp(-t * 9) + 700, 0.6);
  for (let i = Math.floor(0.045 * RATE), k = 0; i < o.length; i++, k++) {
    const t = k / RATE;
    o[i]! += 0.6 * Math.sin(2 * Math.PI * (170 - 260 * t) * t) * Math.exp(-t / 0.035) * Math.min(1, t * 400);
  }
  for (let i = 0; i < 220; i++) o[o.length - 1 - i]! *= i / 220;
  return level(o, 0.34);
}
/** On tiptoe. One plucked string for each foot. */
export function tip(take = 0): Float32Array {
  reseed(5901 + take);
  const f = take ? 294 : 392,
    n = Math.floor(0.3 * RATE),
    d = Math.round(RATE / f),
    line = Float32Array.from({ length: d }, () => rnd() * 2 - 1),
    o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = line[i % d]!,
      b = line[(i + 1) % d]!;
    line[i % d] = (a * 0.55 + b * 0.45) * 0.972;
    o[i] = a * Math.exp(-i / RATE / 0.1);
  }
  return level(o, 0.4);
}
/** Doi-oi-oi-oing: a ruler on the edge of a table. */
export function twangy(): Float32Array {
  reseed(6001);
  const n = Math.floor(0.95 * RATE),
    o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      w = 14 + 26 * t;
    ph += (2 * Math.PI * (118 + 190 * t * t)) / RATE;
    const a =
      Math.sin(ph) +
      0.6 * Math.sin(2 * ph + 0.4) +
      0.5 * Math.sin(3 * ph + 1) +
      0.35 * Math.sin(5 * ph) +
      0.2 * Math.sin(7 * ph);
    o[i] = a * Math.exp(-t / 0.26) * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * w * t))) * Math.min(1, t * 200);
  }
  return level(o, 0.5);
}
/** One cricket, in a house so quiet that one can hear it. */
export function cricket(): Float32Array {
  reseed(6101);
  const n = Math.floor(1.5 * RATE),
    o = new Float32Array(n);
  for (const t0 of [0, 0.62, 1.06])
    for (let k = 0; k < 4; k++) {
      const s = Math.floor((t0 + 0.03 + k * 0.062) * RATE),
        m = Math.floor(0.042 * RATE);
      for (let i = 0; i < m && s + i < n; i++) {
        const u = i / m;
        o[s + i]! +=
          Math.sin(2 * Math.PI * (4150 + 90 * u) * (i / RATE)) *
          Math.sin(Math.PI * u) *
          (0.6 + 0.12 * k) *
          (0.8 + 0.2 * Math.sin(i * 0.03));
      }
    }
  return level(o, 0.24);
}
/** Down the slide of a xylophone, for whoever goes down with it; or up it. */
export function plinks(up = false): Float32Array {
  reseed(6201);
  const S = [1, 1.125, 1.26, 1.5, 1.68, 2, 2.25, 2.52, 3],
    p: [Float32Array, number, number][] = (up ? S : [...S].reverse()).map((k, i) => [
      bell(
        0.3,
        [
          [587 * k, 1, 0.075],
          [587 * k * 3.9, 0.3, 0.022],
        ],
        0.16,
      ),
      0.01 + i * 0.052,
      0.8,
    ]);
  return level(mix(0.78, p), 0.42);
}
/** Something wet lands in something wetter. */
export function splosh(): Float32Array {
  reseed(6301);
  const o = noise(
    0.6,
    (t) => Math.exp(-t / 0.09) * (1 - Math.exp(-t * 200)) + 0.2 * Math.exp(-(((t - 0.22) / 0.09) ** 2)),
  );
  band(o, (t) => 1500 * Math.exp(-t * 6) + 420, 0.8);
  for (let k = 0; k < 7; k++) {
    const s = Math.floor((0.08 + rnd() * 0.32) * RATE),
      f = 420 + rnd() * 700;
    let ph = 0;
    for (let i = 0; i < RATE * 0.05 && s + i < o.length; i++) {
      ph += (2 * Math.PI * (f + 900 * (i / RATE) * 12)) / RATE;
      o[s + i]! += Math.sin(ph) * Math.exp(-i / RATE / 0.013) * 0.32;
    }
  }
  return level(o, 0.55);
}

// ------------------------------------------------------------------ and the house

/** Twelve people see it coming; or a few of them cannot help it. */
export function gasps(): Float32Array {
  const parts: [Float32Array, number, number][] = [];
  for (let k = 0; k < 12; k++) {
    reseed(6400 + k * 131);
    const b = 190 + rnd() * 230,
      d = 0.42 + rnd() * 0.16;
    parts.push([
      voice({
        dur: d,
        f0: [
          [0, b],
          [d, b * 1.9],
        ],
        amp: [
          [0, 0],
          [0.05, 0.7],
          [d * 0.6, 1],
          [d, 0],
        ],
        breath: [
          [0, 1],
          [d * 0.5, 0.75],
          [d, 1],
        ],
        says: [
          [0, 'ø'],
          [d, 'a'],
        ],
        head: 0.95 + rnd() * 0.35,
      }),
      rnd() * 0.12,
      0.5 + 0.5 * rnd(),
    ]);
  }
  return level(mix(0.75, parts), 0.5);
}
export function boos(): Float32Array {
  const parts: [Float32Array, number, number][] = [];
  for (let k = 0; k < 11; k++) {
    reseed(6500 + k * 131);
    const kid = rnd() < 0.5,
      b = kid ? 230 + rnd() * 110 : 105 + rnd() * 70,
      d = 0.95 + rnd() * 0.3;
    parts.push([
      voice({
        dur: d,
        f0: [
          [0, b * 1.05],
          [0.2, b * 1.12],
          [d, b * 0.82],
        ],
        amp: [
          [0, 0],
          [0.07, 0.5],
          [0.16, 1],
          [d * 0.7, 0.85],
          [d, 0],
        ],
        breath: [
          [0, 0.2],
          [d, 0.35],
        ],
        says: [
          [0, 'm'],
          [0.06, 'm'],
          [0.13, 'u'],
          [d, 'u'],
        ],
        head: kid ? 1.2 : 0.95,
        vib: [5, 0.014],
      }),
      rnd() * 0.18,
      0.5 + 0.5 * rnd(),
    ]);
  }
  return level(mix(1.45, parts), 0.55);
}
export function giggles(): Float32Array {
  const parts: [Float32Array, number, number][] = [];
  for (let k = 0; k < 6; k++) {
    reseed(6600 + k * 131);
    const p = 1.2 + rnd() * 0.9,
      t = k ? rnd() * 0.45 : 0,
      g = 0.5 + 0.5 * rnd();
    parts.push([antic('giggle', p, 0.03, k % 2), t, g]);
  }
  return level(mix(1.15, parts), 0.5);
}
/** All of them at once, and one who cannot stop. */
export function roar(): Float32Array {
  const parts: [Float32Array, number, number][] = [[crowd('laugh', 17), 0, 1]];
  reseed(6701);
  const s = [antic('giggle', 1.75, 0.02, 1), say('laugh', 1.45, 0.02, 2)] as const;
  parts.push([s[1], 1.12, 0.55], [s[0], 1.62, 0.42]);
  return level(mix(2.4, parts), 0.6);
}

// ------------------------------------------------------------------ in the kitchen

/** A wooden spoon goes round in a bowl five times, faster and faster, and is knocked clean on the rim. */
export function stir(): Float32Array {
  reseed(6801);
  const o = noise(1.02, (t) => {
      const turn = (t / 0.8) ** 1.25 * 5;
      return t < 0.8 ? (0.28 + 0.72 * Math.sin(Math.PI * turn) ** 2) * Math.min(1, t * 25) : 0;
    }),
    // What is in it is thick: a low sound under the scraping.
    thick = Float32Array.from(o);
  band(o, (t) => 1500 + 700 * Math.sin(2 * Math.PI * ((t / 0.8) ** 1.25 * 5)), 0.5);
  band(thick, (t) => 360 + 160 * Math.sin(2 * Math.PI * ((t / 0.8) ** 1.25 * 5) + 1), 0.35);
  for (let i = 0; i < o.length; i++) o[i] = o[i]! * 0.75 + thick[i]! * 0.8;
  const p: [Float32Array, number, number][] = [[level(o, 0.5), 0, 1]],
    clink = (f: number, d: number): Float32Array =>
      bell(
        0.22,
        [
          [f, 1, d],
          [f * 2.43, 0.5, d * 0.5],
          [f * 4.1, 0.2, d * 0.3],
        ],
        0.25,
      );
  for (let k = 0; k < 5; k++) p.push([clink(1500 + rnd() * 300, 0.025), 0.8 * ((k + 0.5) / 5) ** 0.8, 0.22]);
  p.push([clink(1720, 0.06), 0.84, 0.75], [clink(1720, 0.06), 0.935, 0.85]);
  return level(mix(1.1, p), 0.5);
}
/** The bell on the counter, struck twice: it is ready. */
export function bellhop(): Float32Array {
  reseed(6811);
  const one = (): Float32Array =>
    bell(
      1.1,
      [
        [2093, 1, 0.34],
        [2093 * 1.005, 0.6, 0.3],
        [2093 * 2.71, 0.42, 0.12],
        [2093 * 4.9, 0.2, 0.04],
      ],
      0.2,
    );
  return level(
    mix(1.3, [
      [one(), 0, 0.8],
      [one(), 0.17, 1],
    ]),
    0.45,
  );
}
/** Ten people have caught the smell of it. */
export function mmm(): Float32Array {
  const parts: [Float32Array, number, number][] = [];
  for (let k = 0; k < 10; k++) {
    reseed(6820 + k * 131);
    const kid = rnd() < 0.55,
      b = kid ? 270 + rnd() * 130 : 120 + rnd() * 80,
      d = 0.85 + rnd() * 0.3;
    parts.push([
      voice({
        dur: d,
        f0: [
          [0, b * 0.95],
          [0.22, b * 1.32],
          [0.45, b * 1.18],
          [d, b * 0.84],
        ],
        amp: [
          [0, 0],
          [0.09, 0.75],
          [0.3, 1],
          [d * 0.75, 0.75],
          [d, 0],
        ],
        breath: [
          [0, 0.1],
          [d, 0.2],
        ],
        says: [
          [0, 'm'],
          [d, 'm'],
        ],
        head: kid ? 1.22 : 0.98,
        vib: [5.2, 0.012],
      }),
      rnd() * 0.16,
      0.5 + 0.5 * rnd(),
    ]);
  }
  return level(mix(1.35, parts), 0.5);
}
