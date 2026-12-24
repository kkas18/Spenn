import { MODES } from '../src/sim/types';
import { HANDS, play } from './bot';
/** Not a test: how far each kind of player gets, and how long the acts are.
 *  `balance.ts [runs] [vanlig|lett|vrien] [child|casual|keen]` */
const [, , count = '40', only, who] = process.argv,
  N = Number(count),
  t0 = Date.now();
const q = (a: number[], p: number): number =>
  [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]!;
for (const mode of MODES)
  for (const [name, h] of Object.entries(HANDS)) {
    if ((only && only !== mode) || (who && who !== name)) continue;
    const runs = Array.from({ length: N }, (_, i) => play(i + 1, h, mode, 25)),
      stuck = runs.filter((r) => r.stuck);
    const acts = runs.map((r) => r.act),
      secs = (n: number): string => {
        const s = runs.flatMap((r) => r.acts.filter((a) => a.n === n).map((a) => a.secs));
        return s.length ? q(s, 0.5).toFixed(0) : '-';
      };
    const ev: Record<string, number> = {};
    for (const r of runs) for (const [k, v] of Object.entries(r.events)) ev[k] = (ev[k] ?? 0) + v / N;
    const tot = runs.reduce((s, r) => s + r.act, 0) / N;
    console.log(
      `${mode} ${name}: act p10 ${q(acts, 0.1)} p50 ${q(acts, 0.5)} p90 ${q(acts, 0.9)} | seconds in act 1..10: ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(secs).join(' ')} | score p50 ${q(
        runs.map((r) => r.w.score),
        0.5,
      )} | hit ${((runs.reduce((s, r) => s + r.w.hits / Math.max(1, r.w.shotsFired), 0) / N) * 100).toFixed(0)}% streak ${q(
        runs.map((r) => r.w.bestStreak),
        0.5,
      )}`,
    );
    console.log(
      '   per act:',
      Object.entries(ev)
        .filter(([k]) =>
          [
            'knock',
            'show',
            'stolen',
            'saved',
            'grab',
            'gong',
            'ink',
            'throw',
            'caught',
            'burp',
            'split',
            'block',
            'miss',
            'shatter',
            'laugh',
          ].includes(k),
        )
        .map(([k, v]) => `${k} ${(v / tot).toFixed(2)}`)
        .join('  '),
    );
    if (stuck.length) console.log('   STUCK', stuck.length, stuck[0]!.stuck);
  }
console.log((Date.now() - t0) / 1000, 's');
