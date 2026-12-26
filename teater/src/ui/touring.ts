import { PACK_IDS, packed, type PackId, STARTS, startsFor } from '../sim/start';
import {
  ACTS,
  conquered,
  type Gig,
  gigAt,
  gigNo,
  GIGS,
  golden,
  heading,
  nightOpen,
  NIGHTS,
  type Place,
  placeOpen,
  PLACES,
  type Throws,
  wished,
  wishOf,
  WON,
} from '../sim/tour';
import type { Mode } from '../sim/types';
import type { World } from '../sim/world';
import { opened, given, Saved, SLINGS, slung, throws } from '../store';
import { PERK_COLOUR } from '../view/icons';
import { bar, die, featPic, h, Kid, LOCK, perkPic, sling, svg, tick, view, WAGON, wishPic } from './dom';
import { nightName, packName, packWhat, placeAbout, placeAt, placeName, showName, shout, slingName } from './places';
import { only, Press, sheet } from './programme';
import { num, perkName, t } from './text';

/** The pages of the tour: the road with its seven places, and one place with its three evenings; and the page for whoever would
 *  like to begin the play further on. */

/** «Friday at the Village Hall». */
export const when = (g: Gig): string => `${nightName(g.night, true)} ${placeAt(g.place)}`;
/** Where the tour goes from here, for this way of playing. */
export const nextStop = (s: Saved): Gig => heading(throws(s), s.tour[s.mode].dice, gigAt(s.gig));

/** What the paper has thrown for each of the three evenings in a place. */
function three(l: Throws, p: Place): HTMLElement {
  const n = NIGHTS.map((night) => l[gigNo({ place: p, night })] ?? 0),
    e = h('span', 'dice', ...n.map((k) => (k ? die(k) : h('i', 'none'))));
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', n.map((k, i) => `${nightName(NIGHTS[i]!)}: ${k || t('nightNone')}`).join(', '));
  return e;
}
/** Where the middle of each postcard is on the road, in hundredths of how wide it is: left, right, and on down. */
const X = (i: number): number => (i % 2 ? 75 : 25),
  Y = (i: number): number => 23 + 28.5 * i,
  LONG = Y(PLACES.length - 1) + 23;
/** The way from one to the next. */
const way = (): string => {
  let d = `M${X(0)} ${Y(0)}`;
  for (let i = 1; i < PLACES.length; i++) {
    const [x0, y0, x1, y1] = [X(i - 1), Y(i - 1), X(i), Y(i)];
    d += `C${x0} ${y0 + 17} ${x1} ${y1 - 25} ${x1} ${y1}`;
  }
  return d;
};

/** Where a long word may be divided when there is little room for it. */
const soft = (s: string): string => s.replace(/(spretterten|fabrikken)$/, '\u00ad$1');

