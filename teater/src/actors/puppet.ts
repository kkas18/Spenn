import * as THREE from 'three';
import { clamp, fx, lerp, Spring, TAU } from '../core/math';
import { drop } from '../gfx/keep';
import { Eyes } from '../gfx/eyes';
import { dry, jellyMaterial, LINE, Look, makeLook, Shade, shadeMaterial, skinMaterial, splat } from '../gfx/skin';
import { body, Creature, Extras, fasten, shadowOnly } from './models';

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
  // For those with something up their sleeves (view/tricks.ts).
  dead: { open: 0.5, smile: -0.2, lid: 0, squint: 0.95, mood: 0.5, brow: 0.3, pupil: 0.5, tongue: 1, dizzy: 0 },
  sly: { open: 0.15, smile: 1, lid: 0.85, squint: 0.2, mood: -0.4, brow: 0.8, pupil: 0.4, tongue: 0, dizzy: 0 },
  woe: { open: 1.3, smile: -0.7, lid: 0.12, squint: 0.2, mood: 1, brow: 1, pupil: 0.5, tongue: 0.1, dizzy: 0 },
  plead: { open: 0.3, smile: -0.7, lid: 1, squint: 0.1, mood: 1, brow: 0.9, pupil: 1, tongue: 0, dizzy: 0 },
  oops: { open: 0.5, smile: 1, lid: 1.1, squint: 0.25, mood: 0.8, brow: 0.8, pupil: 0.1, tongue: 0, dizzy: 0 },
  yawn: { open: 1.6, smile: -0.1, lid: 0.08, squint: 0.35, mood: 0.6, brow: 1, pupil: 0.5, tongue: 0.35, dizzy: 0 },
  strain: { open: 0.12, smile: -1, lid: 0.1, squint: 0.8, mood: 0.3, brow: -0.4, pupil: 0.3, tongue: 0, dizzy: 0 },
  dazed: { open: 0.6, smile: 0.2, lid: 0.55, squint: 0.1, mood: 0.6, brow: 0.6, pupil: 0.3, tongue: 0.4, dizzy: 0 },
  // With a mouthful of somebody else's bun (view/gloat.ts).
  chew: { open: 0.2, smile: 1, lid: 0, squint: 0.55, mood: 0.15, brow: 0.75, pupil: 0.5, tongue: 0, dizzy: 0 },
  grin: { open: 0.48, smile: 1, lid: 1.1, squint: 0, mood: 0, brow: 0.7, pupil: 0.3, tongue: 0, dizzy: 0 },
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
  pysen: 0.32,
  eskil: 0.34,
  aria: 0.34,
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

/** Where the lower lid is (radians): out of sight until it has something to do, or there would be two lines under the eye. */
const under = (squint: number): number =>
  squint < 0.3 ? lerp(-1.6, -0.965, clamp((squint - 0.1) / 0.2)) : lerp(-1.25, -0.3, squint);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const t1 = V(),
  t2 = V(),
  t3 = V(),
  bx = V(),
  by = V(),
  bz = V(),
  mat = new THREE.Matrix4(),
  q1 = new THREE.Quaternion();

