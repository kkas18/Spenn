import { Member, TROUPE } from '../actors/cast';
import { kit } from '../sim/day';
import { CLOTHS, FEATS, FeatId, QuestId } from '../sim/goals';
import { PERK_IDS } from '../sim/perks';
import { DISH_IDS } from '../sim/recipes';
import { type Place, PLACES, type WishId } from '../sim/tour';
import { type DishId, type PerkId, RUSE_KINDS, type RuseKind } from '../sim/types';

/** Small helpers for the pages, and the drawings that are used on them. */
export type Kid = Node | string | null | undefined | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
}
export const svg = (s: string): HTMLElement => {
  const e = h('span');
  e.innerHTML = s;
  return e.firstElementChild as HTMLElement;
};
export const GEAR =
  '<svg viewBox="0 0 24 24" fill="#4a0d1c" aria-hidden="true"><path fill-rule="evenodd" d="M10.2 2h3.6l.5 2.6 1.7.7 2.2-1.5 2.5 2.5-1.5 2.2.7 1.7 2.6.5v3.6l-2.6.5-.7 1.7 1.5 2.2-2.5 2.5-2.2-1.5-1.7.7-.5 2.6h-3.6l-.5-2.6-1.7-.7-2.2 1.5-2.5-2.5 1.5-2.2-.7-1.7L1.5 14.3v-3.6l2.6-.5.7-1.7L3.300 6.300 5.800 3.800 8 5.300l1.700-.7zM12 8.600a3.900 3.900 0 100 7.800 3.900 3.900 0 000-7.800z"/></svg>';
export const CROWN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19.500 1.500 7.500l5.700 4L12 4l4.800 7.500 5.700-4L21 19.500z" fill="#ffc247" stroke="#4a0d1c" stroke-width="1.800" stroke-linejoin="round"/><circle cx="12" cy="15" r="1.700" fill="#d0203c"/></svg>';
/** Lusken, as one sees him. */
export const SHADOW =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.800 9.600C4 8.700 1.800 5.600 2.600 1.300c2 3 4.200 4.400 7.400 5.200a8 8 0 0 1 4 0c3.200-.800 5.400-2.200 7.400-5.200.800 4.300-1.400 7.400-5.200 8.300 1.500 1.600 2.300 3.500 2.300 5.500 0 4-2.800 7.400-6.500 7.400s-6.500-3.400-6.500-7.400c0-2 .800-3.900 2.300-5.500z" fill="#2a1c66" stroke="#b7a6ff" stroke-width="1.200" stroke-linejoin="round"/><path d="M7.500 11.400l4 1.900a2.200 2.200 0 1 1-4-1.900zM16.500 11.400l-4 1.900a2.200 2.200 0 1 0 4-1.900zM8 17.200l1.700.900 1.500-.700.800 1 .800-1 1.500.700 1.700-.900c-.900 2.300-2.300 3.300-4 3.300s-3.100-1-4-3.300z" fill="#ffb02a"/></svg>';
/** What a puppeteer holds a puppet by. */
export const CROSS =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#4a0d1c" stroke-width="1.600" stroke-linejoin="round"><path d="M4 11v9M20 11v9M12 12v9.500" stroke-width="1.300"/><path d="M10.200 1.800h3.600v11h-3.600z" fill="#e9a95c"/><path d="M1.800 7.600h20.400v3.800H1.800z" fill="#ffd79a"/><circle cx="4" cy="20.500" r="1.900" fill="#e2493f"/><circle cx="20" cy="20.500" r="1.900" fill="#e2493f"/><circle cx="12" cy="21" r="1.900" fill="#e2493f"/></g></svg>';
/** On what is not open yet. */
export const LOCK =
  '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.600 11V7.800a4.400 4.400 0 0 1 8.800 0V11" fill="none" stroke="#f0c9a8" stroke-width="2.600" stroke-linecap="round"/><rect x="4.400" y="10.400" width="15.200" height="11" rx="2.800" fill="#ffc247"/><path d="M12 14.800v2.600" stroke="#4a0d1c" stroke-width="2.600" stroke-linecap="round"/></svg>';
export const FINGER =
  '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M19 4a5 5 0 015 5v15l12 3.500c4 1.200 6 4 5.500 8L39.500 47c-.8 4.500-4 7-8.500 7h-7c-3.500 0-6-1.300-8-4L6 36c-1.700-2.300-1.400-5 .6-6.500 2-1.500 4.400-1.200 6.200.6L14 31.400V9a5 5 0 015-5z" fill="#fff6e6" stroke="#4a0d1c" stroke-width="3" stroke-linejoin="round"/></svg>';
