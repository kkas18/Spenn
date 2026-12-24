import * as THREE from 'three';
import { CREATURES } from '../actors/models';
import { World } from '../sim/world';
import { ActorView } from './actor';
import { foodMesh, propMesh } from './food';
import type { Theatre } from './theatre';
import { UmbraView } from './umbra';

/** Has the graphics card meet everybody before the doors open, so nothing
 *  stutters the first time somebody walks on. */
export async function warm(th: Theatre): Promise<void> {
  const w = new World(3);
  w.begin(5);
  const g = new THREE.Group();
  th.scene.add(g);
  const views: ActorView[] = [];
  const make = w as unknown as { make(k: string, x: number): import('../sim/types').Actor };
  for (const [i, k] of CREATURES.entries()) {
    const a = make.make(k, (i % 5) - 2);
    a.y = 3 + (i % 4);
    a.phase = 'fall';
    views.push(new ActorView(a, g));
  }
  const um = new UmbraView(g, w, 1);
  um.show();
  for (const f of ['tomat', 'pai', 'rakett'] as const) {
    const m = foodMesh(f);
    m.position.set(0, 3, 0);
    g.add(m);
  }
  const p = propMesh('panne');
  p.position.set(1, 3, 0);
  g.add(p);
  const s = {
    bits: th.bits,
    interest: new THREE.Vector3(),
    heed: 0,
    shot: null,
    aimX: 0,
    aimY: 0,
    party: 0,
    time: 0,
    plate: new THREE.Vector3(),
    calm: false,
  };
  for (const v of views) v.update(1 / 60, s);
  views[0]!.a.frozen = 1;
  views[0]!.update(1 / 60, s);
  views[1]!.a.phase = 'down';
  views[1]!.update(1 / 60, s);
  for (let k = 0; k < 16; k++) th.bits.add(k, 0, 3, 0, 0, 0, 0, 0.1, 0.05, '#fff');
  th.splats.put(0, 3, 0, 0.3, '#fff', false, 0.05);
  const beams = th.stage.beams.map((b) => b.m.visible);
  th.stage.curtain.open.set(1);
  try {
    await Promise.race([th.ready(), new Promise((k) => setTimeout(k, 6000))]);
  } catch {
    /* it will be compiled when needed */
  }
  th.eye.update(1 / 60);
  th.draw();
  th.stage.beams.forEach((b, i) => (b.m.visible = beams[i]!));
  th.stage.curtain.open.set(0);
  for (const v of views) v.dispose();
  um.dispose();
  th.scene.remove(g);
  th.bits.clear();
  th.splats.clear();
}
