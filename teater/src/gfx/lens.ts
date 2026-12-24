import * as THREE from 'three';
import { fx, TAU } from '../core/math';

/** Ink and food on the glass between the stage and the player. It runs down
 *  by itself and can be wiped off with a finger. The picture's red, green and
 *  blue are the paint, alpha how thick it lies; post.ts draws edge and light. */
const W = 256,
  H = 560;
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
  private g: CanvasRenderingContext2D;
  private left = 0;
  private tick = 0;
  private runs: Run[] = [];
  private last: [number, number] | null = null;
  constructor() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    this.g = c.getContext('2d', { willReadFrequently: false })!;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.premultiplyAlpha = true;
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
  }
  get on(): number {
    return this.left > 0 ? 1 : 0;
  }
  private blob(x: number, y: number, r: number, col: string, k = 1): void {
    const g = this.g,
      s = g.createRadialGradient(x, y, 0, x, y, r);
    const c = new THREE.Color(col).getStyle().replace('rgb(', 'rgba(').replace(')', ',');
    s.addColorStop(0, `${c}${k})`);
    s.addColorStop(0.55, `${c}${0.72 * k})`);
    s.addColorStop(1, `${c}0)`);
    g.fillStyle = s;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  /** Something arrives at x, y (0..1 from the top left), about r of the width
   *  wide, and stays for `life` seconds before it has run off. */
  throwAt(x: number, y: number, r: number, col: string, life = 4.2): void {
    const cx = x * W,
      cy = y * H,
      R = r * W;
    this.left = Math.max(this.left, life);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + fx.f(0.5),
        d = R * fx.f(0.25, 0.62);
      this.blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * fx.f(0.42, 0.72), col);
    }
    this.blob(cx, cy, R * 0.9, col);
    for (let i = 0; i < 16; i++) {
      const a = fx.f(TAU),
        d = R * fx.f(0.9, 1.9),
        s = R * fx.f(0.07, 0.22);
      this.blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s * 1.6, col);
      if (i < 7)
        for (let k = 0; k < 4; k++)
          this.blob(
            cx + Math.cos(a) * d * (0.55 + k * 0.12),
            cy + Math.sin(a) * d * (0.55 + k * 0.12),
            s * (1.1 - k * 0.12),
            col,
            0.8,
          );
    }
    for (let i = 0; i < 6; i++) {
      const u = fx.f(-0.85, 0.85);
      this.runs.push({
        x: cx + u * R,
        y: cy + Math.sqrt(1 - u * u) * R * 0.75,
        r: R * fx.f(0.1, 0.19),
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
    const px = x * W,
      py = y * H,
      g = this.g;
    if (first || !this.last) {
      this.last = [px, py];
    }
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.9)';
    for (const w of [0.2, 0.16, 0.12]) {
      g.lineWidth = w * W;
      g.globalAlpha = w > 0.13 ? 0.35 : 1;
      g.beginPath();
      g.moveTo(this.last[0], this.last[1]);
      g.lineTo(px + 0.01, py);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    this.last = [px, py];
    this.runs = this.runs.filter((q) => Math.hypot(q.x - px, q.y - py) > 0.08 * W);
    this.tex.needsUpdate = true;
    return true;
  }
  lift(): void {
    this.last = null;
  }
  clear(): void {
    this.left = 0;
    this.runs = [];
    this.g.clearRect(0, 0, W, H);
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
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    for (const q of this.runs) {
      if ((q.wait -= h) > 0) continue;
      const d = q.v * h * (0.35 + 0.65 * Math.abs(Math.sin(q.far * 0.07))),
        n = Math.ceil(d / (q.r * 0.5));
      for (let i = 1; i <= n; i++)
        this.blob(q.x + Math.sin((q.y + (d * i) / n) * 0.045) * 1.6, q.y + (d * i) / n, q.r * 1.25, q.col, 1 - end);
      q.y += d;
      q.far -= d;
      q.r *= 0.997;
    }
    this.runs = this.runs.filter((q) => q.far > 0);
    this.tex.needsUpdate = true;
  }
}
