import * as THREE from 'three';
import { damp, Spring, TAU } from '../core/math';
import { body } from '../actors/models';
import { Cut, Flat, hard, heap, P2, rng, soft } from './boards';
import { eyeMaterial, lidMaterial, makeLook, shared, skinMaterial } from './skin';

/** The five sets. All of it is plywood and paint, hung and stood between the
 *  back wall (z -4.2) and the play (z 0). */
export type SetName = 'natt' | 'skog' | 'slott' | 'hav' | 'godteri';
export interface Mood { key: string; keyI: number; a: string; aI: number; b: string; bI: number; sky: string; ground: string; hemi: number; tint: string; shade: string; haze: string }

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const S2 = (x: number, y: number) => new THREE.Vector2(x, y);

// ---------------------------------------------------------------- shapes

/** A line of hills from side to side. */
function ridge(w: number, h: number, amp: number, seed: number, steps = 26): THREE.Shape {
  const r = rng(seed), a = r() * 9, b = r() * 9, pts: P2[] = [];
  for (let i = 0; i <= steps; i++) { const x = -w / 2 + (w * i) / steps; pts.push([x, h + amp * (0.6 * Math.sin(x * 0.85 + a) + 0.4 * Math.sin(x * 1.9 + b))]); }
  return hard([...new THREE.SplineCurve(pts.map(([x, y]) => S2(x, y))).getPoints(steps * 3).map((p): P2 => [p.x, p.y]), [w / 2, -0.3], [-w / 2, -0.3]]);
}
const disc = (r: number, x = 0, y = 0, n = 40): THREE.Shape => hard(Array.from({ length: n }, (_, i): P2 => [x + r * Math.cos((i / n) * TAU), y + r * Math.sin((i / n) * TAU)]));
const rect = (w: number, h: number, x = 0, y = 0): THREE.Shape => hard([[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]]);
const cloudOf = (w: number, seed: number): [number, number, number][] => { const r = rng(seed); return Array.from({ length: 6 }, (_, i) => [((i / 5) - 0.5) * w * 0.74, (r() - 0.35) * w * 0.12, w * (0.13 + 0.10 * Math.sin((i / 5) * Math.PI) + 0.04 * r())] as [number, number, number]); };

