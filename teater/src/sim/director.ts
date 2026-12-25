import { Dice } from '../core/math';
import { CAST, Member } from '../actors/cast';
import type { Creature } from '../actors/models';
import { boss as chief, bossOf, isBoss } from './bosses';
import { LANES, ROWS } from './place';
import type { Mode, RuseKind, Twist } from './types';
export { bossOf, isBoss };

/** Who comes on, when and where: `gap` is the wait after the one before, `row`
 *  how far in (0 in front), `peek` that it does not come down on a rope but
 *  pops up from behind the hill. */
export interface Cue {
  kind: Creature;
  gap: number;
  x: number;
  n: number;
  row: number;
  peek: boolean;
  /** Three of them on each other's shoulders, over the floor. */ tower?: boolean;
  /** What it has up its sleeve (tricks.ts). */ ruse?: RuseKind;
}
/** How many monsters it is. (Of cardboard: none.) */
export const heads = (c: Cue): number => (c.ruse === 'card' ? 0 : c.n);
export interface Act {
  n: number;
  cues: Cue[];
  cap: number;
  boss: boolean;
  pinata: boolean;
  /** What is wrong with it, and whether the player asked for that. */ twist: readonly Twist[];
  dared: boolean;
}

/** Those who like to hide behind the scenery. */
export const PEEKERS: readonly Creature[] = ['lodden', 'klump', 'prikk', 'gele'];
/** The set changes every other act; the king always has his castle, and Lusken comes at night. */
export const setOf = (n: number): 'natt' | 'skog' | 'slott' | 'hav' | 'godteri' => {
  if (isBoss(n)) return bossOf(n) === 'lusken' ? 'natt' : 'slott';
  const k = Math.floor(((n - 1) % 20) / 5) * 2 + ((n - 1) % 5 >= 2 ? 1 : 0);
  return (['natt', 'skog', 'hav', 'godteri'] as const)[k % 4]!;
};

/** From this act on it can happen that nothing weighs anything. In Lett nothing else ever goes wrong. */
export const MOON: Record<Mode, number> = { vanlig: 16, lett: 8, vrien: 16 };
/** The hard way (Vrien) begins where act three is, and rises faster: as much, as many and as fast as in an act further on. Who comes on
 *  when is the same. */
const AHEAD = { by: 1.5, each: 1.15 };
/** How far on it is, as those feel it who have to stand up to it. */
export const depth = (n: number, mode: Mode): number => (mode === 'vrien' ? AHEAD.by + AHEAD.each * n : n);

/** From act six on something goes wrong twice between two bosses: the lamps go out once, and once there is a storm; and later on nothing
 *  weighs anything in place of one of them. (In Vrien from the second act on.) */
export function twistOf(n: number, seed: number, mode: Mode): Twist | null {
  if (n < (mode === 'vrien' ? 2 : 6) || isBoss(n)) return null;
  const five = Math.floor(n / 5),
    d = new Dice(seed * 613 + five * 9973),
    dark = d.chance(0.5),
    k = n % 5,
    a = d.i(2),
    b = d.i(2),
    // As long as there are new ones to meet they take turns: one act brings somebody, and in the next something goes wrong.
    one = five === 2 || !five ? 2 : five === 1 ? 1 : 1 + a,
    two = five === 2 || !five ? 4 : five === 1 ? 3 : 3 + b,
    moon = n >= MOON[mode];
  if (mode === 'lett') return moon && k === (five === 1 ? two : one) ? 'moon' : null;
  // (The first time it comes at once.)
  if (moon && k === (five === 3 ? 1 : one)) return 'moon';
  if (k === one && !(moon && five === 3)) return dark ? 'dark' : 'storm';
  return k === two ? (dark ? 'storm' : 'dark') : null;
}
/** What it costs to dare: so many more of them, so many more at a time. The prize: double points, and one bun more for those who lose none.
 *  (An extra sign was too much: measured, those who always dared then got further than those who never did.) */
export const DARE = { more: 0.5, cap: 2 };
/** Can one dare to have it harder in this act? Not before one knows the play, not when a boss comes, and never in Lett. */
export const canDare = (n: number, mode: Mode): boolean => mode !== 'lett' && n >= 4 && !isBoss(n);
/** What is wrong with an act: what the evening brings, and one thing more for those who dare. */
export function twists(n: number, seed: number, mode: Mode, dared = false): Twist[] {
  const own = twistOf(n, seed, mode);
  if (!dared || !canDare(n, mode)) return own ? [own] : [];
  if (own === 'moon') return ['moon', 'dark'];
  return own ? ['dark', 'storm'] : [new Dice(seed * 401 + n * 7919).chance(0.5) ? 'dark' : 'storm'];
}

