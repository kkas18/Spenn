import * as THREE from 'three';
import { clamp, TAU } from '../core/math';
import { Drift, Lamp, LAYER, type SetName, sky, V } from './backdrop';
import { Cut, hard, heap, P2, rng, soft } from './boards';
import type { StageSet } from './sets';
import { cloud, disc, garland, hills, marks, mix, peaks, rect, rise, star, stroke, wave } from './shapes';

/** The places the theatre comes to on tour, painted in the same way as the sets it owns (sets.ts): the village hall, the deck
 *  of a ferry, a mine, a toffee factory, and the moon. */
type Painter = (s: StageSet, bits: number) => void;
export type Venue = Extract<SetName, 'hall' | 'dekk' | 'gruve' | 'fabrikk' | 'krater'>;

// ------------------------------------------------------------ things several of them have

/** A board or a pipe from one place to another. */
const bar = (x0: number, y0: number, x1: number, y1: number, w: number): THREE.Shape => {
  const l = Math.hypot(x1 - x0, y1 - y0),
    a = ((y0 - y1) / l) * (w / 2),
    b = ((x1 - x0) / l) * (w / 2);
  return hard([
    [x0 + a, y0 + b],
    [x1 + a, y1 + b],
    [x1 - a, y1 - b],
    [x0 - a, y0 - b],
  ]);
};
const ring = (r: number, w: number, x: number, y: number, n = 34): THREE.Shape => {
  const s = disc(r, x, y, n);
  s.holes.push(disc(r - w, x, y, n) as unknown as THREE.Path);
  return s;
};
/** A box with round corners. */
const pill = (w: number, h: number, x: number, y: number, r = Math.min(w, h) * 0.3): THREE.Shape => {
  const l: P2[] = [];
  for (const [cx, cy, a] of [
    [x + w / 2 - r, y + h - r, 0],
    [x - w / 2 + r, y + h - r, 1],
    [x - w / 2 + r, y + r, 2],
    [x + w / 2 - r, y + r, 3],
  ] as const)
    for (let i = 0; i <= 5; i++) {
      const q = ((a + i / 5) * Math.PI) / 2;
      l.push([cx + r * Math.cos(q), cy + r * Math.sin(q)]);
    }
  return hard(l);
};
/** A little cart on rails, with something in it. */
const cart = (body: string, low: string, load: readonly string[], seed: number): Cut[] => {
  const r = rng(seed);
  return [
    ...Array.from({ length: 7 }, (_, i): Cut => {
      const c = load[i % load.length]!,
        x = -0.42 + i * 0.14,
        y = 0.72 + 0.1 * Math.sin((i / 6) * Math.PI) + r() * 0.06;
      return {
        shape: hard([
          [x - 0.13, y - 0.12],
          [x - 0.1, y + 0.05],
          [x + 0.01, y + 0.15],
          [x + 0.12, y + 0.06],
          [x + 0.14, y - 0.1],
        ]),
        top: mix(c, '#ffffff', 0.18),
        low: c,
        z: 0.004 * i,
        line: 0.016,
      };
    }),
    {
      shape: hard([
        [-0.62, 0.72],
        [0.62, 0.72],
        [0.47, 0.2],
        [-0.47, 0.2],
      ]),
      top: body,
      low,
      z: 0.04,
    },
    { shape: rect(1.32, 0.1, 0, 0.68), top: mix(body, '#ffffff', 0.25), low: body, z: 0.05, line: 0.018 },
    marks([rect(0.06, 0.42, -0.26, 0.23), rect(0.06, 0.42, 0.26, 0.23)], mix(low, '#000000', 0.25), 0.045),
    ...[-0.32, 0.32].flatMap((x): Cut[] => [
      { shape: disc(0.17, x, 0.17, 22), top: '#8d86a8', low: '#4a4468', z: 0.06, line: 0.022 },
      { shape: disc(0.06, x, 0.17, 14), top: '#e8e2f4', z: 0.066, line: 0.012 },
    ]),
  ];
};
/** Stones that shine, several from one foot. */
const crystals = (h: number, a: string, b: string, x: number, z: number, seed: number): Cut[] => {
  const r = rng(seed);
  return [-0.52, 0.5, -0.2, 0.24, 0.02].flatMap((t, i): Cut[] => {
    const l = h * [0.55, 0.62, 0.8, 0.86, 1][i]! * (0.92 + 0.14 * r()),
      w = h * 0.115,
      c = Math.cos(t),
      s = Math.sin(t),
      at = (u: number, v: number): P2 => [x + t * h * 0.24 + u * c + v * s, v * c - u * s];
    return [
      {
        shape: hard([at(-w, 0), at(-w, l * 0.8), at(0, l), at(w, l * 0.74), at(w, 0)]),
        top: a,
        low: b,
        z: z + i * 0.012,
        line: 0.02,
      },
      marks(
        [
          hard([
            at(-w * 0.25, 0.05),
            at(-w * 0.25, l * 0.86),
            at(0, l * 0.97),
            at(w * 0.3, l * 0.8),
            at(w * 0.3, 0.05),
          ]),
        ],
        mix(a, '#ffffff', 0.4),
        z + i * 0.012 + 0.005,
      ),
    ];
  });
};
/** A wheel with teeth. */
const gear = (r: number, n: number, a: string, b: string): Cut[] => {
  const l: P2[] = [];
  for (let i = 0; i < n; i++)
    for (const [t, q] of [
      [0.02, 0.84],
      [0.14, 1],
      [0.42, 1],
      [0.54, 0.84],
    ] as const) {
      const w = ((i + t) / n) * TAU;
      l.push([Math.cos(w) * r * q, Math.sin(w) * r * q]);
    }
  return [
    { shape: hard(l), top: a, low: b },
    marks([ring(r * 0.66, r * 0.09, 0, 0)], mix(b, '#000000', 0.18), 0.008),
    ...Array.from({ length: 5 }, (_, i): Cut => {
      const w = (i / 5) * TAU + 0.3;
      return {
        shape: disc(r * 0.13, Math.cos(w) * r * 0.42, Math.sin(w) * r * 0.42, 16),
        top: mix(b, '#2a1030', 0.45),
        z: 0.01,
        line: 0.01,
        lit: 0,
      };
    }),
    { shape: disc(r * 0.17, 0, 0, 20), top: '#fff0d0', low: '#e0b078', z: 0.014, line: 0.018 },
  ];
};
/** A clock that says how much pressure there is. */
const gauge = (r: number, x: number, y: number, z: number, at: number): Cut[] => [
  { shape: disc(r, x, y, 26), top: '#ffdf9a', low: '#c88a3a', z, line: 0.02 },
  { shape: disc(r * 0.76, x, y, 24), top: '#fffaf0', low: '#e8dcd0', z: z + 0.008, line: 0.01 },
  marks(
    Array.from({ length: 7 }, (_, i) => {
      const a = Math.PI * (1.15 - (i / 6) * 1.3);
      return disc(r * 0.05, x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, 8);
    }),
    '#6a4a58',
    z + 0.012,
  ),
  marks([bar(x, y, x + Math.cos(at) * r * 0.58, y + Math.sin(at) * r * 0.58, r * 0.12)], '#e8405a', z + 0.016),
  marks([disc(r * 0.11, x, y, 12)], '#4a2a40', z + 0.02),
];

// ------------------------------------------------------------ the village hall

