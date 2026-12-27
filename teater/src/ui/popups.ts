/** Words in the air. Made of ordinary page elements, so they are sharp on any
 *  screen; each is thrown away when its animation ends. */
type Kind = 'score' | 'bubble' | 'bam';
/** Half its width and height, when it came, and how long it stays (seconds). */
interface Word {
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  life: number;
  kind: Kind;
  e: HTMLElement;
  big: boolean;
  /** Who says it. */ who?: number;
}
/** Where the middle of a word is after some seconds (the same movement as in style.css: rise, speak, bam). */
const mid = (kind: Kind, y: number, h: number, age: number): number =>
  kind === 'score'
    ? y - h * (0.24 + 1.46 * (1 - (1 - Math.max(0, Math.min(1, (age / 1.15 - 0.3) / 0.7))) ** 3))
    : kind === 'bubble'
      ? y - h * 0.4
      : y;
/** How big a word gets at its fullest (style.css: rise, speak, bam). */
const PEAK: Record<Kind, number> = { score: 1.22, bubble: 1.12, bam: 1.28 };
export class Popups {
  private n = 0;
  private near: Word[] = [];
  private run: { e: HTMLElement; sum: number; t: number } | null = null;
  private clock = 0;
  /** Cries that wait a moment, to see whether something better is said about the same hit. */
  private cries: (() => void)[] = [];
  constructor(private root: HTMLElement) {}
  /** Time, so that words can keep out of each other's way. */
  tick(dt: number): void {
    this.clock += dt;
    if (this.near.length) this.near = this.near.filter((q) => this.clock - q.t < q.life);
    if (this.cries.length) {
      const l = this.cries;
      this.cries = [];
      for (const f of l) f();
    }
  }
  private put(
    kind: Kind,
    cls: string,
    x: number,
    y: number,
    html: string,
    ms: number,
    style: Partial<Record<string, string>> = {},
    big = false,
    grow = 1.1,
  ): HTMLElement {
    const e = document.createElement('div'),
      W = this.root.clientWidth,
      H = this.root.clientHeight;
    e.className = `pop ${kind} ${cls}`;
    e.innerHTML = html;
    e.style.left = `${Math.max(14, Math.min(W - 14, x)).toFixed(0)}px`;
    e.style.top = '0';
    for (const [k, v] of Object.entries(style)) e.style.setProperty(k, v!);
    this.root.appendChild(e);
    this.n++;
    // Half as wide as it ever gets: at its fullest, leaning, with the edge of the letters and a little air. Too wide for the screen: smaller letters.
    const lean = (Math.abs(parseFloat(style['--r'] ?? '0')) * Math.PI) / 180,
      wide = (): number => PEAK[kind] * 0.5 * (e.offsetWidth * Math.cos(lean) + e.offsetHeight * Math.sin(lean)) + 10;
    let half = wide();
    for (let k = 0; k < 3 && half > W / 2; k++) {
      e.style.fontSize = `${((parseFloat(getComputedStyle(e).fontSize) * W) / 2 / half - 0.05).toFixed(1)}px`;
      half = wide();
    }
    const w = Math.min(W / 2, e.offsetWidth * 0.5 * grow + 6),
      h = e.offsetHeight * 0.5 * grow,
      cx = half > W / 2 ? W / 2 : Math.max(half, Math.min(W - half, x)),
      top = H * 0.13 + h,
      low = H * 0.92;
    // The free place nearest to where it belongs, now and in a moment: all of them are on their way up.
    const meets = (q: Word, at: number): boolean =>
      Math.abs(q.x - cx) < q.w + w - 8 &&
      [0, 0.3, 0.6, 0.85].some((s) => {
        const age = this.clock - q.t + s;
        return age < q.life && Math.abs(mid(q.kind, q.y, q.h, age) - mid(kind, at, h, s)) < q.h + h - 4;
      });
    const place = (l: Word[], reach: number): number | null => {
      for (let k = 0; k < reach; k++) {
        const c = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 12;
        if (c >= top && c <= low && !l.some((q) => meets(q, c))) return c;
      }
      return null;
    };
    y = Math.max(top, Math.min(low, y));
    let at = place(this.near, big ? 24 : 14);
    if (at === null && !big) {
      e.remove();
      this.n--;
      return e;
    } // no room for a small one: leave it out
    if (at === null) {
      at = place(
        this.near.filter((q) => q.big),
        40,
      );
      if (at === null) {
        e.remove();
        this.n--;
        return e;
      }
      const go = this.near.filter((q) => !q.big && meets(q, at!));
      for (const q of go) q.e.remove();
      this.near = this.near.filter((q) => !go.includes(q));
    } // small ones make way for a big one
    e.style.left = `${cx.toFixed(0)}px`;
    e.style.top = `${at.toFixed(0)}px`;
    this.near.push({ x: cx, y: at, w, h, t: this.clock, life: (ms / 1000) * 0.92, kind, e, big });
    setTimeout(() => {
      e.remove();
      this.n--;
    }, ms);
    return e;
  }
  /** A title comes here for some seconds: what hangs in its place goes, and what comes keeps off it. */
  make(room: HTMLElement, s: number): void {
    const q: Word = {
      x: room.offsetLeft,
      y: room.offsetTop,
      // (It comes with a bounce, and is bigger than itself for a moment.)
      w: room.offsetWidth * 0.55,
      h: room.offsetHeight * 0.58,
      t: this.clock,
      life: s,
      kind: 'bam',
      e: room,
      big: true,
    };
    this.near = this.near.filter((o) => {
      const off =
        Math.abs(o.x - q.x) < o.w + q.w && Math.abs(mid(o.kind, o.y, o.h, this.clock - o.t) - q.y) < o.h * 2 + q.h;
      if (off) o.e.remove();
      return !off;
    });
    this.near.push(q);
  }
  /** Points, with a word above them if there is one. */
  score(x: number, y: number, n: number, word?: string, hot = 0, series = false): void {
    if (this.n > 16 && !word) return;
    if (series) {
      if (this.run && this.clock - this.run.t < 1.1) {
        n += this.run.sum;
        this.run.e.remove();
        this.near = this.near.filter((q) => q.e !== this.run!.e);
      }
    } // one growing word, not a heap of them
    const s = 1 + Math.min(0.7, n / 240),
      e = this.put(
        'score',
        word ? 'word' : '',
        x,
        y,
        `${word ? `<b>${word}</b>` : ''}${n ? `<i>+${n}</i>` : ''}`,
        1150,
        {
          '--s': s.toFixed(2),
          '--h': `${46 - Math.min(40, hot * 9)}`,
          '--r': `${(Math.random() * 10 - 5).toFixed(1)}deg`,
        },
        !!word,
        1.12,
      );
    if (series) this.run = { e, sum: n, t: this.clock };
  }
  /** A bubble from somebody's mouth. Nobody says two things at once, and no more than three speak at a time. */
  bubble(x: number, y: number, text: string, side: number, who = -1, more = 0): void {
    const said = this.near.filter((q) => q.kind === 'bubble'),
      mine = said.filter((q) => q.who === who);
    if (this.n > 12 || (!mine.length && said.length > 2)) return;
    for (const q of mine) q.e.remove();
    if (mine.length) this.near = this.near.filter((q) => !mine.includes(q));
    // (A whole sentence takes longer to read than a shout.)
    const ms = 1000 + more + 55 * Math.max(0, text.length - 6);
    const e = this.put('bubble', side > 0 ? 'l' : 'r', x, y, `<span>${text}</span>`, ms, {
        '--r': `${(Math.random() * 8 - 4).toFixed(1)}deg`,
        '--t': `${ms}ms`,
      }),
      w = this.near.find((q) => q.e === e);
    if (w) w.who = who;
  }
  /** Somebody is not where he was when he said it. */
  unsay(who: number): void {
    for (const q of this.near) if (q.kind === 'bubble' && q.who === who) q.e.remove();
    this.near = this.near.filter((q) => q.kind !== 'bubble' || q.who !== who);
  }
  /** A word drawn like in a comic; left out where a hit already has a word of its own. */
  bam(x: number, y: number, text: string, hue = 8): void {
    this.cries.push(() => {
      if (this.n > 12 || this.near.some((q) => q.big && this.clock - q.t < 0.3 && Math.hypot(q.x - x, q.y - y) < 190))
        return;
      this.put(
        'bam',
        '',
        x,
        y,
        `<span>${text}</span>`,
        700,
        { '--h': `${hue}`, '--r': `${(Math.random() * 24 - 12).toFixed(1)}deg` },
        true,
        1.2,
      );
    });
  }
  clear(): void {
    this.root.replaceChildren();
    this.n = 0;
    this.near = [];
    this.run = null;
    this.cries = [];
  }
}
