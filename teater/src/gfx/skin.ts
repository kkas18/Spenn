import * as THREE from 'three';
import { LAMP, lamps } from './light';
import { noiseTexture } from './textures';

/** Ink and paint. Everything on the stage is coloured as on a drawing: a flat
 *  tone, a shadow with a clean edge, a light patch, and a dark line round it
 *  (the line's shape is made in ink.ts). Colours are what they are on the
 *  palette; how much of them one sees is up to the lamps (light.ts). */
export const shared = {
  tNoise: { value: null as THREE.Texture | null },
  uTime: { value: 0 },
  /** The light from the wings, left and right, and what a shadow does to a colour. */
  uRimA: { value: new THREE.Color('#7fd8ff') },
  uRimB: { value: new THREE.Color('#ff9ad5') },
  uShadow: { value: new THREE.Color(0.66, 0.46, 0.7) },
  /** The air of the set: far things take a little of its colour. And how
   *  dark the house is made round the show (1 not at all). */
  uHaze: { value: new THREE.Color('#6f8cff') },
  uDim: { value: 1 },
};
/** The air on the stage: what it does is in boards.ts (AIR). */
export const airs = {
  uHaze: shared.uHaze,
  /** The colour of it round the moon or the sun; where that is (x, y), how far it reaches (squared), and how much. */
  uGlow: { value: new THREE.Color('#ffffff') },
  uSunAt: { value: new THREE.Vector4(0, 7, 9, 1) },
  /** How thick it is in this set (1: as usual). */ uAir: { value: 1 },
};
export function initShared(): void {
  shared.tNoise.value = noiseTexture();
}

export const MAX_SPLATS = 5;
/** How thick the line is on whoever plays a part (metres on the stage). */
export const LINE = 0.04;
/** No figure of its own: the shape stands by itself. */
export const LOOSE = -999;

/** One creature's own numbers, shared by everything on it. */
export interface Look {
  uA: { value: THREE.Color };
  uB: { value: THREE.Color };
  uC: { value: THREE.Color };
  uSway: { value: THREE.Vector3 };
  uFlash: { value: number };
  uFrost: { value: number };
  uHeat: { value: number };
  /** Black all over: struck by lightning. */ uSoot: { value: number };
  /** Splats on it: xyz where (in its rest pose), w how large. */
  uSplat: { value: Float32Array };
  uSplatCol: { value: Float32Array };
  uPattern: { value: THREE.Vector4 };
  /** How far in the card it is drawn on stands, how thick its line is, and in what ink. */
  uCard: { value: number };
  uLine: { value: number };
  uInk: { value: THREE.Color };
  /** How much of the air lies between it and us. */ uFar: { value: number };
  /** How much it shines by itself: 1 for what gives light, or must be seen whatever the lamps do. */ uOwn: {
    value: number;
  };
}
const PLUM = new THREE.Color('#2b0f2c');
export function makeLook(a: string, b: string, c: string, line = LINE): Look {
  return {
    uA: { value: new THREE.Color(a) },
    uB: { value: new THREE.Color(b) },
    uC: { value: new THREE.Color(c) },
    uSway: { value: new THREE.Vector3() },
    uFlash: { value: 0 },
    uFrost: { value: 0 },
    uHeat: { value: 0 },
    uSoot: { value: 0 },
    uSplat: { value: new Float32Array(MAX_SPLATS * 4) },
    uSplatCol: { value: new Float32Array(MAX_SPLATS * 3) },
    uPattern: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCard: { value: LOOSE },
    uLine: { value: line },
    uInk: { value: new THREE.Color(a).multiplyScalar(0.1).lerp(PLUM, 0.62) },
    uFar: { value: 0 },
    uOwn: { value: 0 },
  };
}

/** Every figure is drawn as if on a card standing on the stage: no part of it
 *  comes nearer than another, and who stands in front is wholly in front. */
