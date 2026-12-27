import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { FaceName, Puppet } from '../actors/puppet';
import { clamp, damp, ease, fx, hump, lerp, smooth, TAU } from '../core/math';
import { K } from '../gfx/bits';
import { paintMaterial, saw, soft } from '../gfx/boards';
import { disc, marks } from '../gfx/shapes';
import type { Actor } from '../sim/types';
import type { Sight } from './actor';
import type { Held } from './gloat';

/** The performances of those who came later: a ball full of air, a troll in a box, a diva, and three on each other's
 *  shoulders. What they say about how they stand goes on top of what actor.ts does for everybody. */

/** Who it is, what there is to be seen from there, and how to move a hand (in the creature's own space). */
export interface Moment {
  a: Actor;
  p: Puppet;
  s: Sight;
  dt: number;
  t: number;
  /** Somebody takes aim at it. */ wary: boolean;
  /** It is showtime. */ dance: boolean;
  goal(i: number, x: number, y: number, z: number, twist?: number): void;
  /** Where its feet are held, when something holds them. */ foot: readonly THREE.Vector3[];
  /** How far it is into a step (0 .. 1), and the time since the last thing that comes at intervals. */ step: number;
  beat: number;
  /** Which of its hands is free, when the other one holds the rope. */ free: number;
}
export interface Stance {
  x?: number;
  y?: number;
  rot?: number;
  yaw?: number;
  lean?: number;
  nod?: number;
  hn?: number;
  ht?: number;
  scale?: number;
  tall?: number;
  f?: FaceName;
  /** How many hands are on the rope. */ hands?: number;
  /** Round and round. */ spin?: boolean;
  /** How far the mouth is open, whatever the face says; and where the bun is. */ open?: number;
  bun?: Held;
}
const v = new THREE.Vector3();

/** From the floor to where the model has its middle, for those of whom that is not the middle of what can be hit. */
export const STANDS: Partial<Record<Actor['kind'], number>> = { eskil: 1.09, aria: 1.0 };

/** Feet that stand still. */
function plant(m: Moment, wide: number, bent: number): void {
  const { p, foot } = m;
  p.legs.forEach((l, i) => (p.footing[i] = foot[i]!).set(l.s * wide, l.at.y - (l.l1 + l.l2) * bent, l.at.z + 0.04));
}

// ------------------------------------------------------------ Pysen

