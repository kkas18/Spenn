import * as THREE from 'three';
import { model, Prop } from '../actors/models';
import { looksWith, Made, madeMesh } from '../gfx/made';
import { LINE, Look, skinMaterial } from '../gfx/skin';
import { has, isDish } from '../sim/recipes';
import type { DishId, Food } from '../sim/types';

/** What each food looks like, how it is held up to be seen (tipped towards
 *  us, turned) and what colour it leaves behind. */
export interface Dish {
  prop: Prop;
  size: number;
  pose: [number, number];
  juice: string;
  crumbs?: string[];
  splat: number;
}
export const DISH: Record<Food, Dish> = {
  tomat: {
    prop: 'tomat',
    size: 1,
    pose: [0.42, 0.4],
    juice: '#ff4a2a',
    crumbs: ['#ffd98a', '#ff8a4a', '#5fb83a'],
    splat: 0.62,
  },
  cherry: {
    prop: 'tomat',
    size: 0.6,
    pose: [0.42, 0.4],
    juice: '#ff4a2a',
    crumbs: ['#ffd98a', '#ff8a4a'],
    splat: 0.4,
  },
  pai: {
    prop: 'pai',
    size: 1.05,
    pose: [0.95, 0.3],
    juice: '#fff0d2',
    crumbs: ['#d99a4a', '#b9742c', '#f2c98a'],
    splat: 0.86,
  },
  iskrem: {
    prop: 'iskrem',
    size: 0.95,
    pose: [0.12, 0],
    juice: '#ff9fce',
    crumbs: ['#e0a85a', '#c98a3c'],
    splat: 0.62,
  },
  melon: {
    prop: 'melon',
    size: 1.0,
    pose: [0.2, 0.5],
    juice: '#ff4a5a',
    crumbs: ['#2f8f3a', '#1c1420', '#9be06a'],
    splat: 0.95,
  },
  chili: { prop: 'chili', size: 1.0, pose: [0, 0], juice: '#ff7414', splat: 0.55 },
  rakett: { prop: 'tomat', size: 0.8, pose: [0, 0], juice: '#ffd23a', splat: 0.45 },
  gull: {
    prop: 'tomat',
    size: 1.14,
    pose: [0.42, 0.4],
    juice: '#ffc21f',
    crumbs: ['#fff3b0', '#ffd84a', '#ff9d2e'],
    splat: 0.8,
  },
  puffs: { prop: 'puffs', size: 0.8, pose: [0.42, 0.3], juice: '#fff0d2', crumbs: ['#e6a349', '#c9812f'], splat: 0.55 },
  scoops: { prop: 'scoops', size: 0.8, pose: [0.2, 0], juice: '#ff9ccb', crumbs: ['#dd9b4c', '#8fe6f2'], splat: 0.5 },
  salad: {
    prop: 'salad',
    size: 0.92,
    pose: [0.12, 0.25],
    juice: '#ff5a5e',
    crumbs: ['#2f9a3e', '#ff9a2e', '#9be06a'],
    splat: 0.5,
  },
  salsa: { prop: 'salsa', size: 0.86, pose: [0, 0.2], juice: '#f2381a', crumbs: ['#f3b737', '#4fb53a'], splat: 0.5 },
  icecake: {
    prop: 'icecake',
    size: 1.0,
    pose: [0.6, 0.2],
    juice: '#a9ecf4',
    crumbs: ['#ff8fc2', '#fff8ec', '#ff7ab8'],
    splat: 0.86,
  },
  roll: {
    prop: 'roll',
    size: 0.95,
    pose: [0.05, 0.3],
    juice: '#ff7a94',
    crumbs: ['#f7cf78', '#cf8436', '#fff6e6'],
    splat: 0.95,
  },
  pizza: {
    prop: 'pizza',
    size: 1.1,
    pose: [1.05, 0.2],
    juice: '#ff6a22',
    crumbs: ['#ffd65a', '#dd9240', '#3fa038'],
    splat: 0.86,
  },
  sorbet: {
    prop: 'sorbet',
    size: 0.98,
    pose: [0.45, 0.2],
    juice: '#ff9fae',
    crumbs: ['#7cc653', '#eefac0', '#4a1c22'],
    splat: 0.95,
  },
  alaska: { prop: 'alaska', size: 0.92, pose: [0.1, 0], juice: '#ffb04a', crumbs: ['#dd9b4c', '#fff3da'], splat: 0.62 },
  grill: {
    prop: 'grill',
    size: 0.98,
    pose: [0.05, 0.3],
    juice: '#ff5a2a',
    crumbs: ['#2f9a3e', '#7a2414', '#2a1420'],
    splat: 0.95,
  },
};
const paint = new Map<string, THREE.ShaderMaterial>();
/** Everything that is not alive wears the same paint; what belongs to a figure is given its card. */
function coat(p: Prop | null, of: Look | null, line: number, own = 0): THREE.ShaderMaterial {
  const make = (): THREE.ShaderMaterial => {
    const l = looksWith(of, line);
    l.uOwn.value = own;
    if (p === 'melon') {
      l.uA.value.set('#7cc653');
      l.uB.value.set('#7cc653');
      l.uC.value.set('#1f6b34');
      l.uPattern.value.set(4, 1, 9, 0);
    }
    // (Its lamp is out.)
    if (p === 'mikrofon') l.uA.value.set('#5d2430');
    if (p === 'sprettert') {
      l.uA.value.set('#b06a30');
      l.uC.value.set('#7f4720');
      l.uPattern.value.set(8, 1, 1, 0);
    }
    return skinMaterial(l);
  };
  if (of) return make();
  const k = `${p === 'melon' || p === 'sprettert' || p === 'mikrofon' ? p : ''}${line}${own}`;
  let m = paint.get(k);
  if (!m) paint.set(k, (m = make()));
  return m;
}
/** Turned first and tipped after, so `rotation.z` always spins it in the picture. */
export function propMesh(p: Prop, shadow = true, of: Look | null = null, line = LINE * 0.85): THREE.Mesh {
  const m = new THREE.Mesh(model(p).geo, coat(p, of, line));
  m.castShadow = shadow;
  m.rotation.order = 'ZXY';
  return m;
}

