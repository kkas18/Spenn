import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, ease, fx, hump, smooth, Spring, TAU } from '../core/math';
import type { Bits } from '../gfx/bits';
import { P2, paintMaterial, saw, soft } from '../gfx/boards';
import { Made, madeMesh } from '../gfx/made';
import { stick, stroke } from '../gfx/shapes';
import { LAMP, lamps } from '../gfx/light';
import { shared } from '../gfx/skin';
import { PLATE } from '../sim/world';
import type { Thing } from '../sim/types';
import { model } from '../actors/models';
import { bitten, flyingBun, propMesh } from './food';
import { Lever } from './road';
import { RopeView } from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V(),
  w = V();
const GOLD = '#ffc23e';

/** The cake stand and the buns everybody is after. */
export class Plate {
  readonly group = new THREE.Group();
  private buns: THREE.Mesh[] = [];
  private n = -1;
  private wob = new Spring(0, 140, 7);
  private pops: Spring[] = [];
  /** How much of each has been bitten off, and of those that have just come home. */ private bites: number[] = [];
  private home: number[] = [];
  /** No two buns lie quite alike. */ private tilt = [fx.f(-0.12, 0.12), fx.f(-0.12, 0.12), fx.f(-0.12, 0.12)];
  private back: { m: THREE.Mesh; t: number; from: THREE.Vector3; n: number; done: () => void }[] = [];
  private steam = 0;
  private t = 0;
  private candle = new Candle();
  private lit = 0;
  private lie = 0;
  /** Carried off, for as long as somebody else has the stage to himself. */ away = false;
  /** Where its flame is. */ get flame(): THREE.Vector3 {
    return this.candle.at;
  }
  readonly at = V(PLATE.x, 0, PLATE.z);
  constructor(scene: THREE.Object3D) {
    const turned = (l: readonly (readonly [number, number])[]): THREE.BufferGeometry =>
        new THREE.LatheGeometry(
          l.map(([x, y]) => new THREE.Vector2(x, y)),
          48,
        ),
      m = new Made();
    m.add(
      turned([
        [0, 0],
        [0.34, 0],
        [0.35, 0.03],
        [0.2, 0.07],
        [0.075, 0.13],
        [0.06, 0.22],
        [0.1, 0.29],
        [0.3, 0.31],
        [0.62, 0.325],
        [0.7, 0.37],
      ]),
      '#f3ecff',
    )
      .add(
        turned([
          [0.7, 0.385],
          [0.61, 0.352],
          [0, 0.34],
        ]),
        '#ffffff',
      )
      .add(new THREE.TorusGeometry(0.7, 0.02, 8, 48).rotateX(Math.PI / 2).translate(0, 0.378, 0), GOLD)
      .add(new THREE.TorusGeometry(0.34, 0.018, 8, 40).rotateX(Math.PI / 2).translate(0, 0.02, 0), GOLD);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      m.add(new THREE.SphereGeometry(0.034, 8, 6).translate(Math.cos(a) * 0.64, 0.366, Math.sin(a) * 0.64), '#ff6f9a');
    }
    // Tipped a little, so we look down on it as we do on the floor.
    const s = madeMesh(m.geo(), { gloss: 0.5, line: 0.034 });
    s.rotation.x = 0.34;
    s.position.y = 0.05;
    s.castShadow = true;
    this.group.add(s);
    this.group.position.copy(this.at);
    scene.add(this.group);
    scene.add(this.candle.group);
  }
  /** Places for up to seven buns: a heap, rows of three or four and what is left on top. */
  private spot(i: number, n: number, out = V()): THREE.Vector3 {
    const rows =
      n <= 2 ? [n] : n === 3 ? [2, 1] : n === 4 ? [3, 1] : n === 5 ? [3, 2] : n === 6 ? [3, 2, 1] : [4, 2, 1];
    let r = 0,
      k = i;
    while (r < rows.length - 1 && k >= rows[r]!) k -= rows[r++]!;
    const m = rows[r]!,
      gap = m > 3 ? 0.34 : 0.44;
    return out.set(
      (k - (m - 1) / 2) * gap,
      0.48 + r * 0.235 - (m > 2 && k > 0 && k < m - 1 ? 0.03 : 0),
      0.1 - r * 0.05 + (m > 2 && k > 0 && k < m - 1 ? 0.03 : 0),
    );
  }
  set(n: number): void {
    if (n === this.n) return;
    const grew = n > this.n && this.n >= 0;
    while (this.buns.length < n) {
      const n = this.home.shift() ?? 0,
        m = propMesh(bitten(n));
      m.rotation.x = 0.42;
      this.group.add(m);
      this.buns.push(m);
      this.bites.push(n);
      this.pops.push(new Spring(grew ? 0.2 : 1, 180, 9));
    }
    while (this.buns.length > n) {
      // (Nobody wants the one that somebody else has had in his mouth.)
      const i = Math.max(0, this.bites.lastIndexOf(0)),
        k = this.bites.includes(0) ? i : this.buns.length - 1;
      this.buns.splice(k, 1)[0]!.removeFromParent();
      this.bites.splice(k, 1);
      this.pops.splice(k, 1);
    }
    if (this.n >= 0) this.wob.kick(grew ? 5 : -7);
    this.n = n;
  }
  /** A new evening, and new buns. */
  renew(): void {
    this.home = [];
    this.bites.forEach((n, i) => n && (this.buns[i]!.geometry = model('bolle').geo));
    this.bites.fill(0);
  }
  /** A stolen bun comes home through the air, with `n` bites out of it. */
  returnFrom(x: number, y: number, z: number, done: () => void, n = 0): void {
    const m = flyingBun(n);
    m.scale.setScalar(0.9);
    m.rotation.x = 0.42;
    this.group.parent!.add(m);
    this.back.push({ m, t: 0, from: V(x, y, z), n, done });
  }
  get coming(): number {
    return this.back.length;
  }
  jolt(k: number): void {
    this.wob.kick(k);
  }
  /** `shut`: how far the curtain is drawn. It closes behind the plate, which is moved nearer to the lamps out of its folds. `dark`: somebody has put a candle there. `light`: nothing weighs anything, and the buns would rather be elsewhere. `on`: where it stands, and how high (on tour that is not always on the floor). `heel`: how far the ship leans. */
  update(
    dt: number,
    bits: Bits,
    scared: number,
    shut: number,
    dark = false,
    wind = 0,
    light = 0,
    on = { x: PLATE.x, y: 0 },
    heel = 0,
  ): void {
    this.lit = damp(this.lit, dark ? 1 : 0, dark ? 7 : 5, dt);
    this.candle.update(dt, this.lit, this.at, scared, wind);
    this.at.set(on.x, on.y + 0.14 * shut, PLATE.z + 0.62 * shut);
    this.group.position.copy(this.at);
    this.t += dt;
    const w = this.wob.step(dt, 0),
      lie = (this.lie = damp(this.lie, heel, 5, dt));
    this.group.rotation.z = -lie * 0.35 + w * 0.05 + scared * 0.03 * Math.sin(this.t * 38);
    this.group.scale.set(1 - w * 0.02, 1 + w * 0.04, 1);
    this.buns.forEach((m, i) => {
      const s = this.pops[i]!.step(dt, 1);
      this.spot(i, this.buns.length, v);
      // (Whoever sits on top slides the furthest.)
      v.x += lie * (0.25 + 1.1 * Math.max(0, v.y - 0.45));
      m.position.lerp(v, m.position.lengthSq() === 0 ? 1 : 1 - Math.exp(-10 * dt));
      m.position.y =
        v.y +
        0.02 * Math.sin(this.t * 30 + i) * scared +
        light * (0.2 + 0.09 * Math.sin(this.t * 1.7 + i * 2.1)) * (1 + 0.5 * v.y);
      m.rotation.z = this.tilt[i % 3]! - lie * 1.2 + light * 0.3 * Math.sin(this.t * 1.1 + i * 1.7);
      m.scale.setScalar(0.86 * s);
    });
    for (const b of this.back) {
      b.t += dt / 0.55;
      const k = clamp(b.t);
      v.set(this.at.x, 0.75, this.at.z);
      b.m.position.lerpVectors(b.from, v, ease.io(k));
      b.m.position.y += Math.sin(k * Math.PI) * 1.5;
      b.m.rotation.z = k * TAU;
      bits.sparks(b.m.position, 0.7, '#ffd98a', 0.8, 0.035, 0);
      if (k >= 1) {
        b.m.removeFromParent();
        this.home.push(b.n);
        b.done();
        bits.stars(v, 5, 2.4, 0.09);
      }
    }
    this.back = this.back.filter((b) => b.t < 1);
    this.group.visible = !this.away;
    if ((this.steam -= dt) < 0 && this.buns.length && !this.away) {
      this.steam = 0.7;
      bits.steam(v.set(this.at.x + fx.f(-0.25, 0.25), 1.0, this.at.z + 0.2));
    }
  }
}

