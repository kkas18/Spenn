import * as THREE from 'three';
import type { SetName } from './sets';

/** The painted colours, looked at from the seats: what is far in is calmer and
 *  a little darker than what is near, so those who play stand out from it. And
 *  the castle is kept out of the king's own colour. Done in OKLab, where equal
 *  steps look equal, once when a set is put up. */
interface Grade {
  /** Turned round the colour circle (degrees; only the cool colours). */ hue: number;
  /** How strong the colours are left, and how much lighter. */ c: number;
  l: number;
}
const GRADE: Record<SetName, Grade> = {
  natt: { hue: 0, c: 0.86, l: -0.035 },
  skog: { hue: 0, c: 0.8, l: -0.02 },
  slott: { hue: -52, c: 0.62, l: -0.005 },
  hav: { hue: 0, c: 0.92, l: -0.02 },
  godteri: { hue: 0, c: 0.88, l: 0 },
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
      const [L, a, b] = toLab(p.getX(i), p.getY(i), p.getZ(i));
      let c = Math.hypot(a, b),
        h = Math.atan2(b, a),
        cool = 1;
      if (G.hue) {
        const d = ((h * 180) / Math.PI + 360) % 360;
        cool = d > 230 && d < 352 ? 1 : 0;
        h += ((G.hue * Math.PI) / 180) * k * cool;
      }
      c *= 1 + (G.c - 1) * k * cool;
      p.setXYZ(i, ...fromLab(L + G.l * k, c * Math.cos(h), c * Math.sin(h)));
    }
    p.needsUpdate = true;
  });
}
