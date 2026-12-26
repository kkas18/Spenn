/** Sounds made from nothing: monsters' voices (a throat, a mouth and a bad
 *  temper), a house full of people, and the instruments of a small theatre.
 *  Pure arithmetic, so it can be checked without a loudspeaker. */
export const RATE = 22050;
/** What something is at which time; in between it goes straight from one to the next. */
export type Curve = readonly (readonly [number, number])[];
export type Vowel = 'a' | 'æ' | 'e' | 'i' | 'o' | 'u' | 'ø' | 'm';
const VOWEL: Record<Vowel, [number, number, number, number]> = {
  a: [760, 1180, 2500, 3500],
  æ: [680, 1720, 2450, 3500],
  e: [480, 1950, 2550, 3500],
  i: [300, 2250, 3000, 3700],
  o: [520, 860, 2450, 3300],
  u: [320, 780, 2250, 3200],
  ø: [470, 1450, 2350, 3300],
  m: [260, 1050, 2200, 3100],
};

let seed = 1;
export const reseed = (s: number): void => {
  seed = s >>> 0 || 1;
};
export const rnd = (): number => {
  seed ^= seed << 13;
  seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  seed >>>= 0;
  return seed / 4294967296;
};
export const at = (c: Curve, t: number): number => {
  if (t <= c[0]![0]) return c[0]![1];
  for (let i = 1; i < c.length; i++)
    if (t <= c[i]![0]) {
      const [a, x] = c[i - 1]!,
        [b, y] = c[i]!;
      return x + ((y - x) * (t - a)) / Math.max(b - a, 1e-6);
    }
  return c[c.length - 1]![1];
};

export interface Say {
  /** Seconds. */ dur: number;
  /** Pitch in Hz, loudness 0..1 and breath 0..1 over time. */ f0: Curve;
  amp: Curve;
  breath?: Curve;
  /** What the mouth says when. */ says: readonly (readonly [number, Vowel])[];
  growl?: number;
  vib?: [number, number];
  /** Size of the head: 1 grown up, 1.5 a mouse. */ head?: number;
  drive?: number;
}

/** A voice: pulses from the throat, shaped by four hollows in the mouth. */
export function voice(s: Say): Float32Array {
  const n = Math.floor(s.dur * RATE),
    out = new Float32Array(n),
    head = s.head ?? 1,
    g = s.growl ?? 0,
    [vr, vd] = s.vib ?? [5.5, 0.012];
  const y1 = [0, 0, 0, 0],
    y2 = [0, 0, 0, 0],
    B = [0, 0, 0, 0],
    C = [0, 0, 0, 0],
    A = [0, 0, 0, 0];
  let ph = 0,
    cyc = 0,
    last = 0,
    jit = 0,
    f = [0, 0, 0, 0],
    lp = 0,
    gr = 1,
    sub = 1,
    np = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    if (i % 48 === 0) {
      let k = 0;
      while (k < s.says.length - 1 && s.says[k + 1]![0] <= t) k++;
      const a = VOWEL[s.says[k]![1]],
        b = VOWEL[(s.says[k + 1] ?? s.says[k]!)[1]],
        ta = s.says[k]![0],
        tb = (s.says[k + 1] ?? s.says[k]!)[0],
        m = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
      f = a.map((x, j) => (x + (b[j]! - x) * m) * head);
      for (let j = 0; j < 4; j++) {
        const fr = Math.min(f[j]!, RATE * 0.46),
          bw = [80, 110, 160, 240][j]! * head * (1 + g * 0.8),
          r = Math.exp((-Math.PI * bw) / RATE);
        C[j] = -r * r;
        B[j] = 2 * r * Math.cos((2 * Math.PI * fr) / RATE);
        A[j] = 1 - B[j]! - C[j]!;
      }
    }
    const f0 = at(s.f0, t) * (1 + vd * Math.sin(2 * Math.PI * vr * t) + jit);
    ph += f0 / RATE;
    if (ph >= 1) {
      ph -= 1;
      cyc++;
      jit = (rnd() - 0.5) * (0.012 + 0.1 * g);
      gr = 1 - g * 0.75 * rnd();
      sub = cyc % 2 ? 1 - 0.65 * g : 1;
    }
    // One pulse: opens slowly, claps shut.
    const o = 0.62,
      pulse =
        ph < o
          ? 0.5 * (1 - Math.cos((Math.PI * ph) / o))
          : ph < o + 0.16
            ? Math.cos((Math.PI * 0.5 * (ph - o)) / 0.16)
            : 0;
    const d = (pulse - last) * 9 * gr * sub;
    last = pulse;
    const w = rnd() * 2 - 1;
    np += (w - np) * 0.7;
    const br = s.breath ? at(s.breath, t) : 0.06;
    let x = d * (1 - br * 0.8) + np * br * (0.35 + 0.65 * pulse) * 0.9;
    for (let j = 0; j < 4; j++) {
      const y = A[j]! * x + B[j]! * y1[j]! + C[j]! * y2[j]!;
      y2[j] = y1[j]!;
      y1[j] = y;
      x = y;
    }
    lp += (x - lp) * 0.85;
    out[i] = Math.tanh(lp * (s.drive ?? 1.6)) * at(s.amp, t);
  }
  return loud(level(out, 1));
}

/** How loud it is to the ear: the loudest tenth of a second, with the deep end
 *  counted less (a phone hardly plays it). */
export function loudness(a: Float32Array): number {
  let lp = 0,
    e = 0,
    top = 1e-9;
  const w = RATE * 0.1,
    q = 1 - Math.exp((-2 * Math.PI * 260) / RATE);
  for (const x of a) {
    lp += (x - lp) * q;
    const y = x - lp;
    e += (y * y - e) / w;
    top = Math.max(top, e);
  }
  return Math.sqrt(top);
}
/** Brings it to that loudness; what sticks out is bent over, not cut. */
export function loud(a: Float32Array, to = 0.24): Float32Array {
  const k = to / loudness(a),
    s = 0.55,
    r = 0.38;
  for (let i = 0; i < a.length; i++) {
    const v = a[i]! * k,
      m = Math.abs(v);
    a[i] = m <= s ? v : Math.sign(v) * (s + r * Math.tanh((m - s) / r));
  }
  return a;
}

