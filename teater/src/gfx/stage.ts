import * as THREE from 'three';
import { clamp, damp, fx, Spring, TAU } from '../core/math';
import { model } from '../actors/models';
import { Boxes, BOXES, face, WALL } from './boxes';
import { Curtain, pelmet, velvet } from './curtain';
import { Mood, SetName, StageSet } from './sets';
import { coatMaterial, Look, makeLook, shared, skinMaterial } from './skin';
import type { Quality } from './quality';

export const VIEW = { camY: 6, camZ: 16, look: 0.226, tan: 0.4416 };
/** Footlights: they are also the applause meter. */
export const BULBS = 11;

const KEY = 400;
const loader = new THREE.TextureLoader();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The room the shiny things mirror: dark, with a big soft lamp in front,
 *  coloured ones at the sides and a row of bulbs. */
export function roomLight(r: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  const wall = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: '#2a1626', side: THREE.BackSide })); wall.scale.set(30, 20, 30); s.add(wall);
  const lamp = (c: string, i: number, x: number, y: number, z: number, w: number, h: number, d: number) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
  lamp('#fff0d8', 14, -5, 8, 11, 6, 4, 0.5); lamp('#ffe2c0', 5, 6, 6, 12, 3, 5, 0.5);
  lamp('#66c8ff', 6, 13, 4, -4, 0.5, 8, 5); lamp('#ff7ac8', 6, -13, 4, -4, 0.5, 8, 5);
  lamp('#7a3a22', 1.2, 0, -9, 0, 26, 0.5, 26);
  for (let i = 0; i < 9; i++) lamp('#ffd9a0', 22, (i - 4) * 1.5, -3.2, 9, 0.35, 0.35, 0.35);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.025).texture; p.dispose(); return t;
}

interface Guest { group: THREE.Group; look: Look; hop: Spring; phase: number; base: THREE.Vector3; col: string; box?: boolean }

/** The house: everything that stays put while the sets come and go. */
export class Stage {
  readonly group = new THREE.Group();
  readonly curtain = new Curtain();
  set: StageSet | null = null;
  readonly key: THREE.SpotLight;
  private rimA = new THREE.DirectionalLight('#7fc8ff', 1); private rimB = new THREE.DirectionalLight('#ff9ad8', 1); private hemi = new THREE.HemisphereLight('#aab8ff', '#4a2a4a', 1);
  private bulbs: THREE.InstancedMesh; private halos: THREE.InstancedMesh; private lit: number[] = Array(BULBS).fill(0) as number[];
  private paws!: THREE.InstancedMesh; private arms!: THREE.InstancedMesh; applause = 0; private guests: Guest[] = []; cheer = 0;
  readonly beams: { m: THREE.Mesh; u: { uCol: { value: THREE.Color }; uGain: { value: number }; uTime: { value: number } }; to: THREE.Vector3; from: THREE.Vector3; gain: number }[] = [];
  party = 0; private t = 0; private mood: Mood | null = null; private bits = 1;
  /** What only a wide screen sees. */ private sides = new THREE.Group(); private boxed: THREE.Group[] = [];
  readonly spot: THREE.Mesh; private spotAt = V(0, 0.02, 0); private spotGain = 0;

