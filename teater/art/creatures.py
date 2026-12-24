"""The cast. Each function returns what build.make() needs: a skeleton, the
solids and a few numbers the game reads (where the eyes sit, how big it is).

Units are metres on the stage; most are about one and a half high.
x: its left hand side is +x seen from the front, y up, z toward the house.
Limbs rest straight along an axis (arms along x, legs and tentacles down,
tongues forward), so the game can stretch a bone along it like rubber.
"""
import numpy as np
from sdf import *

SKIN, BONE = '#ffffff', '#f6e7c8'
MOUTH, TONGUE = '#5b0f22', '#f2607a'
P1, P2, P3 = (1, 0, 0), (0, 1, 0), (0, 0, 1)
METAL = -1.0


def along(p, pts):
    best, out = None, None
    for i in range(len(pts) - 1):
        a, b = A(*pts[i]), A(*pts[i + 1])
        ba = b - a
        h = np.clip(((p - a) @ ba) / (ba @ ba), 0, 1)
        d = ln(p - a - h[..., None] * ba)
        if best is None:
            best, out = d, i + h
        else:
            m = d < best
            best = np.where(m, d, best); out = np.where(m, i + h, out)
    return out


def curve(pts, rs, n=5):
    """Rounds a string of joints off (Catmull-Rom) with its thicknesses."""
    P = np.array([list(q) + [r] for q, r in zip(pts, rs)], float)
    E = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(E) - 2):
        for j in range(n):
            t = j / n
            a, b, c, d = E[i - 1], E[i], E[i + 1], E[i + 2]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1])
    out = np.array(out)
    return [tuple(q[:3]) for q in out], [max(float(q[3]), 0.006) for q in out]


def limb(names, pts, soft=0.3):
    n = len(names)

    def of(i):
        def w(p):
            s = along(p, pts)
            lo = step(i - soft, i + soft, s) if i > 0 else np.ones(len(p))
            hi = 1 - step(i + 1 - soft, i + 1 + soft, s) if i < n - 1 else np.ones(len(p))
            return lo * hi + 1e-6
        return w
    return {names[i]: of(i) for i in range(n)}


def side(name, s):
    return name + ('L' if s > 0 else 'R')


def other(skin, end, on):
    """What has a colour of its own has a line round it too: the glove, not the bare hand."""
    return on if np.allclose(skin.mask, end.mask) and np.allclose(skin.col, end.col) else on + 1


def arm(f, s, sh, L1, L2, r, skin, hand, palm=0.1, fingers=3, k=0.09, spread=27, fl=0.13, thumb=True, pair='', on=0):
    """Straight out to the side; a mitten hand with stubby fingers. `pair`: for whoever has more than two;
    `on`: the number of what it grows on, for the lines (see sdf.py)."""
    end = other(skin, hand, on)
    x, y, z = sh
    a, b, c = (x * s, y, z), ((x + L1) * s, y, z), ((x + L1 + L2) * s, y, z)
    n = [side('armA' + pair, s), side('armB' + pair, s), side('hand' + pair, s)]
    w = limb(n, [a, b, c, ((x + L1 + L2 + palm * 1.9) * s, y, z)], 0.28)
    skin.w = w; hand.w = w
    f.add(chain(f.p, [a, b, c], [r * 1.2, r * 0.95, r * 0.9], 0.05), k, skin, line=on)
    o = A((x + L1 + L2 + palm * 0.75) * s, y, z)
    f.add(ell(f.p, o, (palm * 1.05, palm, palm * 0.8)), 0.05, hand, line=end)
    for i in range(fingers):
        t = np.radians((i - (fingers - 1) / 2) * spread)
        v = A(np.cos(t) * s, np.sin(t), 0)
        b0 = o + v * palm * 0.7
        f.add(cone(f.p, b0, b0 + v * fl, palm * 0.46, palm * 0.40), 0.03, hand, line=end)
    if thumb:
        v = A(0.35 * s, 0.55, 0.75); v = v / np.linalg.norm(v)
        f.add(cone(f.p, o + v * palm * 0.5, o + v * (palm * 0.5 + fl * 0.75), palm * 0.44, palm * 0.40), 0.03, hand, line=end)


def arm_bones(sh, L1, L2, pair=''):
    out = []
    for s in (1, -1):
        for nm, x in (('armA', sh[0]), ('armB', sh[0] + L1), ('hand', sh[0] + L1 + L2)):
            out.append((side(nm + pair, s), 'body', (x * s, sh[1], sh[2])))
    return out


def leg(f, s, hip, L1, L2, r, skin, foot, size=(0.15, 0.1, 0.22), k=0.1, toes=3, on=0):
    x, y, z = hip; end = other(skin, foot, on)
    a, b, c = (x * s, y, z), (x * s, y - L1, z), (x * s, y - L1 - L2, z)
    w = limb([side('legA', s), side('legB', s), side('foot', s)], [a, b, c, (x * s, c[1] - size[1] * .6, z + size[2])], 0.28)
    skin.w = w; foot.w = w
    f.add(chain(f.p, [a, b, c], [r * 1.25, r, r * 0.95], 0.05), k, skin, line=on)
    q = (c[0] * 1.03, c[1] - size[1] * 0.35, z + size[2] * 0.45)
    f.add(np.maximum(ell(f.p, q, size), -(f.p[..., 1] - (q[1] - size[1] * 0.72))), 0.05, foot, line=end)
    for i in range(toes):
        dx = (i - (toes - 1) / 2) * size[0] * 0.72
        f.add(sphere(f.p, (q[0] + dx, q[1] - size[1] * 0.18, q[2] + size[2] * (0.92 - 0.16 * abs(i - (toes - 1) / 2))), size[0] * 0.40), 0.03, foot, line=end)


def leg_bones(hip, L1, L2):
    out = []
    for s in (1, -1):
        for nm, y in (('legA', hip[1]), ('legB', hip[1] - L1), ('foot', hip[1] - L1 - L2)):
            out.append((side(nm, s), 'body', (hip[0] * s, y, hip[2])))
    return out


def smile(p, y, z, w, h, d, bend):
    q = p.copy()
    q[..., 1] = q[..., 1] - bend * q[..., 0] ** 2
    return ell(q, (0, y, z), (w, h, d))


def split_head(y, bend=0.5, soft=0.11):
    """The upper half of the face tips back when the mouth opens."""
    a = lambda q: step(y - soft, y + soft, q[:, 1] - bend * q[:, 0] ** 2)
    return {'head': lambda q: a(q) + 1e-6, 'body': lambda q: 1 - a(q) + 1e-6}


def open_mouth(f, my, mz, w, h, d, bend, front=0.15, lipcol=P3, puff=0.04, lipx=None, lipz=None):
    """Lips, the hole, and the weights that let it talk."""
    p = f.p
    cav = smile(p, my, mz, w, h, d, bend)
    f.d = f.d - puff * np.exp(-(cav / 0.07) ** 2) * step(front - 0.1, front, p[..., 2])
    f.setfur(np.exp(-(cav / 0.075) ** 4) * step(front, front + 0.15, p[..., 2]), 0.0)
    f.paint(np.exp(-(cav / 0.045) ** 4) * step(front, front + 0.15, p[..., 2]), Skin(SKIN, mask=lipcol, fur=0, gloss=0.0))
    f.sway('jaw', (1 - step(0.02, 0.24, cav)) * (1 - step(-0.05, 0.05, p[..., 1] - my - bend * p[..., 0] ** 2)) * step(0.0, 0.25, p[..., 2]))
    lx = lipx or w; ly = my + bend * lx * lx
    lz = lipz if lipz is not None else mz * 0.85
    for s in (1, -1):
        f.sway(side('lip', s), 0.85 * np.exp(-(ln(p - A(lx * s, ly, lz)) / (0.36 * w)) ** 2))
    f.cut(cav, 0.02, Skin(MOUTH, fur=0, gloss=0.0))
    return cav


def mouth_bones(my, w, bend, lz, t0, t1, ty):
    ly = my + bend * w * w
    zm = (t0 + t1) / 2
    return [('jaw', 'body', (0, my + 0.1, t0 - 0.12)), ('tongueA', 'jaw', (0, ty, t0)), ('tongueB', 'jaw', (0, ty, zm)),
            ('tongueC', 'jaw', (0, ty, t1)), ('lipL', 'body', (w, ly, lz)), ('lipR', 'body', (-w, ly, lz))]


def near_mouth(my, mz, w, h, bend, extra=()):
    """Where to spend triangles: round the mouth and on the hands."""
    def k(p):
        c = smile(p, my, mz, w, h, 0.4, bend)
        a = 0.9 * np.exp(-(c / 0.07) ** 2)
        for (q, r) in extra:
            a = np.maximum(a, 0.7 * (1 - step(r * 0.8, r, ln(p - A(*q)))))
        return a
    return k


def sockets(f, eyes, col='#3a1420', fuzz=0.12):
    for (x, y, z, r) in eyes:
        d = sphere(f.p, (x, y, z), r)
        f.setfur(1 - step(0, r * 0.35, d), fuzz)
        f.cut(sphere(f.p, (x, y, z), r * 0.97), 0.03, Skin(col, fur=0, gloss=0.4))


def tongue_part(y, z0, z1, r, flat=0.55, col=TONGUE):
    def fn(f):
        q = f.p.copy(); q[..., 1] = y + (q[..., 1] - y) / flat
        zm = (z0 + z1) / 2
        w = {'tongueA': lambda p: 1 - step(z0 + (zm - z0) * .4, zm, p[:, 2]) + 1e-6,
             'tongueB': lambda p: step(z0 + (zm - z0) * .4, zm, p[:, 2]) * (1 - step(zm + (z1 - zm) * .4, z1, p[:, 2])) + 1e-6,
             'tongueC': lambda p: step(zm + (z1 - zm) * .4, z1, p[:, 2]) + 1e-6}
        d = cone(q, (0, y, z0), (0, y, z1), r * 0.85, r) * flat
        d = d + 0.016 * np.exp(-(f.p[..., 0] / 0.022) ** 2) * step(y - 0.02, y + 0.03, f.p[..., 1])
        f.add(d, 0.02, Skin(col, fur=0, gloss=0.85, w=w))
    return {'fn': fn, 'lo': (-r - .05, y - r * flat - .06, z0 - r - .04), 'hi': (r + .05, y + r * flat + .06, z1 + r + .05), 'res': 44, 'tris': 240}


def teeth_part(items, col='#fff7e4', per=64):
    """items: (x, y, z, width, height, bone, pointed 0..1); height < 0 points up."""
    def fn(f):
        for (x, y, z, w, h, b, pt) in items:
            f.add(cone(f.p, (x, y, z), (x, y - h, z + 0.01), w, w * (1 - 0.72 * pt)), 0.004, Skin(col, gloss=0.8, w={b: 1}))
    I = np.array([[i[0], i[1], i[2], i[3], i[1] - i[4]] for i in items]); m = I[:, 3].max() + 0.03
    lo = (I[:, 0].min() - m, min(I[:, 1].min(), I[:, 4].min()) - m, I[:, 2].min() - m)
    hi = (I[:, 0].max() + m, max(I[:, 1].max(), I[:, 4].max()) + m, I[:, 2].max() + m)
    return {'fn': fn, 'lo': lo, 'hi': hi, 'res': 96, 'tris': per * len(items)}


def horn_part(path, rs, bone, col=BONE, tip='#c98f4e', rings=True, tris=760, gloss=0.55, mask=None, tmask=None):
    """One horn's centre line on the +x side; mirrored. bone(s) names its bone."""
    def fn(f):
        for s in (1, -1):
            pts, rr = curve([(q[0] * s, q[1], q[2]) for q in path], rs)
            d = chain(f.p, pts, rr, 0.03)
            t = along(f.p, pts) / (len(pts) - 1)
            if rings:
                d = d + 0.006 * np.sin(t * 34) * (1 - t)
            f.add(d, 0.004, Skin(col, mask=mask or (0, 0, 0), gloss=gloss, w={bone(s): 1}))
            f.paint(step(0.35, 0.95, t) * (np.sign(f.p[..., 0]) == s), Skin(tip, mask=tmask or (0, 0, 0), gloss=gloss))
    P = np.array(path); r = max(rs) + .03
    return {'fn': fn, 'lo': (-P[:, 0].max() - r, P[:, 1].min() - r, P[:, 2].min() - r), 'hi': (P[:, 0].max() + r, P[:, 1].max() + r, P[:, 2].max() + r), 'res': 128, 'tris': tris}


def base(yb=-0.1, head=(0, -0.04, -0.12)):
    return [('root', None, (0, 0, 0)), ('body', 'root', (0, yb, 0)), ('head', 'body', head)]


def pear(p, *es, k=0.25):
    d = ell(p, *es[0])
    for e in es[1:]:
        d = smin(d, ell(p, *e), k)[0]
    return d


# ---------------------------------------------------------------- Lodden: the furry one, a ball that is mostly smile

