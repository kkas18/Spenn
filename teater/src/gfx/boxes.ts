import * as THREE from 'three';
import { Cut, Flat, glowDisc, hard, P2, soft } from './boards';
import { Made } from './made';
import { disc, marks, rect, stroke } from './shapes';
import { inkMaterial, Look } from './skin';

/** The boxes along the walls, with the best seats and the smallest lamps.
 *  Only a wide screen sees them; a phone held upright never draws them. */
const W = 1.18,
  H = 2.55,
  SPRING = 1.55; // half the opening, its height, where the arch begins
/** Where they are: x (both sides), y of the floor. */
export const BOXES: readonly [number, number][] = [
  [7.35, 1.32],
  [7.35, 5.62],
  [10.95, 1.32],
  [10.95, 5.62],
  [14.55, 1.32],
  [14.55, 5.62],
];
export const WALL = 2.1;
const GOLD = '#ffbe3e',
  LOW = '#d97f22';

function arch(grow: number): P2[] {
  const w = W + grow,
    r = H - SPRING + grow,
    l: P2[] = [
      [-w, -grow],
      [w, -grow],
    ];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    l.push([Math.cos(a) * w, SPRING + Math.sin(a) * r]);
  }
  return l;
}
const at = (c: Cut[], x: number, y: number): Cut[] => c.map((q) => ({ ...q, x: (q.x ?? 0) + x, y: (q.y ?? 0) + y }));

/** One box, what is behind the guests: the dark, the warm light, the curtains and the frame. */
function behind(): Cut[] {
  const ring = hard(arch(0.15));
  ring.holes.push(new THREE.Path(arch(0.0).map(([x, y]) => new THREE.Vector2(x, y))));
  const drape = (s: number): Cut[] => [
    {
      shape: soft(
        [
          [s * 1.16, 2.0],
          [s * 0.86, 2.42],
          [s * 0.2, 2.5],
          [s * 0.42, 1.95],
          [s * 0.74, 1.35],
          [s * 0.94, 0.98],
          [s * 0.72, 0.3],
          [s * 0.68, 0.02],
          [s * 1.18, 0.02],
          [s * 1.18, 1.0],
        ],
        4,
      ),
      top: '#d3213f',
      low: '#8f1238',
      z: 0.02,
    },
    marks(
      [
        stroke(s * 0.72, 1.95, 0.95, 0.05, s * 1.0, 0.05),
        stroke(s * 0.92, 1.75, 0.9, 0.05, s * 1.15, 0.05),
        stroke(s * 0.98, 0.5, 0.75, 0.05, 1.5, 0.05),
      ],
      '#7a0f32',
      0.03,
    ),
    { shape: rect(0.34, 0.09, s * 1.02, 0.93), top: GOLD, z: 0.035, line: 0.014 },
  ];
  return [
    { shape: hard(arch(0.02)), top: '#4a1530', low: '#8a3428', z: 0, lit: 0, line: 0 },
    marks(
      [
        soft(
          [
            [-0.8, 0.0],
            [0.8, 0.0],
            [0.62, 1.3],
            [0, 1.72],
            [-0.62, 1.3],
          ],
          6,
        ),
      ],
      '#c25a34',
      0.005,
    ),
    ...drape(1),
    ...drape(-1),
    { shape: ring, top: GOLD, low: LOW, z: 0.05 },
    { shape: disc(0.16, 0, H + 0.22, 18), top: '#ff6470', low: '#b01c48', z: 0.07 },
  ];
}
/** And in front of them: the balcony. */
function before(): Cut[] {
  const w = W + 0.24,
    folds: THREE.Shape[] = [];
  for (let i = -4; i <= 4; i++) folds.push(stroke(i * 0.3, 0.42, 0.62, 0.035, 1.5708 + i * 0.03, 0.03));
  return [
    {
      shape: soft(
        [
          [-w, 0.8],
          [0, 0.78],
          [w, 0.8],
          [w * 0.97, 0.22],
          [w * 0.6, -0.04],
          [0, -0.12],
          [-w * 0.6, -0.04],
          [-w * 0.97, 0.22],
        ],
        5,
      ),
      top: '#d3213f',
      low: '#8f1238',
      z: 0.02,
    },
    marks(folds, '#7a0f32', 0.03),
    {
      shape: hard([
        [-w - 0.06, 0.92],
        [w + 0.06, 0.92],
        [w + 0.06, 0.76],
        [-w - 0.06, 0.76],
      ]),
      top: GOLD,
      low: LOW,
      z: 0.05,
    },
    {
      shape: soft(
        [
          [-w * 0.98, 0.16],
          [0, -0.02],
          [w * 0.98, 0.16],
          [w * 0.9, 0.04],
          [0, -0.16],
          [-w * 0.9, 0.04],
        ],
        5,
      ),
      top: GOLD,
      low: LOW,
      z: 0.05,
    },
    { shape: disc(0.19, 0, 0.4, 22), top: GOLD, low: LOW, z: 0.05 },
    { shape: disc(0.09, 0, 0.4, 16), top: '#ff6470', z: 0.06, line: 0.016 },
  ];
}

