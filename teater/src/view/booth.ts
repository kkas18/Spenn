import * as THREE from 'three';
import type { Creature } from '../actors/models';
import { FACES, type Face, type FaceName } from '../actors/puppet';
import type { Slot } from '../audio/own';
import { clamp, damp, ease, fx, hump, lerp, smooth, Spring } from '../core/math';
import { LINE, type Look, makeLook } from '../gfx/skin';
import { propMesh } from './food';
import { type House, Player, type Turn } from './forestage';
import { RopeView } from './rope';

/** The sound check. The house is dark but for one lamp; in it stands one of them, and a microphone comes down from the ceiling.
 *  For as long as somebody talks to the phone, its mouth goes as theirs does. Then it says the same thing itself, and finds
 *  that it is good. */

/** What they look like in the middle of it, … */
const LOOKS: Record<Slot, FaceName> = { laugh: 'laugh', ouch: 'ouch', burp: 'scream' },
  /** … when they have heard themselves, … */
  AFTER: Record<Slot, FaceName> = { laugh: 'glad', ouch: 'dizzy', burp: 'oops' };
/** The lamp on the microphone: lit while it listens, and never otherwise. */
const LAMP = { on: '#ff2f3f', off: '#5d2430' };
/** So far out they stand, and the microphone a little nearer. */
const Z = 2.0,
  /** Up under the ceiling. */ TOP = 13,
  /** So long it takes to come on, and then for the microphone to come down. */ ENTER = 0.95,
  /** How long one is pleased with oneself. */ PROUD = 1.15,
  /** So long it is at least from one time the whole house feels it to the next: whoever rattles is not to make the picture flash. */
  FELT = 0.5;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V();

export interface Check extends Turn {
  /** Somebody else is to have a go. */ readonly who: Creature;
  /** The phone listens: this is what is to be recorded. */ hear(s: Slot): void;
  /** It has heard something, and here it is again, in so many seconds. */ say(s: Slot, secs: number): void;
  /** How loud it is just now, 0..1: somebody out there, or it itself. */ loud: number;
  /** There was nothing to hear. */ shrug(): void;
  /** Never mind. */ rest(): void;
  /** A finger on whoever stands there. */ poke(): void;
  /** What is worth seeing of it (world units). */ readonly frame: {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
  };
}
type Now = 'rest' | 'hear' | 'say' | 'proud' | 'shrug' | 'poked';

