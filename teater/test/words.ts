import { done, is, it, same } from './check';
Object.assign(globalThis, { matchMedia: undefined });
import {
  dish,
  fresh,
  given,
  knows,
  life,
  mend,
  met,
  opened,
  Saved,
  SLINGS,
  slung,
  throws,
  tough,
  turn,
  unlock,
  waits,
} from '../src/store';
import { TROUPE } from '../src/actors/cast';
import { CLOTHS, FEATS, newQuests, QUEST_IDS, QUESTS } from '../src/sim/goals';
import { noPerks, PERK_IDS, PERKS } from '../src/sim/perks';
import { Dice } from '../src/core/math';
import { noTally } from '../src/sim/world';
import { type DishId, MODES, RUSE_KINDS } from '../src/sim/types';
import { gigAt, gigNo, GIGS, NIGHTS, PLACES, wishOf, WON } from '../src/sim/tour';
import { PACK_IDS } from '../src/sim/start';
import { DISH_IDS, RECIPES } from '../src/sim/recipes';
import {
  beaten,
  bossHint,
  busy,
  clothName,
  coming,
  dayName,
  featHow,
  featName,
  KEYS,
  label,
  mixName,
  moreText,
  num,
  perkName,
  perkText,
  questText,
  ruseName,
  ruseTip,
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
import { ANEW, BLESS, Chat, COMING, OCCASIONS, OWN, STOPPED } from '../src/ui/chat';
import { GUESTS } from '../src/view/peek';
import { type Angle, ARCHIVE, BYLINES, type Evening, review, stories, throwFor } from '../src/ui/paper';
import {
  nightName,
  notice,
  packName,
  packWhat,
  paperName,
  placeAbout,
  placeAt,
  placeName,
  showName,
  shout as wish,
  slingName,
  wishText,
  written,
} from '../src/ui/places';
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
  s.runs.vanlig = { ...s.runs.lett, mode: 'vanlig', act: 9, no: 10, from: 6 };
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
  s.tour.vanlig.dice[0] = 4;
  s.tour.vanlig.dice[1] = s.tour.vanlig.dice[2] = 5;
  s.tour.vanlig.top[0] = 5120;
  s.tour.lett.dice[3] = 6;
  s.gig = 3;
  s.sling = 1;
  s.off = { lodden: 120, gele: 3, tower: 1 };
  s.wise = { swoon: 7, card: 1 };
  s.cloth = 1;
  s.news = ['nose', 'c2', 'm:tower', 'r:card', opened(1), given(1)];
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
  same(
    [m.day, m.quests, m.won, m.off, m.wise, m.cloth, m.brief],
    [fresh().day, fresh().quests, {}, {}, {}, 0, 0],
    'what is new',
  );
  same([m.tour, m.gig, m.sling, throws(m)], [fresh().tour, 0, 0, Array(GIGS).fill(0)], 'the tour begins at the hall');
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
  const w = bad({
    wise: { swoon: 3.9, tull: 4, card: -2, truce: 'x' },
    seen: ['r:screen'],
    news: ['r:swoon', 'r:screen', 'r:card', 'r:tull'],
  });
  same([w.wise, w.news], [{ swoon: 3 }, ['r:swoon', 'r:screen']], 'tricks one has not seen');
  same([knows(w, 'swoon'), knows(w, 'screen'), knows(w, 'bluff')], [true, true, false], 'the book of tricks');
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
  // On tour: no more than a six, and no sling that has not been given to one.
  const six = Array(GIGS).fill(6),
    road = bad({ tour: { vanlig: { dice: [7, -1, 2.9, 'x', null, 5], top: [1e12, -4, 'y', 80.6] }, lett: 'nei' } });
  same(road.tour.vanlig.dice.slice(0, 7), [6, 0, 2, 0, 0, 5, 0], 'throws');
  is(road.tour.vanlig.top[0]! >= 1e6 && road.tour.vanlig.top[1] === 0 && road.tour.vanlig.top[3] === 80, 'points');
  same([road.tour.vanlig.dice.length, road.tour.vanlig.top.length], [GIGS, GIGS], 'so many evenings');
  same(road.tour.lett, fresh().tour.lett, 'and no odd ones');
  same([bad({ gig: 99 }).gig, bad({ gig: -2 }).gig, bad({ gig: 'x' }).gig], [GIGS - 1, 0, 0], 'where one was');
  same([bad({ sling: 3 }).sling, bad({ sling: 99 }).sling], [0, 0], 'a sling that is not ours');
  const all = bad({ sling: 7, tour: { lett: { dice: six } } });
  same(
    [all.sling, all.tour.vanlig.dice[0], throws(all), life(all).tour.length],
    [7, 0, six, MODES.length],
    'a sling may be won in any way of playing',
  );
  for (let i = 0; i < SLINGS; i++) {
    const s = fresh(),
      p = PLACES[i - 1];
    same(slung(s, i), i === 0, `sling ${i} to begin with`);
    if (!p) continue;
    for (const night of NIGHTS) s.tour[MODES[night]!].dice[gigNo({ place: p, night })] = WON;
    same(
      Array.from({ length: SLINGS + 1 }, (_, k) => slung(s, k)),
      Array.from({ length: SLINGS + 1 }, (_, k) => k === 0 || k === i),
      `what ${p} gives`,
    );
  }
  same(bad({ news: [opened(1), given(1), opened(99), given(99)] }).news, [], 'news of what is still shut');
  // The cookbook, and what is on the stove in a run that waits.
  const book = bad({
    dishes: { pizza: 3, roll: -1, grill: 'x', tull: 4 },
    news: [dish('pizza'), dish('roll'), 'd:tull'],
  });
  same([book.dishes, book.news, life(book).dishes], [{ pizza: 3 }, ['d:pizza'], 1], 'the cookbook');
  const stove = (x: object) =>
    bad({ runs: { vanlig: { ...run, perks: { ...noPerks(), pie: 1, chili: 2, melon: 1 }, ...x } } }).runs.vanlig!;
  same(
    stove({ dishes: ['tull', 'pizza', 'roll', 'scoops', 7] }).dishes,
    ['pizza'],
    'each food in one dish, and only what there is',
  );
  same(stove({ dishes: ['pizza'], hot: 'pizza' }).hot, 'pizza', 'straight from the stove');
  for (const x of [{ hot: 'pizza' }, { dishes: ['pizza'], hot: 'roll' }, { dishes: 'pizza' }])
    is(!('hot' in stove(x)), JSON.stringify(x));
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
    for (const k of DISH_IDS) {
      is(perkName(k).length > 3 && perkName(k).length <= 18, `${l} ${k}: «${perkName(k)}»`);
      is(perkText(k, 1).length > 20 && perkText(k, 1).length <= 54, `${l} ${k}: «${perkText(k, 1)}»`);
      const both = mixName(k).toLowerCase();
      is(
        RECIPES[k].every((s) => both.includes(perkName(s).toLowerCase())) && both.length <= 28,
        `${l} ${k}: «${mixName(k)}»`,
      );
    }
    for (const k of DISH_IDS)
      for (const s of RECIPES[k])
        for (const n of [2, 3]) {
          const more = moreText(s, n, k);
          is(more.startsWith(`${perkName(k)}: `) && more.length <= 54, `${l} ${k} ${s}: «${more}» (${more.length})`);
        }
    for (const f of [perkName, (k: DishId) => perkText(k, 1), mixName])
      same(new Set(DISH_IDS.map(f)).size, DISH_IDS.length, 'every dish has words of its own');
    for (let n = 1; n <= 20; n++) is(setName(setOf(n)).length > 3, `${l} set ${n}`);
    is(shout('laugh') && label('chain', 3).includes('3'), 'shouts');
    for (const k of BOSSES) {
      is(coming(k).length > 6 && coming(k).length <= 26, `${l} ${k}: «${coming(k)}»`);
      is(beaten(k).length > 6 && beaten(k).length <= 28, `${l} ${k}: «${beaten(k)}»`);
      is(bossHint(k).length > 12 && bossHint(k).length <= 62, `${l} ${k}: «${bossHint(k)}»`);
    }
    for (const f of [coming, beaten, bossHint])
      same(new Set(BOSSES.map(f)).size, BOSSES.length, 'every boss has words of its own');
    for (const k of RUSE_KINDS) {
      is(ruseName(k).length > 5 && ruseName(k).length <= 20, `${l} ${k}: «${ruseName(k)}»`);
      is(ruseTip(k).length > 20 && ruseTip(k).length <= 62 && /[.!]$/.test(ruseTip(k)), `${l} ${k}: «${ruseTip(k)}»`);
    }
    for (const f of [ruseName, ruseTip])
      same(new Set(RUSE_KINDS.map(f)).size, RUSE_KINDS.length, 'every trick has words of its own');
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
const evening = (o: Partial<Evening> & { t?: Partial<Evening['tally']> } = {}): Evening => ({
  ...{ mode: 'vanlig', day: 0, act: 4, score: 1000, before: 0, hits: 20, streak: 5, thief: null, fooled: [] },
  ...o,
  tally: { ...noTally(), aimed: 25, missed: 8, ...o.t },
});
it('the paper has something to say about every evening, in both languages, that fits the clipping', () => {
  for (const { angle, story } of ARCHIVE) {
    const [head, text] = story;
    for (const two of [head, text]) {
      is(two[0].trim() && two[1].trim(), `${angle}: nothing is said`);
      is(two[0] !== two[1], `${angle}: «${two[0]}» is the same in both`);
      for (const s of two)
        is(!(angle === 'cook' ? /\{(?!d\})/ : /\{(?!p\})/).test(s), `${angle}: «${s}» has a gap that nobody fills`);
    }
    for (const s of head) is(s.length <= 32, `${angle}: «${s}» is too long to be shouted (${s.length})`);
    for (const s of text) is(s.length <= 64, `${angle}: «${s}» is too long (${s.length})`);
  }
  const heads = ARCHIVE.map((a) => a.story[0][0]);
  same(new Set(heads).size, heads.length, 'every headline is there once');
  for (const [no, en] of BYLINES) is(no.length <= 20 && en.length <= 20 && no !== en, `${no}, ${en}`);
});
it('the die is one of six, a record is a six and nothing else is, and the little ones are treated kindly', () => {
  for (const mode of ['lett', 'vanlig', 'vrien'] as const)
    for (const before of [0, 10, 1000, 98765])
      for (const k of [0, 0.01, 0.05, 0.1, 0.3, 0.5, 0.8, 1, 1.01, 3])
        for (const act of [1, 2, 3, 7, 30])
          for (const hits of [0, 5]) {
            const e = evening({ mode, before, act, hits, score: Math.floor(before ? before * k : 500 * k) }),
              n = throwFor(e);
            is(Number.isInteger(n) && n >= (mode === 'lett' ? 3 : 1) && n <= 6, `${n} for ${JSON.stringify(e)}`);
            same(n === 6, before > 0 && e.score > before, `a six for ${e.score} after ${before}`);
          }
});
it('every story can be told, nothing is told that is not so, and never the same one twice running', () => {
  const seen = new Set<Angle>(),
    try_ = (o: Parameters<typeof evening>[0], want: Angle, not?: Parameters<typeof evening>[0]): void => {
      is(
        stories(evening(o)).some((s) => s.angle === want),
        `${want} is not told of ${JSON.stringify(o)}`,
      );
      if (not) is(!stories(evening(not)).some((s) => s.angle === want), `${want} is told of ${JSON.stringify(not)}`);
      seen.add(want);
    };
  try_({ before: 500 }, 'record', { before: 1000 });
  try_({ hits: 0 }, 'none', {});
  try_({ act: 2 }, 'short', { act: 3 });
  try_({ act: 12 }, 'long', { act: 11 });
  try_({ t: { kings: 1 } }, 'king', {});
  try_({ t: { aimed: 40, missed: 4 } }, 'sharp', { t: { aimed: 20, missed: 0 } });
  try_({ t: { aimed: 20, missed: 12 } }, 'miss', { t: { aimed: 20, missed: 9 } });
  try_({ streak: 15 }, 'streak', { streak: 14 });
  try_({ t: { mouth: 3 } }, 'mouth', { t: { mouth: 2 } });
  try_({ fooled: ['screen'] }, 'bush', { fooled: ['swoon'] });
  try_({ fooled: ['swoon'] }, 'dead', {});
  try_({ fooled: ['bluff'] }, 'pants', {});
  try_({ fooled: ['card'] }, 'card', {});
  try_({ fooled: ['truce'] }, 'shame', {});
  try_({ t: { wise: 3 } }, 'wise', { t: { wise: 2 } });
  try_({ t: { bag: 2 } }, 'bag', {});
  try_({ t: { knock: 5 } }, 'knock', {});
  try_({ t: { air: 4 } }, 'air', {});
  try_({ t: { saved: 2 } }, 'saved', {});
  try_({ t: { nabbed: 1 } }, 'nabbed', {});
  try_({ feasts: 1 }, 'feast', {});
  try_({ dishes: ['pizza'] }, 'cook', { dishes: [] });
  try_({ voice: true }, 'voice', {});
  try_({ t: { shows: 2 } }, 'noise', {});
  try_({ t: { clean: 4 } }, 'clean', {});
  try_({ day: 20000 }, 'day', {});
  try_({}, 'theft');
  for (const m of [...TROUPE, 'dukke'] as const) try_({ thief: m }, 'thief', {});
  same([...seen].sort(), [...new Set(ARCHIVE.map((a) => a.angle))].sort(), 'all the angles there are');
  const d = new Dice(7);
  for (const lang of ['no', 'en'] as const) {
    setLang(lang);
    let last = '';
    for (let i = 0; i < 400; i++) {
      const r = review(
        evening({
          ...{ hits: i % 9, act: 1 + (i % 14), thief: TROUPE[i % TROUPE.length]!, t: { mouth: i % 5 } },
          dishes: i % 3 ? [DISH_IDS[i % DISH_IDS.length]!] : [],
        }),
        d,
      );
      is(r.head !== last, `«${r.head}» twice running`);
      is(!/[{}]/.test(r.head + r.text), `«${r.head}» «${r.text}»`);
      last = r.head;
    }
  }
  setLang('no');
});
it('on tour: every place has a name, a paper and stories of its own, and all of it fits', () => {
  for (const l of ['no', 'en'] as const) {
    setLang(l);
    const heads: string[] = [],
      texts: string[] = [];
    for (const p of PLACES) {
      const fits = (s: string, a: number, b: number): void =>
        is(s.length >= a && s.length <= b && !/undefined|[{}]/.test(s), `${l} ${p}: «${s}» (${s.length})`);
      fits(placeName(p), 4, 20);
      fits(placeAt(p), 6, 26);
      fits(placeAbout(p), 20, 90);
      fits(paperName(p), 6, 24);
      fits(slingName(p), 6, 22);
      is(/[.!]$/.test(placeAbout(p)), placeAbout(p));
      for (const [h, t] of written(p)) {
        fits(h, 8, 34);
        fits(t, 12, 66);
        is(!/[.]$/.test(h) && /[.!?»"]$/.test(t), `${l} ${p}: «${h}» «${t}»`);
        heads.push(h);
        texts.push(t);
      }
      is(written(p).length >= 8, `${l} ${p}: ${written(p).length} stories`);
    }
    same([new Set(heads).size, new Set(texts).size], [heads.length, texts.length], `${l}: nothing twice`);
    same(nightName(0), l === 'no' ? 'Fredag' : 'Friday', 'the first evening');
    same(new Set(NIGHTS.map((k) => nightName(k))).size, 3, 'three evenings');
    same(nightName(2, true), l === 'no' ? 'søndag' : 'Sunday', 'in a sentence');
    const shows = Array.from({ length: GIGS }, (_, i) => showName(gigAt(i)));
    same(new Set(shows).size, GIGS, 'different shows');
    for (const s of shows) is(s.length >= 5 && s.length <= 34, `${l}: «${s}» (${s.length})`);
    for (const m of MODES)
      for (let i = 0; i < GIGS; i++) {
        const g = gigAt(i),
          s = wishText(g, m),
          { goal } = wishOf(g, m);
        is(s.length >= 10 && s.length <= 46 && !/undefined|NaN|[.!]$/.test(s), `${l}: «${s}» (${s.length})`);
        is(goal === 1 || s.includes(String(goal)), `${l}: «${s}» does not say how many`);
        same(wish(g, m), `${s}!`, 'what they shout');
      }
    same(new Set([null, ...PLACES].map(slingName)).size, SLINGS, 'different slings');
    for (const k of PACK_IDS)
      is(packName(k).length <= 18 && packWhat(k).length <= 40 && packWhat(k).length > 8, `${l} ${k}: «${packWhat(k)}»`);
  }
  setLang('no');
});
it('the paper there says what was so, and is not at a loss for words the next time', () => {
  for (const p of PLACES) {
    const said: Record<string, string[]> = {};
    for (const [won, whole, wish] of [
      [false, false, false],
      [false, false, true],
      [true, false, false],
      [true, true, false],
      [true, false, true],
      [true, true, true],
    ] as const)
      for (let n = 0; n < 4; n++) {
        const dice = won ? WON + Number(whole) + Number(wish) : 2,
          r = notice({ place: p, night: 1 }, { won, whole, wish, dice }, n);
        same(r.dice, dice, p);
        is(r.by.length > 3 && r.by.length <= 24, `«${r.by}»`);
        (said[`${won ? 'won' : 'lost'} ${won && whole} ${won && wish}`] ??= []).push(r.head);
      }
    const l = Object.values(said).map((x) => new Set(x));
    same(l.length, 5, 'five kinds of evening');
    same(
      l.reduce((n, s) => n + s.size, 0),
      new Set(l.flatMap((s) => [...s])).size,
      `${p}: each says its own`,
    );
    is(said['lost false false']![0] !== said['lost false false']![1], `${p}: the same twice running when it was lost`);
    is(said['won true true']![0] !== said['won true true']![1], `${p}: the same twice running after a six`);
    same(
      l.reduce((n, s) => n + s.size, 0),
      written(p).length,
      `${p}: every story is told some time`,
    );
  }
});
it('while the house is got ready there is something to read, in both languages', () => {
  for (const lang of ['no', 'en'] as const) {
    setLang(lang);
    const l = Array.from({ length: 13 }, (_, i) => busy(i));
    same(new Set(l).size, 13, 'nothing twice');
    is(
      l.every((x) => x.length > 8 && x.length <= 34 && x.includes('…')),
      l.join(' '),
    );
    same(busy(13), l[0], 'round and round');
  }
  setLang('no');
});
it('those who wait have something to say, in both languages, and it is true', () => {
  const lines = [...Object.values(OWN), ...OCCASIONS.map((o) => o.say), STOPPED, ANEW, [BLESS], [COMING]].flat();
  is(lines.length > 60, `${lines.length} things to say`);
  for (const [no, en] of lines)
    is(
      no.length >= 4 && en.length >= 4 && no.length <= 38 && en.length <= 38 && !/undefined/.test(no + en),
      `«${no}» «${en}»`,
    );
  for (const k of [0, 1] as const) same(new Set(lines.map((q) => q[k])).size, lines.length, 'nothing twice');
  for (const k of GUESTS) if (k !== 'flaks') is((OWN[k]?.length ?? 0) >= 4, `${k} has something to say`);
  // Each occasion has its time.
  const s = fresh(),
    on = (d: string, q: Saved = s): string =>
      OCCASIONS.filter((o) => o.when(q, new Date(d)) > 0)
        .flatMap((o) => o.say.map((x) => x[1]))
        .join(' ');
  s.plays = 5;
  same(on('2026-09-16T12:00:00'), '', 'an ordinary Wednesday');
  for (const [d, what] of [
    ['2026-12-10T12:00:00', 'Nearly'],
    ['2026-12-24T12:00:00', 'Merry'],
    ['2026-12-25T12:00:00', 'Merry'],
    ['2026-12-31T12:00:00', 'Safety'],
    ['2027-01-01T12:00:00', 'New Year'],
    ['2027-05-17T12:00:00', 'hurrah'],
    ['2027-07-14T12:00:00', 'Too hot'],
    ['2026-10-31T12:00:00', 'Boo'],
    ['2026-09-18T16:00:00', 'Friday'],
    ['2026-09-14T09:00:00', 'Monday'],
    ['2026-09-16T06:00:00', 'pyjamas'],
    ['2026-09-16T23:30:00', 'asleep'],
    ['2026-09-16T02:00:00', 'asleep'],
  ] as const)
    is(on(d).includes(what), `${d}: ${on(d)}`);
  is(
    !on('2026-12-27T12:00:00') && !on('2026-09-18T10:00:00') && !on('2026-09-14T13:00:00'),
    'and that is over soon enough',
  );
  same(on('2026-09-16T12:00:00', { ...fresh(), plays: 0 }).includes('new one'), true, 'the first time');
  // The number is the right one, and nothing is said twice before all of it has been said.
  const c = new Chat(),
    q = { ...s, best: { ...s.best, vanlig: { score: 12450, act: 9 } }, off: { lodden: 90, prikk: 30 } },
    d = new Date('2026-09-16T12:00:00'),
    said: string[] = [];
  for (let i = 0; i < 10; i++) said.push(c.next('lodden', q, d));
  same(new Set(said).size, said.length, said.join(' '));
  is(said.some((x) => x.includes(num(12450))) && said.some((x) => x.includes('120')), said.join(' '));
  for (let i = 0; i < 60; i++) {
    const x = c.next(GUESTS[i % GUESTS.length]!, q, d);
    is(!/[{}]/.test(x) && (x.length > 3 || GUESTS[i % GUESTS.length] === 'flaks'), `«${x}»`);
  }
});
done();
