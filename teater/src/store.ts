import { Member, TROUPE } from './actors/cast';
import { STEPS, type Look } from './gfx/quality';
import { isDay } from './sim/day';
import {
  CLOTHS,
  cloths,
  FeatId,
  FEATS,
  fill,
  type Life,
  missions,
  newQuests,
  QUEST_IDS,
  Quests,
  Sent,
  SLOTS,
  type Wise,
} from './sim/goals';
import { DISH_IDS, RECIPES } from './sim/recipes';
import { STARTS } from './sim/start';
import { thieves } from './sim/thief';
import { bestOf, conquered, GIGS, placeOpen, PLACES, type Throws } from './sim/tour';
import { type DishId, Mode, MODES, RUSE_KINDS, type RuseKind } from './sim/types';
import { noTally, Snapshot, Tally } from './sim/world';
import type { Lang } from './ui/text';

/** What is remembered between visits. Kept on the device, nowhere else. */
export interface Settings {
  lang: Lang;
  volume: number;
  music: boolean;
  pull: 0 | 1 | 2;
  big: boolean;
  calm: boolean;
  buzz: boolean;
  gfx: 'auto' | 'low' | 'mid' | 'high';
}
export interface Best {
  score: number;
  act: number;
}
/** What has come of the twenty-one evenings on tour: the best throw of the papers there, and the most points. */
export interface Tour {
  dice: number[];
  top: number[];
}
/** An unfinished run for each way of playing. */
export type Runs = Record<Mode, Snapshot | null>;
/** The challenge of the day: which day the records and the unfinished runs belong to, on how many days it has been played, and the last of them. */
export interface Daily {
  on: number;
  best: Record<Mode, Best>;
  runs: Runs;
  days: number;
  last: number;
}
export interface Saved {
  v: 1;
  set: Settings;
  mode: Mode;
  best: Record<Mode, Best>;
  runs: Runs;
  seen: string[];
  plays: number;
  day: Daily;
  /** Three missions for each way of playing. */ quests: Record<Mode, Quests>;
  /** The medals, and the day each was won. */ won: Partial<Record<FeatId, number>>;
  /** How many of each have been sent off. */ off: Sent;
  /** How many times each trick has been seen through. */ wise: Wise;
  /** The cookbook: what has been stirred together, and how many times. */ dishes: Partial<Record<DishId, number>>;
  /** Which curtain hangs there. */ cloth: number;
  /** The evenings on tour, and which of them one was at last. */ tour: Record<Mode, Tour>;
  gig: number;
  /** Which sling is in use: 0 is the one everybody has, and then one from each place in turn. */ sling: number;
  /** What nobody has looked at yet: medals, curtains (c1, c2 ...), new faces (m:pysen ...) and new tricks (r:card ...). */ news: string[];
  /** How much this phone was found to manage. */ look: Look | null;
  /** So many ordinary runs one after the other have been over early. */ brief: number;
  /** What goes wrong before the lights go up: which one is next, and when there last was one. */ joke: {
    n: number;
    at: number;
  };
}
const KEY = 'spenn.teater.v1';
/** The phone's own app knows how large its owner likes the print. */
const phone = globalThis as { SpennHost?: { scale?(): number } };
/** One of something for each way of playing. */
const each = <T>(f: () => T): Record<Mode, T> => ({ vanlig: f(), lett: f(), vrien: f() }),
  none = (): Record<Mode, Best> => each(() => ({ score: 0, act: 0 })),
  noRuns = (): Runs => each(() => null),
  noTour = (): Tour => ({ dice: Array<number>(GIGS).fill(0), top: Array<number>(GIGS).fill(0) });
