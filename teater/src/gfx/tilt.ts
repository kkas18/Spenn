import { clamp, damp } from '../core/math';

/** How the phone is turned in the hand: a little to the sides, and up or down, from how it is mostly held (-1..1). The
 *  glass is then a window one looks in through, and from the side one sees in between the sheets. Whichever way it is
 *  held for some seconds counts as straight on, so one can sit, stand or lie down. */
export class Tilt {
  x = 0;
  y = 0;
  /** Which way is up, seen from the screen (to the right, and up). */ private up: [number, number] | null = null;
  private rest: [number, number] = [0, 0];
  constructor() {
    // (Where one would have to be asked first, nothing is ever heard: it is not worth a question.)
    addEventListener('deviceorientation', (e) => this.held(e.beta, e.gamma));
  }
  /** Leaned back so much, and to the side so much (degrees). */
  private held(beta: number | null, gamma: number | null): void {
    if (beta === null || gamma === null) return;
    const b = (beta * Math.PI) / 180,
      g = (gamma * Math.PI) / 180,
      q = (((globalThis.screen?.orientation?.angle ?? 0) as number) * Math.PI) / 180,
      ux = -Math.cos(b) * Math.sin(g),
      uy = Math.sin(b),
      first = !this.up;
    this.up = [ux * Math.cos(q) - uy * Math.sin(q), ux * Math.sin(q) + uy * Math.cos(q)];
    if (first) this.rest = [...this.up];
  }
  update(dt: number): void {
    if (!this.up) return;
    const to = this.up.map((v, i) => {
      const r = (this.rest[i] = damp(this.rest[i]!, v, 0.3, dt));
      return clamp((v - r) / 0.24, -1, 1);
    });
    this.x = damp(this.x, to[0]!, 9, dt);
    this.y = damp(this.y, to[1]!, 9, dt);
  }
}
