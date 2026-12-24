import type { Creature } from '../actors/models';
import { clamp } from '../core/math';

/** How those move that nothing holds: stiff bodies with a weight and a size. A push sets them off and makes them turn,
 *  the air holds them back, the floor throws them up and rubs against them, and when two of them meet, one loses what
 *  the other gets. Speed and turn are only ever handed on or lost here: nothing is made up, and no dice are thrown. */
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which way up it is (radians, against the clock), and how fast it goes round. */
  angle: number;
  spin: number;
  rx: number;
  ry: number;
}
/** What it is made of: how much of its speed it springs back with, and how well it holds on to what it touches. */
export interface Stuff {
  spring: number;
  rub: number;
}
export const STUFF: Record<Creature, Stuff> = {
  lodden: { spring: 0.36, rub: 0.55 },
  klump: { spring: 0.12, rub: 0.65 },
  prikk: { spring: 0.5, rub: 0.5 },
  /* wet */ blekk: { spring: 0.2, rub: 0.2 },
  flaks: { spring: 0.32, rub: 0.5 },
  /* jelly */ gele: { spring: 0.7, rub: 0.35 },
  abra: { spring: 0.22, rub: 0.5 },
  slenga: { spring: 0.3, rub: 0.5 },
  dusk: { spring: 0.2, rub: 0.5 },
  kong: { spring: 0.12, rub: 0.8 },
  snorre: { spring: 0.16, rub: 0.6 },
  /* wood */ dukke: { spring: 0.42, rub: 0.4 },
  lusken: { spring: 0.4, rub: 0.5 },
  /* what is left of him when the air is out */ pysen: { spring: 0.06, rub: 0.6 },
  eskil: { spring: 0.28, rub: 0.6 },
  aria: { spring: 0.14, rub: 0.6 },
};
/** One loses this much of the speed when two of them meet, and that is how they rub against each other. */
export const SOFT: Stuff = { spring: 0.3, rub: 0.35 };

/** There is less to a body than what can be hit: hair and hats give way. */
const WIDE = 0.82,
  HIGH = 0.86,
  /** Slower than this it does not spring back any more (m/s). */ CALM = 1.1,
  /** Arms and legs are in the way when they roll: how much. */ STIFF = 0.2,
  /** And they beat the air: nobody goes round faster than this (radians a second). */ WHIRL = 14;

/** What it takes to make it turn: a full ellipse. */
export const inertia = (b: Body, m: number): number => (m * ((b.rx * WIDE) ** 2 + (b.ry * HIGH) ** 2)) / 4;

export interface Spot {
  x: number;
  y: number;
}
/** How far it reaches that way (a direction of length 1), and with what: `out` is the place, from its middle. */
export function reach(b: Body, dx: number, dy: number, out: Spot): number {
  const c = Math.cos(b.angle),
    s = Math.sin(b.angle),
    rx = b.rx * WIDE,
    ry = b.ry * HIGH,
    x = dx * c + dy * s,
    y = dy * c - dx * s,
    far = Math.hypot(rx * x, ry * y) || 1e-6,
    px = (rx * rx * x) / far,
    py = (ry * ry * y) / far;
  out.x = px * c - py * s;
  out.y = px * s + py * c;
  return far;
}

/** Through the air. `top` is the speed at which it falls no faster: a feather's is low, and a stone's is high. */
export function sail(b: Body, g: number, top: number, h: number): void {
  const k = 1 / (1 + ((Math.abs(g) * Math.hypot(b.vx, b.vy)) / (top * top)) * h);
  b.vx *= k;
  b.vy = b.vy * k - g * h;
  b.spin = clamp(b.spin * (1 - 0.12 * h), -WHIRL, WHIRL);
  b.x += b.vx * h;
  b.y += b.vy * h;
  b.angle += b.spin * h;
}

const P: Spot = { x: 0, y: 0 },
  Q: Spot = { x: 0, y: 0 };

/** On the floor (at y 0): up again with what it springs back with, held back where it touches, so that it begins to
 *  roll; and that does not last either. Says how hard the floor pushed (0: it is not there). */
