import * as THREE from 'three';
import { rng } from '../core/rng';

/** What turns a modelled shape into a drawn one: locks of hair in its outline
 *  and, behind everything, the same shape once more turned inside out, which
 *  is swelled a little when it is drawn and becomes the line round it. The
 *  lines between two colours lie on the shape and come with the model. All of
 *  it is one shape in the end, and so one draw call. */

type Attr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
export interface Fur {
  /** Indices that are furry. */ index: number;
  /** How long the hair is. */ len: number;
}

/** What is written on the points, as plain numbers: asking a point at a time takes far longer than reading them in a row. */
function plain(a: Attr, w: number): Float64Array {
  const n = a.count,
    out = new Float64Array(n * w);
  if (!('isInterleavedBufferAttribute' in a) && !a.normalized) {
    const s = a.array,
      m = a.itemSize;
    for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) out[i * w + c] = s[i * m + c]!;
    return out;
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) out[i * w + c] = a.getComponent(i, c);
  return out;
}

/** The way each point swells: the mean of the normals of everything that
 *  meets there, so the line does not tear at sharp edges. */
function swell(P: Float64Array, N: Float64Array, n: number): Float64Array {
  const out = new Float64Array(n * 3),
    // The first point in each place speaks for all of them.
    one = new Int32Array(n);
  let size = 16;
  while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1),
    at = new Int32Array(n * 3);
  for (let i = 0; i < n * 3; i++) at[i] = Math.round(P[i]! * 4000);
  for (let i = 0; i < n; i++) {
    const x = at[i * 3]!,
      y = at[i * 3 + 1]!,
      z = at[i * 3 + 2]!;
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (size - 1),
      j = table[h]!;
    while (j >= 0 && (at[j * 3] !== x || at[j * 3 + 1] !== y || at[j * 3 + 2] !== z)) {
      h = (h + 1) & (size - 1);
      j = table[h]!;
    }
    if (j < 0) table[h] = j = i;
    one[i] = j;
    out[j * 3]! += N[i * 3]!;
    out[j * 3 + 1]! += N[i * 3 + 1]!;
    out[j * 3 + 2]! += N[i * 3 + 2]!;
  }
  for (let i = 0; i < n; i++) {
    const j = one[i]!;
    if (j === i) {
      const d = Math.hypot(out[i * 3]!, out[i * 3 + 1]!, out[i * 3 + 2]!);
      for (let c = 0; c < 3; c++) out[i * 3 + c] = d < 1e-3 ? N[i * 3 + c]! : out[i * 3 + c]! / d;
    } else for (let c = 0; c < 3; c++) out[i * 3 + c] = out[j * 3 + c]!;
  }
  return out;
}

interface Lock {
  p: number[];
  n: number[];
  s: number[];
  k: number[];
  from: number;
}

/** Locks of hair, evenly strewn over the furry part, combed down and out. Each
 *  is a four-sided thorn that takes its light from the skin it grows on, so a
 *  shadow's edge comes out as ragged as the coat. */
