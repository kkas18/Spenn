import { Dice } from '../src/core/math';
import type { Actor, Ev, Mode, Thing } from '../src/sim/types';
import { shut } from '../src/sim/floor';
import { TRAP } from '../src/sim/place';
import type { WishId } from '../src/sim/tour';
import { dummy, waves } from '../src/sim/tricks';
import { tie } from '../src/sim/place';
import { EYE, FOOD, World } from '../src/sim/world';

/** A stand-in for somebody at the slingshot. `think` is the time it takes to
 *  find a target and drag, `miss` how far off the sight tends to be (metres),
 *  `wise` how often it thinks of where the one it hits will fly, or goes for
 *  the rope of those that are tough, `trim` how much of a gust it makes up for,
 *  `twig` how often it remembers that dolls are of wood, and only their threads are any good, sees which of the shadows is the real
 *  one, and sees through a trick at once. */
export interface Hand {
  think: number;
  miss: number;
  lead: number;
  wise: number;
  trim: number;
  twig: number;
}
export const HANDS = {
  child: { think: 1.55, miss: 1.25, lead: 0, wise: 0, trim: 0.3, twig: 0.7 },
  casual: { think: 0.92, miss: 0.85, lead: 0.4, wise: 0.25, trim: 0.7, twig: 0.9 },
  keen: { think: 0.62, miss: 0.5, lead: 0.8, wise: 0.8, trim: 0.92, twig: 1 },
  /** Takes the time of the casual one, and hits where it looks. */ sure: {
    think: 0.92,
    miss: 0.4,
    lead: 0.4,
    wise: 0.25,
    trim: 0.7,
    twig: 0.9,
  },
  /** Throws as fast as it can, and hopes for the best. */ hasty: {
    think: 0.34,
    miss: 1.25,
    lead: 0,
    wise: 0,
    trim: 0.3,
    twig: 0.7,
  },
} satisfies Record<string, Hand>;

/** So much of the time between two shots the finger is on the glass; the rest goes to looking and to getting there. */
const DOWN = 0.6;