/** What the theatre travels in: a caravan with a curtain, and somebody who looks out. */
export const WAGON =
  '<svg viewBox="0 0 64 48" aria-hidden="true"><g stroke="#4a0d1c" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M52 36h9" fill="none"/><path d="M7 13.500C17 9.500 43 9.500 53 13.500l1 22.500H6z" fill="#e2344f"/><path d="M6.600 28h47l.4 8H6z" fill="#ffc247"/><path d="M3 14.500C12 6 48 6 57 14.500 47 11.500 13 11.500 3 14.500z" fill="#ffd97a"/><path d="M13 17h21v13H13z" fill="#2a1c66"/><path d="M41 17h8v19h-8z" fill="#0f8f8a"/></g><path d="M16.500 30.200c0-6 3-9.400 7-9.400s7 3.400 7 9.400z" fill="#ff8a5c"/><circle cx="21" cy="25.500" r="2.500" fill="#fff"/><circle cx="26.500" cy="25.500" r="2.500" fill="#fff"/><circle cx="21.600" cy="25.700" r="1.100" fill="#1c0e26"/><circle cx="27.100" cy="25.700" r="1.100" fill="#1c0e26"/><path d="M13 17h5.500c-.5 5-2 8.500-5.500 11zM34 17h-5.500c.5 5 2 8.500 5.500 11z" fill="#ff6a7c" stroke="#4a0d1c" stroke-width="1.600" stroke-linejoin="round"/><g fill="#fff1d8" stroke="#4a0d1c" stroke-width="2.600"><circle cx="17" cy="38.500" r="6"/><circle cx="43" cy="38.500" r="6"/></g><circle cx="17" cy="38.500" r="1.700" fill="#4a0d1c"/><circle cx="43" cy="38.500" r="1.700" fill="#4a0d1c"/></svg>';
const TICK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.600l4.700 4.700L19.300 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const tick = (): HTMLElement => h('span', 'tick', svg(TICK));

/** Which of nine places have a pip on them, for each side of a die. */
const PIPS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]] as const;
/** The die that a critic throws. */
export function die(n: number): HTMLElement {
  const e = h('span', 'die', svg(DIE));
  turnDie(e, n);
  return e;
}
export function turnDie(e: HTMLElement, n: number): void {
  e.querySelectorAll('circle').forEach((c, i) => {
    c.style.display = (PIPS[n] as readonly number[]).includes(i) ? '' : 'none';
  });
}
const DIE = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 4h38a9 9 0 0 1 9 9v38a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9V13a9 9 0 0 1 9-9z" fill="#d3213f"/><path d="M60 13v38a9 9 0 0 1-9 9H13a9 9 0 0 1-8.700-6.700C28 57 53 48 55.500 5.200A9 9 0 0 1 60 13z" fill="#97123a"/><path d="M12 15.500a6 6 0 0 1 6-5.500h9" fill="none" stroke="#ff8a90" stroke-width="3.400" stroke-linecap="round"/><path d="M13 4h38a9 9 0 0 1 9 9v38a9 9 0 0 1-9 9H13a9 9 0 0 1-9-9V13a9 9 0 0 1 9-9z" fill="none" stroke="#2b0a24" stroke-width="3.600"/>${Array.from({ length: 9 }, (_, i) => `<circle cx="${17 + (i % 3) * 15}" cy="${17 + Math.floor(i / 3) * 15}" r="5.200" fill="#fff6e4"/>`).join('')}</svg>`;

// ------------------------------------------------------------ the sheet of pictures