/** The bun with so many bites out of it. */
export const bitten = (n: number): Prop => (n <= 0 ? 'bolle' : n === 1 ? 'bolle1' : 'bolle2');

/** The same on its way through the air: seen in its own light, as what is thrown is. */
export function flyingBun(n: number): THREE.Mesh {
  const m = propMesh(bitten(n));
  m.material = coat(null, null, LINE * 0.85, 1);
  return m;
}

/** The golden tomato: the same one, with everything that is red on it in gold. */
let gold: THREE.BufferGeometry | null = null;
function goldGeo(): THREE.BufferGeometry {
  if (gold) return gold;
  const src = model('tomat').geo,
    g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
  g.setIndex(src.index);
  g.boundingSphere = src.boundingSphere!.clone();
  const t = src.getAttribute('_tint').clone() as THREE.BufferAttribute;
  for (let i = 0; i < t.count; i++) {
    const r = t.getX(i),
      q = t.getY(i);
    if (r > q * 1.25) t.setXYZ(i, Math.min(1, r * 1.08), Math.min(1, 0.52 * r + 0.42 * q + 0.16), t.getZ(i) * 0.55);
  }
  g.setAttribute('_tint', t);
  return (gold = g);
}
/** The firework: a paper rocket with a star on its nose. */
let rocket: THREE.BufferGeometry | null = null;
function rocketGeo(): THREE.BufferGeometry {
  if (rocket) return rocket;
  const tube = (a: number, b: number, y0: number, y1: number): THREE.BufferGeometry =>
      new THREE.CylinderGeometry(b, a, y1 - y0, 18, 1).translate(0, (y0 + y1) / 2, 0),
    m = new Made();
  for (let i = 0; i < 4; i++)
    m.add(tube(0.1, 0.1, -0.24 + i * 0.095, -0.145 + i * 0.095), i % 2 ? '#fff6ea' : '#ff3f6d');
  m.add(tube(0.135, 0.0, 0.14, 0.37), '#ffce3a').add(tube(0.125, 0.125, -0.28, -0.24), '#ffce3a');
  for (const s of [1, -1])
    m.add(new THREE.BoxGeometry(0.12, 0.17, 0.03).rotateZ(s * 0.35).translate(s * 0.13, -0.22, 0), '#3fc7e8');
  return (rocket = m.geo());
}
export const rocketMesh = (of: Look | null = null): THREE.Mesh =>
  madeMesh(rocketGeo(), { of, line: LINE * 0.85, gloss: 0.4 });
