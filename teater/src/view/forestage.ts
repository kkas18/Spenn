import * as THREE from 'three';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import { FaceName, Puppet } from '../actors/puppet';
import type { Sound } from '../audio/sound';
import { clamp, damp, ease, hump, lerp, smooth } from '../core/math';
import type { Bits } from '../gfx/bits';
import type { Curtain } from '../gfx/curtain';
import type { Lights } from '../gfx/light';
import type { Boss } from '../sim/plot';
import { RopeView } from './rope';
import { SMOKE, Wraith } from './umbra';

/** What goes on in front of the closed curtain: the house is dark, there is one lamp, and somebody in it. The bosses come
 *  out here before their act. A number is told by the clock: `at` says where everybody is at this moment, and the
 *  cues what happens once. */
export interface House {
  scene: THREE.Object3D;
  curtain: Curtain;
  lights: Lights;
  bits: Bits;
  snd: Sound;
  /** The whole house gives a jump (0 .. 1). */ bang(k: number): void;
  /** What stands in big letters is blown off. */ gust(): void;
  /** Something is said, from this place; it may stay a little longer than what is said in the heat of the fight (ms). */
  talk(x: number, y: number, z: number, text: string, who: number, more?: number): void;
  /** … or cried out, in big letters. */ cry(x: number, y: number, z: number, text: string, hue: number): void;
}
type Cue = [t: number, what: () => void];
/** Where the lamp points, and how wide it is. */
type Lamp = [x: number, y: number, r: number];
export interface Turn {
  /** Where in it one begins, and when the lamp closes on it (seconds). */ readonly from: number;
  readonly end: number;
  readonly cues: Cue[];
  /** `t`: the clock, which goes on while the lamp closes. */
  at(t: number, dt: number): Lamp;
  /** What the lamp closes on, and how small it stops for a moment. */ readonly face: () => Lamp;
  /** No lamp closes on this one, and it begins in the dark: afterwards the lights go on in the whole house. */ readonly lights?: boolean;
  /** How dark the rest of the house is meanwhile (it is quite dark, if nothing is said). */ readonly dark?: number;
  dispose(): void;
}
/** The lamp closes: so fast, stops round the face for so long, and is out. (The lights go up in so many seconds.) */
const SHUT = { close: 0.3, wait: 0.42, out: 0.13, up: 0.5 };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V();
/** So far out they stand. */
const Z = 2.0;

/** Somebody in front of the curtain. */
export class Player {
  readonly p: Puppet;
  x = 0;
  y = 0;
  rot = 0;
  /** Pressed flat against the floor (0 .. 1), and how much of its width there is. */ flat = 0;
  thin = 1;
  private last = V(NaN, 0, 0);
  constructor(
    h: House,
    readonly kind: Creature,
    suit = 0,
    readonly z = Z,
    size = CAST[kind].size,
  ) {
    const { suits } = CAST[kind];
    this.p = new Puppet(kind, suits[suit % suits.length]!, size);
    this.p.group.visible = false;
    h.scene.add(this.p.group);
  }
  /** How high its middle is when it stands on the boards. */
  get floor(): number {
    return -(this.p.ex.foot ?? -1) * this.p.size + 0.03;
  }
  /** A hand to this place, in its own measure from its middle. The left and the right one count outwards. */
  hand(i: number, x: number, y: number, z = 0.3, twist = 0): void {
    const m = this.p.arms[i];
    if (!m) return;
    m.goal.copy(this.p.toBody(v.set(m.s * x, y, z)));
    m.twist = twist;
  }
  hands(x: number, y: number, z = 0.3): void {
    for (let i = 0; i < this.p.arms.length; i++) this.hand(i, x, y, z);
  }
  feel(f: FaceName): void {
    this.p.feel(f);
  }
  put(x: number, y: number, dt: number): void {
    const { p, last } = this;
    if (dt > 0 && last.x === last.x)
      p.vel.set(clamp((x - last.x) / dt, -9, 9), clamp((y - last.y) / dt, -12, 12), 0).multiplyScalar(0.7);
    last.set(x, y, 0);
    this.x = x;
    this.y = y;
    p.group.visible = true;
    p.group.position.set(x, y - (this.floor - 0.03) * this.flat, this.z);
    p.group.rotation.z = this.rot;
    p.group.scale.set((1 + 0.55 * this.flat) * this.thin, 1 - this.flat, 1);
    p.update(dt);
  }
  dispose(): void {
    this.p.group.removeFromParent();
    this.p.dispose();
  }
}

