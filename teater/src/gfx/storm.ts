import * as THREE from 'three';
import { clamp, damp, fx } from '../core/math';
import { Cut, Flat } from './boards';
import { LAMP, lamps } from './light';
import { cloud } from './shapes';

/** Bad weather on a stage: rain that leans with the wind, leaves (they are
 *  bits), and lightning drawn as a crooked line with a dark edge. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TOPS = 11.6;

const RAIN_VERT = /* glsl */ `
attribute vec4 iR; uniform float uFall, uLean, uOn; varying vec2 vQ; varying float vZ, vA;
void main() {
  float sp = mix(0.80, 1.25, iR.w), h = 12.6, down = mod(iR.y * h + uFall * sp, h), len = mix(0.55, 1.35, iR.z), z = mix(-5.4, 1.15, iR.z), lean = uLean * 0.46;
  vec2 p = vec2((iR.x - 0.5) * 11.4 + lean * (down - 5.6), ${TOPS.toFixed(1)} - down), d = normalize(vec2(-lean, 1.0));
  vQ = position.xy; vZ = z; vA = step(fract(iR.x * 37.3 + iR.y * 11.7), uOn); p += d * position.y * len + vec2(d.y, -d.x) * position.x * mix(0.016, 0.031, iR.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, z, 1.0); if (vA < 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
}`;
const RAIN_FRAG = /* glsl */ `
${LAMP}
varying vec2 vQ; varying float vZ, vA;
void main() { float w = max(fwidth(vQ.x) * 0.8, 1e-3), a = smoothstep(1.0, 1.0 - w, abs(vQ.x)) * smoothstep(1.0, 0.25, vQ.y); vec3 c = lampOn(vec3(0.74, 0.88, 1.0), vZ, 0.0); gl_FragColor = vec4(c, a * 0.78);
  #include <colorspace_fragment>
}`;

/** How many corners a flash has, and its two side branches. */
const MAIN = 8,
  SIDE = 4,
  POINTS = MAIN + SIDE * 2;
export class Storm {
  readonly group = new THREE.Group();
  private rain: THREE.Mesh;
  private ur = { uFall: { value: 0 }, uLean: { value: 0 }, uOn: { value: 0 }, ...lamps };
  private flash: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private side: THREE.BufferAttribute;
  private ub = { uThin: { value: 0 } };
  private age = 9;
  /** 0 .. 1: how much it rains. */ private wet = 0;
  calm = false;
  private banks: Flat[] = [];
  private t = 0;
  private drift = 0;