export function level(a: Float32Array, to: number): Float32Array {
  let p = 1e-6;
  for (const x of a) p = Math.max(p, Math.abs(x));
  const k = to / p,
    n = a.length,
    e = Math.min(220, n >> 2);
  for (let i = 0; i < n; i++) a[i] = a[i]! * k * Math.min(1, i / 60, (n - 1 - i) / e);
  return a;
}
export const mix = (dur: number, parts: [Float32Array, number, number][]): Float32Array => {
  const o = new Float32Array(Math.floor(dur * RATE));
  for (const [a, t, g] of parts) {
    const s = Math.floor(t * RATE);
    for (let i = 0; i < a.length && s + i < o.length; i++) o[s + i]! += a[i]! * g;
  }
  return o;
};

// ------------------------------------------------------------------ what they say

export type Word = 'laugh' | 'tease' | 'ouch' | 'fall' | 'wow' | 'grab' | 'yay' | 'snore' | 'boo';
/** `p` is how high it speaks (1 = 200 Hz), `growl` how rough it is. */
export function say(w: Word, p: number, growl: number, take = 0): Float32Array {
  reseed(17 + Math.round(p * 100) * 31 + take * 977 + w.length * 7);
  const b = 200 * p,
    head = 0.72 + 0.38 * Math.min(1.9, p) ** 0.9,
    q = { growl, head };
  const j = 1 + ((take % 3) - 1) * 0.07;
  switch (w) {
    case 'laugh': {
      const n = 4 + (take % 2),
        f: [number, number][] = [],
        a: [number, number][] = [[0, 0]],
        h: [number, number][] = [],
        v: [number, Vowel][] = [];
      const vow = (['æ', 'e', 'i', 'a'] as const)[take % 4]!;
      for (let i = 0; i < n; i++) {
        const t = i * 0.135,
          top = b * j * (1.55 - i * 0.12);
        f.push([t, top * 0.9], [t + 0.05, top], [t + 0.12, top * 0.78]);
        a.push([t + 0.012, 0.35], [t + 0.05, 1 - i * 0.12], [t + 0.1, 0.5], [t + 0.128, 0.02]);
        h.push([t, 0.95], [t + 0.045, 0.12], [t + 0.1, 0.2], [t + 0.13, 0.95]);
        v.push([t, vow]);
      }
      return voice({ dur: n * 0.135 + 0.05, f0: f, amp: a, breath: h, says: v, ...q, vib: [0, 0] });
    }
    case 'tease': {
      // na na, na-na na
      const m = [
          [0, 0.17, 1.5],
          [0.18, 0.17, 1.26],
          [0.36, 0.09, 1.68],
          [0.46, 0.09, 1.5],
          [0.56, 0.26, 1.26],
        ] as const,
        f: [number, number][] = [],
        a: [number, number][] = [[0, 0]],
        v: [number, Vowel][] = [];
      for (const [t, d, k] of m) {
        f.push([t, b * k * 0.96], [t + 0.04, b * k * 1.02], [t + d, b * k]);
        a.push([t + 0.005, 0.25], [t + 0.045, 0.32], [t + 0.065, 1], [t + d - 0.02, 0.8], [t + d, 0.25]);
        v.push([t, 'm'], [t + 0.045, 'm'], [t + 0.07, 'æ'], [t + d - 0.02, 'a']);
      }
      a.push([0.86, 0]);
      return voice({ dur: 0.87, f0: f, amp: a, says: v, ...q, vib: [6, 0.015] });
    }
    case 'ouch':
      return voice({
        dur: 0.34,
        f0: [
          [0, b * 1.5 * j],
          [0.05, b * 2.05 * j],
          [0.32, b * 0.95],
        ],
        amp: [
          [0, 0],
          [0.012, 1],
          [0.16, 0.85],
          [0.33, 0],
        ],
        breath: [
          [0, 0.3],
          [0.05, 0.08],
          [0.3, 0.3],
        ],
        says: [
          [0, 'a'],
          [0.12, 'a'],
          [0.26, 'u'],
        ],
        ...q,
        drive: 2.4,
      });
    case 'fall':
      return voice({
        dur: 1.05,
        f0: [
          [0, b * 1.7],
          [0.12, b * 2.5 * j],
          [1.0, b * 0.95],
        ],
        amp: [
          [0, 0],
          [0.03, 1],
          [0.7, 0.85],
          [1.04, 0],
        ],
        breath: [
          [0, 0.2],
          [1, 0.25],
        ],
        says: [
          [0, 'a'],
          [0.5, 'æ'],
          [1, 'a'],
        ],
        ...q,
        vib: [9, 0.035],
        drive: 2.2,
      });
    case 'wow':
      return voice({
        dur: 0.5,
        f0: [
          [0, b * 0.95],
          [0.22, b * 1.15],
          [0.48, b * 1.85 * j],
        ],
        amp: [
          [0, 0],
          [0.06, 0.8],
          [0.36, 1],
          [0.49, 0],
        ],
        breath: [
          [0, 0.25],
          [0.5, 0.2],
        ],
        says: [
          [0, 'u'],
          [0.2, 'o'],
          [0.48, 'o'],
        ],
        ...q,
        growl: growl * 0.4,
      });
    case 'grab':
      return voice({
        dur: 0.42,
        f0: [
          [0, b * 1.5],
          [0.08, b * 1.75],
          [0.15, b * 1.5],
          [0.2, b * 1.9],
          [0.4, b * 2.15],
        ],
        amp: [
          [0, 0],
          [0.02, 0.9],
          [0.13, 0.7],
          [0.155, 0.05],
          [0.19, 1],
          [0.34, 0.8],
          [0.41, 0],
        ],
        breath: [
          [0, 0.6],
          [0.03, 0.1],
          [0.14, 0.5],
          [0.18, 0.7],
          [0.21, 0.1],
          [0.4, 0.2],
        ],
        says: [
          [0, 'i'],
          [0.4, 'i'],
        ],
        ...q,
      });
    case 'yay':
      return voice({
        dur: 0.62,
        f0: [
          [0, b * 1.3],
          [0.12, b * 1.9 * j],
          [0.3, b * 1.6],
          [0.6, b * 2.0],
        ],
        amp: [
          [0, 0],
          [0.02, 0.8],
          [0.12, 0.9],
          [0.17, 0.2],
          [0.22, 1],
          [0.5, 0.9],
          [0.61, 0],
        ],
        breath: [
          [0, 0.1],
          [0.6, 0.15],
        ],
        says: [
          [0, 'i'],
          [0.15, 'i'],
          [0.2, 'a'],
          [0.4, 'æ'],
          [0.6, 'æ'],
        ],
        ...q,
      });
    case 'snore':
      return voice({
        dur: 1.15,
        f0: [
          [0, b * 0.34],
          [0.55, b * 0.42],
        ],
        amp: [
          [0, 0],
          [0.12, 0.7],
          [0.45, 0.9],
          [0.56, 0.05],
          [0.68, 0.3],
          [1.0, 0.18],
          [1.14, 0],
        ],
        breath: [
          [0, 0.45],
          [0.5, 0.5],
          [0.58, 1],
          [1.1, 1],
        ],
        says: [
          [0, 'm'],
          [0.5, 'ø'],
          [0.65, 'u'],
          [1.1, 'u'],
        ],
        head,
        growl: 0.9,
      });
    case 'boo':
      return voice({
        dur: 0.75,
        f0: [
          [0, b * 0.8],
          [0.15, b * 1.05 * j],
          [0.72, b * 0.72],
        ],
        amp: [
          [0, 0],
          [0.04, 0.9],
          [0.5, 1],
          [0.74, 0],
        ],
        breath: [
          [0, 0.1],
          [0.7, 0.2],
        ],
        says: [
          [0, 'm'],
          [0.06, 'æ'],
          [0.7, 'æ'],
        ],
        ...q,
        vib: [15, 0.06],
      });
  }
}
/** The king's great number. */
export function burp(): Float32Array {
  reseed(5);
  const a = voice({
    dur: 1.5,
    f0: [
      [0, 70],
      [0.15, 96],
      [0.5, 74],
      [0.9, 88],
      [1.45, 46],
    ],
    amp: [
      [0, 0],
      [0.03, 1],
      [0.5, 0.95],
      [0.62, 0.7],
      [0.75, 1],
      [1.2, 0.8],
      [1.49, 0],
    ],
    breath: [
      [0, 0.25],
      [1.4, 0.4],
    ],
    says: [
      [0, 'u'],
      [0.15, 'o'],
      [0.5, 'ø'],
      [0.8, 'o'],
      [1.2, 'æ'],
      [1.45, 'u'],
    ],
    growl: 1,
    head: 0.66,
    vib: [23, 0.16],
    drive: 3.5,
  });
  return level(a, 0.9);
}
export function gulp(): Float32Array {
  reseed(9);
  return voice({
    dur: 0.9,
    f0: [
      [0, 120],
      [0.85, 210],
    ],
    amp: [
      [0, 0],
      [0.7, 0.9],
      [0.88, 0],
    ],
    breath: [
      [0, 1],
      [0.85, 0.92],
    ],
    says: [
      [0, 'u'],
      [0.4, 'o'],
      [0.85, 'a'],
    ],
    growl: 0.3,
    head: 0.8,
  });
}
export function munch(): Float32Array {
  reseed(12);
  const one = (f: number): Float32Array =>
    voice({
      dur: 0.2,
      f0: [
        [0, f],
        [0.18, f * 0.8],
      ],
      amp: [
        [0, 0],
        [0.03, 0.9],
        [0.12, 0.7],
        [0.19, 0],
      ],
      breath: [
        [0, 0.7],
        [0.05, 0.15],
        [0.19, 0.3],
      ],
      says: [
        [0, 'm'],
        [0.05, 'a'],
        [0.17, 'm'],
      ],
      growl: 0.7,
      head: 0.75,
    });
  return level(
    mix(0.85, [
      [one(118), 0, 1],
      [one(132), 0.21, 1],
      [one(110), 0.42, 1],
      [one(96), 0.62, 0.8],
    ]),
    0.6,
  );
}

