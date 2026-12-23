import * as THREE from 'three';
import { clamp, damp, ease, fx, hump, smooth, Spring, TAU } from '../core/math';
import { model } from '../actors/models';
import type { Bits } from '../gfx/bits';
import { PLATE } from '../sim/world';
import type { Thing } from '../sim/types';
import { propMesh, propMaterial } from './food';
import { RopeView } from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = V();
const gold = (): THREE.MeshStandardMaterial => (goldMat ??= new THREE.MeshStandardMaterial({ color: '#e09a34', metalness: 1, roughness: 0.32 })); let goldMat: THREE.MeshStandardMaterial | null = null;

/** The cake stand and the buns everybody is after. */
export class Plate {
  readonly group = new THREE.Group(); private buns: THREE.Mesh[] = []; private n = -1; private wob = new Spring(0, 140, 7); private pops: Spring[] = []; private back: { m: THREE.Mesh; t: number; from: THREE.Vector3; done: () => void }[] = []; private steam = 0; private t = 0;
  readonly at = V(PLATE.x, 0, PLATE.z);
  constructor(scene: THREE.Object3D) {
    const china = new THREE.MeshPhysicalMaterial({ color: '#f6f0ff', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }), pts = [[0, 0], [0.34, 0], [0.35, 0.03], [0.20, 0.07], [0.075, 0.13], [0.06, 0.22], [0.10, 0.29], [0.30, 0.31], [0.62, 0.325], [0.70, 0.37], [0.71, 0.385], [0.69, 0.385], [0.61, 0.345], [0, 0.335]] as const;
    const s = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), china); s.castShadow = s.receiveShadow = true; this.group.add(s);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.016, 8, 48).rotateX(Math.PI / 2), gold()); rim.position.y = 0.378; this.group.add(rim);
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshStandardMaterial({ color: '#ff6f9a', roughness: 0.4 }), 18), M = new THREE.Matrix4(); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; dots.setMatrixAt(i, M.makeTranslation(Math.cos(a) * 0.655, 0.372, Math.sin(a) * 0.655)); } this.group.add(dots);
    this.group.position.copy(this.at); scene.add(this.group);
  }
  /** Places for up to seven buns: a ring below, the rest on top. */
  private spot(i: number, n: number, out = V()): THREE.Vector3 { const low = n <= 3 ? Math.min(n, 2) + (n === 3 ? 0 : 0) : n <= 5 ? 3 : 4; if (n === 1) return out.set(0, 0.46, 0.02); if (i < low) { const a = low === 2 ? (i ? 0 : Math.PI) : (i / low) * TAU + 0.52; return out.set(Math.cos(a) * 0.33, 0.45, Math.sin(a) * (low === 2 ? 0 : 0.25)); } const k = i - low, m = n - low; return out.set(m === 1 ? 0 : (k - (m - 1) / 2) * 0.48, 0.68, 0.0); }
  set(n: number): void {
    if (n === this.n) return; const grew = n > this.n && this.n >= 0;
    while (this.buns.length < n) { const m = propMesh('bolle'); m.scale.setScalar(0.86); m.rotation.y = fx.f(TAU); this.group.add(m); this.buns.push(m); this.pops.push(new Spring(grew ? 0.2 : 1, 180, 9)); }
    while (this.buns.length > n) { this.buns.pop()!.removeFromParent(); this.pops.pop(); }
    if (this.n >= 0) this.wob.kick(grew ? 5 : -7); this.n = n;
  }
  /** A stolen bun comes home through the air. */
  returnFrom(x: number, y: number, z: number, done: () => void): void { const m = propMesh('bolle'); m.scale.setScalar(0.9); this.group.parent!.add(m); this.back.push({ m, t: 0, from: V(x, y, z), done }); }
  get coming(): number { return this.back.length; }
  jolt(k: number): void { this.wob.kick(k); }
  update(dt: number, bits: Bits, scared: number): void {
    this.t += dt; const w = this.wob.step(dt, 0); this.group.rotation.set(0, 0, w * 0.05 + scared * 0.03 * Math.sin(this.t * 38)); this.group.scale.set(1 - w * 0.02, 1 + w * 0.04, 1 - w * 0.02);
    this.buns.forEach((m, i) => { const s = this.pops[i]!.step(dt, 1); this.spot(i, this.buns.length, v); m.position.lerp(v, m.position.lengthSq() === 0 ? 1 : 1 - Math.exp(-10 * dt)); m.position.y = v.y + 0.02 * Math.sin(this.t * 30 + i) * scared; m.scale.setScalar(0.86 * s); m.rotation.x = 0.28; });
    for (const b of this.back) { b.t += dt / 0.55; const k = clamp(b.t); v.set(this.at.x, 0.75, this.at.z); b.m.position.lerpVectors(b.from, v, ease.io(k)); b.m.position.y += Math.sin(k * Math.PI) * 1.5; b.m.rotation.set(k * 6, k * 5, 0); bits.sparks(b.m.position, 0.7, '#ffd98a', 0.8, 0.035, 0); if (k >= 1) { b.m.removeFromParent(); b.done(); bits.stars(v, 5, 2.4, 0.09); } }
    this.back = this.back.filter((b) => b.t < 1);
    if ((this.steam -= dt) < 0 && this.buns.length) { this.steam = 0.5; bits.puff(v.set(this.at.x + fx.f(-0.2, 0.2), 0.95, this.at.z), 1, '#fff6e8', 0.09, 0.1, { up: 0.5, life: 1.3, alpha: 0.20 }); }
  }
}

