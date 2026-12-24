import type { Creature } from '../actors/models';
import { CAST } from '../actors/cast';
import * as S from './synth';

/** Recorded sounds (public/sfx) by name and how many takes there are. */
export const TAKES = {
  splat: 3,
  squish: 5,
  thud: 5,
  breach: 5,
  clank: 5,
  metal: 5,
  wood: 5,
  knock: 5,
  burst: 5,
  release: 2,
  twang: 2,
  whoosh: 3,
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
  | 'on';
const MAKE: Record<Made, () => Float32Array> = {
  burp: S.burp,
  gulp: S.gulp,
  munch: S.munch,
  applause: () => S.applause(),
  cheer: () => S.crowd('cheer'),
  aww: () => S.crowd('aww'),
  ooh: () => S.crowd('ooh'),
  crowdlaugh: () => S.crowd('laugh'),
  gong: S.gong,
  ding: () => S.ding(),
  cymbal: S.cymbal,
  roll: () => S.roll(),
  up: () => S.slide(true),
  down: () => S.slide(false),
  boing: S.boing,
  pop: S.pop,
  poof: S.poof,
  squeak: S.squeak,
  bang: () => S.bang(),
  fizz: S.fizz,
  drape: () => S.drape(),
  chill: S.chill,
  sizzle: S.sizzle,
  fanfare: () => S.fanfare(),
  grand: () => S.fanfare(true),
  wind: () => S.wind(),
  thunder: S.thunder,
  zap: S.zap,
  off: () => S.power(),
  on: () => S.power(true),
};

/** Everything that is heard. Silent until the first touch: browsers insist. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private room!: GainNode;
  private music!: GainNode;
  private bufs = new Map<string, AudioBuffer>();
  private skip = new Map<string, number>();
  private lastAt = new Map<string, number>();
  private lastTake = new Map<string, number>();
  private claps: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private gale: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  private song: HTMLAudioElement | null = null;
  private songOn = false;
  private made = false;
  private talk = 0;
  volume = 1;
  musicVolume = 0.7;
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
    let c: AudioContext;
    try {
      c = new C({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    this.ctx = c;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    this.out = c.createGain();
    this.out.gain.value = this.volume;
    this.out.connect(comp);
    comp.connect(c.destination);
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
    this.bake();
  }
  private async load(): Promise<void> {
    const c = this.ctx!;
    await Promise.all(
      (Object.keys(TAKES) as Clip[]).flatMap((k) =>
        Array.from({ length: TAKES[k] }, async (_, i) => {
          try {
            const r = await fetch(`sfx/${k}_${i}.mp3`);
            const b = await c.decodeAudioData(await r.arrayBuffer());
            this.bufs.set(`${k}_${i}`, b);
            const d = b.getChannelData(0);
            let s = 0;
            while (s < d.length && s < b.sampleRate * 0.08 && Math.abs(d[s]!) < 0.004) s++;
            this.skip.set(`${k}_${i}`, s / b.sampleRate);
          } catch {
            /* the show goes on without it */
          }
        }),
      ),
    );
  }
  /** Makes the rest a little at a time, so the picture never stops for it. */
  private bake(): void {
    if (this.made) return;
    this.made = true;
    const jobs: [string, () => Float32Array][] = [];
    const words: [S.Word, number][] = [
      ['laugh', 3],
      ['ouch', 3],
      ['fall', 2],
      ['tease', 1],
      ['wow', 1],
      ['grab', 1],
      ['yay', 1],
      ['boo', 1],
    ];
    for (const k of ['pop', 'fizz', 'poof', 'boing', 'drape', 'ding', 'down', 'up', 'applause', 'cheer'] as Made[])
      jobs.push([k, MAKE[k]]);
    for (const c of [
      'lodden',
      'prikk',
      'klump',
      'flaks',
      'gele',
      'dusk',
      'slenga',
      'blekk',
      'abra',
      'kong',
      'snorre',
      'dukke',
      'lusken',
    ] as Creature[])
      for (const [w, n] of words)
        for (let i = 0; i < n; i++) jobs.push([`${c}:${w}_${i}`, () => S.say(w, CAST[c].pitch, CAST[c].growl, i)]);
    for (const k of Object.keys(MAKE) as Made[]) if (!jobs.some((j) => j[0] === k)) jobs.push([k, MAKE[k]]);
    jobs.push(['klump:snore_0', () => S.say('snore', 0.6, 0.9)]);
    const run = (): void => {
      const t = performance.now();
      while (jobs.length && performance.now() - t < 5) {
        const [k, f] = jobs.shift()!;
        this.put(k, f());
      }
      if (jobs.length) setTimeout(run, 12);
    };
    run();
  }
  private put(k: string, a: Float32Array): void {
    const b = this.ctx!.createBuffer(1, a.length, S.RATE);
    b.copyToChannel(a as Float32Array<ArrayBuffer>, 0);
    this.bufs.set(k, b);
  }

  private start(
    key: string,
    gain: number,
    rate: number,
    pan: number,
    room: number,
    delay = 0,
  ): AudioBufferSourceNode | null {
    const c = this.ctx,
      b = this.bufs.get(key);
    if (!c || !b || c.state !== 'running' || this.volume <= 0) return null;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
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
    s.start(c.currentTime + delay, this.skip.get(key) ?? 0);
    return s;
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
    const i = o.take ?? this.take(k, TAKES[k]);
    this.start(
      `${k}_${i}`,
      (o.gain ?? 1) * 0.9,
      (o.rate ?? 1) * (0.95 + Math.random() * 0.1),
      (o.x ?? 0) * 0.22,
      0.5,
      o.delay,
    );
  }
  make(k: Made, o: { gain?: number; rate?: number; x?: number; delay?: number; gap?: number } = {}): void {
    if (this.soon(k, o.gap ?? 60)) return;
    this.start(k, o.gain ?? 0.8, o.rate ?? 1, (o.x ?? 0) * 0.22, 0.6, o.delay);
  }
  /** Someone on the stage says something. Not everybody at once. */
  say(c: Creature, w: S.Word, x = 0, gain = 0.8, small = false): void {
    const now = performance.now();
    if (w !== 'fall' && w !== 'ouch' && now - this.talk < 160) return;
    if (this.soon(`${c}:${w}`, 140)) return;
    this.talk = now;
    const n = { laugh: 3, ouch: 3, fall: 2, tease: 1, wow: 1, grab: 1, yay: 1, boo: 1, snore: 1 }[w];
    this.start(
      `${c}:${w}_${this.take(`${c}:${w}`, n)}`,
      gain,
      (0.94 + Math.random() * 0.12) * (small ? 1.35 : 1),
      x * 0.24,
      0.9,
    );
  }
  /** Hands going, 0..1. */
  clap(k: number): void {
    const c = this.ctx;
    if (!c || !this.bufs.has('applause')) return;
    if (!this.claps) {
      if (k <= 0.02) return;
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = this.bufs.get('applause')!;
      s.loop = true;
      g.gain.value = 0;
      s.connect(g);
      g.connect(this.out);
      s.start(0, Math.random() * 2);
      this.claps = { src: s, g };
    }
    this.claps.g.gain.setTargetAtTime(k * 0.55, c.currentTime, k > 0.3 ? 0.08 : 0.5);
  }
  /** The wind, 0..1: louder and higher the harder it blows, and nothing at all when it does not. */
  blow(k: number): void {
    const c = this.ctx;
    if (!c || !this.bufs.has('wind')) return;
    if (!this.gale) {
      if (k <= 0.02) return;
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = this.bufs.get('wind')!;
      s.loop = true;
      g.gain.value = 0;
      s.connect(g);
      g.connect(this.out);
      s.start(0, Math.random() * 3);
      this.gale = { src: s, g };
    }
    const now = c.currentTime;
    this.gale.g.gain.setTargetAtTime(0.42 * k, now, 0.18);
    this.gale.src.playbackRate.setTargetAtTime(0.82 + 0.34 * k, now, 0.25);
    if (k <= 0) {
      this.gale.src.stop(now + 1.2);
      this.gale = null;
    }
  }
  setVolume(v: number): void {
    this.volume = v;
    if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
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
      if (v > 0) void this.song.play().catch(() => {});
      else {
        const s = this.song;
        setTimeout(() => {
          if (!this.songOn || this.musicVolume <= 0) s.pause();
        }, 1800);
      }
    }
  }
  sleep(): void {
    this.song?.pause();
    void this.ctx?.suspend();
  }
  rouse(): void {
    if (!this.ctx) return;
    void this.ctx.resume();
    if (this.songOn && this.musicVolume > 0) void this.song?.play().catch(() => {});
  }
}
