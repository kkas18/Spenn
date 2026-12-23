import type { SetName } from '../gfx/sets';
import type { Label, PerkId } from '../sim/types';

/** Everything that is written, in Norwegian and English. */
export type Lang = 'no' | 'en';
let lang: Lang = 'no';
export const setLang = (l: Lang): void => { lang = l; };
export const getLang = (): Lang => lang;
const W = {
  start: ['Dra og slipp for å starte', 'Pull and let go to start'], startEasy: ['Trykk for å starte', 'Tap to start'], goOn: ['Fortsett fra akt {n}', 'Continue from act {n}'], anew: ['Start på nytt', 'Start over'],
  normal: ['Vanlig', 'Normal'], easy: ['Lett', 'Easy'], easyWhy: ['For de minste: trykk på monsteret, så flyr maten', 'For the little ones: tap a monster to throw'], normalWhy: ['Dra, sikt og slipp', 'Pull, aim and let go'],
  best: ['Rekord', 'Best'], act: ['Akt {n}', 'Act {n}'], boss: ['Kong Rap', 'King Burp'], score: ['Poeng', 'Score'],
  pause: ['Pause', 'Paused'], resume: ['Fortsett', 'Resume'], again: ['Spill igjen', 'Play again'], menu: ['Meny', 'Menu'], settings: ['Innstillinger', 'Settings'], close: ['Lukk', 'Close'],
  over: ['Bollene er borte!', 'The buns are gone!'], overWhy: ['Monstrene tok siste bollen i akt {n}.', 'The monsters took the last bun in act {n}.'], record: ['Ny rekord!', 'New record!'], hits: ['Treff', 'Hits'], felled: ['Monstre av scenen', 'Monsters off stage'], streak: ['Lengste rekke', 'Longest streak'], reached: ['Kom til', 'Reached'],
  clear: ['Bravo!', 'Bravo!'], perfect: ['Ingen boller tapt', 'No buns lost'], choose: ['Skyt på skiltet du vil ha', 'Shoot the sign you want'], chooseEasy: ['Trykk på skiltet du vil ha', 'Tap the sign you want'],
  show: ['Showtime!', 'Showtime!'], showWhy: ['Skyt alt du kan', 'Fire away'], wipe: ['Tørk av med fingeren!', 'Wipe it off with your finger!'], fresh: ['Ny på scenen', 'New on stage'], stolen: ['Stjålet!', 'Stolen!'], coming: ['Kongen kommer', 'The King is coming'],
  hintPull: ['Dra ned og slipp', 'Pull down and let go'], hintTap: ['Trykk på monsteret', 'Tap the monster'], hintBun: ['Pass på bollene! Treff tyven før den rekker ut.', 'Mind the buns! Hit the thief before it gets out.'],
  language: ['Språk', 'Language'], sound: ['Lyd', 'Sound'], music: ['Musikk i menyen', 'Music in the menu'], pull: ['Draglengde', 'Pull length'], short: ['Kort', 'Short'], mid: ['Middels', 'Medium'], long: ['Lang', 'Long'], big: ['Større tekst', 'Larger text'], calm: ['Rolig kamera', 'Calm camera'], shake: ['Vibrasjon', 'Vibration'], gfx: ['Grafikk', 'Graphics'], auto: ['Auto', 'Auto'], low: ['Lav', 'Low'], high: ['Høy', 'High'], on: ['På', 'On'], off: ['Av', 'Off'], how: ['Slik spiller du', 'How to play'], credits: ['Takk til', 'Credits'],
  how1: ['Dra ned hvor som helst på skjermen og slipp. Maten flyr dit siktet peker.', 'Pull down anywhere on the screen and let go. The food flies where the sight points.'], how2: ['Monstre som når gulvet, løper etter bollene. Treff dem før de er ute av scenen, så kommer bollen tilbake.', 'Monsters that reach the floor go for the buns. Hit them before they leave the stage and the bun comes back.'], how3: ['Treff på rad gir flere poeng. Lampene nederst viser applausen: når alle lyser, er det showtime.', 'Hits in a row score more. The lamps in front show the applause: when all are lit, it is showtime.'], how4: ['Prøv alt på scenen: sandsekker, gong, måne og teppe.', 'Try everything on stage: sandbags, the gong, the moon and the curtain.'], how5: ['Pause: trykk raskt to ganger (i Lett: med to fingre), eller bruk tilbakeknappen.', 'Pause: tap twice quickly (in Easy: with two fingers), or use the back button.'],
  loading: ['Skrur på lampene', 'Lighting the lamps'], failed: ['Spillet trenger WebGL for å vise scenen, og det er ikke tilgjengelig her. Prøv en annen nettleser.', 'The game needs WebGL to draw the stage, and it is not available here. Please try another browser.'], retry: ['Prøv igjen', 'Try again'], lost: ['Noe av spillet ble ikke lastet ned. Sjekk nettet og prøv igjen.', 'Part of the game did not load. Check the connection and try again.'],
} as const satisfies Record<string, readonly [string, string]>;
export type Key = keyof typeof W;
export const t = (k: Key, o: Record<string, string | number> = {}): string => W[k][lang === 'no' ? 0 : 1].replace(/\{(\w+)\}/g, (_, q: string) => String(o[q] ?? ''));