/** The first acts are written by hand: each brings somebody new. Who, the
 *  wait, the lane, the row (3: from behind the hill) and how many. */
const FIRST: Record<number, [Creature, number, number, number, number?][]> = {
  1: [
    ['lodden', 0, 2, 0],
    ['lodden', 2.6, 3, 1],
    ['lodden', 2.2, 1, 3],
    ['lodden', 2.0, 4, 0],
    ['lodden', 0.5, 0, 2],
    ['lodden', 2.4, 2, 1],
  ],
  2: [
    ['lodden', 0, 1, 2],
    ['prikk', 1.8, 3, 0, 3],
    ['lodden', 2.6, 2, 3],
    ['klump', 2.2, 2, 1],
    ['lodden', 2.8, 4, 2],
    ['prikk', 1.4, 1, 1, 3],
    ['lodden', 1.4, 3, 0],
    ['prikk', 1.0, 0, 3],
  ],
  3: [
    ['flaks', 0, 1, 1],
    ['lodden', 2.2, 3, 0],
    ['gele', 2.4, 2, 1],
    ['prikk', 2.2, 0, 2, 3],
    ['dusk', 2.0, 4, 1],
    ['lodden', 1.4, 1, 3],
    ['flaks', 1.6, 3, 2],
    ['klump', 2.0, 2, 0],
    ['lodden', 0.9, 0, 2],
    ['prikk', 0.6, 3, 3],
  ],
  4: [
    ['dusk', 0, 1, 1],
    ['slenga', 2.0, 3, 0],
    ['lodden', 2.2, 0, 3],
    ['blekk', 2.4, 2, 1],
    ['prikk', 1.8, 4, 0, 3],
    ['gele', 1.8, 1, 2],
    ['lodden', 1.3, 3, 1],
    ['flaks', 1.1, 0, 2],
    ['klump', 1.8, 2, 0],
    ['lodden', 0.7, 4, 2],
    ['prikk', 0.6, 1, 3],
  ],
};
/** The first tricks, each in its own act: which of those above has it up its sleeve. The very last one of the very first act dies on the
 *  stage, and does not. */
