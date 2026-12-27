"""Food, and the things on the stage. Same clay as the creatures."""
import numpy as np
from sdf import *
from creatures import curve, along, METAL, P1, P2, P3, SKIN

R = [('root', None, (0, 0, 0))]
W = {'root': 1}


def S(col=SKIN, **k):
    k.setdefault('w', W)
    return Skin(col, **k)


def one(fn, lo, hi, res, tris, fine=0.02, pen=0.012, soft=0.02, **ex):
    return {'bones': R, 'parts': [{'fn': fn, 'lo': lo, 'hi': hi, 'res': res, 'tris': tris, 'fine': fine, 'pen': pen, 'soft': soft}], 'extras': ex}


def tomat():
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 2]); r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2)
        d = ell(p, (0, 0, 0), (0.262, 0.222, 0.262)) + 0.012 * np.cos(a * 5) * step(0.02, 0.2, r)
        d = d + 0.05 * np.exp(-(r / 0.07) ** 2) * step(0.0, 0.2, p[..., 1])
        f.add(d, 0.02, S('#d81f14', gloss=0.92))
        f.paint(step(0.06, 0.2, p[..., 1]) * (1 - step(0.03, 0.16, r)), S('#e8662a', gloss=0.92), k=0.5)
        for i in range(5):
            q = np.radians(i * 72 + 10)
            pts, rr = curve([(0, 0.185, 0), (0.085 * np.sin(q), 0.215, 0.085 * np.cos(q)), (0.175 * np.sin(q), 0.200, 0.175 * np.cos(q)), (0.215 * np.sin(q), 0.235, 0.215 * np.cos(q))], [0.022, 0.030, 0.020, 0.006], 3)
            f.add(chain(p, pts, rr, 0.01), 0.012, S('#3f9a2c', gloss=0.4), hard=0.8, line=1)
        f.add(chain(p, [(0, 0.19, 0), (0.01, 0.27, 0.01), (0.035, 0.32, 0.02)], [0.022, 0.018, 0.022], 0.01), 0.015, S('#4f8f2c', gloss=0.4), hard=0.8, line=1)
    return one(fn, (-.32, -.28, -.32), (.32, .38, .32), 90, 1100, radius=0.25)


def pai():
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 2]); r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2)
        f.add(cyl(p, (0, -0.10, 0), 0.24 + 0.012 * np.cos(a * 22), 0.075, 0.02, r2=0.31 + 0.014 * np.cos(a * 22)), 0.01, S('#d9954a', gloss=0.35))
        for i in range(9):
            q = np.radians(i * 40)
            f.add(ell(p, (0.20 * np.sin(q), 0.0, 0.20 * np.cos(q)), (0.085, 0.085, 0.085)), 0.03, S('#fff8ec', gloss=0.6), hard=0.6, line=1)
        t = np.clip(p[..., 1] / 0.30, 0, 1)
        sw = 0.022 * np.cos(a * 5 + p[..., 1] * 26)
        f.add(cone(p, (0, 0.0, 0), (0, 0.24, 0), 0.19, 0.035) - sw * (1 - t), 0.03, S('#fff8ec', gloss=0.6), hard=0.6, line=1)
        f.add(sphere(p, (0, 0.285, 0), 0.062), 0.01, S('#e0152f', gloss=1.0), hard=0.9, line=2)
    return one(fn, (-.38, -.22, -.38), (.38, .40, .38), 100, 1500, radius=0.27)