export function check(h: House, who: Creature, suit = 0): Check {
  const a = new Player(h, who, suit, Z),
    { p } = a,
    f = a.floor,
    R = (p.ex.radius ?? 0.6) * p.size,
    /** Where its mouth is, above the boards. */
    mouth = f + ((p.restOf('jaw') ?? p.restOf('head')).y - 0.02) * p.size,
    /** (For a small one a small one, and never so low that it hangs in the footlights: then it has to look up at it.) */
    k = clamp(0.5 + 0.42 * p.size, 0.68, 0.95),
    hangs = Math.max(mouth + 0.02, 0.92),
    mic = propMesh('mikrofon', true, makeLook('#fff', '#fff', '#fff', LINE * 0.85)),
    paint = (mic.material as THREE.ShaderMaterial).uniforms as unknown as Look,
    cord = new RopeView('#4a3a58', 0.026),
    /** Beside its mouth, and not before it: that is what one wants to see. */
    X = R + 0.16 + 0.34 * k,
    /** It hangs on a long cord: aside, and turned. */ swing = new Spring(0, 24, 1.5),
    turn = new Spring(0, 60, 3),
    drop = new Spring(TOP - 3, 62, 8.5),
    lamp = new THREE.Color(),
    glow = V();
  mic.name = 'mic';
  mic.visible = cord.mesh.visible = false;
  h.scene.add(mic, cord.mesh);

  let now: Now = 'rest',
    slot: Slot = 'laugh',
    since = 0,
    left = 0,
    /** How far its mouth is open, and the loudest just now (a blow is felt when it comes, not for as long as it lasts). */ open = 0,
    top = 0,
    /** So full of it it is: it fills up at once, and does not go flat between two syllables. */ full = 0,
    next = 5,
    felt = 0,
    taps = 0,
    down = false,
    t0 = 0;
  const to = (n: Now): void => {
    now = n;
    since = 0;
    top = felt = 0;
  };
  /** A finger on the microphone: is this thing on? */
  const tap = (): void => {
    h.snd.make('clonk', { x: X, gain: 0.35, rate: 1.5, gap: 0 });
    swing.kick(1.5);
    turn.kick(2.2);
  };
  const face = (n: FaceName, mouth: number | null = null): void => {
    const g: Face = FACES[n];
    p.feel(mouth === null ? g : { ...g, open: mouth });
  };
  /** What it does with its whole body when it is suddenly loud: a little at each ha, and a lot now and then. */
  const blow = (k: number): void => {
    const hard = slot !== 'laugh' && since >= felt,
      first = hard && !felt;
    if (hard) felt = since + FELT;
    if (!hard) {
      p.squash.kick(-3.2 * k);
      p.jig.kick(7 * k);
      p.hatUp.kick(1.4 * k);
    } else if (slot === 'ouch') {
      p.squash.kick(-7 * k);
      p.jig.kick(11 * k);
      p.hatUp.kick(3 * k);
    } else {
      p.squash.kick(4 * k);
      p.jig.kick(9 * k);
    }
    if (now !== 'say') return;
    // (Only what it says itself is felt in the house.)
    swing.kick((!hard ? 0.9 : slot === 'burp' ? 4.4 : 2.6) * k);
    turn.kick((hard && slot === 'burp' ? 7 : 2) * k);
    if (!hard) return;
    h.bang(0.16 * k);
    v.set(a.x + 0.1, mouth, Z + 0.6);
    if (slot === 'ouch') h.bits.stars(v.clone().setY(mouth + 0.7 * p.size), 5, 3.6, 0.12);
    else {
      h.bits.steam(v.clone());
      if (!first) return;
      h.bits.ring(v.clone(), 1.1, '#d6ff9a', 0.42, 0.6, 0.2);
      h.curtain.hit(0.7, 2.6, 0.8 * k);
      h.curtain.hit(-0.7, 2.6, 0.8 * k);
    }
  };
  const land = (k: number): void => {
    h.snd.play('thud', { x: a.x, gain: 0.2 + 0.18 * p.size, rate: 1.25 - 0.3 * p.size, gap: 0 });
    h.bits.dust(v.set(a.x, 0.08, Z + 0.25), 0.4 * p.size, 4, 0.16, 1.8);
    p.squash.kick(-2.4 - k);
  };
  const HOPS = 3,
    /** Its feet on the boards, and room for a hat above it. */ high = f + ((p.ex.top ?? 0.8) + 0.75) * p.size + 0.35,
    left0 = -1.75 * R - 0.35,
    right0 = X + 0.36 * k + 0.24;

  const me: Check = {
    who,
    loud: 0,
    frame: { x: (left0 + right0) / 2, y: high / 2 - 0.12, z: Z, w: right0 - left0, h: high + 0.24 },
    from: 0,
    end: Infinity,
    cues: [
      [0.02, () => h.snd.make('on', { gain: 0.6 })],
      ...Array.from({ length: HOPS }, (_, i): [number, () => void] => [((i + 1) * ENTER) / HOPS, () => land(i * 0.6)]),
      [
        ENTER + 0.1,
        () => {
          down = true;
          h.snd.make('down', { x: X, gain: 0.4, rate: 1.25 });
        },
      ],
      [ENTER + 0.55, () => h.snd.make('clonk', { x: X, gain: 0.5, rate: 1.15, gap: 0 })],
      [ENTER + 0.75, () => h.snd.say(who, 'wow', a.x, 0.7)],
    ],
    hear(s) {
      slot = s;
      to('hear');
    },
    say(s, secs) {
      slot = s;
      left = secs;
      to('say');
    },
    shrug() {
      to('shrug');
      h.snd.say(who, 'uhoh', a.x, 0.8);
    },
    rest() {
      if (now === 'hear' || now === 'say') to('rest');
    },
    poke() {
      if (now === 'hear' || now === 'say' || t0 < ENTER) return;
      to('poked');
      p.squash.kick(-7);
      p.jig.kick(9);
      p.hatUp.kick(3);
      swing.kick(0.8);
      h.snd.say(who, 'ouch', a.x, 0.9);
      h.bits.stars(v.set(a.x, mouth + 0.6 * p.size, Z + 0.6), 4, 3, 0.11);
    },
    at(t, dt) {
      t0 = t;
      since += dt;
      const u = clamp(t / ENTER),
        walks = u < 1,
        hop = walks ? hump((u * HOPS) % 1) * 0.42 : 0,
        listens = now === 'hear',
        talks = listens || now === 'say',
        loud = talks ? clamp(me.loud) : 0;
      open = damp(open, loud, loud > open ? 40 : 8, dt);
      full = damp(full, loud, loud > full ? 14 : 2.5, dt);
      if (loud > top + 0.24) {
        blow(clamp(0.45 + loud - top));
        top = loud;
      } else top = damp(top, loud * 0.85, 5, dt);
      if (now === 'say' && since > left) {
        to('proud');
        h.snd.make(slot === 'burp' ? 'crowdlaugh' : 'giggles', { gain: 0.5 });
      }
      if ((now === 'proud' && since > PROUD) || (now === 'shrug' && since > 1.5) || (now === 'poked' && since > 0.8)) {
        to('rest');
        next = 4 + fx.f(3);
      }
      // Nobody says anything? A finger on the microphone, then; but not all evening.
      if (now === 'rest' && t > ENTER + 1.4 && taps < 3 && (next -= dt) < 0) {
        next = 5 + fx.f(4);
        taps++;
        t0 = -1;
      }
      if (t0 < 0) knock = 0.62;
      if (knock > 0) {
        const was = knock;
        knock = Math.max(0, knock - dt);
        for (const at of [0.44, 0.24]) if (was > at && knock <= at) tap();
      }

      // ---- the microphone
      if (down) drop.step(dt, hangs);
      mic.visible = cord.mesh.visible = down;
      swing.step(dt, 0);
      turn.step(dt, 0);
      const mx = X + swing.x,
        my = drop.x + 0.03 * swing.x * swing.x,
        lean = 0.35 * swing.x + 0.25 * turn.x;
      mic.position.set(mx, my, Z + 0.34);
      mic.rotation.set(0.06, -0.32 + 0.3 * turn.x, lean);
      mic.scale.setScalar(k);
      cord.set(
        V(X * 0.94, TOP, Z + 0.3),
        V(mx - Math.sin(lean) * 0.57 * k, my + Math.cos(lean) * 0.6 * k, Z + 0.34),
        dt || 1 / 60,
      );
      // Lit, it is seen in its own light, and the one beside it is a little red as well.
      paint.uA.value.lerp(lamp.set(listens ? LAMP.on : LAMP.off), 1 - Math.exp(-22 * dt));
      paint.uOwn.value = damp(paint.uOwn.value, listens ? 0.6 : 0.12, 14, dt);
      if (listens && (shine -= dt) < 0) {
        shine = 0.16;
        h.lights.flare(glow.set(mx, my + 0.26 * k, Z + 0.7), 1.5, LAMP.on, 0.3, 0.7);
      }

      // ---- and who sings into it
      const near = talks ? 1 : now === 'rest' && knock > 0 ? 0.6 : 0,
        big = now === 'say' ? 1 : 0.55,
        q = Math.sin(t * 2.1),
        back = now === 'say' && slot === 'ouch' ? hump(since / 0.5) : 0;
      p.dangle = 0;
      p.walk = walks ? u * 1.5 : -1;
      p.yaw.to = walks ? 0.5 : 0.1 + 0.2 * near;
      p.lean.to = walks ? 0 : -0.05 * near + 0.028 * q + 0.24 * back;
      p.nod.to = 0.05 * near - (slot === 'burp' && now === 'say' ? 0.16 * open : 0);
      p.headTilt.to = now === 'proud' ? 0.16 * Math.sin(since * 9) : now === 'shrug' ? 0.2 : 0.04 * q;
      p.headTurn.to = now === 'rest' && !walks ? 0.18 : 0;
      p.squash.to = 1 + 0.13 * full * big;
      p.tremble = talks ? full * (slot === 'laugh' ? 0.5 : 0.8) * big : 0;
      p.wag = now === 'proud' ? 0.9 : 0.25;
      if (walks) a.hands(0.95, -0.2 + 0.25 * hop);
      else if (knock > 0) {
        const k = hump(((0.62 - knock) % 0.2) / 0.2);
        a.hand(0, X / p.size - 0.22 + 0.1 * k, (mouth - f) / p.size + 0.1, 0.42);
        a.hand(1, 0.85, -0.35);
      } else if (now === 'shrug') a.hands(1.2, 0.12 + 0.05 * Math.sin(since * 12), 0.4);
      else if (now === 'proud') a.hands(0.62, -0.1 + 0.05 * Math.sin(since * 15), 0.55);
      else if (talks && slot === 'burp') a.hands(1.15 + 0.3 * open, 0.05 + 0.35 * open);
      else if (talks && slot === 'ouch') {
        // Where it hurts.
        a.hand(0, 0.3, (p.ex.top ?? 0.6) * 0.75, 0.45);
        a.hand(1, 0.95 + 0.25 * open, 0.1 + 0.2 * open);
      } else if (talks) a.hands(0.45, -0.22 + 0.1 * open, 0.6);
      else a.hands(0.86, -0.36 + 0.02 * q);
      if (talks) face(LOOKS[slot], 0.12 + 1.45 * open);
      else if (now === 'proud') face(AFTER[slot]);
      else if (now === 'shrug') face('oops', 0.2);
      else if (now === 'poked') face('ouch');
      else
        face(
          walks ? 'smug' : t < ENTER + 1.6 ? 'wow' : knock > 0 ? 'sly' : 'glad',
          walks ? null : t < ENTER + 1.6 ? 0.7 : 0.25,
        );
      // It looks at the microphone, and at whoever is out there.
      const eye = walks
        ? 0.4
        : listens
          ? 0
          : knock > 0 || (t > ENTER && t < ENTER + 1.2)
            ? 0.8
            : now === 'say'
              ? 0.5
              : 0.15 * q;
      p.gaze.set(eye, t < ENTER + 0.7 && !walks ? 0.5 : (listens ? -0.12 : -0.05) + (eye > 0.3 ? hangs - mouth : 0), 1);
      a.put(lerp(-3.6, -0.34 * R, ease.io(u)) - 0.22 * back, f + hop, dt);
      const w = smooth(0.1, ENTER, t);
      return [lerp(-1.8, X * 0.36, w), f + 0.3 * p.size, lerp(1.5, 1.35 + 0.95 * Math.max(1, p.size), w)];
    },
    face: () => [a.x, a.y + 0.4, 0.8],
    dispose() {
      a.dispose();
      cord.dispose();
      mic.removeFromParent();
      (mic.material as THREE.Material).dispose();
    },
  };
  let knock = 0,
    shine = 0;
  return me;
}
