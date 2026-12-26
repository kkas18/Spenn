import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { model } from '../actors/models';
import { type Cut, paintMaterial, saw } from '../gfx/boards';
import { LINE, makeLook, skinMaterial } from '../gfx/skin';
import { disc, hard, heap, lolly, marks, mushroom, type P2, rect, soft, star, stroke } from '../gfx/shapes';

/** What the sling is made of. The first is the one everybody has; the others one is given on tour, one in each place, in the
 *  order the places lie along the road. They all shoot alike: it is only a matter of what one likes to hold. */
interface Wear {
  /** The wood, and what runs in it. */ wood: readonly [string, string];
  /** Which print that is (see skin.ts), and how close. */ print?: readonly [number, number];
  /** It is not wood at all: it shines. */ metal?: boolean;
  yarn: string;
  /** (Rings of iron.) */ rings?: boolean;
  /** Where it has been sawn off. */ ends: string;
  grip: readonly [string, string];
  rubber: string;
  /** What the food lies in: from above, from below, and the stitches. */ hide: readonly [string, string, string];
  /** What hangs on it, seen from the front; the middle of the fork is at 0, 0. */ on?: () => Cut[];
}

const at = (l: Cut[], x: number, y: number, z = 0): Cut[] =>
  l.map((c) => ({ ...c, x: (c.x ?? 0) + x, y: (c.y ?? 0) + y, z: (c.z ?? 0) + z }));
/** In front of the branch. */ const F = 0.07;

/** Small flags on a string from arm to arm. */
function bunting(): Cut[] {
  const L: P2 = [-0.44, 0.52],
    R: P2 = [0.44, 0.52],
    on = (u: number): P2 => [L[0] + (R[0] - L[0]) * u, L[1] - 0.23 * 4 * u * (1 - u)],
    top = Array.from({ length: 13 }, (_, i) => on(i / 12)),
    out: Cut[] = [
      {
        shape: hard([
          ...top.map(([x, y]): P2 => [x, y + 0.014]),
          ...[...top].reverse().map(([x, y]): P2 => [x, y - 0.014]),
        ]),
        top: '#fff3dc',
        z: F,
        line: 0.014,
        lit: 0,
      },
    ];
  ['#e63950', '#ffc53a', '#2f8fe0', '#58b84e', '#f0589e'].forEach((c, i) => {
    const u = (i + 0.72) / 5.44,
      [x0, y0] = on(u - 0.066),
      [x1, y1] = on(u + 0.066);
    out.push({
      shape: hard([
        [x0, y0],
        [x1, y1],
        [(x0 + x1) / 2 + 0.006 * (i - 2), (y0 + y1) / 2 - 0.17],
      ]),
      top: c,
      z: F + 0.006 + 0.002 * i,
      line: 0.014,
    });
  });
  return out;
}
/** A hat from the party, on one ear. */
const partyHat = (): Cut[] => [
  {
    shape: soft(
      [
        [-0.155, 0],
        [0, -0.028],
        [0.155, 0],
        [0.015, 0.33],
        [-0.015, 0.33],
      ],
      3,
    ),
    top: '#ffc53a',
    low: '#f08a2a',
    line: 0.02,
  },
  marks([stroke(-0.01, 0.075, 0.25, 0.04, 0.1, -0.12), stroke(0, 0.19, 0.15, 0.032, 0.1, -0.12)], '#e63950', 0.008),
  { shape: disc(0.058, 0, 0.345, 18), top: '#fff6ea', low: '#ffd3e2', z: 0.012, line: 0.016 },
];
const leaf = (x: number, y: number, l: number, turn: number, z: number): Cut[] => [
  { shape: stroke(x, y, l, l * 0.46, turn, 0.12), top: '#8fd64a', low: '#3f8f3c', z, line: 0.017 },
  marks([stroke(x, y, l * 0.7, l * 0.05, turn, 0.12)], '#2f7236', z + 0.006),
];
/** Moss: it grows where the sun never comes. */
const moss = (x: number, y: number, r: number, turn: number): Cut[] => {
  const on = (u: number, q: number): [number, number, number] => [x + u * Math.cos(turn), y + u * Math.sin(turn), q];
  return [
    {
      shape: heap([on(-r * 0.95, r * 0.42), on(-r * 0.3, r * 0.6), on(r * 0.4, r * 0.52), on(r, r * 0.36)], 60),
      ...{ top: '#93cc46', low: '#4e8f35', z: F - 0.004, line: 0.015 },
    },
    marks([disc(r * 0.1, x - r * 0.3, y + r * 0.16, 10), disc(r * 0.08, x + r * 0.42, y + r * 0.1, 10)], '#d6f08a', F),
  ];
};
/** The bark of a birch. */
const bark = (): Cut =>
  marks(
    [
      ...[
        stroke(-0.5, 0.66, 0.12, 0.03, 0.15, 0),
        stroke(-0.41, 0.42, 0.1, 0.026, 0.35, 0),
        stroke(0.47, 0.6, 0.11, 0.028, -0.2, 0),
      ],
      ...[
        stroke(0.29, 0.21, 0.1, 0.026, -0.55, 0),
        stroke(-0.06, -0.12, 0.13, 0.03, 0.05, 0),
        stroke(0.05, -0.36, 0.11, 0.026, -0.04, 0),
      ],
    ],
    '#4a3a40',
    F - 0.012,
  );