/** Sandbags, the gong, the star full of sweets, and what falls off people. */
export class ThingView {
  readonly mesh = new THREE.Group(); private body: THREE.Object3D; private rope: RopeView | null = null; private swing = new Spring(0, 60, 2.2); private glow = 0; private t = 0; private flat = 0;
  constructor(readonly th: Thing, scene: THREE.Object3D) {
    if (th.kind === 'krone') { this.body = crown(); }
    else if (th.kind === 'gong') {
      const g = new THREE.Group(), d = propMesh('gong'); d.scale.setScalar(1.05); g.add(d); this.body = d; const wood = new THREE.MeshStandardMaterial({ color: '#8a2f3a', roughness: 0.45 });
      const post = (x: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 2.15, 4, 10), wood); m.position.set(x, -0.28, -0.02); m.castShadow = true; g.add(m); const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.5, 4, 8).rotateX(Math.PI / 2), wood); f.position.set(x, -1.36, 0); g.add(f); }; post(-0.82); post(0.82);
      const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1.95, 4, 10).rotateZ(Math.PI / 2), wood); bar.position.set(0, 0.84, -0.02); bar.castShadow = true; g.add(bar); for (const s of [1, -1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), gold()); k.position.set(s * 1.03, 0.84, -0.02); g.add(k); }
      this.mesh.add(g);
    } else this.body = propMesh(th.kind as 'sekk');
    if (!this.body.parent) this.mesh.add(this.body); scene.add(this.mesh);
    if (th.kind === 'sekk' || th.kind === 'pinata') { this.rope = new RopeView(th.kind === 'sekk' ? '#d9c39a' : '#ff9ac8', th.kind === 'sekk' ? 0.034 : 0.024); scene.add(this.rope.mesh); }
  }
  hit(x: number): void { this.swing.kick((this.th.x - x) * 6 + (Math.random() - 0.5) * 3); this.glow = 1; }
  update(dt: number, party: number): void {
    const t = this.th; this.t += dt; this.glow = Math.max(0, this.glow - dt * 2); const s = this.swing.step(dt, 0);
    this.mesh.position.set(t.x, t.y, t.z);
    if (t.kind === 'gong') { this.body.rotation.set(s * 0.5 * Math.cos(this.t * 30) * this.glow + s * 0.12, 0, 0); this.body.position.z = Math.sin(this.t * 70) * 0.03 * this.glow; }
    else if (t.kind === 'pinata') { this.mesh.rotation.z = -t.angle * 0.8 + Math.sin(this.t * 1.7) * 0.10; this.body.rotation.y = Math.sin(this.t * 0.9) * 0.5 + s * 0.4; this.body.scale.setScalar(1.15 + 0.25 * this.glow * Math.sin(this.t * 40)); this.rope!.set(v.set(t.x * 0.98, 12, t.z), V(t.x, t.y + 0.55, t.z), t.vx, dt); }
    else if (t.kind === 'sekk') { const hung = t.state === 'rest' && t.r > 0; if (hung) { const w = Math.sin(this.t * 0.9 + t.x) * 0.02 + s * 0.05 + party * Math.sin(this.t * 9) * 0.1; this.mesh.rotation.z = w; this.mesh.position.x += Math.sin(w) * -1.2; this.rope!.set(v.set(t.x, 12, t.z), V(this.mesh.position.x, t.y + 0.55, t.z), 0, dt); } else if (!this.rope!.loose) this.rope!.letGo(); this.mesh.rotation.z = hung ? this.mesh.rotation.z : t.angle * 0.2; }
    else { this.mesh.rotation.set(t.state === 'rest' ? damp(this.mesh.rotation.x, 0, 8, dt) : t.angle * 0.7, 0, t.state === 'rest' ? damp(this.mesh.rotation.z, Math.round(this.mesh.rotation.z / TAU) * TAU + 0.12, 8, dt) : t.angle); }
    if (this.rope?.loose) { this.rope.update(dt); if (this.rope.gone) this.rope.mesh.visible = false; }
    // What lies about is cleared away after a while.
    if (t.state === 'rest' && (t.kind === 'panne' || t.kind === 'sekk' ? t.r === 0 : t.kind === 'krone')) { this.flat += dt; const k = smooth(4.0, 4.6, this.flat); this.mesh.scale.setScalar(1 - k); this.mesh.visible = k < 1; }
  }
  dispose(): void { this.mesh.removeFromParent(); this.rope?.dispose(); }
}
function crown(): THREE.Object3D {
  const g = new THREE.Group(), m = gold(), n = 7; const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.24, 28, 1, true), m); (m as THREE.MeshStandardMaterial).side = THREE.DoubleSide; g.add(band);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 10), m); c.position.set(Math.cos(a) * 0.45, 0.28, Math.sin(a) * 0.45); g.add(c); const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: ['#ff3f6d', '#3fc7e8', '#7be04a'][i % 3]!, roughness: 0.2 })); b.position.set(Math.cos(a) * 0.45, 0.48, Math.sin(a) * 0.45); g.add(b); }
  return g;
}