def iskrem():
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 2])
        n = 0.012 * np.sin(p[..., 0] * 31 + 1) * np.sin(p[..., 1] * 27) * np.sin(p[..., 2] * 29)
        f.add(cone(p, (0, -0.06, 0), (0, -0.40, 0), 0.165, 0.02), 0.01, S('#dd9b4c', gloss=0.3))
        t = (p[..., 1] + 0.40) / 0.34                                                                   # the waffle: a net drawn on it
        for s in (1, -1):
            k = (a / (2 * np.pi) * 7 + s * 1.25 * np.log(np.maximum(t, 0.02) + 0.25)) % 1.0
            f.paint((np.abs(k - 0.5) < 0.10) * 1.0, S('#a9642a', gloss=0.3))
        f.add(sphere(p, (0, 0.06, 0), 0.215) + n, 0.012, S('#8fe6f2', gloss=0.7), hard=0.8, line=1)
        for i, (q, l) in enumerate([(0, .15), (62, .09), (125, .17), (190, .10), (250, .14), (310, .08)]):
            q = np.radians(q)
            f.add(cone(p, (0.175 * np.sin(q), -0.02, 0.175 * np.cos(q)), (0.165 * np.sin(q), -0.05 - l, 0.165 * np.cos(q)), 0.05, 0.034), 0.035, S('#8fe6f2', gloss=0.7), hard=0.6, line=1)
        f.add(sphere(p, (0.02, 0.29, 0.02), 0.052), 0.01, S('#ff5a7a', gloss=1.0), hard=0.9, line=2)
        for i in range(12):
            u, v = np.radians(i * 137.5), 0.25 + 0.09 * i
            c = (0.215 * np.sin(v) * np.sin(u), 0.06 + 0.215 * np.cos(v), 0.215 * np.sin(v) * np.cos(u))
            t = A(np.cos(u * 3), 0.3, np.sin(u * 3)) * 0.028
            f.add(cone(p, A(*c) - t, A(*c) + t, 0.013, 0.013), 0.004, S(['#ff7ab8', '#fff3b0', '#8a5cff'][i % 3], gloss=0.6), hard=0.9)
    return one(fn, (-.27, -.46, -.27), (.27, .38, .27), 110, 2400, radius=0.23)


def melon():
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 1])
        f.add(ell(p, (0, 0, 0), (0.46, 0.46, 0.56)), 0.01, S(SKIN, mask=P1, gloss=0.75))
        f.add(cone(p, (0, 0, 0.54), (0.03, 0.05, 0.64), 0.03, 0.024), 0.03, S('#7a8a3a', gloss=0.3), hard=0.8, line=1)
    return one(fn, (-.55, -.55, -.66), (.55, .55, .72), 60, 1400, radius=0.48)


def chili():
    def fn(f):
        p = f.p
        pts, rr = curve([(0, 0.20, 0), (0.01, 0.05, 0), (0.0, -0.12, 0.0), (-0.07, -0.27, 0.0), (-0.17, -0.34, 0.0)], [0.10, 0.115, 0.09, 0.055, 0.012])
        f.add(chain(p, pts, rr, 0.02), 0.01, S('#e3170c', gloss=0.95))
        f.add(np.maximum(sphere(p, (0, 0.215, 0), 0.112), 0.215 - p[..., 1]), 0.01, S('#3f9a2c', gloss=0.5), hard=0.9, line=1)
        f.add(chain(p, [(0, 0.29, 0), (0.02, 0.38, 0), (0.08, 0.43, 0)], [0.028, 0.02, 0.026], 0.01), 0.02, S('#4f8f2c', gloss=0.4), hard=0.9, line=1)
    return one(fn, (-.24, -.42, -.18), (.20, .50, .18), 90, 800, radius=0.2)


BITES = [(-42, 0.42, 0.215), (12, 0.345, 0.235)]          # where (degrees, seen from above), how far out, how wide


def bolle(bites=0):
    """A cinnamon bun, the thing it is all about; with so many bites taken out of it."""
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 2], p[..., 0]); r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2)
        b = 0.105 / (2 * np.pi)
        k = (r - b * a) / 0.105
        groove = np.abs(k - np.floor(k) - 0.5) * 2                      # 1 at the seam of the roll
        h = 0.155 + 0.05 * np.sqrt(np.clip(1 - (r / 0.40) ** 2, 0, 1))
        d = ell(p, (0, 0.0, 0), (0.40, h.max() if np.ndim(h) else h, 0.40))
        d = np.maximum(d, -p[..., 1] - 0.115)
        top = step(-0.02, 0.06, p[..., 1])
        d = d + 0.042 * groove ** 6 * top * step(0.02, 0.09, r)
        f.add(d * 0.9, 0.01, S('#e79a45', gloss=0.55))
        f.paint(groove ** 5 * top, S('#7b3812', gloss=0.75))
        f.paint(1 - step(-0.11, -0.02, p[..., 1]), S('#c9752a', gloss=0.3), k=0.6)
        rr = np.random.RandomState(3)
        for i in range(26):
            q, u = rr.rand() * 2 * np.pi, 0.05 + 0.29 * np.sqrt(rr.rand())
            y = 0.205 * np.sqrt(max(1 - (u / 0.40) ** 2, 0)) - 0.004
            f.add(box(p, (u * np.cos(q), y, u * np.sin(q)), (0.02, 0.016, 0.02), 0.008, rot(*(rr.rand(3) * 90))), 0.004, S('#fffdf6', gloss=0.5), hard=0.9)
        if bites:
            rim = None
            for v, out, wide in BITES[:bites]:
                v = np.radians(v); cx, cz = out * np.cos(v), out * np.sin(v)
                q = np.sqrt((p[..., 0] - cx) ** 2 + (p[..., 2] - cz) ** 2) - (wide - 0.055)
                for i in range(-2, 3):                                   # one tooth beside the other
                    t = v + np.pi + i * 0.80
                    e = np.sqrt((p[..., 0] - cx - (wide - 0.085) * np.cos(t)) ** 2 + (p[..., 2] - cz - (wide - 0.085) * np.sin(t)) ** 2) - 0.085
                    q = smin(q, e, 0.012)[0]
                rim = q if rim is None else smin(rim, q, 0.012)[0]
            if bites > 1:                                                # (nothing is left hanging between the two)
                rim = smin(rim, np.maximum(0.245 - p[..., 0], np.abs(p[..., 2] + 0.03) - 0.14), 0.03)[0]
            # Slanting: from above one sees the light dough.
            f.cut((rim - 0.36 * (p[..., 1] + 0.02)) * 0.94, 0.008, S('#ffe9bd', gloss=0.1), line=3)
    return one(fn, (-.46, -.16, -.46), (.46, .28, .46), 150, 2800 if bites else 3600, radius=0.38)


