import * as THREE from 'three';
import { clamp, Spring } from '../core/math';
import { inkShape } from './ink';
import { inkMaterial, makeLook, SHADOWS, shared } from './skin';

/** Velvet as one draws it: the flat colour, a shadow on the far side of each
 *  fold, a streak of light on the near side, a pen line down the deepest
 *  ones, and gold at the hem. vCloth.x runs across (one for each fold),
 *  vCloth.y down (0 top .. 1 bottom), vCloth.z is a push from a tomato. */
const VELVET = /* glsl */ `
${SHADOWS}
varying vec3 vCloth; uniform sampler2D tNoise; uniform vec3 uRed, uDeep, uSheen, uPen, uShadow; uniform float uHem, uSide, uDim;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
vec3 gold(float across, float line) { float s = sin(across); vec3 g = mix(vec3(0.62, 0.27, 0.05), vec3(1.0, 0.66, 0.16), crisp(s + 0.25)); return mix(mix(g, vec3(1.0, 0.90, 0.52), crisp(s - 0.72)), uPen, line); }
void main() {
  vec3 c; float y = vCloth.y;
  #ifdef SWAG
  float f = vCloth.z; c = mix(uDeep, uRed, crisp(f + 0.12)); c = mix(c, uSheen, crisp(f - 0.52)); c = mix(uPen, c, crisp(f + 0.70));
  if (uHem > 0.5) { c = gold(vCloth.x * 150.0, crisp(0.956 - y)); if (y > 0.985 && sin(vCloth.x * 150.0) < -0.45) discard; }
  #else
  float id = floor(vCloth.x), v = fract(sin(id * 12.7) * 43.7), p = (vCloth.x - id) * 6.2831853 + 0.55 * sin(y * (2.0 + 2.5 * v) + v * 6.0) * y, f = cos(p - 0.55 * uSide) + vCloth.z;
  c = mix(uDeep, uRed, crisp(f + 0.28)); c = mix(c, uSheen, crisp(f - 0.86 - 0.10 * v) * crisp(y - 0.04 - 0.3 * v) * crisp(0.90 - 0.2 * v - y));
  float in0 = cos(p) + 1.0; c = mix(uPen, c, crisp(in0 - 0.004 - 0.030 * smoothstep(0.0, 1.0, y) * (0.5 + v)));
  float e = 9.0 - vCloth.x; if (e < 0.34) c = gold(y * 420.0, max(crisp(0.055 - e), crisp(e - 0.29)));                    // braid down the inner edge
  if (y > 0.925) { float s = vCloth.x * 34.0; c = gold(s, max(crisp(0.929 - y), crisp(0.004 - abs(y - 0.952)))); c *= mix(0.72, 1.0, crisp(f + 0.28)); if (y > 0.985 && sin(s) < -0.45) discard; }
  #endif
  c *= 1.0 + 0.05 * (smoothstep(0.44, 0.56, texture2D(tNoise, vCloth.xy * vec2(0.31, 0.9)).w) - 0.5);
  c = mix(c * uShadow, c, smoothstep(0.30, 0.70, getShadowMask())); gl_FragColor = vec4(c * mix(1.0, uDim, 0.6), 1.0);
  #include <colorspace_fragment>
}`;
export const velvet = { uRed: { value: new THREE.Color('#d3213f') }, uDeep: { value: new THREE.Color('#8f1238') }, uSheen: { value: new THREE.Color('#ff6470') }, uPen: { value: new THREE.Color('#3d0820') } };
const common = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), tNoise: shared.tNoise, uShadow: shared.uShadow, uDim: shared.uDim, ...velvet });

