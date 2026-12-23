// Bundles the game into dist/ (one script, the page and the assets).
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
const dev = process.argv.includes('--dev');
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
const entryPoints = [];
if (existsSync('src/main.ts')) entryPoints.push('src/main.ts');
if (dev && existsSync('src/viewer.ts')) entryPoints.push('src/viewer.ts');
await build({ entryPoints, bundle: true, format: 'esm', target: 'es2022', outdir: 'dist', minify: !dev, sourcemap: dev ? 'inline' : false, legalComments: 'none' });
cpSync('public', 'dist', { recursive: true });
if (existsSync('index.html')) cpSync('index.html', 'dist/index.html');
if (dev) cpSync('viewer.html', 'dist/viewer.html');
