import { CAST } from '../actors/cast';
import type { Creature } from '../actors/models';
import type { Place } from '../sim/tour';
import made from './made.json';
import { INSTEAD, type OwnKey, type Slot, tone, type Voices } from './own';
import type { Antic } from './silly';
import type { Word } from './synth';

/** Recorded sounds (public/sfx) by name and how many takes there are. */
export const TAKES = {
  splat: 6,
  squish: 5,
  thud: 10,
  breach: 5,
  clank: 5,
  metal: 5,
  wood: 5,
  knock: 5,
  burst: 5,
  release: 2,
  twang: 2,
  whoosh: 5,
  creak: 3,
  click: 4,
  panel: 3,
  tease: 3,
  streak: 3,
  intro: 1,
  clear: 1,
  lose: 1,
  record: 1,
  reveal: 1,
  boss: 1,
  pause: 1,
  resume: 1,
  count: 2,
  reload: 1,
  harp: 6,
} as const;
export type Clip = keyof typeof TAKES;
export type Made =
  | 'burp'
  | 'gulp'
  | 'munch'
  | 'applause'
  | 'cheer'
  | 'aww'
  | 'ooh'
  | 'crowdlaugh'
  | 'gong'
  | 'ding'
  | 'cymbal'
  | 'roll'
  | 'up'
  | 'down'
  | 'boing'
  | 'pop'
  | 'poof'
  | 'squeak'
  | 'bang'
  | 'fizz'
  | 'drape'
  | 'chill'
  | 'sizzle'
  | 'fanfare'
  | 'grand'
  | 'wind'
  | 'thunder'
  | 'zap'
  | 'off'
  | 'on'
  | 'plop'
  | 'pfff'
  | 'inflate'
  | 'crank'
  | 'clonk'
  | 'gasp'
  | 'aria'
  | 'hall'
  // Out of the drawer (silly.ts).
  | 'toot'
  | 'whistle'
  | 'tip'
  | 'kazoo'
  | 'trombone'
  | 'rimshot'
  | 'honk'
  | 'quack'
  | 'flap'
  | 'smack'
  | 'rustle'
  | 'paper'
  | 'lay'
  | 'rattle'
  | 'dice'
  | 'twangy'
  | 'cricket'
  | 'plinkdown'
  | 'plinkup'
  | 'splosh'
  | 'gasps'
  | 'boos'
  | 'giggles'
  | 'roar'
  | 'chomp'
  | 'nom'
  | 'belch'
  // … and from the kitchen.
  | 'stir'
  | 'bell'
  | 'mmm';
/** Those there are several takes of. */
const MANY: Partial<Record<Made, number>> = {
  ...{ toot: 4, whistle: 2, tip: 2, paper: 3 },
  ...{ chomp: 3, nom: 3, belch: 4 },
};
/** Said at once, whoever else is talking: these are nothing if they come late. */
const NOW: ReadonlySet<Word | Antic> = new Set(['fall', 'ouch', 'sneeze', 'hic', 'ham', 'taunt'] as const);
/** How much one time may differ in pitch from another. No rope creaks twice on the same note, and no two are as heavy. */
const LOOSE: Partial<Record<Clip, number>> = { creak: 0.17, whoosh: 0.12, thud: 0.09, splat: 0.09, squish: 0.08 };
/** How many takes there are of the part of a landing that a phone can play. */
const FLUMPS = 5;
/** Where in which file each made sound lies (tools/sounds.mjs): its first sample, how many there are, and how loud. */
const FILES = made as unknown as Record<string, Record<string, [number, number, number]>>,
  RATE = 22050,
  /** How many takes there are of what each of them says. */
  SAYS = new Map<string, number>();
for (const f of Object.values(FILES))
  for (const k of Object.keys(f)) if (k.includes(':')) SAYS.set(k.replace(/_\d+$/, ''), +/\d+$/.exec(k)![0] + 1);
/** The silly half of a voice is fetched when somebody comes on who has it, and so many may be there at a time. */
const silly = (c: string): string => `${c}_x`,
  ROOM = 9;
/** A sound, or a piece of a longer one. In seconds. */
interface Clipping {
  b: AudioBuffer;
  at: number;
  len: number;
}

