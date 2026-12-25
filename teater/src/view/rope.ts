import * as THREE from 'three';
import { clamp } from '../core/math';
import { drop } from '../gfx/keep';
import { LAMP, lamps } from '../gfx/light';
import { shared } from '../gfx/skin';

/** A drawn line with some body to it: from one point to another, bent by a
 *  third, with a dark edge. Ropes are laid of strands and end in a knot;
 *  rubber is smooth with a light along it. */
const band = (N: number): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry(),
      p: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= N; i++) p.push(-1, i / N, 0, 1, i / N, 0);
    for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    return g;
  },
  plain = band(26),
  laid = band(54);
/** So many points along a rope are moved one by one. */
const KNOTS = 13,
  LAST = KNOTS - 1;
const VERT = /* glsl */ `
uniform vec3 uA, uB, uC; uniform float uThick, uEnd, uLong, uLine, uTwist; varying vec2 vS; varying float vZ;
#ifdef KNOTS
uniform vec2 uP[KNOTS];
vec2 spot(float t) {
  float f = clamp(t, 0.0, 1.0) * float(KNOTS - 1); int i = int(min(floor(f), float(KNOTS - 2))); f -= float(i);
  vec2 a = uP[i > 0 ? i - 1 : 0], b = uP[i], c = uP[i + 1], d = uP[i < KNOTS - 2 ? i + 2 : KNOTS - 1];
  return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
}
#endif
void main() {
  float t = position.y, s = 1.0 - t;
#ifdef KNOTS
  vec3 p = vec3(spot(t), mix(uA.z, uC.z, t)); vec2 d = spot(t + 0.012) - spot(t - 0.012);
#else
  vec3 p = s * s * uA + 2.0 * s * t * uB + t * t * uC; vec2 d = 2.0 * s * (uB.xy - uA.xy) + 2.0 * t * (uC.xy - uB.xy);
#endif
  d /= max(length(d), 1e-4);
  float r = mix(uThick, uEnd, t) * (1.0 + uTwist * 0.8 * smoothstep(0.962, 0.985, t)), w = r + uLine;
  p.xy += vec2(d.y, -d.x) * position.x * w; vS = vec2(position.x * w / r, t * uLong); vZ = p.z; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */ `
