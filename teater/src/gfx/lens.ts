import * as THREE from 'three';
import { Dice, fx, TAU } from '../core/math';

/** Ink and food on the glass between the stage and the player. It runs down
 *  by itself and can be wiped off with a finger. The picture's red, green and
 *  blue are the paint, alpha how thick it lies; post.ts draws edge and light. */
const W = 256,
  H = 560,
  /** What lands is not made larger than on a picture as wide as this (of its height): on a tablet there is room beside it. */
  WIDEST = 0.56,
  /** So many splats there are. They can be turned any way, and lie on either side. */
  SHAPES = 3,
  /** The sheet each is drawn on, and how long an ordinary arm is there (the longest reach out to its edge). */
  SIDE = 320,
  ARM = 64;
type G = CanvasRenderingContext2D;
function sheet(w: number, h: number): G {
  return Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d')!;
}
/** Paint lies thickest in the middle and runs out to nothing: post.ts draws the line round it where it is a quarter as thick. */
function blob(g: G, x: number, y: number, r: number, col: string, k = 1): void {
  const s = g.createRadialGradient(x, y, 0, x, y, r),
    c = new THREE.Color(col).getStyle().replace('rgb(', 'rgba(').replace(')', ',');
  s.addColorStop(0, `${c}${k})`);
  s.addColorStop(0.55, `${c}${0.72 * k})`);
  s.addColorStop(1, `${c}0)`);
  g.fillStyle = s;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}
