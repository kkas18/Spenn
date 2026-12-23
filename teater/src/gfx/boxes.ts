import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU } from '../core/math';
import { shared } from './skin';

/** The boxes along the walls, with the best seats and the smallest lamps.
 *  Only a wide screen sees them; a phone held upright never draws them. */
const W = 1.18, H = 2.55, SPRING = 1.55, DEEP = 0.78;                // half the opening, its height, where the arch begins, how far the balcony comes out
/** Where they are: x (both sides), y of the floor. */
export const BOXES: readonly [number, number][] = [[7.35, 1.32], [7.35, 5.62], [10.95, 1.32], [10.95, 5.62], [14.55, 1.32], [14.55, 5.62]];
export const WALL = 2.1;

function arch(grow: number): THREE.Path {
  const p = new THREE.Path(), w = W + grow, r = H - SPRING + grow; p.moveTo(-w, -grow); p.lineTo(w, -grow); p.lineTo(w, SPRING); p.absellipse(0, SPRING, w, r, 0, Math.PI, false, 0); p.lineTo(-w, -grow); return p;
}
const flat = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };

/** Half of the front of a balcony seen from above, as a wall of cloth or as a rail. */
function bow(y0: number, y1: number, r0: number, r1: number): THREE.BufferGeometry {
  const n = 40, m = 6, p: number[] = [], ix: number[] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, v = j / m, k = r0 + (r1 - r0) * v + 0.05 * Math.sin(v * Math.PI) + 0.018 * Math.cos(a * 34); p.push(-Math.cos(a) * (W + 0.16) * k, y0 + (y1 - y0) * v, Math.sin(a) ** 0.8 * DEEP * k); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
class Bow extends THREE.Curve<THREE.Vector3> { constructor(private k: number, private y: number) { super(); } override getPoint(t: number, o = new THREE.Vector3()): THREE.Vector3 { const a = t * Math.PI; return o.set(-Math.cos(a) * (W + 0.16) * this.k, this.y, Math.sin(a) ** 0.8 * DEEP * this.k); } }

/** A curtain held back at one side of the opening. */
function drape(side: number): THREE.BufferGeometry {
  const n = 26, m = 18, p: number[] = [], ix: number[] = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const v = j / m, u = i / n, y = H * 0.99 * (1 - v), tie = Math.exp(-(((v - 0.62) / 0.16) ** 2)), w = (0.98 - 0.30 * v) * (1 - 0.62 * tie) * (v < 0.55 ? 1 - 0.30 * (v / 0.55) : 0.72);
    const edge = y > SPRING ? W * Math.sqrt(Math.max(0, 1 - ((y - SPRING) / (H - SPRING)) ** 2)) : W; p.push(side * (edge - u * w * Math.min(1, edge / W + 0.1)), y, 0.10 + 0.055 * Math.sin(u * TAU * 3.5) * (1 - 0.5 * tie) + 0.05 * tie);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if (side > 0) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export class Boxes {
  readonly group = new THREE.Group();
  constructor(gold: THREE.Material) {
    const rim: THREE.BufferGeometry[] = [], cloth: THREE.BufferGeometry[] = [], hole: THREE.BufferGeometry[] = [], g = this.group;
    // ---- one box
    const s = new THREE.Shape(arch(0.13).getPoints(20)); s.holes.push(new THREE.Path(arch(0.02).getPoints(20)));
    const one = { rim: [flat(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3 })), ...[[1.02, 0.86, 0.055], [0.95, 0.10, 0.04]].map(([k, y, r]) => flat(new THREE.TubeGeometry(new Bow(k!, y!), 36, r!, 8)))], cloth: [flat(bow(0.10, 0.86, 0.93, 1.0)), flat(drape(1)), flat(drape(-1))] };
    for (let i = -1; i <= 1; i++) { const a = Math.PI / 2 + i * 0.72, k = 1.035, e = new THREE.TorusGeometry(0.17, 0.022, 8, 28); e.scale(0.8, 1, 1); e.rotateY(-i * 0.62); e.translate(-Math.cos(a) * (W + 0.16) * k, 0.48, Math.sin(a) ** 0.8 * DEEP * k); one.rim.push(flat(e)); }
    const crown = new THREE.SphereGeometry(0.13, 14, 10); crown.scale(1, 1.25, 0.6); crown.translate(0, H + 0.20, 0.05); one.rim.push(flat(crown));
    const back = new THREE.ShapeGeometry(new THREE.Shape(arch(0.05).getPoints(20)), 1);
    const col = back.getAttribute('position'), c = new Float32Array(col.count * 3), lo = new THREE.Color('#1c0612'), hi = new THREE.Color('#8a3a1e'), o = new THREE.Color(); for (let i = 0; i < col.count; i++) { o.copy(lo).lerp(hi, Math.max(0, Math.min(1, 1 - Math.abs(col.getY(i) - 1.5) / 1.6)) ** 1.6); o.toArray(c, i * 3); } back.setAttribute('color', new THREE.BufferAttribute(c, 3));
    // ---- all of them, each side
    for (const side of [1, -1]) for (const [x, y] of BOXES) { const at = (q: THREE.BufferGeometry, z = 0): THREE.BufferGeometry => q.clone().translate(x * side, y, WALL + 0.01 + z); for (const q of one.rim) rim.push(at(q)); for (const q of one.cloth) cloth.push(at(q)); hole.push(at(back)); }
    // ---- lamps on the wall between them
    const spots: [number, number][] = []; for (const side of [1, -1]) for (const x of [5.78, 9.15, 12.75]) for (const y of [3.1, 7.4]) spots.push([x * side, y]);
    const arm = [new THREE.TorusGeometry(0.13, 0.026, 8, 16, Math.PI).rotateX(Math.PI).translate(0, 0, 0.10), new THREE.SphereGeometry(0.075, 12, 10).scale(1, 1.5, 0.6).translate(0, -0.13, 0.03), new THREE.CylinderGeometry(0.075, 0.035, 0.07, 14).translate(0.13, 0.03, 0.10), new THREE.CylinderGeometry(0.075, 0.035, 0.07, 14).translate(-0.13, 0.03, 0.10)].map(flat);
    for (const [x, y] of spots) for (const q of arm) rim.push(q.clone().translate(x, y, WALL));
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 14, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd58a').multiplyScalar(2.1), toneMapped: false }), spots.length * 2);
    const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime },
      vertexShader: 'varying vec2 vUv; varying float vK; uniform float uTime; void main() { vUv = uv * 2.0 - 1.0; vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vK = 0.92 + 0.05 * sin(uTime * 2.1 + c.x * 5.0 + c.y) + 0.03 * sin(uTime * 7.3 + c.x * 9.0); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; varying float vK; void main() { float r = max(1.0 - length(vUv), 0.0); gl_FragColor = vec4(vec3(1.0, 0.56, 0.22) * (pow(r, 2.2) * 0.42 + pow(r, 12.0) * 0.8) * vK, 1.0); }',
    }), spots.length); const M = new THREE.Matrix4();
    spots.forEach(([x, y], i) => { bulbs.setMatrixAt(i * 2, M.makeTranslation(x - 0.13, y + 0.14, WALL + 0.10)); bulbs.setMatrixAt(i * 2 + 1, M.makeTranslation(x + 0.13, y + 0.14, WALL + 0.10)); glow.setMatrixAt(i, M.makeTranslation(x, y + 0.12, WALL + 0.03)); });
    const velvet = new THREE.MeshPhysicalMaterial({ color: '#8f1230', roughness: 0.75, side: THREE.DoubleSide, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ff6a7a') });
    const put = (l: THREE.BufferGeometry[], m: THREE.Material): THREE.Mesh => { const o = new THREE.Mesh(mergeGeometries(l), m); o.receiveShadow = false; g.add(o); return o; };
    put(hole, new THREE.MeshBasicMaterial({ vertexColors: true })); put(rim, gold); put(cloth, velvet); g.add(bulbs, glow); bulbs.frustumCulled = glow.frustumCulled = false;
  }
}

