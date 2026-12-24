import { clamp, lerp } from '../core/math';
import { BRIDGE } from './place';
import { go, laps } from './plot';
import type { Creature } from '../actors/models';
import type { Actor } from './types';
import type { World } from './world';

/** Snorre works his dolls from a bridge under the flies. Nobody reaches him
 *  there, and the dolls are of wood: it is their threads that can be shot off.
 *  With the last of them he loses his balance, falls over the rail and hangs
 *  by one foot, upside down, until he has scrambled up and found new ones.
 *
 *  Seconds until the first doll is sent for a bun, and between two; how long
 *  it is on its way down, and up again; how long he hangs there. */
const TIME = {
  vanlig: { first: 1.1, rest: 0.8, down: 1.3, up: 2.1, hang: 5.6 },
  lett: { first: 2.4, rest: 2.6, down: 2.6, up: 3.4, hang: 9 },
  vrien: { first: 0.9, rest: 0.6, down: 1.2, up: 1.8, hang: 5 },
};
/** How much of him goes each time he hangs there before he gets himself up; how high the dolls hang; how fast he walks. */
const SHARE = 0.5,
  HIGH = 3.65,
  WALK = 1.9,
  TAKE = 0.35,
  COME = 0.55,
  PAIR = 2;
/** The second time he comes he has no dolls left, and has strung up those who happened to be about. They can be hit like
 *  anybody else, but they are not to be sneezed at; and their threads can still be shot off. */
const CAST: readonly Creature[] = ['klump', 'lodden', 'slenga', 'pysen'];
/** Where they hang, however many there are. */
const SPOTS: Record<number, readonly number[]> = { 2: [-0.95, 0.95], 3: [-1.6, 0, 1.6], 4: [-1.68, -0.56, 0.56, 1.68] };

/** Those still on their threads. */
export const dolls = (w: World): Actor[] => w.actors.filter((o) => o.doll && !o.ko && o.id > 0);
const master = (w: World): Actor | undefined => w.actors.find((o) => o.kind === 'snorre' && !o.ko);
/** He gets quicker when half of him is gone, and every time he comes back. */
const haste = (w: World): number => {
  const a = master(w);
  return (a && a.hp <= a.max / 2 ? 0.86 : 1) * 0.92 ** laps(w);
};

export function snorre(w: World, a: Actor, h: number, still: boolean): void {
  const p = a.plot!,
    T = TIME[w.mode],
    d = w.dice;
  if (still && p.now !== 'totter' && p.now !== 'dangle' && (p.now !== 'dolls' || dolls(w).length)) return;
  p.t += h; // (in showtime too he falls when he has none left)
  switch (p.now) {
    case 'greet':
      if (p.y > 0) return;
      if (a.b === 0) {
        a.b = 1;
        p.t = 0;
        w.setGag(a, 'bow', 0.9);
        a.face = 'smug';
      } else if (p.t > 0.95) deal(w, a);
      return;
    case 'dolls': {
      const l = dolls(w);
      if (!l.length) {
        go(a, 'totter', 0.85);
        a.gag = null;
        a.face = 'wow';
        w.please(0.05);
        w.points(a, 'tangle', 0.2);
        return;
      }
      // One at a time; two when half of him is gone (not in Lett).
      const at = l.filter((o) => o.doll!.job !== 'hang'),
        idle = l.filter((o) => o.doll!.job === 'hang'),
        most = w.mode !== 'lett' && a.hp <= a.max / 2 ? PAIR : 1;
      if (at.length) p.x = at.reduce((s, o) => s + o.x, 0) / at.length;
      if (at.length >= most || at.some((o) => o.doll!.job === 'come') || !idle.length || (p.T -= h) > 0 || w.plate <= 0)
        return;
      const o = d.pick(idle),
        q = o.doll!;
      q.job = 'down';
      q.t = 0;
      o.side = q.home > 0.1 ? 1 : q.home < -0.1 ? -1 : d.sign();
      o.face = 'wow';
      p.T = T.rest * haste(w) * d.f(0.8, 1.2);
      w.setGag(a, 'laugh', 0.8);
      a.face = 'laugh';
      w.ev({ t: 'haul', id: o.id });
      return;
    }
    case 'totter':
      if (p.t < p.T) return;
      go(a, 'dangle', T.hang, Math.ceil(a.max * SHARE));
      a.phase = 'dangle';
      a.t = 0;
      a.gag = null;
      a.face = 'scream';
      a.side = a.x > 0 ? -1 : 1;
      p.z = -0.95;
      p.x = 0;
      a.rope = { ax: clamp(a.x, -1.05, 1.05), len: 0, th: 0, om: 0.9 * a.side, drive: 0.24, tick: 0, top: BRIDGE.low };
      w.ev({ t: 'tangle', id: a.id });
      return;
    case 'dangle':
      if (a.hurt > 0.45 && !a.gag) a.face = 'scared';
      if (w.show > 0) p.t -= h;
      else if (p.t > p.T || p.need <= 0) {
        go(a, 'climb', 1.05);
        a.face = 'angry';
        w.ev({ t: 'climb', id: a.id });
      }
      return;
    case 'climb':
      if (p.t < p.T) return;
      a.phase = 'bridge';
      a.t = 0;
      a.angle = 0;
      a.rope = null;
      a.vx = a.vy = 0;
      p.x = a.x;
      deal(w, a);
      return;
  }
}

