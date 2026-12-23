import type { Mode } from './sim/types';
import type { Snapshot } from './sim/world';
import type { Lang } from './ui/text';

/** What is remembered between visits. Kept on the device, nowhere else. */
export interface Settings { lang: Lang; volume: number; music: boolean; pull: 0 | 1 | 2; big: boolean; calm: boolean; buzz: boolean; gfx: 'auto' | 'low' | 'mid' | 'high' }
export interface Best { score: number; act: number }
export interface Saved { v: 1; set: Settings; mode: Mode; best: Record<Mode, Best>; run: Snapshot | null; seen: string[]; plays: number }
const KEY = 'spenn.teater.v1';
/** The phone's own app knows how large its owner likes the print. */
const phone = globalThis as { SpennHost?: { scale?(): number } };
export const fresh = (): Saved => ({ v: 1, set: { lang: /^(no|nb|nn|da|sv)\b/i.test(navigator.language || 'no') ? 'no' : 'en', volume: 0.8, music: true, pull: 1, big: (phone.SpennHost?.scale?.() ?? 1) >= 1.15, calm: matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, buzz: true, gfx: 'auto' }, mode: 'vanlig', best: { vanlig: { score: 0, act: 0 }, lett: { score: 0, act: 0 } }, run: null, seen: [], plays: 0 });
/** Reads what was saved. Anything odd in it is replaced by the default. */
export function mend(x: unknown): Saved {
  const d = fresh(); if (!x || typeof x !== 'object') return d; const s = x as Partial<Saved>, n = (v: unknown, lo: number, hi: number, dd: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dd), one = <T>(v: unknown, l: readonly T[], dd: T): T => (l.includes(v as T) ? (v as T) : dd), bool = (v: unknown, dd: boolean): boolean => (typeof v === 'boolean' ? v : dd);
  const o = (s.set ?? {}) as Partial<Settings>; d.set = { lang: one(o.lang, ['no', 'en'] as const, d.set.lang), volume: n(o.volume, 0, 1, d.set.volume), music: bool(o.music, true), pull: one(o.pull, [0, 1, 2] as const, 1), big: bool(o.big, false), calm: bool(o.calm, d.set.calm), buzz: bool(o.buzz, true), gfx: one(o.gfx, ['auto', 'low', 'mid', 'high'] as const, 'auto') };
  d.mode = one(s.mode, ['vanlig', 'lett'] as const, 'vanlig'); for (const m of ['vanlig', 'lett'] as const) { const b = s.best?.[m]; d.best[m] = { score: Math.floor(n(b?.score, 0, 1e9, 0)), act: Math.floor(n(b?.act, 0, 999, 0)) }; }
  d.seen = Array.isArray(s.seen) ? s.seen.filter((q): q is string => typeof q === 'string').slice(0, 60) : []; d.plays = Math.floor(n(s.plays, 0, 1e9, 0));
  const r = s.run; if (r && typeof r === 'object' && r.v === 1 && (r.mode === 'vanlig' || r.mode === 'lett') && Number.isInteger(r.act) && r.act >= 1 && r.act < 1000 && Number.isFinite(r.score) && Number.isInteger(r.plate) && r.plate >= 1 && r.plate <= 20 && Number.isFinite(r.seed) && r.perks && typeof r.perks === 'object' && Object.values(r.perks).every((q) => Number.isInteger(q) && q >= 0 && q <= 99)) d.run = { ...r, hits: n(r.hits, 0, 1e9, 0), shots: n(r.shots, 0, 1e9, 0), kos: n(r.kos, 0, 1e9, 0), bestStreak: n(r.bestStreak, 0, 1e9, 0), time: n(r.time, 0, 1e9, 0) };
  return d;
}
export function read(): Saved { try { return mend(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return fresh(); } }
export function write(s: Saved): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: play on without */ } }
