/** The small pictures on the pages: what each medal, mission and upgrade shows,
 *  a sample of each curtain, and a portrait of everybody in the ensemble and of every dish, drawn
 *  with the game's own figures and its own cloth. art/pictures.mjs saves them in
 *  public/img. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAST, Member, TROUPE } from '../src/actors/cast';
import { Creature, CREATURES, loadModels, model, PROPS, setDetail } from '../src/actors/models';
import { FaceName, Puppet } from '../src/actors/puppet';
import { Cut, hard, P2, paintMaterial, saw, soft } from '../src/gfx/boards';
import { VIEW } from '../src/gfx/camera';
import { Curtain, LOOKS } from '../src/gfx/curtain';
import { Lamp } from '../src/gfx/backdrop';
import { lamps } from '../src/gfx/light';
import { disc, marks, star, stroke } from '../src/gfx/shapes';
import { initShared, makeLook, shared, skinMaterial } from '../src/gfx/skin';
import { LEADS } from '../src/sim/day';
import { PERK_IDS } from '../src/sim/perks';
import { DISH_IDS } from '../src/sim/recipes';
import { ACROSS, ROW, SHEET, SHELF } from '../src/ui/dom';
import { propMesh, rocketMesh } from '../src/view/food';
import { perkIcon, PERK_COLOUR } from '../src/view/icons';
import { Plate } from '../src/view/props';
import { Sling } from '../src/view/sling';
import { WEARS } from '../src/view/slings';
import { World } from '../src/sim/world';
import { Paper, props } from '../src/view/tricks';

const S = 480,
  V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const flat = (...cuts: Cut[]): THREE.Mesh => new THREE.Mesh(mergeGeometries(cuts.map(saw)), paintMaterial());
/** Puts something in the picture: how large, where, and how it is turned. */
const put = (
  g: THREE.Object3D,
  o: THREE.Object3D,
  s: number,
  x = 0,
  y = 0,
  z = 0,
  r: [number, number, number] = [0, 0, 0],
): THREE.Object3D => {
  o.scale.setScalar(s);
  o.position.set(x, y, z);
  o.rotation.set(...r, 'ZXY');
  g.add(o);
  return o;
};
const tomato = (g: THREE.Object3D, s: number, x: number, y: number, z = 0, lean = 0): void => {
  put(g, propMesh('tomat', false), s, x, y, z, [0.4, 0.4 + lean * 2, lean]);
};
const gold = (r: number, x: number, y: number, z = 0.5, turn = 0): Cut => ({
  shape: star(r, x, y, turn),
  top: '#ffe45a',
  low: '#ffa02a',
  z,
  line: 0.045,
  lit: r * 0.16,
});

interface Pose {
  x?: number;
  y?: number;
  z?: number;
  s?: number;
  turn?: number;
  suit?: number;
  look?: [number, number];
  arms?: (s: number, full: number, at: THREE.Vector3) => [number, number, number];
  splat?: [number, number, number, number];
  juice?: string;
  more?: [number, number, number, number][];
  dangle?: number;
  frost?: number;
}
function somebody(g: THREE.Object3D, kind: Creature, face: FaceName, o: Pose = {}): Puppet {
  const role = CAST[kind],
    p = new Puppet(kind, role.suits[o.suit ?? 0] ?? role.suits[0]!, role.size * (o.s ?? 1));
  p.feel(face);
  p.group.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  p.group.rotation.z = o.turn ?? 0;
  p.dangle = o.dangle ?? 0;
  p.look.uLine.value *= 1.25;
  g.add(p.group);
  g.updateMatrixWorld(true);
  for (const q of [...(o.splat ? [o.splat] : []), ...(o.more ?? [])])
    p.splat(V(q[0], q[1], q[2]), q[3], o.juice ?? '#ff4a2a');
  p.look.uFrost.value = o.frost ?? 0;
  p.gaze.set(...(o.look ?? [0, 0]), 1);
  p.time = 3;
  if (p.ex.tentacles) p.hold = null;
  for (let t = 0; t < 0.75; t += 1 / 60) {
    p.arms.forEach((a) => {
      const f = a.l1 + a.l2;
      a.goal.set(
        ...(o.arms?.(a.s, f, a.at) ?? ([a.at.x + a.s * f * 0.4, a.at.y - f * 0.72, 0.15] as [number, number, number])),
      );
    });
    p.update(1 / 60);
  }
  return p;
}
const up = (s: number, f: number, a: THREE.Vector3): [number, number, number] => [
  a.x + s * f * 0.62,
  a.y + f * 0.7,
  0.1,
];

// ------------------------------------------------------------ pieces cut out of card

const drape = (s: number, w: number): Cut[] => [
  {
    shape: soft(
      [
        [s * 1.02, 0.86],
        [s * 0.05, 0.86],
        [s * (0.1 + w * 0.2), 0.5],
        [s * (0.36 + w * 0.2), 0.05],
        [s * (0.62 + w * 0.1), -0.26],
        [s * 0.56, -0.46],
        [s * 0.6, -0.86],
        [s * 1.02, -0.86],
        [s * 1.04, 0],
      ],
      5,
    ),
    top: '#ea2f4c',
    low: '#a01640',
    z: 0.3,
    line: 0.05,
  },
  marks(
    [
      stroke(s * 0.42, 0.44, 0.78, 0.055, s * 0.98, 0.1),
      stroke(s * 0.7, 0.4, 0.8, 0.055, s * 1.22, 0.06),
      stroke(s * 0.8, -0.62, 0.42, 0.05, 1.5, 0.05),
      stroke(s * 0.68, -0.64, 0.36, 0.04, 1.55, 0.05),
    ],
    '#7d0f36',
    0.32,
  ),
  {
    shape: soft(
      [
        [s * 0.56, -0.24],
        [s * 1.04, -0.1],
        [s * 1.04, -0.32],
        [s * 0.54, -0.4],
      ],
      4,
    ),
    top: '#ffd45a',
    low: '#e8902a',
    z: 0.36,
    line: 0.035,
  },
];
const pelmet = (): Cut[] =>
  [-0.68, 0, 0.68].flatMap((x, i): Cut[] => [
    {
      shape: soft(
        [
          [x - 0.38, 0.98],
          [x + 0.38, 0.98],
          [x + 0.36, 0.7],
          [x, 0.5],
          [x - 0.36, 0.7],
        ],
        5,
      ),
      top: '#ff5a6e',
      low: '#bd1c44',
      z: 0.42 + (i === 1 ? 0.02 : 0),
      line: 0.045,
    },
    {
      shape: soft(
        [
          [x - 0.37, 0.72],
          [x, 0.53],
          [x + 0.37, 0.72],
          [x + 0.35, 0.6],
          [x, 0.41],
          [x - 0.35, 0.6],
        ],
        5,
      ),
      top: '#ffdf74',
      low: '#f0a030',
      z: 0.44 + (i === 1 ? 0.02 : 0),
      line: 0.03,
      lit: 0,
    },
  ]);
const hat = (): Cut[] => {
  const puff = [
      [-0.44, 0.34, 0.33],
      [0.44, 0.34, 0.33],
      [-0.16, 0.56, 0.36],
      [0.22, 0.54, 0.35],
      [0, 0.3, 0.42],
    ] as const,
    c: Cut[] = [
      { shape: puff.map(([x, y, r]) => disc(r, x, y, 36)), top: '#ffffff', low: '#dcd6ef', z: 0, line: 0.055, lit: 0 },
    ];
  for (const [x, y, r] of puff)
    c.push({ shape: disc(r, x, y, 36), top: '#ffffff', low: '#e6e0f4', z: 0.05, line: 0, lit: 0 });
  c.push(
    marks(
      [
        stroke(-0.2, 0.1, 0.34, 0.035, 1.45, 0.1),
        stroke(0.06, 0.14, 0.42, 0.035, 1.58, 0),
        stroke(0.3, 0.1, 0.32, 0.035, 1.72, -0.1),
      ],
      '#b9b0d8',
      0.07,
    ),
    {
      shape: soft(
        [
          [-0.52, 0.04],
          [0.52, 0.04],
          [0.5, -0.42],
          [0, -0.5],
          [-0.5, -0.42],
        ],
        5,
      ),
      top: '#fff8ea',
      low: '#d8cde8',
      z: 0.09,
      line: 0.05,
    },
  );
  return c;
};
const bow = (y: number, k = 1): Cut[] => [
  {
    shape: [
      soft(
        [
          [0.02, y],
          [0.4 * k, y + 0.2 * k],
          [0.46 * k, y],
          [0.4 * k, y - 0.2 * k],
        ],
        5,
      ),
      soft(
        [
          [-0.02, y],
          [-0.4 * k, y + 0.2 * k],
          [-0.46 * k, y],
          [-0.4 * k, y - 0.2 * k],
        ],
        5,
      ),
    ],
    top: '#ff5068',
    low: '#b01840',
    z: 0.1,
    line: 0.045,
  },
  {
    shape: soft(
      [
        [-0.1, y + 0.11],
        [0.1, y + 0.11],
        [0.11, y - 0.11],
        [-0.11, y - 0.11],
      ],
      5,
    ),
    top: '#ff7a88',
    low: '#c8244c',
    z: 0.14,
    line: 0.035,
  },
];
/** Two barrels, a wheel to turn and a handle: for those in the back row. */
const glasses = (): Cut[] => {
  const c: Cut[] = [
    {
      shape: soft(
        [
          [0.62, -0.02],
          [0.78, -0.05],
          [0.98, -0.8],
          [0.84, -0.92],
          [0.74, -0.84],
        ],
        5,
      ),
      top: '#ffd45a',
      low: '#c8741e',
      z: 0,
      line: 0.05,
    },
    {
      shape: hard([
        [-0.3, 0.18],
        [0.3, 0.18],
        [0.3, -0.06],
        [-0.3, -0.06],
      ]),
      top: '#ffc93e',
      low: '#d07a1e',
      z: 0.02,
      line: 0.05,
    },
    { shape: disc(0.13, 0, 0.18, 24), top: '#fff0b0', low: '#f0a52e', z: 0.05, line: 0.04 },
  ];
  for (const s of [-1, 1])
    c.push(
      {
        shape: soft(
          [
            [s * 0.14, 0.6],
            [s * 0.74, 0.6],
            [s * 0.84, -0.18],
            [s * 0.7, -0.42],
            [s * 0.18, -0.42],
            [s * 0.06, -0.18],
          ],
          4,
        ),
        top: '#8a4fd0',
        low: '#4a2288',
        z: 0.08,
        line: 0.055,
      },
      {
        shape: hard([
          [s * 0.1, 0.7],
          [s * 0.78, 0.7],
          [s * 0.78, 0.52],
          [s * 0.1, 0.52],
        ]),
        top: '#ffdf74',
        low: '#e8952a',
        z: 0.12,
        line: 0.045,
      },
      { shape: disc(0.4, s * 0.45, -0.24, 40), top: '#ffdf74', low: '#d9822a', z: 0.14, line: 0.055 },
      { shape: disc(0.28, s * 0.45, -0.24, 36), top: '#9fe8ff', low: '#2f7fd0', z: 0.18, line: 0.035, lit: 0 },
      marks(
        [stroke(s * 0.45 - 0.09, -0.16, 0.24, 0.085, 0.8), disc(0.045, s * 0.45 + 0.12, -0.34, 14)],
        '#ffffff',
        0.2,
      ),
    );
  return c;
};
const target = (): Cut[] =>
  [0.86, 0.66, 0.46, 0.26].map((r, i): Cut => ({
    shape: disc(r, 0, 0, 56),
    top: i % 2 ? '#fff6e2' : '#35a8d8',
    low: i % 2 ? '#e6dccb' : '#1d6fa8',
    z: i * 0.02,
    line: i ? 0.03 : 0.06,
    lit: i ? 0 : 0.05,
  }));
