"""Field -> mesh -> GLB (see sdf.py). Runs in the Blender Python module.

  python build.py [name ...]     writes ../public/models/<name>.glb
"""
import json, struct, sys, os
import numpy as np
import bpy
from skimage.measure import marching_cubes
from sdf import Field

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


def _thin(v, f, tris, uv, keep=None):
    """Blender: fewer triangles, and a UV unwrap for the fur."""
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
    if uv:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004)
        bpy.ops.uv.average_islands_scale()
        bpy.ops.object.mode_set(mode='OBJECT')
    n = len(me.vertices)
    vv = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', vv)
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    assert len(me.loops) == 3 * len(me.polygons), 'triangles only'
    if uv:
        uvs = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uvs)
        uvs = uvs.reshape(-1, 2)
    else:
        uvs = np.zeros((len(li), 2), np.float32)
    return vv.reshape(-1, 3).astype(np.float64), li.reshape(-1, 3), uvs


def mesh(fn, lo, hi, res, tris, bones, uv=False, keep=None):
    lo, hi = np.array(lo, float), np.array(hi, float)
    h = (hi - lo).max() / res
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]
    g = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    d = _eval(fn, g).reshape([len(a) for a in ax])
    v, f, _, _ = marching_cubes(d, 0.0, spacing=(h, h, h))
    v = v + lo
    f = f[:, ::-1]                       # outward
    v, f, uvs = _thin(v, f, tris, uv, keep(v) if keep else None)
    for _ in range(3):                   # back onto the true surface
        g = _grad(fn, v)
        v = v - np.clip(_eval(fn, v), -h, h)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), 0.25)
    nrm = _grad(fn, v)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    # Outward for sure (marching cubes' winding follows the field's sign).
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, c - a) * nrm[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
        uvs = uvs.reshape(-1, 3, 2)[:, ::-1].reshape(-1, 2)
    fl = Field(v, bones)
    fn(fl)
    # Split where the unwrap has seams.
    key = np.concatenate([f.reshape(-1, 1).astype(np.float64), np.round(uvs, 5)], 1)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    vi = uniq[:, 0].astype(int)
    if uv:
        t3 = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1).sum()
        t = uvs.reshape(-1, 3, 2); e1, e2 = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
        uniq[:, 1:3] *= np.sqrt(t3 / max(np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum(), 1e-9))
    return {'v': v[vi], 'n': nrm[vi], 'uv': uniq[:, 1:3], 'f': inv.reshape(-1, 3),
            'col': fl.col[vi], 'mask': fl.mask[vi], 'fur': fl.fur[vi], 'gloss': fl.gloss[vi], 'w': fl.w[vi]}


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
    out, base = {}, 0
    fs = []
    for m in parts:
        fs.append(m['f'] + base); base += len(m['v'])
    for k in ('v', 'n', 'uv', 'col', 'mask', 'fur', 'gloss', 'w', 'ao'):
        out[k] = np.concatenate([m[k] for m in parts])
    out['f'] = np.concatenate(fs)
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
    f = np.concatenate([f[furry], f[~furry]])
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
        'TEXCOORD_0': put(m['uv'].astype(np.float32), F, 'VEC2', 34962),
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
    parts = [mesh(c['fn'], c['lo'], c['hi'], c['res'], c['tris'], names, c.get('uv', False), c.get('keep')) for c in spec['parts']]
    occlusion(parts, [c['fn'] for c in spec['parts']])
    m = join(parts)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.glb')
    write_glb(path, m, bones, spec.get('extras', {}))
    print('%-10s %5d tris %5d verts %4d KB' % (name, len(m['f']), len(m['v']), os.path.getsize(path) // 1024), flush=True)


if __name__ == '__main__':
    import creatures, props, scene
    everything = {**creatures.ALL, **props.ALL, **scene.ALL}
    for n in sys.argv[1:] or [*everything, 'tittel']:
        if n == 'tittel':
            parts, bones, extras = scene.title()
            m = join(parts); write_glb(os.path.join(OUT, n + '.glb'), m, bones, extras)
            print('%-10s %5d tris %5d verts, %d bulbs' % (n, len(m['f']), len(m['v']), len(extras['bulbs'])), flush=True)
        else:
            make(n, everything[n]())
