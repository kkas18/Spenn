import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress } from '../actors/dress';
import { fasten, model } from '../actors/models';
import { Colours, FaceName, FACES, Puppet } from '../actors/puppet';
import { clamp, damp, ease, fx, hump, lerp, smooth, Spring, TAU } from '../core/math';
import { drop } from '../gfx/keep';
import type { Bits } from '../gfx/bits';
import { Cut, paintMaterial, saw, soft } from '../gfx/boards';
import type { SetName } from '../gfx/sets';
import { disc, marks, rect, star, stroke } from '../gfx/shapes';
import { Look, makeLook, skinMaterial, splat } from '../gfx/skin';
import type { Actor, Mode } from '../sim/types';
import { dummy } from '../sim/tricks';
import { AIR } from '../sim/world';
import { bitten, DISH, foodMesh, propMesh } from './food';
import { gloat, type Held } from './gloat';
import { iceBlock } from './ice';
import { acrobat, ball, box, diva, flight, Moment, STANDS, Stance } from './newcomers';
import { antics, Paper, RuseView } from './tricks';
import { RopeView } from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const v1 = V(),
  v2 = V(),
  v3 = V(),
  ez = V(0, 0, 1);

/** Where the hands are on the rope, above the middle (model units). */
const GRIP: Partial<Record<Actor['kind'], number>> = { gele: 0.63, kong: 0, pysen: 0.86 };
const grip = (a: Actor): number => GRIP[a.kind] ?? a.ry / a.size + 0.42;
/** So far over the middle of whoever hangs there is the end of the rope, or of the threads: a doll has a ring on its cap, and
 *  whoever is not of wood has them tied round the head. */
export const knot = (a: Actor): number =>
  dummy(a) ? a.ry + 0.1 : !a.doll ? grip(a) * a.size + 0.05 : a.kind === 'dukke' ? 0.8 * a.size : a.ry + 0.08;

const sheet = (cuts: Cut[]): THREE.BufferGeometry => mergeGeometries(cuts.map(saw));
let starGeo: THREE.BufferGeometry | null = null,
  seatGeo: THREE.BufferGeometry | null = null;
/** What the king sits on: a gilded bar with a cushion. */
const seatShape = (): THREE.BufferGeometry =>
  sheet([
    {
      shape: soft(
        [
          [-1.36, 0.1],
          [-1.42, 0.24],
          [-1.2, 0.34],
          [0, 0.36],
          [1.2, 0.34],
          [1.42, 0.24],
          [1.36, 0.1],
        ],
        5,
      ),
      top: '#d3213f',
      low: '#8f1238',
      z: -0.02,
    },
    marks(
      [-0.8, 0, 0.8].map((x) => stroke(x, 0.235, 0.05, 0.1, 0, 0)),
      '#ffc53a',
      -0.01,
    ),
    { shape: rect(3.3, 0.2, 0, -0.1), top: '#ffc53a', low: '#d97f22' },
    marks(
      Array.from({ length: 9 }, (_, i) => stroke((i - 4) * 0.36, 0, 0.2, 0.075, 0, 0)),
      '#fff0a8',
      0.01,
    ),
    { shape: [disc(0.17, -1.66, 0, 22), disc(0.17, 1.66, 0, 22)], top: '#ffc53a', low: '#d97f22', z: 0.01 },
    { shape: [disc(0.075, -1.66, 0, 14), disc(0.075, 1.66, 0, 14)], top: '#ff5a6e', z: 0.02, line: 0.016 },
  ]);
/** How far one step takes them, for those who take short ones, or none at all (metres). */
const STRIDE: Partial<Record<Actor['kind'], number>> = { eskil: 0.72, aria: 1.5 };
/** How much they give when they hit the floor: jelly and dough a lot, wood nothing. */
const GIVES: Partial<Record<Actor['kind'], number>> = {
  gele: 0.8,
  klump: 0.68,
  pysen: 0.6,
  eskil: 0.36,
  aria: 0.36,
  kong: 0.32,
  snorre: 0.28,
  dukke: 0.1,
};
const squeeze = new THREE.Matrix4();
/** The air between us and somebody this far in. */
export const air = (z: number): number => clamp((-z - 0.9) * 0.04, 0, 0.15);

/** What there is of the world outside itself that a creature can see. */
export interface Sight {
  bits: Bits;
  interest: THREE.Vector3;
  heed: number;
  shot: THREE.Vector3 | null;
  aimX: number;
  aimY: number;
  party: number;
  time: number;
  plate: THREE.Vector3;
  calm: boolean;
  real?: number;
  /** Into whom the one that is aimed at would fly. */ prey?: number;
  /** Snorre: what his four hands hold on to, and the doll he is busy with. */ hands?: readonly (THREE.Vector3 | null)[];
  busy?: Actor | null;
  /** The acrobats who have somebody on their shoulders. */ under?: ReadonlySet<number>;
  /** Nothing weighs anything (0..1). */ light?: number;
  /** How one plays: in Lett everybody takes his time. */ mode?: Mode;
}

/** One creature: turns what the rules say about it into a performance. */
export class ActorView {
  readonly p: Puppet;
  private t = 0;
  private phase = '';
  private since = 0;
  private face: FaceName = 'glad';
  private mood = 0;
  private hand = Math.random() < 0.5 ? 0 : 1;
  private steps = 0;
  private tilt = 0;
  private flat = new Spring(0, 420, 15);
  private zed = 0;
  private lift = 0;
  private swell = 0;
  private gone = 0;
  private pan: THREE.Mesh | null = null;
  private umbrella: THREE.Group | null = null;
  private canopy: Look | null = null;
  private bun: THREE.Mesh | null = null;
  private ice: THREE.Mesh | null = null;
  /** How far it has been turned over (half a turn: its back). */ private over = 0;
  private held: THREE.Mesh | null = null;
  private stars: THREE.Group | null = null;
  readonly seat: THREE.Mesh | null = null;
  private brolly = 0;
  private brollyKick = 0;
  private off = Math.random() * 9;
  /** What is left of its rope when it has been shot off; bumped into by somebody, and from which side. */ private stub: RopeView | null =
    null;
  private sore = 0;
  private lips = 0;
  private from = 1;
  readonly at = V();
  private foot = [V(), V()];
  private moment: Moment;
  /** Pysen: his stopper is still in him. */ private corked = true;
  /** An acrobat on the way down from somebody's shoulders turns over once. */ private flip = 0;
  /** A foot has just come down. */ tap = false;
  /** What it has up its sleeve; and if there is nobody at all, but only cardboard. */ private sly: RuseView | null =
    null;
  private paper: Paper | null = null;
  /** The bit it is doing, and how much of it was left. */ private antic: Actor['gag'] = null;
  private left_ = 0;
  /** It has shown us its bun already. */ private shown = false;

  /** What it wears in this set. */ readonly suit: Colours;

