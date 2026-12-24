import * as THREE from 'three';
import { clamp, fx, lerp, Spring, TAU } from '../core/math';
import { inkShape } from '../gfx/ink';
import {
  eyeMaterial,
  EyeWays,
  inkMaterial,
  jellyMaterial,
  LINE,
  Look,
  makeLook,
  MAX_SPLATS,
  Shade,
  shadeMaterial,
  skinMaterial,
} from '../gfx/skin';
import { body, Creature, Extras, shadowOnly } from './models';

export interface Face {
  /** Mouth: 0 shut .. 1 as modelled .. 1.6 roaring. */ open: number;
  /** Corners of the mouth: -1 down .. 1 up. */ smile: number;
  /** Upper lid (1 wide open .. 0 shut) and lower lid (0 out of the way .. 1). */ lid: number;
  squint: number;
  /** -1 cross .. 1 worried. */ mood: number;
  brow: number;
  pupil: number;
  tongue: number;
  dizzy: number;
}
export const FACES = {
  glad: { open: 0.75, smile: 0.7, lid: 0.85, squint: 0.1, mood: 0.1, brow: 0.2, pupil: 0.6, tongue: 0, dizzy: 0 },
  smug: { open: 0.3, smile: 1, lid: 0.45, squint: 0.35, mood: -0.35, brow: 0.1, pupil: 0.45, tongue: 0, dizzy: 0 },
  laugh: { open: 1.25, smile: 1, lid: 0.12, squint: 0.75, mood: 0.1, brow: 0.5, pupil: 0.5, tongue: 0.1, dizzy: 0 },
  tease: { open: 0.85, smile: 0.8, lid: 0.5, squint: 0.4, mood: -0.1, brow: 0.5, pupil: 0.5, tongue: 1, dizzy: 0 },
  wow: { open: 1.0, smile: -0.1, lid: 1.15, squint: 0, mood: 0.35, brow: 1, pupil: 0.15, tongue: 0, dizzy: 0 },
  scared: { open: 0.65, smile: -0.9, lid: 1.1, squint: 0.1, mood: 1, brow: 0.7, pupil: 0.05, tongue: 0, dizzy: 0 },
  angry: { open: 0.55, smile: -0.7, lid: 0.6, squint: 0.3, mood: -1, brow: -0.5, pupil: 0.3, tongue: 0, dizzy: 0 },
  scream: { open: 1.6, smile: -0.3, lid: 1.15, squint: 0, mood: 0.8, brow: 1, pupil: 0.05, tongue: 0.25, dizzy: 0 },
  dizzy: { open: 0.7, smile: 0.1, lid: 0.8, squint: 0.1, mood: 0.6, brow: 0.3, pupil: 0.5, tongue: 0.6, dizzy: 1 },
  ouch: { open: 1.1, smile: -0.8, lid: 0.0, squint: 1, mood: 0.5, brow: -0.3, pupil: 0.3, tongue: 0.2, dizzy: 0 },
  sleepy: { open: 0.25, smile: 0.1, lid: 0.15, squint: 0.1, mood: 0.4, brow: 0.1, pupil: 0.5, tongue: 0, dizzy: 0 },
  blind: { open: 0.45, smile: -0.35, lid: 0.2, squint: 0.85, mood: 0.45, brow: -0.25, pupil: 0.1, tongue: 0, dizzy: 0 },
  blow: { open: 0.4, smile: -1, lid: 0.3, squint: 0.6, mood: 0.2, brow: 0.7, pupil: 0.4, tongue: 0, dizzy: 0 },
  shut: { open: 0.05, smile: 0.4, lid: 0.8, squint: 0.1, mood: 0, brow: 0.1, pupil: 0.5, tongue: 0, dizzy: 0 },
} satisfies Record<string, Face>;
export type FaceName = keyof typeof FACES;

