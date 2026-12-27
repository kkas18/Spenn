"""What two kinds of food become when they are stirred together (src/sim/recipes.ts). Same clay as the rest of the food (props.py).

Nobody ever sees them from behind (they only turn in the picture), so there they are left bare: a painted edge costs triangles."""
import numpy as np
from sdf import *
from creatures import curve
from props import S, one

GOLD, CRUST, CREAM, RED = '#e6a349', '#c9812f', '#fff8ec', '#e0152f'


def around(p):
    """How far round (from the front), and how far out, for what stands upright."""
    return np.arctan2(p[..., 0], p[..., 2]), np.sqrt(p[..., 0] ** 2 + p[..., 2] ** 2)


def face(p):
    """The same for what turns its face to us, like a wheel."""
    return np.arctan2(p[..., 0], p[..., 1]), np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2)


def lumps(p, n, k):
    return k * np.sin(p[..., 0] * n + 1) * np.sin(p[..., 1] * (n - 3)) * np.sin(p[..., 2] * (n - 1) + 2)


def disc(p, r, h, rnd):
    """A thick slice with its face to us."""
    dx = np.sqrt(p[..., 0] ** 2 + p[..., 1] ** 2) - r + rnd
    dy = np.abs(p[..., 2]) - h + rnd
    return np.minimum(np.maximum(dx, dy), 0) + np.sqrt(np.maximum(dx, 0) ** 2 + np.maximum(dy, 0) ** 2) - rnd


def drops(n, lo, hi, seed):
    """Places on a face: evenly spread, never in rows."""
    r = np.random.RandomState(seed)
    for i in range(n):
        q, u = i * 2.39996 + r.rand() * 0.3, lo + (hi - lo) * np.sqrt((i + 0.5) / n)
        yield u * np.cos(q), u * np.sin(q), q


def puffs():
    """A cream puff: two crisp halves, and more cream than there is room for."""
    def fn(f):
        p = f.p
        f.add(np.maximum(ell(p, (0, -0.07, 0), (0.225, 0.125, 0.225)) + lumps(p, 27, 0.013), -p[..., 1] - 0.165), 0.01, S(GOLD, gloss=0.35))
        for i in range(8):
            q = np.radians(i * 45 + 8)
            f.add(ell(p, (0.150 * np.sin(q), 0.035, 0.150 * np.cos(q)), (0.082, 0.070, 0.082)), 0.02, S(CREAM, gloss=0.6), hard=0.7, line=1)
        f.add(ell(p, (0.015, 0.155, 0), (0.200, 0.120, 0.200), rot(z=-9)) + lumps(p, 27, 0.013), 0.008, S(GOLD, gloss=0.35), hard=0.9, line=2)
        a, r = around(p)
        f.paint((p[..., 1] > 0.215 + 0.018 * np.sin(a * 5) + 0.010 * np.sin(a * 9 + 1)) * 1.0, S('#fffdf6', gloss=0.2))
    return one(fn, (-.28, -.21, -.28), (.28, .33, .28), 90, 1000, radius=0.23)


