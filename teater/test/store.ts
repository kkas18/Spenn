import { readdirSync, readFileSync } from 'node:fs';
import { done, is, it, same } from './check';
Object.assign(globalThis, { matchMedia: undefined });
import { TROUPE } from '../src/actors/cast';
import { FEATS } from '../src/sim/goals';
import { PERK_IDS } from '../src/sim/perks';
import { BOSSES } from '../src/sim/plot';
import { DISH_IDS } from '../src/sim/recipes';
import { NIGHTS, PLACES } from '../src/sim/tour';
import { RUSE_KINDS } from '../src/sim/types';
import { placeName } from '../src/ui/places';
import { modeName, setLang, whoName } from '../src/ui/text';
/** What the shop is given (store/): as long and as large as it may be, the same in both languages, and true of the game. */
const read = (f: string): string => readFileSync(`store/${f}`, 'utf8').trim(),
  LANGS = [
    ['no-NO', 'no'],
    ['en-GB', 'en'],
  ] as const,
  TEXTS = { title: 30, short_description: 80, full_description: 4000, 'changelogs/default': 500 };

/** Kind, width, height, and for a PNG its bits and its kind of colour. */
function size(f: string): [string, number, number, number, number, number] {
  const b = readFileSync(`store/${f}`);
  if (b.readUInt32BE(0) === 0x89504e47)
    return ['png', b.readUInt32BE(16), b.readUInt32BE(20), b[24]!, b[25]!, b.length];
  is(b.readUInt16BE(0) === 0xffd8, `${f} is neither PNG nor JPEG`);
  for (let i = 2; i < b.length;) {
    const m = b[i + 1]!;
    if (m >= 0xc0 && m <= 0xc3) return ['jpg', b.readUInt16BE(i + 7), b.readUInt16BE(i + 5), 8, 0, b.length];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`${f} has no size`);
}

it('no text is longer than its field in the shop', () => {
  for (const [dir] of LANGS)
    for (const [f, most] of Object.entries(TEXTS)) {
      const n = [...read(`${dir}/${f}.txt`)].length;
      is(n > 0 && n <= most, `${dir}/${f} is ${n} letters, ${most} is the most`);
    }
});

it('the name and the line below it keep to the rules: no shouting, no prices, no ranks, no small pictures', () => {
  for (const [dir] of LANGS)
    for (const f of ['title', 'short_description']) {
      const s = read(`${dir}/${f}.txt`);
      is(!/\b(gratis|free|best|beste|nr\.? ?1|#1|new|nyhet|sale|download|last ned)\b/i.test(s), `${dir}/${f}: ${s}`);
      is(!/\b[A-ZÆØÅ]{3,}\b/.test(s) && !/!!|\p{Extended_Pictographic}/u.test(s), `${dir}/${f} shouts: ${s}`);
    }
});

it('what is said about the game is so', () => {
  const N = {
    no: { 3: 'tre', 5: 'fem', 7: 'sju', 10: 'ti', 12: 'tolv', 16: 'seksten', 21: 'tjueén' },
    en: { 3: 'three', 5: 'five', 7: 'seven', 10: 'ten', 12: 'twelve', 16: 'sixteen', 21: 'twenty-one' },
  } as Record<string, Record<number, string>>;
  for (const [dir, l] of LANGS) {
    setLang(l);
    const long = read(`${dir}/full_description.txt`),
      all = `${long}\n${read(`${dir}/changelogs/default.txt`)}`.toLowerCase(),
      names = [...TROUPE.map((m) => whoName(m)), ...(['lett', 'vanlig', 'vrien'] as const).map((m) => modeName(m))];
    // Every line with a dot is about one of the cast, or one of the ways to play.
    const dots = long.split('\n').filter((s) => s.startsWith('• '));
    is(dots.length === 10, `${dir}: ${dots.length} lines with a dot`);
    for (const s of dots)
      is(
        names.some((n) => s.startsWith(`• ${n}`)),
        `${dir}: nobody is called that: ${s}`,
      );
    for (const b of BOSSES) is(long.includes(whoName(b)), `${dir}: ${whoName(b)} is not mentioned`);
    for (const p of ['hall', 'ferry', 'mine', 'sweets', 'moon'] as const)
      is(all.includes(placeName(p).replaceAll('\u00ad', '').toLowerCase()), `${dir}: ${placeName(p)} is not mentioned`);
    for (const [n, what] of [
      [BOSSES.length, l === 'no' ? 'sjefer' : 'bosses'],
      [PERK_IDS.length, l === 'no' ? 'oppgraderinger' : 'upgrades'],
      [FEATS.length, l === 'no' ? 'medaljer' : 'medals'],
      [TROUPE.length, l === 'no' ? 'figurer' : 'characters'],
      [RUSE_KINDS.length, l === 'no' ? 'knep' : 'tricks'],
      [PLACES.length, l === 'no' ? 'steder' : 'places'],
      [NIGHTS.length, l === 'no' ? 'kvelder' : 'evenings'],
      [DISH_IDS.length, l === 'no' ? 'retter' : 'dishes'],
    ] as const)
      is(all.includes(`${N[l]![n]} ${what}`), `${dir}: there are ${n} ${what}`);
  }
});

it('the pictures are what the shop wants, and there is one for one in both languages', () => {
  const P = 'images/phoneScreenshots',
    names = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `${i}.jpg`);
  for (const [dir] of LANGS) {
    const [kind, w, h, bits, colour, bytes] = size(`${dir}/images/icon.png`);
    same([kind, w, h, bits, colour], ['png', 512, 512, 8, 6], `${dir}: the icon`);
    is(bytes <= 1024 * 1024, `${dir}: the icon is ${bytes} bytes`);
    same(size(`${dir}/images/featureGraphic.jpg`).slice(0, 3), ['jpg', 1024, 500], `${dir}: the picture above`);
    same(readdirSync(`store/${dir}/${P}`).sort(), names, `${dir}: the pictures`);
    for (const n of names) {
      const s = size(`${dir}/${P}/${n}`);
      same(s.slice(0, 3), ['jpg', 1080, 1920], `${dir}: ${n}`);
      is(s[5] < 8e6, `${dir}: ${n} is ${s[5]} bytes`);
    }
  }
});

it('nobody can be written to by what lies there, but there is a place to ask', () => {
  const all = [
    'README.md',
    'privacy.md',
    ...LANGS.flatMap(([dir]) => Object.keys(TEXTS).map((f) => `${dir}/${f}.txt`)),
  ];
  for (const f of all) is(!/[\w.]+@[\w-]+\.\w/.test(read(f)), `${f} has an address in it`);
  const p = read('privacy.md');
  is(p.split('https://github.com/kkas18/Spenn/issues').length === 3, 'the place to ask is not named in both languages');
  // What the app asks the phone for is what the privacy page says it asks for.
  const uses = [
    ...readFileSync('android/AndroidManifest.xml', 'utf8').matchAll(/uses-permission android:name="([^"]+)"/g),
  ];
  same(
    uses.map((m) => m[1]),
    ['android.permission.VIBRATE', 'android.permission.RECORD_AUDIO'],
    'the app asks for something else',
  );
  for (const w of ['mikrofonen, hvis du sier ja', 'microphone, if you say yes'])
    is(p.replace(/\s+/g, ' ').includes(w), `the privacy page does not say «${w}»`);
  // The recordings stay out of every backup (Voices.java), as it says there.
  is(
    readFileSync('android/src/no/kkas18/spenn/teater/Voices.java', 'utf8').includes('getNoBackupFilesDir()'),
    'the recordings may end up in a backup',
  );
});
done();