const hall: Painter = (s, bits) => {
  s.mood = {
    key: '#ffedc4',
    a: '#ffc98a',
    b: '#8fe0d2',
    shadow: [0.66, 0.5, 0.66],
    haze: '#f0cf9c',
    glow: '#fff0c4',
    reach: 3.0,
    air: 0.4,
    rays: 0.08,
    wood: ['#c79a70', '#b3865f', '#68423a'],
    back: '#4a8f8a',
    shade: '#3c1430',
  };
  s.group.add(sky(['#a5643f', '#d08f52', '#edbd78', '#f9dda2'], '#fff2cc', [1.72, 7.35], 0, 0.06));
  s.lamp = new Lamp(V(1.72, 7.35, LAYER.lamp), 1.02, '#fff0c2', '#ffb765', '#2f9f94', 0.4);
  s.group.add(s.lamp.group);
  // It is a lamp of paper, and hangs from the ceiling.
  s.put(
    [
      { shape: rect(0.05, 3.6, 0, 0.3), top: '#7a4636', line: 0.012, lit: 0 },
      { shape: rect(0.62, 0.12, 0, 0.16), top: '#7a4636', low: '#5a3030', z: 0.01, line: 0.018 },
      { shape: rect(0.3, 0.12, 0, 0.27), top: '#9a5c42', low: '#7a4636', z: 0.012, line: 0.018 },
    ],
    1.72,
    8.18,
    LAYER.lamp - 0.06,
  );
  const r = rng(12),
    panel = (y: number, h: number, c: string, z: number): Cut =>
      marks(
        Array.from({ length: 25 }, (_, i) => rect(0.035, h, -6 + i * 0.5, y)),
        c,
        z,
      ),
    pane = (x: number): Cut[] => [
      { shape: rect(1.56, 2.2, x, 2.86), top: '#fff2d2', low: '#e8c896', z: 0.02 },
      { shape: rect(1.28, 1.94, x, 2.99), top: '#4f5fb8', low: '#f0a4a8', z: 0.026, line: 0.014, lit: 0 },
      // A village out there, late in the evening.
      marks(
        [
          soft(
            [
              [x - 0.64, 2.99],
              [x - 0.64, 3.4],
              [x - 0.2, 3.62],
              [x + 0.3, 3.36],
              [x + 0.64, 3.5],
              [x + 0.64, 2.99],
            ],
            4,
          ),
        ],
        '#5a4a8c',
        0.03,
      ),
      marks([rect(0.09, 0.1, x - 0.36, 3.2), rect(0.09, 0.1, x + 0.36, 3.16)], '#ffe08a', 0.032),
      marks([star(0.06, x + 0.34, 4.55), star(0.045, x - 0.3, 4.3), star(0.04, x - 0.05, 4.72)], '#fff4d0', 0.032),
      { shape: rect(0.1, 1.96, x, 2.98), top: '#fff2d2', low: '#e8c896', z: 0.036, line: 0.014, lit: 0 },
      { shape: rect(1.3, 0.1, x, 3.98), top: '#fff2d2', low: '#e8c896', z: 0.037, line: 0.014, lit: 0 },
      ...[-1, 1].map((q): Cut => ({
        shape: soft(
          [
            [x + q * 0.34, 5.12],
            [x + q * 0.94, 5.12],
            [x + q * 0.96, 3.9],
            [x + q * 0.92, 2.8],
            [x + q * 0.7, 2.84],
            [x + q * 0.72, 3.7],
            [x + q * 0.5, 4.5],
          ],
          4,
        ),
        top: '#f0685f',
        low: '#b8344e',
        z: 0.05,
      })),
      { shape: rect(2.1, 0.13, x, 5.06), top: '#b8743e', low: '#7a4630', z: 0.06, line: 0.018 },
      { shape: rect(1.76, 0.14, x, 2.76), top: '#fff2d2', low: '#d8b080', z: 0.06, line: 0.018 },
    ];
  s.put(
    [
      { shape: rect(13, 2.36, 0, -0.3), top: '#3f9c92', low: '#256a74' },
      panel(-0.2, 2.2, '#2f8480', 0.006),
      { shape: rect(13, 0.17, 0, 2.0), top: '#fbe2b0', low: '#d8a86c', z: 0.012, line: 0.018 },
      ...pane(-2.35),
      ...pane(3.35),
      // The one who gave the money for the house, in oil.
      { shape: rect(1.22, 1.5, 0.52, 2.8), top: '#e8b04a', low: '#a8662a', z: 0.02 },
      { shape: rect(0.94, 1.22, 0.52, 2.94), top: '#5a8f86', low: '#386a70', z: 0.026, line: 0.014, lit: 0 },
      {
        shape: soft(
          [
            [0.18, 2.96],
            [0.24, 3.24],
            [0.52, 3.34],
            [0.8, 3.24],
            [0.86, 2.96],
          ],
          4,
        ),
        top: '#3a3358',
        low: '#241c3c',
        z: 0.032,
        line: 0.012,
      },
      ...[-1, 1].map((q): Cut => ({
        shape: soft(
          [
            [0.52 + q * 0.1, 3.84],
            [0.52 + q * 0.28, 3.82],
            [0.52 + q * 0.42, 3.98],
            [0.52 + q * 0.36, 4.06],
            [0.52 + q * 0.28, 3.96],
            [0.52 + q * 0.2, 4.08],
            [0.52 + q * 0.14, 3.94],
          ],
          3,
        ),
        top: '#f0d8a8',
        low: '#c89a62',
        z: 0.03,
        line: 0.012,
      })),
      {
        shape: soft(
          [
            [0.52, 3.94],
            [0.7, 3.82],
            [0.66, 3.52],
            [0.68, 3.32],
            [0.52, 3.22],
            [0.36, 3.32],
            [0.38, 3.52],
            [0.34, 3.82],
          ],
          4,
        ),
        top: '#a8683c',
        low: '#7a4428',
        z: 0.036,
        line: 0.014,
      },
      marks(
        [
          disc(0.035, 0.43, 3.68, 10),
          disc(0.035, 0.61, 3.68, 10),
          disc(0.03, 0.46, 3.38, 8),
          disc(0.03, 0.58, 3.38, 8),
        ],
        '#24102c',
        0.042,
      ),
      marks([bar(0.42, 3.27, 0.62, 3.27, 0.03)], '#f0425a', 0.044),
    ],
    0,
    0,
    LAYER.far,
  );
  // Flags from wall to wall.
  for (const [y, sag, k] of [
    [6.5, 0.75, 0],
    [7.3, 1.05, 3],
  ] as const) {
    const at = (x: number): number => y - sag * (1 - (x / 5) ** 2),
      up: P2[] = [],
      lo: P2[] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -5 + (i * 10) / 24;
      up.push([x, at(x) + 0.02]);
      lo.push([x, at(x) - 0.02]);
    }
    s.sway(
      s.put(
        [
          { shape: hard([...up, ...lo.reverse()]), top: '#fff2d2', line: 0.01, lit: 0 },
          ...Array.from({ length: 13 }, (_, i): Cut => {
            const x = -4.6 + i * 0.77,
              h = at(x);
            return {
              shape: hard([
                [x - 0.23, h],
                [x + 0.23, h],
                [x, h - 0.5],
              ]),
              top: ['#f0685f', '#fff2d2', '#4fb0a4', '#ffc24a'][(i + k) % 4]!,
              low: ['#c03a54', '#e0c49a', '#2f807f', '#e88f2e'][(i + k) % 4]!,
              z: 0.01,
              line: 0.018,
            };
          }),
        ],
        0,
        0,
        LAYER.air + 0.05 * k,
      ),
      0.05,
      0.6,
      0.03,
      k,
    );
  }
  // Coffee and cakes.
  s.put(
    [
      { shape: rect(7.4, 1.05, 0.2, 0), top: '#fff6e2', low: '#e2c8a8' },
      marks(
        Array.from({ length: 19 }, (_, i) => rect(0.17, 1.02, -3.3 + i * 0.39, 0)),
        '#f2a49a',
        0.006,
      ),
      marks([rect(7.36, 0.16, 0.2, 0.2), rect(7.36, 0.16, 0.2, 0.58)], '#f2a49a', 0.008),
      { shape: rect(7.7, 0.12, 0.2, 1.02), top: '#fffaf0', low: '#e8d2b8', z: 0.02, line: 0.018 },
      // A tower of rings of cake, with flags in.
      ...Array.from({ length: 9 }, (_, i): Cut => ({
        shape: pill(0.92 - i * 0.092, 0.15, -1.5, 1.14 + i * 0.125, 0.07),
        top: '#f8cc84',
        low: '#d8924a',
        z: 0.02 + i * 0.004,
        line: 0.014,
      })),
      marks(
        Array.from({ length: 9 }, (_, i) => stroke(-1.5, 1.22 + i * 0.125, 0.7 - i * 0.07, 0.03, 0, -0.03)),
        '#fffaf0',
        0.06,
      ),
      ...[-0.34, 0.36, 0.02].map((x, i): Cut => ({
        shape: hard([
          [-1.5 + x, 1.6 + i * 0.36],
          [-1.5 + x, 1.98 + i * 0.36],
          [-1.5 + x + 0.24, 1.88 + i * 0.36],
          [-1.5 + x + 0.03, 1.8 + i * 0.36],
          [-1.5 + x + 0.03, 1.6 + i * 0.36],
        ]),
        top: '#f0425a',
        z: 0.07,
        line: 0.012,
      })),
      // The coffee.
      ...[1.45, 2.3].flatMap((x, i): Cut[] => [
        {
          shape: soft(
            [
              [x - 0.26, 1.14],
              [x + 0.26, 1.14],
              [x + 0.2, 1.62],
              [x + 0.12, 1.8],
              [x - 0.12, 1.8],
              [x - 0.2, 1.62],
            ],
            4,
          ),
          top: ['#f0685f', '#4fb0a4'][i]!,
          low: ['#b8344e', '#2f7f82'][i]!,
          z: 0.03,
          line: 0.018,
        },
        { shape: rect(0.3, 0.07, x, 1.79), top: '#fff2d2', z: 0.034, line: 0.014 },
        { shape: disc(0.05, x, 1.9, 12), top: '#ffc24a', z: 0.034, line: 0.012 },
        {
          shape: hard([
            [x - 0.22, 1.5],
            [x - 0.44, 1.68],
            [x - 0.38, 1.72],
            [x - 0.18, 1.62],
          ]),
          top: ['#f0685f', '#4fb0a4'][i]!,
          low: ['#b8344e', '#2f7f82'][i]!,
          z: 0.026,
          line: 0.014,
        },
      ]),
      ...[-3.0, 0.1, 3.3].map((x): Cut => ({
        shape: heap(
          [
            [x - 0.22, 1.2, 0.13],
            [x, 1.24, 0.15],
            [x + 0.22, 1.2, 0.13],
            [x - 0.08, 1.36, 0.13],
            [x + 0.12, 1.37, 0.12],
          ],
          40,
          1.13,
        ),
        top: '#f0a85a',
        low: '#b8642e',
        z: 0.03,
        line: 0.016,
      })),
    ],
    0,
    0,
    LAYER.town,
  );
  // An old piano, and the wheel of fortune.
  s.put(
    [
      { shape: rect(1.75, 2.0, 0, 0), top: '#a5623c', low: '#6a3630' },
      { shape: rect(1.9, 0.14, 0, 1.98), top: '#c47c4a', low: '#8a4a34', z: 0.02, line: 0.018 },
      { shape: rect(1.4, 0.56, 0, 1.3), top: '#8a4c34', low: '#6a3630', z: 0.01, line: 0.016 },
      marks([rect(0.03, 0.46, -0.24, 1.35), rect(0.03, 0.46, 0.24, 1.35)], '#c47c4a', 0.014),
      { shape: rect(1.94, 0.2, 0, 0.98), top: '#fffaf0', low: '#e0d2c0', z: 0.04, line: 0.018 },
      marks(
        Array.from({ length: 13 }, (_, i) => rect(0.014, 0.17, -0.9 + i * 0.15, 1.0)),
        '#8a7a80',
        0.044,
      ),
      marks(
        [0, 1, 3, 4, 5, 7, 8, 10, 11].map((i) => rect(0.075, 0.11, -0.825 + i * 0.15, 1.07)),
        '#2a1830',
        0.048,
      ),
      { shape: rect(2.0, 0.1, 0, 0.88), top: '#c47c4a', low: '#8a4a34', z: 0.05, line: 0.016 },
      ...[-0.5, 0.48].flatMap((x): Cut[] => [
        { shape: rect(0.06, 0.34, x, 2.12), top: '#fff6e0', low: '#e8d8b8', z: 0.02, line: 0.014 },
        {
          shape: soft(
            [
              [x - 0.05, 2.5],
              [x, 2.68],
              [x + 0.05, 2.5],
              [x, 2.45],
            ],
            4,
          ),
          top: '#ffe89a',
          low: '#ff9a3a',
          z: 0.024,
          glow: true,
          line: 0,
        },
      ]),
    ],
    -3.05,
    0,
    LAYER.wood,
  );
  s.put(
    [
      {
        shape: hard([
          [-0.62, 0],
          [-0.42, 0],
          [0.05, 1.9],
          [-0.06, 1.9],
        ]),
        top: '#c47c4a',
        low: '#8a4a34',
      },
      {
        shape: hard([
          [0.62, 0],
          [0.42, 0],
          [-0.05, 1.9],
          [0.06, 1.9],
        ]),
        top: '#c47c4a',
        low: '#8a4a34',
      },
      { shape: rect(1.0, 0.1, 0, 0.42), top: '#c47c4a', low: '#8a4a34', z: 0.01, line: 0.018 },
    ],
    3.08,
    0,
    LAYER.wood,
  );
  const lucky = s.put(
    [
      { shape: disc(1.0, 0, 0, 44), top: '#fff2d2', low: '#e8c48c' },
      ...Array.from({ length: 12 }, (_, i): Cut => {
        const a = (i / 12) * TAU,
          b = ((i + 1) / 12) * TAU,
          arc: P2[] = Array.from({ length: 5 }, (_, k): P2 => {
            const q = a + ((b - a) * k) / 4;
            return [Math.cos(q) * 0.86, Math.sin(q) * 0.86];
          });
        return marks([hard([[0, 0], ...arc])], ['#f0685f', '#fff6e2', '#4fb0a4', '#ffc24a'][i % 4]!, 0.01);
      }),
      ...Array.from({ length: 12 }, (_, i): Cut => {
        const a = (i / 12) * TAU;
        return {
          shape: disc(0.05, Math.cos(a) * 0.93, Math.sin(a) * 0.93, 10),
          top: '#b8743e',
          z: 0.016,
          line: 0.01,
          lit: 0,
        };
      }),
      { shape: disc(0.17, 0, 0, 20), top: '#ffd98a', low: '#c8803a', z: 0.02, line: 0.02 },
    ],
    3.08,
    2.05,
    LAYER.wood + 0.06,
  );
  s.moves.push((t) => {
    // (It turns, slows down, and somebody turns it again.)
    const c = t % 9;
    lucky.group.rotation.z = Math.floor(t / 9) * 2.3 + 11 * (1 - Math.exp(-c * 0.62));
  });
  s.put(
    [
      {
        shape: hard([
          [-0.13, 0.28],
          [0.13, 0.28],
          [0, 0],
        ]),
        top: '#f0425a',
        low: '#a81c44',
      },
    ],
    3.08,
    2.94,
    LAYER.wood + 0.1,
  );
  // The table with all that can be won, for them to look over.
  const lace: P2[] = [];
  for (let i = 0; i <= 88; i++) lace.push([5.5 - i * 0.125, 0.3 + 0.045 * Math.abs(Math.sin(i * 0.785))]);
  s.put(
    [
      { shape: rect(11, 0.62, 0, -0.1), top: '#5aa79a', low: '#34727a' },
      { shape: hard([[-5.5, 0.52], [5.5, 0.52], ...lace]), top: '#fffaf0', low: '#ecd8bc', z: 0.01, line: 0.016 },
      marks(
        Array.from({ length: 22 }, (_, i) => disc(0.035, -5.25 + i * 0.5, 0.41, 10)),
        '#f0a49a',
        0.016,
      ),
      marks(
        Array.from({ length: 22 }, () => stroke((r() - 0.5) * 10, r() * 0.24, 0.2, 0.026, 0, 0.1)),
        '#4a948c',
        0.012,
      ),
    ],
    0,
    0,
    LAYER.near,
  );
  for (const q of [1, -1])
    s.put(
      [
        ...[-0.9, -0.45, 0, 0.45, 0.9].map((a, i): Cut => {
          const c = Math.sin(a),
            h = Math.cos(a) * (1.5 + 0.12 * (i % 2));
          return {
            shape: soft(
              [
                [0, 0.5],
                [c * 0.5 - 0.12, 0.55 + h * 0.45],
                [c * 1.0, 0.55 + h * 0.92],
                [c * 0.62 + 0.14, 0.52 + h * 0.4],
              ],
              5,
            ),
            top: i % 2 ? '#5cc8a0' : '#48b494',
            low: '#1f6f70',
            z: 0.01 * (2 - Math.abs(i - 2)),
          };
        }),
        {
          shape: hard([
            [-0.36, 0.62],
            [0.36, 0.62],
            [0.27, 0],
            [-0.27, 0],
          ]),
          top: '#f0685f',
          low: '#a83048',
          z: 0.05,
        },
        { shape: rect(0.82, 0.13, 0, 0.55), top: '#ff8a7a', low: '#c84458', z: 0.06, line: 0.02 },
      ],
      2.78 * q,
      0,
      LAYER.side,
    );
  // Lamps on a string, in four colours.
  s.frame((q) =>
    garland(
      q,
      '#5a3040',
      (x, h, i) => {
        const c = ['#ff8a6a', '#ffe08a', '#6fe0c4', '#ff9ac0'][i % 4]!;
        return [
          { shape: rect(0.12, 0.12, x, h - 0.15), top: '#7a4636', low: '#5a3030', z: 0.01, line: 0.014 },
          {
            shape: soft(
              [
                [x - 0.07, h - 0.15],
                [x + 0.07, h - 0.15],
                [x + 0.15, h - 0.36],
                [x, h - 0.52],
                [x - 0.15, h - 0.36],
              ],
              5,
            ),
            top: mix(c, '#ffffff', 0.35),
            low: c,
            glow: true,
            z: 0.005,
            ink: mix(c, '#3a1030', 0.7),
          },
        ];
      },
      5,
    ),
  );
  s.drift = new Drift('ember', ['#fff4d0', '#ffdf9a'], Math.round(10 * bits) + 4, -0.1, 0.045);
};

