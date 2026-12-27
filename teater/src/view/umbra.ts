import * as THREE from 'three';
import type { Creature } from '../actors/models';
import { FACES, FaceName, Puppet } from '../actors/puppet';
import { clamp, damp, ease, fx, lerp, smooth, Spring, TAU } from '../core/math';
import { drop } from '../gfx/keep';
import type { Bits } from '../gfx/bits';
import type { Lights } from '../gfx/light';
import type { Shade } from '../gfx/skin';
import type { Actor } from '../sim/types';
import { laps } from '../sim/plot';
import type { World } from '../sim/world';
import type { ActorView, Sight } from './actor';
import { propMesh } from './food';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V(),
  w = V();
/** How much bigger he is than himself. */
const BIG = 2.2;
/** The shapes that those with nobody in them borrow from the rest of the cast, and how big they are then beside his. Not one of them has ears like his. */
const GUISE: [Creature, number][] = [
  ['klump', 0.72],
  ['dusk', 0.8],
  ['lodden', 0.92],
];
/** What he is made of: the dark, a glimmer along the edge (out of the light, and in it), and two lights and a grin. */
const NIGHT = '#0c0719',
  EDGE = '#2c1f66',
  DIM = new THREE.Color('#40349c'),
  LIT = new THREE.Color('#a892ff'),
  GLOW = '#ffb02a';
export const SMOKE = '#3a2a78';

/** One shadow: the same bones as he has himself, drawn in one dark colour. */
export class Wraith {
  readonly u: Shade = { uFray: { value: 0.012 }, uFlat: { value: 0 }, uGrin: { value: 1 }, uAlpha: { value: 1 } };
  readonly p: Puppet;
  readonly grow = new Spring(0, 190, 13);
  readonly at = V();
  private last = V();
  private lit = 0;
  private off = fx.f(TAU);
  jolt = 0;
  constructor(
    scene: THREE.Object3D,
    readonly size: number,
    kind: Creature = 'lusken',
    readonly k = 1,
  ) {
    this.p = new Puppet(kind, { a: NIGHT, b: EDGE, c: GLOW, iris: GLOW }, size, this.u);
    this.p.look.uInk.value.copy(DIM);
    this.p.group.visible = false;
    scene.add(this.p.group);
  }
  goal(i: number, x: number, y: number, z: number, tw = 0): void {
    const m = this.p.arms[i]!;
    m.goal.copy(this.p.toBody(v.set(x, y, z)));
    m.twist = tw;
  }
  /** Looms in the air with its hands up. */
  float(t: number, vx: number, vy: number): void {
    const p = this.p,
      o = t + this.off;
    for (const i of [0, 1]) {
      const s = i ? -1 : 1,
        q = clamp(Math.hypot(vx, vy) / 2.6);
      this.goal(
        i,
        s * (0.56 + 0.05 * Math.sin(o * 2.3 + i)) - clamp(vx * 0.1, -0.34, 0.34) * q,
        0.2 + 0.08 * Math.sin(o * 1.9 + i * 1.7) - clamp(vy * 0.09, -0.3, 0.3) * q,
        0.3,
        0.3 * Math.sin(o * 3 + i),
      );
    }
    p.walk = -1;
    p.dangle = 0.4;
    p.lean.to = clamp(-vx * 0.1, -0.42, 0.42) + 0.05 * Math.sin(o * 1.3);
    p.nod.to = 0.06;
    p.headNod.to = 0;
    p.headTilt.to = 0.12 * Math.sin(o * 1.1);
    p.headTurn.to = 0;
    p.yaw.to = clamp(vx * 0.12, -0.35, 0.35);
    p.tremble = 0;
    p.vel.set(clamp(vx, -4, 4), clamp(vy, -4, 4), 0);
  }
  /** `burn`: how far it is from bursting. No face: its eyes are shut, and there is nothing in it to be seen. */
  live(
    dt: number,
    x: number,
    y: number,
    z: number,
    size: number,
    on: boolean,
    burn: number,
    face: FaceName | null,
    grin: number,
  ): void {
    const { p, u } = this,
      k = Math.max(0, this.grow.step(dt)) * size * (1 - 0.2 * burn) * (1 + 0.012 * Math.sin((p.time + this.off) * 2.4));
    this.last.copy(this.at);
    this.at.set(x, y, z);
    p.group.visible = k > 0.06;
    if (!p.group.visible) return;
    this.lit = damp(this.lit, on ? 1 : 0, 16, dt);
    this.jolt = damp(this.jolt, 0, 5, dt);
    u.uFray.value = 0.01 + 0.01 * this.lit + 0.055 * burn + 0.075 * this.jolt;
    u.uGrin.value = grin;
    p.look.uInk.value.copy(DIM).lerp(LIT, this.lit);
    if (on) p.tremble = 1 + 2.5 * burn;
    p.group.position.set(x, y, z);
    p.group.scale.setScalar(k);
    const f = FACES[face ?? 'shut'];
    if (!face) {
      p.face.lid = -0.4;
      p.face.squint = 1;
      p.feel({ ...f, lid: -0.4, squint: 1, open: 0 });
    } else
      p.feel(
        grin > 0
          ? { ...f, open: Math.max(f.open, 0.55), mood: Math.min(f.mood, -0.55) }
          : { ...f, open: 0, mood: -0.35 },
      );
    p.update(dt);
  }
  dispose(): void {
    this.p.group.removeFromParent();
    this.p.dispose();
  }
}

