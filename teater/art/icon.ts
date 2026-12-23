/** The app's icon, made with the game's own models: art/icon.mjs draws it. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CAST } from '../src/actors/cast';
import { loadModels, setDetail } from '../src/actors/models';
import { Puppet } from '../src/actors/puppet';
import { initShared, shared } from '../src/gfx/skin';
import { propMesh } from '../src/view/food';
const S = 1024, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
async function front(): Promise<string> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(S, S); r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50); cam.position.set(0, 0.12, 8.7); cam.lookAt(0, -0.02, 0);
  const lamp = (c: string, k: number, x: number, y: number, z: number): void => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); }; lamp('#ffeccf', 2.7, -3, 5, 6); lamp('#7ad0ff', 1.7, 5, 3, -4); lamp('#ffb070', 1.5, -5, 2, -4); scene.add(new THREE.HemisphereLight('#fff0dc', '#5a2a30', 0.7));
  initShared(); shared.uRimA.value.set('#ffd9a8').multiplyScalar(0.35); await loadModels(['lodden', 'bolle'], 14, () => {}); setDetail(14, false);
  const p = new Puppet('lodden', CAST.lodden.suits[0]!, 1); p.feel((new URLSearchParams(location.search).get('f') ?? 'wow') as 'wow'); p.group.position.set(0, -0.12, 0); p.group.scale.setScalar(1.06); scene.add(p.group); p.dangle = 0; p.yaw.set(-0.10);
  const bun = propMesh('bolle', false); bun.scale.setScalar(1.12); bun.position.set(0.50, -0.80, 0.78); bun.rotation.set(1.12, 0.12, -0.2); scene.add(bun);
  for (let t = 0; t < 0.62; t += 1 / 60) { shared.uTime.value = t; p.gaze.set(0.16, -0.10, 1); p.arms.forEach((a, i) => { const f = a.l1 + a.l2; if (i === 0) a.goal.set(a.at.x + a.s * f * 0.12, a.at.y - f * 0.62, 0.62); else a.goal.set(a.at.x + a.s * f * 0.10, a.at.y - f * 0.72, 0.52); }); p.update(1 / 60); }
  r.render(scene, cam); return r.domElement.toDataURL('image/png'); void V;
}
/** Red velvet with the light on it. */
function back(): string {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!;
  for (let x = 0; x < S; x++) { const u = x / S * 9.5, f = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 + Math.sin(u * 2.3) * 0.8), k = 0.34 + 0.66 * f ** 1.5; g.fillStyle = `rgb(${Math.round(214 * k + 14)},${Math.round(26 * k + 4)},${Math.round(52 * k + 16)})`; g.fillRect(x, 0, 1, S); }
  let q = g.createRadialGradient(S / 2, S * 0.46, S * 0.08, S / 2, S * 0.5, S * 0.62); q.addColorStop(0, 'rgba(255,196,120,.62)'); q.addColorStop(0.45, 'rgba(255,120,90,.18)'); q.addColorStop(1, 'rgba(30,0,20,.62)'); g.fillStyle = q; g.fillRect(0, 0, S, S); return c.toDataURL('image/png');
}
void (async () => { Object.assign(window, { front: await front(), back: back(), ready: true }); })();