def lodden():
    sh, L1, L2 = (0.46, 0.02, 0.02), 0.25, 0.23
    hip, l1, l2 = (0.25, -0.48, 0.03), 0.19, 0.17
    my, mz, mw, mh, b = -0.10, 0.40, 0.36, 0.165, 0.85
    eyes = [(0.172, 0.27, 0.40, 0.178), (-0.172, 0.27, 0.40, 0.178)]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.10, 0.0), (0.62, 0.52, 0.54)), ((0, 0.22, 0.0), (0.52, 0.46, 0.46)))
        d = smin(d, ell(p, (0, 0.40, 0.30), (0.32, 0.12, 0.16)), 0.14)[0]
        for s in (1, -1):
            d = smin(d, sphere(p, (0.36 * s, 0.00, 0.34), 0.13), 0.16)[0]
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=split_head(-0.02, 0.55)))
        belly = 1 - step(0.75, 1.05, ln((p - A(0, -0.34, 0.5)) / A(0.40, 0.34, 0.5)))
        f.paint(belly, Skin(SKIN, mask=P2, fur=0.75, gloss=0.15))
        f.setfur(1 - step(0.7, 1.25, ln((p - A(0, 0.08, 0.5)) / A(0.46, 0.34, 0.4))), 0.42)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.085, Skin(SKIN, mask=P1, fur=0.75, gloss=0.15), Skin(SKIN, mask=P3, fur=0.10, gloss=0.35), palm=0.105)
            leg(f, s, hip, l1, l2, 0.10, Skin(SKIN, mask=P1, fur=0.7, gloss=0.15), Skin(SKIN, mask=P3, fur=0.10, gloss=0.35), size=(0.155, 0.105, 0.21))
        f.add(cone(p, (0, -0.28, -0.46), (0, -0.28, -0.74), 0.09, 0.10), 0.08, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w={'tail': 1}))
        open_mouth(f, my, mz, mw, mh, 0.33, b)
        sockets(f, eyes)

    def nose(f):
        f.add(ell(f.p, (0, 0.105, 0.575), (0.075, 0.055, 0.055)), 0.02, Skin(SKIN, mask=P3, gloss=0.9, w={'head': 1}))

    hands = [((1.02 * s, 0.02, 0.02), 0.26) for s in (1, -1)]
    bones = base() + mouth_bones(my, mw, b, 0.34, 0.10, 0.42, my - .085) + \
        [('earL', 'head', (0.24, 0.52, 0.02)), ('earR', 'head', (-0.24, 0.52, 0.02)), ('tail', 'body', (0, -0.28, -0.42))] + \
        arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.42, -1.10, -0.95), 'hi': (1.42, 0.80, 0.80), 'res': 170, 'tris': 6200, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': nose, 'lo': (-.12, .02, .48), 'hi': (.12, .2, .68), 'res': 24, 'tris': 120},
        tongue_part(my - 0.085, 0.10, 0.42, 0.155),
        teeth_part([(0.10 * s, my + 0.135, 0.545, 0.045, 0.075, 'head', 0.1) for s in (1, -1)]),
        horn_part([(0.24, 0.52, 0.02), (0.33, 0.66, 0.02), (0.36, 0.80, 0.05), (0.31, 0.92, 0.10)], [0.085, 0.07, 0.045, 0.014], lambda s: side('ear', s)),
    ], 'extras': {'eyes': eyes, 'brow': [0.172, 0.50, 0.50, 0.135, 0.045], 'top': 0.66, 'radius': 0.62, 'fur': 0.115, 'foot': -0.95}}


# ---------------------------------------------------------------- Klumpen: big, slow, in heart-patterned pants

def klump():
    sh, L1, L2 = (0.58, 0.10, 0.02), 0.28, 0.27
    hip, l1, l2 = (0.32, -0.66, 0.02), 0.17, 0.15
    my, mz, mw, mh, b = 0.12, 0.40, 0.30, 0.11, 0.35
    eyes = [(0.135, 0.42, 0.33, 0.125), (-0.135, 0.42, 0.33, 0.125)]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.34, 0.03), (0.80, 0.60, 0.68)), ((0, 0.06, 0.02), (0.60, 0.46, 0.50)), ((0, 0.44, 0.0), (0.36, 0.34, 0.35)), k=0.22)
        d = smin(d, ell(p, (0, 0.02, 0.38), (0.36, 0.20, 0.20)), 0.12)[0]                # jaw, jutting out
        d = smin(d, ell(p, (0, 0.58, 0.24), (0.30, 0.085, 0.13)), 0.08)[0]               # heavy brow
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.30, gloss=0.35, w=split_head(0.16, 0.3, 0.09)))
        # Warts.
        for (x, y, z, r) in [(0.42, 0.22, 0.30, .05), (-0.50, 0.05, 0.30, .06), (0.60, -0.05, 0.36, .045), (-0.30, 0.66, 0.10, .05), (0.66, -0.28, 0.32, .05), (-0.70, -0.20, 0.25, .05)]:
            f.add(sphere(p, (x, y, z), r), 0.05, None)
        # The pants: a swelling with a waistband.
        pants = step(-0.50, -0.53, p[..., 1] + 0.05 * p[..., 2])
        f.d = f.d - 0.03 * pants
        f.paint(pants, Skin(SKIN, mask=P2, fur=0, gloss=0.1))
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.125, Skin(SKIN, mask=P1, fur=0.30, gloss=0.35), Skin(SKIN, mask=P1, fur=0.0, gloss=0.4), palm=0.15, fingers=3, fl=0.13, spread=30, k=0.14)
            leg(f, s, hip, l1, l2, 0.155, Skin(SKIN, mask=P2, fur=0, gloss=0.1), Skin(SKIN, mask=P1, fur=0, gloss=0.4), size=(0.20, 0.13, 0.27), k=0.12)
        for s in (1, -1):                                                                  # ears
            f.add(sphere(p, (0.39 * s, 0.52, -0.04), 0.085), 0.05, Skin(SKIN, mask=P1, fur=0.0, gloss=0.4, w={side('ear', s): 1}))
        open_mouth(f, my, mz, mw, mh, 0.30, b, front=0.2, lipcol=P1, puff=0.05)
        sockets(f, eyes)

    def band(f):
        p = f.p
        d = pear(p, ((0, -0.34, 0.03), (0.80, 0.60, 0.68)), ((0, 0.06, 0.02), (0.60, 0.46, 0.50)), ((0, 0.44, 0.0), (0.36, 0.34, 0.35)), k=0.22)
        y = np.abs(p[..., 1] + 0.05 * p[..., 2] + 0.50) - 0.042
        f.add(np.maximum(np.abs(d - 0.038) - 0.022, y) - 0.008 - 0.004 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 60), 0.01, Skin(SKIN, mask=P3, gloss=0.25, w={'body': 1}))

    def nose(f):
        f.add(ell(f.p, (0, 0.30, 0.45), (0.12, 0.085, 0.10)), 0.02, Skin(SKIN, mask=P1, gloss=0.6, w={'head': 1}))
        for s in (1, -1):
            f.cut(sphere(f.p, (0.055 * s, 0.265, 0.545), 0.026), 0.01, Skin('#2a1020', gloss=0.2))

    def hair(f):
        for (x, z, h, c) in [(0.0, 0.0, 0.26, 0.10), (0.07, 0.02, 0.19, 0.16), (-0.07, 0.01, 0.20, -0.15)]:
            f.add(chain(f.p, [(x, 0.70, z), (x + c * .4, 0.70 + h * .6, z), (x + c * 1.4, 0.70 + h, z + .02), (x + c * 1.7, 0.70 + h * .86, z + .03)], [0.018, 0.016, 0.014, 0.012], 0.02), 0.01,
                  Skin('#3a2030', gloss=0.4, w={'hair': 1}))

    hands = [((1.30 * s, 0.10, 0.02), 0.34) for s in (1, -1)]
    bones = base(-0.3, (0, 0.12, -0.12)) + mouth_bones(my, mw, b, 0.42, 0.14, 0.40, my - .05) + \
        [('earL', 'head', (0.34, 0.46, -0.04)), ('earR', 'head', (-0.34, 0.46, -0.04)), ('hair', 'head', (0, 0.72, 0))] + \
        arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.75, -1.30, -0.85), 'hi': (1.75, 0.92, 0.92), 'res': 170, 'tris': 6400, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': nose, 'lo': (-.18, .18, .32), 'hi': (.18, .42, .60), 'res': 40, 'tris': 260},
        {'fn': band, 'lo': (-.95, -.66, -.85), 'hi': (.95, -.36, .90), 'res': 230, 'tris': 1100},
        {'fn': hair, 'lo': (-.36, .64, -.08), 'hi': (.36, 1.02, .12), 'res': 90, 'tris': 420},
        tongue_part(my - 0.05, 0.14, 0.40, 0.13, 0.4),
        teeth_part([(0.17 * s, my - 0.055, 0.60, 0.05, -0.13, 'jaw', 0.75) for s in (1, -1)] + [(0.05 * s, my - 0.075, 0.63, 0.036, -0.05, 'jaw', 0.2) for s in (1, -1)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.135, 0.575, 0.42, 0.13, 0.05], 'top': 0.78, 'radius': 0.80, 'fur': 0.05, 'foot': -1.10, 'hat': [0, 0.66, 0.0]}}


# ---------------------------------------------------------------- Prikken: tiny, one eye, never alone

def prikk():
    sh, L1, L2 = (0.27, -0.06, 0.02), 0.13, 0.12
    hip, l1, l2 = (0.12, -0.30, 0.02), 0.09, 0.08
    my, mz, mw, mh, b = -0.17, 0.24, 0.15, 0.062, 1.3
    eyes = [(0, 0.10, 0.20, 0.200)]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.08, 0), (0.34, 0.30, 0.31)), ((0, 0.12, 0), (0.29, 0.27, 0.27)), ((0, 0.34, -0.02), (0.13, 0.14, 0.13)), k=0.16)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.9, gloss=0.2, w=split_head(-0.12, 0.6, 0.06)))
        f.paint(1 - step(0.7, 1.05, ln((p - A(0, -0.24, 0.26)) / A(0.22, 0.16, 0.25))), Skin(SKIN, mask=P2, fur=0.6, gloss=0.2))
        f.setfur(1 - step(0.7, 1.2, ln((p - A(0, -0.08, 0.28)) / A(0.26, 0.24, 0.2))), 0.35)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.048, Skin(SKIN, mask=P1, fur=0.5, gloss=0.2), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), palm=0.06, fl=0.065, k=0.05)
            leg(f, s, hip, l1, l2, 0.055, Skin(SKIN, mask=P1, fur=0.5, gloss=0.2), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), size=(0.095, 0.06, 0.14), k=0.05)
        open_mouth(f, my, mz, mw, mh, 0.16, b, front=0.1, puff=0.018)
        sockets(f, eyes)

    def antenna(f):
        q = [(0, 0.42, 0), (0, 0.56, 0), (0, 0.68, 0.0)]
        f.add(chain(f.p, q, [0.02, 0.016, 0.014], 0.02), 0.01, Skin(SKIN, mask=P3, gloss=0.4, w={'hair': 1}))
        f.add(sphere(f.p, (0, 0.73, 0), 0.062), 0.01, Skin(SKIN, mask=P3, gloss=0.9, w={'hair': 1}))

    hands = [((0.60 * s, -0.06, 0.02), 0.16) for s in (1, -1)]
    bones = base(-0.06, (0, -0.10, -0.06)) + mouth_bones(my, mw, b, 0.28, 0.06, 0.22, my - .03) + [('hair', 'head', (0, 0.42, 0))] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-0.80, -0.60, -0.40), 'hi': (0.80, 0.52, 0.42), 'res': 150, 'tris': 4200, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': antenna, 'lo': (-.1, .38, -.1), 'hi': (.1, .82, .1), 'res': 60, 'tris': 220},
        tongue_part(my - 0.028, 0.05, 0.22, 0.07, 0.5),
        teeth_part([(0.0, my + 0.045, 0.335, 0.026, 0.035, 'head', 0.1)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.0, 0.345, 0.27, 0.13, 0.035], 'top': 0.46, 'radius': 0.34, 'fur': 0.06, 'foot': -0.52}}


# ---------------------------------------------------------------- Blekka: an octopus with ink to spare

