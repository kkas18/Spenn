/** How much the phone is asked to draw. Starts from a guess and is adjusted
 *  while playing, so an old phone gets a calm picture and a new one all of
 *  it. The player can pin a step in the settings. */
export interface Quality { name: 'low' | 'mid' | 'high'; shells: number; bloom: boolean; msaa: number; shadow: number; maxDpr: number; beams: boolean; bits: number; /** Fewer triangles, and shadows drawn every other picture. */ light: boolean }

export const TIERS: Record<Quality['name'], Quality> = {
  low: { name: 'low', shells: 6, bloom: false, msaa: 0, shadow: 512, maxDpr: 1.0, beams: false, bits: 0.4, light: true },
  mid: { name: 'mid', shells: 9, bloom: true, msaa: 2, shadow: 1024, maxDpr: 1.5, beams: true, bits: 0.75, light: false },
  high: { name: 'high', shells: 14, bloom: true, msaa: 4, shadow: 2048, maxDpr: 2, beams: true, bits: 1, light: false },
};
export const MAX_SHELLS = 14;

export function guess(gpu: string, cores: number, mem: number): Quality['name'] {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(g)) return 'low';
  const adreno = /adreno[^0-9]*(\d{3})/.exec(g), mali = /mali-g(\d+)/.exec(g), apple = /apple/.test(g);
  if (adreno) { const n = Number(adreno[1]); return n >= 700 ? 'high' : n >= 610 ? 'mid' : 'low'; }
  if (mali) { const n = Number(mali[1]); return n >= 600 || n === 78 || n === 77 ? 'high' : n >= 57 && n !== 72 ? 'mid' : n >= 71 ? 'mid' : 'low'; }
  if (apple || /nvidia|radeon|geforce|iris|xclipse/.test(g)) return 'high';
  return cores >= 8 && mem >= 6 ? 'mid' : cores >= 6 ? 'mid' : 'low';
}

/** Watches the frame time and turns the picture's sharpness (and, if that is
 *  not enough, the whole step) down or up. Slow to raise, so it never saws. */
export class Governor {
  scale = 1;
  private sum = 0; private n = 0; private good = 0;
  constructor(public tier: Quality['name'], public pinned = false) {}
  /** Returns true when the renderer should be set up again. */
  frame(ms: number): boolean {
    if (ms > 250) return false;                    // the app was away
    this.sum += ms; this.n++;
    if (this.n < 60) return false;
    const avg = this.sum / this.n; this.sum = this.n = 0;
    const order: Quality['name'][] = ['low', 'mid', 'high'], at = order.indexOf(this.tier);
    if (avg > 21) {
      this.good = 0;
      if (this.scale > 0.72) { this.scale = Math.max(0.7, this.scale - (avg > 30 ? 0.2 : 0.1)); return true; }
      if (at > 0 && !this.pinned) { this.tier = order[at - 1]!; this.scale = 0.9; return true; }
      if (this.scale > 0.5) { this.scale = 0.5; return true; }
      return false;
    }
    if (avg < 17.4) { if (++this.good >= 8 && this.scale < 1) { this.good = 0; this.scale = Math.min(1, this.scale + 0.1); return true; } } else this.good = 0;
    return false;
  }
}
