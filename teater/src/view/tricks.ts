import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fasten } from '../actors/models';
import type { Puppet } from '../actors/puppet';
import { clamp, damp, ease, fx, hump, lerp, smooth, TAU } from '../core/math';
import { type Bits, K } from '../gfx/bits';
import { type Cut, paintMaterial, saw } from '../gfx/boards';
import { drop } from '../gfx/keep';
import type { SetName } from '../gfx/sets';
import { disc, hard, heap, lolly, marks, mix, mushroom, type P2, rect, rng, soft, stroke } from '../gfx/shapes';
import { inkMaterial, LINE, makeLook } from '../gfx/skin';
import type { Actor, Ruse } from '../sim/types';
import type { Sight } from './actor';
import type { Moment, Stance } from './newcomers';

/** How they play the parts they have made up for themselves (sim/tricks.ts): what they hide behind, wave and put on their
 *  chests, and how a monster looks that is only cut out of cardboard. */

const v = new THREE.Vector3(),
  made = new Map<string, THREE.BufferGeometry>();
/** Drawn the first time somebody needs it (which is before the doors open, see warm.ts). */
function piece(name: string, cuts: () => Cut[]): THREE.Mesh {
  let g = made.get(name);
  if (!g) made.set(name, (g = mergeGeometries(cuts().map(saw))));
  return new THREE.Mesh(g, paintMaterial());
}

// ------------------------------------------------------------ what they hold

/** A bush as wide as it is high: stands on the floor at 0, and looks as the bushes in the set do. */
function clump(w: number, h: number, dark: string, light: string, seed: number): Cut[] {
  const q = rng(seed),
    c = Array.from({ length: 7 }, (_, i): [number, number, number] => {
      const a = (i / 6) * Math.PI;
      return [Math.cos(a) * w * 0.32, h * (0.3 + 0.38 * Math.sin(a)), h * (0.27 + 0.05 * q())];
    }),
    up = c.slice(1, 6).map(([x, y, r]): [number, number, number] => [x * 0.86 - w * 0.03, y + h * 0.05, r * 0.72]);
  return [
    { shape: heap([...c, [0, h * 0.3, h * 0.34]], 110, 0), top: light, low: dark },
    { shape: heap(up, 80, h * 0.26), top: mix(light, '#fff6b8', 0.3), low: light, z: 0.012, line: 0, lit: 0 },
    marks(
      Array.from({ length: 11 }, () =>
        stroke((q() - 0.5) * w * 0.76, h * (0.12 + 0.56 * q()), w * 0.09, w * 0.024, (q() - 0.5) * 0.8, 0.22),
      ),
      mix(dark, light, 0.25),
      0.02,
    ),
  ];
}
const petals = (x: number, y: number, r: number, n = 7): THREE.Shape[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + 0.3;
    return disc(r * 0.46, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, 12);
  });
