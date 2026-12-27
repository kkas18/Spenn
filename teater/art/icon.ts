/** The app's icon, drawn with the game's own monster: art/icon.mjs saves it. */
import * as THREE from 'three';
import { CAST } from '../src/actors/cast';
import { loadModels, setDetail } from '../src/actors/models';
import { FaceName, Puppet } from '../src/actors/puppet';
import { lamps } from '../src/gfx/light';
import { initShared, shared } from '../src/gfx/skin';
import { propMesh } from '../src/view/food';

const S = 1024,
  INK = '#2a0b26',
  ask = new URLSearchParams(location.search);

/** Somebody who has just got hold of a bun. */
async function front(): Promise<string> {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(S, S);
  r.setClearColor(0, 0);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(20, 1, 0.1, 50);
  cam.position.set(0, 0.1, 8.4);
  cam.lookAt(0, -0.04, 0);
  const key = new THREE.DirectionalLight('#ffffff', 1);
  key.position.set(-3, 6, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  initShared();
  lamps.uKeyC.value.set('#fff4dc');
  await loadModels(['lodden', 'bolle'], () => {});
  setDetail(false);
  const p = new Puppet('lodden', CAST.lodden.suits[Number(ask.get('suit') ?? 0)]!, 1);
  p.feel((ask.get('f') ?? 'wow') as FaceName);
  p.group.position.set(0, -0.1, 0);
  p.group.scale.setScalar(1.04);
  p.look.uLine.value *= 1.5;
  // Without the moon's edge of light, which makes the fur pale in a picture as small as this.
  p.look.uOwn.value = 1;
  scene.add(p.group);
  p.dangle = 0;
  const bun = propMesh('bolle', false, p.look);
  bun.scale.setScalar(1.02);
  bun.position.set(0.0, -0.6, 1.0);
  bun.rotation.set(0.5, 0, -0.1);
  p.group.add(bun);
  for (let t = 0; t < 0.7; t += 1 / 60) {
    shared.uTime.value = t;
    p.gaze.set(0.02, -0.4, 1);
    p.arms.forEach((a) => a.goal.set(a.s * 0.5, -0.55, 1.12));
    p.update(1 / 60);
  }
  r.render(scene, cam);
  return r.domElement.toDataURL('image/png');
}

/** The curtain, in flat colours with a pen line down every fold, and a round of light on it. */
function back(): string {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.lineCap = 'round';
  const folds = 8,
    w = S / folds,
    wave = (y: number, i: number): number => 7 * Math.sin(y / 170 + i * 1.7),
    down = (x: number, i: number): void => {
      for (let y = 0; y <= S; y += 32) g.lineTo(x + wave(y, i), y);
    };
  const paint = (lift: number): void => {
    g.fillStyle = lift ? '#f04a56' : '#c81f3e';
    g.fillRect(0, 0, S, S);
    for (let i = -1; i <= folds; i++) {
      const x = i * w;
      for (const [a, b, col] of [
        [0.56, 1.0, lift ? '#c4243f' : '#8f1238'],
        [0.13, 0.25, lift ? '#ff8f86' : '#ea4256'],
      ] as const) {
        g.fillStyle = col;
        g.beginPath();
        down(x + a * w, i);
        for (let y = S; y >= 0; y -= 32) g.lineTo(x + b * w + wave(y, i), y);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = INK;
      g.lineWidth = 9;
      g.beginPath();
      down(x, i);
      g.stroke();
    }
  };
  paint(0);
  g.save();
  g.beginPath();
  g.arc(S / 2, S * 0.5, S * 0.355, 0, 7);
  g.clip();
  paint(1);
  g.restore();
  g.strokeStyle = '#ffc94a';
  g.lineWidth = 15;
  g.beginPath();
  g.arc(S / 2, S * 0.5, S * 0.355, 0, 7);
  g.stroke();
  return c.toDataURL('image/png');
}
void (async () => {
  Object.assign(window, { front: await front(), back: back(), ready: true });
})();