def scoops():
    """One scoop with a biscuit in it. (Its colour is changed for the other two: food.ts.)"""
    def fn(f):
        p = f.p
        f.add(sphere(p, (0, 0.0, 0), 0.215) + lumps(p, 19, 0.007), 0.01, S('#ff9ccb', gloss=0.7))
        for i in range(9):                                               # where the spoon let go of it
            q = np.radians(i * 40)
            f.add(ell(p, (0.175 * np.sin(q), -0.110 - 0.012 * (i % 2), 0.175 * np.cos(q)), (0.078, 0.052, 0.078)), 0.035, S('#ff9ccb', gloss=0.7))
        f.add(np.maximum(box(p, (0.085, 0.235, 0.02), (0.075, 0.135, 0.022), 0.012, rot(z=-24)), -1.0), 0.006, S('#dd9b4c', gloss=0.3), hard=0.9, line=1)
        w = (p - A(0.085, 0.235, 0.02)) @ rot(z=-24)
        net = (np.abs((w[..., 0] / 0.05) % 1 - 0.5) < 0.13) | (np.abs((w[..., 1] / 0.055) % 1 - 0.5) < 0.12)
        f.paint(net * (np.abs(w[..., 2]) > 0.012) * (np.abs(w[..., 0]) < 0.066) * (np.abs(w[..., 1]) < 0.126) * (np.abs(w[..., 2]) < 0.03), S('#a9642a', gloss=0.3))
        for i in range(9):
            u, v = np.radians(i * 137.5 + 40), 0.45 + 0.13 * i
            c = (0.212 * np.sin(v) * np.sin(u), 0.212 * np.cos(v), 0.212 * np.sin(v) * np.cos(u))
            t = A(np.cos(u * 3), 0.3, np.sin(u * 3)) * 0.028
            f.add(cone(p, A(*c) - t, A(*c) + t, 0.014, 0.014), 0.004, S(['#fff3b0', '#7fd8ea', '#b05cff'][i % 3], gloss=0.6), hard=0.9)
    return one(fn, (-.29, -.20, -.29), (.29, .42, .29), 90, 1300, radius=0.22)


def salad():
    """A slice of melon. (The other two are an orange and a kiwi: food.ts.)"""
    def fn(f):
        p = f.p
        q = p - A(0, 0.11, 0)
        a, r = face(q)
        d = np.maximum(disc(q, 0.30, 0.070, 0.03), q[..., 1] - 0.0)
        f.add(smin(d, d, 0.001)[0], 0.01, S('#ff4a5e', gloss=0.75))
        f.paint((r > 0.218) * (p[..., 2] > 0), S('#e9f7b4', gloss=0.6))
        f.paint((r > 0.246) * 1.0, S('#2f9a3e', gloss=0.7), line=1)
        for x, y in [(-0.125, -0.055), (-0.045, -0.075), (0.045, -0.065), (0.125, -0.060), (-0.085, -0.140), (0.0, -0.155), (0.085, -0.142)]:
            t = np.arctan2(x, -y)
            e = (q - A(x, y, 0)) @ rot(z=-np.degrees(t))
            f.paint(((e[..., 0] / 0.013) ** 2 + (e[..., 1] / 0.022) ** 2 < 1) * (p[..., 2] > 0.04), S('#2a1420', gloss=0.9))
    return one(fn, (-.34, -.24, -.11), (.34, .15, .11), 80, 700, fine=0.044, radius=0.24)


def salsa():
    """A crisp with as much on it as it can carry."""
    def fn(f):
        p = f.p
        bend = 0.9 * (p[..., 0] ** 2)
        q = p + np.stack([np.zeros_like(bend), np.zeros_like(bend), bend], -1)
        side = None
        for v in (90, 210, 330):                                          # three corners
            n = q[..., 0] * np.cos(np.radians(v + 180)) + q[..., 1] * np.sin(np.radians(v + 180)) - 0.135
            side = n if side is None else -smin(-side, -n, 0.07)[0]
        chip = -smin(-side, -(np.abs(q[..., 2]) - 0.026), 0.03)[0]
        f.add(chip * 0.9 + lumps(p, 33, 0.004), 0.006, S('#f3b737', gloss=0.35))
        f.paint((np.sin(p[..., 0] * 47 + 2) * np.sin(p[..., 1] * 41 + 1) > 0.72) * 1.0, S('#c9792a', gloss=0.3))
        f.add(ell(p, (0.0, -0.01, 0.055), (0.150, 0.125, 0.070)) + lumps(p, 37, 0.014), 0.012, S('#e8261a', gloss=0.95), hard=0.8, line=1)
        for i, (x, y, q) in enumerate(drops(7, 0.02, 0.088, 5)):
            z = 0.055 + 0.070 * np.sqrt(max(0, 1 - (x / 0.15) ** 2 - ((y) / 0.125) ** 2)) + 0.004
            f.add(box(p, (x, y - 0.01, z), (0.024, 0.017, 0.016), 0.008, rot(z=np.degrees(q))), 0.004, S(['#4fb53a', '#fff4d8', '#ff7a2a'][i % 3], gloss=0.6), hard=0.9)
    return one(fn, (-.30, -.24, -.14), (.30, .32, .16), 110, 1200, fine=0.016, radius=0.2)


