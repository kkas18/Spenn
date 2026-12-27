import * as THREE from 'three';

/** What the eye sees of something fast in a cartoon: its own colour, drawn
 *  out behind it and torn at the end. */
const N = 7,
  LONG = 0.055,
  index = Array.from({ length: N }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2]).flat();
const paint = new Map<string, THREE.ShaderMaterial>();
const material = (col: string): THREE.ShaderMaterial => {
  let m = paint.get(col);
  if (!m)
    paint.set(
      col,
      (m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uCol: { value: new THREE.Color(col) } },
        vertexShader:
          'varying vec2 vS; void main() { vS = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `varying vec2 vS; uniform vec3 uCol; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
    void main() { float x = vS.x, t = vS.y, k = crisp(1.0 - abs(x)) * crisp(1.0 - t * (1.05 + 0.85 * (0.5 + 0.5 * sin(x * 7.5 + 0.8)))); if (k < 0.01) discard; vec3 c = mix(uCol, vec3(1.0, 0.98, 0.92), 0.30 + 0.45 * crisp(0.17 - abs(x + 0.34))); gl_FragColor = vec4(c, k * mix(0.86, 0.45, t));
      #include <colorspace_fragment>
    }`,
      })),
    );
  return m;
};
export class Smear {
  readonly mesh: THREE.Mesh;
  private past: { p: THREE.Vector3; t: number }[] = [];
  private pos = new Float32Array((N + 1) * 6);
  private t = 0;
  constructor(
    col: string,
    private r: number,
  ) {
    const g = new THREE.BufferGeometry(),
      uv: number[] = [];
    for (let i = 0; i <= N; i++) uv.push(-1, i / N, 1, i / N);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, material(col));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  /** It is here now; `eye` is where it is seen from. */
  update(at: THREE.Vector3, eye: THREE.Vector3, dt: number): void {
    this.t += dt;
    if (dt > 0) this.past.unshift({ p: at.clone(), t: this.t });
    while (this.past.length > 2 && this.t - this.past[this.past.length - 2]!.t > LONG) this.past.pop();
    const l = this.past;
    this.mesh.visible = l.length > 1;
    if (l.length < 2) return;
    let k = 0;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const t = this.t - (i / N) * LONG;
      while (k < l.length - 2 && l[k + 1]!.t > t) k++;
      const a = l[k]!,
        b = l[k + 1]!;
      pts.push(
        new THREE.Vector3().lerpVectors(a.p, b.p, Math.min(1, Math.max(0, (a.t - t) / Math.max(1e-4, a.t - b.t)))),
      );
    }
    const px = (p: THREE.Vector3): [number, number] => {
      const s = 1 / (eye.z - p.z);
      return [(p.x - eye.x) * s, (p.y - eye.y) * s];
    };
    for (let i = 0; i <= N; i++) {
      const p = pts[i]!,
        a = px(pts[Math.max(0, i - 1)]!),
        b = px(pts[Math.min(N, i + 1)]!),
        dx = a[0] - b[0],
        dy = a[1] - b[1],
        d = Math.hypot(dx, dy) || 1,
        w = this.r * (1 - 0.62 * (i / N)),
        nx = (-dy / d) * w,
        ny = (dx / d) * w;
      this.pos.set([p.x + nx, p.y + ny, p.z - 0.06, p.x - nx, p.y - ny, p.z - 0.06], i * 6);
    }
    (this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
