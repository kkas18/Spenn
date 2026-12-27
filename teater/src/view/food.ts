import * as THREE from 'three';
import { model, Prop } from '../actors/models';
import { looksWith, Made, madeMesh } from '../gfx/made';
import { LINE, Look, skinMaterial } from '../gfx/skin';
import type { Food } from '../sim/types';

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
    if (p === 'sprettert') {
      l.uA.value.set('#b06a30');
      l.uC.value.set('#7f4720');
      l.uPattern.value.set(8, 1, 1, 0);
    }
    return skinMaterial(l);
  };
  if (of) return make();
  const k = `${p === 'melon' || p === 'sprettert' ? p : ''}${line}${own}`;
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
export function foodMesh(f: Food, of: Look | null = null): THREE.Mesh {
  const D = DISH[f],
    m = f === 'rakett' ? rocketMesh(of) : propMesh(D.prop, true, of);
  if (f === 'gull') m.geometry = goldGeo();
  m.scale.setScalar(D.size);
  m.rotation.set(D.pose[0], D.pose[1], 0, 'ZXY');
  return m;
}
/** The same in the air: seen as clearly in the dark over the front seats as on the stage. */
export function flyMesh(f: Food): THREE.Mesh {
  const m = foodMesh(f);
  if (f === 'rakett') (m.material as THREE.ShaderMaterial).uniforms.uOwn!.value = 1;
  else m.material = coat(DISH[f].prop, null, LINE * 0.85, 1);
  return m;
}