/** Of those that are thrown three at a time, no two need be the same: three flavours, three kinds of fruit. What is
 *  painted in the first colour of a pair is painted in the second instead. */
const OTHERS: Partial<Record<Food, [string, string][][]>> = {
  scoops: [[['#ff9ccb', '#8fe6d2']], [['#ff9ccb', '#ffe08a']]],
  salad: [
    [
      ['#ff4a5e', '#ff9a24'],
      ['#e9f7b4', '#fff0c4'],
      ['#2f9a3e', '#f27a12'],
      ['#2a1420', '#ffc46a'],
    ],
    [
      ['#ff4a5e', '#8fd63e'],
      ['#e9f7b4', '#cdf08a'],
      ['#2f9a3e', '#8a5a2c'],
      ['#2a1420', '#2f4a14'],
    ],
  ],
};
const sorts = new Map<string, THREE.BufferGeometry>();
/** The same shape in other colours. (They lie squared in the model: see `srgbish` in art/build.py.) */
function sortOf(f: Food, i: number): THREE.BufferGeometry {
  const src = model(DISH[f].prop).geo,
    to = OTHERS[f]?.[(i % 3) - 1];
  if (!to) return src;
  const k = `${f}${i % 3}`;
  let g = sorts.get(k);
  if (g) return g;
  g = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a);
  g.setIndex(src.index);
  g.userData = src.userData;
  g.boundingSphere = src.boundingSphere!.clone();
  const c = src.getAttribute('_tint').clone() as THREE.BufferAttribute,
    rgb = (s: string): number[] => new THREE.Color(s).toArray().map(Math.sqrt),
    list = to.map((q) => q.map(rgb) as [number[], number[]]);
  for (let v = 0; v < c.count; v++) {
    const at = [c.getX(v), c.getY(v), c.getZ(v)],
      hit = list.find(([a]) => a.every((x, j) => Math.abs(x - at[j]!) < 0.02));
    if (hit) c.setXYZ(v, hit[1][0]!, hit[1][1]!, hit[1][2]!);
  }
  g.setAttribute('_tint', c);
  sorts.set(k, g);
  return g;
}
/** A dish, or one of the three of them. */
export function dishMesh(f: DishId, i = 0, shadow = true, of: Look | null = null): THREE.Mesh {
  const m = propMesh(DISH[f].prop, shadow, of);
  m.geometry = sortOf(f, i);
  return m;
}
export function foodMesh(f: Food, of: Look | null = null, i = 0): THREE.Mesh {
  const D = DISH[f],
    m = f === 'rakett' ? rocketMesh(of) : isDish(f) ? dishMesh(f, i, true, of) : propMesh(D.prop, true, of);
  if (f === 'gull') m.geometry = goldGeo();
  m.scale.setScalar(D.size);
  m.rotation.set(D.pose[0], D.pose[1], 0, 'ZXY');
  return m;
}
/** What lies in the sling: three together of what is thrown three at a time. (Its size is that of a single one, and nothing in it
 *  throws a shadow.) */
export function handful(f: Food): THREE.Object3D {
  if (!has(f, 'cherry')) {
    const m = foodMesh(f);
    m.castShadow = false;
    return m;
  }
  const g = new THREE.Group(),
    r = model(DISH[f].prop).geo.boundingSphere!.radius;
  [
    [-0.42, -0.24, 0.1],
    [0.42, -0.24, 0.16],
    [0, 0.4, 0],
  ].forEach(([x, y, z], i) => {
    const m = foodMesh(f, null, i);
    m.castShadow = false;
    m.scale.setScalar(0.74);
    m.position.set(x! * r, y! * r, z! * r);
    m.rotation.y += (i - 1) * 0.35;
    g.add(m);
  });
  return g;
}
/** The same in the air: seen as clearly in the dark over the front seats as on the stage. */
export function flyMesh(f: Food, i = 0): THREE.Mesh {
  const m = foodMesh(f, null, i);
  if (f === 'rakett') (m.material as THREE.ShaderMaterial).uniforms.uOwn!.value = 1;
  else m.material = coat(DISH[f].prop, null, LINE * 0.85, 1);
  return m;
}
