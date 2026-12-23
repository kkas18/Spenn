import * as THREE from 'three';

/** Small seeded dice: the same picture every time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function data(size: number, px: Uint8Array): THREE.DataTexture {
  const t = new THREE.DataTexture(px, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Hair: every strand is a little cone (r: its height at this point,
 *  g: the strand's own shade, b: a slow wave that clumps the coat). */
export function furTexture(size = 256, strands = 1500): THREE.DataTexture {
  const r = rng(7), h = new Float32Array(size * size), sh = new Float32Array(size * size).fill(0.5);
  for (let i = 0; i < strands; i++) {
    const x = r() * size, y = r() * size, rad = 3.6 + r() * 2.6, top = 0.62 + 0.38 * r(), tone = r();
    for (let j = -8; j <= 8; j++) for (let k = -8; k <= 8; k++) {
      const px = Math.floor(x + k), py = Math.floor(y + j);
      const d = Math.hypot(px + 0.5 - x, py + 0.5 - y) / rad;
      if (d >= 1) continue;
      const at = ((py + size) % size) * size + ((px + size) % size), v = top * (1 - d * d);
      if (v > h[at]!) { h[at] = v; sh[at] = tone; }
    }
  }
  const px = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, u = (x / size) * Math.PI * 2, v = (y / size) * Math.PI * 2;
    const clump = 0.5 + 0.25 * Math.sin(u * 2 + Math.sin(v * 3)) + 0.25 * Math.sin(v * 3 + 2 * Math.sin(u));
    px.set([h[i]! * 255, sh[i]! * 255, clump * 255, 255], i * 4);
  }
  return data(size, px);
}

/** Soft value noise in four octaves (one per channel). */
export function noiseTexture(size = 128): THREE.DataTexture {
  const px = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) {
    const n = 8 << c, r = rng(40 + c), g = Array.from({ length: n * n }, r);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * n, fy = (y / size) * n, ix = Math.floor(fx), iy = Math.floor(fy);
      const s = (t: number) => t * t * (3 - 2 * t), tx = s(fx - ix), ty = s(fy - iy);
      const at = (i: number, j: number) => g[((j + n) % n) * n + ((i + n) % n)]!;
      const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
      px[(y * size + x) * 4 + c] = v * 255;
    }
  }
  return data(size, px);
}