  constructor(
    readonly a: Actor,
    scene: THREE.Object3D,
    set: SetName,
    /** Which of the colours of the set it wears. */ readonly slot: number,
  ) {
    this.suit = dress(a.kind, a.suit, set, slot);
    this.p = new Puppet(a.kind, this.suit, a.size);
    this.moment = {
      a,
      p: this.p,
      s: null as unknown as Sight,
      dt: 0,
      t: 0,
      wary: false,
      dance: false,
      goal: () => {},
      foot: this.foot,
      step: 0,
      beat: 0,
      free: 1 - this.hand,
    };
    if (a.kind === 'eskil') {
      this.p.out.set(0);
      this.p.lid.set(0);
    }
    scene.add(this.p.group);
    this.p.group.position.set(a.x, a.y, a.z);
    if (dummy(a)) {
      this.paper = new Paper(a, this.p);
      return;
    }
    if (a.ruse) this.sly = new RuseView(a, this.p, scene, set);
    if (a.pan) this.wearPan();
    if (a.kind === 'dusk') {
      const g = new THREE.Group(),
        l = (this.canopy = makeLook(...(this.suit.holds ?? (['#f0487f', '#efdcc2', '#8a2f4f'] as const))));
      l.uCard = this.p.look.uCard;
      l.uFar = this.p.look.uFar;
      const m = new THREE.Mesh(model('paraply').geo, skinMaterial(l));
      l.uPattern.value.set(5, 1, 1, 0);
      m.castShadow = true;
      m.position.y = 1.0;
      g.add(m);
      this.umbrella = g;
      this.p.group.add(g);
    }
    if (a.kind === 'kong') {
      this.seat = new THREE.Mesh((seatGeo ??= seatShape()), paintMaterial());
      scene.add(this.seat);
    }
  }
  private wearPan(): void {
    const m = propMesh('panne', true, this.p.look),
      ex = this.p.ex,
      r = (ex.radius ?? 0.6) / 0.8;
    if (this.p.bones.hat) {
      fasten(this.p.bones.hat, m);
      m.position.set(0, 0.1, 0);
      m.rotation.set(0.05, 0.5, 0.08, 'XYZ');
    } else {
      const h = this.p.bones.head!,
        y = (ex.top ?? 0.6) - 0.02;
      m.scale.setScalar(0.82 * r + 0.2);
      m.position.set(0, y - this.p.restOf('head').y, 0.02);
      m.rotation.set(-0.06, 0.6, 0.12, 'XYZ');
      fasten(h, m);
    }
    this.pan = m;
  }
  /** How much higher the middle of what can be hit is than the middle of the model. */
  private get rise(): number {
    const s = STANDS[this.a.kind];
    return s === undefined ? 0 : this.a.foot - s * this.a.size;
  }
  /** The stopper is out of him. */
  unplug(): void {
    this.corked = false;
    this.p.hatUp.set(0);
    this.p.squash.kick(12);
  }
  /** Something hit it at this place on the stage. */
  hit(x: number, y: number, dir: number, power: number, col: string, r: number, wet = true): void {
    const { a, p } = this;
    p.hitBy(v1.set(dir, 0, 0), power);
    p.shine(a.boss ? 0.64 : 0.86);
    if (!wet) return;
    const king = a.kind === 'kong';
    if (a.kind === 'gele' && a.small) r *= 1.2;
    if (king) r *= 1.45;
    const c = Math.cos(-p.group.rotation.z),
      s = Math.sin(-p.group.rotation.z),
      dx = x - a.x,
      dy = y - a.y;
    let lx = clamp((c * dx - s * dy) / a.rx, -0.92, 0.92),
      ly = clamp((s * dx + c * dy) / a.ry, -0.92, 0.92);
    if (Math.abs(lx) < 0.52 && ly < 0.42 && a.kind !== 'aria') {
      lx = 0.6 * Math.sign(lx || dir || 1);
      ly = Math.max(ly, -0.35) * 0.7 + 0.1;
    } // on the cheek: round a nose and a mouth it does not look like food
    const l = Math.hypot(lx, ly);
    if (l > 0.92) {
      lx *= 0.92 / l;
      ly *= 0.92 / l;
    }
    const R = a.rx / a.size,
      Ry = a.ry / a.size;
    const up = this.rise / a.size + ly * Ry;
    p.splat(v2.set(lx * R, up, Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly)) * R * 0.96), r / a.size, col);
  }
  /** Its rope is gone, but for this much of it in its hands. */
  cut(len: number, col: THREE.Color, thick = 0.05): void {
    if (this.stub) return;
    const s = (this.stub = new RopeView('#fff', thick, air(this.a.z))),
      a = this.a,
      h = knot(a);
    s.u.uCol.value.copy(col);
    s.hold(a.x - Math.sin(a.angle) * h, a.y + Math.cos(a.angle) * h, a.z + 0.03, len, a.vx, a.vy);
    this.p.group.parent!.add(s.mesh);
    this.p.squash.kick(4);
  }
  /** Somebody has swung into it, pushing this way. */
  bumped(dir: number, k: number): void {
    this.p.hitBy(v1.set(dir, 0, 0), 0.3 + 0.6 * k);
    this.sore = 0.4 + 0.9 * k;
    this.from = -dir;
  }
  /** Hair on end: lightning is on its way. Struck: black with soot, and only the eyes are left. */
  bristle(): void {
    this.p.stir = 1;
  }
  zapped(): void {
    this.p.stir = 1.6;
    this.soot = 2.2;
    this.p.shine(1, 0.1);
    this.p.hitBy(v1.set(0.4, 0, 0), 1.5);
  }
  /** Snorre: how far down behind his board he is. */ private low = 0;
  /** A doll: nobody is pulling at it. */ private slack = 0;
  private soot = 0;
  /** In which hand a boss holds what it has taken. */ private loot = 0;
  /** Where somebody who shows off his bun has it just now (gloat.ts). */ private held_: Held | null = null;
  losePan(): void {
    if (this.pan) {
      this.pan.removeFromParent();
      drop(this.pan.material as THREE.Material);
      this.pan = null;
      this.p.hatUp.kick(3);
    }
  }
  bounceUmbrella(col: string): void {
    this.brollyKick = 1;
    const c = this.canopy;
    if (c) {
      c.uSplat.value.fill(0);
      splat(c, 0.1, 0.46, 0.25, 0.44, col);
      c.uFlash.value = 0.28;
    }
  }
  /** Where its mouth is, on the stage. */
  mouth(out = V()): THREE.Vector3 {
    const { p, a } = this,
      j = p.bones.jaw ?? p.bones.head;
    return j ? j.getWorldPosition(out).add(v3.set(0, 0, a.rx)) : out.set(a.x, a.y, a.z + a.rx);
  }
  /** So much more than usual a thief needs over its head: there is the bun it shows off, and the face it makes. */
  get crown(): number {
    const { kind, loot, bun } = this.a;
    if (!loot || !bun) return 0;
    return kind === 'flaks' ? 0.5 : STANDS[kind] === undefined ? 1.02 : 0.2;
  }
  /** Teeth through a crust. */
  crunch(): void {
    this.p.squash.kick(9);
    this.p.jig.kick(6);
  }
  /** The top of its head, on the stage. */
  top(out = V()): THREE.Vector3 {
    const a = this.a;
    return out.set(a.x, this.at.y + a.ry + 0.1, a.z);
  }

  update(dt: number, s: Sight): void {
    const { a, p } = this,
      froz = a.frozen > 0;
    this.t += dt;
    const t = this.t + this.off;
    if (a.phase !== this.phase) {
      this.turn(a.phase);
      this.phase = a.phase;
      this.since = 0;
    }
    this.since += dt;
    if (a.phase !== 'hop') p.squash.to = 1;
    if (this.paper) return this.paper.update(dt, this.at, s, this.rise);
    p.wink[0] = p.wink[1] = 0;
    if ((p.group.visible = a.phase !== 'shade') === false) {
      this.at.set(a.x, a.y, a.z);
      return;
    } // there is nothing of him but his shadow (umbra.ts)
    const g = p.group,
      k = a.size,
      dance =
        s.party > 0.3 &&
        (a.phase === 'hang' ||
          a.phase === 'run' ||
          a.phase === 'fly' ||
          a.phase === 'float' ||
          a.phase === 'hop' ||
          a.phase === 'stroll' ||
          a.phase === 'shoulders') &&
        !froz;
    // ---- place
    let y = a.y,
      z = a.z,
      x = a.x,
      rot = 0,
      scale = k,
      tall = 1;
    let yaw = clamp(-a.x * 0.06, -0.16, 0.16) + 0.05 * Math.sin(t * 0.7),
      back = false,
      spin = false;
    p.footing[0] = p.footing[1] = null;
    p.hatUp.to = 0;
    p.tremble = 0;
    p.dangle = 1;
    p.walk = -1;
    p.wag = 0.25;
    p.flapAmp = damp(p.flapAmp, 0, 8, dt);
    let lean = 0,
      nod = 0,
      hn = 0,
      ht = 0,
      hturn = 0;
    p.vel.set(clamp(a.vx, -9, 9), clamp(a.vy, -14, 9), clamp(a.vz, -6, 6));
    if (froz) p.vel.set(0, 0, 0);
    // ---- what it feels
    this.mood -= dt;
    let f: FaceName = a.face;
    const wary = a.aimed > 0.12 && !a.gag && !a.boss && !froz && a.phase !== 'fall' && a.phase !== 'down';
    if (a.phase === 'hang' || a.phase === 'float' || a.phase === 'fly') {
      if (a.hurt < 0.45) f = 'ouch';
      else if (a.hurt < 1.4 && a.hp < a.max) f = 'angry';
      else if (wary) f = a.aimed > 0.5 ? 'scared' : 'wow';
      else if (s.heed > 0 && v1.copy(s.interest).sub(this.at).length() < 3.2 && !a.gag) f = 'wow';
    }
    if (this.sore > 0) {
      this.sore -= dt;
      if (a.phase === 'hang' && !a.gag) f = this.sore > 0.45 ? 'ouch' : 'angry';
    }
    if (s.prey === a.id && !a.gag && !wary) f = 'wow';
    // The lamp right in its eyes.
    const blind = a.lit > 0.12 && a.phase !== 'fall' && a.phase !== 'down' && a.phase !== 'over' && !a.ko;
    if (blind && a.hurt > 0.45) f = 'blind';
    if (dance) f = 'laugh';
    if (froz) f = 'shut';
    // ---- where it looks
    const look = p.gaze;
    if (a.aimed > 0.12 || a.phase === 'fall') look.set(-a.x * 0.07, 1.5 - a.y > -9 ? (2 - a.y) * 0.05 : 0, 1);
    else if (s.shot && Math.abs(s.shot.x - a.x) < 3) look.set((s.shot.x - a.x) * 0.25, (s.shot.y - a.y) * 0.25, 1);
    else if (this.sore > 0) look.set(this.from * 0.9, 0, 0.7);
    else if (s.heed > 0)
      look.set(clamp((s.interest.x - a.x) * 0.4, -1, 1), clamp((s.interest.y - a.y) * 0.4, -1, 1), 0.8);
    else look.set(Math.sin(t * 0.5) * 0.35, Math.sin(t * 0.37 + 2) * 0.16 - 0.12, 1);
    const gag = a.gag,
      up = V(0, grip(a), 0.04),
      arms = p.arms;
    let hands = 0; // hands: 2 both on the rope, 1 one of them, 0 free
    const R = p.ex.radius ?? 0.6,
      top = p.ex.top ?? 0.6,
      L = this.hand,
      F = 1 - L;
    const goal = (i: number, gx: number, gy: number, gz: number, tw = 0): void => {
      const m = arms[i];
      if (m) {
        m.goal.copy(p.toBody(v3.set(gx, gy, gz)));
        m.twist = tw;
      }
    };
    const side = (i: number): number => arms[i]?.s ?? 1;

    switch (a.phase) {
      case 'hang': {
        rot = a.rope ? a.rope.th : 0;
        hands = 2;
        const gg = a.gag;
        if (a.doll) {
          // Every move comes from above, in jerks: one hand up and the other knee, and the other way about.
          const T = a.doll,
            hit = a.hurt < 0.35,
            broad = R + 0.16; // (they were made for one of wood, and she is thin)
          this.slack = damp(this.slack, T.held > 0 ? 1 : 0, 16, dt); // nobody at the other end: it hangs there
          const pull = (i: number): number => {
              const u = (t * (T.job === 'hang' ? 1.15 : 1.9) + i * 0.5) % 1;
              return (
                (1 - this.slack) * (u < 0.16 ? ease.out(u / 0.16) : u < 0.5 ? 1 : 1 - ease.out(clamp((u - 0.5) / 0.16)))
              );
            },
            near = T.job === 'take' ? 1 : T.job === 'down' ? smooth(0.55, 1.0, T.t) : 0;
          hands = 0;
          rot *= 0.7;
          p.dangle = 2;
          for (const i of [0, 1]) {
            const u = pull(i),
              l = p.legs[i]!,
              len = l.l1 + l.l2;
            if (a.bun) goal(i, side(i) * 0.22, -0.06 + 0.05 * u, R + 0.32);
            else
              goal(
                i,
                lerp(side(i) * (broad + 0.14 * u), clamp((s.plate.x - a.x) / k, -0.6, 0.6) + side(i) * 0.16, near),
                lerp(-0.12 + 0.62 * u, -0.34, near),
                lerp(0.2, R + 0.25, near),
              );
            (p.footing[1 - i] = this.foot[1 - i]!).set(
              p.legs[1 - i]!.at.x + side(1 - i) * 0.05,
              l.at.y - len * (0.98 - 0.42 * u),
              l.at.z + 0.3 * u,
            );
          }
          ht = (pull(0) - 0.5) * 0.3;
          lean = (pull(0) - 0.5) * 0.16;
          nod = 0.32 * Math.max(near, this.slack);
          f = hit ? 'ouch' : a.bun ? 'laugh' : T.job === 'down' ? 'wow' : T.job === 'take' ? 'glad' : a.face;
          if (a.kind !== 'dukke' && !hit) f = a.bun ? 'wow' : 'scared'; // (it is not they who want this)
          if (hit) {
            spin = true;
            p.dangle = 5;
          }
          break;
        }
        if (dance) {
          lean = Math.sin(s.time * 9 + a.id) * 0.32;
          yaw = 0.38 * Math.sign(Math.sin(s.time * 4.5 + a.id));
          p.dangle = 3;
          p.wag = 0.9;
          ht = Math.sin(s.time * 9 + a.id + 1) * 0.25;
        } else if (gg === 'wave') {
          hands = 1;
          const w = Math.sin(t * 13);
          goal(F, (side(F) * (0.62 + 0.22 * w) * R) / 0.6, top + 0.35, 0.28, 0.4 * w);
          lean = -0.1 * side(F);
          ht = 0.18 * side(F);
          p.wag = 0.6;
        } else if (gg === 'tease') {
          hands = 1;
          const w = Math.sin(t * 22);
          goal(F, side(F) * (R * 0.98 + 0.08 * w), top * 0.8, 0.22, 0.9 * w * side(F));
          ht = 0.24 * Math.sin(t * 7);
          nod = 0.12;
          p.wag = 0.8;
          f = wary ? 'smug' : 'tease';
        } else if (gg === 'butt') {
          hands = 1;
          back = true;
          yaw = -0.2 * side(F);
          lean = 0.24 * Math.sin(t * 15);
          p.wag = 1.1;
          nod = 0.25;
          goal(F, side(F) * 0.4, -0.28 + 0.14 * Math.abs(Math.sin(t * 15)), -R * 0.9);
          hturn = -1.0 * side(F);
        } else if (gg === 'laugh') {
          hands = 1;
          const w = Math.sin(t * 24);
          goal(F, side(F) * 0.24, -0.12, R * 1.02);
          nod = -0.16 + 0.05 * w;
          p.squash.to = 1;
          if (dt > 0) p.squash.kick(w * 28 * dt);
          p.dangle = 2.6;
          ht = 0.1 * w;
          if (a.boss) hands = 2;
        } else if (gg === 'swing' && a.boss) {
          const q = a.rope?.om ?? 0;
          lean = clamp(-q * 0.24, -0.32, 0.32);
          yaw = clamp(q * 0.5, -0.5, 0.5);
          p.dangle = 5;
          nod = 0.1;
          f = a.hurt < 0.45 ? 'ouch' : Math.abs(a.x) > 0.8 ? 'laugh' : 'scream';
        } else if (gg === 'swing') {
          nod = a.rope ? clamp(a.rope.om * 0.5, -0.6, 0.6) : 0;
          p.dangle = 2.2;
          f = 'laugh';
        } else if (gg === 'giddy') {
          ht = Math.sin(t * 5) * 0.26;
          hn = Math.cos(t * 5) * 0.14;
          lean = Math.sin(t * 3.3) * 0.12;
          p.dangle = 0.8;
          f = a.hurt < 0.3 ? 'ouch' : 'dizzy';
        } else if (gg === 'gloat') {
          hands = 1;
          const w = Math.sin(t * 8),
            T = a.plot,
            late = T ? smooth(T.T - 0.55, T.T - 0.1, T.t) : 0;
          goal(F, side(F) * lerp(1.42, 0.42, late), lerp(1.05 + 0.1 * w, 0.3, late), lerp(0.55, 1.45, late));
          ht = -0.14 * side(F) + 0.05 * w;
          yaw = 0.22 * side(F) * (1 - late);
          f = a.hurt < 0.35 ? 'ouch' : late > 0.1 ? 'scream' : 'tease';
          p.wag = 0.8;
        } else if (gg === 'nap') {
          hn = 0.42 + 0.05 * Math.sin(t * 2.4);
          lean = 0.05;
          if (dt > 0) p.squash.kick(Math.sin(t * 2.4) * 5 * dt);
          f = wary ? 'wow' : 'sleepy';
          if ((this.zed -= dt) < 0) {
            this.zed = 0.55;
            s.bits.zed(v1.set(a.x + 0.35 * k, a.y + top * k + 0.25, a.z + 0.3));
          }
        } else if (gg === 'hold') {
          hands = 1;
          const w = a.gagT,
            wind = smooth(0.95, 0.4, w),
            out = smooth(0.16, 0.0, w);
          goal(
            F,
            side(F) * lerp(0.62, 0.35, out),
            lerp(0.25, 0.75, wind) - out * 0.4,
            lerp(0.35, -0.45, wind) + out * 1.7,
          );
          yaw += side(F) * -0.4 * wind + out * 0.6 * side(F);
          f = 'smug';
        } else if (gg === 'puff') {
          p.tremble = 1.4;
          f = 'shut';
          hands = 2;
        } else if (gg === 'inhale') {
          nod = -0.3;
          hn = -0.12;
          p.tremble = 1.5;
          f = 'scream';
        } else if (gg === 'burp') {
          nod = 0.34;
          hn = 0.1;
          p.tremble = 2.5;
          f = 'scream';
        } else if (gg === 'cough') {
          nod = 0.14 + 0.16 * Math.max(0, Math.sin(t * 16));
          f = 'ouch';
        }
        if (wary) {
          p.tremble = Math.max(p.tremble, a.aimed > 0.5 ? 1 : 0.4);
          lean += clamp((a.x - s.aimX) * 0.4, -0.22, 0.22);
        }
        if (a.boss && (!gg || gg === 'inhale' || gg === 'burp' || gg === 'cough')) p.dangle = 1.6;
        this.halo(gg === 'giddy');
        break;
      }
      case 'swoop': {
        // Flat out along the arc, one hand on the rope and the other after the buns.
        const T = a.plot!,
          q = clamp(T.t / T.T),
          near = hump(clamp((q - 0.22) / 0.52)),
          g = a.side > 0 ? 0 : 1;
        hands = 1;
        rot = clamp((a.rope?.th ?? 0) * 0.8 - a.vx * 0.035 * hump(q), -0.6, 0.6);
        lean = -0.1 * a.side * hump(q);
        yaw = clamp(a.vx * 0.1, -0.6, 0.6);
        p.dangle = 6;
        nod = 0.3 * near;
        for (const i of [0, 1])
          if (i === g)
            goal(
              i,
              a.bun ? side(i) * 1.42 : lerp(side(i) * 1.5, (s.plate.x - a.x) / k, near),
              a.bun ? 0.85 : lerp(0.5, clamp((s.plate.y + 0.1 - a.y) / k, -1.5, 0.4), near),
              a.bun ? 0.55 : lerp(0.3, 0.9, near),
            );
        f = a.hurt < 0.35 ? 'ouch' : T.over && !a.bun ? 'wow' : 'scream';
        s.bits.wake(
          v1.set(a.x - Math.sign(a.vx) * a.rx * fx.f(0.5, 1), a.y + fx.f(-a.ry, a.ry) * 0.9, a.z - 0.2),
          a.vx,
          a.vy,
        );
        break;
      }
      case 'bridge': {
        // On his knees behind the board, and every hand has something to do.
        const T = a.plot!,
          duck = gag === 'duck',
          busy = s.busy;
        this.low = damp(this.low, duck ? 1 : 0, duck ? 24 : 10, dt);
        tall = 1 - 0.62 * this.low;
        y -= 0.77 * this.low * 0.62 * k;
        for (const i of [0, 1]) (p.footing[i] = this.foot[i]!).set(side(i) * 0.16, p.legs[i]!.at.y + 0.16, 0.25);
        const rest = (i: number): void => goal(i, side(i) * (i < 2 ? 0.58 : 0.95), i < 2 ? 0.05 : -0.06, 0.4);
        if (gag === 'bow') {
          const q = hump(clamp(1 - a.gagT / 0.9)),
            w = 1 - q;
          nod = 0.8 * q;
          hn = 0.35 * q;
          for (const i of [0, 1, 2, 3])
            goal(i, side(i) * lerp(1.12, 0.55, q * (i < 2 ? 1 : 0.3)), (i < 2 ? 0.75 : 0.1) * w, 0.4);
          f = q > 0.4 ? 'shut' : 'glad';
        } else if (T.now === 'totter') {
          const w = t * 21,
            tip = smooth(T.T - 0.24, T.T, T.t);
          for (const i of [0, 1, 2, 3])
            goal(
              i,
              side(i) * (0.72 + 0.32 * Math.cos(w + i * 1.6)),
              (i < 2 ? 0.42 : 0.05) + 0.42 * Math.sin(w + i * 1.6),
              0.3,
            );
          lean = 0.36 * Math.sin(t * 9.5) * (1 - tip);
          y += 0.34 * tip;
          nod = 0.5 * tip;
          p.hatUp.to = 0.25;
          f = tip > 0 ? 'scream' : 'scared';
          look.set(0, -0.9, 0.7);
        } else if (T.now === 'greet') {
          const w = Math.sin(t * 8);
          for (const i of [0, 1, 2, 3]) goal(i, side(i) * (1.0 + 0.1 * w), (i < 2 ? 0.8 : 0.22) + 0.1 * w, 0.35);
          f = 'glad';
        } else if (duck) {
          for (const i of [0, 1, 2, 3]) goal(i, side(i) * (i < 2 ? 0.26 : 0.4), top + (i < 2 ? 0.1 : -0.1), 0.35);
          f = 'laugh';
        } else {
          for (const i of [0, 1, 2, 3]) {
            const h = s.hands?.[i];
            if (h) goal(i, (h.x - x) / k, (h.y - y) / k, 0.45, 0.3 * Math.sin(t * 9.5 + i));
            else rest(i);
          }
          lean = busy ? clamp((busy.x - a.x) * 0.06, -0.12, 0.12) + 0.05 * Math.sin(t * 9.5) : 0.04 * Math.sin(t * 2.2);
          ht = busy ? 0.1 * Math.sin(t * 4.7) : 0.06 * Math.sin(t * 1.7);
          if (busy) {
            look.set(clamp((busy.x - a.x) * 0.5, -0.8, 0.8), -0.9, 0.6);
            hn = 0.16;
          }
          if (gag === 'laugh') {
            const w = Math.sin(t * 24);
            ht = 0.1 * w;
            nod = -0.1;
            if (dt > 0) p.squash.kick(w * 24 * dt);
            f = 'laugh';
          } else if (gag === 'yum') {
            const w = Math.sin(t * 17);
            goal(0, 0.16, 0.34 + 0.03 * w, 0.75);
            goal(1, -0.16, 0.34 + 0.03 * w, 0.75);
            f = w > 0 ? 'glad' : 'shut';
          }
        }
        break;
      }
      case 'dangle': {
        // Upside down, and everything that can hang does; on his way up he climbs his own leg.
        const up = a.plot!.now === 'climb',
          tied = a.side > 0 ? 0 : 1;
        this.low = 0;
        rot = a.angle;
        yaw = 0.3 * Math.sin(t * 2.1);
        p.hatUp.to = up ? 0 : 0.42;
        for (const i of [0, 1]) {
          const l = p.legs[i]!,
            len = l.l1 + l.l2;
          if (i === tied) (p.footing[i] = this.foot[i]!).set(l.at.x * 0.5, l.at.y - len * 0.99, 0);
          else
            (p.footing[i] = this.foot[i]!).set(
              side(i) * (0.34 + 0.08 * Math.sin(t * 6)),
              l.at.y - len * (0.55 + 0.16 * Math.sin(t * 6.7)),
              0.3,
            );
        }
        for (const i of [0, 1, 2, 3]) {
          const w = t * (up ? 15 : 6.5) + i * 1.9;
          if (up) goal(i, side(i) * 0.2, -0.55 - 0.45 * Math.max(0, Math.sin(w)), 0.35);
          else
            goal(
              i,
              side(i) * (i < 2 ? 0.4 : 0.82) + 0.15 * Math.cos(w),
              (i < 2 ? 1.22 : 0.62) + 0.15 * Math.sin(w),
              0.25,
            );
        }
        if (up && a.plot!.t / a.plot!.T > 0.62)
          for (const i of [0, 1, 2, 3]) {
            goal(i, side(i) * (i < 2 ? 0.55 : 0.9), 0.04, 0.4);
            if (i < 2) p.footing[i]!.set(side(i) * 0.16, p.legs[i]!.at.y + 0.16, 0.25);
          } // over the rail: the rest of him comes after
        ht = 0.16 * Math.sin(t * 4.3);
        f = a.hurt < 0.45 ? 'ouch' : up ? 'angry' : a.t < 0.6 ? 'scream' : Math.sin(t * 1.7) > 0.2 ? 'dizzy' : 'scared';
        look.set(Math.sin(t * 2.6) * 0.6, 0.5, 0.8);
        break;
      }
      case 'tiptoe': {
        // Knees high and not a sound; but he cannot help waving.
        const T = a.plot!,
          w = Math.sin(t * 13);
        if (T.now === 'sneak') {
          const v = Math.abs(a.vx),
            d = Math.sign(a.vx) || 1,
            u = this.steps * TAU;
          this.steps = (this.steps + (dt * Math.max(v, 0.3)) / (0.7 * k)) % 1;
          p.walk = this.steps;
          yaw = 0.75 * d * smooth(0.1, 0.9, v);
          y += 0.09 * k * Math.abs(Math.sin(u));
          lean = -0.14 * d + 0.06 * Math.sin(u * 2);
          nod = 0.14;
          hturn = -0.5 * d * smooth(0.9, 0.2, v);
          for (const i of [0, 1])
            goal(i, side(i) * 0.14 + 0.1 * d, -0.02 + 0.06 * Math.sin(u + i * Math.PI), 0.36, side(i) * 0.5);
          f = v < 0.5 ? 'smug' : 'shut';
          p.wag = 0.6;
        } else if (gag === 'wave') {
          goal(F, side(F) * (0.46 + 0.14 * w), top + 0.1, 0.22, 0.4 * w);
          goal(L, side(L) * 0.26, -0.24, 0.22);
          lean = -0.1 * side(F);
          ht = 0.16 * side(F);
          f = 'glad';
          p.wag = 0.9;
        } else if (gag === 'blow') {
          const q = 1 - a.gagT / 0.55,
            deep = smooth(0, 0.45, q),
            out = smooth(0.5, 0.66, q);
          nod = -0.32 * deep + 0.66 * out;
          hn = -0.14 * deep + 0.24 * out;
          p.squash.to = 1 + 0.2 * deep - 0.34 * out;
          for (const i of [0, 1]) goal(i, side(i) * (0.26 + 0.18 * deep), 0.06 - 0.22 * out, 0.22 - 0.34 * out);
          f = out > 0.3 ? 'blow' : 'wow';
          if (out > 0.4)
            for (let i = 0; i < 2; i++)
              s.bits.add(
                3,
                x + fx.f(-0.1, 0.1),
                y + 0.02,
                z + 0.4,
                fx.f(-2.6, 2.6),
                fx.f(1.5, 5.5),
                4,
                0.05,
                0.36,
                '#e8f4ff',
                { alpha: 0.7 },
              );
        } else {
          for (const i of [0, 1]) goal(i, side(i) * 0.15, -0.12, 0.34);
          f = 'smug';
        }
        break;
      }
      case 'bare': {
        // No shadow, no rope: his ears will have to do.
        const T = a.plot!,
          w = t * 19,
          late = smooth(T.T - 0.45, T.T - 0.05, T.t),
          hit = a.hurt < 0.38;
        p.flap += dt * 30;
        p.flapAmp = 1;
        rot = clamp(-a.vx * 0.17, -0.8, 0.8) + 0.08 * Math.sin(t * 6.1);
        if (a.t < 0.4) rot += (1 - a.t / 0.4) ** 2 * 5 * (a.side || 1);
        y += 0.05 * k * Math.sin(p.flap);
        p.dangle = 3.5;
        yaw = clamp(a.vx * 0.12, -0.4, 0.4);
        for (const i of [0, 1])
          goal(i, side(i) * (0.36 + 0.1 * Math.cos(w + i * 2)), 0.05 + 0.2 * Math.sin(w + i * 2), 0.18);
        f = hit ? 'ouch' : dance ? 'laugh' : late > 0.3 ? 'smug' : a.t < 0.7 ? 'scream' : a.face;
        if (!hit && late <= 0.3 && !dance) look.set(Math.sin(t * 3.1) * 0.7, -0.4, 0.8);
        break;
      }
      case 'leap': {
        rot = a.angle;
        const q = clamp(a.t / a.b);
        goal(0, a.side * 0.75, 0.55 + 0.3 * q, 0.1);
        goal(1, a.side * 0.55, 0.75, 0.0);
        lean = -a.side * 0.5 * hump(q);
        p.dangle = 3;
        f = 'laugh';
        yaw = a.side * 0.5;
        if (!arms.length) hands = 0;
        break;
      }
      case 'peek': {
        // Hangs on to the edge of the hill by its fingers.
        const w = Math.sin(t * 13),
          edge = (-a.ry * 0.62) / k;
        p.dangle = 0.3;
        for (const i of [0, 1]) goal(i, side(i) * (R + 0.16), edge + 0.06, 0.35);
        rot = 0.05 * Math.sin(t * 2.6);
        f = wary ? 'wow' : a.t < 0.35 ? 'wow' : a.face;
        if (a.gag === 'wave') {
          goal(F, (side(F) * (0.62 + 0.22 * w) * R) / 0.6, top + 0.35, 0.28, 0.4 * w);
          ht = 0.18 * side(F);
        } else if (a.gag === 'tease') {
          const q = Math.sin(t * 22);
          for (const i of [0, 1]) goal(i, side(i) * (R * 0.95 + 0.06 * q), top * 0.75, 0.2, 0.8 * q * side(i));
          ht = 0.22 * Math.sin(t * 7);
          f = 'tease';
        } else if (a.gag === 'laugh') {
          ht = 0.1 * Math.sin(t * 24);
          nod = -0.14;
          f = 'laugh';
          if (dt > 0) p.squash.kick(Math.sin(t * 24) * 26 * dt);
        }
        break;
      }
      case 'over': {
        const q = clamp((a.t - a.b) / 0.66);
        goal(0, side(0) * (R + 0.3), 0.55, 0.25);
        goal(1, side(1) * (R + 0.3), 0.55, 0.25);
        p.dangle = 2.5;
        lean = 0.12 * Math.sin(q * 9);
        f = 'laugh';
        if (q <= 0) p.walk = -1;
        nod = lerp(-0.2, 0.25, q);
        break;
      }
      case 'fly': {
        p.flap += dt * (a.gag ? 15 : 11 + clamp(a.vy, 0, 4) * 3);
        p.flapAmp = 0.85;
        yaw = a.yaw;
        lean = clamp(-a.vx * 0.12, -0.45, 0.45);
        nod = 0.12;
        if (dance) spin = true;
        if (a.gag === 'tease') {
          yaw += 0.35 * Math.sign(Math.sin(t * 9));
          ht = Math.sin(t * 9) * 0.3;
          f = 'tease';
        }
        break;
      }
      case 'dive': {
        const w = a.t < 0.75;
        p.flapAmp = w ? 1.1 : 0.12;
        p.flap += dt * (w ? 34 : 6);
        if (w) {
          p.tremble = 1.6;
          yaw = 0;
          f = a.t < 0.4 ? 'angry' : 'scream';
          nod = -0.35;
        } else {
          rot = Math.atan2(-a.vx, Math.abs(a.vy)) * -0.5;
          nod = 1.05;
          f = 'scream';
          s.bits.puff(v1.copy(this.at), 0.3, '#ffffff', 0.12, 0.2, { life: 0.35, alpha: 0.35 });
        }
        break;
      }
      case 'float': {
        rot = a.angle;
        hands = 0;
        yaw *= 0.6;
        if (dance) lean = Math.sin(s.time * 9) * 0.3;
        break;
      }
      case 'fall': {
        // The rope is gone: a look at what is left of it, a look at us, and then down.
        if (a.gape > 0) {
          const q = a.gape > 0.2;
          hands = 2;
          rot = a.angle;
          look.set(0, q ? 1.6 : 0.05, q ? 0.45 : 1.2);
          hn = q ? -0.2 : 0.08;
          f = q ? 'wow' : 'scared';
          p.dangle = 0.3;
          yaw = 0;
          break;
        }
        rot = a.angle;
        if (a.floor > 0) {
          // Down it came: it bounces and rolls, all arms and legs, and by and by it dawns on it.
          const w = Math.sin(t * 9) * 0.1;
          for (const i of [0, 1]) goal(i, side(i) * (R + 0.32), 0.12 + w * side(i), 0.2);
          p.dangle = 3;
          yaw = 0;
          f = a.floor < 0.3 ? 'ouch' : 'dizzy';
          break;
        }
        const w = t * 21;
        goal(0, side(0) * (R + 0.35 + 0.18 * Math.cos(w)), 0.35 + 0.42 * Math.sin(w), 0.22);
        goal(1, side(1) * (R + 0.35 + 0.18 * Math.cos(w + 2)), 0.35 + 0.42 * Math.sin(w + 2), 0.22);
        p.dangle = 4;
        yaw = 0;
        f = 'scream';
        p.flapAmp = 0.9;
        p.flap += dt * 30;
        if (s.light! > 0.5) {
          // It goes slowly here, and one has time to wonder.
          const u = t * 7;
          for (const i of [0, 1])
            goal(i, side(i) * (R + 0.35 + 0.16 * Math.cos(u + i * 2)), 0.35 + 0.34 * Math.sin(u + i * 2), 0.22);
          p.dangle = 2;
          if (a.t > 0.5) f = 'wow';
        }
        if (a.hot > 0 && a.kind !== 'pysen') {
          s.bits.flame(v1.set(a.x + Math.sin(a.angle) * a.ry, a.y - Math.cos(a.angle) * a.ry, a.z), 1.4, 0.24);
          p.tremble = 2;
        }
        break;
      }
      case 'down': {
        // Sat up, seeing stars.
        if (a.doll && a.kind === 'dukke') {
          this.tilt = damp(this.tilt, 0.16 * (a.id % 2 ? 1 : -1), 9, dt);
          rot = this.tilt;
          this.lift = damp(this.lift, Math.max(0, a.ry * 0.74 - a.y), 12, dt);
          for (const i of [0, 1]) {
            goal(i, side(i) * 0.52, -0.44, 0.3);
            (p.footing[i] = this.foot[i]!).set(side(i) * 0.4, p.legs[i]!.at.y - 0.1, 0.45);
          }
          nod = 0.34;
          hn = 0.42;
          ht = 0.22 * (a.id % 2 ? 1 : -1);
          f = 'dizzy';
          p.dangle = 0;
          break;
        }
        this.tilt = damp(this.tilt, 0, 9, dt);
        rot = this.tilt;
        this.lift = damp(this.lift, Math.max(0, a.ry * 0.86 - a.y), 12, dt);
        f = 'dizzy';
        ht = Math.sin(t * 5) * 0.28;
        hn = Math.cos(t * 5) * 0.16;
        lean = Math.sin(t * 5) * 0.1;
        goal(0, side(0) * (R + 0.3), (-a.ry / k) * 0.72, 0.3);
        goal(1, side(1) * (R + 0.3), (-a.ry / k) * 0.72, 0.3);
        p.dangle = 0.2;
        yaw = clamp(-a.x * 0.12, -0.4, 0.4);
        this.halo(true);
        break;
      }
      case 'exit': {
        rot = this.tilt;
        f = this.gone < 0.35 ? 'dizzy' : 'wow';
        this.halo(this.gone < 0.12);
        [x, y, z, rot, scale] = this.leave(dt, x, y + this.lift, z, s);
        if (a.doll && a.kind === 'dukke') {
          for (const i of [0, 1]) goal(i, side(i) * 0.5, -0.36, 0.25);
          nod = 0.3;
          hn = 0.4;
          p.dangle = 0.2;
          f = 'dizzy';
          this.halo(false);
          break;
        }
        goal(0, side(0) * 0.45, top + 0.75, 0.1);
        goal(1, side(1) * 0.45, top + 0.75, 0.1);
        break;
      }
      case 'land': {
        lean = 0;
        goal(0, side(0) * (R + 0.6), 0.2, 0.2);
        goal(1, side(1) * (R + 0.6), 0.2, 0.2);
        yaw = 0;
        f = 'smug';
        p.dangle = 0.1;
        break;
      }
      case 'run':
      case 'flee': {
        const v = Math.hypot(a.vx, 0.4),
          len = Math.abs((p.ex.foot ?? -1) + (R > 0.7 ? 0.7 : 0.45)) + 0.25;
        this.steps = (this.steps + (dt * v) / ((STRIDE[a.kind] ?? len * 1.7) * k)) % 1;
        if (!froz) p.walk = this.steps;
        yaw = a.yaw;
        const w = Math.sin(this.steps * TAU);
        y += Math.abs(Math.sin(this.steps * TAU)) * (a.kind === 'aria' ? 0.04 : 0.1) * k;
        lean = -Math.sin(this.steps * TAU) * 0.1;
        nod = 0.12;
        p.wag = 0.9;
        if (a.sly) {
          // On tiptoe: knees up, paws in front, half turned to us, and a look about to see whether anybody has noticed.
          const was = this.steps;
          this.steps = (this.steps + dt * 0.9) % 1;
          if (!froz) p.walk = this.steps;
          this.tap = Math.floor(this.steps * 2) !== Math.floor(was * 2);
          y += 0.09 * Math.abs(w) * k;
          lean = 0.05 * w - 0.1 * a.side;
          nod = 0.22;
          yaw = a.yaw * 0.62;
          p.squash.to = 1 + 0.06 * Math.cos(this.steps * TAU * 2);
          for (const i of [0, 1]) goal(i, side(i) * 0.34, 0.08 + 0.13 * w * side(i), R + 0.3, 0.5 * side(i));
          p.gaze.set(0.85 * Math.sin(t * 1.9 + a.id), 0.1, 0.7);
          f = 'sly';
          break;
        }
        this.tap = false;
        if (a.phase === 'run') {
          goal(0, side(0) * (R + 0.22), 0.05 + 0.12 * w, 0.3 + 0.35 * w);
          goal(1, side(1) * (R + 0.22), 0.05 - 0.12 * w, 0.3 - 0.35 * w);
          f = wary ? 'scared' : 'laugh';
        } else {
          goal(0, side(0) * 0.27, top + 0.22, 0.12);
          goal(1, side(1) * 0.27, top + 0.22, 0.12);
          f = wary ? 'scared' : a.bun ? 'laugh' : 'scared';
        }
        if (dance) spin = true;
        if (a.kind === 'flaks') {
          p.walk = -1;
          p.flap += dt * 22;
          p.flapAmp = 0.8;
        }
        break;
      }
      case 'prance': {
        // (The rest of it is in gloat.ts.)
        const len = Math.abs((p.ex.foot ?? -1) + (R > 0.7 ? 0.7 : 0.45)) + 0.25,
          was = this.steps;
        if (a.loot!.leap <= 0)
          this.steps = (this.steps + (dt * Math.abs(a.vx)) / ((STRIDE[a.kind] ?? len * 2.1) * k)) % 1;
        this.tap = Math.floor(this.steps * 2) !== Math.floor(was * 2);
        break;
      }
      case 'grab': {
        yaw = clamp((s.plate.x - a.x) * 2, -1.1, 1.1);
        nod = 0.42 * hump(a.t / 0.45);
        const w = ease.out(a.t / 0.3),
          q = side(0);
        goal(0, lerp(q * R, ((s.plate.x - a.x) * 0.55) / k, w), -0.1, 0.65);
        goal(1, lerp(-q * R, ((s.plate.x - a.x) * 0.55) / k, w), 0.0, 0.62);
        if (a.kind === 'flaks') {
          p.flap += dt * 24;
          p.flapAmp = 0.7;
        }
        f = 'wow';
        break;
      }
      case 'hop': {
        yaw = a.yaw;
        const q = a.b > 0 ? -0.34 * hump(a.b / 0.16) : clamp(a.vy * 0.05, -0.12, 0.3);
        p.squash.to = 1 + q * (a.kind === 'pysen' ? 1.5 : 1);
        f = a.bun ? 'laugh' : 'glad';
        if (!a.small) {
          // Arms up on the way up, and out on the way down.
          const u = clamp(a.vy * 0.16 + 0.35);
          for (const i of [0, 1])
            if (a.bun) goal(i, side(i) * 0.27, top + 0.22, 0.12);
            else goal(i, side(i) * lerp(R + 0.42, R + 0.16, u), lerp(-0.1, 0.62, u), 0.2);
          p.dangle = 1.8;
          if (wary) f = 'scared';
        }
        if (this.flip > 0) {
          this.flip = Math.max(0, this.flip - dt / 0.62);
          rot = -TAU * ease.io(1 - this.flip) * (Math.sign(a.vx) || 1);
          f = 'laugh';
        }
        break;
      }
      case 'stroll': {
        const v = Math.hypot(a.vx, a.vz),
          was = this.steps;
        this.steps = (this.steps + (dt * v) / ((STRIDE[a.kind] ?? 1.28) * k)) % 1;
        this.tap = Math.floor(this.steps * 2) !== Math.floor(was * 2);
        yaw = a.yaw;
        p.dangle = 0;
        p.wag = 0.6;
        break;
      }
      case 'shoulders':
        yaw = a.yaw;
        p.dangle = 0;
        break;
      case 'eat': {
        yaw = 0;
        const m = a.gag === 'yum',
          w = Math.sin(t * 17);
        goal(0, side(0) * lerp(1.3, 0.35, m ? 0.9 : hump(clamp(a.t / 2.5))), m ? 0.45 : -0.1, 1.45);
        goal(1, side(1) * lerp(1.3, 0.35, m ? 0.9 : hump(clamp(a.t / 2.5))), m ? 0.45 : -0.1, 1.45);
        f = m && w > 0 ? 'glad' : m ? 'shut' : 'laugh';
        nod = m ? 0.05 * w : 0.18 * hump(a.t / 2.5);
        break;
      }
    }
    // ---- those who came later, each in its own way; whoever has something up its sleeve; and what is silly
    const own = this.own(froz ? 0 : dt, t, s, goal, a.aimed > 0.12 && !froz && !a.ko, dance);
    this.held_ = own?.bun ?? null;
    if (own) {
      x += own.x ?? 0;
      y += own.y ?? 0;
      rot = own.rot ?? rot;
      yaw = own.yaw ?? yaw;
      lean = own.lean ?? lean;
      nod = own.nod ?? nod;
      hn = own.hn ?? hn;
      ht = own.ht ?? ht;
      scale *= own.scale ?? 1;
      tall *= own.tall ?? 1;
      if (own.f && !froz && this.sore <= 0) f = own.f;
      if (a.kind === 'pysen') hands = 0;
      hands = own.hands ?? hands;
      spin ||= !!own.spin;
    }
    if (a.gag === 'ears') {
      hands = 0;
      const [ex, ey] = a.kind === 'aria' ? [0.25, 1.2] : a.kind === 'eskil' ? [0.4, 1.08] : [R * 0.94, top * 0.55];
      for (const i of [0, 1]) goal(i, side(i) * ex, ey, 0.14);
      p.tremble = 1;
      f = 'ouch';
      ht = Math.sin(t * 30) * 0.06;
    } else if (blind && !froz && !dance && !a.gag && a.phase === 'hang') {
      hands = 1;
      goal(F, side(F) * R * 0.1, top * 0.66 + 0.03 * Math.sin(t * 9), R * 1.12, 0.3 * side(F));
      ht = -0.16 * side(F);
      lean = -0.05 * side(F);
      f = 'blind';
    }
    // ---- arms on the rope
    const h2 = p.hold;
    if (a.kind === 'blekk') {
      p.salute = damp(p.salute, a.gag === 'wave' ? 1 : 0, 9, dt);
      p.saluteSide = F ? -1 : 1;
      if (a.phase === 'hang' || a.gape > 0) p.hold = (h2 ?? V()).copy(p.toBody(v3.set(0, grip(a) + 0.2, 0)));
      else p.hold = null;
      if (a.phase === 'fall') p.flapAmp = 1.2;
      else if (a.phase !== 'hang') p.flapAmp = 0.35;
    }
    // The lower pair of arms does as the upper one, when it has nothing of its own to do.
    if (arms.length > 2 && a.phase !== 'bridge' && a.phase !== 'dangle')
      for (const i of [2, 3]) {
        const m = arms[i]!,
          o = arms[i - 2]!;
        m.goal.copy(o.goal);
        m.goal.x += m.s * 0.12;
        m.goal.y -= 0.34;
        m.twist = o.twist;
      }
    if (hands > 0 && !a.boss) {
      const w = Math.sin(t * 1.3) * 0.02;
      goal(L, side(L) * 0.035, up.y + 0.13 + w, up.z);
      if (hands > 1) goal(F, side(F) * 0.035, up.y - 0.03 + w, up.z);
    }
    if (a.boss && (a.phase === 'hang' || a.phase === 'swoop')) {
      const free = a.phase === 'swoop' ? (a.side > 0 ? 0 : 1) : F;
      for (const i of [0, 1]) {
        if (hands < 2 && i === free) continue;
        goal(i, side(i) * 1.46, 0.42, 0.2);
      }
      if (a.bun) this.loot = free;
    }
    this.dress(dt, s, goal);
    this.trail(dt, rot);
    // ---- the whole of it
    if (a.kind === 'blekk') {
      const w = a.gag === 'puff' ? 0.34 * ease.out(1 - a.gagT / 1.25) : 0;
      this.swell = damp(this.swell, w, a.gag === 'puff' ? 10 : 22, dt);
      scale *= 1 + this.swell;
    }
    if (a.boss && a.ko && p.bones.hat) p.bones.hat.scale.setScalar(0.001);
    if (a.kind === 'kong' && a.gag === 'inhale') scale *= 1 + 0.05 * Math.sin(t * 20) * 0.3 + 0.05;
    if (a.kind === 'pysen' && !this.corked) p.bones.hat!.scale.setScalar(0.001);
    y += a.phase === 'down' ? this.lift : 0;
    this.at.set(x, y, z);
    const up2 = this.rise;
    g.position.set(x + Math.sin(rot) * up2, y - Math.cos(rot) * up2, z);
    p.look.uFar.value = air(z);
    // Turned over like a paper doll: thin for a moment, and then one sees the other side.
    if (spin) this.over += dt * 9;
    else {
      const half = Math.round(this.over / Math.PI),
        goal = ((half & 1) === (back ? 1 : 0) ? half : half + (this.over / Math.PI > half ? 1 : -1)) * Math.PI;
      this.over += clamp(goal - this.over, -dt * 17, dt * 17);
    }
    const wide = Math.cos(this.over);
    p.back = wide < 0;
    g.scale.set(scale * Math.max(Math.abs(wide), 0.08), scale * tall * (1 + 0.05 * (1 - Math.abs(wide))), scale);
    g.quaternion.setFromAxisAngle(ez, rot);
    g.rotation.z = rot;
    this.press(dt, x, y);
    p.yaw.to = yaw;
    p.lean.to = lean;
    p.nod.to = nod;
    p.headNod.to = hn;
    p.headTilt.to = ht;
    p.headTurn.to = hturn;
    this.face = f;
    p.feel(own?.open === undefined || froz ? FACES[this.face] : { ...FACES[this.face], open: own.open });
    if (this.lips > 0 && !froz) {
      // Bla, bla, bla.
      this.lips -= dt;
      const F = FACES[this.face];
      p.feel({ ...F, open: Math.max(F.open, 0.35 + 0.6 * Math.abs(Math.sin(t * 15 + a.id))), smile: F.smile * 0.6 });
    }
    // ---- cold and hot
    if (this.soot > 0 || p.look.uSoot.value > 0) {
      this.soot = Math.max(0, this.soot - dt);
      p.look.uSoot.value = this.soot > 0 ? clamp(this.soot * 2) : 0;
    }
    const cold = p.look.uFrost,
      heat = p.look.uHeat;
    cold.value = damp(cold.value, froz ? 1 : 0, froz ? 16 : 8, dt);
    const spiced = a.plot?.now === 'breathe' && a.plot.over && !a.ko,
      warm = (a.hot > 0 && a.kind !== 'pysen') || spiced;
    heat.value = damp(heat.value, spiced ? 0.75 : warm ? 1 : 0, warm ? (spiced ? 1.7 : 20) : 3, dt);
    this.freeze(froz);
    p.update(froz ? Math.min(dt, 1e-5) + 1e-6 : dt, s.real ?? dt);
    if (this.sly) {
      this.sly.place(this.moment, this.at, F);
      if (this.sly.done) {
        this.sly.dispose();
        this.sly = null;
      }
    }
    if (this.seat) {
      const on = a.phase === 'hang' || a.phase === 'swoop';
      this.seat.visible = on;
      if (on) {
        this.seat.position.set(a.x + Math.sin(rot) * 1.28 * k, a.y - Math.cos(rot) * 1.28 * k, a.z + 0.05);
        this.seat.rotation.z = rot;
      }
    }
  }

  /** The floor squeezes it from below, whichever way up it is, and a fast fall makes it a little longer. */
  private press(dt: number, x: number, y: number): void {
    const { a, flat } = this,
      g = this.p.group,
      falls = a.phase === 'fall' && !a.floor && a.hot <= 0;
    flat.step(dt, falls ? -clamp((Math.abs(a.vy) - 6) * 0.011, 0, 0.09) : 0);
    const q = clamp(flat.x, -0.2, 0.42);
    g.matrixAutoUpdate = Math.abs(q) < 0.004;
    if (g.matrixAutoUpdate) return;
    const low = q > 0 && a.phase !== 'exit' ? 0 : y,
      wide = 1 + 0.55 * q;
    g.updateMatrix();
    squeeze.set(wide, 0, 0, x * (1 - wide), 0, 1 - q, 0, low * q, 0, 0, 1, 0, 0, 0, 0, 1);
    g.matrix.premultiply(squeeze);
    g.matrixWorldNeedsUpdate = true;
  }
  /** It is saying something: its lips move for so many seconds. */
  speak(s: number): void {
    this.lips = s;
  }
  /** It has hit the floor at so much (m/s): what is soft gives more than what is stiff. */
  landed(hard: number): void {
    const { kind } = this.a;
    this.flat.kick(Math.min(15, hard) * (GIVES[kind] ?? 0.5));
  }

  /** What those who came later do (newcomers.ts). */
  private own(dt: number, t: number, s: Sight, goal: Moment['goal'], wary: boolean, dance: boolean): Stance | null {
    const a = this.a,
      m = this.moment,
      acts = !!a.gag && a.phase === 'hang' && !a.doll && !dance;
    // (The same bit once more is a new one: one hiccup after another.)
    m.beat = a.gag === this.antic && a.gagT <= this.left_ ? Math.max(m.beat + dt, 1e-6) : 0;
    this.left_ = a.gagT;
    if (!acts) this.antic = null;
    if (!acts && !a.loot && !this.sly && a.kind !== 'eskil' && a.kind !== 'aria' && a.kind !== 'pysen' && !a.tower)
      return null;
    m.s = s;
    m.dt = dt;
    m.t = t;
    m.goal = goal;
    m.wary = wary;
    m.dance = dance;
    m.step = this.steps;
    if (a.loot && a.phase === 'prance') return gloat(m, s.mode ?? 'vanlig');
    if (acts) {
      const q = antics(m);
      this.antic = a.gag;
      if (q) return q;
    }
    const part = this.sly?.pose(m);
    if (part) return part;
    if (a.kind === 'eskil') return box(m);
    if (a.kind === 'aria') return diva(m);
    if (a.tower) return a.phase === 'stroll' || a.phase === 'shoulders' ? acrobat(m, !s.under?.has(a.id)) : null;
    if (a.phase === 'hang' && !a.doll && !dance && a.gag !== 'giddy') return ball(m);
    if (this.corked) return null;
    if (a.phase === 'fall') return flight(m, clamp(a.hot / AIR));
    if (a.phase === 'down' || a.phase === 'exit') return { scale: 0.66, tall: 0.5, y: -0.3 * a.size };
    return null;
  }

  /** The end of the rope flutters after. */
  private trail(dt: number, rot: number): void {
    const s = this.stub,
      a = this.a;
    if (!s) return;
    // Once he screams he has let go of it, and it falls after him by itself.
    if (a.phase === 'exit') {
      s.dispose();
      this.stub = null;
      return;
    }
    if (a.gape <= 0) s.slip();
    const h = knot(a);
    s.update(dt, a.x - Math.sin(rot) * h, a.y + Math.cos(rot) * h);
  }

  /** A new phase begins. */
  private turn(ph: string): void {
    const { a, p } = this;
    this.flip = ph === 'hop' && this.phase === 'shoulders' ? 1 : 0;
    this.tap = false;
    if (ph === 'land') {
      p.squash.kick(-8);
      p.jig.kick(16);
    }
    if (ph === 'down') {
      this.tilt = ((((a.angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      this.lift = 0;
      p.squash.kick(-4);
    }
    if (ph === 'over') p.squash.kick(6);
    if (ph === 'flee' && a.bun) p.squash.kick(6);
    if (ph === 'leap') p.squash.kick(5);
    if (ph === 'exit') this.gone = 0;
    if (ph === 'fall') this.halo(false);
  }

  /** The way out: sunk through the floor, hooked, or gone in smoke. */
  private leave(dt: number, x: number, y: number, z: number, s: Sight): [number, number, number, number, number] {
    const a = this.a,
      k = a.size,
      t = (this.gone += dt);
    let rot = this.tilt,
      sc = k;
    if (a.exit === 'trap' || a.boss) {
      const q = clamp((t - 0.16) / 0.5);
      y += 0.35 * hump(clamp(t / 0.2)) - q * q * (a.ry * 2 + 1.0) * 1.25;
      sc = k * (1 - 0.35 * q);
      rot = Math.sin(t * 20) * 0.08 * (1 - q);
    } else if (a.exit === 'hook') {
      const q = clamp((t - 0.3) / 0.5);
      x += a.side * (q * q * 7 - 0.1 * hump(clamp((t - 0.2) / 0.12)));
      rot = -a.side * 0.35 * smooth(0.2, 0.4, t);
      y += 0.1 * hump(q * 3);
    } else {
      if (t - dt < 0.16 && t >= 0.16) {
        s.bits.puff(v1.set(x, y, z), 12, '#e8dcff', 0.42 * k, 2.4, { life: 0.8 });
        s.bits.stars(v1.set(x, y, z), 6, 4, 0.12, ['#ffd23a', '#ff8fd0', '#8fe0ff']);
      }
      sc = k * (1 - ease.in(clamp(t / 0.2)));
      if (t < 0.16) sc = k * (1 + 0.2 * hump(t / 0.16));
      if (sc < 0.02) sc = 0.0001;
    }
    return [x, y, z, rot, sc];
  }
  get left(): number {
    return this.gone;
  }

  /** Umbrella, saucepan, bun, food in the hand. */
  private dress(dt: number, s: Sight, goal: (i: number, x: number, y: number, z: number, tw?: number) => void): void {
    const { a, p } = this;
    if (this.pan && !a.pan) this.losePan();
    if (!this.pan && a.pan) this.wearPan();
    if (this.umbrella) {
      const U = this.umbrella,
        on = a.umbrella && a.phase !== 'exit';
      if (!on && U.visible) {
        U.visible = false;
        s.bits.puff(v1.copy(this.at).add(v2.set(0, 1.2, 0.2)), 4, '#ff9fc0', 0.2, 1.4);
      }
      if (on) {
        this.brolly = damp(this.brolly, a.gag === 'shield' ? 1 : 0, 11, dt);
        this.brollyKick = damp(this.brollyKick, 0, 6, dt);
        if (this.canopy) this.canopy.uFlash.value = Math.max(0, this.canopy.uFlash.value - dt * 6);
        const b = this.brolly,
          w = Math.sin(this.t * 1.6) * 0.06,
          kick = this.brollyKick * Math.sin(this.t * 40) * 0.25;
        U.position.set(lerp(0.1, 0.0, b), lerp(0.42, -0.25, b), lerp(0.16, 0.55, b));
        U.rotation.set(lerp(-0.05, 1.28, b) + kick, 0, w * (1 - b) + kick * 0.5);
        U.scale.setScalar(1 + this.brollyKick * 0.12);
        goal(0, lerp(0.1, 0.06, b), lerp(0.6, -0.12, b), lerp(0.2, 0.62, b));
        goal(1, lerp(0.1, -0.06, b), lerp(0.44, -0.2, b), lerp(0.2, 0.58, b));
      }
    }
    if (a.bun && !this.bun) {
      this.bun = propMesh('bolle', true, p.look);
      fasten(STANDS[a.kind] === undefined ? p.group : p.bones.body!, this.bun);
      p.squash.kick(5);
    } else if (!a.bun && this.bun) {
      this.bun.removeFromParent();
      this.bun = null;
    }
    const b = this.held_;
    if (this.bun && a.loot) {
      // On show, and with so many bites out of it.
      const { geo } = model(bitten(a.loot.n)),
        k = 1 - Math.exp(-(a.frozen > 0 ? 0 : 20) * dt);
      if (this.bun.geometry !== geo) this.bun.geometry = geo;
      if (b) {
        const l = p.lean.x;
        // (Whatever it does with its body, it keeps it on its head.)
        this.bun.position.lerp(v1.set(b[0] - Math.sin(l) * b[1], b[1] * Math.cos(l), b[2]), this.shown ? k : 1);
        this.bun.rotation.set(damp(this.bun.rotation.x, b[3], 16, dt), 0, b[4] + l);
        this.bun.scale.setScalar((0.95 * b[5]) / a.size);
        this.shown = true;
      }
    } else if (this.bun && STANDS[a.kind] !== undefined) {
      // In both hands, held to the chest: over their heads there is no room for it.
      this.bun.position.set(0, (a.kind === 'aria' ? 0.36 : 0.1) + 0.02 * Math.sin(this.t * 13), 0.52);
      this.bun.rotation.set(0.42, 0, 0.1 * Math.sin(this.t * 9));
      this.bun.scale.setScalar(0.9 / a.size);
    } else if (this.bun && a.doll) {
      this.bun.position.set(0, 0.02 + 0.02 * Math.sin(this.t * 13), (p.ex.radius ?? 0.3) + 0.3);
      this.bun.rotation.set(0.42, 0, 0.1 * Math.sin(this.t * 9));
      this.bun.scale.setScalar(0.8 / a.size);
    } else if (this.bun && a.boss) {
      const m = p.arms[this.loot]!;
      this.bun.position
        .copy(m.now)
        .add(p.restOf('body'))
        .add(v1.set(m.s * 0.1, 0.2, 0.22));
      this.bun.rotation.set(0.42, 0, 0.16 * Math.sin(this.t * 7));
      this.bun.scale.setScalar(1.15 / a.size);
    } else if (this.bun) {
      const top = p.ex.top ?? 0.6;
      this.bun.position.set(0, top + 0.3 + 0.03 * Math.sin(this.t * 15), 0.06);
      this.bun.rotation.set(0.42, 0, 0.14 * Math.sin(this.t * 9));
      this.bun.scale.setScalar(0.95 / a.size);
      if (a.kind === 'flaks') this.bun.position.set(0, (p.ex.foot ?? -0.5) - 0.22, 0.1);
    }
    if (a.held && !this.held) {
      this.held = foodMesh(a.held, p.look);
      this.held.scale.multiplyScalar(1 / a.size);
      this.p.group.add(this.held);
    } else if (!a.held && this.held) {
      this.held.removeFromParent();
      this.held = null;
    }
    if (this.held) {
      const m = p.arms[1 - this.hand];
      if (m) this.held.position.copy(m.now).add(v1.set(m.s * 0.06, 0.1, 0.05));
      this.held.rotation.z = Math.sin(this.t * 7) * 0.25;
    }
  }
  private freeze(on: boolean): void {
    if (on && !this.ice) {
      const a = this.a,
        k = a.size;
      this.ice = iceBlock((a.rx / k) * 1.22, ((a.ry + a.foot) / k) * 0.56);
      this.ice.position.set(0, ((a.ry - a.foot) / 2 + this.rise) / k, 0.45);
      this.p.group.add(this.ice);
    }
    if (!on && this.ice) {
      this.ice.removeFromParent();
      this.ice = null;
    }
  }
  private halo(on: boolean): void {
    if (on && !this.stars) {
      starGeo ??= sheet([{ shape: star(0.13), top: '#ffe04a', low: '#ffa52a', line: 0.026 }]);
      this.stars = new THREE.Group();
      for (let i = 0; i < 4; i++) this.stars.add(new THREE.Mesh(starGeo, paintMaterial()));
      this.p.group.parent!.add(this.stars);
    }
    if (!on && this.stars) {
      this.stars.removeFromParent();
      this.stars = null;
    }
    if (this.stars) {
      const a = this.a,
        q = this.t * 5.5,
        r = a.rx * 0.95;
      this.stars.position.set(a.x, this.at.y + a.ry + 0.22, a.z);
      this.stars.children.forEach((c, i) => {
        const w = q + (i / 4) * TAU;
        const n = Math.sin(w);
        c.position.set(Math.cos(w) * r, 0.07 * Math.sin(w * 2) - n * 0.1, n * r * 0.55);
        c.scale.setScalar(1 + 0.22 * n);
        c.rotation.z = 0.25 * Math.sin(w * 2);
      });
    }
  }
  /** The colour of what it is made of (for tufts and drops). */
  get colour(): string {
    return this.suit.a;
  }
  juice(): string {
    return this.a.held ? DISH[this.a.held].juice : this.colour;
  }
  dispose(): void {
    this.sly?.dispose();
    this.paper?.dispose();
    this.halo(false);
    this.stub?.dispose();
    this.stub = null;
    this.seat?.removeFromParent();
    this.p.dispose();
    if (this.umbrella)
      this.umbrella.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) drop(m);
      });
  }
}