/** What is left of a tomato: one large drop with small ones round it, and one line round it all. */
const splat = (r: number, x: number, y: number, z: number): Cut[] => {
  const l = [
    [0, 0, 0.74],
    [0.62, 0.34, 0.34],
    [-0.6, 0.4, 0.32],
    [0.2, 0.72, 0.3],
    [-0.7, -0.28, 0.3],
    [0.66, -0.36, 0.36],
    [-0.12, -0.74, 0.32],
    [1.1, 0.52, 0.15],
    [-1.02, 0.66, 0.17],
    [-1.1, -0.44, 0.13],
    [0.36, -1.1, 0.16],
    [0.42, 1.14, 0.14],
  ].map(([a, b, q]) => disc(q! * r, x + a! * r, y + b! * r, 28));
  return [
    { shape: l, top: '#ff5a34', low: '#e8301e', z, line: 0.05, lit: 0 },
    { shape: l, top: '#ff6a3a', low: '#ea331f', z: z + 0.01, line: 0, lit: 0 },
    marks([stroke(x - 0.3 * r, y + 0.42 * r, 0.42 * r, 0.12 * r, 0.7)], '#ffc2a0', z + 0.02),
  ];
};
const speed = (l: [number, number, number, number][], c = '#ffffff'): Cut => ({
  shape: l.map(([x, y, w, a]) => stroke(x, y, w, 0.075, a, 0)),
  top: c,
  z: -0.05,
  line: 0.03,
  ink: '#3a1236',
  lit: 0,
});

// ------------------------------------------------------------ the pictures

/** For whoever wants to see what is going on in there. */
const lens = (x: number, y: number, r: number): Cut[] => [
  {
    shape: stroke(x + r * 1.02, y - r * 1.02, r * 1.3, r * 0.3, -Math.PI / 4, 0),
    top: '#b0683a',
    low: '#6b3420',
    z: 0,
  },
  { shape: disc(r, x, y, 48), top: '#ffe07a', low: '#d9822a', z: 0.02, line: 0.055 },
];
const [bush, pole, hanky, pants, flower] = props('natt') as [
  THREE.Mesh,
  THREE.Mesh,
  THREE.Mesh,
  THREE.Mesh,
  THREE.Mesh,
];
/** A die: how large, its colours, and what it shows. */
function cube(r: number, top: string, low: string, pip: string, n: 6 | 5 = 6): Cut[] {
  const k = r * 0.82,
    e = r * 0.56,
    dots = n === 6 ? [-1, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y] as const)) : [];
  return [
    {
      shape: soft(
        [
          [-r, k],
          [-k, r],
          [k, r],
          [r, k],
          [r, -k],
          [k, -r],
          [-k, -r],
          [-r, -k],
        ],
        6,
      ),
      ...{ top, low, z: 0, line: 0.06, lit: 0.05 },
    },
    {
      shape: dots.map(([x, y]) => disc(r * 0.185, x * e, y * e, 26)),
      ...{ top: pip, low: pip, z: 0.03, line: 0.028, lit: 0 },
    },
    marks([stroke(-r * 0.42, r * 0.86, r * 0.62, r * 0.09, 0.03, 0.04)], '#ffffff', 0.04),
  ];
}
/** Half a wreath: leaves along a bow, from the foot and up. */
const laurel = (s: number): Cut[] =>
  Array.from({ length: 7 }, (_, i): Cut[] => {
    const a = -Math.PI / 2 + s * (0.32 + i * 0.36),
      x = Math.cos(a) * 0.76,
      y = Math.sin(a) * 0.76,
      leaf = (d: number): THREE.Shape => {
        const t = a + s * (Math.PI / 2 + d * 0.72);
        return stroke(
          x + Math.cos(t) * 0.12 + Math.cos(a) * d * 0.05,
          y + Math.sin(t) * 0.12 + Math.sin(a) * d * 0.05,
          0.3,
          0.135,
          t,
          0,
        );
      };
    return [
      { shape: [leaf(-1), leaf(1)], top: i % 2 ? '#8fe08a' : '#7ad07c', low: '#1f8a54', z: 0.02 * i, line: 0.032 },
    ];
  }).flat();
