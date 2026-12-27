import { ENSEMBLE, Member } from '../actors/cast';
import { PERK_IDS } from './perks';
import { DISH_IDS } from './recipes';
import { bestOf, gigNo, GIGS, NIGHTS, PLACES, type Throws, WON } from './tour';
import { RUSE_KINDS, type RuseKind } from './types';
import type { World } from './world';

/** What there is to go for besides the record: three missions at a time, each
 *  for one run, and twenty-one medals that are kept for good. Nothing here draws
 *  from the run's own dice or changes how it goes. */

// ------------------------------------------------------------ the missions

/** `goals`: what is asked for the first time, the second time and so on; the
 *  last one stays. A child gets the first about every other run, and somebody
 *  who plays now and then the last (measured: test/career.ts).
 *  `skill`: is it about how one shoots, or about how far one gets? */
interface Quest {
  goals: readonly number[];
  skill: boolean;
  now(w: World): number;
}
/** How far one has got. (To begin further on is not to have got there: one act has to be behind one.) */
const far = (w: World): number => (w.from < 2 || w.act.n > w.from ? w.act.n : 0);
export const QUESTS = {
  kos: { goals: [20, 40, 70, 110, 160, 220, 300], skill: false, now: (w) => w.kos },
  score: { goals: [1000, 2500, 5000, 10000, 17500, 27500, 40000], skill: false, now: (w) => Math.floor(w.score) },
  act: { goals: [3, 5, 7, 9, 11, 13], skill: false, now: (w) => far(w) },
  clean: { goals: [2, 3, 5, 7, 9, 11], skill: false, now: (w) => w.tally.clean },
  shows: { goals: [1, 2, 3, 4, 5, 6], skill: false, now: (w) => w.tally.shows },
  king: { goals: [1, 2, 3], skill: false, now: (w) => w.tally.kings },
  mouth: { goals: [2, 5, 10, 16, 24, 32, 40], skill: true, now: (w) => w.tally.mouth },
  knock: { goals: [5, 12, 25, 40, 60, 80, 100], skill: true, now: (w) => w.tally.knock },
  air: { goals: [3, 8, 18, 35, 55, 80, 110], skill: true, now: (w) => w.tally.air },
  far: { goals: [4, 8, 14, 20, 28, 36], skill: true, now: (w) => w.tally.far },
  saved: { goals: [2, 4, 6, 9, 12, 15], skill: true, now: (w) => w.tally.saved },
  streak: { goals: [10, 15, 22, 30, 40, 50], skill: true, now: (w) => w.bestStreak },
  bag: { goals: [1, 2, 3, 4, 5], skill: true, now: (w) => w.tally.bag },
  wise: { goals: [2, 4, 6, 9, 12, 16], skill: true, now: (w) => w.tally.wise },
} as const satisfies Record<string, Quest>;
export type QuestId = keyof typeof QUESTS;
export const QUEST_IDS = Object.keys(QUESTS) as QuestId[];

/** One of the three. */
export interface Slot {
  id: QuestId;
  goal: number;
  /** The most in one run so far, and how many runs have been spent on it. */ top: number;
  runs: number;
  /** It counts from this run on: a new one never counts what the run it came in had already. */ from: number;
}
/** The three of them, how many times each kind has been done, and the furthest act so far. */
export interface Quests {
  slots: Slot[];
  done: Partial<Record<QuestId, number>>;
  far: number;
  /** The most there has been in one run of the kinds that once were too much. */ most: Partial<
    Record<QuestId, number>
  >;
}
export const SLOTS = 3;
/** After so many runs another one is given instead: sooner if it is far off (less than so much of it), and later if it is nearly done. */
export const STALE = 6,
  SOON = 3,
  FAR_OFF = 0.4,
  LATE = 10,
  NEARLY = 0.7;
const patience = (s: Slot): number => (s.top < s.goal * FAR_OFF ? SOON : s.top < s.goal * NEARLY ? STALE : LATE);
/** What was too much comes back later, and then it asks for so much more than there has been. */
export const STRIDE = 1.25;