/** One lamp in a dark house, and whoever is in it just now. */
export class Forestage {
  private turn: Turn | null = null;
  private cues: Cue[] = [];
  private t = 0;
  private done: (() => void) | null = null;
  private lit: (() => void) | null = null;
  private quick = 1;
  /** The lamp as it is just now, and how long it has been open. */ private x = 0;
  private y = 2;
  private r = 0;
  private open = 0;
  constructor(private h: House) {}

  get on(): boolean {
    return !!this.turn;
  }
  /** `done`: when it is over; `lit`: when the lights begin to go up, if that is how it ends. */
  play(turn: Turn, done: () => void, lit: (() => void) | null = null): void {
    this.clear();
    this.turn = turn;
    this.t = turn.from;
    this.cues = turn.cues.filter((c) => c[0] >= turn.from).sort((a, b) => a[0] - b[0]);
    this.done = done;
    this.lit = lit;
    this.quick = 1;
    this.open = 0;
    if (turn.lights) this.h.lights.front.dark = 1;
    const [x, y] = turn.at(turn.from, 0);
    this.x = x;
    this.y = y;
  }
  /** Get on with it. */
  skip(): void {
    const q = this.turn;
    if (!q) return;
    if (q.lights) {
      // (What happens as the lights go up still does.)
      this.cues = this.cues.filter((c) => c[0] >= q.end - 0.06);
      this.quick = 1.7;
      this.t = Math.max(this.t, q.end - 0.06);
      return;
    }
    this.cues = [];
    this.t = Math.max(this.t, q.end + SHUT.close + SHUT.wait);
  }
  /** Everybody off, at once. */
  clear(): void {
    this.turn?.dispose();
    this.turn = null;
    this.cues = [];
    this.done = this.lit = null;
    this.r = 0;
    const F = this.h.lights.front;
    F.r = F.dark = 0;
  }
  update(dt: number): void {
    const F = this.h.lights.front,
      q = this.turn;
    if (!q) {
      // The curtain is on its way up by now, and the house is dark for another reason.
      F.dark = damp(F.dark, 0, 7, dt);
      if (F.dark < 0.01) F.dark = 0;
      return;
    }
    dt *= this.quick;
    this.t += dt;
    this.open += dt;
    while (this.cues.length && this.cues[0]![0] <= this.t) this.cues.shift()![1]();
    if (this.turn !== q) return;
    let [x, y, r] = q.at(this.t, dt);
    F.dark = q.lights ? 1 : Math.min(q.dark ?? 1, this.open / 0.22);
    r *= ease.back(clamp(((q.lights ? this.t : this.open) - (q.lights ? 0 : 0.12)) / 0.34));
    const t = this.t - q.end;
    if (t > 0 && q.lights) {
      // Up with the lights: the lamp grows till there is nothing else.
      this.lit?.();
      this.lit = null;
      const k = ease.in(t / SHUT.up);
      r = lerp(r, 13, k);
      F.dark = 1 - smooth(0.7, 1, t / SHUT.up);
      if (t > SHUT.up) return this.over();
    } else if (t > 0) {
      const [fx2, fy, fr] = q.face(),
        k = ease.io(t / SHUT.close);
      F.dark = lerp(F.dark, 1, k);
      x = lerp(x, fx2, k);
      y = lerp(y, fy, k);
      r = lerp(r, fr, k) * (1 - ease.in((t - SHUT.close - SHUT.wait) / SHUT.out));
      if (t > SHUT.close + SHUT.wait + SHUT.out + 0.05) return this.over();
    }
    this.x = damp(this.x, x, 16, dt);
    this.y = damp(this.y, y, 16, dt);
    this.r = r;
    F.at.set(this.x, this.y, Z);
    F.r = this.r;
  }
  private over(): void {
    const { done } = this,
      lit = this.turn!.lights,
      F = this.h.lights.front;
    this.turn!.dispose();
    this.turn = null;
    this.done = null;
    F.r = 0;
    F.dark = lit ? 0 : 1;
    done?.();
  }
}

