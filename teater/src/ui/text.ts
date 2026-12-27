import { CAST, Member } from '../actors/cast';
import type { SetName } from '../gfx/sets';
import { asDate } from '../sim/day';
import { FEAT, FeatId, QuestId } from '../sim/goals';
import type { Boss } from '../sim/plot';
import { GIGS, PLACES } from '../sim/tour';
import { type Raw, RECIPES } from '../sim/recipes';
import type { DishId, Label, Mode, Offer, RuseKind, Twist } from '../sim/types';

/** Everything that is written, in Norwegian and English. */
export type Lang = 'no' | 'en';
let lang: Lang = 'no';
export const setLang = (l: Lang): void => {
  lang = l;
};
export const getLang = (): Lang => lang;
const W = {
  start: ['Dra og slipp for å starte', 'Pull and let go to start'],
  startEasy: ['Trykk for å starte', 'Tap to start'],
  mix: ['{a} og {b}', '{a} & {b}'],
  mixWhat: ['Rør dem sammen til én ny rett, og se hva det blir', 'Stir them into one new dish, and see what you get'],
  mixNew: ['Ny!', 'New!'],
  cookNo: ['Kokebok {n}/{m}', 'Cookbook {n}/{m}'],
  cook: ['Kokebok', 'Cookbook'],
  cookWhy: [
    'Har du to slags mat, vil kokken noen ganger røre dem sammen. Retten kommer i stedet for de to, og gjør det begge kunne.',
    'With two kinds of food, the cook sometimes offers to stir them together. The dish comes instead of the two, and does what both could.',
  ],
  cookMet: ['Du har smakt {n} av {m} retter', 'You have tasted {n} of {m} dishes'],
  cookNot: ['Ikke smakt ennå', 'Not tasted yet'],
  cookWho: ['Hva blir det?', 'What will it be?'],
  cookN: ['Laget {n} ganger', 'Made {n} times'],
  cookOne: ['Laget én gang', 'Made once'],
  on: ['Dra og slipp for å fortsette', 'Pull and let go to continue'],
  onEasy: ['Trykk for å fortsette', 'Tap to continue'],
  goOn: ['Fortsett fra akt {n}', 'Continue from act {n}'],
  newRun: ['Ny runde', 'New run'],
  anew: ['Start på nytt', 'Start over'],
  askNew: ['Starte på nytt?', 'Start over?'],
  askLost: ['Runden din i akt {n} blir borte.', 'Your run in act {n} will be lost.'],
  askKeep: ['Behold runden', 'Keep my run'],
  normal: ['Vanlig', 'Normal'],
  easy: ['Lett', 'Easy'],
  easyWhy: ['For de minste: trykk på monsteret, så flyr maten', 'For the little ones: tap a monster to throw'],
  tough: ['Vrien', 'Tough'],
  toughWhy: ['Alt går fortere, og siktet hjelper deg mindre', 'Everything is faster, and your aim gets less help'],
  toughShut: ['Slå Kong Rap i Vanlig, så åpner Vrien seg', 'Beat King Burp in Normal to open Tough'],
  toughNew: ['Ny måte å spille på', 'A new way to play'],
  tipEasy: ['Gikk det litt fort?', 'Was that a bit fast?'],
  tipNormal: ['Dette kan du! Vil du sikte selv?', 'You have got this! Want to aim yourself?'],
  tipTough: ['Vil du ha mer motstand?', 'Want more of a fight?'],
  tryIt: ['Prøv {m}', 'Try {m}'],
  ways: ['Måte å spille på', 'Way to play'],
  best: ['Rekord', 'Best'],
  act: ['Akt {n}', 'Act {n}'],
  actOf: ['Akt {n} av {m}', 'Act {n} of {m}'],
  actLast: ['Siste akt', 'Final act'],
  score: ['Poeng', 'Score'],
  pause: ['Pause', 'Paused'],
  resume: ['Fortsett', 'Resume'],
  again: ['Spill igjen', 'Play again'],
  menu: ['Meny', 'Menu'],
  settings: ['Innstillinger', 'Settings'],
  close: ['Lukk', 'Close'],
  done: ['Ferdig', 'Done'],
  // ---- a voice of one's own
  voiceGive: ['Gi {n} stemmen din', 'Lend {n} your voice'],
  voiceGiveAll: ['Gi alle stemmen din', 'Lend them all your voice'],
  voiceOf: ['{n}s stemme', '{n}’s voice'],
  voiceAll: ['Stemmen til alle', 'Everybody’s voice'],
  voiceFor: ['Alle', 'Everybody'],
  voiceWhose: ['Hvem skal bruke opptakene?', 'Who is to use the recordings?'],
  voiceHere: ['Opptakene blir på telefonen.', 'The recordings stay on your phone.'],
  voiceShared: [
    'Brukes av alle som ikke har sin egen. Opptakene blir på telefonen.',
    'Used by all who have none of their own. The recordings stay on your phone.',
  ],
  voiceLaugh: ['Latter', 'Laugh'],
  voiceOuch: ['Au!', 'Ouch!'],
  voiceBurp: ['Rap', 'Burp'],
  tryLaugh: ['Trykk og le', 'Tap and laugh'],
  tryOuch: ['Trykk og rop au', 'Tap and shout ouch'],
  tryBurp: ['Trykk og rap', 'Tap and burp'],
  nowLaugh: ['Le!', 'Laugh!'],
  nowOuch: ['Rop au!', 'Shout ouch!'],
  nowBurp: ['Rap!', 'Burp!'],
  voiceRec: ['Ta opp: {s}', 'Record: {s}'],
  voiceStop: ['Stopp: {s}', 'Stop: {s}'],
  voiceHear: ['Hør: {s}', 'Play: {s}'],
  voiceDrop: ['Slett: {s}', 'Delete: {s}'],
  voiceBorrows: ['Den for alle', 'Everybody’s'],
  voiceListens: ['Jeg hører etter …', 'Listening …'],
  voiceNobody: ['Jeg hørte ingenting. Prøv igjen, litt høyere.', 'I heard nothing. Try again, a little louder.'],
  voiceBusy: ['Mikrofonen er opptatt. Prøv igjen om litt.', 'The microphone is busy. Try again in a moment.'],
  voiceFull: [
    'Det er ikke plass på telefonen. Opptaket er borte når du lukker spillet.',
    'There is no room on your phone. The recording is gone when you close the game.',
  ],
  voiceMay: ['Får {n} låne stemmen din?', 'May {n} borrow your voice?'],
  voiceThem: ['monstrene', 'the monsters'],
  voiceWhy: [
    'Telefonen spør om spillet får bruke mikrofonen. Den er bare på mens du tar opp. Opptaket blir på telefonen og sendes ikke noe sted.',
    'Your phone will ask if the game may use the microphone. It is only on while you record. What you record stays on your phone and is not sent anywhere.',
  ],
  voiceYes: ['Greit', 'All right'],
  voiceLater: ['Ikke nå', 'Not now'],
  voiceShut: ['Mikrofonen er stengt', 'The microphone is off'],
  voiceNone: ['Ingen mikrofon', 'No microphone'],
  voiceNo: [
    'Spillet får ikke bruke mikrofonen. Det kan du endre i innstillingene på telefonen, under tillatelser.',
    'The game may not use the microphone. You can change that in the settings of your phone, under permissions.',
  ],
  voiceNoWeb: [
    'Nettleseren slipper ikke spillet til mikrofonen her. I appen går det.',
    'Your browser does not let the game use the microphone here. It works in the app.',
  ],
  voiceNoMic: ['Jeg finner ingen mikrofon her.', 'There is no microphone here.'],
  voiceOpen: ['Innstillinger', 'Settings'],
  voices: ['Dine lyder', 'Your sounds'],
  voicesGone: ['Slett alle {n}', 'Delete all {n}'],
  voicesNone: ['Ingen ennå', 'None yet'],
  sure: ['Er du sikker?', 'Are you sure?'],
  over: ['Bollene er borte!', 'The buns are gone!'],
  pardon: ['Ops! Unnskyld.', 'Oops! Pardon me.'],
  overWhy: ['Monstrene tok siste bollen i akt {n}.', 'The monsters took the last bun in act {n}.'],
  overWho: ['{w} tok siste bollen i akt {n}.', '{w} took the last bun in act {n}.'],
  paper: ['Bolleposten', 'The Daily Bun'],
  onStage: ['Teater', 'Theatre'],
  critic: ['Anmeldt av {n}', 'Reviewed by {n}'],
  dice: ['Terningkast {n}', '{n} out of 6'],
  record: ['Ny rekord!', 'New record!'],
  hits: ['Treff', 'Hits'],
  felled: ['Monstre av scenen', 'Monsters off stage'],
  streak: ['Lengste rekke', 'Longest streak'],
  clear: ['Bravo!', 'Bravo!'],
  perfect: ['Ingen boller tapt', 'No buns lost'],
  choose: ['Skyt på skiltet du vil ha', 'Shoot the sign you want'],
  chooseEasy: ['Trykk på skiltet du vil ha', 'Tap the sign you want'],
  show: ['Showtime!', 'Showtime!'],
  showHow: ['Hold fingeren på scenen!', 'Keep your finger on the stage!'],
  showEnd: ['{n} monstre!', '{n} monsters!'],
  wipe: ['Tørk av med fingeren!', 'Wipe it off with your finger!'],
  fresh: ['Ny på scenen', 'New on stage'],
  trick: ['Nytt knep', 'A new trick'],
  tricks: ['Knepboka', 'The book of tricks'],
  tricksWhy: ['Slik lurer de deg. Gjennomsku dem!', 'This is how they fool you. See through them!'],
  tricksWho: ['Hva pønsker de på?', 'What are they up to?'],
  tricksNot: ['Dette knepet har du ikke sett ennå', 'You have not seen this trick yet'],
  tricksN: ['Gjennomskuet: {n}', 'Seen through: {n}'],
  stolen: ['Stjålet!', 'Stolen!'],
  gift: ['Fra fansen!', 'From the fans!'],
  dareYes: ['Du våger!', 'You dare!'],
  dareWhat: ['Flere monstre, doble poeng.', 'More monsters, double points.'],
  darePrize: ['Mist ingen boller, få én til.', 'Lose no bun, win one more.'],
  dared: ['Du våger: {w}', 'You dare: {w}'],
  dareFull: ['Mist ingen boller, få bonus.', 'Lose no bun, win a bonus.'],
  dareWon: ['Våget og vunnet: en bolle til', 'Dared and won: one more bun'],
  dareBonus: ['Våget og vunnet!', 'Dared and won!'],
  chooseDare: [
    'Velg et skilt. Tør du mer? Skyt på det røde først.',
    'Pick a sign. Dare more? Shoot the red one first.',
  ],
  hintDark: ['Siktet er lykta di. De som blendes, går saktere.', 'The sight is your lamp. Those it dazzles slow down.'],
  hintStorm: [
    'Vinden tar med seg maten. Siktet viser hvor den lander.',
    'The wind bends your throw. The sight shows where it lands.',
  ],
  hintMoon: [
    'De faller oppover! Treff den nederste, så tar den med seg dem over.',
    'They fall upwards! Hit the lowest one and it takes those above.',
  ],
  hintHatch: [
    'Skyt på spaken når noen står ved bollene. Da åpner luka seg!',
    'Shoot the lever when somebody is at the buns. It opens the trapdoors!',
  ],
  hintSea: [
    'Skipet gynger. Alle svinger samme vei, og maten går i bue.',
    'The ship is rolling. They all swing the same way, and your food curves.',
  ],
  hintBelt: [
    'Bollene kjører frem og tilbake. Følg med på hvor de er!',
    'The buns ride back and forth. Keep an eye on where they are!',
  ],
  hintDeep: [
    'De bakerste er lengst unna. Derfor gir de flest poeng.',
    'Those at the back are furthest away. So they score the most.',
  ],
  hintPull: ['Dra ned og slipp', 'Pull down and let go'],
  hintTap: ['Trykk på monsteret', 'Tap the monster'],
  hintWait: ['Bom! Vent til maten ligger i spretterten.', 'Missed! Wait until the food is in the sling.'],
  hintGold: ['Ti på rad! Gulltomaten sprenger alle rundt.', 'Ten in a row! The golden tomato blasts everyone around.'],
  hintBun: ['Pass på bollene! Treff tyven før den rekker ut.', 'Mind the buns! Hit the thief before it gets out.'],
  hintBack: ['Der er bollen\u00a0din! Treff\u00a0tyven.', 'There is your\u00a0bun! Hit\u00a0the\u00a0thief.'],
  hintHop: ['Den ser deg! Vent til den tar en bit.', 'It can see you! Wait until it takes a bite.'],
  language: ['Språk', 'Language'],
  sound: ['Lyd', 'Sound'],
  music: ['Musikk i menyen', 'Music in the menu'],
  pull: ['Draglengde', 'Pull length'],
  short: ['Kort', 'Short'],
  mid: ['Middels', 'Medium'],
  long: ['Lang', 'Long'],
  big: ['Større tekst', 'Larger text'],
  calm: ['Rolig kamera', 'Calm camera'],
  shake: ['Vibrasjon', 'Vibration'],
  gfx: ['Grafikk', 'Graphics'],
  auto: ['Auto', 'Auto'],
  low: ['Lav', 'Low'],
  high: ['Høy', 'High'],
  yes: ['På', 'On'],
  off: ['Av', 'Off'],
  how: ['Slik spiller du', 'How to play'],
  credits: ['Takk til', 'Credits'],
  how1: [
    'Dra ned hvor som helst på skjermen og slipp. Maten flyr dit siktet peker.',
    'Pull down anywhere on the screen and let go. The food flies where the sight points.',
  ],
  how12: [
    'Lett er for de minste. Vrien åpner seg når du har slått Kong Rap i Vanlig. Hver måte å spille på har egen rekord og egne oppdrag.',
    'Easy is for the little ones. Tough opens when you have beaten King Burp in Normal. Each way to play has its own record and its own missions.',
  ],
  how2: [
    'Monstre som når gulvet, løper etter bollene. Treff dem før de er ute av scenen, så kommer bollen tilbake.',
    'Monsters that reach the floor go for the buns. Hit them before they leave the stage and the bun comes back.',
  ],
  how3: [
    'Lampene nederst viser applausen: når alle lyser, er det showtime. Hold fingeren på scenen, så går det raketter av seg selv.',
    'The lamps in front show the applause: when all are lit, it is showtime. Keep a finger on the stage and rockets go by themselves.',
  ],
  how10: [
    'Treffer du, er spretterten klar med en gang. Bommer du, må du vente litt. Treff på rad gir flere poeng, og ti på rad gir en gulltomat.',
    'Hit, and the slingshot is ready at once. Miss, and you wait a little. Hits in a row score more, and ten in a row bring a golden tomato.',
  ],
  how4: [
    'Prøv alt på scenen: sandsekker, gong, måne og teppe.',
    'Try everything on stage: sandbags, the gong, the moon and the curtain.',
  ],
  how5: [
    'Pause: trykk raskt to ganger (i Lett: med to fingre), eller bruk tilbakeknappen.',
    'Pause: tap twice quickly (in Easy: with two fingers), or use the back button.',
  ],
  day: ['Dagens utfordring', 'Daily challenge'],
  dayBest: ['Dagens rekord', 'Best today'],
  dayWhy: [
    'Den samme forestillingen for alle i dag. Prøv så mange ganger du vil.',
    'The same show for everybody today. Try as often as you like.',
  ],
  dayKit: ['I dag starter du med', 'Today you start with'],
  dayGo: ['Start', 'Start'],
  tour: ['Turné', 'On tour'],
  tourWhy: [
    'Tre akter på hvert sted, og de kan vinnes. Få en sekser overalt!',
    'Three acts in each place, and they can be won. Get a six everywhere!',
  ],
  tourWon: ['Kvelder vunnet', 'Evenings won'],
  tourSix: ['Seksere', 'Sixes'],
  tourGo: ['Spill {w}', 'Play {w}'],
  tourShut: ['Vinn en kveld {w}, så kommer turneen hit.', 'Win an evening {w}, and the tour will come here.'],
  nightShut: ['Vinn {d} først', 'Win {d} first'],
  nightNone: ['ikke spilt', 'not played'],
  wants: ['Publikum roper:', 'The audience shouts:'],
  wantsMet: ['Publikum har fått viljen sin', 'The audience has got its wish'],
  back: ['Tilbake', 'Back'],
  next: ['Neste: {w}', 'Next: {w}'],
  encore: ['En gang til', 'Once more'],
  showWon: ['Suksess!', 'A success!'],
  showDone: ['Alle tre aktene er spilt', 'All three acts were played'],
  showLost: ['Det ble stopp i akt {n}', 'It came to a halt in act {n}'],
  bunsAll: ['Alle bollene ligger der ennå', 'Every bun is still there'],
  bunsLost: ['Monstrene spiste {n} av bollene', 'The monsters ate {n} of the buns'],
  bunsOne: ['Monstrene spiste én bolle', 'The monsters ate one bun'],
  townNew: ['Turneen går videre', 'The tour goes on'],
  slings: ['Spretterter', 'Slingshots'],
  slingHere: ['Spretterten herfra', 'The slingshot from here'],
  slingWhy: [
    'Vinn alle tre kveldene på et sted, så får du spretterten derfra.',
    'Win all three evenings in a place, and its slingshot is yours.',
  ],
  slingNew: ['Ny sprettert', 'New slingshot'],
  goldNew: ['Gullstempel', 'Gold stamp'],
  goldWhy: ['Tre seksere {w}', 'Three sixes {w}'],
  askShow: ['Forestillingen begynner forfra, fra akt 1.', 'The show starts over, from act 1.'],
  askStay: ['Spill videre', 'Keep playing'],
  hurry: ['Hurtigstart', 'Quick start'],
  hurryWhy: ['Begynn der det blir spennende.', 'Begin where it gets exciting.'],
  hurryFrom: ['Hvor vil du begynne?', 'Where do you want to begin?'],
  hurryBag: ['Hva har du i sekken?', 'What is in your bag?'],
  hurryShut: ['Kom til akt {n}, så kan du begynne i akt {m}', 'Reach act {n} to be able to begin in act {m}'],
  hurryGo: ['Start i akt {n}', 'Start in act {n}'],
  quests: ['Oppdrag', 'Missions'],
  questsWhy: ['Hvert oppdrag gjelder én runde.', 'Each mission is for one run.'],
  questDone: ['Oppdrag fullført', 'Mission complete'],
  questNext: ['Nytt fra neste runde', 'New from the next run'],
  questNear: ['Nærmest i mål', 'Closest to done'],
  ofGoal: ['{n} av {m}', '{n} of {m}'],
  bestTry: ['Beste så langt: {n}', 'Best so far: {n}'],
  cloths: ['Tepper', 'Curtains'],
  clothNew: ['Nytt teppe', 'New curtain'],
  clothIn: ['Nytt teppe om {n} oppdrag', 'New curtain in {n} missions'],
  clothOne: ['Ett oppdrag til, så får du et nytt teppe', 'One more mission for a new curtain'],
  clothAll: ['Alle teppene er dine', 'All the curtains are yours'],
  clothAt: ['Etter {n} oppdrag', 'After {n} missions'],
  feats: ['Prestasjoner', 'Achievements'],
  medals: ['Medaljer', 'Medals'],
  featNew: ['Ny prestasjon', 'New achievement'],
  featOn: ['Vunnet {d}', 'Won {d}'],
  troupe: ['Ensemblet', 'The cast'],
  troupeMet: ['Du har møtt {n} av {m}', 'You have met {n} of {m}'],
  troupeStars: ['{n} av {m} stjerner', '{n} of {m} stars'],
  who: ['Hvem er det?', 'Who is that?'],
  whoFrom: ['Kommer på scenen fra akt {n}', 'On stage from act {n}'],
  off0: ['Ikke av scenen ennå', 'Not sent off yet'],
  offN: ['Av scenen: {n}', 'Sent off: {n}'],
  offTower: ['Tårn veltet: {n}', 'Towers toppled: {n}'],
  offBoss: ['Slått: {n}', 'Beaten: {n}'],
  starAt: ['Neste stjerne ved {n}', 'Next star at {n}'],
  unseen: ['Nytt: {n}', 'New: {n}'],
  how6: [
    'Dagens utfordring er den samme for alle i dag, med egen rekord. I morgen kommer en ny.',
    'The daily challenge is the same for everybody today, with a record of its own. Tomorrow brings another.',
  ],
  how7: [
    'Du har tre oppdrag om gangen, og hvert av dem gjelder én runde. De gir nye tepper til teateret.',
    'You have three missions at a time, each for one run. They bring new curtains for the theatre.',
  ],
  how9: [
    'Fra akt 6 (i Vrien fra akt 2) kan det bli strømbrudd eller storm, og langt ute i forestillingen blir alt vektløst. Det røde skiltet mellom aktene gjør neste akt vanskeligere, med dobbel poengsum.',
    'From act 6 (in Tough from act 2) there may be a blackout or a storm, and far into the show everything turns weightless. The red sign between the acts makes the next one harder, for double points.',
  ],
  how11: [
    'De bakerste monstrene er lengst unna og gir flest poeng. Hva hver figur kan, og hva du kan gjøre med det, står under Prestasjoner, på siden Ensemblet.',
    'The monsters at the back are furthest away and score the most. What each of them can do, and what to do about it, is under Achievements, on the page The cast.',
  ],
  how8: [
    'Siktet viser hvor monsteret flyr. Treff det på siden, så tar det med seg en annen. Du kan også skyte av tauet rett over hendene.',
    'The sight shows where the monster will fly. Hit it on the side and it takes another with it. You can also shoot off the rope just above the hands.',
  ],
  how13: [
    'På turné spiller du tre akter på hvert sted. Avisa der kaster terning: fire øyne når du vinner, ett til når alle bollene er igjen, og ett til når publikum får se det de ønsker seg.',
    'On tour you play three acts in each place. The paper there throws a die: four when you win, one more when every bun is left, and one more when the audience sees what it wants.',
  ],
  how15: [
    'Gi et monster din egen stemme: Under Prestasjoner, på siden Ensemblet, kan du ta opp en latter, et au eller et rap.',
    'Give a monster your own voice: under Achievements, on the page The cast, you can record a laugh, an ouch or a burp.',
  ],
  how14: [
    'Har du kommet til akt 8, kan du starte rett i akt 6, med en ferdigpakket sekk. Senere kan du starte enda lenger ute.',
    'Once you have reached act 8 you can start right in act 6, with a bag already packed. Later you can start further on.',
  ],
  privacy: ['Personvern', 'Privacy'],
  privacyWhat: [
    'Spillet samler ikke inn noe om deg, og sender ingenting. Rekorder, oppdrag og innstillinger ligger på telefonen din, og forsvinner når du sletter spillet.',
    'The game collects nothing about you and sends nothing. Records, missions and settings are kept on your phone, and go when you delete the game.',
  ],
  privacyMic: [
    'Mikrofonen er bare på mens du selv tar opp en lyd til et monster. Opptakene ligger på telefonen, er ikke med i noen sikkerhetskopi og sendes ikke noe sted. Du kan slette dem her under «Dine lyder».',
    'The microphone is only on while you record a sound for a monster. The recordings are kept on your phone, are not part of any backup, and are not sent anywhere. You can delete them here under “Your sounds”.',
  ],
  privacyMore: [
    'Har du slått på sikkerhetskopi på telefonen, følger de med i den. Det er ingen reklame, ingen kjøp og ingen konto.',
    'If you have turned on backup on the phone, they are part of that. There are no ads, no purchases and no account.',
  ],
  wrong: ['Er det noe som ikke virker?', 'Is something not working?'],
  wrongWhy: [
    'Dette blir på telefonen, og spillet sender det aldri av seg selv. Kopier det, og gi det til den som lager spillet.',
    'This stays on the phone, and the game never sends it by itself. Copy it, and give it to whoever makes the game.',
  ],
  copy: ['Kopier', 'Copy'],
  copied: ['Kopiert!', 'Copied!'],
  copyNot: ['Hold på teksten og kopier den', 'Hold the text and copy it'],
  licences: ['Lisenser', 'Licences'],
  broke: ['Noe gikk galt. Runden din er lagret.', 'Something went wrong. Your run is saved.'],
  failed: [
    'Spillet trenger WebGL for å vise scenen, og det er ikke tilgjengelig her. Prøv en annen nettleser.',
    'The game needs WebGL to draw the stage, and it is not available here. Please try another browser.',
  ],
  retry: ['Prøv igjen', 'Try again'],
  lost: [
    'Noe av spillet ble ikke lastet ned. Sjekk nettet og prøv igjen.',
    'Part of the game did not load. Check the connection and try again.',
  ],
} as const satisfies Record<string, readonly [string, string]>;
export type Key = keyof typeof W;
/** For the tests: everything there is to say. */
export const KEYS = Object.keys(W) as Key[];
export const t = (k: Key, o: Record<string, string | number> = {}): string =>
  W[k][lang === 'no' ? 0 : 1].replace(/\{(\w+)\}/g, (_, q: string) => String(o[q] ?? ''));

