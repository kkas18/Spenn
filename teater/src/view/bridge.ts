import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, fx, Spring } from '../core/math';
import { Cut, P2, paintMaterial, saw, soft } from '../gfx/boards';
import { disc, hard, marks, rect, star, stick, stroke } from '../gfx/shapes';
import { BRIDGE } from '../sim/place';
import type { Actor } from '../sim/types';
import type { World } from '../sim/world';
import { ActorView, air, knot } from './actor';

import { RopeView, Strand } from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V(),
  w = V(),
  GOLD = '#ffc53a',
  AMBER = '#d97f22',
  CREAM = '#fff1d6';
const { low: LOW, high: HIGH, wide: WIDE } = BRIDGE;
let booth: THREE.BufferGeometry | null = null,
  bars: THREE.BufferGeometry | null = null;

/** A puppet booth without a floor to stand on: a dark cloth with stars, two poles, and a painted board with a gilded rail. */
function boothShape(): THREE.BufferGeometry {
  const back = BRIDGE.cloth,
    front = BRIDGE.board,
    fold = (x: number): THREE.Shape =>
      hard([
        [x - 0.03, HIGH - 0.4],
        [x + 0.05, HIGH - 0.4],
        [x + 0.02, 9.4],
        [x - 0.06, 9.4],
      ]),
    pole = (x: number): P2[] => Array.from({ length: 29 }, (_, i): P2 => [x, HIGH - 0.3 + i * 0.11]);
  const fringe = Array.from({ length: 11 }, (_, i): Cut => ({
    shape: soft(
      [
        [-0.165, 0.14],
        [0.165, 0.14],
        [0.13, -0.06],
        [0, -0.15],
        [-0.13, -0.06],
      ],
      4,
    ),
    x: (i - 5) * 0.342,
    y: LOW + 0.1,
    z: front - 0.012,
    top: i % 2 ? CREAM : '#ff7a63',
    low: i % 2 ? '#f0cf9e' : '#d2463f',
    line: 0.022,
  }));
  return mergeGeometries(
    [
      { shape: rect(WIDE * 2 - 0.1, 3.4, 0, HIGH - 0.4), top: '#0d3341', low: '#17606a', z: back },
      marks([-1.45, -0.98, -0.4, 0.34, 0.92, 1.5].map(fold), '#0d3a47', back + 0.01),
      marks(
        (
          [
            [-1.22, 7.42, 0.085],
            [-0.66, 8.05, 0.06],
            [0.1, 8.22, 0.075],
            [0.72, 7.98, 0.06],
            [1.24, 7.52, 0.09],
            [-1.5, 8.1, 0.05],
            [1.56, 8.16, 0.055],
            [-1.6, 6.95, 0.05],
            [1.62, 6.92, 0.05],
          ] as const
        ).map(([x, y, r], i) => star(r, x, y, i * 0.4)),
        '#f2b63c',
        back + 0.02,
      ),
      ...[-1, 1].flatMap((s) => stick(pole(s * (WIDE - 0.09)), 0.075, back + 0.16, CREAM, '#efc9a0', '#e2493f', 3)),
      ...fringe,
      {
        shape: soft(
          [
            [-WIDE + 0.02, LOW + 0.16],
            [-WIDE + 0.1, HIGH - 0.06],
            [0, HIGH - 0.03],
            [WIDE - 0.1, HIGH - 0.06],
            [WIDE - 0.02, LOW + 0.16],
            [WIDE - 0.1, LOW + 0.1],
            [0, LOW + 0.085],
            [-WIDE + 0.1, LOW + 0.1],
          ],
          4,
        ),
        top: '#2a9f98',
        low: '#125a63',
        z: front,
      },
      marks(
        [-1.42, -0.98, -0.54, 0.54, 0.98, 1.42].map((x, i) => star(i % 2 ? 0.075 : 0.1, x, 6.27, i * 0.3)),
        '#bfe9d8',
        front + 0.014,
      ),
      { shape: star(0.19, 0, 6.27, 0, 5, 0.5), top: GOLD, low: AMBER, z: front + 0.02, line: 0.02 },
      marks([stroke(0, 6.045, 3.3, 0.035, 0, -0.004)], '#0f4b55', front + 0.013),
      { shape: rect(WIDE * 2 + 0.06, 0.13, 0, HIGH - 0.085), top: GOLD, low: AMBER, z: front + 0.03 },
      marks(
        Array.from({ length: 11 }, (_, i) => stroke((i - 5) * 0.35, HIGH + 0.005, 0.2, 0.045, 0, 0)),
        '#fff0a8',
        front + 0.044,
      ),
      {
        shape: [disc(0.125, -WIDE - 0.02, HIGH - 0.02, 22), disc(0.125, WIDE + 0.02, HIGH - 0.02, 22)],
        top: GOLD,
        low: AMBER,
        z: front + 0.04,
      },
      {
        shape: [disc(0.055, -WIDE - 0.02, HIGH - 0.02, 14), disc(0.055, WIDE + 0.02, HIGH - 0.02, 14)],
        top: '#ff5a6e',
        z: front + 0.055,
        line: 0.014,
      },
    ].map(saw),
  );
}
/** What he holds a doll by: two sticks across each other, a thread from every end. */
const barShape = (): THREE.BufferGeometry =>
  mergeGeometries(
    [
      {
        shape: soft(
          [
            [-0.045, -0.07],
            [0.045, -0.07],
            [0.06, 0.5],
            [0, 0.55],
            [-0.06, 0.5],
          ],
          4,
        ),
        top: '#ffd79a',
        low: '#c07f42',
        z: -0.01,
        line: 0.022,
      },
      {
        shape: soft(
          [
            [-0.35, -0.035],
            [0, -0.055],
            [0.35, -0.035],
            [0.37, 0.02],
            [0.33, 0.055],
            [0, 0.045],
            [-0.33, 0.055],
            [-0.37, 0.02],
          ],
          4,
        ),
        top: '#ffcf8a',
        low: '#b36f38',
        line: 0.022,
      },
      {
        shape: [disc(0.034, 0, 0, 12), disc(0.026, -0.31, 0.012, 10), disc(0.026, 0.31, 0.012, 10)],
        top: '#e2493f',
        z: 0.012,
        line: 0.01,
      },
    ].map(saw),
  );

