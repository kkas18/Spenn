import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Spring } from '../core/math';
import { LAMP, lamps } from './light';
import { rng } from './textures';
import { airs, SHADOWS, shared } from './skin';

/** Scenery the old way: sheets, cut out, painted and stood up one behind
 *  another. Every shape is drawn from code: a colour that runs from top to
 *  bottom, a light along the edge that faces the lamp, a shade along the one
 *  that does not, and a line round it. */
export type P2 = [number, number];

const VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 paint; varying vec4 vPaint; varying vec2 vAt, vOn; varying float vAir, vZ;
#ifdef PILE
attribute float sheet; uniform mat4 uSheets[PILE];
#define modelMatrix uSheets[int(sheet + 0.5)]
#endif
void main() {
  vPaint = paint; vAt = position.xy + modelMatrix[3].xy * 0.37; vOn = (modelMatrix * vec4(position, 1.0)).xy; vec3 transformed = position;
#ifdef USE_INSTANCING_COLOR
  vPaint.rgb *= instanceColor;
#endif
#ifdef PILE
  vec4 mvPosition = viewMatrix * (modelMatrix * vec4(transformed, 1.0)); gl_Position = projectionMatrix * mvPosition;
#else
  #include <project_vertex>
#endif
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vZ = mvPosition.z + cameraPosition.z; vAir = clamp((-vZ - 2.6) * 0.155, 0.0, 0.68);     // the picture is only ever moved sideways, so this is where it stands
}`;
/** What the air between us and a sheet does to it. The further in, the more of it there is: the colours go over into the
 *  colour of the sky down by the horizon, the lines go first, it lies thickest at the foot of every sheet, and round the
 *  moon or the sun it is lit up. */
export const AIR = /* glsl */ `
uniform vec3 uHaze, uGlow; uniform vec4 uSunAt; uniform float uAir, uTime;
vec3 airy(vec3 c, vec2 at, float k, float line, float n) {
  vec2 d = at - uSunAt.xy; float g = exp(-dot(d, d) / uSunAt.z) * uSunAt.w, deep = k / 0.68;
  float foot = smoothstep(mix(1.1, 3.6, deep), mix(-0.2, 1.3, deep), at.y + (n - 0.5) * 0.9);
  k *= uAir; k = clamp(k * (1.0 + 0.7 * g) + 0.42 * k * foot, 0.0, 0.82); k = mix(k, 1.0 - pow(1.0 - k, 1.5), line);
  return mix(c, mix(uHaze, uGlow, clamp(g, 0.0, 1.0)), k);
}
`;
const FRAG = /* glsl */ `
${SHADOWS}
${LAMP}
${AIR}
varying vec4 vPaint; varying vec2 vAt, vOn; varying float vAir, vZ; uniform sampler2D tNoise; uniform vec3 uShadow; uniform float uDim;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
void main() {
  // vPaint.a: 1 paint, 0.5 a line, 0 lit from within.
  vec3 c = vPaint.rgb; float own = step(0.25, vPaint.a);
  // The marks of the brush, along and across, each with a clean edge.
  if (vPaint.a > 0.75) { float b = texture2D(tNoise, vAt * vec2(0.68, 0.20)).y, d = texture2D(tNoise, vAt * vec2(0.26, 1.24) + 0.4).z; c *= 1.0 + (1.0 - vAir) * (0.085 * (crisp(b - 0.5) - 0.5) + 0.06 * (crisp(d - 0.5) - 0.5)); }
  float sh = smoothstep(0.30, 0.70, getShadowMask()); c = mix(c, c * mix(uShadow, vec3(1.0), 0.30 + 0.56 * vAir), (1.0 - sh) * own);
  if (vAir > 0.0 && own > 0.5) c = airy(c, vOn, vAir, step(vPaint.a, 0.75), texture2D(tNoise, vOn * vec2(0.055, 0.16) + vec2(uTime * 0.0045, 0.0)).x);
  c *= mix(1.0, uDim, own); vec3 l = lamp(c, vZ); gl_FragColor = vec4(own > 0.5 || vZ > 1.24 ? l : mix(c, l, 0.45), 1.0);
  #include <colorspace_fragment>
}`;
/** So many sheets go in one pile. (Each takes four of the 256 rows of numbers that every phone has room for.) */
const PILE = 32;
const mixed = (places?: Float32Array): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    lights: true,
    ...(places && { defines: { PILE } }),
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      tNoise: shared.tNoise,
      ...airs,
      uTime: shared.uTime,
      uShadow: shared.uShadow,
      uDim: shared.uDim,
      ...lamps,
      ...(places && { uSheets: { value: places } }),
    },
  });
const paint: Partial<Record<'one' | 'many', THREE.ShaderMaterial>> = {};
/** One paint for all of it. `many`: for what is drawn many times over at once (it is another program, and a paint that
 *  has to change program for every other thing is slow). */
export function paintMaterial(many = false): THREE.ShaderMaterial {
  return (paint[many ? 'many' : 'one'] ??= mixed());
}

const NONE = new THREE.BufferGeometry();
/** Has all the painted sheets in there drawn in one go, or a few. They still stand, lean and swing each on its own: every
 *  point knows which sheet it is on, and the card is told where they are just before it draws them. (A phone spends its
 *  time on how many things it is asked to draw, and hardly any on how large they are.) */
export function pile(root: THREE.Object3D): void {
  const all: THREE.Mesh[] = [],
    deep = (m: THREE.Mesh): number => m.matrixWorld.elements[14]!;
  root.updateMatrixWorld();
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material === paint.one) all.push(o);
  });
  // The nearest first, so that nobody paints what is going to be covered.
  all.sort((a, b) => deep(b) - deep(a));
  for (const shaded of [true, false]) {
    const l = all.filter((m) => m.receiveShadow === shaded);
    for (let i = 0; i < l.length; i += PILE) root.add(stack(l.slice(i, i + PILE), shaded));
  }
}
function stack(sheets: THREE.Mesh[], shaded: boolean): THREE.Mesh {
  const places = new Float32Array(PILE * 16),
    parts = sheets.map((m, i) => {
      const g = new THREE.BufferGeometry(),
        at = m.geometry.getAttribute('position'),
        ix = Array.from(m.geometry.index!.array);
      // (What hangs the other way round would be seen from behind.)
      if (m.matrixWorld.determinant() < 0) ix.reverse();
      g.setIndex(ix);
      g.setAttribute('position', at);
      g.setAttribute('paint', m.geometry.getAttribute('paint'));
      g.setAttribute('sheet', new THREE.Float32BufferAttribute(new Float32Array(at.count).fill(i), 1));
      return g;
    }),
    all = new THREE.Mesh(mergeGeometries(parts), mixed(places));
  // They are only there to say where they are.
  for (const m of sheets) {
    m.geometry = NONE;
    m.visible = false;
  }
  all.receiveShadow = shaded;
  all.frustumCulled = false;
  all.onBeforeRender = () => {
    sheets.forEach((m, i) => {
      let on = true;
      for (let p = m.parent; p && on; p = p.parent) on = p.visible;
      if (on) m.matrixWorld.toArray(places, i * 16);
      else places.fill(0, i * 16, i * 16 + 16);
    });
  };
  return all;
}

/** A closed line drawn softly through the points. */
export function soft(pts: P2[], n = 9): THREE.Shape {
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
export function heap(c: [number, number, number][], n = 144, flat = -Infinity): THREE.Shape {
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
  /** How thick the pen is for this sheet (1: as on those near to us). */ pen?: number;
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
  const { shape, holes } = c.shape.extractPoints(18);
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
  const line = (c.line ?? Math.min(0.045, 0.014 + size * 0.035)) * (c.pen ?? 1),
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

/** The shadow a sheet throws on the air behind it: soft, all round it and most on the side away from the lamp. It is what
 *  tells that they are sheets, with room between them. (Points and how dark, for one drawing of all of them.) */
export function halo(cuts: readonly Cut[], at: THREE.Vector3, w: number, k: number): THREE.BufferGeometry | null {
  const pos: number[] = [],
    dark: number[] = [],
    ix: number[] = [];
  for (const c of cuts) {
    if (c.lit === 0 || c.glow) continue;
    for (const s of Array.isArray(c.shape) ? c.shape : [c.shape]) {
      const l = s.getPoints(8).filter((p, i, a) => p.distanceTo(a[(i + 1) % a.length]!) > 0.02),
        n = l.length;
      if (n < 3) continue;
      if (THREE.ShapeUtils.isClockWise(l)) l.reverse();
      const o = pos.length / 3;
      l.forEach((p, i) => {
        const q = l[(i + n - 1) % n]!,
          r = l[(i + 1) % n]!,
          m = new THREE.Vector2(r.y - q.y, q.x - r.x).normalize(),
          far = w * (0.55 + 0.75 * Math.max(0, -m.dot(TO))),
          x = p.x + (c.x ?? 0) + at.x,
          y = p.y + (c.y ?? 0) + at.y;
        pos.push(x - m.x * 0.03, y - m.y * 0.03, at.z - 0.05, x + m.x * far, y + m.y * far, at.z - 0.05);
        dark.push(k, 0);
      });
      for (let i = 0; i < n; i++) {
        const e = o + i * 2,
          f = o + ((i + 1) % n) * 2;
        ix.push(e, e + 1, f, f, e + 1, f + 1);
      }
    }
  }
  if (!ix.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('dark', new THREE.Float32BufferAttribute(dark, 1));
  g.setIndex(ix);
  return g;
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
  ) {
    // (A sheet has no back to throw a shadow with. The one that is seen behind it is painted: `halo`.)
    const m = new THREE.Mesh(mergeGeometries(cuts.map(saw)), paintMaterial());
    m.receiveShadow = true;
    this.group.add(m);
    this.group.position.copy(at);
  }
  /** The wind leans on it (what stands gives a little, what hangs gives more). */ lean = 0;
  /** What it stands on, if that is not the stage itself: the sea. */ on: THREE.Object3D | null = null;
  hit(x: number, power = 1): void {
    this.tip.kick(-1.5 * power);
    this.turn.kick((x - this.at.x) * 0.9 * power);
  }
  /** Whether this place (on the stage) is on one of its sheets. */
  has(x: number, y: number): boolean {
    const o = this.on;
    if (o?.rotation.z) {
      const c = Math.cos(o.rotation.z),
        s = Math.sin(o.rotation.z),
        dx = x - o.position.x,
        dy = y - o.position.y;
      x = dx * c + dy * s;
      y = dy * c - dx * s;
    }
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