/** What a way of playing is called. */
export const modeName = (m: Mode): string => t(m === 'lett' ? 'easy' : m === 'vrien' ? 'tough' : 'normal');

const LABEL: Record<Label, [string, string]> = {
  far: ['Langskudd!', 'Long shot!'],
  mouth: ['Midt i munnen!', 'Right in the mouth!'],
  chain: ['Domino', 'Domino'],
  air: ['Luftpost', 'Air mail'],
  saved: ['Reddet!', 'Saved!'],
  pan: ['Klonk!', 'Clonk!'],
  bag: ['Sekk i hodet!', 'Sandbagged!'],
  shatter: ['Knas!', 'Crack!'],
  crash: ['Overende!', 'Bowled over!'],
  brake: ['Bremset!', 'Stopped!'],
  tangle: ['Nå detter han!', 'Down he goes!'],
  lit: ['Avslørt!', 'Found you!'],
  streak: ['På rad', 'In a row'],
  umbrella: ['Boing!', 'Boing!'],
  caught: ['Fanget!', 'Caught!'],
  rope: ['Klipp!', 'Snip!'],
  zap: ['Zapp!', 'Zap!'],
  tower: ['Hele tårnet!', 'Timber!'],
  note: ['Falsk tone!', 'Wrong note!'],
  knock: ['Bank, bank!', 'Knock, knock!'],
  bluff: ['Gjennomskuet!', 'Seen through!'],
  spared: ['Snilt gjort!', 'How kind!'],
  shame: ['Fy!', 'Shame!'],
  trap: ['Rett i kjelleren!', 'Down the hatch!'],
  nabbed: ['Tatt på fersken!', 'Red-handed!'],
};
export const label = (l: Label, k?: number): string => {
  const s = LABEL[l][lang === 'no' ? 0 : 1];
  return k && k > 1 && (l === 'chain' || l === 'air' || l === 'rope')
    ? `${s} ×${k}`
    : l === 'chain' || l === 'air'
      ? `${s}!`
      : l === 'trap' && k && k > 1
        ? `${s} ×${k}`
        : s;
};