const plugs = new Map<string, THREE.BufferGeometry>();
/** His stopper by itself, by its ring: that is what is left on the rope. */
export function stopper(col: string): THREE.Mesh {
  let g = plugs.get(col);
  if (!g)
    plugs.set(
      col,
      (g = mergeGeometries(
        [
          {
            shape: soft(
              [
                [-0.105, -0.05],
                [0.105, -0.05],
                [0.08, -0.24],
                [-0.08, -0.24],
              ],
              3,
            ),
            top: col,
            low: '#1d2f62',
            line: 0.022,
          },
          { shape: disc(0.082, 0, 0.01, 18), top: col, z: 0.01, line: 0.02 },
          marks([disc(0.04, 0, 0.01, 14)], '#1a1022', 0.02),
        ].map(saw),
      )),
    );
  return new THREE.Mesh(g, paintMaterial());
}
/** He hangs by the ring in his stopper, and so has both hands free. */
export function ball(m: Moment): Stance {
  const { a, p, t, dt, goal, wary } = m,
    w = Math.sin(t * 13);
  let out: Stance = {};
  for (const [i, s] of [1, -1].entries())
    goal(i, s * 0.84, -0.1 + 0.09 * Math.sin(t * 2.3 + i * 2.1), 0.22, 0.2 * Math.sin(t * 2.3 + i));
  if (a.gag === 'swell') {
    // He fills himself, holds it, and lets us have a look.
    const q = 1 - a.gagT / 1.7,
      k = ease.out(clamp(q / 0.55)) * (1 - smooth(0.86, 1, q));
    for (const [i, s] of [1, -1].entries()) goal(i, s * 0.66, -0.16, 0.42);
    p.tremble = 2.4 * smooth(0.45, 0.85, q);
    p.hatUp.to = 0.3 * k;
    if (dt > 0) p.squash.kick(Math.sin(t * 47) * 10 * k * dt);
    out = { scale: 1 + 0.2 * k, f: q < 0.12 ? 'wow' : q < 0.6 ? 'shut' : 'smug', hn: -0.12 * k };
  } else if (a.gag === 'wave') {
    goal(0, 0.86 + 0.16 * w, 0.42, 0.25, 0.4 * w);
    out = { lean: -0.1, ht: 0.16 };
  } else if (a.gag === 'laugh') {
    const q = Math.sin(t * 24);
    for (const [i, s] of [1, -1].entries()) goal(i, s * 0.26, -0.24, 0.62);
    if (dt > 0) p.squash.kick(q * 34 * dt);
    out = { nod: -0.14 + 0.05 * q, f: 'laugh' };
  }
  if (wary) {
    // Not the stopper!
    for (const [i, s] of [1, -1].entries()) goal(i, s * 0.17, 0.74 + 0.02 * Math.sin(t * 31 + i), 0.16);
    p.tremble = Math.max(p.tremble, 1);
    out.f = 'scared';
  }
  return out;
}
/** The stopper is out: he flies about as he is emptied, `left` of the air to go (1 .. 0). */
export function flight(m: Moment, left: number): Stance {
  const { a, p, s, t, dt, goal } = m,
    k = a.size,
    v0 = Math.hypot(a.vx, a.vy) || 1;
  for (const [i, sd] of [1, -1].entries())
    goal(i, sd * (0.86 + 0.06 * Math.sin(t * 40 + i)), 0.22 + 0.2 * Math.sin(t * 33 + i * 2), 0.1);
  p.dangle = 5;
  if (left > 0) {
    // The air goes out behind him, and it is that way round he flies.
    const rot = Math.atan2(a.vx, -a.vy) + 0.35 * Math.sin(t * 27),
      size = lerp(0.62, 1.06, left);
    if (dt > 0) p.squash.kick(Math.sin(t * 61) * 60 * dt);
    const hx = -Math.sin(rot),
      hy = Math.cos(rot);
    v.set(a.x + hx * 0.72 * k * size, a.y + hy * 0.72 * k * size, a.z - 0.05);
    for (let i = 0; i < 2; i++)
      s.bits.add(
        K.puff,
        v.x,
        v.y,
        v.z,
        hx * fx.f(2.5, 5) + fx.f(-0.8, 0.8),
        hy * fx.f(2.5, 5) + fx.f(-0.8, 0.8),
        0,
        fx.f(0.07, 0.13) * (0.6 + left),
        fx.f(0.22, 0.4),
        '#ffffff',
        { drag: 4, grow: 2.2, alpha: 0.8 },
      );
    s.bits.wake(v, -a.vx, -a.vy, '#ffffff');
    p.tremble = 2;
    return { rot, scale: size, tall: 1.12, f: Math.sin(t * 9) > 0 || v0 < 1 ? 'scream' : 'ouch' };
  }
  // And that was the last of it: down comes the skin, as slow as a leaf.
  return {
    rot: 0.55 * Math.sin(t * 4.2) + a.angle * 0.12,
    x: 0.22 * Math.cos(t * 4.2),
    scale: 0.66,
    tall: 0.66 + 0.08 * Math.sin(t * 8.4),
    f: 'dizzy',
  };
}

// ------------------------------------------------------------ Eskil

