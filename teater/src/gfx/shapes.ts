import * as THREE from 'three';
import { TAU } from '../core/math';
import { Cut, hard, heap, P2, rng, soft } from './boards';

/** Everything the scene painter can draw: hills, trees, houses, waves. Each
 *  comes as a list of sheets, standing on the floor at x 0 unless told
 *  otherwise. */

export const disc = (r: number, x = 0, y = 0, n = 48): THREE.Shape =>
  hard(Array.from({ length: n }, (_, i): P2 => [x + r * Math.cos((i / n) * TAU), y + r * Math.sin((i / n) * TAU)]));
export const rect = (w: number, h: number, x = 0, y = 0): THREE.Shape =>
  hard([
    [x - w / 2, y],
    [x + w / 2, y],
    [x + w / 2, y + h],
    [x - w / 2, y + h],
  ]);
export const star = (r: number, x = 0, y = 0, turn = 0, points = 5, inner = 0.48): THREE.Shape =>
  hard(
    Array.from({ length: points * 2 }, (_, i): P2 => {
      const a = Math.PI / 2 + turn + (i / (points * 2)) * TAU,
        q = i % 2 ? r * inner : r;
      return [x + Math.cos(a) * q, y + Math.sin(a) * q];
    }),
  );
/** A stroke of the brush: pointed at both ends, bent upwards by `bend`. */
export function stroke(x: number, y: number, w: number, h: number, turn = 0, bend = 0.12): THREE.Shape {
  const up: P2[] = [],
    lo: P2[] = [],
    c = Math.cos(turn),
    s = Math.sin(turn);
  for (let i = 0; i <= 8; i++) {
    const t = i / 8,
      a = (t - 0.5) * w,
      m = bend * w * (1 - (2 * t - 1) ** 2),
      k = (h / 2) * Math.sin(Math.PI * t) ** 0.7;
    for (const [l, b] of [
      [up, m + k],
      [lo, m - k],
    ] as const)
      l.push([x + a * c - b * s, y + a * s + b * c]);
  }
  return hard([...up, ...lo.slice(1, -1).reverse()]);
}
/** Marks that are only a colour, with no line of their own. */
export const marks = (shape: THREE.Shape[], top: string, z: number): Cut => ({ shape, top, z, line: 0, lit: 0 });
export const mix = (a: string, b: string, k: number): string =>
  '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

