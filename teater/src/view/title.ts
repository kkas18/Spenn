import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { body } from '../actors/models';
import { ease, fx, Spring, TAU } from '../core/math';
import { drop } from '../gfx/keep';
import { Cut, paintMaterial, saw } from '../gfx/boards';
import { disc, marks, mix, stroke } from '../gfx/shapes';
import { makeLook, skinMaterial } from '../gfx/skin';
import { RopeView } from './rope';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V(),
  M = new THREE.Matrix4(),
  c = new THREE.Color();
/** A lamp and the rings of light round it, all drawn on one little sheet. */
const lampMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 vQ; varying float vL; void main() { vQ = position.xy; vL = instanceColor.r; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec4 n = projectionMatrix * (modelViewMatrix * instanceMatrix * vec4(position, 1.0) + vec4(0.0, 0.0, 0.25, 0.0)); gl_Position.z = n.z / n.w * gl_Position.w; }',
    fragmentShader: /* glsl */ `varying vec2 vQ; varying float vL; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
    void main() {
      float r = length(vQ), on = smoothstep(0.55, 1.2, vL); vec3 c = vec3(1.0, 0.56, 0.12); float a = (crisp(0.235 - r) * 0.16 + crisp(0.165 - r) * 0.26) * on, b = crisp(0.096 - r);
      c = mix(c, vec3(0.055, 0.012, 0.050), b); a = max(a, b); float f = crisp(0.070 - r); vec3 g = mix(vec3(0.62, 0.17, 0.035), vec3(1.0, 0.70, 0.18), on); g = mix(g * 0.72, g, crisp(vQ.y - vQ.x * 0.6 + 0.02)); g = mix(g, vec3(1.0, 0.98, 0.84), crisp(mix(0.018, 0.040, on) - length(vQ - vec2(-0.014, 0.018)))); c = mix(c, g, f);
      if (a < 0.01) discard; gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
  });
/** The name in lamps, hung in front of the curtain on ten ropes. */
export class Title {
  readonly group = new THREE.Group();
  private letters: {
    b: THREE.Bone;
    rest: THREE.Vector3;
    swing: Spring;
    tip: Spring;
    ropes: RopeView[];
    tops: number[];
  }[] = [];
  private bulbs: THREE.InstancedMesh;
  private at: { p: THREE.Vector3; l: number }[] = [];
  private t = 0;
  private drop = new Spring(1, 40, 6.5);
  private flare: number[] = [];
  /** How much higher than it should a letter is. */ private lifted = [0, 0, 0, 0, 0];
  private wide = 6.3;
  private k = 1;
  constructor(
    scene: THREE.Object3D,
    readonly y = 6.35,
    readonly z = 2.35,
  ) {
    const b = body('tittel');
    const look = makeLook('#12a5ad', '#12a5ad', '#12a5ad', 0.055);
    look.uInk.value.set('#2b0a24');
    b.mesh.material = skinMaterial(look);
    this.wide = b.model.ex.width ?? 6.3;
    b.mesh.castShadow = true;
    b.mesh.frustumCulled = false;
    this.group.add(b.root);
    this.group.position.set(0, y, z);
    scene.add(this.group);
    for (let i = 0; i < 5; i++) {
      const o = b.mesh.skeleton.bones.find((q) => q.name === `l${i}`)!;
      this.letters.push({
        b: o,
        rest: o.position.clone(),
        swing: new Spring(0, 26, 1.5),
        tip: new Spring(0, 34, 1.8),
        ropes: [-1, 1].map(() => {
          const r = new RopeView('#ffd27a', 0.03);
          scene.add(r.mesh);
          return r;
        }),
        tops: [-9, -9],
      });
      this.flare.push(0);
    }
    // Each rope is tied to the letter's own edge.
    const P = b.mesh.geometry.getAttribute('position');
    for (const l of this.letters)
      for (let i = 0; i < P.count; i++)
        for (const k of [0, 1])
          if (Math.abs(P.getX(i) - l.rest.x - (k ? 0.3 : -0.3)) < 0.09)
            l.tops[k] = Math.max(l.tops[k]!, P.getY(i) - l.rest.y);
    const list = b.model.ex.bulbs ?? [];
    for (const [x, yy, z2, l] of list) this.at.push({ p: V(x, yy, z2).sub(this.letters[l]!.rest), l });
    this.bulbs = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.48, 0.48), lampMaterial(), list.length);
    for (let i = 0; i < list.length; i++) this.bulbs.setColorAt(i, c.setScalar(1));
    this.bulbs.frustumCulled = false;
    this.group.add(this.bulbs);
  }
  /** As large as there is room for (half the width that can be seen). */
  fit(half: number): void {
    this.k = Math.min(1.2, (half * 2 * 0.95) / this.wide);
    this.group.scale.setScalar(this.k);
  }
  show(on: boolean): void {
    this.drop.to = on ? 0 : 1;
    if (on)
      this.letters.forEach((l) => {
        l.swing.kick(fx.f(-1.6, 1.6));
        l.tip.kick(fx.f(-1, 1));
      });
  }
  /** Somebody up in the loft has it in his hands: so far up (1: out of sight; 0: where it belongs; and further down than that). */
  hold(d: number): void {
    this.drop.set(d);
  }
  /** One letter by itself is so much higher up. */
  lift(i: number, dy: number): void {
    this.lifted[i] = dy;
  }
  /** Where the top of a letter is. */
  place(i: number): THREE.Vector3 {
    const l = this.letters[i]!;
    return V(
      l.rest.x * this.k,
      this.y + this.drop.x * 6.5 + (l.rest.y + Math.max(...l.tops) + this.lifted[i]!) * this.k,
      this.z,
    );
  }
  /** It gets a push of its own. */
  nudge(i: number, power = 1): void {
    this.letters[i]!.tip.kick(-5 * power);
    this.letters[i]!.swing.kick(fx.sign() * 1.2 * power);
    this.flare[i] = 0.5;
  }
  get up(): boolean {
    return this.drop.x > 0.97;
  }
  /** Down, and done bouncing: from now on there is room for words below it. */
  get still(): boolean {
    return this.drop.to === 0 && Math.abs(this.drop.x) < 0.03 && Math.abs(this.drop.v) < 0.25;
  }
  /** Something hit the sign (x on the stage). */
  hit(x: number, power = 1): boolean {
    let any = false;
    this.letters.forEach((l, i) => {
      const d = x / this.k - l.rest.x;
      if (Math.abs(d) < 0.75) {
        l.swing.kick(-Math.sign(d || 1) * 3.4 * power);
        l.tip.kick(-5 * power);
        this.flare[i] = 1;
        any = true;
      } else l.swing.kick((-Math.sign(d) * 0.9 * power) / Math.abs(d));
    });
    return any;
  }
  /** A gust from behind it, from there. */
  blow(x: number): void {
    this.letters.forEach((l, i) => {
      const d = x / this.k - l.rest.x,
        k = 1 / (0.7 + Math.abs(d) * 0.5);
      l.swing.kick(-Math.sign(d || 1) * 2.2 * k);
      l.tip.kick(5 * k);
      this.flare[i] = Math.max(this.flare[i]!, 0.6 * k);
    });
  }
  update(dt: number): void {
    this.t += dt;
    const d = this.drop.step(dt),
      on = d < 0.985;
    this.group.visible = on;
    this.letters.forEach((l) => l.ropes.forEach((r) => (r.mesh.visible = on)));
    if (!on) return;
    this.group.position.y = this.y + d * 6.5;
    this.letters.forEach((l, i) => {
      const s = l.swing.step(dt, 0) + Math.sin(this.t * 0.9 + i * 0.8) * 0.018,
        p = l.tip.step(dt, 0);
      l.b.rotation.set(0, 0, s * 0.11);
      l.b.scale.set(1 + p * 0.015, 1 - p * 0.04, 1);
      l.b.position.copy(l.rest);
      l.b.position.x += Math.sin(s * 0.11) * 1.2;
      l.b.position.y += this.lifted[i]!;
      this.flare[i] = Math.max(0, this.flare[i]! - dt * 1.3);
      l.ropes.forEach((r, k) => {
        const sx = (k ? 1 : -1) * 0.3;
        v.set(sx, l.tops[k]! - 0.02, -0.02)
          .multiply(l.b.scale)
          .applyEuler(l.b.rotation)
          .add(l.b.position)
          .multiplyScalar(this.k)
          .add(this.group.position);
        r.set(V((l.rest.x + sx * 0.9) * this.k, 12.5 + d * 3, this.z), v.clone(), dt);
      });
    });
    this.at.forEach((b, i) => {
      const l = this.letters[b.l]!;
      v.copy(b.p).multiply(l.b.scale).applyEuler(l.b.rotation).add(l.b.position);
      const chase = 0.5 + 0.5 * Math.sin(this.t * 5 - i * 0.55),
        e = (0.75 + 1.1 * chase ** 2) * (this.flare[b.l]! > 0 ? (Math.sin(this.t * 60 + i) > 0 ? 1.6 : 0.2) : 1);
      this.bulbs.setMatrixAt(i, M.makeTranslation(v.x, v.y, 0));
      this.bulbs.setColorAt(i, c.setScalar(e));
    });
    this.bulbs.instanceMatrix.needsUpdate = true;
    this.bulbs.instanceColor!.needsUpdate = true;
  }
}

/** A plate with round corners. */
const plate = (w: number, h: number, r: number): THREE.Shape => {
  const s = new THREE.Shape(),
    x = w / 2,
    y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};
/** One of three painted signs: what you could have from now on. */
export interface Offer {
  title: string;
  text: string;
  level: string;
  colour: string;
  icon: THREE.Object3D;
}
/** Words broken into lines no wider than this, in the font that is set. */
const lines = (g: CanvasRenderingContext2D, text: string, wide: number): string[] => {
  const out: string[] = [];
  let l = '';
  for (const w of text.split(' ')) {
    const n = l ? `${l} ${w}` : w;
    if (l && g.measureText(n).width > wide) {
      out.push(l);
      l = w;
    } else l = n;
  }
  out.push(l);
  return out;
};
/** A heading and what it says, set in the middle of the height and as large as there is room for. Returns where the
 *  heading stands. `beside`: what is kept free to the right of the heading. */
const words = (
  g: CanvasRenderingContext2D,
  o: {
    head: string;
    text: string;
    x: number;
    mid: number;
    wide: number;
    tall: number;
    beside?: number;
    colours: [string, string];
    rim?: number;
  },
): number => {
  const big = Sign.big,
    title = (f: number): string => `800 ${f}px Gluten, sans-serif`,
    body = (f: number): string => `${o.rim ? 800 : 700} ${f}px Nunito, sans-serif`;
  let T = big ? 90 : 80;
  while (((g.font = title(T)), g.measureText(o.head).width > o.wide - (o.beside ?? 0)) && T > 40) T -= 2;
  let f = big ? 62 : 50,
    ls: string[] = [];
  const gap = 20,
    high = (): number => T * 0.7 + gap + ls.length * f * 1.14 - f * 0.2;
  for (; ; f -= 2) {
    g.font = body(f);
    ls = lines(g, o.text, o.wide);
    if (
      f <= 30 ||
      (ls.length <= (big ? 3 : 2) && high() <= o.tall && ls.every((l) => g.measureText(l).width <= o.wide))
    )
      break;
  }
  // Lines about as long as each other, not one word left alone on the last of them.
  for (let w = o.wide - 16; w > o.wide * 0.4; w -= 16) {
    const even = lines(g, o.text, w);
    if (even.length > ls.length || even.some((l) => g.measureText(l).width > w)) break;
    ls = even;
  }
  const at = o.mid - high() / 2 + T * 0.7;
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.font = title(T);
  if (o.rim) {
    g.strokeStyle = '#3a0626';
    g.lineWidth = o.rim;
    g.strokeText(o.head, o.x, at);
  }
  g.fillStyle = o.colours[0];
  g.fillText(o.head, o.x, at);
  g.font = body(f);
  g.fillStyle = o.colours[1];
  ls.forEach((l, i) => g.fillText(l, o.x, at + gap + f * 0.8 + i * f * 1.14));
  return at;
};
const print = (cv: HTMLCanvasElement): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  // Dot for dot on the screen (see `sheet`): a smaller copy for afar would only blur it.
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  return t;
};
/** How wide a sign is in the painter's own measure. */
const WIDE = 1200;
/** A sheet to write on, `high` in that measure, with as many dots as it will have in the picture. */
const sheet = (high: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const cv = document.createElement('canvas'),
    k = Sign.dots / WIDE;
  cv.width = Sign.dots;
  cv.height = Math.round(high * k);
  const g = cv.getContext('2d')!;
  g.scale(k, k);
  return [cv, g];
};
/** What the words stand on, and the shadow over a sign that is off. */
const letters = (map: THREE.Texture): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
const veil = (): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: '#2a0624', transparent: true, opacity: 0.4, depthWrite: false });
/** Nothing written yet. */
let empty: THREE.Texture | null = null;
const blank = (): THREE.Texture => {
  if (empty) return empty;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 2;
  return (empty = print(cv));
};
/** A little of each, for the shaders to be made ready (view/warm.ts). */
export const signStuff = (): THREE.Object3D[] =>
  [letters(blank()), veil()].map((m) => new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), m));
/** The boards, one for each colour there is: cut once, and used again. */
const boards = new Map<string, THREE.BufferGeometry>();
/** What a sign has on the graphics card. */
const scrap = (g: THREE.Object3D): void =>
  g.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (!(o instanceof THREE.Mesh)) return;
    if (![...boards.values()].includes(o.geometry as THREE.BufferGeometry)) o.geometry.dispose();
    drop(o.material as THREE.Material);
  });

/** So long it takes to turn round (seconds). */
const TURN = 0.4;
export class Sign {
  /** Larger letters, for those who have asked for it. */
  static big = false;
  readonly group = new THREE.Group();
  private ropes: RopeView[];
  private drop: Spring;
  private swing = new Spring(0, 30, 2.0);
  private tip = new Spring(0, 40, 2.2);
  private t = 0;
  private wait: number;
  private icon: THREE.Object3D;
  private out = 0;
  private pick = -1;
  private stay = 0;
  /** How far round it has turned (0..1; below nought: it hangs as it should), and what is on the other side. */ private turn =
    -1;
  private back: Offer | null = null;
  private glow = 0;
  private tex: THREE.CanvasTexture | null = null;
  private face: THREE.MeshBasicMaterial;
  static readonly W = 5.05;
  static readonly H = 1.42;
  /** Smaller on a narrow screen (half the width that can be seen). */
  static k = 1;
  /** How many dots of the picture it is wide. */ static dots = WIDE;
  static fit(half: number, across: number): void {
    Sign.k = Math.min(1, (half * 2 * 0.93) / Sign.W);
    Sign.dots = Math.round(Math.max(300, Math.min(2000, (across * Sign.W * Sign.k) / (half * 2))));
  }
  constructor(
    scene: THREE.Object3D,
    private o: Offer,
    readonly i: number,
    readonly y: number,
    delay: number,
  ) {
    this.wait = delay;
    this.drop = new Spring(1, 48, 8.4);
    const W = Sign.W,
      H = Sign.H,
      k = o.colour,
      nail = (x: number, y: number): Cut[] => [
        { shape: disc(0.058, x, y, 14), top: '#ffd45a', low: '#e08a2a', z: 0.03, line: 0.016, lit: 0 },
        marks([disc(0.018, x - 0.016, y + 0.018, 8)], '#fffbe0', 0.035),
      ];
    const board = (): Cut[] => [
      { shape: plate(W, H, 0.2), top: mix(k, '#ffffff', 0.1), low: mix(k, '#2a0828', 0.34), line: 0.045 },
      marks(
        [0.2, 0.45, 0.8].map((q, i) => stroke((i - 1) * 1.1, -H / 2 + 0.055 + q * 0.03, 1.2, 0.022, 0, 0.02)),
        mix(k, '#2a0828', 0.45),
        0.01,
      ),
      { shape: plate(W - 0.2, H - 0.22, 0.14), top: '#fff4dc', low: '#ffe3b8', z: 0.012, line: 0.022, lit: 0 },
      ...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => nail(x * (W / 2 - 0.11), y * (H / 2 - 0.12)))),
    ];
    let geo = boards.get(k);
    if (!geo) boards.set(k, (geo = mergeGeometries(board().map(saw))));
    const wood = new THREE.Mesh(geo, paintMaterial());
    this.group.add(wood);
    this.face = letters(blank());
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.face);
    face.position.z = 0.02;
    this.group.add(face);
    this.icon = this.show(o.icon);
    this.group.position.set(0, y + 9, 2.05);
    scene.add(this.group);
    this.ropes = [-1, 1].map(() => {
      const q = new RopeView('#ffd27a', 0.03);
      scene.add(q.mesh);
      return q;
    });
  }
  private show(icon: THREE.Object3D): THREE.Object3D {
    icon.position.set(-Sign.W / 2 + 0.76, 0, 0.12);
    this.group.add(icon);
    return icon;
  }
  private paint(): THREE.CanvasTexture {
    const W = WIDE,
      H = Math.round((W * Sign.H) / Sign.W),
      [cv, g] = sheet(H),
      o = this.o;
    const round = (x: number, y: number, w: number, h: number, r: number): void => {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    };
    // On the left a field in the sign's own colour, with rays and a wavy edge.
    const px = W / Sign.W,
      m = 0.115 * px;
    round(m, m, W - 2 * m, H - 2 * m, 0.13 * px);
    g.save();
    g.clip();
    const field = (dx: number, c: string): void => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 0);
      for (let i = 0; i <= 40; i++) {
        const y = (i / 40) * H;
        g.lineTo(0.262 * W + dx + 0.013 * W * Math.sin((y / H) * 9.0 + 0.6), y);
      }
      g.lineTo(0, H);
      g.fill();
    };
    field(0.012 * W, mix(o.colour, '#2a0828', 0.55));
    field(0, o.colour);
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    for (let i = 0; i <= 40; i++) {
      const y = (i / 40) * H;
      g.lineTo(0.262 * W + 0.013 * W * Math.sin((y / H) * 9.0 + 0.6), y);
    }
    g.lineTo(0, H);
    g.clip();
    const cx = 0.76 * px,
      cy = H / 2;
    g.fillStyle = mix(o.colour, '#ffffff', 0.2);
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, W, (i / 12) * TAU, ((i + 0.5) / 12) * TAU);
      g.fill();
    }
    g.fillStyle = mix(o.colour, '#ffffff', 0.42);
    g.beginPath();
    g.arc(cx, cy, 0.43 * px, 0, TAU);
    g.fill();
    g.restore();
    g.restore();
    g.font = '800 40px Gluten, sans-serif';
    const x = 0.31 * W,
      star = o.level ? g.measureText(o.level).width + 40 : 0,
      at = words(g, {
        head: o.title,
        text: o.text,
        x,
        mid: H / 2,
        wide: W - x - 56,
        tall: H - 72,
        beside: star && star + 24,
        colours: ['#5a1022', '#6e3a3a'],
      });
    if (star) {
      g.font = '800 40px Gluten, sans-serif';
      round(W - 56 - star, at - 56, star, 60, 30);
      g.fillStyle = mix(o.colour, '#2a0828', 0.2);
      g.fill();
      g.fillStyle = '#fff';
      g.fillText(o.level, W - 36 - star, at - 12);
    }
    return print(cv);
  }
  /** The words, painted just before it comes down (not all the signs in the same picture), and anew if the size of
   *  the letters is changed. */
  repaint(): void {
    this.tex?.dispose();
    this.tex = this.face.map = this.paint();
  }
  /** Is this point (at the sign's depth) on it? */
  has(x: number, y: number): boolean {
    return (
      this.wait <= 0 &&
      this.drop.x < 0.25 &&
      this.pick < 0 &&
      Math.abs(x - this.group.position.x) < (Sign.W / 2) * Sign.k + 0.1 &&
      Math.abs(y - this.group.position.y) < (Sign.H / 2) * Sign.k + 0.14
    );
  }
  nudge(x: number): void {
    this.swing.kick((x > this.group.position.x ? -1 : 1) * 2);
    this.tip.kick(-4);
  }
  /** `stay`: so much longer than usual before it leaves. */
  choose(mine: boolean, x = 0, stay = 0): void {
    if (mine) {
      this.pick = 0;
      this.stay = stay;
      this.nudge(x);
      this.tip.kick(-7);
    } else this.leave(0.05);
  }
  leave(delay = 0): void {
    this.out = 1e-4 + delay;
  }
  /** Turns round, and says something else on the other side. */
  become(o: Offer): void {
    this.back = o;
    this.turn = 0;
  }
  hover(on: boolean): void {
    this.glow = on ? 1 : 0;
  }
  /** What stands on it, on the side one sees. */
  get says(): string[] {
    return [this.o.title, this.o.level, this.o.text];
  }
  get gone(): boolean {
    return this.drop.x > 0.97 && this.out < 0;
  }
  /** Knocked by the one above when that swings too low: the two are never in the same place, or their words would be mixed. */
  private bump(up: Sign): void {
    if (up.pick >= 0 || up.out || this.pick >= 0 || this.out) return;
    const top = (up.y - this.y - Sign.H * Sign.k * 1.03 - 0.05) / 9 + up.drop.x;
    if (this.drop.x <= top) return;
    this.drop.x = top;
    if (this.drop.v > up.drop.v) this.drop.v = up.drop.v = (this.drop.v + up.drop.v) / 2;
  }
  update(dt: number, up?: Sign): void {
    this.t += dt;
    if (!this.tex && this.wait < 0.1) this.repaint();
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.drop.to = 0;
    }
    if (this.out > 0 && (this.out -= dt) <= 0) {
      this.drop.to = 1.05;
      this.out = -1;
    }
    if (this.pick >= 0) {
      this.pick += dt;
      if (this.pick > 0.45 + this.stay && this.out === 0) this.leave();
    }
    let wide = 1;
    if (this.turn >= 0) {
      this.turn += dt / TURN;
      if (this.back && this.turn >= 0.5) {
        this.icon.removeFromParent();
        scrap(this.icon);
        this.o = this.back;
        this.back = null;
        this.icon = this.show(this.o.icon);
        this.repaint();
        this.tip.kick(-6);
      }
      wide = Math.max(0.02, Math.abs(Math.cos(Math.PI * Math.min(1, this.turn))));
      if (this.turn >= 1) this.turn = -1;
    }
    this.drop.step(dt);
    if (up) this.bump(up);
    const d = this.drop.x,
      s = this.swing.step(dt, 0) + Math.sin(this.t * 1.1 + this.i) * 0.03,
      p = this.tip.step(dt, 0),
      pop = Sign.k * (this.pick >= 0 ? 1 + 0.045 * ease.back(this.pick * 3) : 1 + 0.02 * this.glow);
    this.group.position.set(
      Math.sin(s * 0.07) * 3,
      this.y + d * 9,
      2.05 + (this.pick >= 0 ? 0.25 * ease.out(this.pick * 3) : 0),
    );
    this.group.rotation.set(0, 0, s * 0.055);
    this.group.scale.set(pop * (1 + p * 0.008) * wide, pop * (1 - p * 0.03), pop);
    const hop = this.pick >= 0 ? Math.abs(Math.sin(Math.min(this.pick, 0.9) * 7.0)) : 0;
    this.icon.rotation.z =
      0.13 * Math.sin(this.t * 2.1 + this.i) +
      (this.pick >= 0 ? 0.35 * Math.sin(this.pick * 14) * Math.exp(-this.pick * 2) : 0);
    this.icon.position.y = 0.03 * Math.sin(this.t * 2.6 + this.i) + 0.16 * hop;
    this.icon.scale.set(1 - 0.06 * hop, 1 + 0.09 * hop, 1);
    this.group.updateMatrixWorld();
    this.ropes.forEach((r, k) => {
      const sx = (k ? 1 : -1) * (Sign.W / 2 - 0.55);
      v.set(sx, Sign.H / 2 - 0.1, -0.07).applyMatrix4(this.group.matrixWorld);
      r.set(V(sx * 0.97 * Sign.k, 13 + d * 6, 1.93), v.clone(), dt);
    });
  }
  dispose(): void {
    this.group.removeFromParent();
    this.icon.removeFromParent();
    scrap(this.group);
    this.ropes.forEach((r) => r.dispose());
    this.tex?.dispose();
  }
}

/** What is at stake for those who ask for more. */
export interface Wager {
  title: string;
  yes: string;
  text: string;
  icon: THREE.Object3D;
}
/** The red sign: a switch. Shoot it and its lamps come on, and the next act will be harder; shoot it again and they go out. */
export class Dare {
  readonly group = new THREE.Group();
  private ropes: RopeView[];
  private drop = new Spring(1, 48, 8.4);
  private swing = new Spring(0, 30, 2.0);
  private tip = new Spring(0, 40, 2.2);
  private bulbs: THREE.InstancedMesh;
  private at: [number, number][] = [];
  private t = 0;
  private wait: number;
  private out = 0;
  private lit = 0;
  private glow = 0;
  private tex: [THREE.CanvasTexture, THREE.CanvasTexture];
  private face: THREE.MeshBasicMaterial;
  private shade: THREE.MeshBasicMaterial;
  on = false;
  /** Three cherries at once are one answer, not three. */ private rest = 0;
  static readonly H = Sign.H;
  constructor(
    scene: THREE.Object3D,
    readonly o: Wager,
    readonly y: number,
    delay: number,
  ) {
    this.wait = delay;
    const W = Sign.W,
      H = Dare.H,
      wood = new THREE.Mesh(
        mergeGeometries(
          [
            { shape: plate(W, H, 0.26), top: '#ffc53a', low: '#d9731e', line: 0.045 },
            { shape: plate(W - 0.36, H - 0.36, 0.13), top: '#c81f45', low: '#7d0f38', z: 0.012, line: 0.022, lit: 0 },
          ].map(saw),
        ),
        paintMaterial(),
      );
    this.group.add(wood);
    this.tex = [this.paint(false), this.paint(true)];
    this.face = letters(this.tex[0]);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(W, H), this.face);
    f.position.z = 0.024;
    f.renderOrder = 0.1;
    this.group.add(f);
    // Off: as if a shadow lay over it.
    this.shade = veil();
    const s = new THREE.Mesh(new THREE.ShapeGeometry(plate(W - 0.36, H - 0.36, 0.13)), this.shade);
    s.position.z = 0.02;
    this.group.add(s);
    o.icon.position.set(-W / 2 + 0.8, 0, 0.1);
    this.group.add(o.icon);
    const x = W / 2 - 0.09,
      y0 = H / 2 - 0.09,
      nx = 15,
      ny = 3;
    for (let i = 0; i <= nx; i++) this.at.push([-x + (2 * x * i) / nx, y0]);
    for (let i = 1; i < ny; i++) this.at.push([x, y0 - (2 * y0 * i) / ny]);
    for (let i = nx; i >= 0; i--) this.at.push([-x + (2 * x * i) / nx, -y0]);
    for (let i = ny - 1; i > 0; i--) this.at.push([-x, y0 - (2 * y0 * i) / ny]);
    this.bulbs = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.48, 0.48), lampMaterial(), this.at.length);
    this.at.forEach(([a, b], i) => {
      this.bulbs.setMatrixAt(i, M.makeTranslation(a, b, 0.03));
      this.bulbs.setColorAt(i, c.setScalar(0.3));
    });
    this.bulbs.frustumCulled = false;
    this.group.add(this.bulbs);
    this.group.position.set(0, this.y + 9, 2.05);
    scene.add(this.group);
    this.ropes = [-1, 1].map(() => {
      const q = new RopeView('#ffd27a', 0.03);
      scene.add(q.mesh);
      return q;
    });
  }
  private paint(on: boolean): THREE.CanvasTexture {
    const W = WIDE,
      H = Math.round((W * Dare.H) / Sign.W),
      [cv, g] = sheet(H),
      x = 0.3 * W;
    words(g, {
      head: on ? this.o.yes : this.o.title,
      text: this.o.text,
      x,
      mid: H / 2,
      wide: W - x - 64,
      tall: H - 96,
      colours: on ? ['#ffe14a', '#fff4dc'] : ['#ffd9a0', '#ffdfd0'],
      rim: 16,
    });
    return print(cv);
  }
  repaint(): void {
    this.tex.forEach((q) => q.dispose());
    this.tex = [this.paint(false), this.paint(true)];
    this.face.map = this.tex[this.on ? 1 : 0];
  }
  has(x: number, y: number): boolean {
    return (
      this.wait <= 0 &&
      this.drop.x < 0.25 &&
      !this.out &&
      Math.abs(x - this.group.position.x) < (Sign.W / 2) * Sign.k + 0.08 &&
      Math.abs(y - this.group.position.y) < (Dare.H / 2) * Sign.k + 0.06
    );
  }
  get ready(): boolean {
    return this.rest <= 0;
  }
  /** Turned on or off by what hit it at x. */
  turn(on: boolean, x = 0): void {
    this.on = on;
    this.rest = 0.55;
    this.face.map = this.tex[on ? 1 : 0];
    this.swing.kick(x > 0 ? -2.4 : 2.4);
    this.tip.kick(-6);
  }
  leave(delay = 0): void {
    if (!this.out) this.out = 1e-4 + delay;
  }
  hover(on: boolean): void {
    this.glow = on ? 1 : 0;
  }
  update(dt: number): void {
    this.t += dt;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.drop.to = 0;
    }
    if (this.out > 0 && (this.out -= dt) <= 0) {
      this.drop.to = 1.05;
      this.out = -1;
    }
    this.rest -= dt;
    const d = this.drop.step(dt),
      s = this.swing.step(dt, 0) + Math.sin(this.t * 1.3 + 2) * 0.05,
      p = this.tip.step(dt, 0),
      pop = Sign.k * (1 + 0.02 * this.glow + (this.on ? 0.012 * Math.sin(this.t * 6) : 0));
    this.lit += ((this.on ? 1 : 0) - this.lit) * (1 - Math.exp(-12 * dt));
    this.shade.opacity = 0.42 * (1 - this.lit);
    this.group.position.set(Math.sin(s * 0.07) * 3, this.y + d * 9, 2.05);
    this.group.rotation.set(0, 0, s * 0.055);
    this.group.scale.set(pop * (1 + p * 0.008), pop * (1 - p * 0.03), pop);
    this.o.icon.rotation.z = 0.1 * Math.sin(this.t * 2.3) + 0.16 * this.lit * Math.sin(this.t * 9);
    this.o.icon.scale.setScalar(1 + 0.08 * this.lit);
    this.group.updateMatrixWorld();
    // On: they chase each other round. Off: one or another glimmers, as if it wanted to.
    this.at.forEach((_, i) => {
      const run = 0.5 + 0.5 * Math.sin(this.t * 9 - i * 1.2),
        idle = Math.sin(this.t * 1.7 + i * 2.6) > 0.985 ? 0.95 : 0.35;
      this.bulbs.setColorAt(i, c.setScalar(idle + (0.55 + 1.1 * run - idle) * this.lit));
    });
    this.bulbs.instanceColor!.needsUpdate = true;
    this.ropes.forEach((r, k) => {
      const sx = (k ? 1 : -1) * (Sign.W / 2 - 0.95);
      v.set(sx, Dare.H / 2 - 0.1, -0.07).applyMatrix4(this.group.matrixWorld);
      r.set(V(sx * 0.97 * Sign.k, 13 + d * 6, 1.9), v.clone(), dt);
    });
  }
  dispose(): void {
    this.group.removeFromParent();
    this.o.icon.removeFromParent();
    scrap(this.group);
    this.ropes.forEach((r) => r.dispose());
    this.tex.forEach((q) => q.dispose());
  }
}
