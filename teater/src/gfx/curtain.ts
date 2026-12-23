import * as THREE from 'three';
import { clamp, Spring } from '../core/math';
import { shared } from './skin';

/** How the velvet takes the light: deep in the folds, a sheen along their
 *  edges, and a gold hem at the bottom (vCloth.y 0 top .. 1 bottom). */
const VELVET_HEAD = /* glsl */ `varying vec3 vCloth; uniform sampler2D tNoise; uniform vec3 uRed, uDeep, uSheen; uniform float uHem;\n`;
const VELVET_COL = /* glsl */ `
  float fold = vCloth.z;
  vec3 vel = mix(uDeep, uRed, smoothstep(-1.0, 0.75, fold)) * (0.86 + 0.28 * texture2D(tNoise, vCloth.xy * vec2(9.0, 3.0)).w);
  float hem = uHem * smoothstep(0.944, 0.948, vCloth.y);
  float cord = 0.5 + 0.5 * sin(vCloth.x * 420.0);
  vec3 gold = mix(vec3(0.42, 0.20, 0.03), vec3(1.0, 0.66, 0.20), cord);
  diffuseColor.rgb = mix(vel, gold, hem);
  if (uHem > 0.5 && vCloth.y > 0.982 && cord < 0.30) discard;
`;
const VELVET_OUT = /* glsl */ `
  {
    float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
    float lit = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(0.6)) + 0.05;
    outgoingLight += uSheen * pow(1.0 - nv, 2.4) * lit * 5.0;
    outgoingLight *= mix(0.55, 1.0, smoothstep(-1.0, 0.2, vCloth.z));
  }
  #include <opaque_fragment>`;

export const velvet = {
  uRed: { value: new THREE.Color('#b3142e') }, uDeep: { value: new THREE.Color('#4a0513') }, uSheen: { value: new THREE.Color('#ff6a62') },
};

