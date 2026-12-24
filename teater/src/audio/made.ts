import type { Creature } from '../actors/models';
import { CAST } from '../actors/cast';
import * as S from './synth';

/** Every sound that is made from nothing, in the order it is made in: chance runs through them all, so what is new goes
 *  last, or those after it would come out a little different. They are made once, here (`node tools/sounds.mjs`), and
 *  travel with the game as sound files: worked out on the phone they made the first act stutter. */
export const MADE: [string, () => Float32Array][] = [];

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

/** Those that go round and round. */
export const LOOPS = ['applause', 'wind', 'aria', 'hall'];
