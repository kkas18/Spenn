/** Development only: the empty stage. ?set=natt&open=1&party=0&app=.5 */
import * as THREE from 'three';
import { CREATURES, Creature, HOUSE, loadModels, model, PROPS, setDetail } from './actors/models';
import { CAST } from './actors/cast';
import { FaceName, Puppet } from './actors/puppet';
import { makeLook, skinMaterial } from './gfx/skin';
import { Eye } from './gfx/camera';
import { Post } from './gfx/post';
import { TIERS } from './gfx/quality';
import { SetName } from './gfx/sets';
import { initShared, shared } from './gfx/skin';
import { roomLight, Stage } from './gfx/stage';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; document.body.appendChild(r.domElement);
(async () => {
  initShared(); const tier = TIERS.high; const scene = new THREE.Scene(); scene.background = new THREE.Color('#12060f'); scene.environment = roomLight(r); scene.environmentIntensity = 0.55;
  await loadModels([...HOUSE, ...CREATURES, ...PROPS], tier.shells, () => {}); setDetail(tier.shells, tier.light);
  const st = new Stage(scene, tier), eye = new Eye(), post = new Post(r); eye.resize(W, H); post.resize(W, H, tier);
  st.mount((q.get('set') ?? 'natt') as SetName); st.curtain.open.set(num('open', 1)); st.applause = num('app', 0.5); st.party = num('party', 0);
  const ps: Puppet[] = [];
  if (q.get('cast')) {
    const put = (c: Creature, x: number, y: number, f: FaceName, suit = 0, z = 0) => { const role = CAST[c], p = new Puppet(c, role.suits[suit]!, role.size); p.feel(f); p.group.position.set(x, y, z); p.gaze.set(-x * 0.1, -0.3, 1); scene.add(p.group); ps.push(p); };
    const list = q.get('cast') === '2' ? [['kong', 0, 5.6, 'laugh', 0], ['prikk', -2.1, 3.2, 'glad', 0], ['gele', 2.0, 2.6, 'wow', 0], ['dusk', 2.2, 7.6, 'smug', 0], ['abra', -2.2, 7.4, 'smug', 0]] : [['lodden', -1.8, 6.6, 'laugh', 0], ['klump', 1.6, 4.6, 'smug', 0], ['flaks', 0, 7.3, 'tease', 0], ['blekk', -1.7, 3.3, 'glad', 0], ['slenga', 1.9, 7.4, 'tease', 0], ['lodden', 0.2, 2.3, 'scared', 1]];
    for (const [c, x, y, f, k] of list) put(c as Creature, x as number, y as number, f as FaceName, k as number);
    const sl = new THREE.Mesh(model('sprettert').geo, skinMaterial(makeLook('#fff', '#fff', '#fff'))); sl.position.set(0, 0.55, 7); sl.castShadow = true; scene.add(sl);
    [[-0.42, 0.42], [0.42, 0.42], [0, 0.70]].forEach(([x, y], i) => { const b = new THREE.Mesh(model('bolle').geo, skinMaterial(makeLook('#fff', '#fff', '#fff'))); b.position.set(x!, y!, 1.55 - (i === 2 ? 0.05 : 0)); b.rotation.x = 0.35; b.castShadow = true; scene.add(b); });
  }
  if (q.get('hit')) st.curtain.hit(0.8, 5, 1.4);
  await new Promise((k) => setTimeout(k, 500));
  let t = 0; const step = (n: number) => { for (let i = 0; i < n; i++) { t += 1 / 60; shared.uTime.value = t; if (num('open', 1) < 1) st.curtain.open.to = num('open', 1); else st.curtain.open.to = 1; st.update(1 / 60); eye.update(1 / 60);
    for (const p of ps) { p.flap = t * 14; p.flapAmp = 0.8; p.arms.forEach((a, k) => { const full = a.l1 + a.l2, up = p.kind !== 'gele' && p.kind !== 'kong'; if (up) a.goal.set(a.s * 0.05, a.at.y + full * 0.55 + (p.ex.radius ?? 0.6) * 0.9 + k * 0.16, 0.05); else a.goal.set(a.at.x + a.s * full * 0.7, a.at.y + full * 0.4, 0.2); }); if (p.ex.tentacles) p.hold = p.hold ?? new THREE.Vector3(0, 1.25, 0); p.update(1 / 60); } } };
  if (q.get('cheer')) st.please(1.2);
  step(num('n', 40)); post.render(scene, eye.cam);
  (window as unknown as { ready: boolean; info: unknown }).info = r.info.render; (window as unknown as { ready: boolean }).ready = true;
})();