def panne():
    def fn(f):
        p = f.p
        d = np.abs(cyl(p, (0, 0.09, 0), 0.40, 0.20, 0.07)) - 0.016
        d = np.maximum(d, -(p[..., 1] + 0.09))
        f.add(d, 0.01, S('#c9d2dc', fur=METAL, gloss=0.80))
        f.add(torus(p, (0, -0.085, 0), 0.40, 0.024, rot(x=90)), 0.012, S('#dfe6ee', fur=METAL, gloss=0.85))
        f.add(box(p, (0.66, -0.02, 0), (0.28, 0.028, 0.055), 0.026, rot(z=-7)), 0.02, S('#2c2430', gloss=0.45), hard=0.8, line=1)
        f.add(cone(p, (0.36, -0.045, 0), (0.46, -0.04, 0), 0.034, 0.030), 0.02, S('#dfe6ee', fur=METAL, gloss=0.85), hard=0.8)
        f.add(ell(p, (-0.17, 0.27, 0.20), (0.09, 0.035, 0.08)), 0.03, S('#aeb8c4', fur=METAL, gloss=0.6))   # a dent
    return one(fn, (-.48, -.16, -.48), (1.0, .36, .48), 150, 1700)


def paraply():
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 2]); r = np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2)
        s = np.abs(np.sin(a * 4))
        q = p.copy(); q[..., 1] = p[..., 1] - 0.10 * s * (r / 0.8) ** 2
        d = np.abs(ell(q, (0, 0.0, 0), (0.84, 0.50, 0.84))) - 0.011
        d = np.maximum(d, 0.05 - q[..., 1])
        f.add(d * 0.85, 0.01, S(SKIN, mask=P1, gloss=0.45))
        f.paint(step(-0.06, 0.06, np.sin(a * 4)), S(SKIN, mask=P2, gloss=0.45))
        f.add(cone(p, (0, 0.50, 0), (0, -0.88, 0), 0.018, 0.018), 0.006, S('#d9dde6', fur=METAL, gloss=0.8), hard=0.9)
        f.add(cone(p, (0, 0.48, 0), (0, 0.62, 0), 0.028, 0.012), 0.01, S('#d9dde6', fur=METAL, gloss=0.8), hard=0.9)
        pts, rr = curve([(0, -0.84, 0), (0, -1.00, 0), (0.06, -1.09, 0), (0.14, -1.05, 0), (0.15, -0.97, 0)], [0.034] * 5)
        f.add(chain(p, pts, rr, 0.01), 0.006, S(SKIN, mask=P3, gloss=0.6), hard=0.9)
        for i in range(8):
            q2 = np.radians(i * 45)
            f.add(sphere(p, (0.845 * np.sin(q2), 0.045, 0.845 * np.cos(q2)), 0.022), 0.006, S(SKIN, mask=P3, gloss=0.6), hard=0.9)
    return one(fn, (-.92, -1.16, -.92), (.92, .68, .92), 170, 3400)


