/** How much a phone is asked to draw (src/gfx/quality.ts), tried on make-believe phones. */
import assert from 'node:assert/strict';
import { Beat, dots, Governor, guess, Look, Quality, STEPS, TIERS } from '../src/gfx/quality';
import { fresh, mend } from '../src/store';

// (No browser here.)
Object.assign(globalThis, { matchMedia: undefined });
type Tier = Quality['name'];
let n = 0;
const test = (name: string, f: () => void): void => {
  f();
  n++;
  console.log(`ok    ${name}`);
};
/** A phone that needs `cost` ms for a picture, on a screen that asks every `tick` ms. It plays acts of 40 s, with 5 s
 *  between them. Returns every change, and how the last minute went. */
function phone(cost: (t: Tier, scale: number, s: number) => number, g: Governor, mins = 20, tick = 1000 / 60) {
  const changes: { s: number; tier: Tier; scale: number }[] = [];
  let s = 0,
    late = 0,
    of = 0;
  while (s < mins * 60) {
    const c = cost(g.tier, g.scale, s),
      ms = Math.max(1, Math.ceil(c / tick - 1e-6)) * tick,
      act = s % 45 < 40;
    if (g.frame(ms, 5, act, !act)) changes.push({ s: Math.round(s), tier: g.tier, scale: +g.scale.toFixed(2) });
    if (s > (mins - 1) * 60) {
      of++;
      if (ms > 17) late++;
    }
    s += ms / 1000;
  }
  return { changes, late: late / of };
}
/** What a picture costs on an ordinary screen (1080 × 2400, three dots for each of the page's): the figures and shadows
 *  of the step, and then every dot. */
const cost =
  (base: number) =>
  (t: Tier, k: number): number => {
    const [w, h] = dots(1080, 2400, 3, TIERS[t], k);
    return base * ({ low: 0.4, mid: 0.6, high: 0.9 }[t] + ((w * h) / 1e6) * 0.7);
  };

