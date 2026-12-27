import * as THREE from 'three';
import { clamp, damp, lerp, Spring } from '../core/math';
import type { SetName } from './sets';

/** The light of the show. The colours themselves are painted on (skin.ts,
 *  boards.ts); this is how much of them one sees. The house goes dark when the
 *  curtain opens, the moon or the sun of the set gives those who play an edge of
 *  its own light, a follow spot picks somebody out, and a bang lights up the
 *  stage and the front rows for a moment. Everything has a clean edge, as a lamp
 *  has in a drawing. */
interface SetLight {
  /** The way to the moon or the sun, as seen from those who play. */ sun: [number, number, number];
  /** Its colour. */ key: string;
  /** What is left of the colours out in the house when the curtain is up. */ house: [number, number, number];
}
export const LIGHT: Record<SetName, SetLight> = {
  natt: { sun: [-0.62, 0.6, 0.5], key: '#dfe9ff', house: [0.13, 0.12, 0.3] },
  skog: { sun: [0.66, 0.46, 0.6], key: '#ffe6bd', house: [0.24, 0.13, 0.2] },
  slott: { sun: [0.6, 0.62, 0.5], key: '#ffe6da', house: [0.16, 0.12, 0.3] },
  hav: { sun: [-0.55, 0.68, 0.48], key: '#fff8e4', house: [0.18, 0.18, 0.32] },
  godteri: { sun: [-0.55, 0.68, 0.48], key: '#fff4f0', house: [0.26, 0.15, 0.28] },
  hall: { sun: [0.6, 0.62, 0.5], key: '#fff0d0', house: [0.25, 0.15, 0.2] },
  dekk: { sun: [-0.6, 0.56, 0.56], key: '#ffe6c4', house: [0.19, 0.14, 0.3] },
  gruve: { sun: [-0.52, 0.72, 0.46], key: '#e8ecff', house: [0.13, 0.1, 0.26] },
  fabrikk: { sun: [-0.56, 0.66, 0.5], key: '#ffeed6', house: [0.25, 0.13, 0.19] },
  krater: { sun: [0.6, 0.62, 0.5], key: '#dff0ff', house: [0.12, 0.11, 0.3] },
};
type Three = readonly [number, number, number];
/** What is left outside the follow spot: of what is painted, of those who play, and of the house (in an ordinary act that is up to the set). */
const PLAIN: { out: Three; on: Three } = { out: [0.86, 0.87, 0.93], on: [1, 1, 1] },
  STORM: { out: Three; on: Three } = { out: [0.43, 0.51, 0.7], on: [0.86, 0.91, 1.0] },
  /** On the moon the light is cool, and there is a little less of it. */
  MOON: { out: Three; on: Three } = { out: [0.5, 0.48, 0.86], on: [0.9, 0.91, 1.06] };
const DARK: { out: Three; on: Three; house: Three } = {
  out: [0.045, 0.055, 0.12],
  on: [0.05, 0.06, 0.14],
  house: [0.045, 0.04, 0.1],
};

const FLARES = 2;
/** Shared by everything that is lit. Places are in pixels of the picture. */
export const lamps = {
  uHouse: { value: new THREE.Color(1, 1, 1) },
  uOut: { value: new THREE.Color(1, 1, 1) },
  uOutM: { value: new THREE.Color(1, 1, 1) },
  uKeyC: { value: new THREE.Color(1, 1, 1) },
  uSunD: { value: new THREE.Vector3(-0.394, 0.563, 0.727) },
  /** x, y, how wide, how bright. */ uSpot: { value: new THREE.Vector4(0, 0, 0, 1) },
  /** The middle of the stage (x, y), and half as wide and as high as it is. */ uRound: {
    value: new THREE.Vector4(0, 0, 1, 1),
  },
  uFlare: { value: new Float32Array(FLARES * 4) },
  uFlareC: { value: new Float32Array(FLARES * 3) },
  /** One lamp on whoever is in front of the closed curtain: x, y, how wide, and how dark the rest of the house is. */
  uFront: { value: new THREE.Vector4(0, 0, -9, 0) },
};

/** z is how far in something stands: behind the curtain (less than 1.24) is the
 *  stage, in front of it the house, and nearest to us what we hold ourselves,
 *  which is always in the light. */