const CLOTH = /* glsl */ `
uniform float uOpen, uTime, uLag, uSide, uW, uH, uIn;
uniform vec4 uHit[4];
varying vec3 vCloth;
vec4 cloth(vec2 q) {
  float o = uOpen, d = q.y;
  float f = q.x * 9.0 * 6.2831853;
  float amp = mix(0.12, 0.27, o) * mix(0.8, 1.05, d);
  float x = mix(uW, mix(-0.06, uIn, o), q.x);
  x += sin(f * 2.0) * mix(0.035, 0.012, o) + uLag * pow(d, 1.7) + 0.02 * sin(uTime * 0.7 + d * 4.0) * d;
  float z = cos(f) * amp + 0.45 * amp * cos(f * 0.5 + 1.3) + 0.05 * sin(uTime * 0.9 + q.x * 7.0 + d * 2.5) * d;
  float y = mix(uH, 0.03, d);
  for (int i = 0; i < 4; i++) {
    vec4 h = uHit[i];
    if (h.w <= 0.0) continue;
    float r = length(vec2(x * uSide - h.x, y - h.y));
    float a = h.w * exp(-h.z * 2.4);
    z -= a * (exp(-r * r * 2.2) * cos(h.z * 12.0) * 0.8 + 0.22 * sin(r * 5.0 - h.z * 15.0) * exp(-r * 0.9) * smoothstep(0.0, 0.12, h.z) * smoothstep(h.z * 7.0 + 0.6, h.z * 7.0, r));
  }
  return vec4(x * uSide, y, z, cos(f));
}
`;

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
    const g = new THREE.PlaneGeometry(1, 1, 150, 26);
    for (const side of [1, -1]) {
      const u = { uOpen: { value: 0 }, uTime: shared.uTime, uLag: { value: 0 }, uSide: { value: side }, uW: { value: w }, uH: { value: h }, uIn: { value: inner }, uHit: { value: this.hits }, tNoise: shared.tNoise, uHem: { value: 1 }, ...velvet };
      const m = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide });
      m.customProgramCacheKey = () => 'curtain';
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = CLOTH + sh.vertexShader
          .replace('#include <beginnormal_vertex>', /* glsl */ `
            vec2 q = vec2(position.x + 0.5, 0.5 - position.y);
            vec4 c0 = cloth(q); vec4 cx = cloth(q + vec2(0.0025, 0.0)); vec4 cy = cloth(q + vec2(0.0, 0.01));
            vec3 objectNormal = normalize(cross(cy.xyz - c0.xyz, cx.xyz - c0.xyz)) * uSide;
            if (objectNormal.z < 0.0) objectNormal = -objectNormal;
            objectNormal *= -uSide;                              // the right half is seen from behind, and is turned round again
            vCloth = vec3(q, c0.w);`)
          .replace('#include <begin_vertex>', 'vec3 transformed = c0.xyz;');
        sh.fragmentShader = VELVET_HEAD + sh.fragmentShader.replace('#include <color_fragment>', VELVET_COL).replace('#include <opaque_fragment>', VELVET_OUT);
      };
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true;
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
  const g = new THREE.Group(), swag = 1.72, n = Math.ceil(width / swag) | 1, U = 22, V = 16;
  const pos: number[] = [], cl: number[] = [], idx: number[] = [], fp: number[] = [], fc: number[] = [], fi: number[] = [];
  for (let k = 0; k < n; k++) {
    const x0 = (k - n / 2) * swag, b = pos.length / 3, fb = fp.length / 3;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const s = i / U, v = j / V, dip = Math.sin(Math.PI * s), h = 1.18 + 0.58 * dip;
      const ridge = Math.sin(v * Math.PI * 7.0) * dip;
      pos.push(x0 + s * swag, top - v * h, 0.10 * ridge + 0.34 * dip * Math.sin(v * Math.PI * 0.62) + 0.05 * Math.cos(s * TAU2 * 2) * (1 - dip));
      cl.push(k + s, v * 0.9, ridge * 0.8 + (1 - dip) * -0.6);
      if (i < U && j < V) { const a = b + j * (U + 1) + i; idx.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2); }
    }
    for (let i = 0; i <= U; i++) for (let j = 0; j < 2; j++) {
      const s = i / U, dip = Math.sin(Math.PI * s), y = top - (1.18 + 0.58 * dip) + 0.03 - j * 0.17, z = 0.34 * dip * Math.sin(Math.PI * 0.62) + 0.02;
      fp.push(x0 + s * swag, y, z + 0.01); fc.push((k + s) * 0.42, 0.95 + j * 0.05, 1);
      if (i < U && j === 0) { const a = fb + i * 2; fi.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
  }
  const make = (p: number[], c: number[], ix: number[], hem: number) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('cloth', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide }), u = { tNoise: shared.tNoise, uHem: { value: hem }, ...velvet };
    m.customProgramCacheKey = () => 'pelmet';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute vec3 cloth; varying vec3 vCloth;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vCloth = cloth;');
      sh.fragmentShader = VELVET_HEAD + sh.fragmentShader.replace('#include <color_fragment>', VELVET_COL).replace('#include <opaque_fragment>', VELVET_OUT);
    };
    const o = new THREE.Mesh(geo, m); o.receiveShadow = true; return o;
  };
  g.add(make(pos, cl, idx, 0), make(fp, fc, fi, 1));
  const gold = new THREE.MeshStandardMaterial({ color: '#e09a34', metalness: 1, roughness: 0.38, envMapIntensity: 0.8 });
  const ball = new THREE.SphereGeometry(0.085, 14, 10), skirt = new THREE.CylinderGeometry(0.045, 0.10, 0.30, 14, 1);
  const balls = new THREE.InstancedMesh(ball, gold, n + 1), skirts = new THREE.InstancedMesh(skirt, gold, n + 1), M = new THREE.Matrix4();
  for (let k = 0; k <= n; k++) { const x = (k - n / 2) * swag; balls.setMatrixAt(k, M.makeTranslation(x, top - 1.22, 0.10)); skirts.setMatrixAt(k, M.makeTranslation(x, top - 1.42, 0.10)); }
  g.add(balls, skirts);
  return g;
}
const TAU2 = Math.PI * 2;