export class Bot {
  private wait = 0.6;
  private aimT = 0;
  private goal: Actor | null = null;
  private off: [number, number] = [0, 0];
  private plan: [number, number] = [0, 0];
  private cut = false;
  private d: Dice;
  /** With the lamp on a shadow: how long until it is there, until it looks up again, and which of them it takes for the real one. */ private lamp =
    { find: 0, look: 0, who: null as { x: number; y: number; gone?: number } | null };
  /** On its way to the lever, on tour where there is one, or to a sandbag. */ private pull: Thing | null = null;
  /** What it is after, besides sending them off. */ wish: WishId | null = null;
  constructor(
    private hand: Hand,
    seed: number,
  ) {
    this.d = new Dice(seed + 5);
  }
  /** The lever, if it is worth a shot: somebody stands where the floor will be gone, or is about to. (Or a sandbag with somebody under it, if that is the wish.) */
  private lever(w: World): Thing | null {
    if (this.wish === 'bag')
      return (
        w.things.find(
          (t) =>
            t.kind === 'sekk' &&
            t.state === 'rest' &&
            t.r > 0 &&
            w.actors.some(
              (a) => !a.ko && w.solid(a) && Math.abs(a.x - t.x) < 0.45 && a.z < 0.5 && a.z > -1.2 && a.y < 5,
            ),
        ) ?? null
      );
    if (!w.act.twist.includes('hatch') || w.hatch.open > 0 || w.hatch.rest > 0.4) return null;
    const n = w.actors.filter((a) => {
      const x = Math.abs(a.x - w.buns.x);
      return (
        !a.ko &&
        ((a.phase === 'grab' && a.t < 0.2) ||
          (a.phase === 'run' && x < TRAP.x + 1.5 && a.z > -1.5) ||
          (a.phase === 'hop' && x < TRAP.x + 1 && a.z > -1))
      );
    }).length;
    return n && this.d.chance(n > 1 || this.wish === 'trap' ? 0.95 * this.hand.twig : 0.7 * this.hand.twig)
      ? (w.things.find((t) => t.kind === 'spak') ?? null)
      : null;
  }
  /** What it has made up its mind about: is it taken in by this one? */
  private taken = new Map<number, boolean>();
  private falls(a: Actor): boolean {
    let q = this.taken.get(a.id);
    if (q === undefined) this.taken.set(a.id, (q = !this.d.chance(this.hand.twig ** 2 * 0.85)));
    return q;
  }
  /** Somebody it would not think of throwing at: cardboard, the dead, and those who have surrendered; if it sees what they are. */
  private lets(a: Actor): boolean {
    if (dummy(a)) return !this.falls(a);
    if (a.ko) return true;
    if (a.ruse?.now === 'dead' && !a.ruse.out) return this.falls(a);
    return a.ruse?.kind === 'truce' && waves(a) && !this.falls(a);
  }
  /** Who matters most: those nearest the buns, and a boss who is on his way to them. */
  private worst(w: World): Actor | null {
    let b: Actor | null = null,
      bs = -Infinity;
    for (const a of w.actors) {
      if ((!w.solid(a) && a.phase !== 'shade') || this.lets(a) || a.y > 9.3 || a.frozen > 0.8 || w.behind(a)) continue;
      // (And whoever wants the King to lose his breath leaves him alone until he takes one.)
      if (
        this.wish === 'gulps' &&
        a.kind === 'kong' &&
        !w.tally.gulps &&
        a.gag !== 'inhale' &&
        !a.bun &&
        !(a.plot!.need > 0)
      )
        continue;
      const s =
        // (Whoever wants to see them go down the hatch lets them come.)
        (this.wish === 'trap' && !a.bun && a.y - a.foot < 0.2 && w.hatch.rest < 1 ? -45 : 0) +
        // (One that is back with a bun is in no hurry; those who are on their way to the others are.)
        (a.loot ? 12 : a.bun ? 30 : 0) +
        (a.phase === 'run' || a.phase === 'grab' || a.phase === 'hop' ? 20 : 0) +
        (a.phase === 'dive' ? 24 : 0) -
        // (Over the floor: how far they have come. In a tower it is the lowest one that counts.)
        (a.stroll
          ? 7 - a.stroll.leg * 2.2
          : a.phase === 'shoulders'
            ? 9
            : a.phase === 'creep' || a.phase === 'swoon'
              ? 0.5 + Math.abs(a.x) * 1.3
              : a.y) +
        (shut(a) ? -2 : a.gag === 'boo' ? 8 : a.gag === 'sing' ? 12 : a.gag === 'breath' ? 6 : 0) +
        (a.gag === 'shield' ? -8 : 0) +
        (a.gag === 'puff' || a.gag === 'hold' ? 10 : a.gag === 'inhale' ? 14 : 0) +
        (a.plot && a.plot.need > 0 && (a.plot.now === 'swing' || a.plot.now === 'sweep') ? 22 : 0) +
        (a.phase === 'dangle' ? 16 : 0) +
        (a.phase === 'bare' ? 14 : 0) +
        (a.phase !== 'shade'
          ? 0
          : w.mode === 'lett'
            ? -99
            : a.plot!.now === 'creep' || a.plot!.now === 'snatch'
              ? 24
              : 6) +
        (a.doll ? (a.doll.job === 'down' || a.doll.job === 'take' ? 24 : 7) : 0) +
        this.d.f(1.5);
      if (s > bs) {
        bs = s;
        b = a;
      }
    }
    return b;
  }
  /** At which side of it, so that it flies into somebody; or at the rope above it. */
  private scheme(w: World, g: Actor): void {
    this.plan = [0, 0];
    this.cut = false;
    if (g.doll) {
      this.cut = w.show <= 0 && this.d.chance(this.hand.twig);
      return;
    }
    if (this.wish !== 'rope' && (this.hand.wise <= 0 || !this.d.chance(this.hand.wise))) return;
    if (w.show > 0 || g.ko) return;
    const kg = FOOD[w.next].kg,
      on = g.rope ? w.actors.filter((o) => o.rope === g.rope).length : 0;
    if (
      g.rope &&
      !g.boss &&
      g.phase === 'hang' &&
      g.y < 8 &&
      (this.wish === 'rope' || ((on > 1 || g.hp > 1) && this.d.chance(0.5)))
    ) {
      this.cut = true;
      return;
    }
    if (g.hp > 1 || g.pan || g.boss) return;
    for (const [x, y] of [
      [0, 0],
      [-0.6, 0],
      [0.6, 0],
      [-0.5, -0.5],
      [0.5, -0.5],
    ] as const)
      if (w.course(g, x, y, kg).to) {
        this.plan = [x * g.rx, y * g.ry];
        return;
      }
  }
  /** A shadow: there is no use in throwing at it, but the lamp can be held on it. It takes a while to get there, and the hand gets steadier. */
  private light(w: World, g: Actor, dt: number): void {
    const L = this.lamp,
      p = g.plot!,
      all = p.twins.filter((q) => q.gone <= 0);
    if (w.mode === 'lett') {
      w.aim.on = false;
      return;
    }
    if (!L.who || (L.who !== g && (L.who.gone ?? 0) > 0)) {
      L.who = all.length && !this.d.chance(this.hand.twig) ? this.d.pick(all) : g;
      L.find = this.hand.think * this.d.f(0.7, 1.1);
      const a = this.d.f(6.28),
        r = this.hand.miss * Math.sqrt(this.d.f());
      this.off = [Math.cos(a) * r, Math.sin(a) * r];
    }
    w.aim.on = true;
    if ((L.find -= dt) > 0) return;
    const k = Math.exp(-dt * 1.4);
    this.off = [this.off[0] * k, this.off[1] * k];
    const s = EYE.z / (EYE.z - g.z);
    w.aim.x = L.who.x * s + this.off[0];
    w.aim.y = EYE.y + (L.who.y - EYE.y) * s + this.off[1];
  }
  step(w: World, dt: number): void {
    if (w.state !== 'play') return;
    this.wait -= dt * (w.show > 0 ? 3 : 1);
    const g0 = this.goal;
    // (Like anybody else it keeps its eye on whoever it has just hit, until he is gone.)
    if (g0 && (g0.id < 0 || (!w.solid(g0) && g0.phase !== 'shade') || (!g0.ko && this.lets(g0)))) this.goal = null;
    if (this.lamp.who && this.goal && this.goal.phase !== 'shade') {
      this.lamp.who = null;
      this.goal = null;
      this.wait = Math.max(this.wait, 0.25 + 0.2 * this.hand.think);
    } // there he is!
    if (this.goal?.phase === 'shade' && (this.lamp.look -= dt) < 0) {
      const b = this.worst(w);
      if (b !== this.goal) {
        this.goal = b;
        this.aimT = 0;
        this.lamp.who = null;
      }
      this.lamp.look = 0.6;
    }
    if (!this.goal && !this.pull && w.show <= 0) {
      this.pull = this.lever(w);
      if (this.pull) {
        const a = this.d.f(6.28),
          r = this.hand.miss * 0.6 * Math.sqrt(this.d.f());
        this.off = [Math.cos(a) * r, Math.sin(a) * r];
        this.aimT = 0;
      }
    }
    if (this.pull) {
      const { x, y, z } = this.pull,
        s = EYE.z / (EYE.z - z);
      w.aim.on = this.wait < DOWN * this.hand.think;
      w.aim.x = x * s + this.off[0];
      w.aim.y = EYE.y + (y - EYE.y) * s + this.off[1];
      this.aimT += dt;
      if (this.wait <= 0 && this.aimT > 0.12 && w.reload < 0.2) {
        w.release();
        this.wait = this.hand.think * this.d.f(0.8, 1.25);
        this.pull = null;
      }
      return;
    }
    if (!this.goal) {
      this.goal = this.worst(w);
      this.aimT = 0;
      const blind = this.goal && w.dark && !w.lights(this.goal) ? 1.35 : 1,
        a = this.d.f(6.28),
        r = this.hand.miss * blind * Math.sqrt(this.d.f());
      if (blind > 1) this.wait += 0.12; // in the dark there are only the eyes to go by
      this.off = [Math.cos(a) * r, Math.sin(a) * r];
      if (this.goal) this.scheme(w, this.goal);
    }
    const g = this.goal;
    if (g?.phase === 'shade') {
      this.light(w, g, dt);
      return;
    }
    w.aim.on = !!g && (this.wait < DOWN * this.hand.think || w.show > 0);
    if (!g) return;
    this.aimT += dt;
    const t = 0.42 * this.hand.lead,
      s = EYE.z / (EYE.z - g.z);
    let x = g.x + g.vx * t + this.plan[0] * 1.5,
      y = g.y + Math.max(-3, g.vy * t) + this.plan[1] * 1.5;
    if (this.cut && g.rope) {
      const R = g.rope,
        th = R.th + R.om * t,
        above = w.actors.reduce((m, o) => (o.rope === R ? Math.max(m, o.off) : m), 0);
      y = tie(R) - Math.cos(th) * (R.len - above) + (g.doll ? Math.min(0.7, R.len * 0.6) : 0.8);
      x = R.ax + Math.tan(th) * (tie(R) - y);
    }
    w.aim.x = x * s + this.off[0] * (this.cut ? 0.5 : 1) - (w.sight.x - w.aim.x) * this.hand.trim;
    w.aim.y = EYE.y + (y - EYE.y) * s + this.off[1] * (this.cut ? 0.5 : 1);
    // It holds on until there is something in the sling, as anybody would.
    if (this.wait <= 0 && this.aimT > 0.12 && w.reload < 0.2) {
      w.release();
      this.wait = this.hand.think * this.d.f(0.8, 1.25);
      this.goal = null;
    }
  }
}

