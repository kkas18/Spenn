import type { Mode } from '../sim/types';
import type { Best, Settings } from '../store';
import { Key, num, t } from './text';

type Kid = Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
const svg = (s: string): HTMLElement => { const e = h('span'); e.innerHTML = s; return e.firstElementChild as HTMLElement; };
const GEAR = '<svg viewBox="0 0 24 24" fill="#4a0d1c" aria-hidden="true"><path fill-rule="evenodd" d="M10.2 2h3.6l.5 2.6 1.7.7 2.2-1.5 2.5 2.5-1.5 2.2.7 1.7 2.6.5v3.6l-2.6.5-.7 1.7 1.5 2.2-2.5 2.5-2.2-1.5-1.7.7-.5 2.6h-3.6l-.5-2.6-1.7-.7-2.2 1.5-2.5-2.5 1.5-2.2-.7-1.7L1.5 14.3v-3.6l2.6-.5.7-1.7L3.300 6.300 5.800 3.800 8 5.300l1.700-.7zM12 8.600a3.900 3.900 0 100 7.800 3.900 3.900 0 000-7.800z"/></svg>';
const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19.500 1.500 7.500l5.700 4L12 4l4.800 7.500 5.700-4L21 19.500z" fill="#ffc247" stroke="#4a0d1c" stroke-width="1.800" stroke-linejoin="round"/><circle cx="12" cy="15" r="1.700" fill="#d0203c"/></svg>';
const FINGER = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M19 4a5 5 0 015 5v15l12 3.500c4 1.200 6 4 5.500 8L39.500 47c-.8 4.500-4 7-8.500 7h-7c-3.500 0-6-1.300-8-4L6 36c-1.700-2.300-1.400-5 .6-6.500 2-1.500 4.400-1.200 6.200.6L14 31.400V9a5 5 0 015-5z" fill="#fff6e6" stroke="#4a0d1c" stroke-width="3" stroke-linejoin="round"/></svg>';

export interface Result { score: number; best: Best; record: boolean; act: number; hits: number; kos: number; streak: number }
export interface Acts { press(): void; goOn(): void; mode(m: Mode): void; resume(): void; again(): void; menu(): void; change(s: Settings): void; settings(): void }

