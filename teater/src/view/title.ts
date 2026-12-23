import * as THREE from 'three';
import { body } from '../actors/models';
import { ease, fx, Spring, TAU } from '../core/math';
import { makeLook, skinMaterial } from '../gfx/skin';
import { RopeView } from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), v = V(), M = new THREE.Matrix4(), c = new THREE.Color();
/** The name in lamps, hung in front of the curtain on ten ropes. */
export class Title {
  readonly group = new THREE.Group(); private letters: { b: THREE.Bone; rest: THREE.Vector3; swing: Spring; tip: Spring; ropes: RopeView[]; tops: number[] }[] = []; private bulbs: THREE.InstancedMesh; private halo: THREE.InstancedMesh; private at: { p: THREE.Vector3; l: number }[] = []; private t = 0; private drop = new Spring(1, 40, 6.5); private flare: number[] = []; private wide = 6.3; private k = 1;
  constructor(scene: THREE.Object3D, readonly y = 6.35, readonly z = 2.35) {
    const b = body('tittel'); b.mesh.material = skinMaterial(makeLook('#0b6d76', '#0b6d76', '#0b6d76')); this.wide = b.model.ex.width ?? 6.3; b.mesh.castShadow = true; b.mesh.frustumCulled = false; this.group.add(b.root); this.group.position.set(0, y, z); scene.add(this.group);
    for (let i = 0; i < 5; i++) { const o = b.mesh.skeleton.bones.find((q) => q.name === `l${i}`)!; this.letters.push({ b: o, rest: o.position.clone(), swing: new Spring(0, 26, 1.5), tip: new Spring(0, 34, 1.8), ropes: [-1, 1].map(() => { const r = new RopeView('#ffd27a', 0.030, 0.22); scene.add(r.mesh); return r; }), tops: [-9, -9] }); this.flare.push(0); }
    // Each rope is tied to the letter's own edge.
    const P = b.mesh.geometry.getAttribute('position'); for (const l of this.letters) for (let i = 0; i < P.count; i++) for (const k of [0, 1]) if (Math.abs(P.getX(i) - l.rest.x - (k ? 0.3 : -0.3)) < 0.09) l.tops[k] = Math.max(l.tops[k]!, P.getY(i) - l.rest.y);
    const list = b.model.ex.bulbs ?? []; for (const [x, yy, z2, l] of list) this.at.push({ p: V(x, yy, z2).sub(this.letters[l]!.rest), l });
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.052, 10, 8), new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vN, vC; void main() { vN = normalMatrix * normal; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vN, vC; void main() { float f = clamp(normalize(vN).z, 0.0, 1.0); vec3 c = mix(vec3(0.75, 0.22, 0.03), vec3(1.0, 0.72, 0.30), smoothstep(0.1, 0.65, f)); c = mix(c, vec3(1.35, 1.2, 0.95), smoothstep(0.62, 0.95, f)); gl_FragColor = vec4(c * vC, 1.0); }' }), list.length);
    this.halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.55, 0.55), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; varying vec3 vC; void main() { vUv = uv * 2.0 - 1.0; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main() { float g = pow(max(1.0 - length(vUv), 0.0), 2.6); gl_FragColor = vec4(vC * g * 0.5, 1.0); }' }), list.length);
    for (let i = 0; i < list.length; i++) { this.bulbs.setColorAt(i, c.set('#ffd98a')); this.halo.setColorAt(i, c); } this.bulbs.frustumCulled = this.halo.frustumCulled = false; this.group.add(this.bulbs, this.halo);
  }
  /** As large as there is room for (half the width that can be seen). */
  fit(half: number): void { this.k = Math.min(1.2, (half * 2 * 0.95) / this.wide); this.group.scale.setScalar(this.k); }
  show(on: boolean): void { this.drop.to = on ? 0 : 1; if (on) this.letters.forEach((l) => { l.swing.kick(fx.f(-1.6, 1.6)); l.tip.kick(fx.f(-1, 1)); }); }
  get up(): boolean { return this.drop.x > 0.97; }
  /** Something hit the sign (x on the stage). */
  hit(x: number, power = 1): boolean { let any = false; this.letters.forEach((l, i) => { const d = x / this.k - l.rest.x; if (Math.abs(d) < 0.75) { l.swing.kick(-Math.sign(d || 1) * 3.4 * power); l.tip.kick(-5 * power); this.flare[i] = 1; any = true; } else l.swing.kick((-Math.sign(d) * 0.9 * power) / Math.abs(d)); }); return any; }
  update(dt: number): void {
    this.t += dt; const d = this.drop.step(dt), on = d < 0.985; this.group.visible = on; this.letters.forEach((l) => l.ropes.forEach((r) => (r.mesh.visible = on))); if (!on) return;
    this.group.position.y = this.y + d * 6.5;
    this.letters.forEach((l, i) => {
      const s = l.swing.step(dt, 0) + Math.sin(this.t * 0.9 + i * 0.8) * 0.018, p = l.tip.step(dt, 0); l.b.rotation.set(p * 0.10, 0, s * 0.11); l.b.position.copy(l.rest); l.b.position.x += Math.sin(s * 0.11) * 1.2; this.flare[i] = Math.max(0, this.flare[i]! - dt * 1.3);
      l.ropes.forEach((r, k) => { const sx = (k ? 1 : -1) * 0.30; v.set(sx, l.tops[k]! - 0.02, -0.02).applyEuler(l.b.rotation).add(l.b.position).multiplyScalar(this.k).add(this.group.position); r.set(V((l.rest.x + sx * 0.9) * this.k, 12.5 + d * 3, this.z), v.clone(), l.swing.v * 0.1, dt); });
    });
    this.at.forEach((b, i) => { const l = this.letters[b.l]!; v.copy(b.p).applyEuler(l.b.rotation).add(l.b.position); const chase = 0.5 + 0.5 * Math.sin(this.t * 5 - i * 0.55), e = (0.75 + 1.1 * chase ** 2) * (this.flare[b.l]! > 0 ? (Math.sin(this.t * 60 + i) > 0 ? 1.6 : 0.2) : 1); this.bulbs.setMatrixAt(i, M.makeTranslation(v.x, v.y, v.z + 0.02)); this.halo.setMatrixAt(i, M.makeTranslation(v.x, v.y, v.z + 0.10)); this.bulbs.setColorAt(i, c.setScalar(e)); this.halo.setColorAt(i, c.set('#ffb860').multiplyScalar(e * 0.17)); });
    for (const m of [this.bulbs, this.halo]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }
  }
}