function cloud(w: number, seed: number, dark: string, mid: string, light: string): Cut[] {
  const c = cloudOf(w, seed);
  return [
    { shape: heap(c.map(([x, y, r]) => [x, y, r * 1.12])), top: mid, low: dark },
    { shape: heap(c.map(([x, y, r]) => [x * 0.9, y + w * 0.022, r * 0.9])), top: light, low: mid, z: 0.10 },
  ];
}
function pine(h: number, dark: string, light: string, trunk = '#3b2436', x = 0, z = 0): Cut[] {
  const w = h * 0.5, out: Cut[] = [{ shape: rect(h * 0.1, h * 0.3, x, 0), top: trunk, z }];
  for (let i = 0; i < 3; i++) { const y = h * (0.18 + i * 0.25), q = w * (1 - i * 0.24), t = h * 0.42; out.push({ shape: soft([[x - q, y], [x - q * 0.45, y - h * 0.035], [x, y + h * 0.01], [x + q * 0.45, y - h * 0.035], [x + q, y], [x + q * 0.4, y + t * 0.52], [x, y + t], [x - q * 0.4, y + t * 0.52]], 4), top: light, low: dark, z: z + 0.07 + i * 0.07 }); }
  return out;
}
/** Circles round a common middle, so their outline is whole. */
const ring = (x: number, y: number, off: number, r: number, seed: number): [number, number, number][] => { const q = rng(seed); return Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + q(); return [x + Math.cos(a) * off, y + Math.sin(a) * off * 0.8, r * (0.86 + 0.28 * q())]; }); };
function tree(h: number, r: number, dark: string, light: string, trunk: string, seed: number, x = 0, z = 0): Cut[] {
  const hi = '#' + new THREE.Color(light).lerp(new THREE.Color('#fff0b0'), 0.35).getHexString(), q = rng(seed), blobs: [number, number, number][] = Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * TAU; return i === 7 ? [x, h, r * 0.8] : [x + Math.cos(a) * r * 0.58, h + Math.sin(a) * r * 0.5, r * (0.42 + 0.16 * q())]; });
  return [
    { shape: soft([[x - r * 0.16, 0], [x - r * 0.09, h * 0.5], [x - r * 0.42, h * 0.85], [x - r * 0.30, h * 0.9], [x, h * 0.66], [x + r * 0.32, h * 0.95], [x + r * 0.42, h * 0.88], [x + r * 0.09, h * 0.45], [x + r * 0.18, 0]], 4), top: trunk, z },
    { shape: heap(blobs), top: light, low: dark, z: z + 0.08 },
    { shape: heap(ring(x + r * 0.08, h + r * 0.20, r * 0.24, r * 0.40, seed)), top: hi, low: light, z: z + 0.17 },
    { shape: heap(ring(x + r * 0.16, h + r * 0.36, r * 0.12, r * 0.20, seed + 3)), top: hi, low: hi, z: z + 0.25 },
  ];
}
function house(w: number, h: number, wall: string, roof: string, x = 0, y = 0, z = 0): Cut[] {
  const win = (a: number, b: number): Cut => ({ shape: soft([[a - w * .11, b], [a + w * .11, b], [a + w * .11, b + h * .2], [a, b + h * .27], [a - w * .11, b + h * .2]], 3), top: '#ffd56a', low: '#ff9f2e', z: z + 0.10, d: 0.02, round: 0.012, glow: 1.7 });
  return [
    { shape: rect(w * 0.14, h * 0.4, x + w * 0.25, y + h * 0.95), top: wall, z: z - 0.02 },
    { shape: rect(w, h, x, y), top: wall, z },
    { shape: soft([[x - w * .66, y + h * .92], [x, y + h * 1.52], [x + w * .66, y + h * .92], [x, y + h * 1.0]], 3), top: roof, z: z + 0.06 },
    win(x - w * 0.24, y + h * 0.42), win(x + w * 0.24, y + h * 0.42),
    { shape: soft([[x - w * .10, y], [x + w * .10, y], [x + w * .10, y + h * .26], [x, y + h * .33], [x - w * .10, y + h * .26]], 3), top: roof, z: z + 0.08, d: 0.03 },
  ];
}
function tower(w: number, h: number, wall: string, low: string, roof: string, x = 0, z = 0, windows = 2): Cut[] {
  const out: Cut[] = [
    { shape: rect(w, h, x, 0), top: wall, low, z },
    { shape: hard(Array.from({ length: 5 }, (_, i): P2[] => { const s = w * 1.22, q = s / 5, a = x - s / 2 + i * q; return i % 2 ? [[a, h + w * .16], [a + q, h + w * .16]] : [[a, h + w * .34], [a + q, h + w * .34]]; }).flat().concat([[x + w * .61, h - w * .06], [x - w * .61, h - w * .06]])), top: wall, low: wall, z: z + 0.05 },
    { shape: soft([[x - w * .66, h + w * .30], [x - w * .20, h + w * .95], [x, h + w * 1.75], [x + w * .20, h + w * .95], [x + w * .66, h + w * .30], [x, h + w * .22]], 4), top: roof, low: low, z: z + 0.10 },
    { shape: hard([[x, h + w * 1.7], [x + w * .5, h + w * 1.9], [x, h + w * 2.1]]), top: '#ffb52e', z: z + 0.10, d: 0.02, round: 0.01 },
  ];
  for (let i = 0; i < windows; i++) { const y = h * (0.82 - i * 0.27); out.push({ shape: soft([[x - w * .13, y - w * .22], [x + w * .13, y - w * .22], [x + w * .13, y + w * .10], [x, y + w * .26], [x - w * .13, y + w * .10]], 3), top: '#ffe08a', low: '#ff8a2a', z: z + 0.09, d: 0.02, round: 0.012, glow: 1.8 }); }
  return out;
}
function mushroom(h: number, x = 0, z = 0, cap = '#e8323a', low = '#a3122b'): Cut[] {
  const r = h * 0.62;
  const out: Cut[] = [
    { shape: soft([[x - h * .13, 0], [x + h * .13, 0], [x + h * .09, h * .6], [x - h * .09, h * .6]], 4), top: '#fff3dc', low: '#d9b48c', z },
    { shape: soft([[x - r, h * .56], [x - r * .72, h * .92], [x, h * 1.12], [x + r * .72, h * .92], [x + r, h * .56], [x, h * .48]], 5), top: cap, low, z: z + 0.08 },
  ];
  for (const [a, b, c] of [[-.5, .74, .09], [.02, .88, .12], [.5, .70, .08], [-.12, .62, .06], [.28, .98, .06]] as const) out.push({ shape: disc(h * c, x + a * r, h * b, 16), top: '#fff6e6', z: z + 0.16, d: 0.02, round: 0.012 });
  return out;
}
function wave(w: number, h: number, crest: number, top: string, low: string, foam: string, z = 0): Cut[] {
  const n = Math.round(w / crest), a: P2[] = [], f: P2[] = [];
  for (let i = 0; i < n; i++) for (const [u, v] of [[0, 0], [0.28, 0.10], [0.52, 0.42], [0.60, 0.92], [0.48, 1.16], [0.72, 1.02], [0.80, 0.55], [0.90, 0.16]] as const) { const x = -w / 2 + (i + u) * crest, y = h + v * crest * 0.36; a.push([x, y]); f.push([x, y]); }
  const line = new THREE.SplineCurve(a.map(([x, y]) => S2(x, y))).getPoints(a.length * 4), lo = line.map((p) => S2(p.x + 0.02, p.y - 0.10 - 0.05 * Math.sin(p.x * 5)));
  return [
    { shape: new THREE.Shape([...line, S2(w / 2, -0.4), S2(-w / 2, -0.4)]), top, low, z },
    { shape: new THREE.Shape([...line, ...lo.reverse()]), top: foam, z: z + 0.08, d: 0.02, round: 0.012 },
  ];
}
function ship(): Cut[] {
  return [
    { shape: rect(0.08, 1.9, 0, 0.5), top: '#7a4526' },
    { shape: soft([[0.10, 0.75], [0.95, 0.85], [0.75, 1.5], [0.10, 2.25]], 5), top: '#fff4e0', low: '#ffd3a8', z: 0.03 },
    { shape: soft([[-0.10, 0.85], [-0.72, 0.9], [-0.5, 1.5], [-0.10, 2.0]], 5), top: '#ff5a5a', low: '#c22f4a', z: 0.03 },
    { shape: hard([[0, 2.32], [0.42, 2.45], [0, 2.6]]), top: '#ffc531', z: 0.03, d: 0.02, round: 0.01 },
    { shape: soft([[-1.05, 0.62], [-0.72, 0.02], [0.72, 0.02], [1.15, 0.72], [0.5, 0.55], [-0.5, 0.52]], 5), top: '#b8602c', low: '#7c3218', z: 0.08 },
    { shape: soft([[-0.98, 0.50], [-0.93, 0.38], [0.98, 0.42], [1.05, 0.56], [0.4, 0.46], [-0.5, 0.42]], 4), top: '#ffd05a', z: 0.16, d: 0.02, round: 0.01 },
    ...[-0.45, 0, 0.45].map((x): Cut => ({ shape: disc(0.075, x, 0.24, 18), top: '#ffe08a', z: 0.16, d: 0.02, round: 0.01, glow: 1.4 })),
  ];
}
function lolly(h: number, r: number, a: string, b: string, x = 0, z = 0): Cut[] {
  const out: Cut[] = [{ shape: rect(0.10, h, x, 0), top: '#fff6ee', low: '#ffd3e2', z }, { shape: disc(r, x, h + r * 0.8, 44), top: a, z: z + 0.06, d: 0.10, round: 0.05 }];
  for (let k = 0; k < 6; k++) { const c: P2[] = [], d: P2[] = []; for (let i = 0; i <= 10; i++) { const t = i / 10, q = (k / 6) * TAU + t * 2.6, w = 0.26 * t; c.push([x + Math.cos(q) * r * t * 0.93, h + r * 0.8 + Math.sin(q) * r * t * 0.93]); d.push([x + Math.cos(q + w) * r * t * 0.93, h + r * 0.8 + Math.sin(q + w) * r * t * 0.93]); } out.push({ shape: hard([...c, ...d.reverse()]), top: b, z: z + 0.24, d: 0.015, round: 0 }); }
  return out;
}
function cone(h: number, w: number, scoop: string, light: string, x = 0, z = 0): Cut[] {
  const c = cloudOf(w * 1.5, Math.round(h * 100));
  return [
    { shape: heap(c.map(([a, b, r]) => [x + a * 0.55, h * 0.82 + b, r * 1.25])), top: light, low: scoop, z: z + 0.08 },
    { shape: soft([[x - w * .62, 0], [x - w * .5, h * .45], [x - w * .34, h * .84], [x - w * .12, h * .68], [x + w * .06, h * .84], [x + w * .25, h * .66], [x + w * .36, h * .82], [x + w * .5, h * .45], [x + w * .62, 0]], 4), top: scoop, low: light, z },
    { shape: disc(w * 0.13, x + w * 0.05, h * 1.06, 24), top: '#ff3b5c', low: '#c0143a', z: z + 0.14 },
  ];
}
const cane = (h: number, x: number, z: number, flip = 1): Cut[] => {
  const mid: P2[] = []; for (let i = 0; i <= 14; i++) mid.push([x, (h * i) / 14]); for (let i = 1; i <= 12; i++) { const a = Math.PI * (1 - i / 12 * 1.08); mid.push([x + flip * (0.34 + 0.34 * Math.cos(a)), h + 0.34 * Math.sin(a)]); }
  const side = (w: number) => mid.map((p, i): P2 => { const a = mid[Math.max(0, i - 1)]!, b = mid[Math.min(mid.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - ((b[1] - a[1]) / l) * w, p[1] + ((b[0] - a[0]) / l) * w]; });
  const L = side(0.13), R = side(-0.13), out: Cut[] = [{ shape: hard([...L, ...R.slice().reverse()]), top: '#fff7f2', low: '#ffe2ea', z, d: 0.12, round: 0.05 }];
  for (let i = 1; i < mid.length - 2; i += 3) out.push({ shape: hard([L[i]!, L[i + 1]!, R[i + 2]!, R[i + 1]!]), top: '#ff3558', z: z + 0.21, d: 0.012, round: 0 });
  return out;
};

// ---------------------------------------------------------------- the lamp with a face (moon, sun, doughnut)

const eyeGeo = new THREE.SphereGeometry(1, 24, 18), lidGeo = new THREE.SphereGeometry(1.07, 24, 18);

export class Lamp {
  readonly group = new THREE.Group();
  readonly look; private eyes: { u: Parameters<typeof eyeMaterial>[0]; l: Parameters<typeof lidMaterial>[1]; s: number }[] = [];
  private bob = new Spring(0, 40, 2.2); private spin = new Spring(0, 36, 2.0); private ouch = 0; private t = 0; private halo: THREE.Mesh; private lid = 0.4;
  readonly watch = V(0, 0, 5);
  constructor(readonly at: THREE.Vector3, readonly r: number, a: string, b: string, halo: string, iris: string, private sleepy: number, rays?: [string, string]) {
    const m = body('maane'), eyes = m.model.ex.eyes!;
    this.look = makeLook(a, b, b, 0);
    const mat = skinMaterial(this.look); mat.emissive = new THREE.Color(a); mat.emissiveIntensity = 0.30; m.mesh.material = mat; m.mesh.frustumCulled = false; m.mesh.castShadow = true;
    this.group.add(m.root);
    for (const [x, y, z, rad] of eyes) {
      const s = Math.sign(x), u = { uGaze: { value: V(0, 0, 1) }, uPupil: { value: 0.5 }, uIris: { value: new THREE.Color(iris) }, uDizzy: { value: 0 } }, l = { uLid: { value: V(0.6, -1.0, 0) } };
      for (const q of [new THREE.Mesh(eyeGeo, eyeMaterial(u)), new THREE.Mesh(lidGeo, lidMaterial(this.look, l))]) { q.position.set(x, y, z); q.scale.setScalar(rad); this.group.add(q); }
      this.eyes.push({ u, l, s });
    }
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4), glowDisc(halo, 0.42)); this.halo.position.z = -0.75; this.group.add(this.halo);
    if (rays) {
      const cuts: Cut[] = []; for (let i = 0; i < 14; i++) { const a0 = (i / 14) * TAU, long = i % 2 ? 1.95 : 1.62, w = 0.17; cuts.push({ shape: hard([[Math.cos(a0 - w) * 1.12, Math.sin(a0 - w) * 1.12], [Math.cos(a0) * long, Math.sin(a0) * long], [Math.cos(a0 + w) * 1.12, Math.sin(a0 + w) * 1.12]]), top: i % 2 ? rays[0] : rays[1], z: i % 2 ? -0.5 : -0.38, d: 0.06, glow: 1.0 }); }
      const f = new Flat(cuts, V(0, 0, 0), S2(1, 1), false, false); f.group.name = 'rays'; this.group.add(f.group);
    }
    this.group.position.copy(at); this.group.scale.setScalar(r);
  }
  hit(x: number, y: number, col: string): void {
    this.ouch = 1.8; this.bob.kick(-3.2); this.spin.kick((x - this.at.x) > 0 ? -3 : 3);
    const p = V((x - this.at.x) / this.r, (y - this.at.y) / this.r, 0.8), L = this.look; const k = L.uSplat.value.findIndex((s) => s.w <= 0), i = k < 0 ? 0 : k;
    L.uSplat.value[i]!.set(p.x, p.y, 0.8, 0.42); L.uSplatCol.value[i]!.set(col);
  }
  update(dt: number): void {
    this.t += dt; this.ouch = Math.max(0, this.ouch - dt);
    const hurt = this.ouch > 1.15, dizzy = this.ouch > 0 && !hurt, blink = (this.t * 0.31) % 1 < 0.035 ? 0 : 1;
    this.lid = damp(this.lid, hurt ? 0 : dizzy ? 0.9 : this.sleepy, 12, dt);
    const g = V(0, 0, 0).copy(this.watch).sub(this.group.position); g.z += 5; g.normalize();
    for (const e of this.eyes) {
      e.u.uGaze.value.lerp(g, 1 - Math.exp(-7 * dt)); e.u.uDizzy.value = damp(e.u.uDizzy.value, dizzy ? 1 : 0, 9, dt);
      e.l.uLid.value.set(-0.35 + 1.35 * this.lid * blink, hurt ? -0.25 : -0.95, e.s * (hurt ? -0.35 : 0.12));
    }
    for (const s of this.look.uSplat.value) if (s.w > 0) s.w = Math.max(0, s.w - dt * 0.05);
    this.group.position.y = this.at.y + this.bob.step(dt, 0) * 0.12 + Math.sin(this.t * 0.6) * 0.05;
    this.group.rotation.z = this.spin.step(dt, 0) * 0.16 + Math.sin(this.t * 0.4) * 0.05;
    const r = this.group.getObjectByName('rays'); if (r) r.rotation.z += dt * 0.12;
  }
}

