import * as THREE from 'three';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import { FaceName, FACES, Puppet } from '../actors/puppet';
import { clamp, ease, fx, hump } from '../core/math';
import type { Curtain } from '../gfx/curtain';
import { propMesh } from './food';

type Spot = 'gap' | 'top' | 'side' | 'pit';
interface Guest {
  p: Puppet;
  spot: Spot;
  side: number;
  t: number;
  stay: number;
  duck: number;
  bun: THREE.Mesh | null;
  mood: FaceName;
  kind: Creature;
  y: number;
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V();

/** Those who cannot wait: noses between the curtains, round the corner, over
 *  the edge, while the house is waiting. */
export class Peek {
  private g: Guest | null = null;
  private g2: Guest | null = null;
  private wait = 0.9;
  private order: Spot[] = [];
  on = false;
  buns = false;
  private t = 0;
  constructor(
    private scene: THREE.Object3D,
    private curtain: Curtain,
  ) {}
  start(buns = false): void {
    this.on = true;
    this.buns = buns;
    this.wait = buns ? 0.2 : 0.8;
  }
  stop(): void {
    this.on = false;
    for (const q of [this.g, this.g2])
      if (q && q.stay - q.t > 0.3) {
        q.stay = q.t + 0.05;
        q.duck = Math.max(q.duck, 0.01);
      }
  }
  clear(): void {
    this.on = false;
    this.g?.p.dispose();
    this.g2?.p.dispose();
    this.g = this.g2 = null;
    this.curtain.open.to = Math.min(this.curtain.open.to, 0);
  }
  private next(two: boolean): Guest {
    if (!this.order.length)
      this.order = (
        this.buns
          ? (['gap', 'side', 'side', 'pit'] as Spot[])
          : (['gap', 'top', 'pit', 'side', 'gap', 'side'] as Spot[])
      ).slice();
    let spot = this.order.shift()!;
    if (two && spot === 'gap') spot = 'pit';
    const kind: Creature =
      spot === 'top'
        ? 'flaks'
        : spot === 'pit'
          ? fx.pick(['prikk', 'gele', 'lodden'] as const)
          : spot === 'gap'
            ? fx.pick(['lodden', 'dusk', 'abra', 'lodden'] as const)
            : fx.pick(['slenga', 'lodden', 'klump'] as const);
    const r = CAST[kind],
      p = new Puppet(kind, fx.pick(r.suits), r.size);
    this.scene.add(p.group);
    const q: Guest = {
      p,
      spot,
      side: fx.sign(),
      t: 0,
      stay: this.buns ? fx.f(3, 4.4) : fx.f(2.4, 3.4),
      duck: 0,
      bun: null,
      mood: fx.pick(['tease', 'glad', 'smug', 'laugh'] as const),
      kind,
      y: 0,
    };
    if (this.buns) {
      q.bun = propMesh('bolle');
      q.bun.scale.setScalar(0.9);
      this.scene.add(q.bun);
      q.mood = 'laugh';
    }
    return q;
  }
  /** Food at this place: does it land on a nose? */
  hit(x: number, y: number, col: string): Creature | null {
    for (const q of [this.g, this.g2]) {
      if (!q || q.duck > 0) continue;
      const o = q.p.group.position,
        a = q.p.ex.radius ?? 0.6;
      if (Math.hypot(x - o.x, y - o.y - 0.1) < a + 0.28) {
        q.p.hitBy(v.set(x > o.x ? -1 : 1, 0, 0), 1.3);
        q.p.shine();
        q.p.splat(V(0, 0.1, a * 0.95), 0.36, col);
        q.duck = 0.01;
        q.mood = 'ouch';
        q.stay = q.t + 0.55;
        return q.kind;
      }
    }
    return null;
  }
  who(): { kind: Creature; x: number; y: number; at: number }[] {
    return [this.g, this.g2]
      .filter((q): q is Guest => !!q)
      .map((q) => ({ kind: q.kind, x: q.p.group.position.x, y: q.p.group.position.y, at: q.t }));
  }
  update(dt: number, aimX: number, aimY: number, aiming: boolean): void {
    this.t += dt;
    if (this.on && !this.g && (this.wait -= dt) < 0) {
      this.g = this.next(false);
      this.wait = fx.f(0.5, 1.1);
    }
    if (this.on && this.buns && !this.g2 && this.g && this.g.t > 1.2) this.g2 = this.next(true);
    let gap = 0;
    for (const k of ['g', 'g2'] as const) {
      const q = this[k];
      if (!q) continue;
      gap = Math.max(gap, this.act(q, dt, aimX, aimY, aiming));
      if (q.t > q.stay + 0.5) {
        q.p.dispose();
        q.bun?.removeFromParent();
        this[k] = null;
      }
    }
    if (this.on || gap > 0) this.curtain.open.to = gap * 0.2;
  }
  private act(q: Guest, dt: number, aimX: number, aimY: number, aiming: boolean): number {
    q.t += dt;
    const { p, side: s } = q,
      t = q.t,
      inn = ease.back(t / 0.45),
      out = ease.in((t - q.stay) / 0.4),
      k = clamp(inn, 0, 1.15) * (1 - out),
      g = p.group;
    const near = aiming && Math.hypot(aimX - g.position.x, aimY - g.position.y) < 1.2;
    if (near && q.duck <= 0 && t > 0.6) {
      q.mood = 'scared';
      q.stay = Math.min(q.stay, t + 0.6);
    }
    if (q.duck > 0) q.duck += dt;
    let rot = 0,
      x = 0,
      y = 0,
      z = 1.0,
      open = 0;
    const R = p.ex.radius ?? 0.6,
      foot = -(p.ex.foot ?? -1),
      w = Math.sin(this.t * 12);
    const goal = (i: number, gx: number, gy: number, gz: number): void => {
      const m = p.arms[i];
      if (m) m.goal.copy(p.toBody(v.set(gx, gy, gz)));
    };
    const sd = (i: number): number => p.arms[i]?.s ?? 1;
    p.walk = -1;
    p.wag = 0.7;
    p.dangle = 1;
    if (q.spot === 'gap') {
      open = k;
      x = 0.06 * Math.sin(this.t * 2);
      y = 1.12 * p.size + 0.35;
      z = 0.9 + 0.76 * k;
      rot = 0.1 * Math.sin(this.t * 1.9);
      for (const i of [0, 1]) goal(i, sd(i) * (0.46 + 0.1 * k), 0.35, 0.25);
      if (q.mood === 'tease')
        for (const i of [0, 1])
          goal(i, sd(i) * (R * 0.95 + 0.08 * Math.sin(this.t * 20)), (p.ex.top ?? 0.6) * 0.8, 0.24);
      p.nod.to = 0.12;
    } else if (q.spot === 'top') {
      x = 1.75 * s;
      y = 9.7 - 2.0 * k;
      z = 1.75;
      rot = Math.PI + 0.12 * Math.sin(this.t * 2.3);
      p.flap = this.t * 5;
      p.flapAmp = 0.35;
    } else if (q.spot === 'side') {
      x = s * (3.9 - 1.42 * k);
      y = foot * p.size + 0.05 + (q.kind === 'slenga' ? 2.6 : 0);
      z = 2.0;
      rot = s * 0.42 * k;
      for (const i of [0, 1]) goal(i, sd(i) * (R + 0.3), 0.15, 0.2);
      goal(s > 0 ? 1 : 0, -s * (R + 0.35 + 0.12 * w), 0.75 + 0.1 * w, 0.2);
      p.yaw.to = -s * 0.35;
    } else {
      x = s * 1.35;
      y = -1.0 + (0.72 + foot * 0.25) * k;
      z = 2.86;
      rot = 0.08 * Math.sin(this.t * 3);
      for (const i of [0, 1]) goal(i, sd(i) * (R + 0.12), 0.02, 0.28);
      if (q.mood !== 'scared') goal(1, sd(1) * (R + 0.35 + 0.15 * w), 0.7, 0.1);
    }
    if (q.duck > 0.1) {
      const d = ease.in((q.duck - 0.1) / 0.35);
      y -= d * (q.spot === 'pit' || q.spot === 'gap' ? 1.2 : 0);
    }
    if (q.bun) {
      const top = p.ex.top ?? 0.6;
      goal(0, sd(0) * 0.26, top + 0.2, 0.14);
      goal(1, sd(1) * 0.26, top + 0.2, 0.14);
      const m = Math.floor(t / 0.9) % 2;
      q.mood = m ? 'laugh' : 'glad';
      q.bun.position.set(x - Math.sin(rot) * (top + 0.32) * p.size, y + Math.cos(rot) * (top + 0.32) * p.size, z + 0.1);
      q.bun.rotation.set(0.42, 0, 0.16 * Math.sin(this.t * 6), 'ZXY');
      q.bun.visible = k > 0.05;
    }
    p.vel.set(0, ((y - q.y) / Math.max(dt, 1e-3)) * 0.3, 0);
    q.y = y;
    g.position.set(x, y, z);
    g.rotation.z = rot;
    p.headTilt.to = 0.18 * Math.sin(this.t * 2.7);
    p.squash.to = 1 + 0.05 * hump((t % 0.6) / 0.6);
    p.gaze.set(aiming ? (aimX - x) * 0.2 : Math.sin(this.t * 1.3) * 0.5, aiming ? (aimY - y) * 0.1 : -0.15, 1);
    if (q.spot === 'top') p.gaze.multiplyScalar(-1).setZ(1);
    p.feel(FACES[t < 0.4 ? 'wow' : q.mood]);
    p.update(dt);
    return open;
  }
}