const daisy = (x: number, y: number, r: number, z: number, leaf = '#ffffff', eye = '#ffc93a'): Cut[] => [
  { shape: petals(x, y, r), top: leaf, low: mix(leaf, '#b8a8d8', 0.3), z, line: 0.014, lit: 0 },
  { shape: disc(r * 0.36, x, y, 14), top: eye, low: mix(eye, '#c0501a', 0.35), z: z + 0.006, line: 0.01, lit: 0 },
];
/** A rubber duck, for somebody has to steer the wave. */
const duck = (x: number, y: number, z: number): Cut[] => [
  {
    shape: soft(
      [
        [x - 0.2, y + 0.1],
        [x - 0.12, y - 0.03],
        [x + 0.1, y - 0.03],
        [x + 0.2, y + 0.06],
        [x + 0.27, y + 0.2],
        [x + 0.12, y + 0.15],
        [x, y + 0.17],
        [x - 0.1, y + 0.2],
      ],
      5,
    ),
    top: '#ffd93a',
    low: '#ef9a1e',
    z,
    line: 0.02,
  },
  { shape: disc(0.115, x - 0.13, y + 0.27, 20), top: '#ffe058', low: '#ffc42e', z: z + 0.006, line: 0.02 },
  {
    shape: hard([
      [x - 0.22, y + 0.28],
      [x - 0.35, y + 0.245],
      [x - 0.225, y + 0.215],
    ]),
    top: '#ff7a2a',
    z: z + 0.01,
    line: 0.014,
  },
  marks([disc(0.02, x - 0.165, y + 0.3, 10)], '#20102c', z + 0.014),
];
/** The bush for each set: what one would expect to stand there. */
const COVER: Record<SetName, () => Cut[]> = {
  natt: () => [
    ...clump(1.75, 1.12, '#127068', '#3cc49a', 23),
    ...daisy(-0.42, 0.62, 0.115, 0.03),
    ...daisy(0.3, 0.86, 0.095, 0.03),
    ...daisy(0.5, 0.36, 0.105, 0.03),
  ],
  skog: () => [
    ...clump(1.75, 1.1, '#a8482a', '#f0903a', 29),
    ...mushroom(0.44, 0.56, 0.03),
    ...[
      [-0.46, 0.56],
      [-0.3, 0.72],
      [-0.55, 0.36],
      [0.12, 0.86],
    ].map(([x, y]): Cut => ({ shape: disc(0.062, x, y, 14), top: '#ff4a5e', low: '#b01a3e', z: 0.03, line: 0.014 })),
  ],
  slott: () => [
    ...clump(1.7, 1.14, '#2c6478', '#4fa8a0', 31),
    ...daisy(-0.4, 0.58, 0.12, 0.03, '#ff9ab4', '#fff0c0'),
    ...daisy(0.14, 0.88, 0.1, 0.03, '#ff9ab4', '#fff0c0'),
    ...daisy(0.48, 0.44, 0.12, 0.03, '#ff9ab4', '#fff0c0'),
  ],
  hav: () => {
    const crest: P2[] = [];
    for (let i = 0; i < 3; i++)
      for (const [x, y] of [
        [0, 0.52],
        [0.13, 0.62],
        [0.26, 0.86],
        [0.24, 1.0],
        [0.36, 0.93],
        [0.42, 0.72],
      ] as const)
        crest.push([-0.84 + i * 0.56 + x, y]);
    const line = new THREE.SplineCurve(crest.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60),
      lo = line.map((p) => new THREE.Vector2(p.x + 0.015, p.y - 0.1 - 0.04 * Math.sin(p.x * 5))).reverse();
    return [
      {
        shape: new THREE.Shape([
          ...line,
          new THREE.Vector2(0.84, 0.3),
          new THREE.Vector2(0.78, 0),
          new THREE.Vector2(-0.8, 0),
        ]),
        top: '#5fd0ea',
        low: '#1f8cc4',
      },
      { shape: new THREE.Shape([...line, ...lo]), top: '#eafcff', z: 0.012, line: 0, lit: 0 },
      marks(
        [
          stroke(-0.42, 0.42, 0.3, 0.035, 0, 0.12),
          stroke(0.2, 0.3, 0.34, 0.035, 0, 0.12),
          stroke(-0.12, 0.16, 0.26, 0.035, 0, 0.12),
        ],
        '#a9ecf8',
        0.02,
      ),
      ...duck(0.12, 0.74, 0.03),
    ];
  },
  godteri: () => [
    ...lolly(0.86, 0.2, '#fff4fa', '#ff4f7d', 0.46, -0.02),
    ...clump(1.75, 1.08, '#e07ab8', '#ffc4e2', 37),
    marks(
      Array.from({ length: 6 }, (_, i) =>
        stroke(-0.55 + ((i * 0.37) % 1.1), 0.26 + ((i * 0.29) % 0.6), 0.1, 0.034, i * 1.3, 0),
      ),
      '#5fc8e0',
      0.03,
    ),
    marks(
      Array.from({ length: 6 }, (_, i) =>
        stroke(-0.42 + ((i * 0.41) % 1.05), 0.2 + ((i * 0.23) % 0.62), 0.1, 0.034, 2 + i * 1.7, 0),
      ),
      '#fff27a',
      0.031,
    ),
  ],
  // (On tour one takes what there is.)
  hall: () => [
    ...clump(1.6, 0.98, '#1f6f70', '#5cc8a0', 41).map((c) => ({ ...c, y: 0.24 })),
    {
      shape: hard([
        [-0.5, 0.42],
        [0.5, 0.42],
        [0.38, 0],
        [-0.38, 0],
      ]),
      top: '#f0685f',
      low: '#a83048',
      z: 0.03,
    },
    { shape: rect(1.12, 0.13, 0, 0.36), top: '#ff8a7a', low: '#c84458', z: 0.04, line: 0.02 },
  ],
  dekk: () => [
    ...clump(1.75, 1.08, '#1f6878', '#4fb0a8', 43),
    marks(
      Array.from({ length: 9 }, (_, i) =>
        stroke(-0.5 + (i % 3) * 0.48, 0.3 + Math.floor(i / 3) * 0.24, 0.52, 0.022, i % 2 ? 0.7 : -0.7, 0.05),
      ),
      '#e8d8a8',
      0.026,
    ),
    ...[
      [-0.5, 0.42],
      [0.06, 0.88],
      [0.52, 0.36],
    ].map(([x, y]): Cut => ({ shape: disc(0.12, x, y, 18), top: '#ff7058', low: '#b83450', z: 0.03, line: 0.018 })),
  ],
  gruve: () => [
    ...(
      [
        [0.2, 0.86, 0.13, '#86f2f2', '#2f8fc0'],
        [-0.1, 1.0, 0.12, '#e8a8ff', '#8a4ac8'],
      ] as const
    ).map(([x, h, w, a, b]): Cut => ({
      shape: hard([
        [x - w, 0.3],
        [x - w, h - 0.02],
        [x, h + 0.16],
        [x + w, h - 0.05],
        [x + w, 0.3],
      ]),
      top: a,
      low: b,
      line: 0.018,
    })),
    {
      shape: hard([
        [-0.86, 0],
        [-0.8, 0.46],
        [-0.52, 0.8],
        [-0.22, 0.72],
        [-0.02, 0.9],
        [0.34, 0.78],
        [0.62, 0.62],
        [0.84, 0.3],
        [0.86, 0],
      ]),
      top: '#9a88c4',
      low: '#4e4078',
      z: 0.02,
    },
    marks(
      [stroke(-0.45, 0.5, 0.3, 0.05, 0.5), stroke(0.15, 0.6, 0.26, 0.05, -0.3), stroke(0.42, 0.3, 0.3, 0.05, 0.2)],
      '#74649e',
      0.03,
    ),
  ],
  fabrikk: () => [
    ...clump(1.75, 1.08, '#c86a3c', '#ffbf6e', 47),
    ...(
      [
        [-0.42, 0.42, '#ff7a6a'],
        [0.12, 0.76, '#5fcab8'],
        [0.46, 0.34, '#fff0d8'],
        [-0.08, 0.26, '#ffe07a'],
      ] as const
    ).flatMap(([x, y, c], i): Cut[] => [
      {
        shape: [-1, 1].map((q) =>
          hard([
            [x + q * 0.12, y],
            [x + q * 0.26, y + 0.1],
            [x + q * 0.26, y - 0.1],
          ]),
        ),
        top: mix(c, '#ffffff', 0.4),
        low: c,
        z: 0.03 + i * 0.004,
        line: 0.014,
      },
      { shape: disc(0.13, x, y, 18), top: mix(c, '#ffffff', 0.2), low: c, z: 0.034 + i * 0.004, line: 0.016 },
    ]),
  ],
  krater: () => [
    { shape: rect(0.07, 0.4, 0.34, 0.8), top: '#7fe0b8', low: '#3f9f98', line: 0.016 },
    ...daisy(0.34, 1.24, 0.16, 0.01, '#ff9ae0', '#ffffff'),
    marks([disc(0.03, 0.33, 1.24, 10)], '#1c1440', 0.03),
    {
      shape: soft(
        [
          [-0.88, 0],
          [-0.8, 0.52],
          [-0.42, 0.94],
          [0.1, 1.0],
          [0.6, 0.78],
          [0.86, 0.36],
          [0.88, 0],
        ],
        6,
      ),
      top: '#d0c8e6',
      low: '#7c74ac',
      z: 0.02,
    },
    ...(
      [
        [-0.38, 0.56, 0.17],
        [0.18, 0.72, 0.12],
        [0.4, 0.34, 0.16],
        [-0.12, 0.26, 0.11],
      ] as const
    ).map(([x, y, r]): Cut => ({
      shape: disc(r, x, y, 20),
      top: '#8a82ba',
      low: '#a098cc',
      z: 0.03,
      line: 0.012,
      lit: 0,
    })),
  ],
};
const heart = (r: number, x: number, y: number): THREE.Shape =>
  soft(
    [
      [x, y - r],
      [x + r * 0.72, y - r * 0.2],
      [x + r * 0.95, y + r * 0.42],
      [x + r * 0.5, y + r * 0.8],
      [x, y + r * 0.36],
      [x - r * 0.5, y + r * 0.8],
      [x - r * 0.95, y + r * 0.42],
      [x - r * 0.72, y - r * 0.2],
    ],
    4,
  );
