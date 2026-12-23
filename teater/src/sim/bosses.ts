import { clamp, lerp } from '../core/math';
import type { Creature } from '../actors/models';
import { TOP } from './place';
import type { Actor, Mode, Move, Plot } from './types';
import type { World } from './world';

/** The one who comes every fifth act. Each has a number of its own, and each
 *  has to be beaten in its own way. In Lett the king is the one he always was. */
export const BOSSES = ['kong'] as const;
export type Boss = (typeof BOSSES)[number];
export const isBoss = (n: number): boolean => n % 5 === 0;
/** Who it is this time. */
export const bossOf = (n: number): Boss => BOSSES[(n / 5 - 1) % BOSSES.length]!;
export const boss = (k: Creature): k is Boss => (BOSSES as readonly Creature[]).includes(k);
/** What they take before they are beaten: more every time round. */
export function strength(n: number, mode: Mode): number { const more = Math.max(0, n / 5 - 1); return mode === 'lett' ? 9 + 5 * more : 26 + 7 * more; }
/** How many times all of them have been round before. */
const round = (w: World): number => Math.max(0, Math.floor((w.act.n / 5 - 1) / BOSSES.length));
/** Points for each hit. */
export const WORTH: Record<Mode, number> = { vanlig: 14, lett: 20 };

const plot = (now: Move, T = 0): Plot => ({ now, t: 0, T, need: 0, n: 0, x: 0, y: 0, z: 0, over: false });
/** Comes on. */
export function cast(w: World, a: Actor): void { a.plot = plot('greet'); if (w.mode === 'lett') a.plot.now = 'plain'; }
function go(a: Actor, now: Move, T: number, need = 0): Plot { const p = a.plot!; p.now = now; p.t = 0; p.T = T; p.need = need; p.over = false; return p; }

// ------------------------------------------------------------ Kong Rap

/** His height on the swing; how long he takes a run-up, how many hits stop him, how long the way down and up again takes;
 *  how long he shows off a bun before he eats it, and how many hits make him drop it; and when he has had enough and jumps down. */
const KONG = { high: 6.1, hurt: 5.7, run: 2.4, stop: 5, sweep: 1.5, gloat: 2.1, free: 5, down: 0.3 };

/** Greets the house as only he can, and nobody can stop him the first time. Then it is one thing after the other: he
 *  takes a deep breath and burps, or he takes a run-up on his swing and comes down for a bun. */
function kong(w: World, a: Actor, h: number): void {
  const p = a.plot!, R = a.rope, hurt = a.hp < a.max / 2, d = w.dice; p.t += h;
  switch (p.now) {
    case 'plain':                                                                                     // (Lett) b: he has not greeted yet, does so now, has done so
      if (a.b === 0) { if (a.y < 7.7 && !a.gag) { a.b = 1; breathe(w, a, 1.25); } return; }
      if (a.b === 1) { if (a.gag !== 'inhale' && a.gag !== 'burp') a.b = 2; else return; }
      if (a.gag || (a.a -= h) > 0 || a.y > 8.6) return;
      a.a = d.f(5, 7) * (hurt ? 0.75 : 1); breathe(w, a, 2.3); return;
    case 'greet':
      if (a.b === 0) { if (a.y < 7.7 && !a.gag) { a.b = 1; breathe(w, a, 1.25); } return; }
      if (a.gag !== 'inhale' && a.gag !== 'burp') { a.b = 2; go(a, 'rest', 0.9); } return;
    case 'rest':
      if (R) R.drive = 0.03; if (a.gag || p.t < p.T) return;
      if (a.hp <= a.max * KONG.down) { go(a, 'stomp', 0); a.a = d.f(4, 6); a.face = 'angry'; w.ev({ t: 'huff', id: a.id }); return; }
      if (p.n++ % 2 === 0 && w.plate > 0) { go(a, 'swing', KONG.run * (hurt ? 0.85 : 1) * 0.92 ** round(w), KONG.stop + Math.min(2, round(w))); a.side = d.sign(); if (R) { R.drive = 0.33; R.om += 0.45 * a.side; } w.setGag(a, 'swing', 99); a.face = 'laugh'; w.ev({ t: 'huff', id: a.id }); return; }
      go(a, 'breathe', 0); breathe(w, a, 1.7); return;
    case 'breathe': if (!a.gag) rest(w, a); return;
    case 'giddy': if (p.t > p.T) { a.gag = null; rest(w, a); } return;
    case 'swing':
      // Off he goes from where he stands still for a moment, out at the side.
      if (R && ((p.t > p.T && Math.abs(R.om) < 0.10 && Math.abs(a.x) > 0.7) || p.t > p.T + 2.2)) { p.now = 'sweep'; p.t = 0; p.T = KONG.sweep; p.x = a.x; p.y = a.y; p.z = a.z; p.over = false; a.gag = null; a.phase = 'swoop'; a.t = 0; a.side = a.x > 0 ? -1 : 1; a.face = 'scream'; w.ev({ t: 'sweep', id: a.id }); }
      return;
    case 'gloat':
      if (p.t < p.T) return; a.gag = null; w.eaten(a); w.setGag(a, 'yum', 0.9); a.face = 'glad'; rest(w, a); return;
    case 'stomp': if (a.phase === 'hang' || a.gag || (a.a -= h) > 0) return; a.a = d.f(5, 7); breathe(w, a, 1.7); return;
  }
}
const rest = (w: World, a: Actor): void => { go(a, 'rest', w.dice.f(1.3, 2.1) * (a.hp < a.max / 2 ? 0.7 : 1)); a.face = w.dice.pick(['angry', 'smug', 'laugh'] as const); };
function breathe(w: World, a: Actor, s: number): void { w.setGag(a, 'inhale', s); a.face = 'scream'; w.ev({ t: 'inhale', id: a.id }); }

