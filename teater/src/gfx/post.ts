import * as THREE from 'three';
import { Lens } from './lens';

/** What lies between the drawing and the eye: ink and food on the glass,
 *  lines that shoot in from the edge when something big happens, a flash,
 *  darker corners. One thin sheet on top of the finished picture. */
const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */ `
varying vec2 vUv; uniform sampler2D tLens; uniform vec2 uLensPx, uAt; uniform vec3 uShade; uniform float uKick, uFlash, uFade, uTime, uLens, uVig, uWide;
vec4 o = vec4(0.0);
void over(vec3 c, float a) { o = vec4(c * a + o.rgb * (1.0 - a), a + o.a * (1.0 - a)); }
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
float hash(float p) { return fract(sin(p * 91.7) * 43758.5); }
void main() {
  vec2 m = vUv - 0.5; float r2 = dot(m, m);
  over(uShade, uVig * smoothstep(0.16, 0.52, r2));
  if (uKick > 0.30) {
    // Wedges that shoot in from the edge of the picture, all the way round, towards what happened. New ones every other picture,
    // and gone while they are still long: short ones along the edge look like torn paper.
    vec2 q = (vUv - uAt) * vec2(uWide, 1.0); float d = length(q); vec2 u = q / max(d, 1e-3); u += (1.0 - step(1e-4, abs(u))) * 1e-4;
    float n = 60.0, a = (atan(q.y, q.x) / 6.2831853 + 0.5) * n, i = floor(a), k = floor(uTime * 24.0), h = hash(i + k * 3.7), g = hash(i * 1.9 + k);
    vec2 e = (step(vec2(0.0), u) - uAt) * vec2(uWide, 1.0) / u; float edge = min(e.x, e.y), in_ = edge * clamp((uKick - 0.12) / 0.55, 0.0, 1.0) * (0.16 + 0.32 * h);
    // (How soft its edge is goes by the size of a dot. Asked how much this changes from one dot to the next, the card would answer for two
    // wedges at once where they meet, and draw a hair between them.)
    float s = (0.16 + 0.28 * g) / max(in_, 1e-3), w = min(0.8 * fwidth(d) * (s + n / 6.2831853 / max(d, 1e-3)), 0.3);
    over(vec3(1.0, 0.98, 0.92), smoothstep(-w, w, (d - edge + in_) * s - abs(a - i - 0.5)) * step(0.22, g) * 0.92);
  }
  if (uLens > 0.0) {
    vec4 l = texture2D(tLens, vUv); vec3 paint = l.rgb / max(l.a, 0.02); float k = l.a - 0.26;
    vec2 g = vec2(texture2D(tLens, vUv + vec2(uLensPx.x, 0.0)).a - texture2D(tLens, vUv - vec2(uLensPx.x, 0.0)).a, texture2D(tLens, vUv + vec2(0.0, uLensPx.y)).a - texture2D(tLens, vUv - vec2(0.0, uLensPx.y)).a);
    over(paint * 0.42, crisp(k)); over(paint, crisp(k - 0.13)); over(paint * 0.74, crisp(k - 0.13) * crisp(g.y * 0.9 - g.x * 0.5 - 0.045)); over(vec3(1.0), crisp(g.x * 0.6 - g.y - 0.10) * crisp(k - 0.17) * crisp(0.60 - l.a) * 0.85);
  }
  over(vec3(1.0, 0.98, 0.92), uFlash); over(vec3(0.0), 1.0 - uFade); if (o.a < 0.002) discard; gl_FragColor = o;
}`;

export class Post {
  readonly u = {
    tLens: { value: null as THREE.Texture | null },
    uLensPx: { value: Lens.px },
    uAt: { value: new THREE.Vector2(0.5, 0.5) },
    uShade: { value: new THREE.Color(0.1, 0.05, 0.2) },
    uKick: { value: 0 },
    uFlash: { value: 0 },
    uFade: { value: 1 },
    uTime: { value: 0 },
    uLens: { value: 0 },
    uVig: { value: 0.42 },
    uWide: { value: 0.5 },
  };
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private scene = new THREE.Scene();
  constructor(private r: THREE.WebGLRenderer) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }
  resize(w: number, h: number): void {
    this.u.uWide.value = w / h;
  }
  /** The colour of the corners. */
  shade(c: string): void {
    this.u.uShade.value.set(c).convertLinearToSRGB();
  }
  /** Has every shader made ready before the doors open. */
  ready(scene: THREE.Scene, cam: THREE.Camera): Promise<unknown> {
    return Promise.all([this.r.compileAsync(scene, cam), this.r.compileAsync(this.scene, this.cam)]);
  }
  render(scene: THREE.Scene, cam: THREE.Camera): void {
    const r = this.r,
      keep = r.autoClear,
      auto = r.shadowMap.autoUpdate;
    r.render(scene, cam);
    r.autoClear = false;
    r.shadowMap.autoUpdate = false;
    r.render(this.scene, this.cam);
    r.autoClear = keep;
    r.shadowMap.autoUpdate = auto;
  }
}