/** A run worth going on with: one that has come further than the first act. */
export const waits = (r: Snapshot | null): Snapshot | null => (r && r.act > 1 ? r : null);
export const fresh = (): Saved => ({
  v: 1,
  set: {
    lang: /^(no|nb|nn|da|sv)\b/i.test(navigator.language || 'no') ? 'no' : 'en',
    volume: 0.8,
    music: true,
    pull: 1,
    big: (phone.SpennHost?.scale?.() ?? 1) >= 1.15,
    calm: matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    buzz: true,
    gfx: 'auto',
  },
  mode: 'vanlig',
  best: none(),
  runs: noRuns(),
  seen: [],
  plays: 0,
  day: { on: 0, best: none(), runs: noRuns(), days: 0, last: 0 },
  quests: each(newQuests),
  won: {},
  off: {},
  wise: {},
  dishes: {},
  cloth: 0,
  tour: each(noTour),
  gig: 0,
  sling: 0,
  news: [],
  look: null,
  brief: 0,
  joke: { n: 0, at: 0 },
});
/** Is the hard way open? It is from the first time the King is beaten in the ordinary one. */
export const tough = (s: Saved): boolean => s.seen.includes('vrien');
/** Opens it. Says whether that is news. */
export function unlock(s: Saved): boolean {
  if (tough(s)) return false;
  s.seen.push('vrien');
  s.news.push('vrien');
  return true;
}
/** How somebody one has met is noted in `seen` and `news`. */
export const face = (m: Member): string => `m:${m}`;
/** … and one of their tricks that one has seen. */
export const ruse = (k: RuseKind): string => `r:${k}`;
export const knows = (s: Saved, k: RuseKind): boolean => s.seen.includes(ruse(k)) || !!s.wise[k];
/** … and a dish that is new in the cookbook. */
export const dish = (k: DishId): string => `d:${k}`;
export const tasted = (s: Saved, k: DishId): boolean => !!s.dishes[k];
/** What the medals that take time go by. */
export const life = (s: Saved): Life => ({
  off: s.off,
  wise: s.wise,
  days: s.day.days,
  dishes: DISH_IDS.filter((k) => tasted(s, k)).length,
  tour: MODES.map((m) => s.tour[m].dice),
});
/** What is open on tour goes by the best there is, whichever way it was played. */
export const throws = (s: Saved): Throws => bestOf(MODES.map((m) => s.tour[m].dice));
/** So many slings there are, and is this one of them ours? */
export const SLINGS = PLACES.length + 1;
export const slung = (s: Saved, i: number): boolean => i === 0 || (i < SLINGS && conquered(throws(s), PLACES[i - 1]!));
/** How a place that has opened, and a sling that has been won, are noted in `news`. */
export const opened = (i: number): string => `t${i}`,
  given = (i: number): string => `s${i}`;