const CLOTH = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
uniform float uOpen, uTime, uLag, uSide, uW, uH, uIn;
uniform vec4 uHit[4];
varying vec3 vCloth;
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
  vCloth = vec3(q.x * 9.0, d, push); vec3 transformed = vec3(x * uSide, y, z);
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
}`;

/** The house curtain: two halves of heavy velvet that sway when they run and
 *  ripple when somebody throws a tomato at them. */
export class Curtain {
  readonly group = new THREE.Group();
  readonly open = new Spring(0, 22, 8.2);
  private lag = [new Spring(0, 34, 3.6), new Spring(0, 34, 3.6)];
  private hits = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 9, 0));
  private u: { uOpen: { value: number }; uLag: { value: number } }[] = [];
  private was = 0;

  constructor(w = 4.6, h = 10.4, inner = 2.62) {
    const g = new THREE.PlaneGeometry(1, 1, 110, 24); g.deleteAttribute('normal');
    for (const side of [1, -1]) {
      const u = { ...common(), uOpen: { value: 0 }, uTime: shared.uTime, uLag: { value: 0 }, uSide: { value: side }, uW: { value: w }, uH: { value: h }, uIn: { value: inner }, uHit: { value: this.hits }, uHem: { value: 1 } };
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: CLOTH, fragmentShader: VELVET, uniforms: u, lights: true, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.receiveShadow = true;
      this.u.push(u); this.group.add(mesh);
    }
  }

  /** Something soft and wet arrives. */
  hit(x: number, y: number, power = 1): void {
    let k = 0; this.hits.forEach((h, i) => { if (h.z > this.hits[k]!.z) k = i; });
    this.hits[k]!.set(x, y, 0, 0.55 * power);
    const s = x > 0 ? 0 : 1; this.lag[s]!.kick(-0.7 * power * Math.sign(x || 1));
  }
  get shut(): boolean { return this.open.x < 0.04; }
  get wide(): boolean { return this.open.x > 0.93; }

  update(dt: number): void {
    const o = clamp(this.open.step(dt), -0.02, 1.03), v = (o - this.was) / Math.max(dt, 1e-3); this.was = o;
    this.u.forEach((u, i) => { u.uOpen.value = o; u.uLag.value = this.lag[i]!.step(dt, -v * 0.34); });
    for (const h of this.hits) if (h.w > 0) { h.z += dt; if (h.z > 2.4) h.w = 0; }
  }
}

/** The pelmet: swags of the same velvet with a gold fringe and tassels. */
export function pelmet(width = 11, top = 10.2): THREE.Group {
  const g = new THREE.Group(), swag = 1.72, n = Math.ceil(width / swag) | 1, U = 20, V = 28;
  const pos: number[] = [], cl: number[] = [], idx: number[] = [], fp: number[] = [], fc: number[] = [], fi: number[] = [];
  for (let k = 0; k < n; k++) {
    const x0 = (k - n / 2) * swag, b = pos.length / 3, fb = fp.length / 3, z0 = k % 2 ? 0.02 : 0;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const s = i / U, v = j / V, dip = Math.sin(Math.PI * s), h = 1.18 + 0.58 * dip;
      pos.push(x0 + s * swag, top - v * h, z0); cl.push(k + s, v * 0.9, Math.sin(v * Math.PI * 7.0) * Math.min(1, dip * 1.15) - (1 - dip) * 0.55 - 0.18 * Math.cos(Math.PI * s));
      if (i < U && j < V) { const a = b + j * (U + 1) + i; idx.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2); }
    }
    for (let i = 0; i <= U; i++) for (let j = 0; j < 2; j++) {
      const s = i / U, y = top - (1.18 + 0.58 * Math.sin(Math.PI * s)) + 0.05 - j * 0.20; fp.push(x0 + s * swag, y, z0 + 0.01); fc.push((k + s) * 0.62, 0.95 + j * 0.05, 1);
      if (i < U && j === 0) { const a = fb + i * 2; fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
  }
  const make = (p: number[], c: number[], ix: number[], hem: number): THREE.Mesh => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('cloth', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix);
    const m = new THREE.ShaderMaterial({ lights: true, side: THREE.DoubleSide, defines: { SWAG: '' }, uniforms: { ...common(), uHem: { value: hem }, uSide: { value: 1 } }, fragmentShader: VELVET,
      vertexShader: '#include <common>\n#include <shadowmap_pars_vertex>\nattribute vec3 cloth; varying vec3 vCloth; void main() { vCloth = cloth; vec3 transformed = position;\n#include <project_vertex>\n#include <worldpos_vertex>\n#include <shadowmap_vertex>\n}' });
    return new THREE.Mesh(geo, m);
  };
  g.add(make(pos, cl, idx, 0), make(fp, fc, fi, 1));
  const gold = inkMaterial(makeLook('#ffb52e', '#ffb52e', '#ffb52e', 0.030), { paint: 'plain', gloss: 0.6 });
  const balls = new THREE.InstancedMesh(inkShape(new THREE.SphereGeometry(0.095, 14, 10)), gold, n + 1), skirts = new THREE.InstancedMesh(inkShape(new THREE.CylinderGeometry(0.05, 0.115, 0.32, 14, 1)), gold, n + 1), M = new THREE.Matrix4();
  for (let k = 0; k <= n; k++) { const x = (k - n / 2) * swag; balls.setMatrixAt(k, M.makeTranslation(x, top - 1.22, 0.16)); skirts.setMatrixAt(k, M.makeTranslation(x, top - 1.44, 0.14)); }
  g.add(balls, skirts); return g;
}