/** One of three wooden signs: what you could have from now on. */
export interface Offer { title: string; text: string; level: string; colour: string; icon: THREE.Object3D }
export class Sign {
  readonly group = new THREE.Group(); private ropes: RopeView[]; private drop: Spring; private swing = new Spring(0, 30, 2.0); private tip = new Spring(0, 40, 2.2); private t = 0; private wait: number; private icon: THREE.Object3D; private out = 0; private spin = 0; private pick = -1; private glow = 0; private tex: THREE.CanvasTexture;
  static readonly W = 5.05; static readonly H = 1.42;
  /** Smaller on a narrow screen (half the width that can be seen). */
  static k = 1; static fit(half: number): void { Sign.k = Math.min(1.08, (half * 2 * 0.93) / Sign.W); }
  constructor(scene: THREE.Object3D, readonly o: Offer, readonly i: number, readonly y: number, delay: number) {
    this.wait = delay; this.drop = new Spring(1, 48, 7.5); const W = Sign.W, H = Sign.H, sh = new THREE.Shape(), r = 0.20, w = W / 2, h = H / 2; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w - 0.02, -h + 0.02, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w - 0.02, h - 0.02, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w + 0.02, h - 0.02, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w + 0.02, -h + 0.02, -w + r, -h);
    const wood = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.10, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: new THREE.Color(o.colour).multiplyScalar(0.62), roughness: 0.55 })); wood.castShadow = wood.receiveShadow = true; this.group.add(wood);
    this.tex = this.paint(); const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: this.tex, color: '#b4ada4', roughness: 0.9, transparent: true })); face.position.z = 0.135; face.receiveShadow = true; this.group.add(face);
    this.icon = o.icon; this.icon.position.set(-W / 2 + 0.72, 0, 0.42); this.group.add(this.icon); this.group.position.set(0, y + 9, 2.05); scene.add(this.group); this.ropes = [-1, 1].map(() => { const q = new RopeView('#ffd27a', 0.030, 0.22); scene.add(q.mesh); return q; });
  }
  private paint(): THREE.CanvasTexture {
    const W = 1024, H = Math.round(W * Sign.H / Sign.W), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, o = this.o; const round = (x: number, y: number, w: number, h: number, r: number): void => { g.beginPath(); g.roundRect(x, y, w, h, r); };
    round(12, 12, W - 24, H - 24, 34); g.fillStyle = '#fff2d9'; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(160,110,60,${0.03 + 0.04 * fx.f()})`; g.lineWidth = 1 + fx.f(3); g.beginPath(); const y = fx.f(H); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + fx.f(-9, 9), W * 0.6, y + fx.f(-9, 9), W, y + fx.f(-5, 5)); g.stroke(); }
    g.fillStyle = o.colour; g.beginPath(); g.ellipse(146, H / 2, 172, H * 0.82, 0, 0, TAU); g.fill(); g.globalAlpha = 0.22; g.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(146, H / 2); g.arc(146, H / 2, 400, (i / 12) * TAU, ((i + 0.5) / 12) * TAU); g.fill(); g.fillStyle = '#fff'; } g.globalAlpha = 1; g.fillStyle = '#fff2d9'; g.beginPath(); g.rect(340, 0, W, H); g.fill(); g.restore();
    round(12, 12, W - 24, H - 24, 34); g.lineWidth = 9; g.strokeStyle = o.colour; g.stroke();
    const x0 = 350, wide = W - x0 - 44; let size = 66; g.fillStyle = '#5a1022'; g.textBaseline = 'alphabetic'; do { g.font = `800 ${size}px Gluten, sans-serif`; size -= 3; } while (g.measureText(o.title).width > wide - (o.level ? 120 : 0) && size > 34); g.fillText(o.title, x0, 96);
    if (o.level) { g.font = '800 34px Gluten, sans-serif'; const w = g.measureText(o.level).width + 34; round(W - 44 - w, 52, w, 50, 25); g.fillStyle = o.colour; g.fill(); g.fillStyle = '#fff'; g.fillText(o.level, W - 44 - w + 17, 89); }
    g.fillStyle = '#6e3a3a'; let fs = 43; const lines = (): string[] => { g.font = `700 ${fs}px Nunito, sans-serif`; const out: string[] = []; let l = ''; for (const wd of o.text.split(' ')) { const n = l ? `${l} ${wd}` : wd; if (g.measureText(n).width > wide && l) { out.push(l); l = wd; } else l = n; } out.push(l); return out; }; let ls = lines(); while (ls.length > 2 && fs > 28) { fs -= 2; ls = lines(); } ls.forEach((l, k) => g.fillText(l, x0, 158 + k * (fs * 1.16)));
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  /** Is this point (at the sign's depth) on it? */
  has(x: number, y: number): boolean { return this.wait <= 0 && this.drop.x < 0.25 && this.pick < 0 && Math.abs(x - this.group.position.x) < (Sign.W / 2) * Sign.k + 0.1 && Math.abs(y - this.group.position.y) < (Sign.H / 2) * Sign.k + 0.14; }
  get settled(): boolean { return this.wait <= 0 && this.drop.x < 0.05; }
  nudge(x: number): void { this.swing.kick((x > this.group.position.x ? -1 : 1) * 2); this.tip.kick(-4); }
  choose(mine: boolean, x = 0): void { if (mine) { this.pick = 0; this.nudge(x); this.tip.kick(-7); } else this.leave(0.05); }
  leave(delay = 0): void { this.out = 1e-4 + delay; }
  hover(on: boolean): void { this.glow = on ? 1 : 0; }
  get gone(): boolean { return this.drop.x > 0.97 && this.out < 0; }
  update(dt: number): void {
    this.t += dt; if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.drop.to = 0; } if (this.out > 0 && (this.out -= dt) <= 0) { this.drop.to = 1.05; this.out = -1; }
    if (this.pick >= 0) { this.pick += dt; if (this.pick > 0.95 && this.out === 0) this.leave(); }
    const d = this.drop.step(dt), s = this.swing.step(dt, 0) + Math.sin(this.t * 1.1 + this.i) * 0.03, p = this.tip.step(dt, 0), pop = Sign.k * (this.pick >= 0 ? 1 + 0.045 * ease.back(this.pick * 3) : 1 + 0.02 * this.glow); this.group.position.set(Math.sin(s * 0.07) * 3, this.y + d * 9, 2.05 + (this.pick >= 0 ? 0.25 * ease.out(this.pick * 3) : 0)); this.group.rotation.set(p * 0.10, 0, s * 0.055); this.group.scale.setScalar(pop);
    this.spin += dt * (this.pick >= 0 ? 7 : 0.9); this.icon.rotation.y = this.spin; this.icon.position.y = 0.04 * Math.sin(this.t * 2.2); this.group.updateMatrixWorld();
    this.ropes.forEach((r, k) => { const sx = (k ? 1 : -1) * (Sign.W / 2 - 0.55); v.set(sx, Sign.H / 2 - 0.05, 0.05).applyMatrix4(this.group.matrixWorld); r.set(V(sx * 0.97 * Sign.k, 13 + d * 6, 2.0), v.clone(), this.swing.v * 0.08, dt); });
  }
  dispose(): void { this.group.removeFromParent(); this.ropes.forEach((r) => r.dispose()); this.tex.dispose(); }
}
