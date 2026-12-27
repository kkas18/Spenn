"""Field -> mesh -> GLB (see sdf.py). Runs in the Blender Python module.

  python build.py [name ...]     writes ../public/models/<name>.glb
"""
import json, struct, sys, os
import numpy as np
import bpy
from skimage.measure import marching_cubes
from sdf import Field
import cut

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'models')


def _eval(fn, p, chunk=160000):
    out = np.empty(len(p), np.float32)
    for i in range(0, len(p), chunk):
        f = Field(p[i:i + chunk].astype(np.float64))
        fn(f)
        out[i:i + chunk] = f.d
    return out


def _grad(fn, p, e=2e-3):
    g = np.empty_like(p)
    for a in range(3):
        o = np.zeros(3); o[a] = e
        g[:, a] = _eval(fn, p + o) - _eval(fn, p - o)
    return g / (2 * e)


def _thin(v, f, tris, keep=None):
    """Blender: fewer triangles."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('m')
    me.from_pydata(v.tolist(), [], f.tolist())
    ob = bpy.data.objects.new('m', me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    if len(f) > tris:
        mod = ob.modifiers.new('d', 'DECIMATE')
        mod.ratio = tris / len(f)
        mod.use_collapse_triangulate = True
        if keep is not None:
            vg = ob.vertex_groups.new(name='k')
            q = np.clip(np.round(keep * 8) / 8, 0, 1)
            for lv in np.unique(q):
                vg.add(np.nonzero(q == lv)[0].tolist(), float(1 - lv), 'REPLACE')
            mod.vertex_group = 'k'
            mod.vertex_group_factor = 1.0
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        ob.data = me2
    me = ob.data
    n = len(me.vertices)
    vv = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', vv)
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    assert len(me.loops) == 3 * len(me.polygons), 'triangles only'
    return vv.reshape(-1, 3).astype(np.float64), li.reshape(-1, 3)


def mesh(fn, lo, hi, res, tris, bones, keep=None, fine=0.03, pen=0.016, soft=0.04):
    """`fine`: the longest edge across a border between two colours; `pen`: how wide the line on it is, if it has one;
    `soft`: how much rounder than it is the shape is lit."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    h = (hi - lo).max() / res
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    d = _eval(fn, g).reshape([len(a) for a in ax])
    v, f, _, _ = marching_cubes(d, 0.0, spacing=(h, h, h))
    v = v + lo
    f = f[:, ::-1]                       # outward
    v, f = _thin(v, f, tris, keep(v) if keep else None)

    def snap(v):                         # back onto the true surface
        for _ in range(3):
            g = _grad(fn, v)
            v = v - np.clip(_eval(fn, v), -h, h)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), 0.25)
        return v

    def probe(p):
        q = Field(p, bones)
        fn(q)
        return q
    v = snap(v)
    paints = cut.Paints(probe)
    v, f, ink = cut.cut(v, f, paints, snap, fine)
    # What has become nothing on the way is left out.
    far = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) > 1e-9
    f, ink = f[far], ink[far]
    # The normals are those of a slightly rounder shape: light and shadow get calm, clean edges.
    nrm = _grad(fn, v, soft)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    # Outward for sure (marching cubes' winding follows the field's sign).
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, c - a) * nrm[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    fl = probe(v)
    rp, ro, rt = cut.band(v, nrm, cut.borders(f, ink, paints.rows), pen)
    # Every colour has points of its own.
    u, inv = np.unique(np.stack([f.reshape(-1), np.repeat(ink, 3)], 1), axis=0, return_inverse=True)
    vi, row = u[:, 0], np.array(paints.rows)[u[:, 1]]
    return {'v': v[vi], 'n': nrm[vi], 'f': inv.reshape(-1, 3), 'col': row[:, :3], 'mask': row[:, 3:6], 'gloss': row[:, 6],
            'fur': np.where(row[:, 7] > 0.5, -1.0, fl.fur[vi]), 'w': fl.w[vi], 'paints': len(np.unique(ink)),
            'band': {'v': rp, 'n': nrm[ro], 'f': rt, 'w': fl.w[ro]}}


def occlusion(parts, fns):
    """Baked soft shadow: how closed in each point is, from the fields."""
    for m in parts:
        occ = np.zeros(len(m['v']))
        for i, (s, wt) in enumerate([(0.03, 1.0), (0.08, 0.8), (0.16, 0.55), (0.3, 0.35)]):
            q = m['v'] + m['n'] * s
            d = np.min([_eval(fn, q) for fn in fns], axis=0)
            occ += wt * np.clip((s - d) / s, 0, 1.4)
        m['ao'] = np.clip(1.0 - 0.42 * occ, 0.12, 1.0)


def join(parts):
    """All parts in one, and the lines on them last."""
    out, base = {}, 0
    fs, last = [], [m['band'] for m in parts if 'band' in m and len(m['band']['f'])]
    for m in parts:
        fs.append(m['f'] + base); base += len(m['v'])
    keys = ('v', 'n', 'col', 'mask', 'fur', 'gloss', 'w', 'ao')
    for k in keys:
        out[k] = np.concatenate([m[k] for m in parts])
    out['f'] = np.concatenate(fs)
    out['line'] = (base, np.zeros((0, 3), int))
    if last:
        n, ls = sum(len(b['v']) for b in last), []
        for b in last:
            ls.append(b['f'] + base); base += len(b['v'])
        zero = {'col': np.zeros((n, 3)), 'mask': np.zeros((n, 3)), 'fur': np.zeros(n), 'gloss': np.zeros(n), 'ao': np.ones(n)}
        for k in keys:
            out[k] = np.concatenate([out[k], zero[k] if k in zero else np.concatenate([b[k] for b in last])])
        out['line'] = (out['line'][0], np.concatenate(ls))
    return out


def write_glb(path, m, bones, extras):
    """bones: [(name, parent or None, (x, y, z))]"""
    names = [b[0] for b in bones]
    if m['w'].shape[1] < 4:
        m['w'] = np.pad(m['w'], ((0, 0), (0, 4 - m['w'].shape[1])))
    order = np.argsort(-m['w'], axis=1)[:, :4]
    wt = np.take_along_axis(m['w'], order, 1)
    wt[wt < 0.004] = 0
    wt /= np.maximum(wt.sum(1, keepdims=True), 1e-9)
    order = np.where(wt > 0, order, 0)
    # The bald triangles last: the fur is drawn from the first `furIndex` indices only.
    f = m['f']
    furry = (m['fur'][f].max(1) > 0.02) & (m['fur'][f].min(1) > -0.5)
    f = np.concatenate([f[furry], f[~furry], m['line'][1]])
    blobs, views, acc = [], [], []

    def put(arr, ctype, typ, target, norm=False, minmax=False):
        b = arr.tobytes()
        off = sum(len(x) for x in blobs)
        blobs.append(b + b'\0' * (-len(b) % 4))
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(b), **({'target': target} if target else {})})
        a = {'bufferView': len(views) - 1, 'componentType': ctype, 'count': len(arr), 'type': typ}
        if norm: a['normalized'] = True
        if minmax:
            a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        acc.append(a)
        return len(acc) - 1

    F, U8, U16 = 5126, 5121, 5123
    q8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)
    srgbish = lambda c: np.sqrt(np.clip(c, 0, 1))        # more steps in the darks; squared in the shader
    at = {
        'POSITION': put(m['v'].astype(np.float32), F, 'VEC3', 34962, minmax=True),
        'NORMAL': put(m['n'].astype(np.float32), F, 'VEC3', 34962),
        'JOINTS_0': put(order.astype(np.uint8), U8, 'VEC4', 34962),
        'WEIGHTS_0': put(wt.astype(np.float32), F, 'VEC4', 34962),
        '_TINT': put(np.concatenate([q8(srgbish(m['col'])), q8(m['ao'][:, None])], 1), U8, 'VEC4', 34962, True),
        '_MASK': put(np.concatenate([q8(m['mask']), q8(m['gloss'][:, None])], 1), U8, 'VEC4', 34962, True),
        '_FUR': put(m['fur'].astype(np.float32), F, 'SCALAR', 34962),
    }
    idx = put(f.reshape(-1).astype(np.uint16), U16, 'SCALAR', 34963)
    ibm = []
    for b in bones:
        M = np.eye(4); M[:3, 3] = -np.array(b[2]); ibm.append(M.T.reshape(-1))
    ib = put(np.array(ibm, np.float32), F, 'MAT4', None)
    pos = {b[0]: np.array(b[2], float) for b in bones}
    nodes = []
    for b in bones:
        t = pos[b[0]] - (pos[b[1]] if b[1] else 0)
        ch = [names.index(c[0]) for c in bones if c[1] == b[0]]
        nodes.append({'name': b[0], 'translation': t.tolist(), **({'children': ch} if ch else {})})
    nodes.append({'name': 'mesh', 'mesh': 0, 'skin': 0})
    ex = dict(extras); ex['furIndex'] = int(furry.sum() * 3)
    # The lines on it: from which point on, and how many indices at the end.
    ex['line'] = [int(m['line'][0]), int(len(m['line'][1]) * 3)]
    g = {'asset': {'version': '2.0', 'generator': 'spenn art/build.py'}, 'scene': 0,
         'scenes': [{'nodes': [0, len(nodes) - 1]}], 'nodes': nodes,
         'meshes': [{'primitives': [{'attributes': at, 'indices': idx, 'mode': 4}]}],
         'skins': [{'joints': list(range(len(bones))), 'inverseBindMatrices': ib, 'skeleton': 0}],
         'buffers': [{'byteLength': sum(len(b) for b in blobs)}], 'bufferViews': views, 'accessors': acc, 'extras': ex}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    bn = b''.join(blobs)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(bn)))
        fh.write(struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(bn), b'BIN\0') + bn)


