import { Dice } from '../src/core/math';
import type { Actor, Ev } from '../src/sim/types';
import { EYE, World } from '../src/sim/world';

/** A stand-in for somebody at the slingshot. `think` is the time it takes to
 *  find a target and drag, `miss` how far off the sight tends to be (metres). */
export interface Hand { think: number; miss: number; lead: number }
export const HANDS = {
  child: { think: 1.55, miss: 1.25, lead: 0 },
  casual: { think: 0.92, miss: 0.85, lead: 0.4 },
  keen: { think: 0.62, miss: 0.50, lead: 0.8 },
} satisfies Record<string, Hand>;

export class Bot {
  private wait = 0.6; private aimT = 0; private goal: Actor | null = null; private off: [number, number] = [0, 0]; private d: Dice;
  constructor(private hand: Hand, seed: number) { this.d = new Dice(seed + 5); }
  /** Who matters most: those nearest the buns. */
  private worst(w: World): Actor | null {
    let b: Actor | null = null, bs = -Infinity;
    for (const a of w.actors) {
      if (!w.solid(a) || a.ko || a.y > 9.3 || a.frozen > 0.8) continue;
      const s = (a.bun ? 30 : 0) + (a.phase === 'run' || a.phase === 'grab' || a.phase === 'hop' ? 20 : 0) + (a.phase === 'dive' ? 24 : 0) - a.y + (a.gag === 'shield' ? -8 : 0) + (a.gag === 'puff' || a.gag === 'hold' ? 10 : 0) + this.d.f(1.5);
      if (s > bs) { bs = s; b = a; }
    }
    return b;
  }
  step(w: World, dt: number): void {
    if (w.state !== 'play') return;
    this.wait -= dt * (w.show > 0 ? 3 : 1);
    if (this.goal && (this.goal.id < 0 || !w.solid(this.goal))) this.goal = null;
    if (!this.goal) { this.goal = this.worst(w); this.aimT = 0; const a = this.d.f(6.28), r = this.hand.miss * Math.sqrt(this.d.f()); this.off = [Math.cos(a) * r, Math.sin(a) * r]; }
    const g = this.goal; w.aim.on = !!g; if (!g) return;
    this.aimT += dt; const t = 0.42 * this.hand.lead, s = EYE.z / (EYE.z - g.z);
    w.aim.x = (g.x + g.vx * t) * s + this.off[0]; w.aim.y = EYE.y + (g.y + Math.max(-3, g.vy * t) - EYE.y) * s + this.off[1];
    if (this.wait <= 0 && this.aimT > 0.12) { w.release(); this.wait = this.hand.think * this.d.f(0.8, 1.25); this.goal = null; }
  }
}

export interface Played { act: number; acts: { n: number; secs: number; lost: number; score: number }[]; w: World; events: Record<string, number>; stuck: string | null }
/** Plays a whole run (or up to `max` acts); `w`: another evening than the ordinary one of this seed. */
export function play(seed: number, hand: Hand, mode: 'vanlig' | 'lett' = 'vanlig', max = 30, watch?: (w: World, e: Ev[]) => void, w = new World(seed, mode)): Played {
  const bot = new Bot(hand, seed), out: Played = { act: 0, acts: [], w, events: {}, stuck: null }, d = new Dice(seed + 77);
  for (let n = 1; n <= max; n++) {
    const plate = w.plate, score = w.score; w.begin(n); let t = 0;
    while (w.state === 'play') {
      bot.step(w, 1 / 60); w.update(1 / 60); t += 1 / 60; const e = w.drain(); for (const x of e) out.events[x.t] = (out.events[x.t] ?? 0) + 1; watch?.(w, e);
      for (const a of w.actors) if (![a.x, a.y, a.z, a.angle, a.vx, a.vy].every(Number.isFinite)) { out.stuck = `act ${n}: ${a.kind} is nowhere (${a.phase})`; return out; }
      if (t > 240) { out.stuck = `act ${n}: still going after 240 s (${w.actors.map((a) => a.kind + ':' + a.phase).join(' ')})`; return out; }
    }
    out.act = n; out.acts.push({ n, secs: t, lost: plate - w.plate, score: w.score - score });
    // Between two acts the same happens as in the game (main.ts, offer and open): what is lost there has to be lost here.
    if (w.state === 'over') break; const o = w.offer(); w.idle(); w.act.n = n; if (o.length) w.take(d.pick(o)); w.idle(); w.act.n = n + 1; w.drain();
  }
  return out;
}