def icecake():
    """A birthday, straight from the freezer."""
    def fn(f):
        p = f.p; a, r = around(p)
        f.add(cyl(p, (0, -0.04, 0), 0.285, 0.145, 0.035), 0.01, S('#ff8fc2', gloss=0.55))
        f.paint((p[..., 1] > -0.100) * (p[..., 1] < -0.035) * (p[..., 2] > -0.05), S(CREAM, gloss=0.5), line=1)
        run = -0.005 - 0.050 * np.sin(a * 6 + 0.6) - 0.020 * np.sin(a * 11)
        f.add(np.maximum(cyl(p, (0, 0.0, 0), 0.302, 0.128, 0.04), run - p[..., 1]), 0.008, S('#8fe6f2', gloss=0.85), hard=0.9, line=2)
        for i in range(7):
            q = np.radians(i * 360 / 7)
            f.add(cone(p, (0.205 * np.sin(q), 0.125, 0.205 * np.cos(q)), (0.205 * np.sin(q), 0.205, 0.205 * np.cos(q)), 0.064, 0.016), 0.012, S(CREAM, gloss=0.6), hard=0.8, line=3)
        f.add(sphere(p, (0, 0.175, 0), 0.066), 0.01, S(RED, gloss=1.0), hard=0.9, line=4)
        for i, (x, z, q) in enumerate(drops(7, 0.09, 0.15, 2)):
            t = A(np.cos(q * 2), 0, np.sin(q * 2)) * 0.024
            f.add(cone(p, A(x, 0.130, z) - t, A(x, 0.130, z) + t, 0.013, 0.013), 0.004, S(['#ff7ab8', '#fff3b0', '#8a5cff'][i % 3], gloss=0.6), hard=0.9)
    return one(fn, (-.34, -.22, -.34), (.34, .26, .34), 100, 2200, fine=0.034, radius=0.27)


def roll():
    """A Swiss roll, and it rolls."""
    def fn(f):
        p = f.p; a, r = face(p)
        wide = 0.118
        k = r / wide - a / (2 * np.pi) + 0.18
        turn = k - np.floor(k)
        inside = step(0.36, 0.33, r)
        dent = 0.016 * np.exp(-((turn - 0.5) / 0.2) ** 2) * inside * (p[..., 2] > 0.08)
        f.add(disc(p, 0.40, 0.215, 0.05) + dent, 0.01, S('#f7cf78', gloss=0.3))
        f.paint((r > 0.372) * 1.0, S('#cf8436', gloss=0.35), line=1)
        ends = (p[..., 2] > 0.12) * (r < 0.372)
        f.paint(ends * (np.abs(turn - 0.5) < 0.27), S('#fff6e6', gloss=0.6))
        f.paint(ends * (np.abs(turn - 0.44) < 0.13), S('#e8305c', gloss=0.85))
    return one(fn, (-.44, -.44, -.26), (.44, .44, .26), 100, 1900, fine=0.036, radius=0.4)