/** The box walks by itself; what is in it shows itself when it wants to. */
export function box(m: Moment): Stance {
  const { a, p, s, t, dt, goal, wary } = m,
    k = a.size,
    w = a.stroll,
    walks = a.phase === 'stroll' && w?.now === 'walk',
    up = a.phase !== 'stroll' || a.gag === 'boo' || m.dance;
  let peep = 0,
    out: Stance = {};
  const hands = (x: number, y: number, z: number): void => {
    for (const [i, sd] of [1, -1].entries()) goal(i, sd * x, y, z);
  };
  hands(0.42, 0.34, 0.2);
  p.bend.to = 0;
  if (a.phase === 'stroll') {
    if (walks) {
      const u = m.step * TAU,
        rot = 0.075 * Math.sin(u);
      p.walk = m.step;
      p.lid.to = 0.03 + 0.06 * Math.max(0, Math.sin(u * 2));
      out = { rot, x: -Math.sin(rot) * 1.09 * k, y: 0.05 * k * Math.abs(Math.sin(u)) };
    } else plant(m, 0.24, 0.97);
    if (m.dance) {
      const q = Math.sin(s.time * 9 + a.id);
      p.bend.to = 0.3 * q;
      for (const [i, sd] of [1, -1].entries()) goal(i, sd * 0.6, 1.2 + 0.2 * q * sd, 0.25);
      out.f = 'laugh';
      out.ht = 0.2 * q;
    } else if (a.gag === 'crank') {
      // The crank goes round by itself, faster and faster, and something in there is looking out.
      const q = clamp(1 - a.gagT / Math.max(0.2, w!.T));
      p.crank += dt * (8 + 12 * q);
      p.tremble = 0.8 + 1.8 * q;
      peep = 0.2 * smooth(0.1, 0.45, q);
      p.lid.to = 0.1 + 0.16 * smooth(0.1, 0.5, q) + 0.04 * Math.sin(p.crank);
      if (dt > 0) p.squash.kick(Math.sin(p.crank) * 26 * dt);
      out.f = wary ? 'wow' : 'smug';
    } else if (a.gag === 'boo') {
      const on = w!.t,
        q = smooth(0.42, 0.7, on),
        side = Math.sin(t * 3.3);
      p.lid.to = 1;
      p.bend.to = (0.17 * side - clamp((a.x - s.aimX) * 0.3, -0.12, 0.12) * (wary ? 1 : 0)) * q;
      if (q < 1) {
        // BØ!
        hands(lerp(0.78, 0.46, q), lerp(1.34, 1.12, q), 0.3);
        out.f = 'laugh';
      }
      if (q > 0) {
        const b = Math.sin(t * 21);
        if (w!.leg % 2 === 0) {
          // Thumbs in his ears.
          for (const [i, sd] of [1, -1].entries()) goal(i, sd * (0.52 + 0.03 * b), 1.12, 0.12, 0.9 * b * sd);
          out.f = 'tease';
        } else {
          goal(0, 0.72 + 0.1 * Math.sin(t * 13), 1.26, 0.25, 0.5 * Math.sin(t * 13));
          goal(1, -0.3, 0.42, 0.42);
          out.f = 'laugh';
          if (dt > 0) p.squash.kick(b * 14 * dt);
        }
        out.ht = 0.2 * Math.sin(t * 6.6);
      }
      if (wary) {
        hands(0.3, 1.0 + 0.02 * Math.sin(t * 40), 0.46);
        p.tremble = 1.2;
        out.f = 'scared';
        out.ht = 0;
      }
    } else if (!walks) out.f = 'ouch';
  } else if (a.phase === 'grab') {
    const q = ease.out(a.t / 0.3),
      to = clamp((s.plate.x - a.x) / k, -1.4, 1.4);
    plant(m, 0.24, 0.97);
    p.bend.to = -clamp(to * 0.5, -0.55, 0.55);
    goal(0, lerp(0.5, to * 0.7 + 0.12, q), lerp(0.7, -0.12, q), 0.62);
    goal(1, lerp(-0.5, to * 0.7 - 0.12, q), lerp(0.7, -0.06, q), 0.6);
    out.f = 'wow';
  } else if (a.phase === 'run' || a.phase === 'flee' || a.phase === 'hop' || a.phase === 'prance') {
    // Off with it, and he comes after as well as he can.
    const u = m.step * TAU;
    p.walk = a.phase === 'hop' ? -1 : m.step;
    p.bend.to = clamp(a.vx * 0.13, -0.38, 0.38) + 0.12 * Math.sin(u * 2);
    if (a.bun) hands(0.19, 0.66, 0.5);
    else hands(0.5, 1.3, 0.2);
    out = { rot: 0.06 * Math.sin(u), lean: 0, f: wary ? 'scared' : a.bun ? 'laugh' : 'scared' };
  } else if (a.phase === 'fall') {
    p.lid.to = 0.55 + 0.4 * Math.sin(t * 23);
    p.bend.to = 0.75 * Math.sin(t * 12);
    p.crank += dt * 20;
    for (const [i, sd] of [1, -1].entries())
      goal(i, sd * (0.72 + 0.14 * Math.cos(t * 21 + i * 2)), 0.95 + 0.4 * Math.sin(t * 21 + i * 2), 0.2);
  } else {
    // Knocked out: he hangs over the edge of it, and the spring has not come to rest yet.
    p.lid.to = 0.9;
    p.bend.to = 0.42 * Math.sin(t * 2.6);
    hands(0.46, 0.1, 0.42);
    out.ht = 0.2 * Math.sin(t * 2.6 + 0.8);
  }
  p.out.to = up ? 1 : peep;
  if (up) p.lid.to = Math.max(p.lid.to, a.phase === 'fall' ? 0 : 0.9);
  else if (p.out.x > peep) {
    // Down again without a bounce, and shut.
    p.out.x = damp(p.out.x, peep, 24, dt);
    p.out.v = 0;
  }
  return out;
}