/** The bosses: the card before their act, what is said when they are beaten, and what one ought to know the first time. */
/** (`again`: what is new about him from act 20 on.) */
const BOSS: Record<Boss, Record<'coming' | 'beaten' | 'hint' | 'again', [string, string]>> = {
  kong: {
    coming: ['Kongen kommer', 'The King is coming'],
    beaten: ['Kongen er slått!', 'The King is beaten!'],
    again: ['nå med chili', 'now with chilli'],
    hint: [
      'Kongen tar fart! Treff ham før han slipper seg ned.',
      'The King is taking a run-up! Hit him before he swoops.',
    ],
  },
  snorre: {
    coming: ['Dukkeføreren kommer', 'The puppeteer is coming'],
    beaten: ['Dukkeføreren er slått!', 'The puppeteer is beaten!'],
    again: ['nå med alle i trådene', 'now with everybody on strings'],
    hint: ['Dukkene er av tre. Skyt av trådene deres!', 'The puppets are made of wood. Shoot their strings!'],
  },
  lusken: {
    coming: ['Skyggen kommer', 'The shadow is coming'],
    beaten: ['Skyggen er slått!', 'The shadow is beaten!'],
    again: ['nå med flere skygger', 'now with more shadows'],
    hint: [
      'Hold lyset på skyggen til den sprekker. Da kan du treffe ham.',
      'Keep the light on the shadow until it pops. Then hit him!',
    ],
  },
};
const no = (): 0 | 1 => (lang === 'no' ? 0 : 1);
export const coming = (k: Boss): string => BOSS[k].coming[no()];
export const newTrick = (k: Boss): string => BOSS[k].again[no()];
export const bossHint = (k: Boss): string => BOSS[k].hint[no()];
export const beaten = (k: string): string => (BOSS[k as Boss] ?? BOSS.kong).beaten[no()];

