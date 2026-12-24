/** What goes wrong, and how evenly the game runs, is written down on this phone and nowhere else. The settings show it, and
 *  whoever wants to can copy it and give it to somebody who can do something about it. Nothing is ever sent. */

/** Set by tools/build.mjs. */
declare const VERSION: string | undefined;
export const version = typeof VERSION === 'undefined' ? 'dev' : VERSION;

export interface Fault {
  /** By the phone's own clock. */ at: string;
  /** The version of the game. */ v: string;
  /** What was being played. */ on: string;
  what: string;
  /** So many times in a row. */ n: number;
}
/** The pictures drawn while acts were played, with this version. */
export interface Flow {
  v: string;
  n: number;
  /** All of them together. */ ms: number;
  /** One or more left out. */ slow: number;
  worst: number;
}
type Box = Pick<Storage, 'getItem' | 'setItem'>;

const KEY = 'spenn.teater.faults',
  /** Kept: the last ones. */ MOST = 12,
  LONG = 420,
  /** Longer than this is no slow picture: the app was away. */ GONE = 1000,
  SLOW = 25,
  /** So many pictures (about ten minutes), and the oldest half of what is known is forgotten. */ FULL = 36000;

const none = (): Flow => ({ v: version, n: 0, ms: 0, slow: 0, worst: 0 }),
  two = (n: number): string => String(n).padStart(2, '0');
export const clock = (d: Date): string =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;

/** An error in a few lines. (Where the page lies says nothing, and is long.) */
export function brief(e: unknown): string {
  let s = String(e);
  if (e instanceof Error) {
    const head = `${e.name}: ${e.message}`,
      stack = e.stack ?? '';
    s = stack.includes(e.message) ? stack : `${head}\n${stack}`;
  }
  return s
    .replace(/\b(?:https?|file|blob):\/*[^\s)]*\//g, '')
    .replace(/\s*\n\s*(?:at )?/g, '\n  ')
    .trim()
    .slice(0, LONG);
}

export class Faults {
  list: Fault[] = [];
  flow = none();
  /** What is being played right now. */ on = (): string => '';
  constructor(
    private box: Box | null,
    private now: () => Date = () => new Date(),
  ) {
    let o: unknown = null;
    try {
      o = JSON.parse(box?.getItem(KEY) ?? 'null');
    } catch {
      /* begin again */
    }
    const x = (o && typeof o === 'object' ? o : {}) as { list?: unknown; flow?: unknown },
      text = (v: unknown, most: number): string => (typeof v === 'string' ? v.slice(0, most) : ''),
      count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    if (Array.isArray(x.list))
      this.list = x.list
        .filter((f): f is Record<string, unknown> => !!f && typeof f === 'object')
        .map((f) => ({
          at: text(f.at, 20),
          v: text(f.v, 20),
          on: text(f.on, 40),
          what: text(f.what, LONG),
          n: Math.max(1, Math.floor(count(f.n))),
        }))
        .filter((f) => f.what)
        .slice(-MOST);
    const f = (x.flow && typeof x.flow === 'object' ? x.flow : {}) as Record<string, unknown>;
    if (f.v === version)
      this.flow = { v: version, n: count(f.n), ms: count(f.ms), slow: count(f.slow), worst: count(f.worst) };
  }
  /** Something went wrong. The same thing again and again is one line, and is not saved every time. */
  note(e: unknown): void {
    const what = brief(e);
    if (!what) return;
    const last = this.list[this.list.length - 1];
    if (last && last.what === what && last.v === version) {
      last.n++;
      last.at = clock(this.now());
      if (last.n & (last.n - 1)) return;
    } else {
      this.list.push({ at: clock(this.now()), v: version, on: this.on(), what, n: 1 });
      this.list = this.list.slice(-MOST);
    }
    this.save();
  }
  /** A picture was drawn in an act, so long after the one before. */
  picture(ms: number): void {
    if (!(ms > 0) || ms > GONE) return;
    const f = this.flow;
    if (f.n >= FULL) for (const k of ['n', 'ms', 'slow'] as const) f[k] = Math.round(f[k] / 2);
    f.n++;
    f.ms += ms;
    if (ms > SLOW) f.slow++;
    if (ms > f.worst) f.worst = ms;
  }
  save(): void {
    try {
      this.box?.setItem(KEY, JSON.stringify({ list: this.list, flow: this.flow }));
    } catch {
      /* no room, or a private window */
    }
  }
  /** Everything, to be read by whoever makes the game. `about`: the phone, and what has been played on it. */
  report(about: readonly string[]): string {
    const f = this.flow,
      l = this.list.map((q) => `${q.at} · ${q.v} · ${q.on}${q.n > 1 ? ` · ×${q.n}` : ''}\n  ${q.what}`).reverse();
    return [
      `Spenn Teater ${version} · ${clock(this.now())}`,
      ...about.filter(Boolean),
      f.n
        ? `${((1000 * f.n) / f.ms).toFixed(1)} fps · ${((100 * f.slow) / f.n).toFixed(1)} % > ${SLOW} ms · max ${Math.round(f.worst)} ms · ${Math.round(f.ms / 1000)} s`
        : '– fps',
      `— ${this.list.length}`,
      ...l,
    ].join('\n');
  }
}
/** Which phone and which browser, out of the long line a browser says about itself. */
export function phoneOf(ua: string): string {
  const m = /\(([^)]*)\)/.exec(ua)?.[1] ?? '',
    b = (/(?:Chrome|Firefox|CriOS|FxiOS)\/[\d.]+/.exec(ua) ?? /Version\/[\d.]+/.exec(ua))?.[0] ?? '';
  return [m.replace(/^Linux; /, '').replace(/ Build\/[^;)]*/, ''), b].filter(Boolean).join(' · ') || ua.slice(0, 120);
}