/** How far the jaw swings up before the mouth is shut (radians). */
const JAW: Record<Creature, number> = {
  lodden: 0.5,
  klump: 0.27,
  prikk: 0.31,
  blekk: 0,
  flaks: 0.42,
  gele: 0.48,
  abra: 0.3,
  slenga: 0.36,
  dusk: 0.28,
  kong: 0.6,
  snorre: 0.36,
  dukke: 0.3,
  lusken: 0.36,
};

interface Limb {
  a: THREE.Bone;
  b: THREE.Bone;
  c: THREE.Bone;
  s: number;
  at: THREE.Vector3;
  l1: number;
  l2: number;
  axis: 'x' | 'y';
  goal: THREE.Vector3;
  now: THREE.Vector3;
  vel: THREE.Vector3;
  twist: number;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const t1 = V(),
  t2 = V(),
  t3 = V(),
  bx = V(),
  by = V(),
  bz = V(),
  mat = new THREE.Matrix4(),
  q1 = new THREE.Quaternion();
const eyeGeo = inkShape(new THREE.SphereGeometry(1, 20, 14)),
  browGeo = inkShape(new THREE.CapsuleGeometry(1, 3.4, 3, 8).rotateZ(Math.PI / 2));

export interface Colours {
  a: string;
  b: string;
  c: string;
  iris: string;
  brow?: string;
  print?: [number, number, number, number];
}

/** A creature on the stage: bones moved by springs, a face that means it,
 *  and rubber arms that always reach what they hold. The game says where it
 *  is and what it feels; everything in between happens here. */
export class Puppet {
  /** Calm pictures: a blow does not shine so brightly. */
  static calm = false;
  readonly group = new THREE.Group();
  readonly look: Look;
  private lit = 0;
  readonly ex: Extras;
  readonly bones: Record<string, THREE.Bone> = {};
  private rest: Record<string, THREE.Vector3> = {};
  readonly arms: Limb[] = [];
  readonly legs: Limb[] = [];
  private eyes: { mesh: THREE.Mesh; u: EyeWays; s: number }[] = [];
  private brows: { m: THREE.Mesh; s: number }[] = [];
  readonly face: Face = { ...FACES.glad };
  want: Face = { ...FACES.glad };
  /** How the whole body stands: turned, leaning, nodding. */
  readonly yaw = new Spring(0, 90, 14);
  readonly lean = new Spring(0, 70, 8);
  readonly nod = new Spring(0, 90, 10);
  readonly squash = new Spring(1, 260, 11);
  /** Its back to us. Nobody turns in the round: a figure is turned over like
   *  a sheet of paper (whoever moves it makes it thin for a moment). */
  back = false;
  readonly headTurn = new Spring(0, 110, 13);
  readonly headNod = new Spring(0, 110, 12);
  readonly headTilt = new Spring(0, 90, 9);
  readonly jig = new Spring(0, 130, 7); // ears, horns, tail, hair
  readonly hatUp = new Spring(0, 150, 8);
  readonly vel = V();
  private lastVel = V();
  private acc = V();
  gaze = V(0, 0, 1);
  private gz = V(0, 0, 1);
  private blink = 1 + fx.f(3);
  private blinkT = 9;
  private saccade = 0;
  private sac = V();
  flap = 0;
  flapAmp = 0;
  walk = -1;
  dangle = 1;
  tremble = 0;
  wag = 0.25;
  /** Where a foot is held, if something holds it (as the arms' goals, from the middle of the body). */ readonly footing: (THREE.Vector3 | null)[] =
    [null, null];
  time = fx.f(20);
  alive = true;
  readonly size: number;
  readonly mesh: THREE.SkinnedMesh;

