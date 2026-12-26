import type { Place } from '../sim/tour';
import { cricket } from './silly';
import {
  at,
  band,
  bell,
  burp,
  type Curve,
  fanfare,
  loud,
  mix,
  noise,
  pop,
  RATE,
  reseed,
  rnd,
  say,
  voice,
} from './synth';

/** What is heard as the wagon rolls into a place on tour. Each of the seven has its own way of saying welcome, and in none of them does
 *  it go quite as it was meant to. Pure arithmetic, as in synth.ts. */

type Part = [Float32Array, number, number];

/** Something with reeds, or a pipe: how high and how loud by the clock, how strong each overtone is, and how far apart its two reeds are. */
function reed(dur: number, f: Curve, a: Curve, over: readonly number[], apart = 0): Float32Array {
  const n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  for (const s of apart ? [-1, 1] : [0]) {
    let ph = rnd();
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      ph += (at(f, t) * (1 + s * apart)) / RATE;
      const g = at(a, t);
      let x = 0;
      for (let h = 0; h < over.length; h++) x += over[h]! * Math.sin(2 * Math.PI * ph * (h + 1));
      o[i]! += x * g;
    }
  }
  return o;
}
/** Up at once, down at the end. */
const held = (dur: number, up = 0.02, down = 0.05): Curve => [
  [0, 0],
  [up, 1],
  [dur - down, 0.9],
  [dur, 0],
];

