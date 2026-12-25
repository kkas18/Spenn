import type * as THREE from 'three';

/** A shader is thrown away when the last thing drawn with it goes, and has to be made all over again for the next one.
 *  On a phone that is felt as a jerk. So the first material of each kind is held on to: a few dozen small ones in all. */
let house: THREE.WebGLRenderer | null = null;
const held = new Set<unknown>(),
  anchors = new WeakSet<THREE.Material>();
export const keepFor = (r: THREE.WebGLRenderer): void => {
  house = r;
};
/** Lets go of a material that nothing will be drawn with again. */
export function drop(m: THREE.Material): void {
  if (anchors.has(m)) return;
  const own = house?.properties.get(m) as { programs?: Map<string, unknown> } | undefined;
  let first = false;
  own?.programs?.forEach((p) => {
    if (held.has(p)) return;
    held.add(p);
    first = true;
  });
  if (first) anchors.add(m);
  else m.dispose();
}
