import { clamp, lerp } from '../core/math';
import { go, laps } from './plot';
import type { Actor, Twin } from './types';
import type { World } from './world';

/** Lusken is a small one with a big shadow. He comes on tiptoe and blows the
 *  lamps out, and from then on there is nothing but the shadow: food goes right
 *  through it, and it is after the buns. What it cannot stand is light. Held in
 *  the lamp for a while it bursts, and there he is, no bigger than he ever was,
 *  paddling in the air with his ears, until he has got it round him again.
 *
 *  Seconds: how long he stays in one place (from, to), how long he is on his
 *  way to a bun and up again with it, until the first time and between two, how
 *  long the light needs, and how long he is without his shadow. Then how fast he slips from
 *  one place to the next, and how wide the lamp is, until half of him is gone and after that. */
const TIME = {
  vanlig: {
    stay: [0.7, 1.4],
    creep: 1.4,
    up: 1.7,
    first: 1.6,
    rest: 1.5,
    burn: 0.6,
    bare: 2.0,
    speed: 2.8,
    lamp: [1.5, 1.25],
  },
  lett: {
    stay: [1.4, 2.2],
    creep: 3.8,
    up: 3.6,
    first: 9,
    rest: 8,
    burn: 0.35,
    bare: 3.6,
    speed: 1.5,
    lamp: [2.0, 2.0],
  },
  vrien: {
    stay: [0.6, 1.2],
    creep: 1.2,
    up: 1.5,
    first: 1.4,
    rest: 1.3,
    burn: 0.7,
    bare: 1.8,
    speed: 3.1,
    lamp: [1.4, 1.2],
  },
} as const;
/** How far into the light he has to be before he feels it (of the lamp's own radius); how much of his speed the light leaves him,
 *  and how fast he cools off outside it; how long after he has got his shadow back it does nothing to him. */
export const NEAR = 0.72;
const SLOW = 0.45,
  COOL = 0.6,
  BLIND = 0.6;
/** Where he comes from, how long that takes; how far in he is; how long it takes to snatch a bun; how much of him goes at most each time he is bare. */
const WING = 3.9,
  IN = 2.0,
  DEEP = -0.9,
  SNATCH = 0.4,
  SHARE = 0.34;
/** A shadow that is nobody's: how long it can stand the light, and how long it is gone then. */
const FAKE = 0.24,
  BACK = 3.2;
/** Where he likes to be (never behind the sandbags), and how near each other two shadows may be. */
const APART = 1.5,
  NOOKS: readonly (readonly [number, number])[] = [
    [-1.2, 5.6],
    [1.2, 5.6],
    [0, 4.9],
    [-1.75, 4.0],
    [1.75, 4.0],
    [0, 3.0],
    [-1.85, 2.3],
    [1.8, 2.7],
  ];

const half = (a: Actor): boolean => a.hp <= a.max / 2;
/** He gets quicker when half of him is gone, and every time he comes back. */
const haste = (w: World, a: Actor): number => (half(a) ? 0.87 : 1) * 0.93 ** laps(w);

export function lusken(w: World, a: Actor, h: number, still: boolean): void {
  if (a.phase === 'bare') {
    afloat(w, a, h, still);
    return;
  }
  const x0 = a.x,
    y0 = a.y;
  if (a.phase === 'tiptoe') {
    if (!still) tiptoe(w, a, h);
  } else if (w.show > 0) burst(w, a);
  else shade(w, a, h, still); // (with every lamp in the house lit there is no shadow to be had)
  a.vx = (a.x - x0) / h;
  a.vy = (a.y - y0) / h;
}

/** Comes in from the side a few steps at a time, waves to the house, and blows. */
function tiptoe(w: World, a: Actor, h: number): void {
  const p = a.plot!;
  p.t += h;
  a.y = a.foot;
  a.z = DEEP;
  if (p.now === 'sneak') {
    const q = clamp(p.t / IN);
    a.x = a.side * lerp(WING, 0, q + Math.sin(q * 6 * Math.PI) / (6.6 * Math.PI));
    if (q >= 1) {
      go(a, 'greet', 0);
      w.setGag(a, 'wave', 0.8);
      a.face = 'smug';
    }
    return;
  }
  if (a.gag) return;
  if (!p.over) {
    p.over = true;
    w.setGag(a, 'blow', 0.55);
    a.face = 'smug';
  } else snuff(w, a);
}
function snuff(w: World, a: Actor): void {
  w.gloom = true;
  a.a = TIME[w.mode].first * haste(w, a);
  wrap(w, a);
}

/** Gets his shadow round him, and is off. When half of him is gone it falls into three, and he is in one of them (not in Lett).
 *  From his second visit on there are always others about, and they have borrowed the shapes of the rest of the cast: his has the ears. */