/** Everything on the screen that is print rather than play. */
export class UI {
  private hud = h('div', 'hud away'); private pts = h('b'); private mult = h('span', 'mult'); private where = h('span'); private way = h('i'); private bar = h('div', 'king'); private hp = h('i'); private lag = h('s'); private menuEl = h('div', 'menu away'); private hintEl: HTMLElement | null = null; private veil: HTMLElement | null = null; private stack: (() => HTMLElement)[] = []; private shown = 0; private to = 0; private m = 1; private hintKey = '';
  constructor(private root: HTMLElement, private acts: Acts, private set: Settings) {
    const l = h('div', 'points', this.pts, this.mult), r = h('div', 'where', this.where, h('div', 'way', this.way)); this.hud.append(l, r); this.bar.append(svg(CROWN), h('div', 'hp', this.lag, this.hp)); this.bar.hidden = true; root.append(this.hud, this.bar, this.menuEl); this.mult.hidden = true; this.pts.textContent = '0'; this.menuEl.inert = true;
  }
  static lamps(k: number): void { const l = document.querySelector('#boot .lamps')!; if (!l.children.length) for (let i = 0; i < 9; i++) l.append(h('i')); [...l.children].forEach((e, i) => e.classList.toggle('on', i < k * 9 - 0.01)); }
  static bootDone(): void { document.getElementById('boot')!.classList.add('done'); }
  static bootFail(k: Key, retry: boolean): void { const b = document.getElementById('boot')!; b.classList.remove('done'); b.querySelector('.say')!.textContent = t(k); (b.querySelector('.lamps') as HTMLElement).hidden = true; if (retry && !b.querySelector('button')) { const x = h('button', 'ticket main', t('retry')); x.onclick = () => location.reload(); b.querySelector('.boot-in')!.append(x); } }
  /** Written anew (after a change of language). */
  use(s: Settings): void { this.set = s; }
  private tap(b: HTMLElement, f: () => void): void { b.addEventListener('click', (e) => { e.stopPropagation(); this.acts.press(); f(); }); }
  private ticket(k: Key, f: () => void, main = false, o = {}): HTMLButtonElement { const b = h('button', `ticket${main ? ' main' : ''}`, t(k, o)); this.tap(b, f); return b; }
  private seg<T>(items: [T, string][], now: T, f: (v: T) => void, name: string): HTMLElement { const g = h('div', 'seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name); for (const [v, s] of items) { const b = h('button', '', s); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === now)); this.tap(b, () => { for (const q of g.children) q.setAttribute('aria-checked', String(q === b)); f(v); }); g.append(b); } return g; }

  // ---- while playing
  hudOn(on: boolean): void { this.hud.classList.toggle('away', !on); if (!on) this.bar.hidden = true; }
  points(n: number, now = false): void { if (n !== this.to && n > this.to && !now) { this.pts.classList.remove('hop'); void this.pts.offsetWidth; this.pts.classList.add('hop'); } this.to = n; if (now) { this.shown = n; this.pts.textContent = num(n); } }
  streak(m: number): void { if (m === this.m) return; this.m = m; this.mult.hidden = m < 2; this.mult.textContent = `×${m}`; this.mult.className = `mult m${m}`; }
  act(n: number, k: number): void { const s = t('act', { n }); if (this.where.textContent !== s) this.where.textContent = s; this.way.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`; }
  /** The way through the act; not wanted between two of them. */
  between(on: boolean): void { this.hud.classList.toggle('between', on); }
  king(k: number | null): void { this.bar.hidden = k === null; if (k !== null) this.hp.style.transform = this.lag.style.transform = `scaleX(${Math.max(0, k).toFixed(3)})`; }
  update(dt: number): void { if (this.shown === this.to) return; const d = this.to - this.shown, s = Math.sign(d) * Math.max(1, Math.abs(d) * Math.min(1, dt * 9)); this.shown = Math.abs(s) >= Math.abs(d) ? this.to : this.shown + s; this.pts.textContent = num(this.shown); }
  card(text: string, sub = '', ms = 1800, cls = ''): HTMLElement { this.root.querySelectorAll('.card').forEach((e) => e.remove()); const e = h('div', `card ${cls}`); [...text].forEach((c, i) => { const s = h('span', '', c === ' ' ? '\u00a0' : c); s.style.setProperty('--i', String(i)); e.append(s); }); if (sub) e.append(h('small', '', sub)); e.style.setProperty('--ms', `${ms}ms`); e.style.setProperty('--n', String(Math.max(6, text.length))); this.root.append(e); setTimeout(() => e.remove(), ms); return e; }
  fresh(name: string): void { this.root.querySelectorAll('.fresh').forEach((e) => e.remove()); const e = h('div', 'fresh', h('small', '', t('fresh')), name); this.root.append(e); setTimeout(() => e.remove(), 2600); }
  hint(text: string | null, finger: 'pull' | 'tap' | null = null, where: '' | 'low' | 'mid' | 'high' = ''): void { const k = `${text}|${finger}|${where}`; if (k === this.hintKey) return; this.hintKey = k; this.hintEl?.remove(); this.hintEl = null; if (!text) return; this.hintEl = h('div'); this.hintEl.append(h('div', `hint ${where}`, text)); if (finger) { const f = h('div', `finger${finger === 'tap' ? ' tap' : ''}`); f.innerHTML = FINGER; this.hintEl.append(f); } this.root.append(this.hintEl); }

  // ---- before the curtain
  menu(on: boolean, mode: Mode = 'vanlig', best: Best = { score: 0, act: 0 }, run: number | null = null): void {
    const M = this.menuEl; M.classList.toggle('away', !on); M.inert = !on; if (!on) return; M.replaceChildren(); if (best.score > 0) M.append(h('div', 'best', t('best'), h('b', '', num(best.score)), t('act', { n: best.act }).toLowerCase()));
    const g = h('button', 'round gear'); g.setAttribute('aria-label', t('settings')); g.append(svg(GEAR)); this.tap(g, () => this.acts.settings()); M.append(g);
    const go = h('div', 'go'); if (run) go.append(this.ticket('goOn', () => this.acts.goOn(), true, { n: run })); M.append(h('p', 'prompt', t(mode === 'lett' ? 'startEasy' : 'start')), go);
    const why = h('div', 'why', t(mode === 'lett' ? 'easyWhy' : 'normalWhy')); M.append(h('div', 'modes', this.seg<Mode>([['vanlig', t('normal')], ['lett', t('easy')]], mode, (m) => this.acts.mode(m), t('normal')), why));
  }

  // ---- the programme
  get open(): boolean { return !!this.veil; }
  private page(make: () => HTMLElement, clear = false): void { this.stack.push(make); this.draw(clear); }
  private draw(clear = false): void { this.veil?.remove(); this.veil = null; const m = this.stack[this.stack.length - 1]; this.root.classList.toggle('paged', !!m); if (!m) return; const p = m(); p.classList.add('page'); p.setAttribute('role', 'dialog'); this.veil = h('div', `veil${clear ? ' clear' : ''}`, p); this.root.append(this.veil); }
  /** One page back. Says whether there was one. */
  back(): boolean { if (!this.stack.length) return false; this.stack.pop(); this.draw(); return true; }
  shut(): void { this.stack = []; this.draw(); }
  pause(act: number, score: number): void { this.page(() => h('div', '', h('h2', '', t('pause')), h('p', 'lead', `${t('act', { n: act })} · ${num(score)}`), h('div', 'stack', this.ticket('resume', () => this.acts.resume(), true), this.ticket('settings', () => this.settings()), h('div', 'pair', this.ticket('anew', () => this.acts.again()), this.ticket('menu', () => this.acts.menu()))))); }
  over(r: Result): void { this.page(() => { const f = (k: Key, v: string): HTMLElement => h('div', '', h('span', '', t(k)), h('b', '', v)); return h('div', '', h('h2', '', t('over')), h('p', 'lead', t('overWhy', { n: r.act })), h('div', 'total', num(r.score)), r.record ? h('span', 'badge', t('record')) : h('p', 'lead', `${t('best')} ${num(r.best.score)}`), h('div', 'facts', f('felled', num(r.kos)), f('hits', num(r.hits)), f('streak', num(r.streak))), h('div', 'stack', this.ticket('again', () => this.acts.again(), true), this.ticket('menu', () => this.acts.menu()))); }, true); }
  settings(): void {
    this.page(() => {
      const s = this.set, put = (): void => this.acts.change(s), row = (k: Key, c: HTMLElement): HTMLElement => h('div', 'row', h('span', '', t(k)), c); const yes = (k: Key, now: boolean, f: (b: boolean) => void): HTMLElement => row(k, this.seg<boolean>([[true, t('on')], [false, t('off')]], now, (v) => { f(v); put(); }, t(k)));
      const vol = h('input'); vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.value = String(Math.round(s.volume * 100)); vol.setAttribute('aria-label', t('sound')); const show = (): void => vol.style.setProperty('--v', `${vol.value}%`); show(); vol.oninput = () => { s.volume = Number(vol.value) / 100; show(); put(); }; vol.onchange = () => this.acts.press();
      const how = h('details', '', h('summary', '', t('how')), h('ul', 'fine', ...(['how1', 'how2', 'how3', 'how4', 'how5'] as const).map((k) => h('li', '', t(k)))));
      const cr = h('details', '', h('summary', '', t('credits')), h('div', 'fine', h('p', '', '«Dreamy Flashback», Kevin MacLeod (incompetech.com), CC BY 4.0: creativecommons.org/licenses/by/4.0'), h('p', '', 'Kenney (kenney.nl), CC0'), h('p', '', 'freesound.org, CC0: qubodup, mincedbeats, greenlinker, Breviceps'), h('p', '', 'Gluten (Etcetera Type Co.), Nunito (Vernon Adams), SIL OFL 1.1'), h('p', '', 'three.js, MIT')));
      return h('div', '', h('h2', '', t('settings')), row('language', this.seg([['no', 'Norsk'], ['en', 'English']], s.lang, (v) => { s.lang = v as Settings['lang']; put(); this.draw(); }, t('language'))), row('sound', vol), yes('music', s.music, (v) => (s.music = v)), row('pull', this.seg<0 | 1 | 2>([[0, t('short')], [1, t('mid')], [2, t('long')]], s.pull, (v) => { s.pull = v; put(); }, t('pull'))), yes('big', s.big, (v) => (s.big = v)), yes('calm', s.calm, (v) => (s.calm = v)), 'vibrate' in navigator ? yes('shake', s.buzz, (v) => (s.buzz = v)) : null, row('gfx', this.seg<Settings['gfx']>([['auto', t('auto')], ['low', t('low')], ['mid', t('mid')], ['high', t('high')]], s.gfx, (v) => { s.gfx = v; put(); }, t('gfx'))), how, cr, h('div', 'stack', this.ticket('close', () => { this.back(); }, true)));
    });
  }
}
