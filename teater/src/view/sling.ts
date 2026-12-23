import * as THREE from 'three';
import { clamp, damp, ease, lerp, Spring } from '../core/math';
import type { Food } from '../sim/types';
import { SLING, World } from '../sim/world';
import { foodMesh, propMesh } from './food';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = V(), w = V(), up = V(0, 1, 0), q = new THREE.Quaternion();
const REST = V(0, 1.36, 7.22);
const SHOT_G = 20;

/** The slingshot in front of the player: branch, rubber, leather and what is
 *  about to be thrown. */
export class Sling {
  readonly group = new THREE.Group(); private branch: THREE.Mesh; private bands: THREE.Mesh[] = []; private pouch: THREE.Mesh; private at = REST.clone(); private vel = V(); private goal = REST.clone();
  private load: THREE.Mesh | null = null; private loadKind: Food | null = null; private pop = new Spring(1, 260, 14); private bend = new Spring(0, 160, 8); private lean = new Spring(0, 120, 10);
  private tray: { m: THREE.Mesh; kind: Food; pop: Spring }[] = []; private twang = 0; private t = 0; shown = new Spring(1, 60, 11);
  constructor(scene: THREE.Object3D) {
    this.branch = propMesh('sprettert'); this.branch.position.set(0, 0.55, 7); this.group.add(this.branch);
    const rub = new THREE.MeshStandardMaterial({ color: '#c8382c', roughness: 0.55 }), g = new THREE.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0);
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(g, rub); m.castShadow = true; m.frustumCulled = false; this.bands.push(m); this.group.add(m); }
    const lg = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(Math.PI / 2).translate(0, -0.55, -0.35).scale(0.265, 0.115, 0.22); this.pouch = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: '#7d4a28', roughness: 0.75, side: THREE.DoubleSide })); this.pouch.castShadow = true; this.group.add(this.pouch); scene.add(this.group);
  }
  /** Lets fly. */
  snap(): void { const d = v.copy(REST).sub(this.at); this.vel.addScaledVector(d, 34); this.vel.z -= 6; this.twang = 1; this.bend.kick(-7); if (this.load) { this.load.removeFromParent(); this.load = null; this.loadKind = null; } }
  /** `pull` 0..1, `aim` on the stage. */
  update(dt: number, wd: World, pull: number, ax: number, ay: number, show: number): void {
    this.t += dt; const s = this.shown.step(dt); this.group.position.set(0, (1 - s) * -3.2, 0); this.group.visible = s > 0.02;
    const to = v.set(ax - SLING.x, ay - SLING.y, -7.3).normalize();
    this.goal.copy(REST).addScaledVector(to, -1.25 * pull); this.goal.y -= 0.16 * pull; this.goal.x -= to.x * 0.35 * pull;
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, k = pull > 0 ? 900 : 1500, c = pull > 0 ? 46 : 26;
    for (let i = 0; i < n; i++) { w.copy(this.goal).sub(this.at).multiplyScalar(k).addScaledVector(this.vel, -c); this.vel.addScaledVector(w, h); this.at.addScaledVector(this.vel, h); }
    this.twang = Math.max(0, this.twang - dt * 4); const bend = this.bend.step(dt, pull * 1), lean = this.lean.step(dt, to.x * pull);
    this.branch.rotation.set(bend * 0.10, lean * -0.12, lean * 0.09); this.branch.scale.set(1 - 0.03 * bend, 1, 1);
    this.pouch.position.copy(this.at); q.setFromUnitVectors(w.set(0, 0, -1), v.copy(REST).sub(this.at).lengthSq() > 0.02 ? v.normalize() : v.set(0, 0, -1)); this.pouch.quaternion.slerp(q, 1 - Math.exp(-20 * dt));
    [1, -1].forEach((sd, i) => {
      const m = this.bands[i]!; v.set(sd * 0.54, 0.86, 0.02).applyEuler(this.branch.rotation).add(this.branch.position); w.set(sd * 0.235, 0.0, 0).applyQuaternion(this.pouch.quaternion).add(this.at); w.sub(v); const l = w.length(); m.position.copy(v); m.quaternion.setFromUnitVectors(up, w.normalize());
      const th = clamp(0.062 / Math.sqrt(Math.max(l, 0.5)), 0.03, 0.065); m.scale.set(th * (1 + this.twang * 0.4 * Math.sin(this.t * 120 + i)), l, th * 0.75);
    });
    // ---- what lies in it, and what comes next
    const now: Food = show > 0 ? 'rakett' : wd.next, ready = wd.reload < 0.17;
    if (this.load && this.loadKind !== now) { this.load.removeFromParent(); this.load = null; }
    if (!this.load && ready) { this.load = foodMesh(now); this.loadKind = now; this.pop.set(0.2); this.group.add(this.load); }
    if (this.load) { const p = this.pop.step(dt, 1), f = v.set(0, 0, -1).applyQuaternion(this.pouch.quaternion); this.load.position.copy(this.at).addScaledVector(f, 0.10); const base = foodSize(now); this.load.scale.setScalar(base * p); if (now === 'rakett') { this.load.quaternion.setFromUnitVectors(up, f); } else this.load.rotation.set(0.25 + Math.sin(this.t * 1.3) * 0.05, this.load.rotation.y + dt * 0.5, 0); }
    const list: Food[] = show > 0 ? [] : [ready ? wd.after : wd.next, ...(ready ? [] : [wd.after])]; const want = list.slice(0, 1);
    while (this.tray.length > want.length) { this.tray.pop()!.m.removeFromParent(); }
    want.forEach((f, i) => { let e = this.tray[i]; if (!e || e.kind !== f) { e?.m.removeFromParent(); e = { m: foodMesh(f), kind: f, pop: new Spring(0.2, 200, 12) }; this.tray[i] = e; this.group.add(e.m); } const p = e.pop.step(dt, 1); e.m.position.set(0.98 + i * 0.5, 0.52 + 0.03 * Math.sin(this.t * 2.2), 7.05); e.m.scale.setScalar(foodSize(f) * 0.72 * p); e.m.rotation.set(0.2, this.t * 0.8, 0); });
  }
  get pouchAt(): THREE.Vector3 { return this.at; }
}
const sizes = new Map<Food, number>();
function foodSize(f: Food): number { let s = sizes.get(f); if (s === undefined) { s = foodMesh(f).scale.x; if (f === 'melon') s *= 0.72; sizes.set(f, s); } return s; }