const pole = (h: number): Cut => ({ shape: rect(0.045, h, 0, -0.14), top: '#d99a58', low: '#8a5226', line: 0.018 });
/** A handkerchief on a stick. It hangs from its left edge, which is at 0. */
const hanky = (): Cut[] => [
  {
    shape: soft(
      [
        [0, 0.21],
        [0.17, 0.25],
        [0.36, 0.2],
        [0.55, 0.24],
        [0.57, -0.17],
        [0.38, -0.22],
        [0.18, -0.16],
        [0, -0.2],
      ],
      5,
    ),
    top: '#ffffff',
    low: '#d9e2f6',
    line: 0.026,
  },
  marks([stroke(0.28, 0.0, 0.3, 0.022, 0.08, 0.25), stroke(0.3, -0.11, 0.2, 0.02, -0.06, 0.2)], '#c3cfeb', 0.01),
];
/** Underpants, with hearts on. The middle of the waistband is at 0. */
const PANTS: P2[] = [
  [-0.31, 0.07],
  [-0.33, -0.2],
  [-0.36, -0.4],
  [-0.05, -0.43],
  [0, -0.26],
  [0.05, -0.43],
  [0.36, -0.4],
  [0.33, -0.2],
  [0.31, 0.07],
];
const pants = (): Cut[] => [
  { shape: hard(PANTS), top: '#ffffff', low: '#e4e6f8', line: 0.028 },
  { shape: rect(0.64, 0.085, 0, -0.012), top: '#ff4f6d', low: '#d42a4e', z: 0.01, line: 0.018, lit: 0 },
  marks(
    [heart(0.075, -0.2, -0.15), heart(0.062, 0.02, -0.12), heart(0.078, 0.2, -0.2), heart(0.056, -0.21, -0.32)],
    '#ff4f6d',
    0.014,
  ),
];
/** A flower, for the chest of the departed. */
const flower = (): Cut[] => [
  {
    shape: soft(
      [
        [-0.018, 0],
        [0.022, 0],
        [0.05, 0.22],
        [0.022, 0.42],
        [-0.018, 0.42],
        [0.01, 0.22],
      ],
      4,
    ),
    top: '#58b84e',
    low: '#2c7a3c',
    line: 0.018,
  },
  { shape: stroke(0.12, 0.16, 0.2, 0.075, 0.5, 0.2), top: '#6ccf5a', low: '#2f8a3e', z: -0.004, line: 0.016 },
  ...daisy(0, 0.5, 0.17, 0.01, '#fff4fb', '#ffb52e'),
];

export const bloom = (): THREE.Mesh => piece('flower', flower);
/** All that can be needed on a stage with this set on it, so that nobody has to cut it out while the play is on. */
export function props(set: SetName): THREE.Mesh[] {
  return [
    piece(`cover ${set}`, COVER[set]),
    piece('pole', () => [pole(0.66)]),
    piece('hanky', hanky),
    piece('pants', pants),
    bloom(),
  ];
}

/** Something somebody has let go of: up, over, down on the floor, and by and by it is cleared away. */
interface Loose {
  o: THREE.Object3D;
  v: THREE.Vector3;
  spin: number;
  turn: number;
  /** Paper and cloth: they take their time. */ light: boolean;
  lies: number;
}

// ------------------------------------------------------------ silly things to do on a rope

