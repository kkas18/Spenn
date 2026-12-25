import * as THREE from 'three';
import { fx, TAU } from '../core/math';
import { LAMP, lamps } from './light';
import { shared } from './skin';

/** Food where it landed, on its way down if the sheet is upright, and
 *  rocking with that sheet. Drawn as one batch. */
const MAX = 44;
const VERT = /* glsl */ `
attribute vec4 iAt, iRot, iCol, iB;                       // place + size, turn (cos, sin) + lying flat + cell, colour + alpha, age, run, seed
varying vec2 vQ; varying vec4 vCol; varying vec3 vB; varying float vCell, vFlat, vZ; varying vec2 vR;
void main() {
  vZ = iAt.z; vQ = position.xy; vCol = iCol; vB = iB.xyz; vCell = iRot.w; vFlat = iRot.z; vR = iRot.xy;
  float pop = 1.0 - exp(-iB.x * 30.0); pop *= 1.0 + 0.16 * exp(-iB.x * 9.0) * cos(iB.x * 40.0);
  vQ.y -= max(-position.y, 0.0) * iB.y * 1.4; vec2 q = vQ * iAt.w * pop;                 // room below for what runs
  vec3 p = iRot.z > 0.5 ? iAt.xyz + vec3(q.x, 0.0, -q.y) : iAt.xyz + vec3(q, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vec4 b = projectionMatrix * (mv + vec4(0.0, 0.0, iRot.z > 0.5 ? 0.06 : 0.16, 0.0)); gl_Position.z = b.z / b.w * gl_Position.w;  // clear of what is painted on the sheet
}`;
const FRAG = /* glsl */ `
${LAMP}
varying vec2 vQ; varying vec4 vCol; varying vec3 vB; varying float vCell, vFlat, vZ; varying vec2 vR;
uniform sampler2D tSplat, tNoise; uniform vec3 uShadow; uniform float uDim;
float thick(vec2 q) {
  // Three or four drops of it run down, each at its own speed.
  float r0 = 0.0; for (int i = 0; i < 4; i++) { float f = float(i), u = (q.x - (fract(vB.z * 7.13 + f * 0.377) - 0.5) * 1.15) / (0.075 + 0.07 * fract(vB.z * 3.7 + f * 0.61)); if (abs(u) < 1.0) r0 = max(r0, vB.y * (0.3 + fract(vB.z * 5.1 + f * 0.29)) * sqrt(1.0 - u * u)); }
  if (q.y < -0.2) q.y = min(q.y + r0, -0.2);
  vec2 r = vec2(vR.x * q.x - vR.y * q.y, vR.y * q.x + vR.x * q.y); if (max(abs(r.x), abs(r.y)) > 0.98) return 0.0;
  float k = floor(vCell + 0.5); vec2 cell = vec2(mod(k, 2.0), floor(k * 0.5)); return texture2D(tSplat, (cell + r * 0.5 + 0.5) * 0.5).r;
}
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
void main() {
  float h = thick(vQ); if (h < 0.09) discard; float e = 0.05; vec2 g = vec2(thick(vQ + vec2(e, 0.0)) - thick(vQ - vec2(e, 0.0)), thick(vQ + vec2(0.0, e)) - thick(vQ - vec2(0.0, e)));
  float dry = smoothstep(1.0, 7.0, vB.x); vec3 base = vCol.rgb, c;
  // Seeds, if it is something red.
  if (base.g < 0.2) { vec2 q = vQ * 4.2 + vB.z * 7.0, id = floor(q); vec4 r = texture2D(tNoise, (id + 0.5) * 0.173); q = fract(q) - 0.5 + (r.xy - 0.5) * 0.8; float w = r.z * 6.2831853; q = vec2(cos(w) * q.x - sin(w) * q.y, sin(w) * q.x + cos(w) * q.y); base = mix(base, base.b > 0.05 ? vec3(0.03, 0.01, 0.02) : vec3(1.0, 0.70, 0.26), crisp(0.16 - length(q * vec2(1.0, 1.75))) * crisp(h - 0.34)); }
  // Flat, with a shade along the lower right and a shine along the upper left, and a dark edge.
  c = mix(base, base * uShadow, crisp(g.y * 0.9 - g.x * 0.55 - 0.10)); c = mix(c, vec3(1.0), crisp(g.x * 0.6 - g.y - 0.26) * crisp(h - 0.24) * crisp(0.62 - h) * (1.0 - dry)); c = mix(mix(vCol.rgb * 0.18, vec3(0.045, 0.010, 0.040), 0.35), c, crisp(h - 0.185));
  gl_FragColor = vec4(lamp(c * uDim, vZ), crisp(h - 0.10) * vCol.a);
  #include <colorspace_fragment>
}`;

