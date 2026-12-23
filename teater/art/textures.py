"""The painted pictures: stage boards and splats. python textures.py"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, map_coordinates

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'img')
rs = np.random.RandomState(11)


def noise(h, w, ny, nx, seed):
    """Smooth noise that repeats at the edges."""
    g = np.random.RandomState(seed).rand(ny, nx)
    y = np.arange(h) / h * ny; x = np.arange(w) / w * nx
    return map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3, mode='grid-wrap')


def boards(n=1024, planks=8):
    v, u = np.mgrid[0:n, 0:n] / n
    k = np.floor(u * planks).astype(int); f = u * planks - k
    off = rs.rand(planks)[k]
    warp = 0.05 * (noise(n, n, 3, planks * 2, 3) - .5) + 0.012 * (noise(n, n, 9, planks * 6, 4) - .5)
    ring = np.sin(((f + warp * planks * 1.6) * (5 + 5 * off) + 2.6 * noise(n, n, 2, planks, 5)) * 2 * np.pi)
    fine = 0.55 * noise(n, n, 6, 340, 6) + 0.45 * noise(n, n, 14, 500, 7)
    tone = 0.80 + 0.34 * rs.rand(planks)[k] + 0.10 * noise(n, n, 3, planks, 8)
    # A joint across each board at its own place.
    j = np.abs(((v - off) % 1.0) - 0.0); j = np.minimum(j, 1 - j)
    gap = np.exp(-(np.minimum(f, 1 - f) / 0.018) ** 2) + 0.9 * np.exp(-(j / 0.0022) ** 2)
    gap = np.clip(gap, 0, 1)
    nails = np.zeros((n, n))
    for b in range(planks):
        for dy in (-0.012, 0.012):
            for dx in (0.22, 0.78):
                cy, cx = (((np.where(k[0] == b)[0][0] / n) + dx / planks) * n), ((off[0, int((b + .5) * n / planks)] + dy) % 1) * n
                nails = np.maximum(nails, np.exp(-(((u * n - cy) ** 2 + (v * n - cx) ** 2) / 9.0) ** 2))
    shade = tone * (0.86 + 0.10 * ring + 0.22 * (fine - .5)) * (1 - 0.78 * gap) * (1 - 0.6 * nails)
    wear = np.clip(noise(n, n, 5, 5, 9) * 1.3 - 0.5, 0, 1)
    a, b = np.array([0.30, 0.125, 0.052]), np.array([0.62, 0.325, 0.150])
    c = a + (b - a) * np.clip(shade - 0.25, 0, 1.1)[..., None]
    c = c * (1 + 0.16 * wear[..., None])
    srgb = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
    Image.fromarray((np.clip(srgb(c), 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'gulv.webp'), quality=82, method=6)
    height = -1.3 * gap - 0.06 * ring - 0.12 * (fine - .5) - 0.4 * nails - 0.5 * (np.abs(f - .5) * 2) ** 6
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)); gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1))
    nz = 1.0; nx_, ny_ = -gx * 1.9, gy * 1.9; l = np.sqrt(nx_ ** 2 + ny_ ** 2 + nz)
    rough = np.clip(0.34 + 0.22 * wear + 0.25 * (fine - .5) + 0.5 * gap, 0.12, 1)
    im = np.stack([nx_ / l * .5 + .5, ny_ / l * .5 + .5, nz / l * .5 + .5], -1)
    Image.fromarray((im * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'gulv_n.webp'), quality=90, method=6)
    Image.fromarray(np.repeat((rough * 255).astype(np.uint8)[..., None], 3, -1)).resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'gulv_r.webp'), quality=80, method=6)


def splats(cell=256):
    """Four blots in a sheet: how thick the juice lies (white is thick)."""
    sheet = np.zeros((cell * 2, cell * 2))
    for i in range(4):
        r = np.random.RandomState(70 + i); s = 3; n = cell * s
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
        h = gaussian_filter(h, 1.6 * s)
        h = h * (0.86 + 0.14 * zoom(r.rand(12, 12), n / 12, order=3))
        h = np.clip(h, 0, 1).reshape(cell, s, cell, s).mean((1, 3))
        sheet[(i // 2) * cell:(i // 2 + 1) * cell, (i % 2) * cell:(i % 2 + 1) * cell] = h
    Image.fromarray((sheet * 255).astype(np.uint8), 'L').save(os.path.join(OUT, 'sol.png'), optimize=True)


if __name__ == '__main__':
    boards(); splats()
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
