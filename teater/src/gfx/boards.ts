import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Spring } from '../core/math';
import { LAMP, lamps } from './light';
import { rng } from './textures';
import { SHADOWS, shared } from './skin';

/** Scenery the old way: sheets, cut out, painted and stood up one behind
 *  another. Every shape is drawn from code: a colour that runs from top to
 *  bottom, a light along the edge that faces the lamp, a shade along the one
 *  that does not, and a line round it. */
export type P2 = [number, number];

const VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 paint; varying vec4 vPaint; varying vec2 vAt; varying float vFar, vZ;
void main() {
  vPaint = paint; vAt = position.xy + modelMatrix[3].xy * 0.37; vec3 transformed = position;
#ifdef USE_INSTANCING_COLOR
  vPaint.rgb *= instanceColor;
#endif
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vZ = mvPosition.z + cameraPosition.z; vFar = smoothstep(-1.5, -7.0, vZ);     // the picture is only ever moved sideways, so this is where it stands
}`;
const FRAG = /* glsl */ `
${SHADOWS}
${LAMP}
varying vec4 vPaint; varying vec2 vAt; varying float vFar, vZ; uniform sampler2D tNoise; uniform vec3 uHaze, uShadow; uniform float uDim;
void main() {
  // vPaint.a: 1 paint, 0.5 a line, 0 lit from within.
  vec3 c = vPaint.rgb; float own = step(0.25, vPaint.a);
  if (vPaint.a > 0.75) { vec4 b = texture2D(tNoise, vAt * vec2(0.34, 0.10)), d = texture2D(tNoise, vAt * vec2(0.13, 0.62) + 0.4); c *= 1.0 + 0.10 * (smoothstep(0.46, 0.54, b.z) - 0.5) + 0.07 * (smoothstep(0.44, 0.56, d.w) - 0.5); }
  float sh = smoothstep(0.30, 0.70, getShadowMask()); c = mix(c, c * mix(uShadow, vec3(1.0), 0.30 + 0.38 * vFar), (1.0 - sh) * own);
  c = mix(c, uHaze, vFar * 0.30 * own) * mix(1.0, uDim, own); vec3 l = lamp(c, vZ); gl_FragColor = vec4(own > 0.5 || vZ > 1.24 ? l : mix(c, l, 0.45), 1.0);
  #include <colorspace_fragment>
}`;
const paint: Partial<Record<'one' | 'many', THREE.ShaderMaterial>> = {};
/** One paint for all of it. `many`: for what is drawn many times over at once (it is another program, and a paint that
 *  has to change program for every other thing is slow). */
export function paintMaterial(many = false): THREE.ShaderMaterial {
  return (paint[many ? 'many' : 'one'] ??= new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      tNoise: shared.tNoise,
      uHaze: shared.uHaze,
      uShadow: shared.uShadow,
      uDim: shared.uDim,
      ...lamps,
    },
  }));
}

/** A closed line drawn softly through the points. */
export function soft(pts: P2[], n = 6): THREE.Shape {
  const out: THREE.Vector2[] = [],
    L = pts.length;
  for (let i = 0; i < L; i++) {
    const a = pts[(i + L - 1) % L]!,
      b = pts[i]!,
      c = pts[(i + 1) % L]!,
      d = pts[(i + 2) % L]!;
    for (let k = 0; k < n; k++) {
      const t = k / n,
        f = (j: 0 | 1) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push(new THREE.Vector2(f(0), f(1)));
    }
  }
  return new THREE.Shape(out);
}
export const hard = (pts: P2[]): THREE.Shape => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

/** The outline of a heap of circles (clouds, bushes, crowns of trees). */
export function heap(c: [number, number, number][], n = 96, flat = -Infinity): THREE.Shape {
  const mx = c.reduce((s, q) => s + q[0] * q[2], 0) / c.reduce((s, q) => s + q[2], 0),
    my = c.reduce((s, q) => s + q[1] * q[2], 0) / c.reduce((s, q) => s + q[2], 0);
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      dx = Math.cos(a),
      dy = Math.sin(a);
    let far = 0;
    for (const [x, y, r] of c) {
      const px = x - mx,
        py = y - my,
        b = px * dx + py * dy,
        d = b * b - (px * px + py * py - r * r);
      if (d >= 0) far = Math.max(far, b + Math.sqrt(d));
    }
    out.push(new THREE.Vector2(mx + dx * far, Math.max(flat, my + dy * far)));
  }
  return new THREE.Shape(out);
}

/** `line`: how thick the line is (0 for none); `ink`: its colour, else a dark
 *  one of the paint's own; `lit`: how broad the light and shade along the
 *  edges are (0 for a mark that is only a colour); `glow`: lit from within. */
export interface Cut {
  shape: THREE.Shape | THREE.Shape[];
  top: string;
  low?: string;
  z?: number;
  x?: number;
  y?: number;
  glow?: boolean;
  line?: number;
  ink?: string;
  lit?: number;
}
const INK = new THREE.Color('#1f0b2b'),
  TO = new THREE.Vector2(-0.48, 0.88),
  WHITE = new THREE.Color('#fff4d8');

/** Which side the light comes from on what is cut out from now on (-1 the left). */
export function lightFrom(side: number): void {
  TO.x = side > 0 ? 0.48 : -0.48;
}
/** Cuts a sheet out and paints it from `top` down to `low`. */
export function saw(c: Cut): THREE.BufferGeometry {
  if (Array.isArray(c.shape)) return mergeGeometries(c.shape.map((shape) => saw({ ...c, shape })));
  const { shape, holes } = c.shape.extractPoints(10);
  const clean = (l: THREE.Vector2[], ccw: boolean): THREE.Vector2[] => {
    const o = l.filter((p, i) => p.distanceTo(l[(i + 1) % l.length]!) > 1e-4);
    return THREE.ShapeUtils.isClockWise(o) === ccw ? o.reverse() : o;
  };
  const out = clean(shape, true),
    hs = holes.map((h) => clean(h, false)),
    pos: number[] = [],
    col: number[] = [],
    ix: number[] = [],
    z = c.z ?? 0,
    x = c.x ?? 0,
    y = c.y ?? 0;
  let y0 = Infinity,
    y1 = -Infinity,
    x0 = Infinity,
    x1 = -Infinity;
  for (const p of out) {
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
  }
  const a = new THREE.Color(c.top),
    b = new THREE.Color(c.low ?? c.top),
    k = new THREE.Color(),
    size = Math.min(x1 - x0, y1 - y0),
    at = (h: number): THREE.Color => k.copy(b).lerp(a, Math.max(0, Math.min(1, (h - y0) / Math.max(y1 - y0, 1e-3))));
  const put = (px: number, py: number, dz: number, q: THREE.Color, w: number): number => {
    pos.push(px + x, py + y, z + dz);
    col.push(q.r, q.g, q.b, w);
    return pos.length / 3 - 1;
  };
  // The sheet itself.
  const all = [out, ...hs],
    own = c.glow ? 0 : 1;
  for (const l of all) for (const p of l) put(p.x, p.y, 0, at(p.y), own);
  for (const [i, j, m] of THREE.ShapeUtils.triangulateShape(out, hs) as [number, number, number][]) ix.push(i, j, m);
  // Along every edge: the line outside it, light or shade inside.
  const line = c.line ?? Math.min(0.045, 0.014 + size * 0.035),
    lit = c.lit ?? Math.min(0.085, size * 0.1),
    dark = new THREE.Color(c.ink ?? '#000');
  if (!c.ink) dark.copy(b).multiplyScalar(0.22).lerp(INK, 0.55);
  for (const l of all) {
    const n = l.length,
      N = l.map((p, i) => {
        const q = l[(i + n - 1) % n]!,
          r = l[(i + 1) % n]!,
          e1 = new THREE.Vector2(p.y - q.y, q.x - p.x).normalize(),
          e2 = new THREE.Vector2(r.y - p.y, p.x - r.x).normalize(),
          m = e1.clone().add(e2);
        if (m.lengthSq() < 1e-6) return e1;
        m.normalize();
        return m.multiplyScalar(1 / Math.max(0.45, m.dot(e1)));
      });
    const strip = (
      dz: number,
      inner: (i: number) => number,
      outer: (i: number) => number,
      q: (i: number) => THREE.Color,
      w: number,
    ): void => {
      const s = pos.length / 3;
      for (let i = 0; i < n; i++) {
        const p = l[i]!,
          m = N[i]!,
          o = q(i);
        put(p.x + m.x * inner(i), p.y + m.y * inner(i), dz, o, w);
        put(p.x + m.x * outer(i), p.y + m.y * outer(i), dz, o, w);
      }
      for (let i = 0; i < n; i++) {
        const e = s + i * 2,
          f = s + ((i + 1) % n) * 2;
        ix.push(e, e + 1, f, f, e + 1, f + 1);
      }
    };
    const d = N.map((m) => m.clone().normalize().dot(TO));
    if (line > 0)
      strip(
        0,
        () => -0.004,
        (i) => line * (1 - 0.35 * d[i]!),
        () => dark,
        c.glow ? 0 : 0.5,
      );
    if (lit > 0 && !c.glow) {
      const hi = (i: number): THREE.Color => at(l[i]!.y).lerp(WHITE, 0.34).clone(),
        lo = (i: number): THREE.Color => at(l[i]!.y).clone().multiply(SHADE);
      strip(
        0.003,
        (i) => -lit * Math.max(0, d[i]! - 0.25) * 1.2,
        () => 0,
        hi,
        1,
      );
      strip(
        0.003,
        (i) => -lit * 1.9 * Math.max(0, -d[i]! - 0.12),
        () => 0,
        lo,
        1,
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('paint', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(ix);
  return g;
}
const SHADE = new THREE.Color(0.74, 0.6, 0.8);

/** A soft light round things that are lit from within. */
export function glowDisc(col: string, gain: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(col) }, uGain: { value: gain } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader:
      'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * modelViewMatrix * p; }',
    fragmentShader:
      'varying vec2 vUv; uniform vec3 uCol; uniform float uGain; void main() { float r = length(vUv), g = max(1.0 - r, 0.0); gl_FragColor = vec4(uCol * g * g * uGain, 1.0); }',
  });
}

/** One piece of scenery made of several sheets; wobbles when hit. `hang` ones
 *  swing from their top, the others rock on their foot. */
export class Flat {
  readonly group = new THREE.Group();
  readonly tip = new Spring(0, 60, 2.6);
  readonly turn = new Spring(0, 50, 2.4);
  constructor(
    readonly cuts: Cut[],
    readonly at: THREE.Vector3,
    readonly hang = false,
    cast = true,
  ) {
    const m = new THREE.Mesh(mergeGeometries(cuts.map(saw)), paintMaterial());
    m.castShadow = cast;
    m.receiveShadow = true;
    this.group.add(m);
    this.group.position.copy(at);
  }
  /** The wind leans on it (what stands gives a little, what hangs gives more). */ lean = 0;
  hit(x: number, power = 1): void {
    this.tip.kick(-1.5 * power);
    this.turn.kick((x - this.at.x) * 0.9 * power);
  }
  /** Whether this place (on the stage) is on one of its sheets. */
  has(x: number, y: number): boolean {
    const px = x - this.group.position.x,
      py = y - this.group.position.y;
    return this.cuts.some(
      (c) => c.lit !== 0 && !Array.isArray(c.shape) && inside(c.shape, px - (c.x ?? 0), py - (c.y ?? 0)),
    );
  }
  update(dt: number): void {
    // Paper does not turn in the round: it leans, and gives a little.
    const a = this.tip.step(dt, 0),
      b = this.turn.step(dt, 0);
    this.group.rotation.z = -b * 0.05 - this.lean;
    this.group.scale.set(1 + a * 0.012, 1 - a * 0.03, 1);
  }
  dispose(): void {
    this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }
}
const outline = new WeakMap<THREE.Shape, THREE.Vector2[]>();
function inside(s: THREE.Shape, x: number, y: number): boolean {
  let l = outline.get(s);
  if (!l) outline.set(s, (l = s.getPoints(8)));
  let on = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const a = l[i]!,
      b = l[j]!;
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) on = !on;
  }
  return on;
}
export { rng };
