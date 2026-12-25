/** A small set of tests: `it` runs one, `done` says how it went. ONLY=words: just those with these words in their names. */
let good = 0;
const bad: string[] = [],
  only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
export function it(name: string, f: () => void): void {
  if (only && !only.test(name)) return;
  const t = performance.now();
  try {
    f();
    good++;
    console.log(`ok    ${name} (${(performance.now() - t).toFixed(0)} ms)`);
  } catch (e) {
    bad.push(name);
    console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
export function is(ok: unknown, why: string): asserts ok {
  if (!ok) throw new Error(why);
}
export function same(a: unknown, b: unknown, why: string): void {
  const x = JSON.stringify(a),
    y = JSON.stringify(b);
  if (x !== y) throw new Error(`${why}: ${x?.slice(0, 160)} is not ${y?.slice(0, 160)}`);
}
export function done(): void {
  console.log(bad.length ? `${bad.length} of ${good + bad.length} failed: ${bad.join(', ')}` : `${good} tests passed`);
  if (bad.length) process.exit(1);
}
