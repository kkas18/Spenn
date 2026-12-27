import * as THREE from 'three';
import { clamp, damp, Spring, TAU } from '../core/math';
import { body, shadowOnly } from '../actors/models';
import { Cut, Flat, hard, rng } from './boards';
import { LAMP, lamps } from './light';
import { mix } from './shapes';
import { Eyes } from './eyes';
import { dry, Look, makeLook, shared, skinMaterial, splat } from './skin';

/** What stands furthest in on every set: the painted sky, the lamp with a face, and the small things in the air. */
/** The five of the play, and the five that are only on tour (venues.ts). */
export type SetName = 'natt' | 'skog' | 'slott' | 'hav' | 'godteri' | 'hall' | 'dekk' | 'gruve' | 'fabrikk' | 'krater';
export interface Mood {
  /** The lamp in the ceiling, and the light from the two wings. */ key: string;
  a: string;
  b: string;
  /** What a shadow does to a colour, and the colour of the air. */ shadow: [number, number, number];
  haze: string;
  /** What the air shines with round the moon or the sun, how far (metres), and how thick it is (1 as usual). */ glow: string;
  reach: number;
  air: number;
  /** How strong the rays are that come in between the sheets. */ rays: number;
  /** The floor: light boards, dark boards, seams, and the ground behind the last boards. */ wood: [
    string,
    string,
    string,
  ];
  back: string;
  /** The corners of the picture. */ shade: string;
}
/** Where the sheets stand. */
export const LAYER = {
  sky: -7.6,
  lamp: -7.25,
  far: -6.9,
  air: -6.4,
  town: -6.0,
  edge: -5.5,
  wood: -3.5,
  cloud: -3.25,
  near: -2.95,
  side: -1.0,
  plant: 1.02,
  over: 1.16,
} as const;

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** What is far away is drawn with a thinner pen. */
export const pen = (z: number): number => clamp(1.14 + (z + 3) * 0.17, 0.42, 1.14);

// ---------------------------------------------------------------- the lamp with a face (moon, sun, doughnut)