export function ground(b: Body, m: number, s: Stuff, g: number, h: number): number {
  const deep = reach(b, 0, -1, P) - b.y;
  if (deep < 0) return 0;
  b.y += deep;
  // (It was not quite as fast yet when it got there. What only rests on it, does so with all its weight.)
  if (b.vy < -CALM) b.vy = -Math.sqrt(Math.max(0, b.vy * b.vy - 2 * g * deep));
  const w = 1 / inertia(b, m),
    x = P.x,
    y = P.y,
    down = b.vy + b.spin * x;
  if (down >= 0) return 0;
  const n = (-down * (down < -CALM ? 1 + s.spring : 1)) / (1 / m + x * x * w);
  b.vy += n / m;
  b.spin += x * n * w;
  const f = clamp(-(b.vx - b.spin * y) / (1 / m + y * y * w), -s.rub * n, s.rub * n);
  b.vx += f / m;
  b.spin -= y * f * w;
  // (A blow does not stop it rolling, only the weight it rests with. And that does not keep it from falling over.)
  const r = STIFF * -y * Math.min(n, 2 * m * g * h) * w * Math.min(1, Math.abs(b.spin));
  b.spin -= clamp(b.spin, -r, r);
  return n;
}

/** How easily something gives way: its middle to the side, up, and both at once (1 / kg), and round. */
export interface Hold {
  xx: number;
  xy: number;
  yy: number;
  turn: number;
}
/** Nothing holds it. */
export const loose = (b: Body, m: number): Hold => ({ xx: 1 / m, xy: 0, yy: 1 / m, turn: 1 / inertia(b, m) });
/** It hangs from a rope (that much from the plumb line), with so much on it: it can only be moved along its arc. */
export const tied = (m: number, th: number): Hold => {
  const c = Math.cos(th),
    s = Math.sin(th);
  return { xx: (c * c) / m, xy: (c * s) / m, yy: (s * s) / m, turn: 0 };
};
/** Nothing moves it. */
export const FIRM: Hold = { xx: 0, xy: 0, yy: 0, turn: 0 };

const push = (b: Body, B: Hold, px: number, py: number, x: number, y: number): void => {
  b.vx += B.xx * px + B.xy * py;
  b.vy += B.xy * px + B.yy * py;
  b.spin += (x * py - y * px) * B.turn;
};
/** How much slower a push that way makes the two pass each other there. */
const ease = (H: Hold, x: number, y: number, tx: number, ty: number): number =>
  tx * (H.xx * tx + H.xy * ty) + ty * (H.xy * tx + H.yy * ty) + (x * ty - y * tx) ** 2 * H.turn;

/** Two of them meet. (nx, ny) points from the first to the second. What one loses the other gets, as far as nothing
 *  holds it. Says how hard they pushed each other (0: they are on their way apart). */
export function meet(a: Body, A: Hold, b: Body, B: Hold, nx: number, ny: number, s: Stuff): number {
  reach(a, nx, ny, P);
  reach(b, -nx, -ny, Q);
  const x = (a.x + P.x + b.x + Q.x) / 2,
    y = (a.y + P.y + b.y + Q.y) / 2,
    ax = x - a.x,
    ay = y - a.y,
    bx = x - b.x,
    by = y - b.y,
    past = (tx: number, ty: number): number =>
      (b.vx - b.spin * by - a.vx + a.spin * ay) * tx + (b.vy + b.spin * bx - a.vy - a.spin * ax) * ty,
    n = past(nx, ny);
  if (n >= 0) return 0;
  const j = (-n * (n < -CALM ? 1 + s.spring : 1)) / (ease(A, ax, ay, nx, ny) + ease(B, bx, by, nx, ny) || Infinity);
  push(b, B, nx * j, ny * j, bx, by);
  push(a, A, -nx * j, -ny * j, ax, ay);
  const tx = -ny,
    ty = nx,
    e = ease(A, ax, ay, tx, ty) + ease(B, bx, by, tx, ty),
    f = e > 0 ? clamp(-past(tx, ty) / e, -s.rub * j, s.rub * j) : 0;
  push(b, B, tx * f, ty * f, bx, by);
  push(a, A, -tx * f, -ty * f, ax, ay);
  return j;
}

/** As good as still. (Who is tall and stands on his head is only about to fall over.) */
export const calm = (b: Body): boolean =>
  Math.abs(b.vx) < 0.3 &&
  Math.abs(b.vy) < 0.4 &&
  Math.abs(b.spin) < 0.9 &&
  (b.ry < 1.2 * b.rx || Math.cos(b.angle) > -0.75);