const FIRST_RUSE: Record<number, [number, RuseKind]> = {
  1: [5, 'swoon'],
  2: [4, 'screen'],
  3: [8, 'swoon'],
  4: [6, 'truce'],
};
/** And later on: from which act, how often next to each other, and who can do it. (The first two times one meets the flag it is meant.) */
export const RUSES: Record<RuseKind, { from: number; often: number; by: readonly Creature[] }> = {
  swoon: { from: 1, often: 1.1, by: ['lodden', 'slenga', 'klump'] },
  screen: { from: 2, often: 1.3, by: ['lodden', 'klump', 'gele'] },
  truce: { from: 4, often: 0.8, by: ['lodden', 'gele', 'klump'] },
  card: { from: 6, often: 1.1, by: ['lodden', 'klump', 'gele', 'slenga'] },
  bluff: { from: 8, often: 1, by: ['lodden', 'slenga', 'klump'] },
};
/** So many tricks there are in an act: one from act six on, and one more at each of these. */
const MORE_RUSES = [8, 12, 17];
/** Gives some of those in an act something up their sleeves, and puts in one or two of cardboard. */
function plotting(n: number, cues: Cue[], d: Dice, easy: boolean): void {
  const kinds = (Object.keys(RUSES) as RuseKind[]).filter((k) => RUSES[k].from <= n);
  let left = 1 + MORE_RUSES.filter((k) => n >= k).length;
  if (easy) left = Math.min(left, 2);
  // What is new comes first, and surely.
  const fresh = kinds.find((k) => RUSES[k].from === n);
  for (let was: RuseKind | null = null; left > 0; left--) {
    let k: RuseKind = fresh && !was ? fresh : kinds[0]!;
    if (!fresh || was) {
      const l = kinds.filter((q) => q !== was);
      let r = d.f(l.reduce((s, q) => s + RUSES[q].often, 0));
      k = l.find((q) => (r -= RUSES[q].often) < 0) ?? l[0]!;
    }
    was = k;
    // Not the first of the evening, for that one has the stage to itself; and one of cardboard is never the last, for there
    // should be somebody to laugh at whoever falls for it.
    const by = RUSES[k].by,
      from = k === 'card' ? 2 : 1,
      l = cues.flatMap((c, i) =>
        i >= from && c.n === 1 && !c.peek && !c.tower && !c.ruse && by.includes(c.kind) ? [i] : [],
      );
    if (!l.length) continue;
    const at = d.pick(l),
      c = cues[at]!;
    if (k === 'card') {
      const lane = d.i(5);
      cues.splice(at, 0, {
        ...c,
        kind: d.pick(by),
        gap: c.gap * 0.6,
        x: LANES[lane]! * ROWS[c.row]!.wide,
        ruse: 'card',
      });
    } else {
      c.ruse = k;
      // (Whoever wants to die for the gallery has to be seen from there.)
      if (k === 'swoon' && c.row > 1) {
        c.x *= ROWS[1]!.wide / ROWS[c.row]!.wide;
        c.row = 1;
      }
    }
  }
}
/** How dear each one is when an act is put together. */
const COST: Partial<Record<Creature, number>> = {
  lodden: 1,
  prikk: 1.5,
  flaks: 1.4,
  dusk: 1.4,
  gele: 1.6,
  klump: 2,
  blekk: 2.4,
  slenga: 2.4,
  abra: 2.6,
  pysen: 0.9,
  eskil: 1.8,
  aria: 2.2,
};
/** Those who come later on have the stage to themselves for a while in the act they first appear in (seconds). */
const HELLO = 4.6;
/** Three acrobats on each other's shoulders: from which act on, how dear they are, and how often it is they. */
export const TOWER = { from: 13, cost: 2.6, often: 0.14 };
/** The first act in which somebody can be met. (When a boss is on, he brings nobody new.) */
export const debut = (m: Member): number => {
  if (m === 'tower') return TOWER.from;
  const n = CAST[m].from;
  return isBoss(n) && !chief(m) ? n + 1 : n;
};
/** So many acts apart one more at a time may be about, and the waits get shorter still, once everything else has stopped rising. */
const LATE = { from: 14, cap: 3, gap: 0.96 };