export const LAMP = /* glsl */ `
uniform vec3 uHouse, uOut, uOutM, uKeyC, uSunD, uFlareC[${FLARES}]; uniform vec4 uSpot, uRound, uFront, uFlare[${FLARES}];
vec3 flares() {
  vec3 s = vec3(0.0);
  for (int i = 0; i < ${FLARES}; i++) { vec4 f = uFlare[i]; if (f.w > 0.0) { float d = length(gl_FragCoord.xy - f.xy) / f.z, e = 1.6 / f.z; s += uFlareC[i] * f.w * (0.42 * (1.0 - smoothstep(1.0 - e, 1.0, d)) + 0.58 * (1.0 - smoothstep(0.60 - e, 0.60, d))); } }
  return s;
}
float inSpot() { return 1.0 - smoothstep(-1.3, 1.3, length(gl_FragCoord.xy - uSpot.xy) - uSpot.z); }
/** The lamps above are turned in on the middle of the stage: out towards the wings, and up under the roof, there is less light. */
float wings() { return smoothstep(0.30, 1.32, length((gl_FragCoord.xy - uRound.xy) / uRound.zw)); }
/** Before the curtain: the lamp, a paler ring round it, and the house in the dark. */
vec3 front() {
  float d = length(gl_FragCoord.xy - uFront.xy), s = 0.7 * (1.0 - smoothstep(-1.3, 1.3, d - uFront.z)) + 0.3 * (1.0 - smoothstep(-1.3, 1.3, d - uFront.z * 1.1));
  return mix(vec3(1.0), mix(vec3(0.15, 0.115, 0.27), vec3(1.10, 1.06, 0.97), s), uFront.w);
}
/** What is painted. */
vec3 lamp(vec3 c, float z) {
  if (z > 6.4) return c * (1.0 - 0.62 * uFront.w); if (z > 1.36) return c * ((uFront.w > 0.0 ? uHouse * front() : uHouse) + flares() * 0.5);
  return c * (mix(uOut * mix(vec3(1.06, 1.05, 1.02), vec3(0.64, 0.64, 0.76), wings()), vec3(1.0, 0.97, 0.88) * uSpot.w, inSpot()) + flares());
}
/** Those who play stand in more light than what is painted behind them. foot: how much of the footlights reaches this place; it shows when nothing else does. */
vec3 lampOn(vec3 c, float z, float foot) {
  if (z > 1.24) return lamp(c, z);
  return c * (mix(uOutM * mix(vec3(1.04), vec3(0.86, 0.86, 0.92), wings()), vec3(1.10), inSpot()) + vec3(1.0, 0.76, 0.50) * foot * 0.72 * (1.0 - uOutM.r) + flares());
}
`;

interface Flare {
  at: THREE.Vector3;
  r: number;
  c: THREE.Color;
  gain: number;
  age: number;
  life: number;
}
/** What the lights need to know to draw a place on the stage in the right pixels. */
export interface Glass {
  cam: THREE.Camera;
  /** Half the height seen, for each unit away. */ tan: number;
  w: number;
  h: number;
}
const v = new THREE.Vector3();

/** The one who sits at the switchboard. */
export class Lights {
  /** The lamps have gone out (0..1), and how much of a storm there is. */ dark = 0;
  storm = 0;
  /** Nothing weighs anything tonight. */ moon = 0;
  /** Calm pictures: nothing flickers. */ calm = false;
  /** A small light that is always there when the lamps are out: the candle by the buns. */ readonly candle =
    new THREE.Vector3(0, 0.9, 1.4);
  private wick = 0;
  /** Something is near it that it is afraid of (0..1). */ gutter = 0;
  private set: SetLight = LIGHT.natt;
  private flares: Flare[] = [];
  private off = 0;
  private failing = 9;
  private bolt = 0;
  private x = new Spring(0, 34, 9.5);
  private y = new Spring(4, 34, 9.5);
  private iris = new Spring(0, 90, 15);
  private z = 0;
  private wide = 1.4;
  private hand = false;
  private on = false;
  /** Where the follow spot stands just now, and how wide it is (0 when it is shut). */
  get spot(): { x: number; y: number; z: number; r: number } {
    return { x: this.x.x, y: this.y.x, z: this.z, r: this.iris.x };
  }
  /** Whether it is so dark that one has to look for them. */
  get black(): boolean {
    return this.off > 0.5;
  }
  /** The lamp before the curtain: where it points, how wide it is (metres), and how dark it is round it (0 .. 1). */
  readonly front = { at: new THREE.Vector3(0, 2, 1.9), r: 0, dark: 0 };

  mount(name: SetName): void {
    this.set = LIGHT[name];
    lamps.uSunD.value.set(...this.set.sun).normalize();
    lamps.uKeyC.value.set(this.set.key);
    this.flares = [];
    this.off = this.dark;
    this.bolt = 0;
  }
  /** Who the follow spot is on: `hand` when the player holds it (then it does as it is told at once). Nobody: it is shut. */
  follow(p: { x: number; y: number; z: number } | null, r = 1.4, hand = false): void {
    if (!p) {
      this.on = false;
      return;
    }
    if (!this.on) {
      this.on = true;
      if (this.iris.x < 0.1) {
        this.x.set(p.x);
        this.y.set(p.y);
      }
    }
    this.x.to = p.x;
    this.y.to = p.y;
    this.z = p.z;
    this.wide = r;
    this.hand = hand;
  }
  /** Something that gives light for a moment: a bang, a flame. */
  flare(at: THREE.Vector3, r: number, c: string, gain = 0.8, life = 0.36): void {
    this.flares.push({ at: at.clone(), r, c: new THREE.Color(c), gain: this.calm ? gain * 0.4 : gain, age: 0, life });
    if (this.flares.length > 8) this.flares.shift();
  }
  /** Lightning somewhere outside. */
  strike(): void {
    this.bolt = this.calm ? 0.25 : 1;
  }
  /** The lamps go: they flicker once first. */
  fail(): void {
    this.failing = 0;
  }

