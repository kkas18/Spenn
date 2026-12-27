import { clamp, Dice, lerp } from '../core/math';
import { CAST, Member } from '../actors/cast';
import type { Creature } from '../actors/models';
import {
  calm,
  FIRM,
  ground,
  type Hold,
  inertia,
  loose,
  meet,
  reach,
  sail,
  SOFT,
  type Stuff,
  STUFF,
  tied,
} from './body';
import {
  type Boss,
  boss,
  bossOf,
  cast,
  doll,
  hangs,
  isBoss,
  lower,
  perch,
  play,
  prize,
  strength,
  struck,
  sweep,
  WORTH,
} from './bosses';
import { interrupt, knock, shoulders, shut, sings, stride, stroll, strolls, TEMPO, unbox } from './floor';
import {
  creep,
  decoy,
  dies,
  dummy,
  flagged,
  flop,
  flutter,
  foiled,
  hauled,
  pitiless,
  plain,
  pleads,
  scheme,
  screened,
  sinks,
  swoon,
  outed,
  tear,
  ticks,
  unmask,
} from './tricks';
import { NEAR } from './lusken';
import { HELP_LEVEL, kit, LEAD_LEVEL } from './day';
import { Act, canDare, type Cue, depth, heads, setOf, stage, twists, write } from './director';
import {
  CALM,
  FANS,
  CRACK,
  FROST,
  HEAT,
  ICY,
  isTreat,
  noPerks,
  PERK_IDS,
  PERKS,
  QUICK,
  REACH,
  SPLASH,
  TIGHT,
  TREAT,
  TREAT_IDS,
} from './perks';
import {
  BACK,
  BRIDGE,
  EDGE,
  EYE,
  G,
  HILL,
  LANES,
  LEVER,
  PLATE,
  ROWS,
  RUSH,
  SIDE,
  SLING,
  STEP,
  tie,
  TOP,
  TRAP,
  wide,
  WING,
} from './place';
import {
  apart,
  COOKS,
  DISH_IDS,
  fan,
  girth,
  has,
  inDish,
  isDish,
  large,
  often,
  type Raw,
  RAWS,
  RECIPES,
  spice,
  spread,
  stout,
} from './recipes';
import { mild, packed, type PackId } from './start';
import { boast, ENTERS, prance, type Rogue, rogue } from './thief';
import { ACTS, billOf, bossAt, type Gig, seedOf, setAt, showOf, twistAt } from './tour';
import { revue, room, SALVO, SHOW, SINGED, SPARK, Turn } from './revue';
import type {
  DishId,
  Actor,
  Ev,
  Food,
  Gag,
  Label,
  Mode,
  Offer,
  PerkId,
  Rope,
  RuseKind,
  Scenery,
  Shot,
  Thing,
  Twist,
} from './types';

export { BACK, EYE, HILL, PLATE, SLING, STEP, TOP };
/** When nothing weighs anything those that are hit fall up; ropes swing slowly and far, food flies nearly straight, and
 *  one hops where one meant to run. */
const UP = -4.6,
  FLOAT = 5.2,
  GLIDE = 6,
  SINK = 5,
  MOON = 8,
  BEHIND = HILL + 0.4;
/** A hit has the sling ready the moment it lands. Without one it takes this long from the shot; and so near the end of
 *  the wait a shot is remembered, and goes as soon as it can (seconds). */
const LOAD = 1.15,
  LOAD_EASY = 0.34,
  KEEP = 0.35;
/** So many hits in a row bring a golden tomato: it takes two, goes through what they hold up, and bursts over those
 *  around (metres). */
export const ROW = 10,
  GILT = 1.3;
/** So many in a row for each step up in what everything is worth, and the most it comes to. */
const STAIR = 5,
  TOPS = 5;
/** What the audience gives for a hit: more for every one in a row, up to so many. What a miss costs. And how much more
 *  easily it is pleased until it has seen a showtime (when a miss costs nothing either). */
const CLAP = 0.6,
  WARM = 0.1,
  HOTTEST = 12,
  SIGH = 0.035,
  EAGER = 2.8;
/** Where somebody is who sails from side to side under an umbrella. */
const adrift = (a: Actor): number => clamp(a.b + Math.sin(a.a * 0.95) * 0.95, -2.6 * wide(a.z), 2.6 * wide(a.z));
/** Nobody is thrown up faster than this (m/s) by whom he falls on, or one would never see him again. */
const TOSS = 9.5;
/** So fast somebody goes up who was lying there and is not dead (m/s). */
const HOP = 6.6;
/** And for knocking down somebody who has surrendered. */
const SHAME = 0.12;
/** How much of its applause it has left so many acts after a showtime (in the same act: the first of these). */
const REST = [0.15, 0.5, 1, 1.5];
/** What some of them do before anything else. */
const DEBUT: Partial<Record<Creature, Gag>> = { dusk: 'shield', klump: 'nap', pysen: 'swell' };
/** So long the air lasts once the stopper is out (seconds), and how fast it takes him about. */
export const AIR = 1.25;
const JET = 7.4;
/** From this act on those on the floor get quicker too, for ever: so much with every act. */
const HASTE = { from: 15, each: 0.045 };
/** How much the sling helps: how far beside somebody, or beside a rope, still is on it (metres); how much of the way to its middle the
 *  food goes then; and how near one that was knocked off must pass to be led into somebody. */
const AIM: Record<Mode, { slack: number; rope: number; mid: number; line: number; help: number }> = {
  vanlig: { slack: 0.3, rope: 0.27, mid: 0.35, line: 0.4, help: 0.4 },
  lett: { slack: 0.62, rope: 0.42, mid: 0.8, line: 0.9, help: 1.1 },
  vrien: { slack: 0.22, rope: 0.23, mid: 0.25, line: 0.3, help: 0.2 },
};
/** How much speed it takes to lose the grip: when one swings into another, and when one comes falling (m/s). */
const LOSE = 3.6,
  GRIP = 1.4;
/** So near each other (in parts of what they are wide and high together) they touch: fur gives way a little. */
const TOUCH = 0.82;
/** What a tomato has with it when it gets there (its weight times its speed), and what it weighs, with Lodden as one. */
const PUNCH = 7,
  JUICE = 0.25;
/** So long after they touched the floor they sit up at the latest, and so long after it they are fetched (seconds). */
const SIT = 1.1,
  STAY = 1.35;
/** So long the lamps are on before they go out, and the most buns there is room for on the plate as a prize. */
const DARK_AT = 1.1,
  FULL = 6;
/** How wide a light the player has in the dark. */
export const BEAM = 1.7;
/** With so many about, those who fall and lie there included, the rest wait in the wings: a phone has to draw them all. */
const CROWD = 32;
/** How far the wind takes the sight (metres, at its hardest), how hard it bends the way of the food, and how it pulls at the ropes. */
const DRIFT = 1.8,
  BEND = 5,
  PULL = 4.6;
/** Who comes in by the door goes on tiptoe (so fast, next to running) until the buns are no further off than this (metres), and
 *  so far behind each other when there are several of them. */
const SLY = { v: 0.42, near: 1.5, gap: 0.62, z: 0.55 };
/** On tour. The ship: how far it leans at the most (radians; more for every evening, and for every act), how long a wave is, how
 *  long it takes to get going (seconds), and how much of it one feels on foot. */
const SEA = { lean: 0.085, night: 0.02, act: 0.012, T: 5.8, in: 3, feet: 3.2 },
  /** The belt with the buns: how far it goes to each side (metres), how fast (m/s), and how long it stands there (seconds). */
  BELT = { far: 1.3, v: 0.5, rest: 0.9, mild: 0.6 },
  /** The lever: how long the trapdoors stay open, and how long after that before it works again (seconds). */
  DROP = { open: 1.3, rest: 3.4 },
  /** In Lett the storm is a breeze, and the lamp in the mine is a big one. */ BREEZE = 0.5,
  LANTERN = 1.5;
/** Where one can hide behind the hill and still be seen from the seats (the gong stands to the right). */
const HIDES = [-2.35, -1.25, -0.15, 0.9];

/** Half width, half height, feet below the middle. */
export const BODY: Record<Creature, [number, number, number]> = {
  lodden: [0.6, 0.62, 0.95],
  klump: [0.76, 0.84, 1.1],
  prikk: [0.32, 0.36, 0.52],
  blekk: [0.52, 0.56, 0.95],
  flaks: [0.42, 0.42, 0.54],
  gele: [0.56, 0.58, 0.62],
  abra: [0.36, 0.74, 1.0],
  slenga: [0.46, 0.52, 0.76],
  dusk: [0.46, 0.55, 1.13],
  kong: [1.28, 1.3, 1.72],
  snorre: [0.46, 0.98, 1.26],
  dukke: [0.36, 0.6, 0.8],
  lusken: [0.42, 0.46, 0.6],
  pysen: [0.6, 0.58, 0.78],
  eskil: [0.54, 0.55, 0.67],
  aria: [0.46, 1.12, 1.28],
};
const GAGS: Record<Creature, Gag[]> = {
  lodden: ['wave', 'tease', 'butt', 'laugh', 'swing', 'sniff', 'strain', 'hic', 'jig', 'yawn'],
  klump: ['nap', 'laugh', 'butt', 'strain', 'yawn', 'strain'],
  prikk: ['wave', 'laugh', 'swing', 'hic', 'jig'],
  blekk: ['wave', 'laugh', 'hic', 'sniff', 'jig'],
  flaks: ['tease', 'laugh'],
  gele: ['wave', 'laugh', 'swing', 'hic', 'strain', 'jig'],
  abra: ['wave', 'laugh', 'sniff', 'yawn'],
  slenga: ['tease', 'laugh', 'wave', 'jig', 'strain', 'sniff'],
  dusk: ['shield', 'wave', 'shield', 'yawn'],
  kong: ['laugh'],
  snorre: ['laugh'],
  dukke: ['wave'],
  lusken: ['laugh'],
  pysen: ['swell', 'laugh', 'swell', 'wave'],
  eskil: [],
  aria: [],
};
/** How long each lasts (seconds; the others 1.2 to 1.9), and what face goes with it (the others keep the one they have). */
const LASTS: Partial<Record<Gag, number>> = {
    nap: 2.6,
    shield: 1.7,
    swell: 1.7,
    swing: 2.4,
    sniff: 1.05,
    strain: 0.75,
    hic: 0.62,
    yawn: 1.5,
    jig: 2.3,
  },
  LOOKS: Partial<Record<Gag, Actor['face']>> = {
    tease: 'tease',
    laugh: 'laugh',
    nap: 'sleepy',
    wave: 'glad',
    swing: 'laugh',
    shield: 'smug',
    swell: 'blow',
    butt: 'smug',
    sniff: 'wow',
    strain: 'shut',
    hic: 'wow',
    yawn: 'sleepy',
    jig: 'glad',
  };
/** So long somebody has to take aim at it before it hides behind its own hands, and how often it does; how often one hiccup
 *  brings another, and how often a yawn does; and how often Abra leaves himself behind in cardboard. */
const HIDE = { after: 0.95, often: 0.55, for: 1.1 },
  HICS = 0.68,
  YAWNS = 0.75,
  COPY = { often: 0.6, for: 4.2 },
  /** So long has cardboard hung there before one can be said to have seen that it is nothing else. */ SEEN = 2;
/** `kg`: how hard it pushes, with a tomato as one. */
export const FOOD: Record<Food, { r: number; dmg: number; kg: number }> = {
  tomat: { r: 0.24, dmg: 1, kg: 1 },
  cherry: { r: 0.14, dmg: 1, kg: 0.5 },
  pai: { r: 0.27, dmg: 1, kg: 1.1 },
  iskrem: { r: 0.24, dmg: 1, kg: 0.9 },
  melon: { r: 0.5, dmg: 2, kg: 3 },
  chili: { r: 0.18, dmg: 1, kg: 0.8 },
  rakett: { r: 0.2, dmg: 1, kg: 1.2 },
  gull: { r: 0.27, dmg: 2, kg: 1.6 },
  puffs: { r: 0.16, dmg: 1, kg: 0.6 },
  scoops: { r: 0.16, dmg: 1, kg: 0.6 },
  salad: { r: 0.24, dmg: 2, kg: 1.6 },
  salsa: { r: 0.15, dmg: 1, kg: 0.5 },
  icecake: { r: 0.27, dmg: 1, kg: 1.2 },
  roll: { r: 0.42, dmg: 2, kg: 2.4 },
  pizza: { r: 0.3, dmg: 1, kg: 1 },
  sorbet: { r: 0.48, dmg: 2, kg: 2.8 },
  alaska: { r: 0.24, dmg: 1, kg: 0.9 },
  grill: { r: 0.5, dmg: 2, kg: 3 },
};
/** Which of the special ones goes first when several have waited for the same time. */
const HEAVIEST: readonly Raw[] = ['melon', 'chili', 'ice', 'pie', 'cherry'];
/** What they weigh, with Lodden as one. */
export const MASS: Record<Creature, number> = {
  lodden: 1,
  klump: 2.4,
  prikk: 0.5,
  blekk: 1.2,
  flaks: 0.55,
  gele: 0.9,
  abra: 0.85,
  slenga: 0.95,
  dusk: 0.7,
  kong: 9,
  snorre: 9,
  dukke: 0.6,
  lusken: 0.6,
  pysen: 0.6,
  eskil: 1.3,
  aria: 1.1,
};
const mass = (a: Actor): number => MASS[a.kind] * (a.small ? 0.4 : 1);
/** The speed it gets from food that stays on it. */
const gift = (a: Actor, kg: number): number => (PUNCH * kg) / (mass(a) + JUICE * kg);
/** How it begins to turn when it is hit there: the further from the middle the faster, and the big ones slowly. */
const twirl = (a: Actor, hx: number, hy: number, kg: number): number => {
  const x = a.x - SLING.x,
    y = a.y - SLING.y,
    far = Math.hypot(x, y, a.z - SLING.z);
  return clamp((0.6 * PUNCH * kg * (hx * a.rx * y - hy * a.ry * x)) / far / inertia(a, mass(a)), -11, 11);
};
/** The speed at which it falls no faster (m/s): much weight for its width falls fast, wings and skirts hold it back,
 *  and of Pysen there is nothing left but the skin. */
const LAG: Partial<Record<Creature, number>> = { flaks: 0.7, dusk: 0.75, aria: 0.85 },
  fastest = (a: Actor): number =>
    a.kind === 'pysen' || dummy(a) ? 3.2 : 20 * Math.sqrt((mass(a) * 0.6) / a.rx) * (LAG[a.kind] ?? 1);
const SPOT = { x: 0, y: 0 };
/** What falls that is nobody: its weight, half its width and height (in parts of its size), what it is made of, and how
 *  fast it falls at most. */
const LOOSE: Partial<Record<Thing['kind'], { kg: number; wide: number; high: number; of: Stuff; top: number }>> = {
  sekk: { kg: 3, wide: 0.8, high: 0.9, of: { spring: 0.04, rub: 0.9 }, top: 24 },
  panne: { kg: 0.5, wide: 1.1, high: 0.6, of: { spring: 0.5, rub: 0.3 }, top: 19 },
  krone: { kg: 0.7, wide: 1, high: 0.6, of: { spring: 0.42, rub: 0.4 }, top: 19 },
  lue: { kg: 0.1, wide: 1, high: 0.5, of: { spring: 0.1, rub: 0.7 }, top: 6 },
};
/** Of rubber, or of cloth on ribs: what falls on it is thrown up again. */
const LID = { spring: 0.45, rub: 0.3 },
  CANOPY = { spring: 0.75, rub: 0.2 };
/** Makes the floor shake when it falls. (Lusken is a boss, but nothing of him is heavy.) */
const heavy = (a: Actor): boolean => (a.kind === 'klump' && !dummy(a)) || (a.boss && a.kind !== 'lusken');
/** How much of a rope can be shot off: so far up from the hands of whoever holds it. */
export const FREE = 1.5;
/** A doll hangs in a whole bundle of threads, and they can be shot off anywhere: so far to the side of the middle one. */
const BUNDLE = 0.3,
  bare = (a: Actor): number => (a.doll ? 9 : FREE);
/** What those of the bosses who wear something have on their heads, and lose. */
const HATS: Partial<Record<Creature, Thing['kind']>> = { kong: 'krone', snorre: 'lue' };
/** How somebody sets off when it has lost its grip, and into whom it flies and when (0: nobody). */
export interface Flight {
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  to: number;
  T: number;
}

export interface Snapshot {
  v: 1;
  mode: Mode;
  act: number;
  score: number;
  plate: number;
  perks: Record<PerkId, number>;
  seed: number;
  hits: number;
  shots: number;
  kos: number;
  bestStreak: number;
  time: number;
  /** Not in runs saved before v9.0 was finished. */ applause?: number;
  /** Since v9.1: which run it is (missions count from a run on), the day it belongs to (0: none), and what has been counted. */ no?: number;
  day?: number;
  tally?: Partial<Tally>;
  /** Since v10: is it for somebody who has played before (a quicker beginning)? And golden tomatoes not thrown yet. */ brisk?: boolean;
  gold?: number;
  /** Since v9.2: was the act to come asked for harder, and is there a sign to choose before it? */ dared?: boolean;
  pick?: boolean;
  /** Since v12: the act it began with, if that was not the first. */ from?: number;
  /** Since v12.2: what has been stirred together, and what comes straight from the stove. */ dishes?: DishId[];
  hot?: DishId;
  /** Who got away with a bun in the act before, and will be back with it. */ rogue?: Rogue;
}

/** What is counted in a run for the sake of missions and medals. It never changes how the run goes. */
export interface Tally {
  /** Felled in the back row, hit in the mouth, knocked over by others, and hit once more while falling. */ far: number;
  mouth: number;
  knock: number;
  air: number;
  /** The most in one chain (with the one that began it), and the most hits on one and the same before it landed. */ most: number;
  high: number;
  /** Buns saved, sandbags on heads, ropes shot off, showtimes, acts with every bun kept. */ saved: number;
  bag: number;
  rope: number;
  shows: number;
  clean: number;
  /** Kings beaten, burps stopped. */ kings: number;
  gulps: number;
  /** Shots that were aimed (not in showtime), and those of them that hit nothing. */ aimed: number;
  missed: number;
  /** Golden tomatoes. */ gold: number;
  /** Tricks that were seen through. */ wise: number;
  /** Sent through a trapdoor (only on tour). */ trap: number;
  /** Buns won back from whoever had got away with them. */ nabbed: number;
}
export const noTally = (): Tally => ({
  far: 0,
  mouth: 0,
  knock: 0,
  air: 0,
  most: 0,
  high: 0,
  saved: 0,
  bag: 0,
  rope: 0,
  shows: 0,
  clean: 0,
  kings: 0,
  gulps: 0,
  aimed: 0,
  missed: 0,
  gold: 0,
  wise: 0,
  trap: 0,
  nabbed: 0,
});