export const goalOf = (id: QuestId, done: number): number => {
  const g: readonly number[] = QUESTS[id].goals;
  return g[Math.min(done, g.length - 1)]!;
};
/** A number one can remember: 18, 45, 130, 2400. */
const plain = (n: number): number => {
  const k = n < 20 ? 1 : n < 100 ? 5 : 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.ceil(n / k) * k;
};
/** What is asked for next: the next step, or as far as somebody can get who has had to give up on this once. */
const next = (q: Quests, id: QuestId): number => {
  const step = goalOf(id, q.done[id] ?? 0),
    had = q.most[id];
  return had === undefined ? step : Math.min(step, plain(Math.max(had + 1, had * STRIDE)));
};
const slot = (q: Quests, id: QuestId, from: number): Slot => ({
  id,
  goal: next(q, id),
  top: 0,
  runs: 0,
  from,
});
/** The first three are the same for everybody, and can be done in the first run or two. */
export function newQuests(): Quests {
  const q: Quests = { slots: [], done: {}, far: 0, most: {} };
  q.slots = (['kos', 'mouth', 'act'] as const).map((id) => slot(q, id, 0));
  return q;
}
/** Another one: never one that is there already or was there just now, never three of the same nature, and not the King before one has met him (nor again, if he was too much, before he has been beaten). */
export function deal(q: Quests, from: number, roll: () => number = Math.random, not?: QuestId): Slot {
  const held = q.slots.map((s) => s.id),
    skill = held.filter((id) => QUESTS[id].skill).length,
    both = held.length - skill;
  const pool = QUEST_IDS.filter(
    (id) =>
      id !== not &&
      !held.includes(id) &&
      (id !== 'king' || q.far >= (q.most.king === 0 ? 6 : 5)) &&
      (QUESTS[id].skill ? skill < SLOTS - 1 : both < SLOTS - 1),
  );
  return slot(q, pool[Math.min(pool.length - 1, Math.floor(roll() * pool.length))]!, from);
}
/** Makes the three whole again if some are missing. */
export function fill(q: Quests, from: number, roll?: () => number): void {
  while (q.slots.length < SLOTS) q.slots.push(deal(q, from, roll));
}
/** Does it count in this run? */
export const counts = (s: Slot, w: World): boolean => w.no >= s.from;

export interface Done {
  id: QuestId;
  goal: number;
}
/** What has just been reached in this run. Each is paid at once, and another takes its place from the next run on. */
export function reach(q: Quests, w: World, roll?: () => number): Done[] {
  const out: Done[] = [];
  for (let i = 0; i < q.slots.length; i++) {
    const s = q.slots[i]!;
    const now = QUESTS[s.id].now(w);
    if (!counts(s, w) || now < s.goal) continue;
    out.push({ id: s.id, goal: s.goal });
    if (s.id in q.most) q.most[s.id] = now;
    q.done[s.id] = (q.done[s.id] ?? 0) + 1;
    q.slots.splice(i, 1);
    q.slots.splice(i, 0, deal(q, w.no + 1, roll, s.id));
  }
  return out;
}
/** Remembers how near each came. At the end of a run those that have been there too long go. */
export function mark(q: Quests, w: World, ended: boolean, roll?: () => number): void {
  q.far = Math.max(q.far, far(w));
  for (let i = 0; i < q.slots.length; i++) {
    const s = q.slots[i]!;
    if (!counts(s, w)) continue;
    s.top = Math.min(s.goal - 1, Math.max(s.top, QUESTS[s.id].now(w)));
    if (!ended || !w.kos) continue; // a run in which nobody was hit was no try
    s.runs++;
    if (s.runs >= patience(s)) {
      q.most[s.id] = s.top;
      q.slots.splice(i, 1);
      q.slots.splice(i, 0, deal(q, w.no + 1, roll, s.id));
    }
  }
}
/** The one that was nearest in this run, for the result: only if there is something to say about it. */
export function nearest(q: Quests, w: World): { s: Slot; now: number } | null {
  let b: { s: Slot; now: number } | null = null;
  for (const s of q.slots) {
    if (!counts(s, w)) continue;
    const now = Math.min(s.goal, QUESTS[s.id].now(w));
    if (!b || now / s.goal > b.now / b.s.goal) b = { s, now };
  }
  return b && b.now >= b.s.goal * 0.25 ? b : null;
}

// ------------------------------------------------------------ the curtains

/** How many missions each curtain takes, all in all. The first is there from the start. */
export const CLOTHS = [0, 2, 5, 10, 17, 26, 38, 55] as const;
export const missions = (l: Quests[]): number =>
  l.reduce((n, q) => n + Object.values(q.done).reduce((s, k) => s + k, 0), 0);
/** How many curtains one has with so many missions done. */
export const cloths = (n: number): number => CLOTHS.filter((c) => c <= n).length;

// ------------------------------------------------------------ the medals

export const FEATS = [
  'first',
  'nose',
  'mouth',
  'bag',
  'show',
  'king',
  'burp',
  'chain',
  'air',
  'clean',
  'chef',
  'cast',
  'sharp',
  'late',
  'guest',
  'wise',
  'six',
  'road',
  'gilt',
  'nabbed',
  'cook',
] as const;
export type FeatId = (typeof FEATS)[number];
/** How many of each have been sent off, all in all. */
export type Sent = Partial<Record<Member, number>>;
/** … and how many times each trick has been seen through. */
export type Wise = Partial<Record<RuseKind, number>>;
/** What is remembered from run to run: those two, on how many days the challenge of the day has been played, and how many dishes one has tasted. */
export interface Life {
  off: Sent;
  wise: Wise;
  days: number;
  dishes: number;
  /** What the papers on tour have thrown, for each way of playing. */ tour: readonly Throws[];
}
const gone = (l: Life): number => ENSEMBLE.filter((k) => l.off[k as Member]).length,
  known = (l: Life): number => RUSE_KINDS.filter((k) => l.wise[k]).length,
  /** So many places on tour where it has gone well, and so many sixes in one way of playing. */
  seen = (l: Life): number => {
    const best = bestOf(l.tour);
    return PLACES.filter((p) => NIGHTS.some((k) => best[gigNo({ place: p, night: k })]! >= WON)).length;
  },
  sixes = (l: Life): number => Math.max(0, ...l.tour.map((t) => t.filter((n) => n >= 6).length));