def sekk():
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 2])
        d = ell(p, (0, -0.10, 0), (0.42, 0.44, 0.40))
        d = smin(d, cone(p, (0, 0.20, 0), (0, 0.44, 0), 0.20, 0.09), 0.12)[0]
        d = smin(d, cone(p, (0, 0.44, 0), (0, 0.58, 0), 0.07, 0.17), 0.05)[0]
        d = d + 0.013 * np.cos(a * 9 + 0.6 * np.sin(p[..., 1] * 9)) * step(0.05, 0.40, p[..., 1]) + 0.004 * np.sin(p[..., 1] * 16 + a * 2)
        f.add(d, 0.01, S('#c99a5e', gloss=0.05))
        for i, y in enumerate((0.42, 0.458, 0.496)):
            f.add(torus(p, (0, y, 0), 0.098, 0.026, rot(x=90)), 0.004, S('#f0dcae', gloss=0.15), hard=0.9, line=1 + i % 2)
        f.add(np.maximum(np.abs(d) - 0.016, box(p, (0.10, -0.12, 0.40), (0.13, 0.12, 0.2), 0.02, rot(z=12))), 0.006, S('#b0503a', gloss=0.1), hard=0.9, line=4)
    return one(fn, (-.50, -.62, -.50), (.50, .70, .52), 130, 3400, fine=0.03, pen=0.016, soft=0.05, radius=0.44)


def gong():
    def fn(f):
        p = f.p; r = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2)
        z = p[..., 2] - 0.09 * np.cos(np.clip(r / 0.21, 0, 1) * np.pi / 2) ** 0.8 + 0.09 * step(0.52, 0.62, r)
        f.add(np.maximum(np.abs(z) - 0.022, r - 0.62) * 0.8, 0.01, S('#d99a3c', fur=METAL, gloss=0.72))
        # Rings beaten into it: a lighter boss, a dark band with a line on either side, a lighter rim.
        for r0, r1, c, n in ((0.0, 0.21, '#eeb552', 1), (0.375, 0.44, '#b97a2a', 2), (0.545, 0.9, '#eeb552', 3)):
            f.paint(((r >= r0) & (r < r1)) * 1.0, S(c, fur=METAL, gloss=0.72), line=n)
    return one(fn, (-.70, -.70, -.22), (.70, .70, .22), 130, 3200, fine=0.035, pen=0.014, soft=0.03, radius=0.6)


def pinata():
    """A paper star full of sweets."""
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 1]); r = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2)
        k = np.abs(((a / (2 * np.pi) * 5) % 1.0) - 0.5) * 2
        R = 0.25 + 0.30 * k ** 1.2
        d = np.maximum((r - R) * 0.75, np.abs(p[..., 2]) - 0.15 * (1 - 0.5 * r / 0.55)) - 0.03
        d = d + 0.008 * np.abs(np.sin(p[..., 1] * 40))
        f.add(d, 0.01, S('#ff5fa2', gloss=0.15))
        band = np.floor(p[..., 1] * 40 / np.pi / 2)
        for i, c in enumerate(['#ffd23f', '#38c6d9', '#ff7a3d', '#7a5cff']):
            f.paint((band % 5 == i) * 1.0, S(c, gloss=0.15))
        for s in (1, -1):
            f.add(sphere(p, (0.09 * s, 0.05, 0.155), 0.045), 0.006, S('#ffffff', gloss=0.8), hard=0.9, line=1)
            f.add(sphere(p, (0.085 * s, 0.045, 0.192), 0.022), 0.004, S('#1a1024', gloss=0.9), hard=0.9)
    return one(fn, (-.62, -.56, -.26), (.62, .64, .28), 130, 2600, radius=0.42)