// ------------------------------------------------------------ Aria

/** She glides, takes a breath, and then the whole house is to hear it. */
export function diva(m: Moment): Stance {
  const { a, p, s, t, dt, goal, wary } = m;
  p.neck.to = 0;
  if (m.dance && (a.phase === 'stroll' || a.phase === 'run')) {
    const q = Math.sin(s.time * 9 + a.id);
    p.neck.to = 0.3 * q;
    goal(0, 0.6, 0.6 + 0.24 * q, 0.25);
    goal(1, -0.6, 0.6 - 0.24 * q, 0.25);
    return { rot: 0.06 * q, ht: 0.2 * q, f: 'laugh' };
  }
  if (a.phase === 'stroll') {
    if (a.gag === 'sing') {
      const u = Math.sin(t * 2.3);
      p.neck.to = 0.92 + 0.13 * Math.sin(t * 34);
      p.tremble = 0.5;
      goal(0, 0.62 + 0.1 * u, 0.62 + 0.34 * u, 0.3, 0.4);
      goal(1, -0.62 + 0.1 * u, 0.62 - 0.34 * u, 0.3, 0.4);
      voice(m);
      return { f: 'scream', ht: 0.1 * u, rot: 0.03 * u, hn: -0.1 };
    }
    if (a.gag === 'breath') {
      const q = clamp(1 - a.gagT / Math.max(0.2, a.stroll!.T));
      p.neck.to = -0.34 * smooth(0, 0.8, q);
      p.squash.to = 1 + 0.07 * q;
      for (const [i, sd] of [1, -1].entries()) goal(i, sd * (0.1 + 0.1 * q), 0.16 + 0.1 * q, 0.42);
      const h = p.bones.head!;
      v.setFromMatrixPosition(h.matrixWorld);
      if (fx.chance(dt * 40)) {
        const an = fx.f(TAU),
          r = fx.f(0.9, 1.5);
        s.bits.add(
          K.spark,
          v.x + Math.cos(an) * r,
          v.y + Math.sin(an) * r,
          v.z + 0.4,
          (-Math.cos(an) * r) / 0.34,
          (-Math.sin(an) * r) / 0.34,
          0,
          0.03,
          0.32,
          '#e8f4ff',
          { alpha: 0.6 },
        );
      }
      return { f: 'wow', hn: -0.2 * q, lean: 0.04 * Math.sin(t * 9) };
    }
    if (a.gag === 'cough') {
      const q = Math.max(0, Math.sin(t * 16));
      p.neck.to = -0.4;
      goal(0, 0.08, 0.5, 0.3);
      goal(1, -0.42, -0.1, 0.3);
      if (dt > 0) p.squash.kick(q * 20 * dt);
      return { f: 'ouch', nod: 0.1 + 0.16 * q, hn: 0.2 * q };
    }
    // One hand on her heart, the other for those in the boxes.
    const u = m.step * TAU;
    goal(0, 0.72 + 0.05 * Math.sin(t * 1.9), 0.12 + 0.1 * Math.sin(t * 1.9), 0.3, 0.3);
    goal(1, -0.08, 0.16, 0.43);
    p.neck.to = 0.06 + 0.1 * Math.sin(u);
    return {
      y: 0.03 * Math.abs(Math.sin(u)),
      rot: 0.035 * Math.sin(u),
      hn: wary ? 0 : -0.14,
      f: wary ? 'wow' : undefined,
    };
  }
  if (a.phase === 'run' || a.phase === 'flee' || a.phase === 'hop' || a.phase === 'prance') {
    const u = m.step * TAU;
    p.neck.to = 0.1 + 0.22 * Math.sin(u * 2);
    for (const [i, sd] of [1, -1].entries())
      if (a.bun) goal(i, sd * 0.2, 0.24, 0.5);
      else goal(i, sd * 0.5, 0.75, 0.25);
    return { rot: 0.07 * Math.sin(u), lean: 0, hn: -0.1, f: wary ? 'scared' : a.bun ? 'smug' : 'scared' };
  }
  if (a.phase === 'grab') {
    p.neck.to = 0.5;
    return { nod: 0.3 * hump(a.t / 0.45), f: 'wow' };
  }
  if (a.phase === 'fall') p.neck.to = 0.7 * Math.sin(t * 13);
  if (a.phase === 'down') p.neck.to = -0.5 + 0.1 * Math.sin(t * 3);
  return {};
}
/** What a high note looks like. */
function voice(m: Moment): void {
  const { a, p, s, dt } = m;
  m.beat -= dt;
  if (m.beat > 0) return;
  m.beat = 0.16;
  v.setFromMatrixPosition(p.bones.head!.matrixWorld);
  v.y -= 0.05 * a.size;
  v.z = a.z + 0.4;
  const side = fx.f(-1, 1),
    own = '#' + p.look.uC.value.getHexString();
  s.bits.add(
    K.tone,
    v.x + side * 0.3,
    v.y + fx.f(-0.1, 0.2),
    v.z,
    side * fx.f(1.6, 3.2),
    fx.f(0.8, 2.4),
    0,
    fx.f(0.15, 0.22),
    fx.f(0.9, 1.4),
    fx.pick([own, own, '#fff4d8', '#ffcf4a']),
    { grow: 1.5, turn: fx.f(-0.3, 0.3), spin: fx.f(-0.8, 0.8), drag: 1.2 },
  );
  if (fx.chance(0.4)) s.bits.ring(v, 1.25, '#fff4d8', 0.55, 0.6, 0.25);
}