let hoop: THREE.BufferGeometry | null = null;
/** Lusken's shadow, those that are nobody's, and the ring round the lamp that says how long it can stand the light. */
export class UmbraView {
  private real: Wraith;
  private twins: Wraith[] = [];
  /** From his second visit on the others look like somebody else, and grin as he does. */ private masked: boolean;
  private ring: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private bun: THREE.Mesh | null = null;
  private t = 0;
  private from = V();
  private mix = 0;
  private full = 0;
  private flash = 0;
  /** How near the candle he is (0..1): it does not like him. */ gutter = 0;
  constructor(scene: THREE.Object3D, wd: World, size: number) {
    this.real = new Wraith(scene, size);
    this.masked = laps(wd) > 0;
    if (wd.mode !== 'lett')
      for (const [kind, k] of GUISE)
        this.twins.push(this.masked ? new Wraith(scene, size, kind, k) : new Wraith(scene, size));
    this.ring = new THREE.Mesh(
      (hoop ??= new THREE.PlaneGeometry(2.5, 2.5)),
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uK: { value: 0 }, uFade: { value: 0 }, uR: { value: 1 } },
        vertexShader:
          'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vQ; uniform float uK, uFade, uR; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
        void main() { float r = length(vQ), h = 0.050 / uR, d = h - abs(r - 1.03), an = fract(atan(vQ.x, vQ.y) / 6.2831853), k = crisp(d); if (k < 0.01) discard; vec3 c = mix(vec3(0.030, 0.010, 0.060), mix(vec3(1.0, 0.42, 0.04), vec3(1.0, 0.86, 0.36), uK), crisp(d - 0.016 / uR) * step(an, uK)); gl_FragColor = vec4(c, k * uFade * mix(0.55, 1.0, step(an, uK)));
        #include <colorspace_fragment>
        }`,
      }),
    );
    this.ring.renderOrder = 8;
    this.ring.frustumCulled = false;
    this.ring.visible = false;
    scene.add(this.ring);
  }
  /** Food has gone right through one of them. */
  ripple(id: number, x: number, y: number): void {
    let best: Wraith | null = this.real;
    if (!id) {
      best = null;
      let d = 9;
      for (const q of this.twins) {
        const l = q.at.distanceTo(w.set(x, y, q.at.z));
        if (q.p.group.visible && l < d) {
          d = l;
          best = q;
        }
      }
    }
    if (best) {
      best.jolt = 1;
      best.p.jig.kick(6);
    }
  }
  /** He has got it round him again (or for the first time). */
  gather(a: Actor, bits: Bits): void {
    const r = this.real;
    if (r.u.uFlat.value > 0.5 && r.p.group.visible) {
      this.from.copy(r.p.group.position).sub(v.set(a.x, a.y, a.z));
      this.mix = 1;
    } else {
      this.mix = 0;
      r.grow.x = 0.35;
      r.grow.v = 0;
    }
    bits.puff(v.set(a.x, a.y, a.z + 0.1), 9, SMOKE, 0.34, 1.6, { life: 0.6 });
    this.full = 0;
  }
  /** The light has got him. */
  burst(x: number, y: number, z: number, bits: Bits): void {
    const p = V(x, y, z + 0.2);
    this.real.grow.x = 0;
    this.real.grow.v = 0;
    this.real.p.group.visible = false;
    this.flash = 1;
    for (const q of this.twins)
      if (q.p.group.visible) {
        bits.puff(q.at, 6, SMOKE, 0.34, 1.6, { life: 0.6 });
        q.grow.x = q.grow.v = 0;
        q.p.group.visible = false;
      }
    // Tatters fly to all sides, and leave the middle clear: that is where he is.
    for (let i = 0; i < 15; i++) {
      const an = ((i + fx.f(-0.3, 0.3)) / 15) * TAU,
        c = Math.cos(an),
        q = Math.sin(an),
        sp = fx.f(4.2, 7.0);
      bits.add(
        2,
        p.x + c * 0.75,
        p.y + q * 0.85,
        p.z,
        c * sp,
        q * sp,
        0,
        fx.f(0.2, 0.36),
        fx.f(0.32, 0.55),
        i % 4 ? SMOKE : '#6a55c4',
        { drag: 3.2, spin: fx.f(-3, 3), grow: 0.6 },
      );
    }
    bits.burst(p, 0.95, '#ffe28a', 0.18);
    bits.dashes(p, 14, '#cfc2ff', 0.9, 11, 0.07);
    bits.ring(p, 2.3, '#cfc2ff', 0.42, 0.9);
    bits.sparks(p, 14, '#ffd27a', 7, 0.05);
  }
  fake(x: number, y: number, z: number, bits: Bits): void {
    bits.puff(v.set(x, y, z + 0.1), 11, SMOKE, 0.42, 2.8, { life: 0.7 });
    bits.ring(v, 1.3, '#8f7be0', 0.32, 0.6);
  }

  /** For the graphics card to meet it before the doors open. */
  show(): void {
    this.real.p.group.visible = this.ring.visible = true;
  }
  update(dt: number, wd: World, a: Actor | undefined, vw: ActorView | undefined, s: Sight): void {
    this.t += dt;
    const t = this.t,
      r = this.real,
      p = r.p,
      on = !!a && !a.ko;
    this.gutter = damp(this.gutter, 0, 5, dt);
    if (this.mix > 0) this.mix = Math.max(0, this.mix - dt / 0.7);
    if (on && a.phase === 'shade') this.lurk(dt, wd, a, s);
    else if (on && a.phase === 'tiptoe') this.loom(dt, a, vw);
    else if (on && a.phase === 'bare' && wd.show <= 0) this.close(dt, a, s.bits);
    else p.group.visible = false;
    // ---- those with nobody in them
    const l = on && a.phase === 'shade' ? a.plot!.twins : [];
    for (const [i, q] of this.twins.entries()) {
      const o = l[i];
      if (!o) {
        q.p.group.visible = false;
        q.grow.x = q.grow.v = 0;
        continue;
      }
      if (o.gone > 0) {
        q.p.group.visible = false;
        q.grow.x = q.grow.v = 0;
        q.at.set(o.x, o.y, -0.9);
        continue;
      }
      const vx = dt > 0 ? (o.x - q.at.x) / dt : 0,
        vy = dt > 0 ? (o.y - q.at.y) / dt : 0,
        fast = Math.hypot(vx, vy) > 9;
      q.float(t, fast ? 0 : vx, fast ? 0 : vy);
      q.grow.to = 1;
      q.p.gaze.set(clamp((wd.beam.x - o.x) * 0.3, -0.8, 0.8), clamp((wd.beam.y - o.y) * 0.3, -0.8, 0.8), 0.9);
      const f: FaceName = o.burn > 0 ? 'blind' : this.masked ? 'smug' : 'glad';
      q.live(dt, o.x, o.y, -0.9, a!.size * BIG * 0.8 * q.k, o.burn > 0, o.burn, f, this.masked ? 1 : 0);
    }
    const k = on && a.phase === 'shade' ? a.plot!.burn : 0;
    this.full = k > this.full ? k : damp(this.full, k, 14, dt);
    this.flash = Math.max(0, this.flash - dt / 0.28);
  }
  /** The ring goes where the lamp is. */
  round(L: Lights): void {
    const S = L.spot,
      R = this.ring,
      u = R.material.uniforms,
      big = this.flash > 0;
    R.visible = S.r > 0.1 && (this.full > 0.02 || big);
    if (R.visible) {
      R.position.set(S.x, S.y, S.z);
      R.scale.setScalar(S.r * (big ? 1 + 0.22 * ease.out(1 - this.flash) : 1));
      u.uK!.value = big ? 1 : this.full;
      u.uFade!.value = big ? this.flash : clamp(this.full * 8);
      u.uR!.value = Math.max(0.3, S.r);
    }
  }
  /** He is still on his way in, and it lies behind him, as a shadow should; but it grows, and it is not he who opens its eyes. */
  private loom(dt: number, a: Actor, vw: ActorView | undefined): void {
    const r = this.real,
      p = r.p,
      g = a.plot!,
      sneak = g.now === 'sneak',
      q = sneak ? clamp(g.t / 2.0) : 1,
      on = sneak ? 0 : clamp(g.t / 1.3),
      wake = smooth(0.16, 0.34, on),
      k = a.size * (lerp(1.15, 2.55, ease.io(q)) + 0.45 * smooth(0.55, 1, on));
    if (!vw) return;
    r.grow.x = r.grow.to = 1;
    r.u.uFlat.value = 1;
    r.u.uAlpha.value = 0.5 * smooth(0.02, 0.35, q);
    const m = vw.p;
    p.walk = m.walk;
    p.yaw.to = m.yaw.to;
    p.lean.to = m.lean.to;
    p.nod.to = m.nod.to;
    p.headNod.to = m.headNod.to;
    p.headTilt.to = lerp(m.headTilt.to, -0.1, wake);
    p.dangle = m.dangle;
    p.vel.copy(m.vel);
    p.gaze.set(0, 0, 1);
    for (const i of [0, 1]) p.arms[i]!.goal.copy(m.arms[i]!.goal);
    if (wake > 0)
      for (const i of [0, 1]) {
        const s = i ? -1 : 1;
        v.set(s * (0.6 + 0.05 * Math.sin(this.t * 3)), 0.4 + 0.05 * Math.sin(this.t * 4 + i), 0.3);
        p.arms[i]!.goal.lerp(p.toBody(v), wake);
      }
    r.live(dt, a.x * 1.1, 0.6 * k + 0.1, -2.7, k, false, 0, wake > 0 ? 'smug' : null, 0);
  }
  /** Out of the dark, and after the buns. */
  private lurk(dt: number, wd: World, a: Actor, s: Sight): void {
    const r = this.real,
      p = r.p,
      g = a.plot!,
      t = this.t,
      k = a.size * BIG,
      on = g.z <= 0 && wd.lights(a),
      over = wd.state === 'over',
      B = wd.beam;
    r.grow.to = 1;
    r.u.uFlat.value = 0;
    r.u.uAlpha.value = 1;
    r.float(t, a.vx, a.vy);
    let f: FaceName = over || a.face === 'laugh' ? 'laugh' : 'smug',
      x = a.x,
      y = a.y + 0.05 * Math.sin(t * 1.9);
    const z = a.z;
    if (this.mix > 0) {
      const m = ease.io(this.mix);
      x += this.from.x * m;
      y += this.from.y * m;
    }
    // It keeps an eye on the lamp when that is near, and otherwise on what it is after.
    const near = Math.hypot(B.x - a.x, B.y - a.y) < 2.8;
    p.gaze.set(
      clamp(((near ? B.x : s.plate.x) - a.x) * 0.35, -0.85, 0.85),
      clamp(((near ? B.y : s.plate.y) - a.y) * 0.35, -0.75, 0.75),
      0.8,
    );
    const reach = g.now === 'snatch' ? 1 : g.now === 'creep' ? smooth(0.3, 0.95, g.t / g.T) : 0;
    if (reach > 0) {
      const px = clamp((s.plate.x - x) / k, -1.1, 1.1),
        py = clamp((s.plate.y + 0.22 - y) / k, -1.2, 0.5),
        grab = g.now === 'snatch' ? smooth(0.1, 0.8, g.t / g.T) : 0;
      for (const i of [0, 1]) {
        const q = i ? -1 : 1;
        r.goal(
          i,
          lerp(q * 0.56, px + q * lerp(0.26, 0.1, grab), reach),
          lerp(0.3, py + 0.1 * (1 - grab) * Math.sin(t * 10 + i * 2.4), reach),
          0.5,
          0.5 * Math.sin(t * 12 + i),
        );
      }
      p.nod.to = 0.22 * reach;
      p.headNod.to = 0.22 * reach;
      f = 'laugh';
      this.gutter = Math.max(this.gutter, reach);
    }
    if (g.now === 'carry') {
      for (const i of [0, 1]) r.goal(i, (i ? -1 : 1) * 0.17, 0.62 + 0.03 * Math.sin(t * 8), 0.42);
      p.headTilt.to = 0.16 * Math.sin(t * 6);
      p.headNod.to = -0.1;
      f = 'laugh';
      this.gutter = Math.max(this.gutter, 1 - clamp((g.t / g.T) * 2));
    }
    if (a.gag === 'laugh' || over) {
      const q = Math.sin(t * 23);
      p.nod.to = -0.14 + 0.05 * q;
      p.headTilt.to = 0.1 * q;
      if (dt > 0) p.squash.kick(q * 24 * dt);
      f = 'laugh';
    } else if (a.gag === 'yum') {
      const q = Math.sin(t * 17);
      for (const i of [0, 1]) r.goal(i, (i ? -1 : 1) * 0.13, -0.08 + 0.03 * q, 0.5);
      f = q > 0 ? 'glad' : 'smug';
    }
    if (on) {
      for (const i of [0, 1])
        if (!a.bun && reach <= 0)
          r.goal(i, (i ? -1 : 1) * 0.17, 0.2 + 0.03 * Math.sin(t * 31 + i), 0.5, i ? -0.4 : 0.4);
      p.lean.to += clamp((B.x - a.x) * 0.25, -0.25, 0.25);
      f = 'blind';
      if (fx.chance(dt * (10 + 26 * g.burn))) {
        const an = fx.f(TAU),
          rr = a.size * BIG * 0.42;
        s.bits.puff(
          v.set(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 1.1, z + 0.3),
          1,
          SMOKE,
          0.15 + 0.1 * g.burn,
          1.3,
          { up: 1.2, life: 0.6 },
        );
      }
    }
    r.live(dt, x, y, z, k, on, g.burn, f, 1);
    if (a.bun && !this.bun) {
      const b = (this.bun = propMesh('bolle', false, p.look));
      (b.material as THREE.ShaderMaterial).uniforms.uOwn!.value = 0.62;
      p.group.add(b);
      p.squash.kick(5);
    } else if (!a.bun && this.bun) {
      this.bun.removeFromParent();
      drop(this.bun.material as THREE.Material);
      this.bun = null;
    }
    if (this.bun) {
      this.bun.position.set(0, 0.68 + 0.03 * Math.sin(t * 8), 0.5);
      this.bun.rotation.set(0.42, 0, 0.12 * Math.sin(t * 7));
      this.bun.scale.setScalar(1.05 / k);
    }
  }
  /** Bare, but not for long: the dark draws together round him. */
  private close(dt: number, a: Actor, bits: Bits): void {
    const g = a.plot!,
      q = smooth(g.T - 0.6, g.T, g.t),
      r = this.real,
      p = r.p;
    if (q <= 0) {
      p.group.visible = false;
      return;
    }
    r.grow.x = r.grow.to = 1;
    r.u.uFlat.value = 1;
    r.u.uAlpha.value = 0.55 * q;
    r.float(this.t, 0, 0);
    r.live(dt, a.x, a.y, a.z - 0.4, a.size * BIG * lerp(1.5, 1, q), false, 0, null, 0);
    if (fx.chance(dt * 34)) {
      const an = fx.f(TAU),
        rr = fx.f(1.0, 1.5),
        T = 0.34;
      bits.add(
        2,
        a.x + Math.cos(an) * rr,
        a.y + Math.sin(an) * rr,
        a.z + 0.2,
        (-Math.cos(an) * rr) / T,
        (-Math.sin(an) * rr) / T,
        0,
        fx.f(0.16, 0.26),
        T,
        SMOKE,
        { grow: 0.4, spin: fx.f(-2, 2) },
      );
    }
  }
  dispose(): void {
    this.real.dispose();
    for (const q of this.twins) q.dispose();
    this.ring.removeFromParent();
    drop(this.ring.material);
  }
}
