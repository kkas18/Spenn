/** What there is about the places on tour: the lever with its two trapdoors in the village hall, and the belt in the
 *  toffee factory. (The sea under the ferry is in the scenery, and in the eye that looks at it.) */
import * as THREE from 'three';
import { clamp, damp, Spring } from '../core/math';
import { LAMP, lamps } from '../gfx/light';
import { Made, madeMesh } from '../gfx/made';
import { shared } from '../gfx/skin';
import { PLATE, TRAP } from '../sim/place';

const GOLD = '#ffc23e',
  GREEN = '#7dff8a',
  RED = '#ff5a4a';
let foot: THREE.BufferGeometry | null = null,
  stick: THREE.BufferGeometry | null = null;
const lights: Record<string, THREE.BufferGeometry> = {};
/** Where the stick turns, above the middle of it all; and how far it leans to either side. */
const PIVOT = -0.62,
  LEAN = 0.62;

/** A box bolted to the boards, with the half wheel that the stick runs in, and what it is for: down. */
function box(): THREE.BufferGeometry {
  const slab = (w: number, h: number, d: number, y: number, z = 0): THREE.BufferGeometry =>
      new THREE.BoxGeometry(w, h, d).translate(0, y, z),
    wheel = (r: number, d: number): THREE.BufferGeometry =>
      new THREE.CylinderGeometry(r, r, d, 32, 1).rotateX(Math.PI / 2).translate(0, PIVOT, 0),
    m = new Made();
  m.add(wheel(0.33, 0.2), GOLD)
    .add(wheel(0.25, 0.215), '#4a2a52')
    .add(slab(0.76, 0.5, 0.34, PIVOT - 0.27), '#b23a50')
    .add(slab(0.88, 0.1, 0.44, PIVOT - 0.5), '#6e2440')
    .add(slab(0.84, 0.07, 0.4, PIVOT - 0.03), '#d9566a');
  // An arrow, straight down.
  m.add(slab(0.09, 0.16, 0.03, PIVOT - 0.19, 0.18), GOLD).add(
    new THREE.ConeGeometry(0.125, 0.15, 3, 1)
      .rotateY(Math.PI / 6)
      .scale(1, 1, 0.16)
      .rotateX(Math.PI)
      .translate(0, PIVOT - 0.335, 0.18),
    GOLD,
  );
  for (const s of [1, -1]) m.add(new THREE.SphereGeometry(0.045, 10, 8).translate(s * 0.31, PIVOT - 0.4, 0.17), GOLD);
  return m.geo();
}
function arm(): THREE.BufferGeometry {
  return new Made()
    .add(new THREE.CapsuleGeometry(0.05, 0.86, 4, 14).translate(0, 0.45, 0), '#cfd4ee')
    .add(new THREE.SphereGeometry(0.195, 26, 20).translate(0, 1.0, 0), '#ff4038')
    .add(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 18, 1).translate(0, 0.8, 0), GOLD)
    .geo();
}
const lamp = (c: string): THREE.BufferGeometry =>
  (lights[c] ??= new Made()
    .add(new THREE.SphereGeometry(0.075, 16, 12).scale(1, 0.9, 0.7).translate(0.31, PIVOT - 0.12, 0.19), c)
    .geo());

/** The lever. It lies over as long as the trapdoors are open, comes up again by itself with a tick for every tooth, and shows a
 *  green light when it is ready. */
export class Lever {
  readonly group = new THREE.Group();
  private arm: THREE.Mesh;
  private on: THREE.Mesh;
  private off: THREE.Mesh;
  private at = new Spring(-LEAN, 420, 17);
  private shove = new Spring(0, 260, 11);
  /** How ready it is (0: just pulled, 1: ready); the world says so. */ ready = 1;
  constructor() {
    const base = madeMesh((foot ??= box()), { gloss: 0.35, line: 0.034 });
    this.arm = madeMesh((stick ??= arm()), { gloss: 0.6, line: 0.034 });
    this.on = madeMesh(lamp(GREEN), { gloss: 0.5, line: 0.02 });
    this.off = madeMesh(lamp(RED), { gloss: 0.5, line: 0.02 });
    this.arm.position.y = PIVOT;
    this.arm.castShadow = base.castShadow = true;
    this.group.add(base, this.arm, this.on, this.off);
  }
  /** It was hit from that side; if it was not ready it only rattles. */
  hit(dx: number): void {
    this.shove.kick(Math.sign(dx || 1) * 4);
  }
  update(dt: number): void {
    const up = this.ready >= 1,
      // (Tooth by tooth.)
      tooth = Math.floor(this.ready * 9) / 9;
    this.arm.rotation.z =
      -this.at.step(dt, LEAN * (this.ready <= 0 ? 1 : 1 - 2 * tooth)) + this.shove.step(dt, 0) * 0.12;
    this.on.visible = up;
    this.off.visible = !up;
  }
}

