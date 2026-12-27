import { mkdirSync, writeFileSync } from 'node:fs';
import index from '../src/audio/made.json';
import { LOOPS, MADE, SILLY } from '../src/audio/made';
import * as S from '../src/audio/synth';
/** Every made sound: finite, not too loud, silent at both ends, and lying in the files as it is made now (else: run
 *  tools/sounds.mjs). With a folder as argument it writes them as wav too. */
const dir = process.argv[2];
if (dir) mkdirSync(dir, { recursive: true });
let bad = 0,
  secs = 0;
const t0 = performance.now(),
  loud: [string, number][] = [],
  ALL = [...MADE, ...SILLY],
  kept = new Map(Object.values(index).flatMap((f) => Object.entries(f as Record<string, number[]>)));
for (const [n, make] of ALL) {
  const a = make();
  let p = 0,
    e = 0,
    dc = 0;
  for (const x of a) {
    p = Math.max(p, Math.abs(x));
    e += x * x;
    dc += x;
  }
  const rms = Math.sqrt(e / a.length);
  secs += a.length / S.RATE;
  let zc = 0;
  for (let i = 1; i < a.length; i++) if (a[i - 1]! < 0 !== a[i]! < 0) zc++;
  const L = S.loudness(a);
  if (n.includes(':')) loud.push([n, L]);
  const wrong =
      !Number.isFinite(p) ||
      p > 1 ||
      p < 0.2 ||
      rms < 0.01 ||
      Math.abs(dc / a.length) > 0.05 ||
      (!LOOPS.includes(n) && (Math.abs(a[0]!) > 0.05 || Math.abs(a[a.length - 1]!) > 0.05)),
    was = kept.get(n),
    old = !was || was[1] !== a.length || Math.abs(was[2]! - rms) > 0.0006;
  if (wrong || old) bad++;
  if (wrong || old || dir)
    console.log(
      `${wrong ? 'BAD ' : ''}${old ? 'NOT AS IN THE FILES ' : ''}${n.padEnd(16)} ${(a.length / S.RATE).toFixed(2)} s peak ${p.toFixed(2)} rms ${rms.toFixed(3)} loud ${L.toFixed(3)} dc ${(dc / a.length).toFixed(3)} zc ${(zc / (a.length / S.RATE) / 2).toFixed(0)} Hz`,
    );
  if (dir) {
    const b = Buffer.alloc(44 + a.length * 2);
    b.write('RIFF', 0);
    b.writeUInt32LE(36 + a.length * 2, 4);
    b.write('WAVEfmt ', 8);
    b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20);
    b.writeUInt16LE(1, 22);
    b.writeUInt32LE(S.RATE, 24);
    b.writeUInt32LE(S.RATE * 2, 28);
    b.writeUInt16LE(2, 32);
    b.writeUInt16LE(16, 34);
    b.write('data', 36);
    b.writeUInt32LE(a.length * 2, 40);
    a.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
    writeFileSync(`${dir}/${n.replace(':', '_')}.wav`, b);
  }
}
if (kept.size !== ALL.length) {
  bad++;
  console.log(`${kept.size} sounds in the files, and ${ALL.length} made`);
}
// Everybody is to be heard equally well: the king no less than the smallest one.
const ls = loud.map((q) => q[1]),
  db = 20 * Math.log10(Math.max(...ls) / Math.min(...ls));
if (db > 3) {
  bad++;
  console.log(
    `BAD voices differ by ${db.toFixed(1)} dB:`,
    loud
      .sort((a, b) => a[1] - b[1])
      .filter((_, i, l) => i < 3 || i > l.length - 4)
      .map(([n, v]) => `${n} ${v.toFixed(3)}`)
      .join(', '),
  );
} else console.log(`voices within ${db.toFixed(1)} dB`);
console.log(
  `${ALL.length} sounds, ${secs.toFixed(1)} s of them made in ${(performance.now() - t0).toFixed(0)} ms, ${bad} bad`,
);
if (bad) process.exit(1);
