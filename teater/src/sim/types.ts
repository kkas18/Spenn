import type { FaceName } from '../actors/puppet';
import type { Creature } from '../actors/models';

/** The rules of the play, without a picture. Lengths are metres on the
 *  stage, the floor is y 0, the slingshot stands at z 7 and the monsters come
 *  down in three rows further in, with painted scenery between them. */
/** What two kinds of special food become when they are stirred together (recipes.ts). */
export type DishId =
  'puffs' | 'scoops' | 'salad' | 'salsa' | 'icecake' | 'roll' | 'pizza' | 'sorbet' | 'alaska' | 'grill';
export type Food = 'tomat' | 'cherry' | 'pai' | 'iskrem' | 'melon' | 'chili' | 'rakett' | 'gull' | DishId;
export type Mode = 'vanlig' | 'lett' | 'vrien';
export const MODES: readonly Mode[] = ['vanlig', 'lett', 'vrien'];
/** What can go wrong with an act: the lamps go out, there is a storm, or nothing weighs anything. And only on tour (tour.ts):
 *  there are trapdoors beside the buns and a lever that opens them, the theatre is at sea, or the buns ride on a belt. */
export type Twist = 'dark' | 'storm' | 'moon' | 'hatch' | 'sea' | 'belt';

export type Phase =
  | 'hang' // on a rope, on its way down
  | 'fly'
  | 'dive'
  | 'float'
  | 'leap' // between two ropes
  | 'peek' // pops up from behind the hill, makes faces and ducks again
  | 'over' // up and over the hill, towards us
  | 'fall' // has lost its grip
  | 'down' // flat on the floor, seeing stars
  | 'exit' // through the trapdoor, or fetched by the hook
  | 'land'
  | 'run'
  | 'grab'
  | 'flee'
  | 'hop'
  | 'eat'
  | 'swoop' // the king on his swing, down past the buns and up again
  | 'bridge' // Snorre on his bridge, where nobody reaches him
  | 'dangle' // and under it, upside down in his own threads
  | 'tiptoe' // Lusken on his way in, as small as he is
  | 'shade' // when he has put the lamps out: nothing but a shadow, and food goes through it
  | 'bare' // the light has burst it, and there he hangs, paddling with his ears
  | 'stroll' // over the floor from the wings, with a stop here and there (floor.ts)
  | 'shoulders' // on top of somebody who does
  | 'creep' // over the floor too, but behind a painted bush, and only when nobody looks (tricks.ts)
  | 'swoon' // dead, for as long as anybody looks (tricks.ts)
  | 'prance'; // back with the bun it got away with, to make fun of us (thief.ts)

export type Gag =
  | 'wave'
  | 'tease'
  | 'butt'
  | 'laugh'
  | 'swing'
  | 'nap'
  | 'puff'
  | 'hold'
  | 'shield'
  | 'ears'
  | 'inhale'
  | 'burp'
  | 'cough'
  | 'yum'
  | 'gloat'
  | 'giddy' // shows off what it has got hold of; does not know up from down
  | 'bow'
  | 'duck'
  | 'blow' // takes the applause; gets out of the way of something; blows the lamps out
  | 'swell' // fills himself with air, and is very proud of it
  | 'crank'
  | 'boo' // the box is about to open; here he is
  | 'breath'
  | 'sing' // and the diva takes a deep breath, and lets go
  | 'ham' // dies for the gallery
  | 'flag' // surrenders, or so it says
  | 'sniff'
  | 'sneeze' // something tickles its nose; and there it comes
  | 'strain'
  | 'toot' // has had too many beans
  | 'hic'
  | 'yawn'
  | 'jig'
  | 'hide'; // has the hiccups; cannot keep its eyes open; dances; is not there, for it has its hands before its eyes

/** What some of them are up to, and nobody is meant to see through (tricks.ts): which trick, which part of it, for how long
 *  now and how long all in all, for how long somebody has looked, and whether it has been found out. */
export const RUSE_KINDS = ['swoon', 'screen', 'truce', 'card', 'bluff'] as const;
export type RuseKind = (typeof RUSE_KINDS)[number];
export interface Ruse {
  kind: RuseKind;
  now:
    | 'wait' // nobody knows yet
    | 'walk'
    | 'still'
    | 'sneeze'
    | 'burst'
    | 'caught' // sneaks, is a bush, cannot be one any longer, stands there and has nothing to hide behind
    | 'act'
    | 'drop'
    | 'dead'
    | 'peep' // is hit, goes down, is dead, has a look
    | 'flag'
    | 'climb'
    | 'slide' // waves; goes home; has been joking
    | 'torn'
    | 'flop'; // was cardboard all the time
  t: number;
  T: number;
  eyed: number;
  out: boolean;
  /** How wide and high it is when it stands, and how far up its middle is then. */ body: [number, number, number];
}