/** A stump of a candle in its holder. It comes up beside the buns when the lamps go out. */
class Candle {
  readonly group = new THREE.Group();
  readonly at = V(0, 0.9, 1.4);
  private flame: THREE.Mesh;
  private t = 0;
  constructor() {
    const body = new THREE.Mesh(
      mergeGeometries(
        [
          {
            shape: soft(
              [
                [-0.24, 0],
                [0.24, 0],
                [0.28, 0.085],
                [-0.28, 0.085],
              ],
              3,
            ),
            top: '#ffc23e',
            low: '#d97f22',
            line: 0.024,
          },
          {
            shape: soft(
              [
                [-0.095, 0.07],
                [0.095, 0.07],
                [0.09, 0.47],
                [0.03, 0.5],
                [-0.09, 0.46],
              ],
              3,
            ),
            top: '#fff3dc',
            low: '#e8c9b0',
            z: 0.01,
            line: 0.022,
          },
          {
            shape: soft(
              [
                [-0.095, 0.47],
                [-0.02, 0.475],
                [-0.035, 0.36],
                [-0.065, 0.28],
                [-0.095, 0.36],
              ],
              4,
            ),
            top: '#ffffff',
            low: '#f3dcc8',
            z: 0.016,
            line: 0.014,
            lit: 0,
          },
          { shape: stroke(0, 0.52, 0.12, 0.022, 1.5708, 0), top: '#4a2030', z: 0.02, line: 0.008, lit: 0 },
        ].map(saw),
      ),
      paintMaterial(),
    );
    body.castShadow = false;
    this.flame = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.52).translate(0, 0.19, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: shared.uTime, uK: { value: 1 } },
        vertexShader:
          'varying vec2 vQ; void main() { vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec2 vQ; uniform float uTime, uK; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); } float drop(vec2 p, float r) { p.y += 0.34; float k = clamp(p.y / 1.18, 0.0, 1.0); return r * (p.y < 0.0 ? sqrt(max(1.0 - p.y * p.y / (r * r), 0.0)) : (1.0 - k) * (1.0 + 0.9 * k)) - abs(p.x); } void main() { vec2 p = vQ; p.x += 0.10 * sin(uTime * 9.0 + p.y * 3.0) * (p.y + 0.4); float d = drop(p, 0.42 * uK); if (d < -0.10) discard; vec3 c = mix(vec3(0.42, 0.07, 0.02), vec3(1.0, 0.44, 0.03), crisp(d)); c = mix(c, vec3(1.0, 0.80, 0.16), crisp(d - 0.11)); c = mix(c, vec3(1.0, 0.99, 0.80), crisp(drop(p * 1.25 + vec2(0.0, 0.10), 0.24 * uK))); gl_FragColor = vec4(c, crisp(d + 0.085));\n#include <colorspace_fragment>\n}',
      }),
    );
    this.flame.position.set(0, 0.5, 0.03);
    this.group.add(body, this.flame);
    this.group.visible = false;
  }
  update(dt: number, k: number, plate: THREE.Vector3, scared: number, wind: number): void {
    this.group.visible = k > 0.03;
    if (!this.group.visible) return;
    this.t += dt;
    const s = ease.back(clamp(k * 1.1));
    this.group.position.set(plate.x + 0.9, 0.02, plate.z + 0.22);
    this.group.scale.set(s, s, 1);
    this.flame.rotation.z = -0.55 * wind + 0.05 * Math.sin(this.t * 5) + 0.12 * scared * Math.sin(this.t * 31);
    this.flame.scale.set(1, 1 + 0.1 * Math.sin(this.t * 13), 1);
    this.at.set(plate.x + 0.66, 0.68, plate.z);
  }
}