/** The numbers in the rules, so the texts can say the same. */
export const FEAT = {
  chain: 7,
  air: 5,
  clean: 5,
  stars: 3,
  shots: 40,
  late: 15,
  nabbed: 3,
  days: 7,
  cast: ENSEMBLE.length,
  wise: RUSE_KINDS.length,
  dishes: DISH_IDS.length,
} as const;
const IF: Record<Exclude<FeatId, 'nose'>, (w: World, l: Life, end: boolean) => boolean> = {
  first: (w) => w.state === 'clear' || w.act.n > 1,
  mouth: (w) => w.tally.mouth > 0,
  bag: (w) => w.tally.bag > 0,
  show: (w) => w.tally.shows > 0,
  king: (w) => w.tally.kings > 0,
  burp: (w) => w.tally.gulps > 0,
  chain: (w) => w.tally.most >= FEAT.chain,
  air: (w) => w.tally.high >= FEAT.air,
  // Every act so far, from the first one on.
  clean: (w, _l, end) =>
    end && !w.gig && w.from < 2 && w.state === 'clear' && w.act.n >= FEAT.clean && w.tally.clean >= w.act.n,
  // (Not with what somebody else has packed.)
  chef: (w) => !w.gig && w.from < 2 && PERK_IDS.some((k) => k !== 'bun' && w.perks[k] >= FEAT.stars),
  cast: (_w, l) => gone(l) >= FEAT.cast,
  // In Lett the food finds its way by itself.
  sharp: (w, _l, end) =>
    end && w.mode !== 'lett' && w.tally.aimed >= FEAT.shots && w.tally.missed <= w.tally.aimed * 0.1,
  late: (w) => far(w) >= FEAT.late,
  guest: (_w, l) => l.days >= FEAT.days,
  wise: (_w, l) => known(l) >= FEAT.wise,
  six: (_w, l) => sixes(l) > 0,
  road: (_w, l) => seen(l) >= PLACES.length,
  gilt: (_w, l) => sixes(l) >= GIGS,
  nabbed: (w) => w.tally.nabbed >= FEAT.nabbed,
  cook: (_w, l) => l.dishes >= FEAT.dishes,
};
/** Those that are earned now and not had before. `end`: the act is over. */
export function earned(have: Partial<Record<FeatId, number>>, w: World, l: Life, end: boolean): FeatId[] {
  return FEATS.filter((id) => id !== 'nose' && !have[id] && IF[id](w, l, end));
}
/** What the best runs of earlier versions show has been done. */
export function owed(bestAct: number): FeatId[] {
  return [
    ...(bestAct > 1 ? ['first' as const] : []),
    ...(bestAct > 5 ? ['king' as const] : []),
    ...(bestAct >= FEAT.late ? ['late' as const] : []),
  ];
}
/** How far one has come with those that take time: so many of so many. */
export function part(id: FeatId, l: Life): [number, number] | null {
  switch (id) {
    case 'cast':
      return [gone(l), FEAT.cast];
    case 'guest':
      return [Math.min(l.days, FEAT.days), FEAT.days];
    case 'wise':
      return [known(l), FEAT.wise];
    case 'road':
      return [seen(l), PLACES.length];
    case 'gilt':
      return [sixes(l), GIGS];
    case 'cook':
      return [l.dishes, FEAT.dishes];
    default:
      return null;
  }
}

// ------------------------------------------------------------ the ensemble

/** So many of them for each star. An ordinary run brings a hundred of some and hardly one of others: about one run
 *  for the first, five for the second and twenty-five for the third (measured: test/career.ts). */
const MANY = [100, 500, 2500] as const,
  OFTEN = [25, 125, 600] as const,
  SOME = [10, 50, 250] as const,
  FEW = [5, 25, 100] as const,
  ONE = [1, 5, 25] as const;
export const STARS: Record<Member, readonly [number, number, number]> = {
  lodden: MANY,
  prikk: MANY,
  gele: MANY,
  dusk: OFTEN,
  slenga: OFTEN,
  flaks: OFTEN,
  klump: OFTEN,
  blekk: SOME,
  abra: SOME,
  pysen: SOME,
  eskil: SOME,
  aria: FEW,
  tower: ONE,
  kong: ONE,
  snorre: ONE,
  lusken: ONE,
};
export const stars = (m: Member, off: Sent): number => STARS[m].filter((k) => (off[m] ?? 0) >= k).length;
