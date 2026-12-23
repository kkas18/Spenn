// Bundles the game into dist/ (one script, the page and the assets).
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
const dev = process.argv.includes('--dev');
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
const entryPoints = [];
if (existsSync('src/main.ts')) entryPoints.push('src/main.ts');
if (dev) entryPoints.push('src/viewer.ts', 'src/scenetest.ts');
await build({ entryPoints, bundle: true, format: 'esm', target: 'es2020', outdir: 'dist', minify: !dev, sourcemap: dev ? 'inline' : false, legalComments: 'none' });
cpSync('public', 'dist', { recursive: true });
if (existsSync('index.html')) cpSync('index.html', 'dist/index.html');
if (dev) for (const f of ['viewer', 'scenetest']) writeFileSync(`dist/${f}.html`, `<!doctype html><meta charset=utf-8><style>html,body{margin:0;overflow:hidden;background:#111}canvas{display:block}</style><script type=module src=${f}.js></script>`);