const SET: Record<SetName, [string, string]> = {
  natt: ['Under månen', 'Under the moon'],
  skog: ['Høstskogen', 'The autumn wood'],
  slott: ['Kongens slott', 'The royal castle'],
  hav: ['På de syv hav', 'On the seven seas'],
  godteri: ['Godterilandet', 'The land of sweets'],
  hall: ['Samfunnshuset', 'The village hall'],
  dekk: ['På dekk', 'On deck'],
  gruve: ['Nede i gruva', 'Down the mine'],
  fabrikk: ['Karamellfabrikken', 'The toffee factory'],
  krater: ['På månen', 'On the moon'],
};
export const setName = (s: SetName): string => SET[s][lang === 'no' ? 0 : 1];
/** What is wrong with an act, and what the sign says that dares one to it. */
const TWIST: Record<Twist | 'both' | 'far', { name: [string, string]; dare: [string, string] }> = {
  dark: { name: ['Strømbrudd!', 'Blackout!'], dare: ['Våg mørket!', 'Dare the dark!'] },
  storm: { name: ['Storm!', 'Storm!'], dare: ['Våg stormen!', 'Dare the storm!'] },
  moon: { name: ['Vektløst!', 'Weightless!'], dare: ['Våg alt!', 'Dare it all!'] },
  // (These three belong to a place on tour, and nobody is dared to them.)
  hatch: { name: ['Pass på luka!', 'Mind the trapdoor!'], dare: ['Våg alt!', 'Dare it all!'] },
  sea: { name: ['Høy sjø!', 'High seas!'], dare: ['Våg alt!', 'Dare it all!'] },
  belt: { name: ['Boller på bånd!', 'Buns on the belt!'], dare: ['Våg alt!', 'Dare it all!'] },
  both: { name: ['Strømbrudd og storm!', 'Blackout and storm!'], dare: ['Våg alt!', 'Dare it all!'] },
  far: { name: ['Vektløst i mørket!', 'Weightless in the dark!'], dare: ['Våg alt!', 'Dare it all!'] },
};
const twist = (l: readonly Twist[]): (typeof TWIST)[keyof typeof TWIST] =>
  TWIST[l.length > 1 ? (l.includes('moon') ? 'far' : 'both') : (l[0] ?? 'dark')];
export const twistName = (l: readonly Twist[]): string => twist(l).name[lang === 'no' ? 0 : 1];
export const dareName = (l: readonly Twist[]): string => twist(l).dare[lang === 'no' ? 0 : 1];