// ------------------------------------------------------------------ the bosses

/** Heavy steps, a deep breath, and then what he is called after. He is a little ashamed of it. */
function kong(h: House, big: boolean, name: () => void, words: readonly string[]): Turn {
  const a = new Player(h, 'kong'),
    { p } = a,
    f = a.floor,
    STEP = 0.32,
    steps = [0.4, 0.74, 1.08],
    BURP = big ? 2.4 : 2.05,
    end = BURP + (big ? 1.55 : 0.6);
  const stomp = (i: number): void => {
    h.snd.play('thud', { x: a.x, gain: 0.75 + 0.12 * i, rate: 0.6, gap: 0 });
    h.bang(0.2 + 0.09 * i);
    h.bits.dust(v.set(a.x, 0.08, Z + 0.25), 0.8, 8, 0.24, 2.6);
    p.squash.kick(-3.2);
    p.hatUp.kick(1.6);
    h.curtain.hit(a.x, 1.2, 0.5);
  };
  const burp = (): void => {
    h.snd.burp('kong', 'burp', { gain: 1 });
    h.gust();
    h.bang(0.7);
    p.squash.kick(-9);
    p.hatUp.kick(6);
    p.jig.kick(14);
    const m = v.set(a.x, f + 0.25, Z + 0.7).clone();
    h.bits.ring(m, 1.9, '#d6ff9a', 0.5, 0.7, 0.2);
    for (let i = 0; i < 4; i++) h.bits.steam(m);
    h.lights.flare(m, 3.2, '#c8ff8a', 0.5, 0.5);
  };
  return {
    from: big ? 0 : 0.86,
    end,
    cues: [
      ...steps.map((t, i): Cue => [t, () => stomp(i)]),
      [1.2, name],
      [BURP - 0.62, () => h.snd.make('inflate', { gain: 0.7, rate: 0.72 })],
      [BURP, burp],
      // It goes on through the velvet, all the way up.
      ...[0, 1, 2, 3, 4, 5].map((i): Cue => [
        BURP + 0.04 + i * 0.07,
        () => {
          h.curtain.hit(0.5 + i * 0.35, 2.4 + i * 0.9, 1.5 - i * 0.16);
          h.curtain.hit(-0.5 - i * 0.35, 2.4 + i * 0.9, 1.5 - i * 0.16);
        },
      ]),
      [
        BURP + 0.72,
        () => {
          if (!big) return h.snd.say('kong', 'laugh', 0, 0.9);
          h.snd.say('kong', 'uhoh', 0, 0.9);
          h.talk(a.x - 0.5, f + 2.2, Z, words[0]!, -21);
        },
      ],
      [BURP + 1.2, () => h.snd.say('kong', 'laugh', 0, 0.9)],
    ],
    at(t, dt) {
      const k = steps.reduce((s, q) => s + ease.io((t - q + STEP) / STEP), 0),
        hop = steps.reduce((s, q) => s + hump((t - q + STEP) / STEP), 0),
        b = t - BURP,
        breath = smooth(BURP - 0.7, BURP - 0.1, t) * (b < 0 ? 1 : 0),
        out = b >= 0 && b < 0.6;
      p.walk = t < 1.1 ? k / 2 : -1;
      p.dangle = 0;
      p.yaw.to = t < 1.08 ? -0.5 : 0;
      p.lean.to = t < 1.08 ? 0.06 * Math.sin(k * Math.PI) : 0;
      p.nod.to = breath ? -0.18 * breath : out ? 0.22 : 0;
      p.squash.to = 1 + 0.22 * breath + (out ? 0.05 * Math.sin(t * 60) : 0);
      p.tremble = breath * 0.8 + (out ? 2.2 : 0);
      if (t < 1.1) a.hands(1.35, -0.35 + 0.25 * Math.sin(k * Math.PI));
      else if (breath) a.hands(1.05, 0.05 + 0.3 * breath);
      else if (out) a.hands(1.6, 0.55);
      else if (big && b >= 0.6 && b < 1.15) {
        // Oh dear. A hand before his mouth.
        a.hand(0, 0.1, 0.12, 1.15);
        a.hand(1, 1.25, -0.4);
      } else a.hands(1.2, -0.25);
      p.wink[0] = hump((t - end - 0.26) / 0.34);
      a.feel(
        t < 1.1
          ? 'angry'
          : b < 0
            ? breath
              ? 'blow'
              : 'smug'
            : out
              ? 'scream'
              : big && b < 1.15
                ? 'oops'
                : t > end
                  ? 'smug'
                  : 'laugh',
      );
      p.gaze.set(t < 1.08 ? -0.4 : 0, big && b >= 0.6 && b < 1.15 ? 0.5 : -0.1, 1);
      a.put(lerp(4.9, 0, k / 3), f + 0.24 * hop, dt);
      const shake = out ? 0.07 * Math.sin(t * 70) : 0;
      return [a.x * 0.9 + shake, f + 0.3, 2.2];
    },
    face: () => [a.x, a.y + 0.42, 0.74],
    dispose: () => a.dispose(),
  };
}

