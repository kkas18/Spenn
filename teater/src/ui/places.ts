import type { PackId } from '../sim/start';
import { type Gig, type Night, type Place, type Verdict, type WishId, wishOf } from '../sim/tour';
import type { Mode } from '../sim/types';
import { asDate } from '../sim/day';
import { getLang, questText, two } from './text';

/** What is written on the road, in Norwegian and English: the places, what they play there, what the audience would like to see, and
 *  what the local paper made of it. */
type Two = readonly [no: string, en: string];
/** A headline, and what is below it. */
type Story = readonly [head: Two, text: Two];
interface Town {
  name: Two;
  /** … as in: one evening there. (Long words say where they may be cut in two.) */ at: Two;
  /** What there is to know about it before one goes there. */ about: Two;
  /** What they play: Friday, Saturday, Sunday. */ shows: readonly [Two, Two, Two];
  /** The paper there, and who writes in it. */ paper: Two;
  by: Two;
  /** The sling one is given for three good evenings. */ sling: Two;
  /** The buns were gone; it went well, no more; all of the buns are there still; they saw what they had wished for; and both. */
  lost: readonly Story[];
  won: readonly Story[];
  whole: Story;
  wish: Story;
  six: readonly Story[];
}

const TOWN: Record<Place, Town> = {
  hall: {
    name: ['Samfunns\u00adhuset', 'The Village Hall'],
    at: ['på Samfunns\u00adhuset', 'at the Village Hall'],
    about: [
      'Her er det luker i gulvet, og en spak som åpner dem.',
      'There are trapdoors in this floor, and a lever that opens them.',
    ],
    shows: [
      ['Loddens store luketrøbbel', "Shaggy's Trapdoor Trouble"],
      ['Prikkene kommer', 'The Dots Are Coming'],
      ['Bingokveld med Klumpen', 'Bingo Night with Lumpy'],
    ],
    paper: ['Grautposten', 'The Porridge Post'],
    by: ['Lapskaus-Lars', 'Larry Stew'],
    sling: ['Festspretterten', 'The Party Sling'],
    lost: [
      [
        ['Tomt fat på Samfunnshuset', 'Empty plate at the Village Hall'],
        ['Kaffekomiteen gråt i serviettene.', 'The coffee committee wept into its napkins.'],
      ],
      [
        ['Basaren ble ribbet', 'Bazaar stripped bare'],
        [
          'Monstrene vant førstepremien, andrepremien og bollene.',
          'The monsters won first prize, second prize and the buns.',
        ],
      ],
    ],
    won: [
      [
        ['Vaktmesteren klappet', 'Caretaker seen clapping'],
        ['Det har ikke skjedd siden 1987.', 'This has not happened since 1987.'],
      ],
      [
        ['Mer liv enn på årsmøtet', 'Livelier than the annual meeting'],
        ['Og vi kom oss hjem før ti.', 'And we were home before ten.'],
      ],
    ],
    whole: [
      ['Alle bollene til stede', 'All buns accounted for'],
      ['Kassereren telte dem to ganger.', 'The treasurer counted them twice.'],
    ],
    wish: [
      ['Publikum fikk viljen sin', 'Audience gets its way'],
      ['Nå krever de det samme på hver eneste basar.', 'Now they demand the same at every bazaar.'],
    ],
    six: [
      [
        ['Bygdas beste kveld', 'Best night in the village'],
        ['Bedre enn da elgen vant i bingo.', 'Better than the time the moose won at bingo.'],
      ],
      [
        ['Samfunnshuset tok av', 'Village Hall raises the roof'],
        ['Taket er funnet igjen to gårder unna.', 'The roof has been found two farms away.'],
      ],
    ],
  },
  woods: {
    name: ['Skog\u00adteateret', 'The Forest Theatre'],
    at: ['på Skog\u00adteateret', 'at the Forest Theatre'],
    about: [
      'Vinden tar med seg maten. Siktet viser hvor den lander.',
      'The wind bends your throw. The sight shows where it lands.',
    ],
    shows: [
      ['Borte med vinden', 'Gone with the Breeze'],
      ['Slenga i slalåm', 'Swinger in the Treetops'],
      ['Flaksevær', 'Flappy Weather'],
    ],
    paper: ['Kongleavisa', 'The Pine Cone'],
    by: ['Grana Barlind', 'Barky Pine'],
    sling: ['Skogspretterten', 'The Forest Sling'],
    lost: [
      [
        ['Bollene gikk til skogs', 'Buns take to the woods'],
        ['Vi fant bare smuler og en veldig mett grevling.', 'We found only crumbs, and a very full badger.'],
      ],
      [
        ['Blåst for boller', 'Blown away, buns and all'],
        ['Ugla så alt og sa ingenting.', 'The owl saw everything and said nothing.'],
      ],
    ],
    won: [
      [
        ['Trærne sto og klappet', 'The trees gave a standing ovation'],
        ['De står alltid, men likevel.', 'They always stand, but still.'],
      ],
      [
        ['Frisk bris og frekke monstre', 'Fresh breeze, cheeky monsters'],
        ['Hatten min er i nabokommunen.', 'My hat is in the next county.'],
      ],
    ],
    whole: [
      ['Ikke en smule på avveie', 'Not a crumb astray'],
      ['Maurene gikk sultne hjem.', 'The ants went home hungry.'],
    ],
    wish: [
      ['Skogen fikk ønsket sitt', 'The forest got its wish'],
      ['Ekornene har startet fanklubb.', 'The squirrels have started a fan club.'],
    ],
    six: [
      [
        ['Toppkarakter fra tretoppene', 'Top marks from the treetops'],
        ['Hakkespetten applauderte i to timer.', 'The woodpecker applauded for two hours.'],
      ],
      [
        ['Kvelden alle snakker om', 'The talk of the forest'],
        ['Selv steinene ba om autograf.', 'Even the rocks asked for an autograph.'],
      ],
    ],
  },
  ferry: {
    name: ['Ferga', 'The Ferry'],
    at: ['på Ferga', 'on the Ferry'],
    about: [
      'Skipet gynger. Alle svinger samme vei, og bollene sklir.',
      'The ship is rolling. They all swing the same way, and the buns slide.',
    ],
    shows: [
      ['Sjøsyk på første rad', 'Seasick in the Front Row'],
      ['Blekksprut om bord', 'Octopus on Board'],
      ['Gyngende grunn', 'On Shaky Ground'],
    ],
    paper: ['Skvulpeposten', 'The Splash'],
    by: ['Kaptein Kvalm', 'Captain Queasy'],
    sling: ['Sjøspretterten', 'The Sea Sling'],
    lost: [
      [
        ['Bollene gikk over bord', 'Buns overboard'],
        ['Torsken melder om en fin kveld.', 'The cod report a lovely evening.'],
      ],
      [
        ['Skipsfart uten mat', 'A voyage without food'],
        ['Kafeteriaen har bare sennep igjen.', 'The cafeteria has nothing left but mustard.'],
      ],
    ],
    won: [
      [
        ['Kom i havn til slutt', 'Safely into port'],
        ['Halve salen var grønn, men den klappet.', 'Half the audience were green, but they clapped.'],
      ],
      [
        ['God stemning i sterk sjø', 'High spirits on the high seas'],
        ['Jeg endte på gulvet. Det gjorde stolen også.', 'I ended up on the floor. So did my chair.'],
      ],
    ],
    whole: [
      ['Hele lasta i behold', 'Cargo intact'],
      ['Bollene var de eneste som ikke ble sjøsyke.', 'The buns were the only ones not to get seasick.'],
    ],
    wish: [
      ['Full storm av jubel', 'A storm of applause'],
      ['Måkene krever ekstraforestilling.', 'The seagulls demand an extra show.'],
    ],
    six: [
      [
        ['Alle mann på dekk og klappet', 'All hands on deck, clapping'],
        ['Ferga gynget en time etter at sjøen la seg.', 'The ferry kept rocking an hour after the sea went calm.'],
      ],
      [
        ['Kapteinen gråt i skjegget', 'Captain cries into beard'],
        ['Skjegget er hengt til tørk.', 'The beard has been hung up to dry.'],
      ],
    ],
  },
  mine: {
    name: ['Gruva', 'The Mine'],
    at: ['i Gruva', 'down the Mine'],
    about: [
      'Siktet er den eneste lykta her nede. De som blendes, går saktere.',
      'Your sight is the only lamp down here. Those it dazzles slow down.',
    ],
    shows: [
      ['Hvem tok lyset?', 'Who Took the Light?'],
      ['Flaksing i mørket', 'Flapping in the Dark'],
      ['Trylling under jorda', 'Underground Magic'],
    ],
    paper: ['Gruvelykta', 'The Pit Lamp'],
    by: ['Kolbjørn Mørk', 'Cole Black'],
    sling: ['Gruvespretterten', "The Miner's Sling"],
    lost: [
      [
        ['Mørke utsikter', 'Dark prospects'],
        [
          'Noen slukket lyset og spiste bollene. I den rekkefølgen.',
          'Somebody put out the light and ate the buns. In that order.',
        ],
      ],
      [
        ['Bunnen er nådd', 'Rock bottom'],
        ['Vi er 400 meter under bakken, så det var ventet.', 'We are 400 metres down, so it was to be expected.'],
      ],
    ],
    won: [
      [
        ['Lyspunkt i gruva', 'A bright spot underground'],
        ['Jeg så nesten ingenting, og likte det godt.', 'I could see next to nothing, and I liked it.'],
      ],
      [
        ['Solid som fjell', 'Solid as rock'],
        ['Bare litt mindre støvete.', 'Only slightly less dusty.'],
      ],
    ],
    whole: [
      ['Funnet: et helt fat boller', 'Found: one full plate of buns'],
      ['Det var ikke nødvendig å grave.', 'No digging was required.'],
    ],
    wish: [
      ['Publikum fant gull', 'Audience strikes gold'],
      ['Det viste seg å være glasur, men likevel.', 'It turned out to be icing, but still.'],
    ],
    six: [
      [
        ['Rent gull!', 'Pure gold!'],
        ['Kanarifuglen ba om ekstranummer.', 'The canary asked for an encore.'],
      ],
      [
        ['Sprengte alle rammer', 'An explosive evening'],
        ['Vi ber om at ingen tar det bokstavelig.', 'We ask that nobody takes this literally.'],
      ],
    ],
  },
  sweets: {
    name: ['Karamell\u00adfabrikken', 'The Toffee Factory'],
    at: ['på Karamell\u00adfabrikken', 'at the Toffee Factory'],
    about: ['Her kjører bollene frem og tilbake på et bånd.', 'Here the buns ride back and forth on a belt.'],
    shows: [
      ['Boller på bånd', 'Buns on the Belt'],
      ['Esker og ballonger', 'Boxes and Balloons'],
      ['Overtid', 'Overtime'],
    ],
    paper: ['Karamellbladet', 'The Toffee Times'],
    by: ['Sukker-Siri', 'Sugar Sue'],
    sling: ['Polkaspretterten', 'The Candy Sling'],
    lost: [
      [
        ['En sur slutt', 'A sour ending'],
        ['Båndet gikk, og bollene gikk med.', 'The belt rolled on, and the buns rolled with it.'],
      ],
      [
        ['Svinn på lageret', 'Stock goes missing'],
        [
          'Vi mistenker noen med mye pels og dårlig samvittighet.',
          'We suspect somebody with a lot of fur and a guilty conscience.',
        ],
      ],
    ],
    won: [
      [
        ['Søtt og klissete', 'Sweet and sticky'],
        [
          'Jeg satt fast i stolen, men ville ikke gå likevel.',
          'I was stuck to my seat, but did not want to leave anyway.',
        ],
      ],
      [
        ['Godkjent i kontrollen', 'Passed by quality control'],
        ['Ett minuspoeng for pels i karamellen.', 'One point off for fur in the toffee.'],
      ],
    ],
    whole: [
      ['Null svinn på nattskiftet', 'Nothing lost on the night shift'],
      ['Sjefen vurderer å spandere et sukkertøy.', 'The boss is considering buying everyone a sweet.'],
    ],
    wish: [
      ['Bestillingen er levert', 'Order delivered'],
      ['Med sløyfe på.', 'With a bow on top.'],
    ],
    six: [
      [
        ['Karamell fra øverste hylle', 'Top-shelf toffee'],
        ['Fabrikkfløyta tutet av seg selv.', 'The factory whistle blew all by itself.'],
      ],
      [
        ['Årets ansatte: du', 'Employee of the year: you'],
        ['Premien er en bøtte sirup.', 'The prize is a bucket of syrup.'],
      ],
    ],
  },
  moon: {
    name: ['Månen', 'The Moon'],
    at: ['på Månen', 'on the Moon'],
    about: [
      'Her veier nesten ingenting noe. De du treffer, faller oppover.',
      'Hardly anything weighs anything here. Those you hit fall upwards.',
    ],
    shows: [
      ['Et lite hopp for Lodden', 'One Small Hop for Shaggy'],
      ['Sang i tomme rommet', 'Songs in Empty Space'],
      ['Månen er en bolle', 'The Moon Is a Bun'],
    ],
    paper: ['Kraterkureren', 'The Crater Courier'],
    by: ['Månemann nr. 2', 'Moon Man No. 2'],
    sling: ['Stjernespretterten', 'The Star Sling'],
    lost: [
      [
        ['Houston, vi mangler boller', 'Houston, we have no buns'],
        ['De er nå i bane rundt jorda.', 'They are now in orbit around the Earth.'],
      ],
      [
        ['Et lite måltid for et monster', 'One small snack for a monster'],
        ['Et stort tap for menneskeheten.', 'One giant loss for mankind.'],
      ],
    ],
    won: [
      [
        ['Publikum svevde', 'Audience over the moon'],
        ['Noen av dem svever fortsatt.', 'Some of them have yet to come down.'],
      ],
      [
        ['Lett underholdning', 'Light entertainment'],
        ['Veldig lett. Alt veier en sjettedel her.', 'Very light. Everything weighs a sixth up here.'],
      ],
    ],
    whole: [
      ['Alle bollene trygt landet', 'All buns safely landed'],
      ['Det er mer enn man kan si om hatten min.', 'Which is more than can be said for my hat.'],
    ],
    wish: [
      ['Månen fikk det den ba om', 'Moon gets what it asked for'],
      ['Nå vil den ha det hver natt. Natta varer i to uker.', 'Now it wants it every night. Nights last two weeks.'],
    ],
    six: [
      [
        ['Ute av denne verden', 'Out of this world'],
        ['Ingen hørte applausen. Det er ikke luft her.', 'Nobody heard the applause. There is no air here.'],
      ],
      [
        ['Et kjempesprang for teateret', 'One giant leap for theatre'],
        ['Flagget reiste seg helt av seg selv.', 'The flag rose all by itself.'],
      ],
    ],
  },
  castle: {
    name: ['Slottet', 'The Castle'],
    at: ['på Slottet', 'at the Castle'],
    about: [
      'Her bor sjefene. De slipper ingen gjennom siste akt gratis.',
      'This is where the bosses live. Nobody gets through the last act for free.',
    ],
    shows: [
      ['Kong Rap sier takk for maten', 'King Burp Says Thank You'],
      ['Snorre trekker i trådene', 'Stringfellow Pulls the Strings'],
      ['Alle mot bollene', 'All Against the Buns'],
    ],
    paper: ['Slottsrapen', 'The Royal Burp'],
    by: ['Hoffnarren', 'The Court Jester'],
    sling: ['Kongespretterten', 'The Royal Sling'],
    lost: [
      [
        ['Kongelig oppspist', 'Royally devoured'],
        ['Majesteten angrer ingenting.', 'His Majesty regrets nothing.'],
      ],
      [
        ['Bollene måtte bøte med livet', 'Off with their buns!'],
        [
          'Kokken er satt i gapestokken. Med appelsin i munnen.',
          'The cook is in the stocks. With an orange in his mouth.',
        ],
      ],
    ],
    won: [
      [
        ['Nådig nikk fra tronen', 'A nod from the throne'],
        ['Kronen falt av, og han lot som ingenting.', 'The crown fell off, and he pretended it had not.'],
      ],
      [
        ['Hoffet holdt seg våkent', 'The court stayed awake'],
        ['Høyere ros finnes ikke her i huset.', 'Around here there is no higher praise.'],
      ],
    ],
    whole: [
      ['Skattkammeret er urørt', 'The treasury is untouched'],
      ['Bollene får ligge ved siden av kronjuvelene.', 'The buns will be kept next to the crown jewels.'],
    ],
    wish: [
      ['Folket har talt', 'The people have spoken'],
      ['De sa «en gang til!»', 'They said "again!"'],
    ],
    six: [
      [
        ['Slått til ridder med tomat', 'Knighted with a tomato'],
        ['Seremonien kostet fire skjorter.', 'The ceremony cost four shirts.'],
      ],
      [
        ['Leve sprettertens mester!', 'Long live the master of the sling!'],
        ['Kongen rapte tre ganger. Det er salutt.', 'The King burped three times. That is a salute.'],
      ],
    ],
  },
};
export const placeName = (p: Place): string => two(TOWN[p].name);
export const placeAt = (p: Place): string => two(TOWN[p].at);
export const placeAbout = (p: Place): string => two(TOWN[p].about);
export const showName = (g: Gig): string => two(TOWN[g.place].shows[g.night]);
export const paperName = (p: Place): string => two(TOWN[p].paper);
export const slingName = (p: Place | null): string => two(p ? TOWN[p].sling : ['Den gode gamle', 'Good Old Sling']);
/** Friday, Saturday, Sunday. (`within` a sentence they are small letters in Norwegian.) */
export const nightName = (k: Night, within = false): string => {
  // (It was a Friday, the twenty-fifth of December.)
  const s = asDate(20261225 + k).toLocaleDateString(getLang() === 'no' ? 'nb-NO' : 'en-GB', { weekday: 'long' });
  return within ? s : s[0]!.toUpperCase() + s.slice(1);
};

