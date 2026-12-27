import type { Member } from '../actors/cast';
import { Dice } from '../core/math';
import type { DishId, Mode, RuseKind } from '../sim/types';
import type { Tally } from '../sim/world';
import { getLang, perkName, whoName } from './text';

/** The morning after: what the paper has to say about the evening. It throws a die, as papers do here, finds the one thing about the run
 *  that was worth a headline, and never says the same twice running. */
export interface Evening {
  mode: Mode;
  /** The day it belongs to, or 0. */ day: number;
  act: number;
  score: number;
  /** The record as it was before this run. */ before: number;
  hits: number;
  streak: number;
  tally: Tally;
  /** Who made off with the last bun. */ thief: Member | 'dukke' | null;
  /** What this run has been taken in by: the tricks that have cost a bun, cardboard that was shot at, a white flag that was not spared. */
  fooled: readonly RuseKind[];
  /** So many buns have been eaten in front of everybody (sim/thief.ts). */ feasts?: number;
  /** What the cook has stirred together. */ dishes?: readonly DishId[];
  /** One of them has used a voice that somebody has lent it (audio/own.ts). */ voice?: boolean;
}
export interface Review {
  /** 1 .. 6. */ dice: number;
  angle: Angle;
  head: string;
  text: string;
  by: string;
}
type Two = readonly [string, string];
/** A headline and what is below it, in both languages. {w}: the thief; {d}: the last dish; {p}: how many in a hundred
 *  have hit. */
type Story = readonly [head: Two, text: Two];