export class Lamp {
  readonly group = new THREE.Group();
  readonly look: Look;
  private eyes: Eyes;
  private bob = new Spring(0, 40, 2.2);
  private spin = new Spring(0, 36, 2.0);
  private ouch = 0;
  private t = 0;
  private lid = 0.4;
  private rays: Flat | null = null;
  readonly watch = V(0, 0, 5);
  constructor(
    readonly at: THREE.Vector3,
    readonly r: number,
    a: string,
    b: string,
    iris: string,
    private sleepy: number,
    rays?: [string, string],
    /** What is painted on it (as if it were one metre across). */ on?: Cut[],
  ) {
    const m = body('maane');
    this.look = makeLook(a, b, b, 0.05);
    this.look.uOwn.value = 1;
    this.look.uInk.value.set(mix(b, '#3a0f3a', 0.72));
    m.mesh.material = skinMaterial(this.look);
    m.mesh.frustumCulled = false;
    shadowOnly(m.mesh);
    this.group.add(m.root);
    this.eyes = new Eyes(this.look, m.model.ex.eyes!, { iris, line: 0.028, size: r, fine: 26 });
    this.group.add(this.eyes.mesh);
    if (rays) {
      const ray = (i: number): THREE.Shape => {
        const a0 = (i / 14) * TAU,
          long = i % 2 ? 1.74 : 1.44,
          w = 0.15;
        return hard([
          [Math.cos(a0 - w) * 1.12, Math.sin(a0 - w) * 1.12],
          [Math.cos(a0) * long, Math.sin(a0) * long],
          [Math.cos(a0 + w) * 1.12, Math.sin(a0 + w) * 1.12],
        ]);
      };
      this.rays = new Flat(
        [0, 1].map((k): Cut => ({
          shape: Array.from({ length: 7 }, (_, i) => ray(i * 2 + k)),
          top: rays[k]!,
          line: 0.03,
          ink: mix(rays[1], '#5a1030', 0.6),
          glow: true,
        })),
        V(0, 0, -0.32),
      );
      this.group.add(this.rays.group);
    }
    if (on) this.group.add(new Flat(on, V(0, 0, 1.04)).group);
    this.group.position.copy(at);
    this.group.scale.setScalar(r);
    this.look.uCard.value = at.z;
  }
  get face(): THREE.Mesh {
    return this.eyes.mesh;
  }
  has(x: number, y: number): boolean {
    return Math.hypot(x - this.group.position.x, y - this.group.position.y) < this.r * 1.12;
  }
  hit(x: number, y: number, col: string): void {
    this.ouch = 1.8;
    this.bob.kick(-3.2);
    this.spin.kick(x - this.at.x > 0 ? -3 : 3);
    splat(this.look, (x - this.at.x) / this.r, (y - this.at.y) / this.r, 0.8, 0.42, col);
  }
  /** It is a lamp like the others: when they go it goes too. */
  shine(k: number): void {
    this.look.uOwn.value = k;
  }
  update(dt: number): void {
    this.t += dt;
    this.ouch = Math.max(0, this.ouch - dt);
    const hurt = this.ouch > 1.15,
      dizzy = this.ouch > 0 && !hurt,
      blink = (this.t * 0.31) % 1 < 0.035 ? 0 : 1;
    this.lid = damp(this.lid, hurt ? 0 : dizzy ? 0.9 : this.sleepy, 12, dt);
    const g = V(0, 0, 0).copy(this.watch).sub(this.group.position);
    g.z += 5;
    g.normalize();
    this.eyes.dizzy.value = damp(this.eyes.dizzy.value, dizzy ? 1 : 0, 9, dt);
    for (const e of this.eyes.eyes) {
      e.gaze.lerp(g, 1 - Math.exp(-7 * dt));
      e.lid.set(-0.3 + 1.3 * this.lid * blink, hurt ? -0.28 : -1.05, e.s * (hurt ? -0.35 : 0.12));
    }
    dry(this.look, dt * 0.05);
    this.group.position.y = this.at.y + this.bob.step(dt, 0) * 0.12 + Math.sin(this.t * 0.6) * 0.05;
    this.group.rotation.z = this.spin.step(dt, 0) * 0.16 + Math.sin(this.t * 0.4) * 0.05;
    if (this.rays) this.rays.group.rotation.z = this.t * 0.1;
  }
}

// ---------------------------------------------------------------- the painted cloth at the back

/** Broad washes of colour with a brush's edge, brighter in rings round the
 *  lamp, and stars or rays. */
