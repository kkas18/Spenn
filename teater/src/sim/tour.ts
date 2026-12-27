import type { Member } from '../actors/cast';
import type { Boss } from './bosses';
import type { Mode, PerkId, Twist } from './types';
import type { World } from './world';

/** The theatre goes on tour: seven places, three evenings at each, and every evening is a short show of three acts that can be
 *  won. Each place has something about it that no other has, and the same show is the same every time, so that one can get
 *  better at it. The local paper gives it one to six on the dice; and where one has won, the next place would like to see it too. */
export const PLACES = ['hall', 'woods', 'ferry', 'mine', 'sweets', 'moon', 'castle'] as const;
export type Place = (typeof PLACES)[number];
/** Friday, Saturday and Sunday. */
export const NIGHTS = [0, 1, 2] as const;
export type Night = (typeof NIGHTS)[number];
/** So many acts there are in a show. */
export const ACTS = 3;
/** One evening at one place. */
export interface Gig {
  place: Place;
  night: Night;
}

/** What the audience there would like to see, and how it is counted. */
export const WISHES = {
  trap: (w) => w.tally.trap,
  knock: (w) => w.tally.knock,
  rope: (w) => w.tally.rope,
  mouth: (w) => w.tally.mouth,
  air: (w) => w.tally.air,
  far: (w) => w.tally.far,
  bag: (w) => w.tally.bag,
  wise: (w) => w.tally.wise,
  gulps: (w) => w.tally.gulps,
  shows: (w) => w.tally.shows,
  streak: (w) => w.bestStreak,
} as const satisfies Record<string, (w: World) => number>;
export type WishId = keyof typeof WISHES;

interface Show {
  /** As hard as which acts of the play its three acts are, and how long next to them. */ as: readonly [
    number,
    number,
    number,
  ];
  size: number;
  /** Who is in it, and how often next to each other; and who has the stage to itself for a while, to begin with. */
  cast: readonly (readonly [Member, number])[];
  star?: Exclude<Member, 'tower'>;
  /** How many in each act have something up their sleeve, and how many come in by the door (0 .. 1; none: nobody). */ ruses: number;
  door?: number;
  /** The upgrades one starts with. */ kit: Partial<Record<PerkId, number>>;
  /** What the audience would like to see: so many of what, and so many in Lett. */ wish: readonly [
    WishId,
    number,
    number,
  ];
  /** Who comes in which act, if it is a boss. */ boss?: Partial<Record<number, Boss>>;
}

