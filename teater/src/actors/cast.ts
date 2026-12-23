import type { Colours, FaceName } from './puppet';
import type { Creature } from './models';

/** Who is who. `suits` are the colours it can turn up in. */
export interface Role {
  no: string; en: string;
  suits: Colours[];
  size: number;
  /** Hits it takes, points it gives, and from which act it turns up. */
  hp: number; points: number; from: number;
  /** How fast it lowers itself (units a second in the first act). */
  pace: number;
  moods: FaceName[];
  /** What it sounds like: pitch and how much of a growl. */
  pitch: number; growl: number;
}

export const CAST: Record<Creature, Role> = {
  lodden: { no: 'Lodden', en: 'Shaggy', size: 1, hp: 1, points: 10, from: 1, pace: 0.55, moods: ['glad', 'smug', 'tease', 'laugh'], pitch: 1, growl: 0.35,
    suits: [
      { a: '#ff6f45', b: '#ffd9a0', c: '#7a2347', iris: '#2f9be0' },
      { a: '#2fa7e8', b: '#d6f3ff', c: '#27327e', iris: '#f08a1c' },
      { a: '#9bd029', b: '#f6ffbf', c: '#2f6a3a', iris: '#8a4be0' },
      { a: '#f25aa4', b: '#ffe0ee', c: '#6d2170', iris: '#22b28f' },
    ] },
  klump: { no: 'Klumpen', en: 'Lumpy', size: 1, hp: 2, points: 30, from: 2, pace: 0.38, moods: ['smug', 'angry', 'laugh', 'sleepy'], pitch: 0.55, growl: 0.9,
    suits: [{ a: '#56b184', b: '#fff4e6', c: '#e8415a', iris: '#e8a020', brow: '#2c5a48', print: [3, 1, 7, 1] }, { a: '#8f86c9', b: '#e9f7ff', c: '#2f8fd8', iris: '#d8a024', brow: '#463f77', print: [1, 1, 8, 1] }] },
  prikk: { no: 'Prikken', en: 'Dot', size: 1.08, hp: 1, points: 8, from: 2, pace: 0.72, moods: ['glad', 'wow', 'laugh', 'tease'], pitch: 1.9, growl: 0.05,
    suits: [{ a: '#ffc51f', b: '#fff0b8', c: '#e8552f', iris: '#2f9be0' }, { a: '#46d3c0', b: '#e2fff6', c: '#c23a7a', iris: '#7a4be0' }, { a: '#ff8fb8', b: '#fff0f4', c: '#7a3fc0', iris: '#2f9b5f' }] },
  blekk: { no: 'Blekka', en: 'Inky', size: 1.05, hp: 2, points: 35, from: 4, pace: 0.40, moods: ['smug', 'wow', 'glad'], pitch: 0.9, growl: 0.2,
    suits: [{ a: '#8a5cf0', b: '#ffb7dc', c: '#5a2fb0', iris: '#ffb01f', brow: '#4b259a' }] },
  flaks: { no: 'Flaksa', en: 'Flap', size: 1.05, hp: 1, points: 20, from: 3, pace: 0.6, moods: ['laugh', 'tease', 'glad', 'wow'], pitch: 1.5, growl: 0.15,
    suits: [{ a: '#e0407f', b: '#ffc2cf', c: '#5b2468', iris: '#39c1b0' }, { a: '#5a55d8', b: '#cfd4ff', c: '#2b1c5e', iris: '#ff9a2a' }] },
  gele: { no: 'Geléo', en: 'Jello', size: 1, hp: 1, points: 22, from: 3, pace: 0.45, moods: ['glad', 'wow', 'tease'], pitch: 0.8, growl: 0.1,
    suits: [{ a: '#5fdc3a', b: '#d2ff9a', c: '#2f7f26', iris: '#e0567a' }, { a: '#ff5a78', b: '#ffc0b8', c: '#a01f44', iris: '#2f9be0' }] },
  abra: { no: 'Abra', en: 'Abra', size: 1, hp: 2, points: 45, from: 5, pace: 0.42, moods: ['smug', 'laugh', 'glad'], pitch: 1.15, growl: 0.1,
    suits: [{ a: '#4f8fe8', b: '#cfe4ff', c: '#e23a4e', iris: '#e8a020', brow: '#1b1226' }] },
  slenga: { no: 'Slenga', en: 'Swinger', size: 1, hp: 2, points: 40, from: 4, pace: 0.46, moods: ['laugh', 'tease', 'glad'], pitch: 0.95, growl: 0.4,
    suits: [{ a: '#17b3a6', b: '#ffdfb4', c: '#6b2f3f', iris: '#e8862a', brow: '#0f6a66' }] },
  dusk: { no: 'Fru Dusk', en: 'Mrs Fluff', size: 1, hp: 1, points: 25, from: 3, pace: 0.62, moods: ['smug', 'glad', 'wow'], pitch: 1.35, growl: 0,
    suits: [{ a: '#ff93c0', b: '#fff6ee', c: '#b02f63', iris: '#3f8fd8', print: [2, 1, 9, 1] }] },
  kong: { no: 'Kong Rap', en: 'King Burp', size: 1.12, hp: 14, points: 250, from: 5, pace: 0.16, moods: ['angry', 'laugh', 'smug'], pitch: 0.4, growl: 1,
    suits: [{ a: '#7447d6', b: '#ffcf7a', c: '#3d1f72', iris: '#ff9a1f', brow: '#2c1258' }] },
};