// ------------------------------------------------------------------ the house

/** Hands: `dur` seconds that can go round and round. */
export function applause(dur = 3, people = 34): Float32Array {
  reseed(77);
  const n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  for (let k = 0; k < people; k++) {
    const rate = 3.6 + rnd() * 2.6,
      per = Math.max(1, Math.round(dur * rate)),
      f = 700 + rnd() * 1500,
      r = 0.9 + rnd() * 0.05,
      g = 0.25 + 0.75 * rnd() ** 2,
      ph = rnd();
    for (let c = 0; c < per; c++) {
      const s = Math.floor(((c + ph + (rnd() - 0.5) * 0.22) / per) * n),
        len = Math.floor(RATE * (0.018 + rnd() * 0.016)),
        c1 = 2 * r * Math.cos((2 * Math.PI * f * (0.9 + rnd() * 0.2)) / RATE),
        c2 = -r * r;
      let y1 = 0,
        y2 = 0;
      for (let i = 0; i < len; i++) {
        const x = (rnd() * 2 - 1) * Math.exp(-i / (RATE * 0.0045)),
          y = x + c1 * y1 + c2 * y2;
        y2 = y1;
        y1 = y;
        o[(s + i + n) % n]! += y * g;
      }
    }
  }
  let p = 1e-6;
  for (const x of o) p = Math.max(p, Math.abs(x));
  for (let i = 0; i < n; i++) o[i] = Math.tanh((o[i]! / p) * 2.2) * 0.6;
  return o;
}
export function crowd(kind: 'cheer' | 'aww' | 'ooh' | 'laugh', people = 13): Float32Array {
  const parts: [Float32Array, number, number][] = [];
  const dur = kind === 'laugh' ? 1.5 : kind === 'cheer' ? 1.7 : 1.25;
  for (let k = 0; k < people; k++) {
    reseed(300 + k * 131 + kind.length * 17);
    const kid = rnd() < 0.55,
      b = kid ? 290 + rnd() * 190 : 130 + rnd() * 90,
      head = kid ? 1.22 + rnd() * 0.15 : 0.98 + rnd() * 0.1,
      t0 = rnd() * 0.16,
      d = dur - 0.25 - rnd() * 0.25;
    let a: Float32Array;
    if (kind === 'cheer')
      a = voice({
        dur: d,
        f0: [
          [0, b],
          [0.2, b * 1.5],
          [d * 0.7, b * (1.35 + rnd() * 0.3)],
          [d, b * 0.95],
        ],
        amp: [
          [0, 0],
          [0.12, 1],
          [d * 0.65, 0.8],
          [d - 0.01, 0],
        ],
        breath: [
          [0, 0.3],
          [d, 0.4],
        ],
        says: [
          [0, 'i'],
          [0.12, 'e'],
          [d * 0.4, 'æ'],
          [d, 'æ'],
        ],
        head,
        growl: 0.12,
        vib: [5 + rnd() * 2, 0.02],
      });
    else if (kind === 'aww')
      a = voice({
        dur: d,
        f0: [
          [0, b * 1.12],
          [0.25, b * 1.18],
          [d, b * 0.74],
        ],
        amp: [
          [0, 0],
          [0.18, 1],
          [d * 0.6, 0.8],
          [d - 0.01, 0],
        ],
        breath: [
          [0, 0.3],
          [d, 0.4],
        ],
        says: [
          [0, 'o'],
          [d * 0.6, 'o'],
          [d, 'u'],
        ],
        head,
        vib: [5, 0.012],
      });
    else if (kind === 'ooh')
      a = voice({
        dur: d,
        f0: [
          [0, b * 0.9],
          [0.4, b * 1.35],
          [d, b * 1.05],
        ],
        amp: [
          [0, 0],
          [0.2, 1],
          [d * 0.6, 0.8],
          [d - 0.01, 0],
        ],
        breath: [
          [0, 0.35],
          [d, 0.45],
        ],
        says: [
          [0, 'u'],
          [d * 0.5, 'o'],
          [d, 'u'],
        ],
        head,
        vib: [5, 0.012],
      });
    else {
      const s = seed;
      a = say('laugh', b / 200, 0.05, k % 4);
      seed = s;
    }
    parts.push([a, kind === 'laugh' ? rnd() * 0.7 : t0, 0.5 + 0.5 * rnd()]);
  }
  return level(mix(dur, parts), 0.6);
}

