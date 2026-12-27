import { fx } from '../core/math';
import { kit, today } from '../sim/day';
import type { Done, FeatId, Slot } from '../sim/goals';
import type { Boss } from '../sim/plot';
import { type PackId, startsFor } from '../sim/start';
import { type Gig, type Place, PLACES, type Verdict, type WishId, wishOf } from '../sim/tour';
import type { DishId, Mode } from '../sim/types';
import type { World } from '../sim/world';
import { Best, met, Saved, Settings, tough, waits } from '../store';
import { PERK_COLOUR } from '../view/icons';
import {
  CROSS,
  CROWN,
  die,
  featPic,
  FINGER,
  GEAR,
  h,
  LOCK,
  perkPic,
  placePic,
  poster,
  questPic,
  sample,
  SHADOW,
  sling,
  svg,
  tick,
  turnDie,
  view,
  wishPic,
} from './dom';
import type { Review } from './paper';
import type { Member } from '../actors/cast';
import type { Creature } from '../actors/models';
import { type Booth, Studio } from './studio';
import {
  castPage,
  clipping,
  cookPage,
  featsPage,
  got,
  missionsPage,
  only,
  peeper,
  posterPage,
  Press,
  sheet,
  task,
  VOICE,
} from './programme';
import { nightName, type Notice, paperName, placeAt, placeName, slingName, wishText } from './places';
import { type Hurry, hurryPage, marks, nextStop, progress, tourPage, townPage, wishTask } from './touring';
import { ANEW, STOPPED } from './chat';
import { busy, clothName, dayName, featName, Key, modeName, num, questText, t, two } from './text';

export interface Result {
  score: number;
  best: Best;
  record: boolean;
  act: number;
  hits: number;
  kos: number;
  streak: number;
  /** The day it belongs to, or 0. */ day: number;
  /** What was won in it: missions, medals, a curtain. */ done: Done[];
  feats: FeatId[];
  cloth: number | null;
  /** The mission that was nearest to being done, as it stood. */ near: Slot | null;
  /** Another way of playing that might suit better. */ tip: Mode | null;
  /** Who took the last bun, and what the paper says. */ thief: string;
  paper: Review;
  run: World;
}
/** … and what came of an evening on tour. */
export interface Outcome {
  gig: Gig;
  mode: Mode;
  v: Verdict;
  /** The act it ended in, how many of the buns are gone, and how much they have seen of what they wished for. */ act: number;
  ate: number;
  seen: number;
  paper: Notice;
  score: number;
  /** The most there has been for this show, and is this more? */ best: number;
  record: boolean;
  /** Who took the last bun. */ thief: string;
  feats: FeatId[];
  /** The places that would like to see it now, the sling that was given for it, and is there a stamp of gold? */
  places: Place[];
  sling: number | null;
  gold: boolean;
  /** Where to go from here. */ next: Gig | null;
}
export interface Acts {
  press(): void;
  goOn(): void;
  /** Another run, though one is waiting. */ anew(): void;
  /** … that begins further on. */ hurry(from: number, bag: PackId): void;
  /** Somebody looks at the road. */ road(): void;
  /** To this evening on tour. */ travel(g: Gig): void;
  /** This sling, please. */ sling(i: number): void;
  mode(m: Mode): void;
  /** Another run, in another way. */ other(m: Mode): void;
  resume(): void;
  again(): void;
  menu(): void;
  change(): void;
  settings(): void;
  /** To the poster of the day, and from it. */ poster(): void;
  daily(on: boolean): void;
  hang(i: number): void;
  save(): void;
  /** What there is to say about this phone, and what has gone wrong on it. */ report(): string;
  copy(text: string): Promise<boolean>;
  /** Good news comes up on the screen: a mission, or a medal. */ told(medal: boolean): void;
  /** To the microphone, with this one on the stage; and away from there again (nobody). */
  booth(who: Creature | null): Booth | null;
  /** So much of the screen there is for the stage then, above the panel (0..1). */ room(part: number): void;
  /** Somebody puts a finger on the one who stands there. */ poke(): void;
  /** So many sounds of one's own are there; and away with them all. */ voices(): number;
  unvoice(): void;
  /** A page is turned up, or put away. */ paper(up: boolean): void;
  /** This page is the one that is up now ('none': there is none any more). */ shows(page: string): void;
  /** On the last page the score runs up, the critic's die rolls, and there it lies (`n`). */ reel(
    what: 'count' | 'roll' | 'land',
    n: number,
  ): void;
}

/** These can hold on to the edge of a page (the face is high up in their portraits). */
const NOSY: readonly Member[] = [
  'lodden',
  'klump',
  'gele',
  'blekk',
  'prikk',
  'abra',
  'kong',
  'snorre',
  'lusken',
  'flaks',
];
/** What there may be that is new, by how it is noted. */
const News = {
  cloth: (k: string): boolean => /^c\d$/.test(k),
  face: (k: string): boolean => k.startsWith('m:'),
  /** On the page of the ensemble: faces, and tricks. */ cast: (k: string): boolean => /^[mr]:/.test(k) || k === VOICE,
  mode: (k: string): boolean => k === 'vrien',
  /** On the road: a place that has opened, a sling. */ tour: (k: string): boolean => /^[ts]\d$/.test(k),
  /** In the cookbook. */ cook: (k: string): boolean => k.startsWith('d:'),
  feat: (k: string): boolean => !News.cloth(k) && !News.cast(k) && !News.mode(k) && !News.tour(k) && !News.cook(k),
};
/** Where the two eyes on the page one waits at look, one after the other. */
const GLANCES = ['left', 'left', 'right', 'shut', 'you', 'you', 'shut', 'right'];
/** So long does the score take to run up, and the die to roll. */
const COUNT = 0.9,
  ROLL = { from: 0.3, for: 0.85 };
