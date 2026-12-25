// node art/pack.mjs [names]: the last step after Blender. Stores normals, hair
// directions and bone weights in bytes instead of floats (a third off the size
// and off what the graphics card has to fetch), and adds a second, lighter set
// of triangles over the same points for phones that need it. Safe to run twice.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
await S.ready;
const DIR = fileURLToPath(new URL('../public/models/', import.meta.url)),
  only = process.argv.slice(2);
const KEEP = 0.42,
  OFF = 0.02; // how many triangles are left, and how far a surface may move (of its size)
const FLOAT = 5126,
  BYTE = 5120,
  UBYTE = 5121,
  USHORT = 5123,
  N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 },
  T = { [FLOAT]: Float32Array, [BYTE]: Int8Array, [UBYTE]: Uint8Array, [USHORT]: Uint16Array };
let was = 0,
  is = 0,
  full = 0,
  low = 0;
for (const f of readdirSync(DIR).filter((f) => f.endsWith('.glb') && (!only.length || only.includes(f.slice(0, -4))))) {
  const raw = readFileSync(DIR + f),
    len = raw.readUInt32LE(12),
    j = JSON.parse(raw.subarray(20, 20 + len).toString()),
    bin = raw.subarray(28 + len);
  was += raw.length;
  if (j.extras.low) {
    is += raw.length;
    console.log(f, 'already packed');
    continue;
  }
  const get = (i) => {
    const a = j.accessors[i],
      v = j.bufferViews[a.bufferView],
      C = T[a.componentType],
      n = a.count * N[a.type],
      at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new C(new Uint8Array(bin.subarray(at, at + n * C.BYTES_PER_ELEMENT)).slice().buffer);
  };
  const views = [],
    acc = [],
    blobs = [];
  let at = 0;
  const put = (arr, a, target, stride) => {
    const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength),
      pad = (4 - (b.length % 4)) % 4;
    views.push({
      buffer: 0,
      byteOffset: at,
      byteLength: b.length,
      ...(target ? { target } : {}),
      ...(stride ? { byteStride: stride } : {}),
    });
    blobs.push(b, Buffer.alloc(pad));
    at += b.length + pad;
    acc.push({ ...a, bufferView: views.length - 1, byteOffset: undefined });
    return acc.length - 1;
  };
  const p = j.meshes[0].primitives[0],
    map = new Map(),
    pos = get(p.attributes.POSITION);
  for (const [k, i] of Object.entries(p.attributes)) {
    const a = j.accessors[i],
      d = get(i),
      n = a.count;
    let out = d,
      b = { ...a },
      stride;
    if (k === 'NORMAL') {
      out = new Int8Array(n * 4);
      for (let v = 0; v < n; v++) {
        const l = Math.hypot(d[v * 3], d[v * 3 + 1], d[v * 3 + 2]) || 1;
        for (let c = 0; c < 3; c++) out[v * 4 + c] = Math.round((d[v * 3 + c] / l) * 127);
      }
      b = { ...a, componentType: BYTE, normalized: true, min: undefined, max: undefined };
      stride = 4;
    }
    // Bone weights in bytes, the rounding given to the heaviest bone so they still add up.
    if (k === 'WEIGHTS_0') {
      out = new Uint8Array(n * 4);
      for (let v = 0; v < n; v++) {
        let s = 0,
          m = 0;
        for (let c = 0; c < 4; c++) {
          out[v * 4 + c] = Math.round(d[v * 4 + c] * 255);
          s += out[v * 4 + c];
          if (d[v * 4 + c] > d[v * 4 + m]) m = c;
        }
        out[v * 4 + m] += 255 - s;
      }
      b = { ...a, componentType: UBYTE, normalized: true, min: undefined, max: undefined };
    }
    map.set(k, put(out, b, 34962, stride));
  }
  const idx = get(p.indices),
    fur = j.extras.furIndex | 0;
  const ai = put(idx, j.accessors[p.indices], 34963);
  // The furry part and the rest by themselves, with the seam between them left alone.
  const thin = (part) => {
    if (part.length < 900) return part;
    const [r] = S.simplify(new Uint32Array(part), pos, 3, Math.floor((part.length * KEEP) / 3) * 3, OFF, [
      'LockBorder',
    ]);
    return Uint16Array.from(r);
  };
  // (The lines on it, last, are kept as they are.)
  const end = idx.length - (j.extras.line?.[1] ?? 0),
    a = thin(idx.subarray(0, fur)),
    b = thin(idx.subarray(fur, end)),
    c = idx.subarray(end),
    l = new Uint16Array(a.length + b.length + c.length);
  l.set(a);
  l.set(b, a.length);
  l.set(c, a.length + b.length);
  full += idx.length / 3;
  low += l.length / 3;
  const li = put(l, { componentType: USHORT, count: l.length, type: 'SCALAR' }, 34963);
  const skins = (j.skins ?? []).map((s) => ({
    ...s,
    inverseBindMatrices: put(get(s.inverseBindMatrices), j.accessors[s.inverseBindMatrices]),
  }));
  j.meshes[0].primitives[0] = { ...p, attributes: Object.fromEntries(map), indices: ai };
  j.skins = skins.length ? skins : undefined;
  j.accessors = acc;
  j.bufferViews = views;
  j.buffers = [{ byteLength: at }];
  j.extras = { ...j.extras, low: { index: li, fur: a.length } };
  j.extensionsUsed = ['KHR_mesh_quantization'];
  j.extensionsRequired = ['KHR_mesh_quantization'];
  let js = Buffer.from(JSON.stringify(j));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const body = Buffer.concat(blobs),
    h = Buffer.alloc(12),
    c1 = Buffer.alloc(8),
    c2 = Buffer.alloc(8);
  h.write('glTF', 0);
  h.writeUInt32LE(2, 4);
  h.writeUInt32LE(28 + js.length + body.length, 8);
  c1.writeUInt32LE(js.length, 0);
  c1.writeUInt32LE(0x4e4f534a, 4);
  c2.writeUInt32LE(body.length, 0);
  c2.writeUInt32LE(0x004e4942, 4);
  writeFileSync(DIR + f, Buffer.concat([h, c1, js, c2, body]));
  const size = 28 + js.length + body.length;
  is += size;
  console.log(
    f.padEnd(16),
    `${(raw.length / 1024).toFixed(0)} -> ${(size / 1024).toFixed(0)} kB`,
    `${idx.length / 3} -> ${l.length / 3} triangles (${((l.length / idx.length) * 100).toFixed(0)}%)`,
  );
}
console.log(`${(was / 1e6).toFixed(2)} -> ${(is / 1e6).toFixed(2)} MB, triangles ${full} -> ${low}`);
