import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cut, hard, paintMaterial, saw, soft } from '../gfx/boards';
import { looksWith } from '../gfx/made';
import { disc, marks, star, stroke } from '../gfx/shapes';
import { Eyes } from '../gfx/eyes';
import { isDish, RECIPES } from '../sim/recipes';
import type { DishId, Offer, Twist } from '../sim/types';
import { DISH, dishMesh, foodMesh, propMesh } from './food';

/** The thing on each sign, and the sign's colour. */
export const PERK_COLOUR: Record<Offer, string> = {
  cherry: '#e2324a',
  pie: '#d5822c',
  ice: '#ec6aa8',
  melon: '#3fa552',
  chili: '#ee5a22',
  bounce: '#4fb52c',
  quick: '#2f86d4',
  calm: '#6a5cd4',
  bun: '#c8742e',
  fans: '#e5a51e',
  nose: '#1fa49c',
  twice: '#c23e88',
  gilt: '#d9971c',
  clap: '#c8742e',
  purse: '#2f8f7a',
  puffs: '#d08a2a',
  scoops: '#e0559a',
  salad: '#3fa552',
  salsa: '#dd3f22',
  icecake: '#2f9fc4',
  roll: '#c9395c',
  pizza: '#d9602a',
  sorbet: '#d8527a',
  alaska: '#8a5cd0',
  grill: '#b23a2a',
};
/** Each drawing is cut out once, and shared by all the signs it ever hangs on. */
const cut = new Map<string, THREE.BufferGeometry>();
const flat = (name: string, cuts: () => Cut[]): THREE.Mesh => {
  let geo = cut.get(name);
  if (!geo) cut.set(name, (geo = mergeGeometries(cuts().map(saw))));
  return new THREE.Mesh(geo, paintMaterial());
};
/** A drop of slime with a face, a shell with its lamp, the moon asleep. */
const blob = (x: number, y: number, r: number, a: string, b: string, z: number): Cut[] => [
  { shape: disc(r, x, y, 30), top: a, low: b, z },
  marks(
    [stroke(x - r * 0.36, y + r * 0.44, r * 0.8, r * 0.2, 0.62, 0.2), disc(r * 0.07, x - r * 0.7, y + r * 0.02, 10)],
    '#ffffff',
    z + 0.01,
  ),
  marks(
    [
      disc(r * 0.13, x - r * 0.24, y - r * 0.02, 12),
      disc(r * 0.13, x + r * 0.34, y - r * 0.02, 12),
      stroke(x + r * 0.05, y - r * 0.3, r * 0.5, r * 0.1, 0, -0.35),
    ],
    '#2b0f2c',
    z + 0.012,
  ),
];
const bowl = (): Cut[] => {
  const rim = 0.56,
    side: [number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI + (i / 18) * Math.PI;
    side.push([Math.cos(a) * rim * 0.96, Math.sin(a) * 0.42 * (Math.abs(Math.sin(a)) > 0.92 ? 0.94 : 1)]);
  }
  return [
    { shape: soft(side, 2), top: '#59c3e8', low: '#1f6fb0' },
    marks([stroke(-0.3, -0.17, 0.2, 0.055, 1.15, 0.22)], '#d8f4ff', 0.012),
    {
      shape: soft(
        [
          [-rim, -0.03],
          [-rim, 0.055],
          [rim, 0.055],
          [rim, -0.03],
        ],
        5,
      ),
      top: '#8fe0f8',
      low: '#3f9fd4',
      z: 0.02,
    },
  ];
};
const lamp = (): Cut[] => {
  const n = 5,
    fan: [number, number][] = [
      [-0.16, -0.36],
      [0.16, -0.36],
    ];
  for (let i = 0; i <= n * 4; i++) {
    const a = -0.1 + (i / (n * 4)) * (Math.PI + 0.2),
      r = 0.52 + 0.045 * Math.abs(Math.sin((i / 4) * Math.PI));
    fan.push([Math.cos(a) * r, -0.14 + Math.sin(a) * r]);
  }
  return [
    { shape: soft(fan, 3), top: '#ffe07a', low: '#e8902a' },
    marks(
      [-2, -1, 0, 1, 2].map((k) => {
        const a = Math.PI / 2 + k * 0.52;
        return stroke(Math.cos(a) * 0.28, -0.14 + Math.sin(a) * 0.28, 0.46, 0.035, a, 0);
      }),
      '#b8601e',
      0.01,
    ),
    {
      shape: disc(0.19, 0, -0.12, 24),
      top: '#fff8d0',
      low: '#ffd45a',
      z: 0.02,
      glow: true,
      line: 0.026,
      ink: '#7a3a12',
    },
    marks([stroke(-0.05, -0.05, 0.12, 0.045, 0.6)], '#ffffff', 0.03),
  ];
};
const moon = (): Cut[] => [
  { shape: disc(0.46, 0, 0, 40), top: '#ffe9a0', low: '#ffb84a' },
  marks([disc(0.07, 0.25, 0.22, 14), disc(0.05, -0.3, -0.18, 12), disc(0.04, 0.08, 0.34, 10)], '#f3b24e', 0.01),
  marks(
    [
      stroke(-0.17, 0.05, 0.19, 0.042, 0, -0.35),
      stroke(0.15, 0.05, 0.19, 0.042, 0, -0.35),
      stroke(0, -0.15, 0.13, 0.045, 0, -0.35),
    ],
    '#3a1238',
    0.02,
  ),
  marks([disc(0.055, -0.28, -0.07, 12), disc(0.055, 0.27, -0.07, 12)], '#ff8f7a', 0.015),
  ...(
    [
      [0.42, 0.4, 0.17],
      [0.6, 0.6, 0.12],
    ] as const
  ).map(([x, y, s]): Cut => ({
    shape: new THREE.Shape(
      (
        [
          [-1, 1],
          [1, 1],
          [1, 0.55],
          [-0.2, -0.55],
          [1, -0.55],
          [1, -1],
          [-1, -1],
          [-1, -0.55],
          [0.2, 0.55],
          [-1, 0.55],
        ] as const
      ).map(([a, b]) => new THREE.Vector2(x + a * s * 0.55, y + b * s * 0.6)),
    ),
    top: '#ffffff',
    z: 0.03,
    line: 0.02,
    lit: 0,
  })),
];
/** A lamp that has gone out, a cloud with lightning in it, or both. */
export function twistIcon(l: readonly Twist[]): THREE.Object3D {
  const g = new THREE.Group(),
    bulb: Cut[] = [
      {
        shape: soft(
          [
            [-0.13, -0.17],
            [0.13, -0.17],
            [0.15, -0.03],
            [0.34, 0.17],
            [0.3, 0.42],
            [0, 0.55],
            [-0.3, 0.42],
            [-0.34, 0.17],
            [-0.15, -0.03],
          ],
          5,
        ),
        top: '#6f6d9c',
        low: '#3f3a68',
      },
      {
        shape: soft(
          [
            [-0.14, -0.4],
            [0.14, -0.4],
            [0.15, -0.16],
            [-0.15, -0.16],
          ],
          3,
        ),
        top: '#d9c9e8',
        low: '#9a86b4',
        z: 0.02,
        line: 0.024,
      },
      marks([stroke(0, -0.24, 0.27, 0.028, 0.1, 0), stroke(0, -0.32, 0.27, 0.028, 0.1, 0)], '#5a4a78', 0.03),
      marks(
        [
          stroke(-0.07, 0.07, 0.24, 0.026, 1.25, 0),
          stroke(0.07, 0.07, 0.24, 0.026, -1.25, 0),
          stroke(-0.16, 0.38, 0.14, 0.05, 0.7, 0.2),
        ],
        '#a9a6cf',
        0.03,
      ),
    ];
  const cloud: Cut[] = [
    {
      shape: hard([
        [0.05, 0.05],
        [0.26, 0.05],
        [0.13, -0.16],
        [0.27, -0.16],
        [-0.06, -0.56],
        [0.03, -0.27],
        [-0.14, -0.27],
      ]),
      top: '#ffe14a',
      low: '#ff9a24',
      line: 0.03,
    },
    {
      shape: soft(
        [
          [-0.5, 0.06],
          [-0.44, -0.07],
          [0.44, -0.07],
          [0.54, 0.08],
          [0.42, 0.24],
          [0.26, 0.26],
          [0.14, 0.44],
          [-0.1, 0.46],
          [-0.24, 0.3],
          [-0.42, 0.24],
        ],
        6,
      ),
      top: '#b9c6ea',
      low: '#6476b8',
      z: 0.03,
    },
    marks([stroke(-0.06, 0.34, 0.18, 0.05, 0.25, -0.2), stroke(-0.32, 0.15, 0.12, 0.04, 0.4, -0.2)], '#eaf0ff', 0.045),
  ];
  const dark = l.includes('dark'),
    storm = l.includes('storm'),
    light = l.includes('moon'),
    both = dark && (storm || light);
  if (dark) {
    const m = flat('bulb', () => bulb);
    m.scale.setScalar(both ? 0.72 : 0.92);
    m.position.set(both ? -0.24 : 0, both ? -0.1 : -0.06, 0.05);
    m.rotation.z = 0.14;
    g.add(m);
  }
  if (storm) {
    const m = flat('cloud', () => cloud);
    m.scale.setScalar(both ? 0.72 : 0.96);
    m.position.set(both ? 0.2 : 0, both ? 0.12 : 0.05, 0);
    g.add(m);
  }
  if (light) {
    const m = flat('calm', moon);
    m.scale.setScalar(both ? 0.62 : 0.95);
    m.position.set(both ? 0.24 : -0.05, both ? 0.14 : -0.05, 0);
    g.add(m);
  }
  const o = new THREE.Group();
  o.add(g);
  return o;
}
/** How large each dish is on its sign, and how it is held up: tipped, turned, leaning. */
const SHOWN: Record<DishId, [number, number, number, number]> = {
  puffs: [1.0, 0.42, 0.3, 0],
  scoops: [1.0, 0.2, 0, 0],
  salad: [0.98, 0.12, 0.2, 0],
  salsa: [0.98, 0, 0.2, 0],
  icecake: [1.5, 0.6, 0.2, 0],
  roll: [1.15, 0.05, 0.4, 0.1],
  pizza: [1.42, 1.02, 0.2, 0.1],
  sorbet: [1.02, 0.45, 0.2, -0.08],
  alaska: [1.0, 0.1, 0, 0.12],
  grill: [1.04, 0.05, 0.4, 0.12],
};
/** Two kinds of food in a bowl, and a spoon: what will it be? */
export function mixIcon(k: DishId): THREE.Object3D {
  const g = new THREE.Group();
  RECIPES[k].forEach((s, i) => {
    const o = perkIcon(s);
    o.scale.multiplyScalar(0.62);
    o.position.set(i ? 0.24 : -0.22, i ? 0.2 : 0.18, -0.05);
    o.rotation.z = i ? -0.18 : 0.2;
    g.add(o);
  });
  const b = flat('mix', bowl);
  b.position.set(0, -0.14, 0.34);
  g.add(b);
  return g;
}
export function perkIcon(k: Offer): THREE.Object3D {
  const g = new THREE.Group(),
    put = (o: THREE.Object3D, s: number, x = 0, y = 0, z = 0): THREE.Object3D => {
      o.scale.setScalar(s);
      o.position.set(x, y, z);
      g.add(o);
      return o;
    };
  // Tipped towards us, turned, and leaning: how each thing is seen best.
  const pose = (o: THREE.Object3D, x: number, y: number, z: number): void => {
    o.rotation.set(x, y, z, 'ZXY');
  };
  if (isDish(k)) {
    const p = DISH[k].prop,
      [s, x, y, z] = SHOWN[k];
    // Those that come three at a time are shown so, as the small tomatoes are.
    if (RECIPES[k][0] === 'cherry')
      [0, 1, 2].forEach((i) =>
        pose(
          put(dishMesh(k, i, false), s, [0, -0.235, 0.235][i], [0.2, -0.15, -0.16][i], i * 0.13 - 0.12),
          x,
          y,
          z + (i - 1) * 0.22,
        ),
      );
    else pose(put(propMesh(p, false), s, 0, k === 'alaska' ? -0.05 : 0), x, y, z);
    return g;
  }
  switch (k) {
    case 'cherry':
      pose(put(propMesh('tomat', false), 0.92, 0, 0.21, -0.12), 0.35, 0.3, 0);
      pose(put(propMesh('tomat', false), 0.92, -0.23, -0.14, 0.02), 0.35, 0.8, 0.2);
      pose(put(propMesh('tomat', false), 0.92, 0.23, -0.16, 0.14), 0.35, -0.5, -0.2);
      break;
    case 'pie':
      pose(put(propMesh('pai', false), 1.45, 0, -0.04), 0.95, 0.3, 0.12);
      break;
    case 'ice':
      pose(put(propMesh('iskrem', false), 1.3, 0, 0.02), 0.12, 0, 0.18);
      break;
    case 'melon':
      pose(put(propMesh('melon', false), 0.95), 0.2, 0.5, 0.3);
      break;
    case 'chili':
      pose(put(propMesh('chili', false), 1.25, 0, -0.03), 0, 0, -0.5);
      break;
    case 'bun':
      pose(put(propMesh('bolle', false), 1.2, 0, -0.03), 0.5, 0.2, 0.1);
      break;
    case 'quick': {
      put(
        flat(k, () => [
          {
            shape: soft(
              [
                [-0.075, -0.52],
                [0.075, -0.52],
                [0.085, -0.12],
                [0.36, 0.2],
                [0.4, 0.46],
                [0.27, 0.47],
                [0.22, 0.25],
                [0, 0.06],
                [-0.22, 0.25],
                [-0.27, 0.47],
                [-0.4, 0.46],
                [-0.36, 0.2],
                [-0.085, -0.12],
              ],
              4,
            ),
            top: '#d98a4a',
            low: '#8a4526',
          },
          {
            shape: soft(
              [
                [-0.36, 0.38],
                [0, -0.02],
                [0.36, 0.38],
                [0.33, 0.28],
                [0, -0.14],
                [-0.33, 0.28],
              ],
              4,
            ),
            top: '#ff5a6a',
            low: '#c8243f',
            z: 0.02,
            line: 0.02,
          },
          marks([stroke(0, -0.3, 0.17, 0.035, 0, 0), stroke(0, -0.38, 0.17, 0.035, 0, 0)], '#ffe3b0', 0.02),
        ]),
        1.05,
      );
      pose(put(propMesh('tomat', false), 0.7, 0.02, 0.02, 0.15), 0.42, 0.4, 0);
      break;
    }
    case 'fans':
      put(flat(k, lamp), 1.05, 0, 0.02);
      break;
    case 'gilt':
      pose(put(foodMesh('gull'), 1.05, -0.17, 0.1, -0.05), 0.35, 0.5, 0.1);
      pose(put(foodMesh('gull'), 1.05, 0.19, -0.13, 0.12), 0.35, -0.4, -0.15);
      break;
    case 'clap':
      // (Half of the lamps are lit already.)
      put(flat('fans', lamp), 0.72, -0.24, 0.1);
      put(flat('fans', lamp), 0.72, 0.24, -0.1, 0.1);
      break;
    case 'purse':
      put(
        flat(k, () => {
          const coin = (x: number, y: number, r: number, z: number): Cut[] => [
            { shape: disc(r, x, y, 30), top: '#ffe07a', low: '#e8902a', z },
            marks([disc(r * 0.76, x, y, 28)], '#d9801e', z + 0.008),
            { shape: star(r * 0.52, x, y), top: '#fff3b0', low: '#ffc53a', z: z + 0.014, line: 0.012 },
            marks([stroke(x - r * 0.4, y + r * 0.62, r * 0.5, r * 0.13, 0.6)], '#fff8d8', z + 0.02),
          ];
          return [...coin(0.24, 0.2, 0.24, 0), ...coin(-0.25, 0.14, 0.24, 0.04), ...coin(0.03, -0.16, 0.31, 0.08)];
        }),
        1,
      );
      break;
    case 'bounce':
      put(
        flat(k, () => [
          ...blob(0.25, 0.2, 0.2, '#ff9ab0', '#e0486a', 0),
          ...blob(-0.13, -0.1, 0.33, '#a4f06a', '#3fae34', 0.03),
        ]),
        1,
      );
      break;
    case 'calm':
      put(flat(k, moon), 1.02, -0.05, -0.05);
      break;
    case 'nose':
    case 'twice': {
      const two = k === 'twice';
      for (const s of two ? [1, -1] : [0]) {
        const t = put(
          propMesh('tomat', false),
          two ? 1.15 : 1.55,
          0.21 * s,
          two ? 0.09 * s - 0.03 : -0.05,
          two ? -0.08 * s : 0,
        );
        pose(t, 0.35, two ? 0.6 * s : 0, 0);
      }
      if (!two) {
        const face = new Eyes(
          looksWith(null, 0.022),
          [1, -1].map((e) => [0.125 * e, 0.05, 0.4, 0.125] as const),
          { iris: '#2f9be0', line: 0.022, size: 1.3, fine: 22 },
        );
        face.pupil.value = 0.6;
        for (const e of face.eyes) {
          e.gaze.set(0.25, 0.2, 1).normalize();
          e.lid.set(0.9, -1.2, 0);
        }
        g.add(face.mesh);
      } else
        put(
          flat(k, () => [{ shape: star(0.15, 0.3, -0.27), top: '#ffe04a', low: '#ffa52a', line: 0.022 }]),
          1,
          0,
          0,
          0.2,
        );
      break;
    }
  }
  return g;
}
