import type { Creature } from '../actors/models';
import { CAST } from '../actors/cast';
import { thieves } from '../sim/thief';
import { PLACES } from '../sim/tour';
import { HELLO } from './places';
import * as Z from './silly';
import * as S from './synth';

/** Every sound that is made from nothing, in the order it is made in: chance runs through them all, so what is new goes
 *  last, or those after it would come out a little different. They are made once, here (`node tools/sounds.mjs`), and
 *  travel with the game as sound files: worked out on the phone they made the first act stutter. */
export const MADE: [string, () => Float32Array][] = [];
export const ROAD = 'road';
/** The silly ones, in files of their own: those of a voice are only fetched when somebody is on who has that voice. */
export const SILLY: [string, () => Float32Array][] = [];

const words: [S.Word, number][] = [
  ['laugh', 3],
  ['ouch', 3],
  ['fall', 2],
  ['tease', 1],
  ['wow', 1],
  ['grab', 1],
  ['yay', 1],
  ['boo', 1],
];
const voices = (...who: Creature[]): void => {
  for (const c of who)
    for (const [w, n] of words)
      for (let i = 0; i < n; i++) MADE.push([`${c}:${w}_${i}`, () => S.say(w, CAST[c].pitch, CAST[c].growl, i)]);
};
MADE.push(
  ['pop', S.pop],
  ['fizz', S.fizz],
  ['poof', S.poof],
  ['boing', S.boing],
  ['drape', () => S.drape()],
  ['ding', () => S.ding()],
  ['down', () => S.slide(false)],
  ['up', () => S.slide(true)],
  ['applause', () => S.applause()],
  ['cheer', () => S.crowd('cheer')],
);
voices(
  'lodden',
  'prikk',
  'klump',
  'flaks',
  'gele',
  'dusk',
  'slenga',
  'blekk',
  'abra',
  'kong',
  'snorre',
  'dukke',
  'lusken',
);
MADE.push(
  ['burp', S.burp],
  ['gulp', S.gulp],
  ['munch', S.munch],
  ['aww', () => S.crowd('aww')],
  ['ooh', () => S.crowd('ooh')],
  ['crowdlaugh', () => S.crowd('laugh')],
  ['gong', S.gong],
  ['cymbal', S.cymbal],
  ['roll', () => S.roll()],
  ['squeak', S.squeak],
  ['bang', () => S.bang()],
  ['chill', S.chill],
  ['sizzle', S.sizzle],
  ['fanfare', () => S.fanfare()],
  ['grand', () => S.fanfare(true)],
  ['wind', () => S.wind()],
  ['thunder', S.thunder],
  ['zap', S.zap],
  ['off', () => S.power()],
  ['on', () => S.power(true)],
  ['klump:snore_0', () => S.say('snore', 0.6, 0.9)],
);
voices('pysen', 'eskil', 'aria');
MADE.push(
  ['plop', S.plop],
  ['pfff', () => S.pfff()],
  ['inflate', () => S.inflate()],
  ['crank', S.crank],
  ['clonk', S.clonk],
  ['gasp', S.gasp],
  ['aria', () => S.aria()],
  ['flump_0', () => S.flump(0)],
  ['flump_1', () => S.flump(1)],
  ['flump_2', () => S.flump(2)],
  ['flump_3', () => S.flump(3)],
  ['flump_4', () => S.flump(4)],
  ['hall', () => S.hall()],
);

