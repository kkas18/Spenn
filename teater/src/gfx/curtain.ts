import * as THREE from 'three';
import { clamp, Spring } from '../core/math';
import { inkShape } from './ink';
import { LAMP, lamps } from './light';
import { inkMaterial, makeLook, SHADOWS, shared } from './skin';

/** The eight curtains of the house: the cloth, its shadow, its streak of light
 *  and its pen line, and after those the colours of the print. */
export const LOOKS: readonly (readonly string[])[] = [
  ['#d3213f', '#8f1238', '#ff6470', '#3d0820'], // red velvet
  ['#2b3c9c', '#1a2164', '#5673e2', '#0c0e34', '#ffd257', '#fff3cf', '#93a9ff'], // starry night
  ['#ff6f9f', '#c4356f', '#ffb4cb', '#5a0f36', '#ffe3da', '#de2f5c'], // candy stripes
  ['#7a3192', '#4a1a63', '#b86fd0', '#22082f', '#f6a22e', '#ffe6c2', '#dd4560', '#ffd257'], // harlequin
  ['#17659c', '#0c3a69', '#4bafd4', '#06203f', '#1a83a6', '#7fded6', '#ffc247'], // the deep sea
  ['#ff9828', '#c75b14', '#ffcd7c', '#39120b', '#4a1b12'], // the tiger
  ['#d9474f', '#8f2650', '#ff9288', '#3a1030', '#2b86a3', '#f7ad33', '#7a4cb2', '#fff0d6'], // patchwork
  ['#f9b92c', '#c0730f', '#fff0a0', '#4d1f06', '#b01a40', '#ffe08c', '#fffbe0'], // cloth of gold
];
const N = 8,
  colours = (k: number): THREE.Color[] => Array.from({ length: N }, (_, i) => new THREE.Color(LOOKS[k]![i] ?? '#fff'));

/** Velvet as one draws it: the flat colour, a shadow on the far side of each
 *  fold, a streak of light on the near side, a pen line down the deepest
 *  ones, and gold at the hem. vCloth.x runs across (one for each fold),
 *  vCloth.y down (0 top .. 1 bottom), vCloth.z is a push from a tomato.
 *  What is printed on it is drawn in cloth coordinates (one is one fold), so
 *  it goes in and out of the folds with the cloth. uPal holds two curtains:
 *  the one that hangs there, and the one it takes the place of. */
