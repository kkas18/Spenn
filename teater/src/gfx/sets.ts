import * as THREE from 'three';
import { clamp, damp, Spring, TAU } from '../core/math';
import { body, shadowOnly } from '../actors/models';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cut, Flat, halo, hard, heap, lightFrom, P2, rng, soft } from './boards';
import { grade } from './grade';
import { drop } from './keep';
import { LAMP, lamps, LIGHT } from './light';
import {
  bush,
  cane,
  cloud,
  disc,
  garland,
  hills,
  house,
  lolly,
  marks,
  mix,
  mushroom,
  peaks,
  pine,
  rect,
  rise,
  scoop,
  ship,
  star,
  stroke,
  tower,
  tree,
  wave,
} from './shapes';
import { Eyes } from './eyes';
import { dry, Look, makeLook, shared, skinMaterial, splat } from './skin';

/** The five sets, painted on sheets that stand one behind another. The
 *  monsters hang in three rows between them, at LAYER.back, mid and front. */
export type SetName = 'natt' | 'skog' | 'slott' | 'hav' | 'godteri';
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

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** What is far away is drawn with a thinner pen. */
const pen = (z: number): number => clamp(1.14 + (z + 3) * 0.17, 0.42, 1.14);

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
        false,
        false,
      );
      this.group.add(this.rays.group);
    }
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
function sky(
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
class Drift {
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

// ---------------------------------------------------------------- the room between the sheets

/** All the shadows the sheets throw on the air behind them, in one drawing, those furthest in first. */
class Shades {
  readonly mesh: THREE.Mesh;
  constructor(l: THREE.BufferGeometry[]) {
    this.mesh = new THREE.Mesh(
      l.length ? mergeGeometries(l) : new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uShadow: shared.uShadow, ...lamps },
        vertexShader:
          'attribute float dark; varying float vK; void main() { vK = dark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying float vK; uniform vec3 uShadow; void main() { gl_FragColor = vec4(uShadow * uShadow * 0.16, vK * vK);\n#include <colorspace_fragment>\n}',
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
  }
}
/** Light from the moon or the sun that comes in between the sheets: a fan of rays that sway a little, each by itself. */
class Rays {
  readonly mesh: THREE.Mesh;
  constructor(at: THREE.Vector3, glow: string, gain: number, z: number) {
    const N = 15,
      LONG = 6,
      ray: number[] = [],
      way: number[] = [],
      ix: number[] = [],
      r = rng(7);
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * 3.0 - 1.5 + (r() - 0.5) * 0.12,
        w = 0.035 + 0.075 * r(),
        k = 0.55 + 0.45 * r();
      for (let j = 0; j <= LONG; j++)
        for (const s of [-1, 0, 1]) {
          ray.push(a, w, i * 2.4, k);
          way.push(s, 0.7 + (9.3 * j) / LONG, 0);
        }
      for (let j = 0; j < LONG; j++)
        for (const s of [0, 1]) {
          const o = i * (LONG + 1) * 3 + j * 3 + s;
          ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(way, 3));
    g.setAttribute('ray', new THREE.Float32BufferAttribute(ray, 4));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uAt: { value: at.clone().setZ(z) },
          uGlow: { value: new THREE.Color(glow).multiplyScalar(gain) },
          uTime: shared.uTime,
          ...lamps,
        },
        vertexShader: /* glsl */ `
          attribute vec4 ray; varying float vK; uniform vec3 uAt, uOut; uniform float uTime;
          void main() {
            float r = position.y, a = ray.x + 0.05 * sin(uTime * 0.23 + ray.z) + position.x * ray.y * (0.75 + 0.25 * sin(uTime * 0.31 + ray.z * 1.7));
            vec3 p = uAt + vec3(sin(a), -cos(a), 0.0) * r;
            vK = (1.0 - abs(position.x)) * ray.w * uOut.r * smoothstep(0.7, 2.6, r) * exp(-r * 0.17) * smoothstep(-0.4, 1.6, p.y);
            gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader:
          'varying float vK; uniform vec3 uGlow; void main() { gl_FragColor = vec4(uGlow * vK * (2.0 - vK), 1.0); }',
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }
}

/** One of each, for the shaders to be made ready (view/warm.ts). */
export const motes = (): THREE.Object3D[] =>
  (['fly', 'leaf', 'stick', 'ember', 'bubble'] as const).map((k) => new Drift(k, ['#fff'], 1, 0, 0.01).mesh);

// ---------------------------------------------------------------- the sets

export interface Found {
  x: number;
  y: number;
  z: number;
  flat: Flat | null;
}
export class StageSet {
  readonly group = new THREE.Group();
  readonly flats: Flat[] = [];
  /** Hung close to us, only to look at. */ private near: Flat[] = [];
  lamp: Lamp | null = null;
  private drift: Drift | null = null;
  private moves: ((t: number, dt: number) => void)[] = [];
  private t = 0;
  mood!: Mood;

  constructor(
    readonly name: SetName,
    bits = 1,
    readonly easy = false,
    rays = true,
  ) {
    lightFrom(LIGHT[name].sun[0]);
    ({
      natt: () => this.natt(bits),
      skog: () => this.skog(bits),
      slott: () => this.slott(bits),
      hav: () => this.hav(bits),
      godteri: () => this.godteri(bits),
    })[name]();
    lightFrom(-1);
    this.flats.sort((a, b) => b.at.z - a.at.z);
    grade(this.group, name);
    this.group.add(new Shades(this.shades).mesh);
    this.shades = [];
    if (rays && this.lamp) this.group.add(new Rays(this.lamp.at, this.mood.glow, this.mood.rays, -2.4).mesh);
  }

  private shades: THREE.BufferGeometry[] = [];
  private put(c: Cut[], x: number, y: number, z: number, hang = 0): Flat {
    const strings: Cut[] = hang
      ? [-0.28, 0.28].map((k): Cut => ({
          shape: rect(0.022, 11.4 - y, k * hang, 0),
          top: '#d9c8ae',
          line: 0.01,
          lit: 0,
          z: -0.01,
        }))
      : [];
    const f = new Flat(
      [...strings, ...c].map((q) => ({ ...q, pen: pen(z) })),
      V(x, y, z),
      hang > 0,
      z > -4,
    );
    this.flats.push(f);
    this.group.add(f.group);
    if (z > LAYER.far && z < 0 && !c[0]?.glow) {
      const near = clamp((z + 7) / 5),
        s = halo(c, hang ? V(0, 0, 0) : V(x, y, z), 0.16 + 0.2 * near, 0.3 + 0.32 * near);
      if (s) {
        // (Clouds drift, and take theirs along; the others stand still.)
        if (hang) f.group.add(new Shades([s]).mesh);
        else this.shades.unshift(s);
      }
    }
    return f;
  }
  /** In the corners nearest to us, left and right. */
  private frame(make: (side: number) => Cut[], z: number = LAYER.over, sway = 0.05): void {
    for (const s of [1, -1]) {
      const f = new Flat(make(s), V(0, 0, z), true, false);
      this.near.push(f);
      this.group.add(f.group);
      if (sway) this.sway(f, sway, 0.7, 0.02, s);
    }
  }
  private sway(f: Flat, dx: number, speed: number, dy = 0, phase = 0): void {
    const x = f.at.x,
      y = f.at.y;
    this.moves.push((t) => {
      f.group.position.x = x + Math.sin(t * speed + phase) * dx;
      f.group.position.y = y + Math.cos(t * speed * 1.3 + phase) * dy;
    });
  }
  private clouds(
    l: readonly (readonly [number, number, number, number])[],
    z: number,
    dark: string,
    mid: string,
    light: string,
    far: boolean,
  ): void {
    l.forEach(([x, y, w, s], i) => {
      const f = this.put(cloud(w, s, dark, mid, light), x, y, z - i * 0.04, far ? 0 : w);
      this.sway(f, far ? 0.8 : 0.55 + 0.12 * i, far ? 0.06 + 0.02 * i : 0.17 + 0.03 * i, 0.05, i * 1.7 + s);
    });
  }

  /** What is seen at this place of the picture (given where z is 0), past
   *  everybody: the nearest sheet, the lamp, or nothing. */
  find(px: number, py: number, eye: THREE.Vector3): Found | null {
    const at = (z: number): [number, number] => {
      const k = (eye.z - z) / eye.z;
      return [eye.x + (px - eye.x) * k, eye.y + (py - eye.y) * k];
    };
    for (const f of this.flats) {
      if (!f.group.visible) continue;
      const z = f.at.z,
        [x, y] = at(z);
      if (f.has(x, y)) return { x, y, z, flat: f };
    }
    if (this.lamp) {
      const [x, y] = at(LAYER.lamp);
      if (this.lamp.has(x, y)) return { x, y, z: LAYER.lamp + 0.5, flat: null };
    }
    return null;
  }
  /** The nearest sheet that food at this place runs into on its way from z0 in to z1 (the lamp counts too). */
  stops(x: number, y: number, z0: number, z1: number): number | null {
    for (const f of this.flats) {
      const z = f.at.z;
      if (z >= z0 || !f.group.visible) continue;
      if (z < z1) break;
      if (f.has(x, y)) return z;
    }
    const l = LAYER.lamp + 0.5;
    return this.lamp && l < z0 && l >= z1 && this.lamp.has(x, y) ? l : null;
  }
  /** What is at this place: a sheet, the lamp, or neither. */
  at(x: number, y: number, z: number): Flat | 'lamp' | null {
    for (const f of this.flats) if (Math.abs(f.at.z - z) < 0.02 && f.group.visible && f.has(x, y)) return f;
    return this.lamp && Math.abs(LAYER.lamp + 0.5 - z) < 0.02 && this.lamp.has(x, y) ? 'lamp' : null;
  }
  /** How large a splat there is room for on that sheet (it must not hang over its edge). */
  room(f: Flat, x: number, y: number, r: number): number {
    for (let k = 0; k < 5; k++, r *= 0.76) {
      let ok = true;
      for (let i = 0; i < 8 && ok; i++)
        ok = f.has(
          x + Math.cos((i * TAU) / 8) * r * 0.74,
          y + Math.sin((i * TAU) / 8) * r * 0.74 - (i > 4 ? r * 0.15 : 0),
        );
      if (ok) return r;
    }
    return 0;
  }
  /** Which way and how hard it blows on the stage (-1 .. 1). What covers the whole width stands still. */ wind = 0;
  update(dt: number): void {
    this.t += dt;
    const w = this.wind;
    for (const f of this.flats) {
      const own = f.at.x !== 0;
      f.lean = !w || !own ? 0 : w * (f.hang ? -0.055 : 0.028) * (1 + 0.35 * Math.sin(this.t * 7 + f.at.x * 2.3));
      f.update(dt);
    }
    for (const f of this.near) f.update(dt);
    for (const m of this.moves) m(this.t, dt);
    this.lamp?.update(dt);
    this.drift?.update(dt);
  }
  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (!(o instanceof THREE.Mesh)) return;
      if (!(o instanceof THREE.SkinnedMesh) && o !== this.lamp?.face) o.geometry.dispose();
      drop(o.material as THREE.Material);
    });
  }

  private natt(bits: number): void {
    this.mood = {
      key: '#ffe9b8',
      a: '#8fd0ff',
      b: '#c58bff',
      shadow: [0.58, 0.5, 0.84],
      haze: '#7590ea',
      glow: '#fff0c8',
      reach: 2.6,
      air: 0.92,
      rays: 0.12,
      wood: ['#a5809a', '#8f6a88', '#452a50'],
      back: '#2a7f92',
      shade: '#160f4a',
    };
    this.group.add(sky(['#0b0f45', '#1b2b86', '#3859c2', '#7fa0f2'], '#cfdcff', [-1.95, 7.35], 1));
    const y = rise(1.8, 0.3, 8);
    this.lamp = new Lamp(V(-1.95, 7.35, LAYER.lamp), 1.16, '#ffe594', '#ffb06a', '#3f8fd8', 0.5);
    this.group.add(this.lamp.group);
    this.put(
      peaks(
        [
          [-4.9, 2.9, 1.7],
          [5.0, 3.1, 1.9],
          [-2.9, 3.3, 1.8],
          [2.7, 3.5, 2.0],
          [-0.3, 2.7, 1.7],
        ],
        '#6f8ce2',
        '#3b52b0',
        '#f2f6ff',
        5,
      ),
      0,
      0,
      LAYER.far,
    );
    this.clouds(
      [
        [1.9, 7.0, 1.7, 31],
        [-0.4, 4.9, 1.2, 32],
        [4.0, 5.6, 1.6, 33],
      ],
      LAYER.air,
      '#5470d0',
      '#7b97ea',
      '#b9ccff',
      true,
    );
    this.put(
      [
        ...hills(12, 1.8, 0.3, 8, '#3a90c0', '#1c5898', { band: '#2e7cb0', dots: '#7fc8e0' }),
        ...house(0.66, 0.62, '#ffe2bc', '#e2506c', 1.65, y(1.65) - 0.12, 0.05),
        ...house(0.52, 0.5, '#ffe2bc', '#5b5fcc', 2.48, y(2.48) - 0.08, 0.06),
        ...house(0.6, 0.64, '#ffe2bc', '#5b5fcc', -2.65, y(-2.65) - 0.1, 0.05),
        ...house(0.5, 0.46, '#ffe2bc', '#e2506c', -3.42, y(-3.42) - 0.1, 0.06),
        ...house(0.5, 0.5, '#ffe2bc', '#e2506c', 4.3, y(4.3) - 0.1, 0.05),
      ],
      0,
      0,
      LAYER.town,
    );
    this.put(
      [-4.3, -3.5, -2.2, -1.4, -0.5, 0.6, 1.3, 2.2, 3.1, 3.9, 4.6].flatMap((x, i) =>
        pine(0.95 + (0.45 * ((i * 7) % 5)) / 4, '#1a6592', '#3597b4', x, (i % 3) * 0.06, '#33304f', i),
      ),
      0,
      0,
      LAYER.edge,
    );
    for (const [x, h, k] of [
      [-3.05, 3.1, 0],
      [3.15, 3.5, 0],
      [-2.2, 1.9, 1],
      [2.45, 2.1, 1],
      [-4.0, 2.7, 2],
      [4.1, 2.9, 2],
    ] as const)
      this.put(pine(h, '#0f5670', '#2fb098', 0, 0, '#43294a', Math.round(h * 10)), x, 0, LAYER.wood + k * 0.1);
    this.put(
      hills(11, 0.52, 0.12, 12, '#2bb09a', '#0f6470', { tufts: 0.16, band: '#1f978e', dots: '#7fe6bc' }),
      0,
      0,
      LAYER.near,
    );
    this.clouds(
      this.easy
        ? [[1.9, 6.6, 1.9, 1]]
        : [
            [1.75, 7.3, 2.1, 1],
            [-1.3, 5.3, 1.8, 3],
          ],
      LAYER.cloud,
      '#5d74d8',
      '#93aaf6',
      '#dbe5ff',
      false,
    );
    for (const s of [1, -1])
      this.put(
        [
          ...bush(1.5, '#127068', '#3cc49a', 6 + s, 0, 0, '#ff6f8f'),
          ...bush(0.8, '#0f5f60', '#2fae90', 9 + s, -0.66 * s, 0.06),
        ],
        2.95 * s,
        0,
        LAYER.side,
      );
    this.frame((s) =>
      garland(s, '#ffe9b0', (x, h, i) => [
        {
          shape: rect(0.018, 0.3 + 0.16 * (i % 2), x, h - 0.28 - 0.16 * (i % 2)),
          top: '#ffe9b0',
          line: 0.01,
          lit: 0,
          z: -0.01,
        },
        {
          shape: star(0.2 + 0.04 * (i % 2), x, h - 0.46 - 0.18 * (i % 2), 0.2 - 0.13 * i),
          top: '#ffe066',
          low: '#ffab3a',
          z: 0.01,
        },
      ]),
    );
    this.drift = new Drift('fly', ['#ffe86a', '#d2ff7a'], Math.round(20 * bits) + 6, -0.12, 0.085);
    this.group.add(this.drift.mesh);
    // Now and then a star falls.
    const fall = this.put(
      [
        { shape: star(0.16, 0, 0), top: '#fff4c0', glow: true, line: 0 },
        {
          shape: hard([
            [0.05, 0.09],
            [1.6, 0.62],
            [0.09, -0.05],
          ]),
          top: '#cfdcff',
          glow: true,
          line: 0,
          z: -0.01,
        },
      ],
      0,
      0,
      LAYER.sky + 0.1,
    );
    this.moves.push((t) => {
      const c = (t % 11) / 0.9,
        n = Math.floor(t / 11);
      fall.group.visible = c < 1;
      fall.group.position.set(4 - c * 4.6 + Math.sin(n * 5) * 1.5, 9.4 - c * 2.0, LAYER.sky + 0.1);
      fall.group.scale.setScalar(1 - 0.6 * c * c);
    });
  }

  private skog(bits: number): void {
    this.mood = {
      key: '#ffe9b0',
      a: '#ffb06a',
      b: '#a98bff',
      shadow: [0.66, 0.42, 0.62],
      haze: '#f3a873',
      glow: '#fff0b4',
      reach: 3.4,
      air: 0.84,
      rays: 0.165,
      wood: ['#c98f5c', '#b57b4e', '#6e3728'],
      back: '#b4603e',
      shade: '#3a1440',
    };
    this.group.add(sky(['#4e2a84', '#b84876', '#f27f50', '#ffc978'], '#ffe6a0', [1.75, 5.7], 0, 0.1));
    const y = rise(1.6, 0.3, 17);
    this.lamp = new Lamp(V(1.75, 5.7, LAYER.lamp), 1.06, '#ffc23e', '#ff7f3e', '#5a3fc0', 0.62, ['#ffd85a', '#ff9a3a']);
    this.group.add(this.lamp.group);
    this.put(hills(12, 2.55, 0.55, 21, '#e8707c', '#b04874', { band: '#d45f78' }), 0, 0, LAYER.far);
    this.clouds(
      [
        [-1.9, 7.3, 1.9, 41],
        [0.1, 8.3, 1.3, 42],
        [-4.0, 6.0, 1.5, 43],
      ],
      LAYER.air,
      '#e8786a',
      '#ffab84',
      '#ffd9ae',
      true,
    );
    this.put(
      [
        ...hills(12, 1.6, 0.3, 17, '#b8486a', '#8a3460', { band: '#a63f66', dots: '#e08a80' }),
        ...[-4.2, -3.5, -2.6, -1.9, -0.9, 0.3, 1.2, 2.3, 3.1, 4.0].flatMap((x, i): Cut[] => {
          const r = 0.26 + (0.12 * ((i * 5) % 4)) / 3,
            h = y(x) + 0.3 + r;
          return [
            { shape: rect(0.06, 0.5, x, y(x) - 0.1), top: '#6a2c4a', z: 0.03, line: 0.014 },
            {
              shape: heap(
                Array.from({ length: 6 }, (_, k): [number, number, number] => [
                  x + Math.cos(k) * r * 0.45,
                  h + Math.sin(k) * r * 0.45,
                  r * 0.66,
                ]),
                40,
              ),
              top: ['#ff9a4a', '#f0704a', '#ffbe52'][i % 3]!,
              low: '#c24a4a',
              z: 0.04 + 0.01 * (i % 3),
            },
          ];
        }),
      ],
      0,
      0,
      LAYER.town,
    );
    (
      [
        [-3.15, 3.5, 1.25, 0, '#c23a2a', '#ff8a3a'],
        [3.35, 4.0, 1.35, 0, '#b0302f', '#f8663a'],
        [-4.2, 4.6, 1.4, 1, '#d07a1a', '#ffc53a'],
        [2.35, 2.1, 0.68, 2, '#cf7a1f', '#ffc044'],
        [-2.15, 2.0, 0.6, 2, '#c8501f', '#ff9a40'],
        [4.4, 3.2, 1.2, 1, '#cf7a1f', '#ffc53a'],
      ] as const
    ).forEach(([x, h, r, k, a, b], i) => {
      const f = this.put(tree(h, r, a, b, '#6a3040', 30 + i), x, 0, LAYER.wood + k * 0.08);
      this.moves.push((t) => {
        f.group.rotation.z += Math.sin(t * 0.8 + i) * 0.012;
      });
    });
    this.put(
      hills(11, 0.5, 0.14, 25, '#e8a03e', '#a0523a', { tufts: 0.17, band: '#d08636', dots: '#ffd07a' }),
      0,
      0,
      LAYER.near,
    );
    if (!this.easy) this.clouds([[-1.4, 6.3, 1.9, 5]], LAYER.cloud, '#e88a78', '#ffc09a', '#fff0d6', false);
    this.put(
      [
        ...mushroom(1.05, 0, 0),
        ...mushroom(0.58, 0.62, 0.06, '#ffa52e', '#c9621a'),
        ...bush(0.9, '#a8482a', '#f0903a', 4, -0.62, 0.03),
      ],
      -2.72,
      0,
      LAYER.side,
    );
    this.put(
      [
        ...mushroom(0.74, -0.52, 0.05, '#ff7a3a', '#b8402a'),
        ...mushroom(1.22, 0.1, 0),
        ...bush(0.9, '#a8482a', '#f0903a', 5, 0.74, 0.04),
      ],
      2.75,
      0,
      LAYER.side,
    );
    const leaf = (x: number, h: number, a: number, k: number, c: string): Cut[] => {
      const p = (u: number, v: number): P2 => [
        x + (u * Math.cos(a) - v * Math.sin(a)) * k,
        h + (u * Math.sin(a) + v * Math.cos(a)) * k,
      ];
      return [
        {
          shape: soft([p(0, 0), p(0.3, 0.18), p(0.66, 0.17), p(1, 0), p(0.66, -0.17), p(0.3, -0.18)], 4),
          top: c,
          low: mix(c, '#7a1f2a', 0.35),
          z: 0.01,
        },
        marks(
          [stroke(x + Math.cos(a) * k * 0.48, h + Math.sin(a) * k * 0.48, k * 0.8, k * 0.045, a, 0)],
          mix(c, '#7a1f2a', 0.6),
          0.018,
        ),
      ];
    };
    this.frame(
      (s) => {
        const l: Cut[] = [
          {
            shape: soft(
              [
                [s * 3.2, 9.3],
                [s * 2.2, 8.35],
                [s * 1.35, 8.05],
                [s * 1.33, 7.98],
                [s * 2.2, 8.18],
                [s * 3.2, 8.95],
              ],
              4,
            ),
            top: '#6a3040',
            low: '#4a1f34',
          },
          {
            shape: soft(
              [
                [s * 2.4, 8.44],
                [s * 2.3, 7.7],
                [s * 2.02, 7.15],
                [s * 2.0, 7.17],
                [s * 2.18, 7.72],
                [s * 2.2, 8.36],
              ],
              4,
            ),
            top: '#6a3040',
            low: '#4a1f34',
          },
        ];
        [
          [1.36, 8.02, -2.5],
          [1.62, 8.14, -1.2],
          [1.95, 8.24, -1.9],
          [2.0, 8.32, 2.3],
          [2.02, 7.2, -2.0],
          [2.16, 7.5, -0.7],
          [2.24, 7.9, -2.6],
          [2.5, 8.42, -1.0],
          [1.7, 8.2, 2.0],
        ].forEach(([x, h, a], i) =>
          l.push(
            ...leaf(
              s * x!,
              h!,
              s > 0 ? a! : Math.PI - a!,
              0.42 + 0.1 * (i % 3),
              ['#ff8a3a', '#ffc044', '#e8503a'][i % 3]!,
            ),
          ),
        );
        return l;
      },
      LAYER.over,
      0.04,
    );
    this.drift = new Drift(
      'leaf',
      ['#ffb52e', '#ff7a2e', '#e8503a', '#ffd75a'],
      Math.round(24 * bits) + 6,
      0.62,
      0.105,
    );
    this.group.add(this.drift.mesh);
  }

  private slott(bits: number): void {
    this.mood = {
      key: '#ffe4c0',
      a: '#ff8fc4',
      b: '#8b9bff',
      shadow: [0.62, 0.44, 0.78],
      haze: '#bfa6d6',
      glow: '#fff0dc',
      reach: 3.0,
      air: 0.8,
      rays: 0.12,
      wood: ['#b08a92', '#9a7480', '#4c304e'],
      back: '#8f7fb4',
      shade: '#2a0a4a',
    };
    this.group.add(sky(['#212c74', '#5160b4', '#a890cc', '#ffc7a6'], '#ffe8d0', [1.62, 7.4], 0.9));
    this.lamp = new Lamp(V(1.62, 7.4, LAYER.lamp), 0.98, '#ffdcc0', '#ff94a0', '#7a3fc0', 0.75);
    this.group.add(this.lamp.group);
    this.put(hills(12, 2.3, 0.45, 33, '#8f8ad6', '#6a62b4', { band: '#7f79c8' }), 0, 0, LAYER.far);
    this.clouds(
      [
        [-1.9, 8.2, 1.8, 51],
        [3.7, 5.4, 1.7, 52],
        [-3.6, 5.8, 1.4, 53],
      ],
      LAYER.air,
      '#a79be0',
      '#cdbcec',
      '#fff0f4',
      true,
    );
    const wall = (w: number, h: number, n: number, x = 0): P2[] => {
        const l: P2[] = [
          [x - w / 2, 0],
          [x + w / 2, 0],
          [x + w / 2, h],
        ];
        for (let i = 0; i < n; i++) {
          const s = w / n,
            a = x + w / 2 - i * s;
          l.push([a, h + 0.24], [a - s * 0.55, h + 0.24], [a - s * 0.55, h], [a - s, h]);
        }
        return l;
      },
      r = rng(77);
    this.put(
      [
        ...tower(0.95, 4.4, '#efcfae', '#a488b8', '#d8506c', -2.05, 0),
        ...tower(1.25, 5.5, '#f6d9b8', '#ab8cbc', '#e4586f', 0, -0.05, 3),
        ...tower(0.95, 4.0, '#efcfae', '#a488b8', '#d8506c', 2.05, 0),
        ...tower(0.8, 3.2, '#e2bfa8', '#957cb0', '#c8486a', -3.5, -0.03, 1),
        ...tower(0.8, 3.4, '#e2bfa8', '#957cb0', '#c8486a', 3.5, -0.03, 1),
        { shape: hard(wall(5.6, 2.5, 9)), top: '#fbe2c2', low: '#b497c0', z: 0.07 },
        marks(
          Array.from({ length: 34 }, () => stroke((r() - 0.5) * 5.0, 0.4 + r() * 2.0, 0.2 + 0.12 * r(), 0.034, 0, 0)),
          '#cfa892',
          0.08,
        ),
        {
          shape: soft(
            [
              [-0.64, 0],
              [0.64, 0],
              [0.64, 1.15],
              [0.37, 1.62],
              [0, 1.8],
              [-0.37, 1.62],
              [-0.64, 1.15],
            ],
            4,
          ),
          top: '#7a4a78',
          low: '#4c2c64',
          z: 0.09,
        },
        marks(
          [-0.4, -0.13, 0.13, 0.4]
            .map((x) => rect(0.06, 1.5, x, 0))
            .concat([0.45, 0.9, 1.3].map((h) => rect(1.05, 0.05, 0, h))),
          '#ffc04a',
          0.1,
        ),
      ],
      0,
      0,
      LAYER.town,
    );
    for (const s of [1, -1]) {
      this.put(tower(1.2, 5.0, '#c79aa8', '#6f5490', '#b83a62', 0, 0, 3), 3.72 * s, 0, LAYER.wood);
      this.put(
        [
          ...bush(1.5, '#2c6478', '#4fa8a0', 14 + s),
          ...bush(1.0, '#347084', '#62bcae', 18 + s, -0.6 * s, 0.05, '#ff8fa8'),
        ],
        2.65 * s,
        0,
        LAYER.wood + 0.12,
      );
      const b = this.put(
        [
          {
            shape: hard([
              [-0.44, 0],
              [0.44, 0],
              [0.44, -2.4],
              [0, -2.0],
              [-0.44, -2.4],
            ]),
            top: '#f0425a',
            low: '#b01c48',
          },
          marks([rect(0.06, 2.1, -0.33, -2.15), rect(0.06, 2.1, 0.33, -2.15)], '#ffc53a', 0.01),
          {
            shape: soft(
              [
                [-0.24, -0.78],
                [-0.12, -0.92],
                [0, -0.66],
                [0.12, -0.92],
                [0.24, -0.78],
                [0.18, -1.22],
                [-0.18, -1.22],
              ],
              3,
            ),
            top: '#ffd45a',
            low: '#ffa52e',
            z: 0.012,
            line: 0.018,
          },
        ],
        2.42 * s,
        8.9,
        LAYER.cloud,
        0.9,
      );
      this.sway(b, 0.04, 0.8, 0, s);
    }
    // A battlement instead of a hill, for them to climb over.
    this.put(
      [
        { shape: hard(wall(11, 0.44, 22)), top: '#b98fae', low: '#6c4f8c' },
        marks(
          Array.from({ length: 40 }, () => stroke((r() - 0.5) * 10, 0.08 + r() * 0.5, 0.22 + 0.1 * r(), 0.03, 0, 0)),
          '#93709c',
          0.01,
        ),
        marks(
          Array.from({ length: 11 }, (_, i) => stroke(-5 + i + r() * 0.4, 0.05, 0.16, 0.1, 0.6, 0.3)),
          '#5fc890',
          0.012,
        ),
      ],
      0,
      0,
      LAYER.near,
    );
    if (!this.easy) this.clouds([[-0.9, 5.9, 1.9, 7]], LAYER.cloud - 0.1, '#a596dc', '#d9c8f2', '#fff6f4', false);
    for (const s of [1, -1])
      this.put(
        [
          {
            shape: soft(
              [
                [-0.34, 0],
                [0.34, 0],
                [0.26, 0.34],
                [0.44, 0.6],
                [-0.44, 0.6],
                [-0.26, 0.34],
              ],
              4,
            ),
            top: '#e8a83e',
            low: '#a85a2a',
          },
          {
            shape: heap(
              [
                [-0.3, 0.86, 0.26],
                [0, 1.06, 0.32],
                [0.3, 0.86, 0.26],
                [0, 0.78, 0.3],
              ],
              60,
            ),
            top: '#58b2a6',
            low: '#2c6878',
            z: -0.01,
          },
          {
            shape: [
              disc(0.09, -0.3, 0.92, 12),
              disc(0.1, 0.02, 1.16, 12),
              disc(0.09, 0.32, 0.88, 12),
              disc(0.08, 0.04, 0.82, 12),
            ],
            top: '#ff8fa8',
            low: '#e04a72',
            z: 0.01,
            line: 0.014,
          },
        ],
        2.72 * s,
        0,
        LAYER.side,
      );
    this.frame(
      (s) =>
        garland(
          s,
          '#ffd27a',
          (x, h, i) => [
            {
              shape: hard([
                [x - 0.17, h + 0.02],
                [x + 0.17, h + 0.02],
                [x, h - 0.42],
              ]),
              top: ['#f0425a', '#fff0dc', '#ffc53a', '#8f7fe0'][i % 4]!,
              low: ['#b01c48', '#d9b8c8', '#f08a2e', '#5a4ab0'][i % 4]!,
              z: 0.01,
            },
          ],
          6,
        ),
      LAYER.over,
      0.04,
    );
    this.drift = new Drift('ember', ['#ffd27a', '#ff9ac0'], Math.round(18 * bits) + 5, -0.35, 0.065);
    this.group.add(this.drift.mesh);
  }

  private hav(bits: number): void {
    this.mood = {
      key: '#fff4d0',
      a: '#7fe8ff',
      b: '#ffc79a',
      shadow: [0.54, 0.6, 0.84],
      haze: '#93d6ee',
      glow: '#fffbe4',
      reach: 3.2,
      air: 0.7,
      rays: 0.13,
      wood: ['#d3a26c', '#bf8d5a', '#7c4c36'],
      back: '#1787bc',
      shade: '#082f5a',
    };
    this.group.add(sky(['#155cb4', '#3497dc', '#82d2e8', '#ffe9b8'], '#fff6cc', [-1.95, 7.3], 0, 0.12));
    this.lamp = new Lamp(V(-1.95, 7.3, LAYER.lamp), 1.0, '#ffd94a', '#ff9a44', '#2f8fd8', 0.85, ['#ffe888', '#ffb83a']);
    this.group.add(this.lamp.group);
    this.put(wave(13, 2.05, 1.0, '#46bede', '#2a9ccc', '#d8f8ff'), 0, 0, LAYER.far);
    this.clouds(
      [
        [1.7, 8.0, 2.0, 61],
        [-0.1, 5.5, 1.3, 62],
        [3.9, 6.3, 1.7, 63],
        [-4.2, 5.2, 1.5, 64],
      ],
      LAYER.air + 0.1,
      '#a8dcf0',
      '#d6f3fc',
      '#ffffff',
      true,
    );
    const isl = this.put(
      [
        {
          shape: soft(
            [
              [-1.5, 0],
              [-0.9, 0.55],
              [0.2, 0.75],
              [1.1, 0.45],
              [1.6, 0],
            ],
            5,
          ),
          top: '#ffe6a8',
          low: '#e6b06a',
        },
        marks(
          [stroke(-0.5, 0.36, 0.3, 0.03), stroke(0.6, 0.3, 0.34, 0.03), stroke(0.1, 0.52, 0.24, 0.03)],
          '#e0a862',
          0.01,
        ),
        {
          shape: soft(
            [
              [-0.12, 0.6],
              [0.02, 1.4],
              [0.22, 2.1],
              [0.36, 2.08],
              [0.2, 1.4],
              [0.14, 0.6],
            ],
            4,
          ),
          top: '#b8743e',
          low: '#8a4a2a',
          z: 0.01,
        },
        marks(
          [0.85, 1.12, 1.4, 1.68].map((h) => stroke(0.05 + (h - 0.8) * 0.14, h, 0.2, 0.03, 0, -0.1)),
          '#7a3f22',
          0.015,
        ),
        ...Array.from({ length: 6 }, (_, i): Cut => {
          const a = (i / 5) * Math.PI * 1.2 - 0.32,
            x = Math.cos(a),
            h = Math.sin(a);
          return {
            shape: soft(
              [
                [0.28, 2.05],
                [0.28 + x * 0.45, 2.22 + h * 0.42],
                [0.28 + x * 0.98, 1.95 + h * 0.42],
                [0.28 + x * 0.5, 2.05 + h * 0.3],
              ],
              4,
            ),
            top: '#6fdc72',
            low: '#2a9a62',
            z: 0.02 + 0.01 * (i % 2),
          };
        }),
        {
          shape: [disc(0.09, 0.22, 1.96, 14), disc(0.09, 0.4, 1.93, 14)],
          top: '#a85a2a',
          low: '#6a3018',
          z: 0.05,
          line: 0.014,
        },
      ],
      2.35,
      1.72,
      LAYER.town - 0.35,
    );
    isl.group.scale.setScalar(0.95);
    (
      [
        [1.62, 1.35, LAYER.town, '#2fa9d2', '#1f8cc0', 0.5],
        [1.18, 1.55, LAYER.edge + 0.2, '#259cca', '#1a7cb2', 0.7],
        [0.74, 1.75, LAYER.wood, '#1d8cc0', '#1569a4', 0.9],
        [0.36, 1.95, LAYER.near, '#1b84ba', '#115c98', 1.0],
      ] as const
    ).forEach(([h, c, z, a, b, k], i) =>
      this.sway(this.put(wave(13, h, c, a, b, '#eafcff'), 0, 0, z), 0.42 * k, 0.55 + 0.05 * i, 0.07, i * 1.7),
    );
    const s = this.put(ship(), -0.7, 1.45, LAYER.town + 0.25);
    s.group.scale.setScalar(1.15);
    this.moves.push((t) => {
      s.group.position.x = -0.8 + Math.sin(t * 0.16) * 2.0;
      s.group.position.y = 1.3 + Math.sin(t * 1.1) * 0.1;
      s.group.rotation.z += Math.sin(t * 1.1 + 0.9) * 0.07;
    });
    if (!this.easy) this.clouds([[1.5, 6.4, 1.9, 21]], LAYER.cloud, '#9fd2ea', '#d6f3fc', '#ffffff', false);
    for (const q of [1, -1])
      this.put(
        [
          {
            shape: soft(
              [
                [-0.75, 0],
                [-0.62, 0.42],
                [-0.2, 0.62],
                [0.35, 0.5],
                [0.72, 0.3],
                [0.8, 0],
              ],
              4,
            ),
            top: '#8f9ab8',
            low: '#4f5a88',
          },
          marks([stroke(-0.25, 0.42, 0.34, 0.04, 0.3), stroke(0.35, 0.28, 0.3, 0.04, -0.3)], '#c2cce0', 0.01),
          { shape: star(0.21, q > 0 ? -0.3 : 0.3, 0.42, 0.3, 5, 0.52), top: '#ff8a4a', low: '#e8552f', z: 0.02 },
          {
            shape: soft(
              [
                [0.42 * q - 0.16, 0],
                [0.42 * q - 0.19, 0.16],
                [0.42 * q, 0.3],
                [0.42 * q + 0.19, 0.16],
                [0.42 * q + 0.16, 0],
              ],
              4,
            ),
            top: '#ffe3ee',
            low: '#ff9fc0',
            z: 0.03,
          },
        ],
        2.8 * q,
        0,
        LAYER.side,
      );
    this.frame(
      (q) => {
        const l: Cut[] = [],
          net: THREE.Shape[] = [];
        for (let i = 0; i < 6; i++)
          net.push(
            stroke(q * (2.55 - i * 0.24), 8.2 + i * 0.1, 1.5 - i * 0.12, 0.03, q * 1.15, 0.05),
            stroke(q * (2.65 - i * 0.24), 8.32 + i * 0.09, 1.35 - i * 0.14, 0.03, -q * 0.65, -0.05),
          );
        l.push(marks(net, '#e8d2a0', 0));
        l.push(
          { shape: star(0.24, q * 2.22, 7.95, 0.4, 5, 0.52), top: '#ff9a5a', low: '#f0603a', z: 0.02 },
          { shape: disc(0.16, q * 1.62, 8.32, 20), top: '#ff6f6f', low: '#d03a5a', z: 0.02 },
          marks([stroke(q * 1.62, 8.32, 0.3, 0.07, 0, 0)], '#ffffff', 0.03),
        );
        return l;
      },
      LAYER.over,
      0.05,
    );
    // A fish that cannot sit still, and two gulls.
    const fish = this.put(
      [
        {
          shape: soft(
            [
              [-0.42, 0],
              [-0.1, 0.24],
              [0.32, 0.12],
              [0.44, 0],
              [0.32, -0.12],
              [-0.1, -0.24],
            ],
            5,
          ),
          top: '#ff9a44',
          low: '#ffd76a',
          z: 0.01,
        },
        {
          shape: soft(
            [
              [-0.34, 0],
              [-0.68, 0.24],
              [-0.6, 0],
              [-0.68, -0.24],
            ],
            4,
          ),
          top: '#f0622f',
        },
        marks([stroke(-0.08, 0, 0.3, 0.05, 1.5, 0.1), stroke(-0.22, 0, 0.22, 0.04, 1.5, 0.1)], '#f0622f', 0.015),
        { shape: disc(0.075, 0.23, 0.05, 14), top: '#ffffff', z: 0.02, line: 0.014 },
        marks([disc(0.036, 0.25, 0.05, 10)], '#10142a', 0.03),
      ],
      0,
      0,
      LAYER.near + 0.4,
    );
    this.moves.push((t) => {
      const c = (t % 6.5) / 1.3,
        n = Math.floor(t / 6.5),
        x0 = Math.sin(n * 2.4) * 2.0,
        d = n % 2 ? 1 : -1;
      fish.group.visible = c < 1;
      if (c < 1) {
        fish.group.position.set(x0 + d * (c - 0.5) * 2.2, 0.2 + 2.2 * 4 * c * (1 - c), LAYER.near - 0.15);
        fish.group.rotation.z = d * (1 - 2 * c) * 0.95 + (d < 0 ? Math.PI : 0);
        fish.group.scale.y = d;
      }
    });
    for (const k of [0, 1]) {
      const g = this.put(
        [
          {
            shape: soft(
              [
                [-0.5, 0.16],
                [-0.26, 0.22],
                [0, 0.02],
                [0.26, 0.22],
                [0.5, 0.16],
                [0.24, 0.1],
                [0, -0.08],
                [-0.24, 0.1],
              ],
              4,
            ),
            top: '#ffffff',
            low: '#d6e8f4',
            line: 0.018,
          },
        ],
        0,
        0,
        LAYER.air - 0.1,
      );
      this.moves.push((t) => {
        const u = ((t * 0.045 + k * 0.37) % 1) * 11 - 5.5;
        g.group.position.set(k ? -u : u, 6.6 + k * 1.1 + Math.sin(t * 0.8 + k) * 0.25, LAYER.air - 0.1);
        g.group.scale.set(0.8, 0.25 + 0.75 * Math.abs(Math.sin(t * 3.4 + k)) * 1.2, 1);
      });
    }
    this.drift = new Drift('bubble', ['#ffffff', '#c8f4ff'], Math.round(12 * bits) + 4, -0.34, 0.085);
    this.group.add(this.drift.mesh);
  }

  private godteri(bits: number): void {
    this.mood = {
      key: '#fff6e0',
      a: '#ffb0de',
      b: '#9fecff',
      shadow: [0.74, 0.52, 0.78],
      haze: '#f7b2d6',
      glow: '#fff6e0',
      reach: 3.0,
      air: 0.8,
      rays: 0.12,
      wood: ['#dfa684', '#cd9078', '#824656'],
      back: '#ea86b4',
      shade: '#5a1850',
    };
    this.group.add(sky(['#7440bc', '#cc62b4', '#fb9cc4', '#ffe0b8'], '#fff0dc', [-1.85, 7.35], 0, 0.14));
    this.lamp = new Lamp(V(-1.85, 7.35, LAYER.lamp), 1.08, '#ffa8d8', '#ffd76a', '#38b0a0', 0.7);
    this.group.add(this.lamp.group);
    this.put(
      [
        ...scoop(4.0, 2.4, '#b8e8dc', '#eafff6', -2.7, 0),
        ...scoop(3.4, 2.3, '#ffcf9a', '#fff0d0', 2.5, 0.06),
        ...scoop(4.5, 2.3, '#f4a8cc', '#ffe6f2', 0.3, -0.05),
        ...scoop(3.7, 2.4, '#d4b8f4', '#f4e8ff', 4.6, 0.02),
        ...scoop(3.4, 2.4, '#ffcf9a', '#fff0d0', -4.9, 0.03),
      ],
      0,
      0,
      LAYER.far,
    );
    this.clouds(
      [
        [1.8, 7.7, 1.9, 71],
        [-0.2, 6.3, 1.2, 72],
        [4.0, 6.0, 1.6, 73],
      ],
      LAYER.air,
      '#f4a8d0',
      '#ffd6ea',
      '#ffffff',
      true,
    );
    this.put(
      [
        ...hills(12, 1.55, 0.28, 51, '#ffb4d6', '#e88ab6', { band: '#fba4cb', dots: '#ffe4f0' }),
        ...[-3.6, -2.4, 1.9, 3.3].flatMap((x, i) =>
          lolly(
            1.7 + 0.3 * (i % 2),
            0.34,
            ['#ff7aa0', '#5fd6c8', '#ff7aa0', '#5fd6c8'][i]!,
            '#fff8f0',
            x,
            0.03 + i * 0.03,
          ),
        ),
      ],
      0,
      0,
      LAYER.town,
    );
    (
      [
        [-3.0, 2.6, 0.78, 0, '#ff5f8a', '#fff3ee'],
        [3.1, 3.0, 0.86, 0, '#35c4b4', '#f2fff8'],
        [-2.15, 1.45, 0.5, 1, '#35c4b4', '#f2fff8'],
        [2.2, 1.5, 0.5, 1, '#ff5f8a', '#fff3ee'],
        [4.3, 2.3, 0.7, 1, '#ff5f8a', '#fff3ee'],
        [-4.2, 2.9, 0.8, 1, '#35c4b4', '#f2fff8'],
      ] as const
    ).forEach(([x, h, r, k, a, b], i) => {
      const f = this.put(lolly(h, r, a, b), x, 0, LAYER.wood + k * 0.1);
      this.moves.push((t) => {
        f.group.rotation.z += Math.sin(t * 0.9 + i * 1.3) * 0.03;
      });
    });
    this.put(hills(11, 0.5, 0.12, 57, '#ff93c2', '#cc5a96', { band: '#f27cb2', dots: '#ffe0ee' }), 0, 0, LAYER.near);
    if (!this.easy) this.clouds([[1.4, 6.2, 1.9, 9]], LAYER.cloud, '#f4a0cc', '#ffd2e8', '#ffffff', false);
    for (const [s, l] of [
      [
        1,
        [
          ['#ff6a86', '#c02a5a', 0.0],
          ['#ffd23a', '#d98a1a', 0.52],
        ],
      ],
      [
        -1,
        [
          ['#46d0bc', '#1f8a86', 0.0],
          ['#ff6a86', '#c02a5a', 0.52],
        ],
      ],
    ] as const)
      this.put(
        [
          ...cane(2.0, 0.5 * s, -0.02, -s),
          ...l.flatMap(([c, d, o], i): Cut[] => [
            {
              shape: soft(
                [
                  [-0.3 - o * s, 0],
                  [-0.29 - o * s, 0.34],
                  [-o * s, 0.56],
                  [0.29 - o * s, 0.34],
                  [0.3 - o * s, 0],
                ],
                5,
              ),
              top: c,
              low: d,
              z: 0.03 * i + 0.01,
            },
            marks([stroke(-0.1 - o * s, 0.4, 0.16, 0.06, 0.6)], '#ffffff', 0.03 * i + 0.02),
          ]),
        ],
        2.68 * s,
        0,
        LAYER.side,
      );
    this.frame(
      (s) =>
        garland(s, '#fff6ee', (x, h, i) => {
          const c = ['#ff5f8a', '#4fd2c0', '#ffd23a'][i % 3]!,
            y = h - 0.22;
          return [
            {
              shape: [
                hard([
                  [x - 0.13, y],
                  [x - 0.34, y + 0.13],
                  [x - 0.34, y - 0.13],
                ]),
                hard([
                  [x + 0.13, y],
                  [x + 0.34, y + 0.13],
                  [x + 0.34, y - 0.13],
                ]),
              ],
              top: mix(c, '#ffffff', 0.35),
              z: 0.005,
            },
            { shape: disc(0.17, x, y, 22), top: c, low: mix(c, '#5a1048', 0.25), z: 0.01 },
            marks([stroke(x - 0.05, y + 0.06, 0.13, 0.05, 0.6)], '#ffffff', 0.02),
          ];
        }),
      LAYER.over,
      0.05,
    );
    this.drift = new Drift(
      'stick',
      ['#ff5f8a', '#ffd23a', '#4fd2c0', '#ffffff'],
      Math.round(22 * bits) + 6,
      0.42,
      0.085,
    );
    this.group.add(this.drift.mesh);
  }
}
