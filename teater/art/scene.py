"""The house itself: gilt, lamps, a moon with a face, the audience, and the
title in letters with bulbs in them."""
import os
import numpy as np
import bpy
from sdf import *
from creatures import curve, along, sockets, METAL, P1, P2, P3, SKIN
from props import S, one, R, W

GOLD, DEEP = '#ffbe3d', '#c9781e'


def scroll(f, cx, cy, s, r, turns=1.35, th=0.075, z=0.0, start=0.0):
    """A gilt spiral, thick outside and thin within."""
    n = 26
    pts, rs = [], []
    for i in range(n):
        t = i / (n - 1); a = start + turns * 2 * np.pi * t
        q = r * (1 - t) ** 1.15 + 0.03
        pts.append((cx + s * q * np.cos(a), cy + q * np.sin(a), z + 0.05 * t)); rs.append(th * (1 - 0.62 * t))
    f.add(chain(f.p, pts, rs, 0.01), 0.03, S(GOLD, fur=METAL, gloss=0.78))
    f.add(sphere(f.p, pts[-1], th * 0.9), 0.02, S(GOLD, fur=METAL, gloss=0.78))


def kam():
    """The crest over the stage: a shield with a cinnamon bun."""
    g = S(GOLD, fur=METAL, gloss=0.8)

    def fn(f):
        p = f.p
        d = np.maximum(ell(p, (0, 0, 0), (0.78, 0.66, 0.5)), np.abs(p[..., 2]) - 0.10) - 0.03
        f.add(d, 0.02, S('#7d1230', gloss=0.55))
        f.add(torus(p * A(0.846, 1, 1), (0, 0, 0.10), 0.66, 0.075) * 0.9, 0.02, g)
        for i in range(22):
            a = 2 * np.pi * i / 22
            f.add(sphere(p, (0.665 * np.cos(a), 0.56 * np.sin(a), 0.16), 0.032), 0.01, g)
        for s in (1, -1):
            scroll(f, 1.10 * s, 0.02, s, 0.36, start=np.pi * 0.95)
            scroll(f, 1.62 * s, -0.17, s, 0.22, start=np.pi * 0.9, th=0.055)
            pts, rr = curve([(0.62 * s, -0.40, 0.02), (1.05 * s, -0.42, 0.04), (1.50 * s, -0.40, 0.02), (1.98 * s, -0.20, 0.0)], [0.085, 0.075, 0.055, 0.015])
            f.add(chain(p, pts, rr, 0.02), 0.03, g)
            pts, rr = curve([(0.45 * s, 0.56, 0.02), (0.62 * s, 0.74, 0.04), (0.42 * s, 0.86, 0.03), (0.22 * s, 0.76, 0.02)], [0.07, 0.065, 0.05, 0.02])
            f.add(chain(p, pts, rr, 0.02), 0.03, g)
        for i, h in ((-1, 0.18), (0, 0.27), (1, 0.18)):                                         # a small crown
            f.add(cone(p, (0.16 * i, 0.68, 0.03), (0.21 * i, 0.70 + h, 0.05), 0.065, 0.03), 0.03, g)
            f.add(sphere(p, (0.215 * i, 0.74 + h, 0.05), 0.05), 0.01, g)

    def bun(f):
        p = f.p * A(1, 1, 1)
        r = np.sqrt(p[..., 0] ** 2 + (p[..., 1] / 0.92) ** 2); a = np.arctan2(p[..., 1], p[..., 0])
        k = (r - 0.115 / (2 * np.pi) * a) / 0.115; groove = np.abs(k - np.floor(k) - 0.5) * 2
        d = ell(p, (0, 0, 0.12), (0.46, 0.42, 0.20)) + 0.035 * groove ** 6 * step(0.02, 0.09, r)
        f.add(d * 0.9, 0.01, S('#f0a64c', gloss=0.6)); f.paint(groove ** 5, S('#7b3812', gloss=0.8))
        rr = np.random.RandomState(5)
        for i in range(18):
            q, u = rr.rand() * 2 * np.pi, 0.06 + 0.33 * np.sqrt(rr.rand())
            z = 0.12 + 0.20 * np.sqrt(max(1 - (u / 0.46) ** 2, 0))
            f.add(box(p, (u * np.cos(q), u * .92 * np.sin(q), z), (0.022, 0.022, 0.016), 0.008, rot(*(rr.rand(3) * 90))), 0.004, S('#fffdf6', gloss=0.5), hard=0.9)
    return {'bones': R, 'parts': [{'fn': fn, 'lo': (-2.12, -.80, -.2), 'hi': (2.12, 1.1, .34), 'res': 250, 'tris': 5200},
                                  {'fn': bun, 'lo': (-.52, -.48, -.1), 'hi': (.52, .48, .38), 'res': 120, 'tris': 1800}], 'extras': {}}