/** They are seen through a round hole, 2 across: what matters stays inside it, and what goes on is cut off by the rim. */
const PICS: Record<string, (g: THREE.Group) => void> = {
  // The tricks (sim/tricks.ts), and the medal for seeing through all of them.
  wise: (g) => {
    somebody(g, 'lodden', 'wow', { s: 0.98, y: 0.1, x: -0.12, look: [0.35, -0.1], suit: 2 });
    put(g, bush, 1.12, -0.12, -1.06, 0.8);
    const l = flat(...lens(0.3, 0.02, 0.5)),
      hole = flat({ shape: disc(0.4, 0.3, 0.02, 40), top: '#b6ec5a', low: '#79c22c', z: 0.03, line: 0.03, lit: 0 });
    l.position.z = 1.1;
    hole.position.z = 1.12;
    g.add(l, hole);
    // (What the lens shows is the same eye, only that it is so large.)
    const eye = flat(
      { shape: disc(0.27, 0.3, 0.0, 40), top: '#ffffff', low: '#dfe6fb', z: 0, line: 0.035, lit: 0 },
      { shape: disc(0.17, 0.27, -0.02, 32), top: '#a97bf0', low: '#6a35c4', z: 0.02, line: 0.02, lit: 0 },
      { shape: disc(0.09, 0.27, -0.02, 24), top: '#1c0e26', z: 0.03, line: 0, lit: 0 },
      marks([disc(0.045, 0.22, 0.05, 14), disc(0.022, 0.32, -0.07, 10)], '#ffffff', 0.04),
      { shape: stroke(0.3, 0.3, 0.42, 0.12, 0.1, 0.12), top: '#4f8f24', low: '#2f6a1c', z: 0.05, line: 0.03, lit: 0 },
    );
    eye.position.z = 1.16;
    g.add(eye);
  },
  'r-swoon': (g) => {
    somebody(g, 'lodden', 'dead', {
      s: 1.02,
      x: 0.06,
      y: -0.3,
      turn: Math.PI / 2,
      suit: 0,
      arms: (s, f, a) => [a.x + s * f * 0.2, a.y - f * 0.75, 0.3],
    });
    put(g, flower, 1.5, 0.02, -0.28, 1.1, [0, 0, -0.08]);
  },
  'r-screen': (g) => {
    somebody(g, 'slenga', 'sly', { s: 1.28, y: 0.02, look: [0.75, -0.05], suit: 1 });
    put(g, bush, 1.06, 0, -0.98, 0.8);
  },
  'r-truce': (g) => {
    somebody(g, 'prikk', 'plead', {
      s: 1.36,
      x: -0.34,
      y: -0.2,
      suit: 1,
      look: [0.1, 0.25],
      arms: (s, f, a) => (s > 0 ? [0.26, 0.0, 0.5] : [a.x - f * 0.3, a.y - f * 0.6, 0.2]),
    });
    put(g, pole, 1.7, 0.22, -0.28, 0.9, [0, 0, -0.06]);
    put(g, hanky, 1.08, 0.27, 0.48, 0.94, [0, 0, -0.08]);
  },
  'r-card': (g) => {
    const p = somebody(g, 'klump', 'grin', { s: 0.92, y: -0.2, suit: 0 });
    new Paper(null!, p);
    g.add(flat({ shape: stroke(0, 0.98, 0.7, 0.05, Math.PI / 2, 0), top: '#fff3da', z: -0.3, line: 0.02 }));
  },
  'r-bluff': (g) => {
    somebody(g, 'lodden', 'smug', {
      s: 0.88,
      x: -0.32,
      y: -0.3,
      suit: 1,
      look: [0.5, 0.1],
      arms: (s, f, a) => (s > 0 ? [0.3, -0.06, 0.6] : [a.x - f * 0.3, a.y - f * 0.6, 0.2]),
    });
    put(g, pole.clone(), 1.7, 0.28, -0.36, 0.95, [0, 0, -0.06]);
    put(g, pants, 1.08, 0.32, 0.5, 1.0, [0, 0, -0.1]);
  },
  // The tour (sim/tour.ts): its three medals, and two of the things an audience can wish for.
  six: (g) => {
    somebody(g, 'lodden', 'glad', {
      ...{ s: 0.98, x: 0.02, y: 0.33, suit: 1, look: [0, -0.55] },
      arms: (s) => [s * 0.66, 0.1, 0.9],
    });
    const d = flat(...cube(0.6, '#e8324e', '#a01440', '#fff6e4'));
    d.position.set(0, -0.44, 0.8);
    d.rotation.z = -0.13;
    g.add(d);
    for (const s of [1, -1]) {
      const p = flat({
        shape: soft([
          [s * 0.56, 0.0],
          [s * 0.68, 0.12],
          [s * 0.54, 0.2],
          [s * 0.38, 0.12],
          [s * 0.42, -0.02],
        ]),
        ...{ top: '#4ab4ee', low: '#2a86cc', z: 1.0, line: 0.045, lit: 0 },
      });
      g.add(p);
    }
  },
  road: (g) => {
    somebody(g, 'prikk', 'glad', { s: 0.86, x: -0.12, y: 0.1, suit: 0, look: [0.35, 0], arms: up });
    const box = hard([
        [-0.86, 0.5],
        [0.72, 0.5],
        [0.78, -0.5],
        [-0.9, -0.5],
      ]),
      hole = new THREE.Path([
        new THREE.Vector2(-0.6, 0.36),
        new THREE.Vector2(0.34, 0.36),
        new THREE.Vector2(0.34, -0.1),
        new THREE.Vector2(-0.6, -0.1),
      ]);
    box.holes.push(hole);
    const wheel = (x: number): Cut[] => [
        { shape: disc(0.25, x, -0.56, 40), top: '#ffcf5a', low: '#d9862a', z: 0.09, line: 0.05 },
        { shape: disc(0.15, x, -0.56, 30), top: '#7c3f26', low: '#54271a', z: 0.1, line: 0.03, lit: 0 },
        marks([stroke(x, -0.56, 0.4, 0.05, 0.4, 0), stroke(x, -0.56, 0.4, 0.05, 1.97, 0)], '#ffcf5a', 0.11),
        { shape: disc(0.06, x, -0.56, 20), top: '#ffe89a', low: '#e8a03a', z: 0.12, line: 0.025, lit: 0 },
      ],
      hang = (s: number, x: number): THREE.Shape =>
        soft(
          [
            [x, 0.38],
            [x - s * 0.24, 0.38],
            [x - s * 0.17, 0.16],
            [x - s * 0.03, -0.1],
            [x + s * 0.02, -0.12],
          ],
          4,
        ),
      wagon = flat(
        { shape: box, top: '#ef3e58', low: '#b3183f', z: 0.02, line: 0.055 },
        { shape: [hang(-1, -0.6), hang(1, 0.34)], top: '#ffd873', low: '#ee9a30', z: 0.0, line: 0.035 },
        {
          shape: hard([
            [-0.68, -0.09],
            [0.42, -0.09],
            [0.42, -0.2],
            [-0.68, -0.2],
          ]),
          ...{ top: '#ffe08a', low: '#e8952a', z: 0.05, line: 0.035 },
        },
        {
          shape: hard([
            [0.47, 0.34],
            [0.68, 0.34],
            [0.7, -0.44],
            [0.47, -0.44],
          ]),
          ...{ top: '#25b0a8', low: '#0d7672', z: 0.05, line: 0.035 },
        },
        {
          shape: soft(
            [
              [-1.02, 0.46],
              [-0.8, 0.66],
              [-0.1, 0.8],
              [0.62, 0.68],
              [0.92, 0.46],
              [0.7, 0.46],
              [-0.1, 0.55],
              [-0.8, 0.46],
            ],
            5,
          ),
          ...{ top: '#ffe08a', low: '#f0a03a', z: 0.07, line: 0.05 },
        },
        ...wheel(-0.5),
        ...wheel(0.42),
      ),
      dark = flat({ shape: disc(0.7, -0.12, 0.1, 30), top: '#33206e', low: '#23134e', z: -0.75, line: 0, lit: 0 });
    wagon.position.set(0.03, 0, 0.9);
    wagon.rotation.z = 0.05;
    g.add(dark, wagon);
  },
  gilt: (g) => {
    const w = flat(...laurel(1), ...laurel(-1)),
      d = flat(...cube(0.45, '#ffe068', '#e88a22', '#8a2c14'));
    w.position.set(0, 0.02, 0);
    d.position.set(0, 0.04, 0.5);
    d.rotation.z = 0.12;
    g.add(w, d, flat(gold(0.12, -0.02, 0.74, 0.8, 0.1)));
  },
  nabbed: (g) => {
    // In the middle of a bite, with the light on it and the tomato on its way.
    somebody(g, 'lodden', 'chew', {
      s: 1.04,
      x: 0.1,
      y: -0.06,
      suit: 1,
      look: [-0.7, -0.5],
      arms: (s, f, a) => [a.x - s * f * 0.02, a.y - f * 0.42, 0.6],
    });
    put(g, propMesh('bolle2', false), 1.2, 0.14, -0.46, 1.0, [0.98, 0.9, 0.1]);
    tomato(g, 0.86, -0.6, -0.36, 1.5, -0.3);
    const crumb = (x: number, y: number, r: number, a: number): Cut => ({
      shape: stroke(x, y, r, r * 0.8, a, 0),
      ...{ top: '#ffd98a', low: '#e09a4a', z: 1.3, line: 0.025 },
    });
    g.add(
      flat(
        { shape: disc(0.93, 0.08, 0.02, 44), top: '#fff0b4', low: '#ffcf6a', z: -1.0, line: 0, lit: 0 },
        crumb(0.74, 0.2, 0.09, 0.4),
        crumb(0.86, 0.02, 0.12, 1.2),
        crumb(0.7, 0.02, 0.06, 0.2),
      ),
      flat(
        speed([
          [-0.98, -0.62, 0.3, 0.6],
          [-0.82, -0.8, 0.26, 0.6],
        ]),
      ),
    );
  },
  trap: (g) => {
    somebody(g, 'lodden', 'scream', { s: 0.94, y: -0.1, suit: 0, look: [0, 0.75], arms: up });
    const rim = (z: number, low: boolean): Cut[] => [
        {
          shape: hard(
            low
              ? [
                  [-1.1, -0.36],
                  [-0.72, -0.36],
                  [-0.84, -0.7],
                  [0.84, -0.7],
                  [0.72, -0.36],
                  [1.1, -0.36],
                  [1.1, -1.1],
                  [-1.1, -1.1],
                ]
              : [
                  [-1.1, -0.14],
                  [1.1, -0.14],
                  [1.1, -0.8],
                  [-1.1, -0.8],
                ],
          ),
          ...{ top: low ? '#e8a463' : '#d9935a', low: low ? '#b06a3e' : '#b06a3e', z, line: 0.045 },
        },
      ],
      front = flat(
        ...rim(0, true),
        marks(
          [
            stroke(0, -0.86, 2.2, 0.03, 0, 0),
            stroke(-0.96, -0.52, 0.3, 0.025, 0.02, 0),
            stroke(0.96, -0.52, 0.3, 0.025, -0.02, 0),
          ],
          '#8a4c2c',
          0.02,
        ),
      ),
      back = flat(...rim(0, false), {
        shape: hard([
          [-0.7, -0.24],
          [0.7, -0.24],
          [0.86, -0.72],
          [-0.86, -0.72],
        ]),
        ...{ top: '#2a0d2e', low: '#160618', z: 0.02, line: 0.045, lit: 0 },
      });
    back.position.z = -0.8;
    front.position.z = 0.9;
    g.add(
      back,
      front,
      flat(
        speed([
          [-0.62, 0.66, 0.4, 1.57],
          [0.62, 0.66, 0.4, 1.57],
          [-0.8, 0.42, 0.26, 1.57],
          [0.8, 0.42, 0.26, 1.57],
        ]),
      ),
    );
  },
  rope: (g) => {
    const strand = (y0: number, y1: number, x: number, lean = 0): Cut[] => {
        const n = Math.max(2, Math.round((y1 - y0) / 0.13));
        return [
          {
            shape: hard([
              [x - 0.065 + lean, y1],
              [x + 0.065 + lean, y1],
              [x + 0.065, y0],
              [x - 0.065, y0],
            ]),
            ...{ top: '#f2cf94', low: '#d9a765', z: 0, line: 0.045 },
          },
          marks(
            Array.from({ length: n }, (_, i) =>
              stroke(x + lean * ((i + 0.5) / n), y0 + ((y1 - y0) * (i + 0.5)) / n, 0.17, 0.032, 0.75, 0),
            ),
            '#a06a38',
            0.01,
          ),
        ];
      },
      frayed = (x: number, y: number, s: number): Cut => ({
        shape: [-1, 0, 1].map((k) => stroke(x + k * 0.055, y + s * 0.07, 0.2, 0.05, Math.PI / 2 - s * k * 0.42, 0)),
        ...{ top: '#ffe6b4', low: '#d9a765', z: 0.02, line: 0.032, lit: 0 },
      }),
      top = flat(...strand(0.84, 1.12, 0.1), frayed(0.1, 0.84, -1)),
      own = flat(...strand(-0.2, 0.42, -0.02, -0.06), frayed(-0.08, 0.42, 1));
    somebody(g, 'gele', 'scared', {
      ...{ s: 0.92, x: 0.0, y: -0.52, suit: 0, look: [0.1, 0.95] },
      arms: (s) => [-0.04 + s * 0.05, 0.2 + s * 0.05, 0.1],
    });
    own.position.z = -0.35;
    g.add(
      top,
      own,
      flat(
        gold(0.11, -0.42, 0.62, 1.3, 0.2),
        gold(0.09, 0.5, 0.6, 1.3, -0.2),
        speed([
          [-0.72, 0.16, 0.34, 1.57],
          [0.74, 0.16, 0.34, 1.57],
        ]),
      ),
    );
  },
  first: (g) => {
    g.add(
      flat(
        {
          shape: hard([
            [-0.92, 0.86],
            [0.92, 0.86],
            [0.92, -0.62],
            [-0.92, -0.62],
          ]),
          top: '#3450b8',
          low: '#7fb0ff',
          z: -0.1,
          line: 0,
          lit: 0,
        },
        {
          shape: soft(
            [
              [-0.2, 0.8],
              [0.2, 0.8],
              [0.66, -0.66],
              [-0.66, -0.66],
            ],
            2,
          ),
          top: '#8fb4ff',
          low: '#fff0b8',
          z: -0.06,
          line: 0,
          lit: 0,
        },
        {
          shape: hard([
            [-1.02, -0.58],
            [1.02, -0.58],
            [1.02, -1.1],
            [-1.02, -1.1],
          ]),
          top: '#e29a58',
          low: '#a85a36',
          z: 0.0,
          line: 0.05,
        },
        ...drape(-1, 0),
        ...drape(1, 0),
        ...pelmet(),
        gold(0.42, 0, -0.1, 0.1),
      ),
    );
  },
  nose: (g) => {
    somebody(g, 'lodden', 'ouch', {
      s: 1.05,
      y: -0.14,
      look: [0.1, -0.1],
      suit: 1,
      splat: [0.02, 0.16, 0.62, 0.4],
      arms: (s) => [s * 0.62, 0.16, 0.95],
    });
    const side = (s: number): Cut[] => [
      {
        shape: soft(
          [
            [s * 1.1, 1.1],
            [s * 0.44, 1.1],
            [s * 0.5, 0.3],
            [s * 0.42, -0.4],
            [s * 0.48, -1.1],
            [s * 1.1, -1.1],
          ],
          6,
        ),
        top: '#e52c49',
        low: '#a01640',
        z: 0,
        line: 0.05,
      },
      marks([stroke(s * 0.72, 0, 2.0, 0.06, 1.55, 0.02), stroke(s * 0.92, 0, 2.0, 0.05, 1.59, 0.02)], '#7d0f36', 0.02),
      {
        shape: soft(
          [
            [s * 0.52, 1.1],
            [s * 0.4, 1.1],
            [s * 0.46, 0.3],
            [s * 0.38, -0.4],
            [s * 0.44, -1.1],
            [s * 0.56, -1.1],
            [s * 0.5, -0.4],
            [s * 0.58, 0.3],
          ],
          6,
        ),
        top: '#ffdf74',
        low: '#e8952a',
        z: 0.03,
        line: 0.03,
        lit: 0,
      },
    ];
    const c = flat(...side(-1), ...side(1));
    c.position.z = 0.78;
    g.add(c);
  },
  mouth: (g) => {
    somebody(g, 'lodden', 'scream', { s: 1.02, y: -0.14, suit: 0, look: [0, -0.2], arms: up });
    tomato(g, 1.08, 0.0, -0.18, 1.05);
  },
  bag: (g) => {
    somebody(g, 'prikk', 'scared', {
      s: 1.02,
      y: -0.66,
      suit: 0,
      look: [0.1, 0.9],
      arms: (s, f, a) => [a.x + s * f * 0.3, a.y + f * 0.9, 0.2],
    });
    put(g, propMesh('sekk', false), 0.98, 0.04, 0.3, 0.2, [0, 0, 0.14]);
    g.add(
      flat(
        speed([
          [-0.56, 0.5, 0.42, 1.52],
          [0.62, 0.52, 0.42, 1.52],
          [-0.74, 0.22, 0.3, 1.52],
          [0.8, 0.24, 0.3, 1.52],
        ]),
      ),
    );
  },
  show: (g) => {
    g.add(
      flat(
        ...Array.from({ length: 12 }, (_, i): Cut => {
          const a = (i / 12) * Math.PI * 2 + 0.13,
            m = i % 2 ? 0.66 : 0.72;
          return {
            shape: stroke(Math.cos(a) * m, Math.sin(a) * m, i % 2 ? 0.3 : 0.48, 0.13, a, 0),
            top: ['#ffd23a', '#ff5a7a', '#3fc7e8'][i % 3]!,
            z: -0.4,
            line: 0.035,
            lit: 0,
          };
        }),
      ),
    );
    put(g, rocketMesh(), 2.0, 0.02, -0.06, 0.3, [0, 0.5, -0.42]);
    g.add(flat(gold(0.15, -0.58, 0.44, 0.8, 0.2), gold(0.12, 0.6, -0.42, 0.8, -0.2)));
  },
  king: (g) => {
    const p = somebody(g, 'kong', 'dizzy', { s: 0.5, y: -0.28, turn: 0.08 }),
      h = p.bones.hat;
    if (h) {
      h.rotation.z = -0.42;
      h.position.x += 0.34;
      h.position.y += 0.05;
    }
    g.add(flat(gold(0.12, -0.66, 0.52, 1.2, 0.2), gold(0.09, -0.86, 0.24, 1.2, -0.2)));
  },
  burp: (g) => {
    somebody(g, 'kong', 'scream', { s: 0.5, y: -0.2, look: [0, -0.4] });
    tomato(g, 0.86, 0.0, -0.4, 1.2);
  },
  chain: (g) => {
    somebody(g, 'prikk', 'wow', { s: 0.8, x: -0.56, y: 0.06, turn: -0.18, suit: 0, look: [0.5, 0], arms: up });
    somebody(g, 'prikk', 'ouch', { s: 0.8, x: 0.02, y: -0.08, z: 0.3, turn: -0.62, suit: 1, arms: up });
    somebody(g, 'prikk', 'dizzy', { s: 0.8, x: 0.5, y: -0.4, z: 0.6, turn: -1.16, suit: 2, arms: up });
    g.add(
      flat(
        speed(
          [
            [-0.4, 0.8, 0.32, -0.4],
            [0.02, 0.72, 0.3, -0.6],
            [0.4, 0.48, 0.28, -0.8],
          ],
          '#ffd45a',
        ),
      ),
    );
  },
  air: (g) => {
    somebody(g, 'slenga', 'glad', {
      s: 0.8,
      y: -0.46,
      look: [0, 0.8],
      arms: (s, f, a) => [a.x + s * f * 0.6, a.y + f * 0.4, 0.3],
    });
    tomato(g, 0.8, -0.54, 0.26, 0.5, -0.2);
    tomato(g, 0.8, 0, 0.62, 0.5);
    tomato(g, 0.8, 0.54, 0.26, 0.5, 0.2);
  },
  clean: (g) => {
    const h = new THREE.Group(),
      p = new Plate(h);
    p.set(5);
    for (let i = 0; i < 60; i++) p.update(1 / 60, { steam: () => {} } as never, 0, 0);
    h.position.set(-p.at.x * 1.12, -0.76, -p.at.z * 1.12);
    h.scale.setScalar(1.12);
    g.add(h);
    g.add(flat(gold(0.17, -0.46, 0.5, 1, 0.2), gold(0.13, 0.5, 0.54, 1, -0.2), gold(0.1, 0.04, 0.68, 1, 0.1)));
  },
  chef: (g) => {
    g.add(flat(...hat(), gold(0.15, -0.3, -0.2, 0.14), gold(0.17, 0, -0.23, 0.15), gold(0.15, 0.3, -0.2, 0.14)));
    g.children[0]!.position.y = -0.14;
    g.children[0]!.rotation.z = -0.06;
  },
  cast: (g) => {
    somebody(g, 'kong', 'laugh', { s: 0.4, y: 0.24, z: -0.6 });
    somebody(g, 'blekk', 'glad', { s: 0.64, x: 0.56, y: -0.18, z: 0, turn: -0.1 });
    somebody(g, 'lodden', 'laugh', { s: 0.62, x: -0.5, y: -0.24, z: 0.2, suit: 1, turn: 0.08 });
    somebody(g, 'prikk', 'wow', { s: 0.76, x: 0.06, y: -0.5, z: 0.7, suit: 0 });
  },
  sharp: (g) => {
    g.add(flat(...target(), ...splat(0.4, 0, 0, 0.12)));
    g.children[0]!.rotation.set(0.12, -0.32, 0.05);
    tomato(g, 0.92, 0.05, 0.05, 0.5);
  },
  late: (g) => {
    const l = new Lamp(V(0, -0.14, 0), 0.62, '#ffe9a0', '#ffc25a', '#6b7fd0', 0.12),
      h = new THREE.Group();
    for (let i = 0; i < 40; i++) l.update(1 / 60);
    l.group.rotation.z = 0.12;
    h.add(l.group);
    const c = flat(
      {
        shape: soft(
          [
            [-0.66, 0.14],
            [-0.56, 0.52],
            [-0.1, 0.9],
            [0.44, 0.86],
            [0.86, 0.36],
            [0.94, 0.02],
            [0.78, 0.02],
            [0.6, 0.3],
            [0.6, 0.14],
            [0.05, 0.36],
          ],
          5,
        ),
        top: '#6f7bf0',
        low: '#3a3fa8',
        z: 0,
        line: 0.06,
      },
      marks(
        [
          star(0.1, -0.12, 0.62, 0.2),
          star(0.08, 0.32, 0.6, -0.3),
          star(0.06, 0.7, 0.36, 0.1),
          star(0.06, -0.42, 0.4, 0),
        ],
        '#ffe27a',
        0.02,
      ),
      {
        shape: soft(
          [
            [-0.74, 0.18],
            [-0.62, 0.02],
            [0.02, 0.26],
            [0.56, 0.02],
            [0.7, 0.18],
            [0.6, 0.32],
            [0.04, 0.5],
            [-0.62, 0.34],
          ],
          5,
        ),
        top: '#ffffff',
        low: '#cfd2f4',
        z: 0.05,
        line: 0.055,
      },
      { shape: disc(0.15, 0.86, -0.08, 28), top: '#ffffff', low: '#cfd2f4', z: 0.05, line: 0.055 },
    );
    c.scale.setScalar(0.88);
    c.position.set(0, 0.06, 0.8);
    h.add(c);
    h.position.set(-0.06, -0.06, 0);
    g.add(h);
  },
  guest: (g) => {
    const c = flat(
        {
          shape: soft(
            [
              [-0.46, 0.94],
              [0.46, 0.94],
              [0.4, 0.1],
              [-0.4, 0.1],
            ],
            2,
          ),
          top: '#5a52a4',
          low: '#28225c',
          z: 0,
          line: 0.055,
        },
        {
          shape: hard([
            [-0.42, 0.34],
            [0.42, 0.34],
            [0.41, 0.1],
            [-0.41, 0.1],
          ]),
          top: '#ff5068',
          low: '#b01840',
          z: 0.03,
          line: 0.035,
          lit: 0,
        },
        {
          shape: soft(
            [
              [-0.84, 0.18],
              [-0.42, 0.06],
              [0, 0.02],
              [0.42, 0.06],
              [0.84, 0.18],
              [0.7, -0.02],
              [0.36, -0.12],
              [0, -0.15],
              [-0.36, -0.12],
              [-0.7, -0.02],
            ],
            5,
          ),
          top: '#675fb4',
          low: '#2e2866',
          z: 0.06,
          line: 0.055,
        },
        {
          shape: soft(
            [
              [0.02, -0.3],
              [0.22, -0.2],
              [0.46, -0.26],
              [0.66, -0.18],
              [0.74, -0.24],
              [0.52, -0.46],
              [0.22, -0.46],
              [0, -0.38],
              [-0.22, -0.46],
              [-0.52, -0.46],
              [-0.74, -0.24],
              [-0.66, -0.18],
              [-0.46, -0.26],
              [-0.22, -0.2],
              [-0.02, -0.3],
            ],
            5,
          ),
          top: '#8a4a2a',
          low: '#4a2016',
          z: 0.05,
          line: 0.045,
        },
        ...bow(-0.72),
        marks([stroke(-0.28, 0.66, 0.4, 0.07, 1.52, 0)], '#a29bdc', 0.02),
      ),
      t = flat(
        {
          shape: hard([
            [-0.17, 0.3],
            [0.17, 0.3],
            [0.17, 0.08],
            [0.12, 0.03],
            [0.17, -0.02],
            [0.17, -0.26],
            [-0.17, -0.26],
            [-0.17, -0.02],
            [-0.12, 0.03],
            [-0.17, 0.08],
          ]),
          top: '#fff4d6',
          low: '#ffd98a',
          z: 0,
          line: 0.04,
        },
        gold(0.1, 0, 0.16, 0.02),
      ),
      h = new THREE.Group();
    t.position.set(0.32, 0.5, 0.02);
    t.rotation.z = -0.22;
    h.add(t, c);
    h.scale.setScalar(0.94);
    h.position.y = -0.03;
    g.add(h);
  },
  kos: (g) => {
    somebody(g, 'lodden', 'scream', {
      s: 0.92,
      x: 0.02,
      y: 0.06,
      turn: 2.72,
      suit: 3,
      dangle: 1,
      arms: (s, f, a) => [a.x + s * f * 0.8, a.y + f * 0.4, 0.1],
    });
    g.add(
      flat(
        speed(
          [
            [-0.6, 0.62, 0.34, 1.5],
            [-0.76, 0.34, 0.24, 1.5],
            [0.7, 0.54, 0.34, 1.5],
          ],
          '#ffd45a',
        ),
      ),
    );
  },
  score: (g) => {
    g.add(
      flat(
        { shape: star(0.84, 0, -0.05), top: '#ffe860', low: '#ff9a22', z: 0, line: 0.075, lit: 0.13 },
        { shape: star(0.51, 0, -0.05), top: '#fff3a0', low: '#ffc23a', z: 0.03, line: 0, lit: 0 },
        marks([stroke(-0.24, 0.2, 0.28, 0.08, 1.0)], '#ffffff', 0.05),
      ),
    );
  },
  far: (g) => {
    const c = flat(...glasses());
    c.scale.setScalar(0.8);
    c.rotation.z = 0.1;
    c.position.set(-0.03, 0.08, 0);
    g.add(c);
  },
  saved: (g) => {
    put(g, propMesh('bolle', false), 1.82, 0, -0.16, 0, [0.55, 0.2, 0.08]);
    g.add(flat(gold(0.18, -0.46, 0.52, 1.2, 0.2), gold(0.14, 0.5, 0.54, 1.2, -0.25), gold(0.1, 0.06, 0.68, 1.2, 0.1)));
  },
  streak: (g) => {
    g.add(
      flat(
        speed(
          [
            [-0.7, 0.06, 0.32, 0.62],
            [-0.5, 0.38, 0.32, 0.62],
            [-0.18, 0.62, 0.28, 0.62],
          ],
          '#ffd45a',
        ),
      ),
    );
    tomato(g, 0.8, -0.52, -0.48, -0.2, -0.2);
    tomato(g, 1.0, -0.08, -0.12, 0.1);
    tomato(g, 1.24, 0.44, 0.34, 0.4, 0.2);
  },
};
/** The cookbook: well used, with a ribbon in it, and what it is about in front. */
PICS.cook = (g) => {
  // (Its corners are only a little round.)
  const block = (w: number, h: number, x: number, y: number, r = 0.09): THREE.Shape =>
      hard(
        [0, 1, 2, 3].flatMap((c) =>
          [0, 1, 2, 3, 4].map((i): P2 => {
            const a = ((c + i / 4) * Math.PI) / 2,
              sx = c === 0 || c === 3 ? 1 : -1,
              sy = c < 2 ? 1 : -1;
            return [x + sx * (w - r) + Math.cos(a) * r, y + sy * (h - r) + Math.sin(a) * r];
          }),
        ),
      ),
    book = flat(
      { shape: block(0.6, 0.72, 0.09, -0.07), top: '#b3213a', low: '#7a1233', z: -0.12 },
      { shape: block(0.57, 0.69, 0.08, -0.04, 0.04), top: '#fff8e4', low: '#e6cb9c', z: -0.06, line: 0.02 },
      {
        shape: hard([
          [0.2, 0.6],
          [0.38, 0.6],
          [0.38, 0.97],
          [0.29, 0.87],
          [0.2, 0.97],
        ]),
        top: '#ffd34d',
        low: '#e8941f',
        z: -0.04,
        line: 0.03,
      },
      { shape: block(0.6, 0.72, 0, 0.04), top: '#ff6a48', low: '#d42f44', z: 0 },
      { shape: block(0.085, 0.7, -0.5, 0.04, 0.05), top: '#c42a44', low: '#8f1a3c', z: 0.02, line: 0, lit: 0 },
      { shape: disc(0.35, 0.09, 0.2, 36), top: '#fff8e4', low: '#f3dcae', z: 0.03, line: 0.028 },
      // A spoon and a fork.
      marks(
        [
          block(0.026, 0.17, -0.02, 0.09, 0.026),
          disc(0.08, -0.02, 0.33, 20),
          block(0.026, 0.17, 0.2, 0.09, 0.026),
          block(0.08, 0.03, 0.2, 0.26, 0.03),
          ...[0.138, 0.2, 0.262].map((x) => block(0.018, 0.08, x, 0.34, 0.018)),
        ],
        '#a01c3c',
        0.05,
      ),
    );
  book.rotation.z = 0.1;
  book.position.set(-0.08, 0.1, 0);
  g.add(book);
  put(g, perkIcon('pizza'), 1.06, 0.36, -0.46, 0.7);
};
for (const k of PERK_IDS)
  PICS[`p-${k}`] = (g) => {
    put(g, perkIcon(k), k === 'quick' || k === 'calm' ? 1.4 : k === 'fans' ? 1.38 : 1.62, 0, 0, 0);
  };

