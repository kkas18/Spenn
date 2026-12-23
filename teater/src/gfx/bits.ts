import * as THREE from 'three';
import { clamp, fx, TAU } from '../core/math';
import { shared } from './skin';

/** Everything small that flies: juice, crumbs, paper, smoke, stars, hair.
 *  One draw call for all of it. */
export const enum K { drop, paper, puff, spark, star, tuft, ring, candy, crumb, ice, flame, note }

const VERT = /* glsl */ `
attribute vec3 iPos, iVel; attribute vec4 iCol, iA;
varying vec2 vQ; varying vec4 vCol; varying float vKind, vLife, vSeed, vTurn;
void main() {
  vKind = iA.z; vLife = iA.w; vCol = iCol; vQ = position.xy; vSeed = fract(iA.y * 0.7131); vTurn = 1.0;
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  float s = iA.x, r = iA.y; vec2 q = position.xy;
  if (vKind < 0.5 || vKind == 3.0) {                    // drops and sparks stretch along their way
    vec2 v = (viewMatrix * vec4(iVel, 0.0)).xy; float l = length(v);
    vec2 d = l > 0.01 ? v / l : vec2(1.0, 0.0);
    float k = vKind == 3.0 ? 1.0 + min(l * 0.32, 7.0) : 1.0 + min(l * 0.055, 1.3);
    q *= vec2(k, vKind == 3.0 ? 0.55 : 1.0 / sqrt(k));
    q = vec2(d.x * q.x - d.y * q.y, d.y * q.x + d.x * q.y);
  } else {
    if (vKind == 1.0 || vKind == 7.0) { vTurn = cos(r * 2.3 + vSeed * 9.0); q.y *= vKind == 1.0 ? 0.22 + 0.78 * abs(vTurn) : 1.0; q.x *= vKind == 1.0 ? 0.62 : 1.0; }
    float c = cos(r), z = sin(r); q = vec2(c * q.x - z * q.y, z * q.x + c * q.y);
  }
  mv.xy += q * s;
  gl_Position = projectionMatrix * mv;
  if (abs(vKind - 2.0) < 0.5 || abs(vKind - 6.0) < 0.5) { vec4 b = projectionMatrix * (mv + vec4(0.0, 0.0, 0.4 + s * 2.6, 0.0)); gl_Position.z = b.z / b.w * gl_Position.w; }  // smoke and rings are not cut off by the floor
}`;

