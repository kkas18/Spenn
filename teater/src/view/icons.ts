import * as THREE from 'three';
import { model } from '../actors/models';
import { eyeMaterial } from '../gfx/skin';
import type { PerkId } from '../sim/types';
import { propMaterial, propMesh } from './food';

/** The thing on each sign, and the sign's colour. */
export const PERK_COLOUR: Record<PerkId, string> = { cherry: '#d9263a', pie: '#c97a2a', ice: '#e0609c', melon: '#3f9a45', chili: '#e0501c', bounce: '#4fae2c', quick: '#2f7fc8', calm: '#5a4fc0', bun: '#b8692a', fans: '#d99a1c', nose: '#1f9a94', twice: '#b03a78' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function perkIcon(k: PerkId): THREE.Object3D {
  const g = new THREE.Group(), put = (o: THREE.Object3D, s: number, x = 0, y = 0, z = 0): THREE.Object3D => { o.scale.setScalar(s); o.position.set(x, y, z); g.add(o); return o; };
  switch (k) {
    case 'cherry': put(propMesh('tomat'), 0.85, -0.22, -0.12, 0.05); put(propMesh('tomat'), 0.85, 0.22, -0.12, -0.05); put(propMesh('tomat'), 0.85, 0, 0.20, 0); break;
    case 'pie': put(propMesh('pai'), 1.35, 0, -0.06).rotation.x = 0.3; break;
    case 'ice': put(propMesh('iskrem'), 1.25, 0, 0.02).rotation.z = 0.18; break;
    case 'melon': put(propMesh('melon'), 0.86).rotation.z = 0.3; break;
    case 'chili': put(propMesh('chili'), 1.15, 0, -0.03).rotation.z = -0.5; break;
    case 'bun': put(propMesh('bolle'), 1.05, 0, -0.04).rotation.x = 0.55; break;
    case 'quick': put(propMesh('sprettert'), 0.40, 0, 0.06).rotation.z = 0.12; break;
    case 'fans': { const s = new THREE.Mesh(model('skjell').geo, propMaterial()); put(s, 1.75, 0, -0.12); const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd98a').multiplyScalar(1.5) })); put(b, 1, 0, -0.08, 0.20); break; }
    case 'bounce': { for (const [x, y, s, c] of [[-0.16, -0.12, 0.27, '#6fe04a'], [0.24, 0.16, 0.17, '#ff6f8f']] as const) put(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, emissive: c, emissiveIntensity: 0.22 })), s, x, y); break; }
    case 'calm': { const m = new THREE.Mesh(new THREE.SphereGeometry(0.40, 30, 22), new THREE.MeshStandardMaterial({ color: '#ffe39a', roughness: 0.7, emissive: '#c98a2a', emissiveIntensity: 0.25 })); put(m, 1); const dark = new THREE.MeshStandardMaterial({ color: '#4a2a5a' }); for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.017, 8, 16, Math.PI), dark); put(e, 1, 0.14 * s, 0.07, 0.375).rotation.z = Math.PI; } put(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.017, 8, 16, Math.PI), dark), 1, 0, -0.08, 0.385).rotation.z = Math.PI; break; }
    case 'nose': case 'twice': {
      const two = k === 'twice'; for (const s of two ? [1, -1] : [0]) { const t = put(propMesh('tomat'), two ? 1.05 : 1.45, 0.23 * s, two ? 0.06 * s - 0.05 : -0.06); if (!two) for (const e of [1, -1]) { const u = { uGaze: { value: V(0.1, 0.1, 1).normalize() }, uPupil: { value: 0.6 }, uIris: { value: new THREE.Color('#2f9be0') }, uDizzy: { value: 0 } }; const m = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), eyeMaterial(u)); m.scale.setScalar(0.082); m.position.set(0.082 * e, 0.06, 0.225); t.add(m); } } break;
    }
  }
  return g;
}
