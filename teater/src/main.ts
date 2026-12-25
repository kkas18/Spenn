import * as THREE from 'three';
import { CREATURES, HOUSE, loadModels, PROPS, setDetail } from './actors/models';
import type { Member } from './actors/cast';
import { Sound } from './audio/sound';
import { clamp } from './core/math';
import { Faults, phoneOf } from './faults';
import { Beat, dots, Governor, guess, Quality, STEPS, TIERS } from './gfx/quality';
import { initShared } from './gfx/skin';
import type { SetName } from './gfx/sets';
import { today } from './sim/day';
import { canDare, heads, isBoss, setOf, twists } from './sim/director';
import { bossOf } from './sim/plot';
import { cloths, Done, earned, FeatId, mark, missions, nearest, owed, reach } from './sim/goals';
import { isTreat } from './sim/perks';
import type { Ev, Mode, Offer, PerkId, Ruse, RuseKind, Shot } from './sim/types';
import { Snapshot, World } from './sim/world';
import { Best, face, life, met, read, ruse, Runs, Saved, store, tough, turn, unlock, waits, write } from './store';
import {
  bossHint,
  clothName,
  coming,
  dareName,
  getLang,
  newTrick,
  num,
  perkName,
  perkText,
  setLang,
  setName,
  t,
  twistName,
  ruseName,
  ruseTip,
  whoName,
  whoTip,
} from './ui/text';
import { review } from './ui/paper';
import { Popups } from './ui/popups';
import { Chat } from './ui/chat';
import { UI } from './ui/ui';
import { DISH } from './view/food';
import { perkIcon, PERK_COLOUR, twistIcon } from './view/icons';
import { GUESTS, Peek } from './view/peek';
import { entrance } from './view/forestage';
import { Theatre } from './view/theatre';
import { Dare, Sign, Title } from './view/title';
import { JOKES, prelude } from './view/prelude';
import { warm } from './view/warm';

/** What the phone's own app can do for the page. */
interface Host {
  buzz?(ms: number): void;
  ready?(): void;
  awake?(on: boolean): void;
  music?(): boolean;
  copy?(text: string): void;
  /** Why the phone closed the page the last time, if it did. Said once. */ gone?(): string;
  /** Is there anything to go back from? */ back?(any: boolean): void;
}
const host = (window as unknown as { SpennHost?: Host }).SpennHost;
type State = 'boot' | 'menu' | 'opening' | 'act' | 'clear' | 'choose' | 'fallen' | 'over';
/** So long after one joke before the lights go up (ms) is it before there is another. */
const REST = 3 * 3600e3;
/** Whoever has reached this act before knows how it is done: the first acts lose no time. */
const KNOWN = 6;
/** A run that ends in one of the first acts was a short one, and one that gets here has been far. */
const EARLY = 3,
  FAR = 10;
/** When the joke of each trick is over, and it is time to say what that was. (The bush is told of when it comes in.) */
const TOLD: Partial<Record<RuseKind, Ruse['now']>> = { swoon: 'peep', truce: 'flag', card: 'flop', bluff: 'slide' };
interface Finger {
  x: number;
  y: number;
  t: number;
}
/** What was done when (seconds from the page was asked for) before the doors opened. */
const startLog = (): string =>
  performance
    .getEntriesByType('mark')
    .map((m) => `${m.name} ${(m.startTime / 1000).toFixed(1)}`)
    .join(', ');

class Game {
  /** The red sign that dares one to a harder act. */ private dare: Dare | null = null;
  private r!: THREE.WebGLRenderer;
  private th!: Theatre;
  private snd = new Sound();
  private ui!: UI;
  private air = new Popups(document.getElementById('air')!);
  private chat = new Chat();
  private title!: Title;
  private peek!: Peek;
  private signs: Sign[] = [];
  private offers: Offer[] = [];
  private wd = new World(1);
  private state: State = 'boot';
  private paused = false;
  private t = 0;
  private last = 0;
  private saved: Saved = read();
  private faults = new Faults(store());
  /** So many pictures in a row have come to nothing. */ private failed = 0;
  /** Seconds from the page was asked for until the doors opened. */ private opened = 0;
  /** What the phone was last told about there being anything to go back from. */ private held: boolean | null = null;
  private gov!: Governor;
  private beat = new Beat();
  /** When the screen last asked for a picture. */ private asked = 0;
  /** Milliseconds the last picture kept us busy. */ private work = 0;
  private dirty = true;
  private hidden = false;
  private lost = false;
  private lit = false;
  private total = 1;
  private hurt = 0;
  private helped = 0;
  private gpu = '';
  /** The canvas in the screen's own dots, as the browser has measured it; and how many of them are drawn. */ private glass: [
    number,
    number,
  ] = [0, 0];
  private drawn: [number, number] = [1, 1];
  private after: { t: number; f: () => void }[] = [];
  private mounted = '';
  private acted = false;
  /** What this run has brought, and when that was last looked into. */ private won: {
    done: Done[];
    feats: FeatId[];
    cloth: number | null;
  } = { done: [], feats: [], cloth: null };
  private looked = 0;
  /** Who took a bun last, and what this run has been taken in by. */ private thief: Member | 'dukke' | null = null;
  private fooled: RuseKind[] = [];
  private aim = { on: false, pull: 0, x: 0, y: 0 };
  private ptr: { id: number; x: number; y: number; far: number; up: boolean; told: boolean; cut: boolean } | null =
    null;
  private lastTap = 0;
  /** Every finger on the glass, and where and when it came down. */ private fingers = new Map<number, Finger>();
  /** Two that came down together: a tap with both pauses. */ private two: { ids: Set<number>; t: number } | null =
    null;
  private wiping = false;

