import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, ease, lerp, Spring } from '../core/math';
import { Cut, paintMaterial, saw, soft } from '../gfx/boards';
import { VIEW } from '../gfx/camera';
import { disc, marks, stroke } from '../gfx/shapes';
import { FROST, SPLASH } from '../sim/perks';
import { girth, has, large, spread } from '../sim/recipes';
import type { Food } from '../sim/types';
import { EYE, GILT, SLING, World } from '../sim/world';
import { DISH, handful, propMesh } from './food';
import { Strand } from './rope';
import { trinkets, wear, WEARS } from './slings';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V(),
  w = V();
/** The sheet the slingshot is drawn on, and where the leather hangs when nobody pulls. */
const Z = 7,
  REST = V(0, 1.3, Z + 0.12),
  TIP = V(0.54, 0.86, 0.02);
/** The middle of the fork as it looks on the play's own plane. */
const FORK = EYE.y + ((1.41 - EYE.y) * EYE.z) / (EYE.z - Z);

const cutOut = (cuts: Cut[]): THREE.BufferGeometry => mergeGeometries(cuts.map(saw));
const sheet = (cuts: Cut[]): THREE.Mesh => {
  const m = new THREE.Mesh(cutOut(cuts), paintMaterial());
  m.receiveShadow = false;
  return m;
};
/** The leather, a hammock seen from behind, and the cushion the next one waits on. */
const leather = ([top, low, thread]: readonly [string, string, string]): Cut[] => [
  {
    shape: soft(
      [
        [-0.3, 0.1],
        [-0.22, -0.1],
        [0, -0.21],
        [0.22, -0.1],
        [0.3, 0.1],
        [0.17, 0.0],
        [0, -0.045],
        [-0.17, 0.0],
      ],
      5,
    ),
    top,
    low,
    line: 0.022,
  },
  marks(
    [
      stroke(-0.13, -0.095, 0.1, 0.016, -0.45, 0),
      stroke(0, -0.128, 0.1, 0.016, 0, 0),
      stroke(0.13, -0.095, 0.1, 0.016, 0.45, 0),
    ],
    thread,
    0.01,
  ),
];
const cushion = (): THREE.Mesh =>
  sheet([
    {
      shape: soft(
        [
          [-0.34, 0.1],
          [-0.38, 0.02],
          [-0.33, -0.09],
          [0, -0.13],
          [0.33, -0.09],
          [0.38, 0.02],
          [0.34, 0.1],
          [0, 0.075],
        ],
        5,
      ),
      top: '#d3213f',
      low: '#8f1238',
      line: 0.02,
    },
    marks(
      [stroke(-0.19, -0.02, 0.17, 0.018, 0.25, 0.1), stroke(0.19, -0.02, 0.17, 0.018, -0.25, 0.1)],
      '#7a0f32',
      0.01,
    ),
    {
      shape: [
        disc(0.042, -0.37, 0.09, 14),
        disc(0.042, 0.37, 0.09, 14),
        disc(0.042, -0.34, -0.09, 14),
        disc(0.042, 0.34, -0.09, 14),
      ],
      top: '#ffc53a',
      low: '#d97f22',
      z: 0.012,
      line: 0.014,
    },
  ]);

/** The slingshot in front of the player: branch, rubber, leather and what is
 *  about to be thrown. */