// ------------------------------------------------------------ the posters of the day: what the dish does to those who meet it

const dish = (
  g: THREE.Object3D,
  k: 'pai' | 'iskrem' | 'melon' | 'chili' | 'tomat',
  s: number,
  x: number,
  y: number,
  z: number,
  r: [number, number, number],
): void => {
  put(g, propMesh(k, false), s, x, y, z, r);
};
/** The stage: boards below, curtains at the sides. */
// ------------------------------------------------------------ the ensemble

/** Where they have their feet in the picture. */
const FLOOR = -0.9;
/** On its own feet, so large (`s`) that it fills the card. */
function stands(g: THREE.Object3D, kind: Creature, face: FaceName, s: number, o: Pose = {}): Puppet {
  const p = somebody(g, kind, face, { ...o, s });
  p.group.position.y = (o.y ?? FLOOR) - (p.ex.foot ?? -(p.ex.radius ?? 0.6)) * CAST[kind].size * s;
  return p;
}
/** A pan on its head, as in view/actor.ts. */
function pan(p: Puppet): void {
  const m = propMesh('panne', true, p.look),
    r = (p.ex.radius ?? 0.6) / 0.8;
  m.scale.setScalar(0.82 * r + 0.2);
  m.position.set(0, (p.ex.top ?? 0.6) - 0.02 - p.restOf('head').y, 0.02);
  m.rotation.set(-0.06, 0.6, 0.12, 'XYZ');
  p.bones.head!.add(m);
}
/** A note, and its shadow. */
const note = (x: number, y: number, r: number, c: string, low: string, a = 0): Cut => {
  const at = (u: number, v: number): P2 => [
    x + (u * Math.cos(a) - v * Math.sin(a)) * r,
    y + (u * Math.sin(a) + v * Math.cos(a)) * r,
  ];
  return {
    shape: [
      soft([at(-0.62, -0.72), at(-0.3, -0.52), at(0.12, -0.6), at(0.1, -0.94), at(-0.26, -1.12), at(-0.62, -1)], 5),
      hard([at(-0.06, -0.7), at(0.14, -0.7), at(0.14, 0.9), at(-0.06, 0.9)]),
      soft([at(0, 0.92), at(0.34, 0.6), at(0.72, 0.34), at(0.56, -0.12), at(0.5, 0.24), at(0.1, 0.42)], 4),
    ],
    top: c,
    low,
    z: 1.1,
    line: 0.03,
  };
};
/** What he works his dolls with, and the threads that go down from it. */
const cross = (x: number, y: number, a: number): Cut[] => {
  const at = (u: number, v: number): P2 => [
      x + u * Math.cos(a) - v * Math.sin(a),
      y + u * Math.sin(a) + v * Math.cos(a),
    ],
    bar = (w: number, h: number, u: number, v: number, z: number): Cut => ({
      shape: hard([at(u - w, v - h), at(u + w, v - h), at(u + w, v + h), at(u - w, v + h)]),
      top: '#ffd79a',
      low: '#c98a48',
      z,
      line: 0.028,
    });
  return [
    marks(
      [-0.26, 0, 0.26].map((u) => {
        const [p, q] = at(u, 0);
        return hard([
          [p - 0.011, q],
          [p + 0.011, q],
          [p + 0.011, q - 0.84],
          [p - 0.011, q - 0.84],
        ]);
      }),
      '#fff3dc',
      1.0,
    ),
    bar(0.05, 0.2, 0, 0.02, 1.04),
    bar(0.32, 0.05, 0, 0.0, 1.08),
  ];
};
const hips = (s: number, f: number, a: THREE.Vector3): [number, number, number] => [
  a.x + s * f * 0.34,
  a.y - f * 0.5,
  0.34,
];
const wave = (s: number, f: number, a: THREE.Vector3): [number, number, number] =>
  s > 0 ? [a.x + f * 0.5, a.y + f * 0.72, 0.16] : [a.x - f * 0.42, a.y - f * 0.6, 0.24];
