import type { Creature } from '../actors/models';
import type { Ear } from '../audio/mic';
import { LONGEST, type OwnKey, ownKey, shape, type Slot, SLOTS, tidy, type Voices, type Whose } from '../audio/own';
import { clamp } from '../core/math';
import { h, type Kid, svg } from './dom';
import { type Press, sheet } from './programme';
import { type Key, t, whoName } from './text';

/** Lending them one's voice: the panel under the stage, where one of them stands at a microphone. */

/** What it needs from the rest of the game. */
export interface Booth {
  /** Who stands up there. */ readonly who: Creature;
  readonly ear: Ear;
  /** Has the owner of the phone been told what it is for? */ told: boolean;
  readonly voices: Voices;
  /** Puts it away for good; says whether there was room. */ keep(k: OwnKey, a: Float32Array): Promise<boolean>;
  drop(k: OwnKey): void;
  /** Not a sound from the theatre while somebody records. */ hush(on: boolean): void;
  /** Lets the one up there say it; for how long (seconds). */ play(k: OwnKey, s: Slot): number;
  /** What is seen of it on the stage. */
  readonly scene: {
    hear(s: Slot): void;
    say(s: Slot, secs: number): void;
    shrug(): void;
    rest(): void;
    loud: number;
  };
}

/** So long does one wait for somebody to say something, and so long is it quiet when they have said it (seconds). */
const WAIT = 4,
  QUIET = 0.5,
  /** The finger on the glass is heard as well. */ TAP = 0.12,
  /** In so many bars it is drawn. */ BARS = 20;
const ON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="12.500" rx="4" fill="#fff6e4"/><path d="M4.800 11.400a7.200 7.200 0 0 0 14.400 0M12 18.600V22M8.200 22h7.600" fill="none" stroke="#fff6e4" stroke-width="2.300" stroke-linecap="round"/></svg>',
  STOP =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.400" fill="#fff6e4"/></svg>',
  BIN =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7.500h14M9.500 7V4.500h5V7M7 7.500l.9 12.500h8.200L17 7.500M10.300 11v5.500M13.700 11v5.500" fill="none" stroke="#4a0d1c" stroke-width="2.100" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15l12.500-7.500z" fill="#4a0d1c"/></svg>';
/** On the button that leads here. */
export const MIC =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="1.800" width="8" height="12.800" rx="4" fill="#ffc247" stroke="#4a0d1c" stroke-width="1.800"/><path d="M4.600 11.200a7.400 7.400 0 0 0 14.800 0M12 18.600V22M8 22h8" fill="none" stroke="#4a0d1c" stroke-width="2.200" stroke-linecap="round"/><path d="M10.400 6h3.200M10.400 9h3.200" stroke="#4a0d1c" stroke-width="1.500" stroke-linecap="round"/></svg>';

/** What each of them is called, what one does to get it, and what one is told to do when it is time. */
const SAYS: Record<Slot, readonly [name: Key, how: Key, now: Key]> = {
  laugh: ['voiceLaugh', 'tryLaugh', 'nowLaugh'],
  ouch: ['voiceOuch', 'tryOuch', 'nowOuch'],
  burp: ['voiceBurp', 'tryBurp', 'nowBurp'],
};
/** What is in the way, if anything is. */
type Way = 'ask' | 'no' | 'none' | null;
interface Row {
  e: HTMLElement;
  rec: HTMLButtonElement;
  tape: HTMLButtonElement;
  bin: HTMLButtonElement;
}

export class Studio {
  private key: Whose;
  private way: Way = null;
  private wants: Slot = 'laugh';
  private rows = new Map<Slot, Row>();
  private line = h('p', 'lead');
  /** Somebody is at it. `said`: for how long there has been something to hear, `still`: and how long not since. */
  private live: {
    s: Slot;
    t: number;
    said: number;
    still: number;
    top: number;
    least: number;
    bars: number[];
  } | null = null;
  private plays: { s: Slot; t: number; secs: number; bars: number[] } | null = null;
  /** The phone is thinking. */ private busy = false;
  private gone = false;
  constructor(
    private b: Booth,
    private press: Press,
    private seg: (items: [Whose, string][], now: Whose, f: (v: Whose) => void, name: string) => HTMLElement,
    /** Whose page this is: somebody one has met, or everybody. */ private who: Whose,
    private again: () => void,
    private close: () => void,
  ) {
    this.key = who;
  }