/** Sandbags, the gong, the star full of sweets, and what falls off people. */
export class ThingView {
  readonly mesh = new THREE.Group();
  private body: THREE.Object3D;
  private rope: RopeView | null = null;
  private swing = new Spring(0, 60, 2.2);
  private glow = 0;
  private t = 0;
  private flat = 0;
  /** That is what it is: a lever. */ readonly lever: Lever | null = null;
  constructor(
    readonly th: Thing,
    scene: THREE.Object3D,
  ) {
    if (th.kind === 'krone') this.body = crown();
    else if (th.kind === 'lue') this.body = beret();
    else if (th.kind === 'spak') this.body = (this.lever = new Lever()).group;
    else if (th.kind === 'gong') {
      this.body = propMesh('gong');
      this.body.scale.setScalar(1.0);
      const f = madeMesh((frame ??= stand()), { gloss: 0.4, line: 0.034 });
      f.castShadow = true;
      f.position.z = -0.1;
      this.mesh.add(f);
      this.mesh.scale.setScalar(0.87);
    } else this.body = propMesh(th.kind as 'sekk');
    if (!this.body.parent) this.mesh.add(this.body);
    scene.add(this.mesh);
    if (th.kind === 'sekk' || th.kind === 'pinata') {
      this.rope = new RopeView(th.kind === 'sekk' ? '#d9c39a' : '#ff9ac8', th.kind === 'sekk' ? 0.038 : 0.03);
      scene.add(this.rope.mesh);
    }
  }
  hit(x: number): void {
    this.lever?.hit(this.th.x - x);
    this.swing.kick((this.th.x - x) * 6 + (Math.random() - 0.5) * 3);
    this.glow = 1;
  }
  update(dt: number, party: number): void {
    const t = this.th;
    this.t += dt;
    this.glow = Math.max(0, this.glow - dt * 2);
    const s = this.swing.step(dt, 0);
    this.mesh.position.set(t.x, t.y, t.z);
    if (this.lever) return this.lever.update(dt);
    // The gong rings: the plate shivers, wider and flatter in turn.
    if (t.kind === 'gong') {
      const q = this.glow * Math.sin(this.t * 62);
      this.body.scale.set(1 + 0.07 * q, 1 - 0.05 * q, 1);
      this.body.rotation.z = s * 0.1 + 0.05 * q;
      this.body.position.x = 0.03 * q;
    } else if (t.kind === 'pinata') {
      this.mesh.rotation.z = -t.angle * 0.8 + Math.sin(this.t * 1.7) * 0.12 + s * 0.08;
      this.body.scale.setScalar(1.15 + 0.25 * this.glow * Math.sin(this.t * 40));
      this.rope!.set(v.set(t.x * 0.98, 12, t.z - 0.05), w.set(t.x, t.y + 0.55, t.z - 0.05), dt);
    } else if (t.kind === 'sekk') {
      const hung = t.state === 'rest' && t.r > 0;
      if (hung) {
        const a = Math.sin(this.t * 0.9 + t.x) * 0.02 + s * 0.05 + party * Math.sin(this.t * 9) * 0.1;
        this.mesh.rotation.z = a;
        this.mesh.position.x += Math.sin(a) * -1.2;
        this.rope!.set(v.set(t.x, 12, t.z - 0.05), w.set(this.mesh.position.x, t.y + 0.55, t.z - 0.05), dt, 14);
      } else if (!this.rope!.loose) this.rope!.letGo();
      if (!hung) this.mesh.rotation.z = t.angle;
    } else this.mesh.rotation.z = t.angle;
    if (this.rope?.loose) {
      this.rope.update(dt);
      if (this.rope.gone) this.rope.mesh.visible = false;
    }
    // What lies about is cleared away after a while.
    if (
      t.state === 'rest' &&
      (t.kind === 'panne' || t.kind === 'sekk' ? t.r === 0 : t.kind === 'krone' || t.kind === 'lue')
    ) {
      this.flat += dt;
      const k = smooth(4.0, 4.6, this.flat);
      this.mesh.scale.setScalar(1 - k);
      this.mesh.visible = k < 1;
    }
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.rope?.dispose();
  }
}
let beretGeo: THREE.BufferGeometry | null = null,
  crownGeo: THREE.BufferGeometry | null = null,
  frame: THREE.BufferGeometry | null = null;