// ------------------------------------------------------------ the acrobats

/** One of three: `top` has nobody to carry. */
export function acrobat(m: Moment, top: boolean): Stance {
  const { a, p, t, goal, wary } = m,
    high = (p.ex.top ?? 0.66) + 0.1,
    show = a.phase === 'stroll' && a.stroll!.now !== 'walk',
    sway = Math.sin(t * 2.4 + a.id);
  if (a.phase === 'stroll' && !show) p.walk = m.step;
  else plant(m, a.phase === 'stroll' ? 0.27 : 0.19, a.phase === 'stroll' ? 0.94 : 0.9);
  if (top) {
    // Look, no hands!
    const q = Math.sin(t * 3.1);
    goal(0, 0.95, 0.22 + 0.24 * q, 0.15);
    goal(1, -0.95, 0.22 - 0.24 * q, 0.15);
  } else for (const [i, s] of [1, -1].entries()) goal(i, s * 0.25, high + 0.04 * Math.sin(t * 5 + i), 0.14);
  const u = m.step * TAU;
  if (m.dance) return { lean: 0.2 * Math.sin(m.s.time * 9 + a.tower!), f: 'laugh' };
  return {
    y: a.phase === 'stroll' && !show ? 0.05 * a.size * Math.abs(Math.sin(u)) : 0,
    lean: (top ? 0.12 : 0.05) * sway,
    ht: 0.12 * Math.sin(t * 2.1 + a.id * 2),
    nod: top ? 0 : 0.06,
    f: wary ? 'scared' : show && top ? 'laugh' : undefined,
  };
}
