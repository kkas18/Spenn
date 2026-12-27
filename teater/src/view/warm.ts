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

/** How it is painted. The first of a kind takes its time; the next one that is painted the same way costs next to nothing. */
function kind(o: THREE.Object3D): { key: string; work: number } {
  const { material } = o as THREE.Mesh,
    m = (Array.isArray(material) ? material[0]! : material) as THREE.ShaderMaterial,
    work = m.fragmentShader?.length ?? 4000,
    way = o as THREE.SkinnedMesh & THREE.InstancedMesh;
  return {
    work,
    key: [
      m.type,
      work,
      m.vertexShader?.length,
      Object.keys(m.defines ?? {}),
      m.side,
      m.transparent,
      m.vertexColors,
      way.isSkinnedMesh,
      way.isInstancedMesh,
      !!way.instanceColor,
    ].join(),
  };
}

/** Hands the card all that is on the stage, a few kinds at a time. All at once is quicker for a card that is only imitated,
 *  but then the whole phone stands still meanwhile: for six seconds and more, and after five it says that the app does not
 *  answer. The hard ones come first, and it is all drawn as small as a stamp: it is the paint that is to be mixed, and nobody
 *  sees the picture. */
async function meet(th: Theatre, told: (k: number) => void): Promise<void> {
  const cam = th.eye.cam,
    by = new Map<string, { work: number; all: THREE.Object3D[] }>(),
    lights = new Set<THREE.Object3D>(),
    were: [o: THREE.Object3D, seen: boolean, cull: boolean][] = [];
  let whole = 0;
  th.scene.traverseVisible((o) => {
    if (o instanceof THREE.Light) lights.add(o);
  });
  // Also what is put away just now, or stands beside the stage: its turn comes. Only a lamp that is out stays out.
  th.scene.traverse((o) => {
    were.push([o, o.visible, o.frustumCulled]);
    o.visible = !(o instanceof THREE.Light) || lights.has(o);
    o.frustumCulled = false;
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
      const { key, work } = kind(o),
        same = by.get(key);
      if (same) same.all.push(o);
      else {
        by.set(key, { work, all: [o] });
        whole += work;
      }
    }
  });
  const kinds = [...by.values()].sort((a, b) => b.work - a.work);
  // (Without its lights everything would be another shader.)
  for (const o of lights) o.layers.enable(1);
  let n = 2,
    done = 0,
    wait = true;
  for (let i = 0; i < kinds.length;) {
    const some = kinds.slice(i, i + n),
      from = performance.now();
    i += some.length;
    for (const k of some) for (const o of k.all) o.layers.enable(1);
    cam.layers.set(1);
    th.draw(true);
    cam.layers.set(0);
    for (const k of some) for (const o of k.all) o.layers.disable(1);
    wait &&= await th.settled();
    const ms = performance.now() - from;
    // (Never one alone: two at a time take hardly longer, for whoever mixes them has several hands.)
    if (ms < 700) n *= 2;
    else if (ms > 2000) n = Math.max(2, n >> 1);
    for (const k of some) done += k.work;
    performance.mark(`${some.length} of ${kinds.length} paints`);
    told(done / whole);
  }
  for (const o of lights) o.layers.disable(1);
  for (const [o, seen, cull] of were) {
    o.visible = seen;
    o.frustumCulled = cull;
  }
}

/** Has the graphics card meet everybody before the doors open, so nothing
 *  stutters the first time somebody walks on. `told` hears how far it has come; without it, it is done in one go. */
export async function warm(th: Theatre, told: ((k: number) => void) | null = null): Promise<void> {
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
  // (Also the buns somebody has had a bite of.)
  for (const f of ['bolle', 'bolle1', 'bolle2', 'mikrofon'] as const) {
    const m = propMesh(f);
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
  const things = (['sekk', 'pinata', 'gong', 'krone', 'lue', 'spak'] as const).map(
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
  // A card that can mix several paints at once is given them all beforehand. For another they would all be one long job.
  if (!told || th.many) {
    try {
      await Promise.race([th.ready(), new Promise((k) => setTimeout(k, 6000))]);
    } catch {
      /* it will be compiled when needed */
    }
  }
  th.eye.update(1 / 60);
  if (told) await th.small(() => meet(th, told));
  else th.draw(true);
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