/** The face of somebody in a box (the ones in the stalls are only seen from
 *  behind): round eyes and a nose, or a pair of opera glasses. Looks along -z. */
export function face(glasses: boolean): THREE.Mesh {
  const l: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, c: string): void => { const q = flat(g), n = q.getAttribute('position').count, a = new Float32Array(n * 3), o = new THREE.Color(c); for (let i = 0; i < n; i++) o.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); l.push(q); };
  add(new THREE.SphereGeometry(0.062, 14, 10).scale(1.25, 0.9, 0.9).translate(0, -0.075, -0.43), '#2a1018');
  for (const s of [1, -1]) {
    if (glasses) { add(new THREE.CylinderGeometry(0.088, 0.125, 0.26, 20).rotateX(Math.PI / 2).translate(0.135 * s, 0.09, -0.54), '#1c1420'); add(new THREE.TorusGeometry(0.125, 0.020, 8, 22).translate(0.135 * s, 0.09, -0.67), '#f0b040'); add(new THREE.CircleGeometry(0.112, 20).rotateY(Math.PI).translate(0.135 * s, 0.09, -0.672), '#9fd8ff'); }
    else { add(new THREE.SphereGeometry(0.118, 18, 14).translate(0.140 * s, 0.09, -0.34), '#fffaf0'); add(new THREE.SphereGeometry(0.064, 14, 12).translate(0.128 * s, 0.085, -0.415), '#1a0c14'); add(new THREE.SphereGeometry(0.020, 8, 8).translate(0.105 * s, 0.118, -0.468), '#ffffff'); }
  }
  if (glasses) { add(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8).rotateZ(Math.PI / 2).translate(0, 0.09, -0.54), '#f0b040'); add(new THREE.CylinderGeometry(0.02, 0.026, 0.62, 8).rotateZ(-0.35).translate(0.34, -0.20, -0.54), '#f0b040'); }
  return new THREE.Mesh(mergeGeometries(l), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }));
}
