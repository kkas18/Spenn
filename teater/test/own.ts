import { readFileSync } from 'node:fs';
import { done, is, it, same } from './check';
import { CAST } from '../src/actors/cast';
import { type Creature, CREATURES } from '../src/actors/models';
import { INSTEAD, LONGEST, ownKey, type OwnKey, shape, SLOTS, tidy, tone, Voices, type Whose } from '../src/audio/own';
import { inPhone, type PhoneShelf } from '../src/audio/shelf';
import { SILLY } from '../src/audio/made';
import { burp, loud, loudness, RATE, reseed, rnd, say } from '../src/audio/synth';

/** The sounds somebody makes with a mouth of their own (audio/own.ts, audio/shelf.ts). */
reseed(5);
const secs = (a: ArrayLike<number>): number => a.length / RATE;
/** What a microphone hears in a room: hiss, a deep hum, wind that comes and goes, and a finger on the glass to begin with.
 *  And somebody who says something, from `at` and so loud. */
function room(
  who: Float32Array | null,
  o: {
    at?: number;
    dur?: number;
    level?: number;
    hiss?: number;
    hum?: number;
    wind?: number;
    tap?: boolean;
  } = {},
): Float32Array {
  const { at = 0.6, dur = 2.6, level = 0.5, hiss = 0.003, hum = 0.004, wind = 0, tap = true } = o,
    a = new Float32Array(Math.round(dur * RATE));
  let soft = 0,
    deep = 0;
  for (let i = 0; i < a.length; i++) {
    const x = rnd() * 2 - 1,
      t = i / RATE;
    soft += (x - soft) * 0.5;
    deep += (x - deep) * 0.004;
    a[i] = soft * hiss + hum * Math.sin(2 * Math.PI * 50 * t) + deep * wind * 12 * (1 + Math.sin(t * 3.1));
  }
  if (tap) for (let i = 0; i < 200; i++) a[400 + i]! += 0.3 * Math.exp(-i / 30) * Math.sin(i * 0.9);
  who?.forEach((x, i) => {
    const j = Math.round(at * RATE) + i;
    if (j < a.length) a[j]! += x * level;
  });
  return a;
}
const VOICES = {
  laugh: say('laugh', 1, 0.3),
  mouse: say('laugh', 1.9, 0.1),
  giant: say('laugh', 0.45, 0.6),
  ouch: say('ouch', 1, 0.3),
  burp: burp(),
};

it('a voice is found in a room, wherever it begins, however loud it is, and whatever else there is to hear', () => {
  for (const [name, v] of Object.entries(VOICES))
    for (const [how, o] of Object.entries({
      'a quiet room': { level: 0.8, hiss: 0.001, hum: 0.002 },
      'a kitchen': { level: 0.3, hiss: 0.006, hum: 0.02 },
      'far away': { level: 0.06, hiss: 0.0015, hum: 0.004 },
      'out in the wind': { level: 0.4, hiss: 0.004, wind: 0.05 },
      late: { at: 1.4, dur: 3.6, level: 0.4 },
      'at once': { at: 0.16, level: 0.5 },
    })) {
      const a = tidy(room(v, o));
      if (!a) {
        is(false, `${name}, ${how}: nobody was heard`);
        continue;
      }
      // Nothing of it is cut off, and there is little before it and after it. (What ends in next to nothing may lose that.)
      const long = Math.min(LONGEST, secs(v));
      is(
        secs(a) > long * 0.62 && secs(a) < long + 0.3,
        `${name}, ${how}: ${secs(a).toFixed(2)} s of ${long.toFixed(2)}`,
      );
      const L = loudness(a);
      is(L > 0.17 && L < 0.31, `${name}, ${how}: loudness ${L.toFixed(3)}`);
      is(
        a.every((x) => Number.isFinite(x) && Math.abs(x) <= 1),
        `${name}, ${how}: too loud, or not a number`,
      );
      is(Math.abs(a[0]!) < 0.02 && Math.abs(a.at(-1)!) < 0.02, `${name}, ${how}: it clicks`);
    }
});

it('nobody is nobody: not a room, a fan, a fridge, the wind, or a knock', () => {
  const knock = new Float32Array(500).map((_, i) => 0.5 * Math.exp(-i / 60) * Math.sin(i * 0.2));
  for (const [what, a] of Object.entries({
    'nothing at all': new Float32Array(RATE * 2),
    'hardly begun': new Float32Array(10),
    'a quiet room': room(null, { hiss: 0.001, hum: 0.002 }),
    'a room': room(null, { hiss: 0.004, hum: 0.02 }),
    'a fan': room(null, { hiss: 0.03, hum: 0.05 }),
    'a fridge': room(null, { hiss: 0.001, hum: 0.2 }),
    'the wind': room(null, { hiss: 0.001, wind: 0.02 }),
    'one knock': room(knock, { level: 1, hiss: 0.001, hum: 0.001 }),
  })) {
    const o = tidy(a);
    is(!o, `${what}: ${o && secs(o).toFixed(2)} s of it was taken for a voice`);
  }
});