// ------------------------------------------------------------------ the orchestra pit

/** Struck metal: [Hz, loudness, seconds to fade]. */
export function bell(dur: number, parts: [number, number, number][], noise = 0, bend = 0): Float32Array {
  const n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  for (const [f, g, d] of parts) {
    let ph = rnd() * 6.28;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      ph += (2 * Math.PI * f * (1 + bend * Math.exp(-t * 9))) / RATE;
      o[i]! += Math.sin(ph) * g * Math.exp(-t / d) * (1 - Math.exp(-t * 400));
    }
  }
  if (noise) for (let i = 0; i < n; i++) o[i]! += (rnd() * 2 - 1) * noise * Math.exp(-i / RATE / 0.018);
  return o;
}
export function gong(): Float32Array {
  reseed(21);
  const o = bell(
    3.2,
    [
      [92, 0.9, 1.5],
      [147, 0.7, 1.3],
      [208, 0.8, 1.1],
      [271, 0.6, 0.95],
      [336, 0.55, 0.8],
      [421, 0.5, 0.7],
      [533, 0.4, 0.55],
      [688, 0.35, 0.42],
      [871, 0.28, 0.34],
      [1130, 0.2, 0.26],
    ],
    0.35,
    0.02,
  );
  const n = o.length;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    o[i]! *= 1 + 0.35 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, t * 2);
  }
  return level(o, 0.85);
}
export function ding(f = 1318): Float32Array {
  reseed(31);
  return level(
    bell(
      0.7,
      [
        [f, 1, 0.22],
        [f * 2.76, 0.4, 0.1],
        [f * 5.4, 0.18, 0.05],
      ],
      0.08,
    ),
    0.5,
  );
}
export function band(o: Float32Array, lo: (t: number) => number, q: number): Float32Array {
  let a = 0,
    b = 0;
  for (let i = 0; i < o.length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(lo(i / RATE), RATE * 0.23)) / RATE);
    a += f * b;
    const h = o[i]! - a - q * b;
    b += f * h;
    o[i] = b;
  }
  return o;
}
export const noise = (dur: number, env: (t: number) => number): Float32Array => {
  const o = new Float32Array(Math.floor(dur * RATE));
  for (let i = 0; i < o.length; i++) o[i] = (rnd() * 2 - 1) * env(i / RATE);
  return o;
};
export function cymbal(): Float32Array {
  reseed(41);
  const o = noise(1.5, (t) => Math.exp(-t / 0.38) * (1 - Math.exp(-t * 300)));
  let p = 0;
  for (let i = 0; i < o.length; i++) {
    const x = o[i]!;
    o[i] = x - p;
    p = x;
  }
  const m = bell(1.5, [
    [3120, 0.1, 0.4],
    [4210, 0.09, 0.35],
    [5340, 0.08, 0.3],
    [6630, 0.07, 0.25],
  ]);
  for (let i = 0; i < o.length; i++) o[i]! += m[i]!;
  return level(o, 0.5);
}
/** A drum roll that swells and ends in a crash. */
export function roll(dur = 1.3): Float32Array {
  reseed(43);
  const o = new Float32Array(Math.floor((dur + 1.2) * RATE));
  let t = 0,
    k = 0;
  while (t < dur) {
    const g = 0.16 + 0.84 * (t / dur) ** 1.6,
      s = Math.floor(t * RATE);
    for (let i = 0; i < RATE * 0.07; i++) {
      const q = i / RATE;
      o[s + i]! +=
        ((rnd() * 2 - 1) * Math.exp(-q / 0.02) * 0.6 +
          Math.sin(2 * Math.PI * (195 + 60 * Math.exp(-q * 60)) * q) * Math.exp(-q / 0.028) * 0.5) *
        g *
        (k % 2 ? 0.8 : 1);
    }
    t += 0.043 + rnd() * 0.004;
    k++;
  }
  const c = cymbal(),
    s = Math.floor(dur * RATE);
  for (let i = 0; i < c.length && s + i < o.length; i++) o[s + i]! += c[i]! * 2.0;
  for (let i = 0; i < RATE * 0.25; i++) {
    const q = i / RATE;
    o[s + i]! += Math.sin(2 * Math.PI * (62 + 70 * Math.exp(-q * 30)) * q) * Math.exp(-q / 0.09) * 1.3;
  }
  return level(o, 0.75);
}
/** A slide whistle, up or down. */
export function slide(up: boolean, dur = 0.7): Float32Array {
  reseed(51);
  const n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n,
      k = up ? t ** 1.2 : 1 - t ** 0.85,
      f = 480 * 2 ** (k * 1.75) * (1 + 0.018 * Math.sin((i / RATE) * 2 * Math.PI * 7.5));
    ph += (2 * Math.PI * f) / RATE;
    o[i] = (Math.sin(ph) + 0.18 * Math.sin(ph * 2) + (rnd() - 0.5) * 0.1) * Math.min(1, t * 22, (1 - t) * 9);
  }
  return level(o, 0.35);
}
export function boing(): Float32Array {
  reseed(53);
  const n = Math.floor(0.55 * RATE),
    o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      f = 150 + 210 * t + 95 * Math.exp(-t * 4) * Math.sin(2 * Math.PI * (17 + 12 * t) * t);
    ph += (2 * Math.PI * f) / RATE;
    o[i] = (Math.sin(ph) + 0.5 * Math.sin(ph * 2 + 0.5) + 0.3 * Math.sin(ph * 3)) * Math.exp(-t / 0.17);
  }
  return level(o, 0.5);
}
export function pop(): Float32Array {
  reseed(55);
  const n = Math.floor(0.09 * RATE),
    o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    ph += (2 * Math.PI * (330 + 900 * (t / 0.09) ** 1.5)) / RATE;
    o[i] = Math.sin(ph) * Math.exp(-t / 0.022);
  }
  return level(o, 0.55);
}
export function poof(): Float32Array {
  reseed(57);
  return level(
    band(
      noise(0.5, (t) => Math.exp(-t / 0.12) * (1 - Math.exp(-t * 120))),
      (t) => 900 * Math.exp(-t * 5) + 160,
      0.9,
    ),
    0.7,
  );
}
export function squeak(): Float32Array {
  reseed(59);
  const n = Math.floor(0.16 * RATE),
    o = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    ph += (2 * Math.PI * (1250 + 700 * Math.sin(t * 2.6) + 60 * Math.sin(i * 0.05))) / RATE;
    o[i] = (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.sin(Math.PI * t) ** 0.6 * (0.7 + 0.3 * Math.sin(i * 0.11));
  }
  return level(o, 0.28);
}
export function bang(k = 0): Float32Array {
  reseed(61 + k);
  const o = noise(1.1, (t) => Math.exp(-t / 0.05) + 0.16 * Math.exp(-t / 0.3) * (rnd() < 0.1 ? 3 : 0.35));
  band(o, (t) => 2300 * Math.exp(-t * 7) + 420, 0.8);
  for (let i = 0; i < RATE * 0.3; i++) {
    const t = i / RATE;
    o[i]! += Math.sin(2 * Math.PI * (58 + 90 * Math.exp(-t * 28)) * t) * Math.exp(-t / 0.07) * 0.9;
  }
  return level(o, 0.75);
}
export function fizz(): Float32Array {
  reseed(65);
  return level(
    band(
      noise(0.34, (t) => Math.min(1, t * 30) * Math.exp(-t / 0.16)),
      (t) => 1700 + 3600 * t,
      0.32,
    ),
    0.35,
  );
}
/** Heavy cloth on its rail. */
export function drape(dur = 1.5): Float32Array {
  reseed(67);
  const o = band(
    noise(dur, (t) => Math.sin(Math.PI * Math.min(1, t / dur)) ** 1.4 * (0.75 + 0.25 * Math.sin(t * 31))),
    (t) => 420 + 700 * Math.sin((Math.PI * t) / dur),
    0.75,
  );
  for (let k = 0; k < 13; k++) {
    const s = Math.floor((0.08 + (k / 13) * 0.8 * dur) * RATE),
      f = 2100 + rnd() * 1500;
    for (let i = 0; i < 700 && s + i < o.length; i++)
      o[s + i]! += Math.sin(i * f * 0.000285) * Math.exp(-i / 90) * 0.16;
  }
  return level(o, 0.5);
}
export function chill(): Float32Array {
  reseed(69);
  const p: [Float32Array, number, number][] = [];
  for (let i = 0; i < 9; i++)
    p.push([
      bell(0.5, [[1900 + rnd() * 3200, 1, 0.08 + rnd() * 0.1]], 0.03),
      i * 0.028 + rnd() * 0.02,
      0.4 + rnd() * 0.4,
    ]);
  return level(mix(0.75, p), 0.4);
}
export function sizzle(): Float32Array {
  reseed(71);
  return level(
    band(
      noise(0.8, (t) => (1 - Math.exp(-t * 60)) * Math.exp(-t / 0.35) * (0.5 + 0.5 * rnd())),
      (t) => 3800 - 1800 * t,
      0.45,
    ),
    0.4,
  );
}
/** The wind machine: a drum of cloth, `dur` seconds that can go round and round. */
export function wind(dur = 4): Float32Array {
  reseed(81);
  const over = 0.6,
    n = Math.floor(dur * RATE),
    m = Math.floor(over * RATE),
    a = noise(dur + over, () => 1),
    b = Float32Array.from(a),
    w = (k: number, t: number): number => Math.sin((2 * Math.PI * k * t) / dur);
  band(a, (t) => 430 + 170 * w(1, t) + 90 * w(3, t + 0.4), 0.55);
  band(b, (t) => 1150 + 330 * w(1, t + 0.2) + 160 * w(2, t), 0.1);
  const o = new Float32Array(n);
  for (let i = 0; i < a.length; i++) a[i] = a[i]! + 0.3 * b[i]! * (0.6 + 0.4 * w(2, i / RATE));
  for (let i = 0; i < n; i++) {
    const k = i < m ? i / m : 1;
    o[i] = a[i]! * Math.sqrt(k) + (i < m ? (a[n + i] ?? 0) * Math.sqrt(1 - k) : 0);
  }
  let p = 1e-6;
  for (const x of o) p = Math.max(p, Math.abs(x));
  for (let i = 0; i < n; i++) o[i] = Math.tanh((o[i]! / p) * 2) * 0.55;
  return o;
}
/** The thunder sheet: a crack, and then it rolls away. */
export function thunder(): Float32Array {
  reseed(83);
  const dur = 2.8,
    crack = noise(
      dur,
      (t) =>
        Math.exp(-t / 0.045) +
        0.5 * Math.exp(-(((t - 0.11) / 0.03) ** 2)) +
        0.35 * Math.exp(-(((t - 0.2) / 0.04) ** 2)),
    );
  band(crack, (t) => 2600 * Math.exp(-t * 6) + 500, 0.8);
  const bumps = Array.from({ length: 9 }, () => [0.1 + rnd() * 1.6, 0.06 + rnd() * 0.16, 0.4 + rnd() * 0.6] as const),
    roll = noise(
      dur,
      (t) =>
        (1 - Math.exp(-t * 30)) *
        Math.exp(-t / 0.95) *
        (0.35 + bumps.reduce((s, [at, w, g]) => s + g * Math.exp(-(((t - at) / w) ** 2)), 0)),
    );
  band(roll, (t) => 330 * Math.exp(-t * 0.9) + 95, 0.55);
  for (let i = 0; i < roll.length; i++) roll[i] = Math.tanh(roll[i]! * 1.6) * 1.0 + crack[i]! * 1.1;
  return level(roll, 0.85);
}
/** Electricity where it should not be. */
export function zap(): Float32Array {
  reseed(85);
  let ph = 0;
  const o = noise(0.5, (t) => (rnd() < 0.5 + 0.5 * Math.sin(t * 640) ? 1 : 0.15) * Math.exp(-t / 0.16));
  band(o, (t) => 3600 - 2600 * t, 0.7);
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    ph += (105 + 40 * Math.sin(t * 60)) / RATE;
    o[i] = o[i]! + ((ph % 1) - 0.5) * 0.8 * Math.exp(-t / 0.13);
  }
  return level(o, 0.6);
}
/** Somebody has pulled the plug: a clunk, and the hum of the lamps runs down. `up`: they come back. */
export function power(up = false): Float32Array {
  reseed(87);
  const dur = up ? 0.75 : 1.0,
    o = new Float32Array(Math.floor(dur * RATE));
  let ph = 0,
    lp = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE,
      k = up ? Math.min(1, t / 0.5) : Math.exp(-t / 0.34),
      f = 46 + 128 * k;
    ph += f / RATE;
    const x = ((ph % 1) - 0.5) * 1.2 + 0.5 * Math.sin(4 * Math.PI * ph);
    lp += (x - lp) * (0.1 + 0.3 * k);
    o[i] = lp * (up ? Math.min(1, t * 9) * Math.exp(-Math.max(0, t - 0.42) / 0.09) : Math.exp(-t / 0.42));
  }
  const c = noise(0.09, (t) => Math.exp(-t / 0.016));
  band(c, () => 1500, 0.7);
  const s = up ? Math.floor(0.42 * RATE) : 0;
  for (let i = 0; i < c.length; i++) o[s + i]! += c[i]! * 1.5;
  for (let i = 0; i < RATE * 0.12; i++) {
    const t = i / RATE;
    o[s + i]! += Math.sin(2 * Math.PI * (150 + 90 * Math.exp(-t * 50)) * t) * Math.exp(-t / 0.03) * 1.1;
  }
  return level(o, 0.62);
}
/** Trumpets: the short call when the show begins (`grand` for the finale). */
export function fanfare(grand = false): Float32Array {
  reseed(73);
  const horn = (f: number, d: number): Float32Array => {
    const n = Math.floor(d * RATE),
      o = new Float32Array(n);
    let ph = 0,
      lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE,
        a = Math.min(1, t * 34) * Math.min(1, (d - t) * 16) * (0.82 + 0.18 * Math.exp(-t * 12));
      ph += (2 * Math.PI * f * (1 - 0.02 * Math.exp(-t * 45) + 0.004 * Math.sin(t * 34))) / RATE;
      let x = 0;
      for (let h = 1; h < 10; h++) x += Math.sin(ph * h) / h ** (1.5 - 0.6 * a);
      lp += (x - lp) * (0.22 + 0.5 * a);
      o[i] = lp * a;
    }
    return o;
  };
  const C = 523.25,
    notes: [number, number, number][] = grand
      ? [
          [1, 0, 0.13],
          [1, 0.15, 0.13],
          [1, 0.3, 0.13],
          [1.335, 0.45, 0.3],
          [1.26, 0.78, 0.13],
          [1.335, 0.93, 0.13],
          [1.5, 1.08, 0.85],
        ]
      : [
          [1, 0, 0.11],
          [1.26, 0.12, 0.11],
          [1.5, 0.24, 0.11],
          [2, 0.36, 0.62],
        ];
  const p: [Float32Array, number, number][] = [];
  for (const [k, t, d] of notes)
    for (const [m, g] of [
      [1, 1],
      [0.75, 0.5],
      [0.5, 0.55],
    ] as const)
      p.push([horn(C * k * m, d), t, g]);
  return level(mix(grand ? 2.1 : 1.15, p), 0.55);
}