def blekk():
    my, mz, mw, mh, b = -0.13, 0.42, 0.13, 0.10, 0.2
    eyes = [(0.225, 0.14, 0.42, 0.172), (-0.225, 0.14, 0.42, 0.172)]
    N, T = 6, []
    for i in range(N):
        a = np.radians(30 + i * 60)
        T.append((0.33 * np.sin(a), -0.34, 0.27 * np.cos(a), np.sin(a), np.cos(a)))
    ys = [-0.34, -0.56, -0.78, -1.00, -1.18]

    def body(f):
        p = f.p
        d = pear(p, ((0, 0.24, -0.03), (0.54, 0.50, 0.50)), ((0, -0.12, 0.02), (0.44, 0.30, 0.42)), k=0.18)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0, gloss=0.62, w={'head': lambda q: step(-0.22, 0.10, q[:, 1]) + 1e-6, 'body': lambda q: 1 - step(-0.22, 0.10, q[:, 1]) + 1e-6}))
        for i, (x, y, z, sx, sz) in enumerate(T):
            pts = [(x, yy, z) for yy in ys]
            sk = Skin(SKIN, mask=P1, fur=0, gloss=0.62, w=limb(['t%d%s' % (i, c) for c in 'ABCD'], pts, 0.32))
            f.add(chain(p, [(x, -0.24, z)] + pts, [0.15, 0.125, 0.105, 0.085, 0.062, 0.034], 0.05), 0.09, sk)
            if f.props or True:
                for j in range(9):                                                        # suckers down the inside
                    yy = -0.42 - j * 0.082
                    r = 0.052 - j * 0.0034
                    for q in (-1, 1):
                        c = (x - sx * (0.095 - j * 0.0062) + sz * q * r * .75, yy, z - sz * (0.095 - j * 0.0062) - sx * q * r * .75)
                        dd = sphere(p, c, r * 0.72)
                        near = np.abs(f.d - dd) < 0.05
                        f.add(np.where(near | (dd < 0.05), dd, 9.0), 0.012, Skin(SKIN, mask=P2, fur=0, gloss=0.6), hard=0.6)
        spots = 0
        for (x, y, z, r) in [(0.30, 0.52, 0.22, .10), (-0.10, 0.70, 0.12, .09), (-0.42, 0.44, 0.10, .11), (0.46, 0.24, -0.02, .08), (0.08, 0.62, 0.32, .055), (-0.30, 0.60, -0.20, .12), (0.24, 0.62, -0.18, .1)]:
            spots = np.maximum(spots, 1 - step(r * .85, r, ln(p - A(x, y, z) * 1.02)))
        f.paint(spots, Skin(SKIN, mask=P2, fur=0, gloss=0.62))
        # A mouth like a little funnel.
        f.add(torus(p, (0, my, 0.445), 0.10, 0.052), 0.05, Skin(SKIN, mask=P3, fur=0, gloss=0.7, w={'jaw': 1}))
        f.cut(ell(p, (0, my, 0.46), (0.085, 0.085, 0.16)), 0.02, Skin(MOUTH, gloss=0.7, w={'jaw': 1}))
        for (x, y, z, r) in eyes:
            f.add(sphere(p, (x, y, z - 0.085), r * 1.04), 0.10, Skin(SKIN, mask=P1, fur=0, gloss=0.62, w={'head': 1}))
        sockets(f, eyes)

    bones = base(-0.2, (0, -0.10, -0.05)) + [('jaw', 'body', (0, my, 0.42))]
    for i, (x, y, z, sx, sz) in enumerate(T):
        for c, yy in zip('ABCD', ys):
            bones.append(('t%d%s' % (i, c), 'body', (x, yy, z)))
    k = lambda p: np.maximum(0.8 * np.exp(-((ln(p - A(0, my, 0.46)) - 0.1) / 0.08) ** 2), 0.35 * step(-0.35, -0.45, p[:, 1]))
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-0.72, -1.26, -0.62), 'hi': (0.72, 0.82, 0.66), 'res': 210, 'tris': 9000, 'keep': k},
    ], 'extras': {'eyes': eyes, 'brow': [0.225, 0.375, 0.50, 0.12, 0.034], 'top': 0.74, 'radius': 0.56, 'fur': 0.0, 'foot': -0.95, 'tentacles': N}}


# ---------------------------------------------------------------- Flaksa: a ball of fluff that can fly, just about

def flaks():
    my, mz, mw, mh, b = -0.08, 0.27, 0.21, 0.095, 0.9
    hip, l1, l2 = (0.13, -0.30, 0.04), 0.10, 0.09
    eyes = [(0.135, 0.14, 0.25, 0.142), (-0.135, 0.14, 0.25, 0.142)]
    wx = [0.28, 0.66, 1.08]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.04, 0), (0.42, 0.38, 0.37)), ((0, 0.14, 0), (0.36, 0.32, 0.32)), k=0.16)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=split_head(-0.03, 0.6, 0.08)))
        f.paint(1 - step(0.7, 1.05, ln((p - A(0, -0.22, 0.32)) / A(0.27, 0.22, 0.32))), Skin(SKIN, mask=P2, fur=0.8, gloss=0.15))
        f.setfur(1 - step(0.7, 1.25, ln((p - A(0, 0.03, 0.34)) / A(0.33, 0.25, 0.28))), 0.35)
        for s in (1, -1):
            leg(f, s, hip, l1, l2, 0.05, Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), size=(0.10, 0.055, 0.15), k=0.05)
            e = [(0.20 * s, 0.32, 0.0), (0.30 * s, 0.50, -0.01), (0.38 * s, 0.72, -0.03)]     # tall ears
            f.add(chain(p, e, [0.12, 0.115, 0.03], 0.05), 0.07, Skin(SKIN, mask=P1, fur=0.6, gloss=0.15, w={side('ear', s): 1}))
            f.paint(1 - step(0.0, 0.035, chain(p, [(0.21 * s, 0.36, 0.12), (0.30 * s, 0.50, 0.11), (0.36 * s, 0.66, 0.04)], [0.05, 0.05, 0.01], 0.05)), Skin(SKIN, mask=P3, fur=0.0, gloss=0.3))
        open_mouth(f, my, mz, mw, mh, 0.22, b, front=0.1, puff=0.025)
        sockets(f, eyes)

    def wings(f):
        p = f.p
        for s in (1, -1):
            x = p[..., 0] * s; y = p[..., 1]; z = p[..., 2]
            u = np.clip((x - wx[0]) / (1.24 - wx[0]), 0, 1)
            top = 0.10 + 0.30 * np.sin(u * 2.0) - 0.16 * u ** 3
            low = -0.20 + 0.10 * u + 0.12 * np.abs(np.sin(u * np.pi * 3.0)) ** 0.7 - 0.16 * (1 - u) * u + 0.30 * step(0.86, 1.0, u)
            dy = np.maximum(y - top, low - y)
            dx = np.maximum(wx[0] - 0.12 - x, x - 1.24)
            d = np.maximum(np.maximum(dy * 0.75, dx), np.abs(z + 0.05 + 0.05 * np.sin(u * 3)) - 0.014)
            w = {side('wingA', s): lambda q, s=s: 1 - step(wx[1] - .14, wx[1] + .14, q[:, 0] * s) + 1e-6, side('wingB', s): lambda q, s=s: step(wx[1] - .14, wx[1] + .14, q[:, 0] * s) + 1e-6}
            f.add(d - 0.006, 0.006, Skin(SKIN, mask=P3, fur=0, gloss=0.45, w=w))
            zz = -0.05
            bone = [(0.24, 0.08), (0.56, 0.36), (0.90, 0.38), (1.22, 0.20)]
            f.add(chain(p, [(q[0] * s, q[1], zz) for q in bone], [0.045, 0.038, 0.03, 0.018], 0.03), 0.02, Skin(SKIN, mask=P1, fur=0, gloss=0.4, w=w))
            for (a, c) in [((0.56, 0.36), (0.56, -0.10)), ((0.90, 0.38), (0.84, -0.06)), ((0.90, 0.38), (1.10, 0.02))]:
                f.add(cone(p, (a[0] * s, a[1], zz), (c[0] * s, c[1], zz), 0.022, 0.012), 0.02, Skin(SKIN, mask=P1, fur=0, gloss=0.4, w=w))

    bones = base(-0.04, (0, -0.02, -0.08)) + mouth_bones(my, mw, b, 0.28, 0.06, 0.26, my - .045) + \
        [('earL', 'head', (0.20, 0.32, 0)), ('earR', 'head', (-0.20, 0.32, 0))] + \
        [(side('wing' + c, s), 'body', (x * s, 0.06, -0.05)) for s in (1, -1) for c, x in (('A', 0.24), ('B', wx[1]))] + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-0.62, -0.66, -0.50), 'hi': (0.62, 0.84, 0.52), 'res': 140, 'tris': 4600, 'keep': near_mouth(my, mz, mw, mh, b)},
        {'fn': wings, 'lo': (-1.32, -.34, -.18), 'hi': (1.32, .50, .08), 'res': 260, 'tris': 1500},
        tongue_part(my - 0.045, 0.06, 0.26, 0.09, 0.5),
        teeth_part([(0.09 * s, my + 0.075, 0.375, 0.030, 0.085, 'head', 0.85) for s in (1, -1)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.135, 0.31, 0.33, 0.10, 0.034], 'top': 0.46, 'radius': 0.42, 'fur': 0.085, 'foot': -0.54}}


# ---------------------------------------------------------------- Geleo: wobbles, and there is a spoon in it

def gele():
    my, mz, mw, mh, b = -0.14, 0.40, 0.27, 0.13, 0.8
    eyes = [(0.17, 0.17, 0.40, 0.150), (-0.17, 0.17, 0.40, 0.150)]

    def body(f):
        p = f.p.copy()
        t = np.clip((p[..., 1] + 0.55) / 1.15, 0, 1)
        q = p.copy(); sc = 1.0 + 0.24 * (1 - t) - 0.05 * t
        q[..., 0] = p[..., 0] / sc; q[..., 2] = p[..., 2] / sc
        d = box(q, (0, 0, 0), (0.50, 0.55, 0.46), 0.22)
        d = d + 0.018 * np.sin(np.arctan2(p[..., 2], p[..., 0]) * 8) * step(0.1, -0.4, p[..., 1])
        up = {'head': lambda q: step(-0.20, 0.30, q[:, 1]) + 1e-6, 'body': lambda q: 1 - step(-0.20, 0.30, q[:, 1]) + 1e-6}
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0, gloss=0.9, w=up))
        for (x, z, l, r) in [(0.38, 0.30, .20, .09), (-0.30, 0.36, .28, .08), (0.02, 0.44, .13, .075), (-0.50, -0.05, .22, .09), (0.52, -0.12, .16, .08), (0.1, -0.46, .24, .09)]:   # drips
            f.add(cone(p, (x, -0.42, z), (x, -0.50 - l, z), r * 1.1, r * 0.7), 0.10, Skin(SKIN, mask=P1, fur=0, gloss=0.9, w={'drip': 1}))
        open_mouth(f, my, mz, mw, mh, 0.22, b, front=0.2, lipcol=P1, puff=0.03)
        for (x, y, z, r) in eyes:
            f.cut(sphere(p, (x, y, z), r * 0.97), 0.03, Skin(SKIN, mask=P1, gloss=0.9))

    bones = base(-0.2, (0, -0.10, 0)) + mouth_bones(my, mw, b, 0.44, 0.16, 0.40, my - .06) + [('drip', 'body', (0, -0.50, 0))]
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-0.80, -0.95, -0.74), 'hi': (0.80, 0.68, 0.74), 'res': 120, 'tris': 4200, 'keep': near_mouth(my, mz, mw, mh, b)},
        tongue_part(my - 0.06, 0.14, 0.40, 0.12, 0.5),
        teeth_part([(0.08 * s, my + 0.10, 0.50, 0.034, 0.05, 'head', 0.1) for s in (1, -1)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.17, 0.375, 0.47, 0.11, 0.034], 'top': 0.56, 'radius': 0.60, 'fur': 0.0, 'foot': -0.62, 'jelly': 1}}


# ---------------------------------------------------------------- Abra: a magician, or so he says