/** What the gong hangs in. */
function stand(): THREE.BufferGeometry {
  const rod = (r: number, l: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, l, 4, 12),
    red = '#c23a48',
    m = new Made();
  for (const s of [1, -1])
    m.add(rod(0.06, 2.06).translate(s * 0.8, -0.3, 0), red)
      .add(
        rod(0.062, 0.36)
          .rotateZ(Math.PI / 2)
          .translate(s * 0.8, -1.36, 0),
        red,
      )
      .add(new THREE.SphereGeometry(0.095, 14, 12).translate(s * 1.0, 0.8, 0), GOLD);
  m.add(
    rod(0.066, 1.86)
      .rotateZ(Math.PI / 2)
      .translate(0, 0.8, 0.01),
    red,
  );
  return m.geo();
}
function beret(): THREE.Mesh {
  beretGeo ??= new Made()
    .add(new THREE.SphereGeometry(0.5, 26, 16).scale(1, 0.46, 1).translate(0, 0.02, 0), '#ffc02e')
    .add(new THREE.CylinderGeometry(0.34, 0.35, 0.1, 26, 1).translate(0, -0.2, 0), '#d98a1c')
    .add(new THREE.CapsuleGeometry(0.035, 0.1, 4, 8).rotateZ(-0.3).translate(0.02, 0.29, 0), '#d98a1c')
    .geo();
  const c = madeMesh(beretGeo, { gloss: 0.15 });
  c.rotation.x = 0.22;
  c.castShadow = true;
  return c;
}
function crown(): THREE.Mesh {
  if (!crownGeo) {
    const m = new Made().add(new THREE.CylinderGeometry(0.47, 0.43, 0.24, 28, 1), GOLD),
      n = 7;
    m.add(new THREE.TorusGeometry(0.44, 0.035, 8, 28).rotateX(Math.PI / 2).translate(0, -0.11, 0), '#ffdc7a');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.22,
        x = Math.cos(a) * 0.42,
        z = Math.sin(a) * 0.42;
      m.add(new THREE.ConeGeometry(0.14, 0.38, 10).translate(x, 0.28, z), GOLD)
        .add(new THREE.SphereGeometry(0.065, 12, 10).translate(x, 0.49, z), '#fff0b0')
        .add(
          new THREE.SphereGeometry(0.06, 10, 8).translate(Math.cos(a + 0.45) * 0.45, 0.0, Math.sin(a + 0.45) * 0.45),
          ['#ff3f6d', '#3fc7e8', '#7be04a'][i % 3]!,
        );
    }
    crownGeo = m.geo();
  }
  const c = madeMesh(crownGeo, { gloss: 0.5 });
  c.rotation.x = 0.22;
  c.castShadow = true;
  return c;
}