  /** With `shade` it is not somebody but the shadow of somebody. */
  constructor(
    readonly kind: Creature,
    col: Colours,
    size = 1,
    shade?: Shade,
  ) {
    this.size = size;
    const b = body(kind);
    this.ex = b.model.ex;
    this.mesh = b.mesh;
    this.look = makeLook(col.a, col.b, col.c);
    if (col.print) this.look.uPattern.value.set(...col.print);
    b.mesh.material = shade
      ? shadeMaterial(this.look, shade)
      : this.ex.jelly
        ? jellyMaterial(this.look)
        : skinMaterial(this.look);
    b.mesh.castShadow = !shade;
    b.mesh.frustumCulled = false;
    shadowOnly(b.mesh);
    if (this.ex.jelly) b.mesh.renderOrder = 2;
    this.group.add(b.root);
    this.group.scale.setScalar(size);
    for (const o of b.mesh.skeleton.bones) {
      this.bones[o.name] = o;
    }
    // Rest places in the model's own space.
    for (const o of b.mesh.skeleton.bones) {
      const p = V();
      let n: THREE.Object3D | null = o;
      while (n && (n as THREE.Bone).isBone) {
        p.add(n.position);
        n = n.parent;
      }
      this.rest[o.name] = p;
    }
    const B = this.bones,
      R = this.rest,
      bodyAt = R.body!;
    // (One of them has four arms: the other pair comes after the first.)
    for (const k of ['', '2'])
      for (const s of [1, -1]) {
        const S = k + (s > 0 ? 'L' : 'R');
        if (B['armA' + S]) this.arms.push(this.limb(B['armA' + S]!, B['armB' + S]!, B['hand' + S]!, s, 'x', bodyAt));
      }
    for (const s of [1, -1]) {
      const S = s > 0 ? 'L' : 'R';
      if (B['legA' + S]) this.legs.push(this.limb(B['legA' + S]!, B['legB' + S]!, B['foot' + S]!, s, 'y', bodyAt));
    }
    const head = B.head!,
      h0 = R.head!,
      eyes = this.ex.eyes ?? [],
      one = eyes.length === 1;
    for (const [x, y, z, r] of eyes) {
      const s = one ? 0 : Math.sign(x);
      const u: EyeWays = {
        uGaze: { value: V(0, 0, 1) },
        uPupil: { value: 0.5 },
        uIris: { value: new THREE.Color(col.iris) },
        uDizzy: { value: 0 },
        uLid: { value: V(1, -1.2, 0) },
        uPop: { value: r * size * 0.62 },
      };
      const mesh = new THREE.Mesh(eyeGeo, eyeMaterial({ ...this.look, uLine: { value: LINE * 0.62 } }, u, shade));
      mesh.position.set(x, y, z).sub(h0);
      mesh.scale.setScalar(r);
      head.add(mesh);
      if (this.ex.jelly) mesh.renderOrder = 3;
      if (shade) mesh.renderOrder = 0.1;
      this.eyes.push({ mesh, u, s });
    }
    if (this.ex.brow && !shade) {
      const L = { ...this.look, uLine: { value: LINE * 0.7 }, uA: { value: new THREE.Color(col.brow ?? col.c) } },
        mm = inkMaterial(L, { paint: 'plain', pop: 0.12 * size });
      for (const s of one ? [0] : [1, -1]) {
        const m = new THREE.Mesh(browGeo, mm);
        if (this.ex.jelly) m.renderOrder = 3;
        head.add(m);
        this.brows.push({ m, s });
      }
    }
  }

  private limb(a: THREE.Bone, b: THREE.Bone, c: THREE.Bone, s: number, axis: 'x' | 'y', o: THREE.Vector3): Limb {
    const A = this.rest[a.name]!.clone().sub(o),
      B = this.rest[b.name]!.clone().sub(o),
      C = this.rest[c.name]!.clone().sub(o);
    return {
      a,
      b,
      c,
      s,
      at: A,
      l1: A.distanceTo(B),
      l2: B.distanceTo(C),
      axis,
      goal: C.clone(),
      now: C.clone(),
      vel: V(),
      twist: 0,
    };
  }

  /** Where a bone rests, in the creature's own space. */
  restOf(b: string): THREE.Vector3 {
    return this.rest[b]!;
  }
  /** A point given in the creature's own space, in the space of its body bone. */
  toBody(p: THREE.Vector3): THREE.Vector3 {
    return p.sub(this.rest.body!);
  }
  /** A point on the stage, in the space of the body bone (as it stands now). */
  worldToBody(p: THREE.Vector3): THREE.Vector3 {
    return this.bones.body!.worldToLocal(p);
  }