export class World {
  time = 0;
  tick = 0;
  actTime = 0;
  state: 'idle' | 'play' | 'clear' | 'over' = 'idle';
  actors: Actor[] = [];
  shots: Shot[] = [];
  things: Thing[] = [];
  events: Ev[] = [];
  act: Act = { n: 0, cues: [], cap: 0, boss: false, pinata: false, twist: [], dared: false };
  plate = 3;
  score = 0;
  streak = 0;
  bestStreak = 0;
  applause = 0;
  show = 0;
  perks = noPerks();
  hits = 0;
  shotsFired = 0;
  kos = 0;
  stolen = 0;
  shows = 0;
  /** In which act the last one was. */ private showAt = 0;
  /** The numbers still to come in this showtime, and what it has brought so far. */
  private turns: Turn[] = [];
  private bill = { n: 0, score: 0 };
  /** What the rockets may still take from a boss in this showtime. */ private singe = 0;
  /** Golden tomatoes that have been earned and not thrown yet. */ private gold = 0;
  /** For the missions and medals; which run this is, and the day it is the challenge of (0: an ordinary one). */
  tally = noTally();
  no = 0;
  day = 0;
  /** Who has been sent off since somebody last asked, and how many of each. */ felled = new Map<Member, number>();
  /** The same for the tricks that have been seen through. */ wise = new Map<RuseKind, number>();
  private had = 0;
  aim = { on: false, x: 0, y: 4 };
  aimId = 0;
  reload = 0;
  private wantShot = false;
  private since: Record<string, number> = {};
  /** What the cook has stirred together of what there is, and what is in the book already. */ dishes: DishId[] = [];
  book: readonly DishId[] = [];
  /** Straight from the stove: it lies in the sling when the curtain goes up. */ private hot: DishId | null = null;
  /** Did the last one that landed hit anything? */ private good = true;
  private twice = 0;
  private echo: { t: number; x: number; y: number; not: number } | null = null;
  next: Food = 'tomat';
  after: Food = 'tomat';
  /** The player asked to have the next act harder. */ dared = false;
  /** Somebody who has played before: the first acts lose no time. */ brisk = false;
  /** The act it began with: a later one for those who are in a hurry (start.ts). */ from = 1;
  /** The show on tour that this is, if it is one (tour.ts). */ gig: Gig | null = null;
  /** Only there: how far the ship leans (radians; to the right: more than 0); where the buns are, and how fast they are on their
   *  way to the right; and how long the trapdoors stay open still, how long until the lever works again, and how many have gone down. */
  heel = 0;
  readonly buns = { x: PLATE.x, v: 0 };
  readonly hatch = { open: 0, rest: 0, n: 0 };
  private wave = 0;
  private track = { to: 1, wait: 0 };
  /** How hard it blows (-1 .. 1, more than 0 to the right). In the dark the player holds the lamp: where it points on the play's own plane, and how wide it is. */
  wind = 0;
  readonly beam = { x: 0, y: 4.6, r: BEAM };
  private gale = { to: 0, t: 1.4, side: 1 };
  private bolt = { t: 5, wait: 0, id: 0 };
  private black = false;
  private held = 0;
  private sweep = 0;
  /** Somebody has put the lamps out, and out they stay until he is beaten. */ gloom = false;
  /** While it is above nought everybody has their hands over their ears. */
  hush = 0;
  private gongRest = 0;
  /** Is there singing? Then nobody dawdles. */ private song = false;
  private quiet = 0;
  /** Who got away with a bun last, and how long it can keep that to itself in this act. */ rogue: Rogue | null = null;
  private boastIn = 0;
  private cueT = 0;
  private pinataAt = 0;
  /** In front of the closed curtain nothing happens by itself; food can still
   *  be thrown, and `meets` may stop it (a sign, a letter, a nose). */
  lobby = false;
  meets: ((s: Shot) => boolean) | null = null;
  met = new Set<Creature | 'tower'>();
  /** Where the audience's eye is just now, and what is painted; whoever shows the play says so. */
  readonly eye = { x: 0, y: EYE.y, z: EYE.z };
  scenery: Scenery | null = null;
  readonly dice: Dice;
  private ids = 1;
  private left = 0;

  constructor(
    public seed: number,
    public mode: Mode = 'vanlig',
  ) {
    this.dice = new Dice(seed);
    this.plate = this.served;
  }

  /** How many buns there are when the evening begins. */
  private get served(): number {
    return this.mode === 'lett' ? 5 : 3;
  }
  /** The challenge of a day: the date decides who comes, what the signs offer and what one starts with. */
  static of(day: number, mode: Mode = 'vanlig'): World {
    const w = new World(day, mode),
      k = kit(day);
    w.day = day;
    w.perks[k.lead] = LEAD_LEVEL;
    w.perks[k.help] = HELP_LEVEL;
    return w;
  }

  /** A show on tour: the same for everybody, every time. */
  static on(gig: Gig, mode: Mode = 'vanlig'): World {
    const w = new World(seedOf(gig), mode);
    w.gig = gig;
    for (const [k, n] of Object.entries(showOf(gig).kit)) w.perks[mild(k as PerkId, mode)] += n;
    return w;
  }
  /** The play from a later act on, with a bag that has been packed for it. */
  static hurry(from: number, bag: PackId, seed: number, mode: Mode = 'vanlig'): World {
    const w = new World(seed, mode);
    w.from = from;
    for (const [k, n] of packed(bag, from, mode)) w.perks[k] = n;
    return w;
  }

  // ------------------------------------------------------------ what is on

  /** What is painted behind this act, whose it is (null: nobody's, for he is no boss), and what is wrong with it. On tour the place decides. */
  setFor(n: number): ReturnType<typeof setOf> | ReturnType<typeof setAt> {
    return this.gig ? setAt(this.gig, n) : setOf(n);
  }
  bossFor(n: number): Boss | null {
    return this.gig ? bossAt(this.gig, n) : isBoss(n) ? bossOf(n) : null;
  }
  twistsFor(n: number): readonly Twist[] {
    return this.gig ? twistAt(this.gig) : twists(n, this.seed, this.mode, this.dared);
  }
  /** Can one ask to have it harder? */
  daresFor(n: number): boolean {
    return !this.gig && canDare(n, this.mode);
  }
  /** Is this the last act there is? (The play itself has no last act.) */
  get last(): boolean {
    return !!this.gig && this.act.n >= ACTS;
  }
  /** As hard as which act of the play it is. */
  get like(): number {
    return this.act.as ?? this.act.n;
  }

  // ------------------------------------------------------------ the run

  begin(n: number): void {
    this.dice.seed(this.seed * 7919 + n * 104729);
    this.lobby = false;
    this.meets = null;
    const twist = this.twistsFor(n);
    this.act = this.gig
      ? stage(n, billOf(this.gig, n), this.dice, this.mode, twist)
      : write(n, this.dice, this.mode, twist, this.dared, this.brisk);
    this.settle();
    this.wind = 0;
    this.black = this.gloom = false;
    this.held = 0;
    this.sweep = 0;
    this.beam.x = 0;
    this.beam.y = 4.6;
    this.beam.r = BEAM * (this.gig && this.mode === 'lett' ? LANTERN : 1);
    this.actors = [];
    this.shots = [];
    this.things = [];
    this.state = 'play';
    this.cueT = 0.4;
    this.quiet = 0;
    this.hush = 0;
    this.gongRest = 0;
    this.actTime = 0;
    this.echo = null;
    this.reload = 0;
    // What is owed lies ready in the sling and beside it. (First what the cook has just made.)
    if (this.hot) {
      this.next = this.hot;
      this.since[this.hot] = 0;
      this.hot = null;
    }
    if (this.next === 'tomat') this.next = this.owed();
    if (this.after === 'tomat') this.after = this.owed();
    this.had = this.plate;
    this.boastIn = lerp(...ENTERS, new Dice(this.seed * 131 + n * 7).f());
    for (const s of [1, -1]) this.things.push(this.thing('sekk', 2.28 * s, 6.12, -0.35, 0.44));
    this.things.push(this.thing('gong', 2.03, 1.21, -0.75, 0.54));
    if (twist.includes('hatch')) this.things.push(this.thing('spak', LEVER.x, LEVER.y, LEVER.z, LEVER.r));
    this.pinataAt = this.act.pinata ? this.dice.f(8, 15) : Infinity;
    if (this.act.twist.includes('storm')) {
      this.gale = { to: 0, t: 1.4, side: this.dice.sign() };
      this.bolt = { t: this.dice.f(4.5, 7), wait: 0, id: 0 };
    }
    this.ev({ t: 'act', n });
  }
  /** The time in front of the curtain. The applause is kept: it takes more than one act to light all the lamps. */
  idle(): void {
    this.settle();
    this.wind = 0;
    this.black = this.gloom = false;
    this.lobby = true;
    this.state = 'play';
    this.actors = [];
    this.shots = [];
    this.things = [];
    this.reload = 0;
    this.echo = null;
    this.show = 0;
    this.gold += Number(this.next === 'gull') + Number(this.after === 'gull');
    this.next = this.hot ?? 'tomat';
    this.after = 'tomat';
    this.aim.on = false;
  }
  /** The ship lies still, the buns are where they should be, and the trapdoors are shut. */
  private settle(): void {
    this.heel = this.wave = 0;
    this.buns.x = PLATE.x;
    this.buns.v = 0;
    this.hatch.open = this.hatch.rest = this.hatch.n = 0;
    this.track = { to: this.act.n % 2 ? 1 : -1, wait: BELT.rest * 1.5 };
  }
  save(): Snapshot {
    return {
      v: 1,
      mode: this.mode,
      act: this.act.n,
      score: this.score,
      plate: this.plate,
      perks: { ...this.perks },
      seed: this.seed,
      hits: this.hits,
      shots: this.shotsFired,
      kos: this.kos,
      bestStreak: this.bestStreak,
      time: this.time,
      applause: Math.round(this.applause * 1000) / 1000,
      no: this.no,
      day: this.day,
      tally: { ...this.tally },
      ...(this.dared ? { dared: true } : {}),
      ...(this.brisk ? { brisk: true } : {}),
      ...(this.gold ? { gold: this.gold } : {}),
      ...(this.from > 1 ? { from: this.from } : {}),
      ...(this.dishes.length ? { dishes: [...this.dishes] } : {}),
      ...(this.hot ? { hot: this.hot } : {}),
      ...(this.rogue ? { rogue: { ...this.rogue } } : {}),
    };
  }
  static load(s: Snapshot): World {
    const w = new World(s.seed, s.mode);
    w.score = s.score;
    w.plate = s.plate;
    w.perks = { ...noPerks(), ...s.perks };
    w.hits = s.hits;
    w.shotsFired = s.shots;
    w.kos = s.kos;
    w.bestStreak = s.bestStreak;
    w.time = s.time;
    w.applause = clamp(Number(s.applause) || 0);
    w.act.n = s.act;
    w.no = s.no ?? 0;
    w.day = s.day ?? 0;
    w.tally = { ...noTally(), ...s.tally };
    w.shows = w.tally.shows;
    w.dared = s.dared === true;
    w.brisk = s.brisk === true;
    w.gold = clamp(Number(s.gold) || 0, 0, 4);
    w.from = s.from ?? 1;
    w.dishes = [...(s.dishes ?? [])];
    w.hot = s.hot ?? null;
    w.rogue = s.rogue ?? null;
    return w;
  }
  /** Is every bun that was there when the act began there still? */
  get whole(): boolean {
    return this.plate >= this.had;
  }

  /** Is there no room for another bun? */
  get full(): boolean {
    return this.plate >= FULL;
  }

  /** Is it dark on the stage just now? In showtime every lamp in the house is lit. */
  get dark(): boolean {
    return (
      (this.gloom || (this.act.twist.includes('dark') && this.actTime > DARK_AT)) &&
      !this.lobby &&
      this.state === 'play' &&
      this.show <= 0
    );
  }
  /** Where the sight really is: a storm takes it along. */
  get sight(): { x: number; y: number } {
    // (In Lett one puts a finger on them, and there it stays.)
    return { x: this.aim.x + (this.lobby || this.mode === 'lett' ? 0 : this.wind * DRIFT), y: this.aim.y };
  }
  /** How hard the wind bends the way of what is thrown now (or the sea, when the whole theatre leans). */
  get bend(): number {
    return this.lobby ? 0 : this.wind * BEND + this.downhill;
  }
  /** On a floor that leans everything that is let go of falls a little to the side. */
  private get downhill(): number {
    return this.heel ? this.down * Math.sin(this.heel) : 0;
  }
  /** How ready the lever is (0: just pulled, 1: it works again). */
  get lever(): number {
    return this.hatch.open > 0 ? 0 : 1 - this.hatch.rest / DROP.rest;
  }
  /** How much faster than on level ground one gets this way (to the right: dx more than 0). Slower, if it is uphill. */
  slope(dx: number): number {
    return this.heel ? clamp(1 + this.heel * SEA.feet * Math.sign(dx), 0.4, 1.6) : 1;
  }
  /** Is everything as light as air tonight? */
  get moon(): boolean {
    return !this.lobby && this.act.twist.includes('moon');
  }
  /** How hard food is pulled down on its way, and those who have been hit. */
  get pull(): number {
    return this.moon ? GLIDE : G;
  }
  private get down(): number {
    return this.moon ? UP : G;
  }
  /** Does the lamp fall on it? */
  lights(a: Actor): boolean {
    return a.phase === 'shade' ? this.inLamp(a, NEAR * this.beam.r) : this.inLamp(a, this.beam.r + a.rx * 0.4);
  }
  /** Is this place no further than so from the middle of the lamp's light, as it looks from the seats? */
  inLamp(o: { x: number; y: number; z: number }, r: number): boolean {
    return this.dark && this.gap(o, this.beam.x, this.beam.y, 0) < r;
  }

  /** Three to choose from (never one that is full; when there are too few left, something for the next act instead). */
  offer(): Offer[] {
    const dish = this.recipe(),
      out: Offer[] = dish ? [...this.upgrades().slice(0, 2), dish] : this.upgrades(),
      n = this.act.n;
    for (let i = 0; out.length < 3; i++) out.push(TREAT_IDS[(n + i) % TREAT_IDS.length]!);
    return out;
  }
  /** What the cook suggests: two kinds of food that are not in any dish yet, stirred together; if there is a choice, something
   *  nobody has tasted. (In the challenge of the day it is the same for everybody who has the same.) */
  private recipe(): DishId | null {
    const loose = this.loose,
      can = DISH_IDS.filter((k) => RECIPES[k].every((s) => loose.includes(s))),
      d = new Dice(this.seed * 53 + this.act.n * 389);
    if (!can.length || !d.chance(COOKS)) return null;
    const fresh = this.day ? [] : can.filter((k) => !this.book.includes(k));
    return d.pick(fresh.length ? fresh : can);
  }
  /** The kinds of special food that still come by themselves. */
  private get loose(): Raw[] {
    return RAWS.filter((s) => this.perks[s] > 0 && !inDish(s, this.dishes));
  }
  private upgrades(): PerkId[] {
    const d = new Dice(this.seed * 31 + this.act.n * 977),
      room = (k: PerkId): boolean =>
        this.perks[k] < PERKS[k].max &&
        !(k === 'bun' && this.plate >= (this.mode === 'lett' ? 6 : 5)) &&
        !(k === 'nose' && this.mode === 'lett'),
      out: PerkId[] = []; // in Lett the food finds its way as it is
    // In the challenge of the day all twelve are put in order before anybody looks at what this player has: the signs are the same for everybody, but for those that are full.
    const pool = this.day ? [...PERK_IDS] : PERK_IDS.filter(room),
      most = this.day ? pool.length : 3;
    while (out.length < most && pool.length) {
      let r = d.f(pool.reduce((s, k) => s + this.want(k), 0)),
        i = 0;
      while (i < pool.length - 1 && (r -= this.want(pool[i]!)) > 0) i++;
      out.push(...pool.splice(i, 1));
    }
    return out.filter(room).slice(0, 3);
  }
  private want(k: PerkId): number {
    return PERKS[k].weight * (this.day ? 1 : (k === 'bun' && this.plate <= 1 ? 3 : 1) * (this.perks[k] > 0 ? 1.25 : 1));
  }
  take(k: Offer): void {
    if (isTreat(k)) {
      if (k === 'gilt') this.gold += TREAT.gilt;
      if (k === 'clap') this.applause = Math.min(0.95, this.applause + TREAT.clap);
      if (k === 'purse') this.score += TREAT.purse * this.act.n;
      return;
    }
    if (isDish(k)) {
      this.dishes.push(k);
      this.hot = this.next = k;
      return;
    }
    this.perks[k]++;
    if (k === 'bun') {
      this.plate++;
      this.ev({ t: 'bun' });
    }
  }

  get mult(): number {
    return Math.min(TOPS, 1 + Math.floor(this.streak / STAIR));
  }
  /** How long until the sling is ready again if nothing is hit. (In Lett, and in front of the curtain, no longer than ever.) */
  get wait(): number {
    if (this.show > 0) return SALVO;
    return (this.mode === 'lett' || this.lobby ? LOAD_EASY : LOAD) * QUICK ** this.perks.quick;
  }
  /** How long food is in the air on its way to something this far off. */
  flight(d: number): number {
    return (0.3 + d * 0.0175) * TIGHT ** this.perks.quick;
  }
  /** How slowly the world goes while somebody takes aim. */
  get calm(): number {
    return this.aim.on && this.show <= 0 ? CALM[this.perks.calm]! : 1;
  }
  /** (For the bosses too, as are the others below that are not private.) */
  ev(e: Ev): void {
    this.events.push(e);
  }
  drain(): Ev[] {
    const e = this.events;
    this.events = [];
    return e;
  }
  find(id: number): Actor | undefined {
    return this.actors.find((a) => a.id === id);
  }

  update(dt: number): void {
    this.left = Math.min(this.left + dt, 0.1);
    while (this.left >= STEP) {
      this.left -= STEP;
      this.step(STEP);
    }
  }

  // ------------------------------------------------------------ aiming and shooting

  /** What the sight (a point at z 0) rests on, seen from the seats. */
  pick(x: number, y: number, slack = AIM[this.mode].slack): Actor | null {
    let best: Actor | null = null,
      bd = Infinity;
    const e = this.eye;
    for (const a of this.actors) {
      if (!this.solid(a) || this.behind(a)) continue;
      const s = e.z / (e.z - a.z),
        px = e.x + (a.x - e.x) * s - x,
        py = e.y + (a.y - e.y) * s - y,
        k = a.doll && this.mode !== 'lett' ? 0.06 : slack,
        d = Math.hypot(px / (a.rx * s + k), py / (a.ry * s + k));
      if (d >= 1) continue;
      // Who stands in front hides the others.
      const v = d - (a.bun ? 0.3 : 0) - (Math.hypot(px / (a.rx * s), py / (a.ry * s)) < 0.9 ? 0.5 + a.z * 0.06 : 0);
      if (v < bd) {
        bd = v;
        best = a;
      }
    }
    return best;
  }
  /** Can be aimed at and hit. */
  solid(a: Actor): boolean {
    return (
      a.id > 0 &&
      a.phase !== 'bridge' &&
      a.phase !== 'shade' &&
      a.doll?.job !== 'come' &&
      a.phase !== 'down' &&
      a.phase !== 'exit' &&
      a.y < 9.9 &&
      !((a.phase === 'stroll' || a.phase === 'creep' || a.phase === 'prance' || a.sly) && Math.abs(a.x) > SIDE + 0.2) &&
      !(a.ruse && (a.ruse.now === 'climb' || (dummy(a) && a.phase !== 'hang'))) &&
      !(a.phase === 'peek' && a.y < 0.3) &&
      !(a.phase === 'over' && a.t < a.b)
    );
  }
  private at(x: number, y: number, z: number): [number, number, number] {
    const e = this.eye,
      k = (e.z - z) / e.z;
    return [e.x + (x - e.x) * k, e.y + (y - e.y) * k, z];
  }
  /** Where something seems to be on the play's own plane. */
  private front(o: { x: number; y: number; z: number }): [number, number] {
    const e = this.eye,
      k = e.z / (e.z - o.z);
    return [e.x + (o.x - e.x) * k, e.y + (o.y - e.y) * k];
  }
  /** Does somebody look at it: is the sight on it, or no further beside it than so? */
  watched(a: Actor, near: number): boolean {
    const S = this.sight;
    return this.aim.on && this.show <= 0 && !this.lobby && this.gap(a, S.x, S.y, 0) < a.rx + near;
  }
  /** How far something is from (x, y) at the depth z, as it looks from the seats. */
  private gap(o: { x: number; y: number; z: number }, x: number, y: number, z: number): number {
    const e = this.eye,
      k = (e.z - z) / (e.z - o.z);
    return Math.hypot(e.x + (o.x - e.x) * k - x, e.y + (o.y - e.y) * k - y);
  }