export class Sling {
  readonly group = new THREE.Group();
  private branch: THREE.Mesh;
  private bands: Strand[] = [];
  private pouch = sheet(leather(WEARS[0]!.hide));
  private readonly on = trinkets();
  private at = REST.clone();
  private vel = V();
  private goal = REST.clone();
  private load: THREE.Object3D | null = null;
  private loadKind: Food | null = null;
  private pop = new Spring(1, 260, 14);
  private bend = new Spring(0, 160, 8);
  private lean = new Spring(0, 120, 10);
  private near = new Spring(0, 160, 16);
  private tray: { m: THREE.Object3D; kind: Food; pop: Spring } | null = null;
  private cushion = cushion();
  /** The wait it began with, while what comes next is on its way over from the cushion (0: it is not). */ private trip = 0;
  private twang = 0;
  private t = 0;
  private side = 0;
  private from = V();
  shown = new Spring(1, 60, 11);
  /** Half the width that is seen at this distance. */ private half = 2;
  constructor(scene: THREE.Object3D) {
    this.branch = propMesh('sprettert');
    this.branch.position.set(0, 0.55, Z);
    this.branch.castShadow = false;
    this.branch.add(this.on);
    this.group.add(this.branch, this.pouch, this.cushion);
    this.cushion.position.set(1.02, 0.3, Z);
    for (let i = 0; i < 2; i++) {
      const b = new Strand(WEARS[0]!.rubber, 0.055, false);
      b.u.uLine.value = 0.02;
      this.bands.push(b);
      this.group.add(b.mesh);
    }
    scene.add(this.group);
  }
  /** Which of them it is: the one everybody has (0), or one that was given on tour. */
  dress(i: number): void {
    if (i === this.worn) return;
    this.worn = i;
    const W = WEARS[i]!,
      { geo, coat, on } = wear(i);
    this.branch.geometry = geo;
    this.branch.material = coat;
    this.on.visible = !!on;
    if (on) this.on.geometry = on;
    this.pouch.geometry.dispose();
    this.pouch.geometry = cutOut(leather(W.hide));
    for (const b of this.bands) b.u.uCol.value.set(W.rubber);
  }
  private worn = 0;
  /** `half`: half the width that is seen, for each unit away. */
  fit(half: number): void {
    this.half = half * (EYE.z - Z);
  }
  /** Lets fly. */
  snap(): void {
    this.vel.addScaledVector(v.copy(REST).sub(this.at), 34);
    this.twang = 1;
    this.bend.kick(-7);
    this.near.kick(-5);
    if (this.load) {
      this.load.removeFromParent();
      this.load = null;
      this.loadKind = null;
    }
  }
  /** Nothing was hit: what comes next sets off from the cushion by itself, and is there when the wait is over. */
  slow(wait: number): void {
    this.trip = wait > READY + 0.12 ? wait : 0;
  }
  /** Let go with nothing in it: only the rubber says something. */
  dry(): void {
    this.twang = 0.7;
    this.vel.y += 2.2;
    this.tray?.pop.kick(-5);
  }
  /** Something fine has landed on the cushion. */
  get trayAt(): THREE.Vector3 {
    return this.from.set(this.cushion.position.x + this.side, 0.62, Z + 0.1);
  }
  /** `pull` 0..1, `aim` on the stage. It is held in the hand, so it comes along
   *  some of the way when the head (`eye`) leans: what is next stays in the picture. */
  update(dt: number, wd: World, pull: number, ax: number, ay: number, show: number, eye: THREE.Vector3): void {
    this.t += dt;
    const s = this.shown.step(dt),
      off = (1 - s) * -3.2 + (eye.y - VIEW.camY) * 0.4,
      side = (this.side = eye.x * 0.27);
    this.group.position.set(side, off, 0);
    this.group.visible = s > 0.02;
    // Drawn straight away from what is aimed at, in the picture; a little nearer and larger too.
    const l = Math.max(Math.hypot(ax, ay - FORK), 0.5),
      tx = ax / l,
      ty = (ay - FORK) / l;
    this.goal.set(REST.x - tx * 0.92 * pull, REST.y - ty * 0.92 * pull, REST.z);
    const n = Math.max(1, Math.ceil(dt / 0.004)),
      h = dt / n,
      k = pull > 0 ? 900 : 1500,
      c = pull > 0 ? 46 : 26;
    for (let i = 0; i < n; i++) {
      w.copy(this.goal).sub(this.at).multiplyScalar(k).addScaledVector(this.vel, -c);
      this.vel.addScaledVector(w, h);
      this.at.addScaledVector(this.vel, h);
    }
    this.twang = Math.max(0, this.twang - dt * 3.4);
    const bend = this.bend.step(dt, pull),
      lean = this.lean.step(dt, tx * pull),
      big = 1 + 0.16 * Math.max(0, this.near.step(dt, pull)),
      turn = -Math.atan2(tx, Math.max(ty, 0.2)) * clamp(pull * 1.6);
    this.branch.rotation.z = lean * 0.07;
    this.branch.scale.set(1 - 0.05 * bend, 1 - 0.015 * bend, 1);
    this.pouch.position.set(this.at.x, this.at.y, Z + 0.24);
    this.pouch.rotation.z = turn;
    this.pouch.scale.setScalar(big);
    [1, -1].forEach((sd, i) => {
      const u = this.bands[i]!.u,
        a = u.uA.value
          .set(sd * TIP.x * this.branch.scale.x, TIP.y, 0)
          .applyAxisAngle(FRONT, this.branch.rotation.z)
          .add(this.branch.position),
        e = u.uC.value
          .set(sd * 0.275 * big, 0.075 * big, 0)
          .applyAxisAngle(FRONT, turn)
          .add(this.at);
      a.x += side;
      e.x += side;
      a.y += off;
      e.y += off;
      a.z = Z + 0.18;
      e.z = Z + 0.2;
      const len = Math.hypot(e.x - a.x, e.y - a.y),
        th = clamp(0.058 / Math.sqrt(Math.max(len, 0.5)), 0.03, 0.062),
        q = this.twang * 0.11 * Math.sin(this.t * 110 + i * 1.7);
      u.uThick.value = th;
      u.uEnd.value = th * big;
      u.uB.value.lerpVectors(a, e, 0.5);
      u.uB.value.x += ((e.y - a.y) / len) * q;
      u.uB.value.y -= ((e.x - a.x) / len) * q;
    });
    // ---- what lies in it, and what comes next
    const now: Food = show > 0 ? 'rakett' : wd.next,
      ready = wd.reload < READY;
    let own = 0.2;
    if (this.trip && (ready || show > 0 || wd.lobby)) {
      // It has come all the way: nothing pops up, it lands.
      own = this.tray ? 0.86 : own;
      this.tray?.m.removeFromParent();
      this.tray = null;
      this.trip = 0;
    }
    if (this.load && this.loadKind !== now) {
      this.load.removeFromParent();
      this.load = null;
    }
    if (!this.load && ready) {
      this.load = handful(now);
      this.loadKind = now;
      this.pop.set(own);
      this.group.add(this.load);
    }
    if (this.load) {
      const p = this.pop.step(dt, 1);
      v.set(0, now === 'rakett' ? 0.2 : 0.075, 0).applyAxisAngle(FRONT, turn);
      this.load.position.set(this.at.x + v.x * big, this.at.y + v.y * big, Z + 0.1);
      this.load.scale.setScalar(foodSize(now) * girth(now, wd.perks) * p * big);
      this.load.rotation.z = turn + (now === 'rakett' ? 0 : Math.sin(this.t * 1.3) * 0.06);
    }
    const next: Food | null = show > 0 || wd.lobby ? null : ready ? wd.after : wd.next;
    // The cushion keeps clear of the edge of the screen, whichever way the head leans.
    const by = Math.min(1.02, this.half + (eye.x * Z) / EYE.z - side - 0.5);
    this.cushion.visible = !!next;
    this.cushion.position.x = by;
    if (this.tray && this.tray.kind !== next) {
      this.tray.m.removeFromParent();
      this.tray = null;
    }
    if (next && !this.tray) {
      this.tray = { m: handful(next), kind: next, pop: new Spring(0.2, 200, 12) };
      this.group.add(this.tray.m);
    }
    if (this.tray && next) {
      const p = this.tray.pop.step(dt, 1),
        sz = foodSize(next) * 0.7;
      this.tray.m.position.set(by, 0.36 + SITS[next] * 0.7 + 0.012 * Math.sin(this.t * 2.2), Z - 0.06);
      this.tray.m.scale.set(sz * p, sz * (2 - p) * clamp(p * 3), sz * p);
      this.tray.m.rotation.z = Math.sin(this.t * 1.1) * 0.05;
      if (this.trip) {
        // Over in an arc, a somersault on the way: how far it has come is how long there is left to wait.
        const u = clamp(1 - (wd.reload - READY) / (this.trip - READY)),
          m = this.tray.m,
          k = ease.io(u);
        m.position.x = lerp(m.position.x, this.at.x, k);
        m.position.y = lerp(m.position.y, this.at.y + 0.075, k) + 0.62 * Math.sin(Math.PI * u) * (1 - 0.25 * u);
        m.position.z = lerp(Z - 0.06, Z + 0.1, k);
        m.scale.multiplyScalar(lerp(1, 1 / 0.7, k));
        m.rotation.z += ROLLS.has(next) ? 6.283 * k : 0.35 * Math.sin(Math.PI * u);
      }
    }
  }
  get pouchAt(): THREE.Vector3 {
    return this.from.set(this.at.x + this.side, this.at.y, this.at.z);
  }
}
/** So near the end of the wait it lies in the leather. */
const READY = 0.17,
  ROLLS = new Set<Food>(['tomat', 'cherry', 'gull', 'melon', 'pai', 'roll', 'pizza', 'sorbet', 'grill', 'icecake']);
