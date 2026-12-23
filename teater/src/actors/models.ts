import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { coatGeometry, shared } from '../gfx/skin';

export interface Extras {
  eyes?: [number, number, number, number][];
  brow?: [number, number, number, number, number];
  top?: number; radius?: number; fur?: number; foot?: number; furIndex: number; jelly?: number; tentacles?: number;
  hat?: [number, number, number];
  /** The title's lamps: x, y, z and which letter. */ bulbs?: [number, number, number, number][]; width?: number;
}
export interface Model { root: THREE.Object3D; geo: THREE.BufferGeometry; ex: Extras; bones: string[]; coat?: THREE.InstancedBufferGeometry }

export const CREATURES = ['lodden', 'klump', 'prikk', 'blekk', 'flaks', 'gele', 'abra', 'slenga', 'dusk', 'kong'] as const;
export const PROPS = ['tomat', 'pai', 'iskrem', 'melon', 'chili', 'bolle', 'panne', 'paraply', 'sekk', 'gong', 'pinata', 'sprettert'] as const;
/** The house: the crest, footlights, moon, audience and title letters. */
export const HOUSE = ['kam', 'skjell', 'maane', 'bjorn', 'kanin', 'katt', 'fugl', 'tittel'] as const;
export type House = (typeof HOUSE)[number];
export type Creature = (typeof CREATURES)[number];
export type Prop = (typeof PROPS)[number];

const store = new Map<string, Model>();
export const model = (n: Creature | Prop | House): Model => store.get(n)!;

/** Loads and prepares the named models; `step` hears how far it has come. */
export async function loadModels(names: readonly string[], shells: number, step: (k: number) => void): Promise<void> {
  const loader = new GLTFLoader();
  let n = 0;
  await Promise.all(names.map(async (name) => {
    const g = await loader.loadAsync(`models/${name}.glb`);
    const ex = (g.parser.json as { extras: Extras }).extras;
    const mesh = g.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    const geo = mesh.geometry;
    geo.computeBoundingSphere();
    store.set(name, { root: g.scene, geo, ex, bones: mesh.skeleton.bones.map((b) => b.name), coat: ex.furIndex > 0 && shells > 0 ? coatGeometry(geo, ex.furIndex, shells) : undefined });
    step(++n / names.length);
  }));
}

/** Draws every coat in this many layers from now on. */
export function setShells(n: number): void {
  shared.uShells.value = n;
  for (const m of store.values()) if (m.coat) m.coat.instanceCount = n;
}

/** A fresh skeleton and skin of a creature (geometry shared). */
export function body(name: Creature | House): { root: THREE.Object3D; mesh: THREE.SkinnedMesh; model: Model } {
  const m = model(name), root = clone(m.root);
  return { root, mesh: root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh, model: m };
}