/** The road, and everybody one can call on along it. */
export function tourPage(
  s: Saved,
  b: Press,
  act: { travel(g: Gig): void; town(p: Place): void; sling(i: number): void },
  close: () => void,
): HTMLElement {
  const all = throws(s),
    own = s.tour[s.mode].dice,
    next = nextStop(s),
    road = h('div', 'road');
  road.style.aspectRatio = `100 / ${LONG}`;
  road.append(
    svg(
      `<svg viewBox="0 0 100 ${LONG}" aria-hidden="true"><path d="${way()}"/><path class="dots" d="${way()}"/></svg>`,
    ),
  );
  PLACES.forEach((p, i) => {
    const open = placeOpen(all, p),
      here = next.place === p,
      e = h(
        'button',
        `stop${open ? '' : ' shut'}${here ? ' here' : ''}`,
        h('span', 'pic', view(p), open ? null : svg(LOCK)),
        h('b', '', soft(placeName(p))),
        three(own, p),
        golden(own, p) ? h('span', 'stamp', featPic('gilt')) : null,
        here ? h('span', 'wagon', svg(WAGON)) : null,
        s.news.includes(opened(i)) ? h('b', 'dot') : null,
      );
    e.style.left = `${X(i)}%`;
    e.style.top = `${(Y(i) / LONG) * 100}%`;
    e.style.setProperty('--r', `${[-2.2, 1.6, -1.2, 2.4, -1.8, 1.2, -2][i]}deg`);
    b.tap(e, () => act.town(p));
    road.append(e);
  });
  // ---- the slings one has been given along the way
  const row = h('div', 'cloths');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', t('slings'));
  for (let i = 0; i < SLINGS; i++) {
    const have = slung(s, i),
      p = PLACES[i - 1] ?? null,
      e = h(
        have ? 'button' : 'div',
        `cloth${have ? '' : ' shut'}`,
        sling(i),
        h('span', '', soft(have ? slingName(p) : placeName(p!))),
        have && i === s.sling ? tick() : null,
        s.news.includes(given(i)) ? h('b', 'dot') : null,
      );
    if (have) {
      e.setAttribute('role', 'radio');
      e.setAttribute('aria-checked', String(i === s.sling));
      b.tap(e, () => act.sling(i));
    }
    row.append(e);
  }
  const fact = (k: 'tourWon' | 'tourSix', n: number): HTMLElement =>
    h('div', '', h('b', '', t('ofGoal', { n, m: GIGS })), h('span', '', t(k)));
  return sheet(
    'goals tour',
    [
      only(s.mode),
      h('h2', '', t('tour')),
      h('p', 'lead', t('tourWhy')),
      road,
      h(
        'div',
        'facts',
        fact('tourWon', own.filter((n) => n >= WON).length),
        fact('tourSix', own.filter((n) => n >= 6).length),
      ),
      h('h3', '', t('slings')),
      h('p', 'lead', t('slingWhy')),
      row,
    ],
    [b.ticket('tourGo', () => act.travel(next), true, { w: when(next) }), b.ticket('close', close)],
  );
}

/** One place: what there is about it, and its three evenings. */
export function townPage(s: Saved, p: Place, b: Press, travel: (g: Gig) => void, close: () => void): HTMLElement {
  const all = throws(s),
    { dice, top } = s.tour[s.mode],
    open = placeOpen(all, p),
    next = nextStop(s),
    before = PLACES[PLACES.indexOf(p) - 1],
    mine = conquered(all, p);
  const nights = NIGHTS.map((night) => {
    const g = { place: p, night },
      no = gigNo(g),
      may = nightOpen(all, g),
      e = h(
        may ? 'button' : 'div',
        `night${may ? '' : ' shut'}`,
        may ? (dice[no] ? die(dice[no]!) : h('i', 'none')) : h('i', 'none', svg(LOCK)),
        h(
          'div',
          '',
          h('small', '', nightName(night), top[no] ? h('i', '', `${t('best')} ${num(top[no]!)}`) : null),
          h('b', '', showName(g)),
          h(
            'p',
            '',
            may ? `${t('wants')} ${shout(g, s.mode)}` : t('nightShut', { d: nightName((night - 1) as 0 | 1, true) }),
          ),
        ),
      );
    if (may) b.tap(e, () => travel(g));
    return e;
  });
  return sheet(
    `goals day town${open ? '' : ' shut'}`,
    [
      h(
        'div',
        'bill',
        view(p),
        open ? null : svg(LOCK),
        h('div', 'date', placeName(p)),
        golden(dice, p) ? h('span', 'stamp', featPic('gilt')) : null,
      ),
      only(s.mode),
      h('h2', 'sr', placeName(p)),
      h('p', 'lead', placeAbout(p)),
      ...(open
        ? [h('div', 'nights', ...nights)]
        : [h('p', 'lead', t('tourShut', { w: before ? placeAt(before) : '' }))]),
      mine
        ? h(
            'div',
            'task got',
            h('span', 'seal', sling(PLACES.indexOf(p) + 1), tick()),
            h('div', '', h('small', '', t('slingHere')), h('p', '', slingName(p))),
          )
        : null,
    ],
    [
      open && next.place === p
        ? b.ticket('tourGo', () => travel(next), true, { w: nightName(next.night, true) })
        : null,
      b.ticket('back', close, !(open && next.place === p)),
    ],
  );
}
/** What the audience would like to see, and how far that has come. (`bare`: only what it is.) */
export function wishTask(g: Gig, mode: Mode, w: World | null): HTMLElement {
  const { id, goal } = wishOf(g, mode),
    n = w ? wished(g, w) : 0;
  return h(
    'div',
    'task',
    wishPic(id),
    h(
      'div',
      '',
      h('small', '', t('wants')),
      h('p', '', shout(g, mode)),
      w ? h('div', 'far', bar(n / goal), h('small', '', t('ofGoal', { n: num(n), m: num(goal) }))) : null,
    ),
  );
}
/** Three lines about how it went: what was got, and what was not. */
export function marks(l: readonly (readonly [boolean, string])[]): HTMLElement {
  return h(
    'div',
    'marks',
    ...l.map(([yes, say], i) => {
      const e = h('div', yes ? 'yes' : 'no', yes ? tick() : h('span', 'tick'), h('p', '', say));
      e.style.setProperty('--i', String(i));
      return e;
    }),
  );
}
export const progress = (n: number): string => t('actOf', { n, m: ACTS });