  async boot(): Promise<void> {
    performance.mark('script');
    this.heed();
    setLang(this.saved.set.lang);
    document.documentElement.lang = getLang();
    UI.lamps(0);
    UI.busy();
    const canvas = document.getElementById('stage') as HTMLCanvasElement;
    try {
      this.r = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch (e) {
      this.faults.note(e);
      UI.bootFail('failed', false);
      return;
    }
    this.watch();
    performance.mark('card');
    const r = this.r;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    const gl = r.getContext(),
      x = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '');
    const pin = this.saved.set.gfx;
    const q = new URLSearchParams(location.search).get('q') as Quality['name'] | null;
    this.gov = q ? new Governor(q, true) : pin === 'auto' ? this.auto() : new Governor(pin, true);
    initShared();
    // In the app of its own it may make itself heard before it is touched: then there is sound from the first moment.
    if (host) this.snd.wake();
    const tier = TIERS[this.gov.tier];
    try {
      await Promise.all([
        loadModels([...HOUSE, ...CREATURES, ...PROPS], (k) => UI.lamps(k * 0.65)),
        document.fonts?.load('800 40px Gluten').catch(() => {}),
        document.fonts?.load('700 40px Nunito').catch(() => {}),
      ]);
    } catch (e) {
      this.faults.note(e);
      UI.bootFail('lost', true);
      return;
    }
    performance.mark('models');
    setDetail(tier.light);
    this.th = new Theatre(r, tier, this.snd, this.air);
    this.title = new Title(this.th.scene);
    this.peek = new Peek(this.th.house);
    this.peek.remark = (k) => (this.state === 'menu' ? this.chat.next(k, this.saved, new Date()) : '');
    this.peek.onSneeze = (x) => {
      this.title.blow(x);
      this.th.stage.please(0.35);
    };
    this.th.buzz = (ms) => this.buzz(ms);
    this.snd.others = () => host?.music?.() ?? false;
    this.th.onGust = () => this.ui.gust();
    this.th.onInk = () => {
      if (!this.saved.seen.includes('wipe')) {
        this.saved.seen.push('wipe');
        this.say(t('wipe'), 2.4, 'high');
      }
    };
    this.ui = new UI(
      document.getElementById('ui')!,
      {
        press: () => {
          this.snd.wake();
          this.snd.play('click', { gain: 0.6 });
          this.buzz(8);
        },
        paper: (up) => this.snd.make(up ? 'paper' : 'lay', { gain: up ? 0.5 : 0.42, gap: 120 }),
        goOn: () => this.start(true),
        anew: () => this.start(false),
        mode: (m) => this.setMode(m),
        other: (m) => {
          this.saved.mode = m;
          this.again();
        },
        resume: () => this.pause(false),
        again: () => this.again(),
        menu: () => this.toMenu(),
        change: () => this.changed(),
        settings: () => this.ui.settings(),
        poster: () => this.poster(),
        daily: (on) => this.start(on, true),
        hang: (i) => this.dress(i),
        save: () => write(this.saved),
        report: () => this.report(),
        copy: (s) => this.copy(s),
        reel: (what, n) => this.reel(what, n),
        told: (medal) => {
          this.snd.play(medal ? 'harp' : 'reveal', { gain: medal ? 0.9 : 0.8 });
          this.th.stage.please(0.5);
        },
      },
      this.saved,
    );
    // What the best runs of earlier versions show has been done.
    for (const id of owed(Math.max(this.saved.best.vanlig.act, this.saved.best.lett.act)))
      if (!this.saved.won[id]) {
        this.saved.won[id] = today();
        this.saved.news.push(id);
      }
    this.th.stage.curtain.dress(this.saved.cloth);
    this.size();
    this.apply();
    this.set('natt');
    UI.lamps(0.7);
    performance.mark('stage');
    const live = !new URLSearchParams(location.search).has('still');
    await warm(this.th, live ? (k) => UI.lamps(0.7 + k * 0.25) : null);
    this.toMenu(true);
    this.overture();
    if (live) await this.first();
    performance.mark('pictures');
    UI.lamps(1);
    this.listen();
    this.last = performance.now();
    if (live) requestAnimationFrame((n) => this.frame(n));
    setTimeout(() => {
      UI.bootDone();
      host?.ready?.();
      // The phone's own log: if somebody waits long for the doors to open, it says for what (test/phone.sh shows it).
      if (host) console.info(`start: ${startLog()}`);
      this.opened = performance.now() / 1000;
    }, 120);
    (window as unknown as { ready: boolean; game: Game }).ready = true;
    (window as unknown as { game: Game }).game = this;
  }

  /** The doors do not open on a picture that is still being drawn. (What is new in it takes its time.) And then it is known what
   *  a picture costs here, before anybody has seen one. */
  private async first(): Promise<void> {
    let ms = Infinity;
    for (let i = 0; i < 3 && ms > 60; i++) {
      const from = performance.now(),
        seen = !this.hidden;
      this.th.draw(true);
      if (!(await this.th.settled())) return;
      // (Behind another app everything takes its time.)
      if (i && seen && !this.hidden) ms = Math.min(ms, performance.now() - from);
    }
    if (this.gov.begin(ms)) this.tuned();
  }

  // ------------------------------------------------------------ when something goes wrong

  /** From now on it is written down. */
  private heed(): void {
    const f = this.faults;
    f.on = () =>
      this.state === 'boot' || this.state === 'menu' ? this.state : `${this.wd.mode} ${this.wd.act.n} ${this.state}`;
    addEventListener(
      'error',
      (e) => {
        const from = e.target as HTMLImageElement | HTMLScriptElement | null;
        if (e instanceof ErrorEvent) f.note(e.error ?? `${e.message} (${e.filename}:${e.lineno}:${e.colno})`);
        else if (from?.src) f.note(`not loaded: ${from.src}`);
      },
      true,
    );
    addEventListener('unhandledrejection', (e) => f.note(e.reason));
    const why = host?.gone?.();
    if (why) f.note(`the phone closed the page: ${why}`);
  }
  /** A picture came to nothing. One is only noted. When none comes any more, the page begins again, from the act that is saved; and if
   *  that has just been tried, it says so. */
  private broke(e: unknown): void {
    setTimeout(() => {
      throw e;
    }); // so that everybody who listens for errors hears of it
    if (++this.failed !== 40) return;
    write(this.saved);
    const k = 'spenn.teater.again',
      now = Date.now();
    let was = 0;
    try {
      was = Number(sessionStorage.getItem(k));
      sessionStorage.setItem(k, String(now));
    } catch {
      was = now;
    }
    if (now - was > 60000) location.reload();
    else UI.bootFail('broke', true);
  }
  /** What there is to say about this phone and this game. */
  private report(): string {
    const { tier, scale, pinned } = this.gov,
      s = this.saved;
    return this.faults.report([
      `${phoneOf(navigator.userAgent)}${host ? ' · app' : ''}`,
      `${innerWidth}×${innerHeight} ×${(devicePixelRatio || 1).toFixed(2)} → ${this.drawn.join('×')} · ${this.gpu}`,
      `${tier} ×${scale.toFixed(2)}${pinned ? ' (!)' : ''} · ${this.opened.toFixed(1)} s`,
      `${s.plays} · ${Object.values(s.best)
        .map((b) => b.act)
        .join('/')}`,
    ]);
  }
  /** To the clipboard. The app can always do it; a browser may refuse. */
  private async copy(s: string): Promise<boolean> {
    if (host?.copy) {
      host.copy(s);
      return true;
    }
    try {
      await navigator.clipboard.writeText(s);
      return true;
    } catch {
      const a = document.createElement('textarea');
      a.value = s;
      a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text';
      document.body.append(a);
      a.select();
      const ok = document.execCommand('copy');
      a.remove();
      return ok;
    }
  }

  // ------------------------------------------------------------ the course of the evening

