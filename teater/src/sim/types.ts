import type { FaceName } from '../actors/puppet';
import type { Creature } from '../actors/models';

/** The rules of the play, without a picture. Lengths are metres on the
 *  stage, the floor is y 0, the play happens at z 0 and the slingshot stands
 *  at z 7. */
export type Food = 'tomat' | 'cherry' | 'pai' | 'iskrem' | 'melon' | 'chili' | 'rakett';
export type Mode = 'vanlig' | 'lett';

export type Phase =
  | 'hang'      // on a rope, on its way down
  | 'fly' | 'dive' | 'float'
  | 'leap'      // between two ropes
  | 'fall'      // has lost its grip
  | 'down'      // flat on the floor, seeing stars
  | 'exit'      // through the trapdoor, or fetched by the hook
  | 'land' | 'run' | 'grab' | 'flee' | 'hop' | 'eat';

export type Gag = 'wave' | 'tease' | 'butt' | 'laugh' | 'swing' | 'nap' | 'puff' | 'hold' | 'shield' | 'ears' | 'inhale' | 'burp' | 'cough' | 'yum';

/** A rope from the flies. Those on it share it: `tick` keeps it from being
 *  moved twice. `drive` is how far it is made to swing (radians). */
export interface Rope { ax: number; len: number; th: number; om: number; drive: number; tick: number }

export interface Actor {
  id: number; kind: Creature; suit: number; size: number;
  /** Half its width and height, and how far the feet are below its middle. */
  rx: number; ry: number; foot: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  phase: Phase; t: number; hp: number; max: number;
  pan: boolean; umbrella: boolean; bun: boolean; ko: boolean; small: boolean; boss: boolean;
  rope: Rope | null; off: number;
  face: FaceName; gag: Gag | null; gagT: number; nextGag: number;
  /** Tumbling through the air, and which way it faces (0 to the house). */
  angle: number; spin: number; yaw: number;
  frozen: number; hot: number;
  /** Its number in the chain, how many it has taken with it by itself, and
   *  how often it was hit on the way down. */
  chain: number; took: number; air: number;
  /** Seconds since it was last hit; seconds it has been aimed at. */
  hurt: number; aimed: number;
  /** Its own timers (ink, catching, vanishing, burping). */
  a: number; b: number; held: Food | null; exit: 'trap' | 'hook' | 'poof'; side: 1 | -1;
}

export interface Shot { id: number; food: Food; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; r: number; dmg: number; pierce: number; bounce: number; home: number; prey: number; hit: number[]; lead: boolean }

export interface Thing { id: number; kind: 'sekk' | 'panne' | 'pinata' | 'gong' | 'bolle' | 'krone'; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; hp: number; state: 'rest' | 'fall' | 'gone' | 'in'; t: number; spin: number; angle: number }

export type PerkId = 'cherry' | 'pie' | 'ice' | 'melon' | 'chili' | 'bounce' | 'quick' | 'calm' | 'bun' | 'fans' | 'nose' | 'twice';

export type Label = 'mouth' | 'chain' | 'air' | 'saved' | 'pan' | 'bag' | 'shatter' | 'crash' | 'crown' | 'streak' | 'umbrella' | 'caught';

export type Ev =
  | { t: 'act'; n: number } | { t: 'enter'; id: number; first: boolean }
  | { t: 'shoot'; id: number; food: Food; tx: number; ty: number; tz: number }
  | { t: 'hit'; id: number; food: Food; x: number; y: number; z: number; dx: number; dy: number; ko: boolean; power: number }
  | { t: 'block'; id: number; food: Food; x: number; y: number; z: number; by: 'pan' | 'umbrella' }
  | { t: 'splat'; food: Food; x: number; y: number; z: number; on: 'back' | 'floor' | 'curtain' }
  | { t: 'boom'; food: Food; x: number; y: number; z: number; r: number }
  | { t: 'knock'; id: number; by: number; chain: number } | { t: 'land'; id: number; hard: number } | { t: 'exit'; id: number } | { t: 'gone'; id: number }
  | { t: 'score'; x: number; y: number; z: number; n: number; label?: Label; k?: number }
  | { t: 'miss' } | { t: 'streak'; mult: number }
  | { t: 'grab'; id: number } | { t: 'stolen'; id: number } | { t: 'saved'; id: number; x: number; y: number; z: number } | { t: 'bun' }
  | { t: 'ink'; id: number } | { t: 'throw'; id: number; food: Food } | { t: 'caught'; id: number; food: Food } | { t: 'puff'; id: number; x: number; y: number; z: number }
  | { t: 'freeze'; id: number } | { t: 'shatter'; id: number } | { t: 'heat'; id: number } | { t: 'split'; id: number }
  | { t: 'thing'; id: number; what: 'hit' | 'land' | 'break'; x: number; y: number; z: number }
  | { t: 'brush'; x: number; y: number; k: number }   // swung into the curtain at the side
  | { t: 'gong' } | { t: 'burp'; id: number } | { t: 'inhale'; id: number } | { t: 'laugh'; id: number } | { t: 'gag'; id: number; gag: Gag }
  | { t: 'show'; on: boolean } | { t: 'clear'; n: number } | { t: 'over' };