/** What a boss is up to (bosses.ts): which part of its number, how long it has been at it and is to be, how many hits it
 *  still takes to stop it, which number it is in the row, where it set off, and whether the moment that counts is over. */
export type Move =
  | 'plain'
  | 'greet'
  | 'rest'
  | 'breathe'
  | 'swing'
  | 'sweep'
  | 'gloat'
  | 'giddy'
  | 'stomp'
  | 'dolls'
  | 'totter'
  | 'dangle'
  | 'climb'
  | 'sneak'
  | 'lurk'
  | 'slip'
  | 'creep'
  | 'snatch'
  | 'carry'
  | 'bare';
export interface Plot {
  now: Move;
  t: number;
  T: number;
  need: number;
  n: number;
  x: number;
  y: number;
  z: number;
  over: boolean;
  /** Lusken: how far the light has got with his shadow (0 .. 1), and the shadows that are nobody's. */ burn: number;
  twins: Twin[];
}
/** A shadow with nobody in it: where it is and where it is going, how long it stays there, how far the light has got with it, and how long it is gone. */
export interface Twin {
  x: number;
  y: number;
  tx: number;
  ty: number;
  wait: number;
  burn: number;
  gone: number;
}

/** A rope from the flies (or from `top`, if it is tied lower down). Those on it share it: `tick` keeps it from being
 *  moved twice. `drive` is how far it is made to swing (radians). */
export interface Rope {
  ax: number;
  len: number;
  th: number;
  om: number;
  drive: number;
  tick: number;
  top?: number;
}

/** One of Snorre's dolls: where it hangs, what it is made to do and for how long now, and how long a knock holds it up. */
export interface Doll {
  home: number;
  job: 'come' | 'hang' | 'down' | 'take' | 'up';
  t: number;
  held: number;
}

/** Somebody on the way over the floor: walking, gathering itself, in the middle of its number, or getting over a blow;
 *  how long it has been at it and is to be; which stop it is on its way to, and where that is. */
export interface Stroll {
  now: 'walk' | 'wind' | 'on' | 'rest';
  t: number;
  T: number;
  leg: number;
  x: number;
  z: number;
  /** How long the number is that comes when it has gathered itself. */ on: number;
  /** How far out of his box Eskil is (0 .. 1). */ out: number;
}

/** Somebody who is back with its loot: running in, singing, chewing, on the way to the next place, full and proud, or on its
 *  way off; for how long, and how long that is to take; which stop it is, how many bites it has had, where it is going; and
 *  when it hops: from where, to where, how much of that is left, and how often it has done so here. */
export interface Loot {
  now: 'in' | 'sing' | 'bite' | 'skip' | 'burp' | 'off';
  t: number;
  T: number;
  at: number;
  n: number;
  x: number;
  from: number;
  to: number;
  leap: number;
  hops: number;
}

export interface Actor {
  id: number;
  kind: Creature;
  suit: number;
  size: number;
  /** Half its width and height, and how far the feet are below its middle. */
  rx: number;
  ry: number;
  foot: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: Phase;
  t: number;
  hp: number;
  max: number;
  pan: boolean;
  umbrella: boolean;
  bun: boolean;
  ko: boolean;
  small: boolean;
  /** Only here to dance: gone when the show is over. */ extra: boolean;
  boss: boolean;
  rope: Rope | null;
  off: number;
  face: FaceName;
  gag: Gag | null;
  gagT: number;
  nextGag: number;
  /** What it does first of all (null: whatever comes to mind). */ debut: Gag | null;
  /** Tumbling through the air, and which way it faces (0 to the house). */
  angle: number;
  spin: number;
  /** Seconds since it first touched the floor on its way down (0: it has not). */ floor: number;
  yaw: number;
  frozen: number;
  hot: number;
  /** Its number in the chain, and how often it was hit on the way down. */
  chain: number;
  air: number;
  /** Who stood it when it ran into him: he is not hit again before they have been apart (0: nobody). */ met: number;
  /** Seconds since it was last hit; seconds it has been aimed at. */
  hurt: number;
  aimed: number;
  /** Seconds the lamp has been on it, in the dark. */ lit: number;
  /** Its own timers (ink, catching, vanishing, burping). */
  a: number;
  b: number;
  held: Food | null;
  exit: 'trap' | 'hook' | 'poof';
  side: 1 | -1;
  /** In a hurry to get on: how far down it comes before it takes its time (0: no hurry). */
  rush: number;
  /** Came in by the door, and is on tiptoe until it is near enough to make a run for it. */ sly?: boolean;
  /** Its rope is gone, and it has not quite understood yet: so long it looks at what is left of it. */
  gape: number;
  /** Knocked off: into whom it flies, and how long until it is there (0: nobody). */
  to: number;
  eta: number;
  /** Only those who come over the floor; and of the acrobats, whose tower it is in, and on whose shoulders. */ stroll?: Stroll;
  tower?: number;
  under?: number;
  /** Bosses only. */ plot?: Plot;
  /** Those with something up their sleeve. */ ruse?: Ruse;
  /** Those who are back with a bun. */ loot?: Loot;
  /** Dolls only: of wood, so only their threads can be hit to any purpose. */ doll?: Doll;
}

