import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { inked } from '../gfx/ink';

export interface Extras {
  eyes?: [number, number, number, number][];
  brow?: [number, number, number, number, number];
  /** The lighter set of triangles over the same points (art/pack.mjs). */ low?: { index: number; fur: number };
  top?: number;
  radius?: number;
  fur?: number;
  foot?: number;
  furIndex: number;
  /** The lines that lie on it: which point they begin with, and how many indices they are (the last ones). */
  line?: [number, number];
  jelly?: number;
  tentacles?: number;
  hat?: [number, number, number];
  /** The title's lamps: x, y, z and which letter. */ bulbs?: [number, number, number, number][];
  width?: number;
}
export interface Model {
  root: THREE.Object3D;
  geo: THREE.BufferGeometry;
  ex: Extras;
  bones: string[];
  /** Triangles: all of them, and the lighter set (each with its line). */ full: THREE.BufferAttribute;
  low?: THREE.BufferAttribute;
}

export const CREATURES = [
  'lodden',
  'klump',
  'prikk',
  'blekk',
  'flaks',
  'gele',
  'abra',
  'slenga',
  'dusk',
  'kong',
  'snorre',
  'dukke',
  'lusken',
  'pysen',
  'eskil',
  'aria',
] as const;
export const PROPS = [
  'tomat',
  'pai',
  'iskrem',
  'melon',
  'chili',
  'puffs',
  'scoops',
  'salad',
  'salsa',
  'icecake',
  'roll',
  'pizza',
  'sorbet',
  'alaska',
  'grill',
  'bolle',
  'bolle1',
  'bolle2',
  'panne',
  'paraply',
  'sekk',
  'gong',
  'pinata',
  'mikrofon',
  'sprettert',
] as const;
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
  const text = typeof LINK !== 'undefined' && LINK,
    r = await fetch(`models/${name}.${text ? 'json' : 'glb'}`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return text
    ? Uint8Array.from(atob(((await r.json()) as { glb: string }).glb), (c) => c.charCodeAt(0)).buffer
    : r.arrayBuffer();
}

/** Shadows are cast by the shape itself, not by the lines round it and on it. */
export function shadowOnly(m: THREE.Mesh): void {
  const g = m.geometry,
    lines = (g.userData.lines as number | undefined) ?? 0;
  m.onBeforeShadow = () => {
    g.setDrawRange(0, (g.index!.count - lines) / 2);
  };
  m.onAfterShadow = () => {
    g.setDrawRange(0, Infinity);
  };
}

/** Loads the named models and draws their lines and hair; `step` hears how
 *  far it has come. */
export async function loadModels(names: readonly string[], step: (k: number) => void): Promise<void> {
  const loader = new GLTFLoader();
  let n = 0;
  await Promise.all(
    names.map(async (name) => {
      const g = await loader.parseAsync(await file(name), '');
      const ex = (g.parser.json as { extras: Extras }).extras;
      const mesh = g.scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh,
        src = mesh.geometry;
      const li = ex.low ? ((await g.parser.getDependency('accessor', ex.low.index)) as THREE.BufferAttribute) : null;
      const { geo, lists } = inked(
        src,
        li ? [src.index!.array, li.array] : [src.index!.array],
        { index: ex.furIndex, len: ex.fur ?? 0 },
        ex.line,
      );
      geo.userData.lines = ex.line?.[1] ?? 0;
      mesh.geometry = geo;
      src.dispose();
      // Whether it is in the picture: measured once, with room for any way of standing and stretching. (Left to itself
      // every new figure would be measured point by point the first time it is seen.)
      geo.computeBoundingSphere();
      mesh.boundingSphere = geo.boundingSphere!.clone();
      mesh.boundingSphere.radius *= 2.2;
      store.set(name, {
        root: g.scene,
        geo,
        ex,
        bones: mesh.skeleton.bones.map((b) => b.name),
        full: lists[0]!,
        low: lists[1],
      });
      step(++n / names.length);
    }),
  );
}

/** From now on everything is drawn with all its triangles or with the lighter set. */
export function setDetail(light: boolean): void {
  for (const m of store.values()) {
    const i = (light && m.low) || m.full;
    if (m.geo.index !== i) m.geo.setIndex(i);
  }
}

/** A fresh skeleton and skin of a creature (geometry shared). */
export function body(name: Creature | House): { root: THREE.Object3D; mesh: THREE.SkinnedMesh; model: Model } {
  const m = model(name),
    root = clone(m.root),
    mesh = root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
  mesh.customDepthMaterial = depth;
  // There is nothing to draw on the bones, so nobody has to go through them all sixty times a second to find that out.
  for (const b of mesh.skeleton.bones) b.visible = false;
  return { root, mesh, model: m };
}
/** Something for a bone to carry. (Nothing is seen that hangs on a bone in any other way.) */
export function fasten(bone: THREE.Object3D, it: THREE.Object3D): void {
  bone.add(it);
  for (let p: THREE.Object3D | null = bone; p instanceof THREE.Bone; p = p.parent) p.visible = true;
}
/** What their shadows are drawn with. (three.js has one for everything, which then has to change program back and forth
 *  between what has bones and what has not.) */
const depth = new THREE.MeshDepthMaterial();