def abra():
    sh, L1, L2 = (0.27, 0.10, 0.0), 0.30, 0.30
    hip, l1, l2 = (0.13, -0.60, 0.0), 0.17, 0.16
    my, mz, mw, mh, b = 0.13, 0.25, 0.16, 0.06, 0.9
    eyes = [(0.115, 0.42, 0.215, 0.118), (-0.115, 0.42, 0.215, 0.118)]

    def body(f):
        p = f.p
        d = pear(p, ((0, 0.34, 0.0), (0.31, 0.34, 0.29)), ((0, -0.05, 0.0), (0.26, 0.36, 0.23)), ((0, -0.42, 0.0), (0.33, 0.30, 0.29)), k=0.16)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.35, gloss=0.3, w=split_head(0.18, 0.6, 0.07)))
        shirt = step(-0.02, -0.05, p[..., 1])                                                # a tail coat and a white front
        f.d = f.d - 0.022 * shirt
        f.paint(shirt, Skin('#241a35', fur=0, gloss=0.25), line=1)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.058, Skin('#241a35', fur=0, gloss=0.25), Skin('#fffaf2', fur=0, gloss=0.15), palm=0.095, fingers=3, fl=0.13, on=1)
            leg(f, s, hip, l1, l2, 0.07, Skin('#241a35', fur=0, gloss=0.25), Skin('#120c1c', fur=0, gloss=0.95), size=(0.10, 0.075, 0.23), toes=0, on=1)
        open_mouth(f, my, mz, mw, mh, 0.16, b, front=0.1, lipcol=P1, puff=0.015)
        sockets(f, eyes)

    def shirt(f):
        p = f.p
        d = pear(p, ((0, 0.34, 0.0), (0.31, 0.34, 0.29)), ((0, -0.05, 0.0), (0.26, 0.36, 0.23)), ((0, -0.42, 0.0), (0.33, 0.30, 0.29)), k=0.16)
        w = 0.05 + 0.15 * step(-0.56, -0.02, p[..., 1])
        reg = np.maximum(np.maximum(np.abs(p[..., 0]) - w, -0.52 - p[..., 1]), np.maximum(p[..., 1] - 0.05, 0.02 - p[..., 2]))
        f.add(np.maximum(np.abs(d - 0.028) - 0.006, reg * 0.8) - 0.004, 0.01, Skin('#fff6ec', gloss=0.2, w={'body': 1}))
        for y in (-0.16, -0.29, -0.42):
            z = 0.262 + 0.055 * step(-0.1, -0.4, y)
            f.add(sphere(p, (0, y, z), 0.027), 0.006, Skin('#ffc93c', fur=METAL, gloss=0.85, w={'body': 1}), hard=0.9, line=1)

    def extra(f):                                                                            # bow tie, nose, moustache, hat
        p = f.p
        for s in (1, -1):
            f.add(cone(p, (0.03 * s, 0.0, 0.26), (0.13 * s, 0.0, 0.25), 0.028, 0.066) , 0.01, Skin(SKIN, mask=P3, gloss=0.5, w={'body': 1}))
        f.add(sphere(p, (0, 0.0, 0.275), 0.036), 0.006, Skin(SKIN, mask=P3, gloss=0.5, w={'body': 1}), line=1)
        f.add(ell(p, (0, 0.265, 0.30), (0.062, 0.075, 0.10)), 0.01, Skin(SKIN, mask=P1, gloss=0.6, w={'head': 1}))
        for s in (1, -1):
            f.add(chain(p, [(0.02 * s, 0.205, 0.335), (0.12 * s, 0.185, 0.32), (0.22 * s, 0.215, 0.27), (0.25 * s, 0.285, 0.25), (0.20 * s, 0.305, 0.27)], [0.034, 0.034, 0.022, 0.014, 0.010], 0.02), 0.01, Skin('#1b1226', gloss=0.6, w={side('lip', s): 1}))
        h = {'hat': 1}
        f.add(cyl(p, (0, 0.66, -0.01), 0.40, 0.018, 0.016), 0.01, Skin('#1b1226', gloss=0.55, w=h))
        f.add(cyl(p, (0, 0.88, -0.01), 0.225, 0.22, 0.03, r2=0.265), 0.03, Skin('#1b1226', gloss=0.55, w=h))

    def cape(f):
        p = f.p
        r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); a = np.arctan2(p[..., 0], -p[..., 2])
        t = np.clip((0.06 - p[..., 1]) / 0.98, 0, 1)
        R = 0.24 + 0.36 * t ** 0.8 + 0.032 * np.sin(a * 7) * t
        d = np.maximum(np.maximum(np.abs(r - R) * 0.8 - 0.010, np.abs(a) - 1.75 + 0.1 * t), np.maximum(p[..., 1] - 0.10 - 0.10 * np.exp(-(np.abs(a) - 1.4) ** 2 / .1), -p[..., 1] - 0.92))
        w = {'capeA': lambda q: 1 - step(-0.42, -0.30, -q[:, 1] * -1) + 1e-6, 'capeB': lambda q: step(-0.30, -0.42, q[:, 1]) + 1e-6}
        w = {'capeA': lambda q: step(-0.50, -0.25, q[:, 1]) + 1e-6, 'capeB': lambda q: 1 - step(-0.50, -0.25, q[:, 1]) + 1e-6}
        f.add(d - 0.004, 0.01, Skin('#2a1c4a', gloss=0.35, w=w))
        f.paint(step(R + 0.002, R - 0.004, r), Skin(SKIN, mask=P3, gloss=0.45))

    hands = [((1.02 * s, 0.10, 0.0), 0.24) for s in (1, -1)]
    bones = base(-0.25, (0, 0.14, -0.06)) + mouth_bones(my, mw, b, 0.27, 0.06, 0.24, my - .025) + \
        [('hat', 'head', (0, 0.66, 0)), ('capeA', 'body', (0, 0.05, -0.20)), ('capeB', 'body', (0, -0.38, -0.40))] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.32, -1.10, -0.42), 'hi': (1.32, 0.74, 0.46), 'res': 190, 'tris': 5600, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': extra, 'lo': (-.44, -.10, -.44), 'hi': (.44, 1.14, .44), 'res': 150, 'tris': 1700},
        {'fn': shirt, 'lo': (-.26, -.60, .0), 'hi': (.26, .12, .40), 'res': 90, 'tris': 900},
        {'fn': lambda f: f.add(cyl(f.p, (0, 0.725, -0.01), 0.242, 0.042, 0.01, r2=0.247), 0.01, Skin(SKIN, mask=P3, gloss=0.45, w={'hat': 1})), 'lo': (-.3, .66, -.3), 'hi': (.3, .80, .3), 'res': 90, 'tris': 360},
        {'fn': cape, 'lo': (-.70, -.98, -.70), 'hi': (.70, .26, .50), 'res': 150, 'tris': 1500},
        tongue_part(my - 0.028, 0.06, 0.24, 0.07, 0.45),
        teeth_part([(0.0, my + 0.045, 0.30, 0.026, 0.03, 'head', 0.0)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.115, 0.575, 0.27, 0.09, 0.028], 'top': 0.68, 'radius': 0.44, 'fur': 0.045, 'foot': -1.0}}


# ---------------------------------------------------------------- Slenga: all arms, and a very good catch

def slenga():
    sh, L1, L2 = (0.34, 0.16, 0.0), 0.52, 0.52
    hip, l1, l2 = (0.19, -0.42, 0.02), 0.15, 0.13
    my, mz, mw, mh, b = -0.06, 0.40, 0.29, 0.115, 0.75
    eyes = [(0.13, 0.30, 0.34, 0.135), (-0.13, 0.30, 0.34, 0.135)]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.20, 0), (0.42, 0.38, 0.36)), ((0, 0.18, 0.02), (0.44, 0.38, 0.38)), k=0.16)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=split_head(-0.02, 0.45, 0.09)))
        f.add(ell(p, (0, -0.02, 0.33), (0.34, 0.21, 0.20)), 0.10, Skin(SKIN, mask=P2, fur=0.0, gloss=0.3, w=split_head(-0.02, 0.45, 0.09)), hard=0.5)   # muzzle
        f.paint(1 - step(0.85, 1.05, ln((p - A(0, 0.28, 0.42)) / A(0.33, 0.21, 0.25))), Skin(SKIN, mask=P2, fur=0.0, gloss=0.3))
        f.paint(1 - step(0.75, 1.05, ln((p - A(0, -0.32, 0.36)) / A(0.26, 0.22, 0.3))), Skin(SKIN, mask=P2, fur=0.5, gloss=0.2))
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.075, Skin(SKIN, mask=P1, fur=0.8, gloss=0.15), Skin(SKIN, mask=P2, fur=0.0, gloss=0.3), palm=0.135, fingers=3, fl=0.17)
            leg(f, s, hip, l1, l2, 0.08, Skin(SKIN, mask=P1, fur=0.7, gloss=0.15), Skin(SKIN, mask=P2, fur=0.0, gloss=0.3), size=(0.13, 0.085, 0.21))
        pts = [(0, -0.30, -0.28), (0, -0.30, -0.52), (0, -0.30, -0.76), (0, -0.30, -0.98)]
        f.add(chain(p, pts, [0.06, 0.05, 0.05, 0.055], 0.04), 0.06, Skin(SKIN, mask=P1, fur=0.6, gloss=0.15, w=limb(['tail', 'tailB', 'tailC'], pts, 0.3)))
        open_mouth(f, my, mz, mw, mh, 0.26, b, front=0.2, lipcol=P2, puff=0.02)
        sockets(f, eyes)

    def ears(f):
        p = f.p
        for s in (1, -1):
            f.add(ell(p, (0.53 * s, 0.38, -0.02), (0.175, 0.185, 0.05)), 0.01, Skin(SKIN, mask=P1, fur=0.0, gloss=0.25, w={side('ear', s): 1}))
            f.add(ell(p, (0.54 * s, 0.38, 0.022), (0.115, 0.125, 0.03)), 0.02, Skin(SKIN, mask=P2, fur=0.0, gloss=0.3, w={side('ear', s): 1}), hard=0.8, line=1)

    def nose(f):
        f.add(ell(f.p, (0, 0.115, 0.505), (0.075, 0.045, 0.045)), 0.02, Skin(SKIN, mask=P3, gloss=0.8, w={'head': 1}))

    hands = [((1.52 * s, 0.16, 0.0), 0.32) for s in (1, -1)]
    bones = base(-0.15, (0, -0.02, -0.10)) + mouth_bones(my, mw, b, 0.42, 0.12, 0.42, my - .055) + \
        [('earL', 'head', (0.38, 0.32, 0)), ('earR', 'head', (-0.38, 0.32, 0)), ('tail', 'body', (0, -0.30, -0.28)), ('tailB', 'body', (0, -0.30, -0.52)), ('tailC', 'body', (0, -0.30, -0.76))] + \
        arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.95, -0.96, -1.12), 'hi': (1.95, 0.66, 0.72), 'res': 230, 'tris': 6600, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': nose, 'lo': (-.12, .04, .42), 'hi': (.12, .2, .60), 'res': 24, 'tris': 110},
        {'fn': ears, 'lo': (-.76, .15, -.12), 'hi': (.76, .61, .10), 'res': 170, 'tris': 900},
        tongue_part(my - 0.055, 0.12, 0.42, 0.125, 0.5),
        teeth_part([(x, my + 0.082 + 0.75 * x * x, 0.565 - 0.5 * x * x, 0.034, 0.035, 'head', 0.0) for x in (-0.165, -0.10, -0.034, 0.034, 0.10, 0.165)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.13, 0.475, 0.42, 0.12, 0.042], 'top': 0.56, 'radius': 0.48, 'fur': 0.095, 'foot': -0.76}}


# ---------------------------------------------------------------- Fru Dusk: floats in under her umbrella

def dusk():
    sh, L1, L2 = (0.33, 0.00, 0.02), 0.26, 0.25
    hip, l1, l2 = (0.14, -0.42, 0.0), 0.32, 0.31
    my, mz, mw, mh, b = 0.10, 0.36, 0.15, 0.06, 0.8
    eyes = [(0.125, 0.34, 0.30, 0.130), (-0.125, 0.34, 0.30, 0.130)]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.18, 0), (0.47, 0.36, 0.42)), ((0, 0.24, 0.02), (0.36, 0.34, 0.34)), k=0.16)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=split_head(0.12, 0.6, 0.08)))
        f.setfur(1 - step(0.75, 1.2, ln((p - A(0, 0.20, 0.36)) / A(0.30, 0.27, 0.25))), 0.30)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.055, Skin(SKIN, mask=P1, fur=0.4, gloss=0.2), Skin('#fff6ec', fur=0, gloss=0.2), palm=0.08, fl=0.10)
            leg(f, s, hip, l1, l2, 0.052, Skin(SKIN, mask=P2, fur=0, gloss=0.15), Skin(SKIN, mask=P3, fur=0, gloss=0.95), size=(0.10, 0.08, 0.19), toes=0)
        open_mouth(f, my, mz, mw, mh, 0.18, b, front=0.15, lipcol=P3, puff=0.03)
        sockets(f, eyes)

    def extra(f):                                                                            # pearls, glasses, a hat with a flower
        p = f.p
        for i in range(17):
            a = np.radians(-104 + i * 13)
            f.add(sphere(p, (0.385 * np.sin(a), 0.015 - 0.075 * np.cos(a), 0.03 + 0.375 * np.cos(a)), 0.034), 0.004, Skin('#fff4ea', gloss=0.95, w={'body': 1}))
        for s in (1, -1):
            f.add(torus(p, (0.128 * s, 0.34, 0.435), 0.135, 0.013), 0.004, Skin('#e8b23a', fur=METAL, gloss=0.8, w={'head': 1}))
        f.add(cone(p, (-0.02, 0.36, 0.44), (0.02, 0.36, 0.44), 0.013, 0.013), 0.004, Skin('#e8b23a', fur=METAL, gloss=0.8, w={'head': 1}))
        f.add(cyl(p, (0.06, 0.585, 0.0), 0.27, 0.02, 0.018, rot(z=-8)), 0.01, Skin(SKIN, mask=P3, gloss=0.3, w={'hat': 1}))
        f.add(cyl(p, (0.075, 0.67, 0.0), 0.16, 0.085, 0.05, rot(z=-8), r2=0.14), 0.02, Skin(SKIN, mask=P3, gloss=0.3, w={'hat': 1}))
        for i in range(5):
            a = np.radians(i * 72)
            f.add(ell(p, (0.17 + 0.055 * np.cos(a), 0.66 + 0.055 * np.sin(a), 0.135), (0.036, 0.036, 0.02)), 0.004, Skin('#fff3d6', gloss=0.3, w={'hat': 1}), line=1)
        f.add(sphere(p, (0.17, 0.66, 0.15), 0.03), 0.004, Skin('#ffc531', gloss=0.4, w={'hat': 1}), line=2)

    hands = [((0.95 * s, 0.0, 0.02), 0.2) for s in (1, -1)]
    bones = base(-0.15, (0, 0.10, -0.08)) + mouth_bones(my, mw, b, 0.36, 0.10, 0.30, my - .025) + [('hat', 'head', (0.05, 0.57, 0))] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.18, -1.24, -0.52), 'hi': (1.18, 0.66, 0.60), 'res': 180, 'tris': 6000, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': extra, 'lo': (-.45, -.14, -.36), 'hi': (.45, .82, .50), 'res': 200, 'tris': 3400},
        tongue_part(my - 0.028, 0.08, 0.28, 0.07, 0.45),
    ], 'extras': {'eyes': eyes, 'brow': [0.125, 0.51, 0.38, 0.09, 0.026], 'top': 0.60, 'radius': 0.48, 'fur': 0.10, 'foot': -1.13}}


