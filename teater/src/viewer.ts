/** Development only: looks at the cast with the real animation code.
 *  ?n=lodden,klump  who   ?f=laugh  what they feel   ?t=1  after how long
 *  ?grid=4x2&dt=.1  a strip of moments   ?do=hang|walk|wave|fly|fall */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { initShared, shared, skinMaterial, makeLook } from './gfx/skin';
import { CREATURES, loadModels, model, PROPS, setDetail, Creature } from './actors/models';
import { FaceName, Puppet } from './actors/puppet';
import { CAST } from './actors/cast';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const names = (q.get('n') ?? 'lodden').split(',');
const [gx, gy] = (q.get('grid') ?? '1x1').split('x').map(Number) as [number, number];
const W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(W, H); r.setPixelRatio(1); r.autoClear = false;
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(q.get('bg') ?? '#24304a');
const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const cam = new THREE.PerspectiveCamera(28, W / gx / (H / gy), 0.1, 100); cam.position.set(num('x', 0), 0.5, num('d', 6.4)); cam.lookAt(0, num('ly', -0.05), 0);
const key = new THREE.DirectionalLight('#ffe9c9', 3.0); key.position.set(-3, 5, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; scene.add(key);
const b1 = new THREE.DirectionalLight('#74c9ff', 2.0); b1.position.set(4, 3, -5); scene.add(b1);
const b2 = new THREE.DirectionalLight('#ff8fd0', 1.6); b2.position.set(-5, 2, -4); scene.add(b2);
scene.add(new THREE.HemisphereLight('#bcd3ff', '#5a3550', 0.9));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#7a4a35', roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.02; floor.receiveShadow = true; scene.add(floor);
initShared();

(async () => {
  const shells = num('s', 12), act = q.get('do') ?? 'stand', feel = (q.get('f') ?? 'glad') as FaceName;
  await loadModels(names, shells, () => {}); setDetail(shells, new URLSearchParams(location.search).has('light'));
  const ps: Puppet[] = [];
  names.forEach((n, i) => {
    const x = (i - (names.length - 1) / 2) * num('g', 2.6);
    if ((PROPS as readonly string[]).includes(n)) {
      const m = model(n as 'tomat'), look = makeLook('#e8375e', '#fff3e6', '#7a3d1f'), o = m.root.clone();
      const mesh = o.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh; mesh.material = skinMaterial(look); mesh.castShadow = true;
      o.position.set(x, num('py', 0), 0); o.rotation.set(num('rx', 0), num('r', 0), 0); scene.add(o); return;
    }
    const c = n as Creature, role = CAST[c]; if (!CREATURES.includes(c)) return;
    const p = new Puppet(c, role.suits[num('suit', 0) % role.suits.length]!, role.size); p.feel(feel);
    p.group.position.set(x, act === 'stand' || act === 'walk' || act === 'wave' ? -1.0 - (p.ex.foot ?? -1) * role.size : num('py', 0.2), 0); p.yaw.set(num('r', 0)); scene.add(p.group); ps.push(p);
  });
  const pose = (t: number, dt: number) => {
    shared.uTime.value = t;
    for (const p of ps) {
      p.gaze.set(num('lx', 0.1), num('lyy', 0.1), 1);
      if (q.get('z')) p.look.uFrost.value = num('z', 0);
      if (act === 'walk') p.walk = (t * 1.6) % 1;
      if (act === 'stand' || act === 'wave') { p.dangle = 0; }
      if (act === 'fly' || act === 'hang') { p.flap = t * 14; p.flapAmp = 0.8; }
      const rad = p.ex.radius ?? 0.6;
      p.arms.forEach((a, i) => {
        const full = a.l1 + a.l2;
        if (act === 'hang') { a.goal.set(a.s * 0.05, a.at.y + full * 0.55 + rad * 0.9 + i * 0.16, 0.05); }
        else if (act === 'wave' && i === 0) a.goal.set(a.at.x + a.s * full * (0.55 + 0.3 * Math.sin(t * 13)), a.at.y + full * 0.75, 0.15);
        else if (act === 'fall') a.goal.set(a.at.x + a.s * full * 0.7, a.at.y + full * (0.7 + 0.3 * Math.sin(t * 25 + i * 2)), 0.1);
        else a.goal.set(a.at.x + a.s * full * 0.35, a.at.y - full * 0.8, 0.12);
      });
      if (act === 'hang' && p.ex.tentacles) p.hold = p.hold ?? new THREE.Vector3(0, 1.25, 0);
      p.update(dt);
    }
  };
  let t = 0; const dt = 1 / 60, cell = num('dt', 0.12);
  for (; t < num('t', 0.6); t += dt) pose(t, dt);
  r.clear();
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) {
    const w = W / gx, h = H / gy; r.setViewport(i * w, H - (j + 1) * h, w, h); r.setScissor(i * w, H - (j + 1) * h, w, h); r.setScissorTest(true);
    r.render(scene, cam);
    for (let k = 0; k < cell - 1e-6; k += dt) { t += dt; pose(t, dt); }
  }
  (window as unknown as { ready: boolean }).ready = true;
})();