// ------------------------------------------------------------ the deck of the ferry

const dekk: Painter = (s, bits) => {
  s.mood = {
    key: '#ffe4bc',
    a: '#ff9f86',
    b: '#8fd4ff',
    shadow: [0.58, 0.5, 0.8],
    haze: '#e6a6ae',
    glow: '#fff0c4',
    reach: 3.1,
    air: 0.62,
    rays: 0.12,
    wood: ['#cc9a70', '#b8845e', '#6c4040'],
    back: '#2f78a8',
    shade: '#141c52',
  };
  s.group.add(sky(['#39489c', '#8a70be', '#f0929a', '#ffd49a'], '#fff0c4', [-1.8, 6.95], 0.35, 0.1));
  s.lamp = new Lamp(V(-1.8, 6.95, LAYER.lamp), 1.0, '#ffd35e', '#ff8a4c', '#2f78c8', 0.8, ['#ffe294', '#ffb04a']);
  s.group.add(s.lamp.group);
  const sea = (h: number, crest: number, z: number, a: string, b: string, k: number, i: number): void => {
    // (With more water under it than one sees: the ship leans.)
    const f = s.put(
      [...wave(14, h, crest, a, b, '#fff0ea'), { shape: rect(14, 1.6, 0, -1.9), top: b, low: b, z: -0.004, line: 0 }],
      0,
      0,
      z,
      0,
      true,
    );
    s.sway(f, 0.4 * k, 0.55 + 0.05 * i, 0.06, i * 1.7);
  };
  s.put(
    [
      {
        shape: soft(
          [
            [-5.4, 1.4],
            [-4.6, 2.75],
            [-3.7, 3.0],
            [-2.9, 2.6],
            [-2.1, 2.72],
            [-1.2, 1.9],
            [-0.7, 1.4],
          ],
          6,
        ),
        top: '#8f7fc4',
        low: '#5f5aa4',
      },
      {
        shape: soft(
          [
            [0.9, 1.4],
            [1.5, 2.25],
            [2.3, 2.5],
            [3.4, 2.36],
            [4.6, 2.7],
            [5.6, 1.4],
          ],
          6,
        ),
        top: '#9c84c4',
        low: '#645aa4',
        z: 0.01,
      },
      // A lighthouse.
      {
        shape: hard([
          [2.02, 2.3],
          [2.58, 2.3],
          [2.47, 3.86],
          [2.13, 3.86],
        ]),
        top: '#fff6ea',
        low: '#e0c8d0',
        z: 0.02,
      },
      marks(
        [0, 1].map((i) =>
          hard([
            [2.06 + i * 0.045, 2.66 + i * 0.62],
            [2.54 - i * 0.045, 2.66 + i * 0.62],
            [2.52 - i * 0.045, 2.96 + i * 0.62],
            [2.08 + i * 0.045, 2.96 + i * 0.62],
          ]),
        ),
        '#f0566a',
        0.026,
      ),
      { shape: rect(0.5, 0.08, 2.3, 3.84), top: '#5a4a80', z: 0.03, line: 0.014 },
      { shape: rect(0.28, 0.3, 2.3, 3.92), top: '#fff2b0', low: '#ffc858', z: 0.028, glow: true, line: 0.014 },
      {
        shape: hard([
          [2.08, 4.2],
          [2.52, 4.2],
          [2.3, 4.48],
        ]),
        top: '#f0566a',
        low: '#b83058',
        z: 0.032,
        line: 0.016,
      },
    ],
    0,
    0,
    LAYER.far,
    0,
    true,
  );
  const beam = s.put(
    [-1, 1].map((q): Cut => ({
      shape: hard([
        [0.1 * q, 0.06],
        [2.7 * q, 0.3],
        [2.7 * q, -0.3],
        [0.1 * q, -0.06],
      ]),
      top: '#ffdcae',
      glow: true,
      line: 0,
    })),
    2.3,
    4.06,
    LAYER.far - 0.12,
    0,
    true,
  );
  s.moves.push((t) => {
    beam.group.scale.x = Math.cos(t * 0.7);
  });
  s.clouds(
    [
      [1.7, 7.9, 1.9, 81],
      [0.4, 5.7, 1.3, 82],
      [4.1, 6.2, 1.6, 83],
      [-4.3, 5.4, 1.4, 84],
    ],
    LAYER.air,
    '#d88ab0',
    '#ffbcae',
    '#ffe8cc',
    true,
  );
  sea(1.86, 1.1, LAYER.town, '#5ca4d4', '#3f7cc0', 0.6, 0);
  sea(1.46, 1.45, LAYER.edge + 0.1, '#3f94c8', '#2c68ac', 0.8, 1);
  sea(1.02, 1.8, LAYER.wood - 0.6, '#2f82bc', '#1f5298', 1, 2);
  // The funnel, and what comes out of it.
  s.put(
    [
      { shape: rect(1.36, 4.5, 0, 0), top: '#ff7058', low: '#b83450' },
      { shape: rect(1.4, 0.72, 0, 3.0), top: '#fff4e2', low: '#e4c8c4', z: 0.01, line: 0.02 },
      { shape: star(0.27, 0, 3.36, 0, 5, 0.5), top: '#ffc94a', low: '#f0902e', z: 0.018, line: 0.018 },
      { shape: rect(1.46, 0.52, 0, 4.2), top: '#4a4478', low: '#2c2a58', z: 0.012 },
      marks(
        [0.5, 1.1, 1.7, 2.3].map((y) => stroke(-0.36, y, 0.1, 0.3, 0, 0)),
        '#ff9a80',
        0.014,
      ),
      ...[0.62, 1.5].flatMap((y): Cut[] => [
        { shape: disc(0.22, 0.14, y, 22), top: '#fff4e2', low: '#d8b8b8', z: 0.02, line: 0.018 },
        { shape: disc(0.145, 0.14, y, 20), top: '#ffe08a', low: '#ffb04a', z: 0.026, glow: true, line: 0.012 },
      ]),
    ],
    -3.12,
    0,
    LAYER.wood,
  );
  const puffs = [0, 1, 2].map((i) =>
    s.put(cloud(1.0, 91 + i, '#9a86b8', '#c8b4d4', '#f4e2ea'), -3.0, 5, LAYER.wood - 0.12 - i * 0.02),
  );
  s.moves.push((t) => {
    puffs.forEach((f, i) => {
      const c = (t * 0.11 + i / 3) % 1;
      f.group.position.set(-3.15 - c * c * 1.5, 4.75 + c * 3.2, f.at.z);
      f.group.scale.setScalar(0.25 + c * 0.95);
      f.group.visible = c < 0.96;
    });
  });
  // A boat to get into, if one is quick.
  s.put(
    [
      {
        shape: soft(
          [
            [-0.42, 0],
            [-0.38, 3.0],
            [-0.6, 3.62],
            [-1.02, 3.86],
            [-1.06, 4.02],
            [-0.5, 3.98],
            [-0.06, 3.4],
            [0.02, 0],
          ],
          6,
        ),
        top: '#fff4e2',
        low: '#b8a4c4',
      },
      marks(
        [0.8, 1.7, 2.6].map((y) => disc(0.05, -0.19, y, 10)),
        '#9a86b0',
        0.01,
      ),
    ],
    3.95,
    0,
    LAYER.wood,
  );
  const boat = s.put(
    [
      marks([rect(0.03, 1.0, -0.62, 0.62), rect(0.03, 1.0, 0.62, 0.62)], '#e8d2b0', -0.01),
      {
        shape: soft(
          [
            [-1.12, 0.62],
            [-0.9, 0.12],
            [-0.5, -0.12],
            [0.5, -0.12],
            [0.9, 0.12],
            [1.12, 0.62],
          ],
          5,
        ),
        top: '#ff9350',
        low: '#d8553c',
      },
      { shape: pill(2.26, 0.15, 0, 0.56, 0.07), top: '#fff4e2', low: '#e0c4c0', z: 0.012, line: 0.018 },
      {
        shape: soft(
          [
            [-0.86, 0.7],
            [-0.5, 1.06],
            [0.5, 1.06],
            [0.86, 0.7],
          ],
          5,
        ),
        top: '#fff4e2',
        low: '#e0c4c0',
        z: -0.004,
      },
      marks([rect(1.4, 0.05, 0, 0.2)], '#fff4e2', 0.016),
      ...[-0.42, 0.42].map((x): Cut => ({
        shape: disc(0.1, x, 0.38, 16),
        top: '#ffe08a',
        z: 0.016,
        glow: true,
        line: 0.014,
      })),
    ],
    3.1,
    2.5,
    LAYER.wood + 0.08,
    0.0001,
  );
  s.sway(boat, 0.05, 1.1, 0.03, 0.4);
  // The bulwark: high enough to look over.
  s.put(
    [
      { shape: rect(11.5, 0.6, 0, -0.1), top: '#fff4e6', low: '#c4bcd8' },
      marks([rect(11.5, 0.09, 0, 0.1)], '#3f78c0', 0.006),
      marks(
        Array.from({ length: 24 }, (_, i) => disc(0.022, -5.6 + i * 0.49, 0.33, 8)),
        '#a8a4c4',
        0.008,
      ),
      { shape: pill(11.6, 0.13, 0, 0.45, 0.06), top: '#d8935a', low: '#9a5838', z: 0.02, line: 0.02 },
      ...[-1.55, 1.55].flatMap((x): Cut[] => [
        { shape: ring(0.27, 0.12, x, 0.2), top: '#ff7058', low: '#d03f50', z: 0.03, line: 0.018 },
        marks(
          [0, 1, 2, 3].map((i) => {
            const a = (i / 4) * TAU + 0.4;
            return bar(
              x + Math.cos(a) * 0.15,
              0.2 + Math.sin(a) * 0.15,
              x + Math.cos(a) * 0.27,
              0.2 + Math.sin(a) * 0.27,
              0.1,
            );
          }),
          '#fff8ee',
          0.036,
        ),
      ]),
    ],
    0,
    0,
    LAYER.near,
  );
  // What lets fresh air in below, and a rope that has been put away properly.
  for (const q of [1, -1])
    s.put(
      [
        { shape: rect(0.42, 0.95, 0.12 * q, 0), top: '#fff4e2', low: '#c8bcd4' },
        {
          shape: soft(
            [
              [0.33 * q, 0.86],
              [0.36 * q, 1.4],
              [0.05 * q, 1.78],
              [-0.42 * q, 1.74],
              [-0.5 * q, 1.0],
              [-0.12 * q, 0.92],
            ],
            6,
          ),
          top: '#fff4e2',
          low: '#d4c4d4',
          z: 0.01,
        },
        {
          shape: soft(
            [
              [-0.34 * q, 1.76],
              [-0.56 * q, 1.62],
              [-0.62 * q, 1.32],
              [-0.52 * q, 1.02],
              [-0.36 * q, 0.98],
              [-0.27 * q, 1.36],
            ],
            6,
          ),
          top: '#ff7058',
          low: '#a82c48',
          z: 0.02,
        },
        { shape: rect(0.56, 0.12, 0.12 * q, 0), top: '#5f8fd0', low: '#3a62a4', z: 0.02, line: 0.018 },
        ...[0, 1, 2].map((i): Cut => ({
          shape: pill(0.78 - i * 0.13, 0.16, -0.62 * q, i * 0.12, 0.08),
          top: '#f0cc8c',
          low: '#c08a4e',
          z: 0.03 + i * 0.01,
          line: 0.018,
        })),
      ],
      2.72 * q,
      0,
      LAYER.side,
    );
  // Flags that spell something rude.
  s.frame(
    (q) =>
      garland(
        q,
        '#fff2d8',
        (x, h, i) => {
          const a = ['#ff6a5c', '#fff6e6', '#3f78c0', '#ffcf5a', '#fff6e6'][i % 5]!,
            b = ['#fff6e6', '#ff6a5c', '#ffcf5a', '#3f78c0', '#3f78c0'][i % 5]!,
            y = h - 0.4;
          return [
            { shape: rect(0.36, 0.38, x, y), top: a, low: mix(a, '#7a3060', 0.18), z: 0.01 },
            i % 3 === 0
              ? marks([rect(0.12, 0.38, x, y)], b, 0.014)
              : i % 3 === 1
                ? marks([rect(0.36, 0.11, x, y + 0.135), rect(0.11, 0.38, x, y)], b, 0.014)
                : marks([disc(0.11, x, y + 0.19, 18)], b, 0.014),
          ];
        },
        5,
      ),
    LAYER.over,
    0.06,
  );
  s.drift = new Drift('bubble', ['#fff4ea', '#cfeaff'], Math.round(9 * bits) + 4, -0.3, 0.075);
};