const E = (m: Moment): { R: number; top: number; s: number; eye: number } => {
  const { p, free } = m;
  return {
    R: p.ex.radius ?? 0.6,
    top: p.ex.top ?? 0.6,
    s: p.arms[free]?.s ?? 1,
    eye: p.ex.eyes?.[0]?.[1] ?? 0.2,
  };
};
/** Out of its mouth comes this. */
function spray(m: Moment, n: number, c: string, power: number): void {
  const { a, s } = m;
  for (let i = 0; i < n; i++)
    s.bits.add(
      K.drop,
      a.x + fx.f(-0.12, 0.12),
      a.y - 0.05,
      a.z + 0.5,
      fx.f(-2.4, 2.4) * power,
      fx.f(-0.5, 2.6) * power,
      fx.f(1, 4),
      fx.f(0.03, 0.065),
      fx.f(0.35, 0.7),
      c,
      { fall: 11 },
    );
}
/** One of the bits everybody can do. Null: that is not one of them. */
export function antics(m: Moment): Stance | null {
  const { a, p, t, dt, goal, free: F } = m,
    { R, top, s, eye } = E(m),
    new_ = m.beat === 0; // (the first picture of it)
  switch (a.gag) {
    case 'sniff': {
      // Aah … aaah … AAAH …
      const q = clamp(1 - a.gagT / 1.05) * 3,
        n = Math.floor(q),
        u = q - n,
        back = (n + ease.out(clamp(u * 2))) / 3;
      goal(F, s * R * 0.14, eye - R * 0.55, R * 1.2, 0.2 * s);
      p.squash.to = 1 + 0.12 * back;
      p.tremble = back;
      return { hands: 1, nod: -0.34 * back, hn: -0.22 * back, f: u < 0.55 ? 'wow' : 'shut' };
    }
    case 'sneeze': {
      const q = clamp(1 - a.gagT / 0.7);
      if (new_) {
        p.squash.kick(-9);
        p.nod.kick(9);
        p.hatUp.kick(5);
        p.jig.kick(-16);
        spray(m, 16, '#d8f2ff', 1.3);
        m.s.bits.puff(v.set(a.x, a.y - 0.1, a.z + 0.4), 5, '#f2fbff', 0.2, 2.6, { life: 0.4, alpha: 0.8 });
      }
      goal(F, s * lerp(R + 0.45, R * 0.2, smooth(0.45, 0.8, q)), lerp(-0.25, eye - R * 0.5, smooth(0.45, 0.8, q)), 0.9);
      return {
        hands: 1,
        nod: 0.5 * hump(clamp(q * 1.5)),
        hn: 0.25 * hump(clamp(q * 1.5)),
        f: q < 0.4 ? 'ouch' : 'dazed',
      };
    }
    case 'strain': {
      // It has eaten beans.
      const q = clamp(1 - a.gagT / 0.75);
      p.tremble = 0.8 + 2.2 * q;
      p.squash.to = 1 - 0.16 * smooth(0, 0.6, q);
      p.legs.forEach((l, i) => (p.footing[i] = m.foot[i]!).set(l.at.x * 0.7, l.at.y - (l.l1 + l.l2) * 0.62, 0.3));
      goal(F, s * (R + 0.08), -0.34, 0.3);
      return { hands: 1, nod: 0.14, f: 'strain' };
    }
    case 'toot': {
      const q = clamp(1 - a.gagT / 0.95),
        k = a.size;
      if (new_) {
        p.squash.kick(11);
        p.lean.kick(-5 * a.side);
      }
      if (q < 0.34 && dt > 0 && fx.chance(dt * 40))
        m.s.bits.add(
          K.puff,
          a.x - a.side * a.rx * 0.75,
          a.y - a.ry * 0.62,
          a.z + 0.1,
          -a.side * fx.f(1.6, 3.4),
          fx.f(-0.5, 0.5),
          0,
          fx.f(0.13, 0.24) * k,
          fx.f(0.6, 1.1),
          fx.pick(['#cfe08a', '#b6d272', '#dfe8a4']),
          { drag: 2.6, spin: fx.f(-2, 2), grow: 2, fall: -0.7, alpha: 0.92 },
        );
      // (Oh dear. Was that me?)
      const oops = smooth(0.3, 0.45, q);
      goal(F, s * lerp(R + 0.3, R * 0.16, oops), lerp(0.1, -0.08, oops), lerp(0.3, R * 1.18, oops));
      return {
        hands: 1,
        lean: -0.2 * a.side * (1 - oops),
        ht: 0.16 * oops * s,
        f: q < 0.32 ? 'wow' : 'smug',
      };
    }
    case 'hic': {
      const q = clamp(1 - a.gagT / 0.62);
      if (new_) {
        p.squash.kick(12);
        p.hatUp.kick(4.5);
        p.jig.kick(20);
        m.s.bits.add(K.ring, a.x + 0.3 * s, a.y + 0.1, a.z + 0.5, 0.25 * s, 1.1, 0, 0.13, 0.7, '#dff6ff', {
          grow: 0.6,
        });
      }
      goal(F, s * R * 0.2, -0.16, R * 1.16);
      return {
        hands: 1,
        y: 0.13 * a.size * hump(clamp(q * 2.6)),
        hn: -0.16 * hump(clamp(q * 2)),
        f: q < 0.45 ? 'wow' : 'blow',
      };
    }
    case 'yawn': {
      const q = clamp(1 - a.gagT / 1.5),
        wide = hump(clamp((q - 0.1) / 0.8));
      goal(F, s * (R + 0.1 + 0.42 * wide), lerp(-0.1, top + 0.25, wide), 0.15);
      p.squash.to = 1 + 0.1 * wide;
      return { hands: 1, nod: -0.24 * wide, hn: -0.18 * wide, ht: 0.1 * s * wide, f: wide > 0.35 ? 'yawn' : 'sleepy' };
    }
    case 'jig': {
      // Hands up, hips out, and a kick on every beat.
      const b = t * 8.4,
        w = Math.sin(b),
        kick = [Math.max(0, w), Math.max(0, -w)];
      goal(F, s * (R * 0.8 + 0.12 * w), top + 0.34 + 0.08 * Math.cos(b * 2), 0.25, 0.4 * w);
      p.legs.forEach((l, i) => {
        const u = kick[i] ?? 0,
          len = l.l1 + l.l2;
        (p.footing[i] = m.foot[i]!).set(l.at.x + l.s * 0.34 * u, l.at.y - len * lerp(0.98, 0.5, u), 0.1 + 0.4 * u);
      });
      if (dt > 0) p.squash.kick(Math.cos(b * 2) * 14 * dt);
      p.wag = 1;
      return { hands: 1, lean: 0.24 * w, yaw: 0.24 * w, ht: -0.2 * w, y: 0.05 * a.size * Math.abs(w), f: 'laugh' };
    }
    case 'hide': {
      // What it cannot see cannot see it. (Nobody is holding the rope just now, but it has not thought of that.)
      const q = clamp(1 - a.gagT / 1.1),
        peep = smooth(0.62, 0.74, q) * (1 - smooth(0.9, 1, q));
      for (const [i, l] of p.arms.entries())
        if (i < 2)
          goal(
            i,
            l.s * (R * 0.34 + (i === F ? 0.24 * peep : 0)),
            eye + (i === F ? -0.12 * peep : 0),
            R * 1.2,
            0.35 * l.s,
          );
      p.dangle = 0.3;
      p.tremble = 0.7;
      return { hands: 0, nod: 0.12, y: -0.05 * q * q, f: peep > 0.3 ? 'scared' : 'shut' };
    }
    case 'ham': {
      // The back of the hand to the brow, and a last look at the gallery.
      const q = clamp(1 - a.gagT / 1.15),
        w = Math.sin(t * 7) * (1 - q);
      if (new_) p.squash.kick(-6);
      goal(F, s * R * 0.22, eye + R * 0.42, R * 1.14, 1.1 * s);
      p.tremble = 1.4 * smooth(0.55, 1, q);
      return {
        hands: 1,
        lean: -0.3 * s * smooth(0.1, 0.5, q) + 0.1 * w,
        nod: -0.26 * smooth(0.05, 0.4, q),
        hn: -0.3 * smooth(0.05, 0.4, q),
        ht: 0.3 * s * smooth(0.1, 0.5, q),
        f: q < 0.2 ? 'ouch' : q < 0.78 ? 'woe' : 'dead',
      };
    }
    case 'flag': {
      const w = Math.sin(t * 9.5),
        fake = a.ruse?.kind === 'bluff';
      goal(F, s * (R + 0.2 + 0.1 * w), eye + 0.12, 0.42, 0.25 * w);
      p.dangle = fake ? 1 : 0.5;
      p.tremble = fake ? 0 : 0.5;
      return { hands: 1, lean: -0.07 * s, ht: 0.12 * s, nod: fake ? 0 : 0.1, f: fake ? 'smug' : 'plead' };
    }
    default:
      return null;
  }
}