  /** The rope just above somebody's hands that the sight rests on. Those that share it hang below each other: `who` is the uppermost. */
  private line(x: number, y: number): { who: Actor; x: number; y: number } | null {
    let best: { who: Actor; x: number; y: number } | null = null,
      bd = AIM[this.mode].rope;
    for (const a of this.actors) {
      if (!this.top(a) || this.behind(a)) continue;
      const p = this.at(x, y, a.z),
        R = a.rope!,
        up = tie(R) - p[1],
        free = (R.len - a.off) * Math.cos(R.th) - up,
        at = R.ax + Math.tan(R.th) * up,
        d = Math.abs(p[0] - at) - (a.doll ? BUNDLE * 0.65 : 0);
      if (up > 0 && free > 0.04 && free < bare(a) && d < bd) {
        bd = d;
        best = { who: a, x: at, y: p[1] };
      }
    }
    return best;
  }
  /** Holds on to a rope with nobody between it and the ceiling. */
  private top(a: Actor): boolean {
    return (
      a.phase === 'hang' &&
      !!a.rope &&
      !a.boss &&
      !a.ko &&
      a.id > 0 &&
      a.doll?.job !== 'come' &&
      !this.actors.some((o) => o !== a && o.rope === a.rope && o.off > a.off && o.phase === 'hang')
    );
  }

  /** Where food goes that is let go with the sight here: a place, who is aimed at (0: nobody), and whose rope. */
  target(x: number, y: number): [number, number, number, number, number] {
    if (this.lobby) return [...this.at(x, y, 1.7), 0, 0];
    const a = this.pick(x, y);
    // In Lett it is enough to tap a doll: it is its threads that are meant.
    if (a?.doll && this.mode === 'lett' && this.top(a)) {
      const R = a.rope!,
        end = tie(R) - Math.cos(R.th) * R.len,
        at = clamp(this.at(x, y, a.z)[1], end + 0.4, tie(R) - 0.3);
      return [R.ax + Math.tan(R.th) * (tie(R) - at), at, a.z, 0, a.id];
    }
    if (a) {
      const p = this.at(x, y, a.z),
        m = AIM[this.mode].mid;
      return [lerp(p[0], a.x, m), lerp(p[1], a.y, m), a.z, a.id, 0];
    }
    const l = this.line(x, y);
    if (l) return [lerp(this.at(x, y, l.who.z)[0], l.x, AIM[this.mode].line), l.y, l.who.z, 0, l.who.id];
    for (const t of this.things)
      if (t.state === 'rest' || t.state === 'in') {
        const p = this.at(x, y, t.z);
        if (Math.hypot(p[0] - t.x, p[1] - t.y) < t.r + 0.25)
          return [lerp(p[0], t.x, 0.5), lerp(p[1], t.y, 0.5), t.z, 0, 0];
      }
    // Up at Snorre's: it goes where one points, whatever good that does.
    const up = this.actors.find((o) => o.phase === 'bridge' && !o.ko);
    if (up) {
      const p = this.at(x, y, BRIDGE.z);
      if (Math.abs(p[0]) < BRIDGE.wide && p[1] > BRIDGE.low + up.plot!.y) return [...p, 0, 0];
    }
    // Nobody there: what is painted behind, or the floor in front of it.
    const e = this.eye,
      far = this.scenery?.depth(x, y) ?? BACK,
      k = e.y / Math.max(e.y - y, 0.1),
      z = e.z - e.z * k;
    return z > far ? [e.x + (x - e.x) * k, 0, z, 0, 0] : [...this.at(x, y, far), 0, 0];
  }

  /** Where somebody goes when it is knocked off: away from the side that was
   *  hit (hx, hy: how far from its middle, in half widths and heights), and
   *  the further the lighter it is. If that takes it nearly into somebody,
   *  it does: rows further in or out are no hindrance. No dice, and `vow` is
   *  whom the sight showed: what one sees is what happens. */
  course(a: Actor, hx: number, hy: number, kg: number, vow = 0): Flight {
    const J = Math.min(8.5, gift(a, kg)),
      low = a.y - a.foot < 0.4,
      g = this.down,
      lean = this.downhill,
      vx = clamp(a.vx * 0.35, -2, 2) - hx * J,
      // (The sling is further down than they are: food always has something upwards with it.)
      f: Flight = {
        vx,
        vy: (low ? 5 : 0.43 * J) * (g < 0 ? 0.5 : 1) - hy * J * 0.6,
        vz: a.z > -1 ? -2.2 : a.z > -3 ? 0.7 : 2.8,
        spin: twirl(a, hx, hy, kg) - vx * 0.4,
        to: 0,
        T: 0,
      };
    const help = AIM[this.show > 0 ? 'lett' : this.mode].help;
    let best = Infinity,
      off = 0;
    const v = vow ? this.find(vow) : undefined;
    if (v && v !== a && !v.ko && this.solid(v) && Math.abs(v.x - a.x) < 4.5 && v.y < a.y + 1.5) {
      f.to = v.id;
      f.T = clamp(0.22 + Math.hypot(v.x - a.x, v.y - a.y) * 0.085, 0.25, 0.7);
      off = 1;
    } else
      for (const o of this.actors) {
        if (o === a || o.ko || o.boss || o.doll || o.loot || o.phase === 'peek' || !this.solid(o)) continue;
        for (let t = 0.1; t < 1.1; t += 0.04) {
          const y = a.y + f.vy * t - (g * t * t) / 2;
          if (y < 0.4 || y > 9.6) break;
          if (Math.abs(o.z - a.z) / t > 9) continue;
          const d =
              Math.hypot(
                (a.x + f.vx * t + (lean * t * t) / 2 - o.x - o.vx * t * 0.6) / (a.rx + o.rx),
                (y - o.y - Math.min(0, o.vy) * t * 0.6) / (a.ry + o.ry),
              ) - 0.7,
            k = t * 0.6 + Math.max(0, d);
          if (d < help && k < best) {
            best = k;
            off = d;
            f.to = o.id;
            f.T = t;
          }
        }
      }
    const o = f.to ? this.find(f.to) : undefined;
    if (!o) return f;
    if (off > 0) {
      const T = (f.T = Math.max(0.2, f.T));
      f.vx = clamp((o.x + o.vx * T * 0.6 - a.x) / T - (lean * T) / 2, -9, 9);
      f.vy = clamp((o.y + Math.min(0, o.vy) * T * 0.6 - a.y) / T + (g * T) / 2, -9, 9);
    }
    f.vz = (o.z - a.z) / f.T;
    return f;
  }
  /** What would happen if it was let go just now: who would fall, and its way from there. Null when nobody would. */
  omen(): { who: Actor; f: Flight } | null {
    if (this.lobby || this.state !== 'play' || this.show > 0) return null;
    const S = this.sight,
      [tx, ty, tz, id] = this.target(S.x, S.y),
      a = id ? this.find(id) : undefined;
    if (!a || a.ko || a.boss || a.pan || a.gag === 'shield' || shut(a) || (a.kind === 'gele' && !a.small)) return null;
    // Nor does it say anything about one with a trick up its sleeve: whoever has an eye for that has seen through it.
    if (!plain(a)) return null;
    const F = FOOD[this.next],
      r = F.r * girth(this.next, this.perks);
    if (a.hp - F.dmg - (a.frozen > 0 ? 1 : 0) > 0) return null;
    // Where it will be by the time the food is there.
    const T = this.flight(Math.hypot(tx - SLING.x, ty - SLING.y, tz - SLING.z)),
      home = this.homing('tomat'),
      p = this.at(S.x, S.y, a.z),
      off = (at: number, v: number, half: number): number => (at - v * T * (1 - home)) / half;
    const hx = this.mode === 'lett' ? (p[0] - a.x) / a.rx : off(tx - a.x, a.vx, a.rx),
      hy = this.mode === 'lett' ? (p[1] - a.y) / a.ry : off(ty - a.y, a.vy, a.ry);
    if (this.mode !== 'lett' && Math.hypot(hx / (1 + r / a.rx), hy / (1 + r / a.ry)) > 1) return null;
    return { who: a, f: this.course(a, clamp(hx, -1, 1), clamp(hy, -1, 1), F.kg) };
  }
  private homing(food: Food): number {
    return food === 'rakett' ? 1 : Math.max(this.mode === 'lett' ? 0.6 : 0, [0, 0.5, 0.8, 1][this.perks.nose]!);
  }

  /** Lets go. If the sling is not ready it goes as soon as it is. */
  release(): boolean {
    if (this.state !== 'play') return false;
    if (this.reload > 0) {
      this.wantShot = this.reload < KEEP;
      if (!this.wantShot) this.ev({ t: 'dry' });
      return false;
    }
    const S = this.sight;
    this.held = 1.3;
    this.fire(S.x, S.y);
    return true;
  }
  private fire(x: number, y: number): void {
    const [tx, ty, tz, prey, cut] = this.target(x, y),
      food: Food = this.show > 0 ? 'rakett' : this.next,
      vow = this.omen();
    this.reload = this.wait;
    this.shotsFired++;
    this.wantShot = false;
    if (this.show <= 0) {
      if (!this.lobby) this.tally.aimed++;
      this.next = this.after;
      this.after = this.draw();
      const n = PERKS.twice.every![this.perks.twice - 1];
      if (this.perks.twice && this.good && ++this.twice >= n!) {
        this.twice = 0;
        this.echo = { t: 0.13, x, y, not: prey || cut };
      }
    }
    const all = fan(food, this.perks),
      a = this.mode === 'lett' && prey ? this.find(prey) : undefined,
      p = this.at(x, y, tz),
      crew = { n: all.length, hit: false };
    for (const [f, up] of all) {
      const mid = !f && !up,
        s = this.launch(
          food,
          SLING.x,
          SLING.y,
          SLING.z,
          tx + f * apart(food) * wide(tz),
          ty + up,
          tz,
          mid ? prey : 0,
          prey > 0 || cut > 0,
        );
      s.crew = crew;
      if (a && mid) s.lean = [clamp((p[0] - a.x) / a.rx, -1, 1), clamp((p[1] - a.y) / a.ry, -1, 1)];
      if (vow?.f.to && mid) s.vow = [vow.who.id, vow.f.to];
      if (cut && mid) s.cut = cut;
    }
    if (food === 'rakett') this.salvo(x, y, prey);
  }
  /** A rocket never goes alone: one to each side of it, to somebody else if there is anybody. */
  private salvo(x: number, y: number, prey: number): void {
    const not = [prey, ...this.actors.filter((a) => a.boss).map((a) => a.id)];
    for (const side of [-1, 1]) {
      const o = this.nearest(clamp(x + side * 1.2, -2.6, 2.6), y, 0, 4.5, not),
        [tx, ty, tz] = o ? [o.x, o.y, o.z] : [clamp(x + side * 1.3, -2.6, 2.6), y + 0.3, -1.5];
      if (o) not.push(o.id);
      this.launch('rakett', SLING.x, SLING.y, SLING.z, tx, ty, tz, o?.id ?? 0, !!o);
    }
  }
  /** What the sling throws by itself: it goes for whoever is nearest to the one that was aimed at, and counts as no miss. */
  private gift(x: number, y: number, not: number): void {
    const o = this.lobby ? null : this.nearest(x, y, 0, 5, [not]),
      [tx, ty, tz] = o ? [o.x, o.y, o.z] : this.target(x, y),
      s = this.launch('tomat', SLING.x, SLING.y, SLING.z, tx, ty, tz, o?.id ?? 0, !!o);
    if (o) s.home = 1;
  }
  private launch(
    food: Food,
    x: number,
    y: number,
    z: number,
    tx: number,
    ty: number,
    tz: number,
    prey: number,
    aimed: boolean,
  ): Shot {
    const T = this.flight(Math.hypot(tx - x, ty - y, tz - z)) * (large(food) ? 1.12 : 1),
      f = FOOD[food],
      p = this.perks,
      ax = food === 'rakett' ? 0 : this.bend;
    const s: Shot = {
      id: this.ids++,
      food,
      x,
      y,
      z,
      vx: (tx - x) / T - (ax * T) / 2,
      ax,
      vy: (ty - y) / T + (this.pull * T) / 2,
      vz: (tz - z) / T,
      t: 0,
      r: f.r * girth(food, p),
      dmg: f.dmg,
      pierce: has(food, 'melon') ? 99 : 0,
      bounce: has(food, 'melon') || food === 'rakett' ? 0 : p.bounce,
      home: this.homing(food),
      prey,
      hit: [],
      over: aimed ? tz + 0.9 : 99,
      to: aimed ? tz - 0.4 : tz + 0.05,
    };
    this.shots.push(s);
    this.ev({ t: 'shoot', id: s.id, food, tx, ty, tz });
    return s;
  }
  /** A golden one, if there is one still to come. */
  private owed(): Food {
    return this.gold > 0 && this.gold-- ? 'gull' : 'tomat';
  }
  /** The next in the crate: a special one if its turn has come. It is hits that bring them: after a miss there is only more of the same. */
  private draw(): Food {
    const gilt = this.owed();
    if (gilt === 'gull') return gilt;
    let best: Raw | DishId | null = null,
      over = -1;
    const loose = this.loose;
    for (const k of [...this.dishes, ...HEAVIEST.filter((s) => loose.includes(s))]) {
      const n = often(k, this.perks),
        c = (this.since[k] = (this.since[k] ?? n - 2) + (this.good ? 1 : 0));
      if (c >= n && c - n > over) {
        over = c - n;
        best = k;
      }
    }
    if (!best) return 'tomat';
    this.since[best] = 0;
    return isDish(best) ? best : PERKS[best].food!;
  }

  // ------------------------------------------------------------ one step

  private step(h: number): void {
    this.tick++;
    if (this.state === 'idle') return;
    this.time += h;
    this.actTime += h;
    this.reload = Math.max(0, this.reload - h);
    this.hush = Math.max(0, this.hush - h);
    this.gongRest = Math.max(0, this.gongRest - h);
    if (this.reload <= 0 && this.wantShot) {
      const S = this.sight;
      this.held = 1.3;
      this.fire(S.x, S.y);
    }
    if (this.echo && (this.echo.t -= h) <= 0) {
      const e = this.echo;
      this.echo = null;
      if (this.state === 'play') this.gift(e.x, e.y, e.not);
    }
    if (this.show > 0) {
      this.show -= h;
      if (this.show <= 0) this.curtsy();
      else this.dance();
    } else if (this.state === 'play' && !this.lobby) this.applause = Math.max(0, this.applause - h * 0.006);
    if (!this.lobby) this.weather(h);
    if (this.gig && !this.lobby) this.travel(h);
    const S = this.sight,
      p = this.state === 'play' ? this.pick(S.x, S.y) : null;
    this.aimId = this.aim.on && p ? p.id : 0;
    if (this.state === 'play' && !this.lobby) this.direct(h);
    this.song = this.actors.some((a) => sings(a) && !this.still(a));
    for (const a of this.actors) this.move(a, h);
    for (const s of this.shots) this.fly(s, h);
    for (const t of this.things) this.drop(t, h);
    this.bump();
    this.clash();
    this.jostle(h);
    this.actors = this.actors.filter((a) => a.id > 0);
    this.shots = this.shots.filter((s) => s.id > 0);
    this.things = this.things.filter((t) => t.state !== 'gone');
    if (this.state === 'play' && !this.lobby) this.judge(h);
  }

  // ------------------------------------------------------------ what goes wrong

  /** The dark, the lamp in it, the wind and the lightning. */
  private weather(h: number): void {
    const dark = this.dark,
      B = this.beam,
      d = this.dice;
    if (dark !== this.black) {
      this.black = dark;
      this.ev({ t: 'dark', on: dark });
    }
    // The lamp goes where one aims, stays there a little, and looks about by itself when nobody does. (In Lett it finds Lusken by itself.)
    this.held = this.aim.on ? 0.9 : Math.max(0, this.held - h);
    const S = this.sight;
    if (this.held > 0) {
      if (this.aim.on || this.held > 1.2) {
        const k = 1 - Math.exp(-18 * h);
        B.x += (S.x - B.x) * k;
        B.y += (S.y - B.y) * k;
      }
    } else {
      this.sweep += h;
      const k = 1 - Math.exp(-1.6 * h),
        l = this.mode === 'lett' ? this.actors.find((a) => a.phase === 'shade') : undefined,
        [x, y] = l ? this.front(l) : [Math.sin(this.sweep * 0.8) * 1.6, 4.5 + Math.sin(this.sweep * 1.13 + 1) * 2.4];
      B.x += (x - B.x) * k;
      B.y += (y - B.y) * k;
    }
    if (!this.act.twist.includes('storm') || this.state !== 'play') {
      this.wind += -this.wind * (1 - Math.exp(-3 * h));
      return;
    }
    // It comes in gusts, now from one side and now from the other, with a breath in between.
    const G = this.gale;
    if ((G.t -= h) <= 0) {
      if (G.to) {
        G.to = 0;
        G.t = d.f(0.8, 1.7);
      } else {
        G.side = d.chance(0.75) ? -G.side : G.side;
        G.to = G.side * d.f(0.62, 1) * (this.mode === 'lett' ? BREEZE : 1);
        G.t = d.f(1.7, 2.8);
      }
      this.ev({ t: 'gust', to: G.to });
    }
    this.wind += (G.to * (1 + 0.14 * Math.sin(this.time * 7)) - this.wind) * (1 - Math.exp(-2.6 * h));
    // Lightning likes saucepans.
    const L = this.bolt;
    if (L.wait > 0) {
      if ((L.wait -= h) <= 0) this.smite(L.id);
      return;
    }
    if (this.show > 0 || (L.t -= h) > 0) return;
    L.t = d.f(6, 9.5);
    L.wait = 1.0;
    const l = this.actors.filter((a) => a.pan && this.tall(a));
    L.id = l.length ? d.pick(l).id : 0;
    this.ev({ t: 'static', id: L.id });
  }
  private tall(a: Actor): boolean {
    return a.phase === 'hang' && !a.ko && a.y < 8.2 && a.y > 1.8;
  }
  private smite(id: number): void {
    const a = this.find(id),
      hit = a && a.pan && this.tall(a) ? a : null;
    this.hush = Math.max(this.hush, 0.45);
    this.ev({
      t: 'bolt',
      id: hit ? hit.id : 0,
      x: hit ? hit.x : this.dice.f(-2.4, 2.4),
      y: hit ? hit.y + hit.ry : 0,
      z: hit ? hit.z : -6.5,
    });
    if (!hit) return;
    hit.pan = false;
    hit.hp = 0;
    hit.hurt = 0;
    this.points(hit, 'zap', 1.5);
    this.please(0.03);
    this.topple(hit, 0, 0, { vx: hit.vx * 0.35, vy: 0, vz: 0, spin: this.dice.sign() * 0.8, to: 0, T: 0 });
    hit.gape = 0.5;
  }

  // ------------------------------------------------------------ what there is about the places on tour

