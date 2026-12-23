import * as THREE from 'three';
import { furTexture, noiseTexture } from './textures';

/** What every creature's surface shares: hair, noise, the clock and the
 *  coloured light that rims it from behind. */
export const shared = {
  tFur: { value: null as THREE.Texture | null },
  tNoise: { value: null as THREE.Texture | null },
  uTime: { value: 0 },
  /** How many layers a coat is drawn in just now. */
  uShells: { value: 12 },
  uRimA: { value: new THREE.Color('#7fd8ff') },
  uRimB: { value: new THREE.Color('#ff9ad5') },
};

export function initShared(): void {
  shared.tFur.value = furTexture();
  shared.tNoise.value = noiseTexture();
}

export const MAX_SPLATS = 5;

/** One creature's own numbers, shared by its skin, coat, lids and brows. */
export interface Look {
  uA: { value: THREE.Color };
  uB: { value: THREE.Color };
  uC: { value: THREE.Color };
  uFurLen: { value: number };
  uSway: { value: THREE.Vector3 };
  uFlash: { value: number };
  uFrost: { value: number };
  uHeat: { value: number };
  /** Splats on it: xyz where (in its rest pose), w how large. */
  uSplat: { value: THREE.Vector4[] };
  uSplatCol: { value: THREE.Color[] };
  uPattern: { value: THREE.Vector4 };
}

export function makeLook(a: string, b: string, c: string, fur = 0.1): Look {
  return {
    uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) },
    uFurLen: { value: fur }, uSway: { value: new THREE.Vector3() },
    uFlash: { value: 0 }, uFrost: { value: 0 }, uHeat: { value: 0 },
    uSplat: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uSplatCol: { value: Array.from({ length: MAX_SPLATS }, () => new THREE.Color('#d8261c')) },
    uPattern: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
}

const VERT_HEAD = /* glsl */ `
attribute vec4 _tint;
attribute vec4 _mask;
attribute float _fur;
varying vec4 vTint;
varying vec4 vMask;
varying vec3 vRest;
varying vec2 vHair;
varying float vShell;
varying float vLen;
uniform float uFurLen, uShells;
uniform vec3 uSway;
`;

