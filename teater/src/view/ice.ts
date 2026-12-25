import * as THREE from 'three';
import { LAMP, lamps } from '../gfx/light';

/** A block of ice round somebody, drawn: a pale front, lighter and darker
 *  sides, two streaks of light and a blue line round it. */
const quad = new THREE.PlaneGeometry(2, 2);
export function iceBlock(hw: number, hh: number): THREE.Mesh {
  const m = new THREE.Mesh(
    quad,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uHalf: { value: new THREE.Vector2(hw, hh) }, uSeed: { value: Math.random() * 9 }, ...lamps },
      vertexShader:
        'uniform vec2 uHalf; varying vec2 vQ; void main() { vQ = position.xy * (uHalf + 0.12); gl_Position = projectionMatrix * modelViewMatrix * vec4(vQ, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `${LAMP}
      varying vec2 vQ; uniform vec2 uHalf; uniform float uSeed; float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
      float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main() {
        vec2 p = vQ; p.x += 0.045 * sin(p.y * 2.6 + uSeed); p.y += 0.035 * sin(p.x * 3.4 + uSeed * 2.0); float d = box(p, uHalf, 0.20) + 0.012 * sin(p.y * 13.0 + uSeed) * sin(p.x * 11.0); if (d > 0.05) discard;
        float f = box(p - vec2(-0.05, -0.06), uHalf - vec2(0.13, 0.15), 0.14), s = p.x * 0.80 + p.y * 0.60; vec3 c = vec3(0.45, 0.83, 1.0); float a = 0.30;
        float light = crisp(p.y * uHalf.x - p.x * uHalf.y * 0.9 + 0.12); if (f > 0.0) { c = mix(vec3(0.16, 0.50, 0.86), vec3(0.86, 0.98, 1.0), light); a = 0.74; }
        float k = crisp(0.055 - abs(s - 0.10 - uHalf.x * 0.35)) + crisp(0.022 - abs(s - 0.26 - uHalf.x * 0.35)); if (f < 0.0) { c = mix(c, vec3(1.0), k); a = mix(a, 0.80, k); }
        float line = max(crisp(d - 0.0), crisp(0.013 - abs(f)) * 0.55); c = mix(c, vec3(0.012, 0.075, 0.22), line); gl_FragColor = vec4(lampOn(c, 0.0, 0.0), max(a, line));
        #include <colorspace_fragment>
      }`,
    }),
  );
  m.renderOrder = 4;
  return m;
}