export interface Shot {
  id: number;
  food: Food;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  r: number;
  dmg: number;
  pierce: number;
  bounce: number;
  home: number;
  prey: number;
  hit: number[];
  /** Those thrown together: how many are still in the air, and has any of them hit something? (None: it cannot miss.) */ crew?: {
    n: number;
    hit: boolean;
  };
  /** How the wind bends its way. */ ax: number;
  /** Where on the one aimed at the sight was (from its middle, in half widths and heights), when that is what counts and not where the food happens to land. */ lean?: [
    number,
    number,
  ];
  /** What the sight showed when it was let go: who would fall, and into whom. */ vow?: [number, number];
  /** The one whose rope the sight was locked on. */ cut?: number;
  /** Nobody nearer than `over` is hit, and no sheet nearer than `to`: it flies over their heads. */ over: number;
  to: number;
}

export interface Thing {
  id: number;
  kind: 'sekk' | 'panne' | 'pinata' | 'gong' | 'bolle' | 'krone' | 'lue' | 'spak';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  /** Half its width and height. */ rx: number;
  ry: number;
  hp: number;
  state: 'rest' | 'fall' | 'gone' | 'in';
  t: number;
  /** Seconds since it first touched the floor. */ floor: number;
  spin: number;
  angle: number;
}

/** The painted sheets, as far as food is concerned; whoever has painted them answers. */
export interface Scenery {
  /** How far in is what one sees at this place of the picture, past everybody? */ depth(
    px: number,
    py: number,
  ): number;
  /** Does a sheet stop food that is here, on its way from z0 in to z1? How far in it stands. */ stops(
    x: number,
    y: number,
    z0: number,
    z1: number,
  ): number | null;
}

export type PerkId =
  'cherry' | 'pie' | 'ice' | 'melon' | 'chili' | 'bounce' | 'quick' | 'calm' | 'bun' | 'fans' | 'nose' | 'twice';
/** For the next act only: what there is to choose from when one has nearly everything. */
export type TreatId = 'gilt' | 'clap' | 'purse';
export type Offer = PerkId | TreatId | DishId;

export type Label =
  | 'far'
  | 'mouth'
  | 'chain'
  | 'air'
  | 'saved'
  | 'pan'
  | 'bag'
  | 'shatter'
  | 'crash'
  | 'streak'
  | 'umbrella'
  | 'caught'
  | 'rope'
  | 'zap'
  | 'brake'
  | 'tangle'
  | 'lit'
  | 'tower'
  | 'note'
  | 'knock'
  | 'bluff'
  | 'spared'
  | 'shame'
  | 'trap'
  | 'nabbed';