export function sky(
  cols: [string, string, string, string],
  glow: string,
  lamp: [number, number],
  stars: number,
  rays = 0,
): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uS: { value: cols.map((c) => new THREE.Color(c)) },
      uGlow: { value: new THREE.Color(glow) },
      uLamp: { value: new THREE.Vector2(...lamp) },
      uStars: { value: stars },
      uRays: { value: rays },
      uTime: shared.uTime,
      tNoise: shared.tNoise,
      uDim: shared.uDim,
      ...lamps,
    },
    vertexShader:
      'varying vec2 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xy; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `
      ${LAMP}
      varying vec2 vP; uniform vec3 uS[4], uGlow; uniform vec2 uLamp; uniform float uStars, uRays, uTime, uDim; uniform sampler2D tNoise;
      vec3 wash(float t) { t = clamp(t, 0.0, 1.0) * 3.0; return t < 1.0 ? mix(uS[3], uS[2], t) : t < 2.0 ? mix(uS[2], uS[1], t - 1.0) : mix(uS[1], uS[0], t - 2.0); }
      float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        vec4 n = texture2D(tNoise, vP * vec2(0.040, 0.075)), n2 = texture2D(tNoise, vP * vec2(0.17, 0.42));
        float w = (n.y - 0.5) * 1.5 + (n2.x - 0.5) * 0.34, v = clamp((vP.y - 1.2) / 8.4, 0.0, 1.0) * 6.0 + w, b = floor(v), f = v - b, e = max(fwidth(v), 1e-4);
        vec3 c = mix(wash((b - 1.0) / 6.0), wash(b / 6.0), smoothstep(0.0, e * 1.6, f));
        c = mix(c, c * 1.10 + 0.012, (1.0 - crisp(f - 0.10)) * smoothstep(0.0, e * 1.6, f) * 0.55);        // a lighter line where one wash ends
        float d = length(vP - uLamp) + (n2.y - 0.5) * 0.16;
        c = mix(c, uGlow, 0.46 * exp(-d * d * 0.085) + 0.10 * (1.0 - crisp(d - 2.55)) + 0.16 * (1.0 - crisp(d - 1.72)));
        if (uRays > 0.0) { vec2 q = vP - uLamp; float a = atan(q.y, q.x); c = mix(c, uGlow, uRays * crisp(sin(a * 11.0 + uTime * 0.10)) * (1.0 - 0.5 * crisp(d - 5.2)) * crisp(d - 1.72)); }
        c *= 1.0 + 0.05 * (smoothstep(0.42, 0.58, texture2D(tNoise, vP * vec2(0.10, 0.85) + 0.3).w) - 0.5);
        if (uStars > 0.0) {
          vec2 g = vP * 1.25, id = floor(g), s = fract(g) - 0.5; float r = hash(id), big = step(0.86, r); s -= (vec2(fract(r * 71.7), fract(r * 311.1)) - 0.5) * 0.55;
          float tw = 0.72 + 0.28 * sin(floor(uTime * 5.0) * (0.35 + 0.5 * fract(r * 17.0)) + r * 40.0), z = (big > 0.5 ? 0.21 : 0.055) * tw, l = big > 0.5 ? sqrt(abs(s.x)) + sqrt(abs(s.y)) - sqrt(z) : length(s) - z;
          c = mix(c, vec3(1.0, 0.95, 0.76), (1.0 - crisp(l)) * step(0.50, r) * uStars * step(3.4, vP.y + r) * crisp(d - 1.72));
        }
        gl_FragColor = vec4(lamp(c * uDim, 0.0), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 13), m);
  o.position.set(0, 5.4, LAYER.sky);
  return o;
}

// ---------------------------------------------------------------- small things in the air