export const CARD = /* glsl */ `
uniform float uCard;
#ifdef SHADE
uniform float uFray, uFlat;
#endif
vec4 card(vec4 mv, vec3 at, float back) {
  if (uCard > -900.0) at.z = uCard;
  float za = (viewMatrix * vec4(at, 1.0)).z, zd = za + (mv.z - back - za) * 0.16; vec4 p = projectionMatrix * vec4(mv.xy, za, 1.0);
#ifdef SHADE
  if (uFlat > 0.5) return p;                                                // all of it at one depth: every pixel is darkened once
#endif
  p.z = (projectionMatrix[2][2] * zd + projectionMatrix[3][2]) / -zd * p.w; return p;
}
`;

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 _tint, _mask, _ink, _lock;
#ifdef VERTEX_PAINT
attribute vec3 color; varying vec3 vPaint;
#endif
uniform float uLine, uTime, uPop; uniform vec3 uSway;
#ifdef PARTS
attribute float part; uniform mat4 uPart[4]; uniform vec2 uPen[4]; uniform vec3 uGaze[2], uLid[2]; varying vec3 vEye, vGaze, vLid; varying float vBrow;
#endif
varying vec4 vTint, vMask, vLock; varying vec3 vRest, vN; varying vec2 vIn; varying float vInk;   // vIn: how far in it stands, and how much of the footlights reaches it
${CARD}
void main() {
  vTint = _tint; vMask = _mask; vLock = _lock; vRest = position; vInk = _ink.w;
  #ifdef VERTEX_PAINT
  vPaint = color;
  #endif
  #include <beginnormal_vertex>
  float line = uLine, pop = uPop;
  #ifdef PARTS
  // Several things in one drawing: each has its place, its line and how far it is lifted from what it sits on.
  int nr = int(part + 0.5); mat4 own = uPart[nr]; mat3 turn = mat3(own); line = uPen[nr].x; pop = uPen[nr].y;
  objectNormal = turn * (objectNormal / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2])));
  vBrow = step(1.5, part); int eye = nr == 1 ? 1 : 0; vEye = normalize(position); vGaze = uGaze[eye]; vLid = uLid[eye];
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vec3 transformed = position + uSway * _lock.x * _lock.x * 0.10;     // the tips lag behind
  #ifdef SHADE
  // From the hips down there is only a wisp of it.
  float low = smoothstep(-0.20, -0.62, position.y) * (1.0 - uFlat); transformed.x = mix(transformed.x, transformed.x * (0.30 - 0.28 * low) + 0.17 * low * sin(uTime * 4.1 + position.y * 6.0), low); transformed.y -= low * low * 0.50; transformed.z *= 1.0 - low * 0.7;
  #endif
  #ifdef PARTS
  transformed = (own * vec4(transformed, 1.0)).xyz;
  #endif
  #include <skinning_vertex>
  #include <project_vertex>
  #ifdef SHADE
  mvPosition.xy += uFray * vec2(sin(mvPosition.y * 5.3 + uTime * 8.0) + 0.5 * sin(mvPosition.y * 11.0 - uTime * 13.0), 0.7 * cos(mvPosition.x * 4.7 + uTime * 7.0));
  #endif
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vN = normalize(transformedNormal);
  vec3 at = modelMatrix[3].xyz, sw = _ink.xyz;
  #ifdef USE_SKINNING
  sw = (skinMatrix * vec4(sw, 0.0)).xyz;
  #endif
  #ifdef USE_INSTANCING
  at = (modelMatrix * instanceMatrix[3]).xyz; sw = mat3(instanceMatrix) * sw;
  #endif
  #ifdef PARTS
  at = (modelMatrix * own[3]).xyz; sw = turn * sw;
  #endif
  float far = uCard > -900.0 ? uCard : at.z;                                 // what belongs to somebody is seen in the light he stands in
  vIn.x = (at.y < 1.8 || uCard > -900.0) && far < 2.2 ? min(far, 1.0) : far;  // what stands on the front edge of the stage still belongs to it
  vIn.y = smoothstep(-1.3, 1.0, vIn.x) * step(vIn.x, 1.24) * smoothstep(3.5, 0.3, mvPosition.y + cameraPosition.y);
  float back = -pop;
  if (_ink.w < 0.5) {
    // Thicker underneath and to the right, as a pen would have it, and never quite still.
    sw = (modelViewMatrix * vec4(sw, 0.0)).xyz; sw /= max(length(sw), 1e-4);
    float w = line * (1.0 - 2.0 * _ink.w) * (1.0 + 0.42 * dot(sw.xy, vec2(0.45, -0.89))) * (1.0 + 0.13 * sin(position.x * 9.0 + position.y * 7.0 + floor(uTime * 7.0) * 2.4));
    mvPosition.xy += sw.xy / max(length(sw.xy), 0.3) * w; back = _ink.w > 0.4 ? -pop - 0.05 : back + (pop > 0.0 ? 0.03 : 0.13);   // (the first: a line that lies on it)
  }
  gl_Position = card(mvPosition, at, back);
}`;

const COLOUR = /* glsl */ `
${LAMP}
uniform sampler2D tNoise; uniform float uTime, uFlash, uFrost, uHeat, uSoot, uFar, uOwn; uniform vec3 uA, uB, uC, uInk, uRimA, uRimB, uShadow, uHaze;
uniform vec4 uSplat[${MAX_SPLATS}]; uniform vec3 uSplatCol[${MAX_SPLATS}]; uniform vec4 uPattern;
varying vec4 vTint, vMask, vLock; varying vec3 vRest, vN; varying vec2 vIn; varying float vInk;
float gWet = 0.0, gThroat = 0.0;
float crisp(float x) { float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(-w, w, x); }
/** Lines along a forked branch, thick and thin and broken off, that part round a knot. */
float grain() {
  vec2 p = vec2(abs(vRest.x), vRest.y), a = vec2(0.0, -1.3), b = vec2(0.0), at = a; float along = 0.0, off = 0.0, best = 9.0, run = 0.0;
  for (int i = 0; i < 4; i++) {
    a = i == 0 ? vec2(0.0, -1.3) : i == 1 ? vec2(0.0, -0.02) : i == 2 ? vec2(0.27, 0.18) : vec2(0.48, 0.50); b = i == 0 ? vec2(0.0, -0.02) : i == 1 ? vec2(0.27, 0.18) : i == 2 ? vec2(0.48, 0.50) : vec2(0.555, 1.2);
    vec2 d = b - a, q = p - a; float l = length(d), t = dot(q, d) / (l * l), far = length(q - d * clamp(t, 0.0, 1.0));
    if (far < best) { best = far; along = run + clamp(t, 0.0, 1.0) * l; off = (q.x * d.y - q.y * d.x) / l; } run += l;
  }
  if (vRest.y < -0.02) off = vRest.x;
  if (uPattern.x > 8.5) return crisp(sin(along * uPattern.z + off * 9.0) - 0.1);    // … or a stick of rock
  vec2 k = (vRest.xy - vec2(-0.045, -0.24)) * vec2(1.0, 0.62); float r = length(k), eye = crisp(0.016 - abs(r - 0.034)) + crisp(0.012 - r);
  off += sign(k.x) * 0.045 * exp(-r * r * 180.0) + 0.012 * sin(along * 7.0 + 1.7 * sign(vRest.x));
  float u = off * 21.0 + 0.5, id = floor(u); vec4 n = texture2D(tNoise, vec2(along * 0.42 + id * 0.37 + sign(vRest.x) * 0.11, id * 0.173));
  return max(crisp((n.x - 0.44) * 0.62 - abs(u - id - 0.5)) * step(0.052, r), min(eye, 1.0));
}
vec3 creatureColour() {
  vec4 n = texture2D(tNoise, vRest.xy * 0.9 + vRest.z * 0.37);
  float m = clamp(vMask.x + vMask.y + vMask.z, 0.0, 1.0);
  vec3 a = uA, b = uB;
  // A print in the third colour. x: 1 spots, 2 stripes, 3 hearts, 4 a melon's
  // rind, 5 the seams of an umbrella, 6 a sailor's shirt and the trousers under it, 7 the panels of a ball, 8 the grain in
  // the slingshot's wood, 9 the same branch in sugar; y: how strong; z: scale; w: on the first (0) or the second colour (1).
  if (uPattern.y > 0.0) {
    vec2 q = vec2(atan(vRest.x, vRest.z) * 0.95, vRest.y) * uPattern.z; q.x += floor(q.y) * 0.5; vec2 g = fract(q) - 0.5; float k;
    if (uPattern.x < 1.5) k = crisp(0.30 - length(g + (n.xy - 0.5) * 0.35));
    else if (uPattern.x < 2.5) k = crisp(sin(vRest.y * 3.6 * uPattern.z + n.x * 5.0 + abs(vRest.x) * 2.5) - 0.35);
    else if (uPattern.x > 7.5) k = grain();
    else if (uPattern.x > 6.5) { float an = atan(vRest.x, vRest.z), p = cos(3.0 * an - 0.534 * sin(an)); a = mix(a, uB, crisp(p)); a *= mix(0.30, 1.0, crisp(abs(p) * length(vRest.xz) - 0.030)); k = 0.0; }
    else if (uPattern.x > 5.5) { float body = crisp(sin(vRest.y * uPattern.z) - 0.25), arm = crisp(sin(vRest.x * uPattern.z) * sign(vRest.x) - 0.25); b = mix(b, vec3(0.019, 0.030, 0.114), max(mix(body, arm, step(0.36, abs(vRest.x))), crisp(-0.605 - vRest.y))); k = 0.0; }
    else if (uPattern.x > 4.5) { float r = length(vRest.xz), seam = crisp(0.016 - abs(sin(atan(vRest.x, vRest.z) * 4.0)) * r * 0.25); k = max(seam * 0.8, crisp(r - 0.74) * 0.9); b = mix(b, uC, k); }
    else if (uPattern.x > 3.5) { float an = atan(vRest.x, vRest.y) * uPattern.z + (texture2D(tNoise, vRest.xz * 1.6).z - 0.5) * 2.4; k = crisp(sin(an) - 0.15); }
    else { vec2 h = vec2(abs(g.x) * 3.4, g.y * 3.4 + 0.25); float d = h.x + h.y > 1.0 ? length(h - vec2(0.25, 0.75)) - 0.3535 : min(length(h - vec2(0.0, 1.0)), length(h - 0.5 * max(h.x + h.y, 0.0))) * sign(h.x - h.y); k = crisp(-d); }
    k *= uPattern.y; if (uPattern.w < 0.5) a = mix(a, uC, k); else b = mix(b, uC, k);
  }
  // Where one colour ends the next begins: the soft edges of the model are drawn sharp.
  vec4 s = vec4(vMask.xyz, 1.0 - m); float hi = max(max(s.x, s.y), max(s.z, s.w)); s = smoothstep(vec4(hi) - 0.03 - fwidth(hi) * 1.5, vec4(hi), s); s /= dot(s, vec4(1.0));
  vec3 c = vTint.rgb * vTint.rgb * s.w + a * s.x + b * s.y + uC * s.z; gThroat = s.w * step(c.g, 0.05) * step(0.06, c.r) * step(c.r, 0.3);
  // Food on the coat: juicy blots with a ragged edge that run downwards.
  for (int i = 0; i < ${MAX_SPLATS}; i++) {
    vec4 o = uSplat[i]; if (o.w <= 0.0) continue; vec3 d = vRest - o.xyz;
    float ang = atan(d.y, d.x + d.z), edge = o.w * (0.72 + 0.5 * texture2D(tNoise, vec2(ang * 0.32, o.x + o.y)).z + 0.25 * n.w);
    float run = smoothstep(0.0, 1.0, texture2D(tNoise, vec2((d.x + d.z) * 1.7 + o.y, 0.3)).y); d.y = d.y < 0.0 ? d.y / (1.0 + 1.3 * run) : d.y;
    float l = length(d), k = crisp(edge - l) * step(0.5, m); vec3 j = uSplatCol[i];
    j = mix(j, j * j * 0.45, crisp(l - edge + 0.028 + 0.02 * o.w)); c = mix(c, j, k); gWet = max(gWet, k);
  }
  return c;
}
/** The drawing's light: high up, where the moon or the sun of the set is. sh: 0 in somebody's shadow. */
vec3 toon(vec3 base, vec3 n, float ao, float gloss, float metal, float sh) {
  float d = dot(n, uSunD) - (1.0 - ao) * 0.42, lit = crisp(d - 0.16) * smoothstep(0.35, 0.65, sh);
  vec3 dark = base * uShadow, c;
  if (metal > 0.5) { float m = n.y * 0.72 - n.x * 0.42 + n.z * 0.12; c = mix(base * 0.36, base, crisp(m + 0.18)); c = mix(c, base * 1.25 + vec3(0.20, 0.17, 0.10), crisp(m - 0.34) * (1.0 - crisp(m - 0.66))); c *= mix(vec3(0.72, 0.62, 0.78), vec3(1.0), smoothstep(0.35, 0.65, sh)); }
  else { c = mix(dark, base, lit); c = mix(c, min(base * 1.16 + 0.045, vec3(1.0)), crisp(d - 0.86) * lit); }
  float own = (1.0 - uOwn) * step(vIn.x, 6.4), side = -sign(uSunD.x); c = mix(c, c * uKeyC, mix(0.35, 1.0, lit) * own);
  // The wings: a band of coloured light just inside the line on the dark side; and the moon or the sun itself, a clean edge on the side that faces it.
  c = mix(c, min(base * 1.05 + uRimA * 0.12, vec3(1.0)), crisp(0.34 - n.z) * crisp(side * n.x * 0.85 - n.y * 0.25 - 0.42) * 0.55 * ao);
  c = mix(c, min(base * 0.70 + uKeyC * 0.42, vec3(1.0)), 0.9 * own * crisp(0.50 - n.z) * crisp(dot(normalize(n.xy + 1e-4), normalize(uSunD.xy)) - 0.42));
  // From below: whoever comes near the footlights has their glow under the chin.
  c = mix(c, min(base * 1.04 + vec3(0.20, 0.10, 0.015), vec3(1.0)), vIn.y * (0.55 + 0.35 * (1.0 - uOutM.r)) * own * crisp(-n.y - 0.34) * ao);
  // A clean light on what is shiny, left out where it would only be a speck.
  if (gloss > 0.2) { vec3 h = normalize(vec3(-side * 0.40, 0.55, 1.05)); c = mix(c, vec3(1.0, 0.99, 0.96), crisp(dot(n, h) - mix(0.993, 0.962, gloss)) * smoothstep(0.26, 0.10, length(fwidth(n))) * smoothstep(0.70, 0.85, ao) * mix(0.30, 0.92, smoothstep(0.42, 0.55, gloss))); }
  return c;
}
vec3 weather(vec3 c) {
  c = mix(c, vec3(0.34, 0.70, 0.95) * (0.75 + 0.45 * dot(c, vec3(0.3, 0.6, 0.1))), uFrost * 0.72); c = mix(c, vec3(1.0, 0.14, 0.03), uHeat * 0.72); c = mix(c, c * 0.16 + vec3(0.030, 0.018, 0.040), uSoot); return mix(c, uHaze, uFar);
}
// Struck: for a moment only the white paper is left, and the line round it.
vec3 struck(vec3 c, float where) { return mix(c, vec3(1.0, 0.97, 0.90), uFlash * where); }
/** And in the light there is where it stands. */
vec3 seen(vec3 c) { return mix(lampOn(c, vIn.x, vIn.y), c, uOwn); }
`;
export const SHADOWS = /* glsl */ `
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
`;

/** What a shape's colour comes from: the parts marked on the model, one
 *  colour (uA), or the colours of its points. */
export type Paint = 'parts' | 'plain' | 'points';
const FRAG = /* glsl */ `
${SHADOWS}
${COLOUR}
uniform float uGloss, uAlpha;
#ifdef VERTEX_PAINT
varying vec3 vPaint;
#endif
#ifdef SHADE
uniform float uFlat, uGrin;
#endif
void main() {
  #ifdef SHADE
  // One dark colour with a glimmer along the edge. The mouth glows, and the teeth in it are as dark as the rest.
  vec3 s = mix(uA, uB, crisp(0.40 - normalize(vN).z) * (1.0 - uFlat)); if (vInk < 0.5) s = mix(uInk, uA, uFlat); else if (vMask.x + vMask.y + vMask.z < 0.5 && vTint.g < 0.62) s = mix(uA, uC * mix(0.72, 1.0, crisp(vRest.y + 0.10)), uGrin);
  gl_FragColor = vec4(struck(s, 1.0), uAlpha);
  #include <colorspace_fragment>
  return;
  #endif
  if (vInk < 0.5) { gl_FragColor = vec4(seen(weather(uInk)), 1.0);
    #include <colorspace_fragment>
    return; }
  float ao = vTint.a, gloss = vMask.a;
  #if defined(PLAIN_PAINT)
  vec3 base = uA; ao = 1.0; gloss = uGloss;
  #elif defined(VERTEX_PAINT)
  vec3 base = vPaint; ao = 1.0; gloss = uGloss;
  #else
  vec3 base = creatureColour(); gloss *= 1.0 - gThroat; gloss *= step(fwidth(gloss), 3.0 * length(fwidth(vRest)));   // no light on the seam between wet and dry
  #endif
  vec3 n = normalize(vN);
  float sh = mix(0.35, 1.0, getShadowMask()); if (vLock.x > 0.0) { ao = 1.0; gloss = 0.0; }
  vec3 c = toon(base, n, ao, max(gloss, gWet), 1.0 - vLock.w, sh); float a = 1.0;
  c = mix(c, base * mix(uShadow, vec3(1.0), 0.5), gThroat);                 // no light from outside reaches down a throat
  // A stroke here and there along a lock of hair.
  if (vLock.z > 0.5) c = mix(c, c * mix(uShadow, vec3(1.0), 0.25), crisp(vLock.x - 0.42) * crisp(vLock.y - 0.05));
  #ifdef JELLY
  {
    float solid = 1.0 - clamp(vMask.x + vMask.y, 0.0, 1.0), rim = 1.0 - n.z; vec2 q = vRest.xy * 3.4 + vec2(0.0, -uTime * 0.16); q.x += floor(q.y) * 0.37; vec2 id = floor(q); vec4 r = texture2D(tNoise, (id + 0.5) * 0.173); q = fract(q) - 0.5 + (r.xy - 0.5) * 0.7;
    float bub = length(q) - 0.07 - 0.13 * r.z, ring = crisp(0.030 - abs(bub)) * step(0.52, r.w);
    vec3 j = mix(uA * 1.10 + 0.05, uA * vec3(0.55, 0.62, 0.55), crisp(rim - 0.52)); j = mix(j, uB, crisp(0.20 - rim) * 0.55); j = mix(j, uB, ring * 0.85); j = mix(j, vec3(1.0), crisp(dot(n, normalize(vec3(-0.66, 0.60, 0.46))) - 0.90) * 0.92);
    c = mix(j, c, max(solid, gWet)); a = mix(0.90, 1.0, max(max(solid, gWet), max(uFrost, crisp(rim - 0.52))));
  }
  #endif
  gl_FragColor = vec4(seen(struck(weather(c), 1.0 - gThroat)), a * uAlpha);
  #include <colorspace_fragment>
}`;

const LIGHTS = (): Record<string, THREE.IUniform> =>
  THREE.UniformsUtils.clone(THREE.UniformsLib.lights) as Record<string, THREE.IUniform>;
const juice = new THREE.Color();
/** Something wet hit it here: in a free place, or instead of the faintest. */
export function splat(L: Look, x: number, y: number, z: number, r: number, col: string): void {
  const at = L.uSplat.value;
  let k = 0;
  for (let i = 0; i < MAX_SPLATS; i++) if (at[i * 4 + 3]! < at[k * 4 + 3]!) k = i;
  at.set([x, y, z, r], k * 4);
  juice.set(col).toArray(L.uSplatCol.value, k * 3);
}
/** They dry and shrink. */
export function dry(L: Look, by: number): void {
  const at = L.uSplat.value;
  for (let i = 3; i < at.length; i += 4) if (at[i]! > 0) at[i] = Math.max(0, at[i]! - by);
}
export interface Ways {
  paint?: Paint;
  jelly?: boolean;
  gloss?: number;
  alpha?: number;
  side?: THREE.Side;
  /** Drawn this much nearer than it is, so what it sits on does not cut into it. */ pop?: number;
}
export function inkMaterial(look: Look, o: Ways = {}): THREE.ShaderMaterial {
  const defines: Record<string, string> = {};
  if (o.paint === 'plain') defines.PLAIN_PAINT = '';
  if (o.paint === 'points') defines.VERTEX_PAINT = '';
  if (o.jelly) defines.JELLY = '';
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines,
    lights: true,
    transparent: !!o.jelly || (o.alpha ?? 1) < 1,
    side: o.side ?? THREE.FrontSide,
    uniforms: {
      ...LIGHTS(),
      ...look,
      ...shared,
      ...lamps,
      uGloss: { value: o.gloss ?? 0 },
      uAlpha: { value: o.alpha ?? 1 },
      uPop: { value: o.pop ?? 0 },
    },
  });
}
export const skinMaterial = (look: Look): THREE.ShaderMaterial => inkMaterial(look);
/** A shadow that goes about by itself. */
export interface Shade {
  /** How it flickers along the edge (metres). */ uFray: { value: number };
  /** 1: it lies on the scenery, as a shadow should. */ uFlat: { value: number };
  /** How much its mouth glows. */ uGrin: { value: number };
  uAlpha: { value: number };
}
export function shadeMaterial(look: Look, u: Shade): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: { SHADE: '' },
    lights: true,
    transparent: true,
    depthFunc: THREE.LessDepth,
    uniforms: { ...LIGHTS(), ...look, ...shared, ...lamps, uGloss: { value: 0 }, uPop: { value: 0 }, ...u },
  });
}
/** Jelly: one sees a little of what is behind it, and there are bubbles in it. */
export const jellyMaterial = (look: Look): THREE.ShaderMaterial => inkMaterial(look, { jelly: true });

/** See gfx/eyes.ts. */
export interface EyeWays {
  uPart: { value: THREE.Matrix4[] };
  /** Line and lift for each part. */ uPen: { value: Float32Array };
  uGaze: { value: THREE.Vector3[] };
  uLid: { value: THREE.Vector3[] };
  uPupil: { value: number };
  uIris: { value: THREE.Color };
  uDizzy: { value: number };
  uBrow: { value: THREE.Color };
}
/** An eye, drawn: white, a big iris in two tones, a pupil, two lights that
 *  never go out, and the lids with a line along their edge. */
export function eyeMaterial(look: Look, u: EyeWays, shade?: Shade): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: { PARTS: '', ...(shade && { SHADE: '' }) },
    transparent: !!shade,
    vertexShader: VERT,
    lights: true,
    fragmentShader: /* glsl */ `
