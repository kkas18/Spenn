import type { FaceName } from '../actors/puppet';
import { EIGHTH, pace, TUNE } from '../audio/tune';
import { clamp, ease, hump, lerp, smooth, TAU } from '../core/math';
import { BITES, HOP, SLOW, TEETH } from '../sim/thief';
import type { World } from '../sim/world';
import { box, diva, type Moment, type Stance, STANDS } from './newcomers';

/** How somebody shows off what it has stolen (sim/thief.ts). It is all told by the whole body, for one sees it from the
 *  back row: eyes wide open and cheeky while it sings, and shut tight for as long as it chews. */

/** So far into its rest after the meal the burp comes (0 .. 1). */
export const BURPS = 0.38;

/** Where the bun is: how far to the side, up and out of the middle of the figure, tipped towards us, turned, and how large. */
export type Held = [x: number, y: number, z: number, tip: number, turn: number, size: number];

/** Where its mouth is, seen from whatever the bun hangs on. */
function mouthOf(m: Moment): [number, number] {
  const { p, a } = m,
    jaw = p.restOf('jaw') ?? p.restOf('head'),
    own = STANDS[a.kind] === undefined ? 0 : p.restOf('body').y,
    R = p.ex.radius ?? 0.6;
  return [jaw.y - own - (a.kind === 'blekk' ? 0 : 0.1), a.kind === 'aria' ? 0.3 : a.kind === 'eskil' ? 0.42 : R + 0.04];
}
/** Where it is carried: on the head, before the chest (there is no room over the tall ones), or under the feet. */
function carried(m: Moment): Held {
  const { p, a, t } = m,
    top = p.ex.top ?? 0.6,
    bob = 0.02 * Math.sin(t * 13);
  if (a.kind === 'flaks') return [0, (p.ex.foot ?? -0.5) - 0.24, 0.12, 0.62, 0, 0.95];
  if (STANDS[a.kind] !== undefined) return [0, (a.kind === 'aria' ? 0.36 : 0.1) + bob, 0.52, 0.72, 0, 0.92];
  return [0, top + (a.kind === 'blekk' ? 0.16 : 0.33) + bob, 0.1, 0.8, 0.1 * Math.sin(t * 9), 1];
}

