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
export function noiseTexture(size = 128): THREE.DataTexture {
  const px = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) {
    const n = 8 << c,
      r = rng(40 + c),
      g = Array.from({ length: n * n }, r);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n,
          fy = (y / size) * n,
          ix = Math.floor(fx),
          iy = Math.floor(fy);
        const s = (t: number) => t * t * (3 - 2 * t),
          tx = s(fx - ix),
          ty = s(fy - iy);
        const at = (i: number, j: number) => g[((j + n) % n) * n + ((i + n) % n)]!;
        const v =
          (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) +
          (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
        px[(y * size + x) * 4 + c] = v * 255;
      }
  }
  return data(size, px);
}
