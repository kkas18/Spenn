import * as THREE from 'three';
import { CREATURES } from '../actors/models';
import { K } from '../gfx/bits';
import { drop } from '../gfx/keep';
import { motes } from '../gfx/sets';
import { scheme } from '../sim/tricks';
import type { Offer } from '../sim/types';
import { World } from '../sim/world';
import { ActorView } from './actor';
import { foodMesh, propMesh } from './food';
import { PERK_COLOUR, perkIcon, twistIcon } from './icons';
import { ThingView } from './props';
import { Strand } from './rope';
import { Smear } from './smear';
import type { Theatre } from './theatre';
import { signStuff } from './title';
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
    views.push(new ActorView(a, g, 'natt', 0));
  }
  // … and what they have up their sleeves: one cut out of cardboard, one behind a bush, one with a flag.
  for (const k of ['card', 'screen', 'truce'] as const) {
    const a = make.make('lodden', 0);
    scheme(a, k);
    a.y = 3;
    a.phase = 'fall';
    views.push(new ActorView(a, g, 'natt', 0));
  }
  const um = new UmbraView(g, w, 1);
  um.show();
  for (const f of ['tomat', 'pai', 'rakett', 'gull'] as const) {
    const m = foodMesh(f);
    m.position.set(0, 3, 0);
    g.add(m);
  }
  const p = propMesh('panne');
  p.position.set(1, 3, 0);
  g.add(p);
  // What comes later: the motes in the air of each set, the signs between the acts, ropes.
  const later: THREE.Object3D[] = [
    ...motes(),
    ...signStuff(),
    new Strand('#fff', 0.01).mesh,
    new Smear('#fff', 0.01).mesh,
  ];
  // What is cut out or modelled the first time somebody asks for it.
  const things = (['sekk', 'pinata', 'gong', 'krone', 'lue'] as const).map(
    (kind) =>
      new ThingView(
        {
          id: 0,
          kind,
          x: 0,
          y: 3,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          r: 0.5,
          rx: 0.5,
          ry: 0.5,
          hp: 1,
          state: 'rest',
          t: 0,
          floor: 0,
          spin: 0,
          angle: 0,
        },
        g,
      ),
  );
  for (const k of Object.keys(PERK_COLOUR) as Offer[]) later.push(perkIcon(k));
  later.push(twistIcon(['dark', 'storm']), twistIcon(['moon', 'dark']));
  for (const o of later) {
    o.position.set(0, 3, 0);
    o.visible = true;
    g.add(o);
  }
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
  for (let k = 0; k <= K.tone; k++) th.bits.add(k, 0, 3, 0, 0, 0, 0, 0.1, 0.05, '#fff');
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
  for (const o of things) o.dispose();
  for (const o of later) if (o instanceof THREE.Mesh) drop(o.material as THREE.Material);
  th.scene.remove(g);
  th.bits.clear();
  th.splats.clear();
}
