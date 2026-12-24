import * as THREE from 'three';
import { rng } from '../core/rng';

/** What turns a modelled shape into a drawn one: locks of hair in its outline
 *  and, behind everything, the same shape once more turned inside out, which
 *  is swelled a little when it is drawn and becomes the line round it. All of
 *  it is one shape in the end, and so one draw call. */

type Attr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
export interface Fur {
  /** Indices that are furry. */ index: number;
  /** How long the hair is. */ len: number;
}

/** The way each point swells: the mean of the normals of everything that
 *  meets there, so the line does not tear at sharp edges. */
function swell(pos: Attr, nor: Attr): Float32Array {
  const n = pos.count,
    out = new Float32Array(n * 3),
    at = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 4000)},${Math.round(pos.getY(i) * 4000)},${Math.round(pos.getZ(i) * 4000)}`,
      l = at.get(k);
    if (l) l.push(i);
    else at.set(k, [i]);
  }
  for (const l of at.values()) {
    let x = 0,
      y = 0,
      z = 0;
    for (const i of l) {
      x += nor.getX(i);
      y += nor.getY(i);
      z += nor.getZ(i);
    }
    const d = Math.hypot(x, y, z);
    if (d < 1e-3) {
      x = nor.getX(l[0]!);
      y = nor.getY(l[0]!);
      z = nor.getZ(l[0]!);
    } else {
      x /= d;
      y /= d;
      z /= d;
    }
    for (const i of l) out.set([x, y, z], i * 3);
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
function locks(geo: THREE.BufferGeometry, idx: ArrayLike<number>, fur: Fur): Lock[] {
  const P = geo.attributes.position as Attr,
    N = geo.attributes.normal as Attr,
    F = geo.attributes._fur as Attr | undefined,
    r = rng(11),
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
    a.fromBufferAttribute(P, idx[t * 3]!);
    b.fromBufferAttribute(P, idx[t * 3 + 1]!);
    c.fromBufferAttribute(P, idx[t * 3 + 2]!);
    sum[t + 1] = sum[t]! + ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2;
  }
  const area = sum[tri]!,
    L0 = 0.055 + fur.len * 1.05,
    gap = L0 * 0.74,
    want = Math.min(MOST, Math.round((area / (gap * gap)) * 5)),
    kept: number[][] = [];
  for (let m = 0; m < want * 3 && kept.length < MOST; m++) {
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
    const len = F ? F.getX(i) * wa + F.getX(j) * wb + F.getX(k) * wc : 1;
    if (len < 0.35) continue;
    p.set(0, 0, 0)
      .addScaledVector(a.fromBufferAttribute(P, i), wa)
      .addScaledVector(b.fromBufferAttribute(P, j), wb)
      .addScaledVector(c.fromBufferAttribute(P, k), wc);
    const ell = L0 * len * (0.86 + 0.28 * r()),
      near = gap * (0.75 + 0.25 * len);
    if (kept.some((o) => (o[0]! - p.x) ** 2 + (o[1]! - p.y) ** 2 + (o[2]! - p.z) ** 2 < near * near)) continue;
    kept.push([p.x, p.y, p.z]);
    n.set(0, 0, 0)
      .addScaledVector(a.fromBufferAttribute(N, i), wa)
      .addScaledVector(b.fromBufferAttribute(N, j), wb)
      .addScaledVector(c.fromBufferAttribute(N, k), wc)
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
 *  lighter set); each comes back with its hair and its line. */
export function inked(src: THREE.BufferGeometry, lists: ArrayLike<number>[], fur?: Fur): Inked {
  const P = src.attributes.position as Attr,
    N = src.attributes.normal as Attr,
    F = src.attributes._fur as Attr | undefined,
    nv = P.count,
    sw = swell(P, N),
    hair = fur && fur.index > 0 && fur.len > 0 ? locks(src, lists[0]!, fur) : [],
    nh = hair.length * 9,
    half = nv + nh,
    all = half * 2;
  const g = new THREE.BufferGeometry(),
    pos = new Float32Array(all * 3),
    nor = new Int8Array(all * 4),
    ink = new Int8Array(all * 4),
    lock = new Int8Array(all * 4),
    b = (x: number) => Math.max(-127, Math.min(127, Math.round(x * 127)));
  for (let i = 0; i < nv; i++)
    for (const o of [0, half]) {
      pos.set([P.getX(i), P.getY(i), P.getZ(i)], (i + o) * 3);
      nor.set([b(N.getX(i)), b(N.getY(i)), b(N.getZ(i))], (i + o) * 4);
      ink.set([b(sw[i * 3]!), b(sw[i * 3 + 1]!), b(sw[i * 3 + 2]!), o ? 0 : 127], (i + o) * 4);
      lock.set([0, 0, 0, F && F.getX(i) < -0.5 ? 0 : 127], (i + o) * 4);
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
    const put = (to: number, from: number): void => {
      t.setX(to, s.getX(from));
      t.setY(to, s.getY(from));
      t.setZ(to, s.getZ(from));
      if (w > 3) t.setW(to, s.getW(from));
    };
    for (let i = 0; i < nv; i++) {
      put(i, i);
      put(i + half, i);
    }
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
      m = l.length + some * 36,
      x = new C(m * 2);
    x.set(l as ArrayLike<number>);
    for (let h = 0; h < some; h++) for (let e = 0; e < 36; e++) x[l.length + h * 36 + e] = nv + h * 9 + THORN[e]!;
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