const LABEL: Record<Label, [string, string]> = { far: ['Langskudd!', 'Long shot!'], mouth: ['Midt i munnen!', 'Right in the mouth!'], chain: ['Domino', 'Domino'], air: ['Luftpost', 'Air mail'], saved: ['Reddet!', 'Saved!'], pan: ['Klonk!', 'Clonk!'], bag: ['Sekk i hodet!', 'Sandbagged!'], shatter: ['Knas!', 'Crack!'], crash: ['Overende!', 'Bowled over!'], crown: ['Kongen er slått!', 'The King is beaten!'], streak: ['På rad', 'In a row'], umbrella: ['Boing!', 'Boing!'], caught: ['Fanget!', 'Caught!'] };
export const label = (l: Label, k?: number): string => { const s = LABEL[l][lang === 'no' ? 0 : 1]; return k && k > 1 && (l === 'chain' || l === 'air') ? `${s} ×${k}` : l === 'chain' || l === 'air' ? `${s}!` : s; };

const SET: Record<SetName, [string, string]> = { natt: ['Under månen', 'Under the moon'], skog: ['Høstskogen', 'The autumn wood'], slott: ['Kongens slott', 'The royal castle'], hav: ['På de syv hav', 'On the seven seas'], godteri: ['Godterilandet', 'The land of sweets'] };
export const setName = (s: SetName): string => SET[s][lang === 'no' ? 0 : 1];

const PERK: Record<PerkId, { name: [string, string]; text: (l: number) => [string, string] }> = {
  cherry: { name: ['Cherrytomater', 'Cherry tomatoes'], text: (l) => l === 1 ? ['Hvert tredje skudd er tre på én gang', 'Every third shot is three at once'] : l === 2 ? ['Annethvert skudd er tre på én gang', 'Every other shot is three at once'] : ['Fem tomater på én gang', 'Five tomatoes at once'] },
  pie: { name: ['Kremkake', 'Cream pie'], text: (l) => l === 1 ? ['Hvert fjerde skudd treffer alle i nærheten', 'Every fourth shot hits everyone nearby'] : l === 2 ? ['Kremen spruter lenger', 'The cream splashes further'] : ['Enda mer krem, og oftere', 'More cream still, and more often'] },
  ice: { name: ['Iskrem', 'Ice cream'], text: (l) => l === 1 ? ['Hvert femte skudd fryser dem du treffer', 'Every fifth shot freezes those it hits'] : ['Fryser flere, lenger og oftere', 'Freezes more of them, longer and more often'] },
  melon: { name: ['Vannmelon', 'Watermelon'], text: (l) => l === 1 ? ['Hvert sjette skudd ruller tvers igjennom alle', 'Every sixth shot ploughs through everyone'] : ['Kommer oftere', 'Comes more often'] },
  chili: { name: ['Chili', 'Chilli'], text: (l) => l === 1 ? ['Hvert sjette skudd gjør monsteret til en rakett', 'Every sixth shot turns the monster into a rocket'] : ['Oftere, og raketten flyr lenger', 'More often, and the rocket flies longer'] },
  bounce: { name: ['Sprettgelé', 'Bouncy jelly'], text: (l) => l === 1 ? ['Maten spretter videre til ett monster til', 'Food bounces on to one more monster'] : [`Spretter videre til ${l} monstre`, `Bounces on to ${l} monsters`] },
  quick: { name: ['Raske fingre', 'Quick fingers'], text: () => ['Spretterten er klar mye før', 'The slingshot is ready much sooner'] },
  calm: { name: ['Rolig hånd', 'Steady hand'], text: (l) => l === 1 ? ['Alt går saktere mens du sikter', 'Everything slows down while you aim'] : ['Enda saktere mens du sikter', 'Slower still while you aim'] },
  bun: { name: ['Nybakt bolle', 'Fresh bun'], text: () => ['Én bolle mer på fatet', 'One more bun on the stand'] },
  fans: { name: ['Fansen', 'The fans'], text: () => ['Applausen stiger raskere, så showtime kommer før', 'The applause grows faster, so showtime comes sooner'] },
  nose: { name: ['Lure tomater', 'Clever tomatoes'], text: (l) => l === 1 ? ['Maten svinger etter målet', 'Food curves after its target'] : ['Maten svinger enda bedre', 'Food curves better still'] },
  twice: { name: ['Dobbeltskudd', 'Double shot'], text: (l) => [`Hvert ${['femte', 'fjerde', 'tredje'][l - 1]} skudd får en tomat på kjøpet`, `Every ${['fifth', 'fourth', 'third'][l - 1]} shot brings a second tomato`] },
};
export const perkName = (p: PerkId): string => PERK[p].name[lang === 'no' ? 0 : 1];
export const perkText = (p: PerkId, level: number): string => PERK[p].text(level)[lang === 'no' ? 0 : 1];
/** What is shouted. */
export const SHOUT: Record<'laugh' | 'tease' | 'ouch' | 'moon' | 'splash', [string[], string[]]> = { laugh: [['HA HA!', 'HI HI!', 'HÆ HÆ!'], ['HA HA!', 'HEE HEE!', 'HEH!']], tease: [['BÆÆ!', 'BOM!', 'NA-NA!'], ['NYAH!', 'MISSED!', 'NA-NA!']], ouch: [['AU!', 'OI!', 'UFF!'], ['OW!', 'OOF!', 'HEY!']], moon: [['Hei!', 'Au!', 'Hør her!'], ['Hey!', 'Ow!', 'I say!']], splash: [['SPLASJ!', 'SMASK!', 'KLASK!'], ['SPLAT!', 'SQUISH!', 'SMACK!']] };
export const shout = (k: keyof typeof SHOUT): string => { const l = SHOUT[k][lang === 'no' ? 0 : 1]; return l[Math.floor(Math.random() * l.length)]!; };
export const num = (n: number): string => Math.round(n).toLocaleString(lang === 'no' ? 'nb-NO' : 'en-GB');