const PERK: Record<Offer, { name: [string, string]; text: (l: number) => [string, string] }> = {
  cherry: {
    name: ['Cherrytomater', 'Cherry tomatoes'],
    text: (l) =>
      l === 1
        ? ['Hvert tredje treff gir tre på én gang', 'Every third hit brings three at once']
        : l === 2
          ? ['Annethvert treff gir tre på én gang', 'Every other hit brings three at once']
          : ['Fem tomater på én gang', 'Five tomatoes at once'],
  },
  pie: {
    name: ['Kremkake', 'Cream pie'],
    text: (l) =>
      l === 1
        ? [
            'Hvert tredje treff gir en kake som når alle rundt',
            'Every third hit brings a pie that hits everyone nearby',
          ]
        : l === 2
          ? ['Kommer oftere, og kremen spruter lenger', 'Comes more often, and splashes further']
          : ['Kremen spruter enda lenger', 'The cream splashes further still'],
  },
  ice: {
    name: ['Iskrem', 'Ice cream'],
    text: (l) =>
      l === 1
        ? ['Hvert tredje treff gir is som fryser alle rundt', 'Every third hit brings ice that freezes all nearby']
        : l === 2
          ? ['Fryser flere, og lenger', 'Freezes more of them, for longer']
          : ['Kommer oftere, og fryser enda flere', 'Comes more often, and freezes even more'],
  },
  melon: {
    name: ['Vannmelon', 'Watermelon'],
    text: (l) =>
      l === 1
        ? [
            'Hvert fjerde treff gir en som ruller tvers igjennom',
            'Every fourth hit brings one that ploughs right through',
          ]
        : ['Kommer oftere', 'Comes more often'],
  },
  chili: {
    name: ['Chili', 'Chilli'],
    text: (l) =>
      l === 1
        ? [
            'Hvert fjerde treff gir chili: monsteret blir en rakett',
            'Every fourth hit, chilli makes a monster a rocket',
          ]
        : ['Oftere, og raketten flyr lenger', 'More often, and the rocket flies longer'],
  },
  bounce: {
    name: ['Sprettgelé', 'Bouncy jelly'],
    text: (l) =>
      l === 1
        ? ['Maten spretter videre til ett monster til', 'Food bounces on to one more monster']
        : [`Spretter videre til ${l} monstre`, `Bounces on to ${l} monsters`],
  },
  quick: {
    name: ['Stram strikk', 'Tight rubber'],
    text: () => [
      'Maten flyr raskere, og du venter kortere etter en bom',
      'Food flies faster, and you wait less after a miss',
    ],
  },
  calm: {
    name: ['Rolig hånd', 'Steady hand'],
    text: (l) =>
      l === 1
        ? ['Alt går saktere mens du sikter', 'Everything slows down while you aim']
        : ['Enda saktere mens du sikter', 'Slower still while you aim'],
  },
  bun: { name: ['Nybakt bolle', 'Fresh bun'], text: () => ['Én bolle mer på fatet', 'One more bun on the stand'] },
  fans: {
    name: ['Fansen', 'The fans'],
    text: (l) =>
      l === 1
        ? ['Showtime kommer før, og gir en tapt bolle tilbake', 'Showtime comes sooner, and brings back a lost bun']
        : ['Showtime kommer enda før', 'Showtime comes sooner still'],
  },
  nose: {
    name: ['Lure tomater', 'Clever tomatoes'],
    text: (l) =>
      l === 1
        ? ['Maten svinger etter målet', 'Food curves after its target']
        : ['Maten svinger enda bedre', 'Food curves better still'],
  },
  twice: {
    name: ['Dobbeltskudd', 'Double shot'],
    text: (l) => [
      `Hvert ${['femte', 'fjerde', 'tredje'][l - 1]} treff gir en ekstra tomat som sikter selv`,
      `Every ${['fifth', 'fourth', 'third'][l - 1]} hit brings a tomato that aims by itself`,
    ],
  },
  gilt: {
    name: ['Gull i kassa', 'Golden crate'],
    text: () => ['To gulltomater ligger klare i neste akt', 'Two golden tomatoes are ready for the next act'],
  },
  clap: {
    name: ['Varm sal', 'Warm house'],
    text: () => ['Halve applausen er klar når teppet går opp', 'Half the applause is there when the curtain rises'],
  },
  purse: {
    name: ['Kveldens kasse', 'Box office'],
    text: () => [
      'Poeng med en gang, flere jo lenger du er kommet',
      'Points at once, and more the further you have come',
    ],
  },
  puffs: {
    name: ['Vannbakkels', 'Cream puffs'],
    text: () => [
      'Tre på én gang, og kremen spruter av hver av dem',
      'Three at once, and cream flies from each of them',
    ],
  },
  scoops: {
    name: ['Kuleis', 'Ice scoops'],
    text: () => ['Tre kuler på én gang, og hver av dem fryser', 'Three scoops at once, and each of them freezes'],
  },
  salad: {
    name: ['Fruktsalat', 'Fruit salad'],
    text: () => ['Tre frukter som feier hele raden, tvers igjennom', 'Three fruits that sweep the row, right through'],
  },
  salsa: {
    name: ['Salsa', 'Salsa'],
    text: () => ['Tre på én gang, og alle de treffer, tar av', 'Three at once, and whoever they hit takes off'],
  },
  icecake: {
    name: ['Iskake', 'Ice cream cake'],
    text: () => ['Krem til alle rundt, og de som tåler det, fryser', 'Cream for all nearby, and those still up freeze'],
  },
  roll: {
    name: ['Rullekake', 'Swiss roll'],
    text: () => ['Ruller tvers igjennom, og spruter krem på veien', 'Rolls right through, and splashes on the way'],
  },
  pizza: {
    name: ['Pizza', 'Pizza'],
    text: () => ['Treffer alle rundt, og de tar av som raketter', 'Hits all nearby, and they take off like rockets'],
  },
  sorbet: {
    name: ['Melonsorbet', 'Melon sorbet'],
    text: () => ['Ruller tvers igjennom, og fryser alt på veien', 'Rolls right through, and freezes on the way'],
  },
  alaska: {
    name: ['Flambert is', 'Flaming ice cream'],
    text: () => ['Én tar av som en rakett, og de rundt fryser', 'One takes off like a rocket, those nearby freeze'],
  },
  grill: {
    name: ['Grillmelon', 'Grilled melon'],
    text: () => ['Ruller tvers igjennom, og alle blir raketter', 'Rolls right through, and makes rockets of them all'],
  },
};
export const perkName = (p: Offer): string => PERK[p].name[lang === 'no' ? 0 : 1];
export const perkText = (p: Offer, level: number): string => PERK[p].text(level)[lang === 'no' ? 0 : 1];
/** More of something that has gone into a dish: what that does for the dish, for each star there is. */
const MORE: Record<Raw, (l: number) => [string, string]> = {
  cherry: (l) => (l === 2 ? ['fire på én gang', 'four at once'] : ['fem på én gang', 'five at once']),
  pie: () => ['når flere rundt den du treffer', 'reaches more of those around'],
  ice: () => ['fryser flere, og lenger', 'freezes more of them, for longer'],
  melon: () => ['større, og treffer flere', 'larger, and hits more of them'],
  chili: () => ['rakettene flyr lenger', 'the rockets fly for longer'],
};
export const moreText = (k: Raw, l: number, d: DishId): string =>
  `${perkName(d)}: ${MORE[k](l)[lang === 'no' ? 0 : 1]}`;
/** What a dish is made of: «Iskrem og chili». */
export const mixName = (k: DishId): string => {
  const [a, b] = RECIPES[k].map(perkName) as [string, string];
  return t('mix', { a, b: b.toLowerCase() });
};

export const two = (s: readonly [string, string]): string => s[lang === 'no' ? 0 : 1];
const QUEST: Record<QuestId, (n: number) => [string, string]> = {
  kos: (n) => [`Få ${n} monstre av scenen`, `Send ${n} monsters off stage`],
  score: (n) => [`Få ${num(n)} poeng`, `Score ${num(n)} points`],
  act: (n) => [`Kom til akt ${n}`, `Reach act ${n}`],
  clean: (n) => [`Klar ${n} akter uten å miste en bolle`, `Clear ${n} acts without losing a bun`],
  shows: (n) =>
    n === 1 ? ['Få showtime', 'Get to showtime'] : [`Få showtime ${n} ganger`, `Get to showtime ${n} times`],
  king: (n) => (n === 1 ? ['Slå en av sjefene', 'Beat one of the bosses'] : [`Slå ${n} sjefer`, `Beat ${n} bosses`]),
  mouth: (n) => [`Treff ${n} monstre midt i munnen`, `Hit ${n} monsters right in the mouth`],
  knock: (n) => [`Velt ${n} monstre med andre monstre`, `Knock over ${n} monsters with other monsters`],
  air: (n) => [`Treff monstre ${n} ganger mens de faller`, `Hit monsters ${n} times as they fall`],
  far: (n) => [`Få ned ${n} monstre i bakerste rad`, `Take down ${n} monsters in the back row`],
  saved: (n) => [`Redd ${n} boller fra tyvene`, `Save ${n} buns from the thieves`],
  streak: (n) => [`Få ${n} treff på rad`, `Get ${n} hits in a row`],
  bag: (n) =>
    n === 1
      ? ['Slipp en sandsekk i hodet på noen', 'Drop a sandbag on a head']
      : [`Slipp ${n} sandsekker i hodet på noen`, `Drop ${n} sandbags on heads`],
  wise: (n) => [`Gjennomsku ${n} knep`, `See through ${n} tricks`],
};
export const questText = (id: QuestId, goal: number): string => two(QUEST[id](goal));