export type Ev =
  | { t: 'act'; n: number }
  | { t: 'enter'; id: number; first: boolean }
  | { t: 'shoot'; id: number; food: Food; tx: number; ty: number; tz: number }
  | {
      t: 'hit';
      id: number;
      food: Food;
      x: number;
      y: number;
      z: number;
      dx: number;
      dy: number;
      ko: boolean;
      power: number;
    }
  | {
      t: 'block';
      id: number;
      food: Food;
      x: number;
      y: number;
      z: number;
      by: 'pan' | 'umbrella' | 'box' | 'screen' | 'card';
    }
  | { t: 'splat'; food: Food; x: number; y: number; z: number; on: 'back' | 'floor' | 'curtain' }
  | { t: 'boom'; food: Food; x: number; y: number; z: number; r: number }
  | { t: 'cut'; ids: number[]; food: Food; x: number; y: number; z: number } // a rope torn off above somebody's hands
  | { t: 'dunk'; id: number; by: number; x: number; y: number; z: number; k: number } // two on their ropes have swung into each other
  | { t: 'knock'; id: number; by: number; chain: number }
  | { t: 'land'; id: number; hard: number }
  | { t: 'exit'; id: number }
  | { t: 'gone'; id: number }
  | { t: 'score'; x: number; y: number; z: number; n: number; label?: Label; k?: number }
  | { t: 'miss' }
  | { t: 'dry' } // let go of with nothing in the sling
  | { t: 'streak'; mult: number }
  | { t: 'grab'; id: number }
  | { t: 'stolen'; id: number }
  | { t: 'saved'; id: number; x: number; y: number; z: number }
  | { t: 'bun' }
  | { t: 'gift' } // a bun from the audience
  | { t: 'ink'; id: number }
  | { t: 'throw'; id: number; food: Food }
  | { t: 'caught'; id: number; food: Food }
  | { t: 'puff'; id: number; x: number; y: number; z: number }
  | { t: 'freeze'; id: number }
  | { t: 'shatter'; id: number }
  | { t: 'heat'; id: number }
  | { t: 'split'; id: number }
  | { t: 'pop'; id: number } // the stopper is out, and off he goes
  | { t: 'spice' | 'scorch'; id: number } // a chilli before he breathes in; and there goes a bun, burnt to a crisp
  | { t: 'thing'; id: number; what: 'hit' | 'land' | 'break'; x: number; y: number; z: number; k?: number }
  | { t: 'brush'; x: number; y: number; k: number } // swung into the curtain at the side
  | { t: 'dark'; on: boolean } // the lamps go out, or come back
  | { t: 'gust'; to: number } // it begins to blow (to the right: more than 0), or falls calm (0)
  | { t: 'hatch'; on: boolean } // the trapdoors beside the buns fall open, or shut again
  | { t: 'sink'; id: number } // and down through one of them somebody goes
  | { t: 'roll'; to: number } // the ship leans the other way now
  | { t: 'belt'; to: number } // the belt with the buns sets off (to the right: more than 0), or stops (0)
  | { t: 'static'; id: number }
  | { t: 'bolt'; id: number; x: number; y: number; z: number } // lightning is on its way to somebody (0: nobody), and strikes
  | { t: 'gong' }
  | { t: 'burp'; id: number }
  | { t: 'inhale'; id: number }
  | { t: 'huff'; id: number }
  | { t: 'sweep'; id: number }
  | { t: 'brake'; id: number } // the king gathers himself, comes down on his swing, is stopped
  | { t: 'wood'; id: number; food: Food; x: number; y: number; z: number; k: number } // food against wood: a doll (id) or the front of the bridge (0)
  | { t: 'duck'; id: number }
  | { t: 'haul'; id: number }
  | { t: 'tangle'; id: number }
  | { t: 'climb'; id: number } // Snorre ducks, sends a doll down, falls off his bridge, scrambles up again
  | { t: 'shade'; id: number }
  | { t: 'bare'; id: number; x: number; y: number; z: number }
  | { t: 'prowl'; id: number } // Lusken gets his shadow round him, loses it in the light, sets off for the buns
  | { t: 'through'; id: number; food: Food; x: number; y: number; z: number }
  | { t: 'fake'; x: number; y: number; z: number } // food goes right through a shadow (0: nobody's), and there was nobody in the one the light was on
  | { t: 'peek'; id: number }
  | { t: 'laugh'; id: number }
  | { t: 'gag'; id: number; gag: Gag }
  | { t: 'ruse'; id: number; kind: RuseKind; now: Ruse['now'] | 'grab' | 'shame' } // the next part of a trick (and: it got there with it; that was not nice)
  | { t: 'loot'; id: number; now: Loot['now'] | 'hop' | 'crunch'; n: number } // the next part of a thief's return; a hop, a bite (n: so many it has had)
  | { t: 'gold' } // so many hits in a row: a golden tomato is on its way
  | { t: 'show'; on: true }
  | { t: 'show'; on: false; n: number; score: number } // so many were sent off, for so many points
  | {
      t: 'clear';
      n: number;
      /** What daring brought (nothing was lost): a bun, or points if the plate is full. */ won: 'bun' | 'bonus' | null;
    }
  | { t: 'over' };