export function glowDisc(col: string, gain: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(col) }, uGain: { value: gain } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform vec3 uCol; uniform float uGain; void main() { float r = length(vUv); float g = pow(max(1.0 - r, 0.0), 2.6); gl_FragColor = vec4(uCol * g * uGain, 1.0); }',
  });
}

// ---------------------------------------------------------------- the painted cloth at the back

function cloth(cols: [string, string, string, string], stars: number, beams = 0): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  const u = { uS: { value: cols.map((c) => new THREE.Color(c)) }, uStars: { value: stars }, uBeams: { value: beams }, uTime: shared.uTime, tNoise: shared.tNoise };
  m.customProgramCacheKey = () => 'sky';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec2 vSky;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vSky = vec2(position.x, uv.y);');
    sh.fragmentShader = 'varying vec2 vSky; uniform vec3 uS[4]; uniform float uStars, uBeams, uTime; uniform sampler2D tNoise; vec3 gSky;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `
        vec4 n = texture2D(tNoise, vec2(vSky.x * 0.05, vSky.y * 0.45)), n2 = texture2D(tNoise, vec2(vSky.x * 0.17, vSky.y * 1.7));
        float h = clamp(vSky.y + (n.y - 0.5) * 0.12, 0.0, 1.0);
        vec3 c = h < 0.33 ? mix(uS[3], uS[2], h / 0.33) : h < 0.66 ? mix(uS[2], uS[1], (h - 0.33) / 0.33) : mix(uS[1], uS[0], (h - 0.66) / 0.34);
        c *= 0.90 + 0.20 * n2.z;
        if (uBeams > 0.0) { vec2 q = vec2(vSky.x, vSky.y * 11.0 - 3.0); float a = atan(q.y, q.x); c *= 1.0 + uBeams * smoothstep(-0.1, 0.1, sin(a * 18.0 + uTime * 0.12)); }
        // The cloth hangs in soft folds.
        c *= 0.95 + 0.05 * sin(vSky.x * 2.1 + sin(vSky.x * 0.7) * 2.0);
        gSky = c;
        if (uStars > 0.0) {
          vec2 g = vec2(vSky.x, vSky.y * 11.0) * 1.5, id = floor(g), f = fract(g) - 0.5;
          float r = fract(sin(dot(id, vec2(41.3, 289.1))) * 43758.5);
          vec2 o = (vec2(fract(r * 71.7), fract(r * 311.1)) - 0.5) * 0.6;
          float d = length(f - o), tw = 0.55 + 0.45 * sin(uTime * (1.0 + 3.0 * fract(r * 17.0)) + r * 40.0);
          float s = (smoothstep(0.075, 0.0, d) + 0.25 * smoothstep(0.24, 0.0, d)) * step(0.52, r) * tw;
          gSky += vec3(1.0, 0.92, 0.75) * s * 2.6 * uStars * smoothstep(0.25, 0.6, vSky.y);
        }
        diffuseColor.rgb = c * 0.62;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = gSky * 0.46;');
  };
  const o = new THREE.Mesh(new THREE.PlaneGeometry(26, 13, 1, 1), m); o.position.set(0, 5.9, -4.25); o.receiveShadow = true; return o;
}

