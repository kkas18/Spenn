import { brief, Faults, phoneOf, version } from '../src/faults';
import { done, is, it, same } from './check';

/** What is written down when something goes wrong: test/faults.ts */
class Box {
  got: string | null = null;
  writes = 0;
  full = false;
  getItem(): string | null {
    return this.got;
  }
  setItem(_: string, v: string): void {
    if (this.full) throw new Error('no room');
    this.writes++;
    this.got = v;
  }
}
const at = (): Date => new Date(2026, 11, 24, 9, 5);

it('what went wrong is kept: when, in which version, during what; and the last ones only', () => {
  const b = new Box(),
    f = new Faults(b, at);
  f.on = () => 'vanlig 7 act';
  f.note(new TypeError('x is not a function'));
  same(
    [f.list[0]!.at, f.list[0]!.v, f.list[0]!.on, f.list[0]!.n],
    ['2026-12-24 09:05', version, 'vanlig 7 act', 1],
    'one',
  );
  is(f.list[0]!.what.startsWith('TypeError: x is not a function'), f.list[0]!.what);
  same(new Faults(b, at).list, f.list, 'and is there the next time');
  for (let i = 0; i < 30; i++) f.note(`no ${i}`);
  same([f.list.length, f.list[0]!.what, f.list[11]!.what], [12, 'no 18', 'no 29'], 'the last twelve');
});
it('the same thing sixty times a second is one line, and is not written sixty times a second', () => {
  const b = new Box(),
    f = new Faults(b, at);
  const e = new Error('again');
  for (let i = 0; i < 3600; i++) f.note(e);
  same([f.list.length, f.list[0]!.n], [1, 3600], 'a minute of it');
  is(b.writes < 14, `written ${b.writes} times`);
  f.note('else');
  f.note(e);
  same(
    f.list.map((q) => q.n),
    [3600, 1, 1],
    'in between something else',
  );
});
it('neither where the page lies nor a book of it is told, and nothing odd breaks it', () => {
  const e = new Error('far');
  e.stack = `Error: far\n    at Game.step (https://appassets.androidplatform.net/main.js:1:234)\n    at https://x.example/a/b/main.js:9:9\n${'    at more (main.js:1:1)\n'.repeat(90)}`;
  const s = brief(e);
  is(s.startsWith('Error: far\n  Game.step (main.js:1:234)\n  main.js:9:9\n'), s);
  is(s.length <= 420 && !/https?:/.test(s), `${s.length} letters`);
  for (const x of [undefined, null, 5, {}, [], 'text', Symbol('s'), new Error()])
    is(typeof brief(x) === 'string', String(x));
  for (const x of ['', '{', '[]', '7', '{"list":5,"flow":5}', '{"list":[null,3,{"what":5},{"what":"ok","n":"x"}]}']) {
    const b = new Box();
    b.got = x;
    const f = new Faults(b, at);
    is(f.list.every((q) => q.what && q.n >= 1) && f.flow.n === 0, x);
    f.note('goes on');
    is(f.report([]).includes('goes on'), x);
  }
  const b = new Box();
  b.full = true;
  const f = new Faults(b, at);
  f.note('no room');
  same(f.list.length, 1, 'a full phone');
  const g = new Faults(null, at);
  g.note('nowhere');
  same(g.list.length, 1, 'nowhere to keep it');
});
it('how evenly it runs: in acts, without the times the app was away, and with this version', () => {
  const b = new Box(),
    f = new Faults(b, at);
  is(f.report([]).includes('– fps'), 'nothing yet');
  for (let i = 0; i < 97; i++) f.picture(1000 / 60);
  for (const ms of [33.4, 50, 120]) f.picture(ms);
  for (const ms of [0, -4, NaN, 5000]) f.picture(ms);
  same([f.flow.n, f.flow.slow, f.flow.worst], [100, 3, 120], 'a hundred pictures');
  is(/^54\.\d fps · 3\.0 % > 25 ms · max 120 ms · 2 s$/m.test(f.report([])), f.report([]));
  f.save();
  same(new Faults(b, at).flow, f.flow, 'kept');
  b.got = b.got!.replace(`"v":"${version}","n":100`, '"v":"0.0.1","n":100');
  same(new Faults(b, at).flow.n, 0, 'another version is another thing');
  for (let i = 0; i < 90000; i++) f.picture(16);
  is(f.flow.n <= 36001 && f.flow.n > 17000 && Math.abs(f.flow.ms / f.flow.n - 16) < 0.1, 'the last ten minutes or so');
});
it('the report says which phone it is, and the newest first', () => {
  const f = new Faults(null, at);
  f.note('first');
  f.note('second');
  f.note('second');
  const r = f.report(['Android 14; Pixel 7', '']).split('\n');
  same(r.slice(0, 2), [`Spenn Teater ${version} · 2026-12-24 09:05`, 'Android 14; Pixel 7'], 'the head');
  same(
    r.slice(3),
    ['— 2', `2026-12-24 09:05 · ${version} ·  · ×2`, '  second', `2026-12-24 09:05 · ${version} · `, '  first'],
    'the rest',
  );
  same(
    [
      'Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240105.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.39 Mobile Safari/537.36',
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      'odd',
    ].map(phoneOf),
    [
      'Android 14; Pixel 7; wv · Chrome/131.0.6778.39',
      'Android 10; K · Chrome/131.0.0.0',
      'iPhone; CPU iPhone OS 18_1 like Mac OS X · Version/18.1',
      'odd',
    ],
    'the phone',
  );
});
done();