// ------------------------------------------------------------ the mine

const gruve: Painter = (s, bits) => {
  s.mood = {
    key: '#ffe0ae',
    a: '#7fe4f4',
    b: '#ffbc7a',
    shadow: [0.56, 0.44, 0.7],
    haze: '#4c3764',
    glow: '#dfe6ff',
    reach: 2.5,
    air: 0.72,
    rays: 0.14,
    wood: ['#947468', '#80625a', '#3e2834'],
    back: '#5c4460',
    shade: '#0e0826',
  };
  s.group.add(sky(['#101c5c', '#20388c', '#3f5cb4', '#5f78c8'], '#e4ecff', [-1.62, 7.5], 1));
  s.lamp = new Lamp(V(-1.62, 7.5, LAYER.lamp), 0.98, '#f2f0ff', '#a8b4f0', '#3f9fd8', 0.3);
  s.group.add(s.lamp.group);
  // The rock, and the way up through it. The moon has a look down there.
  s.put(
    [
      {
        shape: hard([
          [-7, 12],
          [-7, 4.4],
          [-5.6, 5.0],
          [-5.1, 4.1],
          [-4.6, 5.1],
          [-3.9, 4.9],
          [-3.55, 5.5],
          [-3.0, 5.75],
          [-2.78, 6.7],
          [-3.0, 8.0],
          [-2.85, 12],
        ]),
        top: '#7c5c84',
        low: '#c29a9c',
      },
      {
        shape: hard([
          [0.3, 12],
          [0.42, 8.6],
          [0.2, 7.2],
          [0.44, 6.35],
          [0.78, 6.1],
          [1.0, 5.25],
          [1.26, 6.0],
          [1.9, 5.85],
          [2.36, 5.1],
          [2.66, 5.66],
          [3.4, 5.3],
          [4.2, 5.5],
          [4.6, 4.5],
          [5.1, 5.3],
          [7, 4.6],
          [7, 12],
        ]),
        top: '#7c5c84',
        low: '#c29a9c',
      },
      marks(
        [
          stroke(-3.9, 5.6, 0.6, 0.07, 0.4),
          stroke(-3.4, 7.0, 0.5, 0.07, 1.2),
          stroke(1.3, 6.8, 0.7, 0.07, -0.3),
          stroke(2.6, 6.4, 0.6, 0.07, 0.2),
          stroke(0.8, 7.7, 0.5, 0.07, 1.3),
          stroke(2.0, 7.9, 0.7, 0.07, 0.1),
          stroke(3.6, 6.4, 0.5, 0.07, -0.4),
          stroke(2.7, 8.5, 0.6, 0.07, 0.5),
        ],
        '#a98494',
        0.01,
      ),
      // A ladder up to the fresh air.
      ...[-0.3, 0.12].map((x): Cut => ({
        shape: rect(0.09, 5.2, x, 5.9),
        top: '#f0b070',
        low: '#c07a48',
        z: 0.02,
        line: 0.016,
      })),
      ...Array.from({ length: 9 }, (_, i): Cut => ({
        shape: rect(0.5, 0.08, -0.09, 6.15 + i * 0.5),
        top: '#ffc684',
        low: '#d08a52',
        z: 0.026,
        line: 0.014,
      })),
    ],
    0,
    0,
    LAYER.air,
  );
  // Further in: another gallery, with a light in it.
  s.put(
    [
      {
        shape: hard([
          [-6.5, -0.3],
          [-6.5, 7],
          [-3.4, 7],
          [-3.0, 6.0],
          [-2.5, 5.75],
          [-2.0, 5.9],
          [-1.3, 5.6],
          [-0.7, 5.85],
          [-0.1, 5.6],
          [0.4, 6.0],
          [0.8, 7],
          [6.5, 7],
          [6.5, -0.3],
        ]),
        top: '#a07a94',
        low: '#c89c94',
      },
      ...[
        [2.0, 1.2, 2.3],
        [-3.6, 1.0, 1.9],
      ].flatMap(([x, w, h]): Cut[] => [
        {
          shape: soft(
            [
              [x! - w!, 0],
              [x! - w! * 0.98, h! * 0.7],
              [x! - w! * 0.5, h!],
              [x! + w! * 0.4, h! * 1.02],
              [x! + w!, h! * 0.66],
              [x! + w! * 1.02, 0],
            ],
            6,
          ),
          top: '#4a2c50',
          low: '#6a4058',
          z: 0.01,
        },
        {
          shape: soft(
            [
              [x! - w! * 0.5, 0],
              [x! - w! * 0.46, h! * 0.42],
              [x!, h! * 0.62],
              [x! + w! * 0.46, h! * 0.42],
              [x! + w! * 0.5, 0],
            ],
            6,
          ),
          top: '#f0a868',
          low: '#ffd48a',
          z: 0.016,
          line: 0,
          lit: 0,
          glow: true,
        },
      ]),
      marks(
        [
          stroke(-1.6, 3.4, 0.9, 0.05, 0.2),
          stroke(-0.8, 2.5, 0.7, 0.05, -0.2),
          stroke(-1.9, 1.6, 0.8, 0.05, 0.1),
          stroke(0.2, 4.2, 0.8, 0.05, 0.2),
          stroke(3.9, 3.6, 0.8, 0.05, -0.1),
          stroke(3.4, 4.6, 0.6, 0.05, 0.3),
        ],
        '#c49aa4',
        0.012,
      ),
    ],
    0,
    0,
    LAYER.far,
  );
  // The line, on trestles, and two carts that never meet.
  s.put(
    [
      ...[-4.4, -3.1, -1.8, -0.5, 0.8, 2.1, 3.4, 4.7].flatMap((x): Cut[] => [
        { shape: bar(x - 0.3, 0, x - 0.06, 1.2, 0.13), top: '#9a6a48', low: '#6a4440', line: 0.018 },
        { shape: bar(x + 0.3, 0, x + 0.06, 1.2, 0.13), top: '#9a6a48', low: '#6a4440', line: 0.018 },
        { shape: bar(x - 0.26, 0.5, x + 0.26, 0.5, 0.1), top: '#b07a50', low: '#7a4e44', z: 0.01, line: 0.016 },
      ]),
      { shape: rect(12, 0.14, 0, 1.18), top: '#c08a58', low: '#8a5a44', z: 0.02, line: 0.018 },
      { shape: rect(12, 0.06, 0, 1.34), top: '#c4bede', low: '#8a84ac', z: 0.024, line: 0.012 },
    ],
    0,
    0,
    LAYER.town,
  );
  [
    [0.32, 0, ['#ffcf4a', '#ffb03a'], '#5fa8b8', '#37688a'],
    [-0.24, 5, ['#7fe8f0', '#c98af0'], '#d8705a', '#94404e'],
  ].forEach(([v, x0, load, a, b], i) => {
    const f = s.put(cart(a as string, b as string, load as string[], 40 + i), 0, 1.38, LAYER.town + 0.12 - i * 0.24);
    s.moves.push((t) => {
      const w = 9.6,
        x = ((((x0 as number) + t * (v as number)) % w) + w) % w;
      f.group.position.x = x - w / 2;
      f.group.position.y = 1.38 + 0.015 * Math.abs(Math.sin(t * 9 + i));
    });
  });
  s.put(
    [
      ...crystals(1.05, '#7ff0f4', '#2f8fc0', -2.3, 0, 3),
      ...crystals(0.8, '#e0a0ff', '#8a4ac8', 1.0, 0.05, 5),
      ...crystals(1.2, '#7ff0f4', '#2f8fc0', 3.3, 0.02, 8),
      ...crystals(0.75, '#e0a0ff', '#8a4ac8', -4.2, 0.03, 9),
      ...crystals(0.62, '#ffcf7a', '#d8743a', -0.6, 0.04, 11),
    ],
    0,
    0,
    LAYER.edge,
  );
  // What holds the roof up.
  for (const q of [1, -1]) {
    s.put(
      [
        { shape: rect(0.46, 6.2, 0, 0), top: '#c08a5a', low: '#7e5044' },
        marks(
          [0.5, 1.4, 2.5, 3.4, 4.6].map((y, i) => stroke(-0.08 + 0.1 * (i % 2), y, 0.05, 0.5, 0, 0)),
          '#a06c48',
          0.008,
        ),
        { shape: bar(-0.1 * q, 4.7, -1.35 * q, 6.05, 0.3), top: '#b47c50', low: '#8a5846', z: -0.01 },
        { shape: rect(0.66, 0.24, 0, 4.5), top: '#a8a0c4', low: '#6a628c', z: 0.02, line: 0.02 },
        marks([disc(0.05, -0.2, 4.62, 10), disc(0.05, 0.2, 4.62, 10)], '#4a4268', 0.026),
      ],
      3.2 * q,
      0,
      LAYER.wood,
    );
    s.put(
      crystals(1.35, q > 0 ? '#e8a8ff' : '#86f2f2', q > 0 ? '#8a4ac8' : '#2f8fc0', 0, 0, q > 0 ? 21 : 23),
      2.55 * q,
      0,
      LAYER.wood + 0.14,
    );
  }
  // A lamp from the beam on each side: small, but it is there.
  for (const q of [1, -1]) {
    const f = s.put(
      [
        { shape: rect(0.03, 0.9, 0, 0), top: '#d8c8a8', line: 0.008, lit: 0 },
        { shape: ring(0.13, 0.035, 0, 0.02), top: '#d8a050', z: 0.004, line: 0.012 },
        { shape: rect(0.32, 0.1, 0, -0.2), top: '#e0a850', low: '#a86a34', z: 0.01, line: 0.016 },
        { shape: pill(0.27, 0.36, 0, -0.54, 0.08), top: '#fff4b8', low: '#ffb84a', z: 0.006, glow: true, line: 0.016 },
        { shape: rect(0.36, 0.11, 0, -0.63), top: '#e0a850', low: '#a86a34', z: 0.01, line: 0.016 },
      ],
      2.15 * q,
      5.35,
      LAYER.cloud,
      0.0001,
    );
    s.sway(f, 0.04, 0.9, 0, q * 2);
  }
  // A heap of what has been dug out.
  const ridge: P2[] = [
      [5.8, -0.2],
      [-5.8, -0.2],
    ],
    r = rng(64);
  for (let i = 0; i <= 42; i++) ridge.push([-5.8 + i * 0.276, 0.44 + 0.09 * Math.sin(i * 1.9) + (r() - 0.5) * 0.12]);
  s.put(
    [
      { shape: hard(ridge), top: '#a8848e', low: '#5c3f60' },
      marks(
        Array.from({ length: 34 }, () =>
          stroke((r() - 0.5) * 10.6, r() * 0.4, 0.16 + 0.14 * r(), 0.05, (r() - 0.5) * 0.9, 0.1),
        ),
        '#84627a',
        0.008,
      ),
      ...Array.from({ length: 9 }, (_, i): Cut => {
        const x = -4.7 + i * 1.16 + r() * 0.3,
          y = 0.12 + r() * 0.2;
        return {
          shape: hard([
            [x - 0.1, y - 0.04],
            [x - 0.05, y + 0.08],
            [x + 0.06, y + 0.09],
            [x + 0.1, y - 0.02],
            [x, y - 0.09],
          ]),
          top: i % 3 ? '#ffd65a' : '#86f2f2',
          low: i % 3 ? '#e8963a' : '#2f8fc0',
          z: 0.02,
          line: 0.014,
        };
      }),
    ],
    0,
    0,
    LAYER.near,
  );
  s.put(cart('#4fa4b4', '#2f6484', ['#a8848e', '#ffcf4a', '#84627a'], 71), -2.78, 0, LAYER.side);
  s.put(
    [
      ...[0, 1].flatMap((i): Cut[] => [
        {
          shape: soft(
            [
              [-0.33 + i * 0.05, 0],
              [-0.39 + i * 0.05, 0.38],
              [-0.33 + i * 0.05, 0.76],
              [0.33 + i * 0.05, 0.76],
              [0.39 + i * 0.05, 0.38],
              [0.33 + i * 0.05, 0],
            ],
            4,
          ),
          top: '#c08a5a',
          low: '#7e5044',
          z: 0.02 * i,
        },
      ]),
      marks([rect(0.78, 0.07, 0.05, 0.14), rect(0.78, 0.07, 0.05, 0.56)], '#a8a0c4', 0.03),
      // A pick, and a helmet with a lamp in it.
      { shape: bar(-0.62, 0.06, -0.28, 1.36, 0.1), top: '#d8a060', low: '#9a6440', z: 0.05, line: 0.018 },
      {
        shape: soft(
          [
            [-0.88, 1.12],
            [-0.6, 1.36],
            [-0.2, 1.42],
            [0.16, 1.2],
            [-0.2, 1.3],
            [-0.56, 1.22],
          ],
          5,
        ),
        top: '#c8c2e0',
        low: '#7e78a4',
        z: 0.06,
      },
      {
        shape: soft(
          [
            [-0.24, 0.78],
            [-0.18, 1.06],
            [0.08, 1.16],
            [0.34, 1.04],
            [0.4, 0.78],
          ],
          5,
        ),
        top: '#ffcf4a',
        low: '#e08a34',
        z: 0.07,
      },
      { shape: pill(0.82, 0.1, 0.08, 0.75, 0.05), top: '#ffdf7a', low: '#e89a3a', z: 0.075, line: 0.016 },
      { shape: disc(0.1, 0.08, 0.98, 18), top: '#fffbe0', low: '#ffe894', z: 0.08, glow: true, line: 0.018 },
    ],
    2.78,
    0,
    LAYER.side,
  );
  s.frame(
    (q) => {
      const l: Cut[] = [];
      for (let i = 0; i < 6; i++) {
        const x = q * (3.1 - i * 0.42),
          h = [1.7, 1.15, 1.45, 0.8, 0.95, 0.5][i]!,
          w = 0.3 - 0.02 * i;
        l.push({
          shape: hard([
            [x - w, 10.4],
            [x + w, 10.4],
            [x + w * 0.62, 9.15 - h * 0.3],
            [x + 0.03, 9.2 - h],
            [x - w * 0.55, 9.15 - h * 0.35],
          ]),
          top: '#3a2646',
          low: '#76546c',
          z: 0.004 * i,
        });
      }
      return l;
    },
    LAYER.over,
    0,
  );
  s.drift = new Drift('fly', ['#8ff4f0', '#ffdf8a'], Math.round(18 * bits) + 5, -0.1, 0.075);
};