const FRONT = V(0, 0, 1),
  SITS: Record<Food, number> = {
    tomat: 0.2,
    cherry: 0.12,
    pai: 0.19,
    iskrem: 0.33,
    melon: 0.3,
    chili: 0.24,
    rakett: 0.3,
    gull: 0.22,
    puffs: 0.17,
    scoops: 0.17,
    salad: 0.2,
    salsa: 0.18,
    icecake: 0.2,
    roll: 0.29,
    pizza: 0.2,
    sorbet: 0.3,
    alaska: 0.35,
    grill: 0.3,
  };
const foodSize = (f: Food): number => DISH[f].size * (large(f) ? 0.72 : 1);

/** The dotted way through the air, and the mark on what will be hit; and, if
 *  that one will fall, arrows the way it will fly, and a mark on whoever it
 *  will take with it. */
const DOTS = 15,
  HEADS = 6,
  ALL = DOTS + 4 + HEADS;
export class Sight3 {
  readonly mesh: THREE.Mesh;
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private on = 0;
  private t = 0;
  private size = new Spring(0.4, 240, 16);
  private at = V();
  private lock = 0;
  /** Into whom the one that is aimed at will fly (0: nobody). */ to = 0;
  private way = 0;
  private meet = 0;
  private who = 0;
  private go = V();
  private T = 0;
  private snip = 0;
  private vict = V();
  private vr = 0.6;
  constructor(scene: THREE.Object3D) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4);
    g.setAttribute('iAt', this.a);
    g.setAttribute('iB', this.b);
    g.instanceCount = ALL;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader:
          'attribute vec4 iAt, iB; varying vec2 vQ; varying vec4 vB; void main() { vQ = position.xy; vB = iB; vec4 m = viewMatrix * vec4(iAt.xyz, 1.0); float c = cos(iB.w), s = sin(iB.w); m.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iAt.w; gl_Position = projectionMatrix * m; }',
        fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vB;            // kind, how lit, how locked, turn
        void main() { float r = length(vQ), e = fwidth(r) * 1.4; vec3 hot = mix(vec3(1.0, 0.95, 0.83), vec3(1.0, 0.55, 0.035), vB.z), ink = vec3(0.024, 0.004, 0.026); vec3 c; float a;
          if (vB.x < 0.5) { a = smoothstep(1.0, 1.0 - e, r); c = mix(ink, hot, smoothstep(0.74, 0.74 - e, r)); }
          else if (vB.x < 1.5) { float d = abs(r - 0.80), ang = atan(vQ.y, vQ.x); float gap = mix(1.0, smoothstep(0.16, 0.18, abs(fract(ang / 1.5707963) - 0.5)), vB.z); float w = mix(0.055, 0.085, vB.z); float dk = smoothstep(w + 0.05 + e, w + 0.05, d) * gap, li = smoothstep(w + e, w, d) * gap; float dot2 = smoothstep(0.13 + e, 0.13, r); float dotd = smoothstep(0.19 + e, 0.19, r); a = max(dk, dotd); c = mix(ink, hot, max(li, dot2)); }
          else if (vB.x < 2.5) { float d = abs(r - 0.93); a = smoothstep(0.035 + e, 0.035, d) * 0.55 + step(r, 0.93) * 0.10; c = hot; }
          else if (vB.x < 3.5) { float d = abs(r - 0.84), n = abs(fract(atan(vQ.y, vQ.x) / 0.7853982) - 0.5), g = smoothstep(0.30, 0.27, n); a = smoothstep(0.10 + e, 0.10, d) * g; c = mix(ink, hot, smoothstep(0.055 + e, 0.055, d) * smoothstep(0.26, 0.23, n)); }
          else { vec2 q = vec2(abs(vQ.x), vQ.y); float d;                       // an arrowhead; two that cross in a ring: cut here
            if (vB.x < 4.5) d = max(abs(q.y + q.x * 0.95 - 0.42) * 0.725, (q.x - 0.62) * 0.9) - 0.13; else d = min(abs(r - 0.70) - 0.085, max(min(abs(vQ.x + vQ.y), abs(vQ.x - vQ.y)) * 0.7071 - 0.085, r - 0.42));
            a = smoothstep(0.13 + e, 0.13, d); c = mix(ink, hot, smoothstep(e, 0.0, d)); }
          gl_FragColor = vec4(c, a * vB.y);
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);
  }
  update(dt: number, wd: World, from: THREE.Vector3, show: boolean, food: Food): void {
    this.t += dt;
    this.on = damp(this.on, show ? 1 : 0, show ? 22 : 30, dt);
    this.mesh.visible = this.on > 0.02;
    if (!this.mesh.visible) {
      this.to = this.way = this.meet = 0;
      return;
    }
    const S = wd.sight,
      [tx, ty, tz, id, cut] = wd.target(S.x, S.y),
      ax = food === 'rakett' ? 0 : wd.bend,
      a = id ? wd.find(id) : undefined,
      d = Math.hypot(tx - SLING.x, ty - SLING.y, tz - SLING.z),
      T = wd.flight(d),
      vy = (ty - SLING.y) / T + (wd.pull * T) / 2;
    this.lock = damp(this.lock, a || cut ? 1 : 0, 16, dt);
    if (show) this.at.set(tx, ty, tz);
    const r = this.size.step(dt, a ? Math.max(a.rx, a.ry) * 1.12 + 0.1 : (0.34 * (EYE.z - tz)) / EYE.z);
    for (let i = 0; i < DOTS; i++) {
      const u = (i + ((this.t * 2.2) % 1)) / DOTS,
        t = u * T,
        fade = clamp(u * 7) * clamp((1 - u) * 5),
        k = ease.out(u * 1.5);
      const x = lerp(from.x, SLING.x, k) + (tx - SLING.x) * u - (ax * t * (T - t)) / 2,
        y = lerp(from.y, SLING.y, k) + vy * t - (wd.pull * t * t) / 2,
        z = lerp(from.z, SLING.z, k) + (tz - SLING.z) * u;
      this.a.setXYZW(i, x, y, z, lerp(0.075, 0.066, u));
      this.b.setXYZW(i, 0, this.on * fade, this.lock, 0);
    }
    this.snip = damp(this.snip, cut ? 1 : 0, 18, dt);
    const c = a ? v.set(a.x, a.y, a.z) : this.at;
    this.a.setXYZW(DOTS, a ? lerp(tx, c.x, 0.7) : c.x, a ? lerp(ty, c.y, 0.7) : c.y, c.z, r);
    this.b.setXYZW(DOTS, 1, this.on * (1 - this.snip), this.lock, this.t * 0.9);
    const wide =
      food === 'gull'
        ? GILT
        : Math.max(has(food, 'pie') ? SPLASH[wd.perks.pie]! : 0, has(food, 'ice') ? FROST[wd.perks.ice]! : 0) *
          spread(food);
    this.a.setXYZW(DOTS + 1, this.at.x, this.at.y, this.at.z, Math.max(wide, 0.001));
    this.b.setXYZW(DOTS + 1, 2, wide ? this.on : 0, 0, 0);
    this.a.setXYZW(DOTS + 2, this.at.x, this.at.y, this.at.z, 0.3 + 0.02 * Math.sin(this.t * 9));
    this.b.setXYZW(DOTS + 2, 5, this.on * this.snip, 1, 0);
    this.fate(dt, wd, show);
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
  /** Which way it will fly, and into whom. */
  private fate(dt: number, wd: World, show: boolean): void {
    const o = show ? wd.omen() : null,
      into = o?.f.to ? wd.find(o.f.to) : undefined;
    this.to = into?.id ?? 0;
    this.way = damp(this.way, o ? 1 : 0, o ? 14 : 22, dt);
    this.meet = damp(this.meet, into ? 1 : 0, into ? 14 : 22, dt);
    if (o) {
      const f = o.f,
        T = into ? f.T : 0.3,
        same = this.who === o.who.id && this.way > 0.1,
        k = same ? 1 - Math.exp(-20 * dt) : 1;
      this.who = o.who.id;
      this.go.lerp(w.set(f.vx, f.vy, f.vz), k);
      this.T = lerp(this.T, T, k);
    }
    if (into) {
      this.vict.set(into.x, into.y, into.z);
      this.vr = Math.max(into.rx, into.ry) * 1.1 + 0.06;
    }
    this.a.setXYZW(DOTS + 3, this.vict.x, this.vict.y, this.vict.z, this.vr * (1.25 - 0.25 * this.meet));
    this.b.setXYZW(DOTS + 3, 3, this.on * this.meet, 1, -this.t * 1.1);
    // As many as there is room for between the two; if nobody is in the way, two or three that only say where to.
    const a = wd.find(this.who),
      g = this.go,
      far = this.meet > 0.5,
      own = a ? Math.max(a.rx, a.ry) * 0.75 : 0,
      at = (t: number, out = V()): THREE.Vector3 => out.set(g.x * t, g.y * t - (FALL * t * t) / 2, g.z * t);
    let t0 = 0.04,
      t1 = this.T;
    if (a && far) {
      while (t0 < t1 * 0.45 && at(t0, w).length() < own) t0 += 0.015;
      at(this.T, FROM);
      while (t1 > t0 + 0.08 && at(t1, w).distanceTo(FROM) < this.vr * 0.72) t1 -= 0.015;
    }
    const long = at(t0, w).distanceTo(at(t1, v)),
      m = far ? Math.round(clamp(long / 0.44, 2, HEADS)) : 3;
    for (let i = 0; i < HEADS; i++) {
      const n = DOTS + 4 + i;
      if (!a || i >= m) {
        this.b.setXYZW(n, 4, 0, 0, 0);
        continue;
      }
      const u = (i + ((this.t * 1.7) % 1)) / m,
        t = lerp(t0, t1, u),
        vy = g.y - FALL * t,
        fade = clamp(u * 5) * clamp((1 - u) * 5),
        s = Math.hypot(g.x, vy) || 1,
        out = far ? 0 : own * 1.15;
      at(t, w);
      this.a.setXYZW(n, a.x + w.x + (g.x / s) * out, a.y + w.y + (vy / s) * out, a.z + w.z, lerp(0.19, 0.23, u));
      this.b.setXYZW(n, 4, this.on * this.way * fade, far ? 1 : 0.35, Math.atan2(-g.x, vy));
    }
  }
}
const FROM = V();
/** How fast they fall (as in the rules). */
const FALL = 21;