${LAMP}
uniform vec3 uCol, uShadow, uHaze; uniform float uTwist, uDim, uFar; varying vec2 vS; varying float vZ;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
void main() {
  float x = vS.x; vec3 ink = mix(uCol * 0.16, vec3(0.05, 0.012, 0.055), 0.5), c = uCol;
  if (uTwist > 0.5) { float b = fract(vS.y * 5.4 + x * 0.34); c = mix(uCol * uShadow, uCol, crisp(0.62 - b)); c = mix(c, min(uCol * 1.25 + 0.06, vec3(1.0)), crisp(0.24 - b) * crisp(-x - 0.05)); c = mix(ink, c, crisp(b - 0.10)); }
  else { c = mix(uCol * uShadow, uCol, crisp(0.35 - x)); c = mix(c, vec3(1.0, 0.86, 0.80), crisp(0.16 - abs(x + 0.42)) * 0.75); }
  c = mix(ink, c, crisp(1.0 - abs(x))); gl_FragColor = vec4(lampOn(mix(c * uDim, uHaze, uFar), vZ, 0.0), 1.0);
  #include <colorspace_fragment>
}`;
export class Strand {
  readonly mesh: THREE.Mesh;
  readonly u = {
    uA: { value: new THREE.Vector3() },
    uB: { value: new THREE.Vector3() },
    uC: { value: new THREE.Vector3() },
    uThick: { value: 0.05 },
    uEnd: { value: 0.05 },
    uLong: { value: 8 },
    uLine: { value: 0.022 },
    uTwist: { value: 1 },
    uFar: { value: 0 },
    uCol: { value: new THREE.Color() },
    uP: { value: new Float32Array(KNOTS * 2) },
    uShadow: shared.uShadow,
    uHaze: shared.uHaze,
    uDim: shared.uDim,
    ...lamps,
  };
  /** `knots`: it is moved point by point, and not bent by one. */
  constructor(col: string, thick: number, twist = true, knots = false) {
    this.u.uCol.value.set(col);
    this.u.uThick.value = this.u.uEnd.value = thick;
    this.u.uTwist.value = twist ? 1 : 0;
    this.mesh = new THREE.Mesh(
      knots ? laid : plain,
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: this.u,
        side: THREE.DoubleSide,
        ...(knots ? { defines: { KNOTS } } : {}),
      }),
    );
    this.mesh.frustumCulled = false;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    drop(this.mesh.material as THREE.Material);
  }
}

const G = 20;
/** A rope. With something heavy on it, it is as good as straight; but what happens at its lower end takes a while to get
 *  to the top: it runs up along it as a wave, is thrown back where it is tied, and dies. The more there is on it, the
 *  faster it runs. With nothing on it, it is a chain of knots that hangs from the first of them. */
export class RopeView extends Strand {
  private knots = this.u.uP.value;
  /** How far each knot is beside the straight line, and how fast it moves (across it; or, when it is loose, x and y in turn). */ private off =
    new Float32Array(KNOTS);
  private speed = new Float32Array(KNOTS);
  private go = new Float32Array(KNOTS * 2);
  private from = new Float32Array(KNOTS * 2);
  private was = new THREE.Vector2(NaN, 0);
  private side = 0;
  private piece = 0;
  private up = 0;
  gone = false;
  private free = false;
  private adrift = false;
  /** Something that is left hanging at the end of it. */ private tag: THREE.Object3D | null = null;
  /** The other one, for him who is so heavy that he needs two. It goes where this one goes. */ twin: RopeView | null =
    null;
  constructor(col = '#d9b27a', thick = 0.05, far = 0) {
    super(col, thick, true, true);
    this.u.uFar.value = far;
  }
  /** From where it is tied down to what hangs there, which weighs as much as so many metres of rope; and the wind. */
  set(a: THREE.Vector3, c: THREE.Vector3, dt: number, load = 8, wind = 0): void {
    const { knots: k, off, speed, was } = this,
      x = c.x - a.x,
      y = c.y - a.y,
      long = Math.hypot(x, y) || 1e-3,
      nx = -y / long,
      ny = x / long;
    if (this.free) {
      this.free = this.gone = false;
      this.up = 0;
      off.fill(0);
      speed.fill(0);
    }
    this.u.uA.value.copy(a);
    this.u.uC.value.copy(c);
    this.u.uLong.value = long;
    this.piece = long / LAST;
    if (dt > 0) {
      const jump = Math.hypot(c.x - was.x, c.y - was.y),
        side = jump < 1.2 ? ((c.x - was.x) * nx + (c.y - was.y) * ny) / dt : this.side,
        jolt = clamp(side - this.side, -7, 7) / LAST;
      this.side = side;
      was.set(c.x, c.y);
      // The end has been moved, and the rest of it stays where it was for as long as it can.
      if (jump < 1.2) for (let i = 1; i < LAST; i++) speed[i]! -= jolt * i;
      const d = Math.max(0.05, this.piece),
        n = Math.min(20, Math.ceil((dt * Math.sqrt(G * (load + long))) / (0.6 * d))),
        h = dt / n;
      for (let q = 0; q < n; q++) {
        for (let i = 1; i < LAST; i++) {
          const up = off[i - 1]! - off[i]!,
            low = off[i + 1]! - off[i]!,
            at = load + long - i * d;
          speed[i]! +=
            h *
            ((G * (up * (at + d / 2) + low * (at - d / 2)) + 0.5 * (speed[i - 1]! + speed[i + 1]! - 2 * speed[i]!)) /
              (d * d) +
              wind * nx -
              2.2 * speed[i]!);
        }
        for (let i = 1; i < LAST; i++) off[i]! += h * speed[i]!;
      }
    }
    for (let i = 0; i < KNOTS; i++) {
      const t = i / LAST;
      k[i * 2] = a.x + x * t + nx * off[i]!;
      k[i * 2 + 1] = a.y + y * t + ny * off[i]!;
    }
  }
  /** Something brushes against it, a third of the way up. */
  pluck(v: number): void {
    for (let i = 1; i < LAST; i++) this.speed[i]! += v * Math.exp(-(((i - LAST * 0.7) / 1.6) ** 2));
  }
  /** Shot off here: what is left of it hangs from the top. */
  cut(x: number, y: number): void {
    const { uA, uC } = this.u,
      long = this.piece * LAST,
      left = clamp(uA.value.distanceTo(uC.value.set(x, y, uC.value.z)) / long, 0.05, 1);
    for (let i = 0; i < KNOTS; i++) {
      const j = Math.min(LAST, Math.round(i * left));
      this.off[i] = this.off[j]!;
      this.speed[i] = this.speed[j]!;
    }
    this.side *= left;
    this.set(uA.value.clone(), uC.value.clone(), 0);
    this.letGo(6);
  }
  /** Nobody on it any more. It was stretched, so its end jumps up; it whips about, and is drawn up into the flies. */
  letGo(jump = 3.4, tug = 0): void {
    if (this.free) return;
    this.free = true;
    const { uA, uC } = this.u,
      long = this.piece * LAST || 1,
      nx = (uA.value.y - uC.value.y) / long,
      ny = (uC.value.x - uA.value.x) / long;
    for (let i = 1; i < KNOTS; i++) {
      const v = this.speed[i]! + (this.side * i) / LAST;
      this.go[i * 2] = v * nx + tug * (i / LAST) ** 3;
      this.go[i * 2 + 1] = v * ny + jump * (i / LAST) ** 2;
    }
  }
  /** The loose end somebody still has in his hands: so long, straight up from there. */
  hold(x: number, y: number, z: number, long: number, vx: number, vy: number): void {
    this.free = true;
    this.piece = long / LAST;
    this.u.uLong.value = long;
    this.u.uA.value.set(x, y, z);
    this.u.uC.value.set(x, y + long, z);
    for (let i = 0; i < KNOTS; i++) {
      this.knots[i * 2] = x + 0.05 * Math.sin(i * 0.9) * (i / LAST);
      this.knots[i * 2 + 1] = y + this.piece * i;
      this.go[i * 2] = vx;
      this.go[i * 2 + 1] = vy;
    }
  }
  /** Not even that: it falls. */
  slip(): void {
    this.adrift = true;
  }
  get loose(): boolean {
    return this.free;
  }
  tie(o: THREE.Object3D): void {
    this.tag = o;
    this.mesh.parent?.add(o);
    this.dangle();
  }
  private dangle(): void {
    const k = this.knots,
      x = k[LAST * 2]!,
      y = k[LAST * 2 + 1]!;
    this.tag!.position.set(x, y, this.u.uC.value.z + 0.04);
    this.tag!.rotation.z = Math.atan2(x - k[LAST * 2 - 4]!, k[LAST * 2 - 3]! - y);
  }
  /** Loose. `hx, hy`: where it is held; or else it is drawn up from the top. */
  update(dt: number, hx?: number, hy?: number): void {
    if (!this.free || dt <= 0) return;
    const { knots: k, go, from, piece, adrift } = this,
      n = Math.min(8, Math.ceil(dt * 120)),
      h = dt / n,
      top = this.u.uA.value,
      sx = hx === undefined ? 0 : (hx - top.x) / n,
      sy = hy === undefined ? 0 : (hy - top.y) / n,
      // (A short end of rope is all fluff: the air takes it.)
      air = hx === undefined && !adrift ? 0.5 : 4,
      first = adrift ? 0 : 2;
    for (let q = 0; q < n; q++) {
      this.up += h;
      from.set(k);
      if (!adrift) {
        top.x += sx;
        top.y += hx === undefined ? Math.max(0, this.up - 0.4) * 9 * h : sy;
        k[0] = top.x;
        k[1] = top.y;
      }
      for (let i = first; i < KNOTS * 2; i += 2) {
        go[i]! *= 1 - air * h;
        go[i + 1] = go[i + 1]! * (1 - air * h) - G * h;
        k[i]! += go[i]! * h;
        k[i + 1]! += go[i + 1]! * h;
      }
      // No piece of it gets longer, and it does not fold like a sheet of paper.
      for (let r = 0; r < 7; r++)
        for (let i = 2; i < KNOTS * 2; i += 2) {
          apart(k, i - 2, i, piece, false, i === first ? 0 : 0.5);
          if (i > 2) apart(k, i - 4, i, piece * 1.25, true, i === first + 2 ? 0 : 0.5);
        }
      if (adrift)
        for (let i = 1; i < KNOTS * 2; i += 2)
          if (k[i]! < 0.03) {
            k[i] = 0.03;
            k[i - 1] = from[i - 1]! + (k[i - 1]! - from[i - 1]!) * 0.7;
          }
      for (let i = first; i < KNOTS * 2; i++) go[i] = clamp((k[i]! - from[i]!) / h, -30, 30);
    }
    if (this.tag) this.dangle();
    if (hx === undefined && !adrift && k[LAST * 2 + 1]! > 11.2) this.gone = true;
  }
  override dispose(): void {
    this.twin?.dispose();
    this.twin = null;
    if (this.tag) {
      this.tag.removeFromParent();
      drop((this.tag as THREE.Mesh).material as THREE.Material);
      this.tag = null;
    }
    super.dispose();
  }
}
/** Two knots are no further from each other than that (or, `least`, no nearer); `w`: how much of the way the first one goes. */
function apart(k: Float32Array, a: number, b: number, far: number, least: boolean, w: number): void {
  const x = k[b]! - k[a]!,
    y = k[b + 1]! - k[a + 1]!,
    d = Math.hypot(x, y) || 1e-5;
  if (least ? d >= far : d <= far) return;
  const s = (d - far) / d;
  k[a]! += x * s * w;
  k[a + 1]! += y * s * w;
  k[b]! -= x * s * (1 - w);
  k[b + 1]! -= y * s * (1 - w);
}