/** Everybody in the pose they are known by. */
const COMPANY: Record<Member, (g: THREE.Group) => void> = {
  lodden: (g) => {
    stands(g, 'lodden', 'laugh', 1.12, { arms: wave, look: [0.1, 0], turn: -0.04 });
  },
  prikk: (g) => {
    stands(g, 'prikk', 'wow', 0.86, { x: -0.58, z: -0.7, suit: 1, y: FLOOR + 0.12, arms: up });
    stands(g, 'prikk', 'laugh', 0.86, { x: 0.6, z: -0.7, suit: 2, y: FLOOR + 0.12, arms: up });
    stands(g, 'prikk', 'glad', 1.3, { z: 0.3, arms: wave });
  },
  klump: (g) => {
    pan(stands(g, 'klump', 'smug', 0.92, { arms: hips }));
  },
  gele: (g) => {
    stands(g, 'gele', 'tease', 1.14, { arms: up });
  },
  flaks: (g) => {
    const p = somebody(g, 'flaks', 'laugh', {
      s: 0.98,
      y: -0.02,
      turn: 0.1,
      arms: (s, f, a) => [a.x + s * f * 0.5, a.y - f * 0.6, 0.2],
    });
    p.flapAmp = 0.8;
    p.flap = 1.1;
    for (let i = 0; i < 24; i++) p.update(1 / 60);
  },
  dusk: (g) => {
    const p = stands(g, 'dusk', 'smug', 0.86, {
        y: FLOOR + 0.02,
        arms: (s, f, a) => (s > 0 ? [0.5, 0.36, 0.26] : [a.x - f * 0.5, a.y - f * 0.35, 0.3]),
      }),
      l = makeLook('#f0487f', '#efdcc2', '#8a2f4f'),
      m = new THREE.Mesh(model('paraply').geo, skinMaterial(l));
    l.uPattern.value.set(5, 1, 1, 0);
    l.uLine.value *= 1.25;
    m.castShadow = true;
    m.position.set(0.5, 1.3, 0.2);
    m.rotation.set(-0.05, 0, 0.06);
    p.group.add(m);
  },
  blekk: (g) => {
    stands(g, 'blekk', 'blow', 0.98, { arms: up });
    g.add(
      flat(
        ...[
          { shape: disc(0.09, 0.78, -0.06, 22), top: '#3a2a78', low: '#1a1038', z: 1, line: 0.03 },
          { shape: disc(0.055, 0.92, 0.16, 18), top: '#3a2a78', low: '#1a1038', z: 1, line: 0.03 },
          { shape: disc(0.06, -0.86, 0.04, 18), top: '#3a2a78', low: '#1a1038', z: 1, line: 0.03 },
        ],
      ),
    );
  },
  slenga: (g) => {
    stands(g, 'slenga', 'laugh', 0.94, {
      arms: (s, f, a) => (s > 0 ? [a.x + f * 0.42, a.y + f * 0.42, 0.34] : [a.x - f * 0.3, a.y - f * 0.5, 0.36]),
      look: [0.5, 0.2],
    });
    tomato(g, 0.86, 0.72, 0.34, 0.8, 0.1);
  },
  abra: (g) => {
    stands(g, 'abra', 'smug', 0.78, {
      arms: (s, f, a) => (s > 0 ? [a.x + f * 0.55, a.y + f * 0.6, 0.2] : [a.x - f * 0.35, a.y - f * 0.4, 0.4]),
    });
    g.add(flat(gold(0.13, 0.8, 0.42, 1, 0.2), gold(0.08, 0.96, 0.12, 1, -0.2), gold(0.07, 0.62, 0.72, 1, 0.4)));
  },
  pysen: (g) => {
    stands(g, 'pysen', 'smug', 1.02, { arms: (s, f, a) => [s * 0.72, a.y - f * 0.16, 0.4] });
  },
  eskil: (g) => {
    const p = stands(g, 'eskil', 'laugh', 0.76, { arms: up, y: FLOOR });
    p.out.set(1);
    p.lid.set(1);
    p.bend.set(0.18);
    for (let i = 0; i < 40; i++) p.update(1 / 60);
  },
  aria: (g) => {
    const p = stands(g, 'aria', 'scream', 0.66, {
      look: [0.2, 0.7],
      arms: (s, f, a) => (s > 0 ? [a.x + f * 0.72, a.y + f * 0.3, 0.2] : [0.06, a.y - 0.05, 0.5]),
    });
    p.neck.set(0.5);
    for (let i = 0; i < 20; i++) p.update(1 / 60);
    g.add(
      flat(note(0.72, 0.62, 0.2, '#ffe27a', '#f0a030', 0.12), note(-0.74, 0.44, 0.15, '#ff9fc0', '#d8486a', -0.16)),
    );
  },
  tower: (g) => {
    for (let i = 0; i < 3; i++)
      stands(g, 'lodden', (['smug', 'laugh', 'wow'] as const)[i]!, 0.5, {
        suit: 1,
        y: FLOOR + i * 0.63,
        z: -i * 0.4,
        turn: [0, 0.05, -0.07][i]!,
        x: [0, 0, -0.03][i]!,
        arms: i < 2 ? (s) => [s * 0.62, 0.62, -0.1] : (s, f, a) => [a.x + s * f * 0.72, a.y + f * 0.24 * s, 0.15],
      });
  },
  kong: (g) => {
    stands(g, 'kong', 'laugh', 0.52, { arms: hips, look: [0, -0.1] });
  },
  snorre: (g) => {
    stands(g, 'snorre', 'smug', 0.6, { arms: (s, f, a) => [a.x + s * f * 0.5, a.y + f * 0.16, 0.42] });
    g.add(flat(...[-1, 1].flatMap((s) => cross(s * 0.6, 0.12, s * 0.12))));
  },
  lusken: (g) => {
    stands(g, 'lusken', 'laugh', 0.92, { arms: (s, f, a) => [s * 0.2, a.y - f * 0.18, 0.5], look: [0.3, 0] });
  },
};

