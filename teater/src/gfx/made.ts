import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkShape } from './ink';
import { inkMaterial, LINE, Look, makeLook, Ways } from './skin';

/** Things put together on the spot out of simple shapes, each part in its own
 *  colour, and drawn as one with a line round it all. */
export class Made {
  private parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, colour: string): this {
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    const n = q.getAttribute('position').count,
      a = new Float32Array(n * 3),
      c = new THREE.Color(colour);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    q.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(q);
    return this;
  }
  geo(): THREE.BufferGeometry {
    return inkShape(mergeGeometries(this.parts));
  }
}
/** A look for something that belongs to a figure: on the same card, in the same air. */
export function looksWith(of: Look | null, line = LINE): Look {
  const l = makeLook('#fff', '#fff', '#fff', line);
  l.uInk.value.set('#2b0f2c');
  if (of) {
    l.uCard = of.uCard;
    l.uFar = of.uFar;
  }
  return l;
}
export const madeMesh = (geo: THREE.BufferGeometry, o: Ways & { of?: Look | null; line?: number } = {}): THREE.Mesh =>
  new THREE.Mesh(geo, inkMaterial(looksWith(o.of ?? null, o.line), { paint: 'points', ...o }));
