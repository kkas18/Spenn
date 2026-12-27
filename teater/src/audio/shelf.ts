import type { OwnKey } from './own';
import { ownKey, SLOTS, type Whose } from './own';
import { CREATURES } from '../actors/models';
import { RATE } from './synth';

/** Where the sounds somebody has made are kept: in the app a folder that is not part of any backup (android: Voices.java), on
 *  the web a database in the browser. They are not sent anywhere from either of them. */
export interface Shelf {
  /** All there are, one after another. */ each(got: (k: OwnKey, a: Float32Array) => void): Promise<void>;
  /** Says whether there was room. */ put(k: OwnKey, a: Float32Array): Promise<boolean>;
  drop(k: OwnKey): Promise<void>;
}

/** So many bits are enough, and take half the room. */
const thin = (a: Float32Array): Int16Array<ArrayBuffer> => {
    const o = new Int16Array(a.length);
    for (let i = 0; i < o.length; i++) o[i] = Math.round(Math.max(-1, Math.min(1, a[i]!)) * 32767);
    return o;
  },
  wide = (a: Int16Array): Float32Array => Float32Array.from(a, (x) => x / 32767);
/** Nothing that is put in there by somebody else, or was only half written, gets on the stage. */
const KEYS = new Set<string>(([...CREATURES, '*'] as const).flatMap((c: Whose) => SLOTS.map((s) => ownKey(c, s)))),
  good = (k: unknown, a: Int16Array | null): a is Int16Array =>
    typeof k === 'string' && KEYS.has(k) && !!a && a.length > RATE * 0.03 && a.length < RATE * 4;

/** The part of the app that keeps them. */
export interface PhoneShelf {
  /** Their names, one a line. */ voices(): string;
  /** 16 bits a sample, in base 64. */ voice(name: string): string;
  keep(name: string, sound: string): boolean;
  forget(name: string): void;
}
/** What the file is called: `klump.laugh`; and what belongs to all of them, `all.laugh`. */
const file = (k: OwnKey): string => k.replace('*', 'all').replace(':', '.'),
  key = (f: string): OwnKey => f.replace('.', ':').replace(/^all:/, '*:') as OwnKey;
export const inPhone = (p: PhoneShelf): Shelf => ({
  async each(got) {
    for (const f of p.voices().split('\n').filter(Boolean)) {
      // One at a time, and the show goes on between them.
      await new Promise((ok) => setTimeout(ok, 30));
      const s = atob(p.voice(f)),
        raw = new Uint8Array(s.length & ~1);
      for (let i = 0; i < raw.length; i++) raw[i] = s.charCodeAt(i);
      const a = new Int16Array(raw.buffer);
      if (good(key(f), a)) got(key(f), wide(a));
    }
  },
  put(k, a) {
    const raw = new Uint8Array(thin(a).buffer);
    let s = '';
    for (let i = 0; i < raw.length; i += 8192) s += String.fromCharCode(...raw.subarray(i, i + 8192));
    return Promise.resolve(p.keep(file(k), btoa(s)));
  },
  drop(k) {
    p.forget(file(k));
    return Promise.resolve();
  },
});

const DB = 'spenn.teater',
  SHOP = 'voices';
/** (Where the browser will not keep anything, they last for as long as the page is open.) */
export function inBrowser(): Shelf {
  let db: Promise<IDBDatabase> | null = null;
  const open = (): Promise<IDBDatabase> =>
      (db ??= new Promise((ok, no) => {
        const q = indexedDB.open(DB, 1);
        q.onupgradeneeded = () => q.result.createObjectStore(SHOP);
        q.onsuccess = () => ok(q.result);
        q.onerror = q.onblocked = () => no(q.error ?? new Error('blocked'));
      })),
    work = async (mode: IDBTransactionMode, f: (s: IDBObjectStore) => void): Promise<boolean> => {
      try {
        const t = (await open()).transaction(SHOP, mode);
        await new Promise<void>((ok, no) => {
          t.oncomplete = () => ok();
          t.onerror = t.onabort = () => no(t.error);
          f(t.objectStore(SHOP));
        });
        return true;
      } catch {
        return false;
      }
    };
  return {
    async each(got) {
      const all: [unknown, Int16Array][] = [];
      await work('readonly', (s) => {
        const q = s.openCursor();
        q.onsuccess = () => {
          const c = q.result;
          if (!c) return;
          all.push([c.key, c.value as Int16Array]);
          c.continue();
        };
      });
      for (const [k, a] of all) if (good(k, a)) got(k as OwnKey, wide(a));
    },
    put: (k, a) => work('readwrite', (s) => s.put(thin(a), k)),
    async drop(k) {
      await work('readwrite', (s) => s.delete(k));
    },
  };
}