${SHADOWS}
${COLOUR}
varying vec3 vEye, vGaze, vLid; varying float vBrow; uniform vec3 uIris, uBrow; uniform float uPupil, uDizzy;
#ifdef SHADE
uniform float uAlpha;
#endif
void main() {
#ifdef SHADE
  {
    // A shadow's: two lights with a slit in them. Where there is no eye yet there is nothing to see.
    vec3 q = normalize(vEye), g = normalize(vGaze), side = normalize(cross(vec3(0.0, 1.0, 0.0), g)), top = cross(g, side); float ty = q.y + q.x * vLid.z, th = atan(ty, q.z), k = max(th - vLid.x, vLid.y - th); bool off = vInk < 0.5 || k > 0.0; if (off && uAlpha < 0.99) discard;
    vec3 c = mix(uIris * vec3(1.0, 0.52, 0.30), uIris, crisp(dot(q, top) + 0.30)); c = mix(c, vec3(1.0, 0.93, 0.62), crisp(0.40 - length(vec2(dot(q, side) + 0.42, dot(q, top) - 0.42)) * 2.0)); c = mix(c, uA, crisp(1.0 - length(vec2(dot(q, side) / mix(0.10, 0.34, uPupil), dot(q, top) / 0.60))));
    gl_FragColor = vec4(off ? uA : c, 1.0);
    #include <colorspace_fragment>
    return;
  }
#endif
  if (vInk < 0.5) { gl_FragColor = vec4(seen(weather(uInk)), 1.0);
    #include <colorspace_fragment>
    return; }
  if (vBrow > 0.5) { gl_FragColor = vec4(seen(struck(weather(toon(uBrow, normalize(vN), 1.0, 0.0, 1.0 - vLock.w, mix(0.35, 1.0, getShadowMask()))), 1.0)), 1.0);
    #include <colorspace_fragment>
    return; }
  vec3 q = normalize(vEye), g = normalize(vGaze), side = normalize(cross(vec3(0.0, 1.0, 0.0), g)), top = cross(g, side), c;
  float ty = q.y + q.x * vLid.z, th = atan(ty, q.z), k = max(th - vLid.x, vLid.y - th), sh = mix(0.35, 1.0, getShadowMask());
  if (k > 0.0) { c = struck(toon(uA, normalize(vN), 0.86, 0.0, 0.0, sh), 1.0); c = mix(uInk, c, crisp(k - 0.11)); }
  else {
    float a = acos(clamp(dot(q, g), -1.0, 1.0)), an = atan(dot(q, top), dot(q, side)), ir = 0.66, pu = 0.27 + 0.27 * uPupil;
    c = mix(vec3(0.70, 0.62, 0.80), vec3(1.0, 0.985, 0.95), crisp(vLid.x - th - 0.26)); if (uDizzy < 0.98) {
      vec3 iris = mix(uIris * 0.62, uIris * 1.18 + 0.03, crisp(-dot(q, top) * 2.0 + a * 0.4 - 0.10)); iris = mix(iris, uIris * 0.16, crisp(a - ir + 0.115)); c = mix(iris, c, crisp(a - ir)); c = mix(uInk * 0.45, c, crisp(a - pu)); }
    if (uDizzy > 0.0) c = mix(c, mix(vec3(1.0, 0.98, 0.94), uInk, crisp(sin(a * 13.0 - an - uTime * 11.0))), uDizzy * step(a, 1.5));   // round and round
    vec3 h1 = normalize(g + side * -0.33 + top * 0.35), h2 = normalize(g + side * 0.30 + top * -0.30);
    c = mix(c, vec3(1.0), crisp(dot(q, h1) - 0.981) * (1.0 - uDizzy)); c = mix(c, vec3(1.0), crisp(dot(q, h2) - 0.9955) * (1.0 - uDizzy));
    c *= mix(vec3(0.78, 0.72, 0.88), vec3(1.0), smoothstep(0.35, 0.65, sh));
  }
  c = weather(c); gl_FragColor = vec4(k > 0.0 ? seen(c) : max(seen(c), c * 0.80), 1.0);                       // open eyes are seen in the dark
  #include <colorspace_fragment>
}`,
    uniforms: {
      ...LIGHTS(),
      ...look,
      ...shared,
      ...lamps,
      uPop: { value: 0 },
      ...u,
      ...(shade && { ...shade, uFlat: { value: 0 } }),
    },
  });
}
