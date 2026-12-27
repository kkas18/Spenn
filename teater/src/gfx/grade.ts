import * as THREE from 'three';
import type { SetName } from './sets';

/** The painted colours, looked at from the seats: the trees and hills behind those who play are calmer than they are,
 *  and a little darker, so that they stand out from them, and so that it gets lighter the further in one looks (the air
 *  sees to that: AIR in boards.ts). Done in OKLab, where equal steps look equal, once when a set is put up. */
interface Grade {
  /** How strong the colours are left, and how much lighter. */ c: number;
  l: number;
}
const GRADE: Record<SetName, Grade> = {
  natt: { c: 0.94, l: -0.045 },
  skog: { c: 0.86, l: -0.05 },
  slott: { c: 0.88, l: -0.04 },
  hav: { c: 0.95, l: -0.035 },
  godteri: { c: 0.88, l: -0.03 },
  hall: { c: 0.86, l: -0.035 },
  dekk: { c: 0.9, l: -0.035 },
  gruve: { c: 0.92, l: -0.03 },
  fabrikk: { c: 0.85, l: -0.035 },
  krater: { c: 0.92, l: -0.04 },
};

/** From red, green and blue as light to lightness and two ways of colour, and back. */
export function toLab(r: number, g: number, b: number): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function fromLab(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function grade(set: THREE.Object3D, name: SetName): void {
  const G = GRADE[name],
    at = new THREE.Vector3();
  set.updateMatrixWorld(true);
  set.traverse((o) => {
    const p = (o as THREE.Mesh).geometry?.getAttribute?.('paint') as THREE.BufferAttribute | undefined;
    if (!p) return;
    const k = Math.max(0, Math.min(1, (-0.6 - o.getWorldPosition(at).z) / 3));
    if (k <= 0) return; // nothing in the front row, all of it from the trees and in
    for (let i = 0; i < p.count; i++) {
      const [L, a, b] = toLab(p.getX(i), p.getY(i), p.getZ(i)),
        c = 1 + (G.c - 1) * k;
      p.setXYZ(i, ...fromLab(L + G.l * k, a * c, b * c));
    }
    p.needsUpdate = true;
  });
}