  feel(f: FaceName | Face): void {
    this.want = typeof f === 'string' ? FACES[f] : f;
  }

  /** The wind on the stage (-1 .. 1), felt by all of them; and hair that stands on end (1: just now). */ static wind = 0;
  stir = 0;
  hitBy(dir: THREE.Vector3, power: number): void {
    this.squash.kick(-9 * power);
    this.lean.kick(-dir.x * 9 * power);
    this.nod.kick(-5 * power);
    this.headTilt.kick(dir.x * 14 * power);
    this.jig.kick(18 * power);
    this.hatUp.kick(3.4 * power);
  }

  /** White for a moment, as when a blow lands in a cartoon. */
  shine(amount = 0.86, s = 0.07): void {
    this.look.uFlash.value = amount * (Puppet.calm ? 0.35 : 1);
    this.lit = s;
  }

  splat(at: THREE.Vector3, r: number, col: string): void {
    const L = this.look;
    let k = 0;
    for (let i = 0; i < MAX_SPLATS; i++)
      if (L.uSplat.value[i]!.w <= 0) {
        k = i;
        break;
      } else if (L.uSplat.value[i]!.w < L.uSplat.value[k]!.w) k = i;
    L.uSplat.value[k]!.set(at.x, at.y, at.z, r);
    L.uSplatCol.value[k]!.set(col);
  }

  /** Where the head is now, on the stage. */
  headAt(out = V()): THREE.Vector3 {
    return this.bones.head!.getWorldPosition(out);
  }

