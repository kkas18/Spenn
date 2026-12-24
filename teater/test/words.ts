import { done, is, it, same } from './check';
Object.assign(globalThis, { matchMedia: undefined });
import { fresh, mend, met, Saved, tough, turn, unlock, waits } from '../src/store';
import { TROUPE } from '../src/actors/cast';
import { CLOTHS, FEATS, newQuests, QUEST_IDS, QUESTS } from '../src/sim/goals';
import { noPerks, PERK_IDS, PERKS } from '../src/sim/perks';
import { noTally } from '../src/sim/world';
import {
  beaten,
  bossHint,
  clothName,
  coming,
  dayName,
  featHow,
  featName,
  KEYS,
  label,
  num,
  perkName,
  perkText,
  questText,
  setLang,
  setName,
  shout,
  t,
  whoMore,
  whoName,
  whoTip,
} from '../src/ui/text';
import { setOf } from '../src/sim/director';
import { BOSSES } from '../src/sim/plot';
/** What is written, and what is remembered. */
it('anything odd in what was saved is replaced', () => {
  const d = JSON.stringify(fresh());
  for (const x of [
    null,
    undefined,
    0,
    'tull',
    [],
    true,
    { v: 9 },
    { set: null },
    { set: 'x', best: 3, seen: {}, run: 'nei', runs: 'tull', day: { on: 20261223, runs: [3] } },
  ])
    same(
      JSON.parse(JSON.stringify({ ...mend(x), day: null })),
      { ...JSON.parse(d), day: null },
      `from ${JSON.stringify(x)}`,
    );
  const m = mend({
    set: { volume: 7, pull: 9, lang: 'sv', big: 'ja', gfx: 'ultra', calm: true, music: false },
    mode: 'umulig',
    best: { vanlig: { score: -5, act: 1e9 }, lett: { score: NaN } },
    seen: ['a', 3, null, 'b'],
    plays: 2.7,
  });
  same(
    [m.set.volume, m.set.pull, m.set.big, m.set.gfx, m.set.calm, m.set.music],
    [1, 1, false, 'auto', true, false],
    'settings',
  );
  same(
    [m.mode, m.best.vanlig, m.best.lett, m.seen, m.plays],
    ['vanlig', { score: 0, act: 999 }, { score: 0, act: 0 }, ['a', 'b', 'vrien'], 2],
    'the rest',
  );
});
it('what is sound is kept, to the letter', () => {
  const s = fresh();
  s.set.lang = 'en';
  s.set.volume = 0.35;
  s.mode = 'lett';
  s.best.lett = { score: 1234, act: 9 };
  s.seen = ['bun'];
  s.plays = 12;
  s.runs.lett = {
    v: 1,
    mode: 'lett',
    act: 4,
    score: 800,
    plate: 3,
    perks: { ...noPerks(), pie: 2 },
    seed: 77,
    hits: 20,
    shots: 31,
    kos: 14,
    bestStreak: 8,
    time: 90,
    no: 11,
    day: 0,
    tally: { ...noTally(), far: 3, most: 4 },
  };
  s.runs.vanlig = { ...s.runs.lett, mode: 'vanlig', act: 9, no: 10 };
  s.day = {
    on: 20261223,
    best: { vanlig: { score: 900, act: 5 }, lett: { score: 0, act: 0 }, vrien: { score: 70, act: 2 } },
    runs: { vanlig: { ...s.runs.vanlig, no: 12, day: 20261223, seed: 20261223 }, lett: null, vrien: null },
    days: 4,
    last: 20261223,
  };
  s.quests.lett = {
    slots: [
      { id: 'far', goal: 14, top: 13, runs: 5, from: 13 },
      { id: 'king', goal: 1, top: 0, runs: 0, from: 12 },
      { id: 'score', goal: 2500, top: 2499, runs: 1, from: 0 },
    ],
    done: { kos: 3, score: 1, far: 2 },
    far: 9,
    most: { king: 0, streak: 8 },
  };
  s.won = { first: 20261220, nose: 20261223 };
  s.off = { lodden: 120, gele: 3, tower: 1 };
  s.cloth = 1;
  s.news = ['nose', 'c2', 'm:tower'];
  const back = mend(JSON.parse(JSON.stringify(s)));
  for (const k of Object.keys(s) as (keyof Saved)[]) same(back[k], s[k], k);
  same(back, s, 'there and back');
  same(mend(JSON.parse(JSON.stringify(fresh()))), fresh(), 'untouched');
});
it('what was saved by an earlier version is taken along, and the new things start from nothing', () => {
  const old = {
      v: 1,
      set: fresh().set,
      mode: 'vanlig',
      best: { vanlig: { score: 5000, act: 8 }, lett: { score: 0, act: 0 } },
      run: {
        v: 1,
        mode: 'vanlig',
        act: 6,
        score: 3000,
        plate: 3,
        perks: noPerks(),
        seed: 5,
        hits: 9,
        shots: 20,
        kos: 40,
        bestStreak: 6,
        time: 200,
        applause: 0.4,
      },
      seen: ['m:gele'],
      plays: 9,
    },
    m = mend(JSON.parse(JSON.stringify(old)));
  const none = { score: 0, act: 0 };
  same([m.best, m.plays], [{ ...old.best, vrien: none }, 9], 'what there was');
  // Whoever has been past the King finds the hard way open, and is told so.
  same([m.seen, m.news, tough(m)], [['m:gele', 'vrien'], ['vrien'], true], 'the hard way');
  const early = mend(JSON.parse(JSON.stringify({ ...old, best: { vanlig: { score: 5000, act: 5 } }, mode: 'vrien' })));
  same([early.seen, early.news, early.mode, tough(early)], [['m:gele'], [], 'vanlig', false], 'not open yet');
  is(unlock(early) && !unlock(early) && tough(early), 'opened once');
  same(mend(JSON.parse(JSON.stringify({ ...early, mode: 'vrien' }))), { ...early, mode: 'vrien' }, 'and it stays open');
  same(
    m.runs,
    { vanlig: { ...old.run, no: 0, day: 0, tally: noTally() }, lett: null, vrien: null },
    'the unfinished run, in its own place',
  );
  is(!('run' in m), 'and nowhere else');
  const today = { ...old.run, mode: 'lett', day: 20261223 };
  same(
    mend(JSON.parse(JSON.stringify({ ...old, day: { on: 20261223, run: today } }))).day.runs.lett?.act,
    6,
    'that of the day too',
  );
  same([m.day, m.quests, m.won, m.off, m.cloth, m.brief], [fresh().day, fresh().quests, {}, {}, 0, 0], 'what is new');
  // It was known who had been sent off, but not how many.
  const was = mend(JSON.parse(JSON.stringify({ ...old, cast: ['gele', 'gele', 'drage', 3] })));
  same([was.off, met(was, 'gele'), met(was, 'aria')], [{ gele: 1 }, true, false], 'one of each is what is certain');
  same(
    mend(JSON.parse(JSON.stringify({ ...was, cast: ['gele'], off: { gele: 40 } }))).off,
    { gele: 40 },
    'and then the count',
  );
});
it('nothing in the new parts can be made up or broken', () => {
  const bad = (x: object): Saved => mend(JSON.parse(JSON.stringify({ ...fresh(), plays: 5, ...x })));
  same(bad({ cloth: 7 }).cloth, 0, 'a curtain that has not been won');
  same(bad({ cloth: 1, quests: { vanlig: { ...newQuests(), done: { kos: 2 } } } }).cloth, 1, 'one that has');
  same(
    bad({ won: { first: 5, tull: 20261223, king: 20261223 }, news: ['king', 'first', 'c3', 'tull', 4] }).won,
    { king: 20261223 },
    'medals',
  );
  same(bad({ won: { king: 20261223 }, news: ['king', 'first', 'c3', 'tull', 4] }).news, ['king'], 'news');
  same(
    bad({ off: { gele: 12.7, drage: 3, klump: -1, prikk: 'x', dukke: 5, tower: 2 } }).off,
    { gele: 12, tower: 2 },
    'how many of each',
  );
  same(bad({ seen: ['m:gele'], news: ['m:gele', 'm:aria', 'm:drage'] }).news, ['m:gele'], 'faces one has not seen');
  for (const x of [
    { slots: [] },
    { slots: [{ id: 'kos', goal: 0 }, { id: 'tull', goal: 4 }, null, 3] },
    {
      slots: [
        { id: 'kos', goal: 5 },
        { id: 'kos', goal: 9 },
      ],
    },
    { slots: Array(9).fill({ id: 'bag', goal: 1 }) },
  ]) {
    const q = bad({ quests: { vanlig: x } }).quests.vanlig.slots;
    is(
      q.length === 3 && new Set(q.map((s) => s.id)).size === 3 && q.every((s) => s.goal > 0 && s.top < s.goal),
      JSON.stringify(q),
    );
  }
  const run = {
    v: 1,
    mode: 'vanlig',
    act: 4,
    score: 800,
    plate: 3,
    perks: noPerks(),
    seed: 77,
    hits: 1,
    shots: 1,
    kos: 1,
    bestStreak: 1,
    time: 1,
  };
  const nobody = { vanlig: null, lett: null, vrien: null },
    day = (d: number) => ({ day: { on: 20261223, runs: { vanlig: { ...run, day: d } } } });
  same(bad({ runs: { vanlig: { ...run, day: 20261223 } } }).runs, nobody, 'a run of the day is no ordinary run');
  same(bad(day(0)).day.runs, nobody, 'nor the other way round');
  same(bad(day(20261222)).day.runs, nobody, 'yesterday is over');
  is(bad(day(20261223)).day.runs.vanlig, 'today is not');
  const mixed = bad({ runs: { vanlig: { ...run, mode: 'lett' }, lett: { ...run, mode: 'lett', act: 7 } } }).runs;
  same([mixed.vanlig, mixed.lett?.act], [null, 4], 'a run waits where it belongs');
  same(
    bad({ runs: { vanlig: { ...run, tally: { far: -4, mouth: 'x', most: 2.9, tull: 3 } } } }).runs.vanlig!.tally,
    { ...noTally(), most: 2 },
    'counts',
  );
});
it('a new day puts away the records and the unfinished run of the one before, and nothing else', () => {
  const s = fresh();
  s.day = {
    on: 20261222,
    best: { vanlig: { score: 900, act: 5 }, lett: { score: 3, act: 1 }, vrien: { score: 0, act: 0 } },
    runs: { vanlig: {} as never, lett: {} as never, vrien: null },
    days: 4,
    last: 20261222,
  };
  const keep = JSON.stringify([s.best, s.quests, s.plays]);
  turn(s, 20261222);
  is(s.day.runs.vanlig && s.day.best.vanlig.act === 5, 'the same day');
  turn(s, 20261223);
  same(
    [s.day.on, s.day.best, s.day.runs, s.day.days, s.day.last],
    [20261223, fresh().day.best, { vanlig: null, lett: null, vrien: null }, 4, 20261222],
    'the day after',
  );
  same(JSON.stringify([s.best, s.quests, s.plays]), keep, 'the rest');
});
it('a run that cannot be right is dropped, not played', () => {
  const ok = {
    v: 1,
    mode: 'vanlig',
    act: 4,
    score: 800,
    plate: 3,
    perks: noPerks(),
    seed: 77,
    hits: 1,
    shots: 1,
    kos: 1,
    bestStreak: 1,
    time: 1,
  };
  is(mend({ runs: { vanlig: ok } }).runs.vanlig, 'a good one');
  same([waits(null), waits({ ...ok, act: 1 } as never)], [null, null], 'nothing to go on with in the first act');
  is(waits(ok as never), 'later there is');
  for (const x of [
    { act: 0 },
    { act: 2.5 },
    { act: 1e6 },
    { score: null },
    { plate: 0 },
    { plate: 99 },
    { mode: 'x' },
    { v: 2 },
    { seed: 'a' },
    { perks: null },
    { perks: { pie: -1 } },
    { perks: { pie: 'mye' } },
  ])
    same(mend({ runs: { vanlig: { ...ok, ...x } } }).runs.vanlig, null, JSON.stringify(x));
});
it('everything is said in both languages', () => {
  for (const l of ['no', 'en'] as const) {
    setLang(l);
    for (const k of KEYS) {
      const s = t(k, { n: 7, m: 9, d: 'x', w: 'y' });
      is(s.trim().length > 0 && !/[{}]|undefined/.test(s), `${l} ${k}: «${s}»`);
    }
    for (const k of PERK_IDS) {
      is(perkName(k).length > 2 && perkName(k).length <= 16, `${l} ${k}: «${perkName(k)}»`);
      for (let i = 1; i <= PERKS[k].max; i++) {
        const s = perkText(k, i);
        is(s.length > 5 && s.length <= 54 && !/undefined/.test(s), `${l} ${k} ${i}: «${s}»`);
      }
    }
    for (let n = 1; n <= 20; n++) is(setName(setOf(n)).length > 3, `${l} set ${n}`);
    is(shout('laugh') && label('chain', 3).includes('3'), 'shouts');
    for (const k of BOSSES) {
      is(coming(k).length > 6 && coming(k).length <= 26, `${l} ${k}: «${coming(k)}»`);
      is(beaten(k).length > 6 && beaten(k).length <= 28, `${l} ${k}: «${beaten(k)}»`);
      is(bossHint(k).length > 12 && bossHint(k).length <= 62, `${l} ${k}: «${bossHint(k)}»`);
    }
    for (const f of [coming, beaten, bossHint])
      same(new Set(BOSSES.map(f)).size, BOSSES.length, 'every boss has words of its own');
    for (const k of QUEST_IDS)
      for (const g of QUESTS[k].goals) {
        const s = questText(k, g);
        is(
          s.length >= 8 &&
            s.length <= 44 &&
            !/undefined|NaN/.test(s) &&
            (g === 1 || s.replace(/\D/g, '').includes(String(g))),
          `${l} ${k} ${g}: «${s}»`,
        );
      }
    for (const f of FEATS) {
      is(featName(f).length >= 4 && featName(f).length <= 18, `${l} ${f}: «${featName(f)}»`);
      is(
        featHow(f).length > 8 && featHow(f).length <= 66 && !/undefined/.test(featHow(f)),
        `${l} ${f}: «${featHow(f)}»`,
      );
    }
    same(new Set(FEATS.map(featName)).size, FEATS.length, 'different names');
    for (const m of TROUPE) {
      is(whoName(m).length >= 3 && whoName(m).length <= 18, `${l} ${m}: «${whoName(m)}»`);
      is(whoTip(m).length > 15 && whoTip(m).length <= 72, `${l} ${m}: «${whoTip(m)}»`);
      is(whoMore(m).length > 25 && whoMore(m).length <= 110, `${l} ${m}: «${whoMore(m)}»`);
    }
    for (const f of [whoName, whoTip, whoMore])
      same(new Set(TROUPE.map(f)).size, TROUPE.length, 'everybody has words of its own');
    const c = CLOTHS.map((_, i) => clothName(i));
    is(new Set(c).size === c.length && c.every((s) => s.length <= 15), `${l}: ${c.join(', ')}`);
  }
  setLang('no');
  same(
    [dayName(20261223), dayName(20261223, true), dayName(20270101, true)],
    ['Onsdag 23. desember', '23. des.', '1. jan.'],
    'days',
  );
  setLang('en');
  same([dayName(20261223), dayName(20261223, true)], ['Wednesday 23 December', '23 Dec'], 'days');
  setLang('no');
  is(/^12.345$/.test(num(12345)), `12345 is written ${num(12345)}`);
});
done();
