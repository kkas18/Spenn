import { Member, TROUPE } from '../actors/cast';
import { HELP_LEVEL, kit, LEAD_LEVEL } from '../sim/day';
import { debut } from '../sim/director';
import { CLOTHS, cloths, counts, FeatId, FEATS, missions, part, QUESTS, Slot, STARS, stars } from '../sim/goals';
import { boss } from '../sim/plot';
import type { Mode } from '../sim/types';
import type { World } from '../sim/world';
import { face, met, Saved, waits } from '../store';
import { PERK_COLOUR } from '../view/icons';
import { bar, featPic, h, Kid, perkPic, portrait, poster, questPic, sample, tick } from './dom';
import {
  clothName,
  dayName,
  featHow,
  featName,
  Key,
  modeName,
  num,
  perkName,
  perkText,
  questText,
  t,
  whoMore,
  whoName,
  whoTip,
} from './text';

/** The pages about what there is to go for: the challenge of the day, the
 *  missions with the curtains they bring, the medals, and the ensemble. */

/** Buttons, made by the interface that shows the page. */
export interface Press {
  ticket(k: Key, f: () => void, main?: boolean, o?: Record<string, string | number>): HTMLElement;
  tap(b: HTMLElement, f: () => void): void;
}

/** A mission: what it is, and how far one has come: in this run, or at best. */
export function task(s: Slot, w: World | null): HTMLElement {
  const off = !!w && !counts(s, w),
    now = !w ? s.top : off ? 0 : Math.min(s.goal, QUESTS[s.id].now(w)),
    say = off
      ? t('questNext')
      : w
        ? t('ofGoal', { n: num(now), m: num(s.goal) })
        : now
          ? t('bestTry', { n: num(now) })
          : t('ofGoal', { n: 0, m: num(s.goal) });
  return h(
    'div',
    `task${off ? ' off' : ''}`,
    questPic(s.id),
    h('div', '', h('p', '', questText(s.id, s.goal)), h('div', 'far', bar(now / s.goal), h('small', '', say))),
  );
}
/** Something that has been won in this run. */
export const got = (pic: HTMLElement, small: string, text: string): HTMLElement =>
  h('div', 'task got', h('span', 'seal', pic, tick()), h('div', '', h('small', '', small), h('p', '', text)));

/** A page: what is on it can be moved up and down if it is long, and the buttons below stay where they are. */
export const sheet = (cls: string, on: Kid[], foot: Kid[] = []): HTMLElement =>
  h('div', cls, h('div', 'scroll', ...on), foot.length ? h('div', 'stack', ...foot) : null);

/** Which way of playing something is about, unless it is the ordinary one. */
export const only = (m: Mode, before = ''): HTMLElement | null =>
  m === 'vanlig' && !before
    ? null
    : h('p', 'eyebrow', [before, m === 'vanlig' ? '' : modeName(m)].filter(Boolean).join(' · '));

export function missionsPage(s: Saved, b: Press, hang: (i: number) => void, close: () => void): HTMLElement {
  const n = missions(Object.values(s.quests)),
    have = cloths(n),
    next = CLOTHS[have],
    was = CLOTHS[have - 1]!,
    row = h('div', 'cloths');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', t('cloths'));
  CLOTHS.forEach((at, i) => {
    const own = i < have,
      e = h(
        own ? 'button' : 'div',
        `cloth${own ? '' : ' shut'}`,
        sample(i),
        h('span', '', own ? clothName(i) : t('clothAt', { n: at })),
        own && i === s.cloth ? tick() : null,
        s.news.includes(`c${i}`) ? h('b', 'dot') : null,
      );
    if (own) {
      e.setAttribute('role', 'radio');
      e.setAttribute('aria-checked', String(i === s.cloth));
      b.tap(e, () => hang(i));
    }
    row.append(e);
  });
  const left = next === undefined ? 0 : next - n;
  return sheet(
    'goals',
    [
      only(s.mode),
      h('h2', '', t('quests')),
      h('p', 'lead', t('questsWhy')),
      ...s.quests[s.mode].slots.map((q) => task(q, null)),
      h('h3', '', t('cloths')),
      h('p', 'lead', left === 0 ? t('clothAll') : left === 1 ? t('clothOne') : t('clothIn', { n: left })),
      next === undefined ? null : bar((n - was) / (next - was)),
      row,
    ],
    [b.ticket('close', close, true)],
  );
}

export function featsPage(s: Saved, b: Press, tabs: HTMLElement, close: () => void): HTMLElement {
  const won = FEATS.filter((id) => s.won[id]).length,
    life = { off: s.off, days: s.day.days },
    isNew = (id: FeatId): boolean => s.news.includes(id),
    all = [...FEATS.filter(isNew), ...FEATS.filter((id) => !isNew(id))]; // what is new comes first
  return sheet(
    'goals',
    [
      h('h2', 'sr', t('feats')),
      tabs,
      h('p', 'lead', t('ofGoal', { n: won, m: FEATS.length })),
      h(
        'div',
        'feats',
        ...all.map((id) => {
          const at = s.won[id],
            p = at ? null : part(id, life);
          return h(
            'div',
            `feat${at ? ' won' : ''}`,
            featPic(id),
            h(
              'div',
              '',
              h('b', '', featName(id)),
              h('p', '', featHow(id)),
              at
                ? h('small', '', t('featOn', { d: dayName(at, true) }))
                : p
                  ? h('div', 'far', bar(p[0] / p[1]), h('small', '', t('ofGoal', { n: p[0], m: p[1] })))
                  : null,
            ),
            isNew(id) ? h('b', 'dot') : null,
          );
        }),
      ),
    ],
    [b.ticket('close', close, true)],
  );
}