interface Venue {
  /** What is painted there. */ set: 'hall' | 'skog' | 'dekk' | 'gruve' | 'fabrikk' | 'krater' | 'slott';
  /** What there is about it. */ twist: Twist | null;
  shows: readonly [Show, Show, Show];
}
export const TOUR: Record<Place, Venue> = {
  // The village hall. There is a lever.
  hall: {
    set: 'hall',
    twist: 'hatch',
    shows: [
      {
        as: [3, 4, 5],
        size: 0.85,
        cast: [
          ['lodden', 5],
          ['prikk', 0.6],
          ['klump', 1],
        ],
        ruses: 0,
        door: 0.5,
        kit: { bounce: 1, cherry: 1 },
        wish: ['trap', 3, 2],
      },
      {
        as: [3, 4, 5],
        size: 0.85,
        cast: [
          ['prikk', 1.4],
          ['lodden', 3],
          ['gele', 1],
        ],
        star: 'prikk',
        ruses: 1,
        door: 0.25,
        kit: { cherry: 2, quick: 1 },
        wish: ['streak', 15, 15],
      },
      {
        as: [5, 6, 8],
        size: 0.85,
        cast: [
          ['klump', 2],
          ['lodden', 3],
          ['gele', 1],
          ['tower', 0.8],
        ],
        star: 'klump',
        ruses: 1,
        door: 0.4,
        kit: { melon: 1, bounce: 2, quick: 1 },
        wish: ['trap', 5, 3],
      },
    ],
  },
  // The theatre in the woods, where the wind takes what it wants.
  woods: {
    set: 'skog',
    twist: 'storm',
    shows: [
      {
        as: [7, 9, 10],
        size: 0.8,
        cast: [
          ['dusk', 3],
          ['lodden', 3],
          ['prikk', 1],
        ],
        star: 'dusk',
        ruses: 1,
        kit: { pie: 2, bounce: 1, quick: 1 },
        wish: ['rope', 6, 5],
      },
      {
        as: [7, 9, 11],
        size: 0.8,
        cast: [
          ['klump', 2],
          ['lodden', 4],
          ['slenga', 2],
        ],
        star: 'slenga',
        ruses: 1,
        kit: { ice: 2, cherry: 1, quick: 2 },
        wish: ['far', 9, 8],
      },
      {
        as: [8, 10, 12],
        size: 0.8,
        cast: [
          ['flaks', 3],
          ['dusk', 2],
          ['lodden', 2],
          ['gele', 1],
        ],
        star: 'flaks',
        ruses: 1,
        kit: { cherry: 2, bounce: 2, quick: 2 },
        wish: ['air', 50, 50],
      },
    ],
  },
  // The ferry: everything that hangs, swings, and all of it to the same side.
  ferry: {
    set: 'dekk',
    twist: 'sea',
    shows: [
      {
        as: [8, 10, 12],
        size: 0.75,
        cast: [
          ['lodden', 3],
          ['gele', 2],
          ['klump', 1],
          ['prikk', 1],
        ],
        ruses: 1,
        kit: { melon: 2, bounce: 1, quick: 2, fans: 1 },
        wish: ['mouth', 6, 6],
      },
      {
        as: [10, 12, 14],
        size: 0.75,
        cast: [
          ['blekk', 3],
          ['lodden', 3],
          ['prikk', 1],
          ['dusk', 1],
        ],
        star: 'blekk',
        ruses: 1,
        kit: { pie: 2, ice: 1, quick: 2, bounce: 2 },
        wish: ['knock', 40, 35],
      },
      {
        as: [11, 12, 14],
        size: 0.75,
        cast: [
          ['slenga', 3],
          ['gele', 2],
          ['klump', 2],
          ['flaks', 1],
          ['blekk', 1],
        ],
        star: 'slenga',
        ruses: 2,
        kit: { cherry: 2, chili: 2, quick: 2, bounce: 1, fans: 1 },
        wish: ['rope', 6, 6],
      },
    ],
  },
  // The mine: there is one lamp down there, and the player has it.
  mine: {
    set: 'gruve',
    twist: 'dark',
    shows: [
      {
        as: [8, 10, 12],
        size: 0.75,
        cast: [
          ['lodden', 3],
          ['klump', 2],
          ['prikk', 1],
        ],
        ruses: 1,
        door: 0.25,
        kit: { pie: 2, bounce: 2, quick: 2, nose: 1 },
        wish: ['streak', 22, 16],
      },
      {
        as: [10, 11, 13],
        size: 0.75,
        cast: [
          ['flaks', 3],
          ['prikk', 2],
          ['eskil', 1],
          ['lodden', 2],
        ],
        star: 'flaks',
        ruses: 1,
        kit: { cherry: 3, twice: 1, quick: 2, bounce: 1, fans: 1 },
        wish: ['mouth', 10, 12],
      },
      {
        as: [12, 13, 15],
        size: 0.75,
        cast: [
          ['abra', 3],
          ['lodden', 2],
          ['slenga', 1],
          ['dusk', 1],
        ],
        star: 'abra',
        ruses: 2,
        kit: { ice: 2, chili: 2, bounce: 2, quick: 2, calm: 1 },
        wish: ['wise', 3, 3],
      },
    ],
  },
  // The toffee factory, where the buns are on their way somewhere.
  sweets: {
    set: 'fabrikk',
    twist: 'belt',
    shows: [
      {
        as: [11, 12, 14],
        size: 0.75,
        cast: [
          ['gele', 3],
          ['prikk', 2],
          ['lodden', 3],
        ],
        star: 'gele',
        ruses: 1,
        kit: { cherry: 2, pie: 2, bounce: 2, quick: 2 },
        wish: ['far', 32, 32],
      },
      {
        as: [12, 14, 15],
        size: 0.75,
        cast: [
          ['pysen', 3],
          ['eskil', 2],
          ['lodden', 2],
          ['gele', 1],
        ],
        star: 'pysen',
        ruses: 1,
        kit: { melon: 2, chili: 2, quick: 2, bounce: 2, fans: 1 },
        wish: ['bag', 5, 3],
      },
      {
        as: [13, 15, 16],
        size: 0.75,
        cast: [
          ['klump', 2],
          ['eskil', 1],
          ['gele', 2],
          ['blekk', 1],
          ['lodden', 2],
          ['tower', 0.8],
        ],
        ruses: 2,
        kit: { ice: 2, twice: 2, pie: 2, quick: 2, bounce: 2 },
        wish: ['wise', 3, 2],
      },
    ],
  },
  // The moon. What goes up stays there.
  moon: {
    set: 'krater',
    twist: 'moon',
    shows: [
      {
        as: [11, 13, 14],
        size: 0.75,
        cast: [
          ['lodden', 4],
          ['prikk', 2],
          ['gele', 2],
        ],
        star: 'lodden',
        ruses: 1,
        kit: { cherry: 2, bounce: 2, quick: 2, pie: 2, fans: 1 },
        wish: ['air', 85, 85],
      },
      {
        as: [16, 18, 19],
        size: 0.75,
        cast: [
          ['aria', 1],
          ['pysen', 2],
          ['dusk', 2],
          ['lodden', 2],
        ],
        star: 'aria',
        ruses: 1,
        kit: { melon: 2, twice: 2, quick: 2, bounce: 2, ice: 1 },
        wish: ['shows', 2, 2],
      },
      {
        as: [13, 14, 16],
        size: 0.75,
        cast: [
          ['abra', 1],
          ['slenga', 2],
          ['flaks', 2],
          ['eskil', 1],
          ['blekk', 1],
          ['lodden', 2],
        ],
        ruses: 2,
        kit: { chili: 2, cherry: 3, quick: 3, bounce: 2, fans: 1 },
        wish: ['streak', 25, 25],
      },
    ],
  },
  // The castle, and those who live there.
  castle: {
    set: 'slott',
    twist: null,
    shows: [
      {
        as: [13, 15, 9],
        size: 0.7,
        cast: [
          ['lodden', 3],
          ['klump', 2],
          ['dusk', 1],
          ['gele', 1],
        ],
        ruses: 2,
        kit: { pie: 3, bounce: 2, quick: 2, fans: 1, melon: 1 },
        wish: ['gulps', 1, 1],
        boss: { 3: 'kong' },
      },
      {
        as: [14, 16, 12],
        size: 0.7,
        cast: [
          ['slenga', 2],
          ['prikk', 1],
          ['eskil', 1],
          ['lodden', 3],
        ],
        ruses: 2,
        door: 0.2,
        kit: { cherry: 3, twice: 2, quick: 2, bounce: 2, calm: 1 },
        wish: ['rope', 9, 9],
        boss: { 3: 'snorre' },
      },
      {
        as: [10, 12, 15],
        size: 0.7,
        cast: [['lodden', 1]],
        ruses: 0,
        kit: { chili: 2, ice: 2, pie: 2, quick: 3, bounce: 2 },
        wish: ['streak', 20, 18],
        boss: { 1: 'kong', 2: 'snorre', 3: 'lusken' },
      },
    ],
  },
};
/** In a show the bosses do not go on for as long as they do in the play. */
const SHORT = 0.7;

