import type { Creature } from '../actors/models';
import { fx } from '../core/math';
import type { Saved } from '../store';
import { waits } from '../store';
import { num, two } from './text';

/** What they say while the house is waiting: noses between the curtains, hands over the edge. Each has a few things of his own
 *  to say. The rest has to do with the hour, the day of the year, and what they know about the one who sits there. */
type Two = readonly [no: string, en: string];

export const OWN: Partial<Record<Creature, readonly Two[]>> = {
  lodden: [
    ['Vi ser deg!', 'We can see you!'],
    ['Er det boller?', 'Any buns?'],
    ['Jeg var aldri her.', 'I was never here.'],
    ['Ikke se bak teppet!', "Don't look behind the curtain!"],
    ['Hvem tok den siste?', 'Who took the last one?'],
    ['Se! En fugl!', 'Look! A bird!'],
    ['Det var ikke meg.', "It wasn't me."],
  ],
  klump: [
    ['Er det mat snart?', 'Is it lunch yet?'],
    ['Magen min sa noe.', 'My tummy said something.'],
    ['Sulten. Igjen.', 'Hungry. Again.'],
    ['Kaster du mat? Snill!', 'You throw food? How kind!'],
    ['Ikke stor. Bare nær.', 'Not big. Just close.'],
  ],
  prikk: [
    ['Jeg er størst!', "I'm the biggest!"],
    ['Hallo? Her nede!', 'Hello? Down here!'],
    ['Du treffer meg aldri!', "You'll never hit me!"],
    ['Pip! Jeg mener: BRØL!', 'Squeak! I mean: ROAR!'],
    ['Løft meg opp, da!', 'Lift me up, then!'],
  ],
  gele: [
    ['Jeg skjeeelver ikke.', "I'm not wooobbling."],
    ['Blubb.', 'Blub.'],
    ['Ikke dytt! Hele meg rister.', "Don't push! All of me shakes."],
    ['Er du en skje?', 'Are you a spoon?'],
  ],
  abra: [
    ['Velg et kort. Nei, ikke det.', 'Pick a card. No, not that one.'],
    ['Ingenting i ermet!', 'Nothing up my sleeve!'],
    ['Abra … hva var det igjen?', 'Abra … what was it again?'],
    ['Jeg får deg til å bomme.', "I'll make you miss."],
    ['Har noen sett kaninen?', 'Has anyone seen the rabbit?'],
  ],
  slenga: [
    ['Jeg bare henger her.', 'Just hanging around.'],
    ['Holder du tauet litt?', 'Hold my rope a minute?'],
    ['Huiii! Eh … hei.', 'Wheee! Er … hi.'],
    ['Lange armer, kort tålmodighet.', 'Long arms, short patience.'],
  ],
  dusk: [
    ['Stille! Jeg varmer opp.', "Quiet! I'm warming up."],
    ['Roser inn bakveien, takk.', 'Roses to the stage door, please.'],
    ['Ikke foto uten sminke!', 'No pictures before make-up!'],
    ['Hvem har brukt børsten min?', 'Who has used my brush?'],
    ['Denne gangen faller jeg pent.', 'This time I shall fall nicely.'],
  ],
};

/** `when` says how much of it there is, for the {n} in the text; 0 if there is nothing to say. */
interface Occasion {
  when(s: Saved, d: Date): number;
  say: readonly Two[];
}
const yes = (b: boolean): number => (b ? 1 : 0),
  /** From this day to that one, both with it: month * 100 + day. */
  between = (d: Date, a: number, b: number): number => {
    const q = (d.getMonth() + 1) * 100 + d.getDate();
    return yes(q >= a && q <= b);
  },
  hour = (d: Date, a: number, b: number): number => yes(d.getHours() >= a && d.getHours() < b);