// ------------------------------------------------------------ the part it plays

/** The thread of a trick from beginning to end, for one of them. */
export class RuseView {
  /** The bush, what is on the pole, or the flower; and the pole. */ private readonly prop: THREE.Mesh;
  private readonly pole: THREE.Mesh | null = null;
  private loose: Loose[] = [];
  private was: Ruse['now'] = 'wait';
  private since = 0;
  private step = 0;
  /** How far the bush is off the floor, and how far it has ducked behind it. */ private lift = 0.12;
  private duck = 0;
  private note = 0;
  private grown = 0;
  private wears = false;
  /** The bush: how much of it there is, so that the eyes are just above its edge. */ private high = 1;

  constructor(
    readonly a: Actor,
    readonly p: Puppet,
    private readonly scene: THREE.Object3D,
    set: SetName,
  ) {
    const k = a.ruse!.kind;
    if (k === 'screen') {
      this.prop = piece(`cover ${set}`, COVER[set]);
      this.prop.position.set(a.x, 0.12, a.z + 0.32);
      this.high = clamp((a.foot + (p.ex.eyes?.[0]?.[1] ?? 0.2) * a.size - 0.34) / 1.0, 0.6, 1.15);
    } else if (k === 'swoon') this.prop = bloom();
    else {
      this.prop = k === 'truce' ? piece('hanky', hanky) : piece('pants', pants);
      this.pole = piece('pole', () => [pole(0.66)]);
      this.pole.visible = false;
      p.group.add(this.pole);
    }
    this.prop.visible = k === 'screen';
    scene.add(this.prop);
  }
  /** Is there anything of it to be seen yet? */
  get done(): boolean {
    return !this.a.ruse && !this.loose.length && !this.wears;
  }

  /** How it stands. */
  pose(m: Moment): Stance | null {
    const { a } = this,
      r = a.ruse;
    if (!r) return null;
    if (r.now !== this.was) {
      this.turn(r.now, m);
      this.was = r.now;
      this.since = 0;
    }
    this.since += m.dt;
    if (a.phase === 'creep') return this.creep(m, r);
    if (a.phase === 'swoon') return this.swoon(m, r);
    if (a.phase !== 'hang') return null;
    const { p, t, goal, free: F } = m,
      { R, s, top } = E(m);
    if (r.now === 'climb') {
      // Hand over hand, and off home.
      const w = Math.sin(t * 13);
      for (const [i, l] of p.arms.entries()) if (i < 2) goal(i, l.s * 0.04, top + 0.42 + 0.24 * w * l.s, 0.05);
      p.legs.forEach((l, i) =>
        (p.footing[i] = m.foot[i]!).set(l.at.x * 0.6, l.at.y - (l.l1 + l.l2) * (0.72 + 0.2 * w * (i ? -1 : 1)), 0.24),
      );
      return { hands: 0, lean: 0.07 * w, f: 'glad' };
    }
    if (r.now === 'slide') {
      goal(F, s * (R + 0.42), top + 0.3 + 0.1 * Math.sin(t * 17), 0.2, 0.3);
      p.dangle = 3;
      return { hands: 1, lean: -0.1 * s, f: 'laugh' };
    }
    return null;
  }
  private turn(to: Ruse['now'], m: Moment): void {
    const { a, p } = this;
    if (to === 'still') p.squash.kick(-5);
    if (to === 'burst') {
      p.squash.kick(-10);
      p.nod.kick(9);
      p.hatUp.kick(5);
      spray(m, 14, '#d8f2ff', 1.2);
      this.fling(0.6 * a.side, 6.4, 5);
    }
    if (to === 'caught' && a.phase === 'creep') this.fling(1.8 * (fx.chance(0.5) ? 1 : -1), 4.6, 7);
    if (to === 'dead' && this.was === 'drop') {
      p.squash.kick(-9);
      m.s.bits.dust(v.set(a.x, 0, a.z), a.rx, 4, 0.2, 2.4);
      this.grown = 0;
    }
    if (to === 'climb') this.fling(0.5 * a.side, 1.5, 3);
    if (to === 'slide') {
      // And on with them again, the only way there is time for.
      this.wear();
    }
  }
  private wear(): void {
    const { p, prop } = this,
      h = p.bones.head!,
      R = p.ex.radius ?? 0.6;
    if (this.pole) this.throw_(this.pole, 1.2 * this.a.side, 3, 9, false);
    this.scene.remove(prop);
    prop.position.set(0, (p.ex.top ?? 0.6) * 0.98 - p.restOf('head').y, R * 1.02);
    prop.rotation.set(0, 0, Math.PI - 0.12);
    prop.scale.setScalar(1.3);
    fasten(h, prop);
    this.wears = true;
    prop.visible = true;
    p.squash.kick(6);
  }