it('what is deeper than a voice is taken away, and the voice is left as it was', () => {
  const v = VOICES.laugh,
    alone = tidy(room(v, { hiss: 0, hum: 0, tap: false }))!,
    hum = tidy(room(v, { hiss: 0, hum: 0.12, tap: false }))!,
    /** How much of this tone there is. */
    has = (a: Float32Array, hz: number): number => {
      let c = 0,
        s = 0;
      a.forEach((x, i) => {
        c += x * Math.cos((2 * Math.PI * hz * i) / RATE);
        s += x * Math.sin((2 * Math.PI * hz * i) / RATE);
      });
      return (2 * Math.hypot(c, s)) / a.length;
    };
  const raw = room(v, { hiss: 0, hum: 0.12, tap: false, at: 0, dur: secs(v) }),
    left = has(hum, 50) / loudness(hum) / (has(raw, 50) / loudness(raw));
  is(left < 0.4, `so much of the hum is still there: ${left.toFixed(2)}`);
  is(Math.abs(secs(alone) - secs(hum)) < 0.12, `the hum changes how long it is: ${secs(alone)} and ${secs(hum)}`);
});

it('it is never longer than it may be, and the finger that stops it is not a part of it', () => {
  const v = VOICES.laugh,
    on = new Float32Array(Math.round(RATE * 5));
  for (let i = 0; i < on.length; i++) on[i] = v[i % v.length]!;
  const a = tidy(room(on, { at: 0.1, dur: 5 }));
  is(!!a && secs(a) <= LONGEST + 1e-3 && secs(a) > LONGEST * 0.9, `somebody who never stops: ${a && secs(a)} s`);
  // A knock at the very end, of the finger that says "that was it".
  const r = room(VOICES.ouch, { at: 0.4, dur: 0.4 + secs(VOICES.ouch) + 0.4 });
  for (let i = 0; i < 500; i++) r[r.length - 700 + i]! += 0.6 * Math.exp(-i / 200) * Math.sin(i * 0.35);
  const yes = tidy(r, true)!,
    no = tidy(r)!;
  is(secs(yes) < secs(VOICES.ouch) + 0.25, `it is a part of it: ${secs(yes).toFixed(2)} s`);
  is(secs(no) >= secs(yes), 'and the finger was not even there');
});

it('all that is recorded is as loud as what they say by themselves', () => {
  const near = tidy(room(VOICES.ouch, { level: 0.9 }))!,
    far = tidy(room(VOICES.ouch, { level: 0.09, hiss: 0.0005, hum: 0.0005 }))!,
    say = loudness(loud(VOICES.ouch.slice()));
  for (const [n, a] of Object.entries({ near, far }))
    is(Math.abs(loudness(a) / say - 1) < 0.3, `${n}: ${loudness(a).toFixed(3)}, theirs ${say.toFixed(3)}`);
});

it('everybody plays it in a voice of their own, and one always knows oneself', () => {
  const by = [...CREATURES].sort((a, b) => CAST[a].pitch - CAST[b].pitch).map((c) => tone(CAST[c].pitch));
  same(
    by,
    [...by].sort((a, b) => a - b),
    'the deeper one has the higher voice',
  );
  is(by[0]! >= 0.7 && by.at(-1)! <= 1.5, `from ${by[0]} to ${by.at(-1)}`);
  is(Math.abs(tone(1) - 1) < 1e-9, 'somebody with an ordinary voice changes it');
  is(tone(CAST.kong.pitch) < 0.8 && tone(CAST.prikk.pitch) > 1.25, 'the king and the mouse are too much alike');
});

it("one's own goes before everybody's, and what is deleted is gone", () => {
  const v = new Voices(),
    a = new Float32Array(9),
    b = new Float32Array(9),
    told: [OwnKey, boolean][] = [];
  v.changed = (k, x) => void told.push([k, !!x]);
  same(v.of('klump', 'laugh'), null, 'there is something from the beginning');
  v.set('*:laugh', a);
  same([v.of('klump', 'laugh'), v.of('kong', 'laugh'), v.of('klump', 'ouch')], ['*:laugh', '*:laugh', null], 'for all');
  v.set('klump:laugh', b);
  same([v.of('klump', 'laugh'), v.of('kong', 'laugh')], ['klump:laugh', '*:laugh'], 'for one');
  is(v.get('klump:laugh') === b, 'it is another one');
  v.set('klump:laugh', null);
  same([v.of('klump', 'laugh'), v.keys], ['*:laugh', ['*:laugh']], 'and gone again');
  same(
    told,
    [
      ['*:laugh', true],
      ['klump:laugh', true],
      ['klump:laugh', false],
    ],
    'who plays them is told',
  );
});

