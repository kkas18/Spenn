import * as THREE from 'three';
import { Spring } from '../core/math';

/** A twisted rope between two points with a loose end below, bent by how it
 *  swings. All ropes share one shape; the graphics card does the bending. */
const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 26, true).translate(0, -0.5, 0);
const HEAD = /* glsl */ `
uniform vec3 uA, uB, uC; uniform float uThick, uLong; varying vec2 vTw;
vec3 along(float t) { float s = 1.0 - t; return s * s * uA + 2.0 * s * t * uB + t * t * uC; }
vec3 dirAt(float t) { return normalize(2.0 * (1.0 - t) * (uB - uA) + 2.0 * t * (uC - uB)); }
`;
export function ropeMaterial(col: string, u: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 });
  m.customProgramCacheKey = () => 'rope';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', /* glsl */ `float t = -position.y; vec3 dn = dirAt(t); vec3 sx = normalize(cross(dn, vec3(0.0, 0.0, 1.0))); vec3 sz = cross(sx, dn); vec3 objectNormal = sx * normal.x + sz * normal.z;`)
      .replace('#include <begin_vertex>', /* glsl */ `float knob = 1.0 + 0.9 * smoothstep(0.965, 0.985, t); vec3 transformed = along(t) + (sx * position.x + sz * position.z) * uThick * knob; vTw = vec2(atan(position.x, position.z) / 6.2831853, t * uLong);`);
    sh.fragmentShader = 'varying vec2 vTw;\n' + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
      float strand = fract(vTw.x * 3.0 + vTw.y * 5.2); float bulge = sin(strand * 3.14159); diffuseColor.rgb *= 0.42 + 0.75 * bulge; diffuseColor.rgb *= 0.92 + 0.14 * sin(vTw.y * 90.0 + strand * 9.0);`);
  };
  return m;
}
export class RopeView {
  readonly mesh: THREE.Mesh;
  private u = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uThick: { value: 0.045 }, uLong: { value: 8 } };
  private bow = new Spring(0, 60, 5); private up = 0; gone = false; private free = false;
  constructor(col = '#d9b27a', thick = 0.045, glow = 0) { this.u.uThick.value = thick; const m = ropeMaterial(col, this.u); if (glow) { m.emissive.set(col); m.emissiveIntensity = glow; } this.mesh = new THREE.Mesh(geo, m); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; }
  /** Hangs from `a` to `c`; `swing` is the speed it moves sideways with. */
  set(a: THREE.Vector3, c: THREE.Vector3, swing: number, dt: number): void {
    this.u.uA.value.copy(a); this.u.uC.value.copy(c); const b = this.bow.step(dt, -swing * 0.10); this.u.uB.value.copy(a).lerp(c, 0.55); this.u.uB.value.x += b; this.u.uLong.value = a.distanceTo(c);
  }
  pluck(v: number): void { this.bow.kick(v); }
  /** Nobody on it any more: it whips about and is drawn up. */
  letGo(): void { this.free = true; this.bow.kick((Math.random() < 0.5 ? -1 : 1) * 6); }
  get loose(): boolean { return this.free; }
  update(dt: number): void {
    if (!this.free) return; this.up += dt; const v = Math.max(0, this.up - 0.28) * 9; const c = this.u.uC.value; c.y += v * dt * (1 + this.up); c.x += Math.sin(this.up * 14) * dt * 1.1;
    const b = this.bow.step(dt, 0); this.u.uB.value.lerpVectors(this.u.uA.value, c, 0.55); this.u.uB.value.x += b * 0.5; if (c.y > this.u.uA.value.y - 0.4) this.gone = true;
  }
  dispose(): void { this.mesh.removeFromParent(); (this.mesh.material as THREE.Material).dispose(); }
}