function wrap(w: World, a: Actor): void {
  const p = go(a, 'slip', 0),
    T = TIME[w.mode];
  a.phase = 'shade';
  a.t = 0;
  a.gag = null;
  a.face = 'smug';
  p.burn = 0;
  p.z = BLIND;
  w.beam.r = T.lamp[half(a) ? 1 : 0] * 0.95 ** laps(w);
  [p.x, p.y] = nooks(w, a.x, a.y)[0]!;
  p.twins = [];
  if ((half(a) || laps(w) > 0) && w.mode !== 'lett')
    for (let i = half(a) ? 2 + Math.min(1, laps(w)) : 2; i > 0; i--) {
      const [tx, ty] = nooks(w, a.x, a.y, [{ x: p.x, y: p.y }, ...p.twins.map((q) => ({ x: q.tx, y: q.ty }))])[0]!;
      p.twins.push({ x: a.x, y: a.y, tx, ty, wait: stay(w), burn: 0, gone: 0 });
    }
  w.ev({ t: 'shade', id: a.id });
}
const stay = (w: World): number => w.dice.f(...TIME[w.mode].stay);
/** The places a good way from here where nobody is or is going, in any order (if there is none, the one with the most room). */
function nooks(
  w: World,
  x: number,
  y: number,
  taken: readonly { x: number; y: number }[] = [],
): (readonly [number, number])[] {
  const far = NOOKS.filter((n) => Math.hypot(n[0] - x, n[1] - y) > 1.9),
    room = (n: readonly [number, number]): number =>
      Math.min(9, ...taken.map((q) => Math.hypot(n[0] - q.x, n[1] - q.y))),
    l = far.filter((n) => room(n) > APART);
  for (let i = l.length - 1; i > 0; i--) {
    const k = w.dice.i(i + 1);
    [l[i], l[k]] = [l[k]!, l[i]!];
  }
  return l.length ? l : [far.sort((m, n) => room(n) - room(m))[0]!];
}
/** So much nearer to where it is going. True: it is there. */
function glide(o: { x: number; y: number }, x: number, y: number, v: number, h: number): boolean {
  const dx = x - o.x,
    dy = y - o.y,
    l = Math.hypot(dx, dy),
    s = Math.min(l, Math.min(v, 0.4 + l * 5) * h);
  if (l > 1e-4) {
    o.x += (dx / l) * s;
    o.y += (dy / l) * s;
  }
  return l < 0.06;
}