/** He comes down from above as his dolls do, bows with all four arms, and calls for them. They do as he does; and one of them goes on
 *  when he has stopped. */
function snorre(h: House, big: boolean, name: () => void): Turn {
  const a = new Player(h, 'snorre'),
    { p } = a,
    f = a.floor,
    dolls = [1, -1].map((s, i) => ({ s, d: new Player(h, 'dukke', i + 1, Z - 0.12, 0.86) })),
    cords = dolls.map(({ d }) =>
      [-1, 1].map((s) => {
        const r = new RopeView('#fff1cc', 0.022);
        r.mesh.visible = false;
        h.scene.add(r.mesh);
        return { r, s, d };
      }),
    ),
    DROP = 0.72,
    CALL = 1.75,
    WAVE = 2.2,
    end = big ? 3.75 : 3.0;
  return {
    from: big ? 0 : 1.12,
    end,
    cues: [
      [0.3, () => h.snd.make('down', { gain: 0.5, rate: 1.1 })],
      [
        DROP,
        () => {
          h.snd.play('wood', { gain: 0.9, rate: 0.8 });
          h.bang(0.22);
          h.bits.dust(v.set(0, 0.08, Z + 0.25), 0.7, 7, 0.22, 2.2);
          p.squash.kick(-5);
          p.hatUp.kick(3.4);
        },
      ],
      [1.02, () => h.snd.make('plinkdown', { gain: 0.5 })],
      [1.3, name],
      [CALL - 0.12, () => h.snd.make('twangy', { gain: 0.35, rate: 1.3 })],
      ...dolls.map(({ s }, i): Cue => [
        CALL + 0.26 + i * 0.12,
        () => {
          h.snd.play('wood', { x: s * 1.8, gain: 0.7, rate: 1.35, gap: 0 });
          h.snd.say('dukke', 'wow', s * 1.8, 0.6);
        },
      ]),
      [WAVE + 0.1, () => h.snd.say('snorre', 'chat', 0, 0.8)],
      ...(big ? ([[WAVE + 0.95, () => h.snd.say('dukke', 'uhoh', -1.8, 0.8)]] as Cue[]) : []),
      [end - 0.28, () => h.snd.say('snorre', 'laugh', 0, 0.9)],
    ],
    at(t, dt) {
      const fall = ease.in((t - 0.26) / (DROP - 0.26)),
        bow = hump((t - 0.86) / 0.7),
        call = smooth(CALL - 0.35, CALL - 0.1, t) * (1 - smooth(CALL + 0.1, CALL + 0.35, t)),
        w = t - WAVE,
        wave = w > 0 && w < (big ? 0.72 : 0.5),
        q = Math.sin(w * 15),
        cross = big && w > 0.82 && w < 1.3;
      p.dangle = t < DROP ? 1 : 0;
      p.nod.to = bow * 0.62;
      p.headNod.to = bow * 0.3;
      p.lean.to = 0.05 * Math.sin(t * 2.2);
      p.headTurn.to = cross ? -0.7 : 0;
      p.headTilt.to = wave ? 0.12 * q : 0;
      // (The upper pair and the lower pair do not do the same.)
      if (t < DROP) {
        a.hand(0, 0.55, 1.35);
        a.hand(1, 0.55, 1.35);
        a.hand(2, 0.95, 0.5);
        a.hand(3, 0.95, 0.5);
      } else {
        const wide = 0.95 + 0.45 * bow;
        a.hand(0, wave ? 0.95 + 0.2 * q : wide, wave ? 1.0 : lerp(0.25, 0.1, bow) + 1.0 * call, 0.4);
        a.hand(1, bow > 0.1 ? 0.12 : wide, bow > 0.1 ? -0.1 : 0.2 + 1.0 * call, 0.55);
        a.hand(2, 1.05 + 0.3 * bow, -0.35 + 0.35 * call);
        a.hand(3, 1.05 + 0.3 * bow, -0.35 + 0.35 * call);
      }
      p.wink[1] = hump((t - end - 0.26) / 0.34);
      a.feel(t < DROP ? 'wow' : bow > 0.2 ? 'shut' : cross ? 'angry' : t > end - 0.3 && t < end ? 'laugh' : 'smug');
      p.gaze.set(cross ? -0.8 : 0, cross ? 0.1 : -0.1 * bow, 1);
      a.put(0, lerp(10.4, f, fall), dt);
      for (const [i, { s, d }] of dolls.entries()) {
        const from = CALL + i * 0.12,
          k = ease.back((t - from) / 0.42),
          y = lerp(9.6, d.floor + 0.32, k),
          // One of them has not noticed that it is over.
          on = wave || (big && s < 0 && w > 0 && w < 1.02),
          lag = Math.sin(w * 15 - 0.9);
        d.rot = 0.07 * Math.sin(t * 2.6 + i * 2);
        d.p.dangle = 1;
        d.hand(0, on ? 0.72 + 0.16 * lag : 0.52, on ? 0.72 : -0.28);
        d.hand(1, 0.52, -0.28);
        d.p.headTilt.to = on ? 0.14 * lag : 0;
        d.p.headTurn.to = big && s < 0 && w > 1.02 ? 0.5 : 0;
        d.feel(big && s < 0 && w > 1.02 ? 'oops' : on ? 'glad' : 'wow');
        d.put(s * 1.72, y + 0.05 * Math.sin(t * 3.4 + i), dt);
        d.p.group.visible = t > from;
        for (const c of cords[i]!) {
          c.r.mesh.visible = t > from;
          c.r.set(
            V(d.x + c.s * 0.34, 13, d.z - 0.02),
            V(d.x + c.s * 0.16 - Math.sin(d.rot) * 0.7, d.y + 0.78 * d.p.size, d.z + 0.02),
            dt || 1 / 60,
          );
        }
      }
      return [0, f + 0.35, lerp(1.95, 2.75, smooth(CALL - 0.1, CALL + 0.35, t))];
    },
    face: () => [a.x, a.y + 0.4, 0.72],
    dispose() {
      a.dispose();
      for (const { d } of dolls) d.dispose();
      for (const c of cords.flat()) c.r.dispose();
    },
  };
}