def mikrofon():
    """What they are to sing into: an old fat one with bars before its mouth, that comes down from the ceiling on its cord. The
    lamp on its brow is lit for as long as somebody listens (P1)."""
    def fn(f):
        p = f.p; x, y, z = p[..., 0], p[..., 1], p[..., 2]
        steel, dark, gold = S('#cdd6e6', fur=METAL, gloss=0.85), S('#3d2a50', gloss=0.3), S('#f2b13c', fur=METAL, gloss=0.75)
        # What it hangs by: the cord goes into a cap, and the cap sits on a neck.
        f.add(cone(p, (0, 0.52, 0), (0, 0.62, 0), 0.075, 0.045), 0.01, gold)
        f.add(cone(p, (0, 0.36, 0), (0, 0.50, 0), 0.085, 0.06), 0.02, steel)
        # The head: rounder above than below. Inside it is dark.
        q = p / A(0.29, 0.38, 0.24)
        d = (ln(q) - 1) * 0.24
        f.add(d + 0.034, 0.02, dark)
        # The bars stand up and down before the dark, all the way round.
        a = np.arctan2(x / 0.29, z / 0.24)
        gap = 0.034 - np.abs(((a / (2 * np.pi) * 18 + 0.5) % 1.0) - 0.5) * 2 * np.pi * 0.26 / 18
        f.add(np.maximum(d, -gap), 0.008, steel, line=1)
        # A cap above, a cup below, and a band across the middle.
        f.add(np.maximum(d - 0.014, 0.185 - y), 0.01, steel, line=1)
        f.add(np.maximum(d - 0.014, y + 0.215), 0.01, steel, line=1)
        f.add(np.maximum(d - 0.022, np.abs(y + 0.02) - 0.058), 0.01, gold, line=1)
        # The lamp, in a setting of its own.
        f.add(cone(p, (0, 0.235, 0.09), (0, 0.247, 0.16), 0.138, 0.122), 0.008, gold, line=1)
        f.add(sphere(p, (0, 0.260, 0.245), 0.110), 0.002, S(SKIN, mask=P1, gloss=0.8), hard=0.9, line=1)
    return one(fn, (-.36, -.44, -.31), (.36, .72, .42), 170, 3600, fine=0.022, pen=0.013, soft=0.02)


ALL = {'tomat': tomat, 'pai': pai, 'iskrem': iskrem, 'melon': melon, 'chili': chili, 'bolle': bolle, 'bolle1': lambda: bolle(1),
       'bolle2': lambda: bolle(2), 'panne': panne, 'paraply': paraply, 'sekk': sekk, 'gong': gong, 'pinata': pinata, 'mikrofon': mikrofon}


def sprettert():
    """The slingshot: a crooked branch, oiled by many hands. (The grain is drawn by the shader: pattern 8 in skin.ts.)"""
    def fn(f):
        p = f.p
        g = 0.006 * np.sin(p[..., 1] * 9 + 3 * np.sin(p[..., 0] * 7))
        wood = S(SKIN, mask=P1, gloss=0.42)
        pts, rr = curve([(0.02, -1.25, 0), (-0.03, -0.7, 0.0), (0.02, -0.2, 0.0), (0.0, 0.02, 0.0)], [0.165, 0.145, 0.15, 0.17])
        f.add(chain(p, pts, rr, 0.03) + g, 0.02, wood)
        for s in (1, -1):
            pts, rr = curve([(0, -0.02, 0), (0.24 * s, 0.16, 0.0), (0.47 * s, 0.46, 0.0), (0.53 * s, 0.84, 0.01), (0.55 * s, 1.0, 0.01)], [0.155, 0.135, 0.115, 0.102, 0.112])
            f.add(chain(p, pts, rr, 0.03) + g, 0.05, wood)
        f.add(cone(p, (0.05, -0.42, 0.10), (0.17, -0.345, 0.17), 0.055, 0.040), 0.03, wood)              # a branch that was cut off
        f.paint((((p - A(0.17, -0.345, 0.17)) @ A(0.77, 0.48, 0.45)) > 0.012) * (ln(p - A(0.17, -0.345, 0.17)) < 0.09), S('#e2b277', gloss=0.3), line=1)
        for s in (1, -1):                                                                               # cut ends and binding
            f.paint((p[..., 1] > 1.068) * (np.sign(p[..., 0]) == s), S('#e2b277', gloss=0.3), line=1)
            for i in range(4):
                f.add(torus(p, (0.541 * s, 0.79 + i * 0.046, 0.01), 0.104, 0.027, rot(x=90)), 0.004, S('#f3e6cf', gloss=0.2), hard=0.9, line=2 + i % 2)
        for i in range(9):                                                                              # the grip
            y = -1.02 + i * 0.066
            f.add(torus(p, (0.0 - 0.02 * np.sin(i), y, 0), 0.156, 0.040, rot(x=90, z=5)), 0.004, S('#c22f3a' if i % 2 else '#d94650', gloss=0.35), hard=0.9, line=4 + i % 2)
    return one(fn, (-.75, -1.42, -.28), (.75, 1.2, .32), 220, 6400, fine=0.028, pen=0.013, soft=0.025)


ALL['sprettert'] = sprettert
