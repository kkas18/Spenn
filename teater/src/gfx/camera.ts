import * as THREE from 'three';
import { clamp, damp, lerp, Spring } from '../core/math';
import { Tilt } from './tilt';

/** Where the seat is, and the middle of the picture on the play's own plane (z 0). */
export const VIEW = { camY: 6, camZ: 16, midY: 2.38, tan: 0.4416 };

/** The furthest the head is moved to a side: the wings must not hide anybody. */
const FAR = 2.6;

/** Someone in a good seat. The picture is made like the multiplane pictures in
 *  old cartoons: every layer stands square to the glass, and only slides
 *  sideways, each by its own distance, when the head moves. It moves with the
 *  aim, with how the phone is held, and a little by itself, which is what
 *  shows how deep the stage is. */
export class Eye {
  readonly cam = new THREE.PerspectiveCamera(48, 0.5, 1.5, 40);
  private lean = new THREE.Vector2();
  private to = new THREE.Vector2();
  private a = 0.5;
  private half = VIEW.tan;
  /** How far the picture has been knocked aside. It swings back once, like a head that is startled: a picture that trembles only flickers. */ private knock =
    [new Spring(0, 1100, 30), new Spring(0, 1100, 30)] as const;
  private t = 0;
  private readonly tilt = new Tilt();
  readonly push = new Spring(0, 60, 9);
  readonly roll = new Spring(0, 90, 9);
  /** On board: how far the ship leans (radians, to the right). One's own seat leans with it, and one feels a little of that. */ heel = 0;
  calm = false;
  /** Opera glasses: how far up they are (0..1), and what is seen through them: where the middle of the picture lies, how many
   *  units each way for each unit away from the eye, and half the height it shows. */
  private glass = { up: 0, on: false, x: 0, y: 0, z: 0, low: 0, t: VIEW.tan };
  constructor() {
    this.cam.updateProjectionMatrix = () => this.lens(0, 0);
  }
  resize(w: number, h: number): void {
    this.a = w / h;
    this.half = Math.min(Math.max(0.402, 3.262 / (VIEW.camZ * this.a)), 0.56);
    this.lens(0, 0);
  }
  /** Half the height seen, for each unit away. */
  get tan(): number {
    return this.half;
  }
  /** The glass is moved instead of the head being turned: what stands at z 0
   *  stays where it is on the screen (dx, dy: how far it is shaken). */
  private lens(dx: number, dy: number): void {
    const c = this.cam,
      n = c.near,
      d = VIEW.camZ,
      q = this.glass,
      // (Through the glasses, what one looks at stays where it is, however the head moves.)
      x = lerp((dx - c.position.x) / d, (q.x + dx - c.position.x) / (d - q.z), q.up),
      y = lerp((VIEW.midY + dy - c.position.y) / d, (q.y + dy - c.position.y) / (d - q.z) - q.low, q.up),
      t = lerp(this.half, q.t, q.up);
    c.projectionMatrix.makePerspective(
      n * (x - t * this.a),
      n * (x + t * this.a),
      n * (y + t),
      n * (y - t),
      n,
      c.far,
      c.coordinateSystem,
    );
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  /** Takes a closer look at what is here: so wide and high (all of it is to be seen), so far out on the stage. The picture has only
   *  this much of the glass, from the top; something else lies over the rest. Null: down with the glasses. */
  look(at: { x: number; y: number; z: number; w: number; h: number } | null, part = 1): void {
    const q = this.glass;
    q.on = !!at;
    if (!at) return;
    const d = VIEW.camZ - at.z;
    q.t = clamp(Math.max(at.h / (2 * d * part), at.w / (2 * d * this.a)), this.half * 0.4, this.half);
    q.x = at.x;
    q.y = at.y;
    q.z = at.z;
    q.low = q.t * (1 - part);
  }
  aim(x: number, y: number): void {
    this.to.set(x, y);
  }
  /** A blow of this weight (0..1), from any side. Many at once do not add up to more than one hard one. */
  bang(k: number): void {
    const a = Math.random() * Math.PI * 2,
      [x, y] = this.knock,
      v = 8.5 * k;
    x.kick(Math.cos(a) * v);
    y.kick(Math.sin(a) * v);
    const most = 8.5 / Math.max(8.5, Math.hypot(x.v, y.v));
    x.v *= most;
    y.v *= most;
    this.roll.kick((Math.random() - 0.5) * k * 0.7);
  }
  update(dt: number): void {
    this.t += dt;
    this.lean.x = damp(this.lean.x, this.to.x, 6, dt);
    this.lean.y = damp(this.lean.y, this.to.y, 6, dt);
    this.tilt.update(dt);
    const t = this.t,
      sway = this.calm ? 0 : 1,
      [x, y] = this.knock;
    this.cam.position.set(
      clamp(this.lean.x * (this.calm ? 0.7 : 1.9) + (Math.sin(t * 0.42) * 0.36 + this.tilt.x * 1.3) * sway, -FAR, FAR),
      VIEW.camY + this.lean.y * (this.calm ? 0.22 : 0.45) + (Math.sin(t * 0.31) * 0.1 + this.tilt.y * 0.8) * sway,
      VIEW.camZ - this.push.step(dt, 0),
    );
    this.cam.rotation.set(0, 0, sway * (this.roll.step(dt, 0) * 0.05 + this.heel * 0.25));
    const g = this.glass;
    g.up = this.calm ? Number(g.on) : damp(g.up, Number(g.on), 7, dt);
    if (Math.abs(g.up - Number(g.on)) < 0.002) g.up = Number(g.on);
    this.cam.updateMatrixWorld();
    this.lens(x.step(dt, 0) * sway, y.step(dt, 0) * sway);
  }
}
