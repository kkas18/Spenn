import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Spring } from '../core/math';
import { rng } from './textures';
import { shared } from './skin';

/** Scenery the old way: sheets of plywood, sawn out, painted and stood up one
 *  behind another. Every shape is drawn from code. */
export type P2 = [number, number];

let paint: THREE.MeshStandardMaterial | null = null, glow: THREE.MeshBasicMaterial | null = null;
export function paintMaterial(): THREE.MeshStandardMaterial {
  if (paint) return paint;
  paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  paint.onBeforeCompile = (sh) => {
    sh.uniforms.tNoise = shared.tNoise;
    sh.vertexShader = 'varying vec3 vObj; varying float vFace;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vObj = position; vFace = normal.z;');
    sh.fragmentShader = 'varying vec3 vObj; varying float vFace; uniform sampler2D tNoise;\n' + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      diffuseColor.rgb *= vColor.rgb;
      // Broad brush strokes, and the sawn edge catching the light.
      vec4 b1 = texture2D(tNoise, vObj.xy * vec2(0.55, 0.16)), b2 = texture2D(tNoise, vObj.xy * vec2(0.23, 0.9) + 0.4);
      diffuseColor.rgb *= 0.86 + 0.20 * b1.z + 0.12 * b2.w;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.035, 1.0 - smoothstep(0.80, 0.97, vFace));`);
  };
  return paint;
}
/** Things that are lit from within (windows, lamps). Brighter than white, so they glow. */
export function glowMaterial(): THREE.MeshBasicMaterial { return (glow ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); }

/** A closed line drawn softly through the points. */
export function soft(pts: P2[], n = 6): THREE.Shape {
  const out: THREE.Vector2[] = [], L = pts.length;
  for (let i = 0; i < L; i++) {
    const a = pts[(i + L - 1) % L]!, b = pts[i]!, c = pts[(i + 1) % L]!, d = pts[(i + 2) % L]!;
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push(new THREE.Vector2(f(0), f(1)));
    }
  }
  return new THREE.Shape(out);
}
export const hard = (pts: P2[]): THREE.Shape => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

/** The outline of a heap of circles (clouds, bushes, crowns of trees). */
export function heap(c: [number, number, number][], n = 72, flat = -Infinity): THREE.Shape {
  const mx = c.reduce((s, q) => s + q[0] * q[2], 0) / c.reduce((s, q) => s + q[2], 0), my = c.reduce((s, q) => s + q[1] * q[2], 0) / c.reduce((s, q) => s + q[2], 0);
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let far = 0;
    for (const [x, y, r] of c) { const px = x - mx, py = y - my, b = px * dx + py * dy, d = b * b - (px * px + py * py - r * r); if (d >= 0) far = Math.max(far, b + Math.sqrt(d)); }
    out.push(new THREE.Vector2(mx + dx * far, Math.max(flat, my + dy * far)));
  }
  return new THREE.Shape(out);
}

export interface Cut { shape: THREE.Shape; top: string; low?: string; z?: number; x?: number; y?: number; d?: number; glow?: number; round?: number }

/** Saws a sheet and paints it from `top` down to `low`. */
export function saw(c: Cut): THREE.BufferGeometry {
  const r = c.round ?? 0.03, g = new THREE.ExtrudeGeometry(c.shape, { depth: c.d ?? 0.07, bevelEnabled: r > 0, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 2, curveSegments: 10 });
  g.computeBoundingBox();
  const b = g.boundingBox!, p = g.attributes.position!, col = new Float32Array(p.count * 3), a = new THREE.Color(c.top), z = new THREE.Color(c.low ?? c.top), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - b.min.y) / Math.max(b.max.y - b.min.y, 1e-3); k.copy(z).lerp(a, t).multiplyScalar(c.glow ?? 1); col.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  g.translate(c.x ?? 0, c.y ?? 0, c.z ?? 0);
  return g;
}

/** One piece of scenery made of several sheets; wobbles when hit. `hang` ones
 *  swing from their top, the others rock on their foot. */
export class Flat {
  readonly group = new THREE.Group();
  readonly tip = new Spring(0, 60, 2.6); readonly turn = new Spring(0, 50, 2.4);
  constructor(cuts: Cut[], readonly at: THREE.Vector3, readonly size: THREE.Vector2, readonly hang = false, cast = true) {
    const flat = cuts.filter((c) => !c.glow).map(saw), lit = cuts.filter((c) => c.glow).map(saw);
    if (flat.length) { const m = new THREE.Mesh(mergeGeometries(flat), paintMaterial()); m.castShadow = cast; m.receiveShadow = true; this.group.add(m); }
    if (lit.length) this.group.add(new THREE.Mesh(mergeGeometries(lit), glowMaterial()));
    this.group.position.copy(at);
  }
  hit(x: number, power = 1): void { this.tip.kick(-1.5 * power); this.turn.kick((x - this.at.x) * 0.9 * power); }
  update(dt: number): void {
    const s = this.hang ? -1 : 1;
    this.group.rotation.set(this.tip.step(dt, 0) * 0.16 * s, this.turn.step(dt, 0) * 0.22, 0);
  }
  dispose(): void { this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
}

export { rng };
