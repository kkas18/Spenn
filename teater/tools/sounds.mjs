// Makes the sounds of src/audio/made.ts and packs them into public/sfx/made/: one file for the house and one for each
// voice, and beside them the silly ones (drawer, and one with _x for each voice), with src/audio/made.json saying where in
// them each sound lies. Needs ffmpeg. Run it when a sound is new or changed.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'lyd-')),
  OUT = 'public/sfx/made';
await build({
  stdin: {
    contents: "export * from './src/audio/made'; export { RATE } from './src/audio/synth';",
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: join(tmp, 'made.mjs'),
  logLevel: 'error',
});
const { MADE, SILLY, LOOPS, RATE } = await import(join(tmp, 'made.mjs'));
// Each file begins with a tick at 50 ms: decoders put a little silence in front, and the tick tells how much.
const TICK = 0.05,
  FIRST = 0.25,
  GAP = 0.15,
  files = new Map();
for (const [name, make, silly] of [...MADE, ...SILLY.map((s) => [...s, true])]) {
  const a = make(),
    who = name.includes(':') && name.split(':')[0],
    file = who ? who + (silly ? '_x' : '') : silly ? 'drawer' : 'house',
    f = files.get(file) ?? { parts: [], at: Math.round(FIRST * RATE), index: {} },
    wrap = LOOPS.includes(name) ? Math.round(0.1 * RATE) : 0;
  // What goes round is given a little more of itself at both ends, so that the seam is inside it.
  const whole = new Float32Array(a.length + 2 * wrap);
  for (let i = 0; i < whole.length; i++) whole[i] = a[(i - wrap + a.length) % a.length];
  f.parts.push([f.at, whole]);
  let sum = 0;
  for (const x of a) sum += x * x;
  f.index[name] = [f.at + wrap, a.length, +Math.sqrt(sum / a.length).toFixed(4)];
  f.at += whole.length + Math.round(GAP * RATE);
  files.set(file, f);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const index = {};
for (const [file, f] of files) {
  const pcm = new Float32Array(f.at);
  for (let i = 0; i < 6; i++) pcm[Math.round(TICK * RATE) + i] = i % 2 ? -0.9 : 0.9;
  for (const [at, a] of f.parts) pcm.set(a, at);
  const raw = join(tmp, `${file}.f32`);
  writeFileSync(raw, Buffer.from(pcm.buffer));
  execFileSync('ffmpeg', [
    ...['-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw],
    ...['-c:a', 'libmp3lame', '-q:a', '3', '-map_metadata', '-1', '-id3v2_version', '0', `${OUT}/${file}.mp3`],
  ]);
  index[file] = f.index;
}
writeFileSync('src/audio/made.json', `${JSON.stringify(index)}\n`);
rmSync(tmp, { recursive: true });
const size = readdirSync(OUT).reduce((s, f) => s + statSync(`${OUT}/${f}`).size, 0),
  secs = [...files.values()].reduce((s, f) => s + f.at, 0) / RATE;
console.log(
  `${MADE.length + SILLY.length} sounds, ${secs.toFixed(0)} s, in ${files.size} files of ${(size / 1024).toFixed(0)} KB together`,
);