  private later(s: number, f: () => void): void {
    this.after.push({ t: s, f });
  }
  private set(name: SetName): void {
    const easy = this.wd.mode === 'lett',
      k = `${name} ${easy}`;
    if (this.mounted === k) return;
    this.mounted = k;
    this.th.mount(name, easy);
  }
  private toMenu(first = false): void {
    if (this.state !== 'boot' && this.state !== 'menu') this.note(false);
    this.won = { done: [], feats: [], cloth: null };
    this.after = [];
    this.ui.hush();
    this.ui.shut();
    this.paused = false;
    this.clearSigns();
    this.th.empty();
    this.air.clear();
    this.state = 'menu';
    this.wd = new World(1, this.saved.mode);
    this.wd.idle();
    this.wd.meets = (s) => this.met(s);
    this.th.stage.curtain.close();
    if (first) this.th.stage.curtain.open.set(0);
    this.title.show(true);
    this.peek.clear();
    this.peek.start();
    this.snd.cast(GUESTS);
    this.ui.hudOn(false);
    this.ui.hint(null);
    this.drawMenu();
    this.snd.tune(true);
    this.acted = false;
    if (!first) this.later(1.0, () => this.hang(false));
  }
  /** The first thing one sees is not the menu, but what the lamp finds before the house is lit (see view/prelude.ts). Not every time
   *  one looks in, and not for whoever wants it calm. */
  private overture(): void {
    const { saved: s, th } = this,
      q = new URLSearchParams(location.search),
      now = Date.now();
    let n = s.joke.n;
    // (`joke=1`: that one, whatever is said below. `joke` alone: as always, though the clock stands still.)
    if (q.get('joke')) n = Number(q.get('joke'));
    else if ((q.has('still') && !q.has('joke')) || s.set.calm || Math.abs(now - s.joke.at) < REST) return;
    s.joke = { n: (n + 1) % JOKES, at: now };
    write(s);
    this.ui.menu(false);
    this.peek.clear();
    this.snd.tune(false);
    th.fore.play(
      prelude(th.house, this.title, n),
      () => this.state === 'menu' && this.peek.start(),
      () => {
        if (this.state !== 'menu') return;
        this.drawMenu();
        this.snd.tune(true);
        th.stage.please(0.7);
      },
    );
  }
  private drawMenu(): void {
    turn(this.saved, today());
    this.ui.menu(true);
  }
  private poster(): void {
    turn(this.saved, today());
    this.ui.poster();
  }
  private setMode(m: Mode): void {
    this.saved.mode = m;
    write(this.saved);
    this.wd.mode = m;
    this.drawMenu();
  }
  /** Food thrown before the curtain goes up: at the letters, a nose, a sign. */
  private met(s: Shot): boolean {
    const juice = DISH.tomat.juice;
    if (this.state === 'choose') {
      if (s.z > 2.35 || s.z < 1.6) return false;
      for (const g of this.signs)
        if (g.has(s.x, s.y)) {
          this.splash(s, juice);
          this.choose(g, s.x);
          return true;
        }
      if (this.dare?.has(s.x, s.y)) {
        this.splash(s, juice);
        if (this.dare.ready) this.wager(s.x);
        return true;
      }
      return false;
    }
    if (s.z < 2.5 && s.z > 1.9 && Math.abs(s.y - this.title.y) < 0.75 && this.title.hit(s.x)) {
      this.splash(s, juice);
      this.snd.play('wood', { x: s.x });
      this.snd.play('metal', { x: s.x, gain: 0.5 });
      this.th.bits.sparks(new THREE.Vector3(s.x, s.y, s.z), 12, '#ffe0a0', 6);
      this.go();
      return true;
    }
    if (s.z < 2.9 && s.z > 1.3) {
      const who = this.peek.hit(s.x, s.y, juice);
      if (who) {
        this.splash(s, juice);
        this.snd.say(who, 'ouch', s.x, 0.9);
        this.th.hold(0.06);
        if (!this.saved.won.nose) this.award('nose');
        this.go();
        return true;
      }
    }
    if (s.z < 1.6) this.peek.poke(s.x, s.y);
    return false;
  }
  private splash(s: Shot, c: string): void {
    const p = new THREE.Vector3(s.x, s.y, s.z + 0.2);
    this.th.bits.splash(p, new THREE.Vector3(0, 0.3, 1), 22, c, 1.2);
    this.th.eye.bang(0.25);
    this.snd.play('splat', { x: s.x });
    this.buzz(20);
  }
  /** The first throw lifts the curtain, on the run that waits if there is one. */
  private go(): void {
    if (this.state === 'menu' && !this.acted) {
      this.acted = true;
      this.later(0.32, () => this.start(true));
    }
  }