def pizza():
    """Thin, round, and much too hot."""
    def fn(f):
        p = f.p; a, r = around(p)
        f.add(cyl(p, (0, -0.012, 0), 0.31, 0.030, 0.02), 0.01, S('#d8361e', gloss=0.7))
        f.add(torus(p, (0, 0.0, 0), 0.315 + 0.003 * np.sin(a * 3 + 1) + 0.002 * np.sin(a * 5), 0.038 + 0.0025 * np.sin(a * 11 + 2), rot(x=90)), 0.008, S('#dd9240', gloss=0.35), hard=0.9, line=1)
        edge = 0.262 + 0.014 * np.sin(a * 7 + 1) + 0.010 * np.sin(a * 12)
        f.add(np.maximum(cyl(p, (0, 0.016, 0), 0.30, 0.020, 0.015), r - edge) + lumps(p, 25, 0.005), 0.008, S('#ffd65a', gloss=0.65), hard=0.9)
        for i in range(5):                                               # tomato
            q = np.radians(i * 72 + 12); u = 0.165
            f.add(cyl(p, (u * np.sin(q), 0.038, u * np.cos(q)), 0.074, 0.014, 0.010), 0.004, S('#e2261a', gloss=0.8), hard=0.9, line=2)
            f.paint((np.sqrt((p[..., 0] - u * np.sin(q)) ** 2 + (p[..., 2] - u * np.cos(q)) ** 2) < 0.046) * (p[..., 1] > 0.040), S('#ff6a4a', gloss=0.8))
        for i in range(5):                                               # chilli, and something green
            q = np.radians(i * 72 + 48); u = 0.135
            c, t = A(u * np.sin(q), 0.052, u * np.cos(q)), A(np.cos(q * 2 + 1), 0, np.sin(q * 2 + 1)) * 0.040
            f.add(chain(p, [c - t, c + A(0.012, 0.006, 0.012), c + t], [0.017, 0.021, 0.006], 0.01), 0.004, S('#f23a0c', gloss=0.95), hard=0.9, line=3)
        for i in range(6):
            q = np.radians(i * 60 + 20); u = 0.215 if i % 2 else 0.055
            f.add(ell(p, (u * np.sin(q), 0.040, u * np.cos(q)), (0.034, 0.010, 0.020), rot(y=i * 47)), 0.004, S('#3fa038', gloss=0.6), hard=0.9)
    return one(fn, (-.38, -.08, -.38), (.38, .10, .38), 120, 3000, fine=0.030, radius=0.31)


def stripes(f, y):
    p = f.p; a, r = around(p)
    z = (a / (2 * np.pi) * 9 + 0.10 * np.sin(p[..., 1] * 26)) % 1.0
    f.paint((np.abs(z - 0.5) < 0.20) * (p[..., 1] < y) * (p[..., 2] > -0.05) * (r > 0.09), S('#1f6b34', gloss=0.75))


def sorbet():
    """Half a melon, filled up with itself."""
    def fn(f):
        p = f.p
        f.add(np.maximum(sphere(p, (0, 0.04, 0), 0.43), p[..., 1] - 0.045), 0.01, S('#7cc653', gloss=0.75))
        stripes(f, 0.02)
        f.paint((p[..., 1] > 0.022) * 1.0, S('#eefac0', gloss=0.6), line=1)
        pink = S('#ff8b9e', gloss=0.6)
        for i, (x, z, r, y) in enumerate([(-0.175, 0.13, 0.180, 0.09), (0.185, 0.12, 0.175, 0.09), (0.0, -0.17, 0.190, 0.10), (0.0, 0.05, 0.200, 0.235)]):
            f.add(sphere(p, (x, y, z), r) + lumps(p, 29, 0.010), 0.012, pink if i < 3 else S('#ffa9b4', gloss=0.6), hard=0.8, line=2 + i)
        rr = np.random.RandomState(4)
        for u, v in [(-72, 1.05), (-38, 0.62), (-30, 1.36), (6, 1.02), (22, 0.50), (44, 1.42), (62, 0.92)]:   # the pips are chocolate
            u = np.radians(u)
            c = A(0.200 * np.sin(v) * np.sin(u), 0.235 + 0.200 * np.cos(v), 0.05 + 0.200 * np.sin(v) * np.cos(u))
            f.add(ell(p, c, (0.017, 0.026, 0.017), rot(*(rr.rand(3) * 60))), 0.004, S('#4a1c22', gloss=0.9), hard=0.9)
        for s in (1, -1):
            f.add(ell(p, (0.055 * s, 0.445, 0.05), (0.075, 0.016, 0.040), rot(z=24 * s)), 0.008, S('#3fae4a', gloss=0.6), hard=0.9, line=7)
    return one(fn, (-.48, -.44, -.48), (.48, .52, .48), 90, 1700, fine=0.040, radius=0.44)


