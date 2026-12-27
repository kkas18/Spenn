import { Member, TROUPE } from '../actors/cast';
import type { Creature } from '../actors/models';
import { HELP_LEVEL, kit, LEAD_LEVEL, today } from '../sim/day';
import { debut } from '../sim/director';
import { CLOTHS, cloths, counts, FeatId, FEATS, missions, part, QUESTS, Slot, STARS, stars } from '../sim/goals';
import { boss } from '../sim/plot';
import { DISH_IDS, RECIPES } from '../sim/recipes';
import { type DishId, type Mode, RUSE_KINDS } from '../sim/types';
import type { World } from '../sim/world';
import { dish, face, knows, life, met, ruse, Saved, tasted, waits } from '../store';
import { PERK_COLOUR } from '../view/icons';
import { bar, dishPic, featPic, h, Kid, perkPic, portrait, poster, questPic, rusePic, sample, svg, tick } from './dom';
import type { Review } from './paper';
import { MIC } from './studio';
import {
  clothName,
  dayName,
  featHow,
  featName,
  Key,
  mixName,
  modeName,
  num,
  perkName,
  perkText,
  questText,
  ruseName,
  ruseTip,
  t,
  whoMore,
  whoName,
  whoTip,
} from './text';

/** The pages about what there is to go for: the challenge of the day, the
 *  missions with the curtains they bring, the medals, the ensemble, and the cookbook. */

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

/** Cut out of the paper (ours, or the one they have there): what it says about the evening, and the die. */
export function clipping(r: Pick<Review, 'head' | 'text' | 'by'>, dice: HTMLElement, name = t('paper')): HTMLElement {
  const head = h('p', 'head', r.head);
  // (The longest word has to find room beside the die.)
  head.style.setProperty('--w', String(Math.max(8, ...r.head.split(' ').map((w) => w.length))));
  return h(
    'div',
    'clip',
    h(
      'div',
      '',
      h('div', 'mast', h('small', '', t('onStage')), h('b', '', name), h('small', '', dayName(today(), true))),
      h('div', 'story', h('div', '', head, h('p', '', r.text)), dice),
      h('small', 'by', t('critic', { n: r.by })),
    ),
  );
}

/** A page: what is on it can be moved up and down if it is long, and the buttons below stay where they are. */
export const sheet = (cls: string, on: Kid[], foot: Kid[] = []): HTMLElement =>
  h('div', cls, h('div', 'scroll', ...on), foot.length ? h('div', 'stack', ...foot) : null);

/** Somebody looks over the edge of the page, and has something to say about it. (For the eye only.) */
export function peeper(m: Member, line: string): HTMLElement {
  const e = h('div', 'peeper', h('div', 'over', portrait(m)), h('p', '', line));
  e.setAttribute('aria-hidden', 'true');
  return e;
}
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
    far = life(s),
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
            p = at ? null : part(id, far);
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