/** Small numbers in letters, so the texts cannot say something else than the rules. */
const LETTERS: Record<number, [string, string]> = {
  3: ['tre', 'three'],
  4: ['fire', 'four'],
  5: ['fem', 'five'],
  6: ['seks', 'six'],
  7: ['sju', 'seven'],
  8: ['åtte', 'eight'],
  9: ['ni', 'nine'],
  10: ['ti', 'ten'],
  11: ['elleve', 'eleven'],
  12: ['tolv', 'twelve'],
  13: ['tretten', 'thirteen'],
  14: ['fjorten', 'fourteen'],
  15: ['femten', 'fifteen'],
};
const word = (n: number, l: 0 | 1): string => LETTERS[n]?.[l] ?? String(n);
const FEAT_SAYS: Record<FeatId, { name: [string, string]; how: [string, string] }> = {
  first: { name: ['Teppet går opp', 'Curtain up'], how: ['Klar den første akten', 'Clear the first act'] },
  nose: {
    name: ['Nysgjerrig nese', 'Nosy'],
    how: ['Treff et monster som titter frem i menyen', 'Hit a monster that peeks out in the menu'],
  },
  mouth: {
    name: ['God appetitt', 'Dinner is served'],
    how: ['Treff et monster midt i munnen', 'Hit a monster right in the mouth'],
  },
  bag: {
    name: ['Se opp!', 'Look out below!'],
    how: ['Skyt ned en sandsekk så den treffer et monster', 'Shoot down a sandbag so that it lands on a monster'],
  },
  show: {
    name: ['Showtime!', 'Showtime!'],
    how: ['Få alle lampene foran scenen til å lyse', 'Light all the lamps in front of the stage'],
  },
  king: { name: ['Detronisert', 'Dethroned'], how: ['Slå Kong Rap', 'Beat King Burp'] },
  burp: {
    name: ['Svelg den!', 'Swallow it!'],
    how: [
      'Treff kongen mens han trekker pusten, så han ikke får rapt',
      'Hit the King while he breathes in, so that he cannot burp',
    ],
  },
  chain: {
    name: ['Dominoeffekt', 'Domino effect'],
    how: [`Få ${word(FEAT.chain, 0)} monstre med i én domino`, `Get ${word(FEAT.chain, 1)} monsters into one domino`],
  },
  air: {
    name: ['Sjonglør', 'Juggler'],
    how: [
      `Treff det samme monsteret ${word(FEAT.air, 0)} ganger før det lander`,
      `Hit the same monster ${word(FEAT.air, 1)} times before it lands`,
    ],
  },
  clean: {
    name: ['Fullt fat', 'Full plate'],
    how: [
      `Klar de ${word(FEAT.clean, 0)} første aktene uten å miste en bolle`,
      `Clear the first ${word(FEAT.clean, 1)} acts without losing a bun`,
    ],
  },
  chef: {
    name: ['Kjøkkensjef', 'Head chef'],
    how: [`Få ${word(FEAT.stars, 0)} stjerner på en oppgradering`, `Get ${word(FEAT.stars, 1)} stars on one upgrade`],
  },
  cast: {
    name: ['Hele ensemblet', 'The whole cast'],
    how: [
      `Få alle de ${word(FEAT.cast, 0)} faste monstrene av scenen`,
      `Send all ${word(FEAT.cast, 1)} regular monsters off stage`,
    ],
  },
  sharp: {
    name: ['Skarpskytter', 'Sharpshooter'],
    how: [
      `Treff med ni av ti skudd i en runde i Vanlig, minst ${FEAT.shots} skudd`,
      `Hit with nine shots out of ten in a Normal run, at least ${FEAT.shots} shots`,
    ],
  },
  late: { name: ['Nattforestilling', 'Late show'], how: [`Kom til akt ${FEAT.late}`, `Reach act ${FEAT.late}`] },
  guest: {
    name: ['Stamgjest', 'Regular guest'],
    how: [
      `Spill dagens utfordring på ${word(FEAT.days, 0)} forskjellige dager`,
      `Play the daily challenge on ${word(FEAT.days, 1)} different days`,
    ],
  },
  wise: {
    name: ['Ikke født i går', 'Not born yesterday'],
    how: [`Gjennomsku alle de ${word(FEAT.wise, 0)} knepene`, `See through all ${word(FEAT.wise, 1)} tricks`],
  },
  six: { name: ['Terningkast seks', 'Six out of six'], how: ['Få en sekser på turné', 'Get a six on tour'] },
  road: {
    name: ['På landeveien', 'On the road'],
    how: [
      `Vinn en kveld på alle de ${word(PLACES.length, 0)} stedene på turneen`,
      `Win an evening in all ${word(PLACES.length, 1)} places on the tour`,
    ],
  },
  gilt: {
    name: ['Gullturneen', 'The golden tour'],
    how: [
      `Få en sekser alle de ${GIGS} kveldene, på én og samme måte å spille på`,
      `Get a six on all ${GIGS} evenings, in one and the same way of playing`,
    ],
  },
  nabbed: {
    name: ['Tatt på fersken', 'Red-handed'],
    how: [
      `Treff ${word(FEAT.nabbed, 0)} tyver som viser fram bollen din, i samme runde`,
      `Hit ${word(FEAT.nabbed, 1)} thieves who show off your bun, in one run`,
    ],
  },
  cook: {
    name: ['Full kokebok', 'Full cookbook'],
    how: [
      `Smak på alle de ${word(FEAT.dishes, 0)} rettene i kokeboken`,
      `Taste all ${word(FEAT.dishes, 1)} dishes in the cookbook`,
    ],
  },
};
export const featName = (id: FeatId): string => two(FEAT_SAYS[id].name);
export const featHow = (id: FeatId): string => two(FEAT_SAYS[id].how);

