import * as THREE from 'three';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import { FaceName, FACES, Puppet } from '../actors/puppet';
import { clamp, ease, fx, hump, lerp } from '../core/math';
import { BLESS, COMING } from '../ui/chat';
import { shout, two } from '../ui/text';
import { propMesh } from './food';
import type { House } from './forestage';

type Spot = 'gap' | 'top' | 'side' | 'pit';
/** Who may turn up where. */
const WHO: Record<Spot, readonly Creature[]> = {
  gap: ['lodden', 'dusk', 'abra', 'lodden'],
  top: ['flaks'],
  side: ['slenga', 'lodden', 'klump'],
  pit: ['prikk', 'gele', 'lodden'],
};
/** All of them: these must be able to speak while the house is waiting. */
export const GUESTS: readonly Creature[] = [
  ...new Set(['lodden', 'prikk', 'klump', ...Object.values(WHO).flat()] as const),
];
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
  /** What it has to say, if anything; when that was said, and so long its lips move. */ line: string | null;
  lips: number;
  /** So many bites taken. */ bites: number;
}
/** Somebody who walks about behind the curtain: all one sees is a bulge. */
interface Passer {
  t: number;
  side: number;
  kind: Creature;
  steps: number;
  /** He has drawn his breath. */ line: boolean;
  /** Hit from the front, or done sneezing: off he goes (since when). */ off: number;
  sneezed: boolean;
}
/** When he stops, and when it comes; how fast he gets away. */
const STOP = 1.7,
  SNEEZE = 3.05,
  RUN = 5.2;