export interface Colours {
  a: string;
  b: string;
  c: string;
  iris: string;
  brow?: string;
  print?: [number, number, number, number];
  /** The colours of what somebody has in the hand. */ holds?: [string, string, string];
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
  private eyes: Eyes | null = null;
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
  /** An eye shut by itself (0 .. 1): on its left, on its right. Asked for anew in every picture. */ readonly wink = [
    0, 0,
  ];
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
  /** Whoever lives in a box: how far out of it (0 .. 1), how the spring bends (radians), how far the lid is open (0 .. 1)
   *  and how the crank stands (radians). */
  readonly out = new Spring(1, 210, 7);
  readonly bend = new Spring(0, 60, 4);
  readonly lid = new Spring(1, 170, 11);
  crank = 0;
  /** Whoever has a long neck: how far it is stretched (0 .. 1). */ readonly neck = new Spring(0, 90, 9);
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
      // (A box walks by itself, whoever may be in it.)
      if (B['legA' + S])
        this.legs.push(this.limb(B['legA' + S]!, B['legB' + S]!, B['foot' + S]!, s, 'y', R.box ?? bodyAt));
    }
    const head = B.head!,
      h0 = R.head!,
      eyes = this.ex.eyes ?? [];
    if (eyes.length) {
      this.eyes = new Eyes(this.look, eyes, {
        from: h0,
        iris: col.iris,
        line: LINE * 0.62,
        size,
        shade,
        brow: this.ex.brow && !shade ? { colour: col.brow ?? col.c, line: LINE * 0.7 } : undefined,
      });
      if (this.ex.jelly) this.eyes.mesh.renderOrder = 3;
      if (shade) this.eyes.mesh.renderOrder = 0.1;
      fasten(head, this.eyes.mesh);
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

  feel(f: FaceName | Face): void {
    this.want = typeof f === 'string' ? FACES[f] : f;
  }

  /** Nothing weighs anything (0 .. 1): legs drift, and hats and hair would rather be somewhere else. */
  static light = 0;
  /** The wind on the stage (-1 .. 1), felt by all of them; and hair that stands on end (1: just now). */ static wind = 0;
  stir = 0;
  /** Never blinks again. */
  stare(): void {
    this.blink = Infinity;
    this.blinkT = 9;
  }
  /** Has it a face just now? (On the back of a sheet of paper there is none.) */
  show(face: boolean): void {
    if (this.eyes) this.eyes.mesh.visible = face;
  }
  hitBy(dir: THREE.Vector3, power: number): void {
    this.squash.kick(-9 * power);
    this.lean.kick(-dir.x * 9 * power);
    this.nod.kick(-5 * power);
    this.headTilt.kick(dir.x * 14 * power);
    this.jig.kick(18 * power);
    this.hatUp.kick(3.4 * power);
  }

  /** May something light up brightly just now? (The theatre decides: see there.) */
  static bright = (): boolean => true;
  /** White for a moment, as when a blow lands in a cartoon. */
  shine(amount = 0.86, s = 0.07): void {
    const bright = !Puppet.calm && Puppet.bright();
    this.look.uFlash.value = amount * (bright ? 1 : 0.35);
    this.lit = s;
  }

  splat(at: THREE.Vector3, r: number, col: string): void {
    splat(this.look, at.x, at.y, at.z, r, col);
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
    if (this.eyes) {
      this.eyes.pupil.value = f.pupil;
      this.eyes.dizzy.value = clamp(f.dizzy * 1.4 - 0.2);
      for (const e of this.eyes.eyes) {
        e.gaze.set(this.gz.x - e.s * 0.1, this.gz.y, Math.max(0.35, this.gz.z)).normalize();
        const wink = e.s ? this.wink[e.s > 0 ? 0 : 1]! : 0;
        e.lid.set(
          lerp(-0.3, 1.05, clamp(f.lid * bl * (1 - wink), 0, 1.15)),
          under(f.squint),
          (e.s || 1) * f.mood * (e.s ? 0.42 : 0.0),
        );
      }
      if (this.ex.brow) {
        const [x, y, z, len, th] = this.ex.brow,
          h0 = R.head!;
        for (const { s, at } of this.eyes.brows) {
          at.position.set(
            s * x - h0.x,
            y - h0.y + f.brow * th * 1.3 + (f.mood > 0 ? 0.3 : 0.5) * Math.abs(f.mood) * -th * 0.6,
            z - h0.z,
          );
          at.rotation.set(-0.25, 0, -s * (0.12 + f.mood * 0.42));
          at.scale.set(len / 2.7, th * 0.55, th * 0.6);
        }
        this.eyes.moved();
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
          o = (R.skull ?? R.body)!,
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
    if (B.box) this.boxed(dt, wide, sq);
    if (B.skull) this.necked(dt, t);
    // ---- loose ends lag behind
    const L = Puppet.light;
    const j = this.jig.step(dt, clamp(-this.acc.y * 0.012, -0.5, 0.5) + L * (0.42 + 0.12 * Math.sin(t * 1.3)));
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
      const up = Math.max(0, this.hatUp.step(dt)) + L * (0.3 + 0.12 * Math.sin(t * 1.5));
      B.hat.position.set(r.x - h.x, r.y - h.y + up * 0.5, r.z - h.z);
      B.hat.rotation.z = side * 0.3 + Math.sin(t * 9) * Math.min(up, 0.5) * 0.6;
    }
    if (B.gown) B.gown.rotation.set(clamp(this.vel.z * 0.05, -0.2, 0.2), 0, side * 0.32 + 0.025 * Math.sin(t * 2.2));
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
        if (L > 0) {
          t2.y += L * len * (0.34 + 0.16 * Math.sin(t * 1.2 + i * 2.2));
          t2.x += L * len * l.s * 0.3;
          t2.z += L * len * 0.35;
        }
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
      clamp(-this.vel.y * 0.12, -0.7, 1.2) + L * (0.55 + 0.2 * Math.sin(t * 1.7)),
      clamp(-this.vel.z * 0.2, -1, 1),
    ).applyQuaternion(q1);
    if (this.stir > 0) {
      this.stir = Math.max(0, this.stir - dt * 5);
      t1.y += 1.3 * this.stir;
      t1.x += Math.sin(this.time * 70) * 0.35 * this.stir;
    }
    u.lerp(t1, g);
    if (this.lit > 0 && (this.lit -= real) <= 0) this.look.uFlash.value = 0;
    dry(this.look, dt * 0.012);
  }

  /** In a box: he sits on a spring, and the lid stays shut until he wants it open. */
  private boxed(dt: number, wide: number, sq: number): void {
    const B = this.bones,
      R = this.rest,
      k = Math.max(0, this.out.step(dt)),
      th = this.bend.step(dt),
      e = lerp(0.13, 1, k),
      a0 = R.coilA!,
      long = R.coilB!.y - a0.y,
      up = R.body!.y - R.coilB!.y,
      s = lerp(0.34, 1, clamp(k / 0.45));
    B.box!.scale.set(wide, sq, wide);
    const lid = this.lid.step(dt);
    if (lid < 0) {
      // It falls shut, and bounces.
      this.lid.x = 0;
      this.lid.v *= -0.35;
    }
    B.lid!.rotation.x = -1.95 * Math.max(0, lid);
    B.crank!.rotation.x = this.crank;
    // The spring bends more the further out one goes.
    const one = th * 0.35,
      two = th * 0.8,
      thin = lerp(1.25, 1, clamp(k));
    B.coilA!.scale.set(thin, e, thin);
    B.coilA!.rotation.z = one;
    B.coilB!.position.set(a0.x - Math.sin(one) * long * e, a0.y + Math.cos(one) * long * e, a0.z);
    B.coilB!.scale.set(thin, e, thin);
    B.coilB!.rotation.z = two;
    const c = B.coilB!.position,
      n = up * e;
    B.body!.position.set(c.x - Math.sin(two) * n, c.y + Math.cos(two) * n, a0.z);
    B.body!.rotation.z = th;
    B.body!.scale.set(s * wide, s * sq, s * wide);
    B.body!.visible = k > 0.02;
  }

  /** A neck like a swan's: always on the move, and it grows when there is a high note. */
  private necked(dt: number, t: number): void {
    const B = this.bones,
      R = this.rest,
      up = this.neck.step(dt),
      sway = 0.16 - 0.08 * clamp(up),
      a = sway * Math.sin(t * 1.7),
      b = sway * 1.3 * Math.sin(t * 1.7 - 1.1);
    const long = 1 + 0.34 * up;
    B.neckA!.rotation.set(-0.1 + 0.05 * Math.sin(t * 1.1) + 0.12 * up, 0, a);
    B.neckB!.position.set(0, (R.neckB!.y - R.neckA!.y) * long, (R.neckB!.z - R.neckA!.z) * (1 - 0.8 * clamp(up)));
    B.neckB!.rotation.set(0.12 - 0.12 * clamp(up), 0, b - a);
    B.skull!.position.set(0, (R.skull!.y - R.neckB!.y) * long, (R.skull!.z - R.neckB!.z) * (1 - 0.8 * clamp(up)));
    // Her face stays upright whatever the neck does.
    B.skull!.rotation.set(-0.02 - 0.16 * clamp(up), 0, -b * 0.8);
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
      if (m) drop(m);
    });
    this.mesh.skeleton.dispose();
  }
}