def make(name, spec):
    bones = spec['bones']; names = [b[0] for b in bones]
    parts = [mesh(c['fn'], c['lo'], c['hi'], c['res'], c['tris'], names, c.get('keep'), c.get('fine', 0.03), c.get('pen', 0.016), c.get('soft', 0.04)) for c in spec['parts']]
    occlusion(parts, [c['fn'] for c in spec['parts']])
    m = join(parts)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.glb')
    write_glb(path, m, bones, spec.get('extras', {}))
    print('%-10s %5d tris %5d verts %4d KB %2d paints %4d in lines' % (
        name, len(m['f']), len(m['v']), os.path.getsize(path) // 1024, sum(q['paints'] for q in parts), len(m['line'][1])), flush=True)


if __name__ == '__main__':
    import creatures, dishes, props, scene
    everything = {**creatures.ALL, **props.ALL, **dishes.ALL, **scene.ALL}
    for n in sys.argv[1:] or [*everything, 'tittel']:
        if n == 'tittel':
            parts, bones, extras = scene.title()
            m = join(parts); write_glb(os.path.join(OUT, n + '.glb'), m, bones, extras)
            print('%-10s %5d tris %5d verts, %d bulbs' % (n, len(m['f']), len(m['v']), len(extras['bulbs'])), flush=True)
        else:
            make(n, everything[n]())