/** What each of them can say besides (and how many takes of it): only what it is ever asked for. */
export const ANTICS: Record<Creature, Partial<Record<Z.Antic, number>>> = {
  lodden: {
    ...{ chat: 3, giggle: 2, hic: 2, sniff: 1, sneeze: 1, yawn: 1, snore: 1, strain: 1, rasp: 1, uhoh: 1 },
    ...{ ham: 1, plead: 1, whee: 1, hum: 1, relief: 1 },
  },
  klump: {
    ...{ chat: 3, giggle: 1, sniff: 1, sneeze: 1, yawn: 1, strain: 1, rasp: 1, uhoh: 1 },
    ...{ ham: 1, plead: 1, whee: 1, hum: 1, relief: 1 },
  },
  slenga: {
    ...{ chat: 3, giggle: 2, sniff: 1, sneeze: 1, yawn: 1, strain: 1, rasp: 1, uhoh: 1 },
    ...{ ham: 1, plead: 1, whee: 1 },
  },
  gele: {
    ...{ chat: 3, giggle: 2, hic: 2, sniff: 1, sneeze: 1, yawn: 1, strain: 1, rasp: 1, uhoh: 1 },
    ...{ plead: 1, hum: 1, relief: 1 },
  },
  prikk: { chat: 3, giggle: 2, hic: 2, yawn: 1, rasp: 1, uhoh: 1, whee: 1 },
  blekk: { chat: 3, giggle: 2, hic: 2, sniff: 1, sneeze: 1, yawn: 1, rasp: 1, uhoh: 1 },
  abra: { chat: 3, giggle: 1, sniff: 1, sneeze: 1, yawn: 1, uhoh: 1 },
  dusk: { chat: 2, giggle: 1, yawn: 1, uhoh: 1 },
  flaks: { chat: 2, giggle: 1, rasp: 1, uhoh: 1 },
  pysen: { chat: 2, giggle: 2, uhoh: 1 },
  eskil: { chat: 2, giggle: 2, uhoh: 1 },
  aria: { chat: 2, giggle: 1, uhoh: 1 },
  kong: { chat: 3, giggle: 1, rasp: 1, uhoh: 1 },
  snorre: { chat: 3, giggle: 1, rasp: 1, uhoh: 1 },
  dukke: { chat: 2, giggle: 1, uhoh: 1 },
  lusken: { chat: 3, giggle: 2, uhoh: 1 },
};
for (const [c, words] of Object.entries(ANTICS) as [Creature, Partial<Record<Z.Antic, number>>][])
  for (const [w, n] of Object.entries(words) as [Z.Antic, number][])
    for (let i = 0; i < n; i++) SILLY.push([`${c}:${w}_${i}`, () => Z.antic(w, CAST[c].pitch, CAST[c].growl, i)]);
SILLY.push(
  ['toot_0', () => Z.toot(0)],
  ['toot_1', () => Z.toot(1)],
  ['toot_2', () => Z.toot(2)],
  ['toot_3', () => Z.toot(3)],
  ['whistle_0', () => Z.whistle(0)],
  ['whistle_1', () => Z.whistle(1)],
  ['tip_0', () => Z.tip(0)],
  ['tip_1', () => Z.tip(1)],
  ['kazoo', Z.kazoo],
  ['trombone', Z.trombone],
  ['rimshot', Z.rimshot],
  ['honk', Z.honk],
  ['quack', Z.quack],
  ['flap', Z.flap],
  ['smack', Z.smack],
  ['rustle', Z.rustle],
  ['paper_0', () => Z.paper(0)],
  ['paper_1', () => Z.paper(1)],
  ['paper_2', () => Z.paper(2)],
  ['lay', Z.lay],
  ['rattle', Z.rattle],
  ['dice', Z.dice],
  ['twangy', Z.twangy],
  ['cricket', Z.cricket],
  ['plinkdown', () => Z.plinks()],
  ['plinkup', () => Z.plinks(true)],
  ['splosh', Z.splosh],
  ['gasps', Z.gasps],
  ['boos', Z.boos],
  ['giggles', Z.giggles],
  ['roar', Z.roar],
);
// What each place on tour says when one comes there. (They too are in a file of their own, which only whoever goes on tour fetches.)
for (const p of PLACES) SILLY.push([`${ROAD}:${p}_0`, HELLO[p]]);
// What is sung with a stolen bun on one's head, each in its own voice; and the end of that bun (sim/thief.ts).
for (const c of thieves) SILLY.push([`${c}:taunt_0`, () => Z.antic('taunt', CAST[c].pitch, CAST[c].growl)]);
for (const i of [0, 1, 2]) SILLY.push([`chomp_${i}`, () => Z.chomp(i)]);
for (const i of [0, 1, 2]) SILLY.push([`nom_${i}`, () => Z.nom(i)]);
for (const i of [0, 1, 2, 3]) SILLY.push([`belch_${i}`, () => Z.belch(i)]);
// What is heard from the kitchen when two kinds of food become one (sim/recipes.ts).
SILLY.push(['stir', Z.stir], ['bell', Z.bellhop], ['mmm', Z.mmm]);

/** Those that go round and round. */
export const LOOPS = ['applause', 'wind', 'aria', 'hall'];