/** New dolls over the rail, one after the other: one more from the second time on, and when he has been here before. */
function deal(w: World, a: Actor): void {
  const easy = w.mode === 'lett',
    p = go(a, 'dolls', TIME[w.mode].first * haste(w)),
    l = SPOTS[Math.min(4, (easy ? 2 : 3) + (p.n > 0 && !easy ? 1 : 0) + Math.min(1, laps(w)))]!;
  p.n++;
  a.face = 'smug';
  l.forEach((x, i) => {
    const real = laps(w) > 0 && !easy,
      o = w.make(real ? CAST[(i + p.n) % CAST.length]! : 'dukke', x);
    if (!real) o.suit = (i + p.n - 1) % 4;
    else o.face = 'scared';
    o.phase = 'hang';
    o.nextGag = 1e9;
    o.rope = { ax: x, len: 0, th: 0, om: 0, drive: 0.05, tick: 0, top: BRIDGE.cross };
    o.doll = { home: x, job: 'come', t: -0.18 * i, held: 0 };
    over(w, o);
    w.actors.push(o);
    w.ev({ t: 'enter', id: o.id, first: false });
  });
}
/** On its way over the rail. */
function over(w: World, o: Actor): void {
  const q = clamp(o.doll!.t / COME),
    y = lerp(6.1, 5.2, q) + 1.5 * Math.sin(Math.min(1, q * 1.25) * Math.PI) * (1 - q * 0.4);
  o.z = lerp(BRIDGE.z - 0.2, BRIDGE.front, clamp(q * 2.2 - 0.3));
  o.rope!.len = BRIDGE.cross - y - w.grip(o);
}

/** A doll does what it is made to: hangs and dances, goes down for a bun, and is pulled up with it. */
export function doll(w: World, o: Actor, h: number): void {
  const d = o.doll!,
    R = o.rope!,
    T = TIME[w.mode],
    k = haste(w);
  if (d.held > 0) {
    d.held -= h;
    return;
  }
  d.t += h;
  if (d.job === 'come') {
    over(w, o);
    if (d.t >= COME) {
      d.job = 'hang';
      d.t = 0;
    }
    return;
  }
  const low = o.foot + 0.1,
    near = 0.72 * o.side;
  let x = d.home,
    y = HIGH + 0.11 * Math.sin(w.time * 3.3 + d.home * 2.1),
    z = BRIDGE.front;
  if (d.job === 'down') {
    const q = clamp(d.t / (T.down * k)),
      e = q * q * (3 - 2 * q);
    x = lerp(d.home, near, e);
    y = lerp(HIGH, low, e);
    z = lerp(BRIDGE.front, 0.95, e);
    if (q >= 1) {
      d.job = 'take';
      d.t = 0;
    }
  } else if (d.job === 'take') {
    x = near;
    y = low;
    z = 0.95;
    if (d.t > TAKE) {
      d.job = 'up';
      d.t = 0;
      if (w.plate > 0) {
        w.plate--;
        o.bun = true;
        w.ev({ t: 'grab', id: o.id });
        o.face = 'laugh';
      }
    }
  } else if (d.job === 'up') {
    const a = master(w),
      q = clamp(d.t / (T.up * k)),
      e = q * q * (3 - 2 * q);
    x = lerp(near, a ? clamp(a.x, -1.5, 1.5) : d.home, e);
    y = lerp(low, 4.75, e);
    z = lerp(0.95, BRIDGE.front, e);
    if (q >= 1) {
      d.job = 'hang';
      d.t = 0;
      o.face = 'glad';
      if (o.bun && a) {
        o.bun = false;
        w.eaten(a);
        w.setGag(a, 'yum', 0.9);
        a.face = 'glad';
      }
    }
  }
  const f = 1 - Math.exp(-11 * h);
  R.ax += (x - R.ax) * f;
  o.z += (z - o.z) * f;
  R.len += (BRIDGE.cross - y - w.grip(o) - R.len) * f;
}