  // ---- behind the bush

  private creep(m: Moment, r: Ruse): Stance {
    const { a, p } = this,
      { t, dt, goal } = m,
      { R } = E(m),
      k = a.size,
      hands = (x: number, y: number): void => {
        for (const [i, l] of p.arms.entries()) if (i < 2) goal(i, l.s * x, y, R + 0.34, 0.5 * l.s);
      },
      stand = (bent: number): void =>
        p.legs.forEach((l, i) =>
          (p.footing[i] = m.foot[i]!).set(l.s * 0.2, l.at.y - (l.l1 + l.l2) * bent, l.at.z + 0.05),
        );
    // (Once in a while it has to see whether anybody is still looking.)
    const look = r.now === 'still' ? hump(clamp(((this.since - 0.9) % 1.3) / 0.55)) * (this.since > 0.9 ? 1 : 0) : 0;
    this.duck = damp(this.duck, r.now === 'still' ? 1 - look : 0, r.now === 'still' ? 26 : 9, dt);
    const tall = 1 - 0.32 * this.duck,
      y = -a.foot * (1 - tall);
    p.dangle = 0;
    if (r.now === 'walk') {
      const going = Math.hypot(a.vx, a.vz) > 0.05;
      if (going) this.step = (this.step + dt * 2.1) % 1;
      const u = Math.sin(this.step * TAU);
      if (going) p.walk = this.step;
      else stand(0.96);
      this.lift = damp(this.lift, going ? 0.17 + 0.05 * Math.abs(u) : 0.13, 14, dt);
      hands(Math.min(R + 0.02, 0.6), -0.02);
      // Over the top of it: nobody there? (And there they are, the buns.)
      p.gaze.set(going ? -a.side * 0.9 : 0.8 * Math.sin(this.since * 5), going ? -0.25 : 0.1, 0.7);
      return {
        y: y + 0.07 * k * Math.abs(u),
        tall,
        lean: 0.07 * u,
        nod: 0.1,
        f: going ? 'sly' : 'wow',
        yaw: -0.3 * a.side,
      };
    }
    if (r.now === 'still') {
      // Tra la la. Only a bush.
      stand(0.7);
      this.lift = damp(this.lift, 0, 30, dt);
      hands(0.34, -0.3);
      p.gaze.set(0.75 * Math.sign(Math.sin(this.since * 2.6 + a.id)), 0.75, 0.7);
      if (this.since > 0.35 && (this.note -= dt) < 0) {
        this.note = fx.f(0.3, 0.46);
        m.s.bits.add(
          K.tone,
          a.x + fx.f(-0.2, 0.2),
          a.y + a.ry * 0.7,
          a.z + 0.4,
          fx.f(-0.5, 0.5),
          fx.f(1, 1.5),
          0,
          fx.f(0.12, 0.17),
          1.1,
          fx.pick(['#ffe27a', '#ffb0d8', '#a8ecff']),
          { turn: 0, spin: fx.f(-0.5, 0.5), drag: 0.8 },
        );
      }
      return {
        y: y + 0.02 * Math.sin(t * 9),
        tall,
        ht: 0.12 * Math.sin(this.since * 2.6),
        f: look > 0.3 ? 'wow' : 'blow',
      };
    }
    if (r.now === 'sneeze') {
      const q = clamp(r.t / r.T);
      stand(0.92);
      this.lift = damp(this.lift, 0, 20, dt);
      hands(0.36, -0.1);
      p.tremble = 3 * q;
      p.squash.to = 1 + 0.12 * q;
      return {
        y: y + 0.12 * q,
        tall: Math.max(tall, 0.94),
        nod: -0.36 * q,
        hn: -0.24 * q,
        f: (q * 3) % 1 < 0.55 ? 'wow' : 'shut',
      };
    }
    // Oh. Where is my bush?
    const q = this.since;
    stand(0.98);
    for (const [i, l] of p.arms.entries())
      if (i < 2)
        if (q < 0.4) goal(i, l.s * (R + 0.42), 0.12 + 0.05 * Math.sin(t * 30), 0.2);
        else goal(i, l.s * 0.12, -0.4, R + 0.12);
    p.gaze.set(q < 0.4 ? 0 : 0.8 * Math.sin(q * 11), q < 0.4 ? 0 : 0.1, 1);
    p.tremble = q < 0.4 ? 0 : 0.5;
    return { hn: q < 0.4 ? 0 : 0.06, ht: q < 0.4 ? 0 : 0.16 * a.side, f: q < 0.4 ? 'wow' : 'oops' };
  }

  // ---- dead

  private swoon(m: Moment, r: Ruse): Stance {
    const { a, p } = this,
      { t, goal, free: F } = m,
      { R, s, eye } = E(m),
      [, ry, foot] = r.body;
    if (r.now === 'drop') {
      goal(F, s * R * 0.22, eye + R * 0.42, R * 1.14, 1.1 * s);
      goal(1 - F, -s * (R + 0.5), 0.35, 0.1);
      p.dangle = 1.4;
      return { spin: true, lean: 0.1 * Math.sin(t * 6), hn: -0.25, f: 'dead' };
    }
    // Stretched out, with the head to the middle of the stage and the toes up.
    const lie = (Math.PI / 2) * a.side,
      out: Stance = { rot: lie, x: (-a.side * (foot - ry)) / 2, yaw: 0, nod: 0, hn: 0, f: 'dead' },
      straight = (up = 0, bent = 0.98): void =>
        p.legs.forEach((l, i) =>
          (p.footing[i] = m.foot[i]!).set(
            l.at.x + l.s * 0.02,
            l.at.y - (l.l1 + l.l2) * (bent - (i ? 0 : up)),
            0.14 + up * 0.5,
          ),
        );
    for (const [i, l] of p.arms.entries()) if (i < 2) goal(i, l.s * 0.08, -0.14 + 0.02 * l.s, R + 0.14);
    p.dangle = 0;
    if (r.now === 'dead') {
      // (One last kick, and it is over.)
      straight(this.since < 0.6 && !r.out ? 0.5 * hump(clamp((this.since - 0.2) / 0.36)) : 0);
      p.gaze.set(0, 0, 1);
    } else if (r.now === 'peep') {
      // Has everybody gone? One eye is enough to see that.
      straight();
      p.wink[a.side > 0 ? 1 : 0] = 1;
      p.gaze.set(0.2, 0.9 * Math.sin(this.since * 9), 0.8);
      out.f = 'smug';
      out.ht = 0.1 * a.side;
    } else if (r.now === 'walk') {
      // Like a caterpillar.
      const w = Math.sin(r.t * 5.5),
        up = Math.max(0, -w);
      straight(0, 0.98 - 0.3 * up);
      out.tall = 1 + 0.13 * Math.max(0, w) - 0.16 * up;
      out.y = 0.17 * up * a.size;
      out.rot = lie - 0.1 * up * a.side;
      out.f = 'smug';
      p.gaze.set(0, 0.9, 0.6);
    } else {
      // Hee hee! That tickles!
      const w = Math.sin(t * 24);
      p.legs.forEach((l, i) =>
        (p.footing[i] = m.foot[i]!).set(l.at.x, l.at.y - (l.l1 + l.l2) * (0.72 + 0.22 * Math.sin(t * 19 + i * 3)), 0.4),
      );
      if (m.dt > 0) p.squash.kick(w * 26 * m.dt);
      out.rot = lie + 0.06 * w;
      out.f = 'laugh';
    }
    return out;
  }

