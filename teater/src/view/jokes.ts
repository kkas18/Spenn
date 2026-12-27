import * as THREE from 'three';
import { CAST } from '../actors/cast';
import type { Sound } from '../audio/sound';
import { EIGHTH, pace, SONG, TUNE } from '../audio/tune';
import { clamp, fx } from '../core/math';
import { type Bits, K } from '../gfx/bits';
import type { SetName } from '../gfx/sets';
import type { Actor, Ev, Mode } from '../sim/types';
import { BITES, HOP } from '../sim/thief';
import { dummy } from '../sim/tricks';
import type { World } from '../sim/world';
import { shout } from '../ui/text';
import { BURPS } from './gloat';

/** What is heard and said, and what flies about, when somebody up there is being silly or has something up his sleeve
 *  (sim/tricks.ts, view/tricks.ts); and the small talk when nothing goes on. */

/** What the theatre lends it. */
export interface Lent {
  readonly bits: Bits;
  readonly snd: Sound;
  look(p: THREE.Vector3, s?: number): void;
  /** A word drawn like in a comic, at a place or beside somebody. */
  cry(p: THREE.Vector3, text: string, hue?: number): void;
  beside(a: Actor, dx: number, text: string, hue?: number): void;
  /** Out of somebody's own mouth; and what he has said is taken away again. */
  talk(a: Actor, k: Parameters<typeof shout>[0]): void;
  unsay(a: Actor): void;
  please(k: number): void;
  /** His lips move (seconds); where they are; and what his teeth do to a bun. */ lips(a: Actor, s: number): void;
  mouth(a: Actor, out: THREE.Vector3): THREE.Vector3;
  crunch(a: Actor): void;
}
/** What a bush is made of, where it stands, and what it takes itself for. */
const LEAVES: Record<
  SetName,
  { k: number; c: string[]; wet: boolean; says: 'bush' | 'wave' | 'candy' | 'net' | 'stone' }
> = {
  natt: { k: K.leaf, c: ['#3cc49a', '#1f8f7a', '#bfe6a0', '#ffffff'], wet: false, says: 'bush' },
  skog: { k: K.leaf, c: ['#f0903a', '#c85a2a', '#ffc85a', '#ff4a5e'], wet: false, says: 'bush' },
  slott: { k: K.leaf, c: ['#4fa8a0', '#2f7484', '#ff9ab4', '#ffd0dc'], wet: false, says: 'bush' },
  hav: { k: K.drop, c: ['#5fd0ea', '#eafcff', '#2aa0d4', '#a9ecf8'], wet: true, says: 'wave' },
  godteri: { k: K.candy, c: ['#ffc4e2', '#ff8fc4', '#fff27a', '#5fc8e0'], wet: false, says: 'candy' },
  hall: { k: K.leaf, c: ['#5cc8a0', '#48b494', '#1f6f70', '#f0685f'], wet: false, says: 'bush' },
  dekk: { k: K.leaf, c: ['#4fb0a8', '#2f7f86', '#e8d8a8', '#ff7058'], wet: false, says: 'net' },
  gruve: { k: K.candy, c: ['#9a88c4', '#74649e', '#86f2f2', '#e8a8ff'], wet: false, says: 'stone' },
  fabrikk: { k: K.candy, c: ['#ff7a6a', '#5fcab8', '#ffbf6e', '#fff0d8'], wet: false, says: 'candy' },
  krater: { k: K.candy, c: ['#d0c8e6', '#a098cc', '#ff9ae0', '#8a82ba'], wet: false, says: 'stone' },
};
/** How long it is quiet on the ropes before somebody says something, and before he gets an answer (seconds). */
const SMALLTALK = [3.6, 7.4] as const,
  ANSWER = [0.85, 1.15] as const;
/** Those who hum when they are pleased with themselves. (The others laugh.) */
const HUMS: readonly Actor['kind'][] = ['lodden', 'klump', 'gele'];
const v = new THREE.Vector3();

export class Jokes {
  private later: { t: number; f: () => void }[] = [];
  private quiet = 4;
  private spoke = 0;
  /** Who has seen that somebody aims at him. */ private wary = new Set<number>();
  private worry = 0;
  private heave = new Map<number, number>();
  private misses = 0;

  constructor(private readonly h: Lent) {}
  clear(): void {
    this.later = [];
    this.wary.clear();
    this.heave.clear();
    this.quiet = 4;
    this.misses = 0;
  }
  private in(t: number, f: () => void): void {
    this.later.push({ t, f });
  }