function locks(P: Float64Array, N: Float64Array, F: Float64Array | null, idx: ArrayLike<number>, fur: Fur): Lock[] {
  const r = rng(11),
    out: Lock[] = [];
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    p = new THREE.Vector3(),
    n = new THREE.Vector3(),
    d = new THREE.Vector3(),
    u = new THREE.Vector3(),
    ab = new THREE.Vector3(),
    ac = new THREE.Vector3(),
    q = new THREE.Vector3();
  // How much surface there is before each triangle: a fair draw over it.
  const tri = fur.index / 3,
    sum = new Float32Array(tri + 1);
  for (let t = 0; t < tri; t++) {
    a.fromArray(P, idx[t * 3]! * 3);
    b.fromArray(P, idx[t * 3 + 1]! * 3);
    c.fromArray(P, idx[t * 3 + 2]! * 3);
    sum[t + 1] = sum[t]! + ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2;
  }
  const area = sum[tri]!,
    L0 = 0.055 + fur.len * 1.05,
    gap = L0 * 0.74,
    want = Math.min(MOST, Math.round((area / (gap * gap)) * 5)),
    kept = new Float64Array(MOST * 3);
  let held = 0;
  draw: for (let m = 0; m < want * 3 && held < MOST; m++) {
    const h = r() * area;
    let lo = 0,
      hi = tri;
    while (hi - lo > 1) {
      const k = (lo + hi) >> 1;
      if (sum[k]! <= h) lo = k;
      else hi = k;
    }
    const i = idx[lo * 3]!,
      j = idx[lo * 3 + 1]!,
      k = idx[lo * 3 + 2]!;
    let s = Math.sqrt(r()),
      v = r();
    const wa = 1 - s,
      wb = s * (1 - v),
      wc = s * v;
    const len = F ? F[i]! * wa + F[j]! * wb + F[k]! * wc : 1;
    if (len < 0.35) continue;
    p.set(0, 0, 0)
      .addScaledVector(a.fromArray(P, i * 3), wa)
      .addScaledVector(b.fromArray(P, j * 3), wb)
      .addScaledVector(c.fromArray(P, k * 3), wc);
    const ell = L0 * len * (0.86 + 0.28 * r()),
      near = gap * (0.75 + 0.25 * len);
    for (let q = 0; q < held * 3; q += 3) {
      const x = kept[q]! - p.x,
        y = kept[q + 1]! - p.y,
        z = kept[q + 2]! - p.z;
      if (x * x + y * y + z * z < near * near) continue draw;
    }
    p.toArray(kept, held++ * 3);
    n.set(0, 0, 0)
      .addScaledVector(a.fromArray(N, i * 3), wa)
      .addScaledVector(b.fromArray(N, j * 3), wb)
      .addScaledVector(c.fromArray(N, k * 3), wc)
      .normalize();
    // Down along the skin, a little to one side.
    d.set((r() - 0.5) * 0.35 + p.x * 0.25, -1, (r() - 0.5) * 0.2);
    d.addScaledVector(n, -d.dot(n));
    const flat = Math.min(1, d.length());
    d.normalize();
    // Seen from the front a pointed leaf, from the side a wave: round on top, hollow beneath.
    const at = (no: number, dn: number): THREE.Vector3 =>
        q
          .copy(p)
          .addScaledVector(n, no * ell)
          .addScaledVector(d, dn * ell * flat)
          .clone(),
      tip = at(0.5 + 0.3 * (1 - flat), 0.98),
      mid = at(0.2, 0.3);
    u.crossVectors(n, flat > 0.05 ? d : u.set(1, 0, 0)).normalize();
    const best = wa > wb && wa > wc ? i : wb > wc ? j : k,
      mark = r() < 0.34 ? 1 : 0,
      lk: Lock = { p: [], n: [], s: [], k: [], from: best };
    for (const [no, dn, wide, sn, sd, t] of [
      [-0.12, 0, 0.56, 0.04, -0.46, 0],
      [0.24, 0.26, 0.37, 0.15, -0.24, 0.5],
    ] as const)
      for (let e = 0; e < 4; e++) {
        const an = (e / 4) * Math.PI * 2,
          cx = Math.cos(an),
          sy = Math.sin(an),
          o = at(no + sn * sy, dn + sd * sy).addScaledVector(u, cx * wide * ell);
        lk.p.push(o.x, o.y, o.z);
        lk.n.push(n.x, n.y, n.z);
        q.copy(u)
          .multiplyScalar(cx)
          .addScaledVector(n, sy * 0.8)
          .addScaledVector(d, -sy * 0.6)
          .normalize();
        lk.s.push(q.x, q.y, q.z);
        lk.k.push(t, cx, mark, 1);
      }
    q.copy(tip).sub(mid).normalize();
    lk.p.push(tip.x, tip.y, tip.z);
    lk.n.push(n.x, n.y, n.z);
    lk.s.push(q.x, q.y, q.z);
    lk.k.push(1, 0, mark, 1);
    out.push(lk);
  }
  return out;
}
/** The most locks one creature has. */
const MOST = 520;
const THORN = [
  0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 4, 8,
];

export interface Inked {
  geo: THREE.BufferGeometry;
  lists: THREE.BufferAttribute[];
}

/** `lists` are sets of triangles over the same points (all of them, and the
 *  lighter set); each comes back with its hair and its line. `drawn`: which
 *  point the lines that lie on it begin with, and how many indices they are at
 *  the end of each set. */