  /** `on`: from where it was left, if it was. `day`: the challenge of the day, which has runs and records of its own. */
  private start(on: boolean, day = false): void {
    if (this.state !== 'menu' && this.state !== 'over') return;
    const s = this.saved,
      d = today();
    if (day && s.day.on !== d) {
      this.toMenu();
      this.poster();
      return;
    } // midnight has passed: there is another one now
    this.snd.wake();
    this.snd.tune(false);
    const run = on ? waits((day ? s.day : s).runs[s.mode]) : null;
    let n = 1;
    s.plays++;
    if (run) {
      this.wd = World.load(run);
      n = run.act;
    } else {
      this.wd = day ? World.of(d, s.mode) : new World(Math.floor(Math.random() * 1e9) + 1, s.mode);
      // Whoever has been this far before need not be shown the ropes again. (The show of the day is the same for everybody.)
      this.wd.brisk = !day && (s.mode === 'vrien' || s.best[s.mode].act >= KNOWN);
      this.wd.no = s.plays;
    }
    if (this.state === 'over') this.won = { done: [], feats: [], cloth: null };
    this.thief = null;
    this.fooled = [];
    this.ui.shut();
    this.th.fore.clear();
    this.title.show(false);
    this.peek.stop();
    this.ui.menu(false);
    this.ui.points(this.wd.score, true);
    this.ui.streak(1);
    // Left while the signs were hanging there: they are still there.
    if (run?.pick) {
      this.wd.act.n = n - 1;
      this.ui.hudOn(true);
      this.ui.act(n - 1, 0);
      this.offer();
    } else this.open(n);
  }
  /** Up with the curtain. */
  private open(n: number): void {
    this.state = 'opening';
    this.wd.idle();
    this.wd.act.n = n;
    this.set(setOf(n));
    this.park({ ...this.wd.save(), act: n });
    write(this.saved);
    this.ui.hudOn(true);
    this.ui.between(false);
    this.ui.act(n, 0);
    this.ui.streak(this.wd.mult);
    this.ui.points(this.wd.score, true);
    const boss = isBoss(n),
      bad = twists(n, this.wd.seed, this.wd.mode, this.wd.dared),
      dared = this.wd.dared && canDare(n, this.wd.mode);
    this.ui.stake(false);
    if (boss && !this.saved.set.calm) return this.entrance(n);
    this.later(0.12, () => {
      this.ui.card(
        t('act', { n }),
        boss
          ? coming(bossOf(n))
          : dared
            ? t('dared', { w: twistName(bad).toLowerCase() })
            : bad.length
              ? twistName(bad)
              : setName(setOf(n)),
        boss ? 2300 : bad.length ? 2100 : 1800,
        boss ? 'gold' : bad.length ? `twist${dared ? ' dare' : ''}` : '',
      );
      if (bad.includes('storm')) this.snd.make('thunder', { gain: 0.6, delay: 0.1 });
      this.snd.make(boss ? 'roll' : 'drape', { gain: boss ? 0.8 : 0.7 });
      if (!boss) this.snd.play('intro', { gain: 0.8, delay: 0.05 });
    });
    this.later(boss ? 1.0 : 0.3, () => {
      this.peek.clear();
      this.th.stage.curtain.open.to = 1;
      if (boss) this.snd.make('drape', { gain: 0.6 });
      this.th.stage.please(0.8);
    });
    this.later(boss ? 1.8 : 0.95, () => this.play(n));
  }
  /** A boss does not just turn up. He comes out before the curtain first, and has the lamp to himself: all of it the first
   *  time one meets him, the end of it after that. A touch is enough to get on with it. */
  private entrance(n: number): void {
    const who = bossOf(n),
      again = n > 15;
    let told = false;
    const name = (): void => {
      told = true;
      this.ui.marquee(who, t('act', { n }), whoName(who), again ? newTrick(who) : '');
      this.snd.make('ooh', { gain: 0.4, gap: 0 });
      this.th.stage.please(0.4);
    };
    this.ui.hudOn(false);
    this.peek.clear();
    this.snd.cast([who, ...(who === 'snorre' ? (['dukke'] as const) : [])]);
    this.snd.make('off', { gain: 0.35 });
    this.snd.make('roll', { gain: 0.8, delay: 0.05 });
    this.th.fore.play(entrance(this.th.house, who, !this.saved.seen.includes(`m:${who}`), name, [t('pardon')]), () => {
      if (!told) name();
      this.ui.hudOn(true);
      this.th.stage.curtain.open.to = 1;
      this.snd.make('drape', { gain: 0.7 });
      this.th.stage.please(0.8);
      this.later(0.8, () => this.play(n));
    });
  }
  /** The unfinished runs of this kind: the ordinary ones, or those of the day. */
  private get runs(): Runs {
    return (this.wd.day ? this.saved.day : this.saved).runs;
  }
  private park(r: Snapshot | null): void {
    this.runs[this.wd.mode] = r;
  }
  private play(n: number): void {
    this.th.empty();
    this.wd.begin(n);
    this.state = 'act';
    this.ui.playing(true);
    const { cues } = this.wd.act;
    this.total = cues.reduce((s, c) => s + heads(c), 0) || 1;
    // (Their voices are to be there before they are. Snorre brings his dolls.)
    this.snd.cast(cues.flatMap((c) => (c.kind === 'snorre' ? [c.kind, 'dukke'] : [c.kind])));
    this.hurt = this.wd.plate;
    this.helped = 0;
    const a = this.wd.act;
    this.ui.stake(a.dared);
    for (const k of a.twist)
      if (!this.saved.seen.includes(k)) {
        this.saved.seen.push(k);
        this.later(1.9, () => {
          if (this.state === 'act') {
            this.say(t(({ dark: 'hintDark', storm: 'hintStorm', moon: 'hintMoon' } as const)[k]), 4.2, 'low');
          }
        });
        break;
      }
  }
  private cleared(won: 'bun' | 'bonus' | null): void {
    this.state = 'clear';
    const n = this.wd.act.n,
      whole = this.wd.plate >= this.hurt;
    let sub = '';
    if (whole) {
      const b = this.wd.earn((won === 'bonus' ? 100 : 50) * n);
      sub = won === 'bun' ? t('dareWon') : `${t(won ? 'dareBonus' : 'perfect')} +${b}`;
      this.later(0.6, () => this.ui.points(this.wd.score));
    }
    this.ui.hint(null);
    this.ui.king(null);
    this.ui.stake(false);
    this.park({ ...this.wd.save(), act: n + 1, pick: true });
    this.keep();
    this.visit();
    this.reap(true);
    this.note(false);
    if (isBoss(n) && this.wd.mode !== 'lett' && unlock(this.saved)) this.ui.opened('vrien');
    write(this.saved);
    this.later(0.15, () => this.ui.card(t('clear'), sub, 1850, 'gold'));
    this.later(0.7, () => this.ui.playing(false));
    this.later(1.15, () => {
      this.th.stage.curtain.close();
      this.snd.make('drape', { gain: 0.6 });
    });
    // Behind the curtain the next scenery is put up before the signs come: both at once would be felt.
    this.later(1.93, () => {
      this.th.empty();
      if (this.th.stage.curtain.shut) this.set(setOf(n + 1));
    });
    this.later(2.0, () => (this.hang() ? this.later(2.0, () => this.offer()) : this.offer()));
  }
  private offer(): void {
    const wd = this.wd,
      list = wd.offer(),
      more = canDare(wd.act.n + 1, wd.mode);
    this.th.empty();
    this.set(setOf(wd.act.n + 1));
    const n = wd.act.n;
    wd.idle();
    wd.act.n = n;
    this.state = 'choose';
    this.ui.between(true);
    wd.meets = (s) => this.met(s);
    this.offers = list;
    const Y = more ? [7.1, 5.47, 3.84] : [6.95, 5.2, 3.45];
    this.signs = list.map((k, i) => {
      const l = isTreat(k) ? 1 : wd.perks[k] + 1;
      return new Sign(
        this.th.scene,
        {
          title: perkName(k),
          text: perkText(k, l),
          level: l > 1 && k !== 'bun' ? `${'★'.repeat(Math.min(l, 3))}` : '',
          colour: PERK_COLOUR[k],
          icon: perkIcon(k),
        },
        i,
        Y[i]!,
        0.12 + (list.length - 1 - i) * 0.14,
      );
    });
    this.signs.forEach((_, i) => this.snd.play('creak', { gain: 0.5, delay: 0.15 + i * 0.16, gap: 0 }));
    this.snd.play('reveal', { gain: 0.7, delay: 0.3 });
    this.later(1.3, () => {
      if (this.state === 'choose')
        this.ui.hint(
          t(
            this.saved.mode === 'lett'
              ? 'chooseEasy'
              : more && !this.saved.seen.includes('dare')
                ? 'chooseDare'
                : 'choose',
          ),
          null,
          more ? 'low' : 'mid',
        );
    });
    if (more) {
      const w = twists(n + 1, wd.seed, wd.mode, true);
      this.dare = new Dare(
        this.th.scene,
        {
          title: dareName(w),
          yes: t('dareYes'),
          text: `${t('dareWhat')} ${t(wd.full ? 'dareFull' : 'darePrize')}`,
          icon: twistIcon(w),
        },
        2.21,
        0.75,
      );
      if (wd.dared) this.dare.turn(true);
      this.snd.play('creak', { gain: 0.5, delay: 0.85, gap: 0 });
    }
  }
  /** The red sign was hit: harder, please, or perhaps not after all. */
  private wager(x: number): void {
    const on = (this.wd.dared = !this.wd.dared),
      d = this.dare!;
    d.turn(on, x);
    if (!this.saved.seen.includes('dare')) {
      this.saved.seen.push('dare');
      this.ui.hint(t('choose'), null, 'low');
    }
    this.park({ ...this.wd.save(), act: this.wd.act.n + 1, pick: true });
    write(this.saved);
    this.snd.play('metal', { gain: 0.6 });
    if (on) {
      this.snd.make('cymbal', { gain: 0.7 });
      this.snd.make('ooh', { gain: 0.7, delay: 0.1, gap: 0 });
      this.snd.say('kong', 'laugh', 0, 0.7);
      this.th.stage.please(0.5);
      const p = new THREE.Vector3(0, d.y, 2.6);
      this.th.bits.sparks(p, 26, '#ffd23e', 8);
      this.th.bits.stars(p, 8, 5, 0.15);
      this.buzz(40);
    } else this.snd.make('off', { gain: 0.5 });
  }
  private choose(g: Sign, x: number): void {
    if (this.state !== 'choose') return;
    const k = this.offers[g.i]!;
    this.state = 'opening';
    this.wd.take(k);
    this.wd.drain();
    this.ui.hint(null);
    for (const q of this.signs) q.choose(q === g, x);
    this.dare?.leave(this.wd.dared ? 0.5 : 0.12);
    this.snd.play('record', { gain: 0.8 });
    this.snd.make('cheer', { gain: 0.5, gap: 0 });
    this.th.stage.please(0.6);
    const p = new THREE.Vector3(0, g.y, 2.6);
    this.th.bits.confetti(p, new THREE.Vector3(0, 0.5, 0.4), 40, 7, 1.2);
    this.th.bits.stars(p, 10, 5, 0.16);
    this.later(0.85, () => this.open(this.wd.act.n + 1));
    this.later(2.1, () => this.clearSigns());
  }
  private clearSigns(): void {
    this.signs.forEach((s) => s.dispose());
    this.signs = [];
    this.dare?.dispose();
    this.dare = null;
  }
  /** The records this run is measured by. */
  private get board(): Best {
    return (this.wd.day ? this.saved.day : this.saved).best[this.wd.mode];
  }
  private keep(): boolean {
    const b = this.board,
      rec = this.wd.score > b.score;
    b.score = Math.max(b.score, Math.floor(this.wd.score));
    b.act = Math.max(b.act, this.wd.act.n);
    return rec;
  }
  private fell(): void {
    this.state = 'fallen';
    const wd = this.wd,
      old = this.board.score,
      rec = this.keep() && old > 0;
    this.park(null);
    this.visit();
    this.reap(true);
    const near = nearest(this.saved.quests[wd.mode], wd)?.s ?? null,
      tip = this.tip(),
      { thief } = this,
      paper = review({
        ...{ mode: wd.mode, day: wd.day, act: wd.act.n, hits: wd.hits, streak: wd.bestStreak, tally: { ...wd.tally } },
        ...{ score: Math.floor(wd.score), before: old, thief, fooled: this.fooled },
      });
    this.note(true);
    write(this.saved);
    this.ui.hint(null);
    this.ui.king(null);
    if (!rec) this.later(1.25, () => this.snd.make('trombone', { gain: 0.55 }));
    this.later(1.7, () => {
      this.th.stage.curtain.close();
      this.snd.make('drape', { gain: 0.6 });
    });
    const show = (): void => {
      const n = wd.act.n;
      this.th.empty();
      wd.idle();
      wd.act.n = n;
      this.state = 'over';
      this.ui.hudOn(false);
      this.peek.start(true);
      this.ui.over({
        score: Math.floor(wd.score),
        best: this.board,
        record: rec,
        act: n,
        hits: wd.hits,
        kos: wd.kos,
        streak: wd.bestStreak,
        day: wd.day,
        ...this.won,
        near,
        tip,
        run: wd,
        thief: thief ? whoName(thief) : '',
        paper,
      });
      if (this.saved.set.calm) this.reel('land', paper.dice);
    };
    this.later(2.7, () => (this.hang() ? this.later(2.1, show) : show()));
  }
  /** On the last page: the score runs up, the critic throws his die, and the house has something to say to that. */
  private reel(what: 'count' | 'roll' | 'land', n: number): void {
    const { snd, th } = this;
    if (what === 'count') return snd.play('count', { gain: 0.16, rate: 0.8 + 0.7 * n, gap: 50 });
    if (what === 'roll') return snd.make('rattle', { gain: 0.5 });
    snd.make('dice', { gain: 0.8 });
    if (n === 6) {
      snd.play('record', { gain: 0.9, delay: 0.1 });
      th.cannons(50);
      th.bits.rain(80);
    } else if (n === 5) snd.make('cheer', { gain: 0.5, delay: 0.12, gap: 0 });
    else if (n <= 2) snd.make('giggles', { gain: 0.3, delay: 0.2 });
    th.stage.please([0, 0, 0.1, 0.2, 0.4, 0.8, 1][n]!);
  }
  /** Somebody whom another way of playing might suit better is told so, once: after a few runs in a row that were over early, or one that
   *  went far. */
  private tip(): Mode | null {
    const s = this.saved,
      w = this.wd,
      n = w.act.n,
      once = (m: Mode, ok: boolean): Mode | null => {
        const k = `tip:${m}`;
        if (!ok || s.best[m].act || s.seen.includes(k)) return null;
        s.seen.push(k);
        return m;
      };
    if (w.day || !w.kos) return null;
    if (w.mode === 'lett') return once('vanlig', n >= FAR);
    if (w.mode === 'vrien') return null;
    s.brief = n <= EARLY ? s.brief + 1 : 0;
    return once('lett', s.brief >= 3 && s.best.vanlig.act < KNOWN) ?? once('vrien', n >= FAR && tough(s));
  }
  private again(): void {
    const day = !!this.wd.day;
    this.park(null);
    if (this.state !== 'over') {
      this.note(true);
      this.th.empty();
      this.state = 'over';
      this.th.stage.curtain.close();
    }
    this.after = [];
    this.paused = false;
    this.clearSigns();
    this.air.clear();
    this.start(false, day);
  }