  /** The bush comes to pieces. */
  private foliage(a: Actor, set: SetName, n: number, power: number): void {
    const L = LEAVES[set],
      { bits, snd } = this.h;
    for (let i = 0; i < n; i++)
      bits.add(
        L.k,
        a.x + fx.f(-0.7, 0.7),
        fx.f(0.25, 1.2),
        a.z + 0.4,
        fx.f(-3.4, 3.4) * power,
        fx.f(1.4, 6) * power,
        fx.f(0.5, 3.4),
        fx.f(0.05, 0.11),
        fx.f(0.8, 1.6),
        fx.pick(L.c),
        { fall: L.wet ? 12 : 5.5, drag: L.wet ? 0.3 : 1.7, spin: fx.f(-9, 9) },
      );
    if (L.wet) {
      snd.make('splosh', { x: a.x, gain: 0.8 });
      snd.make('quack', { x: a.x, gain: 0.55, delay: 0.12 });
    } else snd.make('rustle', { x: a.x, gain: 0.85, gap: 30 });
  }
  /** Something was thrown at one of them that is not what it seems: the bush, or a sheet of cardboard. */
  block(a: Actor, by: 'screen' | 'card', set: SetName, p: THREE.Vector3): void {
    const { bits, snd } = this.h;
    if (by === 'screen') {
      this.foliage(a, set, 20, 1);
      return;
    }
    snd.make('smack', { x: a.x, gain: 0.95 });
    bits.dashes(p, 6, '#fff4d0', 0.4, 6);
    for (let i = 0; i < 9; i++)
      bits.add(
        K.paper,
        p.x + fx.f(-0.2, 0.2),
        p.y + fx.f(-0.2, 0.2),
        p.z + 0.1,
        fx.f(-3, 3),
        fx.f(0, 4),
        fx.f(0.5, 3),
        fx.f(0.05, 0.1),
        fx.f(0.8, 1.4),
        fx.pick(['#fff3da', '#d8b98a', '#c69a62']),
        { fall: 5, drag: 1.8, spin: fx.f(-8, 8) },
      );
    this.h.beside(a, a.vx, shout('paper'), 36);
  }
  /** The next step in the show of somebody with a stolen bun (sim/thief.ts, view/gloat.ts). */
  loot(e: Extract<Ev, { t: 'loot' }>, a: Actor, mode: Mode): void {
    const { bits, snd, talk, beside, please } = this.h,
      { x } = a,
      l = a.loot!,
      say = (w: Parameters<Sound['say']>[1], gain = 0.8, up = 1): void =>
        snd.say(a.kind, w, a.x, gain, a.small, a.id, up),
      house = (k: 'giggles' | 'roar' | 'gasps' | 'boos' | 'aww', gain: number, delay = 0): void =>
        snd.make(k, { gain, delay, gap: 1200 }),
      /** Later on, if it is still at it. */
      then = (t: number, f: () => void): void => {
        const { now, at, hops } = l;
        this.in(t, () => !a.ko && l.now === now && l.at === at && l.hops === hops && f());
      },
      // A small one has a small stomach, too.
      deep = clamp(CAST[a.kind].pitch ** 0.4 * (a.small ? 1.25 : 1), 0.74, 1.45);
    switch (e.now) {
      case 'in':
        say('laugh', 0.75);
        house('gasps', 0.35, 0.1);
        house('boos', 0.4, 0.55);
        this.h.look(v.set(x * 0.7, 1.4, a.z), 1.6);
        break;
      case 'sing': {
        const k = pace(a.small, l.at);
        say('taunt', 0.92, k / pace(a.small, 0));
        this.h.look(v.set(x, 1.4, a.z), 1.8);
        talk(a, 'gloat');
        TUNE.forEach(([at], i) => {
          then((at * EIGHTH) / k, () =>
            bits.add(
              K.tone,
              a.x + (i % 2 ? 0.75 : -0.75) * a.rx + fx.f(-0.1, 0.1),
              a.y + a.ry * 0.9,
              a.z + 0.35,
              (i % 2 ? 0.7 : -0.7) + fx.f(-0.2, 0.2),
              fx.f(1.0, 1.5),
              0,
              fx.f(0.13, 0.17),
              1.2,
              fx.pick(['#ffe27a', '#ffb0d8', '#a8ecff']),
              { turn: 0, spin: fx.f(-0.5, 0.5), drag: 0.8 },
            ),
          );
        });
        // (Where there is time for it, the tongue has something to add.)
        if (l.T > SONG / k + 0.6) then(SONG / k + 0.08, () => say('tease', 0.8));
        if (l.at === 1) house('giggles', 0.3, 0.9);
        break;
      }
      case 'hop':
        this.h.unsay(a);
        say(fx.chance(0.5) ? 'wow' : 'yay', 0.75);
        snd.make('boing', { x, gain: 0.35, rate: 1.25 / deep });
        bits.puff(v.set(l.from, 0.15, a.z + 0.2), 3, '#fff4e0', 0.16, 0.7, { up: 0.6, life: 0.4 });
        this.in(HOP.T + 0.04, () => {
          if (a.ko || l.now === 'bite') return;
          say('laugh', 0.85);
          if (fx.chance(0.7)) talk(a, 'dodge');
        });
        house('giggles', 0.45, 0.5);
        break;
      case 'bite':
        snd.make('gasp', { x, gain: 0.35, rate: 1.1 * deep, gap: 0 });
        break;
      case 'crunch': {
        const last = e.n >= BITES;
        this.h.crunch(a);
        this.h.mouth(a, v);
        snd.make('chomp', { x, gain: 0.95, rate: clamp(deep, 0.85, 1.2), gap: 0 });
        snd.make('nom', { x, gain: 0.7, rate: deep, delay: 0.16, gap: 0 });
        bits.crumbs(v, last ? 26 : 16, ['#ffe9bd', '#d8903c', '#a85a24', '#ffffff'], 0.85, 0.075);
        bits.dashes(v, 5, '#fff4d0', 0.35, 5);
        beside(a, a.x < 0 ? -1 : 1, shout('nom'), 34);
        if (last) house('aww', 0.5, 0.2);
        break;
      }
      case 'burp':
        // A pat on the belly, a breath …
        snd.make('inflate', { x, gain: 0.4, rate: 0.95 * deep, gap: 0 });
        then(l.T * BURPS, () => {
          snd.burp(a.kind, 'belch', { x, gain: 1, rate: (mode === 'lett' ? 0.9 : 1) * deep, gap: 0 });
          this.h.mouth(a, v);
          bits.puff(v, 6, '#d8ffb0', 0.2, 1, { up: 0.9, life: 0.8 });
          bits.crumbs(v, 6, ['#ffe9bd', '#d8903c'], 0.8, 0.05);
          beside(a, a.x < 0 ? -1 : 1, shout('belch'), 88);
          this.h.look(v.set(a.x, 1.4, a.z), 1.2);
          house('roar', 0.55, 0.45);
          please(0.25);
        });
        break;
      case 'off':
        say(HUMS.includes(a.kind) ? 'hum' : 'laugh', 0.6);
        break;
    }
  }
  /** Another step in one of the tricks. */
  ruse(e: Extract<Ev, { t: 'ruse' }>, a: Actor, set: SetName): void {
    const { bits, snd, talk, beside, please } = this.h,
      { x } = a,
      say = (w: Parameters<Sound['say']>[1], gain = 0.75): void => snd.say(a.kind, w, x, gain, a.small, a.id),
      house = (k: 'giggles' | 'roar' | 'gasps' | 'boos' | 'aww', gain: number, delay = 0): void =>
        snd.make(k, { gain, delay, gap: 1600 });
    switch (`${e.kind} ${e.now}`) {
      // ---- the bush
      case 'screen still': {
        snd.make('whistle', { x, gain: 0.42, delay: 0.32, gap: 1300 });
        const again = a.ruse?.eyed ?? 0;
        if (again < 0.01 || fx.chance(0.25)) this.in(0.45, () => a.ruse?.now === 'still' && talk(a, LEAVES[set].says));
        break;
      }
      case 'screen sneeze':
        say('sniff');
        break;
      case 'screen burst':
        say('sneeze', 0.95);
        this.foliage(a, set, 26, 1.25);
        beside(a, -a.side, shout('sneeze'), 195);
        house('roar', 0.6, 0.4);
        please(0.3);
        this.h.look(v.set(a.x, 1.1, a.z), 1.1);
        break;
      case 'screen caught':
        snd.make('twangy', { x, gain: 0.5, delay: 0.05 });
        this.in(0.28, () => {
          if (a.ruse?.now !== 'caught') return;
          say('uhoh');
          talk(a, 'found');
        });
        house('giggles', 0.5, 0.5);
        break;
      case 'screen grab':
      case 'swoon grab':
        house('gasps', 0.4);
        break;
      // ---- nobody at all
      case 'card torn':
        snd.make('flap', { x, gain: 0.7, delay: 0.06, gap: 0 });
        break;
      case 'card flop':
        snd.play('wood', { x, gain: 0.3, rate: 1.4 });
        this.in(0.64, () => {
          snd.make('smack', { x, gain: 0.85, rate: 0.86, gap: 0 });
          if (fx.chance(0.6)) house('giggles', 0.4, 0.15);
        });
        break;
      // ---- his great moment
      case 'swoon act':
        say('ham', 0.9);
        talk(a, 'ham');
        house('gasps', 0.35, 0.05);
        this.h.look(v.set(a.x, a.y, a.z), 1.2);
        break;
      case 'swoon drop':
        snd.make('plinkdown', { x, gain: 0.5 });
        break;
      case 'swoon dead':
        if (a.ruse?.out) {
          // (Dead men do not snore.)
          if (fx.chance(0.4)) say('snore', 0.4);
          break;
        }
        snd.play('thud', { x, gain: 0.55 });
        house('aww', 0.45, 0.3);
        break;
      case 'swoon peep':
        snd.make('tip', { x, gain: 0.6 });
        if (fx.chance(0.7)) talk(a, 'peep');
        break;
      case 'swoon caught':
        say('giggle', 0.9);
        talk(a, 'tickle');
        house('giggles', 0.55, 0.3);
        please(0.12);
        break;
      // ---- the flags
      case 'truce flag':
      case 'bluff flag':
        snd.make('up', { x, gain: 0.3, rate: 1.25 });
        say('plead', 0.7);
        talk(a, 'truce');
        break;
      case 'truce climb':
        say('relief', 0.8);
        talk(a, 'thanks');
        snd.make('plinkup', { x, gain: 0.4, delay: 0.1 });
        break;
      case 'truce shame':
        house('boos', 0.75, 0.1);
        break;
      case 'bluff slide':
        say('whee', 0.85);
        snd.make('down', { x, gain: 0.3 });
        talk(a, 'fooled');
        if (fx.chance(0.4)) snd.make('kazoo', { x, gain: 0.3, delay: 0.5, gap: 6000 });
        break;
    }
    if (e.now === 'flag' || e.now === 'climb')
      bits.stars(v.set(a.x, a.y + a.ry, a.z + 0.3), 3, 2.2, 0.07, ['#ffffff', '#fff0b8']);
  }
  /** Seen through, or spared, or not (`k`: how many points). */
  verdict(label: string | undefined): void {
    const { snd } = this.h;
    if (label === 'bluff') {
      snd.make('rimshot', { gain: 0.55, delay: 0.12, gap: 900 });
      snd.make('roar', { gain: 0.5, delay: 0.5, gap: 1600 });
    } else if (label === 'spared') snd.make('cheer', { gain: 0.35, delay: 0.1, gap: 900 });
  }
  /** One of the bits everybody can do (view/tricks.ts, `antics`). False: that is not one of them. */
  gag(a: Actor): boolean {
    const { snd, bits, talk, beside, please } = this.h,
      { x } = a,
      say = (w: Parameters<Sound['say']>[1], gain = 0.75): void => snd.say(a.kind, w, x, gain, a.small, a.id);
    switch (a.gag) {
      case 'sniff':
        say('sniff', 0.65);
        return true;
      case 'sneeze':
        say('sneeze', 0.9);
        beside(a, -a.side, shout('sneeze'), 195);
        if (fx.chance(0.5)) snd.make('giggles', { gain: 0.35, delay: 0.35, gap: 2600 });
        return true;
      case 'strain':
        say('strain', 0.6);
        return true;
      case 'toot':
        snd.make('toot', { x, gain: 0.72, rate: a.kind === 'klump' ? 0.8 : fx.f(0.94, 1.12), gap: 200 });
        beside(a, a.side, shout('toot'), 78);
        please(0.1);
        if (fx.chance(0.4)) snd.make('rimshot', { gain: 0.4, delay: 0.75, gap: 5000 });
        else snd.make(fx.chance(0.5) ? 'roar' : 'giggles', { gain: 0.4, delay: 0.45, gap: 2600 });
        return true;
      case 'hic':
        say('hic', 0.75);
        if (fx.chance(0.6)) talk(a, 'hic');
        return true;
      case 'yawn':
        say('yawn', 0.6);
        if (fx.chance(0.5)) talk(a, 'yawn');
        return true;
      case 'jig':
        say(fx.chance(0.5) ? 'chat' : 'giggle', 0.55);
        if (fx.chance(0.6)) talk(a, 'jig');
        if (fx.chance(0.35)) snd.make('kazoo', { x, gain: 0.3, delay: 0.15, gap: 8000 });
        for (let i = 0; i < 4; i++)
          bits.add(
            K.tone,
            a.x + fx.f(-0.5, 0.5),
            a.y + a.ry,
            a.z + 0.3,
            fx.f(-0.8, 0.8),
            fx.f(0.8, 1.6),
            0,
            fx.f(0.12, 0.17),
            1.3,
            fx.pick(['#ffe27a', '#ffb0d8', '#a8ecff']),
            { turn: 0, spin: fx.f(-0.5, 0.5), drag: 0.8, delay: i * 0.4 },
          );
        return true;
      case 'hide':
        say(fx.chance(0.5) ? 'uhoh' : 'giggle', 0.55);
        if (fx.chance(0.75)) talk(a, 'hide');
        return true;
      case 'ham':
      case 'flag':
        return true; // (that is part of something longer)
      default:
        return false;
    }
  }
  /** That one hit nobody. The third time in a row the house is so quiet that one can hear the crickets. */
  miss(w: World): void {
    const { snd } = this.h;
    if (++this.misses === 3) {
      snd.make('cricket', { gain: 0.5, delay: 0.55, gap: 9000 });
      this.misses = 0;
      return;
    }
    if (!fx.chance(0.4)) return;
    const l = w.actors.filter((a) => a.phase === 'hang' && !a.ko && !a.gag && !a.boss && !dummy(a) && a.y < 8.6);
    if (!l.length) return;
    const a = fx.pick(l);
    this.in(0.22, () => {
      if (a.ko || a.phase !== 'hang') return;
      snd.say(a.kind, 'rasp', a.x, 0.5, a.small, a.id);
      this.h.lips(a, 0.6);
    });
  }
  hit(): void {
    this.misses = 0;
  }