/** The ensemble: what to do about each of them (said when they come on, too), and what else is worth knowing. */
const WHO: Record<Member, { tip: [string, string]; more: [string, string] }> = {
  lodden: {
    tip: ['Treff ham på siden, så flyr han inn i naboen.', 'Hit him on the side and he flies into his neighbour.'],
    more: [
      'Den vanligste av alle, og sjelden alene. Fra akt 6 kan han ha panne på hodet, og den må av først.',
      'The most common of all, and seldom alone. From act 6 he may wear a pan, and that has to come off first.',
    ],
  },
  prikk: {
    tip: [
      'De henger flere på samme tau. Skyt av tauet rett over den øverste!',
      'Several hang on one rope. Shoot it off just above the top one!',
    ],
    more: ['Små og raske, men de tåler bare ett treff.', 'Small and quick, but one hit is enough for each of them.'],
  },
  klump: {
    tip: ['Slå av pannen, og få ham til å falle på de andre.', 'Knock his pan off, then make him fall on the others.'],
    more: [
      'Ingen er tyngre. Lander han på gulvet, rister det så de som løper der, går overende.',
      'Nobody is heavier. When he lands, the floor shakes and those who run there fall over.',
    ],
  },
  gele: {
    tip: [
      'Deler seg i to når du treffer. Ta de små før de når bollene.',
      'Splits in two when hit. Get the small ones before they reach the buns.',
    ],
    more: [
      'De små gir halve poeng, men de stjeler hele boller.',
      'The small ones score half, but it is whole buns they steal.',
    ],
  },
  flaks: {
    tip: ['Hun stanser i luften før hun stuper. Skyt da!', 'She stops in mid-air before she dives. Shoot then!'],
    more: [
      'Flyr i buer over hele scenen og går rett på bollene uten å lande.',
      'Flies in curves all over the stage and goes straight for the buns without landing.',
    ],
  },
  dusk: {
    tip: [
      'Paraplyen stopper maten. Vent til hun titter fram.',
      'The umbrella stops your food. Wait until she looks out.',
    ],
    more: [
      'De som faller på paraplyen, spretter av. Melon, rakett og gulltomat går rett igjennom.',
      'Those who fall on it bounce off. Melons, rockets and golden tomatoes go right through.',
    ],
  },
  blekk: {
    tip: [
      'Blåser hun seg opp, kommer det blekk. Treff henne før det!',
      'When she puffs up there is ink coming. Hit her before that!',
    ],
    more: [
      'Da setter hun det i halsen. Rakk du det ikke, så tørk av blekket med fingeren.',
      'Then she chokes on it. If you were too late, wipe the ink off with your finger.',
    ],
  },
  slenga: {
    tip: [
      'Fanger maten og kaster den tilbake. Send én til med det samme!',
      'Catches your food and throws it back. Send another at once!',
    ],
    more: [
      'Med hendene fulle kan han ikke ta imot. Får han fart, hopper han til et nytt tau.',
      'With his hands full he cannot catch. When he gets up speed he leaps to another rope.',
    ],
  },
  abra: {
    tip: [
      'Sikter du lenge på ham, blir han borte. Skyt med en gang!',
      'Take long to aim and he is gone. Shoot at once!',
    ],
    more: [
      'Han blir borte når han blir truffet også, og dukker opp i en annen rad.',
      'He vanishes when he is hit as well, and turns up in another row.',
    ],
  },
  pysen: {
    tip: [
      'Full av luft. Ett treff, så suser han rundt og velter de andre!',
      'Full of air. One hit and he whizzes about, bowling the others over!',
    ],
    more: [
      'Først flyr han dit du sender ham, og så fra den ene til den andre til luften er ute.',
      'First he flies where you send him, and then from one to the next until the air is out.',
    ],
  },
  eskil: {
    tip: [
      'Bank på esken, så spretter han opp. Da kan du treffe ham.',
      'Knock on the box and up he pops. Then you can hit him.',
    ],
    more: [
      'Går over gulvet inne i esken. Bare melon, rakett og gulltomat går gjennom lokket.',
      'Walks across the floor inside his box. Only melons, rockets and golden tomatoes get through the lid.',
    ],
  },
  aria: {
    tip: [
      'Når hun synger, skynder alle seg. Et treff stopper sangen.',
      'While she sings, everybody hurries. A hit stops the song.',
    ],
    more: [
      'Rett i munnen midt i sangen teller dobbelt. Den sitter høyt oppe.',
      'Right in the mouth in mid-song counts double. It is a long way up.',
    ],
  },
  tower: {
    tip: ['Treff den nederste, så faller hele tårnet.', 'Hit the one at the bottom and the whole tower falls.'],
    more: [
      'Tre på hverandres skuldre, på vei mot bollene. Tar du den øverste først, må du ta dem én for én.',
      'Three on each other\u2019s shoulders, off to the buns. Start at the top and you have to take them one by one.',
    ],
  },
  kong: {
    tip: [
      'Treff ham i munnen mens han trekker pusten, så blir det ikke noe rap.',
      'Hit him in the mouth while he breathes in, and there is no burp.',
    ],
    more: [
      'Når han tar fart i husken, må du bremse ham før han suser ned til bollene.',
      'When he gets up speed on his swing, stop him before he swoops down to the buns.',
    ],
  },
  snorre: {
    tip: [
      'Skyt av trådene til dukkene, så mister han balansen.',
      'Shoot off the strings of his puppets and he loses his balance.',
    ],
    more: [
      'Når han henger opp ned under broen, kan du treffe ham. Midt i munnen teller dobbelt.',
      'When he hangs upside down under the bridge you can hit him. Right in the mouth counts double.',
    ],
  },
  lusken: {
    tip: [
      'Hold siktet på skyggen til den sprekker. Da kan du treffe ham.',
      'Keep the sight on the shadow until it pops. Then you can hit him.',
    ],
    more: [
      'Av og til er det flere skygger. Bare den ekte har både ørene hans og gliset hans.',
      'Sometimes there are several shadows. Only the real one has both his ears and his grin.',
    ],
  },
};
export const whoName = (m: Member | 'dukke'): string =>
  two(m === 'tower' ? ['Akrobatene', 'The Acrobats'] : [CAST[m].no, CAST[m].en]);
export const whoTip = (m: Member): string => two(WHO[m].tip);
export const whoMore = (m: Member): string => two(WHO[m].more);

/** What they are busy with in there while one waits. */
const BUSY: readonly [string, string][] = [
  ['Skrur på lampene …', 'Lighting the lamps …'],
  ['Teller bollene … én mangler', 'Counting the buns … one is missing'],
  ['Vekker Klumpen …', 'Waking Lumpy …'],
  ['Børster pelsen til Lodden …', 'Brushing Shaggy …'],
  ['Strammer strikken …', 'Tightening the rubber band …'],
  ['Plukker tomater …', 'Picking tomatoes …'],
  ['Pusser lampene …', 'Polishing the lamps …'],
  ['Hysjer på publikum …', 'Shushing the audience …'],
  ['Pudrer Fru Dusk …', 'Powdering Mrs Fluff …'],
  ['Mater Kong Rap … igjen', 'Feeding King Burp … again'],
  ['Smører tauene …', 'Greasing the ropes …'],
  ['Leter etter teppet …', 'Looking for the curtain …'],
  ['Øver på å falle …', 'Practising falling …'],
];
export const busy = (i: number): string => two(BUSY[i % BUSY.length]!);

/** The tricks: what they are called, and what gives them away. */
const RUSE: Record<RuseKind, { name: [string, string]; tip: [string, string] }> = {
  swoon: {
    name: ['Dødsscenen', 'The death scene'],
    tip: ['Stjerner er ekte. Blomst på magen er juks!', 'Stars are real. A flower on the belly is a fake!'],
  },
  screen: {
    name: ['Busken som går', 'The walking bush'],
    tip: ['Den sniker seg bare når du ikke sikter på den.', 'It only creeps while you are not aiming at it.'],
  },
  truce: {
    name: ['Hvitt flagg', 'The white flag'],
    tip: ['La den klatre hjem, og få applaus.', 'Let it climb home, and take the applause.'],
  },
  card: {
    name: ['Pappfiguren', 'The cut-out'],
    tip: ['Flat og stiv? Da er det bare papp. Finn den ekte!', 'Flat and stiff? Only cardboard. Find the real one!'],
  },
  bluff: {
    name: ['Falskt flagg', 'The false flag'],
    tip: ['Hvite flagg er ærlige. Truser er det ikke!', 'White flags are honest. Underpants are not!'],
  },
};
export const ruseName = (k: RuseKind): string => two(RUSE[k].name);
export const ruseTip = (k: RuseKind): string => two(RUSE[k].tip);

