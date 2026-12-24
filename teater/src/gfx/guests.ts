import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Cut, hard, P2, saw, soft } from './boards';
import { disc, marks, mix, rect, stroke } from './shapes';

/** Who sits in the stalls, seen from behind: a head with ears of some kind, a
 *  pair of shoulders, and the light from the stage along the top. The middle
 *  of the head is at 0. */
export const SEATED = ['bear', 'rabbit', 'cat', 'bird', 'goat', 'hat', 'curl'] as const;
export type Seated = (typeof SEATED)[number];

const both = (f: (s: number) => THREE.Shape): THREE.Shape[] => [f(-1), f(1)];
const round = (rx: number, ry: number, y = 0): THREE.Shape =>
  soft(
    Array.from({ length: 12 }, (_, i): P2 => {
      const a = (i / 12) * Math.PI * 2;
      return [Math.cos(a) * rx, y + Math.sin(a) * ry];
    }),
    4,
  );
/** A head of hair: the lower edge in locks. */
const shaggy = (r: number): THREE.Shape =>
  hard(
    Array.from({ length: 48 }, (_, i): P2 => {
      const a = (i / 48) * Math.PI * 2,
        d = Math.max(0, -Math.sin(a) + 0.35),
        k = r * (1 + (i % 4 === 0 ? 0.13 : i % 4 === 2 ? -0.02 : 0.04) * Math.min(1, d + 0.25));
      return [Math.cos(a) * k, Math.sin(a) * k * 0.95];
    }),
  );

