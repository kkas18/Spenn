// A voice of one's own, in a real browser: somebody laughs into a pretend microphone, and one of them laughs like that from then on.
// A part of test/web.mjs (node test/web.mjs voice).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lab } from '../tools/lab.mjs';

const EVERYBODY = 'lodden prikk klump gele flaks dusk blekk slenga abra pysen eskil aria kong snorre lusken'.split(' ');
/** What is heard at a microphone: a quiet room, and in it (from `at`) somebody who says ha five times in 1.1 seconds. */
const HZ = 230,
  HA = { n: 5, every: 0.22, long: 0.15 };
const TOLD = HA.every * (HA.n - 1) + HA.long;
function room(rate, secs, at = null) {
  const a = new Int16Array(Math.round(secs * rate));
  let seed = 7;
  for (let i = 0; i < a.length; i++) {
    seed = (seed * 16807) % 2147483647;
    let x = (seed / 1073741823.5 - 1) * 0.0008;
    const t = i / rate - (at ?? 1e9),
      k = Math.floor(t / HA.every),
      u = t - k * HA.every;
    if (t >= 0 && k < HA.n && u < HA.long) {
      let v = 0;
      for (let h = 1; h < 9; h++) v += Math.sin(2 * Math.PI * HZ * h * t) / h;
      x += 0.24 * v * Math.sin((Math.PI * u) / HA.long);
    }
    a[i] = Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  }
  return a;
}
function wav(a, rate) {
  const b = Buffer.alloc(44 + a.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + a.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(a.length * 2, 40);
  Buffer.from(a.buffer).copy(b, 44);
  return b;
}
/** Before the page: what is asked for the microphone, and what is played, is written down. */
const spy = () => {
  window.streams = [];
  const m = navigator.mediaDevices,
    ask = m?.getUserMedia?.bind(m);
  if (ask)
    m.getUserMedia = async (o) => {
      const s = await ask(o);
      window.streams.push(s);
      return s;
    };
  // (A browser that is told to say yes to everything may call it granted before anybody has asked. This one is somebody's own.)
  const p = navigator.permissions,
    may = p?.query?.bind(p);
  if (may)
    p.query = async (o) => (o.name === 'microphone' ? { state: window.streams.length ? 'granted' : 'prompt' } : may(o));
};
/** How it is just now. */
const now = (g) =>
  g.run(() => {
    const G = window.game,
      row = (e) => ({
        says: e.querySelector('.tape').textContent,
        live: e.classList.contains('live'),
        bars: e.querySelectorAll('.wave i').length,
        high: Math.max(0, ...[...e.querySelectorAll('.wave i')].map((i) => +i.style.getPropertyValue('--h'))),
        bin: e.querySelector('.bin').getClientRects().length > 0,
        off: e.querySelector('.rec').disabled,
      }),
      mic = G.th.scene.getObjectByName('mic'),
      lamp = mic?.material.uniforms.uA.value,
      panel = document.querySelector('.page.booth');
    return {
      who: G.check?.who ?? null,
      title: document.querySelector('.page h2')?.textContent ?? null,
      page: document.querySelector('.page')?.className ?? null,
      lead: panel?.querySelector('.lead')?.textContent ?? null,
      rows: [...document.querySelectorAll('.take')].map(row),
      keys: G.voices.keys.sort(),
      told: G.saved.seen.includes('mic'),
      lamp: lamp ? (mic.visible ? (lamp.r > 0.6 ? 'lit' : 'out') : 'away') : null,
      open: (window.streams ?? []).flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length,
      asked: (window.streams ?? []).length,
      still: G.snd.still,
      loud: G.snd.out?.gain.value ?? null,
      menu: getComputedStyle(document.querySelector('.menu')).visibility === 'visible',
      stage: [G.th.plate.group.visible, G.th.sling.shown.to === 1, !G.th.eye.glass.on, G.title.still].join(),
      played: window.played ?? [],
    };
  });
const button = (g, text) => g.p.click(`.page button:text-is("${text}")`);
/** The page as it is, and time that goes as fast as it does out here, for as long as a microphone listens. */
const live = async (g, ok, most = 6) => {
  let s = await now(g);
  for (let t = 0; t < most && !ok(s); t += 0.1) {
    await g.p.waitForTimeout(90);
    await g.pass(0.1, 30);
    s = await now(g);
  }
  return s;
};
/** The game is closed, and opened again. */
const again = async (g) => {
  await g.p.reload();
  await g.p.waitForFunction('window.ready===true', null, { timeout: 90000 });
  await g.run(() => {
    window.__lab = true;
  });
  await g.p.addStyleTag({ content: '#boot{display:none!important}' });
};
const SEEN = ['vanlig', 'bun', ...EVERYBODY.map((k) => `m:${k}`)];

export async function voice({ is, calm, set, words }) {
  const dir = mkdtempSync(join(tmpdir(), 'voice-')),
    ears = (n) => [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      `--use-file-for-fake-audio-capture=${join(dir, n)}%noloop`,
    ];
  writeFileSync(join(dir, 'laugh.wav'), wav(room(48000, 9, 0.7), 48000));
  writeFileSync(join(dir, 'quiet.wav'), wav(room(48000, 9), 48000));
  try {
    await laugh({ is, calm, set, words }, ears('laugh.wav'));
    await quiet({ is, calm, set, words }, ears('quiet.wav'));
    await phone({ is, calm, set, words });
    await looks({ is, set });
  } finally {
    rmSync(dir, { recursive: true });
  }
}

/** On the web: the way there, the recording, and what comes of it. */
async function laugh({ is, calm, set, words }, args) {
  const g = await lab({ q: 'low', args, init: spy, save: { v: 1, set, plays: 3, seen: SEEN } });
  await g.pass(1.4);
  let s = await now(g);
  const before = s.stage;
  is(before === 'true,true,true,true', 'the menu, before anything', before);
  is(
    (await words(g, '.nook.right .dot')).join() === '1',
    'whoever has played a little hears that there is something new',
  );
  await g.p.click('.nook.right');
  await g.pass(0.3);
  is((await g.p.$$('.tabs button:nth-child(2) .dot')).length === 1, 'it is among the members');
  await g.p.click('.tabs button:nth-child(2)');
  await g.pass(0.3);
  is(
    (await words(g, '.lend')).join() === 'Gi Lodden stemmen din' && (await g.p.$$('.lend .dot')).length === 1,
    'and there is a button for it',
    await words(g, '.lend'),
  );
  await g.p.click('.wall button[aria-label^="Klumpen"]');
  await g.pass(0.2);
  is(
    (await words(g, '.lend')).join() === 'Gi Klumpen stemmen din',
    'for whoever stands there',
    await words(g, '.lend'),
  );
  // Nobody lends a voice to a shadow: then it is for all of them.
  await g.p.click('.wall button[aria-label="Hvem er det?"]');
  await g.pass(0.2);
  is((await words(g, '.lend')).join() === 'Gi alle stemmen din', 'or for everybody', await words(g, '.lend'));
  await g.p.click('.wall button[aria-label^="Klumpen"]');
  await g.p.click('.lend');
  await g.pass(2);
  s = await now(g);
  is(
    s.who === 'klump' &&
      s.title === 'Klumpens stemme' &&
      !s.menu &&
      s.lamp === 'out' &&
      s.stage.startsWith('false,false,false'),
    'he comes on alone, and a microphone comes down; its lamp is out',
    s,
  );
  is(
    s.rows.map((r) => r.says).join('|') === 'LatterTrykk og le|Au!Trykk og rop au|RapTrykk og rap',
    'three to record',
    s.rows,
  );
  is(s.rows.every((r) => !r.bin && !r.bars && !r.off) && /blir på telefonen/.test(s.lead), 'none of them yet', s);

  // ---- first it is said what it is for, and only then the browser is asked
  await g.p.click('.take:nth-child(1) .rec');
  s = await live(g, (q) => /^Får/.test(q.title));
  is(
    s.title === 'Får Klumpen låne stemmen din?' && /bare på mens du tar opp/.test(s.lead) && /sendes ikke/.test(s.lead),
    'what the microphone is for is said before anybody is asked',
    s,
  );
  is(s.asked === 0 && !s.told, 'and nobody has been asked yet', s);
  await button(g, 'Ikke nå');
  await g.pass(0.2);
  s = await now(g);
  is(s.title === 'Klumpens stemme' && s.asked === 0 && !s.told, 'not now is not now', s);
  await g.p.click('.take:nth-child(1) .rec');
  await live(g, (q) => /^Får/.test(q.title));
  await g.run(() => {
    // What is played, from here on.
    const { snd } = window.game,
      f = snd.start.bind(snd);
    window.played = [];
    snd.start = (k, gain, rate, ...a) => {
      window.played.push([k, gain, rate]);
      return f(k, gain, rate, ...a);
    };
  });
  await button(g, 'Greit');
  s = await live(g, (q) => q.lamp === 'lit' && q.rows[0]?.live);
  is(
    s.rows[0]?.live && s.rows[0].says === 'Le!' && s.lead === 'Jeg hører etter …' && s.told,
    'then it listens, and says what one is to do',
    s,
  );
  is(s.lamp === 'lit' && s.open === 1, 'the lamp is lit for as long as the microphone is on', s);
  is(s.rows[1].off && s.rows[2].off, 'one at a time', s.rows);
  await live(g, () => false, 0.4);
  s = await now(g);
  is(s.still && s.loud < 0.02, 'and not a sound from the theatre while it does', s);
  s = await live(g, (q) => q.keys.length > 0);
  is(s.keys.join() === 'klump:laugh', 'when somebody has laughed, it is there', s);
  is(s.open === 0, 'and the microphone is off again', s);
  s = await live(g, (q) => q.lamp === 'out', 1);
  is(s.lamp === 'out' && !s.still, 'the lamp as well, and the theatre may be heard', s);
  const a = await g.run((hz) => {
    const a = window.game.voices.get('klump:laugh'),
      has = (f) => {
        let c = 0,
          s = 0;
        a.forEach((x, i) => {
          c += x * Math.cos((2 * Math.PI * f * i) / 22050);
          s += x * Math.sin((2 * Math.PI * f * i) / 22050);
        });
        return Math.hypot(c, s);
      };
    return { secs: a.length / 22050, is: has(hz), low: has(hz * 0.92), high: has(hz * 1.09) };
  }, HZ);
  is(
    Math.abs(a.secs - TOLD) < 0.22,
    `the laugh and nothing but the laugh: ${a.secs.toFixed(2)} s of ${TOLD.toFixed(2)}`,
    a,
  );
  is(a.is > 4 * a.low && a.is > 4 * a.high, 'as high as it was', a);
  is(
    s.played.some(([k]) => k === 'own:klump:laugh'),
    'he says it himself at once',
    s.played,
  );
  is(s.rows[0].bars === 20 && s.rows[0].high === 1 && s.rows[0].bin, 'one can see it, and throw it away', s.rows);
  await g.pass(1.8);
  await g.run(() => void (window.played.length = 0));
  await g.p.click('.take:nth-child(1) .tape');
  await g.pass(0.1);
  s = await now(g);
  is(
    s.played.filter(([k]) => k === 'own:klump:laugh').length === 1 && s.asked === 1,
    'and hear it once more; so far the browser has been asked once',
    s,
  );

  // ---- for all of them
  await g.p.click('.booth .seg button:nth-child(2)');
  await g.pass(0.1);
  s = await now(g);
  is(s.rows.every((r) => !r.bin) && /Brukes av alle/.test(s.lead), 'for everybody there is nothing yet', s);
  await g.p.click('.take:nth-child(3) .tape');
  s = await live(g, (q) => q.keys.length > 1);
  is(s.keys.join() === '*:burp,klump:laugh', 'a burp for everybody; nobody is asked twice', s);
  await g.pass(1.8);
  await g.p.click('.booth .seg button:nth-child(1)');
  await g.pass(0.1);
  s = await now(g);
  is(s.rows[2].says === 'RapDen for alle' && !s.rows[2].bin && s.rows[0].bin, 'he borrows that one', s.rows);

  // ---- somebody leaves in the middle of it
  await g.p.click('.take:nth-child(2) .rec');
  s = await live(g, (q) => q.rows[1]?.live);
  is(s.open === 1, 'it listens again', s);
  await button(g, 'Ferdig');
  await g.pass(0.4);
  s = await live(g, (q) => !q.open, 2);
  is(s.open === 0 && !s.still && s.keys.length === 2, 'whoever leaves takes the microphone with them', s);
  is(s.who === null && /troupe/.test(s.page) && s.lamp === null, 'and there are the members again', s);
  is((await g.p.$$('.lend .dot, .tabs .dot')).length === 0, 'it is not new any more');
  await button(g, 'Lukk');
  await g.pass(1.8);
  s = await now(g);
  is(s.stage === before && s.menu && !s.page, 'and all is as before', s);

  // ---- the next day
  await again(g);
  await g.p.waitForFunction(() => window.game.voices.keys.length === 2, null, { timeout: 8000 }).catch(() => {});
  await g.pass(0.4);
  s = await now(g);
  is(s.keys.join() === '*:burp,klump:laugh', 'they are there the next time the game is opened', s);
  // Any touch wakes the sound.
  await g.p.mouse.click(20, 300);
  await g.p.waitForFunction(() => window.game.snd.ctx?.state === 'running', null, { timeout: 8000 });
  const said = await g.run(async () => {
    const G = window.game,
      { snd } = G,
      f = snd.start.bind(snd),
      heard = [],
      of = async (what) => {
        heard.length = 0;
        what();
        const l = heard.map(([k]) => k);
        // (Nobody says the same thing twice in one breath.)
        await new Promise((ok) => requestAnimationFrame(ok));
        const till = performance.now() + 560;
        while (performance.now() < till);
        return l.join();
      };
    snd.start = (k, ...a) => {
      heard.push([k, ...a]);
      return f(k, ...a);
    };
    G.jump(1, {}, 'vanlig', 3);
    snd.cast(['klump', 'lodden', 'kong']);
    const w = G.probe.wd;
    return {
      his: await of(() => snd.say('klump', 'laugh')),
      other: await of(() => snd.say('lodden', 'laugh')),
      ouch: await of(() => snd.say('klump', 'ouch')),
      king: await of(() => snd.burp('kong', 'burp', { gain: 1 })),
      thief: await of(() => snd.burp('klump', 'belch', { gain: 1 })),
      meal: await of(() => {
        // Somebody has come on, and gets it right in the mouth.
        for (let i = 0; i < 600 && !w.actors.length; i++) G.step(1 / 60);
        const [a] = w.actors;
        G.th.handle({ t: 'score', label: 'mouth', x: a.x, y: a.y, z: a.z, n: 20 }, w);
      }),
      rate: [G.snd.bufs.has('own:klump:laugh'), G.snd.bufs.has('own:*:burp')].join(),
    };
  });
  is(said.his === 'own:klump:laugh', 'he laughs like that when he plays', said);
  is(/^lodden:laugh_/.test(said.other) && /^klump:ouch_/.test(said.ouch), 'and all else is as it was', said);
  is(said.king === 'own:*:burp' && said.thief === 'own:*:burp', 'everybody burps like that', said);
  is(said.meal.split(',').includes('own:*:burp'), 'also whoever got a bun right in the mouth', said);
  await calm(g);

  // ---- away with them
  await again(g);
  await g.pass(1);
  await g.p.click('.menu .gear');
  await g.pass(0.3);
  const own = g.p.locator('.page .row', { hasText: 'Dine lyder' });
  is((await own.locator('button').textContent()) === 'Slett alle 2', 'how many there are is written in the settings');
  await own.locator('button').click();
  is(
    (await own.locator('button').textContent()) === 'Er du sikker?' && (await now(g)).keys.length === 2,
    'a finger that slips takes nothing away',
  );
  await own.locator('button').click();
  await g.p.waitForTimeout(200);
  is(/Ingen ennå/.test(await own.textContent()) && !(await now(g)).keys.length, 'and then they are gone');
  await again(g);
  await g.p.waitForTimeout(400);
  is(!(await now(g)).keys.length, 'for good', (await now(g)).keys);
  await g.close();
}

/** Nobody says anything; and nobody may. */
async function quiet({ is, calm, set }, args) {
  let g = await lab({ q: 'low', args, init: spy, save: { v: 1, set, plays: 9, seen: [...SEEN, 'voice', 'mic'] } });
  await g.pass(1.4);
  await g.run(() => window.game.ui.voice('prikk'));
  await g.pass(2);
  await g.p.click('.take:nth-child(1) .rec');
  let s = await live(g, (q) => q.rows[0]?.live);
  is(s.rows[0]?.live, 'whoever has been told what it is for, is not told again', s);
  const t0 = Date.now();
  s = await live(g, (q) => !q.rows[0]?.live, 8);
  const t = (Date.now() - t0) / 1000;
  is(
    /Jeg hørte ingenting/.test(s.lead) && !s.keys.length && t > 2.5,
    `after ${t.toFixed(1)} s without a word it gives up`,
    s,
  );
  s = await live(g, (q) => !q.open && q.lamp === 'out', 1.5);
  is(
    s.open === 0 && s.lamp === 'out' && s.rows.every((r) => !r.off),
    'the microphone is off, and one can try again',
    s,
  );
  await calm(g);
  // The phone rings, or somebody goes to another app: it does not listen in a pocket.
  await g.p.click('.take:nth-child(2) .rec');
  await live(g, (q) => q.rows[1]?.live);
  await g.run(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  s = await live(g, (q) => !q.open, 1.5);
  is(
    s.open === 0 && !s.keys.length && !s.rows[1].live,
    'it does not go on listening when somebody turns to something else',
    s,
  );
  await g.close();

  // ---- the browser says no
  g = await lab({
    q: 'low',
    init: () => {
      window.streams = [];
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    },
    save: { v: 1, set, plays: 9, seen: [...SEEN, 'voice', 'mic'] },
  });
  await g.pass(1.4);
  await g.run(() => window.game.ui.voice('prikk'));
  await g.pass(1.6);
  await g.p.click('.take:nth-child(1) .rec');
  await g.p.waitForFunction(() => /stengt/.test(document.querySelector('.page h2').textContent), null, {
    timeout: 5000,
  });
  s = await now(g);
  is(/slipper ikke spillet til mikrofonen/.test(s.lead), 'no is no, and it is said what one can do', s);
  await button(g, 'Lukk');
  await g.pass(0.2);
  s = await now(g);
  is(s.title === 'Prikkens stemme' && s.rows.every((r) => !r.off), 'and back to where one was', s);
  await g.run(() => void (navigator.mediaDevices.getUserMedia = undefined));
  await g.p.click('.take:nth-child(1) .rec');
  await g.p.waitForFunction(() => /Ingen/.test(document.querySelector('.page h2').textContent), null, {
    timeout: 5000,
  });
  is(true, 'a machine without a microphone says so');
  await calm(g);
  await g.close();
}

/** In the app: the phone has a microphone, and a folder. This one does what Mic.java, Voices.java and MainActivity.java do. */
const app = ([pcm, had]) => {
  const raw = Uint8Array.from(atob(pcm), (c) => c.charCodeAt(0)),
    all = new Int16Array(raw.buffer),
    b64 = (u) => {
      let s = '';
      for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
      return btoa(s);
    },
    P = (window.phone = {
      may: 'ask',
      then: 'yes',
      goes: true,
      room: true,
      on: false,
      t: 0,
      stops: 99,
      log: [],
      pages: [],
      files: new Map(had),
    }),
    info = console.info;
  // (What the page says goes into the phone's own log. test/phone.sh reads there which page its finger has led to.)
  console.info = (...l) => {
    P.pages.push(...l.filter((s) => /^page: /.test(s)));
    info(...l);
  };
  window.SpennHost = {
    ready() {},
    awake() {},
    back() {},
    buzz() {},
    music: () => false,
    mic: () => P.may,
    micAsk() {
      P.log.push('ask');
      // (The phone has a window of its own for that, and the page is hidden for as long.)
      queueMicrotask(() => {
        P.may = P.then;
        window.spennMic();
      });
    },
    micOn() {
      P.log.push('on');
      P.on = P.may === 'yes' && P.goes;
      P.t = 0;
      return P.on;
    },
    /** Each picture asks once: so time passes here. */
    micLevel() {
      P.t += 1 / 30;
      if (P.t > P.stops) P.on = false;
      if (!P.on) return -1;
      let top = 0;
      for (let i = Math.round(P.t * 44100) - 880; i < P.t * 44100; i++) top = Math.max(top, Math.abs(all[i] ?? 0));
      return top / 32768;
    },
    micOff() {
      P.log.push('off');
      P.on = false;
      return b64(raw.slice(0, 2 * Math.round(Math.min(P.t, P.stops) * 44100)));
    },
    micSettings: () => void P.log.push('settings'),
    voices: () => [...P.files.keys()].join('\n'),
    voice: (n) => P.files.get(n) ?? '',
    keep(n, s) {
      P.log.push(`keep ${n}`);
      if (P.room) P.files.set(n, s);
      return P.room;
    },
    forget(n) {
      P.log.push(`forget ${n}`);
      P.files.delete(n);
    },
  };
};
async function phone({ is, calm, set, words }) {
  const kept = Buffer.from(room(22050, 0.4, 0).buffer).toString('base64'),
    g = await lab({
      q: 'low',
      init: [
        app,
        [
          Buffer.from(room(44100, 8, 0.6).buffer).toString('base64'),
          [
            ['kong.burp', kept],
            ['all.ouch', kept],
            ['klump.sing', kept],
            ['prikk.laugh', ''],
          ],
        ],
      ],
      save: { v: 1, set, plays: 9, seen: [...SEEN, 'voice'] },
    }),
    log = () => g.run(() => window.phone.log.splice(0).join()),
    phone = (o) => g.run((o) => void Object.assign(window.phone, o), o),
    till = async (ok, most = 6) => {
      let s = await now(g);
      for (let t = 0; t < most && !ok(s); t += 0.1) {
        await g.pass(0.1, 30);
        await g.p.waitForTimeout(5);
        s = await now(g);
      }
      return s;
    };
  let s = await till((q) => q.keys.length === 2, 3);
  is(
    s.keys.join() === '*:ouch,kong:burp',
    'in the app: what lies in the folder is there, and what is no good is not',
    s.keys,
  );
  await g.run(() => window.game.ui.voice('klump'));
  await g.pass(2);
  await g.p.click('.take:nth-child(1) .rec');
  await g.pass(0.1);
  is(
    (await log()) === '' && /Får Klumpen/.test((await now(g)).title),
    'the phone is not asked before one has been told',
  );
  const up = await g.run(() => window.phone.pages.join());
  is(up === 'page: desk booth,page: door booth', 'and its own log says which page is up', up);
  await button(g, 'Greit');
  s = await till((q) => q.rows[0]?.live, 1);
  is((await log()) === 'ask,on' && s.lamp !== null && s.still, 'then it is, and there it listens', s);
  s = await till((q) => q.keys.length === 3);
  await g.pass(0.2);
  const file = await g.run(() => {
      const f = window.phone.files.get('klump.laugh') ?? '',
        a = window.game.voices.get('klump:laugh');
      return [atob(f).length, (a?.length ?? 0) * 2, (a?.length ?? 0) / 22050];
    }),
    did = await log();
  is(
    did === 'off,keep klump.laugh' && file[0] === file[1],
    'the microphone is let go, and the sound is put in the folder',
    [did, file],
  );
  is(
    Math.abs(file[2] - TOLD) < 0.22,
    `the laugh and nothing but the laugh: ${file[2].toFixed(2)} s of ${TOLD.toFixed(2)}`,
  );
  await g.pass(1.8);
  await g.p.click('.take:nth-child(1) .bin');
  await g.pass(0.1);
  s = await now(g);
  is(
    (await log()) === 'forget klump.laugh' && s.keys.length === 2 && !s.rows[0].bin,
    'and it is taken out of it again',
    s,
  );

  // ---- the phone stops listening after a while, whatever the page does
  await phone({ stops: 1.1 });
  await g.p.click('.take:nth-child(1) .rec');
  s = await till((q) => q.keys.length === 3);
  is(s.keys.includes('klump:laugh') && !s.rows[0].live, 'what it had heard when it stopped by itself is used', s);
  await phone({ stops: 99 });
  await g.pass(1.6);
  // ---- no room
  await phone({ room: false });
  await g.p.click('.take:nth-child(2) .rec');
  s = await till((q) => /ikke plass/.test(q.lead ?? ''));
  is(
    /ikke plass/.test(s.lead) && s.keys.includes('klump:ouch'),
    'no room on the phone: it is said, and it can be used till then',
    s,
  );
  await phone({ room: true });
  await g.pass(1.6);
  // ---- somebody else has it
  await phone({ goes: false });
  await g.p.click('.take:nth-child(3) .rec');
  s = await till((q) => /opptatt/.test(q.lead ?? ''), 1);
  is(
    /opptatt/.test(s.lead) && !s.still && s.rows.every((r) => !r.off && !r.live),
    'somebody else has it: it is said, and one can try again',
    s,
  );
  await phone({ goes: true });
  await log();
  // ---- no, and never again
  await phone({ may: 'ask', then: 'no' });
  await g.p.click('.take:nth-child(3) .rec');
  s = await till((q) => /stengt/.test(q.title), 1);
  is(
    (await log()) === 'ask' && /tillatelser/.test(s.lead),
    'the phone says no: it is said where one can change that',
    s,
  );
  is(
    (await words(g, '.booth .stack button')).join() === 'Innstillinger,Lukk',
    'and there is a button that leads there',
  );
  await button(g, 'Innstillinger');
  await g.pass(0.2);
  s = await now(g);
  is((await log()) === 'settings' && s.title === 'Klumpens stemme', 'it does, and one comes back to where one was', s);
  // ---- and no for now
  await phone({ may: 'ask', then: 'ask' });
  await g.p.click('.take:nth-child(3) .rec');
  await g.pass(0.2);
  s = await now(g);
  is((await log()) === 'ask' && s.title === 'Klumpens stemme' && !s.rows[2].live, 'no for now is no for now', s);
  await g.pass(0.1);
  await calm(g);
  await g.close();
}

/** Everybody at the microphone, on the screens there are: nothing sticks out, nothing is cut, and nothing has to be scrolled. */
async function looks({ is, set }) {
  for (const [w, h, lang, big] of [
    [320, 568, 'en', true],
    [320, 568, 'no', true],
    [360, 640, 'no', false],
    [412, 915, 'en', false],
    [844, 390, 'no', false],
    [768, 1024, 'no', true],
  ]) {
    const g = await lab({
        w,
        h,
        q: 'low',
        save: { v: 1, set: { ...set, lang, big }, plays: 9, seen: [...SEEN, 'voice'] },
      }),
      name = `${w}×${h} ${lang}${big ? ' large' : ''}`,
      bad = [],
      tight = async (what) => {
        const l = await g.run(() => {
          const p = document.querySelector('.page.booth'),
            s = p.querySelector('.scroll'),
            v = document.querySelector('.veil').getBoundingClientRect(),
            b = p.getBoundingClientRect(),
            out = [];
          if (s && s.scrollHeight - s.clientHeight > 1) out.push(`scrolls ${s.scrollHeight - s.clientHeight}`);
          if (b.bottom > v.bottom + 1 || b.left < 0 || b.right > innerWidth) out.push('sticks out');
          if (b.top / v.height < 0.26) out.push(`so little is left for the stage: ${(b.top / v.height).toFixed(2)}`);
          for (const e of p.querySelectorAll('button')) {
            const r = e.getBoundingClientRect();
            if (r.width && Math.min(r.width, r.height) < 47.5) out.push(`small: ${e.className} ${r.width}×${r.height}`);
          }
          for (const e of p.querySelectorAll('button, p, b, small, h2'))
            if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
              out.push(`cut: ${e.textContent}`);
          return out;
        });
        for (const x of l) bad.push(`${what}: ${x}`);
      };
    await g.pass(1.4);
    await g.run(() => {
      window.may = 'yes';
      window.game.ear = {
        may: async () => window.may,
        ask: async () => window.may,
        on: async () => true,
        level: () => 0.001,
        off: async () => null,
        settings() {},
      };
    });
    const open = async (m) => {
      await g.run((m) => {
        window.game.ui.star = m;
        window.game.ui.voice(m);
      }, m);
      await g.pass(0.1);
    };
    for (const m of [...EVERYBODY, null]) {
      await open(m);
      await tight(m ?? 'everybody');
      if (m === 'snorre') {
        await g.p.click('.booth .seg button:nth-child(2)');
        await tight('snorre, for everybody');
      }
      if (m === 'lusken' || !m) {
        await g.p.click('.take:nth-child(3) .rec');
        await g.pass(0.2);
        await tight(`${m}, listening`);
        await g.pass(4.2);
        await g.p.waitForTimeout(20);
        await g.pass(0.1);
        await tight(`${m}, nobody`);
      }
      for (const way of m === 'snorre' ? ['ask', 'no', 'none'] : []) {
        await g.run((w) => void (window.may = w), way);
        await g.p.click('.take:nth-child(1) .rec');
        await g.p.waitForSelector('.booth.door');
        await tight(`${m}, ${way}`);
        await g.run(() => window.game.ui.back());
        await g.pass(0.1);
        await open(m);
      }
      await g.run(() => {
        window.may = 'yes';
        window.game.ui.back();
      });
    }
    is(!bad.length, `${name}: everybody has room at the microphone`, bad.slice(0, 6));
    await g.close();
  }
}