type Mote = 'fly' | 'leaf' | 'stick' | 'ember' | 'bubble';
/** Fireflies, leaves, sprinkles: flat, and turning like something flat. */
export class Drift {
  readonly mesh: THREE.InstancedMesh;
  private p: number[][];
  private e: Float32Array;
  private p3: THREE.InstancedBufferAttribute;
  private at3: THREE.InstancedBufferAttribute;
  private t = 0;
  constructor(
    private kind: Mote,
    cols: string[],
    n: number,
    private fall: number,
    size: number,
  ) {
    const r = rng(5),
      g = new THREE.PlaneGeometry(2, 2);
    this.e = new Float32Array(n * 4);
    const col = new Float32Array(n * 3),
      at = new Float32Array(n * 3),
      c = new THREE.Color();
    this.at3 = new THREE.InstancedBufferAttribute(at, 3);
    this.p3 = new THREE.InstancedBufferAttribute(this.e, 4);
    this.p = Array.from({ length: n }, (_, i) => {
      c.set(cols[Math.floor(r() * cols.length)]!).toArray(col, i * 3);
      const near = r();
      return [
        (r() - 0.5) * 8.6,
        r() * 10.2,
        near < 0.5 ? -5.2 + r() * 1.4 : near < 0.85 ? -2.6 + r() * 0.5 : 0.8 + r() * 0.2,
        r() * 9,
        0.6 + r() * 0.8,
        size * (0.75 + r() * 0.5),
      ];
    });
    g.setAttribute('iAt', this.at3);
    g.setAttribute('iEx', this.p3);
    g.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 3));
    const K = { fly: 0, leaf: 1, stick: 2, ember: 3, bubble: 4 }[kind];
    this.mesh = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        defines: { K },
        uniforms: { uDim: shared.uDim, ...lamps },
        vertexShader:
          'attribute vec3 iAt, iCol; attribute vec4 iEx; varying vec2 vQ; varying vec3 vC; varying float vL; void main() { vQ = position.xy; vC = iCol; vL = iEx.w; vec2 q = position.xy * vec2(iEx.y, 1.0) * iEx.z; float c = cos(iEx.x), s = sin(iEx.x); gl_Position = projectionMatrix * viewMatrix * vec4(iAt + vec3(q.x * c - q.y * s, q.x * s + q.y * c, 0.0), 1.0); }',
        fragmentShader: /* glsl */ `${LAMP}
        varying vec2 vQ; varying vec3 vC; varying float vL; uniform float uDim; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
        void main() { vec3 c = vC; float a = 1.0, r = length(vQ);
          #if K == 0
          a = (1.0 - crisp(r - 0.95)) * 0.26 * vL; float k = 1.0 - crisp(r - 0.34 - 0.10 * vL); a = max(a, k); c = mix(c, vec3(1.0, 1.0, 0.86), k * vL); c = mix(c * 0.55, c, 0.35 + 0.65 * vL);
          #elif K == 1
          float w = 0.62 * (1.0 - vQ.y * vQ.y) * (1.0 - 0.25 * vQ.y), l = abs(vQ.x) - w; a = 1.0 - crisp(l); c = mix(c, c * 0.78, crisp(vQ.x)); c = mix(c * 0.30, c, crisp(-l - 0.14) * crisp(abs(vQ.x) - 0.045));
          #elif K == 2
          float l = length(vec2(vQ.x, max(abs(vQ.y) - 0.62, 0.0))) - 0.34; a = 1.0 - crisp(l); c = mix(c, vec3(1.0), 0.55 * crisp(-vQ.x - 0.06) * crisp(0.20 + vQ.x)); c = mix(c * 0.38, c, crisp(-l - 0.11));
          #elif K == 3
          float l = abs(vQ.x) + abs(vQ.y) - 0.45 - 0.25 * vL; a = 1.0 - crisp(l); c = mix(c, vec3(1.0, 0.95, 0.8), crisp(-l - 0.25));
          #else
          a = (1.0 - crisp(r - 0.94)) * (0.22 + 0.78 * crisp(r - 0.76)); a = max(a, 1.0 - crisp(length(vQ - vec2(-0.34, 0.36)) - 0.17));
          #endif
          if (a < 0.01) discard; c *= mix(uDim, 1.0, 0.5);
          #if K != 0 && K != 3
          c = lampOn(c, 0.0, 0.0);                     // fireflies and embers have a light of their own
          #endif
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
      }),
      n,
    );
    const one = new THREE.Matrix4();
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.frustumCulled = false;
  }
  update(dt: number): void {
    this.t += dt;
    const t = this.t,
      at = this.at3.array as Float32Array,
      turn = this.kind === 'leaf' || this.kind === 'stick';
    this.p.forEach((a, i) => {
      a[1]! -= this.fall * a[4]! * dt;
      if (a[1]! < 0) a[1] = 10.3;
      if (a[1]! > 10.4) a[1] = 0.05;
      const sw = t * a[4]! + a[3]!;
      at[i * 3] = a[0]! + Math.sin(sw * 1.1) * 0.45;
      at[i * 3 + 1] = a[1]!;
      at[i * 3 + 2] = a[2]!;
      this.e.set(
        [
          turn ? Math.sin(sw * 1.1 + 0.8) * 0.9 + a[3]! : 0,
          turn ? 0.25 + 0.75 * Math.abs(Math.cos(sw * 1.7)) : 1,
          a[5]!,
          0.5 + 0.5 * Math.sin(sw * 3.1),
        ],
        i * 4,
      );
    });
    this.at3.needsUpdate = this.p3.needsUpdate = true;
  }
}