/** An accordion. It gets as far as the last chord, and there it runs out of air. */
function hall(): Float32Array {
  reseed(9101);
  const OVER = [1, 0.7, 0.62, 0.4, 0.34, 0.2, 0.16, 0.1],
    G = 392,
    parts: Part[] = [],
    chord = (t: number, d: number, notes: readonly number[], sag = 0): void => {
      for (const k of notes) {
        const f = G * 2 ** (k / 12);
        parts.push([
          reed(
            d,
            sag
              ? [
                  [0, f],
                  [d * 0.35, f],
                  [d * 0.8, f * 2 ** (-sag / 12)],
                  [d, f * 2 ** ((-sag * 1.5) / 12)],
                ]
              : [[0, f]],
            sag
              ? [
                  [0, 0],
                  [0.03, 1],
                  [d * 0.35, 0.95],
                  [d * 0.6, 0.5],
                  [d * 0.7, 0.62],
                  [d * 0.8, 0.34],
                  [d * 0.88, 0.42],
                  [d, 0],
                ]
              : held(d),
            OVER,
            0.0055,
          ),
          t,
          k < 0 ? 0.8 : 0.5,
        ]);
      }
    };
  chord(0, 0.15, [-12, -5]);
  chord(0.2, 0.13, [4, 7, 12]);
  chord(0.4, 0.15, [-17, -10]);
  chord(0.6, 0.13, [2, 5, 11]);
  chord(0.8, 1.02, [-12, 4, 7, 12], 4);
  // The bellows.
  parts.push([
    band(
      noise(0.7, (t) => Math.sin((Math.PI * t) / 0.7) ** 2 * (0.7 + 0.3 * Math.sin(t * 46))),
      (t) => 1500 - 900 * t,
      0.5,
    ),
    1.12,
    0.8,
  ]);
  return loud(mix(1.86, parts));
}
/** An owl who does it very well, till it has the hiccups. */
function woods(): Float32Array {
  const hoo = (d: number, f: number, seed: number): Float32Array => {
    reseed(seed);
    return voice({
      dur: d,
      f0: [
        [0, f * 0.86],
        [0.06, f],
        [d * 0.7, f * 0.98],
        [d, f * 0.84],
      ],
      amp: [
        [0, 0],
        [0.05, 0.9],
        [d * 0.6, 1],
        [d, 0],
      ],
      breath: [
        [0, 0.5],
        [d, 0.4],
      ],
      says: [
        [0, 'u'],
        [d, 'u'],
      ],
      head: 1.05,
      vib: [9, 0.02],
    });
  };
  const c = cricket();
  return loud(
    mix(2.05, [
      [c, 0, 0.12],
      [c, 1.05, 0.1],
      [hoo(0.34, 415, 9201), 0.04, 1],
      [hoo(0.15, 440, 9202), 0.56, 0.85],
      [hoo(0.15, 440, 9203), 0.76, 0.85],
      [hoo(0.36, 415, 9204), 0.98, 1],
      [say('wow', 1.5, 0.02), 1.55, 0.9],
    ]),
  );
}
/** The big ship says that it is coming. The small one says so too. */
function ferry(): Float32Array {
  reseed(9301);
  // (No phone can play what is lowest in it: most of it is further up.)
  const DEEP = [0.5, 0.7, 1, 0.95, 0.8, 0.66, 0.5, 0.36, 0.28, 0.2, 0.14, 0.1],
    big = reed(
      1.05,
      [
        [0, 104],
        [0.12, 110],
        [0.9, 109],
        [1.05, 100],
      ],
      held(1.05, 0.1, 0.16),
      DEEP,
      0.007,
    ),
    fifth = reed(1.05, [[0, 82.4]], held(1.05, 0.12, 0.16), DEEP, 0.006),
    toy = reed(
      0.27,
      [
        [0, 560],
        [0.05, 640],
        [0.2, 640],
        [0.27, 560],
      ],
      held(0.27, 0.015, 0.05),
      [1, 0.2, 0.7, 0.16, 0.42, 0.1, 0.2],
      0.012,
    ),
    sea = band(
      noise(2, (t) => 0.4 + 0.6 * Math.sin(t * 2.4) ** 2),
      (t) => 620 + 260 * Math.sin(t * 2.4),
      0.9,
    );
  return loud(
    mix(2, [
      [big, 0.02, 1],
      [fifth, 0.02, 0.7],
      [toy, 1.36, 0.95],
      [sea, 0, 0.32],
    ]),
  );
}
/** A pick and a rock, twice. Then a pick and a toe. */
function mine(): Float32Array {
  reseed(9401);
  const strike = (k: number): Float32Array =>
      bell(
        0.5,
        [
          [1730 * k, 1, 0.09],
          [2590 * k, 0.8, 0.12],
          [3980 * k, 0.5, 0.06],
          [5210 * k, 0.32, 0.04],
        ],
        0.7,
      ),
    a = strike(1),
    b = strike(1.06),
    // (What is hit this time does not ring.)
    toe = band(
      noise(0.16, (t) => Math.exp(-t * 34)),
      () => 420,
      0.35,
    ),
    parts: Part[] = [];
  for (const [s, t] of [
    [a, 0.02],
    [b, 0.44],
  ] as const)
    // It comes back from further in, and then from further in still.
    for (const [d, g] of [
      [0, 1],
      [0.13, 0.34],
      [0.27, 0.16],
    ] as const)
      parts.push([s, t + d, g]);
  parts.push([toe, 0.88, 2.6], [say('ouch', 1.45, 0.05, 1), 1.02, 2.4], [say('ouch', 1.45, 0.05, 1), 1.2, 0.4]);
  return loud(mix(1.9, parts));
}
/** The whistle goes, the wheels turn, faster and faster; and out comes one single toffee. */
function sweets(): Float32Array {
  reseed(9501);
  const D = 0.62,
    whistle = reed(
      D,
      [
        [0, 700],
        [0.09, 932],
        [0.44, 940],
        [D, 720],
      ],
      held(D, 0.05, 0.14),
      [1, 0.34, 0.2, 0.08],
      0.011,
    ),
    steam = band(
      noise(D, (t) => Math.sin((Math.PI * t) / D)),
      () => 2700,
      0.5,
    ),
    parts: Part[] = [
      [whistle, 0, 0.8],
      [steam, 0, 0.42],
    ];
  let t = 0.66;
  for (let i = 0; i < 7; i++) {
    const puff = band(
      noise(0.075, (q) => Math.exp(-q * 42) * Math.min(1, q * 500)),
      () => 900 + 130 * i,
      0.45,
    );
    parts.push([puff, t, i % 2 ? 1.5 : 2.2]);
    t += 0.15 * 0.87 ** i;
  }
  parts.push([pop(), t + 0.2, 2.6]);
  return loud(mix(t + 0.5, parts));
}
/** Somebody calls from far away, and somebody answers. It is not a word one knows. */
function moon(): Float32Array {
  reseed(9601);
  const bip = (f: number): Float32Array => reed(0.075, [[0, f]], held(0.075, 0.006, 0.02), [1, 0.12]),
    sway: Curve = Array.from({ length: 56 }, (_, i) => {
      const t = i / 50,
        up = t < 0.42 ? 470 + 640 * (t / 0.42) ** 1.6 : 1110 - 520 * ((t - 0.42) / 0.68) ** 0.8;
      return [t, up * (1 + 0.035 * Math.min(1, t * 5) * Math.sin(t * 41))] as [number, number];
    });
  return loud(
    mix(1.95, [
      [bip(1245), 0.02, 0.55],
      [bip(1245), 0.17, 0.55],
      [bip(1661), 0.32, 0.55],
      [
        reed(
          1.1,
          sway,
          [
            [0, 0],
            [0.12, 0.8],
            [0.5, 1],
            [0.95, 0.75],
            [1.1, 0],
          ],
          [1, 0.22, 0.1, 0.04],
        ),
        0.62,
        0.8,
      ],
      [bip(830), 1.8, 0.4],
    ]),
  );
}
/** Trumpets for the King, who comes in on the last note. */
function castle(): Float32Array {
  const call = fanfare().slice(0, Math.floor(0.372 * RATE)),
    n = Math.floor(0.012 * RATE);
  for (let i = 0; i < n; i++) call[call.length - 1 - i]! *= i / n;
  return loud(
    mix(1.95, [
      [call, 0, 1],
      [burp(), 0.4, 0.95],
    ]),
  );
}

export const HELLO: Record<Place, () => Float32Array> = { hall, woods, ferry, mine, sweets, moon, castle };