/** One doll's cross, and its three threads: to the ring on its cap and to both hands. */
class Rig {
  readonly cross = new THREE.Mesh((bars ??= barShape()), paintMaterial());
  readonly lines: Strand[];
  private tilt = new Spring(0, 130, 5);
  private bow = new Spring(0, 70, 5);
  private k = 0;
  private lift = 0;
  private lost = 0;
  private vel = V();
  private ends = [V(), V(), V()];
  /** Where a hand holds it. */ readonly grip = V();
  held = false;
  gone = false;
  constructor(scene: THREE.Object3D) {
    this.lines = [0.021, 0.014, 0.014].map((r) => {
      const s = new Strand(CREAM, r, false);
      s.u.uLine.value = 0.013;
      scene.add(s.mesh);
      return s;
    });
    this.cross.castShadow = false;
    scene.add(this.cross);
  }
  pluck(k: number): void {
    this.bow.kick(k);
    this.tilt.kick(k * 0.8);
  }
  live(dt: number, o: Actor, vw: ActorView | undefined, up: number, t: number): void {
    const R = o.rope!,
      d = o.doll!,
      busy = d.job === 'down' || d.job === 'take' || d.job === 'up';
    this.k = damp(this.k, 1, 13, dt);
    this.tilt.to =
      o.frozen > 0 ? 0 : busy ? 0.34 * Math.sin(t * 9.5) : (this.held ? 0.15 : 0.05) * Math.sin(t * 5 + o.id);
    this.lift = damp(this.lift, busy && this.held ? 0.16 + 0.1 * Math.sin(t * 9.5 + 1) : 0, 14, dt);
    const a = this.tilt.step(dt),
      b = this.bow.step(dt, -R.om * 0.06),
      c = Math.cos(a),
      s = Math.sin(a),
      x = R.ax,
      y = BRIDGE.cross + up + this.lift,
      z = BRIDGE.front + 0.05;
    this.cross.position.set(x, y, z);
    this.cross.rotation.z = a;
    this.cross.scale.setScalar(this.k);
    this.grip.set(x - s * 0.47, y + c * 0.47, z);
    const h = knot(o),
      top = v.set(o.x - Math.sin(R.th) * h, o.y + Math.cos(R.th) * h, o.z - 0.02).y,
      on = top < y - 0.12;
    this.lines.forEach((l, i) => {
      const e = i === 0 ? 0 : i === 1 ? 0.31 : -0.31,
        u = l.u;
      l.mesh.visible = on;
      if (!on) return;
      u.uA.value.set(x + c * e, y + s * e - 0.03, z - 0.02);
      if (i === 0) u.uC.value.copy(v);
      else {
        const hand = vw?.p.bones[i === 1 ? 'handL' : 'handR'];
        if (hand) hand.getWorldPosition(u.uC.value).z = o.z - 0.02;
        else u.uC.value.copy(v);
      }
      u.uB.value.copy(u.uA.value).lerp(u.uC.value, 0.5);
      u.uB.value.x += b * (i ? 1.3 : 1);
      u.uFar.value = air(o.z) * 0.6;
      this.ends[i]!.copy(u.uC.value);
    });
  }
  /** Shot off at this height: what is left curls up to the cross, and that is dropped. */
  snap(y: number, dir: number): void {
    if (this.lost > 0) return;
    this.lost = 1e-3;
    this.vel.set(dir * fx.f(0.8, 1.8), 3.2, 0.5);
    this.bow.kick(fx.f(-4, 4));
    for (const [i, l] of this.lines.entries())
      if (this.ends[i]!.y < y)
        l.u.uC.value.lerpVectors(
          l.u.uA.value,
          this.ends[i]!,
          clamp((l.u.uA.value.y - y) / Math.max(0.1, l.u.uA.value.y - this.ends[i]!.y)),
        );
  }
  get cut(): boolean {
    return this.lost > 0;
  }
  fall(dt: number): void {
    this.lost += dt;
    const c = this.cross,
      q = clamp(this.lost / 0.3),
      b = this.bow.step(dt, 0);
    this.lines.forEach((l, i) => {
      const e = i === 0 ? 0 : i === 1 ? 0.31 : -0.31,
        u = l.u;
      l.mesh.visible = q < 1;
      const r = c.rotation.z;
      u.uA.value.set(c.position.x + Math.cos(r) * e, c.position.y + Math.sin(r) * e, c.position.z);
      u.uC.value.lerp(u.uA.value, 1 - Math.exp(-dt * 11));
      u.uC.value.x += Math.sin(this.lost * 40 + i * 2) * dt * 1.6;
      u.uB.value.copy(u.uA.value).lerp(u.uC.value, 0.5).x += b;
    });
    if (this.lost > 0.1) {
      this.vel.y -= 17 * dt;
      c.position.addScaledVector(this.vel, dt);
      c.rotation.z -= this.vel.x * 5 * dt;
    }
    if (c.position.y < 0.12 && this.vel.y < 0) {
      this.vel.y *= -0.35;
      this.vel.x *= 0.6;
      c.position.y = 0.12;
    }
    const k = clamp((1.75 - this.lost) / 0.25);
    c.scale.setScalar(this.k * k);
    if (k <= 0) this.gone = true;
  }
  dispose(): void {
    this.cross.removeFromParent();
    for (const l of this.lines) l.dispose();
  }
}