/** Where one is and what is in the bag, for whoever is in a hurry. */
export interface Hurry {
  from: number;
  bag: PackId;
}
/** From the beginning, or from further on with a bag that somebody else has packed. `lost`: a run waits, and is thrown away by this. */
export function hurryPage(
  s: Saved,
  b: Press,
  q: Hurry,
  seg: (
    items: [number, string][],
    now: number,
    f: (n: number) => void,
    name: string,
    shut: (n: number) => (() => void) | null,
  ) => HTMLElement,
  again: () => void,
  go: () => void,
  lost: number,
  close: () => void,
): HTMLElement {
  const open = startsFor(s.best[s.mode].act),
    say = h('p', 'lead', lost ? t('askLost', { n: lost }) : t('hurryWhy')),
    from = seg(
      [1, ...STARTS].map((n) => [n, t('act', { n })]),
      q.from,
      (n) => {
        q.from = n;
        again();
      },
      t('hurryFrom'),
      (n) => (n === 1 || open.includes(n) ? null : () => (say.textContent = t('hurryShut', { n: n + 2, m: n }))),
    );
  const bags = h('div', 'bags');
  bags.setAttribute('role', 'radiogroup');
  bags.setAttribute('aria-label', t('hurryBag'));
  if (q.from > 1)
    for (const id of PACK_IDS) {
      const l = packed(id, q.from, s.mode),
        e = h(
          'button',
          'bag',
          h('div', '', h('b', '', packName(id)), h('p', '', packWhat(id))),
          h(
            'span',
            'inside',
            ...l.map(([k, n]) => {
              const m = perkPic(k, PERK_COLOUR[k]);
              if (n > 1) m.append(h('b', '', `×${n}`));
              return m;
            }),
          ),
        );
      e.setAttribute('role', 'radio');
      e.setAttribute('aria-checked', String(id === q.bag));
      e.setAttribute(
        'aria-label',
        `${packName(id)}. ${packWhat(id)}. ${l.map(([k, n]) => `${perkName(k)}${n > 1 ? ` ×${n}` : ''}`).join(', ')}`,
      );
      b.tap(e, () => {
        q.bag = id;
        again();
      });
      bags.append(e);
    }
  from.classList.add('from');
  const kids: Kid[] = [
    only(s.mode),
    h('h2', '', t(lost ? 'newRun' : 'hurry')),
    say,
    h('p', 'ask', t('hurryFrom')),
    from,
    ...(q.from > 1 ? [h('p', 'ask', t('hurryBag')), bags] : []),
  ];
  return sheet('goals hurry', kids, [
    b.ticket('hurryGo', go, true, { n: q.from }),
    b.ticket(lost ? 'askKeep' : 'close', close),
  ]);
}
