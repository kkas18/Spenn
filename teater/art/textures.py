"""The sheet of splats that lands on the scenery. python textures.py"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'img')


def splats(cell=512):
    """Four blots in a sheet: how thick the juice lies (white is thick)."""
    sheet = np.zeros((cell * 2, cell * 2))
    for i in range(4):
        r = np.random.RandomState(70 + i); s = 2; n = cell * s
        y, x = (np.mgrid[0:n, 0:n] / n - 0.5) * 2
        f = 0.36 ** 2 / (x ** 2 + y ** 2 + 1e-4)
        arms = r.randint(11, 15)
        for k in range(arms):
            a = (k + r.uniform(-.3, .3)) / arms * 2 * np.pi; L = r.uniform(0.42, 0.80); w = r.uniform(0.045, 0.085)
            for t in np.linspace(0.30, 1, 9):                      # a thin arm that ends in a drop
                rr = w * (0.62 if t < .92 else 1.25) * (1 - 0.35 * t if t < .92 else 1)
                f += rr ** 2 / ((x - np.cos(a) * L * t) ** 2 + (y - np.sin(a) * L * t) ** 2 + 1e-4) * (0.52 if t < .92 else 1)
        for k in range(r.randint(9, 15)):
            a = r.uniform(0, 2 * np.pi); L = r.uniform(0.62, 0.93); w = r.uniform(0.012, 0.045)
            f += 1.1 * w ** 2 / ((x - np.cos(a) * L) ** 2 + (y - np.sin(a) * L) ** 2 + 1e-5)
        h = np.clip((f - 1.0) / 1.6, 0, 1) ** 0.5
        h *= np.clip((1.0 - np.maximum(np.abs(x), np.abs(y))) / 0.05, 0, 1)
        h = gaussian_filter(h, n / 200)
        h = h * (0.86 + 0.14 * zoom(r.rand(12, 12), n / 12, order=3))
        h = np.clip(h, 0, 1).reshape(cell, s, cell, s).mean((1, 3))
        sheet[(i // 2) * cell:(i // 2 + 1) * cell, (i % 2) * cell:(i % 2 + 1) * cell] = h
    Image.fromarray((sheet * 255).astype(np.uint8), 'L').save(os.path.join(OUT, 'sol.png'), optimize=True)


if __name__ == '__main__':
    splats()
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
