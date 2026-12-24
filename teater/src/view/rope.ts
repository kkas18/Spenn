import * as THREE from 'three';
import { Spring } from '../core/math';
import { drop } from '../gfx/keep';
import { LAMP, lamps } from '../gfx/light';
import { shared } from '../gfx/skin';

/** A drawn line with some body to it: from one point to another, bent by a
 *  third, with a dark edge. Ropes are laid of strands and end in a knot;
 *  rubber is smooth with a light along it. */
const N = 26,
  geo = ((): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry(),
      p: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= N; i++) p.push(-1, i / N, 0, 1, i / N, 0);
    for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    return g;
  })();
const VERT = /* glsl */ `
uniform vec3 uA, uB, uC; uniform float uThick, uEnd, uLong, uLine, uTwist; varying vec2 vS; varying float vZ;
void main() {
  float t = position.y, s = 1.0 - t; vec3 p = s * s * uA + 2.0 * s * t * uB + t * t * uC; vec2 d = 2.0 * s * (uB.xy - uA.xy) + 2.0 * t * (uC.xy - uB.xy); d /= max(length(d), 1e-4);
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
    uShadow: shared.uShadow,
    uHaze: shared.uHaze,
    uDim: shared.uDim,
    ...lamps,
  };
  constructor(col: string, thick: number, twist = true) {
    this.u.uCol.value.set(col);
    this.u.uThick.value = this.u.uEnd.value = thick;
    this.u.uTwist.value = twist ? 1 : 0;
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    drop(this.mesh.material as THREE.Material);
  }
}

/** A rope somebody hangs from, bent by how it swings. */
export class RopeView extends Strand {
  private bow = new Spring(0, 60, 5);
  private up = 0;
  gone = false;
  private free = false;
  /** Something that is left hanging at the end of it. */ private tag: THREE.Object3D | null = null;
  constructor(col = '#d9b27a', thick = 0.05, far = 0) {
    super(col, thick);
    this.u.uFar.value = far;
  }
  /** Hangs from `a` to `c`; `swing` is the speed it moves sideways with. */
  set(a: THREE.Vector3, c: THREE.Vector3, swing: number, dt: number): void {
    this.u.uA.value.copy(a);
    this.u.uC.value.copy(c);
    const b = this.bow.step(dt, -swing * 0.1);
    this.u.uB.value.copy(a).lerp(c, 0.55);
    this.u.uB.value.x += b;
    this.u.uLong.value = a.distanceTo(c);
  }
  pluck(v: number): void {
    this.bow.kick(v);
  }
  /** Nobody on it any more: it whips about and is drawn up. */
  letGo(): void {
    this.free = true;
    this.bow.kick((Math.random() < 0.5 ? -1 : 1) * 6);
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
    const c = this.u.uC.value,
      a = this.u.uB.value;
    this.tag!.position.set(c.x, c.y, c.z + 0.04);
    this.tag!.rotation.z = Math.atan2(c.x - a.x, a.y - c.y) + 0.5 * Math.sin(this.up * 19);
  }
  update(dt: number): void {
    if (!this.free) return;
    this.up += dt;
    const v = Math.max(0, this.up - 0.28) * 9;
    const c = this.u.uC.value;
    c.y += v * dt * (1 + this.up);
    c.x += Math.sin(this.up * 14) * dt * 1.1;
    const b = this.bow.step(dt, 0);
    this.u.uB.value.lerpVectors(this.u.uA.value, c, 0.55);
    this.u.uB.value.x += b * 0.5;
    if (this.tag) this.dangle();
    if (c.y > this.u.uA.value.y - 0.4) this.gone = true;
  }
  override dispose(): void {
    if (this.tag) {
      this.tag.removeFromParent();
      drop((this.tag as THREE.Mesh).material as THREE.Material);
      this.tag = null;
    }
    super.dispose();
  }
}