/** A ring of so many pieces, by turns in the one colour and the other. */
function ring(r: number, w: number, a: string, b: string, z: number): Cut[] {
  const arc = (u: number, v: number, o: number, i: number): THREE.Shape => {
      const n = 12,
        p = (k: number, q: number): P2 => {
          const h = (u + (v - u) * (k / n)) * Math.PI * 2;
          return [Math.cos(h) * q, Math.sin(h) * q];
        };
      return hard([
        ...Array.from({ length: n + 1 }, (_, k) => p(k, o)),
        ...Array.from({ length: n + 1 }, (_, k) => p(n - k, i)),
      ]);
    },
    whole = disc(r, 0, 0, 40);
  whole.holes.push(new THREE.Path(disc(r - w, 0, 0, 32).getPoints(1)));
  return [
    { shape: whole, top: a, low: '#d8c6bd', z, line: 0.02 },
    marks(
      [0, 1, 2, 3].map((i) => arc(i / 4 + 0.065, i / 4 + 0.185, r - 0.004, r - w + 0.004)),
      b,
      z + 0.006,
    ),
    marks([stroke(-r * 0.6, r * 0.62, r * 0.6, 0.02, 0.76, 0.16)], '#ffffff', z + 0.01),
  ];
}
/** A lamp on the brow, for going down. */
const lamp = (): Cut[] => [
  { shape: rect(0.36, 0.06, 0, -0.03), top: '#6b4a34', low: '#432c22', z: F, line: 0.016 },
  { shape: disc(0.165, 0, 0, 36), top: '#ffcf5a', low: '#b8742a', z: F + 0.01, line: 0.022 },
  { shape: disc(0.112, 0, 0, 32), top: '#fff7cf', low: '#ffe27a', z: F + 0.018, line: 0.012, lit: 0, glow: true },
  marks([stroke(-0.035, 0.05, 0.09, 0.024, 0.7, 0.2)], '#ffffff', F + 0.026),
];
const bolt = (x: number, y: number): Cut[] => [
  { shape: disc(0.034, x, y, 14), top: '#d5dbe6', low: '#7d869a', z: F, line: 0.013 },
  marks([stroke(x, y, 0.036, 0.01, 0.6, 0)], '#4a5064', F + 0.005),
];
/** A sweet in its paper. */
const sweet = (x: number, y: number, turn: number, a: string, b: string): Cut[] => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    p = (u: number, v: number): P2 => [x + u * c - v * s, y + u * s + v * c],
    ear = (d: number): THREE.Shape =>
      hard([p(d * 0.075, 0.018), p(d * 0.19, 0.085), p(d * 0.155, 0), p(d * 0.19, -0.085), p(d * 0.075, -0.018)]);
  return [
    { shape: [ear(1), ear(-1)], top: a, low: b, z: F, line: 0.015 },
    { shape: disc(0.098, x, y, 26), top: a, low: b, z: F + 0.008, line: 0.017 },
    marks([stroke(x, y - 0.004, 0.17, 0.05, turn + 1.1, 0.12)], '#fff6ee', F + 0.014),
  ];
};
const moon = (r: number): THREE.Shape => {
  const o = Array.from({ length: 21 }, (_, i): P2 => {
      const a = Math.PI * (0.36 + (i / 20) * 1.28);
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
    n = Array.from({ length: 17 }, (_, i): P2 => {
      const a = Math.PI * (1.52 - (i / 16) * 1.04);
      return [r * 0.42 + Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.82];
    });
  return hard([...o, ...n]);
};
/** A stone in its setting. */
const gem = (x: number, y: number, r: number, a: string, b: string): Cut[] => {
  const n = 8,
    p = (q: number, t = 0): P2[] =>
      Array.from({ length: n }, (_, i): P2 => {
        const h = ((i + 0.5 + t) / n) * Math.PI * 2;
        return [x + Math.cos(h) * q, y + Math.sin(h) * q];
      });
  return [
    { shape: disc(r * 1.3, x, y, 28), top: '#fff0a0', low: '#d98a1c', z: F, line: 0.016 },
    { shape: hard(p(r)), top: a, low: b, z: F + 0.008, line: 0.014, lit: 0 },
    marks([hard(p(r * 0.52))], a, F + 0.014),
    marks([stroke(x - r * 0.3, y + r * 0.42, r * 0.62, r * 0.16, 0.5, 0.1)], '#ffffff', F + 0.018),
  ];
};
/** Three points of a crown, on the end of an arm. */
const crown = (x: number, y: number, turn: number): Cut[] => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    p = (u: number, v: number): P2 => [x + u * c - v * s, y + u * s + v * c];
  return [
    {
      shape: hard([
        p(-0.13, 0),
        p(-0.17, 0.17),
        p(-0.075, 0.095),
        p(0, 0.21),
        p(0.075, 0.095),
        p(0.17, 0.17),
        p(0.13, 0),
      ]),
      top: '#ffe27a',
      low: '#e39a22',
      z: F - 0.01,
      line: 0.018,
    },
    {
      shape: [disc(0.03, ...p(-0.17, 0.185), 12), disc(0.034, ...p(0, 0.228), 12), disc(0.03, ...p(0.17, 0.185), 12)],
      top: '#ff5a78',
      low: '#b81a44',
      z: F,
      line: 0.012,
    },
  ];
};

export const WEARS: readonly Wear[] = [
  {
    wood: ['#b06a30', '#7f4720'],
    ...{ yarn: '#f3e6cf', ends: '#e2b277', grip: ['#c22f3a', '#d94650'], rubber: '#e0442f' },
    hide: ['#a8622f', '#743a1c', '#f0c48a'],
  },
  {
    wood: ['#f4ead8', '#8a7466'],
    ...{ yarn: '#e63950', ends: '#f0c890', grip: ['#e63950', '#fff0d8'], rubber: '#2f8fe0' },
    hide: ['#ffc53a', '#d9801f', '#fff6e0'],
    on: () => [bark(), ...bunting(), ...at(partyHat(), 0.565, 1.04, F)],
  },
  {
    wood: ['#8a6a48', '#553c2a'],
    ...{ yarn: '#7fb548', ends: '#d8bd8c', grip: ['#4f8a3c', '#6fa84a'], rubber: '#9bcf4a' },
    hide: ['#6f9a48', '#3f6a34', '#d9ec9a'],
    on: () => [
      ...moss(-0.31, 0.24, 0.15, 0.72),
      ...moss(0.46, 0.5, 0.12, 1.15),
      ...moss(-0.05, -0.36, 0.1, 0.06),
      ...at(mushroom(0.33), 0.03, 0.08, F),
      ...at(mushroom(0.19, 0, 0, '#ffb13a', '#c9661f'), -0.17, 0.12, F - 0.01),
      ...leaf(0.66, 1.16, 0.25, 0.7, F - 0.02),
      ...leaf(0.45, 1.19, 0.23, 2.2, F - 0.014),
    ],
  },
  {
    wood: ['#c9a270', '#8f6a42'],
    ...{ yarn: '#fff6e4', ends: '#f0d9ae', grip: ['#2f6fb8', '#fff3e0'], rubber: '#2f6fb8' },
    hide: ['#f6f0e2', '#b9c3cc', '#2f6fb8'],
    on: () => [
      {
        shape: [stroke(-0.13, 0.35, 0.36, 0.03, 0.62, -0.05), stroke(0.13, 0.35, 0.36, 0.03, -0.62, -0.05)],
        top: '#fff0cf',
        low: '#d9b98a',
        z: F,
        line: 0.014,
        lit: 0,
      },
      ...at(ring(0.205, 0.1, '#fff6ee', '#e63950', F + 0.01), 0, 0.2),
    ],
  },
  {
    wood: ['#6a4a38', '#3f2a22'],
    ...{ yarn: '#aab4c6', rings: true, ends: '#c39a6a', grip: ['#f2b632', '#4a3830'], rubber: '#ffb42e' },
    hide: ['#8b95a8', '#4f586c', '#f2e2b0'],
    on: () => [...lamp(), ...bolt(-0.4, 0.38), ...bolt(0.4, 0.38), ...bolt(0.02, -0.33)],
  },
  {
    wood: ['#fff3ee', '#f0405c'],
    print: [9, 15],
    ...{ yarn: '#7fdcc6', ends: '#ffd9e2', grip: ['#7fdcc6', '#e8fff6'], rubber: '#ff6fb0' },
    hide: ['#8a4a34', '#532619', '#ffd3a8'],
    on: () => [
      ...at(lolly(0.06, 0.15, '#fff0a8', '#ff8f3a'), 0, -0.07, F),
      ...sweet(-0.575, 1.13, 0.35, '#b98cf0', '#7a4fc4'),
      ...sweet(0.575, 1.13, -0.35, '#ffd23a', '#f0922a'),
    ],
  },
  {
    wood: ['#c3cee6', '#8e9cc4'],
    metal: true,
    ...{ yarn: '#4a55a8', ends: '#eef4ff', grip: ['#343f8f', '#5f6cc8'], rubber: '#62e0f4' },
    hide: ['#e6ecfa', '#97a5cc', '#4a55a8'],
    on: () => [
      { shape: moon(0.2), x: 0.05, y: 0.2, top: '#ffe89a', low: '#f0b040', z: F, line: 0.02 },
      { shape: star(0.082, 0.1, 0.2, 0.2), top: '#fff8dc', low: '#ffd76a', z: F + 0.01, line: 0.014 },
      { shape: star(0.15, -0.575, 1.13, 0.15), top: '#ffe27a', low: '#f0a02e', z: F, line: 0.018 },
      { shape: star(0.15, 0.575, 1.13, -0.15), top: '#ffe27a', low: '#f0a02e', z: F, line: 0.018 },
      marks([star(0.036, -0.34, 0.24, 0.3), star(0.028, 0.46, 0.5, 0), star(0.032, 0.04, -0.3, 0.2)], '#ffffff', F),
    ],
  },
  {
    wood: ['#ffc83a', '#d98a1c'],
    metal: true,
    ...{ yarn: '#fff6ea', ends: '#fff0a0', grip: ['#6a2c91', '#8b48b8'], rubber: '#d3213f' },
    hide: ['#8440ad', '#4c1c70', '#ffd76a'],
    on: () => [
      ...gem(0, 0.03, 0.125, '#ff5a78', '#b0123c'),
      ...gem(-0.335, 0.285, 0.06, '#5ad0f4', '#1f78b8'),
      ...gem(0.335, 0.285, 0.06, '#7fe07a', '#238a48'),
      ...crown(-0.56, 1.045, 0.06),
      ...crown(0.56, 1.045, -0.06),
    ],
  },
];

const lin = (c: string): [number, number, number] =>
    new THREE.Color(c).toArray().map((x) => Math.sqrt(x)) as [number, number, number],
  YARN = lin('#f3e6cf'),
  ENDS = lin('#e2b277'),
  RED = [lin('#c22f3a'), lin('#d94650')] as const,
  made = new Map<number, { geo: THREE.BufferGeometry; coat: THREE.ShaderMaterial; on: THREE.BufferGeometry | null }>();
/** The same branch, painted: what is wood on the model takes the colour of the look, and everything that is wound round it is
 *  told by the colour it had. */
export function wear(i: number): {
  geo: THREE.BufferGeometry;
  coat: THREE.ShaderMaterial;
  on: THREE.BufferGeometry | null;
} {
  const old = made.get(i);
  if (old) return old;
  const W = WEARS[i]!,
    src = model('sprettert').geo,
    geo = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) geo.setAttribute(k, a);
  geo.setIndex(src.index);
  geo.boundingSphere = src.boundingSphere!.clone();
  const t = src.getAttribute('_tint').clone() as THREE.BufferAttribute,
    m = src.getAttribute('_mask'),
    lock = src.getAttribute('_lock').clone() as THREE.BufferAttribute,
    to = [lin(W.yarn), lin(W.ends), lin(W.grip[0]), lin(W.grip[1])],
    were = [YARN, ENDS, RED[0], RED[1]];
  for (let k = 0; k < t.count; k++) {
    if (m.getX(k) + m.getY(k) + m.getZ(k) > 0.5) {
      if (W.metal) lock.setW(k, 0);
      continue;
    }
    const c = [t.getX(k), t.getY(k), t.getZ(k)];
    let best = 9,
      j = 0;
    were.forEach((w, n) => {
      const d = Math.hypot(c[0]! - w[0], c[1]! - w[1], c[2]! - w[2]);
      if (d < best) [best, j] = [d, n];
    });
    t.setXYZ(k, ...to[j]!);
    if (j === 0 && W.rings) lock.setW(k, 0);
  }
  geo.setAttribute('_tint', t);
  geo.setAttribute('_lock', lock);
  const look = makeLook(W.wood[0], W.wood[0], W.wood[1], LINE * 0.85),
    [kind, close] = W.print ?? [8, 1];
  look.uPattern.value.set(W.metal ? 0 : kind, W.metal ? 0 : 1, close, 0);
  const on = W.on ? mergeGeometries(W.on().map(saw)) : null,
    out = { geo, coat: skinMaterial(look), on };
  made.set(i, out);
  return out;
}
/** What hangs on it. */
export function trinkets(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), paintMaterial());
  m.receiveShadow = false;
  m.visible = false;
  return m;
}
