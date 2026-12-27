/** How much the phone is asked to draw. Starts from a guess and is adjusted
 *  while playing, so an old phone gets a calm picture and a new one all of
 *  it. The player can pin a step in the settings. */
export interface Quality {
  name: 'low' | 'mid' | 'high';
  shadow: number;
  /** How sharp it is drawn: so many dots for each of the page's, and never more than this in all. */ maxDpr: number;
  most: number;
  /** How much of that one begins with. */ from: number;
  beams: boolean;
  bits: number;
  /** The figures with fewer triangles (no difference to be seen on a phone). */ light: boolean;
  /** Shadows drawn every other picture. */ half: boolean;
}

export const TIERS: Record<Quality['name'], Quality> = {
  low: {
    name: 'low',
    shadow: 1024,
    maxDpr: 1.5,
    most: 1.2e6,
    from: 1,
    beams: false,
    bits: 0.4,
    light: true,
    half: true,
  },
  // Every dot the screen has, from here on: this one works its way up to it. (The largest screens have more of them
  // than anybody can see.)
  mid: {
    name: 'mid',
    shadow: 1536,
    maxDpr: 9,
    most: 2.7e6,
    from: 0.7,
    beams: true,
    bits: 0.75,
    light: true,
    half: true,
  },
  high: {
    name: 'high',
    shadow: 2048,
    maxDpr: 9,
    most: 3.8e6,
    from: 1,
    beams: true,
    bits: 1,
    light: false,
    half: false,
  },
};

/** With how many dots the picture is drawn on a screen that has w × h of its own, `dpr` of them for each of the page's.
 *  Exactly as many as there are, if it can be: then nothing is smeared out over its neighbours. */
