import * as THREE from 'three';
import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import { clamp, ease, fx, hump, lerp, smooth } from '../core/math';
import { BODY } from '../sim/world';
import { type House, Player, type Turn } from './forestage';
import { DISH, foodMesh } from './food';
import { bloom } from './tricks';

/** The evening went well, and so they have to come out and bow: three of them, with dinner all over them, and not one of them is
 *  pleased about it. Somebody throws flowers. Somebody else throws something that is not a flower. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type Three = readonly [Creature, Creature, Creature];

/** Something thrown from the seats: from where to where, when it leaves, and how long it is on its way. */
interface Gift {
  o: THREE.Object3D;
  from: THREE.Vector3;
  to: () => THREE.Vector3;
  t: number;
  T: number;
  spin: number;
  /** How it lies when it has landed (null: it is gone). */ rest: number | null;
}

const DOWN = 1.12,
  NOD = 1.36,
  LATE = 2.12,
  UP = 2.02,
  HIT = 3.02,
  /** Until here nothing has happened that one has to see twice. */ QUICK = 0.86;
/** What is on them: any of the dishes. */
const MESS = [DISH.tomat.juice, DISH.pai.juice, DISH.iskrem.juice, DISH.melon.juice, DISH.tomat.juice];

/** `quick`: it is not the first time they bow for this. */
export function bows(h: House, who: Three, quick: boolean): Turn {
  // (Whoever is as broad as the King takes the room of two.)
  const wide = BODY[who[1]][0] > 1 ? 1.76 : 1.42,
    X = [-wide, 0, wide] as const,
    Z = [2.0, 2.3, 2.0] as const,
    all = who.map((k, i) => new Player(h, k, i + 1, Z[i]!, CAST[k].size * (BODY[k][0] > 1 ? 0.74 : 0.9))),
    [left, mid, right] = all as [Player, Player, Player],
    tall = (a: Player): number => BODY[a.kind][1] * a.p.size;
  for (const a of all) {
    // (What is on somebody is told in its own measure, whatever size it is.)
    const r = BODY[a.kind][0];
    for (let i = 0; i < 4; i++)
      a.p.splat(
        V(fx.f(-0.5, 0.5) * r, (0.55 - 0.42 * i + fx.f(-0.12, 0.12)) * r, r * 0.95),
        r * fx.f(0.26, 0.46),
        fx.pick(MESS),
      );
  }
  const gifts: Gift[] = [-1.05, 0.62, 1.9, -2.0].map((x, i) => {
    const o = bloom();
    o.scale.setScalar(1.15);
    // (One of them is caught by a head.)
    const to =
      i === 2
        ? (): THREE.Vector3 => V(right.x + 0.1, right.y + tall(right) * 0.92, Z[2] + 0.3)
        : () => V(x, 0.1, 2.95 - 0.12 * i);
    return {
      ...{ o, to, from: V(x * 0.6 + fx.f(-1, 1), -2.6, 8.5), t: 1.55 + 0.17 * i, T: 0.62 },
      ...{ spin: fx.sign() * fx.f(7, 11), rest: i === 2 ? 0.35 : fx.sign() * 1.35 },
    };
  });
  const face = (): THREE.Vector3 => V(mid.x, mid.y + tall(mid) * 0.12, Z[1] + tall(mid) * 0.9),
    tomato: Gift = {
      ...{ o: foodMesh('tomat'), from: V(1.1, -2.4, 9), to: face, t: HIT - 0.46, T: 0.46, spin: 9, rest: null },
    };
  gifts.push(tomato);
  for (const g of gifts) {
    g.o.visible = false;
    h.scene.add(g.o);
  }
  let sour = 0;
  const step = (i: number): [number, () => void] => [
    0.12 + i * 0.125,
    () => h.snd.make('tip', { x: mid.x * 0.6, gain: 0.45, rate: 0.9 + 0.12 * (i % 3), gap: 0 }),
  ];
  return {
    from: quick ? QUICK : 0,
    end: HIT + 0.92,
    // (This is a party: everybody is to see everybody.)
    dark: 0.5,
    cues: [
      ...Array.from({ length: 8 }, (_, i) => step(i)),
      [0.05, () => h.snd.make('cheer', { gain: 0.8, gap: 0 })],
      [DOWN + 0.05, () => h.snd.say(who[1], 'chat', mid.x, 0.7)],
      [NOD + 0.1, () => h.snd.play('creak', { gain: 0.35, rate: 1.3 })],
      [1.6, () => h.snd.play('whoosh', { gain: 0.35, rate: 1.2 })],
      // The one on the left was thinking of something else.
      [LATE + 0.02, () => h.snd.say(who[0], 'uhoh', left.x, 0.8)],
      [LATE + 0.22, () => h.snd.make('crowdlaugh', { gain: 0.5 })],
      [
        HIT,
        () => {
          const at = face();
          h.snd.play('splat', { x: mid.x, gain: 1 });
          h.snd.say(who[1], 'ouch', mid.x, 0.9);
          h.bits.splash(at, V(0, 0.4, 1), 26, DISH.tomat.juice, 1.3);
          h.bits.crumbs(at, 7, DISH.tomat.crumbs!, 1);
          h.bang(0.4);
          const [w, up] = BODY[mid.kind];
          mid.p.splat(V(0, up * 0.12, w * 0.95), w * 0.66, DISH.tomat.juice);
          mid.p.jig.kick(13);
          mid.p.squash.kick(-6);
          mid.p.hatUp.kick(4);
          sour = 1;
        },
      ],
      [HIT + 0.18, () => h.snd.make('crowdlaugh', { gain: 0.8 })],
      [HIT + 0.26, () => h.snd.say(who[0], 'laugh', left.x, 0.8)],
      [HIT + 0.4, () => h.snd.say(who[2], 'laugh', right.x, 0.8)],
    ],
    at(t, dt) {
      const u = clamp(t / DOWN),
        go = ease.out(u) * 0.35 + u * 0.65;
      all.forEach((a, i) => {
        const { p } = a,
          walks = t < DOWN,
          // In step, but for one of them.
          bow = i === 0 ? hump((t - LATE) / 0.62) : hump((t - NOD - 0.05 * i) / (UP - NOD)),
          deep = i === 2 ? 1.25 : 1,
          laughs = sour > 0 && i !== 1 && t > HIT + 0.2,
          hop = walks
            ? Math.abs(Math.sin(u * Math.PI * 4 + i * 0.9)) * 0.13
            : laughs
              ? 0.05 * Math.abs(Math.sin(t * 17 + i))
              : 0;
        p.dangle = 0;
        p.walk = walks ? u * 4 + i * 0.29 : -1;
        p.yaw.to = walks ? 0.5 : laughs ? (i ? -0.45 : 0.45) : 0;
        p.nod.to = bow * 0.62 * deep;
        p.headNod.to = bow * 0.34 * deep + (sour && i === 1 ? 0.12 : 0);
        p.headTurn.to = i === 0 && t > NOD + 0.2 && t < LATE ? 0.75 * smooth(NOD + 0.2, NOD + 0.45, t) : 0;
        p.lean.to = i === 0 ? 0.05 * Math.sin(t * 3) : 0;
        p.squash.to = 1 - 0.06 * bow;
        // One arm across the stomach, the other one out: that is how it is done.
        const out = 0.95 + 0.3 * bow;
        if (walks) a.hands(0.92, -0.28 + 0.18 * Math.sin(u * Math.PI * 8 + i));
        else if (bow > 0.06) {
          a.hand(0, 0.08, -0.12, 0.7);
          a.hand(1, out, 0.05 - 0.2 * bow);
          for (let k = 2; k < p.arms.length; k++) a.hand(k, out, -0.35);
        } else if (sour && i === 1) a.hands(0.82, -0.42);
        else if (laughs) a.hands(0.5, 0.05 + 0.06 * Math.sin(t * 19 + i));
        else a.hands(0.9, -0.36);
        a.feel(
          i === 1 && sour
            ? t < HIT + 0.42
              ? 'oops'
              : 'angry'
            : laughs
              ? 'laugh'
              : bow > 0.25
                ? 'shut'
                : i === 0 && t > LATE - 0.1 && t < LATE + 0.7
                  ? 'oops'
                  : i === 1
                    ? 'angry'
                    : 'smug',
        );
        p.gaze.set(
          laughs ? (i ? -0.7 : 0.7) : i === 0 && t > NOD && t < LATE ? 0.8 : 0,
          sour && i === 1 ? 0.06 : -0.1,
          1,
        );
        a.put(lerp(X[i]! - 6.1, X[i]!, go), a.floor + hop, dt);
      });
      for (const g of gifts) {
        const k = (t - g.t) / g.T,
          to = g.to();
        g.o.visible = k > 0 && (k < 1 || g.rest !== null);
        if (!g.o.visible) continue;
        const q = clamp(k);
        g.o.position.lerpVectors(g.from, to, q);
        g.o.position.y += Math.sin(q * Math.PI) * 1.5;
        g.o.rotation.z = q < 1 ? g.spin * (q - 1) + (g.rest ?? 0) : g.rest!;
      }
      const x = lerp(-3.4, 0, ease.io(clamp(t / DOWN)));
      return [x, mid.floor + 0.35, lerp(2.1, 3.05, smooth(0.3, DOWN + 0.2, t))];
    },
    // (And that is the last one sees of the evening.)
    face: () => [mid.x, mid.y + tall(mid) * 0.18, 0.78],
    dispose() {
      for (const a of all) a.dispose();
      for (const g of gifts) g.o.removeFromParent();
    },
  };
}