  update(dt: number, real = dt): void {
    this.look.uCard.value = this.group.getWorldPosition(t1).z;
    if (dt <= 0) return;
    this.time += dt;
    const t = this.time,
      B = this.bones,
      R = this.rest,
      f = this.face,
      w = this.want;
    // How it is being thrown about.
    this.acc
      .copy(this.vel)
      .sub(this.lastVel)
      .divideScalar(Math.max(dt, 1 / 240))
      .clampLength(0, 60);
    this.lastVel.copy(this.vel);
    // ---- the face follows the feeling, quickly
    const q = 1 - Math.exp(-16 * dt);
    for (const k of Object.keys(f) as (keyof Face)[]) f[k] += (w[k] - f[k]) * q;
    this.blink -= dt;
    if (this.blink < 0) {
      this.blink = 1.4 + fx.f(3.2);
      this.blinkT = 0;
    }
    this.blinkT += dt;
    const bl = this.blinkT < 0.16 ? Math.abs(this.blinkT / 0.08 - 1) : 1;
    this.saccade -= dt;
    if (this.saccade < 0) {
      this.saccade = 0.4 + fx.f(1.4);
      this.sac.set(fx.f(-0.16, 0.16), fx.f(-0.1, 0.1), 0);
    }
    this.gz.lerp(t1.copy(this.gaze).add(this.sac), 1 - Math.exp(-14 * dt));
    for (const e of this.eyes) {
      e.u.uGaze.value.set(this.gz.x - e.s * 0.1, this.gz.y, Math.max(0.35, this.gz.z)).normalize();
      e.u.uPupil.value = f.pupil;
      e.u.uDizzy.value = clamp(f.dizzy * 1.4 - 0.2);
      e.u.uLid.value.set(
        lerp(-0.3, 1.05, clamp(f.lid * bl, 0, 1.15)),
        lerp(-1.25, -0.3, f.squint),
        (e.s || 1) * f.mood * (e.s ? 0.42 : 0.0),
      );
    }
    if (this.ex.brow) {
      const [x, y, z, len, th] = this.ex.brow,
        h0 = R.head!;
      for (const b of this.brows) {
        b.m.position.set(
          b.s * x - h0.x,
          y - h0.y + f.brow * th * 1.3 + (f.mood > 0 ? 0.3 : 0.5) * Math.abs(f.mood) * -th * 0.6,
          z - h0.z,
        );
        b.m.rotation.set(-0.25, 0, -b.s * (0.12 + f.mood * 0.42));
        b.m.scale.set(len / 2.7, th * 0.55, th * 0.6);
      }
    }
    // ---- body
    const sq = clamp(this.squash.step(dt, 1), 0.45, 1.7),
      wide = 1 / Math.sqrt(sq);
    const root = B.root!;
    const shake = this.tremble * 0.018 * Math.sin(t * 71);
    root.position.set(shake, 0, 0);
    root.rotation.set(
      this.nod.step(dt) * (this.back ? -1 : 1),
      this.yaw.step(dt) + (this.back ? Math.PI : 0),
      this.lean.step(dt),
      'ZYX',
    );
    B.body!.scale.set(wide, sq, wide);
    const gape = clamp(f.open - 0.55, 0, 1.2);
    B.head!.rotation.set(this.headNod.step(dt) - gape * 0.24, this.headTurn.step(dt), this.headTilt.step(dt));
    if (B.jaw)
      B.jaw.rotation.x =
        this.kind === 'blekk' ? 0 : lerp(-JAW[this.kind], 0.05, clamp(f.open)) + Math.max(0, f.open - 1) * 0.55;
    if (this.kind === 'blekk') B.jaw!.scale.set(0.8 + f.open * 0.35, 0.55 + f.open * 0.6, 1 + f.open * 0.25);
    for (const s of [1, -1]) {
      const l = B[s > 0 ? 'lipL' : 'lipR'];
      if (l) {
        const r = R[l.name]!,
          o = R.body!,
          u = this.ex.radius ?? 0.6;
        l.position.set(
          r.x - o.x + s * f.smile * 0.035 * u,
          r.y - o.y + f.smile * 0.1 * u + (1 - clamp(f.open)) * -0.05 * u,
          r.z - o.z,
        );
      }
    }
    if (B.tongueA) {
      const o = R.jaw!,
        k = clamp(f.tongue),
        u = (this.ex.radius ?? 0.6) / 0.6,
        wob = k * Math.sin(t * 17);
      const a = R.tongueA!,
        b = R.tongueB!,
        c = R.tongueC!;
      B.tongueA.position.set(a.x - o.x, a.y - o.y, a.z - o.z + k * 0.06 * u);
      B.tongueB!.position.set(wob * 0.02 * u, b.y - o.y + k * 0.045 * u, b.z - o.z + k * 0.17 * u);
      B.tongueC!.position.set(wob * 0.075 * u, c.y - o.y - k * 0.075 * u, c.z - o.z + k * 0.27 * u);
      B.tongueB!.rotation.set(k * 0.35, wob * 0.3, 0);
      B.tongueC!.rotation.set(k * 0.95, wob * 0.5, 0);
    }
    // ---- loose ends lag behind
    const j = this.jig.step(dt, clamp(-this.acc.y * 0.012, -0.5, 0.5));
    const side = clamp(-this.acc.x * 0.02 - this.vel.x * 0.03, -0.6, 0.6);
    for (const s of [1, -1]) {
      const e = B[s > 0 ? 'earL' : 'earR'];
      if (e) e.rotation.set(-j * 0.5, 0, s * j * 0.7 + side * 0.5 + s * 0.05 * Math.sin(t * 2.1 + s));
    }
    // Long ones have a joint, and can be flown with (after a fashion).
    if (B.earBL) {
      const fl = clamp(this.flapAmp);
      for (const s of [1, -1]) {
        const S = s > 0 ? 'L' : 'R';
        B['ear' + S]!.rotation.z += s * fl * (0.62 * Math.sin(this.flap) - 0.3);
        B['earB' + S]!.rotation.set(
          0,
          0,
          s * (j * 0.6 + fl * 0.85 * Math.sin(this.flap - 1.1)) + side * 0.5 + s * 0.06 * Math.sin(t * 2.1 - 0.8 + s),
        );
      }
    }
    if (B.hair) B.hair.rotation.set(-j * 0.8 + 0.05 * Math.sin(t * 3), 0, side + 0.1 * Math.sin(t * 2.3));
    if (B.hat) {
      const r = R.hat!,
        h = R.head!;
      const up = Math.max(0, this.hatUp.step(dt));
      B.hat.position.set(r.x - h.x, r.y - h.y + up * 0.5, r.z - h.z);
      B.hat.rotation.z = side * 0.3 + Math.sin(t * 9) * Math.min(up, 0.5) * 0.6;
    }
    if (B.drip) B.drip.scale.set(1, 1 + 0.16 * Math.sin(t * 2.7) + j * 0.5, 1);
    if (B.capeA) {
      const W = Puppet.wind,
        f = W * 0.1 * Math.sin(t * 13);
      B.capeA.rotation.set(-0.06 + j * 0.3 + 0.05 * Math.sin(t * 1.9), 0, side * 0.35 + W * 0.28 + f);
      B.capeB!.rotation.set(-0.12 + j * 0.6 + 0.09 * Math.sin(t * 1.9 - 0.7), 0, side * 0.7 + W * 0.45 + f * 1.8);
    }
    this.tail(t, side, j);
    if (this.ex.tentacles) this.tentacles(t, side, j);
    if (B.wingAL)
      for (const s of [1, -1]) {
        const S = s > 0 ? 'L' : 'R',
          a = B['wingA' + S]!,
          b = B['wingB' + S]!,
          o = R.body!,
          ra = R[a.name]!,
          rb = R[b.name]!;
        const p = this.flap,
          up = Math.sin(p) * this.flapAmp,
          tip = Math.sin(p - 0.9) * this.flapAmp * 1.1;
        a.rotation.set(0, -s * 0.18, s * (0.15 + up), 'YXZ');
        const d = t1.copy(rb).sub(ra).applyEuler(a.rotation);
        b.position.copy(ra).sub(o).add(d);
        b.rotation.set(0, -s * 0.34, s * (0.1 + tip), 'YXZ');
      }
    // ---- arms and legs
    for (const a of this.arms) this.reach(a, dt, 150, 15);
    for (let i = 0; i < this.legs.length; i++) {
      const l = this.legs[i]!,
        len = l.l1 + l.l2;
      const held = this.footing[i];
      if (held) {
        l.goal.copy(held);
        this.reach(l, dt, 150, 14);
      } else if (this.walk >= 0) {
        const ph = this.walk * TAU + (i ? Math.PI : 0),
          st = Math.sin(ph),
          li = Math.max(0, Math.cos(ph));
        l.goal.set(l.at.x, l.at.y - len + li * len * 0.75, l.at.z + st * len * 0.95);
        l.now.lerp(l.goal, 1 - Math.exp(-40 * dt));
        l.vel.set(0, 0, 0);
        this.pose(l, l.now);
      } else {
        const kick = Math.sin(t * 3.1 + i * 2.4) * 0.12 * this.dangle;
        t2.set(
          clamp(-this.vel.x * 0.06 - this.acc.x * 0.012, -0.7, 0.7),
          clamp(-this.acc.y * 0.006, -0.25, 0.35),
          kick + 0.12,
        ).multiplyScalar(len);
        l.goal.set(l.at.x + l.s * 0.03, l.at.y - len * 0.97, l.at.z).add(t2);
        this.reach(l, dt, 110, 8);
      }
    }
    // The coat hangs, and lags behind.
    const u = this.look.uSway.value,
      g = 1 - Math.exp(-9 * dt);
    q1.setFromEuler(root.rotation).invert();
    t1.set(
      clamp(-this.vel.x * 0.22 - this.acc.x * 0.015 + Puppet.wind * 0.9, -1.2, 1.2),
      clamp(-this.vel.y * 0.12, -0.7, 1.2),
      clamp(-this.vel.z * 0.2, -1, 1),
    ).applyQuaternion(q1);
    if (this.stir > 0) {
      this.stir = Math.max(0, this.stir - dt * 5);
      t1.y += 1.3 * this.stir;
      t1.x += Math.sin(this.time * 70) * 0.35 * this.stir;
    }
    u.lerp(t1, g);
    const L = this.look;
    if (this.lit > 0 && (this.lit -= real) <= 0) L.uFlash.value = 0;
    for (const s of L.uSplat.value) if (s.w > 0) s.w = Math.max(0, s.w - dt * 0.012);
  }