  constructor(scene: THREE.Object3D, drops: number) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const r = new Float32Array(drops * 4);
    for (let i = 0; i < r.length; i++) r[i] = Math.random();
    g.setAttribute('iR', new THREE.InstancedBufferAttribute(r, 4));
    g.instanceCount = drops;
    this.rain = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: RAIN_VERT,
        fragmentShader: RAIN_FRAG,
        uniforms: this.ur,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 5.5;
    this.group.add(this.rain);
    const f = new THREE.BufferGeometry(),
      ix: number[] = [];
    for (const [a, n] of [
      [0, MAIN],
      [MAIN, SIDE],
      [MAIN + SIDE, SIDE],
    ] as const)
      for (let i = 0; i < n - 1; i++) {
        const q = (a + i) * 2;
        ix.push(q, q + 1, q + 3, q, q + 3, q + 2);
      }
    this.pos = new THREE.BufferAttribute(new Float32Array(POINTS * 6), 3);
    this.side = new THREE.BufferAttribute(new Float32Array(POINTS * 2), 1);
    for (let i = 0; i < POINTS; i++) {
      this.side.setX(i * 2, -1);
      this.side.setX(i * 2 + 1, 1);
    }
    f.setAttribute('position', this.pos);
    f.setAttribute('aSide', this.side);
    f.setIndex(ix);
    this.flash = new THREE.Mesh(
      f,
      new THREE.ShaderMaterial({
        uniforms: this.ub,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'attribute float aSide; varying float vS; void main() { vS = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying float vS; uniform float uThin; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); } void main() { float d = abs(vS) / max(uThin, 0.02); if (d > 1.0) discard; vec3 c = mix(vec3(0.06, 0.02, 0.16), vec3(1.0, 0.80, 0.14), crisp(0.74 - d)); c = mix(c, vec3(1.0, 1.0, 0.94), crisp(0.42 - d)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}',
      }),
    );
    this.flash.frustumCulled = false;
    this.flash.renderOrder = 5.8;
    this.flash.visible = false;
    this.group.add(this.flash);
    scene.add(this.group);
    this.group.visible = false;
    // Two banks of heavy clouds, let down on their ropes behind everybody.
    const bank = (
      l: readonly (readonly [number, number, number, number])[],
      z: number,
      a: string,
      b: string,
      c: string,
    ): void => {
      const cuts: Cut[] = l.flatMap(([x, y, w, s]) =>
          cloud(w, s, a, b, c).map((q) => ({ ...q, x: (q.x ?? 0) + x, y: (q.y ?? 0) + y })),
        ),
        k = new Flat(cuts, V(0, 0, z), true, false);
      this.banks.push(k);
      this.group.add(k.group);
    };
    bank(
      [
        [-4.0, 8.95, 3.0, 61],
        [-1.2, 9.35, 2.8, 62],
        [1.7, 9.0, 3.1, 63],
        [4.4, 9.35, 2.8, 64],
      ],
      -5.34,
      '#262a58',
      '#3e4680',
      '#6673ac',
    );
    bank(
      [
        [-2.7, 8.35, 2.5, 65],
        [0.5, 8.75, 2.2, 66],
        [3.3, 8.25, 2.7, 67],
      ],
      -5.12,
      '#343a70',
      '#565f9a',
      '#8793c6',
    );
  }
  /** One crooked line from a to b, as wide as w. */
  private line(from: number, n: number, a: THREE.Vector3, b: THREE.Vector3, w: number, jag: number): THREE.Vector3[] {
    const p: THREE.Vector3[] = [],
      d = b.clone().sub(a),
      l = Math.hypot(d.x, d.y) || 1,
      nx = -d.y / l,
      ny = d.x / l;
    let s = fx.chance(0.5) ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        k = i === 0 || i === n - 1 ? 0 : s * jag * fx.f(0.45, 1);
      s = -s;
      p.push(V(a.x + d.x * u + nx * k, a.y + d.y * u + ny * k, a.z + d.z * u));
    }
    for (let i = 0; i < n; i++) {
      const q = p[Math.max(0, i - 1)]!,
        r = p[Math.min(n - 1, i + 1)]!,
        m = Math.hypot(r.x - q.x, r.y - q.y) || 1,
        x = -(r.y - q.y) / m,
        y = (r.x - q.x) / m,
        k = w * (1 - 0.72 * (i / (n - 1)));
      const c = p[i]!;
      this.pos.setXYZ((from + i) * 2, c.x - x * k, c.y - y * k, c.z);
      this.pos.setXYZ((from + i) * 2 + 1, c.x + x * k, c.y + y * k, c.z);
    }
    return p;
  }
  /** Lightning, down to this place. */
  strike(to: THREE.Vector3): void {
    const a = V(clamp(to.x + fx.f(-1.6, 1.6), -2.8, 2.8), TOPS + 0.6, to.z),
      long = a.y - to.y,
      p = this.line(0, MAIN, a, to, 0.27, 0.22 + 0.06 * long);
    for (const [k, i, s] of [
      [0, 2, 1],
      [1, 4, -1],
    ] as const) {
      const o = p[i]!,
        b = V(o.x + s * fx.f(0.8, 1.5), o.y - fx.f(0.9, 1.7), o.z);
      this.line(MAIN + SIDE * k, SIDE, o, b, 0.13, 0.2);
    }
    this.pos.needsUpdate = true;
    this.age = 0;
  }
  update(dt: number, on: boolean, wind: number): void {
    this.wet = damp(this.wet, on ? 1 : 0, on ? 1.6 : 3, dt);
    this.age += dt;
    const w = this.wet > 0.02;
    this.group.visible = w || this.age < 0.4;
    this.rain.visible = w;
    this.ur.uOn.value = this.wet;
    this.ur.uFall.value += dt * 15.5;
    this.ur.uLean.value = damp(this.ur.uLean.value, wind, 6, dt);
    this.t += dt;
    this.drift = damp(this.drift, wind, 1.2, dt);
    this.banks.forEach((b, i) => {
      const k = clamp(this.wet * 1.15),
        up = (1 - k * k * (3 - 2 * k)) * 4.6;
      b.group.position.set(
        this.drift * (0.35 + 0.35 * i) + 0.1 * Math.sin(this.t * 0.6 + i * 2),
        up + 0.05 * Math.sin(this.t * 0.9 + i),
        b.at.z,
      );
    });
    // Here, gone, here again and thinner and thinner; for those who want it calm it only fades.
    const t = this.age;
    this.flash.visible = t < 0.36 && (this.calm || t < 0.07 || t > 0.115);
    this.ub.uThin.value = t < 0.07 ? 1 : clamp(1 - (t - 0.12) / 0.26) ** 0.7;
  }
  get wetness(): number {
    return this.wet;
  }
  clear(): void {
    this.wet = 0;
    this.age = 9;
    this.group.visible = false;
  }
}