/** What is on public/img/tegn.webp (art/pictures.mjs draws it), in this order, in rows of eight. */
export const SHEET: readonly string[] = [
  ...FEATS,
  'kos',
  'score',
  'far',
  'saved',
  'streak',
  'trap',
  'rope',
  ...PERK_IDS.map((k) => `p-${k}`),
  ...RUSE_KINDS.map((k) => `r-${k}`),
];
export const ACROSS = 8;
const DOWN = Math.ceil(SHEET.length / ACROSS);
/** The enamel behind each of them. */
const BEHIND: Record<FeatId | 'kos' | 'score' | 'far' | 'saved' | 'streak' | 'trap' | 'rope', string> = {
  first: '#2f9c96',
  nose: '#8a5cd0',
  mouth: '#3b6bd0',
  bag: '#3d8fd8',
  show: '#d8486a',
  king: '#e09a2e',
  burp: '#ec7a34',
  chain: '#3fa05a',
  air: '#4b7fe0',
  clean: '#d8486a',
  chef: '#2f9c96',
  cast: '#ec7a34',
  sharp: '#f0a22e',
  late: '#3d4fb4',
  guest: '#e09a2e',
  wise: '#5a35b0',
  six: '#2f9c96',
  road: '#3b6bd0',
  gilt: '#8a2f6a',
  nabbed: '#d8486a',
  cook: '#3b63b8',
  kos: '#3b63b8',
  score: '#8a5cd0',
  far: '#3fa05a',
  saved: '#2f9c96',
  streak: '#4b7fe0',
  trap: '#8a5cd0',
  rope: '#3d8fd8',
};
/** Some missions show the same as a medal does. */
const SHOWS: Record<QuestId, keyof typeof BEHIND> = {
  kos: 'kos',
  score: 'score',
  act: 'first',
  clean: 'clean',
  shows: 'show',
  king: 'king',
  mouth: 'mouth',
  knock: 'chain',
  air: 'air',
  far: 'far',
  saved: 'saved',
  streak: 'streak',
  bag: 'bag',
  wise: 'wise',
};
/** One of the pictures in a round frame of gold. */
function medal(name: string, colour: string, cls = ''): HTMLElement {
  const i = SHEET.indexOf(name),
    p = h('i'),
    e = h('span', `medal ${cls}`, p);
  p.style.setProperty('--x', `${((i % ACROSS) / (ACROSS - 1)) * 100}%`);
  p.style.setProperty('--y', `${(Math.floor(i / ACROSS) / (DOWN - 1)) * 100}%`);
  p.style.setProperty('--h', `${DOWN * 100}%`);
  p.style.setProperty('--c', colour);
  return e;
}
export const featPic = (id: FeatId, cls = ''): HTMLElement => medal(id, BEHIND[id], cls);
export const questPic = (id: QuestId, cls = ''): HTMLElement => medal(SHOWS[id], BEHIND[SHOWS[id]], cls);
/** What an audience on tour would like to see: most of it is what a mission may ask for. */
export function wishPic(id: WishId, cls = ''): HTMLElement {
  const k = id === 'gulps' ? 'burp' : id === 'trap' || id === 'rope' ? id : SHOWS[id];
  return medal(k, BEHIND[k], cls);
}
const TRICK: Record<RuseKind, string> = {
  swoon: '#d8486a',
  screen: '#3fa05a',
  truce: '#4b7fe0',
  card: '#e09a2e',
  bluff: '#8a5cd0',
};
export const rusePic = (k: RuseKind, cls = ''): HTMLElement => medal(`r-${k}`, TRICK[k], cls);
export const perkPic = (id: PerkId, colour: string, cls = ''): HTMLElement => medal(`p-${id}`, colour, cls);
/** The ensemble is in rows of four on public/img/trupp.webp, in the order of TROUPE. */
export const ROW = 4;
export function portrait(m: Member): HTMLElement {
  const i = TROUPE.indexOf(m),
    e = h('i', 'portrait');
  e.style.setProperty('--x', `${((i % ROW) / (ROW - 1)) * 100}%`);
  e.style.setProperty('--y', `${(Math.floor(i / ROW) / (Math.ceil(TROUPE.length / ROW) - 1)) * 100}%`);
  return e;
}
/** The dishes stand on two shelves on public/img/retter.webp, five on each, in the order of the cookbook. */
export const SHELF = 5;
export function dishPic(k: DishId): HTMLElement {
  const i = DISH_IDS.indexOf(k),
    e = h('i', 'portrait dish');
  e.style.setProperty('--x', `${((i % SHELF) / (SHELF - 1)) * 100}%`);
  e.style.setProperty('--y', `${(Math.floor(i / SHELF) / (Math.ceil(DISH_IDS.length / SHELF) - 1)) * 100}%`);
  return e;
}
/** A sample of a curtain, from public/img/tepper.webp. */
export function sample(i: number): HTMLElement {
  const e = h('i', 'sample');
  e.style.setProperty('--x', `${(i / (CLOTHS.length - 1)) * 100}%`);
  return e;
}
/** … and of a sling: the one everybody has, and then the one from each place (public/img/sprett.webp). */
export function sling(i: number): HTMLElement {
  const e = h('i', 'sample sling');
  e.style.setProperty('--x', `${(i / PLACES.length) * 100}%`);
  return e;
}
/** A picture of a place on the tour (public/img/sted-*.webp). */
export const placePic = (p: Place): string => `sted-${p}`;
export function view(p: Place): HTMLImageElement {
  const e = h('img', 'view');
  e.src = `img/${placePic(p)}.webp`;
  e.alt = '';
  return e;
}
/** The poster of a day shows what its dish does (public/img/dag-*.webp). */
export const poster = (day: number): string => `dag-${kit(day).lead}`;
/** How far something has come: 0..1. */
export function bar(k: number): HTMLElement {
  const i = h('i');
  i.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`;
  return h('div', 'bar', i);
}