# ---------------------------------------------------------------- Kong Rap: the king, and he is starving

def kong():
    sh, L1, L2 = (1.02, 0.06, 0.05), 0.40, 0.38
    hip, l1, l2 = (0.52, -1.06, 0.05), 0.26, 0.22
    my, mz, mw, mh, b = -0.16, 0.86, 0.74, 0.34, 0.34
    eyes = [(0.33, 0.62, 0.80, 0.30), (-0.33, 0.62, 0.80, 0.30)]

    def body(f):
        p = f.p
        d = pear(p, ((0, -0.30, 0), (1.32, 1.04, 1.14)), ((0, 0.46, 0), (1.05, 0.86, 0.94)), k=0.5)
        d = smin(d, ell(p, (0, 0.90, 0.62), (0.62, 0.20, 0.30)), 0.26)[0]
        for s in (1, -1):
            d = smin(d, sphere(p, (0.80 * s, 0.05, 0.70), 0.28), 0.3)[0]
        f.add(d, 0.2, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=split_head(-0.02, 0.24, 0.22)))
        f.paint(1 - step(0.78, 1.04, ln((p - A(0, -0.82, 0.95)) / A(0.80, 0.62, 0.95))), Skin(SKIN, mask=P2, fur=0.8, gloss=0.15))
        f.setfur(1 - step(0.7, 1.25, ln((p - A(0, 0.14, 1.0)) / A(0.95, 0.72, 0.8))), 0.45)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.17, Skin(SKIN, mask=P1, fur=0.8, gloss=0.15), Skin(SKIN, mask=P3, fur=0.1, gloss=0.35), palm=0.23, fl=0.24, k=0.2)
            leg(f, s, hip, l1, l2, 0.22, Skin(SKIN, mask=P1, fur=0.8, gloss=0.15), Skin(SKIN, mask=P3, fur=0.1, gloss=0.35), size=(0.33, 0.21, 0.44), k=0.2)
        open_mouth(f, my, mz, mw, mh, 0.70, b, front=0.4, puff=0.07)
        sockets(f, eyes)

    def crown(f):
        p = f.p; y0 = 1.27
        r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); a = np.arctan2(p[..., 0], p[..., 2])
        t = np.clip((p[..., 1] - y0) / 0.62, 0, 1)
        R = 0.52 + 0.12 * t
        top = y0 + 0.24 + 0.34 * np.abs(((a / (2 * np.pi) * 7) % 1.0) - 0.5) * 2
        gold = Skin('#ffbf2e', fur=METAL, gloss=0.86, w={'hat': 1})
        f.add(np.maximum(np.abs(r - R) - 0.03, np.maximum(p[..., 1] - top, y0 - p[..., 1])) * 0.8, 0.02, gold)
        f.add(torus(p, (0, y0 + 0.03, 0), 0.545, 0.052, rot(x=90)), 0.02, gold)
        for i in range(7):
            q = 2 * np.pi * i / 7
            f.add(sphere(p, (0.635 * np.sin(q), y0 + 0.62, 0.635 * np.cos(q)), 0.066), 0.01, gold)
            q += np.pi / 7
            c = ['#e2304a', '#2fb7ff', '#38d39a'][i % 3]
            f.add(sphere(p, (0.575 * np.sin(q), y0 + 0.155, 0.575 * np.cos(q)), 0.072), 0.008, Skin(c, gloss=1.0, w={'hat': 1}), line=1)

    def nose(f):
        f.add(ell(f.p, (0, 0.30, 1.13), (0.17, 0.125, 0.12)), 0.02, Skin(SKIN, mask=P3, gloss=0.9, w={'head': 1}))

    T = []
    for i, x in enumerate(np.linspace(-0.47, 0.47, 7)):
        z = 1.145 - 0.42 * x * x
        T.append((x, my + 0.285 + b * x * x - 0.10 * x * x, z, 0.075, 0.11 + 0.05 * (i % 2), 'head', 0.7))
    for i, x in enumerate(np.linspace(-0.46, 0.46, 6)):
        T.append((x, my - 0.30 + b * x * x + 0.36 * x * x, 1.13 - 0.40 * x * x, 0.07, -0.11 - 0.05 * (i % 2), 'jaw', 0.7))
    hands = [((2.0 * s, 0.06, 0.05), 0.6) for s in (1, -1)]
    keep = lambda p: near_mouth(my, mz, mw, mh, b, hands)(p * 1.0)
    bones = base(-0.4, (0, -0.05, -0.30)) + mouth_bones(my, mw, b, 0.80, 0.30, 0.92, my - .20) + \
        [('earL', 'head', (0.95, 0.80, -0.1)), ('earR', 'head', (-0.95, 0.80, -0.1)), ('hat', 'head', (0, 1.27, 0))] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-2.75, -1.95, -1.32), 'hi': (2.75, 1.45, 1.40), 'res': 190, 'tris': 8200, 'keep': keep, 'pen': 0.034, 'soft': 0.07},
        {'fn': nose, 'lo': (-.24, .12, .94), 'hi': (.24, .48, 1.32), 'res': 28, 'tris': 160},
        {'fn': crown, 'lo': (-.80, 1.16, -.80), 'hi': (.80, 2.0, .80), 'res': 150, 'tris': 3600, 'pen': 0.026},
        tongue_part(my - 0.20, 0.30, 0.92, 0.34, 0.5),
        teeth_part(T, per=70),
        horn_part([(0.88, 0.80, -0.05), (1.10, 1.00, -0.05), (1.22, 1.26, 0.02), (1.14, 1.50, 0.12)], [0.20, 0.17, 0.11, 0.03], lambda s: side('ear', s), tris=700),
    ], 'extras': {'eyes': eyes, 'brow': [0.33, 1.02, 0.96, 0.27, 0.085], 'top': 1.30, 'radius': 1.30, 'fur': 0.20, 'foot': -1.72}}


# ---------------------------------------------------------------- Snorre: works his dolls with four hands, and never looks where he puts his feet

def snorre():
    up, lo, L1, L2 = (0.25, 0.10, 0.0), (0.24, -0.14, 0.03), 0.50, 0.50
    hip, l1, l2 = (0.12, -0.66, 0.0), 0.27, 0.26
    my, mz, mw, mh, b = 0.40, 0.25, 0.20, 0.075, 0.75
    eyes = [(0.135, 0.735, 0.225, 0.150), (-0.135, 0.735, 0.225, 0.150)]
    navy = '#26305f'

    def torso(p):
        d = pear(p, ((0, -0.42, 0.0), (0.29, 0.33, 0.25)), ((0, -0.05, 0.0), (0.27, 0.36, 0.22)), k=0.14)
        return smin(d, cone(p, (0, 0.10, 0.0), (0, 0.42, 0.0), 0.12, 0.13), 0.10)[0]

    def body(f):
        p = f.p
        d = smin(torso(p), pear(p, ((0, 0.52, 0.02), (0.31, 0.25, 0.27)), ((0, 0.76, 0.0), (0.33, 0.27, 0.27)), k=0.14), 0.05)[0]
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.0, gloss=0.3, w=split_head(0.44, 0.55, 0.07)))
        for s in (1, -1):
            for sh, pair in ((up, ''), (lo, '2')):
                arm(f, s, sh, L1, L2, 0.052, Skin(SKIN, mask=P2, fur=0.0, gloss=0.1), Skin(SKIN, mask=P1, fur=0.0, gloss=0.3), palm=0.095, fingers=3, fl=0.13, pair=pair)
            leg(f, s, hip, l1, l2, 0.062, Skin(SKIN, mask=P2, fur=0, gloss=0.1), Skin(SKIN, mask=P3, fur=0, gloss=0.9), size=(0.11, 0.085, 0.25), toes=0)
        # A sailor's shirt and trousers below it: both are a print (skin.ts), or their edges would be smeared.
        f.paint(step(0.15, 0.13, p[..., 1]) * step(0.40, 0.36, np.abs(p[..., 0])) * step(-1.10, -1.06, p[..., 1]), Skin(SKIN, mask=P2, fur=0.0, gloss=0.1), line=0)
        open_mouth(f, my, mz, mw, mh, 0.17, b, front=0.1, lipcol=P1, puff=0.015)
        sockets(f, eyes)

    def extra(f):                                                                            # nose, moustache, neckerchief
        p = f.p
        f.add(ell(p, (0, 0.555, 0.325), (0.088, 0.105, 0.12)), 0.01, Skin(SKIN, mask=P1, fur=0, gloss=0.75, w={'head': 1}))
        for s in (1, -1):
            pts, rs = curve([(0.02 * s, 0.470, 0.345), (0.15 * s, 0.440, 0.330), (0.30 * s, 0.470, 0.270), (0.42 * s, 0.570, 0.235), (0.43 * s, 0.690, 0.225), (0.345 * s, 0.715, 0.235), (0.325 * s, 0.645, 0.245)], [0.046, 0.044, 0.034, 0.026, 0.021, 0.017, 0.013], 4)
            f.add(chain(p, pts, rs, 0.02), 0.01, Skin('#1f1a3d', fur=0, gloss=0.65, w={side('lip', s): 1}))
        f.add(torus(p, (0, 0.165, 0.01), 0.165, 0.058, rot(x=90 + 9)), 0.02, Skin(SKIN, mask=P3, fur=0, gloss=0.3, w={'body': 1}))
        f.add(sphere(p, (0.03, 0.105, 0.225), 0.052), 0.02, Skin(SKIN, mask=P3, fur=0, gloss=0.3, w={'body': 1}), line=1)
        for dx, dy in ((-0.075, -0.15), (0.115, -0.13)):
            f.add(cone(p, (0.03, 0.09, 0.235), (0.03 + dx, 0.09 + dy, 0.262), 0.026, 0.056), 0.012, Skin(SKIN, mask=P3, fur=0, gloss=0.3, w={'body': 1}), line=2)

    def beret(f):
        p = f.p; h = Skin(SKIN, mask=P3, fur=0, gloss=0.35, w={'hat': 1})
        f.add(torus(p, (0, 0.945, 0.0), 0.245, 0.034, rot(x=90, z=0)), 0.01, Skin(navy, fur=0, gloss=0.3, w={'hat': 1}))
        q = (p - A(-0.075, 1.035, -0.01)) @ rot(z=11)
        f.add(ell(q, (0, 0, 0), (0.415, 0.125, 0.37)), 0.05, h, line=1)
        f.add(cone(p, (-0.10, 1.13, -0.01), (-0.075, 1.225, -0.01), 0.024, 0.030), 0.02, h, line=1)

    hands = [((1.36 * s, y, 0.0), 0.25) for s in (1, -1) for y in (up[1], lo[1])]
    bones = base(-0.35, (0, 0.40, -0.06)) + mouth_bones(my, mw, b, 0.27, 0.06, 0.25, my - .03) + [('hat', 'head', (0, 0.93, 0))] + \
        arm_bones(up, L1, L2) + arm_bones(lo, L1, L2, '2') + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.66, -1.30, -0.36), 'hi': (1.66, 1.06, 0.44), 'res': 230, 'tris': 7600, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': extra, 'lo': (-.52, -.16, -.26), 'hi': (.52, .80, .48), 'res': 170, 'tris': 2300},
        {'fn': beret, 'lo': (-.56, .88, -.46), 'hi': (.42, 1.28, .44), 'res': 110, 'tris': 1100},
        tongue_part(my - 0.032, 0.06, 0.25, 0.085, 0.45),
        teeth_part([(x, my + 0.052 + 0.6 * x * x, 0.292, 0.027, 0.032, 'head', 0.25) for x in (-0.036, 0.036)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.140, 0.925, 0.265, 0.115, 0.034], 'top': 0.98, 'radius': 0.42, 'fur': 0.0, 'foot': -1.26}}


# ---------------------------------------------------------------- His dolls: turned wood, painted, with a ball in every joint