const hit = (e: Evening): number => (e.tally.aimed ? 1 - e.tally.missed / e.tally.aimed : 0);
const once = (e: Evening, k: RuseKind): boolean => e.fooled.includes(k);
/** What there may be to write about: how much it weighs in this run (0: it is not so), and what to write. */
const ANGLES = {
  record: {
    is: (e) => (e.before > 0 && e.score > e.before ? 18 : 0),
    says: [
      [
        ['Årets forestilling!', 'Show of the year!'],
        ['Publikum reiste seg. Noen av dem falt også.', 'The audience rose to its feet. Some of them fell over.'],
      ],
      [
        ['Stående applaus!', 'A standing ovation!'],
        ['Selv bollene ville ha autograf.', 'Even the buns wanted an autograph.'],
      ],
      [
        ['Rekord i tomatkast!', 'Tomato record smashed!'],
        ['Vaskehjelpen har bedt om ferie.', 'The cleaner has asked for a holiday.'],
      ],
    ],
  },
  none: {
    is: (e) => (e.hits ? 0 : 90),
    says: [
      [
        ['Stille kveld i teateret', 'A quiet night out'],
        ['Monstrene klappet høflig og tok med seg bollene.', 'The monsters clapped politely and took the buns.'],
      ],
      [
        ['Monstrene vant på walkover', 'A walkover for the monsters'],
        ['Tomatene ble visst igjen hjemme.', 'Somebody seems to have left the tomatoes at home.'],
      ],
    ],
  },
  short: {
    is: (e) => (e.hits && e.act <= 2 ? 4 : 0),
    says: [
      [
        ['Kort og godt', 'Short and sweet'],
        ['Vi rakk ikke engang å kjøpe is.', 'We never even got to buy an ice cream.'],
      ],
      [
        ['Over før det begynte', 'Over before it began'],
        ['Bollene rakk aldri å bli kalde.', 'The buns never had time to go cold.'],
      ],
    ],
  },
  long: {
    is: (e) => (e.act >= 12 ? 6 : 0),
    says: [
      [
        ['Stykket som aldri tok slutt', 'The show that never ended'],
        ['Kritikeren har fått skjegg.', 'Our critic has grown a beard.'],
      ],
      [
        ['Overtid på teateret', 'Overtime at the theatre'],
        ['Siste buss gikk for sju akter siden.', 'The last bus left seven acts ago.'],
      ],
    ],
  },
  king: {
    is: (e) => (e.tally.kings ? 6 : 0),
    says: [
      [
        ['Sjefen gikk tidlig hjem', 'The boss went home early'],
        ['Han kommer tilbake. Det gjør de alltid.', 'He will be back. They always are.'],
      ],
      [
        ['Sjefen fikk sparken', 'The boss got the sack'],
        ['Grunn: for mye tomat i ansiktet.', 'Reason given: too much tomato in the face.'],
      ],
    ],
  },
  sharp: {
    is: (e) => (e.tally.aimed >= 30 && hit(e) >= 0.8 ? 6 : 0),
    says: [
      [
        ['Skarp som en ostehøvel', 'Sharp as a cheese slicer'],
        ['{p} av 100 kast traff. Resten var nære på.', '{p} throws in 100 hit home. The rest came close.'],
      ],
      [
        ['Ørneblikk på første rad', 'An eagle in the front row'],
        ['Kritikeren våget ikke å vinke.', 'Our critic did not dare to wave.'],
      ],
    ],
  },
  miss: {
    is: (e) => (e.hits && e.tally.aimed >= 15 && hit(e) <= 0.45 ? 6 : 0),
    says: [
      [
        ['Kulissene fikk juling', 'Scenery takes a beating'],
        ['Monstrene så på med stor interesse.', 'The monsters looked on with great interest.'],
      ],
      [
        ['Maler søkes til bakveggen', 'Painter wanted for back wall'],
        ['Første strøk er alt lagt, i tomatrødt.', 'The first coat is already on, in tomato red.'],
      ],
    ],
  },
  streak: {
    is: (e) => (e.streak >= 15 ? 4 : 0),
    says: [
      [
        ['Bommet nesten aldri', 'Hardly ever missed'],
        ['Publikum glemte å puste.', 'The audience forgot to breathe.'],
      ],
      [
        ['På rekke og rad', 'One after the other'],
        ['Monstrene tok kølapp.', 'The monsters took a number and waited.'],
      ],
    ],
  },
  mouth: {
    is: (e) => (e.tally.mouth >= 3 ? 5 : 0),
    says: [
      [
        ['Rett i munnen!', 'Right in the mouth!'],
        ['Monstrene var mette før pausen.', 'The monsters were full before the interval.'],
      ],
      [
        ['Byens raskeste servering', 'Fastest service in town'],
        ['Maten kom flygende. Bokstavelig talt.', 'The food came flying. It really did.'],
      ],
    ],
  },
  bush: {
    is: (e) => (once(e, 'screen') ? 5 : 0),
    says: [
      [
        ['Lurt av en busk', 'Fooled by a bush'],
        ['Busken nekter for alt.', 'The bush denies everything.'],
      ],
    ],
  },
  dead: {
    is: (e) => (once(e, 'swoon') ? 5 : 0),
    says: [
      [
        ['Døde midt på scenen', 'Dropped dead on stage'],
        ['Han kom seg da ingen så på bollene.', 'He got better when nobody was watching the buns.'],
      ],
    ],
  },
  pants: {
    is: (e) => (once(e, 'bluff') ? 5 : 0),
    says: [
      [
        ['Stolte på en truse', 'Trusted a pair of pants'],
        ['Den var ikke engang ren.', 'They were not even clean.'],
      ],
    ],
  },
  card: {
    is: (e) => (once(e, 'card') ? 3 : 0),
    says: [
      [
        ['Skjøt på papp', 'Shot at cardboard'],
        ['Pappen vil ikke kommentere saken.', 'The cardboard has no comment.'],
      ],
    ],
  },
  shame: {
    is: (e) => (once(e, 'truce') ? 5 : 0),
    says: [
      [
        ['Den hadde hvitt flagg!', 'It had a white flag!'],
        ['Salen buet. Bestemor på rad tre også.', 'The house booed. Even Granny in row three.'],
      ],
    ],
  },
  wise: {
    is: (e) => (e.tally.wise >= 3 ? 5 : 0),
    says: [
      [
        ['Lot seg ikke lure', 'Nobody’s fool'],
        ['Busken har tilstått alt.', 'The bush has confessed.'],
      ],
      [
        ['Gjennomskuet!', 'Seen right through!'],
        ['Knepboka må skrives på nytt.', 'The book of tricks needs a rewrite.'],
      ],
    ],
  },
  bag: {
    is: (e) => (e.tally.bag >= 2 ? 4 : 0),
    says: [
      [
        ['Det regnet sandsekker', 'Raining sandbags'],
        ['Ta på hjelm hvis du skal i teateret.', 'Wear a helmet if you are off to the theatre.'],
      ],
    ],
  },
  knock: {
    is: (e) => (e.tally.knock >= 5 ? 4 : 0),
    says: [
      [
        ['Monsterbowling!', 'Monster bowling!'],
        ['De falt som kjegler. Kjeglene har klaget.', 'They went down like skittles. The skittles have complained.'],
      ],
    ],
  },
  air: {
    is: (e) => (e.tally.air >= 4 ? 4 : 0),
    says: [
      [
        ['Landet nesten aldri', 'Hardly ever landed'],
        ['Flyplassen melder om forsinkelser.', 'The airport reports delays.'],
      ],
    ],
  },
  saved: {
    is: (e) => (e.tally.saved >= 2 ? 4 : 0),
    says: [
      [
        ['Bollene kom hjem igjen', 'The buns came home'],
        ['Familien er samlet, og litt klissete.', 'The family is together again, and a little sticky.'],
      ],
    ],
  },
  nabbed: {
    is: (e) => (e.tally.nabbed >= 3 ? 8 : e.tally.nabbed ? 5 : 0),
    says: [
      [
        ['Tyven kunne ikke holde munn', 'Thief could not keep quiet'],
        ['Den måtte synge om det. Høyt. Det var dumt.', 'It had to sing about it. Out loud. Silly thief.'],
      ],
      [
        ['Stjålet bolle funnet i live', 'Stolen bun found alive'],
        ['Den ber om å få slippe mer sang.', 'It asks to be spared any more singing.'],
      ],
      [
        ['Tatt med fingrene i bolleboksen', 'Caught with a hand in the bun'],
        ['«Hvilken bolle?» spurte tyven og tygget.', '“What bun?” asked the thief, chewing.'],
      ],
    ],
  },
  feast: {
    is: (e) => (e.feasts ? 5 : 0),
    says: [
      [
        ['Tyven kom tilbake og spiste opp', 'Thief returns to finish the job'],
        ['Rapet kunne høres i garderoben.', 'The burp could be heard in the cloakroom.'],
      ],
      [
        ['Middag med underholdning', 'Dinner and a show'],
        ['Tyven sto for begge deler.', 'The thief took care of both.'],
      ],
    ],
  },
  cook: {
    is: (e) => (e.dishes?.length ? 5 : 0),
    says: [
      [
        ['Fem stjerner for maten', 'Five stars for the food'],
        ['Ingen fikk spist den. Alle fikk den på seg.', 'Nobody got to eat it. Everybody got to wear it.'],
      ],
      [
        ['{d} overalt', '{d} everywhere'],
        ['Rengjøringen er ferdig en gang i mars.', 'The cleaners hope to be done by March.'],
      ],
      [
        ['Kokken lot seg rive med', 'The cook got carried away'],
        ['Monstrene vil ikke ha oppskriften.', 'The monsters do not want the recipe.'],
      ],
    ],
  },
  voice: {
    is: (e) => (e.voice ? 5 : 0),
    says: [
      [
        ['Hvem eier den latteren?', 'Whose voice was that?'],
        ['Hele salen snudde seg og så på samme person.', 'The whole house turned and looked at the same person.'],
      ],
      [
        ['Kjent stemme på scenen', 'A familiar voice on stage'],
        ['Vi har hørt den før. På bussen, tror vi.', 'We have heard it before. On the bus, we think.'],
      ],
    ],
  },
  noise: {
    is: (e) => (e.tally.shows >= 2 ? 4 : 0),
    says: [
      [
        ['Naboene klager på bråk', 'Neighbours complain of noise'],
        ['Showtime kunne høres helt til Danmark.', 'Showtime could be heard three towns away.'],
      ],
    ],
  },
  clean: {
    is: (e) => (e.tally.clean >= 4 ? 4 : 0),
    says: [
      [
        ['Bollene følte seg trygge', 'The buns felt safe'],
        ['Helt til de ikke gjorde det lenger.', 'Right up until they did not.'],
      ],
    ],
  },
  day: {
    is: (e) => (e.day ? 3 : 0),
    says: [
      [
        ['Dagens rett falt i smak', 'Dish of the day goes down well'],
        ['Og på gulvet. Og på gardinene.', 'And on the floor. And on the curtains.'],
      ],
    ],
  },
  /** There is always this. */
  theft: {
    is: () => 2,
    says: [
      [
        ['Bolletyv på frifot', 'Bun thief at large'],
        ['Kjennetegn: mett og fornøyd.', 'Description: full, and very pleased.'],
      ],
      [
        ['Tomt fat!', 'Empty plate!'],
        ['Politiet følger smulene.', 'The police are following the crumbs.'],
      ],
      [
        ['Bakeren er i sjokk', 'The baker is in shock'],
        ['«De var nystekte», gråter han.', '“They were fresh,” he sobs.'],
      ],
    ],
  },
} as const satisfies Record<string, { is: (e: Evening) => number; says: readonly Story[] }>;
export type Angle = keyof typeof ANGLES | 'thief';
/** The one who got the last one has something to say about it, too. */
const THIEVES: Record<Member | 'dukke', Story> = {
  lodden: [
    ['Lodden snakker ut', 'Shaggy tells all'],
    ['«Jeg kom for bollene. Jeg ble for tomatene.»', '“I came for the buns. I stayed for the tomatoes.”'],
  ],
  prikk: [
    ['Liten tyv, stor bolle', 'Small thief, big bun'],
    ['«Den var tyngre enn meg», sier Prikken.', '“It was heavier than me,” says Dot.'],
  ],
  klump: [
    ['Klumpen tar en lur', 'Lumpy takes a nap'],
    ['«Vekk meg når det er flere boller.»', '“Wake me when there are more buns.”'],
  ],
  gele: [
    ['Bollen er sett i Geléo', 'Bun spotted inside Jello'],
    ['Hold ham mot lyset, så ser du den.', 'Hold him up to the light and you can see it.'],
  ],
  flaks: [
    ['Bolle på flytur', 'Bun takes a flight'],
    ['Flaksa serverer bare ett måltid om bord.', 'Flap serves one meal only on board.'],
  ],
  dusk: [
    ['Fru Dusk tok den med stil', 'Mrs Fluff did it in style'],
    ['Hun la igjen et takkekort.', 'She left a thank-you note.'],
  ],
  blekk: [
    ['Blekka angrer ingenting', 'Inky is not sorry'],
    ['«Jeg signerer gjerne», sier hun. Med blekk.', '“I will gladly sign for it,” she says. In ink.'],
  ],
  slenga: [
    ['Tyven med de lange armene', 'The long arm of the thief'],
    ['«Den lå innen rekkevidde», sier Slenga.', '“It was within reach,” says Swinger.'],
  ],
  abra: [
    ['Simsalabim, så var den vekk', 'Now you see it, now you don’t'],
    ['Abra nekter å fortelle hvordan.', 'Abra will not say how it was done.'],
  ],
  pysen: [
    ['Pysen har vokst', 'Puff has grown'],
    ['Han skylder på bollen.', 'He blames the bun.'],
  ],
  eskil: [
    ['Pakket inn og borte', 'Boxed up and gone'],
    ['Eskil la igjen en kvittering. På null boller.', 'Jack left a receipt. For no buns.'],
  ],
  aria: [
    ['Sang så bollen skalv', 'Sang until the bun trembled'],
    ['Så spiste Aria den.', 'Then Aria ate it.'],
  ],
  tower: [
    ['Tre om én bolle', 'Three to a bun'],
    ['Den nederste fikk bare smulene.', 'The one at the bottom got the crumbs.'],
  ],
  kong: [
    ['Kongelig middag', 'A royal supper'],
    ['Bollen ble avsluttet med et rap.', 'The bun was followed by a burp.'],
  ],
  snorre: [
    ['Han trakk i trådene', 'He pulled the strings'],
    ['Snorre skylder på dukkene.', 'Stringfellow blames the puppets.'],
  ],
  dukke: [
    ['Tatt på fersken: en dukke', 'Caught in the act: a puppet'],
    ['Snorre sier at han ikke vet noe.', 'Stringfellow says he knows nothing.'],
  ],
  lusken: [
    ['Ingen så noe', 'Nobody saw a thing'],
    ['Det sa Skyggen Lusken også.', 'Skulk says so, too.'],
  ],
};
const CRITICS: Two[] = [
  ['Per Sille', 'Basil Bunn'],
  ['Berit Bolle', 'Crumb Crumbley'],
  ['Rune Stykke', 'Olive Pitt'],
  ['Sylte Tøy', 'Ginger Snapp'],
  ['Smule Smulesen', 'Barry Berry'],
  ['Grete Grøt', 'Patty Cake'],
];

