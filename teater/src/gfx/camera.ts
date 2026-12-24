import * as THREE from 'three';
import { damp, Spring } from '../core/math';

/** Where the seat is, and the middle of the picture on the play's own plane (z 0). */
export const VIEW = { camY: 6, camZ: 16, midY: 2.38, tan: 0.4416 };

/** Someone in a good seat. The picture is made like the multiplane pictures in
 *  old cartoons: every layer stands square to the glass, and only slides
 *  sideways, each by its own distance, when the head moves. It moves with the
 *  aim, and a little by itself, which is what shows how deep the stage is. */
export class Eye {
  readonly cam = new THREE.PerspectiveCamera(48, 0.5, 1.5, 40);
  private lean = new THREE.Vector2();
  private to = new THREE.Vector2();
  private a = 0.5;
  private half = VIEW.tan;
  private shake = 0;
  private t = 0;
  readonly push = new Spring(0, 60, 9);
  readonly roll = new Spring(0, 90, 9);
  calm = false;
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
      x = (dx - c.position.x) / d,
      y = (VIEW.midY + dy - c.position.y) / d,
      t = this.half;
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
  aim(x: number, y: number): void {
    this.to.set(x, y);
  }
  bang(k: number): void {
    this.shake = Math.min(1, this.shake + k);
    this.roll.kick((Math.random() - 0.5) * k * 0.9);
  }
  update(dt: number): void {
    this.t += dt;
    this.lean.x = damp(this.lean.x, this.to.x, 6, dt);
    this.lean.y = damp(this.lean.y, this.to.y, 6, dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const k = this.calm ? 0 : this.shake * this.shake,
      t = this.t,
      sway = this.calm ? 0 : 1;
    this.cam.position.set(
      this.lean.x * (this.calm ? 0.7 : 1.5) + Math.sin(t * 0.42) * 0.34 * sway,
      VIEW.camY + this.lean.y * 0.22,
      VIEW.camZ - this.push.step(dt, 0),
    );
    this.cam.rotation.set(0, 0, sway * (this.roll.step(dt, 0) * 0.05 + k * 0.012 * Math.sin(t * 47)));
    this.cam.updateMatrixWorld();
    this.lens(k * 0.3 * Math.sin(t * 61), k * 0.3 * Math.sin(t * 73 + 1));
  }
}