def dukke():
    sh, L1, L2 = (0.215, 0.02, 0.0), 0.20, 0.19
    hip, l1, l2 = (0.105, -0.34, 0.0), 0.20, 0.20
    my, mz, mw, mh, b = 0.225, 0.235, 0.125, 0.052, 0.4
    eyes = [(0.108, 0.420, 0.190, 0.103), (-0.108, 0.420, 0.190, 0.103)]

    def body(f):
        p = f.p
        d = pear(p, ((0, 0.385, 0), (0.290, 0.250, 0.255)), ((0, 0.235, 0.02), (0.225, 0.150, 0.215)), k=0.10)
        f.add(d, 0.01, Skin(SKIN, mask=P1, fur=0.0, gloss=0.5, w=split_head(0.25, 0.4, 0.05)))
        f.add(cone(p, (0, 0.10, 0), (0, 0.02, 0), 0.085, 0.085), 0.02, Skin(SKIN, mask=P1, fur=0.0, gloss=0.5, w={'body': 1}))
        # The coat: a bell with a straight edge below.
        r = np.sqrt(p[..., 0] ** 2 + (p[..., 2] * 1.12) ** 2); y = p[..., 1]
        bell = np.maximum(r - 0.150 - 0.105 * np.clip((0.06 - y) / 0.42, 0, 1) ** 1.2, np.maximum(y - 0.075, -0.335 - y)) * 0.86
        f.add(bell, 0.03, Skin(SKIN, mask=P2, fur=0.0, gloss=0.25, w={'body': 1}), line=1)
        open_mouth(f, my, mz, mw, mh, 0.12, b, front=0.1, lipcol=P1, puff=0.0)
        sockets(f, eyes)

    def hem(f):
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + (p[..., 2] * 1.12) ** 2); y = p[..., 1]
        f.add(np.maximum(np.abs(r - 0.228) - 0.038, np.maximum(y + 0.272, -0.342 - y)) * 0.86, 0.01, Skin(SKIN, mask=P3, fur=0.0, gloss=0.5, w={'body': 1}))

    def limbs(f):
        p = f.p
        for s in (1, -1):
            x, y, z = sh; a, e, h = (x * s, y, z), ((x + L1) * s, y, z), ((x + L1 + L2) * s, y, z)
            w = limb([side(n, s) for n in ('armA', 'armB', 'hand')], [a, e, h, ((x + L1 + L2 + 0.14) * s, y, z)], 0.05)
            f.add(cone(p, a, ((x + L1 - 0.055) * s, y, z), 0.072, 0.062), 0.004, Skin(SKIN, mask=P2, fur=0, gloss=0.25, w=w), line=1)
            f.add(sphere(p, e, 0.056), 0.004, Skin(SKIN, mask=P1, fur=0, gloss=0.5, w=w))
            f.add(cone(p, ((x + L1 + 0.06) * s, y, z), ((x + L1 + L2 - 0.05) * s, y, z), 0.040, 0.048), 0.004, Skin(SKIN, mask=P1, fur=0, gloss=0.5, w=w))
            f.add(ell(p, ((x + L1 + L2 + 0.045) * s, y, z), (0.090, 0.078, 0.070)), 0.004, Skin(SKIN, mask=P1, fur=0, gloss=0.5, w=w))
            f.add(cone(p, ((x + L1 + L2 + 0.03) * s, y + 0.05, z + 0.03), ((x + L1 + L2 + 0.065) * s, y + 0.115, z + 0.05), 0.030, 0.028), 0.02, Skin(SKIN, mask=P1, fur=0, gloss=0.5, w=w))
            x, y, z = hip; a, e, h = (x * s, y, z), (x * s, y - l1, z), (x * s, y - l1 - l2, z)
            w = limb([side(n, s) for n in ('legA', 'legB', 'foot')], [a, e, h, (x * s, y - l1 - l2 - 0.05, z + 0.16)], 0.05)
            f.add(cone(p, a, (x * s, y - l1 + 0.062, z), 0.052, 0.050), 0.004, Skin(SKIN, mask=P1, fur=0, gloss=0.5, w=w))
            f.add(sphere(p, e, 0.056), 0.004, Skin(SKIN, mask=P1, fur=0, gloss=0.5, w=w))
            f.add(cone(p, (x * s, y - l1 - 0.062, z), h, 0.046, 0.060), 0.004, Skin(SKIN, mask=P3, fur=0, gloss=0.6, w=w), line=2)
            q = (x * s * 1.02, y - l1 - l2 - 0.030, z + 0.075)
            f.add(np.maximum(ell(p, q, (0.094, 0.082, 0.160)), -(p[..., 1] - (q[1] - 0.050))), 0.02, Skin(SKIN, mask=P3, fur=0, gloss=0.6, w=w), line=2)

    def hat(f):                                                                              # a soldier's cap with a peak, a band and an eye to hang from
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); y = p[..., 1]; w = {'hat': 1}
        f.add(np.maximum(r - 0.212 - 0.16 * (y - 0.57), np.maximum(y - 0.745, 0.555 - y)) * 0.95, 0.01, Skin(SKIN, mask=P2, fur=0, gloss=0.25, w=w))
        f.add(torus(p, (0, 0.590, 0), 0.216, 0.032, rot(x=90)), 0.006, Skin(SKIN, mask=P3, fur=0, gloss=0.8, w=w), line=1)
        f.add(np.maximum(ell(p, (0, 0.566, 0.150), (0.190, 0.030, 0.185)), 0.10 - p[..., 2]), 0.006, Skin(SKIN, mask=P3, fur=0, gloss=0.8, w=w), line=2)
        f.add(torus(p, (0, 0.800, 0), 0.046, 0.017), 0.006, Skin(SKIN, mask=P3, fur=0, gloss=0.8, w=w))

    def dots(f):                                                                             # nose, cheeks, buttons, and the slits beside the chin
        p = f.p
        f.add(sphere(p, (0, 0.325, 0.285), 0.052), 0.004, Skin('#f0503c', fur=0, gloss=0.9, w={'head': 1}))
        for s in (1, -1):
            f.add(ell((p - A(0.196 * s, 0.312, 0.165)) @ rot(y=46 * s), (0, 0, 0), (0.050, 0.046, 0.020)), 0.004, Skin('#f58a6e', fur=0, gloss=0.2, w={'head': 1}))
            f.add(cone(p, (0.100 * s, 0.176, 0.206), (0.086 * s, 0.112, 0.176), 0.007, 0.007), 0.002, Skin('#5a2a22', fur=0, gloss=0.0, w={'jaw': 1}))
        for i in range(3):
            y = 0.015 - i * 0.098
            f.add(sphere(p, (0, y, (0.150 + 0.105 * max(0, (0.06 - y) / 0.42) ** 1.2) / 1.12 + 0.004), 0.027), 0.004, Skin('#ffd95a', fur=0, gloss=0.9, w={'body': 1}))

    hands = [((0.65 * s, 0.02, 0.0), 0.12) for s in (1, -1)]
    bones = base(-0.12, (0, 0.13, 0.0)) + mouth_bones(my, mw, b, 0.24, 0.05, 0.21, my - .02) + [('hat', 'head', (0, 0.56, 0))] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-.34, -.38, -.32), 'hi': (.34, .66, .34), 'res': 120, 'tris': 2600, 'keep': near_mouth(my, mz, mw, mh, b)},
        {'fn': hem, 'lo': (-.29, -.36, -.27), 'hi': (.29, -.25, .27), 'res': 110, 'tris': 420},
        {'fn': limbs, 'lo': (-.78, -.86, -.12), 'hi': (.78, .18, .28), 'res': 170, 'tris': 2600},
        {'fn': hat, 'lo': (-.27, .52, -.27), 'hi': (.27, .89, .38), 'res': 90, 'tris': 900},
        {'fn': dots, 'lo': (-.28, -.24, .08), 'hi': (.28, .40, .36), 'res': 110, 'tris': 620},
        tongue_part(my - 0.022, 0.05, 0.21, 0.055, 0.45),
        teeth_part([(x, my + 0.036 + 0.4 * x * x, 0.262, 0.030, 0.026, 'head', 0.0) for x in (-0.032, 0.032)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.108, 0.532, 0.225, 0.090, 0.026], 'top': 0.60, 'radius': 0.30, 'fur': 0.0, 'foot': -0.80}}


# ---------------------------------------------------------------- Lusken: next to nothing, but his shadow has horns

def lusken():
    sh, L1, L2 = (0.215, -0.15, 0.05), 0.13, 0.12
    hip, l1, l2 = (0.115, -0.36, 0.02), 0.09, 0.08
    my, mz, mw, mh, b = -0.095, 0.30, 0.225, 0.080, 1.15
    eyes = [(0.136, 0.205, 0.245, 0.137), (-0.136, 0.205, 0.245, 0.137)]
    ear = [(0.19, 0.34, -0.02), (0.43, 0.50, -0.03), (0.60, 0.76, -0.03), (0.50, 1.06, -0.02)]
    tail = [(0, -0.34, -0.16), (0, -0.34, -0.40), (0, -0.34, -0.64), (0, -0.34, -0.88)]

    def body(f):                                                                             # a big head on hardly any body, with tufts on the cheeks
        p = f.p
        d = pear(p, ((0, 0.11, 0), (0.375, 0.320, 0.320)), ((0, -0.26, -0.01), (0.225, 0.220, 0.205)), k=0.13)
        for s in (1, -1):
            for (a, c, r) in [((0.27, 0.03, 0.06), (0.485, -0.045, 0.02), 0.085), ((0.24, -0.06, 0.08), (0.405, -0.175, 0.04), 0.075)]:
                d = smin(d, cone(p, (a[0] * s, a[1], a[2]), (c[0] * s, c[1], c[2]), r, 0.012), 0.05)[0]
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=split_head(-0.045, 0.55, 0.07)))
        for s in (1, -1):                                                                    # light round the eyes and the muzzle, and down the chest
            f.paint(1 - step(0.80, 1.02, ln((p - A(0.132 * s, 0.185, 0.30)) / A(0.200, 0.200, 0.24))), Skin(SKIN, mask=P2, fur=0.5, gloss=0.2))
        f.paint(1 - step(0.80, 1.02, ln((p - A(0, -0.06, 0.30)) / A(0.28, 0.135, 0.25))), Skin(SKIN, mask=P2, fur=0.5, gloss=0.2))
        f.paint(1 - step(0.75, 1.05, ln((p - A(0, -0.29, 0.20)) / A(0.150, 0.170, 0.20))), Skin(SKIN, mask=P2, fur=1.0, gloss=0.2))
        f.setfur(1 - step(0.7, 1.2, ln((p - A(0, 0.08, 0.32)) / A(0.31, 0.25, 0.25))), 0.30)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.044, Skin(SKIN, mask=P1, fur=0.22, gloss=0.2), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), palm=0.058, fl=0.062, k=0.05)
            leg(f, s, hip, l1, l2, 0.052, Skin(SKIN, mask=P1, fur=0.3, gloss=0.2), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), size=(0.092, 0.058, 0.150), k=0.05)
        f.add(chain(p, tail, [0.050, 0.095, 0.130, 0.050], 0.06), 0.05, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w=limb(['tail', 'tailB', 'tailC'], tail, 0.3)))
        f.paint(1 - step(-0.80, -0.70, p[..., 2]), Skin(SKIN, mask=P2, fur=1.0, gloss=0.15))
        open_mouth(f, my, mz, mw, mh, 0.21, b, front=0.1, lipcol=P2, puff=0.018)
        sockets(f, eyes)

    def ears(f):                                                                             # long leaves, thin as paper, that curl in at the top
        p = f.p
        for s in (1, -1):
            pts, rr = curve([(q[0] * s, q[1], q[2]) for q in ear], [0.066, 0.122, 0.092, 0.010])
            q = p.copy(); q[..., 2] = -0.02 + (q[..., 2] + 0.02) / 0.34
            w = limb([side('ear', s), side('earB', s)], [(ear[0][0] * s, *ear[0][1:]), (0.52 * s, 0.62, -0.03), (ear[3][0] * s, *ear[3][1:])], 0.30)
            f.add(chain(q, pts, rr, 0.03) * 0.42, 0.006, Skin(SKIN, mask=P1, fur=0.35, gloss=0.15, w=w))
            pts, rr = curve([(q[0] * s, q[1], 0.03) for q in ear], [0.020, 0.068, 0.046, 0.003])
            f.paint((1 - step(-0.012, 0.012, chain(p * A(1, 1, 0), [(u[0], u[1], 0) for u in pts], rr, 0.03))) * step(-0.022, -0.008, p[..., 2]), Skin(SKIN, mask=P3, fur=0.0, gloss=0.3))

    def nose(f):
        f.add(ell(f.p, (0, 0.030, 0.345), (0.042, 0.030, 0.030)), 0.01, Skin(SKIN, mask=P3, gloss=0.9, w={'head': 1}))

    hands = [((0.57 * s, -0.15, 0.05), 0.15) for s in (1, -1)]
    bones = base(-0.10, (0, -0.06, -0.06)) + mouth_bones(my, mw, b, 0.27, 0.06, 0.24, my - .04) + \
        [(side('ear', s), 'head', (ear[0][0] * s, *ear[0][1:])) for s in (1, -1)] + [(side('earB', s), side('ear', s), (0.52 * s, 0.62, -0.03)) for s in (1, -1)] + \
        [(n, 'body', q) for n, q in zip(('tail', 'tailB', 'tailC'), tail)] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-0.76, -0.66, -1.02), 'hi': (0.76, 0.50, 0.46), 'res': 190, 'tris': 5200, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': ears, 'lo': (-0.78, 0.22, -0.12), 'hi': (0.78, 1.12, 0.08), 'res': 220, 'tris': 1300},
        {'fn': nose, 'lo': (-.08, -.02, .28), 'hi': (.08, .09, .41), 'res': 30, 'tris': 100},
        tongue_part(my - 0.038, 0.05, 0.24, 0.085, 0.5),
        teeth_part([(x, my + 0.066 + 1.1 * x * x, 0.352 - 0.9 * x * x, 0.028, 0.062, 'head', 0.95) for x in (-0.135, -0.048, 0.048, 0.135)]),
        teeth_part([(x, my - 0.066 + 1.1 * x * x, 0.336 - 0.9 * x * x, 0.024, -0.048, 'jaw', 0.95) for x in (-0.092, 0.092)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.138, 0.365, 0.290, 0.105, 0.032], 'top': 0.43, 'radius': 0.38, 'fur': 0.070, 'foot': -0.60}}


# ---------------------------------------------------------------- Pysen: a beach ball, full of nothing but himself, with a stopper in it