export class Boxes {
  readonly group = new THREE.Group();
  constructor() {
    const back: Cut[] = [],
      front: Cut[] = [],
      lamp: Cut[] = [],
      spots: [number, number][] = [],
      paper: THREE.Shape[] = [];
    for (const side of [1, -1]) {
      for (const [x, y] of BOXES) {
        back.push(...at(behind(), x * side, y));
        front.push(...at(before(), x * side, y));
      }
      for (const x of [5.78, 9.15, 12.75]) for (const y of [3.1, 7.4]) spots.push([x * side, y]);
      // Paper on the walls, a flower here and there.
      for (let i = 0; i < 15; i++)
        for (let j = 0; j < 14; j++) {
          const x = side * (5.35 + i * 0.86 + (j % 2) * 0.43),
            y = -0.6 + j * 0.78;
          if (BOXES.some(([a, b]) => Math.abs(Math.abs(x) - a) < 1.62 && y > b - 0.45 && y < b + 3.0)) continue;
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.785;
            paper.push(stroke(x + Math.cos(a) * 0.11, y + Math.sin(a) * 0.11, 0.17, 0.075, a, 0));
          }
        }
    }
    for (const [x, y] of spots)
      lamp.push(
        {
          shape: soft(
            [
              [x - 0.17, y],
              [x - 0.17, y - 0.1],
              [x, y - 0.26],
              [x + 0.17, y - 0.1],
              [x + 0.17, y],
              [x, y - 0.12],
            ],
            4,
          ),
          top: GOLD,
          low: LOW,
          z: 0.02,
        },
        {
          shape: [disc(0.105, x - 0.17, y + 0.1, 18), disc(0.105, x + 0.17, y + 0.1, 18)],
          top: '#fff2c0',
          low: '#ffd06a',
          z: 0.03,
          glow: true,
          line: 0.022,
        },
      );
    const V = (z: number) => new THREE.Vector3(0, 0, WALL + z),
      f = [
        new Flat(
          [
            { shape: rect(13, 16, 11.6, -4), top: '#5a1636', low: '#3a0d2a', line: 0, lit: 0 },
            { shape: rect(13, 16, -11.6, -4), top: '#5a1636', low: '#3a0d2a', line: 0, lit: 0 },
            marks(paper, '#701f42', 0.006),
            ...back.map((c) => ({ ...c, z: (c.z ?? 0) + 0.01 })),
            ...lamp,
          ],
          V(0),
          false,
          false,
        ),
        new Flat(front, V(0.42), false, false),
      ];
    for (const q of f) this.group.add(q.group);
    const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 2.8), glowDisc('#ff9a4a', 0.16), spots.length),
      M = new THREE.Matrix4();
    spots.forEach(([x, y], i) => glow.setMatrixAt(i, M.makeTranslation(x, y + 0.1, WALL + 0.06)));
    glow.frustumCulled = false;
    this.group.add(glow);
  }
}

const drawn = new Map<boolean, THREE.BufferGeometry>();
/** The face of somebody in a box (the ones in the stalls are only seen from
 *  behind): round eyes and a nose, or a pair of opera glasses. Looks along -z. */
export function face(glasses: boolean, look: Look): THREE.Mesh {
  let geo = drawn.get(glasses);
  if (!geo) {
    const l = new Made(),
      add = (g: THREE.BufferGeometry, c: string): void => {
        l.add(g, c);
      };
    add(new THREE.SphereGeometry(0.062, 14, 10).scale(1.25, 0.9, 0.9).translate(0, -0.075, -0.43), '#2a1018');
    for (const s of [1, -1]) {
      if (glasses) {
        add(
          new THREE.CylinderGeometry(0.088, 0.125, 0.26, 20).rotateX(Math.PI / 2).translate(0.135 * s, 0.09, -0.54),
          '#3a2a48',
        );
        add(new THREE.TorusGeometry(0.125, 0.02, 8, 22).translate(0.135 * s, 0.09, -0.67), '#f0b040');
        add(new THREE.CircleGeometry(0.112, 20).rotateY(Math.PI).translate(0.135 * s, 0.09, -0.672), '#9fd8ff');
      } else {
        add(new THREE.SphereGeometry(0.118, 18, 14).translate(0.14 * s, 0.09, -0.34), '#fffaf0');
        add(new THREE.SphereGeometry(0.064, 14, 12).translate(0.128 * s, 0.085, -0.415), '#1a0c14');
        add(new THREE.SphereGeometry(0.02, 8, 8).translate(0.105 * s, 0.118, -0.468), '#ffffff');
      }
    }
    if (glasses) {
      add(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8).rotateZ(Math.PI / 2).translate(0, 0.09, -0.54), '#f0b040');
      add(new THREE.CylinderGeometry(0.02, 0.026, 0.62, 8).rotateZ(-0.35).translate(0.34, -0.2, -0.54), '#f0b040');
    }
    drawn.set(glasses, (geo = l.geo()));
  }
  return new THREE.Mesh(geo, inkMaterial({ ...look, uLine: { value: 0.018 } }, { paint: 'points', pop: 0.4 }));
}