  /** One of the pages here, as it is just now. */
  page(): HTMLElement {
    const name = this.who === '*' ? '' : whoName(this.who),
      e = this.way ? this.door(this.way) : this.desk(name);
    e.classList.add('booth');
    return e;
  }
  /** Before one gets in. */
  private door(w: Exclude<Way, null>): HTMLElement {
    const { ear } = this.b,
      go = (): void => {
        this.way = null;
        this.again();
      };
    return sheet(
      'door',
      [
        h(
          'h2',
          '',
          w === 'ask'
            ? t('voiceMay', { n: this.who === '*' ? t('voiceThem') : whoName(this.who) })
            : t(w === 'no' ? 'voiceShut' : 'voiceNone'),
        ),
        h(
          'p',
          'lead',
          t(w === 'ask' ? 'voiceWhy' : w === 'none' ? 'voiceNoMic' : ear.settings ? 'voiceNo' : 'voiceNoWeb'),
        ),
      ],
      w === 'ask'
        ? [this.press.ticket('voiceYes', () => void this.ask(), true), this.press.ticket('voiceLater', go)]
        : [
            w === 'no' && ear.settings
              ? this.press.ticket(
                  'voiceOpen',
                  () => {
                    ear.settings!();
                    go();
                  },
                  true,
                )
              : null,
            this.press.ticket('close', go, w !== 'no' || !ear.settings),
          ],
    );
  }
  /** The three of them. */
  private desk(name: string): HTMLElement {
    this.rows.clear();
    const all = SLOTS.map((s) => this.row(s)),
      title = name ? t('voiceOf', { n: name }) : t('voiceAll');
    this.say(null);
    return sheet(
      'desk',
      [
        h('h2', title.length > 22 ? 'long' : '', title),
        this.who === '*'
          ? null
          : this.seg(
              [
                [this.who, name],
                ['*', t('voiceFor')],
              ],
              this.key,
              (k) => {
                this.key = k;
                this.stop();
                this.fill();
                this.say(null);
              },
              t('voiceWhose'),
            ),
        h('div', 'tapes', ...all),
        this.line,
      ],
      [this.press.ticket('done', this.close, true)],
    );
  }
  private row(s: Slot): HTMLElement {
    const rec = h('button', 'rec'),
      tape = h('button', 'tape'),
      bin = h('button', 'bin', svg(BIN)),
      e = h('div', 'take', rec, tape, bin);
    this.press.tap(rec, () => void this.record(s));
    this.press.tap(tape, () => {
      if (this.found(s)) this.hear(s);
      else void this.record(s);
    });
    this.press.tap(bin, () => {
      this.stop();
      this.b.drop(ownKey(this.key, s));
      this.fill();
      this.say(null);
    });
    this.rows.set(s, { e, rec, tape, bin });
    this.fill(s);
    return e;
  }
  /** What is said under them: news, or what it is all about. */
  private say(news: string | null): void {
    this.line.textContent = news ?? t(this.key === '*' ? 'voiceShared' : 'voiceHere');
    this.line.classList.toggle('news', !!news);
    this.line.setAttribute('role', 'status');
  }

  /** The sound that is heard there: of its own, or the one for everybody. */
  private found(s: Slot): OwnKey | null {
    const { voices } = this.b,
      own = ownKey(this.key, s);
    return voices.get(own) ? own : this.key === '*' ? null : voices.of(this.key, s);
  }
  private fill(only?: Slot): void {
    for (const [s, r] of this.rows) {
      if (only && s !== only) continue;
      const l = this.live?.s === s ? this.live : null,
        k = this.found(s),
        own = k === ownKey(this.key, s),
        [title, how, now] = SAYS[s],
        name = t(title),
        bars = l ? Array.from({ length: BARS }, () => 0) : k ? shape(this.b.voices.get(k)!, BARS) : [];
      r.e.classList.toggle('live', !!l);
      r.rec.replaceChildren(svg(l ? STOP : ON));
      r.rec.setAttribute('aria-label', t(l ? 'voiceStop' : 'voiceRec', { s: name }));
      r.rec.disabled = r.tape.disabled = !l && (!!this.live || this.busy);
      r.tape.replaceChildren(
        ...([
          h('b', '', l ? t(now) : name),
          bars.length ? h('span', 'wave', ...bars.map((v) => bar(v))) : h('small', '', t(how)),
          k && !l && !own ? h('small', '', t('voiceBorrows')) : null,
          k && !l ? svg(PLAY) : null,
        ].filter(Boolean) as Kid[] as Node[]),
      );
      r.tape.classList.toggle('full', !!k && !l);
      r.tape.classList.toggle('lent', !!k && !own);
      r.tape.setAttribute('aria-label', k && !l ? t('voiceHear', { s: name }) : name);
      r.bin.setAttribute('aria-label', t('voiceDrop', { s: name }));
      r.bin.classList.toggle('away', !own || !k || !!l);
    }
  }

