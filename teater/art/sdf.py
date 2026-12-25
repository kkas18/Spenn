"""Modelling toolkit for the creatures: smooth solids as distance fields.

A creature is described as soft shapes that melt into each other (like
clay), with holes cut out of them. Every shape carries what the surface
needs: its colour, how long the fur is, how glossy it is and which bones
move it. The field is meshed, thinned in Blender, snapped back onto the
true surface and written as a GLB with skeleton (see build.py).
"""
import numpy as np


def ln(v):
    return np.sqrt((v * v).sum(-1))


def A(*v):
    return np.array(v, dtype=np.float64)


# ---- solids (negative inside)
def sphere(p, c, r):
    return ln(p - A(*c)) - r


def ell(p, c, r, rot=None):
    q = p - A(*c)
    if rot is not None:
        q = q @ rot          # rows: rotate the point into the solid's frame
    r = A(*r)
    k0 = ln(q / r)
    k1 = ln(q / (r * r))
    return np.where(k1 < 1e-9, -r.min(), k0 * (k0 - 1.0) / np.maximum(k1, 1e-9))


def cone(p, a, b, ra, rb):
    a, b = A(*a), A(*b)
    pa, ba = p - a, b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
    return ln(pa - h[..., None] * ba) - (ra + (rb - ra) * h)


def box(p, c, b, r, rot=None):
    q = p - A(*c)
    if rot is not None:
        q = q @ rot
    q = np.abs(q) - (A(*b) - r)
    return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def torus(p, c, R, r, rot=None, sq=(1, 1, 1)):
    """Ring in the xy plane (axis z), squashed by `sq`."""
    q = p - A(*c)
    if rot is not None:
        q = q @ rot
    q = q / A(*sq)
    d = np.sqrt((np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2) - R) ** 2 + q[..., 2] ** 2) - r
    return d * min(sq)


def cyl(p, c, r, h, rnd=0.02, rot=None, r2=None):
    """Upright cylinder (axis y) of half height h; r2: radius at the top."""
    q = p - A(*c)
    if rot is not None:
        q = q @ rot
    rr = r if r2 is None else r + (r2 - r) * np.clip((q[..., 1] / h + 1) * 0.5, 0, 1)
    dx = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2) - rr + rnd
    dy = np.abs(q[..., 1]) - h + rnd
    return np.minimum(np.maximum(dx, dy), 0) + np.sqrt(np.maximum(dx, 0) ** 2 + np.maximum(dy, 0) ** 2) - rnd


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1)
    return a * (1 - h) + b * h - k * h * (1 - h), h


def chain(p, pts, rs, k=0.03):
    d = None
    for i in range(len(pts) - 1):
        c = cone(p, pts[i], pts[i + 1], rs[i], rs[i + 1])
        d = c if d is None else smin(d, c, k)[0]
    return d


def rot(x=0, y=0, z=0):
    """Rotation matrix for the solids above (degrees, applied x, y, z)."""
    x, y, z = np.radians([x, y, z])
    cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Z @ Y @ X


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lin(hexcol):
    """'#rrggbb' to linear light."""
    c = np.array([int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


METAL = -1.0


class Skin:
    """What a surface point is made of. `mask`: how much of the creature's
    first, second and third colour it takes (what is left is `col`);
    `fur`: hair length 0..1, or METAL; `gloss`: 0 matte .. 1 wet; `w`: bone weights."""

    def __init__(self, col='#ffffff', mask=(0, 0, 0), fur=0.0, gloss=0.25, w=None):
        self.col, self.mask, self.fur, self.gloss, self.w = lin(col), A(*mask), fur, gloss, w or {}


class Field:
    def __init__(self, p, bones=None):
        self.p, self.d, self.bones = p, None, bones
        self.props = bones is not None
        if self.props:
            n = len(p)
            self.col = np.zeros((n, 3)); self.mask = np.zeros((n, 3))
            self.fur = np.zeros(n); self.gloss = np.zeros(n); self.metal = np.zeros(n)
            self.w = np.zeros((n, len(bones)))
            self.sep = np.zeros(n)

    def _mix(self, h, s, k=1.0, line=None):
        """Bones and hair melt into each other. Colours do not: a new one begins
        where there is more of it than of what was there (`k`: how well it
        covers). `line`: a number of its own, for what is to have a line round it."""
        on, h1 = h > 0.5, h[:, None]
        self.col[on] = self.col[on] * (1 - k) + s.col * k
        self.mask[on] = self.mask[on] * (1 - k) + s.mask * k
        self.gloss[on] = s.gloss
        self.metal[on] = 1.0 if not callable(s.fur) and s.fur == METAL else 0.0
        if line is not None:
            self.sep[on] = line
        fur = s.fur(self.p) if callable(s.fur) else max(s.fur, 0.0)
        self.fur = self.fur * (1 - h) + fur * h
        if s.w:
            w = np.zeros_like(self.w)
            for b, v in s.w.items():
                w[:, self.bones.index(b)] += v(self.p) if callable(v) else v
            w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
            self.w = self.w * (1 - h1) + w * h1

    def add(self, d, k=0.05, skin=None, hard=0.0, line=0):
        """Unite with a solid; `k`: how far they melt together. `hard`
        sharpens the change of bones (0 melts it as wide as the shape)."""
        if self.d is None:
            self.d = d
            if self.props:
                self._mix(np.ones(len(d)), skin, line=line)
            return
        raw = np.clip(0.5 + 0.5 * (self.d - d) / k, 0, 1)
        self.d = self.d * (1 - raw) + d * raw - k * raw * (1 - raw)
        if self.props and skin is not None:
            h = raw if hard <= 0 else step(0.5 - 0.5 * (1 - hard), 0.5 + 0.5 * (1 - hard) + 1e-6, raw)
            self._mix(h, skin, line=line)

    def cut(self, d, k=0.03, skin=None, line=None):
        raw = np.clip(0.5 - 0.5 * (self.d + d) / k, 0, 1)
        self.d = self.d * (1 - raw) - d * raw + k * raw * (1 - raw)
        if self.props and skin is not None:
            self._mix(step(0.25, 0.75, raw), skin, line=line)

    def paint(self, amount, skin, keep_w=True, k=1.0, line=None):
        """Colours the surface where `amount` (0..1) is more than a half; `k`: how well it covers."""
        if self.props:
            w = self.w
            self._mix(np.clip(amount, 0, 1), skin, k, line)
            if keep_w:
                self.w = w

    def setfur(self, amount, value):
        if self.props:
            a = np.clip(amount, 0, 1)
            self.fur = self.fur * (1 - a) + value * a

    def sway(self, bone, amount):
        """Gives `amount` (0..1) of the surface over to a bone."""
        if self.props:
            a = np.clip(amount, 0, 1)[:, None]
            w = np.zeros_like(self.w); w[:, self.bones.index(bone)] = 1
            self.w = self.w * (1 - a) + w * a