  /** The sea under the ferry, the belt in the factory, the trapdoors in the village hall. */
  private travel(h: number): void {
    const on = this.act.twist,
      going = this.state === 'play';
    if (on.includes('sea')) {
      const was = this.wave,
        A = SEA.lean + SEA.night * this.gig!.night + SEA.act * (this.act.n - 1);
      this.wave += (h * Math.PI * 2) / SEA.T;
      // (When it is over the sea falls calm.)
      const to = going ? A * Math.sin(this.wave) * Math.min(1, this.actTime / SEA.in) : 0;
      this.heel = going ? to : this.heel * Math.exp(-2.4 * h);
      if (going && Math.cos(was) * Math.cos(this.wave) < 0)
        this.ev({ t: 'roll', to: Math.sin(this.wave) > 0 ? -1 : 1 });
    }
    if (on.includes('belt')) {
      const B = this.buns,
        K = this.track;
      if (!going) B.v = 0;
      else if (K.wait > 0) {
        if ((K.wait -= h) <= 0) {
          B.v = K.to * BELT.v * (this.mode === 'lett' ? BELT.mild : 1);
          this.ev({ t: 'belt', to: K.to });
        }
      } else {
        B.x += B.v * h;
        if (B.x * K.to >= BELT.far) {
          B.x = BELT.far * K.to;
          B.v = 0;
          K.to = -K.to;
          K.wait = BELT.rest;
          this.ev({ t: 'belt', to: 0 });
        }
      }
    }
    const H = this.hatch;
    if (H.open > 0) {
      for (const a of this.actors) if (this.below(a)) this.sink(a);
      if ((H.open -= h) <= 0) {
        H.open = H.n = 0;
        this.ev({ t: 'hatch', on: false });
      }
    } else H.rest = Math.max(0, H.rest - h);
  }
  /** Is there nothing under its feet but a trapdoor? */
  private below(a: Actor): boolean {
    if (a.ko || a.id < 0 || a.boss || Math.abs(Math.abs(a.x - this.buns.x) - TRAP.x) > TRAP.wide) return false;
    if (a.z < TRAP.from || a.z > TRAP.to) return false;
    switch (a.phase) {
      case 'run':
      case 'grab':
      case 'flee':
      case 'land':
      case 'creep':
      case 'stroll':
      case 'prance':
        return a.y - a.foot < 0.15;
      case 'hop':
        return a.y - a.foot < 0.08 && a.vy <= 0;
      case 'swoon':
        return a.ruse?.now !== 'drop';
      default:
        return false;
    }
  }
  /** Down it goes. The bun it had, it lets go of. */
  private sink(a: Actor): void {
    const n = ++this.hatch.n;
    this.tally.trap++;
    a.hp = 0;
    a.ko = true;
    a.gag = null;
    a.held = null;
    if (a.ruse) foiled(a, false);
    if (a.bun) this.free(a);
    // (The one shot was a good one, however many it was good for.)
    if (n < 2) this.hitOk(0.045);
    else this.please(0.025);
    this.points(a, 'trap', 1 + n * 0.5, n > 1 ? n : undefined);
    this.downed(a);
    a.phase = 'exit';
    a.exit = 'trap';
    a.t = 0;
    a.vx = a.vy = a.vz = 0;
    a.face = 'wow';
    this.ev({ t: 'sink', id: a.id });
    if (a.tower) this.collapse(a, n);
  }

  /** How many there still are to shoot at, on the stage and behind it. */
  private get more(): number {
    return this.act.cues.reduce((n, c) => n + heads(c), 0) + this.actors.filter((a) => !a.ko).length;
  }

  private judge(h: number): void {
    const held = this.actors.some((a) => a.bun || a.phase === 'grab');
    if (this.plate <= 0 && !held) {
      this.state = 'over';
      this.ev({ t: 'over' });
      for (const a of this.actors) if (this.solid(a) && !dummy(a)) this.setGag(a, 'laugh', 9);
      return;
    }
    // Over as soon as nobody is left who can do any harm: those already hit fall, see stars and are fetched while the applause begins.
    const busy =
      this.show > 0 ||
      this.act.cues.some((c) => heads(c) > 0) ||
      this.actors.some((a) => !a.ko || a.bun || (a.boss && a.phase !== 'exit'));
    this.quiet = busy ? 0 : this.quiet + h;
    if (!busy) this.fold();
    if (this.quiet > 0.9) {
      this.state = 'clear';
      const won = !this.act.dared || !this.whole ? null : this.full ? 'bonus' : 'bun';
      if (this.whole) this.tally.clean++;
      if (won === 'bun') {
        this.plate++;
        this.ev({ t: 'bun' });
      }
      this.dared = false;
      this.ev({ t: 'clear', n: this.act.n, won });
    }
  }

  /** Whatever is of cardboard comes down: there is nobody left to laugh at whoever is taken in by it. (If it has hung there for a while,
   *  somebody has seen what it is.) */
  private fold(): void {
    for (const a of this.actors) if (dummy(a) && a.phase === 'hang') (a.ruse!.t > SEEN ? outed : tear)(this, a, 0);
  }

  // ------------------------------------------------------------ who comes on

  private direct(h: number): void {
    const act = this.act,
      on = this.actors.filter(
        (a) => a.phase !== 'down' && a.phase !== 'exit' && !a.ko && !a.small && !a.doll && !decoy(a) && !a.loot,
      ).length;
    // Whoever got away with a bun cannot wait to show it off. (Not when a boss is on: he does not share his stage.)
    const r = this.rogue;
    if (r && r.act < act.n && !act.boss && this.show <= 0 && (this.boastIn -= h) <= 0) this.gloat(r);
    if (this.actTime > this.pinataAt && this.show <= 0) {
      this.pinataAt = Infinity;
      const t = this.thing('pinata', this.dice.sign() * 1.35, 10.6, 0.1, 0.44);
      t.state = 'in';
      t.hp = 3;
      this.things.push(t);
    }
    if (!act.cues.length || this.show > 0) return;
    const c = act.cues[0]!;
    if ((on >= act.cap || this.actors.length > CROWD) && !boss(c.kind)) return;
    // An empty stage is filled at once.
    this.cueT -= h * (on === 0 ? 6 : on === 1 && !act.boss ? 1.7 : 1);
    if (this.cueT > 0) return;
    act.cues.shift();
    if (c.tower) this.stack(c.x);
    else if (c.peek) this.hide(c.kind, c.x);
    else if (c.ruse) this.plot(c, c.ruse);
    else if (c.door) this.door(c);
    else this.enter(c.kind, c.x, c.n, c.row);
    if (act.cues.length) this.cueT = act.cues[0]!.gap;
  }
  /** There it is again, with the bun on its head. */
  private gloat(r: Rogue): void {
    this.rogue = null;
    const a = this.make(r.kind, 0, 0, r.small);
    boast(a, r);
    this.actors.push(a);
    this.ev({ t: 'enter', id: a.id, first: false });
    this.ev({ t: 'loot', id: a.id, now: 'in', n: 0 });
  }
  /** In by the door, one after the other. */
  private door(c: Cue): void {
    const side = c.x < 0 ? -1 : 1;
    for (let i = 0; i < c.n; i++) {
      const a = this.make(c.kind, c.x, 0);
      a.pan = false;
      a.phase = 'run';
      a.sly = true;
      a.side = side;
      a.x = (WING + i * SLY.gap) * side;
      a.y = a.foot;
      a.z = SLY.z + this.dice.f(-0.2, 0.2);
      a.umbrella = false;
      this.actors.push(a);
      const first = !this.met.has(c.kind);
      this.met.add(c.kind);
      this.ev({ t: 'enter', id: a.id, first: first && !i });
    }
  }
  /** Somebody comes on with something up its sleeve. */
  private plot(c: Cue, ruse: RuseKind): void {
    const a = this.make(c.kind, c.x, c.row);
    scheme(a, ruse);
    if (a.phase === 'hang') {
      a.rope = this.hang(c.kind, c.x);
      a.rush = 8.3;
      a.nextGag = this.dice.f(1.6, 3.6);
      this.hangAt(a);
    }
    this.actors.push(a);
    const first = ruse !== 'card' && !this.met.has(c.kind);
    if (first) this.met.add(c.kind);
    this.ev({ t: 'enter', id: a.id, first });
  }

  /** All the lamps are lit. */
  private party(): void {
    this.show = SHOW;
    this.shows++;
    this.showAt = this.act.n;
    this.tally.shows++;
    this.turns = revue(this.seed + this.shows * 17, this.like);
    this.bill = { n: 0, score: 0 };
    this.singe = SINGED * (this.actors.find((a) => a.boss)?.max ?? 0);
    this.ev({ t: 'show', on: true });
    for (const a of this.actors) if (!a.ruse || a.ruse.now === 'wait') a.gag = null;
    this.fold();
  }
  /** What showtime takes from a boss: a little at a time, by rockets or by those who tumble into him, and all in all no more than a part of him. */
  private scorch(n: number): number {
    const d = Math.min(n * SPARK, this.singe);
    this.singe -= d;
    return d;
  }
  /** The next number comes on when it is time, and rockets go for as long as one points. */
  private dance(): void {
    const q = this.turns[0];
    if (q && q.t <= SHOW - this.show) {
      const on = this.actors.filter((a) => !a.ko).length;
      if (room(on, this.actors.length, q.n)) {
        this.turns.shift();
        this.enter(q.kind, q.x, q.n, q.row, q.y);
      }
    }
    if (this.aim.on && this.reload <= 0 && this.state === 'play') {
      const S = this.sight;
      this.fire(S.x, S.y);
    }
  }
  /** The show is over. Those who only came to dance are gone in a puff. */
  private curtsy(): void {
    this.show = 0;
    this.applause = 0;
    this.turns = [];
    for (const a of this.actors) {
      if (!a.extra || a.ko) continue;
      a.ko = true;
      a.phase = 'exit';
      a.exit = 'poof';
      a.rope = null;
      a.t = 0;
      a.vx = a.vy = a.vz = 0;
      this.ev({ t: 'exit', id: a.id });
    }
    this.ev({ t: 'show', on: false, ...this.bill });
    // The fans can count: there were more buns than that, and somebody has brought one.
    if (this.perks.fans && this.plate < this.served && this.state === 'play') {
      this.plate++;
      this.ev({ t: 'gift' });
    }
  }

  /** Behind the hill, waiting to pop up. */
  private hide(kind: Creature, x: number): void {
    const a = this.make(
      kind,
      HIDES.reduce((b, l) => (Math.abs(l - x) < Math.abs(b - x) ? l : b)),
      2,
    );
    a.z = HILL - 0.22;
    a.phase = 'peek';
    a.pan = false;
    a.y = -a.ry - 0.6;
    a.b = this.dice.f(0.5, 0.9);
    a.a = this.mode === 'lett' ? 3 : 2;
    this.actors.push(a);
    const first = !this.met.has(kind);
    this.met.add(kind);
    this.ev({ t: 'enter', id: a.id, first });
  }
  /** `down`: only to dance, and so far down (the middle of the uppermost). */
  private enter(kind: Creature, x: number, n = 1, row = 0, down = 0): void {
    const rope: Rope | null =
      kind === 'flaks' ||
      kind === 'dusk' ||
      kind === 'snorre' ||
      kind === 'lusken' ||
      kind === 'eskil' ||
      kind === 'aria'
        ? null
        : this.hang(kind, x);
    for (let i = 0; i < n; i++) {
      const a = this.make(kind, x, row, false);
      if (i) a.z = this.actors[this.actors.length - 1]!.z;
      a.rope = rope;
      a.off = i * 0.98;
      a.debut = DEBUT[kind] ?? null;
      a.nextGag = a.debut ? this.dice.f(0.1, 0.7) : this.dice.f(1.6, 3.6);
      if (!a.boss) a.rush = down || 8.3;
      if (down) {
        a.extra = true;
        a.hp = a.max = 1;
        a.pan = false;
      }
      if (rope) {
        rope.len = Math.max(rope.len, 0.9);
        this.hangAt(a);
      } else {
        a.phase = kind === 'flaks' ? 'fly' : 'float';
        a.y = 9.9;
        a.a = this.dice.f(6.28);
        a.b = kind === 'flaks' ? 8.6 - this.dice.f(1.4) : x;
        if (kind !== 'flaks') a.x = adrift(a);
      }
      if (kind === 'flaks') a.x = a.vx = 0;
      if (kind === 'snorre') {
        a.phase = 'bridge';
        a.plot!.y = 4.4;
        a.y = BRIDGE.stand + 4.4;
      }
      if (kind === 'lusken') {
        a.phase = 'tiptoe';
        a.x = 3.9 * a.side;
        a.y = a.foot;
        a.vx = 0;
      }
      if (kind === 'eskil' || kind === 'aria') stride(a, x);
      this.actors.push(a);
      const first = !down && !this.met.has(kind);
      if (!down) this.met.add(kind);
      this.ev({ t: 'enter', id: a.id, first: first && i === 0 });
      if (kind === 'abra' && rope) {
        rope.len = this.dice.f(1.6, 3.4) + 0.6;
        this.hangAt(a);
        this.ev({ t: 'puff', id: a.id, x: a.x, y: a.y, z: a.z });
      }
    }
  }
  /** A rope for somebody, from the flies. */
  private hang(kind: Creature, x: number): Rope {
    return {
      ax: x,
      len: 1.0,
      th: this.dice.f(-0.05, 0.05),
      om: 0,
      drive: kind === 'slenga' ? 0.3 : boss(kind) ? 0.02 : this.dice.f(0.02, 0.05 + Math.min(this.deep, 8) * 0.012),
      tick: 0,
    };
  }
  /** Three on each other's shoulders. */
  private stack(x: number): void {
    let under = 0,
      suit: number | undefined;
    const tower = this.ids;
    for (let i = 0; i < 3; i++) {
      const a = this.make('lodden', x, 1);
      a.pan = false;
      a.hp = a.max = 1;
      a.suit = suit ??= a.suit; // (one troupe, one colour)
      a.tower = tower;
      if (i) {
        a.under = under;
        a.phase = 'shoulders';
      } else stride(a, x);
      a.x = (x < 0 ? -1 : 1) * 4.3;
      a.y = a.foot + i;
      a.face = (['smug', 'glad', 'wow'] as const)[i]!;
      under = a.id;
      this.actors.push(a);
      this.ev({ t: 'enter', id: a.id, first: !i && !this.met.has('tower') });
    }
    this.met.add('tower');
  }
  make(kind: Creature, x: number, row = 0, small = false): Actor {
    const c = CAST[kind],
      b = BODY[kind],
      k = c.size * (small ? 0.62 : 1),
      d = this.dice,
      chief = boss(kind);
    const hp = boss(kind)
      ? Math.max(1, Math.round(strength(kind, this.like, this.mode) * (this.act.tough ?? 1)))
      : c.hp + (this.deep > 9 && c.hp > 1 && c.from < 9 ? 1 : 0) + (this.deep > 14 ? 1 : 0);
    const a: Actor = {
      id: this.ids++,
      kind,
      suit: d.i(c.suits.length),
      size: k,
      rx: b[0] * k,
      ry: b[1] * k,
      foot: b[2] * k,
      x,
      y: 10.4,
      z: chief ? -0.7 : ROWS[row]!.z + d.f(-0.2, 0.2),
      vx: 0,
      vy: 0,
      vz: 0,
      phase: 'hang',
      t: 0,
      hp,
      max: hp,
      pan:
        kind === 'klump' ||
        ((kind === 'lodden' || kind === 'slenga') &&
          this.deep > 5 &&
          d.chance(Math.min(0.6, (this.deep - 5) * 0.09) * (this.mode === 'lett' ? 0.5 : 1))),
      umbrella: kind === 'dusk',
      bun: false,
      ko: false,
      small,
      extra: false,
      boss: chief,
      rope: null,
      off: 0,
      face: d.pick(c.moods),
      gag: null,
      gagT: 0,
      nextGag: 3,
      debut: null,
      angle: 0,
      spin: 0,
      yaw: 0,
      frozen: 0,
      hot: 0,
      floor: 0,
      chain: 0,
      air: 0,
      met: 0,
      hurt: 9,
      aimed: 0,
      lit: 0,
      a: chief ? 4.5 : d.f(0.4, 1.4), // they show what they can as soon as they are seen
      b: 0,
      held: null,
      exit: d.pick(['trap', 'trap', 'hook', 'poof'] as const),
      side: d.sign(),
      rush: 0,
      gape: 0,
      to: 0,
      eta: 0,
    };
    if (chief) cast(this, a);
    return a;
  }
  private thing(kind: Thing['kind'], x: number, y: number, z: number, r: number): Thing {
    const { wide: rx, high: ry } = LOOSE[kind] ?? { wide: 1, high: 1 };
    return {
      id: this.ids++,
      kind,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      r,
      rx: rx * r,
      ry: ry * r,
      hp: 1,
      state: 'rest',
      t: 0,
      floor: 0,
      spin: 0,
      angle: 0,
    };
  }

  // ------------------------------------------------------------ how they move

  grip(a: Actor): number {
    return a.kind === 'dukke' ? 0.84 * a.size : a.ry + (a.boss ? 0.55 : a.kind === 'gele' ? 0.05 : 0.42) * a.size;
  }
  private hangAt(a: Actor): void {
    const R = a.rope!,
      L = R.len - a.off + this.grip(a),
      x = R.ax + Math.sin(R.th) * L,
      y = tie(R) - Math.cos(R.th) * L;
    a.vx = (x - a.x) / STEP;
    a.vy = (y - a.y) / STEP;
    a.x = x;
    a.y = y;
  }
  /** How much quicker than in the first acts they are about the buns. */
  private get haste(): number {
    return 1 + HASTE.each * Math.max(0, this.deep - HASTE.from);
  }
  /** How far on it is, as they feel it who have to stand up to it. */
  private get deep(): number {
    return depth(this.like, this.mode);
  }
  /** How fast they come on. It never stops rising: every run ends some time. */
  pace(a: Actor): number {
    const n = this.deep,
      late = (k: number): number => Math.max(0, n - k);
    return (
      CAST[a.kind].pace *
      1.34 *
      (1 + 0.1 * (n - 1) + 0.15 * late(5) + 0.07 * late(9) + 0.1 * late(18)) *
      // (By now one has every upgrade there is, and they have no more to add but speed.)
      (1 + 0.07 * late(22)) *
      (this.song && a.kind !== 'aria' ? (this.mode === 'lett' ? 1 + (TEMPO - 1) * 0.6 : TEMPO) : 1) *
      (this.mode === 'lett' ? 0.62 : 1)
    );
  }
  /** Who gets the lamp in its eyes has to grope its way. */
  private dazed(a: Actor): number {
    return a.lit > 0.12 ? 0.42 : 1;
  }
  setGag(a: Actor, g: Gag, s: number): void {
    a.gag = g;
    a.gagT = s;
    this.ev({ t: 'gag', id: a.id, gag: g });
  }
  private still(a: Actor): boolean {
    return a.frozen > 0 || this.show > 0 || this.hush > 0;
  }