const VELVET = /* glsl */ `
${SHADOWS}
${LAMP}
varying vec3 vCloth; varying vec2 vAt; uniform sampler2D tNoise; uniform vec3 uShadow, uPal[${2 * N}]; uniform float uHem, uSide, uDim, uSweep, uTime; uniform int uPrint, uWas;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
vec2 rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
mat2 turn(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
float star(vec2 p, float r, float k) {
  const vec2 a = vec2(0.809017, -0.587785), b = vec2(-0.809017, -0.587785); p.x = abs(p.x); p -= 2.0 * max(dot(a, p), 0.0) * a; p -= 2.0 * max(dot(b, p), 0.0) * b; p.x = abs(p.x); p.y -= r;
  vec2 e = k * vec2(-a.y, a.x) - vec2(0.0, 1.0); return length(p - e * clamp(dot(p, e) / dot(e, e), 0.0, r)) * sign(p.y * e.x - p.x * e.y);
}
/** Stripes that grow in from one side (from: 0 the outer, 1 the middle) and end in a point. */
float claws(vec2 q, float from, float row, float fat, vec2 len) {
  float d = 9.0, x = from > 0.5 ? 9.0 - q.x : q.x, r = floor(q.y / row); for (int j = -1; j <= 1; j++) {
    float i = r + float(j); vec2 h = rnd(vec2(i, 3.0 + from * 7.0)); float u = x / mix(len.x, len.y, h.x); if (u >= 1.0) continue;
    d = min(d, abs(q.y - (i + 0.5 + 0.5 * from) * row - (h.y > 0.5 ? 0.8 : -0.5) * u * u - 0.10 * sin(x * 2.3 + h.x * 20.0)) - fat * (1.0 - u * u * u) * (0.75 + 0.45 * h.y) - 0.045 * sin(x * 4.1 + h.y * 30.0) * (1.0 - u)); }
  return d;
}
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
/** What is printed at q: the colour in k, and how much of the cloth it covers. px: one pixel. o: where its colours begin. */
float print(int n, int o, vec2 q, float px, out vec3 k) {
  #define INK(i) uPal[o + i]
  #define ON(d) smoothstep(px, -px, d)
  k = INK(0); float m = 0.0;
  if (n == 1) {                                                                                      // stars of all sizes, and a moon now and then
    vec2 g = q / 2.35 + vec2(0.0, 0.5 * floor(q.x / 2.35)), id = floor(g), r = rnd(id + uSide * 9.0), s = rnd(id * 1.7 + 41.0 + uSide), c = (fract(g) - 0.5 - (r - 0.5) * 0.42) * 2.35; float big = 0.30 + 0.42 * s.x * s.x, tw = 1.0 + 0.10 * sin(uTime * (1.0 + s.y) + s.x * 40.0), d;
    if (s.y > 0.84) { c *= turn(-0.5); d = max(length(c) - 0.62, 0.52 - length(c - vec2(0.30, 0.10))); } else d = star(turn((s.y - 0.4) * 0.9) * vec2(c.x, -c.y), big * tw, 0.46) - 0.05;
    k = s.y > 0.84 || s.x > 0.45 ? INK(4) : INK(5); m = ON(d); k = mix(INK(3), k, ON(d)); m = max(m, 0.55 * ON(d - 0.07));
    vec2 h = q / 0.92 + 0.37, w = rnd(floor(h) + 77.0 * uSide); float t = length((fract(h) - 0.5 - (w - 0.5) * 0.7) * 0.92) - 0.055; if (w.x > 0.45 && d > 0.22) { k = mix(k, INK(6), ON(t)); m = max(m, ON(t)); }
  } else if (n == 2) {                                                                               // stripes like on a stick of rock
    float s = fract((q.x + q.y * 0.62) / 2.5) * 2.5; k = mix(INK(0), INK(4), ON(abs(s - 1.875) - 0.625)); k = mix(k, INK(5), ON(abs(s - 1.875) - 0.10)); m = ON(abs(s - 1.875) - 0.625);
  } else if (n == 3) {                                                                               // diamonds with a button in every corner
    vec2 d = vec2(q.x / 1.5 + q.y / 2.7, q.x / 1.5 - q.y / 2.7), id = floor(d), e = abs(fract(d) - 0.5); float a = mod(id.x + id.y, 2.0), b = mod(floor((id.x - id.y) * 0.5), 2.0);
    k = a < 0.5 ? INK(0) : b < 0.5 ? INK(4) : INK(6); k = mix(k, INK(3), ON((0.5 - max(e.x, e.y)) * 1.15 - 0.045)); vec2 u = d - floor(d + 0.5); vec2 z = vec2((u.x + u.y) * 0.75, (u.x - u.y) * 1.35); float t = length(z); k = mix(k, INK(3), ON(t - 0.25)); k = mix(k, INK(7), ON(t - 0.19)); k = mix(k, INK(5), ON(length(z + vec2(0.05, 0.06)) - 0.07)); m = 1.0;
  } else if (n == 4) {                                                                               // scales, a golden one here and there
    float r = floor(q.y / 0.80); vec2 c, id; float d; for (int i = 1; i >= 0; i--) { float w = r - float(i), x = q.x / 1.5 + 0.5 * mod(w, 2.0); id = vec2(floor(x), w); c = vec2((fract(x) - 0.5) * 1.5, q.y - w * 0.80); d = length(c * vec2(1.0, 0.62)) - 0.76; if (d < 0.0) break; }
    vec2 h = rnd(id + 13.0 * uSide); bool gold = h.x > 0.93; k = gold ? INK(6) : h.y > 0.5 ? INK(4) : INK(0); k = mix(k, gold ? vec3(1.0, 0.86, 0.48) : INK(5), ON(abs(d + 0.135) - 0.035) * (gold ? 1.0 : 0.75)); k = mix(k, INK(3), ON(-d - 0.045)); k = mix(k, k * 0.62, ON(c.y - 0.42 + 0.25 * abs(c.x)) * 0.8); m = 1.0;
  } else if (n == 5) {                                                                               // long ones from the sides, short ones from the middle
    float d = min(claws(q, 0.0, 2.05, 0.50, vec2(5.6, 7.9)), claws(q, 1.0, 2.05, 0.42, vec2(1.9, 3.7))); k = INK(4); m = ON(d);
  } else if (n == 6) {                                                                               // patches: plain, dots, stripes, squares, a star
    vec2 g = q / 2.25 + vec2(0.0, 0.37 * mod(floor(q.x / 2.25), 2.0)), id = floor(g), e = (fract(g) - 0.5) * 2.25, h = rnd(id * 3.1 + 7.0 * uSide); int a = int(mod(id.x + 2.0 * id.y + (uSide > 0.0 ? 0.0 : 3.0), 5.0)), s = int(h.x * 4.99); vec3 C = a == 0 ? INK(0) : a == 1 ? INK(4) : a == 2 ? INK(5) : a == 3 ? INK(6) : INK(7), D = a == 4 ? INK(0) : a == 2 ? INK(6) : INK(7); k = C;
    if (s == 0) { vec2 z = abs(fract(e / 0.56 + vec2(0.5 * mod(floor(e.y / 0.56), 2.0), 0.0)) - 0.5); k = mix(k, D, ON(length(z) * 0.56 - 0.12)); } else if (s == 1) k = mix(k, D, ON(abs(fract((e.x + e.y) / 0.62) - 0.5) * 0.44 - 0.055)); else if (s == 2) { vec2 z = step(0.5, fract(e / 0.75)); k = mix(k, D, abs(z.x - z.y) * 0.75); } else if (s == 3) k = mix(k, D, ON(star(turn(h.y - 0.5) * vec2(e.x, -e.y), 0.62, 0.46) - 0.04));
    float b = 1.125 - max(abs(e.x), abs(e.y)), along = abs(e.x) > abs(e.y) ? e.y : e.x; k = mix(k, mix(INK(7), INK(3), a == 4 ? 1.0 : 0.0), ON(abs(b - 0.17) - 0.030) * step(0.42, fract(along / 0.33))); k = mix(k, INK(3), ON(b - 0.035)); m = 1.0;
  } else if (n == 7) {                                                                               // crowns, and a glint that comes and goes
    vec2 g = vec2(q.x / 2.25, q.y / 3.1); g.y += 0.5 * mod(floor(g.x), 2.0); vec2 c = (fract(g) - 0.5) * vec2(2.25, 3.1) / 1.22, a = vec2(abs(c.x), c.y); float d = box(c - vec2(0.0, 0.34), vec2(0.50, 0.085)), up = box(c - vec2(0.0, 0.10), vec2(0.50, 0.17)); float teeth = abs(fract(c.x / 0.50 + 0.5) - 0.5) * 0.50; up = max(max(abs(c.x) - 0.50 - 0.18 * (0.24 - c.y), c.y - 0.20), -(c.y + 0.42 - 2.0 * teeth * step(abs(c.x), 0.62))); d = min(d, up); d = min(d, min(length(c - vec2(0.0, -0.52)) - 0.10, length(a - vec2(0.56, -0.46)) - 0.09));
    k = INK(4); m = ON(d); k = mix(k, INK(5), ON(length(vec2(fract(c.x / 0.30 + 0.5) - 0.5, (c.y - 0.34) / 0.30)) * 0.30 - 0.050) * step(a.x, 0.46)); vec2 e = c - vec2(0.0, c.y > 0.0 ? 1.27 : -1.27); float z = abs(e.x) * 1.5 + abs(e.y) - 0.20; k = mix(k, INK(4), ON(z)); m = max(m, ON(z));
    vec2 i = q / 1.6, w = rnd(floor(i) + uSide * 5.0); i = (fract(i) - 0.5 - (w - 0.5) * 0.6) * 1.6; float t = max(0.0, sin(uTime * 1.1 + w.x * 6.28)) * step(0.55, w.y); i = abs(i); float l = 0.42 * t; z = (i.x + i.y) * 0.62 + 0.9 * sqrt(i.x * i.y) - l * 0.62; k = mix(k, INK(6), ON(z) * step(0.05, t)); m = max(m, ON(z) * step(0.05, t));
  }
  return m;
}
/** Lit, plain or in the shade (f: how the fold turns). Colours of the print follow the cloth they are on. */
vec3 fold(int n, int o, vec2 q, float px, float f, float light, float dark) {
  vec3 k; float m = print(n, o, q, px, k); vec3 a = uPal[o], b = uPal[o + 1], d = uPal[o + 2]; a = mix(a, k, m); b = mix(b, k * vec3(0.44, 0.36, 0.60), m); d = mix(d, min(k * 1.22 + 0.10, 1.0), m); return mix(mix(b, a, light), d, dark);
}
vec3 trim(int n, int o, float across, float line) {
  float s = sin(across); vec3 a = vec3(0.62, 0.27, 0.05), b = vec3(1.0, 0.66, 0.16), d = vec3(1.0, 0.90, 0.52); if (n == 7) { a = vec3(0.13, 0.004, 0.02); b = vec3(0.40, 0.012, 0.05); d = vec3(0.86, 0.10, 0.12); }
  return mix(mix(mix(a, b, crisp(s + 0.25)), d, crisp(s - 0.72)), uPal[o + 3], line);
}
void main() {
  vec3 c; float y = vCloth.y;
  // A new one comes down from the top, with a wavy edge that glows.
  float edge = vAt.y - mix(11.2, -0.9, uSweep) - 0.17 * sin(vAt.x * 1.9 + uTime * 5.0) - 0.08 * sin(vAt.x * 5.3 - uTime * 7.0); int o = edge > 0.0 ? 0 : ${N}, n = edge > 0.0 ? uPrint : uWas; vec3 pen = uPal[o + 3];
  #ifdef SWAG
  float f = vCloth.z, id = floor(vCloth.x + 0.001); vec3 k = uPal[o]; float m = 0.0; int j = int(mod(id + 30.0, n == 3 ? 3.0 : 5.0));
  if (n == 2 && mod(id, 2.0) > 0.5) { k = uPal[o + 4]; m = 1.0; } else if (n == 3 && j > 0) { k = uPal[o + (j == 1 ? 4 : 6)]; m = 1.0; } else if (n == 6 && j > 0) { k = uPal[o + 3 + j]; m = 1.0; }
  c = mix(mix(uPal[o + 1], k * vec3(0.44, 0.36, 0.60), m), k, crisp(f + 0.12)); c = mix(c, mix(uPal[o + 2], min(k * 1.22 + 0.10, 1.0), m), crisp(f - 0.52)); c = mix(pen, c, crisp(f + 0.70));
  if (uHem > 0.5) { c = trim(n, o, vCloth.x * 150.0, crisp(0.956 - y)); if (y > 0.985 && sin(vCloth.x * 150.0) < -0.45) discard; }
  #else
  float id = floor(vCloth.x), v = fract(sin(id * 12.7) * 43.7), p = (vCloth.x - id) * 6.2831853 + 0.55 * sin(y * (2.0 + 2.5 * v) + v * 6.0) * y, f = cos(p - 0.55 * uSide) + vCloth.z;
  vec2 q = vec2(vCloth.x - 0.055 * sin(vCloth.x * 12.5663706), y * 20.0 + 0.15 * cos(vCloth.x * 6.2831853)); float px = 0.7 * max(length(dFdx(q)), length(dFdy(q)));
  c = fold(n, o, q, px, f, crisp(f + 0.28), crisp(f - 0.86 - 0.10 * v) * crisp(y - 0.04 - 0.3 * v) * crisp(0.90 - 0.2 * v - y));
  float in0 = cos(p) + 1.0; c = mix(pen, c, crisp(in0 - 0.004 - 0.030 * smoothstep(0.0, 1.0, y) * (0.5 + v)));
  float e = 9.0 - vCloth.x; if (e < 0.34) c = trim(n, o, y * 420.0, max(crisp(0.055 - e), crisp(e - 0.29)));                    // braid down the inner edge
  if (y > 0.925) { float s = vCloth.x * 34.0; c = trim(n, o, s, max(crisp(0.929 - y), crisp(0.004 - abs(y - 0.952)))); c *= mix(0.72, 1.0, crisp(f + 0.28)); if (y > 0.985 && sin(s) < -0.45) discard; }
  #endif
  if (uSweep < 1.0) { c = mix(c, vec3(1.0, 0.93, 0.62), crisp(0.10 - abs(edge))); c = mix(c, pen, crisp(0.035 - abs(edge + 0.13))); }
  c *= 1.0 + 0.05 * (smoothstep(0.44, 0.56, texture2D(tNoise, vCloth.xy * vec2(0.31, 0.9)).w) - 0.5);
  c = mix(c * uShadow, c, smoothstep(0.30, 0.70, getShadowMask())); gl_FragColor = vec4(lamp(c * mix(1.0, uDim, 0.6), 1.5), 1.0);
  #include <colorspace_fragment>
}`;
/** All of it hangs together: both halves and the pelmet are of the same cloth. */
const velvet = {
  uPal: { value: [...colours(0), ...colours(0)] },
  uPrint: { value: 0 },
  uWas: { value: 0 },
  uSweep: { value: 1 },
};
const common = () => ({
  ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
  tNoise: shared.tNoise,
  uShadow: shared.uShadow,
  uDim: shared.uDim,
  uTime: shared.uTime,
  ...lamps,
  ...velvet,
});

