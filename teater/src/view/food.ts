import * as THREE from 'three';
import { model, Prop } from '../actors/models';
import { makeLook, skinMaterial } from '../gfx/skin';
import type { Food } from '../sim/types';

/** What each food looks like and what colour it leaves behind. */
export interface Dish { prop: Prop; size: number; juice: string; crumbs?: string[]; splat: number; lens: string }
export const DISH: Record<Food, Dish> = {
  tomat: { prop: 'tomat', size: 1, juice: '#ff3f1a', crumbs: ['#ffd98a', '#ff7a4a', '#5fb83a'], splat: 0.62, lens: '#ff3f1a' },
  cherry: { prop: 'tomat', size: 0.60, juice: '#ff4a20', crumbs: ['#ffd98a', '#ff7a4a'], splat: 0.40, lens: '#ff4a20' },
  pai: { prop: 'pai', size: 1.05, juice: '#fff0d2', crumbs: ['#d99a4a', '#b9742c', '#f2c98a'], splat: 0.86, lens: '#fff0d2' },
  iskrem: { prop: 'iskrem', size: 0.95, juice: '#ff9fce', crumbs: ['#e0a85a', '#c98a3c'], splat: 0.62, lens: '#ff9fce' },
  melon: { prop: 'melon', size: 1.0, juice: '#ff4a5a', crumbs: ['#2f8f3a', '#1c1420', '#9be06a'], splat: 0.95, lens: '#ff4a5a' },
  chili: { prop: 'chili', size: 1.0, juice: '#ff5a14', splat: 0.55, lens: '#ff5a14' },
  rakett: { prop: 'tomat', size: 0.8, juice: '#ffd23a', splat: 0.45, lens: '#ffd23a' },
};
let mat: THREE.MeshStandardMaterial | null = null;
/** Everything that is not alive wears the same paint. */
export const propMaterial = (): THREE.MeshStandardMaterial => (mat ??= skinMaterial(makeLook('#fff', '#fff', '#fff')));
let rind: THREE.MeshStandardMaterial | null = null;
const melonMaterial = (): THREE.MeshStandardMaterial => { if (!rind) { const l = makeLook('#7cc653', '#7cc653', '#1f6b34'); l.uPattern.value.set(4, 1, 9, 0); rind = skinMaterial(l); } return rind; };
export function propMesh(p: Prop, shadow = true): THREE.Mesh { const m = new THREE.Mesh(model(p).geo, p === 'melon' ? melonMaterial() : propMaterial()); m.castShadow = shadow; m.receiveShadow = true; return m; }

/** The firework: a paper rocket with a star on its nose. */
let rocketGeo: THREE.BufferGeometry | null = null, rocketMat: THREE.MeshStandardMaterial | null = null;
export function rocketMesh(): THREE.Mesh {
  if (!rocketGeo) {
    rocketGeo = new THREE.LatheGeometry([[0, 0.34], [0.05, 0.27], [0.105, 0.16], [0.11, 0.14], [0.09, 0.13], [0.09, -0.22], [0.11, -0.23], [0.11, -0.26], [0, -0.26]].map(([x, y]) => new THREE.Vector2(x!, y!)), 18);
    const p = rocketGeo.attributes.position!, c = new Float32Array(p.count * 3), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)); k.set(y > 0.135 ? '#ffce3a' : y < -0.215 ? '#ffce3a' : Math.sin(a * 2 + y * 26) > 0 ? '#ff3f6d' : '#fff6ea'); c.set([k.r, k.g, k.b], i * 3); }
    rocketGeo.setAttribute('color', new THREE.BufferAttribute(c, 3)); rocketGeo.computeVertexNormals(); rocketMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  }
  return new THREE.Mesh(rocketGeo, rocketMat!);
}
export function foodMesh(f: Food): THREE.Mesh { const m = f === 'rakett' ? rocketMesh() : propMesh(DISH[f].prop); m.scale.setScalar(DISH[f].size); return m; }