// ---------------------------------------------------------------- small things in the air

class Drift {
  readonly mesh: THREE.InstancedMesh; private p: number[][]; private M = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = V(1, 1, 1); private v = V(0, 0, 0);
  constructor(geo: THREE.BufferGeometry, cols: string[], n: number, private fall: number, private size: number, private spin = 1, glow = 0) {
    const r = rng(5), m = glow ? new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 });
    this.mesh = new THREE.InstancedMesh(geo, m, n); this.mesh.frustumCulled = false;
    this.p = Array.from({ length: n }, (_, i) => { this.mesh.setColorAt(i, new THREE.Color(cols[Math.floor(r() * cols.length)]!).multiplyScalar(glow || 1)); return [(r() - 0.5) * 11, r() * 10.5, -3.4 + r() * 2.6, r() * 9, 0.6 + r() * 0.8, 0.7 + r() * 0.6]; });
  }
  update(t: number, dt: number): void {
    this.p.forEach((a, i) => {
      a[1]! -= this.fall * a[4]! * dt; if (a[1]! < 0) a[1] = 10.6; if (a[1]! > 10.7) a[1] = 0;
      const sw = t * a[4]! + a[3]!; this.v.set(a[0]! + Math.sin(sw * 1.1) * 0.4, a[1]!, a[2]!); this.e.set(sw * 1.3 * this.spin, sw * this.spin, Math.sin(sw) * this.spin); this.s.setScalar(this.size * a[5]!);
      this.mesh.setMatrixAt(i, this.M.compose(this.v, this.q.setFromEuler(this.e), this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the sets

export class StageSet {
  readonly group = new THREE.Group();
  readonly flats: Flat[] = [];
  lamp: Lamp | null = null;
  private drift: Drift | null = null;
  private moves: ((t: number, dt: number) => void)[] = [];
  private t = 0;
  mood!: Mood;

  constructor(readonly name: SetName, bits = 1) {
    ({ natt: () => this.natt(), skog: () => this.skog(bits), slott: () => this.slott(bits), hav: () => this.hav(), godteri: () => this.godteri(bits) })[name]();
  }

  private put(c: Cut[], x: number, y: number, z: number, w: number, h: number, hang = false, cast = true): Flat {
    const f = new Flat(c, V(x, y, z), S2(w, h), hang, cast); this.flats.push(f); this.group.add(f.group);
    if (hang) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5), new THREE.MeshStandardMaterial({ color: '#d8c9b0', roughness: 0.9 })); for (const k of [-0.28, 0.28]) { const q = s.clone(); q.scale.y = 11 - y; q.position.set(k * w, (11 - y) / 2, 0); f.group.add(q); } }
    return f;
  }
  private sway(f: Flat, dx: number, speed: number, dy = 0, phase = 0): void { const x = f.at.x, y = f.at.y; this.moves.push((t) => { f.group.position.x = x + Math.sin(t * speed + phase) * dx; f.group.position.y = y + Math.cos(t * speed * 1.3 + phase) * dy; }); }

  hit(p: THREE.Vector3, power: number, col: string): 'lamp' | 'flat' | null {
    const L = this.lamp;
    if (L && Math.hypot(p.x - L.group.position.x, p.y - L.group.position.y) < L.r * 1.25) { L.hit(p.x, p.y, col); return 'lamp'; }
    let best: Flat | null = null, bz = -9;
    for (const f of this.flats) { const dx = Math.abs(p.x - f.group.position.x), y0 = f.hang ? f.group.position.y - f.size.y / 2 : f.group.position.y; if (dx < f.size.x / 2 && p.y > y0 - 0.2 && p.y < y0 + f.size.y && f.at.z > bz) { best = f; bz = f.at.z; } }
    best?.hit(p.x, power); return best ? 'flat' : null;
  }
  update(dt: number): void {
    this.t += dt; for (const f of this.flats) f.update(dt); for (const m of this.moves) m(this.t, dt); this.lamp?.update(dt); this.drift?.update(this.t, dt);
  }
  dispose(): void { this.group.removeFromParent(); this.flats.forEach((f) => f.dispose()); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh && m.geometry !== eyeGeo && m.geometry !== lidGeo) m.geometry.dispose(); }); }

  private natt(): void {
    this.mood = { key: '#ffe2b8', keyI: 1, a: '#5fb4ff', aI: 1.15, b: '#c58bff', bI: 1, sky: '#7f9dff', ground: '#3a2a66', hemi: 1, tint: '#ffffff', shade: '#2a1f6e', haze: '#6f8cff' };
    this.group.add(cloth(['#0a0d33', '#1a2470', '#3d52b8', '#7f98ee'], 1));
    this.lamp = new Lamp(V(-1.55, 7.15, -3.45), 0.86, '#ffe28f', '#ff9f5c', '#ffd98a', '#3f8fd8', 0.5); this.group.add(this.lamp.group);
    this.put([{ shape: ridge(24, 2.75, 0.42, 3), top: '#3a53b5', low: '#2a3a8a' }], 0, 0, -3.95, 24, 3.4, false, false);
    this.put([{ shape: ridge(24, 1.95, 0.36, 8), top: '#2b73a8', low: '#1d4a86' }, ...house(0.62, 0.6, '#f2c9a0', '#c2405a', 1.55, 2.12, 0.02), ...house(0.5, 0.5, '#c9d8ff', '#6a48b8', 2.35, 1.86, 0.06), ...house(0.55, 0.62, '#ffd9b0', '#e8823a', -2.55, 2.10, 0.02), ...house(0.55, 0.5, '#f2c9e0', '#b8406a', 5.4, 2.0, 0.02), ...house(0.55, 0.5, '#c9e8ff', '#4868b8', -5.6, 1.9, 0.02)], 0, 0, -3.5, 24, 3);
    for (const [x, h, z] of [[-3.0, 2.7, -2.75], [2.75, 3.1, -2.8], [-2.1, 1.8, -2.45], [3.7, 2.2, -2.5], [-4.6, 3.0, -2.7], [5.2, 2.8, -2.7], [6.8, 3.2, -2.8], [-6.6, 2.6, -2.7]] as const) this.put(pine(h, '#145a6a', '#2fa58c'), x, 0.35, z, h * 0.9, h);
    this.put([{ shape: ridge(24, 0.72, 0.16, 12), top: '#22938a', low: '#125a62' }], 0, 0, -2.3, 24, 1);
    const c: [number, number, number, number, number][] = [[1.75, 7.9, -3.2, 2.7, 1], [-0.1, 5.6, -2.95, 1.9, 2], [2.7, 5.2, -2.6, 2.0, 3], [-3.2, 4.9, -2.5, 2.2, 4], [5.6, 7.2, -3, 2.8, 5], [-5.8, 6.8, -3, 2.8, 6]];
    c.forEach(([x, y, z, w, s], i) => this.sway(this.put(cloud(w, s, '#4d62c0', '#8198ee', '#c3d0ff'), x, y, z, w, w * 0.45, true), 0.45 + 0.12 * i, 0.16 + 0.03 * i, 0.05, i));
    for (const s of [1, -1]) this.put([{ shape: heap([[-0.5, 0.2, 0.42], [0, 0.42, 0.52], [0.52, 0.22, 0.44]], 60, 0), top: '#2fae8f', low: '#0f5a5c' }, { shape: heap([[-0.3, 0.15, 0.28], [0.12, 0.28, 0.34], [0.42, 0.12, 0.26]], 50, 0), top: '#57d0a0', low: '#1f8a7a', z: 0.09 }], 3.05 * s, 0, -1.5, 1.7, 1);
    this.drift = new Drift(new THREE.SphereGeometry(0.035, 6, 5), ['#fff2a0', '#d8ff9a'], 26, -0.12, 1, 0, 2.2); this.group.add(this.drift.mesh);
  }

  private skog(bits: number): void {
    this.mood = { key: '#ffdca0', keyI: 1.05, a: '#ff9a4a', aI: 1.1, b: '#8a6bff', bI: 0.95, sky: '#ffc08a', ground: '#4a2338', hemi: 1, tint: '#fff6ea', shade: '#3a1a4a', haze: '#ffb070' };
    this.group.add(cloth(['#3a2468', '#8a3c7c', '#e0704e', '#ffc064'], 0.25, 0.05));
    this.lamp = new Lamp(V(1.45, 5.7, -3.5), 0.80, '#ffb02e', '#ff6a3a', '#ff9a3a', '#5a3fc0', 0.62, ['#ffcf4a', '#ff8a2e']); this.group.add(this.lamp.group);
    this.put([{ shape: ridge(24, 2.6, 0.5, 21), top: '#b5486a', low: '#7a2c62' }], 0, 0, -3.95, 24, 3.4, false, false);
    this.put([{ shape: ridge(24, 1.7, 0.32, 17), top: '#94385c', low: '#5a2250' }], 0, 0, -3.4, 24, 3);
    const T: [number, number, number, number, string, string][] = [[-2.75, 3.7, 1.35, -3.0, '#c23a2a', '#ff8a3a'], [3.1, 4.3, 1.5, -2.9, '#b0302f', '#f0592f'], [-3.9, 4.8, 1.4, -2.5, '#d07a1a', '#ffc53a'], [-1.2, 2.5, 0.8, -3.1, '#cf7a1f', '#ffb83a'], [4.7, 3.4, 1.2, -2.5, '#cf7a1f', '#ffc53a'], [-6.4, 3.9, 1.5, -2.8, '#b0302f', '#f0592f'], [6.9, 4.4, 1.5, -2.8, '#c23a2a', '#ff8a3a']];
    T.forEach(([x, h, r, z, a, b], i) => { const f = this.put(tree(h, r, a, b, '#54263a', 30 + i), x, 0, z, r * 2.2, h + r); this.moves.push((t) => { f.group.rotation.z = Math.sin(t * 0.8 + i) * 0.012; }); });
    this.put([{ shape: ridge(24, 0.62, 0.18, 25), top: '#d98a34', low: '#7a3a34' }], 0, 0, -2.35, 24, 1);
    this.put([...mushroom(1.15, 0, 0), ...mushroom(0.66, 0.72, 0.12, '#ffa52e', '#c9621a')], -2.55, 0, -1.9, 1.6, 1.4);
    this.put([...mushroom(0.85, 0, 0, '#ff7a3a', '#b8402a'), ...mushroom(1.35, 0.75, -0.1)], 2.35, 0, -1.8, 1.8, 1.6);
    const g = new THREE.CircleGeometry(0.11, 5); g.scale(0.62, 1, 1);
    this.drift = new Drift(g, ['#ffb52e', '#ff7a2e', '#e0452f', '#ffd75a'], Math.round(46 * bits), 0.62, 1); this.group.add(this.drift.mesh);
  }

  private slott(bits: number): void {
    this.mood = { key: '#ffd9b0', keyI: 1, a: '#ff5fa8', aI: 1.2, b: '#5f7bff', bI: 1.1, sky: '#c08aff', ground: '#3a1440', hemi: 0.9, tint: '#fff4fb', shade: '#3a0f5a', haze: '#d070e0' };
    this.group.add(cloth(['#1c0b3c', '#4a1666', '#a0327e', '#ff7f6a'], 0.7));
    this.lamp = new Lamp(V(1.28, 7.25, -3.6), 0.70, '#ffd2b0', '#ff7a8a', '#ff8fb0', '#7a3fc0', 0.75); this.group.add(this.lamp.group);
    this.put([{ shape: ridge(24, 2.2, 0.4, 33), top: '#5a2a86', low: '#3a1a62' }], 0, 0, -3.95, 24, 3, false, false);
    this.put([...tower(0.95, 4.4, '#8a5ac0', '#54307e', '#d8386a', -2.2, 0), ...tower(1.25, 5.4, '#9a68d0', '#5a3488', '#e8456a', 0, -0.12, 3), ...tower(0.95, 4.0, '#8a5ac0', '#54307e', '#d8386a', 2.25, 0), { shape: hard([[-2.4, 0], [2.4, 0], [2.4, 2.6], [2.0, 2.6], [2.0, 2.85], [1.6, 2.85], [1.6, 2.6], [1.1, 2.6], [1.1, 2.85], [0.65, 2.85], [0.65, 2.6], [-0.65, 2.6], [-0.65, 2.85], [-1.1, 2.85], [-1.1, 2.6], [-1.6, 2.6], [-1.6, 2.85], [-2.0, 2.85], [-2.0, 2.6], [-2.4, 2.6]]), top: '#a878dc', low: '#5f388e', z: 0.16 }, { shape: soft([[-0.62, 0], [0.62, 0], [0.62, 1.15], [0.35, 1.62], [0, 1.78], [-0.35, 1.62], [-0.62, 1.15]], 4), top: '#4a2454', low: '#2a1238', z: 0.30, d: 0.03 }, ...[-0.4, -0.13, 0.13, 0.4].map((x): Cut => ({ shape: rect(0.07, 1.5, x, 0), top: '#ffb93a', z: 0.36, d: 0.02, round: 0.01 }))], 0, 0, -3.3, 5.8, 7.5);
    for (const s of [1, -1]) {
      this.put(tower(1.15, 5.9, '#7446ac', '#432468', '#b82a64', 0, 0, 3), 3.7 * s, 0, -2.75, 1.5, 8);
      this.put(tower(1.3, 4.6, '#6a3fa0', '#3f2262', '#c2305a', 0, 0, 2), 6.2 * s, 0, -2.9, 1.6, 7);
      this.sway(this.put([{ shape: hard([[-0.42, 0], [0.42, 0], [0.42, -2.3], [0, -1.92], [-0.42, -2.3]]), top: '#e8334f', low: '#a01440', d: 0.03, round: 0.012 }, { shape: soft([[-0.2, -0.75], [0, -0.5], [0.2, -0.75], [0.14, -1.1], [-0.14, -1.1]], 4), top: '#ffc53a', z: 0.05, d: 0.02, round: 0.01 }], 2.45 * s, 8.6, -1.9, 0.9, 4.6, true), 0.03, 0.8, 0, s);
    }
    this.put([{ shape: ridge(24, 0.5, 0.1, 41), top: '#7a3f9a', low: '#3f1f62' }], 0, 0, -2.3, 24, 1);
    this.drift = new Drift(new THREE.SphereGeometry(0.03, 6, 5), ['#ffd27a', '#ff9ac0'], Math.round(34 * bits), -0.35, 1, 0, 2.0); this.group.add(this.drift.mesh);
  }

  private hav(): void {
    this.mood = { key: '#fff0cc', keyI: 1.05, a: '#4fe0ff', aI: 1.1, b: '#ffb27a', bI: 0.9, sky: '#9fe8ff', ground: '#154a72', hemi: 1.05, tint: '#f6ffff', shade: '#0f3a6a', haze: '#8fe0ff' };
    this.group.add(cloth(['#1a5fa8', '#2f93cc', '#7fd0e0', '#ffe3b0'], 0, 0.07));
    this.lamp = new Lamp(V(-1.6, 6.9, -3.5), 0.74, '#ffd23a', '#ff8a3a', '#ffe08a', '#2f8fd8', 0.85, ['#ffe27a', '#ffb02e']); this.group.add(this.lamp.group);
    const isl = this.put([{ shape: soft([[-1.5, 0], [-0.9, 0.55], [0.2, 0.75], [1.1, 0.45], [1.6, 0]], 5), top: '#ffdf9a', low: '#d9a05a' }, { shape: soft([[-0.10, 0.6], [0.02, 1.4], [0.22, 2.1], [0.34, 2.08], [0.20, 1.4], [0.12, 0.6]], 4), top: '#a8683a', z: 0.04 }, ...Array.from({ length: 6 }, (_, i): Cut => { const a = (i / 5) * Math.PI * 1.2 - 0.32, x = Math.cos(a), y = Math.sin(a); return { shape: soft([[0.28, 2.05], [0.28 + x * 0.45, 2.22 + y * 0.42], [0.28 + x * 0.98, 1.95 + y * 0.42], [0.28 + x * 0.5, 2.05 + y * 0.30]], 4), top: '#5fd06a', low: '#1f8a5a', z: 0.10 + 0.05 * (i % 2) }; })], 2.0, 1.55, -3.75, 3.2, 3);
    isl.group.scale.setScalar(0.95);
    const W: [number, number, number, string, string, number][] = [[1.55, 1.25, -3.45, '#2aa6cc', '#1b7fb4', 0.5], [1.20, 1.45, -2.95, '#1b93c4', '#136ba6', 0.7], [0.82, 1.7, -2.45, '#1580b8', '#0f5a96', 0.9], [0.42, 1.95, -1.95, '#0f6fae', '#0b4c88', 1.1]];
    W.forEach(([h, c, z, a, b, k], i) => this.sway(this.put(wave(27, h, c, a, b, '#e8fbff'), 0, 0, z, 27, h + 0.7), 0.42 * k, 0.55 + 0.05 * i, 0.09, i * 1.7));
    const s = this.put(ship(), -0.7, 1.45, -2.7, 2.2, 2.7); this.moves.push((t) => { s.group.position.x = -0.7 + Math.sin(t * 0.16) * 1.5; s.group.position.y = 1.32 + Math.sin(t * 1.1) * 0.10; s.group.rotation.z = Math.sin(t * 1.1 + 0.9) * 0.07; });
    ([[1.5, 7.9, -3.1, 2.6, 21], [-0.2, 5.3, -3.2, 1.7, 22], [3.1, 6.0, -2.8, 2.1, 23], [-3.3, 4.7, -2.7, 1.9, 24], [5.9, 7.5, -3, 2.8, 25], [-6.0, 7.0, -3, 2.8, 26]] as const).forEach(([x, y, z, w, q], i) => this.sway(this.put(cloud(w, q, '#8fcbe6', '#d3f1fb', '#ffffff'), x, y, z, w, w * 0.45, true), 0.5, 0.13 + 0.02 * i, 0.04, i));
    // A fish that cannot sit still.
    const fish = this.put([{ shape: soft([[-0.42, 0], [-0.1, 0.24], [0.32, 0.12], [0.44, 0], [0.32, -0.12], [-0.1, -0.24]], 5), top: '#ff8a3a', low: '#ffd05a' }, { shape: soft([[-0.34, 0], [-0.68, 0.24], [-0.6, 0], [-0.68, -0.24]], 4), top: '#e8552f', z: 0.02 }, { shape: disc(0.055, 0.24, 0.06, 14), top: '#ffffff', z: 0.10, d: 0.02, round: 0.008 }, { shape: disc(0.028, 0.255, 0.06, 10), top: '#10142a', z: 0.13, d: 0.02, round: 0.004 }], 0, 0, -2.2, 0.9, 0.6);
    this.moves.push((t) => { const c = (t % 6.5) / 1.3, n = Math.floor(t / 6.5), x0 = Math.sin(n * 2.4) * 2.2, d = n % 2 ? 1 : -1; fish.group.visible = c < 1; if (c < 1) { fish.group.position.set(x0 + d * (c - 0.5) * 2.2, 0.5 + 2.5 * 4 * c * (1 - c), -2.2); fish.group.rotation.z = d * (1 - 2 * c) * 0.95 + (d < 0 ? Math.PI : 0); fish.group.scale.y = d; } });
  }

  private godteri(bits: number): void {
    this.mood = { key: '#fff0dc', keyI: 1.05, a: '#ff8fd0', aI: 1.1, b: '#7fe8ff', bI: 1, sky: '#ffd0ea', ground: '#7a2f62', hemi: 1.05, tint: '#fffafc', shade: '#5a1f5a', haze: '#ffb8e0' };
    this.group.add(cloth(['#7a3a9e', '#c75aa8', '#f290b8', '#ffd9c0'], 0.15, 0.08));
    this.lamp = new Lamp(V(-1.5, 7.0, -3.5), 0.80, '#ff9ad0', '#ffd05a', '#ffb0dc', '#38b0a0', 0.7); this.group.add(this.lamp.group);
    this.put([...cone(4.1, 2.6, '#b8e8dc', '#eafff6', -2.6, 0), ...cone(3.4, 2.4, '#ffcf9a', '#fff0d0', 2.7, 0.05), ...cone(4.6, 2.4, '#f2a0c8', '#ffe2f0', 0.5, -0.1), ...cone(3.8, 2.6, '#d0b0f0', '#f4e6ff', 5.6, 0), ...cone(3.6, 2.6, '#ffcf9a', '#fff0d0', -5.8, 0)], 0, 0, -3.8, 14, 5);
    this.put([{ shape: ridge(24, 1.35, 0.28, 51), top: '#ffa8cf', low: '#d9689c' }], 0, 0, -3.2, 24, 2);
    ([[-2.9, 2.5, 0.72, -2.8, '#ff5f8a', '#fff3ee'], [2.8, 3.0, 0.82, -2.75, '#35c4b4', '#f2fff8'], [-1.75, 1.5, 0.5, -2.9, '#ffb02e', '#fff6dc'], [1.55, 1.35, 0.46, -2.9, '#8a5cf0', '#f6ecff'], [4.9, 2.4, 0.7, -2.7, '#ff5f8a', '#fff3ee'], [-5.1, 2.9, 0.8, -2.7, '#35c4b4', '#f2fff8']] as const).forEach(([x, h, r, z, a, b], i) => { const f = this.put(lolly(h, r, a, b), x, 0, z, r * 2.2, h + r * 2); this.moves.push((t) => { f.group.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.03; }); });
    for (const s of [1, -1]) this.put(cane(2.5, 0, 0, -s), 3.3 * s, 0, -2.1, 1, 3.2);
    this.put([{ shape: ridge(24, 0.55, 0.14, 57), top: '#ff84ba', low: '#b84a8a' }], 0, 0, -2.4, 24, 1);
    for (const [x, c, d] of [[-2.4, '#5fe06a', '#2f9a4a'], [-1.75, '#ffd23a', '#d98a1a'], [2.2, '#ff5a5a', '#b8203a'], [2.85, '#5fb8ff', '#2f6ac0']] as const) this.put([{ shape: soft([[-0.32, 0], [-0.30, 0.34], [0, 0.56], [0.30, 0.34], [0.32, 0]], 5), top: c, low: d, d: 0.16, round: 0.07 }], x, 0, -1.75, 0.8, 0.7);
    const g = new THREE.CapsuleGeometry(0.022, 0.09, 3, 6);
    this.drift = new Drift(g, ['#ff5f8a', '#ffd23a', '#5fd0ff', '#8affa0', '#ffffff'], Math.round(40 * bits), 0.42, 1); this.group.add(this.drift.mesh);
  }
}
