"""Where one colour ends and the next begins.

On a drawing no colour melts into another. So the mesh is cut along the
borders: no triangle has more than one colour, and where two of them meet
each has points of its own. The points are found on the solids themselves
(see sdf.py), so a border is as smooth as the shape it belongs to however few
triangles there are. Some borders get a line as well: a narrow band of ink
that lies on the surface.
"""
from collections import defaultdict
import numpy as np


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Paints:
    """Gives every colour of a part a number. `of(p)`: which one there is at each point."""

    def __init__(self, probe):
        self.probe, self.no, self.rows = probe, {}, []

    def of(self, p):
        if not len(p):
            return np.zeros(0, int)
        f = self.probe(p)
        r = np.round(np.concatenate([f.col, f.mask, f.gloss[:, None], f.metal[:, None], f.sep[:, None]], 1), 4)
        u, inv = np.unique(r, axis=0, return_inverse=True)
        ids = []
        for q in map(tuple, u):
            if q not in self.no:
                self.no[q] = len(self.rows)
                self.rows.append(q)
            ids.append(self.no[q])
        return np.array(ids)[inv.ravel()]


def edges(f):
    """Every edge once, and which three each triangle has (0-1, 1-2, 2-0)."""
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
    u, inv = np.unique(e, axis=0, return_inverse=True)
    return u, inv.reshape(3, -1).T


def quad(v, a, b, c, d):
    """Four corners in a row as two triangles, across where it is shortest."""
    s = np.linalg.norm(v[a] - v[c], axis=1) <= np.linalg.norm(v[b] - v[d], axis=1)
    return np.concatenate([np.stack([a, b, np.where(s, c, d)], 1), np.stack([np.where(s, a, b), c, d], 1)])


def halve(v, f, hit, u, te, snap):
    """Cuts the edges marked in `hit` in two."""
    at = np.full(len(u), -1)
    at[hit] = len(v) + np.arange(hit.sum())
    v = np.concatenate([v, snap((v[u[hit, 0]] + v[u[hit, 1]]) / 2)])
    m = at[te]
    n = (m >= 0).sum(1)
    out = [f[n == 0]]
    for k in range(3):
        q = (n == 1) & (m[:, k] >= 0)
        a, b, c, p = f[q, k], f[q, (k + 1) % 3], f[q, (k + 2) % 3], m[q, k]
        out += [np.stack([a, p, c], 1), np.stack([p, b, c], 1)]
        q = (n == 2) & (m[:, k] < 0)
        a, b, c, p, r = f[q, k], f[q, (k + 1) % 3], f[q, (k + 2) % 3], m[q, (k + 1) % 3], m[q, (k + 2) % 3]
        out += [np.stack([c, r, p], 1), quad(v, a, b, p, r)]
    q = n == 3
    (a, b, c), (p, r, s) = f[q].T, m[q].T
    out += [np.stack(t, 1) for t in ((a, p, s), (p, b, r), (s, r, c), (p, r, s))]
    return v, np.concatenate(out)


def across(a, b, ka, paints):
    """How far from a to b the colour of a ends."""
    lo, hi = np.zeros(len(a)), np.ones(len(a))
    for _ in range(13):
        m = (lo + hi) / 2
        same = paints.of(a + (b - a) * m[:, None]) == ka
        lo, hi = np.where(same, m, lo), np.where(same, hi, m)
    return (lo + hi) / 2


