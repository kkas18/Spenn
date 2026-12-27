import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkShape } from './ink';
import { eyeMaterial, Look, Shade } from './skin';

/** The eyes and brows of a figure, drawn all at once: with a full stage they were a quarter of everything the graphics
 *  card was asked to do. Each is a part of the same drawing, with a place of its own (uPart in skin.ts). */
export interface Eye {
  /** -1 or 1: which side; 0 when there is only one. */ s: number;
  /** Which way it looks. */ gaze: THREE.Vector3;
  /** Upper lid, lower lid (radians) and how they slant. */ lid: THREE.Vector3;
}
export interface Brow {
  s: number;
  /** Moved by whoever owns the face. */ at: THREE.Object3D;
}
/** In what parts the drawing comes: eyes are 0 and 1, brows 2 and 3. */
const BROW = 2;
const shapes = new Map<string, THREE.BufferGeometry>(),
  ball = new Map<number, THREE.BufferGeometry>();
let stroke: THREE.BufferGeometry | null = null;
const part = (g: THREE.BufferGeometry, k: number): THREE.BufferGeometry => {
  const c = g.clone();
  c.setAttribute('part', new THREE.BufferAttribute(new Float32Array(c.attributes.position!.count).fill(k), 1));
  return c;
};
function shape(eyes: number, brows: number, fine: number): THREE.BufferGeometry {
  const key = `${eyes} ${brows} ${fine}`;
  let g = shapes.get(key);
  if (g) return g;
  let b = ball.get(fine);
  if (!b) ball.set(fine, (b = inkShape(new THREE.SphereGeometry(1, fine, Math.round(fine * 0.7)))));
  stroke ??= inkShape(new THREE.CapsuleGeometry(1, 3.4, 3, 8).rotateZ(Math.PI / 2));
  const l: THREE.BufferGeometry[] = [];
  for (let i = 0; i < eyes; i++) l.push(part(b, i));
  for (let i = 0; i < brows; i++) l.push(part(stroke, BROW + i));
  g = mergeGeometries(l);
  // Wherever in the head they are put.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0.2), 1.6);
  shapes.set(key, g);
  return g;
}

export class Eyes {
  readonly mesh: THREE.Mesh;
  readonly eyes: Eye[] = [];
  readonly brows: Brow[] = [];
  readonly pupil = { value: 0.5 };
  readonly dizzy = { value: 0 };
  constructor(
    look: Look,
    /** x, y, z and how large. */ at: readonly (readonly [number, number, number, number])[],
    o: {
      /** Where that is measured from. */ from?: THREE.Vector3;
      iris: string;
      /** How thick the line round it is. */ line: number;
      /** How large the figure is. */ size: number;
      brow?: { colour: string; line: number };
      shade?: Shade;
      fine?: number;
    },
  ) {
    const one = at.length === 1,
      sides = !o.brow ? [] : one ? [0] : [1, -1],
      uPart = Array.from({ length: 4 }, () => new THREE.Matrix4()),
      uPen = new Float32Array(8),
      p = new THREE.Vector3();
    at.forEach(([x, y, z, r], i) => {
      p.set(x, y, z);
      if (o.from) p.sub(o.from);
      uPart[i]!.makeScale(r, r, r).setPosition(p);
      uPen.set([o.line, r * o.size * 0.62], i * 2);
      this.eyes.push({
        s: one ? 0 : Math.sign(x),
        gaze: new THREE.Vector3(0, 0, 1),
        lid: new THREE.Vector3(1, -1.2, 0),
      });
    });
    sides.forEach((s, i) => {
      const at = new THREE.Object3D();
      at.matrix = uPart[BROW + i]!;
      uPen.set([o.brow!.line, 0.12 * o.size], (BROW + i) * 2);
      this.brows.push({ s, at });
    });
    // Both are there even if there is only one eye.
    const two = [this.eyes[0]!, this.eyes[1] ?? this.eyes[0]!];
    this.mesh = new THREE.Mesh(
      shape(at.length, sides.length, o.fine ?? 28),
      eyeMaterial(
        look,
        {
          uPart: { value: uPart },
          uPen: { value: uPen },
          uGaze: { value: two.map((e) => e.gaze) },
          uLid: { value: two.map((e) => e.lid) },
          uPupil: this.pupil,
          uDizzy: this.dizzy,
          uIris: { value: new THREE.Color(o.iris) },
          uBrow: { value: new THREE.Color(o.brow?.colour ?? '#000') },
        },
        o.shade,
      ),
    );
  }
  /** The brows have been moved. */
  moved(): void {
    for (const b of this.brows) b.at.updateMatrix();
  }
}
