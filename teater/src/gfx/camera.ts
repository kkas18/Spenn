import * as THREE from 'three';
import { damp, Spring } from '../core/math';
import { VIEW } from './stage';

/** Someone in a good seat: sees the whole stage on any screen, leans a little
 *  toward what is aimed at, and jumps when it bangs. */
export class Eye {
  readonly cam = new THREE.PerspectiveCamera(48, 0.5, 0.5, 60);
  private lean = new THREE.Vector2(); private to = new THREE.Vector2();
  private shake = 0; private t = 0; readonly push = new Spring(0, 60, 9); readonly roll = new Spring(0, 90, 9); calm = false;
  readonly look = new THREE.Vector3();
  resize(w: number, h: number): void {
    const a = w / h, tan = Math.max(0.402, 3.262 / (VIEW.camZ * a)); this.cam.aspect = a;
    this.cam.fov = THREE.MathUtils.radToDeg(Math.atan(Math.min(tan, 0.56)) * 2); this.cam.updateProjectionMatrix();
  }
  /** Half the height seen, for each unit away. */
  get tan(): number { return Math.tan(THREE.MathUtils.degToRad(this.cam.fov) / 2); }
  aim(x: number, y: number): void { this.to.set(x, y); }
  bang(k: number): void { this.shake = Math.min(1, this.shake + k); this.roll.kick((Math.random() - 0.5) * k * 0.9); }
  update(dt: number): void {
    this.t += dt; this.lean.x = damp(this.lean.x, this.to.x, 4, dt); this.lean.y = damp(this.lean.y, this.to.y, 4, dt); this.shake = Math.max(0, this.shake - dt * 2.6);
    const k = this.calm ? 0 : this.shake * this.shake, t = this.t, p = this.push.step(dt, 0), sway = this.calm ? 0 : 1;
    this.cam.position.set(this.lean.x * 0.55 + Math.sin(t * 0.23) * 0.09 * sway + k * 0.34 * Math.sin(t * 61), VIEW.camY + this.lean.y * 0.3 + k * 0.34 * Math.sin(t * 73 + 1), VIEW.camZ - p);
    this.look.set(this.lean.x * 0.12, VIEW.camY - VIEW.look * VIEW.camZ + this.lean.y * 0.12, 0); this.cam.lookAt(this.look);
    this.cam.rotateZ((this.calm ? 0 : 1) * (this.roll.step(dt, 0) * 0.05 + k * 0.012 * Math.sin(t * 47)));
  }
}