const boards = (): THREE.Mesh => {
  const m = flat(
    {
      shape: hard([
        [-2.6, -0.72],
        [2.6, -0.72],
        [2.6, -1.7],
        [-2.6, -1.7],
      ]),
      top: '#e8a464',
      low: '#b0623a',
      z: -2,
      line: 0.04,
      lit: 0,
    },
    marks(
      [
        stroke(0, -0.84, 5, 0.014, 0, 0),
        stroke(0, -1.02, 5, 0.02, 0, 0),
        ...[-1.5, -0.86, -0.2, 0.42, 1.05, 1.6].map((x, i) => stroke(x, -0.93 - (i % 2) * 0.18, 0.17, 0.014, 1.57, 0)),
      ],
      '#7d3f26',
      -1.99,
    ),
  );
  return m;
};
const wings = (g: THREE.Object3D): void => {
  for (const s of [-1, 1]) {
    const m = flat(...drape(s, 0));
    m.position.set(s * 0.8, 0.08, 1.4);
    m.scale.set(0.82, 1.18, 1);
    g.add(m);
  }
};
/** A way through the air, in dots. */
const way = (l: P2[], c = '#ffffff'): Cut => ({
  shape: l.slice(1, -1).map(([x, y]) => disc(0.036, x, y, 18)),
  top: c,
  z: 0.9,
  line: 0.026,
  ink: '#3a1236',
  lit: 0,
});
const arc = (x0: number, x1: number, y: number, h: number, n = 7): P2[] =>
  Array.from({ length: n + 1 }, (_, i): P2 => {
    const k = i / n;
    return [x0 + (x1 - x0) * k, y + 4 * h * k * (1 - k)];
  });