/** Down from one side, past the table and up on the other. */
export function sweep(w: World, a: Actor, h: number): void {
  const p = a.plot!, R = a.rope!; p.t += h; const q = clamp(p.t / p.T), f = q * q * (3 - 2 * q) * Math.PI, low = a.foot + 0.16, x0 = a.x, y0 = a.y, z0 = a.z;
  a.x = R.ax + (p.x - R.ax) * Math.cos(f); a.y = lerp(p.y, low, Math.sin(f) ** 1.15); a.z = lerp(p.z, 0.62, Math.sin(f) ** 1.6); a.vx = (a.x - x0) / h; a.vy = (a.y - y0) / h; a.vz = (a.z - z0) / h;
  R.th = Math.atan2(a.x - R.ax, TOP - a.y); R.len = Math.hypot(a.x - R.ax, TOP - a.y) - w.grip(a); R.om = 0;
  if (!p.over && f > Math.PI * 0.47) { p.over = true; if (p.need > 0 && w.plate > 0 && w.show <= 0 && w.state === 'play') { w.plate--; a.bun = true; p.need = KONG.free; a.face = 'laugh'; w.ev({ t: 'grab', id: a.id }); } }
  if (q < 1) return; a.phase = 'hang'; a.t = 0; a.z = p.z; a.vz = 0; R.drive = 0.05; if (a.bun) { go(a, 'gloat', KONG.gloat, p.need); w.setGag(a, 'gloat', 99); a.face = 'laugh'; w.ev({ t: 'laugh', id: a.id }); } else { rest(w, a); a.face = 'angry'; }
}

/** How fast he lowers himself (metres a second; null: as everybody else does). */
export function lower(a: Actor): number | null {
  const p = a.plot; if (!p || p.now === 'plain' || p.now === 'greet') return null; if (p.now === 'stomp') return 6.5;
  return clamp((a.y - (a.hp < a.max / 2 ? KONG.hurt : KONG.high)) * 1.4, -1.5, 1.3);
}
const stopped = (w: World, a: Actor): void => { w.please(0.05); w.points(a, 'brake', 0.2); w.ev({ t: 'brake', id: a.id }); };
/** Hit: what that does to what he is up to. */
export function struck(w: World, a: Actor, dmg: number, mouth: boolean): void {
  const p = a.plot!, k = mouth || dmg > 1 ? 2 : 1;
  if (a.gag === 'inhale' && a.b !== 1) { w.tally.gulps++; w.setGag(a, 'cough', 1.0); a.face = 'ouch'; a.a = 4; return; }
  if (a.hp <= 0) return;
  if (p.now === 'swing' && p.need > 0) {
    p.need -= k; p.t = Math.max(0, p.t - 0.3); if (a.rope) a.rope.om *= 0.6; if (p.need > 0) return;
    go(a, 'giddy', 2.1); if (a.rope) a.rope.drive = 0.04; w.setGag(a, 'giddy', 99); a.face = 'dizzy'; stopped(w, a); return;
  }
  if (a.phase === 'swoop' && !p.over && p.need > 0) { p.need -= k; if (p.need <= 0) { a.face = 'ouch'; stopped(w, a); } return; }
  if (a.bun && (p.need -= k) <= 0) { w.free(a); w.setGag(a, 'cough', 0.9); a.face = 'ouch'; rest(w, a); return; }
  if (a.phase === 'eat') a.t = Math.max(0, a.t - 0.35);
}
/** What they do of themselves, a step at a time. */
export function play(w: World, a: Actor, h: number): void { kong(w, a, h); }
