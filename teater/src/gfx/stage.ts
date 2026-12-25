import * as THREE from 'three';
import { clamp, damp, fx, Spring, TAU } from '../core/math';
import { model, shadowOnly } from '../actors/models';
import { AIR, Cut, Flat, paintMaterial, pile } from './boards';
import { Boxes, BOXES, face, WALL } from './boxes';
import { Curtain, pelmet } from './curtain';
import { raised, SEATED, seated } from './guests';
import { LAMP, lamps, Lights, LIGHT } from './light';
import type { Quality } from './quality';
import { Mood, SetName, StageSet } from './sets';
import { disc, marks, rect, stroke } from './shapes';
import { airs, makeLook, SHADOWS, shared, skinMaterial } from './skin';

/** Footlights: they are also the applause meter. */
export const BULBS = 11;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The boards, drawn: three tones of wood, a pen line between them, two nails
 *  at each end, and a round of light in the middle. */
const FLOOR_VERT =
  'varying vec3 vP;\n#include <common>\n#include <shadowmap_pars_vertex>\nvoid main() { vec3 transformed = position;\n#include <project_vertex>\n#include <worldpos_vertex>\n#include <shadowmap_vertex>\nvP = (modelMatrix * vec4(position, 1.0)).xyz; }';
const FLOOR_FRAG = /* glsl */ `
${SHADOWS}
${LAMP}
${AIR}
varying vec3 vP; uniform vec3 uW[3], uBack, uShadow, uPool; uniform float uDim; uniform sampler2D tNoise;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
float hash(float p) { return fract(sin(p * 41.3 + 7.1) * 43758.5); }
void main() {
  vec2 p = vP.xz; const float W = 0.64, L = 2.7; float q = p.x / W + 0.5, id = floor(q), u = q - id, r = hash(id), y = p.y / L + r * 3.0, m = floor(y), v = y - m, k = hash(id * 7.3 + m * 3.1);
  vec3 c = mix(uW[0], uW[1], floor(k * 3.0) * 0.5);
  float g = texture2D(tNoise, vec2(p.x * 1.10 + k * 5.0, p.y * 0.07 + k)).w; c = mix(c, c * 0.86, crisp(g - 0.62)); c = mix(c, c * 1.10 + 0.015, crisp(0.37 - g));
  float ex = min(u, 1.0 - u) * W, ey = min(v, 1.0 - v) * L, wx = max(fwidth(p.x), 1e-4), wy = max(fwidth(p.y), 1e-4);
  float line = max(1.0 - smoothstep(0.011, 0.011 + wx * 1.4, ex), 1.0 - smoothstep(0.018, 0.018 + wy * 1.2, ey));
  line = max(line, 1.0 - smoothstep(0.020, 0.020 + wy, length(vec2(abs(u - 0.5) * W - W * 0.30, (ey - 0.13) * 0.8))));
  c = mix(c, c * 1.18 + 0.03, crisp(1.0 - length(vec2(p.x / 2.75, (p.y - 0.35) / 1.55))) * uPool.x); c = mix(c, uW[2], line * 0.85); c = mix(c, uHaze * (0.62 + 0.5 * c), 0.40 * smoothstep(0.3, -2.9, p.y));
  c = mix(c, airy(uBack, vec2(p.x, 0.6), clamp((-p.y - 2.6) * 0.155, 0.0, 0.68), 0.0, 0.5), crisp(-2.96 - p.y)); c = mix(c, uW[2], crisp(p.y - 2.40) * 0.55);
  float sh = smoothstep(0.30, 0.70, getShadowMask()); c = mix(c * uShadow, c, sh); c = lamp(c * uDim, min(p.y, 1.2)) + c * vec3(1.0, 0.76, 0.50) * (1.0 - uOutM.r) * (0.20 * crisp(p.y - 0.35 - 0.12 * cos(p.x * 1.4)) + 0.26 * crisp(p.y - 1.45 - 0.08 * cos(p.x * 1.4))); gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

interface Guest {
  group: THREE.Group;
  hop: Spring;
  phase: number;
  base: THREE.Vector3;
  box?: boolean;
  colour?: string;
}

/** The house: everything that stays put while the sets come and go. */
export class Stage {
  readonly group = new THREE.Group();
  readonly curtain = new Curtain();
  set: StageSet | null = null;
  /** The follow spot, the bangs and how dark it is. */ readonly lights = new Lights();
  /** The one lamp that throws shadows, above the audience on the side of the moon or the sun. */ readonly key: THREE.DirectionalLight;
  private wood = {
    uW: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
    uBack: { value: new THREE.Color() },
    uPool: { value: V(0.6, 0, 0) },
  };
  private bulbs: THREE.InstancedMesh;
  private glow: THREE.InstancedBufferAttribute;
  private lit: number[] = Array(BULBS).fill(0) as number[];
  private arms!: THREE.InstancedMesh;
  applause = 0;
  private guests: Guest[] = [];
  cheer = 0;
  readonly beams: {
    m: THREE.Mesh;
    u: {
      uCol: { value: THREE.Color };
      uGain: { value: number };
      uWide: { value: number };
      uFrom: { value: THREE.Vector2 };
      uTo: { value: THREE.Vector2 };
    };
    to: THREE.Vector3;
    gain: number;
  }[] = [];
  party = 0;
  private t = 0;
  private mood: Mood | null = null;
  private bits = 1;
  private rays = true;
  /** What only a wide screen sees. */ private sides = new THREE.Group();
  private boxed: THREE.Group[] = [];
  readonly spot: THREE.Mesh;
  private spotAt = V(0, 0.02, 0);
  private spotGain = 0;

  constructor(scene: THREE.Scene, q: Quality) {
    this.bits = q.bits;
    this.rays = q.beams;
    const g = this.group;
    scene.add(g);
    // ---- the boards
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 10.1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        vertexShader: FLOOR_VERT,
        fragmentShader: FLOOR_FRAG,
        lights: true,
        uniforms: {
          ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
          ...this.wood,
          ...airs,
          uTime: shared.uTime,
          uShadow: shared.uShadow,
          uDim: shared.uDim,
          tNoise: shared.tNoise,
          ...lamps,
        },
      }),
    );
    floor.geometry.deleteAttribute('normal');
    floor.position.set(0, 0, -2.55);
    floor.receiveShadow = true;
    g.add(floor);
    // ---- the front of the stage: painted board, gold mouldings
    const gold = '#ffbe3e',
      low = '#d97f22',
      ring = (x: number): THREE.Shape => {
        const s = new THREE.Shape(),
          h = new THREE.Path();
        s.absellipse(x, -0.98, 0.7, 0.46, 0, TAU, false, 0);
        h.absellipse(x, -0.98, 0.6, 0.36, 0, TAU, true, 0);
        s.holes.push(h);
        return s;
      },
      xs = Array.from({ length: 19 }, (_, i) => (i - 9) * 1.66);
    this.sheet(
      [
        { shape: rect(36, 0.2, 0, -0.2), top: '#c98a4e', low: '#8a4a30', z: 0.05 },
        { shape: rect(36, 0.13, 0, -0.36), top: gold, low, z: 0.06 },
        { shape: rect(36, 3.6, 0, -3.9), top: '#b51d42', low: '#5a0f34', z: 0, line: 0, lit: 0 },
        { shape: xs.map(ring), top: gold, low, z: 0.03, lit: 0.02 },
        marks(
          xs.map((x) => stroke(x, -0.98, 0.62, 0.3, 0, 0)),
          '#d83a58',
          0.02,
        ),
        marks(
          xs.map((x) => stroke(x + 0.83, -0.98, 0.52, 0.085, 1.5708, 0)),
          gold,
          0.02,
        ),
        { shape: rect(36, 0.1, 0, -1.7), top: gold, low, z: 0.03 },
      ],
      2.52,
    );
    // ---- footlights
    const M = new THREE.Matrix4(),
      sh = model('skjell'),
      look = makeLook('#fff', '#fff', '#fff', 0.026),
      shells = new THREE.InstancedMesh(sh.geo, skinMaterial(look), BULBS),
      bg = new THREE.PlaneGeometry(1.3, 1.3),
      at = new Float32Array(BULBS * 3);
    this.glow = new THREE.InstancedBufferAttribute(new Float32Array(BULBS * 4), 4);
    for (let i = 0; i < BULBS; i++) {
      const x = (i - (BULBS - 1) / 2) * 0.545;
      shells.setMatrixAt(i, M.makeScale(0.8, 0.8, 0.8).setPosition(x, 0.12, 2.38));
      at.set([x, 0.15, 2.5], i * 3);
    }
    bg.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 3));
    bg.setAttribute('iLit', this.glow);
    this.bulbs = new THREE.InstancedMesh(
      bg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'attribute vec3 iAt; attribute vec4 iLit; varying vec2 vQ; varying vec4 vL; void main() { vQ = position.xy / 0.65; vL = iLit; gl_Position = projectionMatrix * modelViewMatrix * vec4(iAt + position, 1.0); }',
        fragmentShader:
          'varying vec2 vQ; varying vec4 vL; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); } void main() { float r = length(vQ), k = clamp(vL.w, 0.0, 1.2), an = atan(vQ.y, vQ.x); vec3 c = vL.rgb; float a = 0.16 * k * (1.0 - crisp(r - 0.92)) + 0.20 * k * (1.0 - crisp(r - 0.60 - 0.06 * sin(an * 8.0))); float ink = 1.0 - crisp(r - 0.27), glass = 1.0 - crisp(r - 0.205); vec3 g = mix(vec3(0.36, 0.20, 0.24), c, clamp(k * 1.4, 0.0, 1.0)); g = mix(g, vec3(1.0, 0.99, 0.90), (1.0 - crisp(length(vQ - vec2(-0.03, 0.03)) - 0.13 * k)) * step(0.1, k)); g = mix(g, vec3(1.0), (1.0 - crisp(length(vQ - vec2(-0.075, 0.085)) - 0.035)) * 0.8); c = mix(c, vec3(0.16, 0.05, 0.12), ink); c = mix(c, g, glass); gl_FragColor = vec4(c, max(a, ink));\n#include <colorspace_fragment>\n}',
      }),
      BULBS,
    );
    this.bulbs.frustumCulled = false;
    for (let i = 0; i < BULBS; i++) this.bulbs.setMatrixAt(i, M.identity());
    g.add(shells, this.bulbs);
    // ---- the frame round the opening (seen on wide screens)
    const w = 0.44,
      y0 = -0.2;
    for (const s of [1, -1]) {
      const x = 4.75 * s,
        cuts: Cut[] = [
          { shape: rect(w * 2, 8.0, x, y0 + 0.9), top: '#c4234a', low: '#8a1540' },
          marks(
            [-0.28, -0.1, 0.1, 0.28].map((k) => rect(0.05, 7.4, x + k * w * 2.3, y0 + 1.2)),
            '#7a1038',
            0.01,
          ),
          marks([rect(0.09, 7.4, x - w * 0.8, y0 + 1.2)], '#e8506a', 0.012),
        ];
      for (const [y, h, k] of [
        [0.0, 0.52, 1.5],
        [0.52, 0.16, 1.32],
        [0.68, 0.24, 1.18],
        [0.92, 0.12, 1.12],
        [8.3, 0.14, 1.14],
        [8.44, 0.34, 1.26],
        [8.78, 0.14, 1.52],
        [8.92, 0.5, 1.66],
      ] as const)
        cuts.push({ shape: rect(w * 2 * k, h, x, y0 + y), top: gold, low, z: 0.02 });
      for (const k of [-1, 1])
        cuts.push(
          { shape: disc(0.17, x + k * w * 1.25, y0 + 8.58, 20), top: gold, low, z: 0.03 },
          { shape: disc(0.075, x + k * w * 1.25, y0 + 8.58, 14), top: '#b51d42', z: 0.04, line: 0.016 },
        );
      this.sheet(cuts, 2.15);
    }
    this.sides.add(new Boxes().group);
    g.add(this.sides);
    this.sheet(
      [
        { shape: rect(30, 3.4, 0, 9.82), top: '#8a1540', low: '#b51d42', line: 0, lit: 0 },
        { shape: rect(30, 0.17, 0, 9.78), top: gold, low, z: 0.02 },
        marks(
          Array.from({ length: 34 }, (_, i) => stroke((i - 16.5) * 0.86, 10.45, 0.5, 0.16, 0.785, 0)),
          '#d83a58',
          0.01,
        ),
      ],
      2.3,
    );
    const val = pelmet(11.5, 9.98);
    val.position.z = 1.86;
    g.add(val);
    const crest = new THREE.Mesh(model('kam').geo, skinMaterial(makeLook('#fff', '#fff', '#fff', 0.03)));
    crest.scale.setScalar(0.52);
    crest.position.set(0, 9.08, 2.45);
    g.add(crest);
    this.curtain.group.position.z = 1.42;
    g.add(this.curtain.group);
    // ---- light
    this.key = new THREE.DirectionalLight('#ffffff', 1);
    this.key.position.set(-4.4, 14.5, 18);
    this.key.target.position.set(0, 4.6, -2);
    const c = this.key.shadow;
    this.key.castShadow = true;
    c.mapSize.set(q.shadow, q.shadow);
    Object.assign(c.camera, { left: -5.6, right: 5.6, top: 7.4, bottom: -6.2, near: 4, far: 34 });
    c.bias = -0.0008;
    c.normalBias = 0.03;
    c.radius = 1.2;
    scene.add(this.key, this.key.target);
    // ---- shafts of light, each two flat wedges
    for (const [x, tx] of [
      [-2.6, 0.8],
      [2.6, -0.8],
      [-0.9, 0],
      [1.2, 0.3],
    ] as const) {
      const u = {
        uCol: { value: new THREE.Color('#fff1d0') },
        uGain: { value: 0 },
        uWide: { value: 2.5 },
        uFrom: { value: new THREE.Vector2(x, 10.6) },
        uTo: { value: new THREE.Vector2(tx, 0) },
      };
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
        new THREE.ShaderMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          vertexShader:
            'varying vec2 vQ; uniform vec2 uFrom, uTo; uniform float uWide; void main() { vQ = vec2(position.x * 2.0, position.y); vec2 a = uTo - uFrom, n = normalize(vec2(-a.y, a.x)); vec2 p = uFrom + a * position.y + n * position.x * mix(0.26, uWide, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0); }',
          fragmentShader:
            'varying vec2 vQ; uniform vec3 uCol; uniform float uGain; void main() { float w = max(fwidth(vQ.x), 1e-4), a = 0.55 + 0.45 * smoothstep(0.64 + w, 0.64 - w, abs(vQ.x)); a *= smoothstep(1.0, 1.0 - 2.0 * w, abs(vQ.x)) * (1.0 - 0.45 * step(0.55, vQ.y) - 0.35 * step(0.82, vQ.y)); gl_FragColor = vec4(uCol, a * uGain);\n#include <colorspace_fragment>\n}',
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 5;
      m.position.z = -0.45;
      m.visible = q.beams;
      g.add(m);
      this.beams.push({ m, u, to: V(tx, 0, 0), gain: 0 });
    }
    // The ring on the floor under whoever is about to land.
    this.spot = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { uGain: { value: 0 }, uTime: shared.uTime, uCol: { value: new THREE.Color('#ff3d4a') } },
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 vQ; void main() { vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader:
          'varying vec2 vQ; uniform float uGain, uTime; uniform vec3 uCol; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); } void main() { float r = length(vQ), a = atan(vQ.y, vQ.x), d = crisp(sin(a * 9.0 + uTime * 3.0) + 0.45); float k = max((1.0 - crisp(r - 0.72)) * 0.30, crisp(r - 0.80) * (1.0 - crisp(r - 0.97)) * d); gl_FragColor = vec4(uCol, k * uGain);\n#include <colorspace_fragment>\n}',
      }),
    );
    this.spot.scale.set(1.9, 1, 1.5);
    this.spot.renderOrder = 1;
    g.add(this.spot);
    this.seat();
    pile(g);
  }
  private sheet(cuts: Cut[], z: number): Flat {
    const f = new Flat(cuts, V(0, 0, z));
    this.group.add(f.group);
    return f;
  }

  /** Two rows of guests, dark against the light from the stage. */
  private seat(): void {
    const kinds = ['bjorn', 'kanin', 'katt', 'fugl'] as const,
      cols = ['#5c2f55', '#43406f', '#6b3247', '#355069', '#5a3f6e'],
      mat = paintMaterial();
    const add = (g: THREE.Group, base: THREE.Vector3, size: number, box: boolean, colour?: string): void => {
      g.position.copy(base);
      g.scale.setScalar(size);
      this.group.add(g);
      if (box) this.boxed.push(g);
      this.guests.push({ group: g, hop: new Spring(0, 120, 7), phase: fx.f(9), base, box, colour });
    };
    // The stalls: heads from behind, the nearer row darker.
    let n = 0;
    for (const [z, y, count, off, dim] of [
      [4.0, -0.98, 9, 0.0, 1],
      [5.45, -0.74, 8, 0.3, 0.6],
    ] as const)
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 1.13 + off,
          k = SEATED[(n * 3 + (z > 5 ? 1 : 0)) % SEATED.length]!,
          c =
            '#' +
            tmp
              .set(cols[(n * 2 + (z > 5 ? 3 : 0)) % cols.length]!)
              .multiplyScalar(dim)
              .getHexString();
        n++;
        if (z > 5 && Math.abs(x) < 0.85) continue;
        const g = new THREE.Group(),
          m = new THREE.Mesh(seated(k, c), mat);
        m.scale.x = i % 2 ? -1 : 1;
        g.add(m);
        add(g, V(x, y + fx.f(-0.05, 0.05), z + i * 0.004), fx.f(0.96, 1.06), false, c);
      }
    // In the boxes along the walls, looking across at the stage and out at us.
    const sit = (
      k: (typeof kinds)[number],
      c: string,
      base: THREE.Vector3,
      size: number,
      turn: number,
      glasses: boolean,
    ): void => {
      const look = makeLook(c, c, c, 0.03),
        g = new THREE.Group(),
        m = new THREE.Mesh(model(k).geo, skinMaterial(look));
      shadowOnly(m);
      g.add(m, face(glasses, look));
      look.uCard.value = base.z;
      look.uInk.value.set('#2b0f2c');
      g.rotation.y = turn;
      add(g, base, size, true);
    };
    const fine = ['#b8743e', '#b9aede', '#e89a44', '#4aa894'];
    BOXES.forEach(([bx, by], i) => {
      for (const side of [1, -1]) {
        const two = (i + (side > 0 ? 0 : 1)) % 3 === 1;
        for (const d of two ? [-0.4, 0.4] : [0]) {
          const q = i * 2 + (side > 0 ? 0 : 1) + (d > 0 ? 5 : 0),
            k = kinds[(q * 3 + 1) % 4]!;
          sit(
            k,
            fine[kinds.indexOf(k)]!,
            V(bx * side + d, by + 1.3, WALL + 0.24 + d * 0.05),
            two ? 0.8 : 0.95,
            side * (2.3 - d * side * 0.25),
            q % 3 === 0,
          );
        }
      }
    });
    // Their arms, all in one draw call.
    this.arms = new THREE.InstancedMesh(raised(), paintMaterial(true), this.guests.length * 2);
    this.guests.forEach((g, i) => {
      for (const k of [0, 1]) {
        this.arms.setColorAt(i * 2 + k, tmp.set(g.colour ?? '#ffffff'));
        this.arms.setMatrixAt(i * 2 + k, none);
      }
    });
    this.arms.frustumCulled = false;
    this.group.add(this.arms);
  }

  /** Half the width that is seen where the walls are: nobody draws what is out of sight. */
  fit(half: number): void {
    this.sides.visible = half > 5.2;
    for (const g of this.boxed) g.visible = Math.abs(g.position.x) - 1 < half;
  }

  mount(name: SetName, easy = false): void {
    this.set?.dispose();
    this.set = new StageSet(name, this.bits, easy, this.rays);
    this.group.add(this.set.group);
    this.mood = this.set.mood;
    this.light(1);
    this.lights.mount(name);
    const lamp = this.set.lamp?.at ?? V(0, 7, 0),
      m = this.mood;
    airs.uSunAt.value.set(lamp.x, lamp.y, m.reach * m.reach, 0.9);
    airs.uGlow.value.set(m.glow);
    airs.uAir.value = m.air;
    this.key.position.x = LIGHT[name].sun[0] > 0 ? 4.4 : -4.4;
  }
  /** The set's own colours: in the light from the wings, the shadows, the air and the wood. */
  private light(k: number): void {
    const m = this.mood;
    if (!m) return;
    const c = (o: THREE.Color, h: string) => o.lerp(tmp.set(h), k);
    c(shared.uRimA.value, m.a);
    c(shared.uRimB.value, m.b);
    c(shared.uHaze.value, m.haze);
    shared.uShadow.value.lerp(tmp.setRGB(...m.shadow), k);
    m.wood.forEach((h, i) => c(this.wood.uW.value[i]!, h));
    c(this.wood.uBack.value, m.back);
  }

  /** The crowd likes it (0..1): hands up, up and down in the seats. */
  please(k: number): void {
    this.cheer = Math.min(1.5, this.cheer + k);
    for (const g of this.guests) if (fx.chance(0.35 + k * 0.6)) g.hop.kick(fx.f(1.5, 3.6) * (0.5 + k));
  }
  danger(at: THREE.Vector3 | null, k: number): void {
    if (at) this.spotAt.set(at.x, 0.025, at.z);
    this.spotGain = k;
  }

  update(dt: number): void {
    this.t += dt;
    const t = this.t,
      m = this.mood,
      on = clamp(this.curtain.open.x),
      p = this.party;
    this.curtain.update(dt);
    this.set?.update(dt);
    this.set?.lamp?.shine(1 - 0.88 * this.lights.dark);
    // Showtime: the house goes dark, the lamps change colour.
    shared.uDim.value = damp(shared.uDim.value, 1 - 0.34 * p, 6, dt);
    this.wood.uPool.value.x = damp(this.wood.uPool.value.x, 0.6 + 0.6 * p, 5, dt);
    if (p > 0.01) {
      const h = (o: number) => tmp.setHSL((t * 0.45 + o) % 1, 0.95, 0.66);
      shared.uRimA.value.copy(h(0.1));
      shared.uRimB.value.copy(h(0.6));
    } else this.light(1 - Math.exp(-5 * dt));
    // Footlights: lit up to the applause; all of them chase round when it is showtime.
    const lead = this.applause * BULBS,
      L = this.glow.array as Float32Array;
    for (let i = 0; i < BULBS; i++) {
      const goal = p > 0.05 ? 0.55 + 0.65 * Math.max(0, Math.sin(t * 13 - i * 1.15)) : clamp(lead - i),
        v = (this.lit[i] = damp(this.lit[i]!, goal, goal > this.lit[i]! ? 18 : 5, dt));
      (p > 0.05 ? tmp.setHSL((t * 0.4 + i / BULBS) % 1, 0.95, 0.66) : tmp.set('#ffd257')).toArray(L, i * 4);
      L[i * 4 + 3] = v;
    }
    this.glow.needsUpdate = true;
    // Shafts. The first one is the follow spot's own.
    const F = this.lights.spot,
      held = clamp(F.r / 0.6);
    this.beams.forEach((b, i) => {
      if (i === 0 && p <= 0.05 && held > 0) {
        b.to.set(F.x, F.y, 0);
        b.u.uWide.value = damp(b.u.uWide.value, 2 * F.r, 9, dt);
      } else b.u.uWide.value = damp(b.u.uWide.value, 2.5, 9, dt);
      if (p > 0.05) {
        b.to.set(Math.sin(t * (1.7 + i * 0.3) + i * 1.9) * 3.0, 0.2, 0);
        b.u.uCol.value.copy(tmp.setHSL((t * 0.4 + i * 0.25) % 1, 1, 0.7));
      } else b.u.uCol.value.lerp(tmp.set(m?.key ?? '#fff'), 1 - Math.exp(-4 * dt));
      const base = i === 0 ? (0.2 + 0.16 * this.lights.dark) * held : 0;
      b.gain = damp(b.gain, (base + p * 0.34) * on, 4, dt);
      b.u.uGain.value = b.gain;
      b.u.uTo.value.set(b.to.x, b.to.y);
    });
    const su = (this.spot.material as THREE.ShaderMaterial).uniforms;
    su.uGain!.value = damp(su.uGain!.value as number, this.spotGain * (0.75 + 0.25 * Math.sin(t * 9)), 9, dt);
    this.spot.position.lerp(this.spotAt, 1 - Math.exp(-14 * dt));
    this.spot.visible = (su.uGain!.value as number) > 0.01;
    // The guests.
    this.cheer = Math.max(0, this.cheer - dt * 0.7);
    const wild = Math.max(this.cheer, p * 1.2);
    this.guests.forEach((g, i) => {
      if (!g.group.visible) return;
      if (wild > 0.25 && fx.chance(dt * 2.4 * wild)) g.hop.kick(2.4 * wild);
      const h = Math.max(-0.12, g.hop.step(dt, 0)),
        up = clamp(wild * 1.3 - 0.15),
        clap = Math.sin(t * 17 + g.phase);
      g.group.position.set(g.base.x, g.base.y + h * 0.16 + Math.sin(t * 1.3 + g.phase) * 0.012, g.base.z);
      g.group.rotation.z =
        Math.sin(t * 0.8 + g.phase) * 0.035 + (wild > 0.3 ? Math.sin(t * 7 + g.phase) * 0.07 * wild : 0);
      if (up > 0.02 && !g.box) {
        g.group.updateMatrixWorld();
        for (const k of [0, 1]) {
          const s = k ? -1 : 1;
          this.arms.setMatrixAt(
            i * 2 + k,
            M4.makeRotationZ(-s * (0.2 - 0.26 * clap))
              .setPosition(s * 0.5, 0.04 + (up - 1) * 1.5 + h * 0.1, -0.02)
              .premultiply(g.group.matrixWorld),
          );
        }
      }
    });
    this.arms.visible = clamp(wild * 1.3 - 0.15) > 0.02;
    if (this.arms.visible) this.arms.instanceMatrix.needsUpdate = true;
  }
}
const tmp = new THREE.Color(),
  M4 = new THREE.Matrix4(),
  none = new THREE.Matrix4().makeScale(0, 0, 0);