def skjell():
    """A footlight: a scallop shell with the bulb's socket in it."""
    def fn(f):
        p = f.p; a = np.arctan2(p[..., 0], p[..., 1] + 0.06); r = np.sqrt(p[..., 0] ** 2 + (p[..., 1] + 0.06) ** 2)
        rim = 0.30 + 0.016 * np.cos(a * 11)
        sh = np.abs(sphere(p, (0, 0.02, 0.14), 0.27 + 0.008 * np.cos(a * 11))) - 0.012
        d = np.maximum(np.maximum(sh, p[..., 2] - 0.10 - 0.05 * p[..., 1]), -p[..., 1] - 0.12)
        d = np.maximum(d, r - rim - 0.05)
        f.add(d, 0.01, S(GOLD, fur=METAL, gloss=0.8))
        f.add(cyl(p, (0, -0.13, 0.03), 0.17, 0.028, 0.02), 0.02, S(DEEP, fur=METAL, gloss=0.7))
        f.add(cyl(p, (0, -0.07, 0.05), 0.05, 0.05, 0.012), 0.01, S('#5b3a1a', fur=METAL, gloss=0.6), hard=0.9)
    return one(fn, (-.36, -.18, -.2), (.36, .36, .22), 100, 1100)


def maane():
    """The moon is a lamp, and it is nobody's fool."""
    eyes = [(0.36, 0.20, 0.86, 0.235), (-0.36, 0.20, 0.86, 0.235)]

    def fn(f):
        p = f.p
        d = ell(p, (0, 0, 0), (1.20, 1.20, 0.95))
        for (x, y, z, r) in [(-.78, .52, .62, .20), (.80, .60, .52, .15), (.88, -.30, .60, .17), (-.95, -.25, .50, .13), (.10, .95, .52, .18), (-.52, -.86, .42, .20), (.45, -.95, .40, .12), (-.35, .82, .62, .09)]:
            q = sphere(p, (x, y, z), r); d = d + 0.05 * np.exp(-(np.maximum(q + r * .9, 0) / (r * .8)) ** 2) - 0.018 * np.exp(-((q) / (r * .28)) ** 2)
        for s in (1, -1):
            d = smin(d, sphere(p, (0.58 * s, -0.26, 0.66), 0.21), 0.14)[0]
        f.add(d, 0.1, S(SKIN, mask=P1, gloss=0.25, w={'root': 1}))
        q = p.copy(); q[..., 1] -= 0.62 * q[..., 0] ** 2
        cav = ell(q, (0, -0.52, 0.86), (0.36, 0.085, 0.3))
        f.cut(cav, 0.05, S('#7a3a18', gloss=0.3))
        f.add(ell(p, (0, -0.10, 0.99), (0.13, 0.12, 0.13)), 0.05, S(SKIN, mask=P1, gloss=0.25))
        for s in (1, -1):
            f.paint((1 - step(0.55, 1.05, ln((p - A(0.60 * s, -0.24, 0.84)) / A(0.21, 0.16, 0.25)))) * 0.75, S(SKIN, mask=P2, gloss=0.25))
        sockets(f, eyes, '#a8702a')
    return {'bones': [('root', None, (0, 0, 0)), ('head', 'root', (0, 0, 0))], 'parts': [{'fn': fn, 'lo': (-1.3, -1.3, -1.02), 'hi': (1.3, 1.3, 1.2), 'res': 120, 'tris': 4600}],
            'extras': {'eyes': eyes, 'brow': [0.36, 0.52, 0.98, 0.20, 0.055], 'radius': 1.2}}


def head(kind):
    """Someone in the stalls, seen from behind: a head and shoulders."""
    def fn(f):
        p = f.p; fur = S(SKIN, mask=P1, fur=1.0, gloss=0.1)
        d = pear(p, ((0, -0.62, 0.02), (0.62, 0.42, 0.38)), ((0, 0.0, 0), (0.42, 0.42, 0.40)), k=0.16)
        f.add(d, 0.1, fur)
        for s in (1, -1):
            if kind == 'bjorn':
                f.add(ell(p, (0.31 * s, 0.34, 0.0), (0.15, 0.15, 0.08)), 0.05, fur)
            elif kind == 'kanin':
                pts, rr = curve([(0.15 * s, 0.32, 0), (0.20 * s, 0.62, -0.02), (0.26 * s, 0.92, 0.02)], [0.10, 0.13, 0.05])
                f.add(chain(p, pts, rr, 0.04), 0.05, fur)
            elif kind == 'katt':
                f.add(cone(p, (0.24 * s, 0.26, 0), (0.33 * s, 0.56, 0), 0.16, 0.015), 0.05, fur)
            elif kind == 'fugl':
                for i in range(3):
                    f.add(cone(p, (0, 0.36, 0.02 * i), (0.10 * (i - 1) * s, 0.64 + 0.05 * (i == 1), -0.05), 0.07, 0.02), 0.04, fur)
    return {'bones': R, 'parts': [{'fn': fn, 'lo': (-.74, -.95, -.5), 'hi': (.74, 1.0, .5), 'res': 80, 'tris': 1300, 'uv': True}], 'extras': {'fur': 0.07}}


def pear(p, *es, k=0.25):
    d = ell(p, *es[0])
    for e in es[1:]:
        d = smin(d, ell(p, *e), k)[0]
    return d