/** How wide the frame round a trapdoor is. */
const RIM = 0.115;
/** The two trapdoors: boards like the floor, but with a frame in yellow and black, so that nobody can say they were not told. */
export class Doors {
  readonly mesh: THREE.Mesh;
  private readonly u = { uOpen: { value: 0 }, uIn: { value: 0 }, uDim: shared.uDim, ...lamps };
  private lid = new Spring(0, 520, 19);
  private to = 0;
  constructor(scene: THREE.Object3D) {
    const w = 2 * (TRAP.x + TRAP.wide + RIM) + 0.04,
      d = TRAP.to - TRAP.from + 2 * RIM + 0.04;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 vQ; void main() { vQ = vec2(position.x, -position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `${LAMP}
        varying vec2 vQ; uniform float uOpen, uIn, uDim;
        float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
        void main() {
          vec2 h = vec2(${TRAP.wide.toFixed(3)}, ${((TRAP.to - TRAP.from) / 2).toFixed(3)}), p = vec2(abs(vQ.x) - ${TRAP.x.toFixed(3)}, vQ.y);
          vec2 q = abs(p) - h; float r = max(q.x, q.y); if (r > ${RIM.toFixed(3)}) discard;
          vec3 ink = vec3(0.030, 0.006, 0.030);
          // Down there it is dark; of the far wall one sees a little.
          float e = 1.0 - cos(clamp(uOpen, 0.0, 1.08) * 1.45), wall = crisp(p.y - h.y + 0.30);
          vec3 c = mix(vec3(0.010, 0.002, 0.016), mix(vec3(0.20, 0.060, 0.045), vec3(0.13, 0.036, 0.034), crisp(fract(p.x * 4.8) - 0.5)), wall);
          c = mix(c, ink, crisp(0.014 - abs(p.y - h.y + 0.30)));
          // Two leaves, each on its own hinges.
          float a = abs(p.x) / h.x, seam = 0.026;
          vec3 wood = mix(vec3(0.46, 0.17, 0.062), vec3(0.36, 0.125, 0.048), crisp(fract((p.y + 7.0) * 2.86) - 0.5)) * (1.0 - 0.55 * e);
          wood = mix(wood, ink, crisp(0.011 - abs(fract((p.y + 7.0) * 2.86 * 2.0 + 0.5) - 0.5) / 5.72));
          // A ring to lift each of them by.
          float ring = abs(length((vec2(a - 0.30 * (1.0 - e) - e, p.y / h.x * (1.0 - 0.0 * e))) / vec2(1.0 - 0.8 * e, 1.0)) - 0.115);
          wood = mix(wood, ink, crisp(0.052 - ring)); wood = mix(wood, vec3(1.0, 0.56, 0.07), crisp(0.024 - ring));
          wood = mix(wood, ink, crisp(seam - abs(a - e)));
          c = mix(c, wood, crisp(a - e));
          // The frame.
          float s = crisp(abs(fract((vQ.x * sign(vQ.x + 1e-5) + vQ.y) * 3.1) - 0.5) - 0.25);
          vec3 tape = mix(vec3(0.045, 0.012, 0.045), vec3(1.0, 0.60, 0.060), s);
          c = mix(c, tape, crisp(r)); c = mix(c, ink, max(crisp(0.013 - abs(r)), crisp(r - ${(RIM - 0.022).toFixed(3)})));
          gl_FragColor = vec4(lampOn(c * uDim, 0.0, 0.5), uIn * crisp(${RIM.toFixed(3)} - r));
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.mesh.position.set(PLATE.x, 0.0125, (TRAP.from + TRAP.to) / 2);
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  open(on: boolean): void {
    this.to = on ? 1 : 0;
    if (on) this.lid.kick(9);
  }
  /** `here`: is this a stage with such things in it? */
  update(dt: number, here: boolean): void {
    this.u.uIn.value = here ? 1 : 0;
    this.mesh.visible = here;
    if (!here) this.to = 0;
    this.u.uOpen.value = clamp(this.lid.step(dt, this.to), 0, 1.12);
  }
}

/** The belt: how long (half of it), how high and how deep it is, and where it lies. */
const LONG = 2.3,
  HIGH = 0.2,
  DEEP = 0.88,
  AT = PLATE.z + 0.1;
/** The belt the buns ride on, from one side of the stage to the other and back. */
export class Belt {
  readonly mesh: THREE.Mesh;
  private readonly u = { uRun: { value: 0 }, uDim: shared.uDim, ...lamps };
  private at = 0;
  private shown = 0;
  constructor(scene: THREE.Object3D) {
    // One sheet, folded over the front edge: what lies on top, and what is seen from the front.
    const g = new THREE.BufferGeometry(),
      L = LONG,
      z0 = -DEEP / 2,
      z1 = DEEP / 2,
      p = [
        ...[-L, HIGH, z0, L, HIGH, z0, L, HIGH, z1, -L, HIGH, z1],
        ...[-L, HIGH, z1, L, HIGH, z1, L, 0, z1, -L, 0, z1],
      ],
      q = [-L, DEEP, L, DEEP, L, 0, -L, 0, -L, 0, L, 0, L, -HIGH, -L, -HIGH];
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2));
    g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader:
          'varying vec2 vQ; varying float vZ; void main() { vQ = uv; vec4 w = modelMatrix * vec4(position, 1.0); vZ = w.z; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */ `${LAMP}
        varying vec2 vQ; varying float vZ; uniform float uRun, uDim;
        float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
        void main() {
          vec3 ink = vec3(0.030, 0.006, 0.030), c; float end = ${LONG.toFixed(2)} - abs(vQ.x);
          if (vQ.y > 0.0) {
            // Rubber with ribs across, between two rails of steel.
            float x = fract((vQ.x - uRun) * 3.0), rib = crisp(abs(x - 0.5) - 0.30);
            c = mix(vec3(0.105, 0.058, 0.135), vec3(0.250, 0.155, 0.290), rib); c = mix(c, ink, crisp(0.045 - abs(abs(x - 0.5) - 0.30)));
            float m = min(vQ.y, ${DEEP.toFixed(2)} - vQ.y);
            c = mix(c, vec3(0.52, 0.43, 0.68), crisp(0.075 - m)); c = mix(c, vec3(0.80, 0.74, 0.92), crisp(0.028 - abs(m - 0.050)));
            c = mix(c, ink, crisp(0.011 - abs(m - 0.080)));
          } else {
            // The side of it: rollers that turn, in a frame.
            float y = -vQ.y, k = (vQ.x + 9.0) * 3.0; vec2 o = vec2((fract(k) - 0.5) / 3.0, y - ${(HIGH * 0.52).toFixed(3)});
            c = mix(vec3(0.70, 0.17, 0.16), vec3(0.42, 0.075, 0.11), crisp(y - ${(HIGH * 0.55).toFixed(3)}));
            float r = length(o), a = uRun / 0.066, sp = abs(o.x * sin(a) + o.y * cos(a));
            c = mix(c, ink, crisp(0.080 - r)); vec3 steel = mix(vec3(0.62, 0.54, 0.78), ink, crisp(0.010 - sp)); c = mix(c, steel, crisp(0.066 - r)); c = mix(c, vec3(1.0, 0.60, 0.10), crisp(0.022 - r));
            c = mix(c, ink, max(crisp(0.014 - y), crisp(y - ${(HIGH - 0.016).toFixed(3)})));
          }
          c = mix(c, ink, crisp(0.024 - end));
          gl_FragColor = vec4(lampOn(c * uDim, 0.0, 0.5), 1.0);
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.mesh.position.set(0, 0, AT);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** Where the buns are on it, and whether it is there at all. Says how high above the floor it carries them. */
  update(dt: number, here: boolean, x: number): number {
    this.shown = here ? 1 : damp(this.shown, 0, 9, dt);
    this.mesh.visible = here;
    this.at = x;
    this.u.uRun.value = this.at;
    return HIGH * this.shown;
  }
}