export const showOf = (g: Gig): Show => TOUR[g.place].shows[g.night];
/** What is wrong with it, all evening long. */
export const twistAt = (g: Gig): readonly Twist[] => {
  const k = TOUR[g.place].twist;
  return k ? [k] : [];
};
/** What is painted behind it. (Lusken comes at night, wherever he comes.) */
export const setAt = (g: Gig, n: number): Venue['set'] | 'natt' =>
  showOf(g).boss?.[n] === 'lusken' ? 'natt' : TOUR[g.place].set;
export const bossAt = (g: Gig, n: number): Boss | null => showOf(g).boss?.[n] ?? null;
/** What there is to know about its act number n, for whoever writes it (director.ts). */
export function billOf(g: Gig, n: number) {
  const s = showOf(g),
    k = Math.min(n, ACTS) - 1,
    boss = bossAt(g, n);
  return {
    as: s.as[k]!,
    size: boss ? 0.8 : s.size,
    cast: s.cast,
    ruses: s.ruses,
    door: s.door ?? 0,
    // (Only the first time: after that everybody knows who it is.)
    ...(s.star && n === 1 ? { star: s.star } : {}),
    ...(boss ? { boss, tough: SHORT } : {}),
  };
}

/** Its number among the twenty-one, and the other way round. */
export const GIGS = PLACES.length * NIGHTS.length;
export const gigNo = (g: Gig): number => PLACES.indexOf(g.place) * NIGHTS.length + g.night;
export const gigAt = (no: number): Gig => ({
  place: PLACES[Math.floor(no / NIGHTS.length)]!,
  night: (no % NIGHTS.length) as Night,
});
/** The same show is the same every time (but for what the one at the sling does to it). */
export const seedOf = (g: Gig): number => 4100 + gigNo(g) * 17;