/** How it is noted that one can lend them a voice, till one has been there. */
export const VOICE = 'v';
/** So many of the three stars. */
const three = (n: number): HTMLElement => {
  const e = h('span', 'stars', ...[1, 2, 3].map((i) => h('i', i > n ? 'none' : '', '★')));
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', t('troupeStars', { n, m: 3 }));
  return e;
};
/** The book of tricks: what they have tried on the audience, and what gives them away. */
const tricks = (s: Saved): HTMLElement[] => [
  h('h3', '', t('tricks')),
  h('p', 'lead', t('tricksWhy')),
  h(
    'div',
    'feats tricks',
    ...RUSE_KINDS.map((k) => {
      const yes = knows(s, k),
        n = s.wise[k] ?? 0;
      return h(
        'div',
        `feat${yes ? ' won' : ''}`,
        yes ? rusePic(k) : h('span', 'medal ask', h('b', '', '?')),
        h(
          'div',
          '',
          h('b', '', yes ? ruseName(k) : t('tricksWho')),
          h('p', '', yes ? ruseTip(k) : t('tricksNot')),
          n ? h('small', '', t('tricksN', { n: num(n) })) : null,
        ),
        s.news.includes(ruse(k)) ? h('b', 'dot') : null,
      );
    }),
  ),
];
/** Small ones on the wall, and one of them on a stage of its own. `at`: which one it is; `pick`: it is another one's turn. */
function gallery<T>(
  b: Press,
  all: readonly T[],
  at: T,
  pick: (k: T) => void,
  large: (k: T) => HTMLElement,
  small: (k: T) => HTMLElement,
): HTMLElement[] {
  const on = new Map(all.map((k) => [k, large(k)])),
    off = new Map(all.map((k) => [k, small(k)])),
    show = (m: T): void => {
      for (const [k, e] of on) e.classList.toggle('on', k === m);
      for (const [k, e] of off) e.setAttribute('aria-pressed', String(k === m));
      pick(m);
    };
  for (const [k, e] of off) b.tap(e, () => show(k));
  show(at);
  return [h('div', 'spot', ...on.values()), h('div', 'wall', ...off.values())];
}
/** What it is called there, as large as there is room for. */
const title = (s: string): HTMLElement => {
  const e = h('h3', '', s);
  e.style.setProperty('--n', String(Math.max(...s.split(' ').map((w) => w.length))));
  return e;
};
/** Everybody in the ensemble, with what there is to know about them. Whoever one has not met is only a shadow. */
export function castPage(
  s: Saved,
  b: Press,
  tabs: HTMLElement,
  at: Member,
  pick: (m: Member) => void,
  /** To the microphone: with this one, or (nobody) for all of them. */ voice: (m: Creature | null) => void,
  close: () => void,
): HTMLElement {
  const known = TROUPE.filter((m) => met(s, m)),
    all = known.reduce((n, m) => n + stars(m, s.off), 0),
    large = (m: Member): HTMLElement => {
      const n = s.off[m] ?? 0,
        next = STARS[m].find((k) => k > n);
      return known.includes(m)
        ? h(
            'div',
            'who',
            portrait(m),
            h(
              'div',
              '',
              title(whoName(m)),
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
        : h('div', 'who not', portrait(m), h('div', '', title(t('who')), h('p', '', t('whoFrom', { n: debut(m) }))));
    },
    small = (m: Member): HTMLElement => {
      const yes = known.includes(m),
        e = h(
          'button',
          yes ? '' : 'not',
          portrait(m),
          yes ? three(stars(m, s.off)) : null,
          s.news.includes(face(m)) ? h('b', 'dot') : null,
        );
      e.setAttribute('aria-label', yes ? whoName(m) : t('who'));
      return e;
    },
    // Whoever stands there can be lent a voice. (A tower has three, and nobody lends one to a shadow: then it is for all of them.)
    lend = h('button', 'lend', svg(MIC), h('span'), s.news.includes(VOICE) ? h('b', 'dot') : null),
    now = { who: null as Creature | null },
    [spot, wall] = gallery(
      b,
      TROUPE,
      at,
      (m) => {
        now.who = m !== 'tower' && known.includes(m) ? m : null;
        lend.querySelector('span')!.textContent = now.who ? t('voiceGive', { n: whoName(m) }) : t('voiceGiveAll');
        pick(m);
      },
      large,
      small,
    );
  b.tap(lend, () => voice(now.who));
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
      // (The little stage stays in sight for as long as there is somebody left on the wall, and no longer.)
      h('div', '', spot!, lend, wall!),
      ...tricks(s),
    ],
    [b.ticket('close', close, true)],
  );
}

/** The cookbook: the dishes on their shelves, and one of them on the counter. Of what one has not tasted there is only the
 *  shadow, and what goes into it. */
export function cookPage(
  s: Saved,
  b: Press,
  tabs: HTMLElement,
  at: DishId,
  pick: (k: DishId) => void,
  close: () => void,
): HTMLElement {
  const known = DISH_IDS.filter((k) => tasted(s, k)),
    large = (k: DishId): HTMLElement => {
      const n = s.dishes[k] ?? 0;
      return h(
        'div',
        `who${n ? '' : ' not'}`,
        dishPic(k),
        h(
          'div',
          '',
          title(n ? perkName(k) : t('cookWho')),
          h('div', 'mix', ...RECIPES[k].flatMap((r, i) => [i ? h('b', '', '+') : null, perkPic(r, PERK_COLOUR[r])])),
          h('p', 'more', mixName(k)),
          n ? h('p', '', perkText(k, 1)) : null,
          h('small', '', n > 1 ? t('cookN', { n: num(n) }) : t(n ? 'cookOne' : 'cookNot')),
        ),
      );
    },
    small = (k: DishId): HTMLElement => {
      const yes = known.includes(k),
        e = h('button', yes ? '' : 'not', dishPic(k), s.news.includes(dish(k)) ? h('b', 'dot') : null);
      e.setAttribute('aria-label', yes ? perkName(k) : `${t('cookWho')} ${mixName(k)}`);
      return e;
    };
  return sheet(
    'goals troupe',
    [
      h('h2', 'sr', t('cook')),
      tabs,
      h('p', 'lead', t('cookMet', { n: known.length, m: DISH_IDS.length })),
      h('div', 'dishes', ...gallery(b, DISH_IDS, at, pick, large, small)),
      h('p', 'lead', t('cookWhy')),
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