function draw(k: Seated, c: string): Cut[] {
  const low = mix(c, '#12061c', 0.62),
    dark = mix(c, '#12061c', 0.42),
    out: Cut[] = [],
    lit = 0.055,
    line = 0.03,
    ink = mix(c, '#0c0412', 0.8);
  const body = (w: number): void => {
    out.push({
      shape: soft(
        [
          [-w, -1.5],
          [-w * 0.98, -0.85],
          [-w * 0.7, -0.46],
          [-0.22, -0.3],
          [0.22, -0.3],
          [w * 0.7, -0.46],
          [w * 0.98, -0.85],
          [w, -1.5],
        ],
        5,
      ),
      top: mix(c, '#12061c', 0.28),
      low,
      z: 0,
      lit,
      line,
      ink,
    });
  };
  const add = (shape: Cut['shape'], z: number, top = c, lo = low, o: Partial<Cut> = {}): void => {
    out.push({ shape, top, low: lo, z, lit, line, ink, ...o });
  };
  if (k === 'bear' || k === 'hat') {
    body(0.68);
    add(
      both((s) => disc(0.165, s * 0.36, 0.34, 22)),
      0.01,
    );
    add(round(0.5, 0.46), 0.02);
    out.push(
      marks(
        [
          stroke(-0.16, -0.18, 0.2, 0.035, 0.5),
          stroke(0.14, -0.22, 0.2, 0.035, -0.5),
          stroke(0.0, -0.06, 0.16, 0.03, 0.1),
        ],
        dark,
        0.03,
      ),
    );
    if (k === 'hat') {
      const h = '#2c2350',
        hl = '#15102c';
      add(rect(0.6, 0.5, 0.02, 0.44), 0.035, h, hl);
      add(rect(0.602, 0.11, 0.02, 0.45), 0.04, '#a8324e', '#6d1f3e', { lit: 0, line: 0.018 });
      add(
        soft(
          [
            [-0.5, 0.4],
            [0, 0.35],
            [0.54, 0.4],
            [0.54, 0.47],
            [0, 0.44],
            [-0.5, 0.47],
          ],
          5,
        ),
        0.045,
        h,
        hl,
      );
    }
  } else if (k === 'rabbit') {
    body(0.58);
    add(
      soft(
        [
          [-0.27, 0.22],
          [-0.37, 0.62],
          [-0.33, 1.02],
          [-0.2, 1.16],
          [-0.08, 0.98],
          [-0.05, 0.6],
          [-0.08, 0.26],
        ],
        5,
      ),
      0.01,
    );
    add(
      soft(
        [
          [0.08, 0.26],
          [0.05, 0.62],
          [0.13, 0.94],
          [0.3, 1.0],
          [0.52, 0.86],
          [0.66, 0.62],
          [0.58, 0.55],
          [0.42, 0.7],
          [0.32, 0.62],
          [0.29, 0.24],
        ],
        5,
      ),
      0.012,
    );
    add(round(0.44, 0.45), 0.02);
    out.push(
      marks(
        [
          stroke(-0.22, 0.68, 0.46, 0.05, 1.5, 0.05),
          stroke(0.2, 0.62, 0.34, 0.05, 1.35, 0.05),
          stroke(0.0, -0.2, 0.22, 0.035, 0.05),
        ],
        dark,
        0.03,
      ),
    );
  } else if (k === 'cat') {
    body(0.6);
    add(
      both((s) =>
        soft(
          [
            [s * 0.1, 0.3],
            [s * 0.26, 0.52],
            [s * 0.45, 0.76],
            [s * 0.5, 0.5],
            [s * 0.49, 0.14],
          ],
          3,
        ),
      ),
      0.01,
    );
    add(round(0.5, 0.42), 0.02);
    out.push(
      marks(
        [
          stroke(0, 0.24, 0.26, 0.06, 1.5708, 0),
          stroke(-0.15, 0.22, 0.2, 0.05, 1.42, 0),
          stroke(0.15, 0.22, 0.2, 0.05, 1.72, 0),
          stroke(-0.4, -0.02, 0.18, 0.045, 0.2),
          stroke(0.4, -0.02, 0.18, 0.045, -0.2),
        ],
        dark,
        0.03,
      ),
    );
  } else if (k === 'bird') {
    body(0.52);
    add(
      [
        stroke(-0.16, 0.56, 0.56, 0.17, 1.95, 0.16),
        stroke(0.14, 0.58, 0.54, 0.16, 1.15, -0.16),
        stroke(-0.01, 0.62, 0.6, 0.18, 1.52, 0.1),
      ],
      0.01,
      mix(c, '#ffb090', 0.18),
    );
    add(round(0.42, 0.44), 0.02);
    out.push(
      marks(
        [-0.2, 0, 0.2].flatMap((x, i) => [
          stroke(x, -0.1 - 0.05 * (i % 2), 0.17, 0.045, 0, -0.35),
          stroke(x + 0.1, -0.26, 0.17, 0.045, 0, -0.35),
        ]),
        dark,
        0.03,
      ),
    );
  } else if (k === 'goat') {
    body(0.7);
    const bone = mix(c, '#d8b89a', 0.42);
    add(
      both((s) =>
        soft(
          [
            [s * 0.2, 0.3],
            [s * 0.4, 0.56],
            [s * 0.44, 0.86],
            [s * 0.38, 1.02],
            [s * 0.6, 0.84],
            [s * 0.64, 0.5],
            [s * 0.44, 0.2],
          ],
          5,
        ),
      ),
      0.01,
      bone,
      mix(bone, '#12061c', 0.45),
    );
    add(shaggy(0.48), 0.02);
    out.push(
      marks(
        [
          stroke(-0.2, -0.02, 0.24, 0.045, 1.3),
          stroke(0.04, -0.1, 0.26, 0.045, 1.6),
          stroke(0.24, 0.0, 0.22, 0.045, 1.8),
        ],
        dark,
        0.03,
      ),
    );
  } else {
    // Curls all over, and a bow.
    body(0.62);
    add(
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        return disc(0.2, Math.cos(a) * 0.36, Math.sin(a) * 0.34, 18);
      }),
      0.01,
    );
    add(round(0.45, 0.43), 0.02, c, low, { line: 0, lit: 0 });
    out.push(
      marks(
        Array.from({ length: 7 }, (_, i) =>
          stroke(-0.24 + (i % 3) * 0.24, 0.14 - Math.floor(i / 3) * 0.2, 0.17, 0.045, 0, 0.4),
        ),
        dark,
        0.03,
      ),
    );
    const bow = '#a8324e';
    add(
      [
        soft(
          [
            [0.22, 0.42],
            [0.02, 0.58],
            [0.0, 0.3],
          ],
          4,
        ),
        soft(
          [
            [0.22, 0.42],
            [0.44, 0.6],
            [0.48, 0.32],
          ],
          4,
        ),
      ],
      0.04,
      bow,
      '#6d1f3e',
      { line: 0.022 },
    );
    add(disc(0.07, 0.22, 0.42, 14), 0.045, '#c8465e', '#6d1f3e', { line: 0.02 });
  }
  return out;
}
const made = new Map<string, THREE.BufferGeometry>();
export function seated(k: Seated, c: string): THREE.BufferGeometry {
  const id = k + c;
  let g = made.get(id);
  if (!g) made.set(id, (g = mergeGeometries(draw(k, c).map(saw))));
  return g;
}

/** An arm held up, with a paw at the end, from the elbow at 0; white, to be coloured. */
let arm: THREE.BufferGeometry | null = null;
export function raised(): THREE.BufferGeometry {
  return (arm ??= mergeGeometries(
    [
      {
        shape: soft(
          [
            [-0.115, -0.1],
            [-0.1, 0.45],
            [-0.11, 0.7],
            [-0.2, 0.8],
            [-0.225, 0.95],
            [-0.15, 1.03],
            [-0.1, 1.09],
            [0.0, 1.12],
            [0.09, 1.09],
            [0.15, 1.02],
            [0.215, 0.92],
            [0.18, 0.78],
            [0.11, 0.7],
            [0.1, 0.45],
            [0.115, -0.1],
          ],
          4,
        ),
        top: '#ffffff',
        low: '#8a7a92',
        lit: 0.045,
        line: 0.03,
        ink: '#4a3a50',
      },
      marks([stroke(-0.085, 0.985, 0.16, 0.03, 1.75), stroke(0.065, 0.985, 0.16, 0.03, 1.4)], '#8a7a92', 0.01),
    ].map(saw),
  ));
}