export const met = (s: Saved, m: Member): boolean => s.seen.includes(face(m)) || !!s.off[m];
const n = (v: unknown, lo: number, hi: number, dd: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dd,
  int = (v: unknown, hi = 1e9): number => Math.floor(n(v, 0, hi, 0));
const one = <T>(v: unknown, l: readonly T[], dd: T): T => (l.includes(v as T) ? (v as T) : dd),
  bool = (v: unknown, dd: boolean): boolean => (typeof v === 'boolean' ? v : dd);
const obj = (v: unknown): Record<string, unknown> =>
    v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {},
  list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const best = (v: unknown): Record<Mode, Best> => {
  const d = none();
  for (const m of MODES) {
    const b = obj(obj(v)[m]);
    d[m] = { score: int(b.score), act: int(b.act, 999) };
  }
  return d;
};
/** An unfinished run, if it can be right. */
function run(x: unknown): Snapshot | null {
  const r = x as Snapshot | null | undefined;
  if (!(
    r &&
    typeof r === 'object' &&
    r.v === 1 &&
    MODES.includes(r.mode) &&
    Number.isInteger(r.act) &&
    r.act >= 1 &&
    r.act < 1000 &&
    Number.isFinite(r.score) &&
    Number.isInteger(r.plate) &&
    r.plate >= 1 &&
    r.plate <= 20 &&
    Number.isFinite(r.seed) &&
    r.perks &&
    typeof r.perks === 'object' &&
    Object.values(r.perks).every((q) => Number.isInteger(q) && q >= 0 && q <= 99)
  ))
    return null;
  const tally = noTally(),
    t = obj(r.tally);
  for (const k of Object.keys(tally) as (keyof Tally)[]) tally[k] = int(t[k]);
  const { from, rogue, dishes, hot, ...rest } = r,
    // Each kind of food is in one dish at most, and one has to have had it.
    cooked = list(dishes).filter(
      (k, i, all): k is DishId =>
        DISH_IDS.includes(k as DishId) &&
        RECIPES[k as DishId].every(
          (s) => r.perks[s] > 0 && !all.slice(0, i).some((q) => RECIPES[q as DishId]?.includes(s)),
        ),
    ),
    w = obj(rogue),
    who = one(w.kind, thieves, null as never);
  return {
    ...rest,
    ...(STARTS.some((k) => k === from && k <= r.act) ? { from: from! } : {}),
    ...(cooked.length ? { dishes: cooked } : {}),
    ...(hot && cooked.includes(hot) ? { hot } : {}),
    // Whoever has got a bun of ours: if there is no telling who that was, it is gone for good.
    ...(who
      ? {
          rogue: {
            kind: who,
            suit: int(w.suit, 99),
            small: bool(w.small, false),
            side: w.side === -1 ? -1 : 1,
            act: int(w.act, r.act),
          },
        }
      : {}),
    hits: n(r.hits, 0, 1e9, 0),
    shots: n(r.shots, 0, 1e9, 0),
    kos: n(r.kos, 0, 1e9, 0),
    bestStreak: n(r.bestStreak, 0, 1e9, 0),
    time: n(r.time, 0, 1e9, 0),
    no: int(r.no),
    day: isDay(r.day) ? r.day : 0,
    tally,
  };
}
/** The unfinished runs that belong to `day` (0: the ordinary ones). There was room for one only (`old`) before version 10. */
function runs(x: unknown, old: unknown, day: number): Runs {
  const d = noRuns();
  for (const y of [...Object.values(obj(x)), old]) {
    const r = run(y);
    if (r && r.day === day) d[r.mode] ??= r;
  }
  return d;
}
/** The three missions; any that cannot be right is replaced by another. */
function quests(x: unknown, plays: number): Quests {
  const q: Quests = { slots: [], done: {}, far: 0, most: {} },
    o = obj(x),
    d = obj(o.done),
    most = obj(o.most);
  if (!Array.isArray(o.slots)) return newQuests();
  q.far = int(o.far, 999);
  for (const id of QUEST_IDS) {
    const k = int(d[id], 1e6);
    if (k) q.done[id] = k;
    if (id in most) q.most[id] = int(most[id], 1e7);
  }
  for (const y of o.slots.slice(0, SLOTS)) {
    const s = obj(y),
      id = one(s.id, QUEST_IDS, null as never);
    if (
      !id ||
      q.slots.some((p) => p.id === id) ||
      !Number.isInteger(s.goal) ||
      (s.goal as number) < 1 ||
      (s.goal as number) > 1e7
    )
      continue;
    q.slots.push({
      id,
      goal: s.goal as number,
      top: int(s.top, (s.goal as number) - 1),
      runs: int(s.runs, 999),
      from: int(s.from, plays + 1),
    });
  }
  fill(q, 0);
  return q;
}
/** Reads what was saved. Anything odd in it is replaced by the default. */
export function mend(x: unknown): Saved {
  const d = fresh();
  if (!x || typeof x !== 'object') return d;
  const s = x as Partial<Saved>;
  const o = obj(s.set) as Partial<Settings>;
  d.set = {
    lang: one(o.lang, ['no', 'en'] as const, d.set.lang),
    volume: n(o.volume, 0, 1, d.set.volume),
    music: bool(o.music, true),
    pull: one(o.pull, [0, 1, 2] as const, 1),
    big: bool(o.big, false),
    calm: bool(o.calm, d.set.calm),
    buzz: bool(o.buzz, true),
    gfx: one(o.gfx, ['auto', 'low', 'mid', 'high'] as const, 'auto'),
  };
  d.best = best(s.best);
  d.seen = list(s.seen)
    .filter((q): q is string => typeof q === 'string')
    .slice(0, 120);
  d.plays = int(s.plays);
  d.brief = int(s.brief, 99);
  const j = obj(s.joke);
  d.joke = { n: int(j.n, 99), at: int(j.at, 9e12) };
  d.runs = runs(s.runs, obj(x).run, 0);
  const y = obj(s.day),
    on = isDay(y.on) ? y.on : 0;
  d.day = {
    on,
    best: on ? best(y.best) : none(),
    runs: on ? runs(y.runs, y.run, on) : noRuns(),
    days: int(y.days, 1e5),
    last: isDay(y.last) ? y.last : 0,
  };
  for (const m of MODES) d.quests[m] = quests(obj(s.quests)[m], d.plays);
  const w = obj(s.won);
  for (const id of FEATS) if (isDay(w[id])) d.won[id] = w[id];
  // (Before 9.5 it was only known who, not how many.)
  const o_ = obj(s.off),
    old = list(obj(x).cast);
  for (const m of TROUPE) {
    const k = Math.max(int(o_[m]), old.includes(m) ? 1 : 0);
    if (k) d.off[m] = k;
  }
  const v_ = obj(s.wise);
  for (const r of RUSE_KINDS) {
    const k = int(v_[r]);
    if (k) d.wise[r] = k;
  }
  const b_ = obj(s.dishes);
  for (const r of DISH_IDS) {
    const k = int(b_[r]);
    if (k) d.dishes[r] = k;
  }
  d.cloth = Math.min(int(s.cloth, CLOTHS.length - 1), cloths(missions(Object.values(d.quests))) - 1);
  for (const m of MODES) {
    const o = obj(obj(s.tour)[m]),
      [dice, top] = [list(o.dice), list(o.top)];
    d.tour[m] = { dice: d.tour[m].dice.map((_, i) => int(dice[i], 6)), top: d.tour[m].top.map((_, i) => int(top[i])) };
  }
  d.gig = int(s.gig, GIGS - 1);
  d.sling = int(s.sling, SLINGS - 1);
  if (!slung(d, d.sling)) d.sling = 0;
  d.news = list(s.news)
    .filter(
      (q): q is string =>
        typeof q === 'string' &&
        (q in d.won ||
          (q === 'vrien' && tough(d)) ||
          (/^c\d$/.test(q) && Number(q[1]) < cloths(missions(Object.values(d.quests)))) ||
          PLACES.some(
            (p, i) => (q === opened(i) && placeOpen(throws(d), p)) || (q === given(i + 1) && slung(d, i + 1)),
          ) ||
          TROUPE.some((m) => q === face(m) && met(d, m)) ||
          RUSE_KINDS.some((k) => q === ruse(k) && knows(d, k)) ||
          DISH_IDS.some((k) => q === dish(k) && tasted(d, k))),
    )
    .slice(0, 40);
  // (Whoever had been past the King before there was a hard way finds it open.)
  if (d.best.vanlig.act > 5) unlock(d);
  d.mode = one(s.mode, MODES, 'vanlig');
  if (d.mode === 'vrien' && !tough(d)) d.mode = 'vanlig';
  const l = obj(s.look),
    tier = one(l.tier, ['low', 'mid', 'high'] as const, null as never);
  if (l.v === STEPS && typeof l.gpu === 'string' && tier)
    d.look = {
      v: STEPS,
      gpu: l.gpu.slice(0, 300),
      tier,
      scale: n(l.scale, 0.5, 1, 1),
      wait: n(l.wait, 20, 6000, 20),
    };
  return d;
}
/** Where things are kept, if the browser lets us keep anything. */
export function store(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
export function read(): Saved {
  try {
    return mend(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return fresh();
  }
}
export function write(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private window: play on without */
  }
}
/** The records of the day and its unfinished runs are for that day only. */
export function turn(s: Saved, day: number): void {
  if (s.day.on === day) return;
  s.day.on = day;
  s.day.best = none();
  s.day.runs = noRuns();
}