  private think(a: Actor, h: number): void {
    if (a.ruse) ticks(this, a, h);
    if (dummy(a)) return;
    const was = a.aimed;
    a.aimed = this.aimId === a.id ? a.aimed + h : Math.max(0, a.aimed - h * 3);
    if (a.gag && (a.gagT -= h) <= 0) {
      const g = a.gag;
      a.gag = null;
      a.face = this.dice.pick(CAST[a.kind].moods);
      this.after_(a, g);
    }
    if (this.state !== 'play' || a.ko) return;
    if (a.boss) {
      play(this, a, h, this.still(a));
      return;
    }
    if (this.still(a)) return;
    if (a.kind === 'blekk' && a.y < 8.4 && a.y > 1.6 && !a.gag && (a.a -= h) < 0) {
      a.a = this.dice.f(7, 10);
      this.setGag(a, 'puff', 1.25);
      a.face = 'angry';
      return;
    }
    // How long until these two do their trick again: counted whether they are aimed at or not.
    if (a.kind === 'slenga' || a.kind === 'abra') a.a -= h;
    if (a.kind === 'abra' && a.aimed > 0.55 && a.hp > 0 && a.a < 0 && !a.gag) {
      a.a = this.dice.f(4, 6);
      if (this.dice.chance(0.6)) {
        this.vanish(a);
        return;
      }
    }
    if (a.ruse && (a.ruse.now !== 'wait' || pleads(this, a))) return;
    // If it does not see us, we do not see it.
    if (
      a.phase === 'hang' &&
      !a.gag &&
      !a.doll &&
      was < HIDE.after &&
      a.aimed >= HIDE.after &&
      this.dice.chance(HIDE.often)
    ) {
      this.setGag(a, 'hide', HIDE.for);
      return;
    }
    if (a.gag || a.stroll || (a.nextGag -= h) > 0 || a.y > 8.7 || a.y - a.foot < 1.4) return;
    a.nextGag = this.dice.f(2.6, 5.2);
    const g = a.debut ?? this.dice.pick(GAGS[a.kind]);
    a.debut = null;
    this.perform(a, g);
  }
  /** Does its bit. */
  private perform(a: Actor, g: Gag): void {
    this.setGag(a, g, LASTS[g] ?? this.dice.f(1.2, 1.9));
    a.face = LOOKS[g] ?? a.face;
    if (g === 'swing' && a.rope) {
      a.rope.om += this.dice.sign() * 0.55;
    }
    if (g === 'laugh') this.ev({ t: 'laugh', id: a.id });
  }
  /** What a gag ends in. */
  private after_(a: Actor, g: Gag): void {
    if (g === 'puff') {
      this.ev({ t: 'ink', id: a.id });
      this.setGag(a, 'laugh', 1.4);
      a.face = 'laugh';
      this.ev({ t: 'laugh', id: a.id });
    }
    if (g === 'hold' && a.held) {
      this.ev({ t: 'throw', id: a.id, food: a.held });
      a.held = null;
      a.a = this.dice.f(4.5, 6.5);
      this.setGag(a, 'laugh', 1.5);
      a.face = 'laugh';
      this.ev({ t: 'laugh', id: a.id });
    }
    if (g === 'inhale') {
      this.setGag(a, 'burp', 0.8);
      a.face = 'scream';
      this.belch(a);
    }
    if (g === 'ham') sinks(this, a);
    if (g === 'flag') flagged(this, a);
    // There it comes, and whoever hangs on a rope is sent swinging by it.
    if (g === 'sniff') {
      this.setGag(a, 'sneeze', 0.7);
      a.face = 'scream';
      if (a.rope) this.swing(a, this.dice.sign() * 1.9);
    }
    if (g === 'strain') {
      this.setGag(a, 'toot', 0.95);
      a.face = 'glad';
      if (a.rope) this.swing(a, a.side * 1.6);
    }
    if (g === 'hic' && this.dice.chance(HICS) && this.state === 'play') {
      this.setGag(a, 'hic', LASTS.hic!);
      a.face = 'wow';
    }
    // It is catching.
    if (g === 'yawn') {
      const o = this.nearest(a.x, a.y, a.z, 3.4, [a.id]);
      if (o && o.phase === 'hang' && !o.gag && !o.boss && !o.ruse && this.state === 'play' && this.dice.chance(YAWNS))
        this.perform(o, 'yawn');
    }
  }
  private belch(a: Actor): void {
    this.ev({ t: 'burp', id: a.id });
    // (With a chilli in it there goes a bun: see kong.ts.)
    if (a.plot?.now === 'breathe' && a.plot.over) {
      if (this.plate > 0) {
        this.plate--;
        this.stolen++;
        this.streak = 0;
        this.ev({ t: 'scorch', id: a.id });
      }
      return;
    }
    for (const s of this.shots)
      if (s.z > a.z) {
        s.vz = Math.abs(s.vz) * 0.4 + 2;
        s.vy = 3;
        s.vx += this.dice.f(-4, 4);
        s.prey = 0;
      }
    if (this.actors.length < 7) {
      const l = a.x > 0 ? 0 : 4;
      this.enter('prikk', LANES[l]! + this.dice.f(-0.1, 0.1), this.deep > 5 ? 2 : 1, 0);
    }
  }

  private move(a: Actor, h: number): void {
    a.t += h;
    a.hurt += h;
    if (a.frozen > 0) a.frozen = Math.max(0, a.frozen - h);
    a.lit = this.lights(a) ? a.lit + h : Math.max(0, a.lit - h * 4);
    switch (a.phase) {
      case 'hang': {
        this.think(a, h);
        if (a.phase !== 'hang' || !a.rope) return;
        const R = a.rope,
          slow =
            a.gag === 'nap'
              ? 0.35
              : a.gag === 'swing' || a.gag === 'shield'
                ? 0.9
                : a.gag === 'hold'
                  ? 0.5
                  : a.gag
                    ? 0.12
                    : 1;
        if (R.tick !== this.tick) {
          R.tick = this.tick;
          if (a.doll) {
            if (!this.still(a)) doll(this, a, h);
          } else if (hauled(a) !== null) {
            if (a.frozen <= 0) R.len += hauled(a)! * h;
          } else if (a.rush && a.y > a.rush && a.frozen <= 0) R.len += RUSH * h;
          else {
            a.rush = 0;
            if (!this.still(a)) R.len += ((a.boss ? lower(a) : null) ?? this.pace(a) * slow * this.dazed(a)) * h;
          }
          // (The king pumps his swing to get up speed.)
          const [B, end] = this.arm(R),
            S0 = a.boss && a.gag === 'swing' ? G * 2.2 : this.moon ? FLOAT : G,
            w = Math.sqrt(S0 / B),
            // (On a ship that leans "straight down" is somewhere else.)
            th = R.th - this.heel,
            amp = Math.hypot(th, R.om / w),
            goal = this.still(a) ? 0.02 : this.moon && !a.boss ? Math.max(0.3, R.drive) : R.drive;
          // The wind takes them along, but dies down towards the curtain.
          if (this.wind && a.frozen <= 0)
            R.om +=
              ((this.wind *
                PULL *
                clamp((SIDE * wide(a.z) - 0.35 - (R.ax + Math.sin(R.th) * end) * Math.sign(this.wind)) / 1.2) *
                Math.cos(R.th)) /
                B /
                Math.min(2, this.load(R)) ** 0.5) *
              h;
          R.om +=
            (-(S0 / B) * Math.sin(th) -
              0.1 * R.om +
              (goal - amp) * 1.1 * w * Math.sign(R.om || 1) * (amp > goal ? 0.7 : 1)) *
            h;
          R.th = clamp(R.th + R.om * h, -0.9, 0.9);
          // Nobody swings further than into the folds of the curtain, which give a little and throw them back. (The lowest gets there first.)
          const S = SIDE * wide(a.z),
            x = R.ax + Math.sin(R.th) * end;
          if (Math.abs(x) > S) {
            R.th = Math.asin(clamp((S * Math.sign(x) - R.ax) / end, -0.78, 0.78));
            if (x * R.om > 0) {
              const v = Math.abs(R.om) * end;
              R.om *= -0.45;
              if (v > 1.2 && a.z > -0.9)
                this.ev({
                  t: 'brush',
                  x: SIDE * Math.sign(x),
                  y: tie(R) - Math.cos(R.th) * end,
                  k: Math.min(1, v / 5),
                });
            }
          }
        }
        this.hangAt(a);
        if (
          a.kind === 'slenga' &&
          !a.doll &&
          !this.still(a) &&
          !a.gag &&
          a.y < 8 &&
          a.t > 3.6 &&
          Math.abs(R.th) > 0.2 &&
          Math.abs(R.om) < 0.12 &&
          a.y > 2.6
        )
          this.leap(a);
        if (a.y - a.foot <= 0) this.touch(a);
        else if (a.y > 10.7 && a.ruse?.now === 'climb') this.leave(a);
        return;
      }
      case 'leap': {
        a.vy -= G * h;
        a.x += a.vx * h;
        a.y += a.vy * h;
        a.angle = Math.sin(clamp(a.t / a.b) * Math.PI * 2) * 0.35 * -a.side;
        if (a.t >= a.b) {
          a.angle = 0;
          const ax = a.x;
          a.rope = { ax, len: Math.max(1.2, TOP - a.y - this.grip(a)), th: 0, om: a.vx * 0.16, drive: 0.3, tick: 0 };
          a.phase = 'hang';
          a.t = 0;
        }
        return;
      }
      case 'fly': {
        this.think(a, h);
        const held = this.still(a) || a.gag;
        a.a += h * (held ? 0.5 : 1.25);
        if (!held) a.b -= this.pace(a) * this.dazed(a) * h;
        const tx = clamp(Math.sin(a.a * 1.05) * 2.1 + this.wind * 0.9, -2.5, 2.5) * wide(a.z),
          ty = a.b + Math.sin(a.a * 3.1) * 0.34;
        const x0 = a.x,
          y0 = a.y;
        a.x += (tx - a.x) * (1 - Math.exp(-3.2 * h));
        a.y += (ty - a.y) * (1 - Math.exp(-3.2 * h));
        a.vx = (a.x - x0) / h;
        a.vy = (a.y - y0) / h;
        a.yaw = clamp(a.vx * 0.22, -0.7, 0.7);
        if (a.b < 3.1 && !held) {
          a.phase = 'dive';
          a.t = 0;
          a.face = 'scream';
        }
        return;
      }
      case 'dive': {
        if (this.still(a)) {
          a.t -= h;
          return;
        }
        if (a.t < 0.75) {
          a.y += Math.sin(a.t * 40) * 0.01;
          a.vx = a.vy = 0;
          return;
        } // a last look: here it comes
        const k = this.mode === 'lett' ? 3.2 : 4.6,
          dx = this.buns.x - a.x,
          dy = PLATE.y + 0.5 - a.y,
          dz = PLATE.z - 0.35 - a.z,
          d = Math.hypot(dx, dy, dz);
        a.vx = (dx / d) * k;
        a.vy = (dy / d) * k;
        a.vz = (dz / d) * k;
        a.x += a.vx * h;
        a.y += a.vy * h;
        a.z += a.vz * h;
        if (d < 0.35) this.grab(a);
        return;
      }
      case 'float': {
        this.think(a, h);
        if (!this.still(a)) a.a += h;
        const x0 = a.x;
        if (a.rush && a.y <= a.rush) a.rush = 0;
        const v =
          a.rush && a.frozen <= 0
            ? RUSH
            : this.still(a)
              ? 0
              : this.pace(a) * (a.gag === 'wave' ? 0.4 : 1) * this.dazed(a);
        a.b = clamp(a.b + this.wind * 1.5 * h, -2, 2);
        a.y -= v * h;
        a.x = adrift(a);
        a.vx = (a.x - x0) / h;
        a.vy = -v;
        a.angle = -a.vx * 0.1;
        if (a.y - a.foot <= 0) this.touch(a);
        return;
      }
      case 'peek': {
        // b: how long this part lasts; a: how many times more. Hidden, up, making faces, down again.
        const low = -a.ry - 0.6,
          high = 0.42 + a.ry * 0.62;
        if (this.still(a)) {
          a.t -= h;
          return;
        }
        if (a.gag && (a.gagT -= h) <= 0) a.gag = null;
        a.aimed = this.aimId === a.id ? a.aimed + h : Math.max(0, a.aimed - h * 3);
        if (a.side > 0) {
          a.y = low;
          if (a.t > a.b) {
            a.t = 0;
            a.side = -1;
            if (a.a <= 0) {
              a.phase = 'over';
              a.b = 0.12;
              a.y = a.foot;
              a.face = 'scream';
              return;
            }
            a.a--;
            a.b = this.mode === 'lett' ? this.dice.f(1.9, 2.6) : this.dice.f(1.15, 1.75);
            this.ev({ t: 'peek', id: a.id });
          }
          return;
        }
        const q = Math.min(1, a.t / 0.2),
          out = Math.min(1, Math.max(0, (a.t - a.b) / 0.16));
        a.y = lerp(low, high, q * (2 - q)) - (high - low) * out * out;
        if (!a.gag && a.t > 0.3 && a.t < a.b - 0.5 && a.hurt > 0.8) {
          const g = this.dice.pick(['tease', 'laugh', 'wave'] as const);
          this.setGag(a, g, Math.min(1.2, a.b - a.t));
          a.face = g === 'wave' ? 'glad' : g;
          if (g === 'laugh') this.ev({ t: 'laugh', id: a.id });
        }
        if (out >= 1) {
          a.t = 0;
          a.side = 1;
          a.gag = null;
          a.b = this.dice.f(0.45, 0.95);
          a.x = this.dice.pick(HIDES.filter((l) => Math.abs(l - a.x) > 0.8)) + this.dice.f(-0.15, 0.15);
        }
        return;
      }
      case 'over': {
        // Gathers itself behind the hill (b), and jumps.
        if (this.still(a)) {
          a.t -= h;
          return;
        }
        if (a.t < a.b) {
          a.y = a.foot;
          a.vx = a.vy = 0;
          return;
        }
        const T = 0.66,
          k = (a.t - a.b) / T;
        a.vy = (a.t - h < a.b ? 0.5 * G * T : a.vy) - G * h;
        a.y += a.vy * h;
        a.vz = (-1.35 - (HILL - 1.65)) / T;
        a.z = Math.min(-1.35, a.z + a.vz * h);
        a.vx = clamp(-a.x, -0.7, 0.7);
        a.x += a.vx * h;
        if (k >= 1 || (a.vy < 0 && a.y <= a.foot)) {
          a.vz = 0;
          a.y = a.foot;
          a.phase = a.small || a.kind === 'prikk' || a.kind === 'gele' ? 'hop' : 'land';
          a.t = 0;
          a.b = 0;
          a.vx = a.vy = 0;
          a.face = 'smug';
          this.ev({ t: 'land', id: a.id, hard: 4 });
        }
        return;
      }
      case 'swoop':
        sweep(this, a, h);
        return;
      case 'bridge':
        this.think(a, h);
        if (a.phase === 'bridge') perch(this, a, h, this.still(a));
        return;
      case 'dangle':
        this.think(a, h);
        if (a.phase === 'dangle') hangs(a, h);
        return;
      case 'tiptoe':
      case 'shade':
      case 'bare':
        this.think(a, h);
        return;
      case 'stroll':
        this.think(a, h);
        if (strolls(a)) stroll(this, a, h, this.still(a));
        return;
      case 'prance':
        return prance(this, a, h, this.still(a));
      case 'shoulders':
        a.aimed = this.aimId === a.id ? a.aimed + h : 0;
        return shoulders(this, a, h);
      case 'creep':
      case 'swoon':
        a.aimed = this.aimId === a.id ? a.aimed + h : 0;
        return (a.phase === 'creep' ? creep : swoon)(this, a, h, this.still(a));
      case 'fall':
        return this.tumble(a, h);
      case 'down':
        // (Whoever is pushed scrapes along the floor.)
        a.x += a.vx * h;
        a.vx *= 1 - 7 * h;
        if (a.t > (a.boss ? 1.7 : a.z < BEHIND ? 0.3 : Math.max(0.5, STAY - a.floor))) {
          if (a.z < BEHIND) a.exit = 'poof';
          a.phase = 'exit';
          a.t = 0;
          this.ev({ t: 'exit', id: a.id });
        }
        return;
      case 'exit':
        if (a.t > 0.8) this.leave(a);
        return;
      case 'land':
        if (a.t > 0.32) {
          a.phase = 'run';
          a.t = 0;
          a.umbrella = false;
          a.face = 'laugh';
        }
        return;
      case 'hop':
        return this.hop(a, h);
      case 'run': {
        a.aimed = this.aimId === a.id ? a.aimed + h : 0;
        if (this.still(a)) {
          a.vx = 0;
          return;
        }
        const near = a.boss ? 1.5 : 0.62 + a.rx * 0.5,
          side = a.x >= this.buns.x ? 1 : -1,
          gx = this.buns.x + near * side,
          dx = gx - a.x,
          dz = (a.boss ? 0.2 : 0.95) - a.z,
          d = Math.hypot(dx, dz);
        if (a.sly && d < SLY.near) a.sly = false;
        const v =
          (a.sly ? SLY.v : 1) *
          (a.boss ? 0.8 : (1.75 + Math.min(0.8, this.deep * 0.06)) * this.haste) *
          (this.mode === 'lett' ? 0.72 : 1) *
          lerp(1, this.dazed(a), 0.6) *
          this.slope(dx);
        a.y = a.foot;
        if (d < 0.06) {
          if (a.boss) {
            a.phase = 'eat';
            a.t = 0;
          } else this.grab(a);
          return;
        }
        a.vx = (dx / d) * v;
        a.x += a.vx * h;
        a.z += (dz / d) * v * h;
        a.yaw = clamp(-Math.sign(a.x - this.buns.x) * 0.9 * Math.min(1, Math.abs(dx)), -1.2, 1.2);
        a.side = side as 1 | -1;
        return;
      }
      case 'grab': {
        a.x += this.buns.v * h; // (it keeps up with them)
        if (a.t < 0.45 / this.haste) return;
        if (this.plate > 0) {
          this.plate--;
          a.bun = true;
          this.ev({ t: 'grab', id: a.id });
          a.face = 'laugh';
        } else a.face = 'scared';
        a.phase = 'flee';
        a.t = 0;
        a.gag = null;
        return;
      }
      case 'flee': {
        if (this.still(a)) {
          a.vx = a.vy = 0;
          return;
        }
        const v = (this.mode === 'lett' ? 0.95 : 1.42) * (a.small ? 1.1 : 1) * this.haste;
        if (a.kind === 'flaks') {
          a.vx = Math.sin(a.t * 3) * 1.6;
          a.vy = v * 1.35;
          a.x = clamp(a.x + a.vx * h, -2.6, 2.6);
          a.y += a.vy * h;
          a.z += (0 - a.z) * h;
          a.yaw = 0;
          if (a.y > 9.9) this.away(a);
          return;
        }
        a.vx = v * a.side * this.slope(a.side);
        a.x += a.vx * h;
        a.z += (0.75 - a.z) * 1.5 * h;
        a.y = a.foot;
        a.yaw = 0.95 * a.side;
        if (Math.abs(a.x) > WING) this.away(a);
        return;
      }
      case 'eat': {
        this.think(a, h);
        a.y = a.foot;
        if (this.still(a) || a.gag) {
          a.t = Math.min(a.t, 1.6);
          return;
        }
        if (a.t > 2.5) {
          a.t = 0;
          if (this.plate > 0) {
            this.plate--;
            this.stolen++;
            this.ev({ t: 'stolen', id: a.id });
            this.setGag(a, 'yum', 0.9);
            a.face = 'glad';
          }
        }
        return;
      }
    }
  }