/** The lamp looks for him, and he is always where it has just been. In the end he takes it, and puts it out himself. */
function lusken(h: House, big: boolean, name: () => void): Turn {
  const a = new Player(h, 'lusken'),
    { p } = a,
    // (He is behind the buns, of course. Where else?)
    f = a.floor + 0.86,
    w = new Wraith(h.scene, CAST.lusken.size),
    FOUND = big ? 2.1 : 0.9,
    end = FOUND + 1.45,
    /** Where his eyes are seen, from when until when. */
    seen: readonly (readonly [number, number, number, number])[] = big
      ? [
          [0.35, 0.98, 1.75, 1.9],
          [1.1, 1.62, -1.7, 3.0],
        ]
      : [];
  let grin = 0;
  const gone = (x: number, y: number): void => {
    h.snd.make('poof', { x, gain: 0.5, rate: 1.2, gap: 0 });
    h.bits.puff(v.set(x, y, Z + 0.1), 9, SMOKE, 0.36, 2.2, { life: 0.6 });
  };
  return {
    from: 0,
    end,
    cues: [
      ...seen.flatMap(([on, off, x, y], i): Cue[] => [
        [on + 0.05, () => h.snd.say('lusken', i ? 'chat' : 'giggle', x, 0.75)],
        [off, () => gone(x, y)],
      ]),
      [
        FOUND,
        () => {
          h.snd.make('pop', { gain: 0.9, rate: 0.8, gap: 0 });
          h.bits.stars(v.set(0, f + 0.5, Z + 0.4), 7, 4.5, 0.13, ['#d8ccff', '#ffd23a']);
          p.squash.kick(7);
          p.jig.kick(9);
        },
      ],
      [FOUND + 0.18, () => h.snd.say('lusken', 'laugh', 0, 0.95)],
      [FOUND + 0.25, name],
      [end - 0.02, () => h.snd.make('off', { gain: 0.5, rate: 1.2 })],
      // Out goes the lamp; and there is still that grin.
      [end + 0.5, () => h.snd.say('lusken', 'giggle', 0, 0.8)],
    ],
    at(t, dt) {
      const e = seen.find(([on, off]) => t >= on && t < off),
        there = t >= FOUND,
        k = ease.back((t - FOUND) / 0.3),
        pull = smooth(end - 0.42, end - 0.16, t),
        out = t - end;
      grin = damp(grin, e || out > 0.1 ? 1 : 0, 18, dt);
      w.grow.to = e || out > 0.1 ? (out > 0.7 ? 0 : 1) : 0;
      if (e) w.goal(0, 0.5, 0.35, 0.3);
      w.live(dt, e ? e[2] : 0, e ? e[3] : a.y, Z + 0.06, CAST.lusken.size, false, 0, 'smug', grin);
      p.dangle = 0;
      p.lean.to = 0.05 * Math.sin(t * 3);
      p.wag = 0.8;
      a.hand(
        0,
        lerp(0.95 + 0.12 * Math.sin(t * 13) * (1 - pull), 0.35, pull),
        lerp(0.75, 1.75, pull) - 1.2 * clamp(out / 0.2),
        0.4,
      );
      a.hand(1, 0.62, -0.18, 0.3);
      p.headTilt.to = 0.16 * Math.sin(t * 2.4);
      p.wink[0] = hump((t - FOUND - 0.75) / 0.3);
      a.feel(t < FOUND + 0.7 ? 'laugh' : 'smug');
      p.gaze.set(0, pull > 0.1 ? 0.6 : -0.1, 1);
      a.put(0, lerp(-0.4, f, there ? k : 0), dt);
      p.group.visible = there && out < SHUT.close + SHUT.wait;
      // The lamp: here, there, and nobody; it is a little ashamed of itself on the way back.
      const l: Lamp = big
        ? t < 0.8
          ? [0, 2.3, 1.35]
          : t < 1.42
            ? [1.75, 1.9, 1.35]
            : t < 1.85
              ? [-1.7, 3.0, 1.35]
              : [0.12 * Math.sin(t * 26) * (1 - smooth(FOUND, FOUND + 0.1, t)), f + 0.25, there ? 1.95 : 1.35]
        : [0, f + 0.25, there ? 1.95 : 1.2];
      return l;
    },
    // (He pulls it down over himself, and there is no hole left to look through.)
    face: () => [0, f - 0.5, 0.001],
    dispose() {
      a.dispose();
      w.dispose();
    },
  };
}

/** The boss of the act, on his own: `big` the first time, and the end of it when one knows him. `name`: when it is time to
 *  say who he is. `words`: what he says, if he says anything. */
export function entrance(h: House, who: Boss, big: boolean, name: () => void, words: readonly string[]): Turn {
  return who === 'kong' ? kong(h, big, name, words) : who === 'snorre' ? snorre(h, big, name) : lusken(h, big, name);
}