def pysen():
    sh, L1, L2 = (0.50, -0.02, 0.05), 0.19, 0.18
    hip, l1, l2 = (0.22, -0.47, 0.02), 0.12, 0.10
    my, mz, mw, mh, b = -0.13, 0.52, 0.27, 0.085, 0.85
    eyes = [(0.160, 0.175, 0.455, 0.158), (-0.160, 0.175, 0.455, 0.158)]

    def body(f):
        p = f.p
        d = ell(p, (0, 0, 0), (0.62, 0.575, 0.565))
        for s in (1, -1):                                                                    # cheeks: he holds his breath as well
            d = smin(d, sphere(p, (0.33 * s, -0.07, 0.38), 0.165), 0.14)[0]
        a = np.arctan2(p[..., 0], p[..., 2])                                                 # the panels are a print (skin.ts); here are the welds between them
        d = d + 0.012 * np.exp(-(np.cos(3 * a - 0.534 * np.sin(a)) * ln(p * A(1, 0, 1)) / 0.075) ** 2) * step(0.10, 0.22, ln(p * A(1, 0, 1)))
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.0, gloss=0.62, w=split_head(-0.09, 0.45, 0.09)))
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.066, Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), palm=0.105, fl=0.115, k=0.05)
            leg(f, s, hip, l1, l2, 0.080, Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), Skin(SKIN, mask=P3, fur=0.0, gloss=0.4), size=(0.15, 0.095, 0.24), k=0.05)
        open_mouth(f, my, mz, mw, mh, 0.32, b, front=0.2, lipcol=P1, puff=0.03)
        sockets(f, eyes)

    def valve(f):                                                                            # what he is blown up through, and a plaster from the last time
        p = f.p
        f.add(cyl(p, (0, 0.585, 0), 0.135, 0.030, 0.02), 0.01, Skin('#fff3e2', gloss=0.5, w={'head': 1}))
        f.add(cyl(p, (0, 0.640, 0), 0.072, 0.050, 0.02), 0.02, Skin('#fff3e2', gloss=0.5, w={'head': 1}))
        m = rot(y=39) @ rot(x=-32) @ rot(z=20)
        for i, q in enumerate((0, 90)):
            f.add(box(p, (0.335, 0.315, 0.365), (0.115, 0.040, 0.026), 0.022, m @ rot(z=q)), 0.004, Skin('#ffcf9a', gloss=0.2, w={'head': 1}), line=i)

    def stopper(f):
        p = f.p; w = {'hat': 1}
        f.add(cyl(p, (0, 0.735, 0), 0.075, 0.070, 0.02, r2=0.100), 0.01, Skin(SKIN, mask=P3, gloss=0.4, w=w))
        f.add(torus(p, (0, 0.850, 0), 0.052, 0.019), 0.01, Skin(SKIN, mask=P3, gloss=0.4, w=w))

    hands = [((1.00 * s, -0.02, 0.05), 0.24) for s in (1, -1)]
    bones = base(0.0, (0, -0.05, -0.20)) + mouth_bones(my, mw, b, 0.47, 0.14, 0.44, my - .045) + [('hat', 'head', (0, 0.68, 0))] + arm_bones(sh, L1, L2) + leg_bones(hip, l1, l2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.24, -0.86, -0.62), 'hi': (1.24, 0.66, 0.72), 'res': 190, 'tris': 6200, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': valve, 'lo': (-.18, .18, -.18), 'hi': (.52, .73, .52), 'res': 100, 'tris': 900},
        {'fn': stopper, 'lo': (-.14, .64, -.14), 'hi': (.14, .95, .14), 'res': 50, 'tris': 520},
        tongue_part(my - 0.045, 0.14, 0.44, 0.115, 0.5),
        teeth_part([(x, my + 0.070 + 0.85 * x * x, 0.565, 0.044, 0.050, 'head', 0.0) for x in (-0.050, 0.050)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.165, 0.385, 0.500, 0.135, 0.042], 'top': 0.62, 'radius': 0.60, 'fur': 0.0, 'foot': -0.78}}


# ---------------------------------------------------------------- Eskil: a troll in a box, and the box has feet

def eskil():
    sh, L1, L2 = (0.23, 0.62, 0.0), 0.26, 0.25
    hip, l1, l2 = (0.23, -0.82, 0.02), 0.11, 0.09
    my, mz, mw, mh, b = 0.905, 0.32, 0.255, 0.085, 0.75
    eyes = [(0.135, 1.175, 0.265, 0.148), (-0.130, 1.160, 0.270, 0.122)]
    mid, half = (0, -0.42, 0), (0.50, 0.43, 0.43)

    def body(f):                                                                             # he himself, as far as he comes out
        p = f.p
        d = pear(p, ((0, 1.145, 0.0), (0.335, 0.275, 0.300)), ((0, 0.925, 0.03), (0.365, 0.195, 0.300)), k=0.14)
        d = smin(d, ell(p, (0, 0.60, 0.0), (0.205, 0.225, 0.180)), 0.06)[0]
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.35, gloss=0.25, w=split_head(0.95, 0.4, 0.07)))
        f.paint(1 - step(0.66, 0.70, p[..., 1]), Skin(SKIN, mask=P2, fur=0.0, gloss=0.2))
        f.setfur(1 - step(0.8, 1.25, ln((p - A(0, 1.03, 0.32)) / A(0.32, 0.26, 0.22))), 0.0)
        for s in (1, -1):
            arm(f, s, sh, L1, L2, 0.058, Skin(SKIN, mask=P1, fur=0.35, gloss=0.25), Skin(SKIN, mask=P1, fur=0.0, gloss=0.3), palm=0.105, fingers=3, fl=0.14, k=0.05)
        open_mouth(f, my, mz, mw, mh, 0.24, b, front=0.12, lipcol=P1, puff=0.02)
        sockets(f, eyes)

    def ears(f):
        p = f.p
        for s in (1, -1):
            q = p.copy(); q[..., 2] = q[..., 2] / 0.42
            pts, rr = curve([(0.27 * s, 1.09, 0), (0.46 * s, 1.16, 0), (0.70 * s, 1.31, 0)], [0.095, 0.105, 0.012])
            f.add(chain(q, pts, rr, 0.03) * 0.5, 0.01, Skin(SKIN, mask=P1, fur=0.0, gloss=0.3, w={side('ear', s): 1}))
            pts, rr = curve([(0.34 * s, 1.12, 0), (0.47 * s, 1.17, 0), (0.62 * s, 1.26, 0)], [0.030, 0.052, 0.005])
            f.paint((1 - step(-0.01, 0.01, chain(p * A(1, 1, 0), pts, rr, 0.03))) * step(0.0, 0.012, p[..., 2]), Skin(SKIN, mask=P3, fur=0.0, gloss=0.3))

    def hair(f):                                                                             # one great curl of it
        p = f.p
        pts, rr = curve([(0, 1.33, -0.03), (-0.03, 1.55, -0.03), (0.05, 1.77, -0.02), (0.22, 1.86, 0.0), (0.31, 1.76, 0.02)], [0.200, 0.150, 0.110, 0.070, 0.014])
        f.add(chain(p, pts, rr, 0.05), 0.02, Skin(SKIN, mask=P3, fur=1.0, gloss=0.15, w={'hair': 1}))

    def ruff(f):
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); a = np.arctan2(p[..., 0], p[..., 2])
        e = np.cos(a * 10)
        f.add(np.maximum(np.abs(p[..., 1] - 0.690 - 0.052 * e * np.clip((r - 0.10) / 0.24, 0, 1)) - 0.034, r - 0.385 - 0.012 * e) * 0.62, 0.012, Skin('#fff6ec', gloss=0.15, w={'body': 1}))
        f.add(ell(p, (0, 1.015, 0.375), (0.098, 0.082, 0.095)), 0.004, Skin(SKIN, mask=P3, gloss=0.85, w={'head': 1}))   # and his nose

    def coil(f):                                                                             # the spring he sits on
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); a = np.arctan2(p[..., 0], p[..., 2])
        y0, y1, pitch = -0.74, 0.44, 0.148
        u = (p[..., 1] - y0) / pitch - a / (2 * np.pi)
        dy = (u - np.round(u)) * pitch * 0.96
        d = np.maximum(np.sqrt((r - 0.150) ** 2 + dy ** 2) - 0.030, np.maximum(p[..., 1] - y1, y0 - p[..., 1]))
        c = (y0 + y1) / 2
        f.add(d, 0.01, Skin('#b9c4dc', fur=METAL, gloss=0.8, w={'coilA': lambda q: 1 - step(c - 0.30, c + 0.30, q[:, 1]) + 1e-6, 'coilB': lambda q: step(c - 0.30, c + 0.30, q[:, 1]) + 1e-6}))

    def star(p, R):                                                                          # five points
        q = p.copy(); a = np.arctan2(q[..., 0], q[..., 1]); r = np.sqrt(q[..., 0] ** 2 + q[..., 1] ** 2)
        t = np.abs(((a / (2 * np.pi) * 5 + 0.5) % 1.0) - 0.5) * 2 * np.pi / 5
        x, y = r * np.cos(t), r * np.sin(t)
        nx, ny = A(R, 0), A(R * 0.50 * np.cos(np.pi / 5), R * 0.50 * np.sin(np.pi / 5))
        e = ny - nx; n = A(-e[1], e[0]) / np.sqrt(e @ e)
        return (x - nx[0]) * -n[0] + (y - nx[1]) * -n[1] if ((0 - nx[0]) * n[0] + (0 - nx[1]) * n[1]) > 0 else (x - nx[0]) * n[0] + (y - nx[1]) * n[1]

    def crate(f):
        p = f.p; w = {'box': 1}
        f.add(box(p, mid, half, 0.045), 0.01, Skin(SKIN, mask=P3, gloss=0.3, w=w))
        flat = lambda u, v, a, b: np.maximum(np.abs(u) - a, np.abs(v) - b)
        y = p[..., 1] - mid[1]
        f.cut(np.maximum(flat(p[..., 0], y, 0.405, 0.335), 0.395 - np.abs(p[..., 2])), 0.012, Skin(SKIN, mask=P2, gloss=0.1, w=w), line=1)     # front and back
        f.cut(np.maximum(flat(p[..., 2], y, 0.335, 0.335), 0.465 - np.abs(p[..., 0])), 0.012, Skin(SKIN, mask=P2, gloss=0.1, w=w), line=1)     # the sides
        f.cut(box(p, (0, mid[1] + 0.12, 0), (0.445, 0.49, 0.375), 0.02), 0.012, Skin('#3a1f3f', gloss=0.1, w=w))                      # and nothing on top
        q = p - A(0, mid[1], 0)
        f.add(np.maximum(star(q, 0.265) - 0.012, np.abs(p[..., 2] - 0.405) - 0.030), 0.008, Skin('#ffd04a', gloss=0.5, w=w), line=2)

    def lid(f):
        p = f.p; w = {'lid': 1}
        f.add(box(p, (0, 0.065, 0), (0.545, 0.055, 0.475), 0.035), 0.01, Skin(SKIN, mask=P3, gloss=0.3, w=w))
        f.add(box(p, (0, 0.120, 0), (0.440, 0.030, 0.370), 0.022), 0.01, Skin(SKIN, mask=P2, gloss=0.3, w=w), line=1)

    def crank(f):
        p = f.p; w = {'crank': 1}; g = Skin('#ffc93c', fur=METAL, gloss=0.8, w=w)
        f.add(cone(p, (0.44, -0.42, 0), (0.60, -0.42, 0), 0.036, 0.036), 0.01, g)
        f.add(cone(p, (0.60, -0.42, 0), (0.60, -0.20, 0), 0.036, 0.036), 0.01, g)
        f.add(cone(p, (0.60, -0.20, 0), (0.70, -0.20, 0), 0.028, 0.028), 0.01, g)
        f.add(sphere(p, (0.735, -0.20, 0), 0.070), 0.006, Skin(SKIN, mask=P1, gloss=0.7, w=w), line=1)

    def feet(f):
        for s in (1, -1):
            leg(f, s, hip, l1, l2, 0.075, Skin(SKIN, mask=P1, fur=0.0, gloss=0.3), Skin(SKIN, mask=P1, fur=0.0, gloss=0.3), size=(0.155, 0.095, 0.25), k=0.05)

    hands = [((0.87 * s, 0.62, 0.0), 0.24) for s in (1, -1)]
    bones = base(0.60, (0, 0.98, -0.10)) + mouth_bones(my, mw, b, 0.29, 0.07, 0.29, my - .045) + \
        [('earL', 'head', (0.29, 1.10, 0)), ('earR', 'head', (-0.29, 1.10, 0)), ('hair', 'head', (0, 1.36, -0.03))] + arm_bones(sh, L1, L2) + \
        [('box', 'root', mid), ('lid', 'box', (0, 0.01, -0.45)), ('crank', 'box', (0.50, -0.42, 0)), ('coilA', 'root', (0, -0.74, 0)), ('coilB', 'root', (0, -0.15, 0))] + \
        [(n, 'box', q) for n, _, q in leg_bones(hip, l1, l2)]
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.10, 0.34, -0.36), 'hi': (1.10, 1.46, 0.44), 'res': 190, 'tris': 5000, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': ears, 'lo': (-.76, .96, -.08), 'hi': (.76, 1.38, .08), 'res': 170, 'tris': 700},
        {'fn': hair, 'lo': (-.30, 1.10, -.28), 'hi': (.44, 2.00, .24), 'res': 90, 'tris': 700},
        {'fn': ruff, 'lo': (-.45, .56, -.45), 'hi': (.45, 1.14, .52), 'res': 150, 'tris': 1200},
        {'fn': coil, 'lo': (-.20, -.78, -.20), 'hi': (.20, .48, .20), 'res': 170, 'tris': 1400},
        {'fn': crate, 'lo': (-.56, -.90, -.49), 'hi': (.56, .06, .49), 'res': 150, 'tris': 1300, 'soft': 0.008},
        {'fn': lid, 'lo': (-.60, -.03, -.53), 'hi': (.60, .19, .53), 'res': 130, 'tris': 420, 'soft': 0.008},
        {'fn': crank, 'lo': (.40, -.50, -.10), 'hi': (.84, -.09, .10), 'res': 80, 'tris': 420},
        {'fn': feet, 'lo': (-.48, -1.14, -.16), 'hi': (.48, -.66, .46), 'res': 110, 'tris': 900},
        tongue_part(my - 0.045, 0.07, 0.29, 0.105, 0.5),
        teeth_part([(x, my + 0.072 + 0.75 * x * x, 0.372 - 0.7 * x * x, 0.034, 0.070, 'head', 0.85) for x in (-0.155, 0.155)] + [(x, my + 0.066, 0.385, 0.034, 0.036, 'head', 0.0) for x in (-0.036, 0.036)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.135, 1.365, 0.300, 0.125, 0.044], 'top': 1.42, 'radius': 0.52, 'fur': 0.085, 'foot': -1.09}}


