import * as THREE from 'three';
import { clamp, ease, fx, hump, lerp, smooth } from '../core/math';
import { K } from '../gfx/bits';
import { type House, Player, type Turn } from './forestage';
import { propMesh } from './food';
import type { Title } from './title';

/** Before the lights go up on the menu for the first time, the house is dark, and the lamp finds something it was not meant to.
 *  It is over in three seconds, there is another one the next time, and a touch is enough to get on with it. */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V();
/** The boot page has gone by then. */
const FROM = -0.4;

/** On his toes towards the buns. They are his, almost. */
function thief(h: House, sign: Title): Turn {
  const Z = 2.5,
    a = new Player(h, 'lodden', 0, Z),
    { p } = a,
    f = a.floor,
    AT = 1.22,
    IN = 0.12,
    STEP = 0.21,
    N = 4,
    HUSH = IN + N * STEP + 0.08,
    GRAB = HUSH + 0.52,
    BONK = GRAB + 0.42,
    end = BONK + 0.95,
    /** How high it is from the middle of the sign down to its lower edge. */ LOW = 0.5;
  return {
    from: FROM,
    end,
    lights: true,
    cues: [
      [0.02, () => h.snd.make('on', { gain: 0.6 })],
      ...Array.from({ length: N }, (_, i): [number, () => void] => [
        IN + (i + 0.9) * STEP,
        () => h.snd.make('tip', { x: a.x, gain: 0.6, rate: 1 + 0.05 * i, gap: 0 }),
      ]),
      [HUSH, () => h.snd.say('lodden', 'giggle', a.x, 0.8)],
      [GRAB + 0.04, () => h.snd.say('lodden', 'wow', a.x, 0.7)],
      [GRAB + 0.12, () => h.snd.make('down', { gain: 0.5, rate: 1.7 })],
      [
        BONK,
        () => {
          h.snd.play('metal', { x: a.x, gain: 1 });
          h.snd.make('clonk', { gain: 1, gap: 0 });
          h.bang(0.75);
          h.bits.stars(v.set(a.x, 1.5, Z + 0.5), 11, 5.5, 0.17);
          h.bits.dust(v.set(a.x, 0.06, Z), 0.9, 9, 0.24, 3);
          p.jig.kick(14);
        },
      ],
      [BONK + 0.16, () => h.snd.say('lodden', 'ouch', a.x, 0.9)],
      [BONK + 0.3, () => h.snd.make('crowdlaugh', { gain: 0.6 })],
      [
        end - 0.06,
        () => {
          h.snd.make('crank', { gain: 0.6, gap: 0 });
          sign.show(true);
        },
      ],
      [
        end + 0.06,
        () => {
          h.snd.make('boing', { x: a.x, gain: 0.8, gap: 0 });
          p.squash.kick(9);
        },
      ],
      [end + 0.26, () => h.snd.make('pop', { x: a.x, gain: 0.7, rate: 0.7, gap: 0 })],
    ],
    at(t, dt) {
      const k = clamp((t - IN) / (N * STEP)),
        s = k * N,
        on = Math.floor(s) + ease.io(((s % 1) - 0.25) / 0.6),
        walking = k > 0 && k < 1,
        reach = ease.io((t - GRAB) / 0.24),
        b = t - BONK,
        flat =
          b < 0
            ? 0
            : (1 - ease.out((t - end - 0.02) / 0.12)) *
              (0.6 * ease.out(b / 0.09) - 0.09 * Math.exp(-b * 7) * Math.sin(b * 34)),
        x = lerp(4.2, AT, on / N) - 0.12 * reach,
        gone = Math.max(0, t - end - 0.26);
      a.flat = flat;
      p.walk = walking ? on / 2 : -1;
      p.dangle = 0;
      p.yaw.to = k < 1 ? -0.75 : reach > 0.1 && b < 0 ? -0.5 : 0;
      p.lean.to = walking ? -0.12 : 0.1 * reach * (b < 0 ? 1 : 0);
      p.nod.to = walking ? 0.16 : 0;
      p.headTurn.to = 0;
      p.headTilt.to = b > 0 ? 0.24 * Math.sin(b * 9) : 0;
      p.tremble = 0;
      if (b > 0) {
        // (One hand still thinks that there may be a bun in it.)
        a.hand(0, 1.15, -0.25 + 0.05 * Math.sin(t * 23));
        a.hand(1, 1.15, 0.35 + 0.22 * Math.sin(t * 11));
      } else if (reach > 0) {
        a.hand(1, lerp(0.7, 1.0, reach), lerp(0.1, 0.42, reach) + 0.05 * Math.sin(t * 26), 0.4);
        a.hand(0, 0.78, -0.2, 0.3);
      } else if (k >= 1) {
        // Hush. It is only you and me.
        a.hand(0, 0.08, 0.2, 0.86);
        a.hand(1, 0.8, -0.2, 0.3);
      } else a.hands(0.5, 0.18 + 0.1 * Math.sin(s * Math.PI), 0.55);
      a.feel(b > 0 ? (gone ? 'scream' : t > end ? 'dazed' : 'dizzy') : reach > 0 ? 'tease' : k >= 1 ? 'sly' : 'smug');
      p.gaze.set(k < 1 || (reach > 0 && b < 0) ? -0.6 : 0, reach > 0 && b < 0 ? -0.35 : 0, 1);
      a.put(x, f + 0.09 * hump(s % 1) * (walking ? 1 : 0) - 16 * gone * gone, dt);
      p.group.visible = gone < 0.4;
      // The sign: let go of somewhere up in the loft, and down on the first head it meets.
      if (t < end - 0.06) {
        const top = f + ((p.ex.top ?? 0.75) + 0.06) * p.size,
          rest = (0.03 + top * (1 - flat) + LOW - sign.y) / 6.5;
        sign.hold(b < 0 ? lerp(1, rest, ease.in((b + 0.4) / 0.4)) : rest);
      }
      return [lerp(0.55, 0.35, smooth(BONK, BONK + 0.2, t)), f + 0.25, lerp(1.9, 2.35, ease.back(b / 0.25))];
    },
    face: () => [0, 0, 0],
    dispose: () => a.dispose(),
  };
}