const CLOTH = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
uniform float uOpen, uTime, uLag, uSide, uW, uH, uIn;
uniform vec4 uHit[4], uWho;
varying vec3 vCloth; varying vec2 vAt;
void main() {
  vec2 q = vec2(position.x + 0.5, 0.5 - position.y); float o = uOpen, d = q.y, f = q.x * 9.0 * 6.2831853;
  float amp = mix(0.12, 0.27, o) * mix(0.8, 1.05, d), x = mix(uW, mix(-0.06, uIn, o), q.x);
  x += sin(f * 2.0) * mix(0.035, 0.012, o) + uLag * pow(d, 1.7) + 0.02 * sin(uTime * 0.7 + d * 4.0) * d;
  float z = cos(f) * amp + 0.45 * amp * cos(f * 0.5 + 1.3) + 0.05 * sin(uTime * 0.9 + q.x * 7.0 + d * 2.5) * d, y = mix(uH, 0.03, d), push = 0.0;
  y += 0.05 * cos(f) * smoothstep(0.9, 1.0, d);                                   // the hem goes up and down with the folds
  for (int i = 0; i < 4; i++) {
    vec4 h = uHit[i]; if (h.w <= 0.0) continue; vec2 g = vec2(x * uSide - h.x, y - h.y); float r = length(g), a = h.w * exp(-h.z * 2.4), w = sin(r * 5.0 - h.z * 15.0) * exp(-r * 0.7) * smoothstep(h.z * 7.0 + 0.6, h.z * 7.0, r);
    push += a * (2.6 * w - 3.2 * exp(-r * r * 2.6) * cos(h.z * 12.0)); g *= a * w * 0.22 / max(r, 0.1); x += g.x * uSide; y += g.y;
  }
  if (uWho.w > 0.0) {                                                             // somebody behind it: the folds part over him, lit towards the middle
    vec2 g = vec2(x * uSide - uWho.x, (y - uWho.y) * uWho.z); float a = uWho.w * exp(-1.7 * dot(g, g)); push += a * (0.25 - 2.3 * dot(g, vec2(clamp(uWho.x, -1.0, 1.0), -0.75))); x += g.x * uSide * a * 0.55; y += max(0.0, 0.35 - y) * a * 0.35;
  }
  vCloth = vec3(q.x * 9.0, d, push); vec3 transformed = vec3(x * uSide, y, z); vAt = transformed.xy;
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
}`;

/** The house curtain: two halves of heavy velvet that sway when they run and
 *  ripple when somebody throws a tomato at them. */
export class Curtain {
  readonly group = new THREE.Group();
  readonly open = new Spring(0, 30, 9.6);
  private lag = [new Spring(0, 34, 3.6), new Spring(0, 34, 3.6)];
  private hits = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 9, 0));
  /** Somebody behind it: where, how high up, one over how tall for his width, and how hard he presses (0: nobody). */
  readonly who = new THREE.Vector4(0, 1, 0.7, 0);
  private u: { uOpen: { value: number }; uLag: { value: number } }[] = [];
  private was = 0;
  private sweep = 0;
  private swept = 0;

  constructor(w = 4.6, h = 10.4, inner = 2.62) {
    const g = new THREE.PlaneGeometry(1, 1, 110, 24);
    g.deleteAttribute('normal');
    for (const side of [1, -1]) {
      const u = {
        ...common(),
        uOpen: { value: 0 },
        uLag: { value: 0 },
        uSide: { value: side },
        uW: { value: w },
        uH: { value: h },
        uIn: { value: inner },
        uHit: { value: this.hits },
        uWho: { value: this.who },
        uHem: { value: 1 },
      };
      const mesh = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          vertexShader: CLOTH,
          fragmentShader: VELVET,
          uniforms: u,
          lights: true,
          side: THREE.DoubleSide,
        }),
      );
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.u.push(u);
      this.group.add(mesh);
    }
  }

  /** Something soft and wet arrives. */
  hit(x: number, y: number, power = 1): void {
    let k = 0;
    this.hits.forEach((h, i) => {
      if (h.z > this.hits[k]!.z) k = i;
    });
    this.hits[k]!.set(x, y, 0, 0.55 * power);
    const s = x > 0 ? 0 : 1;
    this.lag[s]!.kick(-0.7 * power * Math.sign(x || 1));
  }
  /** Which of the eight hangs there. */
  get cloth(): number {
    return velvet.uPrint.value;
  }
  /** Another one: at once, or it comes down over the old one in so many seconds. */
  dress(n: number, secs = 0): void {
    n = clamp(Math.floor(n), 0, LOOKS.length - 1);
    const p = velvet.uPal.value;
    for (let i = 0; i < N; i++) p[N + i]!.copy(p[i]!);
    velvet.uWas.value = velvet.uPrint.value;
    colours(n).forEach((c, i) => p[i]!.copy(c));
    velvet.uPrint.value = n;
    this.sweep = secs;
    this.swept = 0;
    velvet.uSweep.value = secs > 0 ? 0 : 1;
  }
  /** How high up the edge of the new one is just now, or null. */
  get edge(): number | null {
    const s = velvet.uSweep.value;
    return s < 1 ? 11.2 + (-0.9 - 11.2) * s : null;
  }
  /** Together, a little past the middle: a spring that only aims for "shut" leaves a chink for long. */
  close(): void {
    this.open.to = -0.04;
  }
  /** Not a chink left. */
  get shut(): boolean {
    return this.open.x <= 0;
  }
  get wide(): boolean {
    return this.open.x > 0.93;
  }

  update(dt: number): void {
    if (velvet.uSweep.value < 1) {
      this.swept = Math.min(1, this.swept + dt / this.sweep);
      velvet.uSweep.value = this.swept < 1 ? this.swept * this.swept * (3 - 2 * this.swept) * 0.999 : 1;
    } else this.swept = 0;
    const o = clamp(this.open.step(dt), -0.02, 1.03),
      v = (o - this.was) / Math.max(dt, 1e-3);
    this.was = o;
    this.u.forEach((u, i) => {
      u.uOpen.value = o;
      u.uLag.value = this.lag[i]!.step(dt, -v * 0.34);
    });
    for (const h of this.hits)
      if (h.w > 0) {
        h.z += dt;
        if (h.z > 2.4) h.w = 0;
      }
  }
}

/** The pelmet: swags of the same velvet with a gold fringe and tassels. */
export function pelmet(width = 11, top = 10.2): THREE.Group {
  const g = new THREE.Group(),
    swag = 1.72,
    n = Math.ceil(width / swag) | 1,
    U = 20,
    V = 28;
  const pos: number[] = [],
    cl: number[] = [],
    idx: number[] = [],
    fp: number[] = [],
    fc: number[] = [],
    fi: number[] = [];
  for (let k = 0; k < n; k++) {
    const x0 = (k - n / 2) * swag,
      b = pos.length / 3,
      fb = fp.length / 3,
      z0 = k % 2 ? 0.02 : 0;
    for (let j = 0; j <= V; j++)
      for (let i = 0; i <= U; i++) {
        const s = i / U,
          v = j / V,
          dip = Math.sin(Math.PI * s),
          h = 1.18 + 0.58 * dip;
        pos.push(x0 + s * swag, top - v * h, z0);
        cl.push(
          k + s,
          v * 0.9,
          Math.sin(v * Math.PI * 7.0) * Math.min(1, dip * 1.15) - (1 - dip) * 0.55 - 0.18 * Math.cos(Math.PI * s),
        );
        if (i < U && j < V) {
          const a = b + j * (U + 1) + i;
          idx.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2);
        }
      }
    for (let i = 0; i <= U; i++)
      for (let j = 0; j < 2; j++) {
        const s = i / U,
          y = top - (1.18 + 0.58 * Math.sin(Math.PI * s)) + 0.05 - j * 0.2;
        fp.push(x0 + s * swag, y, z0 + 0.01);
        fc.push((k + s) * 0.62, 0.95 + j * 0.05, 1);
        if (i < U && j === 0) {
          const a = fb + i * 2;
          fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
      }
  }
  const make = (p: number[], c: number[], ix: number[], hem: number): THREE.Mesh => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('cloth', new THREE.Float32BufferAttribute(c, 3));
    geo.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      lights: true,
      side: THREE.DoubleSide,
      defines: { SWAG: '' },
      uniforms: { ...common(), uHem: { value: hem }, uSide: { value: 1 } },
      fragmentShader: VELVET,
      vertexShader:
        '#include <common>\n#include <shadowmap_pars_vertex>\nattribute vec3 cloth; varying vec3 vCloth; varying vec2 vAt; void main() { vCloth = cloth; vec3 transformed = position; vAt = position.xy;\n#include <project_vertex>\n#include <worldpos_vertex>\n#include <shadowmap_vertex>\n}',
    });
    return new THREE.Mesh(geo, m);
  };
  g.add(make(pos, cl, idx, 0), make(fp, fc, fi, 1));
  const gold = inkMaterial(makeLook('#ffb52e', '#ffb52e', '#ffb52e', 0.03), { paint: 'plain', gloss: 0.6 });
  const balls = new THREE.InstancedMesh(inkShape(new THREE.SphereGeometry(0.095, 14, 10)), gold, n + 1),
    skirts = new THREE.InstancedMesh(inkShape(new THREE.CylinderGeometry(0.05, 0.115, 0.32, 14, 1)), gold, n + 1),
    M = new THREE.Matrix4();
  for (let k = 0; k <= n; k++) {
    const x = (k - n / 2) * swag;
    balls.setMatrixAt(k, M.makeTranslation(x, top - 1.22, 0.16));
    skirts.setMatrixAt(k, M.makeTranslation(x, top - 1.44, 0.14));
  }
  g.add(balls, skirts);
  return g;
}