# ---------------------------------------------------------------- Aria: half swan, half opera, and all of it wants to be heard

def aria():
    sh, L1, L2 = (0.25, 0.16, 0.02), 0.29, 0.28
    my, mz, mw, mh, b = 1.055, 0.215, 0.135, 0.060, 0.9
    eyes = [(0.098, 1.265, 0.185, 0.105), (-0.098, 1.265, 0.185, 0.105)]
    spine = [(0, 0.30, 0.0), (0, 0.62, -0.05), (0, 0.94, 0.0), (0, 1.12, 0.0)]
    tiers = ((-0.02, -0.94, 0.225, 0.620, 14, 0.0), (-0.02, -0.52, 0.250, 0.520, 12, 0.3))

    def body(f):
        p = f.p
        d = pear(p, ((0, 0.10, 0.0), (0.275, 0.300, 0.225)), ((0, 0.24, 0.02), (0.265, 0.175, 0.215)), k=0.12)
        f.add(d, 0.1, Skin(SKIN, mask=P1, fur=0.5, gloss=0.15, w={'body': 1}))
        f.paint(1 - step(0.17, 0.20, p[..., 1] - 0.10 * step(0.0, 0.22, np.abs(p[..., 0]))), Skin(SKIN, mask=P2, fur=0.0, gloss=0.3), line=2)                           # the bodice
        for s in (1, -1):                                                                    # gloves to above the elbow
            arm(f, s, sh, L1, L2, 0.050, Skin(SKIN, mask=P1, fur=0.3, gloss=0.2), Skin(SKIN, mask=P3, fur=0.0, gloss=0.3), palm=0.080, fingers=3, fl=0.115, k=0.06)
        f.paint(step(0.45, 0.47, np.abs(p[..., 0])), Skin(SKIN, mask=P3, fur=0.0, gloss=0.3), line=1)
        neck = limb(['neckA', 'neckB', 'skull'], spine, 0.35)
        pts, rr = curve(spine, [0.115, 0.082, 0.082, 0.10])
        f.add(chain(p, pts, rr, 0.03), 0.07, Skin(SKIN, mask=P1, fur=0.25, gloss=0.2, w=neck))
        w = split_head(1.09, 0.6, 0.055)
        d = pear(p, ((0, 1.215, 0.0), (0.220, 0.205, 0.205)), ((0, 1.065, 0.04), (0.205, 0.130, 0.185)), k=0.10)
        f.add(d, 0.05, Skin(SKIN, mask=P1, fur=0.45, gloss=0.2, w={'head': w['head'], 'skull': w['body']}))
        for s in (1, -1):                                                                    # the black mask of a swan
            f.paint(1 - step(0.84, 1.02, ln(((p - A(0.112 * s, 1.262, 0.20)) @ rot(z=-14 * s)) / A(0.150, 0.118, 0.16))), Skin('#2b2138', fur=0.0, gloss=0.3))
        f.paint(1 - step(0.80, 1.02, ln((p - A(0, 1.185, 0.24)) / A(0.105, 0.070, 0.16))), Skin('#2b2138', fur=0.0, gloss=0.3))
        f.setfur(1 - step(0.8, 1.2, ln((p - A(0, 1.12, 0.20)) / A(0.22, 0.16, 0.16))), 0.1)
        cav = smile(p, my, mz, mw, mh, 0.16, b)
        open_mouth(f, my, mz, mw, mh, 0.16, b, front=0.08, lipcol=P3, puff=0.022)
        sockets(f, eyes)

    def gown(f):                                                                             # a bell in two tiers, each with a frill
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); a = np.arctan2(p[..., 0], p[..., 2]); y = p[..., 1]
        for top, low, r0, r1, n, o in tiers:
            t = np.clip((top - y) / (top - low), 0, 1)
            R = r0 + (r1 - r0) * t ** 0.72 + 0.030 * np.cos((a + o) * n) * t ** 2
            f.add(np.maximum((r - R) * 0.80, np.maximum(y - top, low - y)), 0.012, Skin(SKIN, mask=P2, gloss=0.1, w={'gown': 1}))

    def frill(f):
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2); a = np.arctan2(p[..., 0], p[..., 2]); y = p[..., 1]
        for top, low, r0, r1, n, o in tiers:
            e = np.cos((a + o) * n * 1)
            R = r1 + 0.022 + 0.034 * e + 0.05 * np.clip((low + 0.09 - y) / 0.13, 0, 1)
            f.add(np.maximum(np.abs(r - R) - 0.022, np.maximum(y - low - 0.092, low - 0.030 + 0.018 * e - y)) * 0.75, 0.006, Skin(SKIN, mask=P3, gloss=0.1, w={'gown': 1}))

    def boa(f):                                                                              # feathers round the shoulders, and both ends down the front
        p = f.p; s = Skin(SKIN, mask=P3, fur=1.0, gloss=0.15, w={'body': 1})
        f.add(torus(p, (0, 0.315, 0.02), 0.225, 0.088, rot(x=90 + 12), (1, 1, 1)), 0.02, s)
        for sd, y1 in ((1, -0.20), (-1, -0.06)):
            pts, rr = curve([(0.10 * sd, 0.26, 0.235), (0.165 * sd, 0.10, 0.285), (0.175 * sd, y1 + 0.10, 0.365), (0.150 * sd, y1, 0.405)], [0.085, 0.080, 0.078, 0.066])
            f.add(chain(p, pts, rr, 0.03), 0.03, s)

    def gem(f):
        p = f.p
        f.add(cyl(p, (0, 0.235, 0.300), 0.074, 0.018, 0.012, rot(x=90)), 0.004, Skin('#ffc531', fur=METAL, gloss=0.85, w={'body': 1}))
        f.add(sphere(p, (0, 0.235, 0.316), 0.050), 0.004, Skin('#38d3c8', gloss=1.0, w={'body': 1}), line=1)

    def crest(f):                                                                            # hair of feathers, put up
        p = f.p
        for i, (x, y, z, r) in enumerate(((0, 1.40, -0.06, 0.150), (-0.02, 1.53, -0.05, 0.115), (0.02, 1.635, -0.03, 0.078))):
            f.add(sphere(p, (x, y, z), r), 0.035, Skin(SKIN, mask=P1, fur=1.0, gloss=0.15, w={'hair': 1}))
        pts, rr = curve([(0.02, 1.66, -0.02), (0.10, 1.74, 0.0), (0.18, 1.70, 0.02)], [0.050, 0.034, 0.010])
        f.add(chain(p, pts, rr, 0.03), 0.03, Skin(SKIN, mask=P1, fur=0.8, gloss=0.15, w={'hair': 1}))

    def tiara(f):
        p = f.p; q = (p - A(0, 1.385, 0.0)) @ rot(x=-16); r = np.sqrt(q[..., 0] ** 2 + q[..., 2] ** 2); a = np.arctan2(q[..., 0], q[..., 2])
        top = 0.032 + 0.085 * np.exp(-(a / 0.9) ** 2) * (0.45 + 0.55 * np.abs(np.cos(a * 4.5)))
        gold = Skin('#ffc531', fur=METAL, gloss=0.85, w={'hat': 1})
        f.add(np.maximum(np.maximum(np.abs(r - 0.196) - 0.016, np.maximum(q[..., 1] - top, -0.026 - q[..., 1])), np.abs(a) - 1.75) * 0.8, 0.01, gold)
        f.add(sphere(q, (0, 0.135, 0.200), 0.032), 0.006, Skin('#38d3c8', gloss=1.0, w={'hat': 1}), line=1)
        for s in (1, -1):
            f.add(sphere(q, (0.128 * s, 0.088, 0.152), 0.022), 0.006, Skin('#ff5a8a', gloss=1.0, w={'hat': 1}), line=1)

    def beak(f):                                                                             # a small one, and lashes
        p = f.p
        f.add(ell(p, (0, 1.158, 0.268), (0.066, 0.036, 0.085), rot(x=14)), 0.01, Skin('#ff9838', gloss=0.6, w={'head': 1}))
        f.add(sphere(p, (0, 1.188, 0.222), 0.036), 0.012, Skin('#2b2138', gloss=0.6, w={'head': 1}))
        for s in (1, -1):
            for q0, q1 in (((0.170, 1.330, 0.215), (0.262, 1.408, 0.215)), ((0.192, 1.300, 0.205), (0.298, 1.342, 0.200)), ((0.140, 1.355, 0.225), (0.205, 1.452, 0.230))):
                f.add(cone(p, (q0[0] * s, q0[1], q0[2]), (q1[0] * s, q1[1], q1[2]), 0.016, 0.006), 0.004, Skin('#2b2138', gloss=0.3, w={'head': 1}))

    hands = [((0.92 * s, 0.16, 0.02), 0.2) for s in (1, -1)]
    up = {'jaw', 'lipL', 'lipR'}
    bones = base(-0.10, (0, 1.10, -0.08))[:2] + [('gown', 'body', (0, -0.04, 0)), ('neckA', 'body', spine[0]), ('neckB', 'neckA', spine[1]), ('skull', 'neckB', spine[2]), ('head', 'skull', (0, 1.10, -0.08))] + \
        [(n, 'skull' if n in up else q, o) for n, q, o in mouth_bones(my, mw, b, 0.21, 0.05, 0.19, my - .030)] + [('hair', 'head', (0, 1.34, -0.06)), ('hat', 'head', (0, 1.38, 0))] + arm_bones(sh, L1, L2)
    return {'bones': bones, 'parts': [
        {'fn': body, 'lo': (-1.10, -0.24, -0.32), 'hi': (1.10, 1.46, 0.40), 'res': 220, 'tris': 6000, 'keep': near_mouth(my, mz, mw, mh, b, hands)},
        {'fn': gown, 'lo': (-.72, -.98, -.72), 'hi': (.72, .02, .72), 'res': 160, 'tris': 1200},
        {'fn': frill, 'lo': (-.80, -1.04, -.80), 'hi': (.80, -.36, .80), 'res': 210, 'tris': 1800},
        {'fn': boa, 'lo': (-.38, -.46, -.36), 'hi': (.38, .50, .52), 'res': 110, 'tris': 1100},
        {'fn': gem, 'lo': (-.10, .14, .26), 'hi': (.10, .33, .39), 'res': 40, 'tris': 260},
        {'fn': crest, 'lo': (-.22, 1.24, -.26), 'hi': (.26, 1.82, .14), 'res': 90, 'tris': 700},
        {'fn': tiara, 'lo': (-.24, 1.32, -.14), 'hi': (.24, 1.62, .30), 'res': 130, 'tris': 800},
        {'fn': beak, 'lo': (-.33, 1.10, .13), 'hi': (.33, 1.48, .39), 'res': 150, 'tris': 800},
        tongue_part(my - 0.030, 0.05, 0.19, 0.062, 0.45),
        teeth_part([(x, my + 0.050 + 0.9 * x * x, 0.248 - 0.8 * x * x, 0.020, 0.036, 'head', 0.9) for x in (-0.075, 0.075)]),
    ], 'extras': {'eyes': eyes, 'brow': [0.105, 1.405, 0.205, 0.082, 0.022], 'top': 1.46, 'radius': 0.50, 'fur': 0.075, 'foot': -1.00}}


ALL = {'lodden': lodden, 'klump': klump, 'prikk': prikk, 'blekk': blekk, 'flaks': flaks, 'gele': gele, 'abra': abra, 'slenga': slenga, 'dusk': dusk, 'kong': kong, 'snorre': snorre, 'dukke': dukke, 'lusken': lusken, 'pysen': pysen, 'eskil': eskil, 'aria': aria}