/** One letter at a time. The last one has somebody on it. */
function letters(h: House, sign: Title): Turn {
  const a = new Player(h, 'prikk', 0, 2.5),
    { p } = a,
    AT = [0.14, 0.42, 0.7, 0.98],
    LAST = 2.0,
    end = 2.75;
  sign.hold(0);
  for (let i = 0; i < 5; i++) sign.lift(i, 7);
  return {
    from: FROM,
    end,
    lights: true,
    cues: [
      [0.02, () => h.snd.make('on', { gain: 0.6 })],
      ...AT.map((t, i): [number, () => void] => [
        t + 0.2,
        () => {
          h.snd.make('ding', { x: sign.place(i).x, gain: 0.5, rate: [1, 1.122, 1.26, 1.335][i]!, gap: 0 });
          sign.nudge(i, 1.1);
        },
      ]),
      [1.42, () => h.snd.make('cricket', { gain: 0.6 })],
      [LAST - 0.02, () => h.snd.make('crank', { x: 2.4, gain: 0.7, gap: 0 })],
      [LAST + 0.1, () => h.snd.say('prikk', 'whee', 2.4, 0.9)],
      [
        LAST + 0.5,
        () => {
          h.snd.make('clonk', { x: 2.4, gain: 0.8, gap: 0 });
          h.snd.make('ding', { x: 2.4, gain: 0.5, rate: 1.498, gap: 0 });
          sign.nudge(4, 2.2);
          p.squash.kick(-6);
          h.bang(0.2);
        },
      ],
      [end - 0.02, () => h.snd.make('boing', { x: 2.4, gain: 0.8, gap: 0 })],
      [end, () => h.snd.say('prikk', 'laugh', 2.2, 0.8)],
      [end + 0.02, () => sign.show(true)],
    ],
    at(t, dt) {
      AT.forEach((q, i) => sign.lift(i, 7 * (1 - ease.back((t - q) / 0.26))));
      // Jerk by jerk, as far as it goes; and the rest of the way by itself.
      const w = clamp((t - LAST) / 0.5),
        jerks =
          w < 0.8 ? (0.62 * (Math.floor(w * 5) + ease.out((w * 5) % 1))) / 4 : 0.62 + 0.38 * ease.in((w - 0.8) / 0.2);
      sign.lift(4, 7 * (1 - jerks));
      const s = sign.place(4),
        up = Math.max(0, t - end);
      p.dangle = up ? 1 : 0;
      p.walk = -1;
      p.wag = 1;
      p.lean.to = 0.08 * Math.sin(t * 5);
      p.headTilt.to = 0.2 * Math.sin(t * 6);
      a.hand(0, 0.62, 0.9 + 0.18 * Math.sin(t * 17), 0.2);
      a.hand(1, up ? 0.62 : 0.5, up ? 0.9 : -0.32, 0.25);
      p.legs.forEach(
        (l, i) =>
          (p.footing[i] = up
            ? null
            : (p.footing[i] ?? V()).set(l.s * 0.3, l.at.y - 0.18 + 0.08 * Math.sin(t * 8 + i * 2.4), 0.55)),
      );
      a.feel(up ? 'scream' : w >= 1 ? 'laugh' : 'glad');
      p.gaze.set(-0.2, -0.2, 1);
      a.put(s.x, s.y + 0.34 * p.size + 15 * up + 5 * up * up, dt);
      p.group.visible = t > LAST && up < 0.42;
      // The lamp goes along with them; and stands there, and waits.
      const i = AT.findIndex((q) => t < q + 0.24),
        [x, y] = i < 0 ? [sign.place(4).x, sign.y] : [sign.place(i).x, sign.y];
      return [
        x,
        y + (w > 0 ? 0.35 : 0),
        w >= 1 ? lerp(1.35, 1.7, ease.back((t - LAST - 0.5) / 0.2)) : i < 0 ? 1.12 + 0.05 * Math.sin(t * 9) : 0.95,
      ];
    },
    face: () => [0, 0, 0],
    dispose() {
      for (let i = 0; i < 5; i++) sign.lift(i, 0);
      a.dispose();
    },
  };
}