export interface Played {
  act: number;
  /** `lost`: so many buns of this act's own; one that is won back from the act before does not hide that. */
  acts: { n: number; secs: number; lost: number; score: number }[];
  w: World;
  events: Record<string, number>;
  stuck: string | null;
}
/** Plays a whole run (or up to `max` acts, and on tour as many as there are); `w`: another evening than the ordinary one of this seed;
 *  `dare`: how often it asks for a harder act; `wish`: what it is after on tour. */
export function play(
  seed: number,
  hand: Hand,
  mode: Mode = 'vanlig',
  max = 30,
  watch?: (w: World, e: Ev[]) => void,
  w = new World(seed, mode),
  dare = 0,
  wish: WishId | null = null,
): Played {
  const bot = new Bot(hand, seed),
    out: Played = { act: 0, acts: [], w, events: {}, stuck: null },
    d = new Dice(seed + 77);
  bot.wish = wish;
  for (let n = 1; n <= max; n++) {
    const plate = w.plate - w.tally.nabbed,
      score = w.score;
    w.begin(n);
    let t = 0;
    while (w.state === 'play') {
      bot.step(w, 1 / 60);
      w.update((1 / 60) * w.calm); // as in main.ts
      t += 1 / 60;
      const e = w.drain();
      for (const x of e) out.events[x.t] = (out.events[x.t] ?? 0) + 1;
      watch?.(w, e);
      for (const a of w.actors)
        if (![a.x, a.y, a.z, a.angle, a.vx, a.vy].every(Number.isFinite)) {
          out.stuck = `act ${n}: ${a.kind} is nowhere (${a.phase})`;
          return out;
        }
      if (t > 240) {
        out.stuck = `act ${n}: still going after 240 s (${w.actors.map((a) => a.kind + ':' + a.phase).join(' ')})`;
        return out;
      }
    }
    out.act = n;
    out.acts.push({ n, secs: t, lost: plate + w.tally.nabbed - w.plate, score: w.score - score });
    // Between two acts the same happens as in the game (main.ts, offer and open): what is lost there has to be lost here.
    if (w.state === 'over' || w.last) break;
    const o = w.offer();
    w.idle();
    w.act.n = n;
    if (o.length) w.take(d.pick(o));
    if (dare > 0 && w.daresFor(n + 1) && d.chance(dare)) w.dared = true;
    w.idle();
    w.act.n = n + 1;
    w.drain();
  }
  return out;
}