// ------------------------------------------------------------ the toffee factory

const fabrikk: Painter = (s, bits) => {
  s.mood = {
    key: '#fff0d2',
    a: '#ffbe7a',
    b: '#92ecdc',
    shadow: [0.7, 0.5, 0.64],
    haze: '#e0a886',
    glow: '#fff0cc',
    reach: 2.8,
    air: 0.42,
    rays: 0.09,
    wood: ['#cfa892', '#ba907e', '#6c4044'],
    back: '#9a5a52',
    shade: '#3c1024',
  };
  s.group.add(sky(['#7c3848', '#ac6058', '#dc9c74', '#f6d2a0'], '#fff0cc', [-1.7, 7.3], 0, 0.05));
  s.lamp = new Lamp(V(-1.7, 7.3, LAYER.lamp), 1.04, '#ffb878', '#d8604a', '#2fa59c', 0.55);
  s.group.add(s.lamp.group);
  // He is the boiler, and all the pipes begin with him.
  s.put(
    [
      { shape: rect(0.5, 4, 0, 0.6), top: '#c8674a', low: '#8a3a40' },
      { shape: rect(0.7, 0.22, 0, 1.0), top: '#f0a068', low: '#b05a44', z: 0.01, line: 0.02 },
      { shape: rect(4.6, 0.44, 2.6, -0.32), top: '#e08a58', low: '#a04c42', z: -0.01 },
      { shape: rect(0.22, 0.64, 1.36, -0.42), top: '#f0a068', low: '#b05a44', z: 0.01, line: 0.02 },
      { shape: rect(4.6, 0.34, -2.6, 0.1), top: '#5fc0b0', low: '#2f7f82', z: -0.012 },
      { shape: rect(0.2, 0.52, -1.32, 0.01), top: '#86dccc', low: '#3f958f', z: 0.01, line: 0.02 },
    ],
    -1.7,
    7.3,
    LAYER.lamp - 0.05,
  );
  const r = rng(90),
    pane = (x: number): Cut[] => [
      {
        shape: soft(
          [
            [x - 0.72, 1.7],
            [x + 0.72, 1.7],
            [x + 0.72, 3.7],
            [x + 0.5, 4.3],
            [x, 4.55],
            [x - 0.5, 4.3],
            [x - 0.72, 3.7],
          ],
          4,
        ),
        top: '#a24a48',
        low: '#84383e',
        z: 0.02,
      },
      {
        shape: soft(
          [
            [x - 0.58, 1.84],
            [x + 0.58, 1.84],
            [x + 0.58, 3.66],
            [x + 0.4, 4.17],
            [x, 4.38],
            [x - 0.4, 4.17],
            [x - 0.58, 3.66],
          ],
          4,
        ),
        top: '#c8f4e4',
        low: '#ffe6b0',
        z: 0.026,
        glow: true,
        line: 0.012,
      },
      marks([rect(0.07, 2.5, x, 1.86), rect(1.16, 0.07, x, 2.6), rect(1.16, 0.07, x, 3.4)], '#84383e', 0.03),
    ];
  s.put(
    [
      { shape: rect(13, 5.0, 0, -0.2), top: '#b85a50', low: '#8a3a46' },
      marks(
        Array.from({ length: 70 }, () => stroke((r() - 0.5) * 11, 0.3 + r() * 4.3, 0.3 + 0.12 * r(), 0.09, 0, 0)),
        '#a04a4c',
        0.008,
      ),
      { shape: rect(13, 0.2, 0, 4.72), top: '#e8a878', low: '#b06a56', z: 0.012, line: 0.018 },
      ...pane(-3.1),
      ...pane(-0.05),
      ...pane(3.0),
    ],
    0,
    0,
    LAYER.far,
  );
  // Three pots with toffee in.
  const pot = (x: number, w: number, h: number, a: string, b: string, z: number): Cut[] => [
    {
      shape: heap(
        [
          [x - w * 0.3, h, w * 0.2],
          [x - w * 0.02, h + w * 0.06, w * 0.24],
          [x + w * 0.28, h, w * 0.19],
        ],
        50,
        h - 0.1,
      ),
      top: '#ffb84e',
      low: '#d87a2c',
      z,
    },
    {
      shape: soft(
        [
          [x - w * 0.52, h],
          [x + w * 0.52, h],
          [x + w * 0.56, h * 0.6],
          [x + w * 0.4, h * 0.2],
          [x + w * 0.3, 0],
          [x - w * 0.3, 0],
          [x - w * 0.4, h * 0.2],
          [x - w * 0.56, h * 0.6],
        ],
        4,
      ),
      top: a,
      low: b,
      z: z + 0.02,
    },
    { shape: pill(w * 1.16, 0.16, x, h - 0.08, 0.08), top: mix(a, '#ffffff', 0.35), low: a, z: z + 0.03, line: 0.02 },
    // It has boiled over.
    {
      shape: soft(
        [
          [x - w * 0.3, h + 0.1],
          [x - w * 0.08, h + 0.12],
          [x - w * 0.06, h - 0.3],
          [x - w * 0.13, h - 0.62],
          [x - w * 0.2, h - 0.3],
          [x - w * 0.25, h - 0.42],
          [x - w * 0.31, h - 0.2],
        ],
        4,
      ),
      top: '#ffc05a',
      low: '#e08a34',
      z: z + 0.04,
      line: 0.02,
    },
    ...gauge(w * 0.15, x + w * 0.24, h * 0.56, z + 0.04, 1.2 + x),
  ];
  s.put(
    [
      ...pot(-2.55, 1.6, 1.75, '#4fc4b0', '#1f6c78', 0),
      ...pot(0.35, 1.9, 1.5, '#ff7a5e', '#98283e', 0.03),
      ...pot(3.0, 1.55, 1.9, '#4fc4b0', '#1f6c78', 0.01),
    ],
    0,
    0,
    LAYER.town,
  );
  // Wheels that take each other along.
  for (const [x, y, q, n, v, a, b] of [
    [-3.35, 2.75, 0.95, 14, 0.42, '#f8d498', '#c88a52'],
    [-1.98, 3.55, 0.63, 9, -0.653, '#76d4c2', '#378c8a'],
    [3.45, 3.0, 1.0, 14, -0.4, '#f8d498', '#c88a52'],
    [2.0, 2.45, 0.66, 9, 0.622, '#ff947a', '#c04a58'],
  ] as const) {
    const f = s.put(gear(q, n, a, b), x, y, LAYER.edge + (v > 0 ? 0 : 0.08));
    s.moves.push((t) => {
      // (One tooth at a time.)
      const k = t * Math.abs(v) * 1.6,
        c = Math.floor(k) + clamp((k % 1) * 2.4) ** 2;
      f.group.rotation.z = Math.sign(v) * (c / n) * TAU;
    });
  }
  // Pipes up through the roof, and steam from them.
  for (const q of [1, -1]) {
    const a = q > 0 ? '#f0986a' : '#6accba',
      b = q > 0 ? '#a84a4a' : '#2f8084';
    s.put(
      [
        { shape: rect(0.66, 6.1, 0, 0), top: a, low: b },
        marks([rect(0.09, 6.0, -0.17, 0.05)], mix(a, '#ffffff', 0.34), 0.006),
        ...[0.7, 2.6, 4.5].map((y): Cut => ({
          shape: pill(0.86, 0.26, 0, y, 0.09),
          top: mix(a, '#ffffff', 0.26),
          low: b,
          z: 0.014,
          line: 0.022,
        })),
        ...gauge(0.27, 0, 3.72, 0.02, q > 0 ? 0.7 : 2.4),
        { shape: rect(1.5, 0.4, 0.95 * q, 1.5), top: a, low: b, z: -0.01 },
        // A wheel to turn it off with. Nobody dares.
        { shape: ring(0.3, 0.075, 0, 1.75), top: '#ff6a6a', low: '#b82c4c', z: 0.03, line: 0.018 },
        marks([bar(-0.26, 1.75, 0.26, 1.75, 0.07), bar(0, 1.49, 0, 2.01, 0.07)], '#d8405a', 0.028),
      ],
      3.08 * q,
      0,
      LAYER.wood,
    );
  }
  const steam = [0, 1, 2, 3].map((i) =>
    s.put(
      cloud(1.05, 95 + i, '#e8c0a4', '#fbe4c8', '#fffaf0'),
      i % 2 ? 3.08 : -3.08,
      6.2,
      LAYER.wood - 0.12 - 0.02 * i,
    ),
  );
  s.moves.push((t) => {
    steam.forEach((f, i) => {
      const c = (t * 0.16 + i * 0.27) % 1;
      f.group.visible = c < 0.95;
      f.group.position.set(f.at.x * (1 - 0.12 * c), 5.95 + c * 2.7, f.at.z);
      f.group.scale.setScalar(0.2 + 0.8 * c);
    });
  });
  // What they make, on its way past.
  s.put(
    [
      { shape: rect(11.6, 0.42, 0, -0.1), top: '#6a4a68', low: '#40284c' },
      ...Array.from({ length: 17 }, (_, i): Cut => ({
        shape: disc(0.12, -5.6 + i * 0.7, 0.14, 18),
        top: '#e8c8a0',
        low: '#a87860',
        z: 0.012,
        line: 0.016,
      })),
      { shape: pill(11.7, 0.12, 0, 0.28, 0.06), top: '#8a6a86', low: '#5a3c60', z: 0.02, line: 0.018 },
    ],
    0,
    0,
    LAYER.near,
  );
  const sweet = (c: string): Cut[] => [
    ...[-1, 1].map((q): Cut => ({
      shape: hard([
        [0.17 * q, 0.13],
        [0.34 * q, 0.24],
        [0.31 * q, 0.13],
        [0.34 * q, 0.02],
      ]),
      top: mix(c, '#ffffff', 0.4),
      low: c,
      line: 0.016,
    })),
    { shape: pill(0.38, 0.26, 0, 0, 0.1), top: mix(c, '#ffffff', 0.2), low: c, z: 0.01, line: 0.02 },
    marks([stroke(-0.05, 0.18, 0.18, 0.04, 0.1, 0.1)], '#ffffff', 0.016),
  ];
  const line = Array.from({ length: 9 }, (_, i) =>
    s.put(sweet(['#ff7a6a', '#ffc24a', '#5fcab8', '#fff0d8'][i % 4]!), 0, 0.4, LAYER.near + 0.03),
  );
  s.moves.push((t) => {
    line.forEach((f, i) => {
      const w = 10.8;
      f.group.position.x = ((i * (w / 9) + t * 0.3) % w) - w / 2;
    });
  });
  s.put(
    [
      // Boxes, ready to go.
      { shape: rect(0.92, 0.66, 0, 0), top: '#e8b078', low: '#b06c4c' },
      marks([rect(0.18, 0.66, 0, 0)], '#ff6a6a', 0.008),
      { shape: rect(0.72, 0.52, 0.06, 0.66), top: '#f4c48c', low: '#c07c54', z: 0.01 },
      marks([rect(0.15, 0.52, 0.06, 0.66)], '#5fcab8', 0.018),
      ...[-1, 1].map((q): Cut => ({
        shape: soft(
          [
            [0.06, 1.18],
            [0.06 + q * 0.18, 1.42],
            [0.06 + q * 0.32, 1.32],
            [0.06 + q * 0.2, 1.17],
          ],
          4,
        ),
        top: '#86e0d0',
        low: '#3f9f98',
        z: 0.03,
        line: 0.018,
      })),
    ],
    2.8,
    0,
    LAYER.side,
  );
  s.put(
    [
      {
        shape: heap(
          [
            [-0.26, 0.92, 0.18],
            [0, 1.0, 0.22],
            [0.26, 0.92, 0.18],
          ],
          40,
          0.8,
        ),
        top: '#fff4e0',
        low: '#ffd0b8',
      },
      marks(
        Array.from({ length: 12 }, () => stroke((r() - 0.5) * 0.66, 0.9 + r() * 0.24, 0.09, 0.03, r() * 3, 0)),
        '#ff7a8a',
        0.006,
      ),
      marks(
        Array.from({ length: 9 }, () => stroke((r() - 0.5) * 0.66, 0.9 + r() * 0.24, 0.09, 0.03, r() * 3, 0)),
        '#4fc0b0',
        0.007,
      ),
      {
        shape: soft(
          [
            [-0.38, 0],
            [-0.47, 0.44],
            [-0.41, 0.88],
            [0.41, 0.88],
            [0.47, 0.44],
            [0.38, 0],
          ],
          4,
        ),
        top: '#6accba',
        low: '#2f8084',
        z: 0.01,
      },
      marks([rect(0.9, 0.08, 0, 0.17), rect(0.9, 0.08, 0, 0.64)], '#ffd88a', 0.02),
    ],
    -2.8,
    0,
    LAYER.side,
  );
  // There is a hole in something up there.
  s.frame(
    (q) => {
      const l: P2[] = [
        [q * 0.75, 10.5],
        [q * 3.4, 10.5],
        [q * 3.4, 7.2],
      ];
      const drops = [
        [3.05, 6.5],
        [2.72, 7.5],
        [2.36, 6.95],
        [2.02, 8.1],
        [1.7, 7.75],
        [1.36, 8.7],
        [1.0, 8.95],
      ] as const;
      for (const [x, y] of drops)
        l.push(
          [q * (x + 0.13), 8.75 - (x - 2) * 0.35],
          [q * (x + 0.09), y + 0.2],
          [q * x, y],
          [q * (x - 0.09), y + 0.2],
        );
      const drip = soft(l, 5);
      return [
        { shape: drip, top: '#c8692c', low: '#ffb04a' },
        marks(
          drops.slice(0, 6).map(([x, y]) => stroke(q * x - 0.03, y + 0.3, 0.05, 0.22, 0, 0)),
          '#ffdc94',
          0.01,
        ),
      ];
    },
    LAYER.over,
    0,
  );
  s.drift = new Drift('bubble', ['#fff0d0', '#ffc98a', '#c8f4e8'], Math.round(12 * bits) + 5, -0.4, 0.08);
};