const FRAG = /* glsl */ `
varying vec2 vQ; varying vec4 vCol; varying float vKind, vLife, vSeed, vTurn;
uniform sampler2D tNoise; uniform vec3 uKey, uRimA, uRimB;
float star(vec2 p, float r, float k) { float a = atan(p.x, p.y), n = 6.2831853 / 5.0; a = mod(a + n * 0.5, n) - n * 0.5; vec2 q = length(p) * vec2(sin(abs(a)), cos(a)); vec2 e = vec2(sin(n * 0.5) * r * k, cos(n * 0.5) * r * k) - vec2(0.0, r); vec2 w = q - vec2(0.0, r); vec2 m = vec2(e.y, -e.x) / length(e); return dot(w, m); }
void main() {
  float kind = floor(vKind + 0.5);                       // what is passed on is not always whole
  vec2 q = vQ; float r = length(q); vec3 c = vCol.rgb; float a = 0.0, add = 0.0;
  if (kind < 0.5) {                                     // a drop: a wet ball
    if (r > 1.0) discard; float z = sqrt(1.0 - r * r); vec3 n = vec3(q, z);
    float d = clamp(dot(n, normalize(vec3(-0.45, 0.65, 0.6))), 0.0, 1.0);
    c = c * (0.30 + 0.85 * d) + c * uRimA * pow(1.0 - z, 2.0) * 0.6 + uKey * smoothstep(0.90, 0.97, dot(n, normalize(vec3(-0.35, 0.62, 0.70)))) * 0.85;
    a = smoothstep(1.0, 0.86, r) * vCol.a;
  } else if (kind == 1.0) {                             // paper
    if (max(abs(q.x), abs(q.y)) > 0.94) discard; c *= 0.55 + 0.75 * abs(vTurn); c += step(0.93, abs(vTurn)) * 0.45; a = vCol.a;
  } else if (kind == 2.0) {                             // a puff of smoke or dust
    float t = 1.0 - vLife; vec2 o = vec2(vSeed * 7.0, vSeed * 3.0);
    float n = texture2D(tNoise, q * 0.14 + o + vec2(0.0, -t * 0.05)).y * 0.6 + texture2D(tNoise, q * 0.30 + o * 1.7).z * 0.4;
    float h = (1.0 - r * r) + (n - 0.5) * 0.9; if (h < 0.02) discard;
    float k = smoothstep(0.05, 0.40, h); vec3 nn = normalize(vec3(q * 1.1 + (n - 0.5), 0.75));
    c *= 0.55 + 0.6 * clamp(dot(nn, normalize(vec3(-0.4, 0.7, 0.5))), 0.0, 1.0); c += uRimB * 0.10 * r;
    a = k * vCol.a * smoothstep(0.0, 0.35, vLife);
  } else if (kind == 3.0) {                             // a spark
    float g = pow(clamp(1.0 - r, 0.0, 1.0), 1.6); add = 1.0; c *= g * 3.2 * vCol.a * smoothstep(0.0, 0.4, vLife);
  } else if (kind == 4.0) {                             // a cartoon star with a dark edge
    float d = star(q, 0.92, 0.50); if (d < 0.0) discard; vec3 deep = c * 0.34;
    c = mix(deep, c * (0.95 + 0.35 * q.y), smoothstep(0.07, 0.11, d)); a = smoothstep(0.0, 0.04, d) * vCol.a;
  } else if (kind == 5.0) {                             // a tuft of hair
    float x = q.x + 0.55 * q.y * q.y - 0.2; float w = 0.34 * (1.0 - smoothstep(-0.9, 0.95, q.y)); if (abs(q.y) > 0.95 || abs(x) > w) discard;
    c *= 0.70 + 0.5 * smoothstep(-1.0, 1.0, q.y) - 0.35 * abs(x) / max(w, 0.01); a = vCol.a;
  } else if (kind == 6.0) {                             // a ring of air
    float w = mix(0.03, 0.20, vLife), an = atan(q.y, q.x), n = texture2D(tNoise, vec2(an * 0.32 + vSeed, vSeed * 5.0)).z;
    float g = smoothstep(0.92, 0.89, r) * smoothstep(0.90 - w, 0.90, r) * mix(1.0, smoothstep(0.32, 0.62, n), 0.75); add = 1.0; c *= g * vCol.a * smoothstep(0.0, 0.5, vLife) * 1.5;
  } else if (kind == 7.0) {                             // a sweet in its paper
    float b = length(q * vec2(1.0, 1.25)); vec2 w = vec2(abs(q.x), q.y); float wing = step(0.45, w.x) * step(abs(w.y), (w.x - 0.40) * 0.95) * step(w.x, 0.96);
    if (b > 0.56 && wing < 0.5) discard; float s = smoothstep(-0.1, 0.1, sin((q.x + q.y * 0.5) * 11.0)); c = mix(c, vec3(1.0), s * 0.85 * step(b, 0.56));
    c *= b < 0.56 ? 0.75 + 0.55 * clamp(q.y + 0.5, 0.0, 1.0) : 0.75; c += smoothstep(0.16, 0.05, length(q - vec2(-0.16, 0.20))) * 0.7; a = vCol.a;
  } else if (kind == 8.0) {                             // a crumb
    float e = 0.72 + 0.22 * sin(atan(q.y, q.x) * 3.0 + vSeed * 20.0); if (r > e) discard; c *= 0.62 + 0.6 * clamp(0.5 + q.y * 0.6 - q.x * 0.35, 0.0, 1.0); a = vCol.a;
  } else if (kind == 9.0) {                             // a splinter of ice
    float e = max(abs(q.x) * 1.7 + abs(q.y) * 0.85, abs(q.y)); if (e > 0.95) discard; float f = step(0.0, q.x + q.y * 0.3); c = mix(c * 0.75, vec3(1.0), 0.25 + 0.5 * f); c += smoothstep(0.75, 0.95, e) * 0.35; a = 0.85 * vCol.a;
  } else if (kind == 10.0) {                            // a tongue of flame
    float t = 1.0 - vLife, n = texture2D(tNoise, vec2(q.x * 0.22 + vSeed, q.y * 0.16 - t * 0.7)).y; float h = 1.0 - r + (n - 0.5) * 0.9; if (h < 0.05) discard;
    vec3 hot = mix(vec3(1.6, 0.22, 0.03), vec3(2.4, 1.35, 0.35), smoothstep(0.25, 0.8, h * vLife + 0.1)); c = hot * vCol.a; a = smoothstep(0.05, 0.3, h) * 0.45 * vLife; c *= smoothstep(0.05, 0.3, h) * vLife; add = 1.0;
  } else {                                               // a Z
    vec2 p = q * 1.15; float t = max(abs(p.y), abs(p.x)); if (t > 0.9) discard; float bar = step(0.52, abs(p.y)), dia = step(abs(p.x - p.y * 0.95), 0.30); if (bar + dia < 0.5) discard; a = vCol.a * smoothstep(0.0, 0.3, vLife);
  }
  if (add > 0.5) gl_FragColor = vec4(c, kind == 10.0 ? a : 0.0); else gl_FragColor = vec4(c * a, a);
}`;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = new THREE.Color();
export const PARTY = ['#ff4f6d', '#ffc93a', '#3fc7e8', '#7be04a', '#b06bff', '#ff8a2e'];