// ------------------------------------------------------------------ those who came later

/** A stopper comes out of something full of air. */
export function plop(): Float32Array {
  reseed(101);
  const n = Math.floor(0.2 * RATE),
    o = new Float32Array(n);
  let ph = 0,
    lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    ph += (2 * Math.PI * (170 + 620 * (1 - Math.exp(-t / 0.035)))) / RATE;
    lp += ((rnd() * 2 - 1) * Math.exp(-t / 0.004) - lp) * 0.6;
    o[i] = (Math.sin(ph) + 0.35 * Math.sin(2 * ph)) * Math.exp(-t / 0.045) + lp * 1.4;
  }
  return level(o, 0.7);
}
/** And off it goes: a balloon let go of, that flaps its lip until there is nothing left to flap with. */
export function pfff(dur = 1.25): Float32Array {
  reseed(103);
  const n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  let ph = 0,
    lp = 0,
    hp = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      u = t / dur,
      f =
        (330 - 170 * u) *
        (1 + 0.3 * Math.sin(2 * Math.PI * 4.7 * t + 0.4) + 0.12 * Math.sin(2 * Math.PI * 12.3 * t)) *
        (1 + (rnd() - 0.5) * 0.05);
    ph += f / RATE;
    ph -= Math.floor(ph);
    const w = rnd() * 2 - 1,
      flap = ph < 0.42 ? Math.sin((Math.PI * ph) / 0.42) : 0,
      x = flap * (0.75 + 0.5 * w) - 0.24 + w * 0.14;
    // A small hollow, and nothing of what is deep.
    const r = 0.93,
      c = 2 * r * Math.cos((2 * Math.PI * (980 - 260 * u)) / RATE),
      y = x + c * b1 - r * r * b2;
    b2 = b1;
    b1 = y;
    lp += (y - lp) * 0.7;
    hp += (lp - hp) * 0.03;
    const sputter = u > 0.72 ? (Math.sin(2 * Math.PI * (19 - 9 * u) * t) > -0.1 ? 1 : 0.12) : 1;
    o[i] = (lp - hp) * Math.min(1, t * 60) * (1 - u) ** 0.45 * sputter;
  }
  return level(o, 0.55);
}
/** Somebody blows himself up, and it stretches. */
export function inflate(dur = 0.95): Float32Array {
  reseed(105);
  const n = Math.floor(dur * RATE),
    o = noise(dur, (t) => Math.min(1, t * 9) * (1 - t / dur) ** 0.4 * (0.55 + 0.45 * Math.sin(t * 19) ** 2));
  band(o, (t) => 520 + 900 * (t / dur) ** 1.5, 0.5);
  let ph = 0,
    p = 1e-6;
  for (const x of o) p = Math.max(p, Math.abs(x));
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      u = t / dur;
    ph += (2 * Math.PI * (700 + 900 * u + 130 * Math.sin(t * 43))) / RATE;
    const rub = Math.max(0, Math.sin(t * 31)) ** 3 * u * u * 0.4;
    o[i] = o[i]! / p + (Math.sin(ph) + 0.4 * Math.sin(2 * ph)) * rub;
  }
  return level(o, 0.42);
}
/** A crank with a tune in it, that stops on the last note but one. */
export function crank(): Float32Array {
  reseed(107);
  const dur = 0.62,
    n = Math.floor(dur * RATE),
    parts: [Float32Array, number, number][] = [];
  const pling = (f: number): Float32Array => {
    const m = Math.floor(0.42 * RATE),
      a = new Float32Array(m);
    for (let i = 0; i < m; i++) {
      const t = i / RATE;
      a[i] =
        Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.13) +
        0.4 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / 0.045) +
        0.16 * Math.sin(2 * Math.PI * f * 5.4 * t) * Math.exp(-t / 0.02);
    }
    return a;
  };
  [784, 1047, 784, 1319, 1568, 1976].forEach((f, i) => parts.push([pling(f), 0.02 + i * 0.096, 0.5]));
  // The ratchet, quicker and quicker.
  for (let i = 0; i < 9; i++) {
    const m = Math.floor(0.018 * RATE),
      a = new Float32Array(m);
    for (let j = 0; j < m; j++) a[j] = (rnd() * 2 - 1) * Math.exp(-j / (RATE * 0.0028));
    parts.push([a, dur * (1 - (1 - i / 9) ** 1.35) * 0.95, 0.55]);
  }
  const o = mix(dur, parts);
  for (let i = 0; i < n; i++) o[i]! *= Math.min(1, (n - i) / (0.05 * RATE));
  return level(o, 0.45);
}
/** Knuckles, or a tomato, on the lid of an empty box. */
export function clonk(): Float32Array {
  reseed(109);
  const one = (k: number): Float32Array => {
    const n = Math.floor(0.2 * RATE),
      a = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      lp += ((rnd() * 2 - 1) * Math.exp(-t / 0.003) - lp) * 0.5;
      a[i] =
        Math.sin(2 * Math.PI * 236 * k * t) * Math.exp(-t / 0.05) +
        0.7 * Math.sin(2 * Math.PI * 517 * k * t + 0.6) * Math.exp(-t / 0.028) +
        0.35 * Math.sin(2 * Math.PI * 1190 * k * t) * Math.exp(-t / 0.011) +
        lp * 1.6;
    }
    return a;
  };
  return level(
    mix(0.34, [
      [one(1), 0, 1],
      [one(1.07), 0.105, 0.6],
    ]),
    0.65,
  );
}
/** A great breath: now it comes. */
export function gasp(): Float32Array {
  reseed(111);
  return voice({
    dur: 0.75,
    f0: [
      [0, 300],
      [0.7, 520],
    ],
    amp: [
      [0, 0],
      [0.08, 0.5],
      [0.58, 1],
      [0.7, 0.2],
      [0.75, 0],
    ],
    breath: [
      [0, 1],
      [0.75, 1],
    ],
    says: [
      [0, 'u'],
      [0.3, 'æ'],
      [0.7, 'a'],
    ],
    head: 1.15,
  });
}
/** A high note that does not end: it goes round and round. */
export function aria(dur = 2): Float32Array {
  reseed(113);
  const over = 0.3,
    f = 932,
    a = voice({
      dur: dur + over,
      f0: [
        [0, f],
        [dur + over, f],
      ],
      amp: [
        [0, 1],
        [dur + over, 1],
      ],
      breath: [
        [0, 0.05],
        [dur + over, 0.05],
      ],
      says: [[0, 'a']],
      vib: [6.5, 0.026],
      head: 1.2,
    }),
    n = Math.floor(dur * RATE),
    m = Math.floor(over * RATE) - 240,
    o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i < m ? i / m : 1;
    o[i] = a[i]! * Math.sqrt(k) + (i < m ? (a[n + i] ?? 0) * Math.sqrt(1 - k) : 0);
  }
  for (let i = 0; i < n; i++) o[i]! *= 0.8;
  return o;
}
/** Something big and soft comes down on the boards. The deep end of that is in the recorded thuds, and a phone hardly plays it:
 *  this is the rest, the hollow floor, the fur, and the arms and legs that come after. */