/** (A long name may be broken at the soft hyphen: there is not much room under each of them.) */
const CLOTH: [string, string][] = [
  ['Rød fløyel', 'Red velvet'],
  ['Stjerne\u00adnatt', 'Starry night'],
  ['Sukker\u00adtøy', 'Candy stripes'],
  ['Harlekin', 'Harlequin'],
  ['Havets dyp', 'The deep sea'],
  ['Tigeren', 'The tiger'],
  ['Lappe\u00adteppet', 'Patch\u00adwork'],
  ['Gull\u00adteppet', 'Cloth of gold'],
];
export const clothName = (i: number): string => two(CLOTH[i] ?? CLOTH[0]!);
/** A day as it is written: «Onsdag 23. desember», or short: «23. des.» */
export const dayName = (day: number, short = false): string => {
  const s = asDate(day).toLocaleDateString(
    lang === 'no' ? 'nb-NO' : 'en-GB',
    short ? { day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' },
  );
  return s[0]!.toUpperCase() + s.slice(1);
};
/** What is shouted. */
type Cry =
  | 'laugh'
  | 'tease'
  | 'ouch'
  | 'moon'
  | 'splash'
  | 'gold'
  | 'boo'
  | 'burnt'
  | 'pop'
  | 'sneeze'
  | 'hic'
  | 'toot'
  | 'yawn'
  | 'jig'
  | 'hide'
  | 'ham'
  | 'peep'
  | 'tickle'
  | 'bush'
  | 'wave'
  | 'candy'
  | 'net'
  | 'stone'
  | 'found'
  | 'paper'
  | 'truce'
  | 'thanks'
  | 'fooled'
  | 'gloat'
  | 'dodge'
  | 'nom'
  | 'belch';
export const SHOUT: Record<Cry, [string[], string[]]> = {
  // With somebody else's bun.
  gloat: [
    ['Se hva jeg har!', 'Nam! Din bolle!', 'Kom og ta meg!', 'Savner du noe?', 'Takk for bollen!'],
    ['Look what I have got!', 'Yum! Your bun!', 'Come and get me!', 'Missing something?', 'Thanks for the bun!'],
  ],
  dodge: [
    ['Bom!', 'For treg!', 'Nesten!', 'Den så jeg!'],
    ['Missed!', 'Too slow!', 'Nearly!', 'I saw that!'],
  ],
  nom: [
    ['NAM!', 'KNAS!', 'GOMLE!'],
    ['NOM!', 'CRUNCH!', 'MUNCH!'],
  ],
  belch: [
    ['BØØØRP!', 'RAAAAP!', 'BUUURP!'],
    ['BUUURP!', 'BRAAAP!', 'URRRP!'],
  ],
  laugh: [
    ['HA HA!', 'HI HI!', 'HÆ HÆ!'],
    ['HA HA!', 'HEE HEE!', 'HEH!'],
  ],
  tease: [
    ['BÆÆ!', 'BOM!', 'NA-NA!'],
    ['NYAH!', 'MISSED!', 'NA-NA!'],
  ],
  ouch: [
    ['AU!', 'OI!', 'UFF!'],
    ['OW!', 'OOF!', 'HEY!'],
  ],
  moon: [
    ['Hei!', 'Au!', 'Hør her!'],
    ['Hey!', 'Ow!', 'I say!'],
  ],
  splash: [
    ['SPLASJ!', 'SMASK!', 'KLASK!'],
    ['SPLAT!', 'SQUISH!', 'SMACK!'],
  ],
  gold: [['GULLTOMAT!'], ['GOLDEN TOMATO!']],
  boo: [
    ['BØ!', 'TITTEI!', 'HEI!'],
    ['BOO!', 'TA-DA!', 'HELLO!'],
  ],
  burnt: [['SVIDD!'], ['BURNT!']],
  pop: [
    ['POFF!', 'PLOPP!'],
    ['POP!', 'PLOP!'],
  ],
  // For those with something up their sleeves, or beans for supper.
  sneeze: [
    ['ATSJO!', 'AAA-TSJ!', 'ATSJU!'],
    ['ACHOO!', 'AAA-TCHOO!', 'TCHOO!'],
  ],
  hic: [
    ['HIKK!', 'HIKK! Oi.', 'Unn… HIKK!'],
    ['HIC!', 'HIC! Oops.', 'Sorr… HIC!'],
  ],
  toot: [
    ['PRUMP!', 'PRØØØT!', 'TUUT!'],
    ['TOOT!', 'PARP!', 'PFFFT!'],
  ],
  yawn: [
    ['GJEEESP …', 'Er det snart pause?', 'Fem minutter til …'],
    ['YAAAWN …', 'Is it break time?', 'Five more minutes …'],
  ],
  jig: [
    ['LA LA LA!', 'TRALALA!', 'HOPP SANN!', 'Se på meg!', 'Cha-cha-cha!'],
    ['LA LA LA!', 'TRALALA!', 'HEY-HO!', 'Look at me!', 'Cha-cha-cha!'],
  ],
  hide: [
    ['Du ser meg ikke!', 'Ingen her!', 'Jeg er usynlig!', 'Nå er jeg borte.'],
    ["You can't see me!", 'Nobody here!', 'I am invisible!', 'Now I am gone.'],
  ],
  ham: [
    ['Å! Jeg dør!', 'Farvel, alle!', 'Så kaldt det er …', 'Si til mor at …', 'Akk! O ve!', 'Jeg ser et lys …'],
    ['Alas! I die!', 'Farewell, all!', 'So cold …', 'Tell my mother …', 'Woe is me!', 'I see a light …'],
  ],
  peep: [
    ['Er de gått?', 'Psst …', 'Var jeg god?', 'Ser noen?'],
    ['Gone yet?', 'Psst …', 'Was I good?', 'Anyone looking?'],
  ],
  tickle: [
    ['Det kiler!', 'Hi hi, nei!', 'Ikke der!'],
    ['That tickles!', 'Hee hee, no!', 'Not there!'],
  ],
  bush: [
    ['Bare en busk.', 'Jeg er en busk.', 'Ingen her …', 'Suse, suse …', 'Vann meg, takk.', 'Busker går ikke.'],
    ['Just a bush.', 'I am a bush.', 'Nobody here …', 'Rustle, rustle …', 'Water me, please.', "Bushes don't walk."],
  ],
  wave: [
    ['Skvulp, skvulp …', 'Bare en bølge.', 'Kvakk.', 'Ingen her …'],
    ['Splish, splosh …', 'Just a wave.', 'Quack.', 'Nobody here …'],
  ],
  candy: [
    ['Bare sukkerspinn.', 'Ikke slikk på meg!', 'Jeg er pynt.', 'Ingen her …'],
    ['Just candyfloss.', "Don't lick me!", 'I am decoration.', 'Nobody here …'],
  ],
  net: [
    ['Bare et garn.', 'Her er det ingen fisk.', 'Jeg er tang.', 'Ikke dra i meg!'],
    ['Just a net.', 'No fish in here.', 'I am seaweed.', "Don't pull me in!"],
  ],
  stone: [
    ['Bare en stein.', 'Steiner går ikke.', 'Jeg er kjempegammel.', 'Rull, rull …'],
    ['Just a rock.', "Rocks don't walk.", 'I am ever so old.', 'Rumble, rumble …'],
  ],
  found: [
    ['Øh … hei.', 'Oi.', 'Hvor ble den av?', 'Jeg skulle bare …', 'Dette ser dumt ut.'],
    ['Er … hi.', 'Oops.', 'Where did it go?', 'I was only …', 'This looks silly.'],
  ],
  paper: [
    ['PAPP!', 'LURT!', 'FLAPP!'],
    ['CARDBOARD!', 'FOOLED!', 'FLAP!'],
  ],
  truce: [
    ['Jeg gir meg!', 'Ikke kast!', 'Fred?', 'Skal vi være venner?'],
    ['I give up!', "Don't throw!", 'Peace?', 'Shall we be friends?'],
  ],
  thanks: [
    ['Tusen takk!', 'Så snill du er!', 'Puh!', 'Hils mor!'],
    ['Thank you!', 'How kind!', 'Phew!', 'Regards to mum!'],
  ],
  fooled: [
    ['Lurt deg!', 'Det var trusa mi!', 'Boller, nå kommer jeg!'],
    ['Fooled you!', 'My underpants!', 'Buns, here I come!'],
  ],
};
const last = new Map<Cry, number>();
/** Never the same twice running: two bushes that say the same thing are one joke too few. */
export const shout = (k: Cry): string => {
  const l = SHOUT[k][lang === 'no' ? 0 : 1];
  let i = Math.floor(Math.random() * l.length);
  if (i === last.get(k)) i = (i + 1) % l.length;
  last.set(k, i);
  return l[i]!;
};
/** «12 500», “12,500”. (Asked for the first time, the browser needs so long to work this out that the picture stops.) */
export const num = (n: number): string =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, lang === 'no' ? '\u00a0' : ',');
