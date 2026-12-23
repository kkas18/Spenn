import { done, is, it, same } from './check';
Object.assign(globalThis, { matchMedia: undefined });
import { fresh, mend } from '../src/store';
import { noPerks, PERK_IDS, PERKS } from '../src/sim/perks';
import { Key, label, num, perkName, perkText, setLang, setName, shout, t } from '../src/ui/text';
import { setOf } from '../src/sim/director';
/** What is written, and what is remembered. */
it('anything odd in what was saved is replaced', () => {
  const d = JSON.stringify(fresh()); for (const x of [null, undefined, 0, 'tull', [], true, { v: 9 }, { set: null }, { set: 'x', best: 3, seen: {}, run: 'nei' }]) same(JSON.parse(JSON.stringify(mend(x))), JSON.parse(d), `from ${JSON.stringify(x)}`);
  const m = mend({ set: { volume: 7, pull: 9, lang: 'sv', big: 'ja', gfx: 'ultra', calm: true, music: false }, mode: 'umulig', best: { vanlig: { score: -5, act: 1e9 }, lett: { score: NaN } }, seen: ['a', 3, null, 'b'], plays: 2.7 });
  same([m.set.volume, m.set.pull, m.set.big, m.set.gfx, m.set.calm, m.set.music], [1, 1, false, 'auto', true, false], 'settings'); same([m.mode, m.best.vanlig, m.best.lett, m.seen, m.plays], ['vanlig', { score: 0, act: 999 }, { score: 0, act: 0 }, ['a', 'b'], 2], 'the rest');
});
it('what is sound is kept, to the letter', () => {
  const s = fresh(); s.set.lang = 'en'; s.set.volume = 0.35; s.mode = 'lett'; s.best.lett = { score: 1234, act: 9 }; s.seen = ['bun']; s.plays = 12; s.run = { v: 1, mode: 'lett', act: 4, score: 800, plate: 3, perks: { ...noPerks(), pie: 2 }, seed: 77, hits: 20, shots: 31, kos: 14, bestStreak: 8, time: 90 };
  same(mend(JSON.parse(JSON.stringify(s))), s, 'there and back');
});
it('a run that cannot be right is dropped, not played', () => {
  const ok = { v: 1, mode: 'vanlig', act: 4, score: 800, plate: 3, perks: noPerks(), seed: 77, hits: 1, shots: 1, kos: 1, bestStreak: 1, time: 1 }; is(mend({ run: ok }).run, 'a good one');
  for (const x of [{ act: 0 }, { act: 2.5 }, { act: 1e6 }, { score: null }, { plate: 0 }, { plate: 99 }, { mode: 'x' }, { v: 2 }, { seed: 'a' }, { perks: null }, { perks: { pie: -1 } }, { perks: { pie: 'mye' } }]) same(mend({ run: { ...ok, ...x } }).run, null, JSON.stringify(x));
});
it('everything is said in both languages', () => {
  const keys: Key[] = ['start', 'startEasy', 'goOn', 'anew', 'normal', 'easy', 'easyWhy', 'normalWhy', 'best', 'act', 'pause', 'resume', 'again', 'menu', 'settings', 'close', 'over', 'overWhy', 'record', 'hits', 'felled', 'streak', 'clear', 'perfect', 'choose', 'chooseEasy', 'show', 'wipe', 'fresh', 'coming', 'hintPull', 'hintTap', 'hintBun', 'language', 'sound', 'music', 'pull', 'short', 'mid', 'long', 'big', 'calm', 'shake', 'gfx', 'auto', 'low', 'high', 'on', 'off', 'how', 'credits', 'how1', 'how2', 'how3', 'how4', 'how5', 'loading', 'failed', 'retry', 'lost'];
  for (const l of ['no', 'en'] as const) { setLang(l); for (const k of keys) { const s = t(k, { n: 7 }); is(s.trim().length > 0 && !/[{}]|undefined/.test(s), `${l} ${k}: «${s}»`); } for (const k of PERK_IDS) { is(perkName(k).length > 2 && perkName(k).length <= 16, `${l} ${k}: «${perkName(k)}»`); for (let i = 1; i <= PERKS[k].max; i++) { const s = perkText(k, i); is(s.length > 5 && s.length <= 54 && !/undefined/.test(s), `${l} ${k} ${i}: «${s}»`); } } for (let n = 1; n <= 20; n++) is(setName(setOf(n)).length > 3, `${l} set ${n}`); is(shout('laugh') && label('chain', 3).includes('3'), 'shouts'); }
  setLang('no'); is(/^12.345$/.test(num(12345)), `12345 is written ${num(12345)}`);
});
done();