const FRAG_HEAD = /* glsl */ `
varying vec4 vTint;
varying vec4 vMask;
varying vec3 vRest;
varying vec2 vHair;
varying float vShell;
varying float vLen;
uniform sampler2D tFur;
uniform sampler2D tNoise;
uniform float uTime;
uniform vec3 uA, uB, uC, uRimA, uRimB;
uniform float uFlash, uFrost, uHeat;
uniform vec4 uSplat[${MAX_SPLATS}];
uniform vec3 uSplatCol[${MAX_SPLATS}];
uniform vec4 uPattern;
float gWet;
float gAo;
vec3 creatureColour() {
  vec4 n = texture2D(tNoise, vRest.xy * 0.9 + vRest.z * 0.37);
  float m = clamp(vMask.x + vMask.y + vMask.z, 0.0, 1.0);
  vec3 a = uA, b = uB;
  // A print in the third colour. x: 1 spots, 2 stripes, 3 hearts,
  // 4 a melon's rind, 5 the seams of an umbrella; y: how strong; z: scale;
  // w: on the first (0) or the second colour (1).
  if (uPattern.y > 0.0) {
    vec2 q = vec2(atan(vRest.x, vRest.z) * 0.95, vRest.y) * uPattern.z;
    q.x += floor(q.y) * 0.5;
    vec2 g = fract(q) - 0.5;
    float k;
    if (uPattern.x < 1.5) k = smoothstep(-0.03, 0.03, 0.30 - length(g + (n.xy - 0.5) * 0.35));
    else if (uPattern.x < 2.5) k = smoothstep(0.2, 0.55, sin(vRest.y * 3.6 * uPattern.z + n.x * 5.0 + abs(vRest.x) * 2.5));
    else if (uPattern.x > 4.5) {
      float r = length(vRest.xz), seam = smoothstep(0.022, 0.008, abs(sin(atan(vRest.x, vRest.z) * 4.0)) * r * 0.25);
      k = max(seam * 0.8, smoothstep(0.735, 0.745, r) * 0.9); float deep = 0.72 + 0.28 * smoothstep(0.75, 0.1, r);
      a *= deep; b = mix(b * deep, uC, k);
    }
    else if (uPattern.x > 3.5) {
      float an = atan(vRest.x, vRest.y) * uPattern.z + (texture2D(tNoise, vRest.xz * 1.6).z - 0.5) * 2.4;
      k = smoothstep(-0.1, 0.5, sin(an * 1.0));
    }
    else {
      vec2 h = vec2(abs(g.x) * 3.4, g.y * 3.4 + 0.25);
      float d = h.x + h.y > 1.0 ? length(h - vec2(0.25, 0.75)) - 0.3535 : min(length(h - vec2(0.0, 1.0)), length(h - 0.5 * max(h.x + h.y, 0.0))) * sign(h.x - h.y);
      k = smoothstep(0.05, -0.05, d);
    }
    k *= uPattern.y;
    if (uPattern.w < 0.5) a = mix(a, uC, k); else b = mix(b, uC, k);
  }
  vec3 c = vTint.rgb * vTint.rgb * (1.0 - m) + a * vMask.x + b * vMask.y + uC * vMask.z;
  gWet = 0.0;
  // Food on the coat: juicy blots with a ragged edge that run downwards.
  for (int i = 0; i < ${MAX_SPLATS}; i++) {
    vec4 s = uSplat[i];
    if (s.w <= 0.0) continue;
    vec3 d = vRest - s.xyz;
    float ang = atan(d.y, d.x + d.z);
    float edge = s.w * (0.72 + 0.5 * texture2D(tNoise, vec2(ang * 0.32, s.x + s.y)).z + 0.25 * n.w);
    float run = smoothstep(0.0, 1.0, texture2D(tNoise, vec2((d.x + d.z) * 1.7 + s.y, 0.3)).y);
    d.y = d.y < 0.0 ? d.y / (1.0 + 1.3 * run) : d.y;
    float k = smoothstep(edge, edge * 0.86, length(d)) * smoothstep(0.3, 0.7, m);  // on the coat, never in the mouth
    vec3 juice = uSplatCol[i] * (0.8 + 0.4 * n.z);
    if (juice.g < 0.2) {                                  // tomato, melon, chilli: there are seeds in it
      vec2 q = vRest.xy * 7.5 + vRest.z * 3.0, id = floor(q); vec4 r = texture2D(tNoise, (id + 0.5) * 0.173);
      q = fract(q) - 0.5 + (r.xy - 0.5) * 0.9; float w = r.z * 6.2831853; q = vec2(cos(w) * q.x - sin(w) * q.y, sin(w) * q.x + cos(w) * q.y);
      juice = mix(juice, uSplatCol[i].b > 0.05 ? vec3(0.03, 0.01, 0.02) : vec3(1.0, 0.72, 0.28), smoothstep(0.21, 0.15, length(q * vec2(1.0, 1.75))) * 0.9);
    }
    c = mix(c, juice, k);
    gWet = max(gWet, k);
  }
  return c;
}
`;

const RIM = /* glsl */ `
  {
    vec3 V = normalize(vViewPosition);
    float f = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 3.0);
    float up = smoothstep(-0.5, 0.7, normal.y);
    vec3 rim = mix(uRimB, uRimA, smoothstep(-0.25, 0.25, normal.x)) * f * up * RIM_GAIN;
    outgoingLight += rim * gAo;
    outgoingLight = mix(outgoingLight, vec3(1.0, 0.96, 0.88), uFlash);
  }
`;

/** The coat has no gloss of its own; juice and frost on it do. */
const WET = /* glsl */ `
  if (gWet > 0.01 || uFrost > 0.01) {
    vec3 h = normalize(normalize(vViewPosition) + vec3(-0.35, 0.75, 0.55));
    outgoingLight += vec3(1.0, 0.95, 0.88) * pow(max(dot(normal, h), 0.0), 42.0) * max(gWet, uFrost * 0.8) * 1.1;
  }
`;

/** Thin at the rim, deep in the middle; brighter below, where the light that
 *  came in from above gathers. The mouth stays solid. */