export function dots(w: number, h: number, dpr: number, q: Quality, scale = 1): [number, number] {
  const k = Math.min(1, q.maxDpr / dpr, Math.sqrt(q.most / Math.max(1, w * h))) * scale;
  return k > 0.97 ? [w, h] : [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

export function guess(gpu: string, cores: number, mem: number): Quality['name'] {
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(g)) return 'low';
  const adreno = /adreno[^0-9]*(\d{3})/.exec(g),
    mali = /mali-g(\d+)/.exec(g),
    apple = /apple/.test(g);
  if (adreno) {
    const n = Number(adreno[1]);
    return n >= 700 ? 'high' : n >= 610 ? 'mid' : 'low';
  }
  if (mali) {
    const n = Number(mali[1]);
    return n >= 600 || n === 78 || n === 77 ? 'high' : n >= 57 && n !== 72 ? 'mid' : n >= 71 ? 'mid' : 'low';
  }
  if (apple || /nvidia|radeon|geforce|iris|xclipse/.test(g)) return 'high';
  return cores >= 8 && mem >= 6 ? 'mid' : cores >= 6 ? 'mid' : 'low';
}

const ORDER: Quality['name'][] = ['low', 'mid', 'high'],
  /** Pictures between each time it makes up its mind. */ WINDOW = 60,
  /** Milliseconds for a picture, on a phone that cannot keep up at all. */ FAR = 120;
/** What was found out about this phone, for the next visit. */
export interface Look {
  /** Which steps it is about (STEPS). */ v: number;
  gpu: string;
  tier: Quality['name'];
  scale: number;
  /** How many good spells it wants to see before it tries more. */ wait: number;
}
/** What the steps are is changed now and then, and what was found out about the old ones is then worth nothing. */
export const STEPS = 2;

/** Watches how long the pictures take, and turns the sharpness (and if that is not enough, the whole step) down or up.
 *  One stumble means nothing; it is slow to raise, and slower still where it has already failed, so it never saws. */
export class Governor {
  scale: number;
  wait = 20;
  private l: number[] = [];
  private work = 0;
  private good = 0;
  private bad = 0;
  private pause = 90;
  /** Raised from here, and not yet proven. */ private tried: { tier: Quality['name']; scale: number } | null = null;
  /** Where it stood when it began to go slowly. */ private was: {
    tier: Quality['name'];
    scale: number;
    ms: number;
  } | null = null;
  /** Something else sets the pace, such as a phone saving its battery: it is not for us to draw less. */ held = false;
  /** So many in a row that took far too long, and how long in all. */ private far = 0;
  private lost = 0;
  /** From here it was taken all the way down at once. Something else may have kept the phone busy for a moment. */ private fell: {
    tier: Quality['name'];
    scale: number;
  } | null = null;
  /** So many good spells in a row, and so many before it is taken for well again: more each time, if it soon happens again. */ private fine = 0;
  private calm = 3;
  constructor(
    public tier: Quality['name'],
    public pinned = false,
    known: Look | null = null,
  ) {
    this.scale = known?.scale ?? TIERS[tier].from;
    this.wait = known?.wait ?? this.wait;
  }
  /** What to remember about this phone. Not one bad moment. */
  get found(): Pick<Look, 'tier' | 'scale' | 'wait'> {
    const { tier, scale } = this.fell ?? this;
    return { tier, scale, wait: this.wait };
  }
  /** What a picture was found to cost before the doors opened. True as below. */
  begin(ms: number): boolean {
    return ms > FAR && Number.isFinite(ms) && this.lower(ms, 0);
  }
  /** A picture took so long, `work` of it ours. Good times count in an act only, for that is where it matters; and the
   *  picture is made better only when it is `still` enough for nobody to notice. True when the renderer should be set
   *  up again. */
  frame(ms: number, work = 0, act = true, still = true): boolean {
    // One that took very long: the app was away. One after the other: a phone that cannot keep up at all, and then there is
    // nothing to wait for. (It would take that one minutes to come to the end of a WINDOW.)
    this.far = ms > FAR ? this.far + 1 : 0;
    this.lost = this.far ? this.lost + ms : 0;
    if (this.far >= 5 && this.lost > 1000) {
      const avg = this.lost / this.far;
      this.far = this.lost = 0;
      return this.lower(avg, work);
    }
    if (ms > 250) this.pause = Math.max(this.pause, 20);
    if (this.pause > 0) {
      this.pause--;
      return false;
    }
    this.l.push(ms);
    this.work += work;
    if (this.l.length < WINDOW) return false;
    // The four slowest are left out: somebody walking on, a call coming in.
    const l = this.l.sort((a, b) => a - b).slice(0, WINDOW - 4),
      avg = l.reduce((s, x) => s + x, 0) / l.length,
      ours = this.work / WINDOW;
    this.l = [];
    this.work = 0;
    if (avg > 21) return this.lower(avg, ours);
    this.bad = 0;
    this.was = null;
    if (avg > 17.4) {
      this.good = this.fine = 0;
      return false;
    }
    this.fine++;
    if (act && ++this.good >= 30) {
      this.tried = null;
      if (!this.fell) this.calm = 3;
    }
    if (!still || this.held) return false;
    if (this.fell && this.fine >= this.calm) {
      const { tier, scale } = this.fell;
      this.fell = null;
      this.calm *= 3;
      return this.set(tier, scale);
    }
    // A sharper picture first, then the step above.
    const { tier, scale } = this;
    if (scale < 1) {
      const steps = Math.floor(this.good / (this.wait * 0.4));
      if (steps < 1) return false;
      this.tried = { tier, scale };
      return this.set(tier, Math.min(1, scale + 0.1 * Math.min(3, steps)));
    }
    const up = ORDER[ORDER.indexOf(tier) + 1];
    if (!up || this.pinned || ours > 9 || this.good < this.wait) return false;
    this.tried = { tier, scale };
    return this.set(up, TIERS[up].from);
  }
  private lower(avg: number, ours: number): boolean {
    this.good = this.fine = 0;
    if (this.held || (++this.bad < 2 && avg < 30)) return false;
    if (this.tried) {
      // It was too much after all: back, and a long time until the next attempt.
      const { tier, scale } = this.tried;
      this.tried = null;
      this.wait = Math.min(6000, this.wait * 3);
      return this.set(tier, scale);
    }
    this.was ??= { tier: this.tier, scale: this.scale, ms: avg };
    const at = ORDER.indexOf(this.tier),
      least = this.pinned ? this.tier : ORDER[0]!;
    // Far too much: not one step after the other, but as little as there is.
    if (avg > FAR && (this.tier !== least || this.scale > 0.5)) {
      this.fell = { tier: this.tier, scale: this.scale };
      return this.set(least, 0.5);
    }
    if (this.scale > 0.72) return this.set(this.tier, Math.max(0.7, this.scale - (avg > 30 ? 0.2 : 0.1)));
    if (at > 0 && !this.pinned) return this.set(ORDER[at - 1]!, Math.min(0.9, TIERS[ORDER[at - 1]!].from));
    if (this.scale > 0.5) return this.set(this.tier, 0.5);
    // As low as it goes. If that has not helped at all, it was never the picture's fault.
    if (ours < 10 && avg > this.was.ms * 0.96 && this.was.scale > 0.5) {
      this.held = true;
      return this.set(this.was.tier, this.was.scale);
    }
    return false;
  }
  private set(tier: Quality['name'], scale: number): boolean {
    this.tier = tier;
    this.scale = scale;
    this.good = this.bad = 0;
    this.pause = 12;
    return true;
  }
}

/** Sixty pictures a second is what the game draws. A screen that asks for twice as many gets every other one: the rest
 *  would only make the phone hot. (Ninety is left alone; half of it would be seen.) */
export class Beat {
  private l: number[] = [];
  private every = 1;
  private i = 0;
  /** The screen asks, so long after the last time. Is it a picture it is to have? */
  ask(ms: number): boolean {
    this.l.push(ms);
    if (this.l.length >= 48) {
      const typical = this.l.sort((a, b) => a - b)[16]!;
      this.every = Math.max(1, Math.floor(1000 / 60 / Math.max(1, typical) + 0.2));
      this.l = [];
    }
    if (++this.i < this.every) return false;
    this.i = 0;
    return true;
  }
}