  // ------------------------------------------------------------ what there is to go for

  /** Gives what has been earned, at once. `end`: the act is over. */
  private reap(end = false): void {
    const s = this.saved,
      w = this.wd,
      got = reach(s.quests[w.mode], w);
    for (const [m, n] of w.felled) s.off[m] = (s.off[m] ?? 0) + n;
    w.felled.clear();
    for (const [k, n] of w.wise) s.wise[k] = (s.wise[k] ?? 0) + n;
    w.wise.clear();
    for (const d of got) {
      this.won.done.push(d);
      this.ui.done(d);
    }
    for (const id of earned(s.won, w, life(s), end)) this.award(id);
    if (!got.length) return;
    const n = missions(Object.values(s.quests)),
      had = cloths(n - got.length),
      has = cloths(n);
    if (has > had) {
      s.cloth = this.won.cloth = has - 1;
      for (let i = had; i < has; i++) s.news.push(`c${i}`);
    }
    write(s);
  }
  private award(id: FeatId): void {
    this.saved.won[id] = today();
    this.saved.news.push(id);
    this.won.feats.push(id);
    this.ui.won(id);
    write(this.saved);
  }
  /** Remembers how near the missions came. */
  private note(ended: boolean): void {
    mark(this.saved.quests[this.wd.mode], this.wd, ended);
  }
  /** Counts the days on which the challenge of the day was played: an act of it, or to its end. */
  private visit(): void {
    const d = this.saved.day,
      n = this.wd.day;
    if (n && d.last !== n) {
      d.last = n;
      d.days++;
    }
  }
  /** A curtain that has been won is hung up as soon as the old one is down. Says whether there was one. */
  private hang(say = true): boolean {
    const n = this.saved.cloth;
    if (this.th.stage.curtain.cloth === n) return false;
    this.dress(n, 1.3);
    if (say) {
      this.ui.card(t('clothNew'), clothName(n), 2100, 'gold');
      this.snd.make('cheer', { gain: 0.6, delay: 0.5 });
      this.th.stage.please(1);
    }
    return true;
  }
  private dress(i: number, secs = 0.9): void {
    this.saved.cloth = i;
    write(this.saved);
    this.th.stage.curtain.dress(i, secs);
    this.snd.make('drape', { gain: 0.6 });
    this.snd.play('harp', { gain: 0.6, delay: 0.1 });
    this.dirty = true;
  }

  // ------------------------------------------------------------ settings, pause, the app going away