test('a phone that manages everything ends with everything, and keeps it', () => {
  const g = new Governor('mid'),
    r = phone(cost(5), g);
  assert.equal(g.tier, 'high');
  assert.equal(g.scale, 1);
  // Sharper first, and then the rest.
  assert.deepEqual(
    r.changes.map((c) => `${c.tier} ${c.scale}`),
    ['mid 1', 'high 1'],
  );
});
test('a stumble now and then changes nothing', () => {
  let i = 0;
  const g = new Governor('high'),
    r = phone(() => (++i % 60 < 3 ? 120 : 9), g);
  assert.deepEqual(r.changes, []);
});
test('a phone asked for too much is asked for less, until it runs evenly', () => {
  for (const base of [8, 11, 14, 18]) {
    const g = new Governor('high'),
      r = phone(cost(base), g);
    assert.ok(r.late < 0.02, `cost ${base}: ${(r.late * 100).toFixed(0)} % late at ${g.tier} ${g.scale}`);
    assert.ok(r.changes[0]!.s < 8, 'and soon');
  }
});
test('a phone that cannot keep up at all is not left to itself', () => {
  // Slower than four pictures a second, which is also what it looks like when the app has been away.
  for (const base of [260, 400, 900]) {
    const g = new Governor('low'),
      r = phone(cost(base), g, 3);
    assert.deepEqual(
      r.changes.map((c) => `${c.tier} ${c.scale}`),
      ['low 0.5'],
      `cost ${base}`,
    );
    assert.ok(r.changes[0]!.s <= 5, `cost ${base}: only after ${r.changes[0]!.s} s`);
  }
  // From the highest step it goes all the way down at once, and not by way of all the others.
  const g = new Governor('high'),
    r = phone(cost(200), g, 3);
  assert.deepEqual(
    r.changes.map((c) => `${c.tier} ${c.scale}`),
    ['low 0.5'],
  );
  // A step the player has chosen is kept, with fewer dots.
  const p = new Governor('high', true);
  phone(cost(200), p, 3);
  assert.equal(`${p.tier} ${p.scale}`, 'high 0.5');
});
test('away for a while, or a few long moments in a row: that is not a slow phone', () => {
  const g = new Governor('high');
  let changed = false;
  for (let i = 0; i < 4000; i++) {
    const k = i % 400,
      // Another app for half a minute; and four pictures that take a quarter of a second each, as when a call comes in.
      ms = k === 100 ? 30000 : k >= 200 && k < 204 ? 240 : 16.7;
    changed ||= g.frame(ms, 5, true, false);
  }
  assert.equal(changed, false);
  assert.equal(`${g.tier} ${g.scale}`, 'high 1');
});
test('what a picture costs is known before the doors open, and a phone that cannot do it begins with less', () => {
  for (const [ms, tier, want] of [
    [16, 'high', 'high 1'],
    [90, 'mid', 'mid 0.7'],
    [400, 'mid', 'low 0.5'],
    [Infinity, 'mid', 'mid 0.7'],
  ] as const) {
    const g = new Governor(tier);
    assert.equal(g.begin(ms), want !== `${tier} ${TIERS[tier].from}`);
    assert.equal(`${g.tier} ${g.scale}`, want, `${ms} ms`);
  }
  // A phone that was only busy just then works its way back to where it was.
  const g = new Governor('mid');
  g.begin(300);
  const r = phone(() => 9, g, 10);
  assert.equal(`${g.tier} ${g.scale}`, 'high 1', JSON.stringify(r.changes));
});
test('busy for a moment: the picture is back as soon as the phone is, and nothing else is remembered', () => {
  const g = new Governor('high');
  for (let i = 0; i < 5; i++) g.frame(300, 5, true, false);
  assert.equal(`${g.tier} ${g.scale}`, 'low 0.5');
  assert.deepEqual(g.found, { tier: 'high', scale: 1, wait: 20 });
  // An act of forty seconds, and in the middle of it two that go badly. The next time there is a break, all is as it was.
  const h = new Governor('high'),
    r = phone((_, __, s) => (s > 20 && s < 22 ? 300 : 9), h, 3);
  assert.deepEqual(
    r.changes.map((c) => `${c.tier} ${c.scale}`),
    ['low 0.5', 'high 1'],
  );
  assert.ok(r.changes[1]!.s <= 42, `back after ${r.changes[1]!.s} s`);
  // Before the doors opened: it has not begun to play yet, and gets it back while the curtain is still down.
  const b = new Governor('mid');
  assert.ok(b.begin(400));
  let s = 0;
  while (b.tier === 'low' && s < 60) {
    b.frame(1000 / 60, 5, false, true);
    s += 1 / 60;
  }
  assert.ok(b.tier === 'mid' && b.scale === 0.7 && s < 5, `${b.tier} ${b.scale} after ${s.toFixed(1)} s`);
  // One that has such moments all the time is left in peace for longer and longer.
  const o = phone((_, __, s) => (s % 45 > 20 && s % 45 < 22 ? 300 : 9), new Governor('high'), 20),
    tries = o.changes.filter((c) => c.tier === 'high').length;
  assert.ok(tries < 5, `${tries} times`);
});
test('it does not saw: what failed is not tried again and again', () => {
  // The first manages the middle step but not the highest, the second something in between.
  for (const [base, from, scale] of [
    [6.5, 'mid', 1],
    [8, 'high', 0.8],
  ] as const) {
    const g = new Governor(from),
      r = phone(cost(base), g, 60);
    // Each attempt is two changes, up and down again.
    assert.ok(r.changes.length <= 13, `${r.changes.length} changes in an hour`);
    assert.ok(r.changes.filter((c) => c.s > 1800).length <= 4, 'and few of them in the second half');
    assert.equal(g.tier, from);
    assert.equal(+g.scale.toFixed(2), scale);
  }
});
test('a phone that was hot gets its picture back when it has cooled', () => {
  const g = new Governor('high'),
    r = phone((t, k, s) => (s < 120 ? 2.2 : 1) * cost(6)(t, k), g);
  assert.ok(r.changes.length > 1, 'less while it was hot');
  assert.equal(g.tier, 'high');
  assert.equal(g.scale, 1);
});
test('where the phone itself allows no more than thirty, the picture is not to blame', () => {
  const g = new Governor('high'),
    r = phone(() => 9, g, 10, 1000 / 30);
  assert.equal(g.tier, 'high');
  assert.equal(g.scale, 1);
  assert.ok(g.held);
  assert.ok(r.changes.at(-1)!.s < 40, `settled after ${r.changes.at(-1)!.s} s`);
});
test('it is made better only when nobody sees it', () => {
  const g = new Governor('low');
  for (let i = 0; i < 60 * 600; i++) assert.equal(g.frame(16.7, 5, true, false), false);
  let changed = false;
  for (let i = 0; i < 60; i++) changed ||= g.frame(16.7, 5, false, true);
  assert.ok(changed);
  assert.equal(g.tier, 'mid');
});
test('a step the player has chosen is kept', () => {
  const g = new Governor('high', true);
  phone(cost(30), g, 5);
  assert.equal(g.tier, 'high');
  const l = new Governor('low', true);
  phone(() => 4, l, 5);
  assert.equal(l.tier, 'low');
});
test('what was found out is remembered, and nonsense is not', () => {
  const s = fresh();
  s.look = { v: STEPS, gpu: 'Mali-G57', tier: 'low', scale: 0.7, wait: 60 };
  const l = mend(JSON.parse(JSON.stringify(s))).look!;
  assert.deepEqual(l, s.look);
  const g = new Governor(l.tier, false, l);
  assert.equal(g.scale, 0.7);
  assert.equal(g.wait, 60);
  const v = STEPS;
  for (const bad of [null, 3, 'low', {}, { v, gpu: 'x' }, { v, gpu: 'x', tier: 'best' }, { v, tier: 'low' }])
    assert.equal(mend({ ...s, look: bad }).look, null);
  // Nor what was found out about steps that are no more.
  for (const old of [undefined, v - 1]) assert.equal(mend({ ...s, look: { ...s.look, v: old } }).look, null);
  assert.deepEqual(mend({ ...s, look: { v, gpu: 'x', tier: 'mid', scale: 9, wait: -4 } }).look, {
    v,
    gpu: 'x',
    tier: 'mid',
    scale: 1,
    wait: 20,
  } satisfies Look);
});
test('drawn dot for dot on the screen, wherever the phone manages it', () => {
  // The screens people have: across, down, and how many dots there are for each of the page's.
  for (const [w, h, k] of [
    [720, 1600, 2],
    [1080, 2400, 2.625],
    [1080, 2400, 3],
    [1179, 2556, 3],
    [828, 1792, 2],
  ] as const) {
    assert.deepEqual(dots(w, h, k, TIERS.high), [w, h]);
    if (w * h <= TIERS.mid.most) assert.deepEqual(dots(w, h, k, TIERS.mid), [w, h]);
    for (const t of ['low', 'mid', 'high'] as const)
      for (const s of [0.5, 0.7, 0.9, 1]) {
        const [a, b] = dots(w, h, k, TIERS[t], s);
        assert.ok(a <= w && b <= h, 'never more than there are');
        assert.ok(Number.isInteger(a) && Number.isInteger(b));
        assert.ok(a * b <= TIERS[t].most * 1.01, `${t} ${s}: ${a} × ${b}`);
        assert.ok(Math.abs(a / b - w / h) < 0.004, 'the same shape');
      }
  }
  // So near that nobody could tell: then all of them.
  assert.deepEqual(dots(1080, 2400, 3, TIERS.high, 0.98), [1080, 2400]);
  assert.deepEqual(dots(0, 0, 1, TIERS.low), [0, 0]);
});
test('the first guess', () => {
  assert.equal(guess('Adreno (TM) 740', 8, 8), 'high');
  assert.equal(guess('Adreno (TM) 619', 8, 4), 'mid');
  assert.equal(guess('Adreno (TM) 506', 8, 3), 'low');
  assert.equal(guess('Mali-G57 MC2', 8, 4), 'mid');
  assert.equal(guess('Mali-G52', 8, 4), 'low');
  assert.equal(guess('Apple GPU', 6, 4), 'high');
});
test('sixty pictures a second, whatever the screen asks for', () => {
  const per = (hz: number): number => {
    const b = new Beat();
    let k = 0;
    for (let i = 0; i < hz * 2; i++) b.ask(1000 / hz);
    for (let i = 0; i < hz; i++) if (b.ask(1000 / hz + (i % 2 ? 0.6 : -0.6))) k++;
    return k;
  };
  assert.equal(per(60), 60);
  assert.equal(per(90), 90);
  assert.equal(per(120), 60);
  assert.equal(per(144), 72);
  assert.equal(per(240), 60);
  assert.equal(per(30), 30);
});
console.log(`${n} passed`);