  /** Down on its own feet: now it is after the buns. */
  private touch(a: Actor): void {
    if (dummy(a)) return flop(this, a);
    a.y = a.foot;
    a.rope = null;
    a.angle = 0;
    a.vx = a.vy = 0;
    a.t = 0;
    a.gag = null;
    a.face = 'smug';
    if (a.z < BEHIND) {
      a.phase = 'over';
      a.umbrella = false;
      a.b = this.dice.f(0.35, 0.8);
      return;
    }
    a.phase = a.small || a.kind === 'pysen' || this.moon ? 'hop' : 'land';
    a.umbrella &&= a.phase === 'land';
    this.ev({ t: 'land', id: a.id, hard: a.boss ? 9 : 2 });
  }
  grab(a: Actor): void {
    a.phase = 'grab';
    a.t = 0;
    a.vx = a.vy = a.vz = 0;
    a.face = 'wow';
  }
  /** The bun it had is gone for good. */
  eaten(a: Actor): void {
    this.stolen++;
    a.bun = false;
    this.streak = 0;
    this.ev({ t: 'stolen', id: a.id });
  }
  /** It has to let go of the bun it had, which comes home. */
  free(a: Actor): void {
    a.bun = false;
    this.plate++;
    this.tally.saved++;
    // (One that was as good as eaten is worth more. And it does not make up for one that is lost in this act.)
    const back = !!a.loot,
      b = this.earn((back ? 100 : 50) * this.mult);
    if (back) {
      this.tally.nabbed++;
      this.stolen = Math.max(0, this.stolen - 1);
      this.had++;
    }
    this.please(back ? 0.12 : 0.08);
    this.ev({ t: 'saved', id: a.id, x: a.x, y: a.y + a.ry, z: a.z });
    this.ev({ t: 'score', x: a.x, y: a.y + 1.2, z: a.z, n: b, label: back ? 'nabbed' : 'saved' });
  }
  /** Out of the picture, with whatever it has got hold of. That is not the last we see of it. */
  away(a: Actor): void {
    if (a.bun) {
      this.eaten(a);
      if (!a.boss && !a.doll) this.rogue = rogue(a, this.act.n);
    }
    this.leave(a);
  }
  /** Taken off when this step is over; until then nothing more can happen to it. */
  private leave(a: Actor): void {
    if (a.id < 0) return;
    this.ev({ t: 'gone', id: a.id });
    a.id = -a.id;
    a.ko = true;
    a.phase = 'exit';
    a.rope = null;
  }
  private hop(a: Actor, h: number): void {
    if (this.still(a)) return;
    a.vy -= (this.moon ? MOON : G) * h;
    a.x += a.vx * h;
    a.y += a.vy * h;
    if (a.z > BEHIND) a.z += (0.9 - a.z) * h * 0.9;
    if (Math.abs(a.x) > EDGE) {
      a.x = EDGE * Math.sign(a.x);
      a.vx *= -0.6;
    }
    if (a.y < a.foot) {
      a.y = a.foot;
      if (a.vy < -9) this.ev({ t: 'land', id: a.id, hard: 3 });
      if (a.z < BEHIND) {
        a.phase = 'over';
        a.t = 0;
        a.b = this.dice.f(0.2, 0.5);
        return;
      }
      if (a.b < 0.16) {
        a.b += h;
        a.vx = 0;
        a.vy = 0;
        return;
      } // gathers itself
      a.b = 0;
      const dx = this.buns.x + 0.5 * Math.sign(a.x - this.buns.x || 1) - a.x;
      if (Math.abs(dx) < 0.25 && a.z > 0.5) {
        a.side = a.x >= this.buns.x ? 1 : -1;
        this.grab(a);
        return;
      }
      // (On the moon one is in the air for so long that one step gets one there.)
      a.vy = this.moon ? 3.6 : 5.0;
      a.vx = clamp(dx / (this.moon ? 0.9 : 0.48), -1.9, 1.9) * (this.mode === 'lett' ? 0.7 : 1);
      a.yaw = Math.sign(dx) * 0.6;
    }
  }
  private leap(a: Actor): void {
    const here = a.x,
      lanes = LANES.map((l) => l * wide(a.z)),
      to = lanes.filter(
        (l) =>
          Math.abs(l - here) > 0.9 && Math.abs(l - here) < 3.4 && Math.sign(l - here) === Math.sign(a.rope!.th || 1),
      );
    const x = to.length ? this.dice.pick(to) : lanes[here > 0 ? 1 : 3]!;
    a.b = 0.62 + Math.abs(x - here) * 0.09;
    a.vx = (x - here) / a.b;
    a.vy = (-0.55 + 0.5 * G * a.b * a.b) / a.b;
    a.side = x > here ? 1 : -1;
    a.phase = 'leap';
    a.t = 0;
    a.rope = null;
    a.face = 'wow';
  }
  private vanish(a: Actor): void {
    this.ev({ t: 'puff', id: a.id, x: a.x, y: a.y, z: a.z });
    const row = this.dice.pick(ROWS.filter((r) => Math.abs(r.z - a.z) > 1));
    const free = LANES.map((l) => l * row.wide).filter((l) => Math.abs(l - a.x) > 0.9),
      x = this.dice.pick(free);
    // And what hangs there when the smoke has gone? (As if he would let us know.)
    if (!this.act.boss && this.show <= 0 && this.dice.chance(COPY.often)) {
      const c = this.make(a.kind, a.x);
      scheme(c, 'card');
      c.suit = a.suit;
      c.y = a.y;
      c.z = a.z;
      c.rope = a.rope;
      c.ruse!.T = COPY.for;
      a.z = row.z + this.dice.f(-0.2, 0.2);
      this.actors.push(c);
      this.ev({ t: 'enter', id: c.id, first: false });
    } else a.z = row.z + this.dice.f(-0.2, 0.2);
    a.rope = {
      ax: x,
      len: clamp(a.rope!.len - this.dice.f(0.8, 2.2), 1.5, 8),
      th: 0,
      om: this.dice.f(-0.3, 0.3),
      drive: 0.05,
      tick: 0,
    };
    this.hangAt(a);
    a.vx = a.vy = 0;
    this.setGag(a, 'laugh', 1.3);
    a.face = 'smug';
    this.ev({ t: 'puff', id: a.id, x: a.x, y: a.y, z: a.z });
  }

  private tumble(a: Actor, h: number): void {
    if (dummy(a)) return flutter(this, a, h);
    // Looks at the end of its rope, looks at us, and falls all the while.
    if (a.gape > 0 && (a.gape -= h) <= 0) {
      a.gape = 0;
      a.t = Math.max(a.t, 0.1);
      a.face = 'scream';
    }
    if (a.hot > 0) return this.jet(a, h);
    // On its way into somebody who swings about: it gets there.
    if (a.to) {
      const o = this.find(a.to);
      a.eta -= h;
      if (!o || o.ko || a.eta < 0.03) a.to = 0;
      else {
        const T = a.eta;
        a.vx = clamp((o.x - a.x) / T, -11, 11);
        a.vy = clamp((o.y - a.y) / T + (this.down * T) / 2, -12, 10);
        a.vz = (o.z - a.z) / T;
      }
    }
    a.vx += this.downhill * h;
    sail(a, this.down, this.moon ? 4.4 : fastest(a), h);
    if (a.y > 10.8 && this.moon) {
      this.leave(a);
      return;
    }
    a.z = clamp(a.z + a.vz * h, -4.8, 0.55);
    const E = EDGE * wide(a.z);
    if (Math.abs(a.x) > E) {
      // (The folds of the curtain give, and take most of it.)
      a.x = E * Math.sign(a.x);
      if (a.vx * a.x > 0) a.vx *= -0.4;
      a.spin *= 0.98;
    }
    if (this.moon) return;
    const hard = -a.vy,
      hit = ground(a, mass(a), STUFF[a.kind], this.down, h) > 0;
    if (hit && !a.floor) {
      a.vz *= 0.3;
      if (a.frozen > 0) {
        a.frozen = 0;
        this.ev({ t: 'shatter', id: a.id });
      }
      if (Math.abs(a.z - HILL) < 0.4) a.z = HILL + (a.z > HILL - 0.1 ? 0.45 : -0.45);
    }
    if (hit && (!a.floor || hard > 1.8)) {
      this.ev({ t: 'land', id: a.id, hard });
      if (heavy(a) && hard > 3) this.quake(a);
    }
    if (!hit && !a.floor) return;
    a.floor += h;
    a.vz *= 1 - 5 * h;
    // It rolls until it lies, and then it sits up.
    if ((hit && calm(a)) || a.floor > SIT) {
      a.vy = a.vz = 0;
      a.phase = 'down';
      a.t = 0;
      a.face = 'dizzy';
      if (a.chain >= 3) this.please(0.05);
    }
  }
  /** Full of chilli, or of air: off it goes like a balloon, and nobody knows where. */
  private jet(a: Actor, h: number): void {
    a.hot -= h;
    a.b -= h;
    const o = a.to ? this.find(a.to) : undefined;
    if (o && !o.ko && a.b > 0) {
      // (The one he was sent into, he does get to.)
      const d = Math.hypot(o.x - a.x, o.y - a.y) || 1;
      a.vx = ((o.x - a.x) / d) * JET;
      a.vy = ((o.y - a.y) / d) * JET;
      a.vz = clamp((o.z - a.z) * 6, -14, 14);
    } else a.to = 0;
    if (a.b <= 0) {
      a.b = this.dice.f(0.16, 0.34);
      const prey = this.nearest(a.x, a.y, a.z, 4.5, [a.id]),
        v = 7.2;
      let ang = this.dice.f(6.28);
      a.vz = 0;
      if (prey) {
        ang = Math.atan2(prey.y - a.y, prey.x - a.x) + this.dice.f(-0.4, 0.4);
        a.vz = clamp((prey.z - a.z) * 3, -9, 9);
      }
      a.vx = Math.cos(ang) * v;
      a.vy = Math.sin(ang) * v;
    }
    a.x += a.vx * h;
    a.y += a.vy * h;
    a.z = clamp(a.z + a.vz * h, -4.8, 0.55);
    a.angle = Math.atan2(-a.vx, a.vy);
    const E = EDGE * wide(a.z);
    if (Math.abs(a.x) > E) {
      a.x = E * Math.sign(a.x);
      a.vx *= -1;
    }
    if (a.y > 8.9) {
      a.y = 8.9;
      a.vy *= -1;
    }
    if (a.y < a.foot + 0.3) {
      a.y = a.foot + 0.3;
      a.vy = Math.abs(a.vy);
    }
    if (a.hot <= 0) {
      a.spin = this.dice.f(-6, 6) * (a.kind === 'pysen' ? 0.4 : 1);
      a.vy = 2;
      a.vx *= a.kind === 'pysen' ? 0.15 : 1;
    }
  }
  /** A heavy one has landed: those on the floor near it lose their footing. */
  private quake(a: Actor): void {
    for (const o of this.actors)
      if (
        o !== a &&
        !o.ko &&
        !o.boss &&
        (o.phase === 'run' ||
          o.phase === 'grab' ||
          o.phase === 'flee' ||
          o.phase === 'hop' ||
          o.phase === 'land' ||
          o.phase === 'creep' ||
          (o.phase === 'stroll' && !shut(o))) &&
        Math.abs(o.x - a.x) < (a.boss ? 9 : 2.0)
      ) {
        a.chain++;
        this.tally.knock++;
        this.tally.most = Math.max(this.tally.most, a.chain + 1);
        this.points(o, 'crash', a.chain + 1, a.chain);
        this.topple(o, Math.sign(o.x - a.x), a.chain);
      }
  }

  // ------------------------------------------------------------ hits

  private fly(s: Shot, h: number): void {
    s.t += h;
    const prey = s.home && s.prey ? this.find(s.prey) : undefined,
      z0 = s.z;
    if (prey && this.solid(prey) && s.vz < 0 && s.z > prey.z + 0.4) {
      const T = (prey.z - s.z) / s.vz,
        k = s.home * Math.min(1, h * 14),
        ex = s.x + s.vx * T + (s.ax * T * T) / 2,
        ey = s.y + s.vy * T - (this.pull * T * T) / 2;
      s.vx += ((prey.x - ex) / T) * k;
      s.vy += ((prey.y - ey) / T) * k;
    }
    // A rope swings on while the food is in the air: what the sight was locked on is what is hit.
    const line = s.cut && s.vz < 0 ? this.find(s.cut) : undefined;
    if (line && this.top(line) && s.z > line.z + 0.3) {
      const R = line.rope!,
        T = (line.z - s.z) / s.vz,
        k = Math.min(1, h * 16),
        ey = s.y + s.vy * T - (this.pull * T * T) / 2,
        low = tie(R) - Math.cos(R.th) * (R.len - line.off) + 0.22,
        y = clamp(ey, low, line.doll ? Math.max(low, tie(R) - 0.15) : low + FREE - 0.45);
      s.vx += ((R.ax + Math.tan(R.th + R.om * T * 0.8) * (tie(R) - y) - s.x - s.vx * T - (s.ax * T * T) / 2) / T) * k;
      s.vy += ((y - ey) / T) * k;
    }
    s.vy -= this.pull * h;
    s.vx += s.ax * h;
    s.x += s.vx * h;
    s.y += s.vy * h;
    s.z += s.vz * h;
    for (const a of this.actors) {
      if (a.z > s.over || !this.solid(a) || s.hit.includes(a.id)) continue;
      const q = s.r * 0.75,
        dx = (s.x - a.x) / (a.rx + q),
        dy = (s.y - a.y) / (a.ry + q),
        dz = (s.z - a.z) / (a.rx * 0.8 + q);
      if (dx * dx + dy * dy + dz * dz < 1) {
        this.arrive(s, a);
        if (s.id < 0) return;
      }
    }
    if (this.snip(s, z0) || this.board(s, z0)) return;
    for (const t of this.things)
      if (
        t.z < s.over &&
        (t.state === 'rest' || t.state === 'in') &&
        Math.hypot(s.x - t.x, s.y - t.y, (s.z - t.z) * 0.8) < t.r + s.r * 0.6
      ) {
        this.thump(t, s);
        if (!s.pierce) {
          this.gone(s);
          return;
        }
      }
    if (this.lobby && this.meets?.(s)) {
      this.gone(s);
      return;
    }
    if (s.z < 1.6 && z0 >= 1.6 && (this.lobby || Math.abs(s.x) > 2.78)) {
      this.ev({ t: 'splat', food: s.food, x: s.x, y: s.y, z: 1.6, on: 'curtain' });
      this.miss(s);
      return;
    }
    if (s.vz < 0 && s.z < s.to && this.scenery) {
      const z = this.scenery.stops(s.x, s.y, Math.min(z0, s.to), s.z);
      if (z !== null) {
        this.ev({ t: 'splat', food: s.food, x: s.x, y: s.y, z, on: 'back' });
        this.miss(s);
        return;
      }
    }
    if (s.y < 0.02 && s.vy < 0) {
      if (large(s.food) && Math.abs(s.vy) > 3) {
        s.vy *= -0.45;
        s.y = 0.02;
        return;
      }
      this.ev({ t: 'splat', food: s.food, x: s.x, y: 0, z: s.z, on: 'floor' });
      this.miss(s);
      return;
    }
    if (s.z < BACK) {
      this.ev({ t: 'splat', food: s.food, x: s.x, y: s.y, z: BACK, on: 'back' });
      this.miss(s);
      return;
    }
    if (s.t > 3 || s.z > 9) this.miss(s);
  }
  private gone(s: Shot): void {
    const c = s.id > 0 ? s.crew : undefined;
    s.id = -Math.abs(s.id);
    if (c) {
      c.n--;
      c.hit ||= s.hit.length > 0;
    }
    if (!s.hit.length) s.hit.push(0);
  }
  /** It has landed on nobody. Those thrown together have missed when all of them have. */
  private miss(s: Shot): void {
    if (s.food === 'rakett') this.ev({ t: 'boom', food: s.food, x: s.x, y: s.y, z: s.z, r: 1 });
    this.gone(s);
    const c = s.crew;
    if (!c || c.hit || c.n > 0 || s.food === 'rakett' || this.show > 0) return;
    // Somebody else was quicker with the one that was aimed at: that is nobody's fault.
    if (s.prey && (this.find(s.prey)?.ko ?? true)) {
      this.ready();
      return;
    }
    if (this.mult > 1) this.ev({ t: 'streak', mult: 1 });
    this.streak = 0;
    this.good = false;
    if (this.mode !== 'lett' && this.shows) this.applause = Math.max(0, this.applause - SIGH);
    if (!this.lobby) this.tally.missed++;
    this.ev({ t: 'miss' });
    // The nearest ones think that was very funny.
    const up = this.actors.find((a) => a.phase === 'bridge' && !a.gag);
    if (up) {
      this.setGag(up, 'laugh', 0.9);
      up.face = 'laugh';
      this.ev({ t: 'laugh', id: up.id });
    }
    this.mocked(s.x, s.y, 0.7);
  }
  /** Those nearest to this place think that something was very funny. */
  private mocked(x: number, y: number, often: number): void {
    const l = this.actors
      .filter((a) => a.phase === 'hang' && !a.gag && !a.boss && !a.doll && !dummy(a) && a.frozen <= 0)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .slice(0, 2);
    for (const a of l)
      if (this.dice.chance(often)) {
        this.setGag(a, 'laugh', 0.9);
        a.face = 'laugh';
        this.ev({ t: 'laugh', id: a.id });
      }
  }

  /** How far up Snorre's bridge is, if it is there. */
  private get bridge(): number | null {
    const a = this.actors.find((o) => o.kind === 'snorre' && !o.ko);
    return a ? a.plot!.y : null;
  }
  /** Whether it stands between us and somebody. */
  behind(a: Actor): boolean {
    const up = this.bridge;
    if (up === null || a.z > BRIDGE.cloth) return false;
    const e = this.eye,
      k = (e.z - BRIDGE.cloth) / (e.z - a.z),
      y = e.y + (a.y - e.y) * k;
    return Math.abs(e.x + (a.x - e.x) * k) < BRIDGE.wide && y > BRIDGE.low + up;
  }
  /** The board in front of him stops food, and so does the cloth behind him. */
  private board(s: Shot, z0: number): boolean {
    const up = s.z < BRIDGE.board && z0 > BRIDGE.cloth ? this.bridge : null;
    if (up === null || Math.abs(s.x) > BRIDGE.wide) return false;
    for (const [z, low, high] of [
      [BRIDGE.board, BRIDGE.low, BRIDGE.high],
      [BRIDGE.cloth, BRIDGE.high, 99],
    ] as const)
      if (s.z <= z && z0 > z && s.y > low + up && s.y < high + up) {
        this.ev({ t: 'wood', id: 0, food: s.food, x: s.x, y: s.y, z, k: FOOD[s.food].kg });
        this.miss(s);
        return true;
      }
    return false;
  }
  /** Food that goes through a rope just above somebody's hands tears it off, and everybody on it comes down. */
  private snip(s: Shot, z0: number): boolean {
    for (const a of this.actors) {
      if (a.z > s.over || a.z > z0 || a.z < s.z || !this.top(a) || s.hit.includes(-a.id)) continue;
      const R = a.rope!,
        up = tie(R) - s.y,
        free = (R.len - a.off) * Math.cos(R.th) - up,
        x = R.ax + Math.tan(R.th) * up;
      if (up < 0 || free < 0 || free > bare(a) || Math.abs(s.x - x) > (a.doll ? BUNDLE : 0.06) + s.r * 0.6) continue;
      const l = this.actors.filter((o) => o.rope === R && o.phase === 'hang').sort((p, q) => q.off - p.off);
      s.hit.push(-a.id);
      this.tally.rope++;
      this.ev({ t: 'cut', ids: l.map((o) => o.id), food: s.food, x, y: s.y, z: a.z });
      this.hitOk(0.03, s.food);
      if (l.length > 1) this.tally.most = Math.max(this.tally.most, l.length);
      l.forEach((o, i) => {
        const vx = o.vx * 0.35;
        o.hp = 0;
        o.pan = false;
        o.hurt = 0;
        if (o.z < -3 && !o.small) this.tally.far++;
        this.points(o, i ? undefined : 'rope', 1.5, i || l.length < 2 ? undefined : l.length);
        if (i) this.please(0.01);
        this.topple(o, 0, i, { vx, vy: 0, vz: 0, spin: Math.sign(-vx || 1) * 0.9, to: 0, T: 0 });
        o.gape = o.doll ? 0.1 : 0.42 + i * 0.05;
        o.face = 'wow';
      });
      if (s.pierce) return false;
      this.gone(s);
      return true;
    }
    return false;
  }

