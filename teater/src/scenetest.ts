/** Development only: the empty stage, or with some of the cast in their rows.
 *  ?set=natt&open=1&party=0&app=.5&cast=1&lean=0&cloth=3 */
import * as THREE from 'three';
import { Creature, CREATURES, HOUSE, loadModels, model, PROPS, setDetail } from './actors/models';
import { CAST } from './actors/cast';
import { FaceName, Puppet } from './actors/puppet';
import { Eye } from './gfx/camera';
import { Post } from './gfx/post';
import { Quality, TIERS } from './gfx/quality';
import type { SetName } from './gfx/sets';
import { initShared, makeLook, shared, skinMaterial } from './gfx/skin';
import { Stage } from './gfx/stage';

const q = new URLSearchParams(location.search),
  num = (k: string, d: number) => Number(q.get(k) ?? d),
  W = innerWidth,
  H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
r.setPixelRatio(num('dpr', 1));
r.setSize(W, H);
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(r.domElement);
(async () => {
  initShared();
  const tier = TIERS[(q.get('q') ?? 'high') as Quality['name']],
    scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a0a20');
  await loadModels([...HOUSE, ...CREATURES, ...PROPS], () => {});
  setDetail(tier.light);
  const st = new Stage(scene, tier),
    eye = new Eye(),
    post = new Post(r);
  eye.resize(W, H);
  post.resize(W, H);
  st.fit(((16 - 2.1) * eye.tan * W) / H);
  st.mount((q.get('set') ?? 'natt') as SetName, q.has('easy'));
  post.shade(st.set!.mood.shade);
  st.curtain.open.set(num('open', 1));
  if (q.has('was')) st.curtain.dress(num('was', 0));
  if (q.has('cloth')) st.curtain.dress(num('cloth', 0), num('secs', 0));
  st.applause = num('app', 0.5);
  st.party = num('party', 0);
  eye.aim(num('lean', 0), 0);
  const ps: Puppet[] = [];
  if (q.get('cast')) {
    const list: [Creature, number, number, number, FaceName, number][] =
      q.get('cast') === '2'
        ? [
            ['kong', 0, 5.6, -0.7, 'laugh', 0],
            ['prikk', -2.5, 5.2, -4.6, 'glad', 0],
            ['gele', 2.4, 4.6, -4.6, 'wow', 0],
            ['dusk', 2.2, 7.0, -1.9, 'smug', 0],
            ['abra', -2.2, 7.4, -1.9, 'smug', 0],
          ]
        : [
            ['lodden', -1.5, 4.2, 0.3, 'laugh', 0],
            ['klump', 1.5, 3.9, 0.3, 'smug', 0],
            ['flaks', -0.2, 6.4, -1.9, 'tease', 0],
            ['blekk', -2.2, 6.9, -1.9, 'glad', 0],
            ['slenga', 2.2, 6.7, -1.9, 'tease', 0],
            ['prikk', -2.7, 5.0, -4.6, 'glad', 0],
            ['gele', -1.2, 4.4, -4.6, 'wow', 0],
            ['dusk', 1.2, 5.6, -4.6, 'smug', 1],
            ['lodden', 2.7, 4.2, -4.6, 'scared', 1],
          ];
    for (const [c, x, y, z, f, suit] of list) {
      const role = CAST[c],
        p = new Puppet(c, role.suits[suit] ?? role.suits[0]!, role.size);
      p.feel(f);
      p.group.position.set(x, y, z);
      p.look.uFar.value = z < -4 ? 0.16 : z < -1 ? 0.06 : 0;
      p.gaze.set(-x * 0.1, -0.3, 1);
      scene.add(p.group);
      ps.push(p);
    }
    const put = (n: 'sprettert' | 'bolle', x: number, y: number, z: number): void => {
      const l = makeLook('#fff', '#fff', '#fff', 0.034),
        m = new THREE.Mesh(model(n).geo, skinMaterial(l));
      l.uCard.value = z;
      m.position.set(x, y, z);
      m.castShadow = true;
      if (n === 'bolle') m.rotation.x = 0.35;
      scene.add(m);
    };
    put('sprettert', 0, 0.55, 7);
    [
      [-0.42, 0.42],
      [0.42, 0.42],
      [0, 0.7],
    ].forEach(([x, y], i) => put('bolle', x!, y!, 1.55 - (i === 2 ? 0.05 : 0)));
  }
  if (q.get('hit')) st.curtain.hit(0.8, 5, 1.4);
  await new Promise((k) => setTimeout(k, 100));
  let t = 0;
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      t += 1 / 60;
      shared.uTime.value = t;
      st.curtain.open.to = num('open', 1);
      st.update(1 / 60);
      eye.update(1 / 60);
      for (const p of ps) {
        p.flap = t * 14;
        p.flapAmp = 0.8;
        p.arms.forEach((a, k) => {
          const full = a.l1 + a.l2,
            up = p.kind !== 'gele' && p.kind !== 'kong';
          if (up) a.goal.set(a.s * 0.05, a.at.y + full * 0.55 + (p.ex.radius ?? 0.6) * 0.9 + k * 0.16, 0.05);
          else a.goal.set(a.at.x + a.s * full * 0.7, a.at.y + full * 0.4, 0.2);
        });
        if (p.ex.tentacles) p.hold = p.hold ?? new THREE.Vector3(0, 1.25, 0);
        p.update(1 / 60);
      }
    }
  };
  if (q.get('cheer')) st.please(1.2);
  step(num('n', 40));
  post.u.uKick.value = num('kick', 0);
  post.render(scene, eye.cam);
  (window as unknown as { ready: boolean; info: unknown }).info = r.info.render;
  (window as unknown as { ready: boolean }).ready = true;
})();