def alaska():
    """Ice cream, and somebody has set fire to it."""
    def fn(f):
        p = f.p; a, r = around(p)
        f.add(cone(p, (0, -0.10, 0), (0, -0.42, 0), 0.160, 0.02), 0.01, S('#dd9b4c', gloss=0.3))
        t = (p[..., 1] + 0.42) / 0.34
        for s in (1, -1):
            k = (a / (2 * np.pi) * 7 + s * 1.25 * np.log(np.maximum(t, 0.02) + 0.25)) % 1.0
            f.paint((np.abs(k - 0.5) < 0.10) * (p[..., 2] > -0.02), S('#a9642a', gloss=0.3))
        for i, (y, w, h) in enumerate([(-0.020, 0.212, 0.085), (0.070, 0.180, 0.080), (0.150, 0.135, 0.070)]):   # whipped up in turns
            f.add(ell(p, (0.012 * (i % 2 * 2 - 1), y, 0), (w, h, w)) - 0.010 * np.cos(a * 7 + i * 2 + p[..., 1] * 18), 0.012, S('#fff3da', gloss=0.55), hard=0.8, line=1 + i)
            f.paint((np.cos(a * 7 + i * 2 + p[..., 1] * 18) > 0.62) * (np.abs(p[..., 1] - y - 0.02) < h * 0.5) * (r > w * 0.72), S('#e2a052', gloss=0.4), k=0.9)
        fire, core = S('#ff7a16', gloss=0.2), S('#ffd23e', gloss=0.2)
        for x, z, h, w, lean in [(0.0, 0.02, 0.34, 0.090, 0.05), (-0.085, 0.0, 0.21, 0.062, -0.05), (0.088, -0.01, 0.23, 0.064, 0.04)]:
            pts, rr = curve([(x, 0.185, z), (x + lean * 0.2, 0.185 + h * 0.34, z), (x + lean * 0.4, 0.185 + h * 0.70, z), (x + lean * 1.4, 0.185 + h, z)], [w * 0.72, w, w * 0.52, 0.006])
            f.add(chain(p, pts, rr, 0.02), 0.012, fire, hard=0.9, line=5)
        pts, rr = curve([(0.0, 0.205, 0.072), (0.002, 0.275, 0.080), (0.010, 0.355, 0.072), (0.026, 0.450, 0.050)], [0.038, 0.048, 0.030, 0.005])
        f.add(chain(p, pts, rr, 0.02), 0.004, core, hard=0.95)            # and hottest in the middle
    return one(fn, (-.26, -.47, -.26), (.26, .57, .26), 100, 1500, fine=0.044, radius=0.24)


def grill():
    """As thick as a steak, straight off the grill."""
    def fn(f):
        p = f.p; a, r = face(p)
        f.add(disc(p, 0.455, 0.150, 0.045), 0.01, S('#ff5a3c', gloss=0.8))
        for x, y in [(-0.23, 0.09), (-0.11, -0.03), (-0.20, -0.17), (0.02, 0.10), (-0.03, 0.27), (0.12, -0.05), (0.02, -0.22), (0.24, 0.07), (0.17, -0.22), (0.13, 0.23)]:   # pips
            e = (p - A(x, y, 0)) @ rot(z=np.degrees(np.arctan2(y, x)))
            f.paint(((e[..., 0] / 0.026) ** 2 + (e[..., 1] / 0.015) ** 2 < 1) * (p[..., 2] > 0.09), S('#2a1420', gloss=0.9))
        f.paint((r > 0.360) * (p[..., 2] > 0), S('#e9f3a0', gloss=0.6))
        u = (p[..., 0] - p[..., 1] * 0.8) * 0.7809                       # where the bars were
        f.paint((np.abs((u / 0.175 + 0.5) % 1 - 0.5) < 0.17) * (r < 0.360) * (p[..., 2] > 0.09), S('#7a2414', gloss=0.4))
        f.paint((r > 0.405) * 1.0, S('#2f9a3e', gloss=0.7), line=1)
    return one(fn, (-.50, -.50, -.20), (.50, .50, .20), 90, 1100, fine=0.036, radius=0.45)


ALL = {'puffs': puffs, 'scoops': scoops, 'salad': salad, 'salsa': salsa, 'icecake': icecake, 'roll': roll, 'pizza': pizza, 'sorbet': sorbet,
       'alaska': alaska, 'grill': grill}