it('every word that is heard in another voice is a word they have', () => {
  const said = new Set([...SILLY].map(([n]) => n.split('_')[0]!.split(':')[1]));
  for (const [w, [slot, often]] of Object.entries(INSTEAD)) {
    is((SLOTS as readonly string[]).includes(slot), `${w}: ${slot}`);
    is(often > 0 && often <= 1, `${w}: ${often}`);
    if (!['laugh', 'tease', 'ouch', 'fall'].includes(w)) is(said.has(w), `nobody says ${w}`);
  }
});

it('how it looks: so many bars, the highest of them all the way up', () => {
  const l = shape(VOICES.laugh, 20);
  same(l.length, 20, 'bars');
  same(Math.max(...l), 1, 'the highest');
  is(
    l.every((x) => x >= 0 && x <= 1),
    'one of them is not between',
  );
  same(shape(new Float32Array(100), 4), [0, 0, 0, 0], 'nothing');
});

/** A phone with a folder in it, as strict as the app itself: the name, and how large it can be, are read from there. */
const java = readFileSync('android/src/no/kkas18/spenn/teater/Voices.java', 'utf8'),
  MOST = Number(java.match(/MOST = ([\d_]+);/)![1]!.replaceAll('_', '')),
  NAME = new RegExp(`^(?:${JSON.parse(`"${java.match(/Pattern\.compile\("([^"]+)"\)/)![1]!}"`)})$`);
class Folder implements PhoneShelf {
  files = new Map<string, Buffer>();
  voices(): string {
    return [...this.files.keys()].join('\n');
  }
  voice(name: string): string {
    return this.files.get(name)?.toString('base64') ?? '';
  }
  keep(name: string, sound: string): boolean {
    const b = Buffer.from(sound, 'base64');
    if (!NAME.test(name) || b.length > MOST) return false;
    this.files.set(name, b);
    return true;
  }
  forget(name: string): void {
    this.files.delete(name);
  }
}
const each = async (p: Folder): Promise<[OwnKey, Float32Array][]> => {
  const l: [OwnKey, Float32Array][] = [];
  await inPhone(p).each((k, a) => void l.push([k, a]));
  return l;
};
const p = new Folder(),
  whose: Whose[] = [...CREATURES, '*'],
  keys = whose.flatMap((c) => SLOTS.map((s) => ownKey(c as Creature, s)));
for (const k of keys.slice(0, 8)) await inPhone(p).put(k, VOICES.ouch);
await inPhone(p).put('*:burp', VOICES.burp);
const back = await each(p),
  names = [...p.files.keys()];
await inPhone(p).drop('*:burp');
const less = [...p.files.keys()];
/** What somebody else has put there. */
const bad = new Folder(),
  bytes = (s: number): Buffer => Buffer.alloc(Math.round(s * RATE) * 2, 1);
for (const [n, b] of [
  ['klump.laugh', bytes(0.3)],
  ['klump.sing', bytes(0.3)],
  ['nobody.laugh', bytes(0.3)],
  ['kong.laugh', bytes(0)],
  ['kong.ouch', bytes(0.01)],
  ['kong.burp', bytes(9)],
  ['prikk.laugh', Buffer.concat([bytes(0.3), Buffer.alloc(1)])],
] as const)
  bad.files.set(n, b);
const kept = await each(bad);

it('in the app: every one of them has a name the app will have, and comes back as it was', () => {
  const all = new Folder();
  for (const k of keys) void inPhone(all).put(k, new Float32Array(Math.round(LONGEST * RATE)));
  same(all.files.size, keys.length, `two have the same name, or the app will not have it: ${all.voices()}`);
  is(names.includes('all.burp') && names.includes('lodden.laugh'), names.join());
  same(
    back.map(([k]) => k),
    [...keys.slice(0, 8), '*:burp'],
    'not the same ones',
  );
  const [, a] = back[0]!;
  is(
    a.length === VOICES.ouch.length && a.every((x, i) => Math.abs(x - VOICES.ouch[i]!) < 1e-4),
    'it is not the same sound',
  );
  is(!less.includes('all.burp') && less.length === 8, `it is not gone: ${less.join()}`);
});
it('and nothing that somebody else has put there, or that is only half there, gets on the stage', () => {
  same(
    kept.map(([k]) => k),
    ['klump:laugh', 'prikk:laugh'],
    'what is played',
  );
});
done();