/** Everything that is heard. Silent until the first touch: browsers insist. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private room!: GainNode;
  private music!: GainNode;
  private bufs = new Map<string, Clipping>();
  private lastAt = new Map<string, number>();
  private lastTake = new Map<string, number>();
  private claps: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private gale: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private aria: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private hall: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private many = 0;
  private song: HTMLAudioElement | null = null;
  private songOn = false;
  /** Nobody is there. What is asked for meanwhile is heard when they are back. */ private asleep = false;
  private talk = 0;
  /** Who is on (their voices are to be there), whose are, and who is in the middle of something long. */
  private on: Creature[] = [];
  private heard = new Set<Creature>();
  private mouths = new Map<number, { g: GainNode; end: number }>();
  /** What somebody out there has lent them: it is heard instead of what they would have said. */
  private lent: Voices | null = null;
  /** Somebody records: nothing is to be heard but that. */ private still = false;
  /** One of them has used a voice it has been lent. */ borrowed = false;
  volume = 1;
  musicVolume = 0.7;
  /** Is somebody listening to music of their own? Then ours is left out: starting it would stop theirs. */
  others: () => boolean = () => false;
  rate = 1;
  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Call from a touch. */
  wake(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const C =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return;
    // Where the browser lets one say so: we play along with whatever is on already.
    const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (s) s.type = 'ambient';
    let c: AudioContext;
    try {
      c = new C({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    if (this.asleep) void c.suspend();
    this.ctx = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    this.out = c.createGain();
    this.out.gain.value = this.volume;
    this.out.connect(comp);
    // However many rockets go at a time, nothing is cut off. (A compressor lifts what comes out of it: that is taken off again.)
    const stop = c.createDynamicsCompressor(),
      trim = c.createGain();
    stop.threshold.value = -3;
    stop.knee.value = 0;
    stop.ratio.value = 20;
    stop.attack.value = 0.001;
    stop.release.value = 0.08;
    trim.gain.value = 0.84;
    comp.connect(stop);
    stop.connect(trim);
    trim.connect(c.destination);
    // A little of the room, so nothing sounds as if it were glued to the ear.
    this.room = c.createGain();
    this.room.gain.value = 0.16;
    const rev = c.createConvolver(),
      n = Math.floor(c.sampleRate * 0.9),
      ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        lp += (Math.random() * 2 - 1 - lp) * 0.45;
        d[i] = lp * Math.exp(-i / (c.sampleRate * 0.17)) * 0.5;
      }
    }
    rev.buffer = ir;
    this.room.connect(rev);
    rev.connect(this.out);
    this.music = c.createGain();
    this.music.gain.value = 0;
    this.music.connect(this.out);
    void c.resume();
    void this.load();
  }
  private async load(): Promise<void> {
    const c = this.ctx!;
    this.cast(this.on);
    await Promise.all([
      ...Object.keys(FILES)
        .filter((f) => !f.endsWith(silly('')))
        .map((f) => this.unpack(f)),
      ...(Object.keys(TAKES) as Clip[]).flatMap((k) =>
        Array.from({ length: TAKES[k] }, async (_, i) => {
          try {
            const r = await fetch(`sfx/${k}_${i}.mp3`),
              b = await c.decodeAudioData(await r.arrayBuffer()),
              d = b.getChannelData(0);
            let s = 0;
            while (s < d.length && s < b.sampleRate * 0.08 && Math.abs(d[s]!) < 0.004) s++;
            const at = s / b.sampleRate;
            this.bufs.set(`${k}_${i}`, { b, at, len: b.duration - at });
          } catch {
            /* the show goes on without it */
          }
        }),
      ),
    ]);
  }
  /** These are on, or soon will be: all they can say is fetched. Those who have been off the longest are forgotten. */
  cast(who: readonly Creature[]): void {
    this.on = [...new Set(who)];
    if (!this.ctx) return;
    for (const c of this.on) {
      const there = this.heard.delete(c);
      this.heard.add(c);
      if (!there && FILES[silly(c)]) void this.unpack(silly(c));
    }
    for (const c of this.heard) {
      if (this.heard.size <= ROOM) break;
      if (this.on.includes(c)) continue;
      this.heard.delete(c);
      for (const k of Object.keys(FILES[silly(c)] ?? {})) this.bufs.delete(k);
    }
  }
  /** Off on tour: what the seven places say when one comes there is fetched. */
  pack(): void {
    if (this.ctx) this.road ??= this.unpack(silly('road'));
  }
  /** Here is one of them. (If it is not there yet, one does not hear it late.) */
  greet(p: Place): void {
    this.pack();
    const t = performance.now();
    void this.road?.then(() => {
      if (performance.now() - t < 900) this.start(`road:${p}_0`, 0.75, 1, 0, 0.5);
    });
  }
  private road: Promise<void> | null = null;
  /** One of the files with many sounds in it. */
  private async unpack(file: string): Promise<void> {
    try {
      const r = await fetch(`sfx/made/${file}.mp3`),
        raw = await r.arrayBuffer();
      let b: AudioBuffer;
      try {
        // As it was made, not blown up to what the loudspeaker wants: that would take twice the room.
        b = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(raw.slice(0));
      } catch {
        b = await this.ctx!.decodeAudioData(raw);
      }
      // A tick at 50 ms tells how much silence the decoder has put in front.
      const d = b.getChannelData(0),
        n = Math.floor(b.sampleRate * 0.2);
      let tick = 0;
      for (let i = 0; i < n; i++) if (Math.abs(d[i]!) > Math.abs(d[tick]!)) tick = i;
      const off = tick / b.sampleRate - 0.05;
      for (const [k, [at, len]] of Object.entries(FILES[file]!))
        this.bufs.set(k, { b, at: at / RATE + off, len: len / RATE });
    } catch {
      /* the show goes on without them */
    }
  }

  private start(
    key: string,
    gain: number,
    rate: number,
    pan: number,
    room: number,
    delay = 0,
    who = 0,
  ): AudioBufferSourceNode | null {
    const c = this.ctx,
      q = this.bufs.get(key);
    if (!c || !q || c.state !== 'running' || this.volume <= 0) return null;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = q.b;
    s.playbackRate.value = rate * (0.55 + 0.45 * this.rate);
    g.gain.value = gain;
    s.connect(g);
    let end: AudioNode = g;
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
      g.connect(p);
      end = p;
    }
    end.connect(this.out);
    if (room) {
      const r = c.createGain();
      r.gain.value = room;
      end.connect(r);
      r.connect(this.room);
    }
    s.start(c.currentTime + delay, q.at, q.len);
    if (who) this.mouths.set(who, { g, end: c.currentTime + delay + q.len / s.playbackRate.value });
    return s;
  }
  /** Somebody has only one mouth: what he was in the middle of stops when something happens to him. */
  hush(who: number): void {
    const m = this.mouths.get(who),
      c = this.ctx;
    this.mouths.delete(who);
    if (!m || !c || m.end < c.currentTime) return;
    m.g.gain.cancelScheduledValues(c.currentTime);
    m.g.gain.setTargetAtTime(0, c.currentTime, 0.012);
  }
  /** The same sound twice at once is only noise. */
  private soon(k: string, gap: number): boolean {
    const t = performance.now(),
      l = this.lastAt.get(k) ?? -1e9;
    if (t - l < gap) return true;
    this.lastAt.set(k, t);
    return false;
  }
  private take(k: string, n: number): number {
    if (n === 1) return 0;
    let i = Math.floor(Math.random() * n);
    if (i === this.lastTake.get(k)) i = (i + 1) % n;
    this.lastTake.set(k, i);
    return i;
  }

  play(
    k: Clip,
    o: { gain?: number; rate?: number; x?: number; take?: number; delay?: number; gap?: number } = {},
  ): void {
    if (this.soon(k, o.gap ?? 45)) return;
    const i = o.take ?? this.take(k, TAKES[k]),
      d = LOOSE[k] ?? 0.05,
      rate = (o.rate ?? 1) * (1 - d + Math.random() * 2 * d),
      gain = o.gain ?? 1,
      pan = (o.x ?? 0) * 0.22;
    this.start(`${k}_${i}`, gain * 0.9, rate, pan, 0.5, o.delay);
    if (k === 'thud') this.start(`flump_${this.take('flump', FLUMPS)}`, gain * 0.34, rate, pan, 0.35, o.delay);
  }
  make(k: Made, o: { gain?: number; rate?: number; x?: number; delay?: number; gap?: number } = {}): void {
    if (this.soon(k, o.gap ?? 60)) return;
    const n = MANY[k];
    this.start(n ? `${k}_${this.take(k, n)}` : k, o.gain ?? 0.8, o.rate ?? 1, (o.x ?? 0) * 0.22, 0.6, o.delay);
  }
  /** Someone on the stage (`who`, if it is anything long) says something, `up` so much higher than it uses to. Not
   *  everybody at once. */
  say(c: Creature, w: Word | Antic, x = 0, gain = 0.8, small = false, who = 0, up = 1): void {
    const now = performance.now(),
      n = SAYS.get(`${c}:${w}`),
      [slot, often] = INSTEAD[w] ?? [],
      own = slot && this.lent?.of(c, slot);
    if ((!n && !own) || (!NOW.has(w) && now - this.talk < 160)) return;
    if (this.soon(`${c}:${w}`, 140)) return;
    this.talk = now;
    if (who) this.hush(who);
    if (own && Math.random() < often! && this.borrow(c, slot, { gain, x, small, who, up })) return;
    if (!n) return;
    this.start(
      `${c}:${w}_${this.take(`${c}:${w}`, n)}`,
      gain,
      (w === 'taunt' ? 1 : 0.94 + Math.random() * 0.12) * (small ? 1.35 : 1) * up,
      x * 0.24,
      0.9,
      0,
      who,
    );
  }
  /** Somebody burps, in the way that is theirs: `as`, and like this. Or in the way they have been lent. */
  burp(c: Creature, as: Made, o: { gain?: number; rate?: number; x?: number; gap?: number } = {}): void {
    if (!this.borrow(c, 'burp', { gain: o.gain ?? 0.8, x: o.x ?? 0 })) this.make(as, o);
  }
  /** What this one has been lent for it, in a voice as high or as deep as its own. Says whether there was anything. */
  borrow(
    c: Creature,
    s: Slot,
    o: { gain: number; x: number; small?: boolean; who?: number; up?: number; delay?: number },
  ): boolean {
    const k = this.lent?.of(c, s);
    // (The same one is funny once at a time.)
    if (!k || this.soon(`own:${c}:${s}`, 500) || !this.learn(k)) return false;
    const rate = tone(CAST[c].pitch) * (0.94 + Math.random() * 0.12) * (o.small ? 1.35 : 1) * (o.up ?? 1);
    this.start(`own:${k}`, o.gain, rate, o.x * 0.24, 0.9, o.delay, o.who);
    return (this.borrowed = true);
  }
  /** The very same, right after it has been made: exactly as it will sound on the stage. For how long (seconds). */
  sample(c: Creature, k: OwnKey, gain = 0.95): number {
    const rate = tone(CAST[c].pitch);
    if (!this.learn(k)) return 0;
    this.start(`own:${k}`, gain, rate, 0, 0.7);
    return this.bufs.get(`own:${k}`)!.len / rate;
  }
  private learn(k: OwnKey): boolean {
    const a = this.lent?.get(k),
      c = this.ctx;
    if (this.bufs.has(`own:${k}`)) return true;
    if (!a || !c) return false;
    const b = c.createBuffer(1, a.length, RATE);
    b.getChannelData(0).set(a);
    this.bufs.set(`own:${k}`, { b, at: 0, len: b.duration });
    return true;
  }
  /** From now on they use these, and hear of it when there are others. */
  lend(v: Voices): void {
    this.lent = v;
    v.changed = (k) => this.bufs.delete(`own:${k}`);
  }
  /** Not a sound while somebody records, and then all as before. */
  mute(on: boolean): void {
    this.still = on;
    this.level();
  }
  private level(slow = 0.008): void {
    if (this.ctx) this.out.gain.setTargetAtTime(this.still ? 0 : this.volume, this.ctx.currentTime, slow);
  }
  /** A sound that goes round and round, silent to begin with. */
  private round(k: Made): { src: AudioBufferSourceNode; g: GainNode } {
    const c = this.ctx!,
      q = this.bufs.get(k)!,
      src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = q.b;
    src.loop = true;
    src.loopStart = q.at;
    src.loopEnd = q.at + q.len;
    g.gain.value = 0;
    src.connect(g);
    g.connect(this.out);
    src.start(0, q.at + Math.random() * q.len);
    return { src, g };
  }
  /** The people out there, 0..1: talk one cannot make out, and hardly hears. */
  house(k: number): void {
    const c = this.ctx;
    if (!c || !this.bufs.has('hall') || k === this.many) return;
    this.many = k;
    this.hall ??= this.round('hall');
    this.hall.g.gain.setTargetAtTime(k * 0.05, c.currentTime, k ? 0.9 : 0.15);
  }
  /** Hands going, 0..1. */
  clap(k: number): void {
    const c = this.ctx;
    if (!c || !this.bufs.has('applause')) return;
    if (!this.claps) {
      if (k <= 0.02) return;
      this.claps = this.round('applause');
    }
    this.claps.g.gain.setTargetAtTime(k * 0.55, c.currentTime, k > 0.3 ? 0.08 : 0.5);
  }
  /** The wind, 0..1: louder and higher the harder it blows, and nothing at all when it does not. */
  blow(k: number): void {
    const c = this.ctx;
    if (!c || !this.bufs.has('wind')) return;
    if (!this.gale) {
      if (k <= 0.02) return;
      this.gale = this.round('wind');
    }
    const now = c.currentTime;
    this.gale.g.gain.setTargetAtTime(0.42 * k, now, 0.18);
    this.gale.src.playbackRate.setTargetAtTime(0.82 + 0.34 * k, now, 0.25);
    if (k <= 0) {
      this.gale.src.stop(now + 1.2);
      this.gale = null;
    }
  }
  /** A long high note, for as long as `k` is above nought; `rate` tells one singer from another. */
  sing(k: number, x = 0, rate = 1): void {
    const c = this.ctx;
    if (!c || !this.bufs.has('aria')) return;
    if (!this.aria) {
      if (k <= 0) return;
      this.aria = this.round('aria');
      this.aria.src.playbackRate.value = rate * 0.9;
      this.aria.src.playbackRate.setTargetAtTime(rate, c.currentTime, 0.12);
    }
    const now = c.currentTime;
    this.aria.g.gain.setTargetAtTime(0.4 * k * (1 - Math.min(0.3, Math.abs(x) * 0.1)), now, k > 0 ? 0.05 : 0.03);
    if (k <= 0) {
      // Whoever stops her hears it go.
      this.aria.src.playbackRate.setTargetAtTime(rate * 0.6, now, 0.06);
      this.aria.src.stop(now + 0.3);
      this.aria = null;
    }
  }
  setVolume(v: number): void {
    this.volume = v;
    this.level(0.03);
  }
  setMusic(v: number): void {
    this.musicVolume = v;
    this.tune(this.songOn);
  }
  /** The menu's tune; there is none while playing. */
  tune(on: boolean): void {
    this.songOn = on;
    const c = this.ctx;
    if (!c) return;
    if (on && (!this.song || this.song.paused) && this.others()) on = false;
    if (on && !this.song && this.musicVolume > 0) {
      const a = new Audio('music/menu.mp3');
      a.loop = true;
      a.preload = 'auto';
      this.song = a;
      try {
        c.createMediaElementSource(a).connect(this.music);
      } catch {
        /* plays on its own */
      }
    }
    const v = on ? this.musicVolume * 0.42 : 0;
    this.music.gain.cancelScheduledValues(c.currentTime);
    this.music.gain.setTargetAtTime(v, c.currentTime, on ? 0.8 : 0.35);
    if (this.song) {
      if (v > 0) {
        if (!this.asleep) void this.song.play().catch(() => {});
      } else {
        const s = this.song;
        setTimeout(() => {
          if (!this.songOn || this.musicVolume <= 0) s.pause();
        }, 1800);
      }
    }
  }
  sleep(): void {
    this.asleep = true;
    this.song?.pause();
    void this.ctx?.suspend();
  }
  rouse(): void {
    this.asleep = false;
    if (!this.ctx) return;
    void this.ctx.resume();
    if (this.songOn && this.musicVolume > 0 && !this.others()) void this.song?.play().catch(() => {});
  }
}