  update(dt: number, w: World): void {
    const { snd, bits } = this.h;
    for (const l of this.later) l.t -= dt;
    const due = this.later.filter((l) => l.t <= 0);
    if (due.length) {
      this.later = this.later.filter((l) => l.t > 0);
      for (const l of due) l.f();
    }
    this.worry = Math.max(0, this.worry - dt);
    for (const a of w.actors) {
      const r = a.ruse;
      if (r && a.phase === 'swoon') {
        if (r.now === 'drop' && dt > 0 && fx.chance(dt * 26))
          bits.add(
            K.leaf,
            a.x + fx.f(-0.6, 0.6),
            a.y + fx.f(-0.2, 0.8),
            a.z + 0.2,
            fx.f(-1, 1),
            fx.f(0, 1.6),
            0,
            fx.f(0.06, 0.1),
            fx.f(1, 1.7),
            fx.pick(['#ffb8d0', '#ff8fb4', '#fff4fb']),
            { fall: 1.6, drag: 1.4, spin: fx.f(-5, 5) },
          );
        // Heave … and rest. Heave … and rest.
        const n = r.now === 'walk' ? Math.floor((r.t * 5.5) / (2 * Math.PI)) : -1;
        if (n >= 0 && n !== (this.heave.get(a.id) ?? -1)) snd.make('squeak', { x: a.x, gain: 0.3, rate: 0.62, gap: 0 });
        this.heave.set(a.id, n);
      }
      // Uh-oh: somebody has taken aim at him.
      if (a.ko || a.boss || a.phase !== 'hang' || a.gag || r?.now === 'climb') continue;
      if (a.aimed < 0.05) this.wary.delete(a.id);
      else if (a.aimed > 0.42 && !this.wary.has(a.id)) {
        this.wary.add(a.id);
        if (this.worry <= 0 && fx.chance(0.4)) {
          this.worry = 5;
          snd.say(a.kind, 'uhoh', a.x, 0.45, a.small, a.id);
          this.h.lips(a, 0.4);
        }
      }
    }
    // Small talk. Nobody knows what about.
    if (w.lobby || w.state !== 'play' || w.show > 0) return;
    this.quiet -= dt;
    if (this.quiet > 0) return;
    this.quiet = fx.f(...SMALLTALK);
    const l = w.actors.filter(
      (a) => a.phase === 'hang' && !a.ko && !a.gag && !a.doll && !dummy(a) && a.aimed < 0.1 && a.y < 8.8 && a.y > 1.5,
    );
    if (!l.length) return;
    const chat = (a: Actor): void => {
      if (a.ko || a.phase !== 'hang' || a.gag) return;
      snd.say(a.kind, 'chat', a.x, clamp(0.42 - 0.03 * l.length, 0.26, 0.4), a.small, a.id);
      this.h.lips(a, 0.8);
      this.spoke = a.id;
    };
    const a = fx.pick(l.filter((q) => q.id !== this.spoke).concat(l.length === 1 ? l : []));
    chat(a);
    const o = l.filter((q) => q !== a);
    if (o.length && fx.chance(0.7)) {
      const b = fx.pick(o);
      this.in(fx.f(...ANSWER), () => chat(b));
    }
  }
}