  private changed(): void {
    const s = this.saved.set,
      was = getLang();
    setLang(s.lang);
    document.documentElement.lang = s.lang;
    if (was !== s.lang && this.state === 'menu') this.drawMenu();
    this.apply();
    write(this.saved);
  }
  private apply(): void {
    const s = this.saved.set;
    document.documentElement.classList.toggle('big', s.big);
    if (Sign.big !== s.big) {
      Sign.big = s.big;
      for (const q of this.signs) q.repaint();
      this.dare?.repaint();
    }
    this.snd.setVolume(s.volume);
    this.snd.setMusic(s.music ? 0.7 : 0);
    this.th.soft = s.calm;
    const pinned = s.gfx !== 'auto';
    if (pinned && !(this.gov.pinned && this.gov.tier === s.gfx)) {
      this.gov = new Governor(s.gfx as Quality['name'], true);
      this.retune();
    } else if (!pinned && this.gov.pinned && !new URLSearchParams(location.search).has('q')) {
      this.gov = this.auto();
      this.retune();
    }
  }
  /** As much as this phone was found to manage the last time, or else what one would think of it. */
  private auto(): Governor {
    const nav = navigator as Navigator & { deviceMemory?: number },
      l = this.saved.look;
    if (l && l.gpu === this.gpu) return new Governor(l.tier, false, l);
    return new Governor(guess(this.gpu, nav.hardwareConcurrency ?? 4, nav.deviceMemory ?? 4));
  }
  /** Something was found out about this phone: it is done at once, and remembered. */
  private tuned(): void {
    this.retune();
    if (this.gov.pinned) return;
    this.saved.look = { v: STEPS, gpu: this.gpu, ...this.gov.found };
    write(this.saved);
  }
  private retune(): void {
    this.th.q = TIERS[this.gov.tier];
    setDetail(this.th.q.light);
    const k = this.th.stage.key.shadow;
    if (k.mapSize.x !== this.th.q.shadow) {
      k.mapSize.set(this.th.q.shadow, this.th.q.shadow);
      k.map?.dispose();
      k.map = null;
    }
    for (const b of this.th.stage.beams) b.m.visible = this.th.q.beams;
    this.size();
  }
  private buzz(ms: number): void {
    if (!this.saved.set.buzz || ms < 8) return;
    if (host?.buzz) host.buzz(ms);
    else {
      try {
        navigator.vibrate?.(ms);
      } catch {
        /* not allowed */
      }
    }
  }
  private pause(on: boolean): void {
    if (on === this.paused) return;
    if (on && (this.state === 'menu' || this.state === 'over' || this.state === 'boot' || this.state === 'fallen'))
      return;
    this.paused = on;
    this.dirty = true;
    this.forget();
    if (on) {
      this.snd.play('pause', { gain: 0.7 });
      this.snd.clap(0);
      this.snd.house(0);
      this.ui.pause(this.wd);
    } else {
      this.snd.play('resume', { gain: 0.7 });
      this.ui.shut();
      this.last = performance.now();
    }
  }
  /** The back button. Says whether there was anything to go back from. */
  back(): boolean {
    if (this.state === 'boot') return false;
    if (this.ui.open) {
      if (this.state === 'over') {
        this.toMenu();
        return true;
      }
      this.ui.back();
      if (!this.ui.open && this.paused) this.pause(false);
      return true;
    }
    if (this.state === 'menu') return false;
    if (this.state === 'fallen') return true;
    this.pause(true);
    return true;
  }
  private away(h: boolean): void {
    this.hidden = h;
    if (h) {
      this.forget();
      this.pause(true);
      this.snd.sleep();
      write(this.saved);
      this.faults.save();
    } else {
      if (this.lost) {
        location.reload();
        return;
      }
      this.snd.rouse();
      this.last = performance.now();
      this.dirty = true;
    }
  }

  /** Known from the first moment: some go out again while it loads, and then it must not begin to play in their pocket. */
  private watch(): void {
    const c = this.r.domElement;
    document.addEventListener('visibilitychange', () => this.away(document.hidden));
    if (document.hidden) this.away(true);
    // The phone may take the graphics card away while the app is in the background. The act is saved, so begin again from there.
    c.addEventListener('webglcontextlost', (e) => {
      this.faults.note('the phone took the graphics card away');
      e.preventDefault();
      this.lost = true;
      this.pause(true);
      if (!this.hidden) setTimeout(() => location.reload(), 2500);
    });
    c.addEventListener('webglcontextrestored', () => location.reload());
  }

  // ------------------------------------------------------------ fingers