/** The die. A new record is a six; otherwise it goes by how near one came to the old one, so that it says as much to somebody who has just
 *  begun as to somebody who has been at it for weeks. The little ones are never thrown less than a three. */
export function throwFor(e: Evening): number {
  const k = e.before > 0 ? e.score / e.before : 0,
    n =
      e.before > 0
        ? k > 1
          ? 6
          : k >= 0.75
            ? 5
            : k >= 0.45
              ? 4
              : k >= 0.2
                ? 3
                : k >= 0.08
                  ? 2
                  : 1
        : e.act >= 6
          ? 5
          : e.act >= 3
            ? 4
            : e.act === 2
              ? 3
              : e.hits
                ? 2
                : 1;
  return Math.max(e.mode === 'lett' ? 3 : 1, n);
}
/** The last headlines there have been. */
const old: string[] = [];
/** Everything that could be written about an evening, and how much it weighs. */
export function stories(e: Evening): { angle: Angle; w: number; story: Story }[] {
  const l: { angle: Angle; w: number; story: Story }[] = [];
  for (const [k, a] of Object.entries(ANGLES) as [
    keyof typeof ANGLES,
    { is: (e: Evening) => number; says: readonly Story[] },
  ][]) {
    const w = a.is(e);
    if (w > 0) for (const story of a.says) l.push({ angle: k, w: w / a.says.length, story });
  }
  if (e.thief && e.hits) l.push({ angle: 'thief', w: 4, story: THIEVES[e.thief] });
  return l;
}
export function review(e: Evening, d = new Dice(Math.floor(Math.random() * 1e9))): Review {
  const all = stories(e),
    fresh = all.filter((s) => !old.includes(s.story[0][0])),
    l = fresh.length ? fresh : all,
    n = getLang() === 'no' ? 0 : 1,
    fill = (s: string): string =>
      s
        .replace('{p}', String(Math.round(hit(e) * 100)))
        .replace('{w}', e.thief ? whoName(e.thief) : '')
        .replace('{d}', e.dishes?.length ? perkName(e.dishes[e.dishes.length - 1]!) : '');
  let r = d.f(l.reduce((s, x) => s + x.w, 0));
  const { angle, story } = l.find((x) => (r -= x.w) < 0) ?? l[0]!;
  old.push(story[0][0]);
  if (old.length > 4) old.shift();
  return { dice: throwFor(e), angle, head: fill(story[0][n]), text: fill(story[1][n]), by: d.pick(CRITICS)[n] };
}
/** For the tests: all of it. */
export const ARCHIVE: readonly { angle: Angle; story: Story }[] = [
  ...(Object.entries(ANGLES) as [keyof typeof ANGLES, { says: readonly Story[] }][]).flatMap(([angle, a]) =>
    a.says.map((story) => ({ angle, story })),
  ),
  ...Object.values(THIEVES).map((story) => ({ angle: 'thief' as const, story })),
];
export const BYLINES: readonly Two[] = CRITICS;