const JELLY = /* glsl */ `
  {
    vec3 V = normalize(vViewPosition);
    float edge = pow(1.0 - abs(dot(normal, V)), 1.6), solid = 1.0 - clamp(vMask.x + vMask.y, 0.0, 1.0);
    float swirl = texture2D(tNoise, vRest.xy * 0.8 + vec2(0.0, uTime * 0.02)).y;
    outgoingLight += uA * (0.22 + 0.55 * smoothstep(0.3, -0.7, vRest.y)) * (0.6 + 0.6 * swirl) * (1.0 - solid);
    outgoingLight += uB * edge * 0.55 * (1.0 - solid);
    diffuseColor.a = mix(mix(0.62, 0.95, edge), 1.0, max(solid, max(gWet, uFrost)));
    if (!gl_FrontFacing) { diffuseColor.a *= 0.55; outgoingLight *= 0.55; }
  }
`;

function wire(mat: THREE.Material, look: Look, fur: boolean, jelly = false): void {
  mat.customProgramCacheKey = () => (jelly ? 'jelly' : fur ? 'coat' : 'skin');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, look, shared);
    sh.vertexShader = VERT_HEAD + sh.vertexShader
      .replace('#include <begin_vertex>', /* glsl */ `
        vec3 transformed = position;
        vTint = _tint; vMask = _mask; vRest = position; vHair = uv; vLen = _fur;
        vShell = 0.0;
        ${fur ? `
        vShell = (float(gl_InstanceID) + 1.0) / uShells;
        float hairLen = _fur * uFurLen;
        // Combed down and back, and lagging behind when it moves.
        vec3 comb = vec3(normal.x * 0.15, -0.75, -0.12);
        vec3 lie = normalize(normal * 1.15 + (comb + uSway) * vShell);
        transformed += lie * hairLen * vShell;` : ''}
      `);
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `
        diffuseColor.rgb = creatureColour();
        gAo = vTint.a;
        ${fur ? `
        vec4 hair = texture2D(tFur, vHair * 2.3);
        float want = vShell * vShell * 0.86 + 0.06;
        // Splatted hair lies flat and sticks together.
        float tall = hair.r * mix(1.0, 0.45, gWet) - want;
        float aa = max(fwidth(hair.r) * 0.8, 0.03);
        float cover = smoothstep(-aa, aa, tall);
        if (vLen < 0.03 || cover < 0.35) discard;
        diffuseColor.a = 1.0;
        float shade = mix(0.42, 1.12, vShell) * (0.80 + 0.36 * hair.g) * (0.90 + 0.2 * hair.b);
        // Deep in the coat the colour gets richer, not greyer.
        vec3 deep = diffuseColor.rgb * diffuseColor.rgb * (0.35 + 0.35 * diffuseColor.rgb);
        diffuseColor.rgb = mix(mix(deep, diffuseColor.rgb, clamp(shade, 0.0, 1.0)) * max(shade, 1.0), diffuseColor.rgb, gWet * 0.6);
        gAo *= mix(0.62, 1.0, vShell);` : `
        diffuseColor.rgb *= mix(1.0, 0.55, step(0.05, vLen));`}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.66, 0.94) * (0.60 + 0.75 * texture2D(tNoise, vRest.xy * 1.7).w), uFrost * 0.68);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.16, 0.04), uHeat * 0.75);
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        float roughnessFactor = mix(0.95, 0.10, vMask.a);
        ${fur ? 'roughnessFactor = 0.95;' : ''}
        roughnessFactor = mix(roughnessFactor, 0.16, max(gWet * 0.9, uFrost * 0.7));
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = step(vLen, -0.5);')
      .replace('#include <aomap_fragment>', /* glsl */ `
        reflectedLight.indirectDiffuse *= gAo;
        ${fur ? '' : 'reflectedLight.indirectSpecular *= gAo * gAo;'}
        reflectedLight.directDiffuse *= mix(0.55, 1.0, gAo);
      `)
      .replace('#include <opaque_fragment>', (fur ? WET : '') + RIM.replace('RIM_GAIN', fur ? '(0.35 + 0.9 * vShell)' : jelly ? '1.1' : '0.55') + (jelly ? JELLY : '') + '\n#include <opaque_fragment>');
  };
}

export function skinMaterial(look: Look): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  wire(m, look, false);
  return m;
}

/** Lit simply (no gloss, no mirror of the room): it is drawn many times over. */
export function coatMaterial(look: Look): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  wire(m, look, true);
  return m;
}

/** Jelly: light goes in, wobbles about and comes out greener at the edges. */
export function jellyMaterial(look: Look): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  wire(m, look, false, true);
  return m;
}

/** The coat: the furry triangles of the body drawn once per layer. */
export function coatGeometry(src: THREE.BufferGeometry, furIndex: number, shells: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
  const idx = src.index!;
  g.setIndex(new THREE.BufferAttribute((idx.array as Uint16Array).subarray(0, furIndex), 1));
  g.instanceCount = shells;
  g.boundingSphere = src.boundingSphere;
  return g;
}

/** An eye: white, a deep iris, a big pupil and a light that never goes out. */
export function eyeMaterial(u: { uGaze: { value: THREE.Vector3 }; uPupil: { value: number }; uIris: { value: THREE.Color }; uDizzy: { value: number } }): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 });
  m.customProgramCacheKey = () => 'eye';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uTime: shared.uTime });
    sh.vertexShader = 'varying vec3 vEye;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vEye = normalize(position);');
    sh.fragmentShader = `varying vec3 vEye; uniform vec3 uGaze; uniform float uPupil, uDizzy, uTime; uniform vec3 uIris;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 q = normalize(vEye), g = normalize(uGaze);
        float a = acos(clamp(dot(q, g), -1.0, 1.0));
        vec3 white = mix(vec3(0.98, 0.95, 0.90), vec3(0.80, 0.62, 0.60), smoothstep(0.9, 1.6, a));
        float ir = 0.64, pu = 0.24 + 0.30 * uPupil;
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), g)), top = cross(g, side);
        float th = atan(dot(q, top), dot(q, side));
        float rays = 0.75 + 0.25 * sin(th * 23.0 + sin(th * 7.0) * 2.0);
        vec3 iris = uIris * mix(0.35, 1.45, smoothstep(pu, ir, a)) * rays * (0.75 + 0.5 * smoothstep(0.4, -0.6, dot(q, top) * 2.0));
        iris *= 1.0 - 0.75 * smoothstep(ir - 0.10, ir, a);
        vec3 c = mix(iris, white, smoothstep(ir - 0.02, ir + 0.02, a));
        c = mix(vec3(0.012, 0.008, 0.02), c, smoothstep(pu - 0.02, pu + 0.02, a));
        // Seeing stars: the eyes go round and round.
        if (uDizzy > 0.0) {
          float sw = sin(a * 15.0 - th * 1.0 - uTime * 11.0);
          c = mix(c, mix(vec3(0.98, 0.95, 0.90), vec3(0.05, 0.03, 0.09), smoothstep(-0.15, 0.15, sw)) , uDizzy * step(a, 1.35));
        }
        // The catch-light, high on the left, and a small one opposite.
        vec3 h1 = normalize(g + side * -0.34 + top * 0.36), h2 = normalize(g + side * 0.30 + top * -0.30);
        c += vec3(1.6) * smoothstep(0.985, 0.992, dot(q, h1)) * (1.0 - uDizzy);
        c += vec3(0.5) * smoothstep(0.993, 0.997, dot(q, h2)) * (1.0 - uDizzy);
        diffuseColor.rgb = c;
      `);
  };
  return m;
}

/** Eyelids: a shell round the eye that is only there above the upper edge
 *  and below the lower one. uLid: x upper, y lower (radians), z tilt. */
export function lidMaterial(look: Look, u: { uLid: { value: THREE.Vector3 } }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'lid';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uA: look.uA, uFlash: look.uFlash, uRimA: shared.uRimA, uRimB: shared.uRimB, uFrost: look.uFrost, uHeat: look.uHeat });
    sh.vertexShader = 'varying vec3 vEye;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vEye = normalize(position);');
    sh.fragmentShader = `varying vec3 vEye; uniform vec3 uLid, uA, uRimA, uRimB; uniform float uFlash, uFrost, uHeat; float gAo = 1.0;\n` + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 q = normalize(vEye);
        q.y += q.x * uLid.z;
        float th = atan(q.y, q.z);
        float up = th - uLid.x, lo = uLid.y - th;
        float k = max(up, lo);
        if (k < 0.0) discard;
        diffuseColor.rgb = uA * mix(0.38, 0.92, smoothstep(0.0, 0.12, k));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.72, 0.95), uFrost * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.16, 0.04), uHeat * 0.75);
      `)
      .replace('#include <opaque_fragment>', RIM.replace('RIM_GAIN', '0.4') + '\n#include <opaque_fragment>');
  };
  return m;
}
