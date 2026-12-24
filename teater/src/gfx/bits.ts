import * as THREE from 'three';
import { clamp, fx, TAU } from '../core/math';
import { LAMP, lamps } from './light';
import { shared } from './skin';

/** Everything small that flies, drawn as in a cartoon: juice, crumbs, paper,
 *  smoke that is eaten away, stars, hair, the flash of a blow. Flat colours
 *  with a dark edge, one draw call for all of it. */
export const enum K {
  drop,
  paper,
  puff,
  spark,
  star,
  tuft,
  ring,
  candy,
  crumb,
  ice,
  flame,
  note,
  burst,
  steam,
  dash,
  leaf,
  tone,
}

const VERT = /* glsl */ `
attribute vec3 iPos, iVel; attribute vec4 iCol, iA;
varying vec2 vQ; varying vec4 vCol; varying float vKind, vLife, vSeed, vTurn, vSize;
void main() {
  vKind = iA.z; vLife = iA.w; vCol = iCol; vQ = position.xy; vSeed = fract(iA.y * 0.7131); vTurn = 1.0;
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  float s = iA.x, r = iA.y; vec2 q = position.xy; vSize = s;
  if (vKind < 0.5 || vKind == 3.0 || vKind == 14.0) {   // drops, sparks and dashes stretch along their way
    vec2 v = (viewMatrix * vec4(iVel, 0.0)).xy; float l = length(v); vec2 d = l > 0.01 ? v / l : vec2(1.0, 0.0);
    float k = vKind == 3.0 ? 1.0 + min(l * 0.32, 6.0) : vKind == 14.0 ? 6.0 : 1.0 + min(l * 0.075, 1.5);
    q *= vec2(k, vKind < 0.5 ? 1.0 / sqrt(k) : 0.62); q = vec2(d.x * q.x - d.y * q.y, d.y * q.x + d.x * q.y);
  } else {
    if (vKind == 1.0 || vKind == 15.0) { vTurn = cos(r * 2.3 + vSeed * 9.0); q *= vec2(vKind == 1.0 ? 0.62 : 1.0, 0.22 + 0.78 * abs(vTurn)); }
    float c = cos(r), z = sin(r); if (vKind != 10.0 && vKind != 13.0) q = vec2(c * q.x - z * q.y, z * q.x + c * q.y);
  }
  if (vKind == 13.0) q.y *= 2.1;
  mv.xy += q * s; gl_Position = projectionMatrix * mv;
  if (vKind == 2.0 || vKind == 6.0) { vec4 b = projectionMatrix * (mv + vec4(0.0, 0.0, 0.4 + s * 2.2, 0.0)); gl_Position.z = b.z / b.w * gl_Position.w; }
#ifdef LINES
  if (vKind != 2.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
#endif
   // smoke and rings are not cut off by the floor
}`;

