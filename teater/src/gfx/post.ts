import * as THREE from 'three';
import { Lens } from './lens';
import type { Quality } from './quality';

/** The picture's last leg: a high-range image of the stage, a glow round
 *  what shines, food on the lens, and one grade over everything. */

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DOWN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst;
vec3 tap(vec2 o) { return texture2D(tSrc, vUv + o * uPx).rgb; }
void main() {
  // Four bilinear taps and the middle: wide enough not to flicker.
  vec3 c = tap(vec2(0.0)) * 0.25;
  c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125;
  c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, 2.0)) + tap(vec2(0.0, -2.0))) * 0.0625;
  if (uFirst > 0.5) {
    float l = max(c.r, max(c.g, c.b));
    c = min(c, vec3(12.0)) * smoothstep(1.15, 2.6, l);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const UP = /* glsl */ `
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uGain;
vec3 tap(float x, float y) { return texture2D(tSrc, vUv + vec2(x, y) * uPx).rgb; }
void main() {
  vec3 c = tap(0.0, 0.0) * 4.0 + (tap(-1.0, 0.0) + tap(1.0, 0.0) + tap(0.0, -1.0) + tap(0.0, 1.0)) * 2.0
    + tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0);
  gl_FragColor = vec4(c / 16.0 * uGain, 1.0);
}`;

const LAST = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tScene, tBloom, tLens;
uniform vec2 uLensPx;
uniform vec3 uTint, uShade;
uniform float uBloom, uKick, uFlash, uFade, uTime, uLens, uVig, uSat;
// Khronos' neutral curve: keeps sweets the colour of sweets.
vec3 neutral(vec3 c) {
  float s = 0.8 - 0.04, d = 0.15;
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float p = max(c.r, max(c.g, c.b));
  if (p < s) return c;
  float k = 1.0 - s, n = 1.0 - k * k / (p + k - s);
  c *= n / p;
  return mix(c, vec3(n), 1.0 - 1.0 / (d * (p - n) + 1.0));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 uv = vUv, m = uv - 0.5;
  vec4 lens = vec4(0.0); vec2 slope = vec2(0.0);
  if (uLens > 0.0) {
    lens = texture2D(tLens, uv);
    slope = vec2(texture2D(tLens, uv + vec2(uLensPx.x, 0.0)).a - texture2D(tLens, uv - vec2(uLensPx.x, 0.0)).a,
                 texture2D(tLens, uv + vec2(0.0, uLensPx.y)).a - texture2D(tLens, uv - vec2(0.0, uLensPx.y)).a);
    uv -= slope * 0.05;
  }
  vec3 c;
  if (uKick > 0.001) {
    vec2 o = m * uKick * 0.020;
    c = vec3(texture2D(tScene, uv + o).r, texture2D(tScene, uv).g, texture2D(tScene, uv - o).b);
  } else c = texture2D(tScene, uv).rgb;
  c += texture2D(tBloom, uv).rgb * uBloom;
  if (uLens > 0.0) {
    float a = smoothstep(0.10, 0.42, lens.a);
    vec3 paint = lens.rgb / max(lens.a, 0.02);
    paint *= paint;
    float tip = slope.y * 0.9 - slope.x * 0.6;
    vec3 wet = paint * max(0.78 + 1.2 * tip, 0.3) + vec3(1.0, 0.97, 0.92) * smoothstep(0.14, 0.44, tip) * smoothstep(0.9, 0.35, lens.a) * 0.55;
    c = mix(c, wet, a * 0.97);
  }
  float r2 = dot(m, m);
  c *= mix(1.0, smoothstep(0.62, 0.10, r2), uVig);
  c = neutral(c * uTint);
  c = max(c, 0.0);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  c = mix(uShade * (1.0 - l), vec3(0.0), smoothstep(0.0, 0.22, l)) * 0.10 + c;
  c = mix(c, vec3(1.0, 0.97, 0.90), uFlash);
  c *= uFade;
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.016;
  gl_FragColor = vec4(c, 1.0);
}`;

const LEVELS = 5;

export class Post {
  readonly u = {
    tScene: { value: null as THREE.Texture | null }, tBloom: { value: null as THREE.Texture | null }, tLens: { value: null as THREE.Texture | null },
    uLensPx: { value: Lens.px }, uTint: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.2, 0.1, 0.5) },
    uBloom: { value: 0.42 }, uKick: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 1 }, uTime: { value: 0 }, uLens: { value: 0 }, uVig: { value: 0.55 }, uSat: { value: 1.06 },
  };
  private main: THREE.WebGLRenderTarget | null = null;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad: THREE.Mesh;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private scene = new THREE.Scene();
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private last: THREE.ShaderMaterial;
  private bloom = true;
  private black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);

  constructor(private r: THREE.WebGLRenderer) {
    const mk = (f: string, u: Record<string, THREE.IUniform>, add = false) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...(add ? { blending: THREE.AdditiveBlending, transparent: true } : {}) });
    this.down = mk(DOWN, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.up = mk(UP, { tSrc: { value: null }, uPx: { value: new THREE.Vector2() }, uGain: { value: 1 } }, true);
    this.last = mk(LAST, this.u);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, this.last); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.black.needsUpdate = true;
  }

  resize(w: number, h: number, q: Quality): void {
    this.main?.dispose(); this.mips.forEach((m) => m.dispose()); this.mips = [];
    this.bloom = q.bloom;
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa, depthBuffer: true, stencilBuffer: false });
    if (!q.bloom) return;
    let a = w >> 1, b = h >> 1;
    for (let i = 0; i < LEVELS && a > 8 && b > 8; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false })); a >>= 1; b >>= 1; }
  }

  /** Has every shader made ready for drawing into the first image (another
   *  colour space than the screen's, and so other shaders). */
  ready(scene: THREE.Scene, cam: THREE.Camera): Promise<unknown> { this.r.setRenderTarget(this.main); const p = this.r.compileAsync(scene, cam); this.r.setRenderTarget(null); return p; }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }

  render(scene: THREE.Scene, cam: THREE.Camera): void {
    const r = this.r, main = this.main!;
    r.setRenderTarget(main); r.clear(); r.render(scene, cam);
    const keep = r.autoClear; r.autoClear = false;
    if (this.bloom && this.mips.length) {
      let src: THREE.Texture = main.texture, sw = main.width, sh = main.height;
      this.mips.forEach((m, i) => { const u = this.down.uniforms; u.tSrc!.value = src; u.uPx!.value.set(1 / sw, 1 / sh); u.uFirst!.value = i === 0 ? 1 : 0; this.pass(this.down, m); src = m.texture; sw = m.width; sh = m.height; });
      for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]!, u = this.up.uniforms; u.tSrc!.value = s.texture; u.uPx!.value.set(1 / s.width, 1 / s.height); u.uGain!.value = 0.9; this.pass(this.up, this.mips[i - 1]!); }
    }
    this.u.tScene.value = main.texture; this.u.tBloom.value = this.bloom && this.mips[0] ? this.mips[0].texture : this.black;
    this.pass(this.last, null);
    r.autoClear = keep;
  }
}