export const OCCASIONS: readonly Occasion[] = [
  // The year.
  {
    when: (_s, d) => between(d, 1201, 1223),
    say: [
      ['Snart jul!', 'Nearly Christmas!'],
      ['Har du vært snill?', 'Have you been good?'],
    ],
  },
  {
    when: (_s, d) => between(d, 1224, 1226),
    say: [
      ['God jul!', 'Merry Christmas!'],
      ['Jeg spiste pepperkakehuset.', 'I ate the gingerbread house.'],
      ['Nissen så det der.', 'Santa saw that.'],
    ],
  },
  { when: (_s, d) => between(d, 1231, 1231), say: [['Husk vernebriller!', 'Safety glasses on!']] },
  {
    when: (_s, d) => between(d, 101, 102),
    say: [
      ['Godt nytt år!', 'Happy New Year!'],
      ['I år skal jeg bli snill. Eller ikke.', "This year I'll be good. Or not."],
    ],
  },
  {
    when: (_s, d) => between(d, 517, 517),
    say: [
      ['Hipp hurra!', 'Hip hip hurrah!'],
      ['Is til frokost!', 'Ice cream for breakfast!'],
    ],
  },
  { when: (_s, d) => between(d, 1031, 1031), say: [['Bø! … Bare meg.', 'Boo! … Only me.']] },
  { when: (_s, d) => between(d, 620, 810), say: [['For varmt for pels.', 'Too hot for fur.']] },
  // The week.
  {
    when: (_s, d) => yes(d.getDay() === 5 && d.getHours() >= 14),
    say: [
      ['Endelig fredag!', 'Friday at last!'],
      ['Fredag? Da blir det boller.', 'Friday? That means buns.'],
    ],
  },
  { when: (_s, d) => yes(d.getDay() === 1 && d.getHours() < 12), say: [['Mandag … jeg er syk.', "Monday … I'm ill."]] },
  // The hour.
  {
    when: (_s, d) => hour(d, 5, 8),
    say: [
      ['Gjesp … så tidlig?', 'Yawn … this early?'],
      ['Jeg har pysjen på!', "I'm in my pyjamas!"],
    ],
  },
  {
    when: (_s, d) => hour(d, 23, 24) || hour(d, 0, 5),
    say: [
      ['Skulle ikke du sove?', "Shouldn't you be asleep?"],
      ['Hysj! Alle sover.', "Shh! They're all asleep."],
    ],
  },
  // What they know about you.
  {
    when: (s) => yes(s.plays === 0),
    say: [
      ['En ny! Hei!', 'A new one! Hi!'],
      ['Ikke sikt på meg!', "Don't aim at me!"],
      ['Det der er en sprettert.', "That's a slingshot."],
    ],
  },
  { when: (s) => waits(s.runs[s.mode])?.act ?? 0, say: [['Vi venter i akt {n}!', "We're waiting in act {n}!"]] },
  {
    when: (s) => (s.best[s.mode].score >= 1000 ? s.best[s.mode].score : 0),
    say: [
      ['{n} poeng? Flaks!', '{n} points? Lucky!'],
      ['Rekorden din er nervøs.', 'Your record is nervous.'],
    ],
  },
  {
    when: (s) => {
      const n = Object.values(s.off).reduce((a, b) => a + b, 0);
      return n >= 100 ? n : 0;
    },
    say: [['Du har felt {n} av oss. Au.', "You've got {n} of us. Ouch."]],
  },
  { when: (s) => yes(s.mode === 'vrien'), say: [['Vrien? Du er modig.', "Tough? You're brave."]] },
  { when: (s) => yes(s.mode === 'lett'), say: [['Trykk på meg! Nei, vent!', 'Tap me! No, wait!']] },
  { when: (s) => yes(s.brief >= 2), say: [['Prøv igjen! Vi gjemmer oss ikke.', "Try again! We won't hide."]] },
  { when: (s) => yes(s.cloth > 0), say: [['Fint teppe! Det klør.', 'Nice curtain! It itches.']] },
  { when: (s) => (s.day.days >= 3 ? s.day.days : 0), say: [['{n} dager på rad? Wow.', '{n} days in a row? Wow.']] },
];
/** Over the edge of the page, while one has stopped the show … */
export const STOPPED: readonly Two[] = [
  ['Pause? Endelig!', 'A break? At last!'],
  ['Må vi stå sånn lenge?', 'Must we stay like this?'],
  ['Armen min sover.', 'My arm fell asleep.'],
  ['Jeg rørte ingenting!', "I didn't touch anything!"],
  ['Se bort litt. Boller!', 'Look away a bit. Buns!'],
  ['Psst! Er det over?', 'Psst! Is it over?'],
  ['Ta den tiden du trenger.', 'Take all the time you need.'],
  ['Ingen ser på klokka. Nesten.', "Nobody's watching the clock. Much."],
];
/** … and when one is about to start all over again. */
export const ANEW: readonly Two[] = [
  ['Ikke gå! Vi har øvd!', "Don't go! We've rehearsed!"],
  ['Alt på nytt? Puh.', 'All over again? Phew.'],
  ['Men … bollene mine!', 'But … my buns!'],
];
/** When somebody has sneezed behind the curtain. */
export const BLESS: Two = ['Prosit!', 'Bless you!'];
export const COMING: Two = ['Aa … aaa …', 'Aa … aaa …'];

/** So often it is about something, and not just one of the things he always says. */
const ABOUT = 0.5;
export class Chat {
  private said = new Set<Two>();
  /** Nothing twice, until everything has been said. */
  next(k: Creature, s: Saved, d: Date): string {
    const fresh = <T extends { q: Two }>(l: T[]): T[] => l.filter((o) => !this.said.has(o.q)),
      about = OCCASIONS.flatMap((o) => {
        const n = o.when(s, d);
        return n > 0 ? o.say.map((q) => ({ q, n })) : [];
      }),
      own = (OWN[k] ?? []).map((q) => ({ q, n: 0 }));
    let l = fresh(about);
    if (!l.length || !fx.chance(ABOUT)) l = fresh(own);
    if (!l.length) {
      for (const { q } of own) this.said.delete(q);
      l = own.length ? own : about;
    }
    if (!l.length) return '';
    const { q, n } = fx.pick(l);
    this.said.add(q);
    return two(q).replace('{n}', num(n));
  }
}