type Hill = { tufts?: number; z?: number; band?: string; dots?: string };
/** How high such a line of hills is at x. */
export function rise(h: number, amp: number, seed: number): (x: number) => number {
  const r = rng(seed),
    a = r() * 9,
    b = r() * 9;
  return (x) => h + amp * (0.6 * Math.sin(x * 0.85 + a) + 0.4 * Math.sin(x * 1.9 + b));
}
/** A line of hills from side to side, with tufts of grass along the top. */
export function hills(w: number, h: number, amp: number, seed: number, top: string, low: string, o: Hill = {}): Cut[] {
  const r = rng(seed + 500),
    f = rise(h, amp, seed),
    a = seed * 1.7,
    b = seed * 0.9,
    pts: P2[] = [],
    z = o.z ?? 0,
    k = o.tufts ?? 0;
  let next = -w / 2 + r() * 0.6;
  for (let x = -w / 2; x <= w / 2; x += 0.1) {
    pts.push([x, f(x)]);
    if (k && x > next) {
      const q = k * (0.8 + 0.5 * r()),
        y = f(x + 0.05);
      for (const [u, v] of [
        [0.02, 0.0],
        [0.0, 0.62],
        [0.045, 0.14],
        [0.075, 1],
        [0.095, 0.16],
        [0.155, 0.66],
        [0.13, 0.02],
      ] as const)
        pts.push([x + u * (q / 0.16), y + v * q - 0.005]);
      x += 0.13 * (q / 0.16);
      next = x + 0.35 + r() * 0.9;
    }
  }
  const out: Cut[] = [{ shape: hard([...pts, [w / 2, -0.3], [-w / 2, -0.3]]), top, low, z }];
  if (o.band) {
    const l: P2[] = [];
    for (let x = -w / 2; x <= w / 2; x += 0.1)
      l.push([x, f(x) - 0.2 - h * 0.1 - amp * 0.4 * (1 + Math.sin(x * 1.3 + b)) - 0.03 * Math.sin(x * 7 + a)]);
    out.push({ shape: hard([...l, [w / 2, -0.3], [-w / 2, -0.3]]), top: o.band, low, z: z + 0.01, line: 0, lit: 0 });
  }
  if (o.dots)
    out.push(
      marks(
        Array.from({ length: Math.round(w * 2.2) }, () => {
          const x = (r() - 0.5) * w,
            y = f(x) - 0.12 - r() * h * 0.5;
          return stroke(x, y, 0.13 + 0.1 * r(), 0.028, (r() - 0.5) * 0.3, 0.16);
        }),
        o.dots,
        z + 0.02,
      ),
    );
  return out;
}
/** Mountains: a light side, a dark side and snow on top. */
export function peaks(
  list: readonly (readonly [number, number, number])[],
  top: string,
  low: string,
  snow: string,
  seed = 1,
  z = 0,
): Cut[] {
  const r = rng(seed),
    out: Cut[] = [];
  list.forEach(([x, h, w], i) => {
    const l: P2[] = [[x - w, 0]],
      e: P2[] = [],
      q = z + i * 0.03,
      n = 5;
    for (let k = 1; k < n; k++) l.push([x - w + (w * k) / n + (r() - 0.5) * 0.1, (h * k) / n + (r() - 0.35) * 0.16]);
    l.push([x, h]);
    for (let k = n - 1; k > 0; k--) {
      const p: P2 = [x + w - (w * k) / n + (r() - 0.5) * 0.1, (h * k) / n + (r() - 0.35) * 0.16];
      l.push(p);
      e.push(p);
    }
    l.push([x + w, 0]);
    out.push(
      { shape: hard(l), top, low, z: q },
      {
        shape: hard([
          [x, h - 0.02],
          ...e.map(([a, b]): P2 => [a - 0.015, b - 0.01]),
          [x + w - 0.03, 0],
          [x + w * 0.32, 0],
          [x + w * 0.05, h * 0.34],
          [x + w * 0.2, h * 0.55],
        ]),
        top: mix(top, low, 0.72),
        low,
        z: q + 0.008,
        line: 0,
        lit: 0,
      },
    );
    const c = 0.3,
      at = (k: number): P2 => [x - w * k * c, h - h * k * c],
      bt = (k: number): P2 => [x + w * k * c, h - h * k * c];
    out.push({
      shape: hard([
        [x, h + 0.015],
        bt(0.5),
        bt(1),
        [x + w * 0.16, h * 0.76],
        [x + w * 0.07, h * 0.66],
        [x - w * 0.03, h * 0.75],
        [x - w * 0.12, h * 0.68],
        at(1),
        at(0.5),
      ]),
      top: snow,
      low: mix(snow, low, 0.22),
      z: q + 0.015,
      line: 0,
    });
  });
  return out;
}
const puffs = (w: number, seed: number): [number, number, number][] => {
  const r = rng(seed);
  return Array.from(
    { length: 6 },
    (_, i) =>
      [
        (i / 5 - 0.5) * w * 0.74,
        (r() - 0.35) * w * 0.12,
        w * (0.13 + 0.1 * Math.sin((i / 5) * Math.PI) + 0.04 * r()),
      ] as [number, number, number],
  );
};
export function cloud(w: number, seed: number, dark: string, mid: string, light: string, x = 0, y = 0, z = 0): Cut[] {
  const c = puffs(w, seed).map(([a, b, r]): [number, number, number] => [a + x, b + y, r]),
    r = rng(seed + 90),
    at = (k: number, up: number, g: number): [number, number, number][] =>
      c.map(([a, b, q]) => [x + (a - x) * k - w * 0.02, b + up * w, q * g]);
  return [
    {
      shape: heap(
        c.map(([a, b, q]) => [a, b, q * 1.12]),
        128,
      ),
      top: mid,
      low: dark,
      z,
    },
    { shape: heap(at(0.9, 0.03, 0.86), 112), top: light, low: mix(light, mid, 0.55), z: z + 0.012, line: 0, lit: 0 },
    marks(
      Array.from({ length: 4 }, (_, i) => {
        const [a, b, q] = c[1 + i]!;
        return stroke(a + (r() - 0.5) * q * 0.4, b + q * (0.05 + 0.25 * r()), q * 0.95, 0.022 + w * 0.006, 0, 0.3);
      }),
      mix(mid, dark, 0.35),
      z + 0.02,
    ),
  ];
}
export function pine(h: number, dark: string, light: string, x = 0, z = 0, trunk = '#4a2c40', seed = 3): Cut[] {
  const w = h * 0.36,
    r = rng(seed),
    out: Cut[] = [{ shape: rect(h * 0.09, h * 0.3, x, 0), top: trunk, z }],
    ms: THREE.Shape[] = [];
  for (let i = 0; i < 4; i++) {
    const y = h * (0.15 + i * 0.19),
      q = w * (1 - i * 0.215),
      t = h * (0.37 - i * 0.02),
      n = 5 - Math.floor(i / 2),
      low: P2[] = [];
    for (let k = 0; k <= n * 2; k++) {
      const u = k / (n * 2),
        e = (u - 0.5) * 2;
      low.push([x + e * q, y - (k % 2 ? 0 : h * 0.035) + Math.abs(e) * h * 0.05 + (r() - 0.5) * 0.02]);
    }
    out.push({
      shape: hard([
        ...low,
        [x + q * 0.52, y + t * 0.42],
        [x + q * 0.17, y + t * 0.8],
        [x, y + t],
        [x - q * 0.17, y + t * 0.8],
        [x - q * 0.52, y + t * 0.42],
      ]),
      top: light,
      low: mix(light, dark, 0.8),
      z: z + 0.015 + i * 0.015,
    });
    for (let k = 0; k < 3; k++)
      ms.push(
        stroke(x + (r() - 0.35) * q * 0.9, y + t * (0.12 + 0.35 * r()), h * 0.055, h * 0.013, (r() - 0.5) * 0.5, 0.2),
      );
  }
  out.push(marks(ms, dark, z + 0.085));
  return out;
}
/** Circles round a common middle, so their outline is whole. */
const ring = (x: number, y: number, off: number, r: number, seed: number, n = 6): [number, number, number][] => {
  const q = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + q();
    return [x + Math.cos(a) * off, y + Math.sin(a) * off * 0.8, r * (0.86 + 0.28 * q())];
  });
};
export function tree(
  h: number,
  r: number,
  dark: string,
  light: string,
  trunk: string,
  seed: number,
  x = 0,
  z = 0,
): Cut[] {
  const q = rng(seed),
    blobs: [number, number, number][] = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * TAU;
      return i === 8
        ? [x, h, r * 0.8]
        : [x + Math.cos(a) * r * 0.6, h + Math.sin(a) * r * 0.52, r * (0.4 + 0.16 * q())];
    });
  const leaf = (n: number, k: number, up: number): THREE.Shape[] =>
    Array.from({ length: n }, () => {
      const a = q() * TAU,
        d = Math.sqrt(q()) * r * k;
      return stroke(
        x + Math.cos(a) * d,
        h + up * r + Math.sin(a) * d * 0.8,
        r * 0.17,
        r * 0.055,
        0.2 - q() * 0.6,
        0.22,
      );
    });
  return [
    {
      shape: soft(
        [
          [x - r * 0.2, 0],
          [x - r * 0.1, h * 0.45],
          [x - r * 0.44, h * 0.85],
          [x - r * 0.3, h * 0.9],
          [x, h * 0.66],
          [x + r * 0.32, h * 0.95],
          [x + r * 0.42, h * 0.88],
          [x + r * 0.1, h * 0.45],
          [x + r * 0.22, 0],
        ],
        4,
      ),
      top: trunk,
      z,
    },
    marks(
      [
        stroke(x - r * 0.04, h * 0.22, h * 0.1, 0.02, 1.5),
        stroke(x + r * 0.04, h * 0.4, h * 0.09, 0.018, 1.62),
        stroke(x + r * 0.02, h * 0.13, h * 0.07, 0.016, 1.5),
      ],
      mix(trunk, '#000000', 0.35),
      z + 0.01,
    ),
    { shape: heap(blobs, 110), top: mix(light, dark, 0.25), low: dark, z: z + 0.02 },
    {
      shape: heap(ring(x - r * 0.1, h + r * 0.16, r * 0.3, r * 0.44, seed, 7), 80),
      top: light,
      low: mix(light, dark, 0.4),
      z: z + 0.03,
      line: 0,
      lit: 0,
    },
    {
      shape: heap(ring(x - r * 0.2, h + r * 0.36, r * 0.16, r * 0.24, seed + 3), 60),
      top: mix(light, '#fff0b0', 0.42),
      low: light,
      z: z + 0.04,
      line: 0,
      lit: 0,
    },
    marks(leaf(16, 0.88, 0), mix(dark, '#000000', 0.12), z + 0.05),
    marks(leaf(8, 0.55, 0.26), mix(light, '#fff4c0', 0.55), z + 0.055),
  ];
}
export function bush(w: number, dark: string, light: string, seed: number, x = 0, z = 0, berry?: string): Cut[] {
  const q = rng(seed),
    c = Array.from({ length: 5 }, (_, i): [number, number, number] => [
      x + (i / 4 - 0.5) * w * 0.68,
      w * (0.1 + 0.17 * Math.sin((i / 4) * Math.PI) + 0.03 * q()),
      w * (0.17 + 0.05 * q()),
    ]),
    up = c.map(([a, b, r]): [number, number, number] => [x + (a - x) * 0.84 - w * 0.03, b + w * 0.035, r * 0.74]);
  const out: Cut[] = [
    { shape: heap(c, 90, 0), top: light, low: dark, z },
    { shape: heap(up, 70, w * 0.09), top: mix(light, '#fff6b8', 0.3), low: light, z: z + 0.012, line: 0, lit: 0 },
    marks(
      Array.from({ length: 8 }, () =>
        stroke(x + (q() - 0.5) * w * 0.72, w * (0.1 + 0.2 * q()), w * 0.085, w * 0.022, (q() - 0.5) * 0.7, 0.22),
      ),
      mix(dark, light, 0.25),
      z + 0.02,
    ),
  ];
  if (berry)
    for (let i = 0; i < 4; i++)
      out.push({
        shape: disc(w * 0.032, x + (q() - 0.5) * w * 0.7, w * (0.13 + 0.17 * q()), 12),
        top: berry,
        z: z + 0.03,
        line: 0.012,
      });
  return out;
}
export function house(w: number, h: number, wall: string, roof: string, x = 0, y = 0, z = 0): Cut[] {
  const win = (a: number, b: number): Cut[] => [
    {
      shape: soft(
        [
          [a - w * 0.12, b],
          [a + w * 0.12, b],
          [a + w * 0.12, b + h * 0.2],
          [a, b + h * 0.28],
          [a - w * 0.12, b + h * 0.2],
        ],
        3,
      ),
      top: '#ffe08a',
      low: '#ffb03a',
      z: z + 0.025,
      glow: true,
      line: 0.016,
    },
    marks([rect(0.014, h * 0.27, a, b), rect(w * 0.24, 0.014, a, b + h * 0.12)], mix(roof, '#000000', 0.55), z + 0.03),
  ];
  return [
    {
      shape: rect(w * 0.16, h * 0.42, x + w * 0.25, y + h * 0.98),
      top: mix(wall, roof, 0.35),
      z: z - 0.01,
      line: 0.016,
    },
    { shape: rect(w, h, x, y), top: wall, low: mix(wall, roof, 0.35), z, line: 0.018 },
    {
      shape: hard([
        [x - w * 0.68, y + h * 0.9],
        [x, y + h * 1.56],
        [x + w * 0.68, y + h * 0.9],
        [x + w * 0.58, y + h * 0.84],
        [x, y + h * 1.3],
        [x - w * 0.58, y + h * 0.84],
      ]),
      top: mix(roof, '#ffffff', 0.12),
      low: roof,
      z: z + 0.02,
      line: 0.018,
    },
    {
      shape: hard([
        [x - w * 0.52, y + h * 0.9],
        [x, y + h * 1.32],
        [x + w * 0.52, y + h * 0.9],
      ]),
      top: mix(wall, roof, 0.18),
      z: z + 0.005,
      line: 0,
    },
    ...win(x - w * 0.25, y + h * 0.42),
    ...win(x + w * 0.25, y + h * 0.42),
    {
      shape: soft(
        [
          [x - w * 0.11, y],
          [x + w * 0.11, y],
          [x + w * 0.11, y + h * 0.28],
          [x, y + h * 0.36],
          [x - w * 0.11, y + h * 0.28],
        ],
        3,
      ),
      top: roof,
      low: mix(roof, '#000000', 0.3),
      z: z + 0.02,
      line: 0.014,
    },
  ];
}
/** Bricks showing here and there in a wall. */
const bricks = (x: number, y: number, w: number, h: number, seed: number, n: number): THREE.Shape[] => {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const a = x + (r() - 0.5) * w * 0.72,
      b = y + r() * h;
    return stroke(a, b, w * (0.13 + 0.08 * r()), 0.03, 0, 0);
  });
};
export function tower(w: number, h: number, wall: string, low: string, roof: string, x = 0, z = 0, windows = 2): Cut[] {
  const out: Cut[] = [
    { shape: rect(w, h, x, 0), top: wall, low, z },
    marks(
      bricks(x, h * 0.1, w, h * 0.85, Math.round(w * 90 + h * 7), Math.round(h * 3)),
      mix(low, wall, 0.35),
      z + 0.01,
    ),
    {
      shape: hard(
        Array.from({ length: 5 }, (_, i): P2[] => {
          const s = w * 1.22,
            q = s / 5,
            a = x - s / 2 + i * q;
          return i % 2
            ? [
                [a, h + w * 0.16],
                [a + q, h + w * 0.16],
              ]
            : [
                [a, h + w * 0.34],
                [a + q, h + w * 0.34],
              ];
        })
          .flat()
          .concat([
            [x + w * 0.61, h - w * 0.06],
            [x - w * 0.61, h - w * 0.06],
          ]),
      ),
      top: mix(wall, '#ffffff', 0.12),
      low: wall,
      z: z + 0.02,
    },
    {
      shape: soft(
        [
          [x - w * 0.68, h + w * 0.3],
          [x - w * 0.2, h + w * 0.95],
          [x, h + w * 1.75],
          [x + w * 0.2, h + w * 0.95],
          [x + w * 0.68, h + w * 0.3],
          [x, h + w * 0.2],
        ],
        4,
      ),
      top: roof,
      low: mix(roof, '#200828', 0.35),
      z: z + 0.03,
    },
    marks(
      [0.45, 0.7, 0.98].map((k, i) => stroke(x + w * 0.04, h + w * k, w * (0.6 - i * 0.17), 0.03, 0, -0.1)),
      mix(roof, '#200828', 0.45),
      z + 0.035,
    ),
    {
      shape: hard([
        [x - 0.012, h + w * 1.6],
        [x - 0.012, h + w * 2.12],
        [x + w * 0.52, h + w * 1.97],
        [x + 0.02, h + w * 1.82],
        [x + 0.02, h + w * 1.6],
      ]),
      top: '#ffc53a',
      z: z + 0.03,
    },
  ];
  for (let i = 0; i < windows; i++) {
    const y = h * (0.82 - i * 0.27);
    out.push(
      {
        shape: soft(
          [
            [x - w * 0.14, y - w * 0.22],
            [x + w * 0.14, y - w * 0.22],
            [x + w * 0.14, y + w * 0.1],
            [x, y + w * 0.27],
            [x - w * 0.14, y + w * 0.1],
          ],
          3,
        ),
        top: '#ffe58a',
        low: '#ffa83a',
        z: z + 0.03,
        glow: true,
        line: 0.022,
      },
      marks(
        [rect(0.02, w * 0.46, x, y - w * 0.22), rect(w * 0.27, 0.02, x, y - w * 0.04)],
        mix(low, '#000000', 0.45),
        z + 0.035,
      ),
    );
  }
  return out;
}
export function mushroom(h: number, x = 0, z = 0, cap = '#e8323a', low = '#a3122b'): Cut[] {
  const r = h * 0.62,
    out: Cut[] = [
      {
        shape: soft(
          [
            [x - h * 0.15, 0],
            [x + h * 0.15, 0],
            [x + h * 0.09, h * 0.6],
            [x - h * 0.09, h * 0.6],
          ],
          4,
        ),
        top: '#fff3dc',
        low: '#e6bf9c',
        z,
      },
      {
        shape: soft(
          [
            [x - r * 0.55, h * 0.58],
            [x, h * 0.5],
            [x + r * 0.55, h * 0.58],
            [x, h * 0.66],
          ],
          4,
        ),
        top: mix(low, '#fff0d8', 0.55),
        z: z + 0.01,
        line: 0.014,
      },
      {
        shape: soft(
          [
            [x - r, h * 0.56],
            [x - r * 0.72, h * 0.92],
            [x, h * 1.12],
            [x + r * 0.72, h * 0.92],
            [x + r, h * 0.56],
            [x, h * 0.6],
          ],
          5,
        ),
        top: cap,
        low,
        z: z + 0.02,
      },
    ];
  out.push({
    shape: (
      [
        [-0.5, 0.76, 0.09],
        [0.02, 0.9, 0.12],
        [0.5, 0.74, 0.08],
        [-0.14, 0.68, 0.055],
        [0.27, 1.0, 0.055],
      ] as const
    ).map(([a, b, c]) => {
      const q = disc(h * c, x + a * r, h * b, 14);
      return q;
    }),
    top: '#fff6e6',
    z: z + 0.03,
    line: 0.012,
    lit: 0,
  });
  return out;
}
export function wave(w: number, h: number, crest: number, top: string, low: string, foam: string, z = 0): Cut[] {
  const n = Math.round(w / crest),
    a: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++)
    for (const [u, v] of [
      [0, 0],
      [0.28, 0.1],
      [0.52, 0.42],
      [0.6, 0.92],
      [0.48, 1.16],
      [0.72, 1.02],
      [0.8, 0.55],
      [0.9, 0.16],
    ] as const)
      a.push(new THREE.Vector2(-w / 2 + (i + u) * crest, h + v * crest * 0.36));
  const line = new THREE.SplineCurve(a).getPoints(a.length * 4),
    lo = line.map((p) => new THREE.Vector2(p.x + 0.02, p.y - 0.09 - 0.05 * Math.sin(p.x * 5))),
    r = rng(Math.round(h * 100));
  return [
    { shape: new THREE.Shape([...line, new THREE.Vector2(w / 2, -0.4), new THREE.Vector2(-w / 2, -0.4)]), top, low, z },
    { shape: new THREE.Shape([...line, ...lo.reverse()]), top: foam, z: z + 0.012, line: 0, lit: 0 },
    marks(
      Array.from({ length: Math.round(w * 1.6) }, () =>
        stroke((r() - 0.5) * w, h - 0.12 - r() * Math.min(0.9, h * 0.8), 0.2 + 0.18 * r(), 0.03, 0, 0.12),
      ),
      mix(top, foam, 0.42),
      z + 0.02,
    ),
  ];
}
export function ship(): Cut[] {
  return [
    { shape: rect(0.08, 1.9, 0, 0.5), top: '#7a4526' },
    {
      shape: soft(
        [
          [0.1, 0.75],
          [0.95, 0.85],
          [0.75, 1.5],
          [0.1, 2.25],
        ],
        5,
      ),
      top: '#fff4e0',
      low: '#ffd3a8',
      z: 0.01,
    },
    marks([stroke(0.42, 1.05, 0.62, 0.05, 0.1), stroke(0.4, 1.45, 0.52, 0.05, 0.05)], '#ff9a6a', 0.018),
    {
      shape: soft(
        [
          [-0.1, 0.85],
          [-0.72, 0.9],
          [-0.5, 1.5],
          [-0.1, 2.0],
        ],
        5,
      ),
      top: '#ff5a5a',
      low: '#c22f4a',
      z: 0.01,
    },
    {
      shape: hard([
        [0, 2.32],
        [0.42, 2.45],
        [0, 2.6],
      ]),
      top: '#ffc531',
      z: 0.01,
    },
    {
      shape: soft(
        [
          [-1.05, 0.62],
          [-0.72, 0.02],
          [0.72, 0.02],
          [1.15, 0.72],
          [0.5, 0.55],
          [-0.5, 0.52],
        ],
        5,
      ),
      top: '#c86a34',
      low: '#7c3218',
      z: 0.02,
    },
    marks([stroke(-0.05, 0.16, 1.3, 0.024, 0, -0.03), stroke(0.02, 0.34, 1.6, 0.024, 0, -0.03)], '#6a2a14', 0.026),
    {
      shape: soft(
        [
          [-0.98, 0.52],
          [-0.93, 0.42],
          [0.98, 0.46],
          [1.05, 0.58],
          [0.4, 0.48],
          [-0.5, 0.44],
        ],
        4,
      ),
      top: '#ffd05a',
      z: 0.03,
      line: 0.012,
    },
    { shape: [-0.45, 0, 0.45].map((x) => disc(0.075, x, 0.25, 16)), top: '#ffe08a', z: 0.03, glow: true, line: 0.02 },
  ];
}
export function lolly(h: number, r: number, a: string, b: string, x = 0, z = 0): Cut[] {
  const cy = h + r * 0.8,
    out: Cut[] = [
      { shape: rect(0.11, h, x, 0), top: '#fff6ee', low: '#ffd3e2', z },
      { shape: disc(r, x, cy, 44), top: a, low: mix(a, '#5a1048', 0.16), z: z + 0.015, lit: 0 },
    ],
    arms: THREE.Shape[] = [];
  for (let k = 0; k < 6; k++) {
    const c: P2[] = [],
      d: P2[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10,
        q = (k / 6) * TAU + t * 2.6,
        w = 0.3 * t;
      c.push([x + Math.cos(q) * r * t * 0.97, cy + Math.sin(q) * r * t * 0.97]);
      d.push([x + Math.cos(q + w) * r * t * 0.97, cy + Math.sin(q + w) * r * t * 0.97]);
    }
    arms.push(hard([...c, ...d.slice(1).reverse()]));
  }
  out.push(
    marks(arms, b, z + 0.022),
    marks(
      [
        stroke(x - r * 0.42, cy + r * 0.6, r * 0.75, r * 0.13, 0.62, 0.16),
        disc(r * 0.055, x - r * 0.8, cy + r * 0.2, 12),
      ],
      '#ffffff',
      z + 0.03,
    ),
  );
  return out;
}
/** A mountain of ice cream in its paper. */
export function scoop(h: number, w: number, ice: string, light: string, x = 0, z = 0): Cut[] {
  const r = rng(Math.round(h * 100)),
    c = puffs(w * 1.5, Math.round(h * 100)).map(([a, b, q]): [number, number, number] => [
      x + a * 0.55,
      h * 0.82 + b,
      q * 1.25,
    ]);
  return [
    { shape: heap(c, 90), top: light, low: ice, z: z + 0.02 },
    marks(
      Array.from({ length: 9 }, () =>
        stroke(x + (r() - 0.5) * w * 0.7, h * (0.8 + 0.2 * r()), 0.15, 0.045, r() * 3, 0),
      ),
      '#ff6f9f',
      z + 0.03,
    ),
    marks(
      Array.from({ length: 6 }, () =>
        stroke(x + (r() - 0.5) * w * 0.7, h * (0.8 + 0.22 * r()), 0.15, 0.045, r() * 3, 0),
      ),
      '#5fc8e0',
      z + 0.031,
    ),
    {
      shape: soft(
        [
          [x - w * 0.62, 0],
          [x - w * 0.5, h * 0.45],
          [x - w * 0.34, h * 0.84],
          [x - w * 0.12, h * 0.68],
          [x + w * 0.06, h * 0.84],
          [x + w * 0.25, h * 0.66],
          [x + w * 0.36, h * 0.82],
          [x + w * 0.5, h * 0.45],
          [x + w * 0.62, 0],
        ],
        4,
      ),
      top: ice,
      low: light,
      z,
    },
    { shape: disc(w * 0.13, x + w * 0.05, h * 1.06, 24), top: '#ff3b5c', low: '#c0143a', z: z + 0.035 },
    marks([stroke(x + w * 0.01, h * 1.085, w * 0.07, 0.03, 0.7)], '#ffd0d8', z + 0.04),
  ];
}
/** A stick along a line of points, striped like a barber's pole. */
export function stick(
  mid: P2[],
  w: number,
  z: number,
  paper = '#fff7f2',
  shade = '#ffdbe6',
  stripe = '#ff3f62',
  every = 3,
): Cut[] {
  const side = (k: number): P2[] =>
    mid.map((p, i): P2 => {
      const a = mid[Math.max(0, i - 1)]!,
        b = mid[Math.min(mid.length - 1, i + 1)]!,
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [p[0] - ((b[1] - a[1]) / l) * k, p[1] + ((b[0] - a[0]) / l) * k];
    });
  const L = side(w),
    R = side(-w),
    red: THREE.Shape[] = [];
  for (let i = 1; i < mid.length - 2; i += every) red.push(hard([L[i]!, L[i + 1]!, R[i + 2]!, R[i + 1]!]));
  return [{ shape: hard([...L, ...R.slice().reverse()]), top: paper, low: shade, z }, marks(red, stripe, z + 0.012)];
}
export function cane(h: number, x: number, z: number, flip = 1): Cut[] {
  const mid: P2[] = [];
  for (let i = 0; i <= 14; i++) mid.push([x, (h * i) / 14]);
  for (let i = 1; i <= 12; i++) {
    const a = Math.PI * (1 - (i / 12) * 1.08);
    mid.push([x + flip * (0.34 + 0.34 * Math.cos(a)), h + 0.34 * Math.sin(a)]);
  }
  return stick(mid, 0.13, z);
}
/** A pair of leaves and the like along a drooping string, for the corners
 *  nearest to us. `item` draws one hanging thing at x, y. */
export function garland(side: number, string: string, item: (x: number, y: number, i: number) => Cut[], n = 4): Cut[] {
  const at = (t: number): P2 => {
      const x = 2.95 - t * 2.05;
      return [side * x, 7.78 + 1.18 * t ** 1.5 - 0.4 * Math.sin(Math.PI * t)];
    },
    up: P2[] = [],
    lo: P2[] = [],
    out: Cut[] = [];
  for (let i = 0; i <= 16; i++) {
    const [x, y] = at(i / 16);
    up.push([x, y + 0.02]);
    lo.push([x, y - 0.02]);
  }
  out.push({ shape: hard([...up, ...lo.reverse()]), top: string, line: 0.014, lit: 0 });
  for (let i = 0; i < n; i++) {
    const [x, y] = at(0.1 + (i / (n - 1)) * 0.72);
    out.push(...item(x, y, i));
  }
  return out;
}
export { rng, soft, hard, heap };
export type { P2 };