export class Bits {
  readonly mesh: THREE.Mesh;
  private n = 0; private at = 0;
  // place, speed, size, turn, spin, kind, age, life, fall, drag, colour, alpha, end size
  private p: Float32Array; private v: Float32Array; private c: Float32Array; private a: Float32Array;
  private spin: Float32Array; private age: Float32Array; private life: Float32Array; private fall: Float32Array; private drag: Float32Array; private size: Float32Array; private grow: Float32Array; private delay: Float32Array;
  private ip: THREE.InstancedBufferAttribute; private iv: THREE.InstancedBufferAttribute; private ic: THREE.InstancedBufferAttribute; private ia: THREE.InstancedBufferAttribute;
  /** Called when a drop lands on the floor. */
  onFloor: ((x: number, z: number, r: number, col: THREE.Color) => void) | null = null;

  constructor(readonly max = 700, private rate = 1) {
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.a = new Float32Array(max * 4);
    this.spin = new Float32Array(max); this.age = new Float32Array(max); this.life = new Float32Array(max); this.fall = new Float32Array(max); this.drag = new Float32Array(max); this.size = new Float32Array(max); this.grow = new Float32Array(max); this.delay = new Float32Array(max);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n: number) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); b.setUsage(THREE.DynamicDrawUsage); return b; };
    this.ip = at(3); this.iv = at(3); this.ic = at(4); this.ia = at(4); g.setAttribute('iPos', this.ip); g.setAttribute('iVel', this.iv); g.setAttribute('iCol', this.ic); g.setAttribute('iA', this.ia); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tNoise: shared.tNoise, uKey: { value: new THREE.Color('#fff2dc') }, uRimA: shared.uRimA, uRimB: shared.uRimB }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  get alive(): number { return this.n; }

  /** One bit. Colours are given as on screen (sRGB). */
  add(kind: K, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, c: string | THREE.Color, o: { fall?: number; drag?: number; spin?: number; alpha?: number; grow?: number; turn?: number; delay?: number } = {}): void {
    let i = this.n; if (i >= this.max) { i = this.at; this.at = (this.at + 7) % this.max; } else this.n++;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); if (typeof c === 'string') col.set(c); else col.copy(c);
    this.c.set([col.r, col.g, col.b, o.alpha ?? 1], i * 4); this.a.set([size, o.turn ?? fx.f(TAU), kind, 1], i * 4);
    this.spin[i] = o.spin ?? 0; this.age[i] = 0; this.life[i] = life; this.fall[i] = o.fall ?? 0; this.drag[i] = o.drag ?? 0; this.size[i] = size; this.grow[i] = o.grow ?? 1; this.delay[i] = o.delay ?? 0;
  }
  private many(n: number): number { const x = n * this.rate; return Math.floor(x) + (fx.chance(x % 1) ? 1 : 0); }

  /** Juice out of something that burst, mostly along `d`. */
  splash(p: THREE.Vector3, d: THREE.Vector3, n: number, c: string, power = 1, r = 0.075): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU), s = (1.2 + 4.6 * fx.f() ** 1.4) * power, up = fx.f(0.2, 1);
      this.add(K.drop, p.x + Math.cos(a) * 0.1, p.y + Math.sin(a) * 0.1, p.z + 0.1, Math.cos(a) * s + d.x * 2.4 * power, Math.sin(a) * s * 0.8 + up * 2.6 * power, fx.f(0.4, 2.8) * power + d.z, r * fx.f(0.35, 1.25) * (fx.chance(0.14) ? 1.7 : 1), fx.f(0.55, 1.2), c, { fall: 15 });
    }
  }
  crumbs(p: THREE.Vector3, n: number, cols: string[], power = 1, r = 0.07): void { for (let i = this.many(n); i > 0; i--) { const a = fx.f(TAU), s = fx.f(1, 5) * power; this.add(K.crumb, p.x, p.y, p.z + 0.1, Math.cos(a) * s, Math.sin(a) * s + 1.8, fx.f(0, 2.5), r * fx.f(0.5, 1.3), fx.f(0.6, 1.2), fx.pick(cols), { fall: 15, spin: fx.f(-12, 12) }); } }
  /** Paper from a cannon. `d` is the way it points. */
  confetti(p: THREE.Vector3, d: THREE.Vector3, n: number, power = 8, wide = 0.5, cols = PARTY): void {
    for (let i = this.many(n); i > 0; i--) { const s = power * fx.f(0.35, 1.05); this.add(K.paper, p.x + fx.f(-0.1, 0.1), p.y, p.z + fx.f(-0.1, 0.1), (d.x + fx.f(-wide, wide)) * s, (d.y + fx.f(-wide, wide) * 0.6) * s, (d.z + fx.f(-wide, wide)) * s, fx.f(0.05, 0.095), fx.f(2.2, 4.2), fx.pick(cols), { fall: 5.2, drag: 2.3, spin: fx.f(-7, 7) }); }
  }
  /** A slow fall of paper from the flies. */
  rain(n: number, w = 3.4, cols = PARTY): void { for (let i = this.many(n); i > 0; i--) this.add(K.paper, fx.f(-w, w), fx.f(9.2, 11.5), fx.f(-1.6, 1.8), fx.f(-0.6, 0.6), fx.f(-1.5, 0), fx.f(-0.3, 0.3), fx.f(0.05, 0.095), fx.f(4, 6.5), fx.pick(cols), { fall: 3.6, drag: 1.9, spin: fx.f(-6, 6) }); }
  puff(p: THREE.Vector3, n: number, c: string, size = 0.3, speed = 1.4, o: { up?: number; life?: number; alpha?: number; flat?: number } = {}): void {
    for (let i = this.many(n); i > 0; i--) { const a = fx.f(TAU), s = speed * fx.f(0.3, 1); this.add(K.puff, p.x + Math.cos(a) * size * 0.4, p.y + Math.sin(a) * size * 0.4 * (o.flat ?? 1), p.z + fx.f(-0.1, 0.2), Math.cos(a) * s, Math.sin(a) * s * (o.flat ?? 1) + (o.up ?? 0.3), fx.f(-0.2, 0.5) * s, size * fx.f(0.6, 1.2), (o.life ?? 0.7) * fx.f(0.7, 1.3), c, { drag: 3, spin: fx.f(-1, 1), alpha: o.alpha ?? 0.92, grow: 1.9 }); }
  }
  sparks(p: THREE.Vector3, n: number, c: string, speed = 6, size = 0.05, fall = 7): void { for (let i = this.many(n); i > 0; i--) { const a = fx.f(TAU), s = speed * fx.f(0.25, 1); this.add(K.spark, p.x, p.y, p.z, Math.cos(a) * s, Math.sin(a) * s + 0.6, fx.f(-0.4, 1) * s * 0.5, size * fx.f(0.6, 1.4), fx.f(0.25, 0.7), c, { fall, drag: 1.4 }); } }
  stars(p: THREE.Vector3, n: number, speed = 4, size = 0.13, c: string | string[] = '#ffd23a'): void { for (let i = this.many(n); i > 0; i--) { const a = fx.f(TAU), s = speed * fx.f(0.4, 1); this.add(K.star, p.x, p.y, p.z + 0.2, Math.cos(a) * s, Math.sin(a) * s + 1.4, fx.f(0, 1.4), size * fx.f(0.6, 1.25), fx.f(0.5, 0.95), typeof c === 'string' ? c : fx.pick(c), { fall: 9, drag: 1.2, spin: fx.f(-8, 8) }); } }
  tufts(p: THREE.Vector3, n: number, c: string, dir = 0): void { for (let i = this.many(n); i > 0; i--) { const a = fx.f(TAU), s = fx.f(0.8, 3); this.add(K.tuft, p.x + Math.cos(a) * 0.2, p.y + Math.sin(a) * 0.2, p.z + 0.2, Math.cos(a) * s + dir, Math.sin(a) * s + 1.2, fx.f(0, 1), fx.f(0.07, 0.13), fx.f(0.8, 1.7), c, { fall: 2.8, drag: 2.2, spin: fx.f(-4, 4) }); } }
  ring(p: THREE.Vector3, size: number, c: string, life = 0.4, alpha = 0.8): void { this.add(K.ring, p.x, p.y, p.z + 0.2, 0, 0, 0, size, life, c, { alpha, grow: 0.25 }); }
  sweets(p: THREE.Vector3, n: number): void { for (let i = n; i > 0; i--) { const a = fx.f(TAU), s = fx.f(1.5, 5); this.add(K.candy, p.x, p.y, p.z, Math.cos(a) * s, Math.sin(a) * s * 0.7 + 3.4, fx.f(-0.5, 2.6), fx.f(0.13, 0.20), fx.f(1.4, 2.4), fx.pick(PARTY), { fall: 12, drag: 0.4, spin: fx.f(-9, 9) }); } }
  ice(p: THREE.Vector3, n: number, power = 1): void { for (let i = this.many(n); i > 0; i--) { const a = fx.f(TAU), s = fx.f(1.5, 6) * power; this.add(K.ice, p.x + Math.cos(a) * 0.3, p.y + Math.sin(a) * 0.4, p.z + 0.1, Math.cos(a) * s, Math.sin(a) * s + 2, fx.f(0, 3), fx.f(0.07, 0.19), fx.f(0.6, 1.1), '#a8e8ff', { fall: 14, spin: fx.f(-14, 14) }); } }
  flame(p: THREE.Vector3, n: number, size = 0.22): void { for (let i = this.many(n); i > 0; i--) this.add(K.flame, p.x + fx.f(-0.15, 0.15), p.y + fx.f(-0.15, 0.15), p.z, fx.f(-0.5, 0.5), fx.f(0.6, 1.8), 0, size * fx.f(0.7, 1.4), fx.f(0.25, 0.5), '#ffffff', { grow: 0.4, spin: fx.f(-3, 3) }); }
  zed(p: THREE.Vector3): void { this.add(K.note, p.x, p.y, p.z, 0.35, 0.75, 0, 0.10, 1.5, '#dfe8ff', { grow: 2.0, turn: fx.f(-0.25, 0.25), spin: fx.f(-0.2, 0.2) }); }

  update(dt: number): void {
    const { p, v, a, c } = this;
    for (let i = 0; i < this.n; i++) {
      if (this.delay[i]! > 0) { this.delay[i]! -= dt; a[i * 4 + 3] = 0; continue; }
      const age = (this.age[i]! += dt), k = 1 - age / this.life[i]!, j = i * 3; const kind = a[i * 4 + 2]!;
      const floor = p[j + 1]! < 0.03 && v[j + 1]! < 0 && p[j + 2]! < 2.6 && kind !== K.puff && kind !== K.ring;
      if (floor) {
        if (kind === K.drop) { if (this.onFloor && a[i * 4]! > 0.05 && fx.chance(0.35)) this.onFloor(p[j]!, p[j + 2]!, a[i * 4]!, col.setRGB(c[i * 4]!, c[i * 4 + 1]!, c[i * 4 + 2]!)); this.age[i] = 1e9; }
        else if (kind === K.paper) { p[j + 1] = 0.03; v[j] = v[j + 1] = v[j + 2] = 0; this.spin[i] = 0; this.fall[i] = 0; }
        else { p[j + 1] = 0.03; v[j + 1] = -v[j + 1]! * 0.45; v[j]! *= 0.7; v[j + 2]! *= 0.7; }
      }
      if (this.age[i]! >= this.life[i]!) {                                                 // the last one takes its place
        const l = --this.n; if (l !== i) { for (let q = 0; q < 3; q++) { p[j + q] = p[l * 3 + q]!; v[j + q] = v[l * 3 + q]!; } for (let q = 0; q < 4; q++) { a[i * 4 + q] = a[l * 4 + q]!; c[i * 4 + q] = c[l * 4 + q]!; } for (const s of [this.spin, this.age, this.life, this.fall, this.drag, this.size, this.grow, this.delay]) s[i] = s[l]!; }
        i--; continue;
      }
      const f = Math.exp(-this.drag[i]! * dt); v[j]! *= f; v[j + 1] = v[j + 1]! * f - this.fall[i]! * dt; v[j + 2]! *= f;
      if (kind === K.paper) { v[j]! += Math.sin(age * 5 + i) * dt * 2.2; }
      p[j]! += v[j]! * dt; p[j + 1]! += v[j + 1]! * dt; p[j + 2]! += v[j + 2]! * dt; a[i * 4 + 1]! += this.spin[i]! * dt; a[i * 4 + 3] = k;
      const g = this.grow[i]!, s0 = this.size[i]!; let s = s0;
      if (kind === K.puff || kind === K.note) s = s0 * (1 + (g - 1) * (1 - k * k)); else if (kind === K.ring) s = s0 * (g + (1 - g) * (1 - k * k * k)); else if (kind === K.flame) s = s0 * (g + (1 - g) * k); else s = s0 * clamp(k * 4) * clamp(0.4 + age * 14);
      a[i * 4] = s;
    }
    const n = this.n; (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n; this.mesh.visible = n > 0; if (!n) return;
    for (const [at, src, w] of [[this.ip, p, 3], [this.iv, v, 3], [this.ic, c, 4], [this.ia, a, 4]] as const) { (at.array as Float32Array).set(src.subarray(0, n * w)); at.clearUpdateRanges(); at.addUpdateRange(0, n * w); at.needsUpdate = true; }
    // Those still waiting are not to be seen.
    for (let i = 0; i < n; i++) if (this.delay[i]! > 0) (this.ia.array as Float32Array)[i * 4] = 0;
  }
  clear(): void { this.n = 0; }
}
export { V };