/** Snorre's bridge with all that hangs from it. */
export class BridgeView {
  readonly group = new THREE.Group();
  private rigs = new Map<number, Rig>();
  private loose: Rig[] = [];
  private rock = new Spring(0, 46, 3.2);
  private dip = new Spring(0, 90, 5);
  private leash: RopeView;
  private t = 0;
  private away = 0;
  private up = 9;
  /** Where each of his four hands has something to hold (arms as in the puppet: left, right, and the lower pair). */ readonly hands: (THREE.Vector3 | null)[] =
    [null, null, null, null];
  /** The doll he is busy with. */ busy: Actor | null = null;
  constructor(private scene: THREE.Object3D) {
    const m = new THREE.Mesh((booth ??= boothShape()), paintMaterial());
    m.castShadow = true;
    m.receiveShadow = true;
    this.group.add(m);
    scene.add(this.group);
    this.leash = new RopeView(CREAM, 0.036, air(BRIDGE.front));
    this.leash.mesh.visible = false;
    scene.add(this.leash.mesh);
  }
  /** Something heavy happens to it, on this side. */
  jolt(k: number, x = 0): void {
    this.dip.kick(-k * 0.5);
    this.rock.kick(-x * k * 0.4);
  }
  snap(id: number, y: number, dir: number): void {
    const r = this.rigs.get(id);
    if (!r) return;
    this.rigs.delete(id);
    r.snap(y, dir || fx.f(-1, 1));
    this.loose.push(r);
    this.jolt(1.4, r.cross.position.x);
  }
  pluck(id: number, k: number): void {
    this.rigs.get(id)?.pluck(k);
  }
  update(dt: number, wd: World, views: Map<number, ActorView>): void {
    this.t += dt;
    const a = wd.actors.find((o) => o.kind === 'snorre'),
      on = !!a && !a.ko;
    this.away = on ? 0 : this.away + dt;
    if (on) this.up = a.plot!.y;
    else if (this.away > 0.55) this.up += dt * (1 + (this.away - 0.55) * 9);
    const y = this.up + this.dip.step(dt, 0) * 0.1,
      r = this.rock.step(dt, 0) * 0.018;
    this.group.position.set(0, y, 0);
    this.group.rotation.z = r;
    this.group.visible = this.up < 4.6;
    this.busy = null;
    for (const o of wd.actors)
      if (o.doll && !o.ko && o.id > 0) {
        let g = this.rigs.get(o.id);
        if (!g) {
          g = new Rig(this.scene);
          this.rigs.set(o.id, g);
        }
        g.live(dt, o, views.get(o.id), y, this.t);
        if (o.doll.job !== 'hang' && o.doll.job !== 'come' && (!this.busy || o.bun)) this.busy = o;
      }
    for (const [id, g] of this.rigs)
      if (!wd.actors.some((o) => o.id === id && !o.ko)) {
        this.rigs.delete(id);
        g.snap(g.cross.position.y - 0.5, fx.f(-1, 1));
        this.loose.push(g);
      }
    this.loose = this.loose.filter((g) => {
      g.fall(dt);
      if (g.gone) g.dispose();
      return !g.gone;
    });
    // Every hand takes the nearest cross on its side; the one he is busy with gets two.
    this.hands.fill(null);
    if (on && a.phase === 'bridge' && a.plot!.now === 'dolls') {
      const l = wd.actors
        .filter((o) => this.rigs.has(o.id) && Math.abs(o.rope!.ax - a.x) < 1.16 && o.doll!.job !== 'come')
        .sort(
          (p, q) =>
            Number(q === this.busy) - Number(p === this.busy) ||
            Math.abs(p.rope!.ax - a.x) - Math.abs(q.rope!.ax - a.x),
        );
      for (const g of this.rigs.values()) g.held = false;
      const take = (o: Actor, i: number): void => {
        const g = this.rigs.get(o.id)!;
        g.held = true;
        this.hands[i] = g.grip;
      };
      for (const o of l) {
        const s = o.rope!.ax >= a.x ? 0 : 1,
          free = [s, s + 2, 1 - s, 3 - s].filter((i) => !this.hands[i]);
        if (free[0] !== undefined) take(o, free[0]);
        if (o === this.busy && !this.hands[1 - s]) take(o, 1 - s);
      }
    }
    const hung = on && a.phase === 'dangle' && a.y < BRIDGE.low - 0.4,
      foot = hung ? views.get(a.id)?.p.bones[a.side > 0 ? 'footL' : 'footR'] : undefined;
    this.leash.mesh.visible = !!foot || (this.leash.loose && !this.leash.gone);
    if (foot) {
      const f = foot.getWorldPosition(w);
      this.leash.set(
        v.set(a!.rope!.ax, LOW + 0.12 + y, BRIDGE.front - 0.06),
        V(f.x, f.y, a!.z - 0.03),
        a!.rope!.om,
        dt,
      );
    } else if (this.leash.loose) this.leash.update(dt);
    else if (a?.ko && this.away < 0.1 && a.phase === 'fall') {
      this.leash.letGo();
    }
  }
  dispose(): void {
    this.group.removeFromParent();
    for (const g of [...this.rigs.values(), ...this.loose]) g.dispose();
    this.leash.dispose();
  }
}
