import type { Colours, FaceName } from './puppet';
import type { Creature } from './models';
import type { SetName } from '../gfx/sets';

/** The colours somebody wears, and the sets where one would not see them. */
export interface Suit extends Colours {
  not?: SetName[];
}
/** Who is who. `suits` are the colours it can turn up in. */
export interface Role {
  no: string;
  en: string;
  suits: Suit[];
  size: number;
  /** Hits it takes, points it gives, and from which act it turns up. */
  hp: number;
  points: number;
  from: number;
  /** How fast it lowers itself (units a second in the first act). */
  pace: number;
  moods: FaceName[];
  /** What it sounds like: pitch and how much of a growl. */
  pitch: number;
  growl: number;
  /** Not one of the ensemble, but with a number of its own (the bosses since the king, and what they bring). */ guest?: boolean;
}

export const CAST: Record<Creature, Role> = {
  lodden: {
    no: 'Lodden',
    en: 'Shaggy',
    size: 1,
    hp: 1,
    points: 20,
    from: 1,
    pace: 0.55,
    moods: ['glad', 'smug', 'tease', 'laugh'],
    pitch: 1,
    growl: 0.35,
    suits: [
      { a: '#ff6f45', b: '#ffd9a0', c: '#7a2347', iris: '#2f9be0', not: ['skog'] },
      { a: '#2fa7e8', b: '#d6f3ff', c: '#27327e', iris: '#f08a1c', not: ['natt', 'slott', 'hav'] },
      { a: '#9bd029', b: '#f6ffbf', c: '#2f6a3a', iris: '#8a4be0' },
      { a: '#f25aa4', b: '#ffe0ee', c: '#6d2170', iris: '#22b28f' },
    ],
  },
  klump: {
    no: 'Klumpen',
    en: 'Lumpy',
    size: 1,
    hp: 2,
    points: 60,
    from: 2,
    pace: 0.38,
    moods: ['smug', 'angry', 'laugh', 'sleepy'],
    pitch: 0.55,
    growl: 0.9,
    suits: [
      { a: '#56b184', b: '#fff4e6', c: '#e8415a', iris: '#e8a020', brow: '#2c5a48', print: [3, 1, 7, 1] },
      {
        a: '#8f86c9',
        b: '#e9f7ff',
        c: '#2f8fd8',
        iris: '#d8a024',
        brow: '#463f77',
        print: [1, 1, 8, 1],
        not: ['natt', 'slott', 'hav'],
      },
    ],
  },
  prikk: {
    no: 'Prikken',
    en: 'Dot',
    size: 1.08,
    hp: 1,
    points: 15,
    from: 2,
    pace: 0.72,
    moods: ['glad', 'wow', 'laugh', 'tease'],
    pitch: 1.9,
    growl: 0.05,
    suits: [
      { a: '#ffc51f', b: '#fff0b8', c: '#e8552f', iris: '#2f9be0', not: ['skog'] },
      { a: '#46d3c0', b: '#e2fff6', c: '#c23a7a', iris: '#7a4be0', not: ['hav'] },
      { a: '#ff8fb8', b: '#fff0f4', c: '#7a3fc0', iris: '#2f9b5f', not: ['godteri'] },
    ],
  },
  blekk: {
    no: 'Blekka',
    en: 'Inky',
    size: 1.05,
    hp: 2,
    points: 70,
    from: 4,
    pace: 0.4,
    moods: ['smug', 'wow', 'glad'],
    pitch: 0.9,
    growl: 0.2,
    suits: [
      { a: '#8a5cf0', b: '#ffb7dc', c: '#5a2fb0', iris: '#ffb01f', brow: '#4b259a', not: ['natt'] },
      { a: '#f4647e', b: '#ffe3ae', c: '#a02a58', iris: '#2aa79a', brow: '#7c1c46', not: ['skog'] },
    ],
  },
  flaks: {
    no: 'Flaksa',
    en: 'Flap',
    size: 1.05,
    hp: 1,
    points: 40,
    from: 3,
    pace: 0.6,
    moods: ['laugh', 'tease', 'glad', 'wow'],
    pitch: 1.5,
    growl: 0.15,
    suits: [
      { a: '#e0407f', b: '#ffc2cf', c: '#5b2468', iris: '#39c1b0' },
      { a: '#5a55d8', b: '#cfd4ff', c: '#2b1c5e', iris: '#ff9a2a', not: ['natt'] },
    ],
  },
  gele: {
    no: 'Geléo',
    en: 'Jello',
    size: 1,
    hp: 1,
    points: 44,
    from: 3,
    pace: 0.45,
    moods: ['glad', 'wow', 'tease'],
    pitch: 0.8,
    growl: 0.1,
    suits: [
      { a: '#5fdc3a', b: '#d2ff9a', c: '#2f7f26', iris: '#e0567a' },
      { a: '#ff5a78', b: '#ffc0b8', c: '#a01f44', iris: '#2f9be0' },
    ],
  },
  abra: {
    no: 'Abra',
    en: 'Abra',
    size: 1,
    hp: 2,
    points: 90,
    from: 5,
    pace: 0.42,
    moods: ['smug', 'laugh', 'glad'],
    pitch: 1.15,
    growl: 0.1,
    suits: [
      { a: '#4f8fe8', b: '#cfe4ff', c: '#e23a4e', iris: '#e8a020', brow: '#1b1226', not: ['natt', 'slott', 'hav'] },
      { a: '#b9d94e', b: '#f4ffd2', c: '#8a35c8', iris: '#e8553a', brow: '#1b1226' },
    ],
  },
  slenga: {
    no: 'Slenga',
    en: 'Swinger',
    size: 1,
    hp: 2,
    points: 80,
    from: 4,
    pace: 0.46,
    moods: ['laugh', 'tease', 'glad'],
    pitch: 0.95,
    growl: 0.4,
    suits: [
      { a: '#17b3a6', b: '#ffdfb4', c: '#6b2f3f', iris: '#e8862a', brow: '#0f6a66', not: ['slott', 'hav'] },
      { a: '#f2a43a', b: '#fff0d2', c: '#6a2f1c', iris: '#2f9b8f', brow: '#8a4a10', not: ['skog'] },
    ],
  },
  dusk: {
    no: 'Fru Dusk',
    en: 'Mrs Fluff',
    size: 1,
    hp: 1,
    points: 50,
    from: 3,
    pace: 0.62,
    moods: ['smug', 'glad', 'wow'],
    pitch: 1.35,
    growl: 0,
    suits: [
      { a: '#ff93c0', b: '#fff6ee', c: '#b02f63', iris: '#3f8fd8', print: [2, 1, 9, 1], not: ['godteri'] },
      { a: '#8be6c6', b: '#fffaf0', c: '#c2386e', iris: '#8a4be0', print: [2, 1, 9, 1], not: ['hav'] },
    ],
  },
  kong: {
    no: 'Kong Rap',
    en: 'King Burp',
    size: 1.12,
    hp: 14,
    points: 500,
    from: 5,
    pace: 0.16,
    moods: ['angry', 'laugh', 'smug'],
    pitch: 0.4,
    growl: 1,
    suits: [{ a: '#7447d6', b: '#ffcf7a', c: '#3d1f72', iris: '#ff9a1f', brow: '#2c1258', not: ['natt'] }],
  },
  snorre: {
    guest: true,
    no: 'Dukkefører Snorre',
    en: 'Stringfellow',
    size: 1.16,
    hp: 21,
    points: 500,
    from: 10,
    pace: 0.16,
    moods: ['smug', 'glad', 'laugh'],
    pitch: 1.25,
    growl: 0.15,
    suits: [{ a: '#ff7a63', b: '#fff1d6', c: '#ffc02e', iris: '#2f9b8f', brow: '#1f1a3d', print: [6, 1, 42, 1] }],
  },
  dukke: {
    guest: true,
    no: 'Marionette',
    en: 'Marionette',
    size: 1.06,
    hp: 99,
    points: 120,
    from: 10,
    pace: 0.3,
    moods: ['glad', 'wow', 'shut'],
    pitch: 2.0,
    growl: 0,
    suits: [
      { a: '#f0b468', b: '#ef3f52', c: '#ffeec6', iris: '#5b3a26', brow: '#5a2f1c' },
      { a: '#f0b468', b: '#ffcf3a', c: '#ffeec6', iris: '#5b3a26', brow: '#5a2f1c' },
      { a: '#f0b468', b: '#2fb676', c: '#ffeec6', iris: '#5b3a26', brow: '#5a2f1c' },
      { a: '#f0b468', b: '#a866ee', c: '#ffeec6', iris: '#5b3a26', brow: '#5a2f1c' },
    ],
  },
  lusken: {
    guest: true,
    no: 'Skyggen Lusken',
    en: 'Skulk',
    size: 1.06,
    hp: 12,
    points: 500,
    from: 15,
    pace: 0.16,
    moods: ['smug', 'laugh', 'glad'],
    pitch: 1.7,
    growl: 0.1,
    suits: [{ a: '#cdb6f5', b: '#fff4fb', c: '#ff8fb4', iris: '#ffb01f', brow: '#5b3f8f' }],
  },
  pysen: {
    no: 'Pysen',
    en: 'Puff',
    size: 1,
    hp: 1,
    points: 60,
    from: 7,
    pace: 0.5,
    moods: ['smug', 'laugh', 'glad'],
    pitch: 1.05,
    growl: 0.1,
    suits: [
      {
        a: '#f2503f',
        b: '#fff1d8',
        c: '#2d6fd2',
        iris: '#2f9be0',
        brow: '#8c2020',
        print: [7, 1, 1, 0],
        not: ['skog'],
      },
      {
        a: '#1fb3c6',
        b: '#fff3c4',
        c: '#e8463c',
        iris: '#e8862a',
        brow: '#0f5c70',
        print: [7, 1, 1, 0],
        not: ['slott', 'hav'],
      },
    ],
  },
  eskil: {
    no: 'Eskil',
    en: 'Jack',
    size: 1,
    hp: 1,
    points: 90,
    from: 9,
    pace: 0.5,
    moods: ['tease', 'laugh', 'smug'],
    pitch: 1.3,
    growl: 0.4,
    suits: [
      { a: '#4ecbb4', b: '#7a3fc8', c: '#ff8a2e', iris: '#e8463c', brow: '#b04a10', not: ['hav'] },
      { a: '#ffcf4f', b: '#2f78d8', c: '#ef4470', iris: '#2f9b5f', brow: '#9c1f48', not: ['skog'] },
    ],
  },
  aria: {
    no: 'Aria',
    en: 'Aria',
    size: 1.06,
    hp: 2,
    points: 110,
    from: 11,
    pace: 0.4,
    moods: ['smug', 'glad', 'wow'],
    pitch: 1.6,
    growl: 0,
    suits: [
      { a: '#fff4ea', b: '#b3203f', c: '#ff8db4', iris: '#2f9be0', brow: '#fff4ea', not: ['hav'] },
      { a: '#544a78', b: '#129c96', c: '#ffcf4a', iris: '#ff9a2a', brow: '#d9cfff', not: ['natt'] },
    ],
  },
};

/** The ensemble: everybody the medal is about. */
export const ENSEMBLE = (Object.keys(CAST) as Creature[]).filter((k) => !CAST[k].guest);
/** Whoever has a place of their own on the page of the ensemble: the figures, and the three who stand on each other's shoulders. */
export type Member = Exclude<Creature, 'dukke'> | 'tower';
/** All of them, in the order one meets them, and the bosses last. */
export const TROUPE: readonly Member[] = [
  'lodden',
  'prikk',
  'klump',
  'gele',
  'flaks',
  'dusk',
  'blekk',
  'slenga',
  'abra',
  'pysen',
  'eskil',
  'aria',
  'tower',
  'kong',
  'snorre',
  'lusken',
];
/** The suits (by number) that show up well in a set (test/colours.mjs). */
export function wardrobe(kind: Creature, set: SetName): number[] {
  return CAST[kind].suits.flatMap((s, i) => (s.not?.includes(set) ? [] : [i]));
}
