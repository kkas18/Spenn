// node tools/run.mjs <file.ts> [args]: bundles a TypeScript file for node and runs it (tests, bots).
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, basename } from 'node:path';
const [, , file, ...rest] = process.argv,
  out = resolve('out', basename(file).replace(/\.ts$/, '.mjs'));
mkdirSync('out', { recursive: true });
await build({
  entryPoints: [file],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node22',
  outfile: out,
  logLevel: 'error',
  external: ['three', 'three/*'],
});
process.argv = [process.argv[0], out, ...rest];
await import(pathToFileURL(out).href);