/** Something soft that has hit a pane of glass. */
function shape(q: Dice): HTMLCanvasElement {
  const g = sheet(SIDE, SIDE),
    put = (a: number, d: number, r: number): void =>
      blob(g, SIDE / 2 + Math.cos(a) * d, SIDE / 2 + Math.sin(a) * d, r, '#ffffff');
  // The middle of it.
  put(0, 0, ARM * 0.62);
  for (let i = 0; i < 7; i++) put((i / 7) * TAU + q.f(0.6), ARM * q.f(0.18, 0.34), ARM * q.f(0.34, 0.5));
  // Arms: thick where they come from and thin at the end, where a drop has got away. Every other one is short.
  const n = 13;
  for (let i = 0; i < n; i++) {
    const a = ((i + q.f(-0.32, 0.32)) / n) * TAU,
      far = ARM * (i % 2 ? q.f(0.72, 0.95) : q.f(1.1, 1.7)),
      root = ARM * q.f(0.17, 0.25);
    for (let d = ARM * 0.35; d < far;) {
      const s = root * (1 - (0.72 * d) / far);
      put(a, d, s);
      d += s * 0.28;
    }
    const tip = ARM * q.f(0.09, 0.17);
    put(a, far, tip * 1.25);
    if (i % 2) continue;
    for (let k = 0, d = far + tip * 2; k < 2; k++, d += ARM * q.f(0.16, 0.3)) put(a, d, ARM * q.f(0.05, 0.11) * 1.4);
  }
  return g.canvas;
}
/** A drop on its way down: where, how wide, how fast, how far yet, and how long it waits. */
interface Run {
  x: number;
  y: number;
  r: number;
  v: number;
  far: number;
  wait: number;
  col: string;
}
export class Lens {
  readonly tex: THREE.CanvasTexture;
  static readonly px = new THREE.Vector2(1.5 / W, 1.5 / H);
  private g: G;
  private shapes: HTMLCanvasElement[];
  /** Here a splat is given its colour. */ private pan = sheet(SIDE, SIDE);
  private left = 0;
  private tick = 0;
  private runs: Run[] = [];
  private last: [number, number] | null = null;
  /** How wide the canvas is when a pixel is as wide as it is high in the picture it is laid over. */
  private w = W;
  constructor() {
    const q = new Dice(5);
    this.shapes = Array.from({ length: SHAPES }, () => shape(q));
    this.g = sheet(W, H);
    this.tex = new THREE.CanvasTexture(this.g.canvas);
    this.tex.premultiplyAlpha = true;
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
  }
  get on(): number {
    return this.left > 0 ? 1 : 0;
  }
  /** The picture is so wide against its height. What lands on it is to be round on every screen. */
  fit(wide: number): void {
    this.w = H * wide;
    this.g.setTransform(W / this.w, 0, 0, 1, 0, 0);
  }
  private get unit(): number {
    return Math.min(this.w, H * WIDEST);
  }
  /** Something arrives at x, y (0..1 from the top left), with arms about r of the width long, and stays for `life`
   *  seconds before it has run off. `pips`: what lies in it, seeds or crumbs. */
  throwAt(x: number, y: number, r: number, col: string, life = 4.2, pips?: string): void {
    const { g, pan } = this,
      cx = x * this.w,
      cy = y * H,
      R = r * this.unit,
      k = R / ARM;
    this.left = Math.max(this.left, life);
    pan.setTransform(1, 0, 0, 1, 0, 0);
    pan.globalCompositeOperation = 'copy';
    pan.drawImage(fx.pick(this.shapes), 0, 0);
    // Only where there is paint already.
    pan.globalCompositeOperation = 'source-atop';
    pan.fillStyle = col;
    pan.fillRect(0, 0, SIDE, SIDE);
    if (pips) {
      pan.fillStyle = pips;
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + fx.f(0.5),
          d = ARM * (i % 3 ? fx.f(0.32, 0.58) : fx.f(0.08, 0.24));
        pan.beginPath();
        pan.ellipse(SIDE / 2 + Math.cos(a) * d, SIDE / 2 + Math.sin(a) * d, ARM * 0.058, ARM * 0.03, a, 0, TAU);
        pan.fill();
      }
    }
    g.save();
    g.translate(cx, cy);
    g.rotate(fx.f(TAU));
    g.scale(k * fx.sign(), k);
    g.drawImage(pan.canvas, -SIDE / 2, -SIDE / 2);
    g.restore();
    for (let i = 0; i < 6; i++) {
      const u = fx.f(-0.85, 0.85);
      this.runs.push({
        x: cx + u * R * 0.62,
        y: cy + Math.sqrt(1 - u * u) * R * 0.5,
        r: R * fx.f(0.08, 0.15),
        v: fx.f(28, 120),
        far: H * fx.f(0.08, 0.34),
        wait: fx.f(0.1, 1.3),
        col,
      });
    }
    this.tex.needsUpdate = true;
  }
  /** A finger over the glass. Returns whether there was anything to wipe. */
  wipe(x: number, y: number, first: boolean): boolean {
    if (this.left <= 0) return false;
    const px = x * this.w,
      py = y * H,
      u = this.unit,
      g = this.g;
    if (first || !this.last) {
      this.last = [px, py];
    }
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.9)';
    for (const w of [0.2, 0.16, 0.12]) {
      g.lineWidth = w * u;
      g.globalAlpha = w > 0.13 ? 0.35 : 1;
      g.beginPath();
      g.moveTo(this.last[0], this.last[1]);
      g.lineTo(px + 0.01, py);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    this.last = [px, py];
    this.runs = this.runs.filter((q) => Math.hypot(q.x - px, q.y - py) > 0.08 * u);
    this.tex.needsUpdate = true;
    return true;
  }
  lift(): void {
    this.last = null;
  }
  clear(): void {
    this.left = 0;
    this.runs = [];
    this.g.clearRect(0, 0, this.w, H);
    this.tex.needsUpdate = true;
  }
  update(dt: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) {
      this.clear();
      return;
    }
    this.tick += dt;
    if (this.tick < 1 / 32) return;
    const h = this.tick;
    this.tick = 0;
    const g = this.g,
      end = Math.max(0, 1 - this.left / 1.4);
    // Thinner and thinner, from the edges inwards; the drops run on.
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = `rgba(0,0,0,${0.008 + 0.13 * end})`;
    g.fillRect(0, 0, this.w, H);
    g.globalCompositeOperation = 'source-over';
    for (const q of this.runs) {
      if ((q.wait -= h) > 0) continue;
      const d = q.v * h * (0.35 + 0.65 * Math.abs(Math.sin(q.far * 0.07))),
        n = Math.ceil(d / (q.r * 0.5));
      for (let i = 1; i <= n; i++)
        blob(g, q.x + Math.sin((q.y + (d * i) / n) * 0.045) * 1.6, q.y + (d * i) / n, q.r * 1.25, q.col, 1 - end);
      q.y += d;
      q.far -= d;
      q.r *= 0.997;
    }
    this.runs = this.runs.filter((q) => q.far > 0);
    this.tex.needsUpdate = true;
  }
}