def cut(v, f, paints, snap, fine):
    """Points, triangles and the paint of each triangle; `fine`: the longest edge across a border."""
    for _ in range(5):
        u, te = edges(f)
        k = paints.of(v)
        a, b, ka, kb = v[u[:, 0]], v[u[:, 1]], k[u[:, 0]], k[u[:, 1]]
        far, odd = np.linalg.norm(a - b, axis=1), np.zeros(len(u), bool)
        for t in (0.2, 0.35, 0.5, 0.65, 0.8):                                # something narrow that lies between them
            q = paints.of(a + (b - a) * t)
            odd |= (q != ka) & (q != kb)
        hit = ((far > fine) & (ka != kb)) | ((far > fine * 0.6) & odd)
        if not hit.any():
            break
        v, f = halve(v, f, hit, u, te, snap)
    # Points that nearly lie on a border are moved onto it: `on` (they have no colour of their own any more).
    u, te = edges(f)
    k = paints.of(v)
    e = u[k[u[:, 0]] != k[u[:, 1]]]
    on = np.zeros(len(v), bool)
    if len(e):
        a, b = v[e[:, 0]], v[e[:, 1]]
        t = across(a, b, k[e[:, 0]], paints)
        p, far = a + (b - a) * t[:, None], np.linalg.norm(b - a, axis=1)
        i, d, q = [np.concatenate(z) for z in zip((e[t < 0.35, 0], (t * far)[t < 0.35], p[t < 0.35]),
                                                  (e[t > 0.65, 1], ((1 - t) * far)[t > 0.65], p[t > 0.65]))]
        o = np.argsort(-d)                                                   # the nearest is written last
        v = v.copy()
        v[i[o]] = q[o]
        on[i] = True
        v[on] = snap(v[on])
    # The other edges between two colours are cut where the one ends.
    c = ~on[u[:, 0]] & ~on[u[:, 1]] & (k[u[:, 0]] != k[u[:, 1]])
    at = np.full(len(u), -1)
    at[c] = len(v) + np.arange(c.sum())
    if c.any():
        a, b = v[u[c, 0]], v[u[c, 1]]
        t = across(a, b, k[u[c, 0]], paints)[:, None]
        v = np.concatenate([v, snap(a + (b - a) * t)])
    m = at[te]
    n = (m >= 0).sum(1)
    tris, ink = [], []

    def put(t, q):
        tris.append(t)
        ink.append(q)
    # Not cut: the colour of a corner that has one, else of the middle.
    q = n == 0
    g = f[q]
    kk = np.where(on[g], -1, k[g]).max(1)
    none = kk < 0
    kk[none] = paints.of(v[g[none]].mean(1))
    put(g, kk)
    for j in range(3):
        # One: from the corner on the border over to the edge opposite.
        q = (n == 1) & (m[:, j] >= 0)
        a, b, w, p = f[q, j], f[q, (j + 1) % 3], f[q, (j + 2) % 3], m[q, j]
        put(np.stack([a, p, w], 1), k[a])
        put(np.stack([p, b, w], 1), k[b])
        # Two: one corner is cut off.
        q = (n == 2) & (m[:, j] < 0)
        a, b, w, p, r = f[q, j], f[q, (j + 1) % 3], f[q, (j + 2) % 3], m[q, (j + 1) % 3], m[q, (j + 2) % 3]
        put(np.stack([w, r, p], 1), k[w])
        put(quad(v, a, b, p, r), np.concatenate([k[a], k[a]]))
    q = n == 3                                                               # three colours meet
    if q.any():
        (a, b, w), (p, r, s) = f[q].T, m[q].T
        z = len(v) + np.arange(q.sum())
        v = np.concatenate([v, snap((v[p] + v[r] + v[s]) / 3)])
        for t in ((a, p, z), (a, z, s), (b, r, z), (b, z, p), (w, s, z), (w, z, r)):
            put(np.stack(t, 1), k[t[0]])
    return v, np.concatenate(tris), np.concatenate(ink)


def borders(f, k, rows):
    """Where two paints meet that are to have a line between them: pairs of points."""
    u, te = edges(f)
    lo, hi = np.full(len(u), 1 << 30), np.full(len(u), -1)
    for j in range(3):
        np.minimum.at(lo, te[:, j], k)
        np.maximum.at(hi, te[:, j], k)
    sep = np.array([r[-1] for r in rows])
    return u[(lo < hi) & (sep[lo] != sep[np.maximum(hi, 0)])]


def band(v, n, seg, wide):
    """A band of ink along those pairs: points, which of the old ones each belongs to, and triangles."""
    near = defaultdict(list)
    for i, j in seg:
        near[i].append(j)
        near[j].append(i)
    P, own, T = [], [], []
    for i, j in seg:
        d, s = unit(v[j] - v[i]), len(P)
        for a, b, x in ((i, j, 1), (j, i, -1)):
            o = [q for q in near[a] if q != b]
            t = unit(d + x * unit(v[a] - v[o[0]])) if len(o) == 1 else d
            if t @ d < 0.35:
                t = d
            w = unit(np.cross(n[a], t)) * wide / 2 / max(0.6, t @ d)
            P += [v[a] + w, v[a] - w]
            own += [a, a]
        T += [(s, s + 1, s + 2), (s + 1, s + 3, s + 2)]
    P, own, T = np.array(P).reshape(-1, 3), np.array(own, int), np.array(T, int).reshape(-1, 3)
    return P, own, T