  // ---- recording
  private async record(s: Slot): Promise<void> {
    if (this.live) return this.finish(true);
    if (this.busy) return;
    this.stop();
    this.wants = s;
    this.busy = true;
    const may = await this.b.ear.may();
    this.busy = false;
    if (this.gone) return;
    if (may === 'yes') return this.begin(s);
    this.way = may;
    this.again();
    // (Whoever has been told once is not told again.)
    if (may === 'ask' && this.b.told) await this.ask();
  }
  private async ask(): Promise<void> {
    if (this.busy) return;
    this.b.told = this.busy = true;
    const may = await this.b.ear.ask();
    this.busy = false;
    if (this.gone) return void this.b.ear.off();
    // (Said "not now" to the phone: then not now. It can be asked once more.)
    this.way = may === 'yes' || may === 'ask' ? null : may;
    this.again();
    if (may === 'yes') await this.begin(this.wants);
  }
  private async begin(s: Slot): Promise<void> {
    this.busy = true;
    this.fill();
    this.b.hush(true);
    const on = await this.b.ear.on();
    this.busy = false;
    if (this.gone || !on) {
      this.b.hush(false);
      if (on) void this.b.ear.off();
      if (this.gone) return;
      this.fill();
      this.say(t('voiceBusy'));
      return;
    }
    this.live = { s, t: 0, said: 0, still: 0, top: 0, least: 1, bars: [] };
    this.b.scene.hear(s);
    this.fill();
    this.say(t('voiceListens'));
  }
  private async finish(tap: boolean): Promise<void> {
    const l = this.live;
    if (!l) return;
    this.live = null;
    this.busy = true;
    const heard = await this.b.ear.off();
    this.b.hush(false);
    this.busy = false;
    if (this.gone) return;
    const a = heard && tidy(heard, tap);
    if (!a) {
      this.b.scene.shrug();
      this.fill();
      this.say(t('voiceNobody'));
      return;
    }
    const k = ownKey(this.key, l.s);
    this.say(null);
    void this.b.keep(k, a).then((ok) => {
      if (!ok && !this.gone) this.say(t('voiceFull'));
    });
    this.fill();
    this.hear(l.s);
  }
  /** The one up there says it. */
  private hear(s: Slot): void {
    const k = this.found(s);
    if (!k || this.live || this.busy) return;
    const secs = this.b.play(k, s);
    this.plays = { s, t: 0, secs, bars: shape(this.b.voices.get(k)!, Math.max(1, Math.ceil(secs * 30))) };
    this.b.scene.say(s, secs);
  }
  /** Nobody records, and nothing is played. */
  private stop(): void {
    this.plays = null;
    for (const r of this.rows.values()) r.tape.style.removeProperty('--p');
    if (this.live) {
      this.live = null;
      void this.b.ear.off();
      this.b.hush(false);
    }
    this.b.scene.rest();
  }
  /** The phone has something else to do, or somebody leaves. */
  rest(): void {
    if (!this.live) return;
    this.stop();
    this.fill();
    this.say(null);
  }
  leave(): void {
    this.stop();
    this.gone = true;
  }

  update(dt: number): void {
    const l = this.live,
      p = this.plays,
      { scene, ear } = this.b;
    if (l) {
      const v = ear.level(),
        was = Math.floor((l.t / LONGEST) * BARS);
      l.t += dt;
      if (v < 0) return void this.finish(false);
      if (l.t < TAP) return;
      l.least = Math.min(l.least, v + 0.002);
      l.top = Math.max(l.top, v);
      if (v > Math.max(0.015, l.least * 3, l.top * 0.12)) {
        l.said += dt;
        l.still = 0;
      } else l.still += dt;
      scene.loud = clamp((v - l.least) / Math.max(0.12, l.top * 0.9));
      // The bars come as it is heard. (Nothing is lost while one draws breath: they begin when somebody says something.)
      if (l.said > 0) {
        const n = l.bars.length - 1,
          now = Math.floor((l.t / LONGEST) * BARS);
        if (n < 0 || now !== was) l.bars.push(v);
        else l.bars[n] = Math.max(l.bars[n]!, v);
        const all = this.rows.get(l.s)!.tape.querySelectorAll<HTMLElement>('.wave i'),
          at = Math.min(l.bars.length, BARS) - 1;
        all[at]?.style.setProperty('--h', String(clamp(l.bars.at(-1)! / Math.max(0.2, l.top))));
      }
      const spoken = l.said > 0.06;
      if (spoken ? l.still > QUIET || l.bars.length > BARS : l.t > WAIT) void this.finish(false);
    } else if (p) {
      p.t += dt;
      scene.loud = p.bars[Math.floor(p.t * 30)] ?? 0;
      const e = this.rows.get(p.s)?.tape;
      e?.style.setProperty('--p', String(clamp(p.t / p.secs)));
      if (p.t > p.secs + 0.2) {
        this.plays = null;
        e?.style.removeProperty('--p');
      }
    }
  }
}
const bar = (v: number): HTMLElement => {
  const e = h('i');
  e.style.setProperty('--h', v.toFixed(3));
  return e;
};