  update(dt: number, open: number, party: number, g: Glass): void {
    const L = lamps,
      o = clamp((open - 0.24) / 0.62);
    this.failing += dt;
    this.bolt = Math.max(0, this.bolt - dt * (this.bolt > 0.5 ? 5 : 1.6));
    // They sink, come up once more, and are gone (or, for those who want it calm, slowly down). Never quick on and off.
    const t = this.failing,
      up = !this.calm && t > 0.16 && t < 0.62;
    this.off = damp(this.off, this.dark * (up ? 0.3 : 1), this.calm ? 3 : up ? 9 : 16, dt);
    const d = this.off,
      bad = Math.max(this.storm, this.moon),
      s = bad * (1 - d),
      sky = this.moon >= this.storm ? MOON : STORM,
      b = this.bolt * 0.75,
      mix3 = (c: THREE.Color, a: Three, w: Three, k: Three): void => {
        c.setRGB(
          lerp(lerp(a[0], w[0], s), k[0], d) + b * 0.9,
          lerp(lerp(a[1], w[1], s), k[1], d) + b * 0.96,
          lerp(lerp(a[2], w[2], s), k[2], d) + b * 1.1,
        );
      };
    mix3(L.uOut.value, PLAIN.out, sky.out, DARK.out);
    mix3(L.uOutM.value, PLAIN.on, sky.on, DARK.on);
    const h = this.set.house,
      far: Three = [lerp(h[0], DARK.house[0], d), lerp(h[1], DARK.house[1], d), lerp(h[2], DARK.house[2], d)];
    L.uHouse.value.setRGB(lerp(1, far[0], o) + b * 0.1, lerp(1, far[1], o) + b * 0.12, lerp(1, far[2], o) + b * 0.18);
    // The follow spot.
    const k = this.hand ? 260 : 34,
      c = this.hand ? 30 : 9.5;
    this.x.k = this.y.k = k;
    this.x.c = this.y.c = c;
    this.x.step(dt);
    this.y.step(dt);
    const r = Math.max(0, this.iris.step(dt, this.on && o > 0.6 ? this.wide * (1 - party) : 0)),
      px = (z: number): number => g.h / (2 * g.tan * (g.cam.position.z - z)),
      at = (p: THREE.Vector3): [number, number] => {
        v.copy(p).project(g.cam);
        return [(v.x * 0.5 + 0.5) * g.w, (v.y * 0.5 + 0.5) * g.h];
      };
    const [mx, my] = at(v.set(0, 3.9, 0)),
      p0 = px(0);
    L.uRound.value.set(mx, my, 3.7 * p0, 5.4 * p0);
    const [sx, sy] = at(v.set(this.x.x, this.y.x, this.z));
    L.uSpot.value.set(sx, sy, r > 0.03 ? r * px(this.z) : -9, lerp(1.34, 1.0, d));
    const F = this.front,
      [fx, fy] = at(F.at);
    L.uFront.value.set(fx, fy, F.r > 0.02 ? F.r * px(F.at.z) : -9, F.dark);
    // The two brightest of what flares up.
    for (const f of this.flares) f.age += dt;
    this.flares = this.flares.filter((f) => f.age < f.life);
    const now = (f: Flare): number => f.gain * (1 - f.age / f.life) ** 1.4;
    const l = [...this.flares].sort((p, q) => now(q) - now(p));
    for (let i = 0; i < FLARES; i++) {
      const f = l[i],
        u = L.uFlare.value,
        k = i * 4;
      if (!f) {
        u[k + 3] = 0;
        if (i === l.length && d > 0.02) {
          this.wick += dt;
          const [x, y] = at(this.candle),
            G = this.gutter,
            q = this.calm
              ? 1 - 0.12 * G
              : 1 +
                (0.035 + 0.07 * G) * Math.sin(this.wick * 11) +
                (0.025 + 0.05 * G) * Math.sin(this.wick * 27) -
                0.16 * G;
          u.set([x, y, 1.75 * px(this.candle.z) * q, 0.8 * d], k);
          L.uFlareC.value.set([1.0, 0.8, 0.52], i * 3);
        }
        continue;
      }
      const [x, y] = at(f.at);
      u.set([x, y, f.r * px(f.at.z) * (0.86 + 0.14 * clamp(f.age / 0.09)), now(f)], k);
      f.c.toArray(L.uFlareC.value, i * 3);
    }
  }
}