/** What the audience would like to see. Most of it is what a mission may ask for; the rest there is only on the road. */
const WISH: Record<'trap' | 'rope' | 'gulps', (n: number) => Two> = {
  trap: (n) => [`Send ${n} monstre rett i kjelleren`, `Send ${n} monsters to the cellar`],
  rope: (n) => [`Skyt ned ${n} monstre som henger i tau`, `Cut ${n} monsters down from their ropes`],
  gulps: (n) =>
    n === 1
      ? ['Treff kongen mens han trekker pusten', 'Hit the King while he breathes in']
      : [`Treff kongen ${n} ganger mens han trekker pusten`, `Hit the King ${n} times while he breathes in`],
};
const own = (id: WishId): id is keyof typeof WISH => id in WISH;
export function wishText(g: Gig, mode: Mode): string {
  const { id, goal } = wishOf(g, mode);
  return own(id) ? two(WISH[id](goal)) : questText(id, goal);
}
/** … as they put it themselves. */
export const shout = (g: Gig, mode: Mode): string => `${wishText(g, mode)}!`;

/** The bags somebody else has packed for those who are in a hurry (sim/start.ts). */
const PACK: Record<PackId, { name: Two; what: Two }> = {
  baker: {
    name: ['Konditoren', 'The Pastry Cook'],
    what: ['Krem på alt som rører seg', 'Cream on anything that moves'],
  },
  shot: {
    name: ['Skarpskytteren', 'The Sharpshooter'],
    what: ['Raske kast som treffer flere', 'Quick throws that hit more than one'],
  },
  chef: {
    name: ['Kjøkkensjefen', 'The Head Chef'],
    what: ['Det smeller, og det brenner', 'It goes bang, and it burns'],
  },
};
export const packName = (k: PackId): string => two(PACK[k].name);
export const packWhat = (k: PackId): string => two(PACK[k].what);

/** What the paper there writes the morning after. `n`: which of its stories, so that it is not the same twice running. */
export interface Notice {
  dice: number;
  head: string;
  text: string;
  by: string;
}
export function notice(g: Gig, v: Verdict, n = 0): Notice {
  const w = TOWN[g.place],
    one = (l: readonly Story[]): Story => l[n % l.length]!,
    [head, text] = !v.won
      ? one(w.lost)
      : v.whole && v.wish
        ? one(w.six)
        : v.whole
          ? w.whole
          : v.wish
            ? w.wish
            : one(w.won);
  return { dice: v.dice, head: two(head), text: two(text), by: two(w.by) };
}
/** Everything the papers may write there, for the tests. */
export const written = (p: Place): [string, string][] => {
  const w = TOWN[p];
  return [...w.lost, ...w.won, w.whole, w.wish, ...w.six].map(([a, b]) => [two(a), two(b)]);
};