export function inked(
  src: THREE.BufferGeometry,
  lists: ArrayLike<number>[],
  fur?: Fur,
  drawn: readonly [number, number] = [src.attributes.position!.count, 0],
): Inked {
  const P = plain(src.attributes.position as Attr, 3),
    N = plain(src.attributes.normal as Attr, 3),
    F = src.attributes._fur ? plain(src.attributes._fur as Attr, 1) : null,
    nv = drawn[0],
    nd = P.length / 3 - nv,
    sw = swell(P, N, nv),
    hair = fur && fur.index > 0 && fur.len > 0 ? locks(P, N, F, lists[0]!, fur) : [],
    nh = hair.length * 9,
    half = nv + nh,
    all = half * 2 + nd;
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(all * 3),
    nor = new Int8Array(all * 4),
    ink = new Int8Array(all * 4),
    lock = new Int8Array(all * 4),
    b = (x: number) => Math.max(-127, Math.min(127, Math.round(x * 127)));
  for (let i = 0; i < nv; i++) {
    const k = F && F[i]! < -0.5 ? 0 : 127;
    for (let o = i; o < all - nd; o += half) {
      for (let c = 0; c < 3; c++) {
        pos[o * 3 + c] = P[i * 3 + c]!;
        nor[o * 4 + c] = b(N[i * 3 + c]!);
        ink[o * 4 + c] = b(sw[i * 3 + c]!);
      }
      ink[o * 4 + 3] = o === i ? 127 : 0;
      lock[o * 4 + 3] = k;
    }
  }
  // (Just under a half: ink, but not swelled.)
  for (let i = 0; i < nd; i++) {
    const s = nv + i,
      d = half * 2 + i;
    for (let c = 0; c < 3; c++) {
      pos[d * 3 + c] = P[s * 3 + c]!;
      nor[d * 4 + c] = b(N[s * 3 + c]!);
    }
    ink[d * 4 + 3] = 62;
    lock[d * 4 + 3] = 127;
  }
  hair.forEach((l, h) => {
    for (let e = 0; e < 9; e++)
      for (const o of [0, half]) {
        const i = nv + h * 9 + e + o;
        pos.set(l.p.slice(e * 3, e * 3 + 3), i * 3);
        nor.set(l.n.slice(e * 3, e * 3 + 3).map(b), i * 4);
        ink.set([...l.s.slice(e * 3, e * 3 + 3).map(b), o ? 26 : 127], i * 4);
        lock.set(l.k.slice(e * 4, e * 4 + 4).map(b), i * 4);
      }
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('_ink', new THREE.BufferAttribute(ink, 4, true));
  g.setAttribute('_lock', new THREE.BufferAttribute(lock, 4, true));
  // The rest is copied as it is; hair takes it from the point it grows on.
  for (const [k, w] of [
    ['_tint', 4],
    ['_mask', 4],
    ['skinIndex', 4],
    ['skinWeight', 4],
    ['color', 3],
  ] as const) {
    const s = src.attributes[k] as Attr | undefined;
    if (!s) continue;
    const A = s.array.constructor as new (n: number) => Float32Array,
      d = new A(all * w),
      t = new THREE.BufferAttribute(d, w, s.normalized);
    const [step, off] = 'isInterleavedBufferAttribute' in s ? [s.data.stride, s.offset] : [s.itemSize, 0],
      put = (to: number, from: number): void => {
        for (let c = 0; c < w; c++) d[to * w + c] = s.array[from * step + off + c]!;
      };
    for (let i = 0; i < nv; i++) {
      put(i, i);
      put(i + half, i);
    }
    for (let i = 0; i < nd; i++) put(half * 2 + i, nv + i);
    hair.forEach((l, h) => {
      for (let e = 0; e < 9; e++) {
        put(nv + h * 9 + e, l.from);
        put(nv + h * 9 + e + half, l.from);
      }
    });
    g.setAttribute(k, t);
  }
  const C = all > 65535 ? Uint32Array : Uint16Array;
  const out = lists.map((l, q) => {
    const some = q ? hair.length >> 1 : hair.length,
      body = l.length - drawn[1],
      m = body + some * 36,
      x = new C(m * 2 + drawn[1]);
    for (let i = 0; i < body; i++) x[i] = l[i]!;
    for (let h = 0; h < some; h++) for (let e = 0; e < 36; e++) x[body + h * 36 + e] = nv + h * 9 + THORN[e]!;
    for (let i = 0; i < drawn[1]; i++) x[m * 2 + i] = l[body + i]! - nv + half * 2;
    for (let i = 0; i < m; i += 3) {
      x[m + i] = x[i]! + half;
      x[m + i + 1] = x[i + 2]! + half;
      x[m + i + 2] = x[i + 1]! + half;
    }
    return new THREE.BufferAttribute(x, 1);
  });
  g.setIndex(out[0]!);
  g.computeBoundingSphere();
  return { geo: g, lists: out };
}

/** For shapes made on the spot (balls, rods, stars). */
export function inkShape(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.attributes.position!.count;
  return inked(g, [g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i)]).geo;
}