  private tail(t: number, side: number, j: number): void {
    const B = this.bones,
      R = this.rest;
    if (!B.tail) return;
    const w = Math.sin(t * (4 + this.wag * 9)) * this.wag;
    if (!B.tailB) {
      B.tail.rotation.set(j * 0.6 + 0.35, w - side, 0);
      return;
    }
    // A long one: curls upwards, each joint a little later.
    const o = R.body!;
    let px = R.tail!.x - o.x,
      py = R.tail!.y - o.y,
      pz = R.tail!.z - o.z,
      up = 0.15,
      yw = 0;
    for (const n of ['tail', 'tailB', 'tailC']) {
      const b = B[n]!;
      up += 0.55 + j * 0.3 + 0.12 * Math.sin(t * 2.2 - up);
      yw += w * 0.5 - side * 0.4;
      b.position.set(px, py, pz);
      b.rotation.set(up, yw, 0, 'YXZ');
      t1.set(0, 0, -0.24).applyEuler(b.rotation);
      px += t1.x;
      py += t1.y;
      pz += t1.z;
    }
  }

  /** Six arms with a mind of their own. `goal` of the first two can hold on. */
  hold: THREE.Vector3 | null = null;
  /** One arm lifted to wave: how far (0..1) and which side (-1 or 1). */
  salute = 0;
  saluteSide = 1;
  private tentacles(t: number, side: number, j: number): void {
    const B = this.bones,
      R = this.rest,
      o = R.body!;
    for (let i = 0; i < 6; i++) {
      const a0 = B[`t${i}A`]!,
        r = R[a0.name]!;
      const out = Math.atan2(r.x, r.z),
        ox = Math.sin(out),
        oz = Math.cos(out);
      let px = r.x - o.x,
        py = r.y - o.y,
        pz = r.z - o.z;
      const grip = this.hold && (i === 0 || i === 5);
      for (let k = 0; k < 4; k++) {
        const b = B[`t${i}${'ABCD'[k]}`]!,
          len = k < 3 ? R[`t${i}${'ABCD'[k + 1]}`]!.y - R[b.name]!.y : -0.18;
        let dx: number, dy: number, dz: number;
        if (grip) {
          // Winding round the rope above it.
          t1.copy(this.hold!);
          const th = t * 1.2 + i + k * 1.9;
          t1.x += Math.sin(th) * 0.07 * k;
          t1.z += Math.cos(th) * 0.07 * k;
          t1.y += -0.3 + k * 0.13;
          dx = t1.x - px;
          dy = t1.y - py;
          dz = t1.z - pz;
        } else {
          const wave =
            0.32 + 0.42 * Math.sin(t * 2.6 + i * 1.05 - k * 0.95) * (0.4 + k * 0.3) - j * 0.5 + this.flapAmp * 0.8;
          const sw = 0.3 * Math.sin(t * 1.7 + i * 2.1 - k * 0.7) + side * (0.5 + k * 0.3);
          dx = ox * wave + sw * Math.abs(oz) + side * 0.3;
          dy = -1;
          dz = oz * wave - sw * ox * 0.5;
          if (this.salute > 0.01 && i === (this.saluteSide > 0 ? 1 : 4)) {
            // out, up, and from side to side
            const u = this.salute,
              q = Math.sin(t * 12 - k * 0.8);
            dx = lerp(dx, this.saluteSide * (k === 0 ? 1.0 : 0.42 + 0.75 * q * (k / 3)), u);
            dy = lerp(dy, k === 0 ? 0.25 : 1.1, u);
            dz = lerp(dz, 0.45, u);
          }
        }
        const n = Math.hypot(dx, dy, dz) || 1,
          L = Math.abs(len),
          stretch = grip ? clamp((n / 4 / L) * (4 - k), 1, 1.6) : 1;
        by.set(-dx / n, -dy / n, -dz / n);
        bz.set(ox, 0, oz);
        bx.crossVectors(by, bz).normalize();
        bz.crossVectors(bx, by);
        // The model's own front must stay its front: undo the outward turn.
        mat.makeBasis(bx, by, bz);
        q1.setFromRotationMatrix(mat);
        b.quaternion.setFromAxisAngle(t2.set(0, 1, 0), -out).premultiply(q1);
        b.position.set(px, py, pz);
        b.scale.set(1, stretch, 1);
        px += (dx / n) * L * stretch;
        py += (dy / n) * L * stretch;
        pz += (dz / n) * L * stretch;
      }
    }
  }