  // ---- and where the things are

  /** The figure is where it is to be (`at`): now what goes with it. */
  place(m: Moment, at: THREE.Vector3, F: number): void {
    const { a, p, prop } = this,
      { dt, t } = m,
      r = a.ruse;
    if (!r && this.was !== 'wait') this.over();
    else if (!r && prop.visible && !this.wears) this.over();
    if (r?.kind === 'screen' && !r.out) {
      const shake = r.now === 'sneeze' ? 0.03 * clamp(r.t / r.T) * Math.sin(t * 60) : 0,
        going = r.now === 'walk' && this.lift > 0.15;
      prop.position.set(at.x + shake, this.lift, a.z + 0.32);
      prop.rotation.z = going ? 0.05 * Math.sin(this.step * TAU) : 0;
      const q = r.now === 'still' ? hump(clamp(this.since / 0.2)) : 0;
      prop.scale.set(lerp(1, this.high, 0.55) * (1 + 0.06 * q), this.high * (1 - 0.08 * q), 1);
    } else if (r?.kind === 'screen' && prop.visible && !this.loose.length) this.fling(0.4 * a.side, 2.2, 3);
    if (r?.kind === 'swoon' && a.phase === 'swoon') {
      prop.visible = r.now !== 'drop' && (r.now !== 'dead' || this.since > 0.25 || r.out);
      if (prop.visible) {
        this.grown = Math.min(1, this.grown + dt * 5);
        prop.position.set(at.x + a.side * 0.3, at.y + 0.06 * a.size, a.z + 0.62);
        prop.rotation.z = 0.1 * Math.sin(t * 2.2) + (r.now === 'walk' ? 0.16 * Math.sin(r.t * 5.5) : 0);
        prop.scale.setScalar(ease.back(this.grown) * 1.15);
      }
    }
    if (r?.now === 'flag' && a.phase === 'hang') {
      // On its pole, in the hand that is free.
      const l = p.arms[F],
        w = Math.sin(t * 9.5),
        pole = this.pole!,
        k = ease.back(clamp(this.since * 5));
      pole.visible = prop.visible = true;
      if (l)
        pole.position
          .copy(l.now)
          .add(p.restOf('body'))
          .add(v.set(0, 0, 0.12));
      pole.rotation.z = -0.3 * w - 0.12 * (l?.s ?? 1);
      pole.scale.setScalar(k);
      if (prop.parent !== pole) pole.add(prop);
      const cloth = r.kind === 'truce';
      prop.position.set(cloth ? 0.02 : 0.3, cloth ? 0.3 : 0.42, 0.01);
      prop.rotation.z = -0.16 * Math.cos(t * 9.5) - (cloth ? 0 : 0.1);
      prop.scale.set(1 + 0.1 * Math.sin(t * 19), 1 + 0.06 * Math.cos(t * 16), 1);
    }
    if (this.wears && (a.ko || a.id < 0)) {
      this.wears = false;
      this.off(prop);
      this.throw_(prop, fx.f(-1, 1), 3, 4, true);
    }
    for (const l of this.loose) this.fall(l, dt, m.s.bits);
    this.loose = this.loose.filter((l) => {
      if (l.lies < 1.25) return true;
      l.o.removeFromParent();
      return false;
    });
  }
  /** Found out, or knocked off: whatever was up is let go of. */
  private over(): void {
    this.was = 'wait';
    if (this.prop.visible && !this.wears && !this.loose.some((l) => l.o === this.prop))
      this.fling(this.a.vx * 0.3, 4, 6);
  }
  /** Out of its place in the figure and onto the stage, where it was. */
  private off(o: THREE.Object3D): void {
    o.updateWorldMatrix(true, false);
    o.matrixWorld.decompose(v, o.quaternion, o.scale);
    o.position.copy(v);
    this.scene.add(o);
  }
  private fling(vx: number, vy: number, spin: number): void {
    const { prop, pole } = this;
    if (!prop.visible) return;
    if (pole) {
      this.off(prop);
      this.off(pole);
      this.throw_(pole, vx * 1.6 + 0.4, vy, spin * 1.4, false);
    }
    this.throw_(prop, vx, vy, spin, !!pole);
  }
  private throw_(o: THREE.Object3D, vx: number, vy: number, spin: number, light: boolean): void {
    if (o.parent !== this.scene) this.off(o);
    this.loose.push({ o, v: new THREE.Vector3(vx, vy, 0), spin, turn: 0, light, lies: 0 });
  }
  private fall(l: Loose, dt: number, bits: Bits): void {
    const { o, v: q } = l;
    if (l.lies > 0) {
      l.lies += dt;
      o.scale.y = damp(o.scale.y, 0.1, 18, dt);
      if (l.lies > 1.05 && l.lies - dt <= 1.05)
        bits.puff(v.copy(o.position).setY(0.15), 5, '#f4ecdc', 0.18, 1.1, { life: 0.45 });
      if (l.lies > 1.1) o.visible = false;
      return;
    }
    q.y = Math.max(q.y - (l.light ? 7 : 17) * dt, l.light ? -1.9 : -14);
    l.turn += l.spin * dt;
    o.position.addScaledVector(q, dt);
    if (l.light) o.position.x += Math.sin(l.turn * 0.9) * 0.9 * dt;
    o.rotation.z += (l.light ? 0.5 : 0.35) * l.spin * dt * (l.light ? Math.cos(l.turn * 0.7) : 1);
    o.scale.y = Math.max(0.08, Math.abs(Math.cos(l.turn * (l.light ? 0.4 : 1)))) * Math.abs(o.scale.x);
    if (o.position.y < 0.06 && q.y < 0) {
      o.position.y = 0.06;
      o.rotation.z = 0;
      l.lies = 1e-3;
      if (!l.light) bits.dust(v.copy(o.position), 0.5, 3, 0.16, 1.6);
    }
  }
  dispose(): void {
    this.prop.removeFromParent();
    this.pole?.removeFromParent();
    for (const l of this.loose) l.o.removeFromParent();
    this.loose = [];
  }
}