export function gloat(m: Moment, mode: World['mode']): Stance {
  const { a, p, t, dt, goal } = m,
    l = a.loot!,
    slow = SLOW[mode],
    side = (i: number): number => p.arms[i]?.s ?? 1,
    R = p.ex.radius ?? 0.6,
    top = p.ex.top ?? 0.6,
    tall = STANDS[a.kind] !== undefined,
    flies = a.kind === 'flaks',
    foot = a.foot,
    /** Both hands under the bun, wherever that is. */
    hold = (b: Held): void => {
      if (tall) {
        const up = p.restOf('body').y;
        for (const i of [0, 1]) goal(i, side(i) * 0.24 + b[0], b[1] + up - 0.04, b[2] + 0.02);
      } else for (const i of [0, 1]) goal(i, side(i) * 0.3 + b[0], b[1] - 0.1, b[2] + 0.04);
    },
    /** Swaying on its feet: the whole of it, and the bun with it. */
    sway = (q: number): Partial<Stance> => ({ rot: q, x: -Math.sin(q) * foot, y: foot * (Math.cos(q) - 1) });
  let bun = carried(m),
    out: Stance = a.kind === 'eskil' ? box(m) : a.kind === 'aria' ? diva(m) : {};
  if (flies) {
    p.walk = -1;
    p.flap += dt * (l.leap > 0 ? 30 : 15);
    p.flapAmp = 0.85;
  }

  if (l.leap > 0) {
    // Whoops! Up on the toes and over there, with the bun held high.
    const k = 1 - l.leap / HOP.T,
      d = Math.sign(l.to - l.from) || 1;
    p.walk = -1;
    p.dangle = 2.4;
    p.squash.to = 1 + 0.2 * Math.cos(k * TAU);
    bun[1] += tall ? 0.06 : 0.1;
    hold(bun);
    return {
      ...out,
      rot: -0.3 * d * Math.sin(k * Math.PI),
      yaw: 0.35 * d,
      f: k < 0.4 ? 'wow' : 'laugh',
      bun: a.bun ? bun : undefined,
    };
  }
  switch (l.now) {
    case 'in':
    case 'skip':
    case 'off': {
      // Skipping, high knees and all; off with its nose in the air, and a wave for those who paid for it.
      const off = l.now === 'off',
        d = Math.sign(a.vx) || -a.side,
        u = m.step * TAU,
        up = Math.abs(Math.sin(u));
      if (!flies) p.walk = m.step;
      p.wag = 0.9;
      out = {
        ...out,
        y: flies ? 0 : (a.kind === 'aria' ? 0.05 : off ? 0.09 : 0.2) * a.size * up,
        yaw: a.yaw * 0.8,
        lean: off ? -0.1 * d : 0.09 * Math.sin(u),
        rot: tall ? 0.05 * Math.sin(u) : off ? 0.04 * Math.sin(u) : 0.08 * Math.sin(u),
        nod: off ? -0.12 : 0,
        hn: off ? -0.22 : -0.06,
        f: off ? 'smug' : l.now === 'in' ? 'smug' : 'laugh',
      };
      if (a.bun) hold(bun);
      else {
        goal(0, side(0) * (R + 0.34), top + 0.12 + 0.05 * Math.sin(t * 14), 0.24, 0.6 * Math.sin(t * 14));
        goal(1, side(1) * R * 0.9, -0.16, 0.34);
      }
      break;
    }
    case 'sing': {
      // The whole of it in time with the tune, and a new way of being a pest at every stop.
      const e = (l.t * pace(a.small, l.at)) / EIGHTH,
        q = Math.cos((e * Math.PI) / 2),
        beat = Math.abs(Math.sin((e * Math.PI) / 2)),
        note = TUNE.find(([at, long]) => e >= at && e < at + long),
        // (Whoever has just made a fool of us has something to laugh at. And when the song is over, out with the tongue.)
        sings = l.hops === 0 && e < 8,
        open = sings ? (note ? 0.45 + 0.85 * hump(clamp((e - note[0]) / note[1])) : 0.3) : undefined;
      let f: FaceName = l.hops ? 'laugh' : 'tease';
      if (!flies) p.walk = l.at === 1 ? -1 : (e / 4) % 1;
      out = {
        ...out,
        ...sway(0.13 * q),
        yaw: 0.16 * q,
        ht: -0.2 * q,
        hn: -0.05 - 0.06 * beat,
      };
      out.y = (out.y ?? 0) + (flies ? 0.1 * q : 0.07 * a.size * beat);
      p.jig.kick(dt * 20 * q);
      if (l.at === 1 && !tall) {
        // Thumbs in the ears, and the bun has to look after itself.
        for (const i of [0, 1])
          goal(i, side(i) * (R + 0.1), top * 0.62 + 0.03 * q, 0.14, 0.9 * side(i) * Math.sin(t * 21));
        bun[4] = 0.2 * q;
        p.walk = flies ? -1 : (e / 4) % 1;
      } else if (l.at === 2 && !tall) {
        // One hand is enough for it, and with the other one it counts what is left of it on its fingers.
        const w = Math.sin(t * 17);
        goal(0, side(0) * 0.22, bun[1] - 0.12, bun[2] + 0.04);
        goal(1, side(1) * (R + 0.36), 0.36 + 0.1 * w, 0.3, 0.6 * w);
        if (sings) f = 'laugh';
      } else {
        bun[1] += tall ? 0.05 * beat : 0.08 * beat;
        if (tall) bun[0] = 0.12 * q;
        hold(bun);
      }
      out.f = f;
      out.open = open;
      break;
    }
    case 'bite': {
      // Down with it, eyes shut, mouth open; crunch; and then it hears and sees nothing for a while.
      const u = l.t / slow,
        last = l.n >= BITES || (l.n === BITES - 1 && u < TEETH),
        eaten = l.n > (l.at ?? 0),
        [my, mz] = mouthOf(m),
        to = smooth(0, 0.24, u),
        chew = Math.sin((u - TEETH) * 26);
      // The corner that is next is the one that goes in.
      const at: Held = last
        ? [0, my, mz + 0.06, 1.0, 0, 0.94]
        : l.at === 0
          ? [-0.27, my - 0.2, mz + 0.1, 0.95, 0, 0.98]
          : [-0.33, my + 0.02, mz + 0.1, 0.95, 0, 0.98];
      if (!eaten) {
        bun = bun.map((x, i) => lerp(x, at[i]!, to)) as Held;
        if (last) {
          // All that is left of it at once.
          const k = smooth(TEETH - 0.14, TEETH, u);
          bun[5] *= 1 - 0.75 * k;
          bun[2] -= 0.22 * k;
        }
        p.squash.to = 1 + 0.1 * to;
        out.f = 'yawn';
        out.open = lerp(0.6, last ? 1.75 : 1.6, to);
        out.nod = 0.16 * smooth(0.2, TEETH, u);
        out.hn = -0.2 * to + 0.3 * smooth(TEETH - 0.1, TEETH, u);
      } else {
        const k = ease.out(clamp((u - TEETH) / 0.16));
        bun = [at[0] - 0.06 * k, at[1] - 0.24 * k, at[2] + 0.06 * k, 0.95, 0.06 * chew, 0.98];
        if (dt > 0) p.squash.kick(chew * 15 * dt);
        out.f = 'chew';
        out.open = 0.12 + 0.3 * Math.max(0, chew);
        out.ht = 0.14 * Math.sin((u - TEETH) * 7);
        out.nod = 0.04 * chew;
        out.hn = -0.04;
      }
      if (!flies) p.walk = -1;
      p.dangle = 0;
      hold(last && eaten ? [0, my - 0.32, mz + 0.1, 0, 0, 0] : bun);
      break;
    }
    case 'burp': {
      // There was that bun. A pat on the belly, a breath, and then what everybody has been waiting for.
      const u = l.t / l.T,
        deep = smooth(0.05, BURPS - 0.02, u) * (1 - smooth(BURPS - 0.02, BURPS + 0.04, u)),
        go = u > BURPS && u < 0.9,
        pat = Math.sin(t * 15);
      if (!flies) p.walk = -1;
      p.dangle = 0;
      p.squash.to = 1 + 0.16 * deep - (go ? 0.1 : 0);
      for (const i of [0, 1]) goal(i, side(i) * 0.24, (tall ? 0.42 : -0.18) + 0.05 * pat * side(i), R + 0.12);
      if (go) p.tremble = 2;
      out = {
        ...out,
        f: go ? 'yawn' : deep > 0.2 ? 'strain' : 'smug',
        open: go ? 1.6 : undefined,
        nod: go ? 0.2 : -0.12 * deep,
        hn: go ? 0.16 : -0.24 * deep,
        ht: go ? 0.06 * Math.sin(t * 40) : 0,
      };
      break;
    }
  }
  if (a.bun) out.bun = bun;
  return out;
}