/** Nothing but a shadow. */
function shade(w: World, a: Actor, h: number, still: boolean): void {
  const p = a.plot!,
    T = TIME[w.mode],
    on = p.z <= 0 && w.lights(a),
    k = haste(w, a),
    v = (T.speed / k) * (on ? SLOW : 1);
  p.z = Math.max(0, p.z - h);
  p.burn = on ? p.burn + h / T.burn : Math.max(0, p.burn - (h * COOL) / T.burn);
  if (p.burn >= 1) {
    burst(w, a);
    return;
  }
  haunt(w, a, v, h, still);
  for (const s of w.shots)
    if (s.vz < 0 && s.z <= a.z && s.z - s.vz * h > a.z)
      for (const o of [a, ...p.twins.filter((q) => q.gone <= 0)])
        if (Math.hypot((s.x - o.x) / 0.95, (s.y - o.y) / 1.05) < 1) {
          w.ev({ t: 'through', id: o === a ? a.id : 0, food: s.food, x: s.x, y: s.y, z: a.z });
          if (o === a && !a.gag && !on) {
            w.setGag(a, 'laugh', 0.7);
            a.face = 'laugh';
          }
        }
  if (still) return;
  p.t += on ? h * SLOW : h;
  switch (p.now) {
    case 'lurk':
    case 'slip':
      if (!on && w.plate > 0 && (a.a -= h) <= 0) {
        go(a, 'creep', T.creep * k);
        p.x = a.x;
        p.y = a.y;
        a.side = a.x > 0.1 ? 1 : a.x < -0.1 ? -1 : w.dice.sign();
        a.face = 'laugh';
        w.ev({ t: 'prowl', id: a.id });
        return;
      }
      a.z += (DEEP - a.z) * Math.min(1, 5 * h);
      if (p.now === 'slip') {
        if (glide(a, p.x, p.y, v, h)) go(a, 'lurk', stay(w) * k);
        return;
      }
      // He does not wait to be burnt.
      if (p.t > p.T || (on && p.t > 0.08)) {
        const [x, y] = nooks(
          w,
          a.x,
          a.y,
          p.twins.map((q) => ({ x: q.tx, y: q.ty })),
        )[0]!;
        go(a, 'slip', 0);
        p.x = x;
        p.y = y;
      }
      return;
    case 'creep': {
      const q = clamp(p.t / p.T),
        e = q * q * (3 - 2 * q);
      a.x = lerp(p.x, 0.62 * a.side, e);
      a.y = lerp(p.y, 1.35, e);
      a.z = lerp(DEEP, 0.55, e);
      if (q >= 1) go(a, w.plate > 0 ? 'snatch' : 'lurk', w.plate > 0 ? SNATCH : 0);
      return;
    }
    case 'snatch':
      if (p.t < p.T) return;
      if (w.plate > 0) {
        w.plate--;
        a.bun = true;
        w.ev({ t: 'grab', id: a.id });
        a.face = 'laugh';
        go(a, 'carry', T.up * k);
      } else go(a, 'lurk', 0);
      return;
    case 'carry': {
      const q = clamp(p.t / p.T),
        e = q * q * (3 - 2 * q);
      a.x = lerp(0.62, 1.45, e) * a.side;
      a.y = lerp(1.35, 5.6, e);
      a.z = lerp(0.55, DEEP, e);
      if (q < 1) return;
      w.eaten(a);
      a.a = T.rest * k;
      go(a, 'lurk', 1.1);
      w.setGag(a, 'yum', 0.9);
      a.face = 'glad';
      return;
    }
  }
}
/** Those with nobody in them go about as he does, but they keep away from the buns, and the light makes short work of them. */
function haunt(w: World, a: Actor, v: number, h: number, still: boolean): void {
  const p = a.plot!,
    taken = (not: Twin): { x: number; y: number }[] => [
      { x: p.x, y: p.y },
      ...p.twins.filter((o) => o !== not).map((o) => ({ x: o.tx, y: o.ty })),
    ];
  for (const q of p.twins) {
    if (q.gone > 0) {
      if (!still && (q.gone -= h) <= 0) {
        const [x, y] = nooks(w, w.beam.x, w.beam.y, taken(q))[0]!;
        Object.assign(q, { x, y, tx: x, ty: y, wait: stay(w), burn: 0, gone: 0 });
      }
      continue;
    }
    const on = p.z <= 0 && w.inLamp({ x: q.x, y: q.y, z: DEEP }, NEAR * w.beam.r);
    q.burn = on ? q.burn + h / FAKE : Math.max(0, q.burn - h * 2);
    if (q.burn >= 1) {
      q.gone = BACK;
      w.ev({ t: 'fake', x: q.x, y: q.y, z: DEEP });
      continue;
    }
    if (!still && glide(q, q.tx, q.ty, on ? v * SLOW : v, h) && (q.wait -= h) <= 0) {
      [q.tx, q.ty] = nooks(w, q.x, q.y, taken(q))[0]!;
      q.wait = stay(w);
    }
  }
}

/** Too much light: there goes his shadow, and what he had in his paws. */
function burst(w: World, a: Actor): void {
  const p = go(a, 'bare', TIME[w.mode].bare * haste(w, a), Math.ceil(a.max * SHARE));
  a.phase = 'bare';
  a.t = 0;
  a.gag = null;
  a.face = 'wow';
  p.twins = [];
  p.burn = 0;
  p.x = clamp(a.x, -1.6, 1.6);
  p.y = clamp(a.y, 3.2, 6.0);
  a.a = Math.max(a.a, 1.5);
  w.ev({ t: 'bare', id: a.id, x: a.x, y: a.y, z: a.z });
  if (a.bun) w.free(a);
  if (w.show <= 0) {
    w.please(0.05);
    w.points(a, 'lit', 0.2);
  }
}
/** And there he hangs, near where it happened (but up in the clear, not behind the gong), flapping for all he is worth. */
function afloat(w: World, a: Actor, h: number, still: boolean): void {
  const p = a.plot!,
    x = p.x + (w.mode === 'lett' ? 0.12 : 0.32) * Math.sin(w.time * 2.1),
    y = p.y + 0.13 * Math.sin(w.time * 5.3);
  if (!still) p.t += h;
  a.vx += ((x - a.x) * 26 - a.vx * 5.5) * h;
  a.vy += ((y - a.y) * 26 - a.vy * 5.5) * h;
  a.x += a.vx * h;
  a.y += a.vy * h;
  a.z += (DEEP - a.z) * Math.min(1, 5 * h);
  if (a.hurt > 0.45 && !a.gag) a.face = p.t < 0.4 ? 'wow' : 'scared';
  if (w.show <= 0 && p.t > p.T) wrap(w, a);
}
/** Hit: he tumbles about in the air. On his way in it is the end of his number, and out go the lamps. */
export function struckLusken(w: World, a: Actor, dmg: number, dir: number): void {
  a.gag = null;
  a.face = 'ouch';
  if (a.phase === 'tiptoe') {
    snuff(w, a);
    return;
  }
  const p = a.plot!;
  if ((p.need -= dmg) <= 0) p.T = Math.min(p.T, p.t + 0.25);
  a.vx += dir * 3.4;
  a.vy += 1.7;
}