ALL = {'kam': kam, 'skjell': skjell, 'maane': maane, 'bjorn': lambda: head('bjorn'), 'kanin': lambda: head('kanin'), 'katt': lambda: head('katt'), 'fugl': lambda: head('fugl')}


# ---------------------------------------------------------------- the title, from the real typeface

def title():
    """SPENN in letters a metre high, each hanging by itself (a bone each)."""
    here = os.path.dirname(os.path.abspath(__file__))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    font = bpy.data.fonts.load(os.path.join(here, 'tmp', 'Gluten-800.ttf'))
    from skimage.morphology import skeletonize
    from skimage.draw import polygon
    parts, bones, bulbs, x = [], [('root', None, (0, 0, 0))], [], 0.0
    for li, ch in enumerate('SPENN'):
        def solid(offset, extrude, bevel, z, tris):
            cu = bpy.data.curves.new('t', 'FONT'); cu.font = font; cu.body = ch; cu.size = 1.9
            cu.extrude, cu.bevel_depth, cu.bevel_resolution, cu.offset, cu.resolution_u = extrude, bevel, 1, offset, 2
            ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob)
            dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
            bm_tri(me, tris)
            me.shade_smooth(); me.set_sharp_from_angle(angle=0.62)
            n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float)
            li_ = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li_)
            nn = np.array([c.vector[:] for c in me.corner_normals])
            key = np.concatenate([li_[:, None], np.round(nn, 2)], 1); u, inv = np.unique(key, axis=0, return_inverse=True)
            vv = v[u[:, 0].astype(int)] + [0, 0, z]
            return vv, u[:, 1:4] / np.maximum(np.linalg.norm(u[:, 1:4], axis=1, keepdims=True), 1e-9), inv.reshape(-1, 3)
        rim = solid(0.035, 0.10, 0.045, 0.0, 900)       # the gilt box
        face = solid(-0.020, 0.012, 0.012, 0.135, 420)  # the lit front
        w = rim[0][:, 0].max() - rim[0][:, 0].min(); x0 = rim[0][:, 0].min(); y0 = -0.75
        cx = x - x0
        bone = 'l%d' % li; mid = x + w / 2
        bones.append((bone, 'root', (mid, 1.0, 0)))
        for k, (v, n, t) in enumerate((rim, face)):
            v = v + [cx, y0, 0]; m = len(v)
            parts.append({'v': v, 'n': n, 'uv': np.zeros((m, 2)), 'f': t,
                          'col': np.tile(lin(GOLD if k == 0 else '#ffffff'), (m, 1)), 'mask': np.tile([0, 0, 0] if k == 0 else [1, 0, 0], (m, 1)).astype(float),
                          'fur': np.full(m, METAL if k == 0 else 0.0), 'gloss': np.full(m, 0.42 if k == 0 else 0.55), 'bone': bone, 'ao': np.ones(m)})
        # The bulbs follow the middle of each stroke.
        v, n, t = face; res = 220
        lo, hi = v[:, :2].min(0) - .1, v[:, :2].max(0) + .1
        im = np.zeros((int((hi[1] - lo[1]) * res), int((hi[0] - lo[0]) * res)), bool)
        for tri in t[n[t].min(1)[:, 2] > 0.9]:
            q = (v[tri][:, :2] - lo) * res; rr, cc = polygon(q[:, 1], q[:, 0], im.shape); im[rr, cc] = True
        sk = np.argwhere(skeletonize(im)); pts = sk[:, ::-1] / res + lo
        from scipy.ndimage import distance_transform_edt
        dist = distance_transform_edt(im)[sk[:, 0], sk[:, 1]] / res
        order = np.lexsort((pts[:, 0], -pts[:, 1])); got = []
        pts = pts[order]; dist = dist[order]; pts = pts[dist > 0.05]
        # Greedy: walk along, keeping a set distance.
        cur = pts[0]; left = list(range(len(pts))); 
        while True:
            d = np.linalg.norm(pts - cur, axis=1)
            got.append(cur)
            ok = np.array([min(np.linalg.norm(q - g) for g in got) > 0.158 for q in pts])
            if not ok.any(): break
            cand = np.nonzero(ok)[0]; cur = pts[cand[np.argmin(d[cand])]]
        for g in got:
            bulbs.append([round(float(g[0] + cx), 3), round(float(g[1] + y0), 3), 0.19, li])
        x += w + 0.10
    W_ = x - 0.10
    names = [b[0] for b in bones]
    for m in parts:
        m['v'][:, 0] -= W_ / 2; w = np.zeros((len(m['v']), len(names))); w[:, names.index(m.pop('bone'))] = 1; m['w'] = w
    bones = [(n, p, (q[0] - W_ / 2 if p else 0, q[1], q[2])) for n, p, q in bones]
    return parts, bones, {'bulbs': [[round(b[0] - W_ / 2, 3)] + b[1:] for b in bulbs], 'width': W_}


def bm_tri(me, tris):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1.5e-3)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.05, verts=bm.verts, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if len(me.polygons) > tris:
        ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
        mod = ob.modifiers.new('d', 'DECIMATE'); mod.ratio = tris / len(me.polygons); mod.use_collapse_triangulate = True
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bm = bmesh.new(); bm.from_mesh(me2); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
