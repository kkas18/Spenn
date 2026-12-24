import * as THREE from 'three';
import { clamp } from '../core/math';
import type { Actor, Thing } from '../sim/types';

/** A dark patch on the floor straight under everybody who hangs over it: it
 *  shows how far in they are, and grows as they come down. */
const MAX = 28,
  one = new THREE.Matrix4();
export class Shades {
  readonly mesh: THREE.InstancedMesh;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  constructor() {
    const g = new THREE.PlaneGeometry(2, 2);
    g.setAttribute('iAt', this.at);
    this.mesh = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        vertexShader:
          'attribute vec4 iAt; varying vec2 vQ; varying float vA; void main() { vQ = position.xy; vA = iAt.w; gl_Position = projectionMatrix * viewMatrix * vec4(iAt.x + position.x * iAt.z, 0.014, iAt.y - position.y * iAt.z * 0.62, 1.0); }',
        fragmentShader:
          'varying vec2 vQ; varying float vA; void main() { float r = length(vQ), w = max(fwidth(r), 1e-4), k = 1.0 - smoothstep(1.0 - w * 1.6, 1.0, r); if (k < 0.01) discard; gl_FragColor = vec4(vec3(0.030, 0.006, 0.045), vA * k); }',
      }),
      MAX,
    );
    for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, one);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
  }
  update(actors: Actor[], things: Thing[], real: Map<number, { at: THREE.Vector3 }>): void {
    let n = 0;
    const put = (x: number, z: number, r: number, h: number): void => {
      if (n >= MAX || z < -2.7) return;
      const k = clamp(h / 9.5);
      this.at.setXYZW(n++, x, z, r * (1.05 - 0.45 * k), 0.42 - 0.26 * k);
    };
    for (const a of actors)
      if (a.id > 0 && !a.under && a.phase !== 'exit' && a.phase !== 'bridge' && a.phase !== 'shade') {
        const p = real.get(a.id)?.at;
        put(p?.x ?? a.x, p?.z ?? a.z, a.rx * (a.phase === 'down' ? 1.25 : 1), Math.max(0, (p?.y ?? a.y) - a.foot));
      }
    for (const t of things)
      if (t.kind !== 'gong' && t.state !== 'gone' && t.r > 0)
        put(t.x, t.z, Math.max(0.3, t.r) * 0.9, Math.max(0, t.y - t.r));
    this.mesh.count = n;
    this.at.needsUpdate = true;
  }
}