// ------------------------------------------------------------ the moon

const krater: Painter = (s, bits) => {
  s.mood = {
    key: '#f0f0ff',
    a: '#8fdcff',
    b: '#e0a8ff',
    shadow: [0.54, 0.48, 0.82],
    haze: '#6a6cb4',
    glow: '#c4e8ff',
    reach: 2.7,
    air: 0.66,
    rays: 0.1,
    wood: ['#b4aac4', '#9e94b2', '#524a72'],
    back: '#7a72a4',
    shade: '#0a0834',
  };
  s.group.add(sky(['#070a30', '#121a54', '#263480', '#4f58a8'], '#bfe6ff', [1.7, 7.35], 1));
  s.lamp = new Lamp(V(1.7, 7.35, LAYER.lamp), 1.16, '#7fd2ff', '#4aa8e4', '#2a6fc0', 0.35, undefined, [
    ...(
      [
        [
          [-0.74, 0.5],
          [-0.5, 0.78],
          [-0.12, 0.9],
          [0.02, 0.72],
          [-0.24, 0.62],
          [-0.36, 0.46],
          [-0.58, 0.36],
        ],
        [
          [0.5, 0.62],
          [0.74, 0.5],
          [0.9, 0.12],
          [0.86, -0.22],
          [0.7, -0.4],
          [0.66, -0.1],
          [0.52, 0.12],
          [0.6, 0.36],
        ],
        [
          [-0.86, -0.12],
          [-0.72, -0.24],
          [-0.6, -0.5],
          [-0.42, -0.62],
          [-0.44, -0.78],
          [-0.66, -0.66],
          [-0.86, -0.4],
        ],
      ] as P2[][]
    ).map((l): Cut => ({ shape: soft(l, 5), top: '#7fdc9a', low: '#3fae86', glow: true, line: 0.018, ink: '#2a5a8c' })),
    marks([stroke(0.2, 0.93, 0.5, 0.07, -0.16, 0.1), stroke(0.1, -0.92, 0.5, 0.06, 0.1, -0.1)], '#f4fcff', 0.01),
  ]);
  // (From up here the lamp is the Earth.)
  s.group.add(s.lamp.group);
  // One with a ring.
  s.put(
    [
      { shape: disc(0.42, 0, 0, 30), top: '#ffc890', low: '#e0707a' },
      marks([stroke(0, 0.12, 0.66, 0.08, 0.18, 0), stroke(0, -0.12, 0.6, 0.07, 0.18, 0)], '#ffe0b0', 0.006),
      {
        shape: (() => {
          const o: P2[] = [],
            i_: P2[] = [];
          for (let i = 0; i <= 26; i++) {
            const a = Math.PI + (i / 26) * Math.PI,
              c = Math.cos(0.22),
              q = Math.sin(0.22);
            for (const [l, k] of [
              [o, 1],
              [i_, 0.76],
            ] as const) {
              const x = Math.cos(a) * 0.82 * k,
                y = Math.sin(a) * 0.2 * k;
              l.push([x * c - y * q, x * q + y * c]);
            }
          }
          return hard([...o, ...i_.reverse()]);
        })(),
        top: '#f4e0ff',
        low: '#c8a0f0',
        z: 0.02,
        line: 0.016,
      },
    ],
    -2.35,
    8.1,
    LAYER.sky + 0.14,
  );
  const pit = (x: number, y: number, w: number, a: string, b: string, z: number): Cut[] => {
    const oval = (k: number, dy: number): THREE.Shape =>
      hard(
        Array.from({ length: 26 }, (_, i): P2 => {
          const q = (i / 26) * TAU;
          return [x + Math.cos(q) * w * k, y + dy + Math.sin(q) * w * 0.3 * k];
        }),
      );
    return [marks([oval(1, 0)], a, z), marks([oval(0.84, w * 0.05)], b, z + 0.003)];
  };
  s.put(
    [
      ...peaks(
        [
          [-4.4, 2.8, 2.0],
          [4.6, 2.6, 2.1],
          [-1.7, 2.3, 1.7],
          [1.9, 2.5, 1.9],
        ],
        '#7a7ac0',
        '#4a4a94',
        '#a8a8e4',
        8,
      ),
    ],
    0,
    0,
    LAYER.far,
  );
  const y = rise(1.5, 0.22, 63);
  s.put(
    [
      ...hills(12, 1.5, 0.22, 63, '#9490c8', '#6460a0', { band: '#8480bc' }),
      ...pit(-1.5, 0.95, 0.5, '#6e6aae', '#5a5698', 0.02),
      ...pit(1.0, 1.05, 0.36, '#6e6aae', '#5a5698', 0.02),
      ...pit(3.0, 0.8, 0.52, '#6e6aae', '#5a5698', 0.02),
      // Somebody has been here before, and wants everybody to know.
      { shape: rect(0.06, 1.35, -0.42, y(-0.42) - 0.1), top: '#f0ecff', low: '#b4aed8', z: 0.03, line: 0.014 },
      {
        shape: soft(
          [
            [-0.39, y(-0.42) + 1.22],
            [-0.1, y(-0.42) + 1.28],
            [0.3, y(-0.42) + 1.18],
            [0.3, y(-0.42) + 0.72],
            [-0.08, y(-0.42) + 0.8],
            [-0.39, y(-0.42) + 0.74],
          ],
          4,
        ),
        top: '#ff8a5e',
        low: '#e04f5a',
        z: 0.034,
        line: 0.018,
      },
      // (A bun, of course.)
      marks([heap([[-0.05, y(-0.42) + 0.98, 0.15]], 24, y(-0.42) + 0.92)], '#ffe6b8', 0.04),
    ],
    0,
    0,
    LAYER.town,
  );
  // The car they came in, off for a drive.
  const buggy = s.put(
    [
      { shape: bar(-0.5, 0.36, 0.5, 0.36, 0.16), top: '#fff0e0', low: '#c8b8d8', line: 0.018 },
      { shape: rect(0.32, 0.34, -0.22, 0.42), top: '#ff8a5e', low: '#d04a5c', z: 0.01, line: 0.018 },
      { shape: bar(0.3, 0.4, 0.42, 1.0, 0.05), top: '#d8d0f0', z: 0.004, line: 0.014 },
      { shape: disc(0.17, 0.44, 1.02, 18), top: '#fff0e0', low: '#c8b8d8', z: 0.01, line: 0.016 },
      ...[-0.42, 0.42].flatMap((x): Cut[] => [
        { shape: disc(0.21, x, 0.21, 22), top: '#5a5288', low: '#39326a', z: 0.02, line: 0.02 },
        { shape: disc(0.09, x, 0.21, 14), top: '#ffc86a', low: '#e8924a', z: 0.026, line: 0.012 },
      ]),
    ],
    0,
    1.1,
    LAYER.edge - 0.05,
  );
  s.moves.push((t) => {
    const w = 10.4,
      x = ((t * 0.5) % w) - w / 2;
    buggy.group.position.set(x, 0.86 + 0.12 * Math.abs(Math.sin(t * 2.1)), buggy.at.z);
    buggy.group.rotation.z = Math.cos(t * 2.1) * 0.06;
  });
  s.put(
    [
      ...hills(12, 0.86, 0.14, 65, '#a8a2d0', '#706aa6', { band: '#9892c4' }),
      ...pit(-2.6, 0.5, 0.42, '#7c76b2', '#645e9c', 0.02),
      ...pit(-0.2, 0.42, 0.5, '#7c76b2', '#645e9c', 0.02),
      ...pit(2.2, 0.5, 0.4, '#7c76b2', '#645e9c', 0.02),
    ],
    0,
    0,
    LAYER.edge,
  );
  // The rocket, ready to leave at once if need be.
  s.put(
    [
      ...[-1, 1].map((q): Cut => ({
        shape: soft(
          [
            [q * 0.42, 1.7],
            [q * 0.92, 0.95],
            [q * 1.0, 0.05],
            [q * 0.78, 0.1],
            [q * 0.5, 0.62],
          ],
          4,
        ),
        top: '#ff8a5e',
        low: '#c8405a',
        z: -0.01,
      })),
      {
        shape: hard([
          [-0.3, 0.5],
          [0.3, 0.5],
          [0.4, 0.16],
          [-0.4, 0.16],
        ]),
        top: '#6a6298',
        low: '#3c3468',
        z: -0.004,
      },
      {
        shape: soft(
          [
            [-0.44, 0.48],
            [-0.62, 1.8],
            [-0.52, 3.2],
            [0, 4.9],
            [0.52, 3.2],
            [0.62, 1.8],
            [0.44, 0.48],
          ],
          7,
        ),
        top: '#ffffff',
        low: '#c8bce0',
      },
      {
        shape: soft(
          [
            [-0.45, 3.55],
            [0, 4.92],
            [0.45, 3.55],
            [0, 3.4],
          ],
          5,
        ),
        top: '#ff8a5e',
        low: '#e0505a',
        z: 0.01,
      },
      marks([rect(1.12, 0.14, 0, 1.12)], '#ff8a5e', 0.012),
      ...[2.72, 1.88].flatMap((h, i): Cut[] => [
        { shape: disc(0.27 - 0.04 * i, 0, h, 26), top: '#ffcf6a', low: '#e08e3e', z: 0.016, line: 0.02 },
        {
          shape: disc(0.19 - 0.03 * i, 0, h, 24),
          top: '#a8ecff',
          low: '#5aa8e8',
          z: 0.02,
          line: 0.012,
        },
        marks([stroke(-0.05, h + 0.06, 0.13, 0.045, 0.6)], '#ffffff', 0.026),
      ]),
    ],
    -3.0,
    0,
    LAYER.wood,
  );
  // A stone that has been hollowed out by something, and what did it.
  s.put(
    [
      {
        shape: soft(
          [
            [-1.0, 0],
            [-0.95, 1.4],
            [-0.5, 2.7],
            [0.1, 3.3],
            [0.8, 2.9],
            [1.2, 1.5],
            [1.2, 0],
          ],
          7,
        ),
        top: '#beb6dc',
        low: '#7a72ac',
      },
      ...(
        [
          [-0.3, 1.9, 0.3],
          [0.5, 2.35, 0.22],
          [0.42, 1.2, 0.36],
          [-0.46, 0.75, 0.22],
        ] as const
      ).flatMap(([x, h, q], i): Cut[] => [
        { shape: disc(q, x, h, 24), top: '#4e4684', low: '#372f68', z: 0.01, line: 0.016 },
        ...(i % 3
          ? []
          : [
              { shape: disc(q * 0.34, x - q * 0.36, h, 14), top: '#d8ff9a', z: 0.016, line: 0, glow: true } as Cut,
              { shape: disc(q * 0.34, x + q * 0.36, h, 14), top: '#d8ff9a', z: 0.016, line: 0, glow: true } as Cut,
              marks([disc(q * 0.15, x - q * 0.32, h, 10), disc(q * 0.15, x + q * 0.4, h, 10)], '#1c1440', 0.02),
            ]),
      ]),
    ],
    3.0,
    0,
    LAYER.wood,
  );
  s.put(
    [
      ...hills(11.5, 0.47, 0.09, 70, '#c0b8dc', '#7c74ac', { band: '#aea6d0' }),
      ...pit(-1.9, 0.2, 0.34, '#928ac0', '#7870ac', 0.02),
      ...pit(0.5, 0.17, 0.4, '#928ac0', '#7870ac', 0.02),
      ...pit(2.3, 0.22, 0.3, '#928ac0', '#7870ac', 0.02),
      ...pit(-4.0, 0.2, 0.36, '#928ac0', '#7870ac', 0.02),
      ...pit(4.2, 0.2, 0.34, '#928ac0', '#7870ac', 0.02),
    ],
    0,
    0,
    LAYER.near,
  );
  for (const q of [1, -1])
    s.put(
      [
        {
          shape: soft(
            [
              [-0.78, 0],
              [-0.66, 0.5],
              [-0.2, 0.74],
              [0.36, 0.62],
              [0.76, 0.32],
              [0.82, 0],
            ],
            5,
          ),
          top: '#d0c8e6',
          low: '#847cb4',
        },
        ...pit(-0.28 * q, 0.42, 0.26, '#a098cc', '#8a82ba', 0.01),
        ...pit(0.4 * q, 0.22, 0.16, '#a098cc', '#8a82ba', 0.01),
        // A flower nobody has a name for.
        { shape: bar(0.12 * q, 0.6, 0.2 * q, 1.22, 0.07), top: '#7fe0b8', low: '#3f9f98', z: -0.01, line: 0.016 },
        ...Array.from({ length: 5 }, (_, i): Cut => {
          const a = (i / 5) * TAU + 0.3;
          return {
            shape: disc(0.13, 0.2 * q + Math.cos(a) * 0.17, 1.32 + Math.sin(a) * 0.17, 16),
            top: q > 0 ? '#ff9ae0' : '#ffb86a',
            low: q > 0 ? '#c858c0' : '#e0705a',
            z: 0.01,
            line: 0.016,
          };
        }),
        { shape: disc(0.12, 0.2 * q, 1.32, 18), top: '#ffffff', z: 0.02, line: 0.014 },
        marks([disc(0.055, 0.2 * q - 0.02, 1.32, 12)], '#1c1440', 0.026),
      ],
      2.8 * q,
      0,
      LAYER.side,
    );
  s.frame((q) =>
    garland(
      q,
      '#d8d0ff',
      (x, h, i) => {
        const c = ['#ffb86a', '#8fdcff', '#ff9ae0', '#fff0a8', '#8fe8c0'][i % 5]!,
          y0 = h - 0.36 - 0.1 * (i % 2),
          thread: Cut = { shape: rect(0.018, h - y0, x, y0), top: '#d8d0ff', line: 0.008, lit: 0, z: -0.01 };
        return i % 2
          ? [thread, { shape: star(0.19, x, y0, 0.2), top: '#fff4b0', low: '#ffc45a', z: 0.01 }]
          : [
              thread,
              { shape: disc(0.17, x, y0, 22), top: mix(c, '#ffffff', 0.2), low: c, z: 0.01 },
              marks([stroke(x, y0 + 0.02, 0.3, 0.05, 0.3, 0)], mix(c, '#4a2a70', 0.35), 0.016),
            ];
      },
      5,
    ),
  );
  s.drift = new Drift('fly', ['#e8f0ff', '#c8b8ff'], Math.round(16 * bits) + 5, -0.06, 0.06);
  // Something that looks like a cup of tea goes by, now and then.
  const ufo = s.put(
    [
      {
        shape: soft(
          [
            [-0.2, 0.1],
            [-0.16, 0.3],
            [0, 0.38],
            [0.16, 0.3],
            [0.2, 0.1],
          ],
          5,
        ),
        top: '#c8f8ff',
        low: '#7fc8f0',
        line: 0.014,
      },
      { shape: pill(0.9, 0.2, 0, -0.04, 0.1), top: '#ffcf7a', low: '#e08a5a', z: 0.01, line: 0.018 },
      marks(
        [-0.28, 0, 0.28].map((x) => disc(0.04, x, 0.06, 10)),
        '#fff6d8',
        0.016,
      ),
    ],
    0,
    0,
    LAYER.sky + 0.24,
  );
  s.moves.push((t) => {
    const c = (t % 13) / 5.5,
      n = Math.floor(t / 13);
    ufo.group.visible = c < 1;
    ufo.group.position.set((n % 2 ? 1 : -1) * (4.6 - c * 9.2), 8.9 - (n % 3) * 0.9 + Math.sin(c * 21) * 0.2, ufo.at.z);
    ufo.group.rotation.z = Math.cos(c * 21) * 0.16;
  });
};

export const VENUES: Record<Venue, Painter> = { hall, dekk, gruve, fabrikk, krater };