  private arrive(s: Shot, a: Actor): void {
    s.hit.push(a.id);
    const own = s.lean && s.prey === a.id ? s.lean : null,
      hx = own ? own[0] : clamp((s.x - a.x) / a.rx, -1, 1),
      up = clamp((s.y - a.y) / a.ry, -1, 1),
      dir = clamp(-hx * 0.8 + s.vx * 0.05, -1, 1),
      kg = FOOD[s.food].kg;
    const stop = (): void => {
      if (!s.pierce) this.gone(s);
    };
    const gilt = s.food === 'gull';
    // Cardboard! That was a tomato for nothing.
    if (dummy(a)) {
      this.ev({ t: 'block', id: a.id, food: s.food, x: s.x, y: s.y, z: s.z, by: 'card' });
      this.torn(a, dir, s.x, s.y);
      stop();
      return;
    }
    // Food for the bush it stands behind.
    if (screened(a)) {
      unmask(this, a);
      this.ev({ t: 'block', id: a.id, food: s.food, x: s.x, y: s.y, z: s.z, by: 'screen' });
      this.points(a, 'lit', 0.5);
      this.hitOk(0.03, s.food);
      if (s.food !== 'rakett' && !gilt && !s.pierce) {
        this.gone(s);
        return;
      }
    }
    this.cruel = pitiless(a, s.t);
    if (a.umbrella && a.gag === 'shield' && !stout(s.food) && s.food !== 'rakett' && !gilt && a.phase === 'float') {
      this.ev({ t: 'block', id: a.id, food: s.food, x: s.x, y: s.y, z: s.z, by: 'umbrella' });
      this.gone(s);
      this.ev({ t: 'laugh', id: a.id });
      return;
    }
    // On the lid of a box: whoever is in it wants to know who that was.
    if (shut(a) && !stout(s.food) && s.food !== 'rakett' && !gilt) {
      const one = knock(this, a);
      a.hurt = 0;
      this.ev({ t: 'block', id: a.id, food: s.food, x: s.x, y: s.y, z: s.z, by: 'box' });
      if (one) {
        this.hitOk(0.01, s.food);
        this.points(a, 'knock', 0);
      }
      this.gone(s);
      return;
    }
    if (
      a.kind === 'slenga' &&
      !a.held &&
      a.phase === 'hang' &&
      a.frozen <= 0 &&
      this.show <= 0 &&
      a.a <= 0 &&
      !a.ko &&
      !s.pierce &&
      !gilt &&
      a.gag !== 'laugh' &&
      a.gag !== 'tease'
    ) {
      a.held = s.food;
      this.gone(s);
      this.setGag(a, 'hold', 0.95);
      a.face = 'smug';
      this.ev({ t: 'caught', id: a.id, food: a.held });
      this.points(a, 'caught', 0);
      return;
    }
    if (a.pan && s.food !== 'rakett' && !gilt) {
      a.pan = false;
      a.hurt = 0;
      const p = this.thing('panne', a.x, a.y + a.ry, a.z + 0.2, 0.42);
      p.state = 'fall';
      p.vx = -dir * 2.4 || 1.6;
      p.vy = 6.5;
      p.spin = this.dice.sign() * 9;
      this.things.push(p);
      this.ev({ t: 'block', id: a.id, food: s.food, x: s.x, y: s.y, z: s.z, by: 'pan' });
      this.points(a, 'pan', 0.4);
      this.hitOk(0.015, s.food);
      a.face = 'wow';
      a.gag = null;
      this.push(a, dir, 0.45, kg);
      if (!s.pierce) {
        this.gone(s);
        return;
      }
    }
    // Straight into an open mouth?
    const open =
        a.gag === 'laugh' || a.gag === 'tease' || a.gag === 'inhale' || a.face === 'scream' || a.face === 'laugh',
      // (Hers is at the top of a long neck.)
      mouth =
        open &&
        !a.ko &&
        Math.abs(s.x - a.x) < a.rx * (a.kind === 'aria' ? 0.62 : 0.42) &&
        (a.kind === 'aria' ? up > 0.42 : up < 0.35 && up > -0.6);
    this.strike(
      a,
      s.food,
      s.dmg * (mouth && sings(a) ? 2 : prize(a, mouth)),
      hx,
      own ? own[1] : up,
      s.x,
      s.y,
      s.z,
      mouth,
      s.vow?.[0] === a.id ? s.vow[1] : 0,
    );
    this.cruel = false;
    if (has(s.food, 'pie')) this.blast(s, SPLASH[this.perks.pie]! * spread(s.food), a);
    if (s.food === 'rakett') this.blast(s, 1.15, a);
    if (gilt) this.blast(s, GILT, a);
    if (has(s.food, 'ice')) {
      const r = FROST[this.perks.ice]! * spread(s.food);
      for (const o of this.actors)
        if ((o !== a || o.doll) && this.solid(o) && !o.ko && this.gap(o, s.x, s.y, s.z) < r + o.rx) this.chill(o);
    }
    if (s.bounce > 0 && s.id > 0) {
      const n = this.nearest(s.x, s.y, s.z, REACH, s.hit);
      if (n) {
        s.bounce--;
        const d = Math.hypot(n.x - s.x, n.y - s.y, (n.z - s.z) * 0.6),
          T = 0.2 + d * 0.055;
        s.ax = 0;
        s.vx = (n.x + n.vx * T - s.x) / T;
        s.vy = (n.y + clamp(n.vy, -3, 1) * T - s.y) / T + (this.pull * T) / 2;
        s.vz = (n.z + 0.2 * Math.sign(s.z - n.z) - s.z) / T;
        s.t = 0;
        s.prey = n.id;
        s.over = n.z + 0.9;
        s.to = n.z - 0.4;
        return;
      }
    }
    stop();
  }
  /** Was that somebody who had surrendered? */ private cruel = false;
  /** Somebody has fallen for a figure of cardboard, and the others have seen it. */
  private torn(a: Actor, dir: number, x: number, y: number): void {
    tear(this, a, dir);
    this.mocked(x, y, 1);
  }
  /** Whoever is nearest, as it looks from the seats. */
  private nearest(x: number, y: number, z: number, r: number, not: number[]): Actor | null {
    let b: Actor | null = null,
      bd = r;
    for (const o of this.actors) {
      if (!this.solid(o) || o.ko || o.doll || not.includes(o.id)) continue;
      const d = this.gap(o, x, y, z);
      if (d < bd) {
        bd = d;
        b = o;
      }
    }
    return b;
  }
  private blast(s: Shot, r: number, not: Actor | null): void {
    this.ev({ t: 'boom', food: s.food, x: s.x, y: s.y, z: s.z, r });
    for (const o of this.actors)
      if (
        o !== not &&
        this.solid(o) &&
        !s.hit.includes(o.id) &&
        !(o.ko && this.show > 0) && // (so many go off then: those that fall are left to fall)
        this.gap(o, s.x, s.y, s.z) < r + o.rx * 0.6
      ) {
        s.hit.push(o.id);
        if (dummy(o)) {
          tear(this, o, Math.sign(o.x - s.x) || 1);
          continue;
        }
        // (Inside a box one hears it, and has to see what it was.)
        if (shut(o) && s.food !== 'gull' && s.food !== 'rakett') {
          knock(this, o);
          continue;
        }
        this.strike(
          o,
          s.food,
          1,
          clamp((s.x - o.x) / r, -1, 1) || -0.3,
          clamp((s.y - o.y) / r, -1, 1),
          lerp(o.x, s.x, 0.4),
          lerp(o.y, s.y, 0.4),
          o.z,
          false,
        );
      }
  }
  private chill(a: Actor): void {
    if (a.boss || dummy(a)) return;
    a.frozen = ICY[this.perks.ice]!;
    a.gag = null;
    a.held = null;
    this.ev({ t: 'freeze', id: a.id });
  }
  /** What hangs on a rope, all in all. */
  private load(R: Rope): number {
    let m = 0;
    for (const o of this.actors) if (o.rope === R) m += mass(o);
    return m;
  }
  /** From where a rope is tied down to the middle of all that hangs in it (that is how long a pendulum it is), and down to the lowest of them. */
  private arm(R: Rope): [number, number] {
    let m = 0,
      sum = 0,
      end = 0;
    for (const o of this.actors)
      if (o.rope === R) {
        const l = R.len - o.off + this.grip(o);
        m += mass(o);
        sum += mass(o) * l;
        end = Math.max(end, l);
      }
    return [Math.max(1.2, m ? sum / m : R.len), Math.max(1.2, end || R.len)];
  }
  /** Food pushes it to the side (`k`: with so much of what it has). Who hangs swings: the light ones far, the heavy ones
   *  hardly, and on a long rope not as fast as on a short one. */
  private push(a: Actor, dir: number, k: number, kg: number): void {
    const p = dir * k * PUNCH * kg;
    if (a.rope) this.swing(a, p / (this.load(a.rope) + JUICE * kg));
    else if (a.phase === 'float') a.b = clamp(a.b + (p * 0.13) / (mass(a) + JUICE * kg), -2, 2);
  }
  /** Its rope is set going by so much (m/s, at its hands). */
  private swing(a: Actor, v: number): void {
    const R = a.rope!;
    R.om += clamp(v / Math.max(1.2, R.len - a.off + this.grip(a)), -1.4, 1.4);
  }
  /** How it gives way: whoever hangs can only be moved along the arc of its rope, and who sits on the floor along that. */
  private gives(a: Actor): Hold {
    if (a.phase === 'fall') return loose(a, mass(a));
    if (a.phase === 'down') return { ...FIRM, xx: 1 / mass(a) };
    return a.rope && a.phase === 'hang' ? tied(this.load(a.rope), a.rope.th) : FIRM;
  }
  /** One that falls hits something that stays where it is. */
  private bounce(a: Actor, o: Actor, nx: number, ny: number, s = SOFT): void {
    const { vx, vy, spin } = o,
      H = this.gives(o);
    o.spin = 0;
    meet(a, loose(a, mass(a)), o, H, nx, ny, s);
    a.vy = Math.min(a.vy, TOSS);
    if (o.rope && H !== FIRM) this.swing(o, (o.vx - vx) * Math.cos(o.rope.th) + (o.vy - vy) * Math.sin(o.rope.th));
    o.vx = vx;
    o.vy = vy;
    o.spin = spin;
    // Nobody lies inside somebody else.
    const near = 0.75 * (reach(a, nx, ny, SPOT) + reach(o, -nx, -ny, SPOT)) - (o.x - a.x) * nx - (o.y - a.y) * ny;
    if (near <= 0) return;
    a.x -= nx * near * 0.12;
    a.y -= ny * near * 0.12;
  }

  /** hx, hy: where it is hit, from its middle, in half widths and heights. */
  private strike(
    a: Actor,
    food: Food,
    dmg: number,
    hx: number,
    hy: number,
    x: number,
    y: number,
    z: number,
    mouth: boolean,
    vow = 0,
  ): void {
    const dir = -Math.sign(hx || 0.01) * Math.min(1, 0.25 + Math.abs(hx)),
      kg = FOOD[food].kg;
    if (a.phase === 'fall' && a.ko) {
      // once more, on the way down
      a.air++;
      this.tally.air++;
      this.tally.high = Math.max(this.tally.high, a.air + 1);
      a.gape = 0;
      a.to = 0;
      a.floor = 0;
      a.vy = clamp(3 * Math.sqrt(gift(a, kg)), 3.5, 9.5) - hy * 0.8;
      a.vx = clamp(-hx * 0.6 * gift(a, kg), -5, 5);
      a.spin = clamp(a.spin * 0.3 + twirl(a, hx || 0.2, hy, kg), -11, 11);
      this.ev({ t: 'hit', id: a.id, food, x, y, z, dx: dir, dy: 1, ko: false, power: 0.8 });
      // (The prize for a boss is paid once. After that he is worth what the others are.)
      this.points(a, 'air', (this.show > 0 ? 1 : 1 + a.air) * (a.boss ? 0.1 : 1), a.air + 1);
      this.hitOk(0.024, food);
      return;
    }
    // A doll is of wood: that only sets it swinging. What is heavy enough tears it off, threads and all. (But some of them are not of wood.)
    if (a.kind === 'dukke' && a.doll) {
      if (!stout(food) && food !== 'rakett' && food !== 'gull') {
        a.hurt = 0;
        a.doll.held = Math.max(a.doll.held, 0.35);
        this.push(a, dir, 0.35, kg);
        this.ev({ t: 'wood', id: a.id, food, x, y, z, k: kg });
        return;
      }
      dmg = a.hp;
    }
    const ice = a.frozen > 0;
    if (ice) {
      a.frozen = 0;
      dmg += 1;
      this.ev({ t: 'shatter', id: a.id });
      this.crack(a);
    }
    if (a.pan) {
      a.pan = false;
      const p = this.thing('panne', a.x, a.y + a.ry, a.z + 0.2, 0.42);
      p.state = 'fall';
      p.vx = dir * 2;
      p.vy = 6;
      p.spin = 8;
      this.things.push(p);
      this.ev({ t: 'block', id: a.id, food, x, y, z, by: 'pan' });
    }
    // (Whatever it held up in front of it is gone as well.)
    if (screened(a)) unmask(this, a);
    if (mouth) this.tally.mouth++;
    if (a.boss && food === 'rakett') dmg = this.scorch(dmg);
    a.hp -= dmg;
    a.hurt = 0;
    if (a.held) {
      a.held = null;
      a.gag = null;
    }
    // His great moment: he dies, and how! (Only that he does not.)
    if (a.hp <= 0 && !ice && this.show <= 0 && dies(this, a, food)) {
      this.ev({ t: 'hit', id: a.id, food, x, y, z, dx: dir, dy: -hy * 0.5, ko: false, power: 1.1 });
      this.hitOk(mouth ? 0.045 : 0.024, food);
      this.points(a, mouth ? 'mouth' : undefined, 0.5);
      this.push(a, dir, 0.8, kg);
      return;
    }
    const ko = a.hp <= 0,
      trick = a.ruse?.kind,
      seen = ko ? foiled(a, this.cruel) : null;
    if (trick && seen?.label === 'bluff') this.sawThrough(trick);
    this.ev({
      t: 'hit',
      id: a.id,
      food,
      x,
      y,
      z,
      dx: dir,
      dy: -hy * 0.5,
      ko,
      power: (ko ? 1.2 : 1) * clamp((kg / mass(a)) ** 0.3, 0.7, 1.3),
    });
    this.hitOk(mouth ? 0.045 : 0.024, food);
    if (a.boss) {
      this.ev({
        t: 'score',
        x,
        y: y + 0.6,
        z,
        n: this.earn(Math.round(WORTH[this.mode] * this.mult * dmg)),
        ...(mouth && !ko ? { label: 'mouth' as Label } : {}),
      });
      struck(this, a, dmg, mouth, dir);
      if (!ko) {
        this.push(a, dir, 0.75, kg);
        return;
      }
    }
    if (!ko) {
      const song = strolls(a) && interrupt(this, a);
      this.points(a, song ? 'note' : mouth ? 'mouth' : undefined, song ? 1 : 0.5);
      if (a.stroll) return;
      this.push(a, dir, 0.8, kg);
      if (a.kind === 'blekk' && a.gag === 'puff') {
        this.setGag(a, 'cough', 1.0);
        a.face = 'ouch';
        a.a = this.dice.f(5, 7);
        return;
      }
      if (a.kind === 'abra' && a.phase === 'hang') {
        this.vanish(a);
        return;
      }
      if (a.kind === 'slenga') a.a = this.dice.f(4.5, 6.5);
      a.gag = null;
      a.face = 'ouch';
      a.gagT = 0;
      a.nextGag = this.dice.f(1.2, 2.5);
      return;
    }
    if (a.z < -3 && !a.small) this.tally.far++;
    if (seen?.label === 'shame') this.boo(a);
    this.points(
      a,
      seen?.label ?? (mouth ? 'mouth' : ice ? 'shatter' : a.z < -3 && !a.small ? 'far' : undefined),
      seen ? seen.k : !a.boss && (mouth || ice) ? 2 : 1,
    );
    if (a.kind === 'gele' && !a.small) {
      this.split(a, dir);
      return;
    }
    if (has(food, 'chili') && !a.boss) {
      a.hot = HEAT[Math.min(3, this.perks.chili)]! * spice(food);
      a.b = 0;
      this.ev({ t: 'heat', id: a.id });
    }
    const f = a.boss ? undefined : this.course(a, hx, hy, kg, vow);
    // (Nobody gets up as fast as one who has been found out.)
    if (f && seen && a.y - a.foot < 0.1) f.vy = Math.max(f.vy, HOP);
    this.topple(a, dir, 0, f, ice);
  }
  /** Nobody was fooled by that. */
  sawThrough(k: RuseKind): void {
    if (this.lobby) return;
    this.tally.wise++;
    this.wise.set(k, (this.wise.get(k) ?? 0) + 1);
  }
  /** It had surrendered, and the audience has seen it. */
  private boo(a: Actor): void {
    this.ev({ t: 'ruse', id: a.id, kind: 'truce', now: 'shame' });
    if (this.show <= 0) this.applause = Math.max(0, this.applause - SHAME);
  }
  /** Ice breaks, and the ice beside it breaks too, and so on. */
  private crack(a: Actor): void {
    for (const o of [...this.actors]) {
      if (o.frozen <= 0 || o === a || o.ko || o.boss || o.doll || !this.solid(o)) continue;
      if (this.gap(o, a.x, a.y, a.z) > CRACK + o.rx) continue;
      const side = Math.sign(o.x - a.x) || 1;
      o.frozen = 0;
      o.hurt = 0;
      o.hp--;
      this.ev({ t: 'shatter', id: o.id });
      this.points(o, 'shatter', o.hp <= 0 ? 1.5 : 0.5);
      if (o.hp > 0) this.push(o, side, 0.4, 1);
      else if (o.kind === 'gele' && !o.small) this.split(o, side);
      else this.topple(o, side, 1, { vx: side * 1.3, vy: 1.2, vz: 0, spin: -side * 2.5, to: 0, T: 0 }, true);
      this.crack(o);
    }
  }
  /** Points: twice as many in an act that was asked for harder. Says how many it came to. */
  earn(n: number): number {
    const p = n * (this.act.dared ? 2 : 1);
    this.score += p;
    if (this.show > 0) this.bill.score += p;
    return p;
  }
  /** Whoever hangs further in is worth more. */
  points(a: Actor, label: Label | undefined, k: number, n?: number): void {
    const p = this.earn(
      Math.round(CAST[a.kind].points * k * this.mult * (a.small ? 0.5 : 1) * (a.z < -3 ? 1.5 : a.z < -1.2 ? 1.2 : 1)),
    );
    if (p || label)
      this.ev({
        t: 'score',
        x: a.x,
        y: a.y + a.ry + 0.25,
        z: a.z,
        n: p,
        ...(label ? { label } : {}),
        ...(n ? { k: n } : {}),
      });
  }
  /** A golden one: next in line at once, if there is only an ordinary one there. */
  private gild(): void {
    this.tally.gold++;
    if (this.after === 'tomat') this.after = 'gull';
    else this.gold = Math.max(this.gold, Math.min(2, this.gold + 1));
    this.ev({ t: 'gold' });
  }
  /** The next one lies in the sling already. */
  private ready(): void {
    this.good = true;
    // (Rockets keep time: see SALVO.)
    if (this.show <= 0) this.reload = Math.min(this.reload, 0.02);
  }
  private hitOk(clap: number, food?: Food): void {
    const m = this.mult;
    this.hits++;
    // Rockets find their way by themselves: what one brings along into a showtime is what one takes out of it. (The last of them land when it is over.)
    if (this.show > 0 || food === 'rakett') return;
    this.ready();
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    if (this.mult > m) this.ev({ t: 'streak', mult: this.mult });
    if (this.streak % ROW === 0 && !this.lobby) this.gild();
    this.please(clap * (1 + WARM * Math.min(this.streak, HOTTEST)));
  }
  please(k: number): void {
    if (this.show > 0 || this.state !== 'play') return;
    const since = this.shows ? REST[Math.min(REST.length - 1, this.act.n - this.showAt)]! : EAGER,
      own = (1 + FANS * this.perks.fans) * (this.mode === 'lett' ? 1.15 : 1);
    this.applause = Math.min(1, this.applause + (k * CLAP * since * own) / (1 + 0.09 * (this.like - 1)));
    // All the lamps are lit: showtime. (If the act is as good as over, it waits for the next one.)
    if (this.applause >= 1 && this.more >= 2) this.party();
  }