/** The dotted way through the air, and the mark on what will be hit. */
const DOTS = 15;
export class Sight3 {
  readonly mesh: THREE.Mesh; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private on = 0; private t = 0; private size = new Spring(0.4, 240, 16); private at = V(); private lock = 0;
  constructor(scene: THREE.Object3D) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array((DOTS + 2) * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array((DOTS + 2) * 4), 4); g.setAttribute('iAt', this.a); g.setAttribute('iB', this.b); g.instanceCount = DOTS + 2;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'attribute vec4 iAt, iB; varying vec2 vQ; varying vec4 vB; void main() { vQ = position.xy; vB = iB; vec4 m = viewMatrix * vec4(iAt.xyz, 1.0); float c = cos(iB.w), s = sin(iB.w); m.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iAt.w; gl_Position = projectionMatrix * m; }',
      fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vB;            // kind, how lit, how locked, turn
        void main() { float r = length(vQ), e = fwidth(r) * 1.4; vec3 hot = mix(vec3(1.0, 0.98, 0.92), vec3(1.0, 0.72, 0.12), vB.z); vec3 c; float a;
          if (vB.x < 0.5) { a = smoothstep(1.0, 1.0 - e, r); c = mix(vec3(0.10, 0.02, 0.10), hot, smoothstep(0.76, 0.76 - e, r)); }
          else if (vB.x < 1.5) { float d = abs(r - 0.80), ang = atan(vQ.y, vQ.x); float gap = mix(1.0, smoothstep(0.16, 0.24, abs(fract(ang / 1.5707963) - 0.5)), vB.z); float w = mix(0.055, 0.085, vB.z); float dk = smoothstep(w + 0.06 + e, w + 0.05, d) * gap, li = smoothstep(w + e, w - e, d) * gap; float dot2 = smoothstep(0.13 + e, 0.13, r); float dotd = smoothstep(0.19 + e, 0.19, r); a = max(dk * 0.75, dotd * 0.75); c = mix(vec3(0.10, 0.02, 0.10), hot, max(li, dot2)); a = max(a, max(li, dot2)); }
          else { float d = abs(r - 0.93); a = smoothstep(0.035 + e, 0.035, d) * 0.55 + smoothstep(1.0, 0.9, r) * 0.06; c = hot; }
          gl_FragColor = vec4(c, a * vB.y); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  update(dt: number, wd: World, from: THREE.Vector3, show: boolean, food: Food): void {
    this.t += dt; this.on = damp(this.on, show ? 1 : 0, show ? 22 : 30, dt); this.mesh.visible = this.on > 0.02; if (!this.mesh.visible) return;
    const [tx, ty, tz, id] = wd.target(wd.aim.x, wd.aim.y), a = id ? wd.find(id) : undefined, d = Math.hypot(tx - SLING.x, ty - SLING.y, tz - SLING.z), T = 0.34 + d * 0.012, vy = (ty - SLING.y) / T + SHOT_G * T / 2;
    this.lock = damp(this.lock, a ? 1 : 0, 16, dt); if (show) this.at.set(tx, ty, tz); const r = this.size.step(dt, a ? Math.max(a.rx, a.ry) * 1.12 + 0.10 : 0.34);
    for (let i = 0; i < DOTS; i++) {
      const u = (i + (this.t * 2.2) % 1) / DOTS, t = u * T, fade = clamp(u * 7) * clamp((1 - u) * 5), k = ease.out(u * 1.5);
      const x = lerp(from.x, SLING.x, k) + (tx - SLING.x) * u, y = lerp(from.y, SLING.y, k) + vy * t - SHOT_G * t * t / 2, z = lerp(from.z, SLING.z, k) + (tz - SLING.z) * u;
      this.a.setXYZW(i, x, y, z, lerp(0.075, 0.062, u)); this.b.setXYZW(i, 0, this.on * fade, this.lock, 0);
    }
    const c = a ? v.set(a.x, a.y, a.z) : this.at; this.a.setXYZW(DOTS, a ? lerp(tx, c.x, 0.7) : c.x, a ? lerp(ty, c.y, 0.7) : c.y, c.z, r); this.b.setXYZW(DOTS, 1, this.on, this.lock, this.t * 0.9);
    const wide = food === 'pai' ? [0, 1.25, 1.6, 2.0][wd.perks.pie]! : food === 'iskrem' ? [0, 1.2, 1.6, 2.1][wd.perks.ice]! : 0; this.a.setXYZW(DOTS + 1, this.at.x, this.at.y, this.at.z, Math.max(wide, 0.001)); this.b.setXYZW(DOTS + 1, 2, wide ? this.on : 0, 0, 0);
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
