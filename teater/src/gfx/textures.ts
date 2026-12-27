import * as THREE from 'three';
import { rng } from '../core/rng';

export { rng };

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

/** Soft value noise in four octaves (one per channel). */
export function noiseTexture(size = 256): THREE.DataTexture {
  const px = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) {
    const n = 8 << c,
      r = rng(40 + c),
      g = Float32Array.from({ length: n * n }, r),
      row = new Float32Array(size * n),
      // Between which two of the numbers each point lies, and how far.
      at = Array.from({ length: size }, (_, i): [number, number, number] => {
        const f = (i / size) * n,
          k = Math.floor(f),
          t = f - k;
        return [k, (k + 1) % n, t * t * (3 - 2 * t)];
      });
    for (let j = 0; j < n; j++)
      at.forEach(([a, b, t], x) => (row[j * size + x] = g[j * n + a]! * (1 - t) + g[j * n + b]! * t));
    at.forEach(([a, b, t], y) => {
      for (let x = 0; x < size; x++)
        px[(y * size + x) * 4 + c] = (row[a * size + x]! * (1 - t) + row[b * size + x]! * t) * 255;
    });
  }
  return data(size, px);
}