/** So much of the time somebody has something to say. */
const TALKS = 0.7,
  /** So long after it has shown its nose. */ SAY = 0.7;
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
  private passer: Passer | null = null;
  /** After how many guests he comes, and what the next guest says whatever happens. */ private turns = 1;
  private must: string | null = null;
  /** Something for this one to say. */ remark: (k: Creature) => string = () => '';
  /** A sneeze that is felt all over the house (where it came from). */ onSneeze: (x: number) => void = () => {};
  constructor(private h: House) {}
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
    for (const q of [this.g, this.g2]) {
      q?.p.dispose();
      q?.bun?.removeFromParent();
    }
    this.g = this.g2 = this.passer = this.must = null;
    this.turns = 1;
    const c = this.h.curtain;
    c.who.w = 0;
    c.open.to = Math.min(c.open.to, 0);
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
    if (this.must && spot === 'top') spot = 'pit';
    const kind = fx.pick(WHO[spot]),
      r = CAST[kind],
      p = new Puppet(kind, fx.pick(r.suits), r.size);
    this.h.scene.add(p.group);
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
      line: null,
      lips: 0,
      bites: 0,
    };
    // (Upside down, up among the letters, there is no room for words.)
    if (!this.buns && spot !== 'top') {
      q.line = this.must ?? (fx.chance(TALKS) ? this.remark(kind) : null);
      this.must = null;
      if (q.line) q.stay = Math.max(q.stay, SAY + 1.5 + 0.055 * q.line.length);
    }
    if (this.buns) {
      q.bun = propMesh('bolle');
      q.bun.scale.setScalar(0.9);
      this.h.scene.add(q.bun);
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
  /** Something soft lands on the curtain: is there somebody behind it just there? */
  poke(x: number, y: number): boolean {
    const q = this.passer;
    if (!q || q.off || Math.abs(x - this.h.curtain.who.x) > 0.85 || y > 2.9) return false;
    q.off = q.t;
    this.h.snd.say(q.kind, 'ouch', x, 0.9);
    this.h.talk(x, 2.7, 1.5, shout('ouch'), -23);
    return true;
  }
  who(): { kind: Creature; spot: Spot; x: number; y: number; z: number; at: number }[] {
    return [this.g, this.g2]
      .filter((q): q is Guest => !!q)
      .map((q) => {
        const { x, y, z } = q.p.group.position;
        return { kind: q.kind, spot: q.spot, x, y, z, at: q.t };
      });
  }
  update(dt: number, aimX: number, aimY: number, aiming: boolean): void {
    this.t += dt;
    if (this.on && !this.g && !this.passer && (this.wait -= dt) < 0) {
      if (this.buns || this.turns-- > 0) this.g = this.next(false);
      else {
        this.turns = 3 + fx.i(2);
        this.passer = { t: 0, side: fx.sign(), kind: fx.pick(WHO.side), steps: 0, line: false, off: 0, sneezed: false };
      }
      this.wait = fx.f(0.5, 1.1);
    }
    if (this.passer) this.pass(this.passer, dt);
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
    if (this.on || gap > 0) this.h.curtain.open.to = gap * 0.2;
  }
  /** Somebody walks in behind the curtain, stops, … and sneezes, so that the whole house feels it. Then he gets away. */
  private pass(q: Passer, dt: number): void {
    const { h } = this,
      { who } = h.curtain;
    q.t += dt;
    if (!this.on && !q.off) q.off = q.t;
    const t = q.t,
      at = 0.95 * q.side;
    let x = lerp(3.7 * q.side, at, Math.min(1, t / STOP)),
      w = 1,
      go = t < STOP;
    if (t > STOP) {
      // He holds his breath: less and less of him, and then all of it at once.
      const k = clamp((t - STOP) / (SNEEZE - STOP)),
        a = t - SNEEZE;
      x = at + 0.05 * k * Math.sin(t * 34);
      w = a < 0 ? 1 - 0.62 * k * k : 1 + 1.5 * Math.exp(-a * 7) * Math.cos(a * 16);
    }
    if (!q.sneezed && !q.off && t > STOP + 0.25 && !q.line) {
      q.line = true;
      h.snd.say(q.kind, 'sniff', x, 0.5);
      h.talk(x + 0.3, 3.0, 1.5, two(COMING), -23);
    }
    if (!q.sneezed && !q.off && t > SNEEZE) {
      q.sneezed = true;
      this.must = two(BLESS);
      this.wait = 0.55;
      h.snd.say(q.kind, 'sneeze', x, 1);
      h.snd.make('drape', { gain: 0.5, x });
      h.cry(x, 3.1, 1.6, shout('sneeze'), 200);
      h.bits.puff(v.set(x, 1.7, 1.7), 7, '#fff4e4', 0.3, 2.4, { life: 0.5 });
      for (const [dx, y] of [
        [0, 1.6],
        [-0.8, 3.6],
        [0.9, 5.4],
      ] as const)
        h.curtain.hit(x + dx, y, 1.5 - y * 0.12);
      h.bits.dust(v.set(x, 0.15, 1.5), 0.9, 12, 0.3, 3.2, '#e9cfa6');
      this.onSneeze(x);
    }
    if (q.sneezed && !q.off && t > SNEEZE + 0.75) q.off = t;
    if (q.off) {
      const a = t - q.off;
      x = (Math.abs(who.x) > 3.6 ? who.x : at) + q.side * Math.max(0, a - 0.18) * RUN;
      w = 1;
      go = a > 0.18;
      if (Math.abs(x) > 4.1) {
        this.passer = null;
        who.w = 0;
        return;
      }
    }
    // On his toes.
    const f = q.off ? 9 : 3.4,
      n = Math.floor(t * f);
    if (go && n !== q.steps) {
      q.steps = n;
      h.snd.play('thud', { x, gain: 0.1, rate: 1.5 + 0.1 * (n % 2), gap: 60 });
    }
    who.set(x, 1.25 + (go ? 0.1 * Math.abs(Math.sin(t * f * Math.PI)) : 0), 0.62, w * clamp(t / 0.3));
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
      // They have the last bun, and it is a very good one.
      if (Math.floor(t / 0.9) !== q.bites && t < q.stay) {
        q.bites = Math.floor(t / 0.9);
        if (m) this.h.snd.say(q.kind, 'laugh', x, 0.45);
        else this.h.snd.make('munch', { gain: 0.45, x, gap: 300 });
      }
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
    if (q.line && t > SAY && q.duck <= 0) {
      const top = (q.spot === 'pit' ? 0.75 : 1) * (p.ex.top ?? 0.6) * p.size + 0.1;
      this.h.talk(
        x + (q.spot === 'gap' ? 0.4 : -0.35 * s),
        y + top + (q.spot === 'gap' ? 0.35 : 0),
        z,
        q.line,
        q === this.g ? -21 : -22,
        700,
      );
      this.h.snd.say(q.kind, 'chat', x, 0.6);
      q.lips = 0.5 + 0.035 * q.line.length;
      q.line = null;
    }
    const f = FACES[t < 0.4 ? 'wow' : q.mood];
    if (q.lips > 0 && q.duck <= 0) {
      q.lips -= dt;
      p.feel({ ...f, tongue: 0, open: 0.35 + 0.6 * Math.abs(Math.sin(t * 15)), smile: f.smile * 0.6 });
    } else p.feel(f);
    p.update(dt);
    return open;
  }
}