/** Everything on the screen that is print rather than play. */
export class UI {
  private who = 'kong';
  private hud = h('div', 'hud away');
  private pts = h('b');
  private mult = h('span', 'mult');
  private where = h('span');
  private twice = h('em', 'twice', '×2');
  private way = h('i');
  private bar = h('div', 'king');
  /** What the audience on tour would like to see. */ private chip = h('div', 'wish');
  private chipKey = '';
  private hp = h('i');
  private lag = h('s');
  private menuEl = h('div', 'menu away');
  private hintEl: HTMLElement | null = null;
  private veil: HTMLElement | null = null;
  private stack: (() => HTMLElement)[] = [];
  private shown = 0;
  private to = 0;
  private m = 1;
  private hintKey = '';
  private news: { e: HTMLElement; medal: boolean }[] = [];
  private telling = false;
  /** While an act is played nobody has time to read: good news waits. */ private busy = false;
  private press: Press = { ticket: (k, f, main, o) => this.ticket(k, f, main, o), tap: (b, f) => this.tap(b, f) };
  constructor(
    private root: HTMLElement,
    private acts: Acts,
    private saved: Saved,
  ) {
    const l = h('div', '', h('div', 'points', this.pts, this.mult), this.chip),
      r = h('div', 'where', this.twice, this.where, h('div', 'way', this.way));
    this.hud.append(l, r);
    this.bar.append(svg(CROWN), h('div', 'hp', this.lag, this.hp));
    this.bar.hidden = this.twice.hidden = this.chip.hidden = true;
    root.append(this.hud, this.bar, this.menuEl);
    this.mult.hidden = true;
    this.pts.textContent = '0';
    this.menuEl.inert = true;
  }
  static lamps(k: number): void {
    const l = document.querySelector('#boot .lamps')!;
    if (!l.children.length) for (let i = 0; i < 9; i++) l.append(h('i'));
    [...l.children].forEach((e, i) => e.classList.toggle('on', i < k * 9 - 0.01));
  }
  /** The next change on the page one waits at; -1 when the wait is over. */ private static waiting = 0;
  /** While one waits one is told what they are up to in there, and two eyes look out to see who has come. Both change in jumps:
   *  what moves all the time has to be drawn all the time, and that is taken from what is to be got ready. (With eyes that
   *  moved by themselves the wait was more than twice as long.) A phone that takes its time to draw even that is asked for it
   *  less often. */
  static busy(): void {
    let i = Math.floor(Math.random() * 60),
      n = 0;
    const eyes = document.querySelector<HTMLElement>('#boot .peepers')!,
      beat = (): void => {
        if (n % 2 === 0) document.querySelector('#boot .say')!.textContent = busy(i++);
        if (n) eyes.dataset.look = GLANCES[(n - 1) % GLANCES.length]!;
        n++;
        const from = performance.now();
        let k = 3;
        const drawn = (): void => {
          if (k--) requestAnimationFrame(drawn);
          else if (UI.waiting >= 0) UI.waiting = window.setTimeout(beat, Math.max(700, 6 * (performance.now() - from)));
        };
        drawn();
      };
    beat();
  }
  private static rest(): void {
    clearTimeout(UI.waiting);
    UI.waiting = -1;
  }
  /** The house opens. The pictures of the pages come now, so that they are there when a page is opened. */
  static bootDone(): void {
    UI.rest();
    document.getElementById('boot')!.classList.add('done');
    for (const f of ['tegn', 'tepper', 'trupp', 'retter', 'sprett', poster(today()), ...PLACES.map(placePic)])
      new Image().src = `img/${f}.webp`;
  }
  static bootFail(k: Key, retry: boolean): void {
    const b = document.getElementById('boot')!;
    UI.rest();
    b.classList.remove('done');
    b.querySelector('.say')!.textContent = t(k);
    b.querySelector<HTMLElement>('.peepers')!.dataset.look = 'you';
    (b.querySelector('.lamps') as HTMLElement).hidden = true;
    if (retry && !b.querySelector('button')) {
      const x = h('button', 'ticket main', t('retry'));
      x.onclick = () => location.reload();
      b.querySelector('.boot-in')!.append(x);
    }
  }
  private tap(b: HTMLElement, f: () => void): void {
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.acts.press();
      f();
    });
  }
  private ticket(k: Key, f: () => void, main = false, o = {}): HTMLButtonElement {
    const b = h('button', `ticket${main ? ' main' : ''}`, t(k, o));
    this.tap(b, f);
    return b;
  }
  /** A smaller button, in the middle of something to read. */
  private link(k: Key, f: () => void): HTMLButtonElement {
    const b = h('button', 'try', t(k));
    this.tap(b, f);
    return b;
  }
  /** One of several. `shut`: what happens instead with those that cannot be had yet. */
  private seg<T>(
    items: [T, string][],
    now: T,
    f: (v: T) => void,
    name: string,
    shut: (v: T) => (() => void) | null = () => null,
  ): HTMLElement {
    const g = h('div', 'seg');
    g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', name);
    for (const [v, s] of items) {
      const b = h('button', '', s),
        no = shut(v);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(v === now));
      if (no) {
        b.setAttribute('aria-disabled', 'true');
        b.prepend(svg(LOCK));
        this.tap(b, no);
      } else
        this.tap(b, () => {
          for (const q of g.children) q.setAttribute('aria-checked', String(q === b));
          f(v);
        });
      g.append(b);
    }
    return g;
  }

  // ---- while playing
  hudOn(on: boolean): void {
    this.hud.classList.toggle('away', !on);
    if (!on) this.bar.hidden = true;
  }
  points(n: number, now = false): void {
    // (Two hops that look the same, by turns: the browser starts the other one by itself. To have the same one start again
    // it would have to work out where everything on the page is, in the middle of a picture.)
    if (n > this.to && !now) this.pts.className = this.pts.className === 'hop' ? 'hop2' : 'hop';
    this.to = n;
    if (now) {
      this.shown = n;
      this.pts.textContent = num(n);
    }
  }
  streak(m: number): void {
    if (m === this.m) return;
    this.m = m;
    this.mult.hidden = m < 2;
    this.mult.textContent = `×${m}`;
    this.mult.className = `mult m${m}`;
  }
  /** Which act it is, and how much of it is over; and is it one of three? */
  act(n: number, k: number, few = false): void {
    const s = few ? progress(n) : t('act', { n });
    if (this.where.textContent !== s) this.where.textContent = s;
    this.way.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
  }
  /** On tour: what the audience would like to see, and how much of it they have seen. (null: nothing in particular.) */
  wish(id: WishId | null, n = 0, goal = 1): void {
    const k = id ? `${id} ${n} ${goal}` : '';
    if (k === this.chipKey) return;
    const more = !!id && this.chipKey.startsWith(`${id} `),
      met = n >= goal;
    this.chipKey = k;
    this.chip.hidden = !id;
    if (!id) return;
    this.chip.className = `wish${met ? ' met' : ''}${more ? (n % 2 ? ' hop' : ' hop2') : ''}`;
    this.chip.replaceChildren(
      h('span', 'seal', wishPic(id), met ? tick() : null),
      h('b', '', t('ofGoal', { n, m: goal })),
    );
  }
  /** Points count twice in this act. */
  stake(on: boolean): void {
    this.twice.hidden = !on;
  }
  /** The way through the act; not wanted between two of them. */
  between(on: boolean): void {
    this.hud.classList.toggle('between', on);
  }
  /** What is left of the boss, and which of them it is. */
  king(k: number | null, who = 'kong'): void {
    this.bar.hidden = k === null;
    if (k !== null && this.who !== who) {
      this.who = who;
      this.bar.firstElementChild!.replaceWith(svg(who === 'snorre' ? CROSS : who === 'lusken' ? SHADOW : CROWN));
    }
    if (k !== null) this.hp.style.transform = this.lag.style.transform = `scaleX(${Math.max(0, k).toFixed(3)})`;
  }
  /** What moves on the last page: how long it has, the score and the die, and when the next thing is due. */
  private reel: {
    t: number;
    score: number;
    total: HTMLElement;
    dice: HTMLElement;
    n: number;
    side: number;
    next: number;
    count: number;
  } | null = null;
  private runReel(dt: number): void {
    const q = this.reel!,
      k = Math.min(1, (q.t += dt) / COUNT);
    q.total.textContent = num(q.score * (1 - (1 - k) ** 3));
    if (k < 1 && q.t >= q.count) {
      q.count += 0.07;
      this.acts.reel('count', k);
    }
    if (q.t >= q.next && q.t < ROLL.from + ROLL.for) {
      if (q.next === ROLL.from) {
        q.dice.classList.add('rolls');
        this.acts.reel('roll', 0);
      }
      // (Never the same side twice, and slower and slower.)
      q.side = 1 + ((q.side + Math.floor(Math.random() * 5)) % 6);
      turnDie(q.dice, q.side);
      q.next += 0.05 + 0.1 * ((q.t - ROLL.from) / ROLL.for);
    }
    if (q.t < ROLL.from + ROLL.for) return;
    turnDie(q.dice, q.n);
    q.dice.classList.remove('rolls');
    q.dice.classList.add('lies');
    q.total.textContent = num(q.score);
    this.reel = null;
    this.acts.reel('land', q.n);
  }
  update(dt: number): void {
    this.studio?.q.update(dt);
    if (this.reel) this.runReel(dt);
    if (this.shown === this.to) return;
    const d = this.to - this.shown,
      s = Math.sign(d) * Math.max(1, Math.abs(d) * Math.min(1, dt * 9));
    this.shown = Math.abs(s) >= Math.abs(d) ? this.to : this.shown + s;
    this.pts.textContent = num(this.shown);
  }
  card(text: string, sub = '', ms = 1800, cls = ''): HTMLElement {
    this.root.querySelectorAll('.card').forEach((e) => e.remove());
    const e = h('div', `card ${cls}`);
    [...text].forEach((c, i) => {
      const s = h('span', '', c === ' ' ? '\u00a0' : c);
      s.style.setProperty('--i', String(i));
      e.append(s);
    });
    if (sub) e.append(h('small', '', sub));
    e.style.setProperty('--ms', `${ms}ms`);
    e.style.setProperty('--n', String(Math.max(6, text.length)));
    this.root.append(e);
    setTimeout(() => e.remove(), ms);
    return e;
  }
  /** A boss has a poster to himself: the act, his name in big letters, and what is new about him. Each has a way of his own with letters. */
  marquee(who: Boss, act: string, name: string, news = '', ms = 2300): void {
    const e = this.lettered(`card marquee ${who}`, act, name);
    if (news) e.append(' ', h('small', 'news', news));
    this.raise(e, ms);
  }
  /** The bill outside: where, what they play tonight, and what the audience would like to see. */
  placard(where: string, title: string, id: WishId, wish: string, ms: number): void {
    const e = this.lettered('card marquee placard', where, title);
    e.style.setProperty('--w', String(Math.max(...title.split(' ').map((w) => w.length))));
    e.append(' ', h('div', 'wants', wishPic(id), h('div', '', h('small', '', t('wants')), h('p', '', wish))));
    this.raise(e, ms);
  }
  private raise(e: HTMLElement, ms: number): void {
    this.root.querySelectorAll('.card').forEach((q) => q.remove());
    e.style.setProperty('--ms', `${ms}ms`);
    this.root.append(e);
    setTimeout(() => e.remove(), ms);
  }
  /** Word by word, and every letter for itself. */
  private lettered(cls: string, above: string, name: string): HTMLElement {
    const e = h('div', cls, h('small', '', above));
    let i = 0;
    for (const word of name.split(' ')) {
      const b = h('b', '');
      for (const c of word) {
        const s = h('span', '', c);
        s.style.setProperty('--i', String(i++));
        // Which way it goes when there is a draught.
        s.style.setProperty('--x', String(Math.round(fx.f(-70, 70))));
        s.style.setProperty('--r', String(Math.round(fx.f(-400, 400))));
        b.append(s);
      }
      b.style.setProperty('--n', String(word.length));
      e.append(' ', b);
    }
    return e;
  }
  /** Off go the letters. */
  gust(): void {
    this.root.querySelector('.card.marquee')?.classList.add('gone');
  }
  /** Somebody new comes on, and what to do about it. */
  fresh(name: string, tip = ''): void {
    this.slip(t('fresh'), name, tip, '');
  }
  /** One of them has tried something new, and this is how to see through it. `low`: it goes on up in the ropes. */
  trick(name: string, tip: string, low: boolean): void {
    this.slip(t('trick'), name, tip, low ? 'trick low' : 'trick');
  }
  private slip(what: string, name: string, tip: string, cls: string): void {
    this.root.querySelectorAll('.fresh').forEach((e) => e.remove());
    const e = h('div', `fresh ${cls}`, h('div', '', h('small', '', what), name), tip && h('p', '', tip)),
      ms = tip ? 5000 : 2600;
    e.style.setProperty('--ms', `${ms}ms`);
    this.root.append(e);
    setTimeout(() => e.remove(), ms);
  }
  /** Somebody is being introduced, or something is being explained. */
  get talks(): boolean {
    return !!this.hintEl || !!this.root.querySelector('.fresh');
  }
  aims(on: boolean): void {
    this.root.classList.toggle('aiming', on);
  }
  hint(
    text: string | null,
    finger: 'pull' | 'tap' | null = null,
    where: '' | 'low' | 'mid' | 'high' | 'rail' = '',
  ): void {
    const k = `${text}|${finger}|${where}`;
    if (k === this.hintKey) return;
    this.hintKey = k;
    this.hintEl?.remove();
    this.hintEl = null;
    if (!text) return;
    this.hintEl = h('div');
    this.hintEl.append(h('div', `hint ${where}`, text));
    if (finger) {
      const f = h('div', `finger${finger === 'tap' ? ' tap' : ''}`);
      f.innerHTML = FINGER;
      this.hintEl.append(f);
    }
    this.root.append(this.hintEl);
  }
  /** Good news: a ticket from above, one at a time, between the acts. */
  done(d: Done): void {
    this.tell(questPic(d.id), t('questDone'), questText(d.id, d.goal), false);
  }
  won(id: FeatId): void {
    this.tell(featPic(id), t('featNew'), featName(id), true);
  }
  /** There is another way of playing now. */
  opened(m: Mode): void {
    this.tell(featPic('king'), t('toughNew'), modeName(m), true);
  }
  private tell(pic: HTMLElement, small: string, text: string, medal: boolean): void {
    const e = h('div', 'toast', pic, h('div', '', h('small', '', small), h('b', '', text)));
    e.setAttribute('role', 'status');
    this.news.push({ e, medal });
    this.next();
  }
  private next(): void {
    const n = this.news[0];
    if (!n || this.busy || this.telling) return;
    this.news.shift();
    this.telling = true;
    const ms = this.news.length ? 1900 : 2600;
    n.e.style.setProperty('--ms', `${ms}ms`);
    this.root.append(n.e);
    this.acts.told(n.medal);
    setTimeout(() => {
      n.e.remove();
      this.telling = false;
      this.next();
    }, ms);
  }
  /** An act begins (`on`), or it is over. */
  playing(on: boolean): void {
    this.busy = on;
    this.next();
  }
  /** What nobody has read is told elsewhere: the result page and the menu. */
  hush(): void {
    this.news = [];
    this.busy = false;
    this.root.querySelectorAll('.toast').forEach((e) => e.remove());
  }

  // ---- before the curtain
  /** The title hangs still, so what to do can be read below it. */ private hung = false;
  hangs(on: boolean): void {
    if (on !== this.hung) this.menuEl.classList.toggle('hung', (this.hung = on));
  }
  /** `why`: what stands below what to do, in place of what usually does. */
  menu(on: boolean, why?: Key): void {
    const M = this.menuEl,
      s = this.saved,
      m = s.mode,
      best = s.best[m],
      run = waits(s.runs[m]);
    M.classList.toggle('away', !on);
    M.inert = !on;
    if (!on) return;
    M.replaceChildren();
    if (best.score > 0)
      M.append(h('div', 'best', t('best'), h('b', '', num(best.score)), t('act', { n: best.act }).toLowerCase()));
    // The first time, before there is a record to show: a word to those who are troubled by pictures that move.
    else if (!s.plays) M.append(this.still());
    const g = h('button', 'round gear');
    g.setAttribute('aria-label', t('settings'));
    g.append(svg(GEAR));
    this.tap(g, () => this.acts.settings());
    M.append(g);
    M.append(
      h(
        'div',
        'prompt',
        h('p', '', t(run ? (m === 'lett' ? 'onEasy' : 'on') : m === 'lett' ? 'startEasy' : 'start')),
        (why ??= m === 'lett' ? 'easyWhy' : m === 'vrien' ? 'toughWhy' : undefined) ? h('small', '', t(why)) : null,
      ),
    );
    M.querySelector('.prompt small')?.setAttribute('role', 'status');
    const lead = kit(s.day.on).lead,
      d = this.ticket('day', () => this.acts.poster());
    d.classList.add('daily');
    d.prepend(perkPic(lead, PERK_COLOUR[lead]));
    // Below: on with the run that waits, or off on tour, and the challenge of the day. Above them, small, and away from the middle of the
    // stage where the buns are: what else there is.
    const count = (k: (typeof News)[keyof typeof News]): number => s.news.filter(k).length,
      quick = startsFor(best.act).length > 0,
      trip = this.ticket('tour', () => this.tour()),
      on_ = (b: HTMLElement, at: string): HTMLElement => {
        b.classList.add(...at.split(' '));
        return b;
      },
      seen = s.seen.includes('tour');
    trip.append(h('span', 'medal scene', view(nextStop(s).place)));
    if (count(News.tour) || (!seen && s.plays > 0))
      trip.append(h('b', 'dot', count(News.tour) ? String(count(News.tour)) : '!'));
    M.append(
      h(
        'div',
        'go',
        run
          ? on_(
              this.ticket('goOn', () => this.acts.goOn(), true, { n: run.act }),
              'left',
            )
          : null,
        on_(d, run ? 'right low' : 'right'),
        run
          ? on_(
              this.ticket('newRun', () => (quick ? this.begin(run.act) : this.ask(run.act, () => this.acts.anew()))),
              'left up',
            )
          : quick
            ? on_(
                this.ticket('hurry', () => this.begin(0)),
                'left up',
              )
            : null,
        on_(trip, run ? 'right up trip' : 'left trip'),
      ),
    );
    const nook = (side: string, pic: HTMLElement, k: Key, news: number, f: () => void): void => {
      const b = h('button', `nook ${side}`, pic, h('span', '', t(k)), news ? h('b', 'dot', String(news)) : null);
      if (news) b.setAttribute('aria-label', `${t(k)}. ${t('unseen', { n: news })}`);
      this.tap(b, f);
      M.append(b);
    };
    nook('left', featPic('sharp'), 'quests', count(News.cloth), () => this.missions());
    // (New faces come all the time, and are not told of here. That one can lend them a voice is told once.)
    const inside = count(News.feat) + count(News.cook) + Number(s.news.includes(VOICE));
    nook('right', featPic('first'), 'feats', inside, () => this.feats());
    const modes = this.seg<Mode>(
      (['lett', 'vanlig', 'vrien'] as const).map((x) => [x, modeName(x)]),
      m,
      (x) => {
        s.news = s.news.filter((k) => k !== x);
        this.acts.mode(x);
      },
      t('ways'),
      (x) => (x === 'vrien' && !tough(s) ? () => this.menu(true, 'toughShut') : null),
    );
    if (s.news.some(News.mode)) modes.lastElementChild!.append(h('b', 'dot'));
    M.append(h('div', 'modes', modes));
  }

  private still(): HTMLElement {
    const s = this.saved.set,
      b = h('button', 'still', h('i'), h('span', '', t('calm')));
    b.setAttribute('role', 'switch');
    const show = (): void => b.setAttribute('aria-checked', String(s.calm));
    show();
    this.tap(b, () => {
      s.calm = !s.calm;
      show();
      this.acts.change();
    });
    return b;
  }

  // ---- the programme
  get open(): boolean {
    return !!this.veil;
  }
  private page(make: () => HTMLElement, clear = false): void {
    this.acts.paper(true);
    this.stack.push(make);
    this.draw(clear);
  }
  private draw(clear = false): void {
    if (this.same) this.read.set(this.same, this.veil?.querySelector('.scroll')?.scrollTop ?? 0);
    if (this.veil && !this.stack.length) this.acts.shows('none');
    this.veil?.remove();
    this.veil = null;
    const m = this.stack[this.stack.length - 1];
    if (this.studio && m !== this.studio.make) {
      this.studio.q.leave();
      this.studio = null;
      this.acts.booth(null);
    }
    this.root.classList.toggle('paged', !!m);
    this.reel = null;
    if (!m) this.root.classList.remove('lends');
    if (!m) return;
    const p = m();
    this.acts.shows(p.className || 'plain');
    p.classList.add('page');
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', p.querySelector('h2')?.textContent ?? '');
    // (Before the microphone one wants to see the stage.)
    this.veil = h('div', `veil${clear || this.studio ? ' clear' : ''}${this.studio ? ' low' : ''}`, p);
    this.root.append(this.veil);
    if (this.studio)
      this.veil.addEventListener('pointerdown', (e) => {
        if (e.target === e.currentTarget) this.acts.poke();
      });
    this.root.classList.toggle('lends', !!this.studio);
    this.room();
    // (Only if there is room for the one who looks over the edge.)
    const who = p.querySelector<HTMLElement>('.peeper');
    if (who && p.offsetTop < who.offsetHeight) who.remove();
    if (this.same === m) p.classList.add('still');
    // As far down as one had read; and the first time, down to where one is on the road.
    const s = p.querySelector('.scroll')!,
      here = s.querySelector('.here');
    let y = this.read.get(m) ?? 0;
    if (here && !this.read.has(m)) {
      const [a, b] = [s.getBoundingClientRect(), here.getBoundingClientRect()];
      y = b.top - a.top - (a.height - b.height) / 2;
    }
    s.scrollTop = y;
    this.same = m;
  }
  private same: (() => HTMLElement) | null = null;
  private read = new WeakMap<() => HTMLElement, number>();
  /** One page back. Says whether there was one. */
  back(): boolean {
    if (!this.stack.length) return false;
    this.acts.paper(false);
    this.stack.pop();
    this.draw();
    return true;
  }
  shut(): void {
    this.stack = [];
    this.draw();
  }
  private close = (): void => {
    this.back();
  };
  /** What is new has been seen now. */
  private seen(f: (k: string) => boolean): void {
    const n = this.saved.news;
    if (!n.some(f)) return;
    this.saved.news = n.filter((k) => !f(k));
    this.acts.save();
    if (!this.menuEl.classList.contains('away')) this.menu(true);
  }
  /** Before a run is thrown away: a finger may have slipped. */
  private ask(act: number, yes: () => void, show = false): void {
    const who = this.nosy(ANEW);
    this.page(() =>
      who(
        sheet(
          'ask',
          [h('h2', '', t('askNew')), h('p', 'lead', show ? t('askShow') : t('askLost', { n: act }))],
          [this.ticket(show ? 'askStay' : 'askKeep', this.close, true), this.ticket('anew', yes)],
        ),
      ),
    );
  }
  /** Somebody one has met looks over the edge of a page: the same one, with the same words, for as long as it is there. */
  private nosy(l: readonly (readonly [string, string])[]): (p: HTMLElement) => HTMLElement {
    const m = fx.pick([...NOSY.filter((k) => met(this.saved, k)), 'lodden' as const]),
      i = fx.i(l.length);
    return (p) => {
      p.append(peeper(m, two(l[i]!)));
      return p;
    };
  }
  /** The road, with everybody one can call on. */
  tour(): void {
    const s = this.saved;
    this.acts.road();
    if (!s.seen.includes('tour')) {
      s.seen.push('tour');
      this.acts.save();
      if (!this.menuEl.classList.contains('away')) this.menu(true);
    }
    this.page(() =>
      tourPage(
        s,
        this.press,
        {
          travel: (g) => this.acts.travel(g),
          town: (p) => this.town(p),
          sling: (i) => {
            this.acts.sling(i);
            this.draw();
          },
        },
        this.close,
      ),
    );
    this.seen(News.tour);
  }
  private town(p: Place): void {
    this.page(() => townPage(this.saved, p, this.press, (g) => this.acts.travel(g), this.close));
  }
  /** Another run, from the beginning or from further on. `lost`: the act of the one that is thrown away for it. */
  private begin(lost: number): void {
    const s = this.saved,
      l = startsFor(s.best[s.mode].act),
      q: Hurry = { from: lost ? 1 : l[l.length - 1]!, bag: this.bag };
    this.page(() =>
      hurryPage(
        s,
        this.press,
        q,
        (...a) => this.seg(...a),
        () => this.draw(),
        () => {
          this.bag = q.bag;
          if (q.from > 1) this.acts.hurry(q.from, q.bag);
          else this.acts.anew();
        },
        lost,
        this.close,
      ),
    );
  }
  /** The bag that was taken the last time. */ private bag: PackId = 'baker';
  poster(): void {
    this.page(() =>
      posterPage(
        this.saved,
        this.press,
        (on, lost) => (lost ? this.ask(lost, () => this.acts.daily(on)) : this.acts.daily(on)),
        this.close,
      ),
    );
  }
  missions(): void {
    this.page(() =>
      missionsPage(
        this.saved,
        this.press,
        (i) => {
          this.acts.hang(i);
          this.draw();
        },
        this.close,
      ),
    );
    this.seen(News.cloth);
  }
  /** The achievements: the medals, everybody in the ensemble, and the cookbook. It is opened where there is something new to win. */
  feats(): void {
    const s = this.saved,
      // Whoever is new stands in the spotlight first.
      face = s.news.find(News.face)?.slice(2) as Member | undefined,
      dish = s.news.find(News.cook)?.slice(2) as DishId | undefined,
      tab: { at: 'feat' | 'cast' | 'cook' } = { at: !s.news.some(News.feat) && dish ? 'cook' : 'feat' },
      show = (): void => {
        if (tab.at === 'cast' && face) this.star = face;
        if (tab.at === 'cook' && dish) this.dish = dish;
      },
      tabs = (): HTMLElement => {
        const on = [
            ['feat', t('medals')],
            ['cast', t('troupe')],
            ['cook', t('cook')],
          ] as const,
          g = this.seg<typeof tab.at>(
            on.map((q) => [...q]),
            tab.at,
            (to) => {
              tab.at = to;
              show();
              this.veil?.querySelector('.scroll')?.scrollTo(0, 0);
              this.draw();
              this.seen(News[to]);
            },
            t('feats'),
          );
        g.classList.add('tabs');
        on.forEach(([k], i) => {
          if (k !== tab.at && s.news.some(News[k])) g.children[i]!.append(h('b', 'dot'));
        });
        return g;
      };
    show();
    this.page(() =>
      tab.at === 'feat'
        ? featsPage(s, this.press, tabs(), this.close)
        : tab.at === 'cast'
          ? castPage(
              s,
              this.press,
              tabs(),
              this.star,
              (m) => (this.star = m),
              (m) => this.voice(m),
              this.close,
            )
          : cookPage(s, this.press, tabs(), this.dish, (k) => (this.dish = k), this.close),
    );
    this.seen(News[tab.at]);
  }
  /** To the microphone. */
  private voice(m: Creature | null): void {
    const b = this.acts.booth(m ?? 'lodden');
    if (!b) return;
    const q = new Studio(
        b,
        this.press,
        (items, now, f, name) => this.seg(items, now, f, name),
        m ?? '*',
        () => this.draw(),
        this.close,
      ),
      make = (): HTMLElement => q.page();
    this.studio = { q, make };
    this.page(make);
  }
  private studio: { q: Studio; make: () => HTMLElement } | null = null;
  /** How much of the screen is left for the stage above it. */
  room(): void {
    const p = this.veil?.firstElementChild as HTMLElement | null;
    if (this.studio && p) this.acts.room(p.offsetTop / this.veil!.offsetHeight);
  }
  /** The phone has something else to do. */
  away(): void {
    this.studio?.q.rest();
  }
  /** Who stands in the spotlight there, and what is on the counter. */ private star: Member = 'lodden';
  private dish: DishId = 'puffs';
  pause(w: World): void {
    const who = this.nosy(STOPPED);
    this.page(() =>
      who(
        sheet(
          '',
          [
            only(w.mode, w.gig ? this.there(w.gig) : w.day ? t('day') : ''),
            h('h2', '', t('pause')),
            h('p', 'lead', `${w.gig ? progress(w.act.n) : t('act', { n: w.act.n })} · ${num(w.score)}`),
            ...(w.gig ? [wishTask(w.gig, w.mode, w)] : this.saved.quests[w.mode].slots.map((s) => task(s, w))),
          ],
          [
            this.ticket('resume', () => this.acts.resume(), true),
            this.ticket('settings', () => this.settings()),
            h(
              'div',
              'pair',
              this.ticket('anew', () =>
                w.act.n > 1 ? this.ask(w.act.n, () => this.acts.again(), !!w.gig) : this.acts.again(),
              ),
              this.ticket(w.gig ? 'tour' : 'menu', () => this.acts.menu()),
            ),
          ],
        ),
      ),
    );
  }
  over(r: Result): void {
    this.hush();
    const f = (k: Key, v: string): HTMLElement => h('div', '', h('b', '', v), h('span', '', t(k)));
    // (Once, the first time the page is shown; and not for those who want it calm.)
    let moves = !this.saved.set.calm;
    this.page(() => {
      const dice = die(r.paper.dice),
        total = h('div', 'total', num(r.score));
      dice.setAttribute('role', 'img');
      dice.setAttribute('aria-label', t('dice', { n: r.paper.dice }));
      if (moves)
        this.reel = {
          ...{ t: 0, score: r.score, total, dice, n: r.paper.dice, side: r.paper.dice, next: ROLL.from, count: 0.05 },
        };
      moves = false;
      return sheet(
        'end',
        [
          only(r.run.mode, r.day ? `${t('day')} · ${dayName(r.day, true)}` : ''),
          h('h2', 'sr', t('over')),
          clipping(r.paper, dice),
          h('p', 'lead', r.thief ? t('overWho', { w: r.thief, n: r.act }) : t('overWhy', { n: r.act })),
          total,
          r.record
            ? h('span', 'badge', t('record'))
            : h('p', 'lead', `${t(r.day ? 'dayBest' : 'best')} ${num(r.best.score)}`),
          h('div', 'facts', f('felled', num(r.kos)), f('hits', num(r.hits)), f('streak', num(r.streak))),
          ...r.feats.map((id) => got(featPic(id), t('featNew'), featName(id))),
          ...r.done.map((d) => got(questPic(d.id), t('questDone'), questText(d.id, d.goal))),
          r.cloth !== null ? got(sample(r.cloth), t('clothNew'), clothName(r.cloth)) : null,
          r.tip ? this.tip(r.tip) : null,
          r.near ? h('div', 'near', h('small', '', t('questNear')), task(r.near, r.run)) : null,
        ],
        [this.ticket('again', () => this.acts.again(), true), this.ticket('menu', () => this.acts.menu())],
      );
    }, true);
  }
  /** «The Village Hall · Friday». */
  private there(g: Gig): string {
    return `${placeName(g.place)} · ${nightName(g.night)}`;
  }
  /** The morning after an evening on tour: what the paper there says, and what came of it. */
  evening(r: Outcome): void {
    this.hush();
    const { v, gig, mode, act, ate, seen } = r,
      { id, goal } = wishOf(gig, mode);
    let moves = !this.saved.set.calm;
    this.page(() => {
      const dice = die(v.dice),
        total = h('div', 'total', num(r.score));
      dice.setAttribute('role', 'img');
      dice.setAttribute('aria-label', t('dice', { n: v.dice }));
      if (moves)
        this.reel = {
          ...{ t: 0, score: r.score, total, dice, n: v.dice, side: v.dice, next: ROLL.from, count: 0.05 },
        };
      const page = sheet(
        `end show${moves ? ' slow' : ''}`,
        [
          only(mode, this.there(gig)),
          h('h2', 'sr', t(v.won ? 'showWon' : 'over')),
          clipping(r.paper, dice, paperName(gig.place)),
          v.won ? null : h('p', 'lead', r.thief ? t('overWho', { w: r.thief, n: act }) : t('overWhy', { n: act })),
          marks([
            [v.won, v.won ? t('showDone') : t('showLost', { n: act })],
            ...(v.won
              ? [[v.whole, v.whole ? t('bunsAll') : ate === 1 ? t('bunsOne') : t('bunsLost', { n: ate })] as const]
              : []),
            [v.wish, `${wishText(gig, mode)}${v.wish ? '' : ` (${t('ofGoal', { n: seen, m: goal })})`}`],
          ]),
          total,
          r.record
            ? h('span', 'badge', t('record'))
            : r.best > r.score
              ? h('p', 'lead', `${t('best')} ${num(r.best)}`)
              : null,
          ...r.places.map((p) => got(h('span', 'medal scene', view(p)), t('townNew'), placeName(p))),
          r.sling !== null ? got(sling(r.sling), t('slingNew'), slingName(PLACES[r.sling - 1] ?? null)) : null,
          r.gold ? got(featPic('gilt'), t('goldNew'), t('goldWhy', { w: placeAt(gig.place) })) : null,
          ...r.feats.map((k) => got(featPic(k), t('featNew'), featName(k))),
        ],
        v.won
          ? [
              r.next
                ? this.ticket('next', () => this.acts.travel(r.next!), true, {
                    w: r.next.place === gig.place ? nightName(r.next.night, true) : placeName(r.next.place),
                  })
                : null,
              h(
                'div',
                'pair',
                this.ticket('encore', () => this.acts.again()),
                this.ticket('tour', () => this.acts.menu()),
              ),
            ]
          : [this.ticket('retry', () => this.acts.again(), true), this.ticket('tour', () => this.acts.menu())],
      );
      moves = false;
      page.querySelector('.marks')!.lastElementChild!.append(wishPic(id));
      return page;
    }, true);
  }
  /** Another way of playing might suit whoever plays better. */
  private tip(m: Mode): HTMLElement {
    const b = h('button', 'try', t('tryIt', { m: modeName(m) }));
    this.tap(b, () => this.acts.other(m));
    return h('div', 'tip', h('p', '', t(m === 'lett' ? 'tipEasy' : m === 'vrien' ? 'tipTough' : 'tipNormal')), b);
  }
  /** How many sounds of one's own there are, and away with them. (Twice: a finger may have slipped.) */
  private lent(): HTMLElement {
    const n = this.acts.voices(),
      b = h('button', 'try', t('voicesGone', { n }));
    let sure = false;
    this.tap(b, () => {
      if (sure) {
        this.acts.unvoice();
        this.draw();
      } else b.textContent = t('sure');
      sure = true;
    });
    return h('div', 'row', h('span', '', t('voices')), n ? b : h('small', '', t('voicesNone')));
  }
  /** What the ones we have borrowed from ask us to pass on. */
  private async licences(): Promise<void> {
    const r = await fetch('licenses.txt').catch(() => null),
      s = r?.ok ? await r.text() : '';
    this.page(() => sheet('', [h('h2', '', t('licences')), h('pre', '', s)], [this.ticket('close', this.close, true)]));
  }
  settings(): void {
    this.page(() => {
      const s: Settings = this.saved.set,
        put = (): void => this.acts.change(),
        row = (k: Key, c: HTMLElement): HTMLElement => h('div', 'row', h('span', '', t(k)), c);
      const yes = (k: Key, now: boolean, f: (b: boolean) => void): HTMLElement =>
        row(
          k,
          this.seg<boolean>(
            [
              [true, t('yes')],
              [false, t('off')],
            ],
            now,
            (v) => {
              f(v);
              put();
            },
            t(k),
          ),
        );
      const vol = h('input');
      vol.type = 'range';
      vol.min = '0';
      vol.max = '100';
      vol.value = String(Math.round(s.volume * 100));
      vol.setAttribute('aria-label', t('sound'));
      const show = (): void => vol.style.setProperty('--v', `${vol.value}%`);
      show();
      vol.oninput = () => {
        s.volume = Number(vol.value) / 100;
        show();
        put();
      };
      vol.onchange = () => this.acts.press();
      const how = h(
        'details',
        '',
        h('summary', '', t('how')),
        h(
          'ul',
          'fine',
          ...(
            [
              'how1',
              'how10',
              'how8',
              'how2',
              'how11',
              'how3',
              'how4',
              'how12',
              'how9',
              'how13',
              'how14',
              'how15',
              'how5',
              'how6',
              'how7',
            ] as const
          ).map((k) => h('li', '', t(k))),
        ),
      );
      const cr = h(
        'details',
        '',
        h('summary', '', t('credits')),
        h(
          'div',
          'fine',
          h(
            'p',
            '',
            '«Dreamy Flashback», Kevin MacLeod (incompetech.com), CC BY 4.0: creativecommons.org/licenses/by/4.0',
          ),
          h('p', '', 'Kenney (kenney.nl), CC0'),
          h('p', '', 'freesound.org, CC0: qubodup, mincedbeats, greenlinker, Breviceps'),
          h('p', '', 'Gluten (Etcetera Type Co.), Nunito (Vernon Adams), SIL OFL 1.1'),
          h('p', '', 'three.js, MIT'),
        ),
      );
      cr.lastElementChild!.append(this.link('licences', () => void this.licences()));
      const what = h('pre'),
        copy = this.link(
          'copy',
          () => void this.acts.copy(what.textContent).then((ok) => (copy.textContent = t(ok ? 'copied' : 'copyNot'))),
        ),
        wrong = h('details', '', h('summary', '', t('wrong')), h('div', 'fine', h('p', '', t('wrongWhy')), what, copy));
      // (Written when the page is made, too: "toggle" comes a little after the page has opened.)
      (wrong.ontoggle = () => {
        what.textContent = this.acts.report();
        copy.textContent = t('copy');
      })();
      return sheet(
        '',
        [
          h('h2', '', t('settings')),
          row(
            'language',
            this.seg(
              [
                ['no', 'Norsk'],
                ['en', 'English'],
              ],
              s.lang,
              (v) => {
                s.lang = v as Settings['lang'];
                put();
                this.draw();
              },
              t('language'),
            ),
          ),
          row('sound', vol),
          yes('music', s.music, (v) => (s.music = v)),
          row(
            'pull',
            this.seg<0 | 1 | 2>(
              [
                [0, t('short')],
                [1, t('mid')],
                [2, t('long')],
              ],
              s.pull,
              (v) => {
                s.pull = v;
                put();
              },
              t('pull'),
            ),
          ),
          yes('big', s.big, (v) => (s.big = v)),
          yes('calm', s.calm, (v) => (s.calm = v)),
          'vibrate' in navigator ? yes('shake', s.buzz, (v) => (s.buzz = v)) : null,
          row(
            'gfx',
            this.seg<Settings['gfx']>(
              [
                ['auto', t('auto')],
                ['low', t('low')],
                ['mid', t('mid')],
                ['high', t('high')],
              ],
              s.gfx,
              (v) => {
                s.gfx = v;
                put();
              },
              t('gfx'),
            ),
          ),
          this.lent(),
          how,
          wrong,
          h(
            'details',
            '',
            h('summary', '', t('privacy')),
            h('div', 'fine', h('p', '', t('privacyWhat')), h('p', '', t('privacyMore')), h('p', '', t('privacyMic'))),
          ),
          cr,
        ],
        [this.ticket('close', this.close, true)],
      );
    });
  }
}