/** With his back to us, and his mouth full. */
function caught(h: House, sign: Title): Turn {
  const a = new Player(h, 'klump', 0, 1.9),
    { p } = a,
    f = a.floor + 0.3,
    bun = propMesh('bolle'),
    SEEN = 1.0,
    TURN = 1.28,
    HIDE = 1.72,
    HUM = 1.95,
    BURP = 2.5,
    end = 2.95;
  bun.scale.setScalar(0.95);
  h.scene.add(bun);
  sign.hold(1);
  const bite = (): void => {
    h.snd.make('munch', { gain: 0.8, gap: 0 });
    h.bits.crumbs(v.set(0.2, f + 0.5, 2.6), 7, ['#e8a85a', '#c97a34', '#ffe3a6'], 0.6, 0.06);
    p.squash.kick(-3);
  };
  return {
    from: FROM,
    end,
    lights: true,
    cues: [
      [0.02, () => h.snd.make('on', { gain: 0.6 })],
      [0.24, bite],
      [0.56, bite],
      [SEEN, () => h.snd.make('squeak', { gain: 0.5, rate: 0.8 })],
      [TURN, () => h.snd.say('klump', 'uhoh', 0, 0.9)],
      [HIDE, () => h.snd.make('rustle', { gain: 0.5 })],
      [HUM, () => h.snd.make('whistle', { gain: 0.6 })],
      ...[0, 0.18, 0.36].map((d): [number, () => void] => [
        HUM + d,
        () =>
          h.bits.add(K.tone, a.x + 0.5, f + 0.75, 2.6, 0.7, 0.9, 0, 0.17, 1.0, fx.pick(['#ffe27a', '#bfe9ff']), {
            grow: 1.4,
            turn: fx.f(-0.3, 0.3),
          }),
      ]),
      [
        BURP,
        () => {
          h.snd.burp('klump', 'burp', { gain: 0.8, rate: 1.35 });
          h.bits.puff(v.set(0.5, f + 0.5, 2.7), 4, '#e9ffb8', 0.13, 0.7, { up: 1.1, life: 0.7, alpha: 0.85 });
          p.squash.kick(-6);
          p.jig.kick(6);
        },
      ],
      [BURP + 0.2, () => h.snd.make('crowdlaugh', { gain: 0.6 })],
      [
        end,
        () => {
          sign.show(true);
          h.snd.play('whoosh', { gain: 0.8, rate: 1.1 });
          h.snd.say('klump', 'fall', 0, 0.7);
          h.bits.dust(v.set(0, 0.08, 2.2), 0.8, 8, 0.22, 3);
        },
      ],
    ],
    at(t, dt) {
      const turn = t - TURN,
        hid = ease.io((t - HIDE) / 0.2),
        run = Math.max(0, t - end),
        b = t - BURP,
        chew = t < SEEN && t > 0.2;
      // He is turned as a sheet of paper is: thin for a moment.
      p.back = turn < 0.07;
      a.thin = turn > 0 && turn < 0.14 ? 1 - 0.9 * hump(turn / 0.14) : 1;
      p.walk = run ? run * 7 : -1;
      p.dangle = 0;
      p.squash.to = 1 + (chew ? 0.05 * Math.sin(t * 24) : 0);
      p.lean.to = run ? 0.3 : 0;
      p.yaw.to = run ? 0.8 : hid > 0.5 && b < 0 ? 0.3 : 0;
      p.headTilt.to = hid > 0.5 && b < 0 ? 0.12 * Math.sin(t * 12) : 0;
      const hold = (x: number, y: number, z: number): void => {
        a.hand(0, x, y, z);
        const m = p.arms[0]!;
        bun.position.set(a.x + m.s * x * p.size, a.y + (y + 0.12) * p.size, a.z + z);
        bun.rotation.set(0.42, 0, 0.1 * Math.sin(t * 9), 'ZXY');
      };
      if (chew || turn < 0.07) hold(0.3, 0.35 + 0.05 * Math.sin(t * 24), -0.5);
      else hold(lerp(0.85, 0.5, hid), lerp(0.35, -0.3, hid), lerp(0.7, -0.7, hid));
      bun.visible = turn >= 0.07 && hid < 0.7;
      a.hand(1, run ? 0.9 : 0.8, run ? 0.5 : -0.3 + (chew ? 0.5 : 0), 0.3);
      a.feel(
        run
          ? 'scared'
          : b > 0 && b < 0.24
            ? 'scream'
            : b >= 0.24
              ? 'oops'
              : hid > 0.6
                ? t > HUM
                  ? 'blow'
                  : 'grin'
                : 'scared',
      );
      p.gaze.set(hid > 0.6 && b < 0 ? 0.7 : 0, hid > 0.6 && b < 0 ? 0.5 : 0, 1);
      a.put(13 * run * run + 3 * run, f + (run ? 0.12 * Math.abs(Math.sin(run * 22)) : 0), dt);
      p.group.visible = a.x < 4.4;
      return [0.1 * Math.sin(t * 2), f + 0.35, lerp(1.75, 2.05, ease.back((t - SEEN) / 0.2))];
    },
    face: () => [0, 0, 0],
    dispose() {
      bun.removeFromParent();
      a.dispose();
    },
  };
}

const ALL = [thief, letters, caught];
export const JOKES = ALL.length;
export const prelude = (h: House, sign: Title, n: number): Turn => ALL[n % JOKES]!(h, sign);
