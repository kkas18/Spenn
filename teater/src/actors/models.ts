import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { coatGeometry, shared } from '../gfx/skin';

export interface Extras {
  eyes?: [number, number, number, number][];
  brow?: [number, number, number, number, number];
  /** The lighter set of triangles over the same points (art/pack.mjs). */ low?: { index: number; fur: number };
  top?: number; radius?: number; fur?: number; foot?: number; furIndex: number; jelly?: number; tentacles?: number;
  hat?: [number, number, number];
  /** The title's lamps: x, y, z and which letter. */ bulbs?: [number, number, number, number][]; width?: number;
}
export interface Model { root: THREE.Object3D; geo: THREE.BufferGeometry; ex: Extras; bones: string[]; coat?: THREE.InstancedBufferGeometry; /** Triangles: all of them, and the lighter set; for the body and for its coat. */ full: Two; low?: Two }
type Two = [THREE.BufferAttribute, THREE.BufferAttribute | null];

export const CREATURES = ['lodden', 'klump', 'prikk', 'blekk', 'flaks', 'gele', 'abra', 'slenga', 'dusk', 'kong'] as const;
export const PROPS = ['tomat', 'pai', 'iskrem', 'melon', 'chili', 'bolle', 'panne', 'paraply', 'sekk', 'gong', 'pinata', 'sprettert'] as const;
/** The house: the crest, footlights, moon, audience and title letters. */
export const HOUSE = ['kam', 'skjell', 'maane', 'bjorn', 'kanin', 'katt', 'fugl', 'tittel'] as const;
export type House = (typeof HOUSE)[number];
export type Creature = (typeof CREATURES)[number];
export type Prop = (typeof PROPS)[number];

const store = new Map<string, Model>();
export const model = (n: Creature | Prop | House): Model => store.get(n)!;

/** Set by `tools/build.mjs --link`: there the models travel as text, since the
 *  place the page is shared from only hands out pictures, sound and text. */
declare const LINK: boolean | undefined;
async function file(name: string): Promise<ArrayBuffer> {
  const text = typeof LINK !== 'undefined' && LINK, r = await fetch(`models/${name}.${text ? 'json' : 'glb'}`); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return text ? Uint8Array.from(atob(((await r.json()) as { glb: string }).glb), (c) => c.charCodeAt(0)).buffer : r.arrayBuffer();
}

/** Loads and prepares the named models; `step` hears how far it has come. */
export async function loadModels(names: readonly string[], shells: number, step: (k: number) => void): Promise<void> {
  const loader = new GLTFLoader();
  let n = 0;
  await Promise.all(names.map(async (name) => {
    const g = await loader.parseAsync(await file(name), '');
    const ex = (g.parser.json as { extras: Extras }).extras;
    const mesh = g.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    const geo = mesh.geometry;
    geo.computeBoundingSphere();
    const coat = ex.furIndex > 0 && shells > 0 ? coatGeometry(geo, ex.furIndex, shells) : undefined, full: Two = [geo.index!, coat?.index ?? null];
    const li = ex.low ? ((await g.parser.getDependency('accessor', ex.low.index)) as THREE.BufferAttribute) : null; const low: Two | undefined = li ? [li, coat ? new THREE.BufferAttribute((li.array as Uint16Array).subarray(0, ex.low!.fur), 1) : null] : undefined;
    store.set(name, { root: g.scene, geo, ex, bones: mesh.skeleton.bones.map((b) => b.name), coat, full, low });
    step(++n / names.length);
  }));
}

/** From now on every coat is drawn in this many layers, and everything with
 *  all its triangles or with the lighter set. */
export function setDetail(shells: number, light: boolean): void {
  shared.uShells.value = shells;
  for (const m of store.values()) { const [a, b] = (light && m.low) || m.full; if (m.geo.index !== a) m.geo.setIndex(a); if (m.coat) { m.coat.instanceCount = shells; if (b && m.coat.index !== b) m.coat.setIndex(b); } }
}

/** A fresh skeleton and skin of a creature (geometry shared). */
export function body(name: Creature | House): { root: THREE.Object3D; mesh: THREE.SkinnedMesh; model: Model } {
  const m = model(name), root = clone(m.root);
  return { root, mesh: root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh, model: m };
}