export class Splats {
  readonly mesh: THREE.Mesh;
  private at = 0;
  private list: {
    age: number;
    life: number;
    run: number;
    on: boolean;
    by: THREE.Object3D | null;
    at: THREE.Vector3;
  }[] = [];
  private a: THREE.InstancedBufferAttribute;
  private r: THREE.InstancedBufferAttribute;
  private c: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  constructor(sheet: THREE.Texture) {
    const g = new THREE.InstancedBufferGeometry();
    const p: number[] = [],
      ix: number[] = [],
      N = 6;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= 1; i++) p.push(i * 2 - 1, (j / N) * 2 - 1, 0);
    for (let j = 0; j < N; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    const mk = () => {
      const x = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      x.setUsage(THREE.DynamicDrawUsage);
      return x;
    };
    this.a = mk();
    this.r = mk();
    this.c = mk();
    this.b = mk();
    g.setAttribute('iAt', this.a);
    g.setAttribute('iRot', this.r);
    g.setAttribute('iCol', this.c);
    g.setAttribute('iB', this.b);
    g.instanceCount = MAX;
    sheet.colorSpace = THREE.NoColorSpace;
    sheet.minFilter = THREE.LinearMipmapLinearFilter;
    sheet.anisotropy = 4;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          tSplat: { value: sheet },
          tNoise: shared.tNoise,
          uShadow: shared.uShadow,
          uDim: shared.uDim,
          ...lamps,
        },
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.list = Array.from({ length: MAX }, () => ({
      age: 0,
      life: 0,
      run: 0,
      on: false,
      by: null,
      at: new THREE.Vector3(),
    }));
  }
  /** `flat` on the floor, else upright facing the seats; `by` is the sheet it sticks to. */
  put(
    x: number,
    y: number,
    z: number,
    r: number,
    c: string | THREE.Color,
    flat: boolean,
    life = 11,
    run = 0.55,
    by: THREE.Object3D | null = null,
  ): void {
    // On the floor no stain reaches the footlights.
    if (flat) r = Math.min(r, 2.3 - z);
    if (r < 0.05) return;
    const i = this.at;
    this.at = (this.at + 1) % MAX;
    const s = this.list[i]!,
      t = fx.f(TAU),
      k = tmp.set(c as THREE.ColorRepresentation);
    s.on = true;
    s.age = 0;
    s.life = life;
    s.by = by;
    if (by) {
      by.updateMatrixWorld();
      by.worldToLocal(s.at.set(x, y, z));
    }
    s.run = flat ? 0 : run * fx.f(0.6, 1.3);
    this.a.setXYZW(i, x, y, z, r);
    this.r.setXYZW(i, Math.cos(t), Math.sin(t), flat ? 1 : 0, fx.i(4));
    this.c.setXYZW(i, k.r, k.g, k.b, 1);
    this.b.setXYZW(i, 0, 0, fx.f(), 0);
    for (const q of [this.a, this.r, this.c, this.b]) q.needsUpdate = true;
  }
  update(dt: number): void {
    let any = false;
    this.list.forEach((s, i) => {
      if (!s.on) return;
      any = true;
      s.age += dt;
      const left = s.life - s.age;
      if (left <= 0) {
        s.on = false;
        this.a.setW(i, 0);
        this.a.needsUpdate = true;
        return;
      }
      if (s.by) {
        if (!s.by.parent) {
          s.on = false;
          this.a.setW(i, 0);
          this.a.needsUpdate = true;
          return;
        }
        const p = s.by.localToWorld(place.copy(s.at));
        this.a.setXYZ(i, p.x, p.y, p.z);
        this.a.needsUpdate = true;
      }
      this.b.setX(i, s.age);
      this.b.setY(i, s.run * (1 - Math.exp(-s.age * 0.55)));
      this.c.setW(i, Math.min(1, left / 1.6));
    });
    this.mesh.visible = any;
    if (any) {
      this.b.needsUpdate = true;
      this.c.needsUpdate = true;
    }
  }
  clear(): void {
    this.list.forEach((s, i) => {
      s.on = false;
      s.by = null;
      this.a.setW(i, 0);
    });
    this.a.needsUpdate = true;
  }
}
const tmp = new THREE.Color(),
  place = new THREE.Vector3();