const flameCut = (x: number, y: number, r: number, a: number, z: number): Cut[] =>
  (
    [
      [1, '#ff7a1c', '#e8321c'],
      [0.66, '#ffd23a', '#ff9a1e'],
      [0.36, '#fffbe0', '#ffe98a'],
    ] as const
  ).map(([k, top, low], i): Cut => {
    const f: P2[] = (
      [
        [0, -0.42],
        [0.4, -0.2],
        [0.44, 0.22],
        [0.26, 0.62],
        [0.22, 1.1],
        [0.02, 0.78],
        [-0.12, 1.36],
        [-0.28, 0.72],
        [-0.46, 0.92],
        [-0.46, 0.2],
        [-0.38, -0.22],
      ] as P2[]
    ).map(([u, v]) => {
      const q = r * k;
      return [x + (u * Math.cos(a) - v * Math.sin(a)) * q, y + (u * Math.sin(a) + v * Math.cos(a)) * q];
    });
    return { shape: soft(f, 4), top, low, z: z + i * 0.01, line: i ? 0 : 0.05, lit: 0, glow: true };
  });
const BILLS: Record<string, (g: THREE.Group) => void> = {
  cherry: (g) => {
    somebody(g, 'slenga', 'wow', {
      s: 0.92,
      x: -0.3,
      y: 0.02,
      suit: 0,
      turn: 0.1,
      look: [0.7, -0.1],
      splat: [0.1, -0.12, 0.55, 0.34],
      arms: up,
    });
    somebody(g, 'prikk', 'laugh', { s: 0.86, x: -0.92, y: -0.52, z: 0.8, look: [0.7, 0.2] });
    tomato(g, 0.86, 0.5, 0.5, 1, -0.2);
    tomato(g, 0.92, 0.84, 0.02, 1.1, 0.1);
    tomato(g, 1.0, 0.42, -0.44, 1.2, 0.2);
    g.add(
      flat(
        speed(
          [
            [0.9, 0.68, 0.32, 0.45],
            [1.24, 0.14, 0.3, 0.2],
            [0.86, -0.4, 0.32, 0.05],
          ],
          '#fff1c4',
        ),
      ),
    );
  },
  pie: (g) => {
    somebody(g, 'klump', 'ouch', {
      s: 0.86,
      x: -0.1,
      y: -0.12,
      suit: 1,
      splat: [0.02, 0.2, 0.62, 0.6],
      more: [[0.4, -0.25, 0.5, 0.26]],
      juice: '#fff3dc',
    });
    somebody(g, 'dusk', 'laugh', { s: 0.72, x: -0.98, y: -0.18, z: 0.4, turn: 0.16, look: [0.8, 0] });
    dish(g, 'pai', 1.55, 0.82, 0.3, 1.0, [1.0, 0.3, -0.35]);
    g.add(
      flat(
        speed(
          [
            [1.24, 0.62, 0.32, 0.7],
            [1.36, 0.36, 0.28, 0.6],
            [1.08, 0.76, 0.26, 0.8],
          ],
          '#ffffff',
        ),
        ...splat(0.17, 0.44, 0.56, 1.0).map((c) => ({ ...c, top: '#ffffff', low: '#ffe9cc', ink: '#3a1236' })),
        ...splat(0.11, 0.66, -0.36, 1.0).map((c) => ({ ...c, top: '#ffffff', low: '#ffe9cc', ink: '#3a1236' })),
      ),
    );
  },
  ice: (g) => {
    somebody(g, 'lodden', 'scream', { s: 0.98, x: 0, y: -0.02, suit: 1, frost: 0.72, arms: up });
    somebody(g, 'prikk', 'scared', { s: 0.82, x: -0.92, y: -0.46, z: 0.6, suit: 0, look: [0.8, 0.2] });
    dish(g, 'iskrem', 1.55, 0.98, 0.1, 0.9, [0.12, 0, 0.62]);
    g.add(
      flat(
        speed(
          [
            [1.34, 0.46, 0.3, 0.9],
            [1.14, 0.62, 0.26, 0.9],
          ],
          '#e8fbff',
        ),
        ...(
          [
            [-0.62, 0.46, 0.24, 0.3],
            [0.52, 0.62, 0.18, -0.4],
            [-0.44, -0.6, 0.2, 0.8],
            [0.58, -0.56, 0.26, -0.2],
          ] as const
        ).flatMap(([x, y, r, a]): Cut[] => [
          {
            shape: hard(
              Array.from({ length: 6 }, (_, i): P2 => {
                const k = a + (i / 6) * Math.PI * 2,
                  q = i % 3 === 0 ? r : r * 0.55;
                return [x + Math.cos(k) * q, y + Math.sin(k) * q];
              }),
            ),
            top: '#f2fdff',
            low: '#8fdcf4',
            z: 1.0,
            line: 0.035,
          },
        ]),
      ),
    );
  },
  melon: (g) => {
    dish(g, 'melon', 1.72, -0.12, -0.08, 0.2, [0.2, 0.5, 0.9]);
    somebody(g, 'prikk', 'scream', { s: 0.84, x: 0.86, y: 0.4, z: 0.5, turn: -0.7, suit: 0, arms: up });
    somebody(g, 'prikk', 'dizzy', { s: 0.8, x: 0.98, y: -0.44, z: 0.8, turn: 1.9, suit: 2, arms: up });
    somebody(g, 'lodden', 'wow', { s: 0.6, x: 0.44, y: 0.74, z: -0.4, turn: 0.5, suit: 1, arms: up });
    g.add(
      flat(
        speed(
          [
            [-1.08, 0.3, 0.42, 0],
            [-1.2, 0.02, 0.5, 0],
            [-1.1, -0.26, 0.42, 0],
            [-0.98, -0.5, 0.3, 0],
          ],
          '#fff1c4',
        ),
      ),
    );
  },
  chili: (g) => {
    g.add(flat(...flameCut(-0.52, -0.44, 0.56, 2.3, 0.0)));
    somebody(g, 'slenga', 'scream', { s: 0.9, x: 0.16, y: 0.18, turn: -0.82, look: [0.2, 0.8], arms: up });
    dish(g, 'chili', 1.3, 0.94, -0.36, 1.0, [0, 0, -0.5]);
    somebody(g, 'prikk', 'wow', { s: 0.7, x: -1.02, y: 0.46, z: -0.3, suit: 1, look: [0.8, -0.2] });
    g.add(
      flat(
        speed(
          [
            [-0.16, -0.66, 0.34, 0.7],
            [-0.84, 0.02, 0.34, 0.84],
            [-1.02, -0.36, 0.26, 0.75],
          ],
          '#fff1c4',
        ),
      ),
    );
  },
  bounce: (g) => {
    somebody(g, 'gele', 'ouch', { s: 0.86, x: -0.86, y: -0.42, suit: 1, z: 0.2 });
    somebody(g, 'klump', 'wow', { s: 0.6, x: 0.1, y: -0.34, suit: 1, look: [0.2, 0.9] });
    somebody(g, 'prikk', 'scared', { s: 0.84, x: 0.92, y: -0.46, z: 0.3, suit: 0, look: [-0.2, 0.9], arms: up });
    g.add(flat(way(arc(-0.86, 0.06, 0.14, 0.44, 9)), way(arc(0.1, 0.9, 0.3, 0.38, 8))));
    tomato(g, 1.12, 0.92, 0.26, 1.0, 0.1);
    g.add(
      flat(
        ...(
          [
            [-0.86, 0.1],
            [0.08, 0.28],
          ] as const
        ).map(([x, y]): Cut => ({ shape: star(0.15, x, y, 0.2), top: '#fff6c0', low: '#ffd23a', z: 1.0, line: 0.03 })),
      ),
    );
  },
  twice: (g) => {
    somebody(g, 'abra', 'dizzy', {
      s: 0.94,
      x: 0,
      y: -0.12,
      splat: [-0.26, 0.1, 0.55, 0.32],
      more: [[0.3, -0.02, 0.5, 0.3]],
    });
    somebody(g, 'prikk', 'laugh', { s: 0.72, x: -1.0, y: -0.5, z: 0.5, suit: 1, look: [0.8, 0.2] });
    tomato(g, 1.18, 0.78, 0.36, 1.0, -0.2);
    tomato(g, 1.18, 0.98, -0.28, 1.1, 0.2);
    g.add(
      flat(
        speed(
          [
            [1.24, 0.62, 0.34, 0.6],
            [1.4, -0.12, 0.26, 0.35],
            [1.06, 0.74, 0.26, 0.6],
          ],
          '#fff1c4',
        ),
        gold(0.17, -0.54, 0.62, 1, 0.2),
        gold(0.12, 0.42, 0.74, 1, -0.2),
      ),
    );
  },
};
/** Rays behind it all, from where it happens. */
function rays(d: CanvasRenderingContext2D, W: number, H: number, c: string): void {
  const lift = (k: number): string =>
      `#${new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#fff0c0' : '#2a0820'), Math.abs(k)).getHexString()}`,
    x = W * 0.5,
    y = H * 0.52;
  d.fillStyle = lift(0.34);
  d.fillRect(0, 0, W, H);
  d.fillStyle = lift(0.06);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1;
    d.beginPath();
    d.moveTo(x, y);
    d.arc(x, y, W, a, a + Math.PI / 16);
    d.fill();
  }
  const g = d.createRadialGradient(x, y, 0, x, y, W * 0.42);
  g.addColorStop(0, '#fff6d8c8');
  g.addColorStop(1, '#fff6d800');
  d.fillStyle = g;
  d.fillRect(0, 0, W, H);
}

