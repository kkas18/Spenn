/** Words in the air. Made of ordinary page elements, so they are sharp on any
 *  screen; each is thrown away when its animation ends. */
export class Popups {
  private n = 0; private near: { x: number; y: number; t: number; e: HTMLElement }[] = []; private run: { e: HTMLElement; sum: number; t: number } | null = null; private clock = 0;
  constructor(private root: HTMLElement) {}
  /** Time, so that words can keep out of each other's way. */
  tick(dt: number): void { this.clock += dt; if (this.near.length) this.near = this.near.filter((q) => this.clock - q.t < 0.5); }
  private put(cls: string, x: number, y: number, html: string, ms: number, style: Partial<Record<string, string>> = {}): HTMLElement {
    const e = document.createElement('div'); e.className = `pop ${cls}`; e.innerHTML = html; const w = this.root.clientWidth, m = 14; const H = this.root.clientHeight; y = Math.max(y, H * 0.16);
    e.style.left = `${Math.max(m, Math.min(w - m, x)).toFixed(0)}px`; e.style.top = `${y.toFixed(0)}px`; for (const [k, v] of Object.entries(style)) e.style.setProperty(k, v!);
    this.root.appendChild(e); this.n++; const b = e.offsetWidth * 0.61 + 6, cx = Math.max(b, Math.min(w - b, x)); e.style.left = `${cx.toFixed(0)}px`;
    for (let k = 0; k < 5 && this.near.some((q) => Math.abs(q.x - cx) < b + 40 && Math.abs(q.y - y) < 40); k++) y += 40; e.style.top = `${y.toFixed(0)}px`; this.near.push({ x: cx, y, t: this.clock, e }); setTimeout(() => { e.remove(); this.n--; }, ms); return e;
  }
  /** Points, with a word above them if there is one. */
  score(x: number, y: number, n: number, word?: string, hot = 0, series = false): void {
    if (this.n > 16 && !word) return; if (series) { if (this.run && this.clock - this.run.t < 1.1) { n += this.run.sum; this.run.e.remove(); this.near = this.near.filter((q) => q.e !== this.run!.e); } }  // one growing word, not a heap of them
    const s = 1 + Math.min(0.7, n / 240), e = this.put(`score${word ? ' word' : ''}`, x, y, `${word ? `<b>${word}</b>` : ''}${n ? `<i>+${n}</i>` : ''}`, 1150, { '--s': s.toFixed(2), '--h': `${46 - Math.min(40, hot * 9)}`, '--r': `${(Math.random() * 10 - 5).toFixed(1)}deg` }); if (series) this.run = { e, sum: n, t: this.clock };
  }
  /** A bubble from somebody's mouth. */
  bubble(x: number, y: number, text: string, side: number): void { if (this.n > 12) return; this.put(`bubble ${side > 0 ? 'l' : 'r'}`, x, y, `<span>${text}</span>`, 1000, { '--r': `${(Math.random() * 8 - 4).toFixed(1)}deg` }); }
  /** A word drawn like in a comic. */
  bam(x: number, y: number, text: string, hue = 8): void { if (this.n > 12) return; this.put('bam', x, y, `<span>${text}</span>`, 700, { '--h': `${hue}`, '--r': `${(Math.random() * 24 - 12).toFixed(1)}deg` }); }
  clear(): void { this.root.replaceChildren(); this.n = 0; this.near = []; this.run = null; }
}