/** On the bridge: it comes down with him on it, he walks to where he is needed, and ducks for what comes over the rail. */
export function perch(w: World, a: Actor, h: number, still: boolean): void {
  const p = a.plot!,
    x0 = a.x;
  if (p.y > 0) p.y = Math.max(0, p.y - (0.35 + p.y * 2.6) * h);
  a.y = BRIDGE.stand + p.y;
  a.z = BRIDGE.z;
  if (!still && p.now === 'dolls') a.x += clamp((clamp(p.x, -1.35, 1.35) - a.x) * 5, -WALK, WALK) * h;
  a.vx = (a.x - x0) / h;
  a.vy = 0;
  if (p.now !== 'dolls' || a.gag === 'duck') return;
  for (const s of w.shots) {
    if (s.id < 0 || s.vz >= 0 || s.z < a.z || s.z > 4.6) continue;
    const t = (a.z - s.z) / s.vz,
      x = s.x + s.vx * t,
      y = s.y + s.vy * t - (w.pull * t * t) / 2;
    if (Math.abs(x - a.x) > 0.8 || y < BRIDGE.high - 0.15 || y > 8.4) continue;
    // With his nose behind the board he cannot see what he is doing.
    w.setGag(a, 'duck', 0.6);
    w.ev({ t: 'duck', id: a.id });
    for (const o of dolls(w)) if (o.doll!.job !== 'come') o.doll!.held = Math.max(o.doll!.held, 0.3);
    return;
  }
}
/** Under the bridge: down with a jerk, to and fro, and up again. */
export function hangs(a: Actor, h: number): void {
  const p = a.plot!,
    R = a.rope!,
    x0 = a.x,
    y0 = a.y,
    up = p.now === 'climb' ? clamp(p.t / p.T) : 0,
    far =
      up > 0
        ? lerp(p.over ? p.z : ((p.over = true), (p.z = R.len)), -0.95, up * up * (3 - 2 * up))
        : 1.85 - 2.8 * Math.exp(-4.6 * a.t) * Math.cos(6.4 * a.t);
  R.len = far;
  const L = Math.max(0.9, far),
    w = Math.sqrt(17 / L),
    amp = Math.hypot(R.th, R.om / w);
  R.om += (-(w * w) * Math.sin(R.th) - 0.35 * R.om + (R.drive * (1 - up) - amp) * 1.3 * w * Math.sign(R.om || 1)) * h;
  R.th = clamp(R.th + R.om * h, -0.6, 0.6);
  a.x = R.ax + Math.sin(R.th) * Math.max(0, far);
  a.y = BRIDGE.low - Math.cos(R.th) * far;
  a.z = up > 0.75 ? BRIDGE.z : BRIDGE.front - 0.1;
  a.vx = (a.x - x0) / h;
  a.vy = (a.y - y0) / h;
  a.angle = a.side * (Math.PI * clamp(a.t / 0.42) * (1 - clamp(up * 1.5 - 0.3))) + R.th * (1 - up);
}
/** Hit while he hangs there: it is what one does it all for. */
export function struckSnorre(w: World, a: Actor, dmg: number): void {
  const p = a.plot!;
  if (p.now === 'dangle') p.need -= dmg;
  a.face = 'ouch';
  if (a.rope) a.rope.om += w.dice.sign() * 0.5;
}