export function flump(take = 0): Float32Array {
  reseed(121 + take * 37);
  const n = Math.floor(0.34 * RATE),
    a = new Float32Array(n),
    k = [1, 0.9, 1.11, 0.95, 1.06][take % 5]!,
    boards = (
      [
        [212, 0.07, 1],
        [338, 0.052, 0.85],
        [493, 0.036, 0.6],
        [718, 0.022, 0.35],
      ] as const
    ).map(([f, d, g]) => [f * k * (0.96 + rnd() * 0.08), d, g, rnd() * 6.28] as const),
    // When what is loose on it lands: first the body, then an arm or two.
    falls = [
      [0, 1],
      [0.055 + rnd() * 0.04, 0.3 + rnd() * 0.14],
      [0.12 + rnd() * 0.05, 0.14 + rnd() * 0.1],
    ] as const;
  let lo = 0,
    hi = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      w = rnd() * 2 - 1;
    let fur = 0,
      wood = 0;
    for (const [t0, g] of falls) {
      const u = t - t0;
      if (u < 0) continue;
      const up = Math.min(1, u / 0.004);
      fur += g * up * Math.exp(-u / 0.038);
      for (const [f, d, h, ph] of boards)
        wood +=
          g * g * h * up * Math.exp(-u / d) * Math.sin(2 * Math.PI * f * (1 + 0.22 * Math.exp(-u / 0.012)) * u + ph);
    }
    // The fur is a breath of noise that closes as it settles.
    const c = 1 - Math.exp((-2 * Math.PI * (420 + 1500 * Math.exp(-t / 0.03))) / RATE);
    lo += (w - lo) * c;
    hi += (lo - hi) * 0.07;
    a[i] = 0.42 * wood + 1.5 * fur * (lo - hi);
  }
  return loud(level(a, 1));
}
/** A house full of people who are waiting for the next one: talk one cannot make out, from behind. Goes round and round. */
export function hall(dur = 7, people = 15): Float32Array {
  const n = Math.floor(dur * RATE),
    o = new Float32Array(n);
  for (let k = 0; k < people; k++) {
    reseed(900 + k * 173);
    const kid = rnd() < 0.35,
      b = kid ? 250 + rnd() * 90 : 105 + rnd() * 105,
      head = kid ? 1.2 : 0.95 + rnd() * 0.12,
      g = 0.35 + 0.65 * rnd();
    let t = rnd() * 2;
    while (t < dur - 0.6 + rnd()) {
      const d = 0.5 + rnd() * 1.1,
        steps = Math.max(3, Math.round(d * 5.2)),
        says: [number, Vowel][] = [],
        f0: [number, number][] = [],
        amp: [number, number][] = [[0, 0]];
      for (let i = 0; i < steps; i++) {
        const u = (i / steps) * d;
        says.push([u, (['a', 'e', 'o', 'ø', 'm', 'i', 'u'] as const)[Math.floor(rnd() * 7)]!]);
        f0.push([u, b * (0.88 + rnd() * 0.34) * (1.08 - (0.2 * i) / steps)]);
        amp.push([u + (0.3 * d) / steps, 0.7 + 0.3 * rnd()], [u + (0.86 * d) / steps, 0.12 + 0.2 * rnd()]);
      }
      amp.push([d, 0]);
      const a = voice({ dur: d, f0, amp, breath: [[0, 0.3]], says, head }),
        s = Math.floor(t * RATE);
      for (let i = 0; i < a.length; i++) o[(s + i) % n]! += a[i]! * g;
      t += d + 0.35 + rnd() * 1.9;
    }
  }
  // Far off, and the walls answer: twice round, so that the end runs into the beginning.
  const D = [0.0311, 0.0437, 0.0571, 0.0713].map((s) => new Float32Array(Math.floor(s * RATE))),
    at = [0, 0, 0, 0];
  let l1 = 0,
    l2 = 0,
    h = 0;
  for (let i = 0; i < 2 * n; i++) {
    const x = o[i % n]!;
    l1 += (x - l1) * 0.2;
    l2 += (l1 - l2) * 0.2;
    h += (l2 - h) * 0.05;
    const dry = l2 - h;
    let wet = 0;
    for (let j = 0; j < 4; j++) {
      const q = D[j]!,
        p = at[j]!,
        y = q[p]!;
      wet += y;
      q[p] = dry + y * 0.72;
      at[j] = (p + 1) % q.length;
    }
    if (i >= n) o[i - n] = dry * 0.5 + wet * 0.2; // (what it is read from again has been read already)
  }
  return level2(o, 0.6);
}
/** As loud as that at the most, with the ends left as they are: for what goes round. */
function level2(a: Float32Array, to: number): Float32Array {
  let p = 1e-6;
  for (const x of a) p = Math.max(p, Math.abs(x));
  return a.map((x) => (x * to) / p);
}