  /** Loses its grip, and sets off the way it was knocked. Whatever it had goes with it. (`ice`: it was frozen to the bone.) */
  private topple(a: Actor, dir: number, chain: number, f?: Flight, ice = false): void {
    const wasHang = a.phase === 'hang' || a.phase === 'float' || a.phase === 'fly' || a.phase === 'leap';
    a.phase = 'fall';
    a.t = 0;
    a.ko = true;
    a.chain = Math.max(a.chain, chain);
    a.gag = null;
    a.held = null;
    if (a.ruse) foiled(a, false);
    this.downed(a);
    if (a.boss) this.tally.kings++;
    a.vx = clamp(a.vx * 0.35, -2, 2) + dir * (wasHang ? 0.8 : 1.6);
    a.vy = a.boss ? 1.2 : wasHang ? 3.0 : 5.4;
    a.rope = null;
    const turn = this.dice.f(3, 6.5) * (a.boss ? 0.25 : 1);
    a.to = 0;
    if (f) {
      a.vx = f.vx;
      a.vy = f.vy;
      a.vz = f.vz;
      a.to = f.to;
      a.eta = f.T;
    }
    a.floor = 0;
    a.spin = f ? f.spin : -dir * turn || 4;
    a.face = 'scream';
    if (a.umbrella) a.umbrella = false;
    if (a.bun) this.free(a);
    unbox(a);
    if (a.kind === 'pysen' && !ice && a.frozen <= 0) this.pop(a, f);
    if (a.tower) this.collapse(a, chain);
    // The end of a boss is the end of its act: nobody else comes on.
    if (a.boss) {
      this.act.cues.length = 0;
      this.gloom = false;
      const hat = HATS[a.kind];
      if (hat) {
        const c = this.thing(hat, a.x, a.y + (Math.cos(a.angle) > 0 ? 1.6 : -0.9), a.z, 0.5);
        c.state = 'fall';
        c.vy = 7;
        c.vx = -dir * 1.5;
        c.spin = 4;
        this.things.push(c);
      }
      for (const o of this.actors)
        if (o !== a && !o.ko && this.solid(o)) {
          o.hp = 0;
          this.points(o, undefined, 1);
          this.topple(o, Math.sign(o.x - a.x) || 1, 1);
        }
    }
  }
  /** The stopper is out: off he goes, first where he was sent and then wherever there is somebody, until there is no air left in him. */
  private pop(a: Actor, f?: Flight): void {
    const o = f?.to ? this.find(f.to) : undefined,
      vx = f?.vx ?? a.vx,
      vy = f?.vy ?? a.vy,
      v = Math.hypot(vx, vy) || 1;
    a.hot = AIR;
    a.to = o ? o.id : 0;
    a.b = o ? Math.hypot(o.x - a.x, o.y - a.y) / JET + 0.1 : 0.3;
    a.vx = (vx / v) * JET;
    a.vy = (vy / v) * JET;
    a.vz = f?.vz ?? 0;
    this.ev({ t: 'pop', id: a.id });
  }
  /** With nobody left to stand on, the one above comes down too, and so on up. */
  private collapse(a: Actor, chain: number): void {
    const o = this.actors.find((b) => b.under === a.id && !b.ko);
    if (!o) return;
    const n = chain + 1,
      side = n % 2 ? -1 : 1;
    // (All three at once: only then is it the tower that has gone.)
    if (!a.under) this.sent('tower');
    o.hp = 0;
    o.hurt = 0;
    this.tally.knock++;
    this.tally.most = Math.max(this.tally.most, n + 1);
    this.ev({ t: 'knock', id: o.id, by: a.id, chain: n });
    this.points(o, 'tower', 1 + n * 0.5, n + 1);
    this.please(0.015);
    this.topple(o, side, n, { vx: side * 0.9 + a.vx * 0.2, vy: 0, vz: 0, spin: -side * 1.6, to: 0, T: 0 });
  }
  private split(a: Actor, dir: number): void {
    if (a.id < 0) return;
    // (Neither half of it can hold on to a bun.)
    if (a.bun) this.free(a);
    this.ev({ t: 'split', id: a.id });
    for (const s of [1, -1]) {
      const b = this.make('gele', a.x + s * 0.3, 0, true);
      b.suit = a.suit;
      b.extra = a.extra;
      b.y = a.y;
      b.z = a.z;
      b.hp = b.max = 1;
      b.phase = 'hop';
      b.vx = s * 2.0 + dir * 0.5;
      b.vy = 5.5;
      b.face = 'wow';
      b.b = 1;
      this.actors.push(b);
      this.ev({ t: 'enter', id: b.id, first: false });
    }
    this.leave(a);
    this.downed(a);
  }
  private sent(m: Member): void {
    this.felled.set(m, (this.felled.get(m) ?? 0) + 1);
  }
  private downed(a: Actor): void {
    this.kos++;
    if (this.show > 0) this.bill.n++;
    if (a.kind !== 'dukke') this.sent(a.kind);
  }

  /** Those that fall take others with them: whoever is hit hard enough loses the grip, and what one of the two loses of
   *  speed the other gets, by what they weigh. */
  private bump(): void {
    for (const a of this.actors) {
      const hot = a.hot > 0;
      if (a.id < 0 || a.phase !== 'fall' || !a.ko || dummy(a) || (a.t < 0.1 && !hot)) continue;
      for (const o of this.actors) {
        if (o === a || o.id < 0 || o.ko || Math.abs(a.z - o.z) > 0.9 || !this.solid(o)) continue;
        // (Acrobats know how to fall: not on the one they stood on.)
        if (o.tower && o.tower === a.tower) continue;
        const x = o.x - a.x,
          y = o.y - a.y;
        const past = Math.hypot(x / (a.rx + o.rx), y / (a.ry + o.ry));
        if (a.met === o.id && past > 0.95) a.met = 0;
        if (past > TOUCH) continue;
        const far = Math.hypot(x, y),
          side = Math.sign(x) || 1,
          nx = far ? x / far : 0,
          ny = far ? y / far : -1,
          // How fast they come together.
          v = (a.vx - o.vx) * nx + (a.vy - o.vy) * ny;
        if (v <= 0 && !hot) continue;
        if (shut(o)) {
          this.bounce(a, o, nx, ny, LID);
          if (v > 1.5 && knock(this, o)) this.ev({ t: 'thing', id: o.id, what: 'hit', x: a.x, y: o.y + o.ry, z: o.z });
          continue;
        }
        if (o.umbrella && o.phase === 'float' && a.y > o.y) {
          this.bounce(a, o, nx, ny, CANOPY);
          a.vy = Math.max(a.vy, 3);
          this.ev({ t: 'thing', id: o.id, what: 'hit', x: o.x, y: o.y + 1.1, z: o.z });
          continue;
        }
        const ma = mass(a),
          mo = mass(o);
        if (a.met === o.id || (!hot && (o.boss ? v < 2 : ((1 + SOFT.spring) * v) / (1 + mo / ma) < GRIP))) {
          this.bounce(a, o, nx, ny);
          continue;
        }
        a.to = 0;
        a.chain++;
        this.tally.knock++;
        this.tally.most = Math.max(this.tally.most, a.chain + 1);
        const n = heavy(a) || (hot && a.kind !== 'pysen') ? 3 : 1,
          dmg = o.boss && (this.show > 0 || a.extra) ? this.scorch(n) : n;
        o.hp -= dmg;
        o.pan = false;
        o.hurt = 0;
        this.ev({ t: 'knock', id: o.id, by: a.id, chain: a.chain });
        this.please(0.01 + 0.005 * a.chain);
        if (o.boss && o.hp > 0)
          this.ev({
            t: 'score',
            x: o.x,
            y: o.y + o.ry + 0.25,
            z: o.z,
            n: this.earn(Math.round(WORTH[this.mode] * this.mult * dmg)),
            label: 'chain',
            k: a.chain + 1,
          });
        else this.points(o, 'chain', o.hp <= 0 ? 1 + a.chain * 0.5 : 0.5, a.chain + 1);
        const falls = o.hp <= 0 && !o.boss;
        if (falls && !(o.kind === 'gele' && !o.small)) {
          // It has let go, and from now on they are equals.
          o.spin = 0;
          meet(a, loose(a, ma), o, loose(o, mo), nx, ny, SOFT);
          this.topple(o, side, a.chain, { vx: o.vx, vy: o.vy, vz: a.vz * 0.35, spin: o.spin, to: 0, T: 0 });
        } else {
          this.bounce(a, o, nx, ny);
          if (falls) this.split(o, side);
          else if (o.hp <= 0) this.topple(o, 1, 0);
          else {
            a.met = o.id;
            o.gag = null;
            o.face = 'ouch';
          }
        }
        if (hot && o.hp > 0) {
          // Whoever stands that is not hit again at once: off it comes, and out of a boss with a bang.
          a.vx = -nx * JET;
          a.vy = -ny * JET;
          a.b = 0.32;
          if (o.boss && a.kind !== 'pysen') a.hot = Math.min(a.hot, 0.3);
        }
      }
    }
  }
  /** Those that fall are in each other's way too, and those that lie there are in everybody's. */
  private clash(): void {
    const l = this.actors.filter(
      (a) => a.id > 0 && a.ko && a.hot <= 0 && !dummy(a) && (a.phase === 'fall' || a.phase === 'down'),
    );
    for (let i = 0; i < l.length; i++)
      for (let k = i + 1; k < l.length; k++) {
        const a = l[i]!,
          b = l[k]!;
        if (Math.abs(a.z - b.z) > 0.8 || (a.phase === 'down' && b.phase === 'down')) continue;
        const x = b.x - a.x,
          y = b.y - a.y,
          far = Math.hypot(x, y),
          nx = far ? x / far : 0,
          ny = far ? y / far : -1,
          near = 0.85 * (reach(a, nx, ny, SPOT) + reach(b, -nx, -ny, SPOT)) - far;
        if (near <= 0) continue;
        const A = this.gives(a),
          B = this.gives(b);
        const j = meet(a, A, b, B, nx, ny, SOFT);
        if (j > 1.2)
          this.ev({
            t: 'dunk',
            id: a.id,
            by: b.id,
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            z: Math.max(a.z, b.z),
            k: Math.min(1, j / 7),
          });
        // Out of each other again, the light one further.
        const wa = A.xx / (A.xx + B.xx),
          d = near * 0.15;
        a.x -= nx * d * wa;
        b.x += nx * d * (1 - wa);
        if (a.phase === 'fall') a.y -= ny * d * wa;
        if (b.phase === 'fall') b.y += ny * d * (1 - wa);
      }
  }

  /** Those that hang side by side in the same row get in each other's way: they swing into each other and apart again, and the heavy one hardly notices. */
  private jostle(h: number): void {
    const l = this.actors;
    for (let i = 0; i < l.length; i++)
      for (let k = i + 1; k < l.length; k++) {
        const a = l[i]!,
          b = l[k]!;
        if (
          a.phase !== 'hang' ||
          b.phase !== 'hang' ||
          a.boss ||
          b.boss ||
          !a.rope ||
          !b.rope ||
          a.rope === b.rope ||
          Math.abs(a.z - b.z) > 0.55 ||
          a.y > 9.6 ||
          b.y > 9.6 ||
          dummy(a) ||
          dummy(b)
        )
          continue;
        const near = 0.8 - Math.hypot((a.x - b.x) / (a.rx + b.rx), (a.y - b.y) / (a.ry + b.ry));
        if (near <= 0) continue;
        const A = a.rope,
          B = b.rope,
          s = Math.sign(b.x - a.x) || (A.ax < B.ax ? 1 : -1),
          la = Math.max(1.2, A.len + this.grip(a) - a.off),
          lb = Math.max(1.2, B.len + this.grip(b) - b.off),
          ma = this.load(A),
          mb = this.load(B),
          v = (A.om * la - B.om * lb) * s;
        // They are soft: the deeper in, the harder apart. And what comes with a swing is thrown back.
        const f = near * 46 * h;
        A.om -= (s * f) / ma / la;
        B.om += (s * f) / mb / lb;
        if (v < 0.35) continue;
        const j = (1.55 * v) / (1 / ma + 1 / mb);
        A.om -= (s * j) / ma / la;
        B.om += (s * j) / mb / lb;
        const hit = Math.min(a.hurt, b.hurt);
        if (v < 0.7) continue;
        this.ev({
          t: 'dunk',
          id: a.id,
          by: b.id,
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          z: Math.max(a.z, b.z),
          k: Math.min(1, v / 4),
        });
        // Hard enough, and the lighter one loses its grip; but only when it was a hit that began it.
        const c = ma < mb ? a : b,
          kick = j / Math.min(ma, mb),
          to = c === a ? -s : s;
        if (kick > LOSE && hit < 2.5 && !c.ko && !c.doll && this.state === 'play') {
          const all = l.filter((o) => o.rope === c.rope);
          all.forEach((o, n) => {
            o.hp = 0;
            o.pan = false;
            this.tally.knock++;
            this.ev({ t: 'knock', id: o.id, by: (c === a ? b : a).id, chain: n + 1 });
            this.points(o, 'chain', 1.5, n + 2);
            this.please(0.012);
            this.topple(o, to, n + 1, { vx: to * Math.min(5, kick * 0.8), vy: 1, vz: 0, spin: -to * 2.5, to: 0, T: 0 });
          });
        }
      }
  }

  // ------------------------------------------------------------ things on the stage

  private thump(t: Thing, s: Shot): void {
    this.ev({ t: 'thing', id: t.id, what: 'hit', x: s.x, y: s.y, z: s.z });
    s.hit.push(0);
    if (t.kind === 'sekk') {
      t.state = 'fall';
      t.vy = 0;
      t.t = 0;
      this.ready();
    }
    if (t.kind === 'gong') {
      t.t = 0;
      if (this.gongRest <= 0) {
        this.ready();
        this.gongRest = 11;
        this.hush = 2.3;
        this.ev({ t: 'gong' });
        for (const a of this.actors)
          if (!a.ko && !a.boss && !a.doll && a.phase !== 'down' && a.phase !== 'exit') {
            this.setGag(a, 'ears', 2.3);
            a.face = 'ouch';
          }
      }
    }
    if (t.kind === 'spak') {
      t.t = 0;
      const H = this.hatch;
      this.ready();
      if (H.open <= 0 && H.rest <= 0) {
        H.open = DROP.open;
        H.rest = DROP.rest;
        H.n = 0;
        this.ev({ t: 'hatch', on: true });
      }
    }
    if (t.kind === 'pinata') {
      t.vx += clamp(t.x - s.x, -0.3, 0.3) * 6 + 0.8 * this.dice.sign();
      this.hitOk(0.015, s.food);
      if ((t.hp -= s.dmg) <= 0) {
        this.please(0.14);
        this.ev({ t: 'score', x: t.x, y: t.y + 0.5, z: t.z, n: this.earn(120 * this.mult) });
        this.ev({ t: 'thing', id: t.id, what: 'break', x: t.x, y: t.y, z: t.z });
        t.state = 'gone';
      }
    }
  }
  private drop(t: Thing, h: number): void {
    t.t += h;
    if (t.kind === 'pinata') {
      t.y += ((t.t > 15 ? 11.5 : 6.4) - t.y) * (1 - Math.exp(-1.6 * h));
      t.vx += (-t.angle * 9 - t.vx * 0.6) * h;
      t.angle += t.vx * h * 0.6;
      if (t.t > 15 && t.y > 10.8) t.state = 'gone';
      return;
    }
    if (t.state !== 'fall') return;
    const L = LOOSE[t.kind] ?? LOOSE.panne!,
      g = this.moon ? SINK : G;
    sail(t, g, L.top, h);
    for (const a of this.actors) {
      if (
        a.ko ||
        !this.solid(a) ||
        a.boss ||
        t.kind === 'krone' ||
        t.kind === 'lue' ||
        (t.kind === 'panne' && t.t < 0.35) ||
        this.gap(a, t.x, t.y, t.z) > (Math.min(a.rx, a.ry) + t.r * 0.8) * 0.95
      )
        continue;
      const far = Math.hypot(a.x - t.x, a.y - t.y),
        nx = far ? (a.x - t.x) / far : 0,
        ny = far ? (a.y - t.y) / far : -1;
      if ((t.vx - a.vx) * nx + (t.vy - a.vy) * ny <= 0) continue;
      if (a.umbrella && a.phase === 'float') {
        meet(t, loose(t, L.kg), a, FIRM, nx, ny, CANOPY);
        t.vy = Math.max(t.vy, 3);
        continue;
      }
      this.ev({ t: 'knock', id: a.id, by: 0, chain: 1 });
      if (t.kind === 'sekk') this.tally.bag++;
      this.hitOk(0.05);
      this.points(a, t.kind === 'sekk' ? 'bag' : 'pan', 2);
      a.hp = 0;
      a.pan = false;
      a.spin = 0;
      meet(t, loose(t, L.kg), a, loose(a, mass(a)), nx, ny, SOFT);
      if (a.kind === 'gele' && !a.small) this.split(a, 1);
      else this.topple(a, Math.sign(nx) || 1, 1, { vx: a.vx, vy: a.vy, vz: 0, spin: a.spin, to: 0, T: 0 });
    }
    const hard = -t.vy,
      hit = ground(t, L.kg, L.of, g, h) > 0;
    if (hit && (!t.floor || hard > 1.5))
      this.ev({ t: 'thing', id: t.id, what: 'land', x: t.x, y: 0, z: t.z, k: clamp((hard * Math.sqrt(L.kg)) / 14) });
    if (!hit && !t.floor) return;
    t.floor += h;
    if (!(hit && calm(t)) && t.floor < 1.8) return;
    t.state = 'rest';
    t.vx = t.vy = t.spin = 0;
    t.t = 0;
    if (t.kind === 'sekk' || t.kind === 'panne') t.r = 0;
  }
}