/** What the audience would like to see: so many of what, and how many there have been. */
export function wishOf(g: Gig, mode: Mode): { id: WishId; goal: number } {
  const [id, n, mild] = showOf(g).wish;
  return { id, goal: mode === 'lett' ? mild : n };
}
export const wished = (g: Gig, w: World): number => {
  const { id, goal } = wishOf(g, w.mode);
  return Math.min(goal, WISHES[id](w));
};

/** What the paper has to go by: was it won, is every bun there still, and did they get to see what they had wished for? */
export interface Verdict {
  won: boolean;
  whole: boolean;
  wish: boolean;
  /** One to six. */ dice: number;
}
/** From this throw on it was a success. */
export const WON = 4;
/** Lost: as many as the act one came to (in Lett nobody has the heart). Won: four, and one more for each of the other two. */
export function verdict(g: Gig, w: World): Verdict {
  const won = w.state === 'clear' && w.act.n >= ACTS,
    whole = w.stolen === 0,
    wish = wished(g, w) >= wishOf(g, w.mode).goal;
  return {
    won,
    whole,
    wish,
    dice: won ? WON + Number(whole) + Number(wish) : Math.max(w.mode === 'lett' ? 3 : 1, Math.min(w.act.n, 3)),
  };
}

// ------------------------------------------------------------ the route

/** The best throw of each evening, in order (0: not played). */
export type Throws = readonly number[];
const at = (l: Throws, p: Place, k: Night): number => l[gigNo({ place: p, night: k })] ?? 0;
/** The best there is of several, evening by evening. */
export const bestOf = (l: readonly Throws[]): number[] =>
  Array.from({ length: GIGS }, (_, i) => Math.max(0, ...l.map((t) => t[i] ?? 0)));
/** They would like to see it at the next place once one evening has gone well at the one before. */
export const placeOpen = (l: Throws, p: Place): boolean => {
  const i = PLACES.indexOf(p);
  return i < 1 || NIGHTS.some((k) => at(l, PLACES[i - 1]!, k) >= WON);
};
/** Saturday comes after a Friday that went well, and Sunday after such a Saturday. */
export const nightOpen = (l: Throws, g: Gig): boolean =>
  placeOpen(l, g.place) && (g.night < 1 || at(l, g.place, (g.night - 1) as Night) >= WON);
/** Every evening there has gone well: the place gives away a sling of its own. */
export const conquered = (l: Throws, p: Place): boolean => NIGHTS.every((k) => at(l, p, k) >= WON);
/** … and a stamp of gold for three sixes. */
export const golden = (l: Throws, p: Place): boolean => NIGHTS.every((k) => at(l, p, k) >= 6);
/** Where to go from here: the next evening that is open (`all`: the best there is) and has not gone well yet in this way of playing
 *  (`own`), from this one on, and this one last; or the next that is not a six. */
export function onward(all: Throws, own: Throws, from: Gig): Gig | null {
  const no = gigNo(from),
    order = Array.from({ length: GIGS }, (_, i) => gigAt((no + 1 + i) % GIGS)).filter((g) => nightOpen(all, g)),
    below = (n: number): Gig | undefined => order.find((g) => at(own, g.place, g.night) < n);
  return below(WON) ?? below(6) ?? null;
}
/** The next stop: where it did not go well the last time, or on from there; and when all of it is gold, where one was last. */
export const heading = (all: Throws, own: Throws, last: Gig): Gig =>
  at(own, last.place, last.night) < WON && nightOpen(all, last) ? last : (onward(all, own, last) ?? last);