/** What of a picture there is anything on. */
function inked(d: ImageData): [number, number, number, number] {
  let x0 = d.width,
    y0 = d.height,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < d.height; y++)
    for (let x = 0; x < d.width; x++)
      if (d.data[(y * d.width + x) * 4 + 3]! > 12) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
  return [x0, y0, x1, y1];
}
void (async () => {
  // ?png: not as webp. ?big: how large the ensemble is. ?only=troupe: nothing but them.
  const ask = new URLSearchParams(location.search),
    all = !ask.has('only'),
    CELL = Number(ask.get('cell') ?? 176),
    COLS = ACROSS,
    ROWS = Math.ceil(SHEET.length / COLS);
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(S, S);
  r.setClearColor(0, 0);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  initShared();
  // (There are no wings here: everything stands in the middle of the light.)
  lamps.uRound.value.set(0, 0, 1e6, 1e6);
  await loadModels([...CREATURES, ...PROPS, 'maane'], () => {});
  setDetail(false);
  const sheet = document.createElement('canvas'),
    c = sheet.getContext('2d')!;
  sheet.width = COLS * CELL;
  sheet.height = ROWS * CELL;
  c.imageSmoothingQuality = 'high';
  for (const [i, n] of all ? SHEET.entries() : []) {
    const scene = new THREE.Scene(),
      g = new THREE.Group(),
      cam = new THREE.PerspectiveCamera(16, 1, 0.1, 60);
    cam.position.set(0, 0, 1.06 / Math.tan((8 * Math.PI) / 180));
    scene.add(g);
    const key = new THREE.DirectionalLight('#ffffff', 1);
    key.position.set(-3, 6, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    scene.add(key);
    shared.uTime.value = 1;
    PICS[n]!(g);
    r.render(scene, cam);
    c.drawImage(r.domElement, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL);
  }
  // The ensemble and the dishes, large enough to stand in the spotlight.
  const BIG = Number(ask.get('big') ?? 320),
    L = BIG * 3,
    look = Object.assign(document.createElement('canvas'), { width: L, height: L }).getContext('2d', {
      willReadFrequently: true,
    })!;
  r.setSize(L, L);
  const cards = <T>(all: readonly T[], across: number, draw: (k: T, g: THREE.Group) => void): HTMLCanvasElement => {
    const on = document.createElement('canvas');
    on.width = across * BIG;
    on.height = Math.ceil(all.length / across) * BIG;
    all.forEach((k, i) => card(on.getContext('2d')!, i % across, Math.floor(i / across), (g) => draw(k, g)));
    return on;
  };
  function card(e: CanvasRenderingContext2D, col: number, row: number, draw: (g: THREE.Group) => void): void {
    e.imageSmoothingQuality = 'high';
    const scene = new THREE.Scene(),
      g = new THREE.Group(),
      cam = new THREE.PerspectiveCamera(16, 1, 0.1, 60);
    cam.position.set(0, 0.3, 1.7 / Math.tan((8 * Math.PI) / 180));
    scene.add(g);
    const key = new THREE.DirectionalLight('#ffffff', 1);
    key.position.set(-3, 6, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    scene.add(key);
    shared.uTime.value = 1;
    draw(g);
    r.render(scene, cam);
    // Whatever size they are, they fill the card, and stand on its lower edge.
    look.clearRect(0, 0, L, L);
    look.drawImage(r.domElement, 0, 0);
    const [x0, y0, x1, y1] = inked(look.getImageData(0, 0, L, L)),
      k = Math.min((BIG * 0.95) / (x1 - x0), (BIG * 0.95) / (y1 - y0)),
      w = (x1 - x0) * k,
      hh = (y1 - y0) * k;
    e.drawImage(r.domElement, x0, y0, x1 - x0, y1 - y0, (col + 0.5) * BIG - w / 2, (row + 0.975) * BIG - hh, w, hh);
  }
  const troupe = cards(TROUPE, ROW, (m, g) => COMPANY[m](g)),
    dishes = cards(DISH_IDS, SHELF, (k, g) => {
      put(g, perkIcon(k), 2.7, 0, 0.3, 0);
    });
  // The samples: the lower end of the closed curtain, where the two halves meet.
  const W = 176,
    H = 220,
    cloth = document.createElement('canvas'),
    d = cloth.getContext('2d')!;
  cloth.width = LOOKS.length * W;
  cloth.height = H;
  d.imageSmoothingQuality = 'high';
  r.setSize(W * 3, H * 3);
  if (all) {
    const scene = new THREE.Scene(),
      cu = new Curtain(),
      wide = 1.62,
      cam = new THREE.OrthographicCamera(-wide, wide, (wide * H) / W, (-wide * H) / W, 0.1, 40);
    cam.position.set(0, (wide * H) / W - 0.06, 12);
    scene.add(cu.group, new THREE.DirectionalLight('#ffffff', 1));
    cu.open.set(0);
    for (let i = 0; i < 60; i++) cu.update(1 / 60);
    for (let i = 0; i < LOOKS.length; i++) {
      cu.dress(i);
      cu.update(1 / 60);
      r.render(scene, cam);
      d.drawImage(r.domElement, i * W, 0, W, H);
    }
  }
  // … and of the slings, as one holds them.
  const arms = document.createElement('canvas'),
    f = arms.getContext('2d')!;
  arms.width = WEARS.length * W;
  arms.height = H;
  f.imageSmoothingQuality = 'high';
  if (all) {
    const scene = new THREE.Scene(),
      sling = new Sling(scene),
      wd = new World(1),
      high = 1.03,
      cam = new THREE.OrthographicCamera((-high * W) / H, (high * W) / H, high, -high, 0.1, 40),
      eye = V(0, VIEW.camY, 16);
    cam.position.set(0, 1.08, 20);
    scene.add(cam, new THREE.DirectionalLight('#ffffff', 1));
    wd.idle();
    for (let i = 0; i < WEARS.length; i++) {
      sling.dress(i);
      for (let t = 0; t < 2; t += 1 / 60) sling.update(1 / 60, wd, 0, 0, 5, 0, eye);
      r.render(scene, cam);
      const l = f.createRadialGradient((i + 0.5) * W, H * 0.44, 0, (i + 0.5) * W, H * 0.44, H * 0.62);
      l.addColorStop(0, '#c65a72');
      l.addColorStop(0.6, '#7d1f45');
      l.addColorStop(1, '#3d0d2c');
      f.fillStyle = l;
      f.fillRect(i * W, 0, W, H);
      f.drawImage(r.domElement, i * W, 0, W, H);
    }
  }
  // The posters, 8 to 5.
  const PW = 960,
    PH = 600,
    bills: Record<string, string> = {};
  r.setSize(PW * 2, PH * 2);
  for (const k of all ? LEADS : []) {
    const scene = new THREE.Scene(),
      g = new THREE.Group(),
      cam = new THREE.PerspectiveCamera(16, PW / PH, 0.1, 60);
    cam.position.set(0, 0, 1.02 / Math.tan((8 * Math.PI) / 180));
    scene.add(g);
    const key = new THREE.DirectionalLight('#ffffff', 1);
    key.position.set(-3, 6, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2, bottom: -2 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    scene.add(key);
    g.add(boards());
    wings(g);
    BILLS[k]!(g);
    r.render(scene, cam);
    const e = document.createElement('canvas'),
      x = e.getContext('2d')!;
    e.width = PW;
    e.height = PH;
    x.imageSmoothingQuality = 'high';
    rays(x, PW, PH, PERK_COLOUR[k]);
    x.drawImage(r.domElement, 0, 0, PW, PH);
    bills[k] = e.toDataURL(ask.has('png') ? 'image/png' : 'image/webp', 0.82);
  }
  Object.assign(window, {
    bills,
    names: SHEET,
    sheet: sheet.toDataURL(ask.has('png') ? 'image/png' : 'image/webp', 0.9),
    cloth: cloth.toDataURL(ask.has('png') ? 'image/png' : 'image/webp', 0.88),
    arms: arms.toDataURL(ask.has('png') ? 'image/png' : 'image/webp', 0.88),
    troupe: troupe.toDataURL(ask.has('png') ? 'image/png' : 'image/webp', 0.88),
    dishes: dishes.toDataURL(ask.has('png') ? 'image/png' : 'image/webp', 0.88),
    ready: true,
  });
})();