/** So many of the three stars. */
const three = (n: number): HTMLElement => {
  const e = h('span', 'stars', ...[1, 2, 3].map((i) => h('i', i > n ? 'none' : '', '★')));
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', t('troupeStars', { n, m: 3 }));
  return e;
};
/** Everybody in the ensemble: small ones on the wall, and one of them on a stage of its own, with what there is to know
 *  about it. Whoever one has not met is only a shadow. `at`: who stands there; `pick`: it is somebody else's turn. */
export function castPage(
  s: Saved,
  b: Press,
  tabs: HTMLElement,
  at: Member,
  pick: (m: Member) => void,
  close: () => void,
): HTMLElement {
  const known = TROUPE.filter((m) => met(s, m)),
    all = known.reduce((n, m) => n + stars(m, s.off), 0),
    on = new Map<Member, HTMLElement>(),
    small = new Map<Member, HTMLElement>(),
    show = (m: Member): void => {
      for (const [k, e] of on) e.classList.toggle('on', k === m);
      for (const [k, e] of small) e.setAttribute('aria-pressed', String(k === m));
      pick(m);
    };
  const name = (s: string): HTMLElement => {
    const e = h('h3', '', s);
    e.style.setProperty('--n', String(Math.max(...s.split(' ').map((w) => w.length))));
    return e;
  };
  for (const m of TROUPE) {
    const yes = known.includes(m),
      n = s.off[m] ?? 0,
      next = STARS[m].find((k) => k > n);
    on.set(
      m,
      yes
        ? h(
            'div',
            'who',
            portrait(m),
            h(
              'div',
              '',
              name(whoName(m)),
              three(stars(m, s.off)),
              h('p', '', whoTip(m)),
              h('p', 'more', whoMore(m)),
              h(
                'small',
                '',
                n ? t(m === 'tower' ? 'offTower' : boss(m) ? 'offBoss' : 'offN', { n: num(n) }) : t('off0'),
              ),
              next ? h('small', '', t('starAt', { n: num(next) })) : null,
            ),
          )
        : h('div', 'who not', portrait(m), h('div', '', name(t('who')), h('p', '', t('whoFrom', { n: debut(m) })))),
    );
    const e = h(
      'button',
      yes ? '' : 'not',
      portrait(m),
      yes ? three(stars(m, s.off)) : null,
      s.news.includes(face(m)) ? h('b', 'dot') : null,
    );
    e.setAttribute('aria-label', yes ? whoName(m) : t('who'));
    b.tap(e, () => show(m));
    small.set(m, e);
  }
  show(at);
  return sheet(
    'goals troupe',
    [
      h('h2', 'sr', t('troupe')),
      tabs,
      h(
        'p',
        'lead',
        `${t('troupeMet', { n: known.length, m: TROUPE.length })} · ${t('troupeStars', { n: all, m: TROUPE.length * 3 })}`,
      ),
      h('div', 'spot', ...on.values()),
      h('div', 'wall', ...small.values()),
    ],
    [b.ticket('close', close, true)],
  );
}

/** The poster of the day. `go`: on with the run that waits, or from the beginning, and then the act that is lost by it. */
export function posterPage(
  s: Saved,
  b: Press,
  go: (on: boolean, lost?: number) => void,
  close: () => void,
): HTMLElement {
  const d = s.day,
    k = kit(d.on),
    best = d.best[s.mode],
    run = waits(d.runs[s.mode]),
    art = h('img');
  art.src = `img/${poster(d.on)}.webp`;
  art.alt = '';
  const thing = (p: typeof k.lead, l: number): HTMLElement =>
    h(
      'div',
      'thing',
      perkPic(p, PERK_COLOUR[p]),
      h('div', '', h('b', '', perkName(p), l > 1 ? h('i', '', ` ${'★'.repeat(l)}`) : null), h('p', '', perkText(p, l))),
    );
  const bill = h('div', 'bill', art, h('div', 'date', dayName(d.on)));
  bill.style.setProperty('--c', PERK_COLOUR[k.lead]);
  return sheet(
    'goals day',
    [
      bill,
      only(s.mode),
      h('h2', '', t('day')),
      h('p', 'lead', t('dayWhy')),
      h('div', 'kit', h('small', '', t('dayKit')), thing(k.lead, LEAD_LEVEL), thing(k.help, HELP_LEVEL)),
      best.score > 0
        ? h(
            'p',
            'record',
            `${t('dayBest')} `,
            h('b', '', num(best.score)),
            ` · ${t('act', { n: best.act }).toLowerCase()}`,
          )
        : null,
    ],
    run
      ? [
          b.ticket('goOn', () => go(true), true, { n: run.act }),
          h(
            'div',
            'pair',
            b.ticket('anew', () => go(false, run.act)),
            b.ticket('close', close),
          ),
        ]
      : [b.ticket('dayGo', () => go(false), true), b.ticket('close', close)],
  );
}