// ------------------------------------------------------------ cardboard

const rims = new Map<string, THREE.BufferGeometry>();
/** Only the line round a figure (ink.ts puts it behind the shape itself). */
function rim(p: Puppet): THREE.BufferGeometry {
  const g = p.mesh.geometry,
    n = g.index!.count,
    key = `${p.kind} ${n}`;
  let r = rims.get(key);
  if (!r) {
    const half = (n - ((g.userData.lines as number | undefined) ?? 0)) / 2;
    r = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) r.setAttribute(k, a);
    r.setIndex(g.index);
    r.setDrawRange(half, half);
    r.boundingSphere = g.boundingSphere;
    rims.set(key, r);
  }
  return r;
}
/** Somebody who has never been alive: flat, stiff, with a white edge from the scissors, a grin that never changes, and
 *  nothing at all on the back. It hangs on a string and turns, and then one sees how thin it is. */
export class Paper {
  private t = fx.f(9);
  private turn = 0;
  private readonly edges: THREE.SkinnedMesh[] = [];

  constructor(
    readonly a: Actor,
    readonly p: Puppet,
  ) {
    const { mesh, arms, legs } = p,
      R = p.ex.radius ?? 0.6,
      top = p.ex.top ?? 0.6;
    p.feel('grin');
    p.gaze.set(0, 0, 1);
    p.dangle = 0;
    p.wag = 0;
    for (const [i, l] of arms.entries())
      l.goal.copy(p.toBody(v.set(l.s * (R + (i ? 0.16 : 0.34)), i ? -0.18 : top + 0.12, 0.2)));
    legs.forEach(
      (l, i) => (p.footing[i] = new THREE.Vector3(l.at.x + l.s * 0.05, l.at.y - (l.l1 + l.l2) * 0.98, 0.05)),
    );
    for (let i = 0; i < 40; i++) p.update(1 / 30);
    p.stare();
    p.update(1e-6);
    for (const [wide, deep, col] of [
      [0.105, 0.45, '#fff3da'],
      [0.13, 0.8, '#4a2c3c'],
    ] as const) {
      const l = makeLook('#fff', '#fff', '#fff', wide);
      l.uInk.value.set(col);
      l.uCard = p.look.uCard;
      l.uFar = p.look.uFar;
      l.uSway = p.look.uSway;
      const m = new THREE.SkinnedMesh(rim(p), inkMaterial(l, { pop: -deep }));
      m.bind(mesh.skeleton, mesh.bindMatrix);
      m.boundingSphere = mesh.boundingSphere;
      m.frustumCulled = false;
      mesh.parent!.add(m);
      this.edges.push(m);
    }
  }
  update(dt: number, at: THREE.Vector3, s: Sight, rise: number): void {
    const { a, p } = this,
      g = p.group,
      k = a.size;
    this.t += dt;
    let rot = 0,
      tall = 1,
      x = a.x,
      y = a.y;
    if (a.phase === 'hang') {
      rot = (a.rope?.th ?? 0) + 0.03 * Math.sin(this.t * 2.3);
      this.turn = 1.42 * Math.sin(this.t * 1.15) ** 3;
    } else if (a.phase === 'fall') {
      rot = a.angle;
      this.turn += dt * 8;
    } else {
      // On its feet for a moment, and then flat on its face.
      const q = a.phase === 'down' ? a.t : 9,
        over = q < 0.42 ? 0 : ease.in(clamp((q - 0.42) / 0.24));
      this.turn = damp(this.turn, Math.round(this.turn / TAU) * TAU, 16, dt);
      rot = q < 0.42 ? 0.14 * Math.sin(q * 22) * (1 - q) : 0;
      tall = Math.max(0.13, 1 - over);
      y = a.foot * tall + 0.03;
      if (a.phase === 'exit') {
        const e = clamp((a.t - 0.28) / 0.5);
        x += a.side * e * e * 7;
      } else if (q >= 0.66 && q - dt < 0.66) s.bits.dust(v.set(x, 0, a.z + 0.2), a.rx, 5, 0.2, 2.8);
    }
    const c = Math.cos(this.turn);
    at.set(x, y, a.z);
    p.back = c < 0;
    p.show(!p.back);
    p.look.uFlash.value = p.back ? 1 : 0.1;
    p.look.uLine.value = p.back ? 0 : LINE;
    g.position.set(x + Math.sin(rot) * rise, y - Math.cos(rot) * rise, a.z);
    g.scale.set(k * Math.max(Math.abs(c), 0.04), k * tall, k);
    g.rotation.z = rot;
    p.update(1e-6);
  }
  dispose(): void {
    for (const m of this.edges) {
      m.removeFromParent();
      drop(m.material as THREE.Material);
    }
  }
}