  constructor(scene: THREE.Scene, q: Quality) {
    this.bits = q.bits;
    const g = this.group; scene.add(g);
    // ---- the boards
    const tex = (f: string, srgb = false) => { const t = loader.load(`img/${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5.44, 1.25); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const wood = new THREE.MeshStandardMaterial({ map: tex('gulv', true), normalMap: tex('gulv_n'), roughnessMap: tex('gulv_r'), roughness: 1.0, color: '#94807c', envMapIntensity: 0.8 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(32, 7.2), wood); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -1.1); floor.receiveShadow = true; g.add(floor);
    const gold = new THREE.MeshStandardMaterial({ color: '#e09a34', metalness: 1, roughness: 0.38, envMapIntensity: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: '#4a1020', roughness: 0.75 }), red = new THREE.MeshStandardMaterial({ color: '#7d1530', roughness: 0.6 });
    const bar = (w: number, r: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, w, 6, 12).rotateZ(Math.PI / 2), m); o.position.set(x, y, z); o.receiveShadow = true; g.add(o); return o; };
    const lip = new THREE.Mesh(new THREE.BoxGeometry(32, 0.22, 0.24), new THREE.MeshStandardMaterial({ color: '#7a3f24', roughness: 0.35 })); lip.position.set(0, -0.11, 2.52); lip.receiveShadow = true; g.add(lip);
    bar(32, 0.055, 0, -0.27, 2.60, gold); bar(32, 0.035, 0, -1.62, 2.60, gold);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(36, 4), red); front.position.set(0, -2.2, 2.5); g.add(front);
    const M = new THREE.Matrix4(), ring = new THREE.Shape(), rw = 0.70, rh = 0.44, inside = new THREE.Path(); ring.absellipse(0, 0, rw, rh, 0, TAU, false, 0); inside.absellipse(0, 0, rw - 0.05, rh - 0.05, 0, TAU, true, 0); ring.holes.push(inside);
    const panels = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(ring, { depth: 0.03, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 28 }), gold, 19); for (let i = 0; i < 19; i++) panels.setMatrixAt(i, M.makeTranslation((i - 9) * 1.66, -0.95, 2.52)); g.add(panels);  // on the front of the stage
    // ---- footlights
    const sh = model('skjell'), look = makeLook('#fff', '#fff', '#fff'); const shells = new THREE.InstancedMesh(sh.geo, skinMaterial(look), BULBS);
    const bg = new THREE.SphereGeometry(0.088, 14, 12); this.bulbs = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ toneMapped: false }), BULBS);
    this.halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vC; void main() { vUv = uv * 2.0 - 1.0; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main() { float g = pow(max(1.0 - length(vUv), 0.0), 3.0); gl_FragColor = vec4(vC * g * 0.55, 1.0); }',
    }), BULBS);
    for (let i = 0; i < BULBS; i++) { const x = (i - (BULBS - 1) / 2) * 0.545; shells.setMatrixAt(i, M.makeScale(0.80, 0.80, 0.80).setPosition(x, 0.12, 2.38)); this.bulbs.setMatrixAt(i, M.makeTranslation(x, 0.14, 2.50)); this.halos.setMatrixAt(i, M.makeTranslation(x, 0.14, 2.62)); this.bulbs.setColorAt(i, new THREE.Color('#332211')); this.halos.setColorAt(i, new THREE.Color(0, 0, 0)); }
    g.add(shells, this.bulbs, this.halos);
    // ---- the frame round the opening (seen on wide screens)
    const col = new THREE.LatheGeometry([[0.62, 0], [0.62, 0.5], [0.52, 0.62], [0.46, 0.8], [0.42, 1.0], [0.40, 5], [0.41, 8.2], [0.50, 8.5], [0.58, 8.7], [0.66, 9.1], [0.74, 9.2], [0.74, 9.6]].map(([x, y]) => new THREE.Vector2(x!, y!)), 28);
    for (const s of [1, -1]) {
      const c = new THREE.Mesh(col, red); c.position.set(4.75 * s, -0.2, 2.15); c.castShadow = true; c.receiveShadow = true; g.add(c);
      for (const [y, r, w] of [[0.72, 0.50, 0.07], [1.02, 0.44, 0.05], [8.35, 0.47, 0.07], [9.25, 0.74, 0.08]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w, 10, 32).rotateX(Math.PI / 2), gold); t.position.set(4.75 * s, y - 0.2, 2.15); g.add(t); }
      const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), dark); w.position.set(12.2 * s, 5, 2.1); w.receiveShadow = true; g.add(w);
    }
    this.sides.add(new Boxes(gold).group); g.add(this.sides);
    const head = new THREE.Mesh(new THREE.BoxGeometry(26, 3, 0.8), red); head.position.set(0, 11.3, 2.2); g.add(head);
    bar(26, 0.09, 0, 9.86, 2.62, gold);
    const val = pelmet(11.5, 9.98); val.position.z = 1.86; g.add(val);
    const crest = new THREE.Mesh(model('kam').geo, skinMaterial(look)); crest.scale.setScalar(0.52); crest.position.set(0, 9.08, 2.45); g.add(crest);
    this.curtain.group.position.z = 1.42; g.add(this.curtain.group);
    // ---- light
    this.key = new THREE.SpotLight('#ffe9c9', 400, 40, 0.62, 0.55, 1.6); this.key.position.set(-4.2, 12.5, 12.5); this.key.target.position.set(0.2, 3.6, -0.6);
    this.key.castShadow = true; this.key.shadow.mapSize.set(q.shadow, q.shadow); this.key.shadow.camera.near = 6; this.key.shadow.camera.far = 26; this.key.shadow.bias = -0.0006; this.key.shadow.normalBias = 0.035; this.key.shadow.radius = 3;
    this.rimA.position.set(6, 6.5, -5); this.rimB.position.set(-6, 5.5, -4.5);
    scene.add(this.key, this.key.target, this.rimA, this.rimB, this.hemi);
    // ---- visible shafts of light
    for (const [x, tx] of [[-2.6, 0.8], [2.6, -0.8], [-0.9, 0], [1.2, 0.3]] as const) {
      const u = { uCol: { value: new THREE.Color('#fff1d0') }, uGain: { value: 0 }, uTime: shared.uTime, tNoise: shared.tNoise };
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 1.0, 1, 28, 1, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vN, vP; varying float vY; varying vec2 vQ; void main() { vY = -position.y; vQ = uv; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }',
        fragmentShader: `varying vec3 vN, vP; varying float vY; varying vec2 vQ; uniform vec3 uCol; uniform float uGain, uTime; uniform sampler2D tNoise;
          void main() { float f = pow(abs(dot(normalize(vN), normalize(vP))), 2.6); float d = 0.55 + 0.9 * texture2D(tNoise, vec2(vQ.x * 2.0 + uTime * 0.012, vY * 0.7 - uTime * 0.03)).y * texture2D(tNoise, vec2(vQ.x * 3.0, vY * 1.6 + uTime * 0.02)).x;
            gl_FragColor = vec4(uCol * f * d * uGain * smoothstep(1.0, 0.45, vY) * smoothstep(0.0, 0.05, vY), 1.0); }`,
      }));
      m.frustumCulled = false; m.renderOrder = 5; m.visible = q.beams; g.add(m);
      this.beams.push({ m, u, from: V(x, 11.2, 0.6), to: V(tx, 0, -0.6), gain: 0 });
    }
    // The pool of light under whoever is about to land.
    this.spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uGain: { value: 0 }, uCol: { value: new THREE.Color('#ff4a3a') } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uGain; uniform vec3 uCol; void main() { float r = length(vUv); gl_FragColor = vec4(uCol * uGain * (smoothstep(1.0, 0.72, r) * 0.5 + smoothstep(0.10, 0.0, abs(r - 0.86)) * 0.9), 1.0); }' }));
    this.spot.scale.set(1.9, 1, 1.5); g.add(this.spot);
    this.seat(q);
  }

  /** Two rows of guests, from behind. */
  private seat(q: Quality): void {
    const kinds = ['bjorn', 'kanin', 'katt', 'fugl'] as const, cols = [['#3a221c', '#4a2c22'], ['#3a3448', '#524a62'], ['#54321a', '#3c2116'], ['#1f2f4a', '#24403a']] as const;
    const spots: [number, number, number][] = [];
    for (const [z, y, n, off] of [[4.0, -0.72, 9, 0.0], [5.45, -0.42, 10, 0.5]] as const) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.02 + (off - 0.25) * 0.3; if (z > 5 && Math.abs(x) < 0.9) continue; spots.push([x, y, z]); }
    spots.forEach(([x, y, z], i) => {
      const k = kinds[(i * 7 + (z > 5 ? 2 : 0)) % 4]!, c = cols[kinds.indexOf(k)]![i % 2]!, m = model(k), look = makeLook(c, c, c, m.ex.fur ?? 0.07), g = new THREE.Group();
      g.add(new THREE.Mesh(m.geo, skinMaterial(look)));
      if (m.coat && q.name !== 'low' && Math.abs(x) < 3.4) { const coat = new THREE.Mesh(m.coat, coatMaterial(look)); coat.frustumCulled = false; g.add(coat); }
            const base = V(x, y + fx.f(-0.06, 0.06), z); g.position.copy(base); g.scale.setScalar(fx.f(0.86, 1.02)); g.rotation.y = -x * 0.10; this.group.add(g);
      this.guests.push({ group: g, look, hop: new Spring(0, 120, 7), phase: fx.f(9), base, col: c });
    });
    // In the boxes along the walls, looking across at the stage and out at us.
    const fine = ['#9a6236', '#a59cc4', '#d08a3c', '#3f9080'];
    BOXES.forEach(([bx, by], i) => { for (const side of [1, -1]) { const two = (i + (side > 0 ? 0 : 1)) % 3 === 1; for (const d of two ? [-0.40, 0.40] : [0]) {
      const n = i * 2 + (side > 0 ? 0 : 1) + (d > 0 ? 5 : 0), k = kinds[(n * 3 + 1) % 4]!, c = fine[kinds.indexOf(k)]!, m = model(k), look = makeLook(c, c, c, m.ex.fur ?? 0.07), g = new THREE.Group(); g.add(new THREE.Mesh(m.geo, skinMaterial(look)), face(n % 3 === 0));
      if (m.coat && q.name !== 'low' && bx < 9) { const coat = new THREE.Mesh(m.coat, coatMaterial(look)); coat.frustumCulled = false; g.add(coat); }
      const base = V(bx * side + d, by + 1.30, WALL + 0.24); g.position.copy(base); g.scale.setScalar(two ? 0.80 : 0.95); g.rotation.y = side * (2.30 - d * side * 0.25); this.group.add(g); this.boxed.push(g); this.guests.push({ group: g, look, hop: new Spring(0, 120, 7), phase: fx.f(9), base, col: c, box: true });
    } } });
    // Paws and arms, all in two draw calls.
    const n = this.guests.length * 2, mat = new THREE.MeshStandardMaterial({ roughness: 0.9 }); this.paws = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 14, 10), mat, n); this.arms = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.095, 0.15, 1, 10, 1, true).translate(0, 0.5, 0), mat, n);
    this.guests.forEach((q, i) => { for (const k of [0, 1]) { this.paws.setColorAt(i * 2 + k, tmp.set(q.col).multiplyScalar(1.15)); this.arms.setColorAt(i * 2 + k, tmp.set(q.col)); } }); this.paws.frustumCulled = this.arms.frustumCulled = false; this.group.add(this.paws, this.arms);
  }

  /** Half the width that is seen where the walls are: nobody draws what is out of sight. */
  fit(half: number): void { this.sides.visible = half > 5.2; for (const g of this.boxed) g.visible = Math.abs(g.position.x) - 1 < half; }

  mount(name: SetName): void {
    this.set?.dispose(); this.set = new StageSet(name, this.bits); this.group.add(this.set.group); this.mood = this.set.mood; this.light(1);
  }
  /** The set's own colours in the lamps. */
  private light(k: number): void {
    const m = this.mood; if (!m) return; const c = (o: THREE.Color, h: string) => o.lerp(tmp.set(h), k);
    c(this.key.color, m.key); c(this.rimA.color, m.a); c(this.rimB.color, m.b); c(this.hemi.color, m.sky); c(this.hemi.groundColor, m.ground);
    c(shared.uRimA.value, m.a); c(shared.uRimB.value, m.b);
  }

  /** The crowd likes it (0..1): hands up, up and down in the seats. */
  please(k: number): void { this.cheer = Math.min(1.5, this.cheer + k); for (const g of this.guests) if (fx.chance(0.35 + k * 0.6)) g.hop.kick(fx.f(1.5, 3.6) * (0.5 + k)); }
  danger(at: THREE.Vector3 | null, k: number): void { if (at) this.spotAt.set(at.x, 0.025, at.z); this.spotGain = k; }

  update(dt: number): void {
    this.t += dt; const t = this.t;
    this.curtain.update(dt); this.set?.update(dt);
    const m = this.mood, on = clamp(this.curtain.open.x);
    if (m) {
      const p = this.party;
      this.key.intensity = KEY * m.keyI * (1 - 0.55 * p); this.rimA.intensity = 2.3 * m.aI * (1 + p); this.rimB.intensity = 2.0 * m.bI * (1 + p); this.hemi.intensity = 0.62 * m.hemi * (1 - 0.4 * p);
      if (p > 0.01) { const h = (o: number) => tmp.setHSL((t * 0.45 + o) % 1, 0.95, 0.6); this.rimA.color.copy(h(0)); this.rimB.color.copy(h(0.5)); shared.uRimA.value.copy(h(0.1)); shared.uRimB.value.copy(h(0.6)); this.key.color.copy(tmp.set(m.key)).lerp(h(0.25), 0.4 * p); } else this.light(1 - Math.exp(-5 * dt));
    }
    // Footlights: lit up to the applause; all of them chase round when it is showtime.
    let dirty = false; const lead = this.applause * BULBS;
    for (let i = 0; i < BULBS; i++) {
      const goal = this.party > 0.05 ? 0.55 + 0.65 * Math.max(0, Math.sin(t * 13 - i * 1.15)) : clamp(lead - i), v = damp(this.lit[i]!, goal, goal > this.lit[i]! ? 18 : 5, dt);
      if (Math.abs(v - this.lit[i]!) > 1e-3 || this.party > 0) { this.lit[i] = v; dirty = true; const c = this.party > 0.05 ? tmp.setHSL((t * 0.4 + i / BULBS) % 1, 0.9, 0.62) : tmp.set('#ffcf7a'); const e = 0.12 + 2.6 * v; this.bulbs.setColorAt(i, tmp2.copy(c).multiplyScalar(e)); this.halos.setColorAt(i, tmp2.copy(c).multiplyScalar(v)); }
    }
    if (dirty) { this.bulbs.instanceColor!.needsUpdate = true; this.halos.instanceColor!.needsUpdate = true; }
    // Shafts.
    this.beams.forEach((b, i) => {
      const p = this.party; if (p > 0.05) { b.to.set(Math.sin(t * (1.7 + i * 0.3) + i * 1.9) * 3.0, 0.5, -0.8); b.u.uCol.value.copy(tmp.setHSL((t * 0.4 + i * 0.25) % 1, 1, 0.62)); } else b.u.uCol.value.lerp(tmp.set(m?.key ?? '#fff'), 1 - Math.exp(-4 * dt));
      const base = i < 2 ? 0.085 : 0; b.gain = damp(b.gain, (base + p * 0.42) * on, 4, dt); b.u.uGain.value = b.gain;
      const d = tmpV.copy(b.to).sub(b.from), l = d.length(); b.m.position.copy(b.from); b.m.quaternion.setFromUnitVectors(down, d.normalize()); b.m.scale.set(1.35, l * 1.05, 1.35);
    });
    const su = (this.spot.material as THREE.ShaderMaterial).uniforms; su.uGain!.value = damp(su.uGain!.value as number, this.spotGain * (0.65 + 0.35 * Math.sin(t * 9)), 9, dt); this.spot.position.lerp(this.spotAt, 1 - Math.exp(-14 * dt)); this.spot.visible = (su.uGain!.value as number) > 0.01;
    // The guests.
    this.cheer = Math.max(0, this.cheer - dt * 0.7);
    const wild = Math.max(this.cheer, this.party * 1.2);
    for (const g of this.guests) {
      if (!g.group.visible) { if (wild > 0.1) { const i = this.guests.indexOf(g); for (const k of [0, 1]) { this.paws.setMatrixAt(i * 2 + k, none); this.arms.setMatrixAt(i * 2 + k, none); } } continue; }
      if (wild > 0.25 && fx.chance(dt * 2.4 * wild)) g.hop.kick(2.4 * wild);
      const h = Math.max(-0.12, g.hop.step(dt, 0)), up = clamp(wild * 1.3 - 0.15), clap = Math.sin(t * 17 + g.phase);
      g.group.position.set(g.base.x, g.base.y + h * 0.16 + Math.sin(t * 1.3 + g.phase) * 0.012, g.base.z); g.group.rotation.z = Math.sin(t * 0.8 + g.phase) * 0.035 + (wild > 0.3 ? Math.sin(t * 7 + g.phase) * 0.07 * wild : 0);
      if (up > 0.02) { g.group.updateMatrixWorld(); const i = this.guests.indexOf(g); for (const k of [0, 1]) { const s = k ? -1 : 1; hand.set(s * (0.56 - up * (0.26 + 0.16 * clap)), -0.70 + up * 1.28 + h * 0.1, -0.20 - up * 0.12).applyMatrix4(g.group.matrixWorld); elbow.set(s * 0.44, -0.72, -0.02).applyMatrix4(g.group.matrixWorld); this.paws.setMatrixAt(i * 2 + k, M4.makeTranslation(hand.x, hand.y, hand.z)); tmpV.copy(hand).sub(elbow); const l = tmpV.length(); Q.setFromUnitVectors(up1, tmpV.normalize()); this.arms.setMatrixAt(i * 2 + k, M4.compose(elbow, Q, size.set(1, l, 1))); } }
    }
    this.paws.visible = this.arms.visible = clamp(wild * 1.3 - 0.15) > 0.02; if (this.paws.visible) this.paws.instanceMatrix.needsUpdate = this.arms.instanceMatrix.needsUpdate = true;
    void velvet;
  }
}
const tmp = new THREE.Color(), tmp2 = new THREE.Color(), tmpV = V(), down = V(0, -1, 0), up1 = V(0, 1, 0), hand = V(), elbow = V(), size = V(1, 1, 1), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), none = new THREE.Matrix4().makeScale(0, 0, 0);