/** Trapdoors in the floor: a gold ring, two leaves that swing down, and the
 *  dark. Whoever goes through sinks behind the near half of it. */
export class Hatches {
  private list: { m: THREE.Mesh; u: { uOpen: { value: number } }; t: number; on: boolean; size: number }[] = [];
  constructor(scene: THREE.Object3D) {
    const g = new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const u = { uOpen: { value: 0 }, uDim: shared.uDim, ...lamps },
        m = new THREE.Mesh(
          g,
          new THREE.ShaderMaterial({
            uniforms: u,
            transparent: true,
            depthWrite: false,
            vertexShader:
              'varying vec2 vQ; void main() { vQ = vec2(position.x, -position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: /* glsl */ `${LAMP}
          varying vec2 vQ; uniform float uOpen, uDim; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
          void main() { float r = length(vQ), e = 1.0 - cos(min(uOpen, 1.0) * 1.45), ax = abs(vQ.x); if (r > 1.14) discard; vec3 ink = vec3(0.030, 0.006, 0.030);
            vec3 c = mix(vec3(0.010, 0.002, 0.014), vec3(0.16, 0.045, 0.030), crisp(length(vQ + vec2(0.0, 0.17)) - 0.97)); c = mix(c, ink, crisp(0.022 - abs(length(vQ + vec2(0.0, 0.17)) - 0.97)) * step(0.0, vQ.y));
            vec3 wood = mix(vec3(0.42, 0.14, 0.050), vec3(0.30, 0.095, 0.035), crisp(fract(ax * 2.6 / max(1.0 - e, 0.08)) - 0.5)) * (1.0 - 0.55 * e); float lid = crisp(ax - e); wood = mix(wood, ink, crisp(0.030 - abs(ax - e))); c = mix(c, wood, lid);
            c = mix(c, vec3(1.0, 0.54, 0.055), crisp(r - 0.97)); c = mix(c, vec3(1.0, 0.80, 0.30), crisp(r - 0.99) * crisp(1.03 - r)); c = mix(c, ink, max(crisp(r - 1.085), crisp(0.020 - abs(r - 0.965))));
            gl_FragColor = vec4(lampOn(c * uDim, 0.0, 0.5), crisp(1.12 - r));
            #include <colorspace_fragment>
          }`,
          }),
        );
      m.renderOrder = 1;
      m.visible = false;
      scene.add(m);
      this.list.push({ m, u, t: 0, on: false, size: 1 });
    }
  }
  open(x: number, z: number, size: number): void {
    const h = this.list.find((q) => !q.on) ?? this.list[0]!;
    h.on = true;
    h.t = 0;
    h.size = size;
    h.m.position.set(clamp(x, -2.6, 2.6), 0.012, z);
    h.m.visible = true;
  }
  update(dt: number): void {
    for (const h of this.list) {
      if (!h.on) continue;
      h.t += dt;
      h.u.uOpen.value = ease.out(h.t / 0.16) * (1 - ease.in((h.t - 0.72) / 0.22));
      const s = Math.max(1e-3, clamp(h.t / 0.08) * (1 - ease.in((h.t - 0.98) / 0.16)) * h.size);
      h.m.scale.set(s, 1, s * 0.86);
      if (h.t > 1.14) {
        h.on = false;
        h.m.visible = false;
      }
    }
  }
}

/** The long crook that fetches bad actors. */
export class Hooks {
  private list: { m: THREE.Mesh; t: number; on: boolean; side: number; x: number }[] = [];
  constructor(scene: THREE.Object3D) {
    const c = new THREE.CatmullRomCurve3(
        [V(6.4, 0), V(0.9, 0), V(0.35, 0.05), V(-0.35, 0.1), V(-0.74, -0.18), V(-0.64, -0.68), V(-0.2, -0.84)],
        false,
        'centripetal',
      ),
      geo = mergeGeometries(
        stick(
          c.getSpacedPoints(96).map((p): P2 => [p.x, p.y]),
          0.085,
          0,
          '#fff7f0',
          '#f6d2dc',
          '#f0304f',
          4,
        ).map(saw),
      );
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geo, paintMaterial());
      m.visible = false;
      scene.add(m);
      this.list.push({ m, t: 0, on: false, side: 1, x: 0 });
    }
  }
  fetch(x: number, y: number, z: number, side: number): void {
    const h = this.list.find((q) => !q.on) ?? this.list[0]!;
    h.on = true;
    h.t = 0;
    h.side = side;
    h.x = x;
    h.m.visible = true;
    h.m.position.set(x, y + 0.42, z + 0.3);
    h.m.scale.set(side, 1, 1);
  }
  update(dt: number): void {
    for (const h of this.list) {
      if (!h.on) continue;
      h.t += dt;
      const q = clamp((h.t - 0.3) / 0.5);
      const come = (1 - ease.out(h.t / 0.24)) * 5;
      h.m.position.x = h.x + h.side * (come + q * q * 7 - 0.1 * hump(clamp((h.t - 0.2) / 0.12)));
      h.m.rotation.z = h.side * 0.06 * Math.sin(h.t * 25) * (1 - q);
      if (h.t > 0.95) {
        h.on = false;
        h.m.visible = false;
      }
    }
  }
}