/** Trapdoors in the floor. The hole is only darkness; two lids swing down. */
export class Hatches {
  private list: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; hole: THREE.Mesh; t: number; on: boolean; size: number }[] = [];
  constructor(scene: THREE.Object3D) {
    const half = (s: number) => { const q = new THREE.Shape(); q.absarc(0, 0, 0.98, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, false); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: 0.04, bevelEnabled: false, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(-s * 0.98, 0, 0); };
    const wood = new THREE.MeshStandardMaterial({ color: '#8a4a30', roughness: 0.7 }), black = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vQ; void main() { float r = length(vQ + vec2(0.0, -0.16)); gl_FragColor = vec4(mix(vec3(0.004, 0.0, 0.006), vec3(0.10, 0.035, 0.03), smoothstep(0.75, 1.15, r)), 1.0); }' });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), hole = new THREE.Mesh(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), black); hole.position.y = 0.012; const l = new THREE.Mesh(half(1), wood), r = new THREE.Mesh(half(-1), wood); l.position.set(0.98, 0.0, 0); r.position.set(-0.98, 0.0, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.035, 8, 40).rotateX(Math.PI / 2), gold()); rim.position.y = 0.02; g.add(hole, l, r, rim); g.visible = false; scene.add(g); this.list.push({ g, l, r, hole, t: 0, on: false, size: 1 });
    }
  }
  open(x: number, z: number, size: number): void { const h = this.list.find((q) => !q.on) ?? this.list[0]!; h.on = true; h.t = 0; h.size = size; h.g.position.set(clamp(x, -2.6, 2.6), 0, z); h.g.visible = true; }
  update(dt: number): void {
    for (const h of this.list) { if (!h.on) continue; h.t += dt; const o = ease.out(h.t / 0.16) * (1 - ease.in((h.t - 0.72) / 0.22)), s = clamp(h.t / 0.08) * (1 - ease.in((h.t - 0.98) / 0.16)) * h.size; h.g.scale.set(s, Math.max(s, 0.001), s * 0.86); h.l.rotation.z = -o * 1.9; h.r.rotation.z = o * 1.9; h.l.position.y = h.r.position.y = 0.02; h.hole.visible = o > 0.02; if (h.t > 1.14) { h.on = false; h.g.visible = false; } }
  }
}

/** The long crook that fetches bad actors. */
export class Hooks {
  private list: { m: THREE.Mesh; t: number; on: boolean; side: number; x: number }[] = [];
  constructor(scene: THREE.Object3D) {
    const pts = [V(6, 0, 0), V(0.9, 0, 0), V(0.35, 0.05, 0), V(-0.35, 0.10, 0), V(-0.72, -0.18, 0), V(-0.62, -0.66, 0), V(-0.20, -0.80, 0)]; const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 60, 0.062, 10);
    const c = new Float32Array(geo.attributes.position!.count * 3), uv = geo.attributes.uv!, k = new THREE.Color(); for (let i = 0; i < c.length / 3; i++) { k.set(Math.sin(uv.getX(i) * 150 + uv.getY(i) * TAU) > 0 ? '#e8334f' : '#fff4ea'); c.set([k.r, k.g, k.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.visible = false; scene.add(m); this.list.push({ m, t: 0, on: false, side: 1, x: 0 }); }
  }
  fetch(x: number, y: number, z: number, side: number): void { const h = this.list.find((q) => !q.on) ?? this.list[0]!; h.on = true; h.t = 0; h.side = side; h.x = x; h.m.visible = true; h.m.position.set(x, y + 0.42, z + 0.35); h.m.scale.set(side, 1, 1); }
  update(dt: number): void { for (const h of this.list) { if (!h.on) continue; h.t += dt; const q = clamp((h.t - 0.30) / 0.5); const come = (1 - ease.out(h.t / 0.24)) * 5; h.m.position.x = h.x + h.side * (come + q * q * 7 - 0.10 * hump(clamp((h.t - 0.2) / 0.12))); h.m.rotation.z = h.side * 0.06 * Math.sin(h.t * 25) * (1 - q); if (h.t > 0.95) { h.on = false; h.m.visible = false; } } }
}
void model; void propMaterial;
