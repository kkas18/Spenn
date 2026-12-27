import { rng } from './rng';

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Moves toward a goal by the same share every second, whatever the frame rate. */
export const damp = (a: number, b: number, rate: number, dt: number): number => b + (a - b) * Math.exp(-rate * dt);
/** Up and back down over 0..1. */
export const hump = (k: number): number => Math.sin(clamp(k) * Math.PI);

export const ease = {
  out: (t: number) => 1 - (1 - clamp(t)) ** 3,
  in: (t: number) => clamp(t) ** 3,
  io: (t: number) => smooth(0, 1, t),
  back: (t: number) => {
    const x = clamp(t) - 1;
    return 1 + 2.7 * x * x * x + 1.7 * x * x;
  },
  bounce: (t: number) => {
    const x = clamp(t);
    const n = 7.5625,
      d = 2.75;
    if (x < 1 / d) return n * x * x;
    if (x < 2 / d) {
      const y = x - 1.5 / d;
      return n * y * y + 0.75;
    }
    if (x < 2.5 / d) {
      const y = x - 2.25 / d;
      return n * y * y + 0.9375;
    }
    const y = x - 2.625 / d;
    return n * y * y + 0.984375;
  },
};

/** A damped spring: what gives everything on stage its weight. */
export class Spring {
  v = 0;
  constructor(
    public x = 0,
    public k = 120,
    public c = 12,
    public to = x,
  ) {}
  step(dt: number, to = this.to): number {
    this.to = to;
    // Small steps keep stiff springs steady on a slow frame.
    const n = Math.max(1, Math.ceil(dt / 0.008)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (this.k * (to - this.x) - this.c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  kick(v: number): void {
    this.v += v;
  }
  set(x: number): void {
    this.x = this.to = x;
    this.v = 0;
  }
}

/** The game's own dice (gameplay) and a second pair for looks only, so a
 *  run plays the same whatever the effects do. */
export class Dice {
  private r: () => number;
  constructor(seed: number) {
    this.r = rng(seed);
  }
  seed(s: number): void {
    this.r = rng(s);
  }
  f(a = 1, b?: number): number {
    return b === undefined ? this.r() * a : a + this.r() * (b - a);
  }
  i(n: number): number {
    return Math.floor(this.r() * n);
  }
  pick<T>(a: readonly T[]): T {
    return a[Math.floor(this.r() * a.length)]!;
  }
  chance(p: number): boolean {
    return this.r() < p;
  }
  sign(): 1 | -1 {
    return this.r() < 0.5 ? -1 : 1;
  }
}
export const dice = new Dice(1);
export const fx = new Dice(99);
