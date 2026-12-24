import { kit, today } from '../sim/day';
import type { Done, FeatId, Slot } from '../sim/goals';
import type { Mode } from '../sim/types';
import type { World } from '../sim/world';
import { Best, Saved, Settings, tough, waits } from '../store';
import { PERK_COLOUR } from '../view/icons';
import { CROSS, CROWN, featPic, FINGER, GEAR, h, LOCK, perkPic, poster, questPic, sample, SHADOW, svg } from './dom';
import type { Member } from '../actors/cast';
import { castPage, featsPage, got, missionsPage, only, posterPage, Press, sheet, task } from './programme';
import { clothName, dayName, featName, Key, modeName, num, questText, t } from './text';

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
  run: World;
}
export interface Acts {
  press(): void;
  goOn(): void;
  /** Another run, though one is waiting. */ anew(): void;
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
}

/** What there may be that is new, by how it is noted. */
const News = {
  cloth: (k: string): boolean => /^c\d$/.test(k),
  face: (k: string): boolean => k.startsWith('m:'),
  mode: (k: string): boolean => k === 'vrien',
  feat: (k: string): boolean => !News.cloth(k) && !News.face(k) && !News.mode(k),
};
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
    const l = h('div', 'points', this.pts, this.mult),
      r = h('div', 'where', this.twice, this.where, h('div', 'way', this.way));
    this.hud.append(l, r);
    this.bar.append(svg(CROWN), h('div', 'hp', this.lag, this.hp));
    this.bar.hidden = this.twice.hidden = true;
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
  /** The house opens. The pictures of the pages come now, so that they are there when a page is opened. */
  static bootDone(): void {
    document.getElementById('boot')!.classList.add('done');
    for (const f of ['tegn', 'tepper', 'trupp', poster(today())]) new Image().src = `img/${f}.webp`;
  }
  static bootFail(k: Key, retry: boolean): void {
    const b = document.getElementById('boot')!;
    b.classList.remove('done');
    b.querySelector('.say')!.textContent = t(k);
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
  act(n: number, k: number): void {
    const s = t('act', { n });
    if (this.where.textContent !== s) this.where.textContent = s;
    this.way.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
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
  update(dt: number): void {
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
  /** Somebody new comes on, and what to do about it. */
  fresh(name: string, tip = ''): void {
    this.root.querySelectorAll('.fresh').forEach((e) => e.remove());
    const e = h('div', 'fresh', h('div', '', h('small', '', t('fresh')), name), tip && h('p', '', tip)),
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
    M.append(
      h(
        'div',
        `go${run ? ' two' : ''}`,
        run ? this.ticket('goOn', () => this.acts.goOn(), true, { n: run.act }) : null,
        d,
        run ? this.ticket('newRun', () => this.ask(run.act, () => this.acts.anew())) : null,
      ),
    );
    const nook = (side: string, pic: HTMLElement, k: Key, news: number, f: () => void): void => {
        const b = h('button', `nook ${side}`, pic, h('span', '', t(k)), news ? h('b', 'dot', String(news)) : null);
        if (news) b.setAttribute('aria-label', `${t(k)}. ${t('unseen', { n: news })}`);
        this.tap(b, f);
        M.append(b);
      },
      count = (k: (typeof News)[keyof typeof News]): number => s.news.filter(k).length;
    nook('left', featPic('sharp'), 'quests', count(News.cloth), () => this.missions());
    nook('right', featPic('first'), 'feats', count(News.feat), () => this.feats());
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
    this.stack.push(make);
    this.draw(clear);
  }
  private draw(clear = false): void {
    const y = this.veil?.querySelector('.scroll')?.scrollTop ?? 0;
    this.veil?.remove();
    this.veil = null;
    const m = this.stack[this.stack.length - 1];
    this.root.classList.toggle('paged', !!m);
    if (!m) return;
    const p = m();
    p.classList.add('page');
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', p.querySelector('h2')?.textContent ?? '');
    this.veil = h('div', `veil${clear ? ' clear' : ''}`, p);
    this.root.append(this.veil);
    if (this.same === m) {
      p.classList.add('still');
      p.querySelector('.scroll')!.scrollTop = y;
    }
    this.same = m;
  }
  private same: (() => HTMLElement) | null = null;
  /** One page back. Says whether there was one. */
  back(): boolean {
    if (!this.stack.length) return false;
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
  private ask(act: number, yes: () => void): void {
    this.page(() =>
      sheet(
        'ask',
        [h('h2', '', t('askNew')), h('p', 'lead', t('askLost', { n: act }))],
        [this.ticket('askKeep', this.close, true), this.ticket('anew', yes)],
      ),
    );
  }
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
  /** The achievements, and on the back of them everybody in the ensemble. */
  feats(tab: 'feats' | 'cast' = 'feats'): void {
    const s = this.saved,
      // Whoever is new stands in the spotlight first.
      fresh = s.news.find(News.face)?.slice(2) as Member | undefined,
      turn = (to: typeof tab): void => {
        tab = to;
        if (fresh) this.star = fresh;
        this.veil?.querySelector('.scroll')?.scrollTo(0, 0);
        this.draw();
        this.seen(to === 'feats' ? News.feat : News.face);
      },
      tabs = (): HTMLElement => {
        const g = this.seg(
          [
            ['feats', t('feats')],
            ['cast', t('troupe')],
          ],
          tab,
          turn,
          t('feats'),
        );
        g.classList.add('tabs');
        if (tab === 'feats' && s.news.some(News.face)) g.lastElementChild!.append(h('b', 'dot'));
        return g;
      };
    this.page(() =>
      tab === 'feats'
        ? featsPage(s, this.press, tabs(), this.close)
        : castPage(s, this.press, tabs(), this.star, (m) => (this.star = m), this.close),
    );
    this.seen(tab === 'feats' ? News.feat : News.face);
  }
  /** Who stands in the spotlight there. */ private star: Member = 'lodden';
  pause(w: World): void {
    this.page(() =>
      sheet(
        '',
        [
          only(w.mode, w.day ? t('day') : ''),
          h('h2', '', t('pause')),
          h('p', 'lead', `${t('act', { n: w.act.n })} · ${num(w.score)}`),
          ...this.saved.quests[w.mode].slots.map((s) => task(s, w)),
        ],
        [
          this.ticket('resume', () => this.acts.resume(), true),
          this.ticket('settings', () => this.settings()),
          h(
            'div',
            'pair',
            this.ticket('anew', () => (w.act.n > 1 ? this.ask(w.act.n, () => this.acts.again()) : this.acts.again())),
            this.ticket('menu', () => this.acts.menu()),
          ),
        ],
      ),
    );
  }
  over(r: Result): void {
    this.hush();
    const f = (k: Key, v: string): HTMLElement => h('div', '', h('b', '', v), h('span', '', t(k)));
    this.page(
      () =>
        sheet(
          'end',
          [
            only(r.run.mode, r.day ? `${t('day')} · ${dayName(r.day, true)}` : ''),
            h('h2', '', t('over')),
            h('p', 'lead', t('overWhy', { n: r.act })),
            h('div', 'total', num(r.score)),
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
        ),
      true,
    );
  }
  /** Another way of playing might suit whoever plays better. */
  private tip(m: Mode): HTMLElement {
    const b = h('button', 'try', t('tryIt', { m: modeName(m) }));
    this.tap(b, () => this.acts.other(m));
    return h('div', 'tip', h('p', '', t(m === 'lett' ? 'tipEasy' : m === 'vrien' ? 'tipTough' : 'tipNormal')), b);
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
            ['how1', 'how10', 'how8', 'how2', 'how11', 'how3', 'how4', 'how12', 'how9', 'how5', 'how6', 'how7'] as const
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
          how,
          wrong,
          h(
            'details',
            '',
            h('summary', '', t('privacy')),
            h('div', 'fine', h('p', '', t('privacyWhat')), h('p', '', t('privacyMore'))),
          ),
          cr,
        ],
        [this.ticket('close', this.close, true)],
      );
    });
  }
}