/** How much of the waiting in the first acts is left for somebody who knows them. */
const BRISK = 0.5;
/** So many more come on in the first acts of Vrien. */
const FULLER = 0.2;
export function write(n: number, d: Dice, mode: Mode, twist: readonly Twist[] = [], dared = false, brisk = false): Act {
  const easy = mode === 'lett',
    hard = mode === 'vrien',
    deep = depth(n, mode),
    late = Math.max(0, deep - LATE.from),
    cap = Math.min((easy ? 5 : 11) + Math.min(3, Math.floor(late / LATE.cap)), (easy ? 2 : 4) + Math.floor(deep / 2));
  const cue = (kind: Creature, gap: number, lane: number, row: number, k = 1): Cue => {
    const peek = row > 2,
      r = Math.min(row, 2);
    return {
      kind,
      gap: gap * (easy ? 1.35 : 1),
      x: (LANES[lane]! + d.f(-0.18, 0.18)) * ROWS[r]!.wide * (peek ? 0.8 : 1),
      n: peek ? 1 : k,
      row: r,
      peek,
    };
  };
  /** Somewhat more often near than far, and never the same row three times running. */
  let rows: number[] = [];
  const row = (kind: Creature): number => {
    if (PEEKERS.includes(kind) && kind !== 'klump' && d.chance(0.2)) return 3;
    let r = d.pick([0, 0, 0, 1, 1, 1, 2, 2]);
    if (rows.length > 1 && rows.every((q) => q === r)) r = (r + 1 + d.i(2)) % 3;
    rows = [...rows.slice(-1), r];
    return r;
  };
  const pool = (Object.keys(COST) as Creature[]).filter((k) => CAST[k].from <= n);
  /** Those who dare get more of them, in between the others. */
  const act = (cues: Cue[], boss: boolean, pinata: boolean): Act => {
    const more = (dared ? DARE.more : 0) + (hard && FIRST[n] ? FULLER : 0);
    if (more)
      for (let i = Math.ceil(cues.length * more); i > 0; i--) {
        const at = 1 + d.i(cues.length - 1),
          k = d.pick(pool);
        cues.splice(at, 0, cue(k, cues[at]!.gap * 0.5, d.i(5), row(k)));
      }
    return { n, cap: cap + (dared ? DARE.cap : 0), boss, pinata, cues, twist, dared };
  };
  if (FIRST[n])
    return act(
      FIRST[n]!.map(([k, g, l, r, m], i) => {
        const [at, ruse] = FIRST_RUSE[n]!,
          c = cue(k, g * (brisk || hard ? BRISK : 1.2), l, i === at ? Math.min(r, 1) : r, m);
        return i === at ? { ...c, ruse } : c;
      }),
      false,
      n >= 2,
    );
  const cues: Cue[] = [],
    boss = isBoss(n);
  if (boss) {
    cues.push({ kind: bossOf(n), gap: 0.6, x: 0, n: 1, row: 0, peek: false });
    const k = Math.floor(n / 5);
    // (In Lusken's dark they come fewer at a time: there it is he one has to look out for.)
    const alone = bossOf(n) === 'lusken';
    for (let i = 0; i < (easy ? 2 + k * 2 : 5 + k * 3); i++)
      cues.push(
        cue(
          d.pick(n > 5 ? (['lodden', 'prikk', 'flaks', 'dusk'] as const) : (['lodden', 'prikk', 'flaks'] as const)),
          easy ? 7.5 : (i ? Math.max(2.2, 4.8 - deep * 0.11) : 6) * (alone ? 1.6 : 1),
          d.pick([0, 4]),
          i % 2,
          alone ? 1 + (n > 20 ? i % 2 : 0) : i % 2 ? 1 : 3,
        ),
      );
    return { ...act(cues, true, false), ...(easy ? {} : { cap: Math.min(cap, 4 + Math.floor(deep / 10)) }) };
  }
  let left = 11 + deep * 2.6 + Math.max(0, deep - 6) * 1.2;
  const gap = Math.max(0.34, 1.9 - deep * 0.135) * LATE.gap ** late,
    tower = (g: number): Cue => ({ ...cue('lodden', g, d.pick([0, 4]), 1), tower: true });
  let was: Creature | null = null,
    lane = 2,
    inkers = 0,
    divas = 0,
    towers = 0;
  // Somebody new comes on first, and alone.
  const fresh = pool.find((k) => CAST[k].from === n);
  if (fresh || n === TOWER.from) {
    cues.push(fresh ? cue(fresh, 0, d.pick([1, 3]), 0) : tower(0));
    left -= fresh ? COST[fresh]! : TOWER.cost;
    if (fresh === 'aria') divas++;
    if (!fresh) towers++;
    was = fresh ?? null;
  }
  while (left > 0) {
    if (n >= TOWER.from && towers < 1 + Math.floor(n / 20) && d.chance(TOWER.often)) {
      towers++;
      left -= TOWER.cost;
      cues.push(tower(gap * d.f(0.8, 1.4)));
      continue;
    }
    // Lodden is always about; the others in turn, never the same twice.
    let k: Creature = d.chance(0.26) ? 'lodden' : d.pick(pool);
    if (k === was && k !== 'lodden') k = d.pick(pool);
    if (k === 'blekk' && ++inkers > 2) k = 'lodden';
    if (k === 'aria' && ++divas > 1 + Math.floor(n / 18)) k = 'lodden';
    was = k;
    let l = d.i(5);
    if (l === lane) l = (l + 2) % 5;
    lane = l;
    left -= COST[k]!;
    cues.push(cue(k, cues.length ? gap * d.f(0.55, 1.4) : 0, l, row(k), k === 'prikk' ? 3 : 1));
  }
  if ((fresh || n === TOWER.from) && cues[1]) {
    cues[1].gap = HELLO * (brisk ? 0.7 : 1) * (easy ? 1.35 : 1);
    // And once more later on, if nobody happened to think of it.
    const at = Math.floor(cues.length * 0.6);
    if (fresh && at > 1 && !cues.slice(1).some((c) => c.kind === fresh))
      cues.splice(at, 0, cue(fresh, cues[at]!.gap, d.pick([1, 3]), row(fresh)));
  }
  const pinata = d.chance(0.6);
  plotting(n, cues, new Dice(d.i(1e9)), easy);
  return act(cues, false, pinata);
}