  private reach(l: Limb, dt: number, k: number, c: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.008)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      t1.copy(l.goal).sub(l.now).multiplyScalar(k).addScaledVector(l.vel, -c);
      l.vel.addScaledVector(t1, h);
      l.now.addScaledVector(l.vel, h);
    }
    this.pose(l, l.now);
  }

  /** Two bones from the shoulder to `to`, bending out and down; if it is too
   *  far away the arm stretches. */
  pose(l: Limb, to: THREE.Vector3): void {
    const arm = l.axis === 'x',
      d = t1.copy(to).sub(l.at),
      full = l.l1 + l.l2;
    let D = d.length();
    if (D < 1e-4) {
      d.set(0, -1e-3, 0);
      D = 1e-3;
    }
    const st = clamp(D / (full * 0.985), 1, 2.4),
      a = l.l1 * st,
      b = l.l2 * st;
    const e = d.clone().divideScalar(D);
    const x = clamp((a * a - b * b + D * D) / (2 * D), -a, a),
      h = Math.sqrt(Math.max(0, a * a - x * x));
    if (arm) t2.set(l.s * 0.8, -0.75, -0.25);
    else t2.set(l.s * 0.15, 0.1, 1);
    t2.addScaledVector(e, -t2.dot(e)).normalize();
    const el = t3.copy(l.at).addScaledVector(e, x).addScaledVector(t2, h).clone();
    const thin = 1 / Math.sqrt(st);
    this.bone(l.a, l.at, t1.copy(el).sub(l.at), l, st, thin, 0);
    this.bone(l.b, el, t1.copy(to).sub(el), l, st, thin, 0);
    this.bone(l.c, to, t1.copy(to).sub(el), l, 1, 1, l.twist);
  }

  private bone(
    b: THREE.Bone,
    at: THREE.Vector3,
    dir: THREE.Vector3,
    l: Limb,
    long: number,
    thin: number,
    twist: number,
  ): void {
    dir.normalize();
    bz.set(0, 0, 1);
    if (l.axis === 'x') {
      bx.copy(dir).multiplyScalar(l.s);
      if (Math.abs(bx.z) > 0.97) bz.set(0, 1, 0);
      by.crossVectors(bz, bx).normalize();
      bz.crossVectors(bx, by);
      mat.makeBasis(bx, by, bz);
      b.quaternion.setFromRotationMatrix(mat);
      b.scale.set(long, thin, thin);
      if (twist) b.quaternion.multiply(q1.setFromAxisAngle(t2.set(1, 0, 0), twist));
    } else {
      // A leg: the foot keeps pointing forward.
      const foot = b === l.c;
      by.copy(dir).negate();
      if (foot) by.lerp(t2.set(0, 1, 0), 0.75).normalize();
      if (Math.abs(by.z) > 0.97) bz.set(0, 1, 0);
      bx.crossVectors(by, bz).normalize();
      bz.crossVectors(bx, by);
      mat.makeBasis(bx, by, bz);
      b.quaternion.setFromRotationMatrix(mat);
      b.scale.set(thin, long, thin);
    }
    b.position.copy(at);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      m?.dispose?.();
    });
    this.mesh.skeleton.dispose();
  }
}