  private listen(): void {
    const c = this.r.domElement;
    c.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    addEventListener('pointerup', (e) => this.up(e));
    addEventListener('pointercancel', (e) => {
      this.fingers.delete(e.pointerId);
      if (this.two?.ids.has(e.pointerId)) this.two = null;
      if (this.ptr?.id === e.pointerId) this.drop();
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener(
      'touchmove',
      (e) => {
        if (!(e.target as HTMLElement).closest?.('.page')) e.preventDefault();
      },
      { passive: false },
    );
    document.addEventListener('dblclick', (e) => e.preventDefault());
    addEventListener('resize', () => this.size());
    // A page is seldom a whole number of dots wide (411.43 × 2.625): only the browser knows how many there really are.
    try {
      new ResizeObserver(([e]) => {
        const s = e?.devicePixelContentBoxSize?.[0];
        if (!s || (s.inlineSize === this.glass[0] && s.blockSize === this.glass[1])) return;
        this.glass = [s.inlineSize, s.blockSize];
        this.size();
      }).observe(c, { box: 'device-pixel-content-box' });
    } catch {
      /* it will have to be near enough */
    }
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'p') {
        e.preventDefault();
        this.back();
      }
    });
  }
  /** When the finger did it, not when a busy phone got round to hearing of it. */
  private when(e: PointerEvent): number {
    const n = performance.now();
    return e.timeStamp > 0 && e.timeStamp <= n && n - e.timeStamp < 5000 ? e.timeStamp : n;
  }
  private down(e: PointerEvent): void {
    // The first finger on the glass: whatever was there before is gone, also if nobody told us so.
    if (e.isPrimary) this.forget();
    this.snd.wake();
    if (this.state === 'menu') this.snd.tune(true);
    // It cuts short whatever goes on in front of the curtain. As a tap that is all it does: nothing is thrown at whatever comes
    // into sight there. (As a pull it is a pull.)
    const cut = !this.paused && this.th.fore.on;
    if (cut) this.th.fore.skip();
    const f: Finger = { x: e.clientX, y: e.clientY, t: this.when(e) },
      last = [...this.fingers].pop();
    this.fingers.set(e.pointerId, f);
    try {
      this.r.domElement.setPointerCapture(e.pointerId);
    } catch {
      /* a quick tap is over already, and counts all the same */
    }
    // One of them aims: another finger, or the edge of a hand, changes nothing.
    if (this.aim.on || this.state === 'boot' || this.state === 'over') return;
    // Two at once: perhaps a tap with both. One that has lain there for a while is a hand at rest, and not in the way.
    if (last && f.t - last[1].t < 150) {
      this.two = { ids: new Set([last[0], e.pointerId]), t: f.t };
      this.drop();
      return;
    }
    if (!this.paused) this.take(e.pointerId, f, cut);
  }
  /** This is the finger that plays now. */
  private take(id: number, f: Finger, cut = false): NonNullable<typeof this.ptr> {
    this.two = null;
    this.ptr = { id, x: f.x, y: f.y, far: 0, up: false, told: false, cut };
    this.wiping = false;
    if (this.th.lens.on) {
      this.th.wipe(f.x, f.y, true);
      this.wiping = true;
    }
    return this.ptr;
  }
  private move(e: PointerEvent): void {
    let p = this.ptr;
    if (!p && !this.paused) {
      // One that was down already, and starts to pull.
      const f = this.fingers.get(e.pointerId);
      if (f && this.state !== 'over' && Math.hypot(e.clientX - f.x, e.clientY - f.y) > 14)
        p = this.take(e.pointerId, f);
    }
    if (!p || e.pointerId !== p.id) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      this.up(e, true);
      return;
    }
    if (this.th.lens.on) {
      this.th.wipe(e.clientX, e.clientY, !this.wiping);
      this.wiping = true;
    }
    this.draw(e, p);
  }
  /** So far a finger may slip, and it is still a tap. Where taps throw, small fingers get more. */
  private get slip(): number {
    return this.saved.mode === 'lett' || this.state === 'menu' || this.state === 'choose' ? 34 : 12;
  }
  /** The finger is here now, and the slingshot is drawn that far. */
  private draw(e: PointerEvent, p: NonNullable<typeof this.ptr>): void {
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y,
      d = Math.hypot(dx, dy);
    p.far = Math.max(p.far, d);
    // Upwards, towards what is to be hit: no slingshot is drawn that way, but children try. It aims where the finger is, or it rests and says how.
    if (-dy > Math.max(this.aim.on && !p.up ? 36 : this.slip, Math.abs(dx))) {
      const on = !this.wiping && (this.saved.mode === 'lett' || this.state === 'menu' || this.state === 'choose'),
        a = on ? this.there(e.clientX, e.clientY) : this.aim;
      p.up = true;
      this.aim = { on, pull: on ? 0.5 : 0, x: a.x, y: a.y };
      this.wd.aim = { on, x: a.x, y: a.y };
      if (this.state === 'act' && !on && !this.wiping && !p.told) {
        p.told = true;
        this.how();
      }
      return;
    }
    p.up = false;
    const H = this.th.H,
      W = this.th.W,
      len = [0.74, 1, 1.32][this.saved.set.pull]! * clamp(H / 800, 0.78, 1.3),
      room = H - 10 - p.y;
    const fy = Math.max(105, Math.min(230 * len, room)),
      fx2 = Math.min(118 * len, W * 0.36);
    if (d < this.slip && !this.aim.on) return;
    const reach = Math.min(3.35, (16 * this.th.eye.tan * W) / H + 0.15),
      x = clamp(-dx / fx2, -1.05, 1.05) * reach,
      y = 0.9 + clamp(dy / fy, -0.12, 1.04) * 8.3;
    if (!this.aim.on) this.snd.play('twang', { gain: 0.35, rate: 0.8, gap: 200 });
    this.aim = { on: true, pull: clamp(Math.hypot((dx / fx2) * 0.5, dy / fy), 0.08, 1), x, y };
    this.wd.aim = { on: true, x, y };
  }
  private up(e: PointerEvent, late = false): void {
    this.fingers.delete(e.pointerId);
    if (this.two?.ids.delete(e.pointerId) && !this.two.ids.size) {
      const quick = this.when(e) - this.two.t < 350;
      this.two = null;
      if (quick) this.pause(!this.paused);
      return;
    }
    const p = this.ptr;
    if (!p || e.pointerId !== p.id) return;
    // A busy phone may tell where the finger came down and where it left, and nothing of the way between. A mouse let go of outside the window is somewhere else by now.
    if (!late) this.draw(e, p);
    this.ptr = null;
    this.th.lens.lift();
    if (this.aim.on) {
      const dy = e.clientY - p.y,
        dx = e.clientX - p.x;
      if (Math.hypot(dx, dy) > 14) {
        this.wd.release();
        this.thrown();
      }
      this.aim.on = false;
      this.aim.pull = 0;
      this.wd.aim.on = false;
      return;
    }
    if (this.paused || p.cut || p.far > this.slip) return;
    const easy = this.saved.mode === 'lett',
      now = this.when(e);
    const g =
      this.state === 'choose'
        ? [...this.signs, ...(this.dare ? [this.dare] : [])].find((s) => {
            const q = this.th.onStage(p.x, p.y, 2.2);
            return s.has(q.x, q.y);
          })
        : undefined;
    if (easy || g || this.state === 'menu') {
      this.wd.aim = { on: false, ...this.there(p.x, p.y) };
      if (this.wd.release()) this.thrown();
      return;
    }
    if (now - this.lastTap < 340) {
      this.lastTap = 0;
      this.pause(true);
    } else {
      this.lastTap = now;
      if (this.state === 'act' && this.helped < 2) {
        this.helped++;
        this.how();
      }
    }
  }
  /** The place on the stage that a finger points at. */
  private there(x: number, y: number): { x: number; y: number } {
    const l = this.wd.lobby,
      q = this.th.onStage(x, y, l ? 1.7 : 0),
      z = l ? 16 / (16 - 1.7) : 1;
    return { x: q.x * z, y: 6 + (q.y - 6) * z };
  }
  private how(): void {
    this.ui.hint(t('hintPull'), 'pull', 'low');
    this.later(2.6, () => this.ui.hint(null));
  }
  private thrown(): void {
    if (this.state === 'act' && !this.saved.seen.includes(this.wd.mode)) {
      this.saved.seen.push(this.wd.mode);
      this.ui.hint(null);
    }
  }
  /** As if no finger were there. */
  private forget(): void {
    this.fingers.clear();
    this.two = null;
    this.drop();
  }
  /** Lets go without throwing. */
  private drop(): void {
    this.ptr = null;
    this.aim.on = false;
    this.aim.pull = 0;
    this.wd.aim.on = false;
  }

  // ------------------------------------------------------------ the picture

  private size(): void {
    const w = innerWidth,
      h = innerHeight,
      k = devicePixelRatio || 1,
      [gw, gh] = this.glass,
      known = Math.abs(gw - w * k) < 2 && Math.abs(gh - h * k) < 2;
    this.drawn = dots(
      known ? gw : Math.round(w * k),
      known ? gh : Math.round(h * k),
      k,
      TIERS[this.gov.tier],
      this.gov.scale,
    );
    this.r.setPixelRatio(1);
    this.r.setSize(...this.drawn, false);
    this.th.resize(w, h);
    const half = this.th.eye.tan * (w / h);
    this.title.fit((16 - this.title.z) * half);
    Sign.fit((16 - 2.2) * half, this.drawn[0]);
    this.dirty = true;
  }
  private frame(now: number): void {
    requestAnimationFrame((n) => this.frame(n));
    const due = this.beat.ask(now - this.asked);
    this.asked = now;
    if (!due) return;
    const lit = !this.paused && !this.hidden && this.state !== 'menu' && this.state !== 'over';
    if (lit !== this.lit) {
      this.lit = lit;
      host?.awake?.(lit);
    }
    if (this.hidden) return;
    const ms = now - this.last;
    this.last = now;
    const { state } = this,
      still = state === 'menu' || state === 'choose' || state === 'over';
    if (!this.paused && this.gov.frame(ms, this.work, state === 'act', still)) this.tuned();
    const from = performance.now();
    if (!this.paused && state === 'act') this.faults.picture(ms);
    try {
      this.step(clamp(ms / 1000, 0, 0.05));
      if (!this.paused || this.dirty) {
        this.dirty = false;
        this.th.draw();
      }
      this.failed = 0;
    } catch (e) {
      this.broke(e);
    }
    this.work = performance.now() - from;
    const any = this.ui.open || this.state !== 'menu';
    if (any !== this.held) host?.back?.((this.held = any));
  }
  /** One moment of everything. */
  step(dt: number): void {
    if (this.paused || dt <= 0) return;
    this.t += dt;
    const { th } = this;
    for (const a of this.after) a.t -= dt;
    const due = this.after.filter((a) => a.t <= 0);
    if (due.length) {
      this.after = this.after.filter((a) => a.t > 0);
      for (const a of due) a.f();
    }
    const w = this.wd,
      pace = th.pace(dt) * (this.state === 'act' ? w.calm : 1),
      wdt = dt * pace;
    this.snd.rate = pace < 0.1 ? 1 : 0.4 + 0.6 * Math.min(1, pace);
    w.update(wdt);
    for (const e of w.drain()) this.event(e);
    th.update(dt, wdt, this.wd, this.aim);
    this.title.update(dt);
    this.ui.hangs(this.title.still);
    this.ui.aims(this.aim.on);
    this.peek.update(dt, this.wd.aim.x, this.wd.aim.y, this.aim.on);
    for (const [i, s] of this.signs.entries()) {
      s.hover(this.state === 'choose' && this.aim.on && s.has(this.wd.aim.x * 0.89, 6 + (this.wd.aim.y - 6) * 0.89));
      s.update(dt, this.signs[i - 1]);
    }
    if (this.dare) {
      this.dare.hover(
        this.state === 'choose' && this.aim.on && this.dare.has(this.wd.aim.x * 0.89, 6 + (this.wd.aim.y - 6) * 0.89),
      );
      this.dare.update(dt);
    }
    if (this.state === 'act') {
      const left =
        w.act.cues.reduce((s, c) => s + heads(c), 0) + w.actors.filter((a) => !a.ko && !a.small && !a.doll).length;
      this.ui.act(w.act.n, 1 - left / this.total);
      this.ui.points(Math.floor(w.score));
      this.ui.streak(w.mult);
      const k = w.actors.find((a) => a.boss);
      this.ui.king(k && !k.ko ? k.hp / k.max : null, k?.kind);
      if ((this.looked -= dt) < 0) {
        this.looked = 0.2;
        this.reap();
      }
      if (!this.saved.seen.includes(w.mode) && w.actTime > 1.6)
        this.ui.hint(
          this.aim.on ? null : t(w.mode === 'lett' ? 'hintTap' : 'hintPull'),
          w.mode === 'lett' ? 'tap' : 'pull',
          'low',
        );
    }
    this.ui.update(dt);
  }
  /** Tells the player something for a while. (What is said after it is left alone when the time is up.) */
  private say(text: string, secs: number, where: '' | 'low' | 'high' | 'rail' = ''): void {
    const n = ++this.said;
    this.ui.hint(text, null, where);
    this.later(secs, () => n === this.said && this.ui.hint(null));
  }
  private said = 0;
  /** Somebody one has not met before is new on the page of the ensemble. */
  private meets(m: Member): void {
    const s = this.saved;
    if (met(s, m)) return;
    s.seen.push(face(m));
    s.news.push(face(m));
  }
  /** Once, when one of those at the back has been hit: they are small because they are far away, and that pays. */
  private deep(): void {
    if (this.ui.talks || this.saved.seen.includes('deep')) return;
    this.saved.seen.push('deep');
    this.later(0.5, () => this.state === 'act' && this.say(t('hintDeep'), 3.8, 'low'));
  }
  /** Once for each of their tricks: what that was, and how to see through it. (Whoever is being introduced comes first.) */
  private trick(k: RuseKind, wait: number, tries = 5): void {
    const { seen } = this.saved;
    if (seen.includes(ruse(k))) return;
    this.later(wait, () => {
      if (this.state !== 'act' || this.wd.show > 0 || seen.includes(ruse(k))) return;
      if (this.ui.talks) return tries > 0 ? this.trick(k, 1.1, tries - 1) : undefined;
      seen.push(ruse(k));
      this.saved.news.push(ruse(k));
      this.ui.trick(ruseName(k), ruseTip(k), k === 'truce');
    });
  }
  private event(e: Ev): void {
    this.th.handle(e, this.wd);
    switch (e.t) {
      case 'splat':
        if (this.state === 'menu') this.go();
        break;
      case 'clear':
        this.cleared(e.won);
        break;
      case 'over':
        this.fell();
        break;
      case 'enter': {
        const a = this.wd.find(e.id);
        if (!a) break;
        if (a.ruse?.kind === 'screen') this.trick('screen', 1.2);
        if (!e.first || a.boss) {
          if (e.first) this.meets(a.kind as Member);
          break;
        }
        // (A doll is not one of the ensemble.)
        if (a.kind === 'dukke') {
          if (!this.saved.seen.includes('m:dukke')) {
            this.saved.seen.push('m:dukke');
            this.ui.fresh(whoName('dukke'));
          }
          break;
        }
        const m = a.tower ? 'tower' : a.kind;
        this.meets(m);
        // What to do about it is said until it has been done. (In showtime, and when there is a boss, that is what it is about.)
        if (this.wd.act.n > 1 && this.wd.show <= 0 && !this.wd.actors.some((o) => o.boss) && !this.saved.off[m])
          this.ui.fresh(whoName(m), whoTip(m));
        break;
      }
      case 'ruse':
        if (TOLD[e.kind] === e.now) this.trick(e.kind, 0.45);
        // For the papers.
        if (e.now === 'grab' || e.now === 'shame' || (e.now === 'torn' && this.wd.shots.length))
          this.fooled.push(e.kind);
        break;
      case 'grab':
      case 'stolen':
      case 'scorch': {
        const a = this.wd.find(e.id);
        if (a) this.thief = a.tower ? 'tower' : (a.kind as Member | 'dukke');
        break;
      }
      case 'score':
        if (e.label === 'far') this.deep();
        break;
      case 'land': {
        const a = this.wd.find(e.id);
        if (a && !a.ko && !a.boss && !this.saved.seen.includes('bun')) {
          this.saved.seen.push('bun');
          this.say(t('hintBun'), 3.2);
        }
        break;
      }
      case 'huff':
      case 'haul':
      case 'shade': {
        const k = bossOf(this.wd.act.n);
        if (!this.saved.seen.includes(k)) {
          this.saved.seen.push(k);
          this.say(bossHint(k), 4.0, 'low');
        }
        break;
      }
      case 'show':
        if (e.on) this.air.make(this.ui.card(t('show'), t('showHow'), 1700, 'gold show'), 1.7);
        else if (e.n > 0) this.air.make(this.ui.card(t('showEnd', { n: e.n }), `+${num(e.score)}`, 1700, 'gold'), 1.7);
        break;
      case 'dry':
      case 'gold': {
        // The first time only: why nothing went, and what the shiny one is.
        const k = e.t;
        if (this.state !== 'act' || this.saved.seen.includes(k)) break;
        this.saved.seen.push(k);
        // (The word for the golden one goes up first, in the same place.)
        this.later(k === 'dry' ? 0 : 0.85, () => {
          if (this.state !== 'act') return;
          this.say(t(k === 'dry' ? 'hintWait' : 'hintGold'), 3, 'rail');
        });
        break;
      }
      default:
        break;
    }
  }
  /** For the tests and pictures: let time pass without drawing, then draw once. */
  pass(s: number, h = 1 / 60): void {
    for (let t = 0; t < s - 1e-6; t += h) this.step(h);
  }
  show(): void {
    this.th.draw();
  }
  /** For the tests: what is going on. */
  get probe(): {
    state: State;
    wd: World;
    paused: boolean;
    tier: string;
    actors: number;
    title: boolean;
    signs: { x: number; y: number; at: number; tall: number }[];
    dare: { x: number; y: number; on: boolean } | null;
  } {
    return {
      state: this.state,
      wd: this.wd,
      paused: this.paused,
      tier: this.gov.tier,
      actors: this.th.actors.size,
      title: this.title.up,
      signs: this.signs.map((s) => {
        const [x, y] = this.th.onScreen(new THREE.Vector3(0, s.y, 2.2));
        return { x, y, at: s.group.position.y, tall: Sign.H * Sign.k };
      }),
      dare: this.dare
        ? {
            x: this.th.onScreen(new THREE.Vector3(0, this.dare.y, 2.2))[0],
            y: this.th.onScreen(new THREE.Vector3(0, this.dare.y, 2.2))[1],
            on: this.dare.on,
          }
        : null,
    };
  }
  /** For the tests and pictures: jump into an act with these upgrades. */
  jump(n: number, perks: Partial<Record<PerkId, number>> = {}, mode: Mode = 'vanlig', seed = 7): void {
    this.after = [];
    this.ui.shut();
    this.ui.menu(false);
    this.title.show(false);
    this.peek.clear();
    this.clearSigns();
    this.wd = new World(seed, mode);
    Object.assign(this.wd.perks, perks);
    this.set(setOf(n));
    this.th.stage.curtain.open.set(1);
    this.ui.hudOn(true);
    this.play(n);
  }
}
const game = new Game();
void game.boot();
(window as unknown as { spennBack: () => boolean }).spennBack = () => game.back();