const FRAG = /* glsl */ `
${LAMP}
varying vec2 vQ; varying vec4 vCol; varying float vKind, vLife, vSeed, vTurn, vSize;
uniform sampler2D tNoise; uniform vec3 uShadow; uniform float uTime;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
float hash(float p) { return fract(sin(p * 91.7) * 43758.5); }
float star(vec2 p, float r, float k) { float a = atan(p.x, p.y), n = 6.2831853 / 5.0; a = mod(a + n * 0.5, n) - n * 0.5; vec2 q = length(p) * vec2(sin(abs(a)), cos(a)); vec2 e = vec2(sin(n * 0.5) * r * k, cos(n * 0.5) * r * k) - vec2(0.0, r); vec2 w = q - vec2(0.0, r); vec2 m = vec2(e.y, -e.x) / length(e); return dot(w, m); }
float zed(vec2 p, float g) { float bar = min(abs(p.y) - 0.52 + g, 0.88 + g - max(abs(p.y), abs(p.x))), dia = min(0.24 + g - abs(p.x - p.y * 0.95), 0.80 - abs(p.y)); return max(bar, dia); }
void main() {
  float kind = floor(vKind + 0.5), t = 1.0 - vLife, w = clamp(0.024 / max(vSize, 0.01), 0.05, 0.30), a = 0.0, d; vec2 q = vQ; float r = length(q);
  vec3 c = vCol.rgb, ink = mix(c * 0.15, vec3(0.040, 0.008, 0.045), 0.45);
  if (kind < 0.5) {                                     // a drop, its tail behind it
    d = (q.x > 0.0 ? sqrt(max(1.0 - q.x * q.x, 0.0)) : (1.0 + q.x) * (1.0 - 0.45 * q.x)) - abs(q.y); if (d < 0.0) discard;
    c = mix(c * uShadow, c, crisp(q.y + 0.32)); c = mix(c, vec3(1.0), crisp(0.20 - length(q - vec2(0.28, 0.34)))); c = mix(ink, c, crisp(d - w * 1.1)); a = vCol.a;
  } else if (kind == 1.0) {                             // paper, light on one side
    d = 0.95 - max(abs(q.x), abs(q.y)); if (d < 0.0) discard; c = mix(c * uShadow, min(c * 1.12 + 0.03, vec3(1.0)), crisp(vTurn)); a = vCol.a;
  } else if (kind == 2.0) {                             // a cartoon cloud of smoke or dust; those that touch become one, with one line round them
    float an = atan(q.y, q.x), pa = vSeed * 9.0, pb = vSeed * 23.0; d = 0.66 + 0.17 * abs(sin(an * 2.5 + pa)) + 0.13 * abs(sin(an * 1.5 + pb)) - r;
#ifdef LINES
    if (d < -0.02) discard; c = mix(c * 0.30, ink, 0.45); a = vCol.a;
#else
    d -= w * 0.85; if (d < 0.0) discard; vec2 u = q + vec2(0.10, -0.16); c = mix(c * mix(uShadow, vec3(1.0), 0.58), c, crisp(0.55 + 0.12 * abs(sin(atan(u.y, u.x) * 2.5 + pa)) + 0.09 * abs(sin(atan(u.y, u.x) * 1.5 + pb)) - length(u))); a = vCol.a;
#endif
  } else if (kind == 3.0) {                             // a streak of light
    d = (1.0 - q.x * q.x) * smoothstep(0.0, 0.45, vLife) - abs(q.y) * 1.5; if (d < 0.0) discard; c = mix(c, vec3(1.0), crisp(d - 0.45)); a = vCol.a;
  } else if (kind == 4.0) {                             // a star
    d = star(q, 0.95, 0.52); if (d < 0.0) discard; c = mix(c * uShadow, c, crisp(q.y * 0.7 - q.x * 0.6 + 0.12)); c = mix(ink, c, crisp(d - w * 0.62)); a = vCol.a;
  } else if (kind == 5.0) {                             // a lock of hair
    float x = q.x + 0.55 * q.y * q.y - 0.2; d = 0.40 * (1.0 - smoothstep(-0.7, 0.98, q.y)) * smoothstep(-0.98, -0.7, q.y) - abs(x); if (d < 0.0) discard; c = mix(c * uShadow, c, crisp(0.02 - x)); c = mix(ink, c, crisp(d - w * 0.45)); a = vCol.a;
  } else if (kind == 6.0) {                             // a ring of air that breaks up
    float an = atan(q.y, q.x), k = 0.5 + 0.5 * sin(an * 4.0 + vSeed * 20.0) + 0.22 * sin(an * 9.0 + vSeed * 7.0), g = (0.012 + 0.075 * vLife * vLife) * clamp((k + 1.15 - t * 2.1) * 1.6, 0.0, 1.0); d = g - abs(r - 0.90); if (g < 0.006 || d < -0.018) discard; c = mix(ink, c, crisp(d)); a = vCol.a;
  } else if (kind == 7.0) {                             // a sweet in its paper
    float b = 0.56 - length(q * vec2(1.0, 1.25)), g = min(min(abs(q.x) - 0.40, 0.95 - abs(q.x)), (abs(q.x) - 0.36) * 0.95 - abs(q.y)); d = max(b, g); if (d < 0.0) discard;
    vec3 p = mix(c, vec3(1.0, 0.97, 0.94), crisp(sin((q.x + q.y * 0.5) * 11.0))); p = mix(p * uShadow, p, crisp(q.y + 0.18)); p = mix(p, vec3(1.0), crisp(0.10 - length(q - vec2(-0.16, 0.20)))); c = b > 0.0 ? p : mix(c * uShadow, c, crisp(sin(atan(q.y, abs(q.x)) * 9.0))); c = mix(ink, c, crisp(max(b, g) - w * 0.8)); a = vCol.a;
  } else if (kind == 8.0) {                             // a crumb
    d = 0.74 + 0.22 * sin(atan(q.y, q.x) * 3.0 + vSeed * 20.0) - r; if (d < 0.0) discard; c = mix(c * uShadow, c, crisp(q.y * 0.8 - q.x * 0.4 + 0.15)); c = mix(ink, c, crisp(d - w * 0.9)); a = vCol.a;
  } else if (kind == 9.0) {                             // a splinter of ice
    d = 0.96 - max(abs(q.x) * 1.7 + abs(q.y) * 0.85, abs(q.y)); if (d < 0.0) discard; c = mix(c * 0.72, vec3(0.93, 0.99, 1.0), crisp(q.x + q.y * 0.3)); c = mix(vec3(0.03, 0.15, 0.32), c, crisp(d - w * 0.7)); a = vCol.a;
  } else if (kind == 10.0) {                            // a tongue of flame in three tones
    vec2 p = vec2(q.x * (1.0 + 0.55 * max(q.y, 0.0)), q.y); float n = texture2D(tNoise, vec2(q.x * 0.22 + vSeed, q.y * 0.16 - uTime * 0.5)).y, h = 1.0 - length(p) + (n - 0.5) * 1.0 - t * 0.5; if (h < 0.06) discard;
    c = mix(vec3(0.86, 0.045, 0.010), vec3(1.0, 0.27, 0.015), crisp(h - 0.22)); c = mix(c, vec3(1.0, 0.76, 0.12), crisp(h - 0.44)); c = mix(c, vec3(1.0, 0.98, 0.78), crisp(h - 0.68)); a = 1.0;
  } else if (kind == 11.0) {                            // a Z
    d = zed(q * 1.08, 0.12); if (d < 0.0) discard; c = mix(vec3(0.045, 0.020, 0.10), c, crisp(zed(q * 1.08, 0.0))); a = vCol.a * step(0.06, vLife);
  } else if (kind == 12.0) {                            // the flash of a blow: spikes, soon hollow
    float an = atan(q.y, q.x) / 6.2831853 * 11.0 + vSeed * 11.0, i = floor(an), f = 1.0 - abs(fract(an) - 0.5) * 2.0, R = mix(0.50, 0.99 - 0.24 * hash(i + floor(vSeed * 50.0)), f); d = min(R - r, r - mix(-0.1, 1.05, smoothstep(0.30, 1.0, t))); if (d < 0.0) discard;
    c = mix(c, vec3(1.0, 0.985, 0.92), crisp(R * 0.70 - r)); c = mix(ink, c, crisp(d - w)); a = vCol.a;
  } else if (kind == 13.0) {                            // steam: one curling line
    d = 0.20 * (1.0 - q.y * q.y) * smoothstep(0.0, 0.5, vLife) - abs(q.x - (0.30 + 0.25 * q.y) * sin(q.y * 3.6 - uTime * 2.2 + vSeed * 6.0)); if (d < 0.0) discard; a = vCol.a * smoothstep(1.0, 0.8, vLife);
  } else if (kind == 15.0) {                            // a leaf, light on one side, with its rib
    d = 0.40 * (1.0 - q.x * q.x) * (1.0 - 0.28 * q.x) - abs(q.y); if (d < 0.0) discard; c = mix(c * uShadow, c, crisp(q.y * vTurn + 0.02)); c = mix(c, ink, crisp(0.035 - abs(q.y)) * 0.8 * step(q.x, 0.7)); c = mix(ink, c, crisp(d - w * 0.7)); a = vCol.a;
  } else if (kind == 16.0) {                            // a note: its head, its stem and the flag on it
    vec2 h = q - vec2(-0.24, -0.58); h = vec2(0.93 * h.x + 0.37 * h.y, -0.37 * h.x + 0.93 * h.y) / vec2(0.40, 0.30); float u = clamp((0.86 - q.y) / 0.80, 0.0, 1.0);
    d = max((1.0 - length(h)) * 0.32, max(min(0.085 - abs(q.x - 0.075), min(q.y + 0.60, 0.88 - q.y)), min(0.17 - 0.10 * u - abs(q.x - 0.10 - 0.46 * sin(u * 2.1)), min(q.y - 0.06, 0.88 - q.y)))); if (d < 0.0) discard; c = mix(ink, c, crisp(d - w * 0.42)); a = vCol.a;
  } else {                                              // a dash that shoots away from where something hit
    d = (0.5 + 0.5 * q.x) * smoothstep(1.0, 0.82, q.x) * 0.9 * smoothstep(0.0, 0.7, vLife) - abs(q.y); if (d < 0.0) discard; c = mix(ink, c, crisp(d - 0.22)); a = vCol.a;
  }
  // Sparks, flames, stars and the flash of a blow shine by themselves; the rest must have a lamp to be seen by.
  if (kind < 2.5 || kind == 5.0 || (kind > 6.5 && kind < 9.5) || kind == 13.0 || kind == 15.0) c = lampOn(c, 0.0, 0.25);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = new THREE.Color();
/** Where the boards end, for what falls on them: in front of this stand the footlights. */
const RIM = 2;
export const PARTY = ['#ff4f6d', '#ffc93a', '#3fc7e8', '#7be04a', '#b06bff', '#ff8a2e'];

export class Bits {
  readonly mesh: THREE.Mesh;
  private lines: THREE.Mesh;
  private n = 0;
  private at = 0;
  // place, speed, size, turn, spin, kind, age, life, fall, drag, colour, alpha, end size
  private p: Float32Array;
  private v: Float32Array;
  private c: Float32Array;
  private a: Float32Array;
  private spin: Float32Array;
  private age: Float32Array;
  private life: Float32Array;
  private fall: Float32Array;
  private drag: Float32Array;
  private size: Float32Array;
  private grow: Float32Array;
  private delay: Float32Array;
  private ip: THREE.InstancedBufferAttribute;
  private iv: THREE.InstancedBufferAttribute;
  private ic: THREE.InstancedBufferAttribute;
  private ia: THREE.InstancedBufferAttribute;
  /** How much of their weight things have just now. */ weight = 1;
  /** Called when a drop lands on the floor. */
  onFloor: ((x: number, z: number, r: number, col: THREE.Color) => void) | null = null;

  constructor(
    readonly max = 700,
    private rate = 1,
  ) {
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 4);
    this.a = new Float32Array(max * 4);
    this.spin = new Float32Array(max);
    this.age = new Float32Array(max);
    this.life = new Float32Array(max);
    this.fall = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.size = new Float32Array(max);
    this.grow = new Float32Array(max);
    this.delay = new Float32Array(max);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n: number) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
      b.setUsage(THREE.DynamicDrawUsage);
      return b;
    };
    this.ip = at(3);
    this.iv = at(3);
    this.ic = at(4);
    this.ia = at(4);
    g.setAttribute('iPos', this.ip);
    g.setAttribute('iVel', this.iv);
    g.setAttribute('iCol', this.ic);
    g.setAttribute('iA', this.ia);
    g.instanceCount = 0;
    const mat = (defines: Record<string, string>): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        defines,
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { tNoise: shared.tNoise, uShadow: shared.uShadow, uTime: shared.uTime, ...lamps },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        premultipliedAlpha: true,
        side: THREE.DoubleSide,
      });
    this.mesh = new THREE.Mesh(g, mat({}));
    this.lines = new THREE.Mesh(g, mat({ LINES: '1' }));
    this.mesh.add(this.lines);
    this.mesh.frustumCulled = this.lines.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.lines.renderOrder = 5.9;
  }
  get alive(): number {
    return this.n;
  }

  /** One bit. Colours are given as on screen (sRGB). */
  add(
    kind: K,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
    c: string | THREE.Color,
    o: {
      fall?: number;
      drag?: number;
      spin?: number;
      alpha?: number;
      grow?: number;
      turn?: number;
      delay?: number;
    } = {},
  ): void {
    let i = this.n;
    if (i >= this.max) {
      i = this.at;
      this.at = (this.at + 7) % this.max;
    } else this.n++;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    if (typeof c === 'string') col.set(c);
    else col.copy(c);
    this.c.set([col.r, col.g, col.b, o.alpha ?? 1], i * 4);
    this.a.set([size, o.turn ?? fx.f(TAU), kind, 1], i * 4);
    this.spin[i] = o.spin ?? 0;
    this.age[i] = 0;
    this.life[i] = life;
    this.fall[i] = o.fall ?? 0;
    this.drag[i] = o.drag ?? 0;
    this.size[i] = size;
    this.grow[i] = o.grow ?? 1;
    this.delay[i] = o.delay ?? 0;
  }
  private many(n: number): number {
    const x = n * this.rate;
    return Math.floor(x) + (fx.chance(x % 1) ? 1 : 0);
  }

  /** Juice out of something that burst, mostly along `d`. */
  splash(p: THREE.Vector3, d: THREE.Vector3, n: number, c: string, power = 1, r = 0.075): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = (1.2 + 4.6 * fx.f() ** 1.4) * power,
        up = fx.f(0.2, 1);
      this.add(
        K.drop,
        p.x + Math.cos(a) * 0.1,
        p.y + Math.sin(a) * 0.1,
        p.z + 0.1,
        Math.cos(a) * s + d.x * 2.4 * power,
        Math.sin(a) * s * 0.8 + up * 2.6 * power,
        fx.f(0.4, 2.8) * power + d.z,
        r * fx.f(0.35, 1.25) * (fx.chance(0.14) ? 1.7 : 1),
        fx.f(0.55, 1.2),
        c,
        { fall: 15 },
      );
    }
  }
  crumbs(p: THREE.Vector3, n: number, cols: string[], power = 1, r = 0.07): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = fx.f(1, 5) * power;
      this.add(
        K.crumb,
        p.x,
        p.y,
        p.z + 0.1,
        Math.cos(a) * s,
        Math.sin(a) * s + 1.8,
        fx.f(0, 2.5),
        r * fx.f(0.5, 1.3),
        fx.f(0.6, 1.2),
        fx.pick(cols),
        { fall: 15, spin: fx.f(-12, 12) },
      );
    }
  }
  /** Paper from a cannon. `d` is the way it points. */
  confetti(p: THREE.Vector3, d: THREE.Vector3, n: number, power = 8, wide = 0.5, cols = PARTY): void {
    for (let i = this.many(n); i > 0; i--) {
      const s = power * fx.f(0.35, 1.05);
      this.add(
        K.paper,
        p.x + fx.f(-0.1, 0.1),
        p.y,
        p.z + fx.f(-0.1, 0.1),
        (d.x + fx.f(-wide, wide)) * s,
        (d.y + fx.f(-wide, wide) * 0.6) * s,
        (d.z + fx.f(-wide, wide)) * s,
        fx.f(0.05, 0.095),
        fx.f(2.2, 4.2),
        fx.pick(cols),
        { fall: 5.2, drag: 2.3, spin: fx.f(-7, 7) },
      );
    }
  }
  /** Leaves that the wind takes across the stage (`k`: -1 .. 1, how hard and which way). */
  blow(k: number, n: number): void {
    for (let i = this.many(n); i > 0; i--)
      this.add(
        K.leaf,
        -Math.sign(k) * 4.4,
        fx.f(0.4, 8.6),
        fx.f(-3.6, 1.0),
        k * fx.f(5.5, 8.5),
        fx.f(-0.9, 1.3),
        0,
        fx.f(0.13, 0.22),
        2.0,
        fx.pick(['#e8a03a', '#d1602c', '#9db43c', '#f0d9a0', '#c2433a']),
        { fall: 0.6, drag: 0.12, spin: fx.f(-6, 6) },
      );
  }
  /** A slow fall of paper from the flies. */
  rain(n: number, w = 3.4, cols = PARTY): void {
    for (let i = this.many(n); i > 0; i--)
      this.add(
        K.paper,
        fx.f(-w, w),
        fx.f(9.2, 11.5),
        fx.f(-1.6, 1.8),
        fx.f(-0.6, 0.6),
        fx.f(-1.5, 0),
        fx.f(-0.3, 0.3),
        fx.f(0.05, 0.095),
        fx.f(4, 6.5),
        fx.pick(cols),
        { fall: 3.6, drag: 1.9, spin: fx.f(-6, 6) },
      );
  }
  puff(
    p: THREE.Vector3,
    n: number,
    c: string,
    size = 0.3,
    speed = 1.4,
    o: { up?: number; life?: number; alpha?: number; flat?: number } = {},
  ): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = speed * fx.f(0.3, 1);
      this.add(
        K.puff,
        p.x + Math.cos(a) * size * 0.4,
        p.y + Math.sin(a) * size * 0.4 * (o.flat ?? 1),
        p.z + fx.f(-0.1, 0.2),
        Math.cos(a) * s,
        Math.sin(a) * s * (o.flat ?? 1) + (o.up ?? 0.3),
        fx.f(-0.2, 0.5) * s,
        size * fx.f(0.6, 1.2),
        (o.life ?? 0.7) * fx.f(0.7, 1.3),
        c,
        { drag: 3, spin: fx.f(-1, 1), alpha: o.alpha ?? 1, grow: 1.7 },
      );
    }
  }
  /** Dust that rolls away to both sides along the floor when something lands: `w` is half as wide as what fell. */
  dust(p: THREE.Vector3, w: number, n: number, size = 0.2, speed = 2.2, c = '#ecdcc6'): void {
    for (const s of [-1, 1])
      for (let i = this.many(n); i > 0; i--) {
        const q = fx.f();
        this.add(
          K.puff,
          p.x + s * w * (0.65 + 0.35 * q),
          size * 0.5 + fx.f(0, size * 0.5),
          p.z + fx.f(0, 0.2),
          s * speed * (0.35 + 0.65 * q),
          fx.f(0.2, 0.7),
          0,
          size * fx.f(0.65, 1.15) * (1.15 - 0.4 * q),
          fx.f(0.38, 0.72),
          c,
          { drag: 3.4, spin: s * -1.5, grow: 1.5 },
        );
      }
  }
  sparks(p: THREE.Vector3, n: number, c: string, speed = 6, size = 0.05, fall = 7): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = speed * fx.f(0.25, 1);
      this.add(
        K.spark,
        p.x,
        p.y,
        p.z,
        Math.cos(a) * s,
        Math.sin(a) * s + 0.6,
        fx.f(-0.4, 1) * s * 0.5,
        size * fx.f(0.6, 1.4),
        fx.f(0.25, 0.7),
        c,
        { fall, drag: 1.4 },
      );
    }
  }
  stars(p: THREE.Vector3, n: number, speed = 4, size = 0.13, c: string | string[] = '#ffd23a'): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = speed * fx.f(0.4, 1);
      this.add(
        K.star,
        p.x,
        p.y,
        p.z + 0.2,
        Math.cos(a) * s,
        Math.sin(a) * s + 1.4,
        fx.f(0, 1.4),
        size * fx.f(0.6, 1.25),
        fx.f(0.5, 0.95),
        typeof c === 'string' ? c : fx.pick(c),
        { fall: 9, drag: 1.2, spin: fx.f(-8, 8) },
      );
    }
  }
  tufts(p: THREE.Vector3, n: number, c: string, dir = 0): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = fx.f(0.8, 3);
      this.add(
        K.tuft,
        p.x + Math.cos(a) * 0.2,
        p.y + Math.sin(a) * 0.2,
        p.z + 0.2,
        Math.cos(a) * s + dir,
        Math.sin(a) * s + 1.2,
        fx.f(0, 1),
        fx.f(0.07, 0.13),
        fx.f(0.8, 1.7),
        c,
        { fall: 2.8, drag: 2.2, spin: fx.f(-4, 4) },
      );
    }
  }
  /** `from`: how large it is to begin with, as a part of its size. */
  ring(p: THREE.Vector3, size: number, c: string, life = 0.4, alpha = 0.8, from = 0.25): void {
    this.add(K.ring, p.x, p.y, p.z + 0.2, 0, 0, 0, size, life, c, { alpha, grow: from });
  }
  sweets(p: THREE.Vector3, n: number): void {
    for (let i = n; i > 0; i--) {
      const a = fx.f(TAU),
        s = fx.f(1.5, 5);
      this.add(
        K.candy,
        p.x,
        p.y,
        p.z,
        Math.cos(a) * s,
        Math.sin(a) * s * 0.7 + 3.4,
        fx.f(-0.5, 2.6),
        fx.f(0.13, 0.2),
        fx.f(1.4, 2.4),
        fx.pick(PARTY),
        { fall: 12, drag: 0.4, spin: fx.f(-9, 9) },
      );
    }
  }
  ice(p: THREE.Vector3, n: number, power = 1): void {
    for (let i = this.many(n); i > 0; i--) {
      const a = fx.f(TAU),
        s = fx.f(1.5, 6) * power;
      this.add(
        K.ice,
        p.x + Math.cos(a) * 0.3,
        p.y + Math.sin(a) * 0.4,
        p.z + 0.1,
        Math.cos(a) * s,
        Math.sin(a) * s + 2,
        fx.f(0, 3),
        fx.f(0.07, 0.19),
        fx.f(0.6, 1.1),
        '#a8e8ff',
        { fall: 14, spin: fx.f(-14, 14) },
      );
    }
  }
  /** The flash of a blow, and dashes that shoot out of it. */
  burst(p: THREE.Vector3, size: number, c: string, life = 0.24, from = 0.45): void {
    this.add(K.burst, p.x, p.y, p.z + 0.25, 0, 0, 0, size, life, c, { grow: from, turn: fx.f(TAU) });
  }
  dashes(p: THREE.Vector3, n: number, c: string, from = 0.5, speed = 9, size = 0.055): void {
    const o = fx.f(TAU);
    for (let i = 0; i < n; i++) {
      const a = o + ((i + fx.f(-0.25, 0.25)) / n) * TAU,
        x = Math.cos(a),
        y = Math.sin(a),
        s = speed * fx.f(0.7, 1.2);
      this.add(
        K.dash,
        p.x + x * from,
        p.y + y * from,
        p.z + 0.22,
        x * s,
        y * s,
        0,
        size * fx.f(0.7, 1.3),
        fx.f(0.16, 0.26),
        c,
        { drag: 7 },
      );
    }
  }
  /** Lines in the air after somebody who rushes past. */
  wake(p: THREE.Vector3, vx: number, vy: number, c = '#fff4d0'): void {
    if (Math.hypot(vx, vy) > 2 && fx.chance(0.5))
      this.add(K.dash, p.x, p.y, p.z, vx * 0.12, vy * 0.12, 0, fx.f(0.035, 0.065), fx.f(0.16, 0.28), c, { alpha: 0.8 });
  }
  steam(p: THREE.Vector3): void {
    this.add(K.steam, p.x, p.y, p.z, 0, 0.42, 0, fx.f(0.15, 0.21), 1.5, '#fff6e8', { alpha: 0.55 });
  }
  flame(p: THREE.Vector3, n: number, size = 0.22): void {
    for (let i = this.many(n); i > 0; i--)
      this.add(
        K.flame,
        p.x + fx.f(-0.15, 0.15),
        p.y + fx.f(-0.15, 0.15),
        p.z,
        fx.f(-0.5, 0.5),
        fx.f(0.6, 1.8),
        0,
        size * fx.f(0.7, 1.4),
        fx.f(0.25, 0.5),
        '#ffffff',
        { grow: 0.4, spin: fx.f(-3, 3) },
      );
  }
  zed(p: THREE.Vector3): void {
    this.add(K.note, p.x, p.y, p.z, 0.35, 0.75, 0, 0.1, 1.5, '#dfe8ff', {
      grow: 2.0,
      turn: fx.f(-0.25, 0.25),
      spin: fx.f(-0.2, 0.2),
    });
  }

  update(dt: number): void {
    const { p, v, a, c } = this;
    let puffs = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.delay[i]! > 0) {
        this.delay[i]! -= dt;
        a[i * 4 + 3] = 0;
        continue;
      }
      const age = (this.age[i]! += dt),
        k = 1 - age / this.life[i]!,
        j = i * 3;
      const kind = a[i * 4 + 2]!;
      // Down on the boards; what comes further out goes past the lamps and into the hall.
      const floor =
        p[j + 1]! < 0.03 && v[j + 1]! < 0 && p[j + 2]! < RIM && kind !== K.puff && kind !== K.ring && kind !== K.dash;
      if (floor) {
        if (kind === K.drop) {
          if (this.onFloor && a[i * 4]! > 0.05 && fx.chance(0.35))
            this.onFloor(p[j]!, p[j + 2]!, a[i * 4]!, col.setRGB(c[i * 4]!, c[i * 4 + 1]!, c[i * 4 + 2]!));
          this.age[i] = 1e9;
        } else if (kind === K.paper) {
          p[j + 1] = 0.03;
          v[j] = v[j + 1] = v[j + 2] = 0;
          this.spin[i] = 0;
          this.fall[i] = 0;
        } else {
          p[j + 1] = 0.03;
          v[j + 1] = -v[j + 1]! * 0.45;
          v[j]! *= 0.7;
          v[j + 2]! *= 0.7;
        }
      }
      if (this.age[i]! >= this.life[i]!) {
        // the last one takes its place
        const l = --this.n;
        if (l !== i) {
          for (let q = 0; q < 3; q++) {
            p[j + q] = p[l * 3 + q]!;
            v[j + q] = v[l * 3 + q]!;
          }
          for (let q = 0; q < 4; q++) {
            a[i * 4 + q] = a[l * 4 + q]!;
            c[i * 4 + q] = c[l * 4 + q]!;
          }
          for (const s of [this.spin, this.age, this.life, this.fall, this.drag, this.size, this.grow, this.delay])
            s[i] = s[l]!;
        }
        i--;
        continue;
      }
      const f = Math.exp(-this.drag[i]! * dt);
      v[j]! *= f;
      v[j + 1] = v[j + 1]! * f - this.fall[i]! * this.weight * dt;
      v[j + 2]! *= f;
      if (kind === K.paper) {
        v[j]! += Math.sin(age * 5 + i) * dt * 2.2;
      }
      p[j]! += v[j]! * dt;
      p[j + 1]! += v[j + 1]! * dt;
      p[j + 2]! += v[j + 2]! * dt;
      a[i * 4 + 1]! += this.spin[i]! * dt;
      a[i * 4 + 3] = k;
      const g = this.grow[i]!,
        s0 = this.size[i]!;
      let s = s0;
      if (kind === K.puff) {
        s = s0 * (0.55 + (g - 0.55) * (1 - k * k * k)) * Math.min(1, k * 2.2) ** 0.7;
        puffs++;
      } else if (kind === K.note || kind === K.tone) s = s0 * (1 + (g - 1) * (1 - k * k));
      else if (kind === K.ring || kind === K.burst) s = s0 * (g + (1 - g) * (1 - k * k * k * k));
      else if (kind === K.flame) s = s0 * (g + (1 - g) * k);
      else s = s0 * clamp(k * 4) * clamp(0.4 + age * 14);
      a[i * 4] = s;
    }
    const n = this.n;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
    this.mesh.visible = n > 0;
    this.lines.visible = puffs > 0;
    if (!n) return;
    for (const [at, src, w] of [
      [this.ip, p, 3],
      [this.iv, v, 3],
      [this.ic, c, 4],
      [this.ia, a, 4],
    ] as const) {
      (at.array as Float32Array).set(src.subarray(0, n * w));
      at.clearUpdateRanges();
      at.addUpdateRange(0, n * w);
      at.needsUpdate = true;
    }
    // Those still waiting are not to be seen.
    for (let i = 0; i < n; i++) if (this.delay[i]! > 0) (this.ia.array as Float32Array)[i * 4] = 0;
  }
  clear(): void {
    this.n = 0;
  }
}
export { V };
