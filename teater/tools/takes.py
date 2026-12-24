#!/usr/bin/env python3
"""More takes of what is heard the most: thuds, splats and whooshes. The first ones (from ../assets/sfx, by sfx.sh) are left as
they are; these come after them, as loud as they are.

    python3 tools/takes.py <folder with the previews 593984, 794272, 447929 and 445118 from freesound.org>

Thuds: Kenney's heavy soft impacts, lying in ../assets/sfx as beat_*.ogg. Splats: the recordings the others were made of (see
../CREDITS.md), a wet blow with a slap on top. Whooshes: noise through a filter that opens and shuts, as in ../tools/import_assets.py.
"""
import glob
import subprocess
import sys

import numpy as np

SR = 44100
RMS, PEAK = 10 ** (-20 / 20), 10 ** (-1 / 20)


def read(path, a=0.0, b=None, rate=1.0):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)[int(a * SR):None if b is None else int(b * SR)]
    n = int(len(x) / rate)
    return np.interp(np.arange(n) * rate, np.arange(len(x)), x)


def ends(x, i=0.002, o=0.03):
    """No clicks."""
    x = x.copy()
    i, o = min(len(x) // 4, int(i * SR)), min(len(x) // 3, int(o * SR))
    x[:i] *= np.linspace(0, 1, i)
    x[len(x) - o:] *= np.linspace(1, 0, o) ** 2
    return x


def loud(x):
    """How loud the active part is, as import_assets.py has it."""
    w = int(0.02 * SR)
    f = sorted((np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)), reverse=True)
    return np.mean(f[:max(1, len(f) // 3)])


def save(name, x):
    x = x * min(RMS / loud(x), PEAK / np.abs(x).max())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame',
                    '-q:a', '4', '-map_metadata', '-1', '-id3v2_version', '0', f'public/sfx/{name}.mp3'],
                   input=x.astype(np.float32).tobytes(), check=True)
    f = np.abs(np.fft.rfft(x * np.hanning(len(x))))
    print(f'{name:10} {len(x) / SR:.2f} s, {20 * np.log10(loud(x)):.1f} dB, peak {20 * np.log10(np.abs(x).max()):.1f} dB, '
          f'centre {(f * np.fft.rfftfreq(len(x), 1 / SR)).sum() / f.sum():.0f} Hz')


def layer(*parts):
    """(when, how loud, what) on top of each other."""
    n = max(int(t * SR) + len(x) for t, _, x in parts)
    y = np.zeros(n)
    for t, g, x in parts:
        i = int(t * SR)
        y[i:i + len(x)] += g * x / np.abs(x).max()
    return y


def whoosh(v, rng):
    n = int((0.26 + 0.05 * v) * SR)
    x, t = rng.uniform(-1, 1, n), np.arange(n) / n
    cut = 420 + (1250 + 260 * v) * np.sin(np.pi * t ** (0.8 + 0.25 * v))
    lo, hi = 1 - np.exp(-2 * np.pi * cut / SR), 1 - np.exp(-2 * np.pi * cut * 0.35 / SR)
    y, a, b = np.zeros(n), 0.0, 0.0
    for i in range(n):
        a += (x[i] - a) * lo[i]
        b += (a - b) * hi[i]
        y[i] = a - b
    return y * np.sin(np.pi * t ** (0.6 + 0.15 * v)) ** 2


if __name__ == '__main__':
    def rec(n, *a):
        return ends(read(glob.glob(f'{sys.argv[1]}/{n}_*')[0], *a))
    for i in range(5):
        save(f'thud_{5 + i}', ends(read(f'../assets/sfx/beat_{i}.ogg')))
    gel, slap, slug = 593984, 794272, 447929
    save('splat_3', layer((0, 1, rec(gel, 1.9, 2.3, 1.12)), (0.012, 0.55, rec(slap, 1.69, 1.95)), (0.06, 0.4, rec(slug, 0.3, 0.7, 1.2))))
    save('splat_4', layer((0, 0.9, rec(gel, 3.72, 4.1, 0.9)), (0, 0.6, rec(slap, 16.65, 16.86, 1.1)), (0.09, 0.45, rec(slug, 0.45, 0.85, 0.92))))
    save('splat_5', layer((0, 0.8, rec(445118, 0, 0.6, 1.18)), (0.01, 0.8, rec(gel, 0.16, 0.5, 0.82)), (0.05, 0.35, rec(slap, 2.68, 2.9, 0.85))))
    rng = np.random.default_rng(11)
    for v in range(2):
        save(f'whoosh_{3 + v}', whoosh(v, rng))
