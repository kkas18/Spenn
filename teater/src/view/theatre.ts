import * as THREE from 'three';
import type { Sound } from '../audio/sound';
import { pick } from '../actors/dress';
import { Puppet } from '../actors/puppet';
import { clamp, damp, ease, fx, lerp } from '../core/math';
import { drop, keepFor } from '../gfx/keep';
import { Bits, K, PARTY } from '../gfx/bits';
import { Eye, VIEW } from '../gfx/camera';
import { Lens } from '../gfx/lens';
import { Post } from '../gfx/post';
import type { Quality } from '../gfx/quality';
import type { SetName } from '../gfx/sets';
import { settled } from '../gfx/settle';
import { shared } from '../gfx/skin';
import { Splats } from '../gfx/splats';
import { Storm } from '../gfx/storm';
import { WALL } from '../gfx/boxes';
import { Stage } from '../gfx/stage';
import type { Actor, Ev, Food, Rope, Scenery, Twist } from '../sim/types';
import { has, large } from '../sim/recipes';
import { SHOW } from '../sim/revue';
import { dummy } from '../sim/tricks';
import { LEVER, TRAP } from '../sim/place';
import { BACK, FOOD, MASS, PLATE, TOP, World } from '../sim/world';
import type { Popups } from '../ui/popups';
import { beaten, label, shout, t as T } from '../ui/text';
import { ActorView, air, knot, Sight } from './actor';
import { BridgeView } from './bridge';
import { DISH, flyMesh, foodMesh } from './food';
import { stopper } from './newcomers';
import { Forestage, type House } from './forestage';
import { Jokes } from './jokes';
import { Hatches, Hooks, Plate, ThingView } from './props';
import { Belt, Doors } from './road';
import { RopeView } from './rope';
import { Shades } from './shades';
import { Sight3, Sling } from './sling';
import { Smear } from './smear';
import { props } from './tricks';
import { SMOKE, UmbraView } from './umbra';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  v = V(),
  w = V(),
  d = V();
interface ShotView {
  m: THREE.Mesh;
  food: Food;
  age: number;
  seen: [number, number];
  tail: Smear;
}
/** Something thrown at the player. */
interface Fling {
  m: THREE.Mesh;
  from: THREE.Vector3;
  t: number;
  food: Food;
}

/** The whole performance: takes what the rules say has happened and makes it
 *  worth looking at. */
/** Nothing is wrong with it. */
const NONE: readonly Twist[] = [];
/** Those that are thrown flat, and turn more slowly in the air. */
const FLAT: ReadonlySet<Food> = new Set<Food>(['pai', 'pizza', 'icecake']);
/** The glitter of what is golden. */
const GOLD = ['#ffe27a', '#fff6c8', '#ffb52e'],
  /** Ropes are ropes: the colours are for those who hang in them. */ HEMP = ['#dcb884', '#e6cda0', '#cda470'];
export class Theatre {
  readonly scene = new THREE.Scene();
  readonly stage: Stage;
  readonly eye = new Eye();
  readonly post: Post;
  readonly bits: Bits;
  readonly splats: Splats;
  readonly lens = new Lens();
  readonly sling: Sling;
  readonly sight: Sight3;
  readonly plate: Plate;
  private hatches: Hatches;
  private hooks: Hooks;
  /** What there is in the floor of the village hall, and what the buns ride on in the factory; where they are on it. */ private doors: Doors;
  private belt: Belt;
  private tray = { x: PLATE.x, y: 0 };
  private shades = new Shades();
  private said = new Map<string, number>();
  readonly actors = new Map<number, ActorView>();
  private ropes = new Map<Rope, RopeView>();
  private oldRopes: RopeView[] = [];
  private things = new Map<number, ThingView>();
  private shots = new Map<number, ShotView>();
  private flings: Fling[] = [];
  private s: Sight;
  private stop = 0;
  private slow = 0;
  private slowTo = 1;
  private hits = 0;
  time = 0;
  private flash = 0;
  private glint = 0;
  /** Seconds since something last lit up. */ private sinceLit = 9;
  /** May something light up brightly just now? All that goes off within a tenth of a second is one flash, and
   *  there are never as many as three of those in a second: more is hard on the eyes, and can make some people ill. */
  private readonly bright = (): boolean => {
    if (this.sinceLit < 0.1) return true;
    if (this.sinceLit < 0.345) return false;
    this.sinceLit = 0;
    return true;
  };
  private kick = 0;
  private clapT = 0;
  private cannon = 0;
  W = 1;
  H = 1;
  private wiped = 0;
  private drawn = 0;
  soft = false;
  /** Which way the king's swing is going. */ private sway = 0;
  /** Snorre's bridge, when he is here. */ private bridge: BridgeView | null = null;
  /** Lusken's shadow, when he is here. */ private umbra: UmbraView | null = null;
  /** Those who have somebody on their shoulders. */ private under = new Set<number>();
  /** Who the follow spot is on, and how many pixels there are. */ private star = 0;
  private px = new THREE.Vector2();
  /** The bad weather; who is about to be struck by lightning, and for how long still. */ readonly storm: Storm;
  private charged = { id: 0, t: 0 };
  private leaves = 0;
  /** What drifts by when nothing weighs anything; a chilli on its way into the king. */ private floats = 0;
  private bites: { m: THREE.Mesh; a: Actor; t: number }[] = [];
  /** For whatever is silly. */ private readonly jokes: Jokes;
  /** What goes on in front of the closed curtain, and what is needed for it. */ readonly fore: Forestage;
  readonly house: House;
  onInk: (() => void) | null = null;
  /** The big letters are blown off. */ onGust: (() => void) | null = null;
  buzz: (ms: number) => void = () => {};

  constructor(
    private r: THREE.WebGLRenderer,
    public q: Quality,
    private snd: Sound,
    private pop: Popups,
  ) {
    keepFor(r);
    Puppet.bright = this.bright;
    this.scene.background = new THREE.Color('#12060f');
    this.stage = new Stage(this.scene, q);
    this.post = new Post(r);
    this.bits = new Bits(
      q.name === 'low' ? 360 : q.name === 'mid' ? 560 : 800,
      q.name === 'low' ? 0.5 : q.name === 'mid' ? 0.8 : 1,
    );
    this.scene.add(this.bits.mesh);
    this.splats = new Splats(new THREE.TextureLoader().load('img/sol.png'));
    this.scene.add(this.splats.mesh);
    this.bits.onFloor = (x, z, rr, c) => {
      if (fx.chance(0.5)) this.splats.put(x, 0.02, z, rr * fx.f(2, 3.6), c.clone(), true, 5);
    };
    this.scene.add(this.shades.mesh);
    this.sling = new Sling(this.scene);
    this.sight = new Sight3(this.scene);
    this.plate = new Plate(this.scene);
    this.hatches = new Hatches(this.scene);
    this.hooks = new Hooks(this.scene);
    this.doors = new Doors(this.scene);
    this.belt = new Belt(this.scene);
    this.post.u.tLens.value = this.lens.tex;
    this.storm = new Storm(this.scene, q.name === 'low' ? 60 : q.name === 'mid' ? 100 : 150);
    this.s = {
      bits: this.bits,
      interest: V(),
      heed: 0,
      shot: null,
      aimX: 0,
      aimY: 0,
      party: 0,
      time: 0,
      plate: V(PLATE.x, PLATE.y, PLATE.z),
      calm: false,
      mode: 'vanlig',
    };
    this.jokes = new Jokes({
      bits: this.bits,
      snd,
      look: (p, s) => this.look(p, s),
      cry: (p, text, hue) => this.word(p, text, hue),
      beside: (a, dx, text, hue) => this.beside(a, dx, text, hue),
      talk: (a, k) => this.talk(a, k),
      unsay: (a) => this.pop.unsay(a.id),
      please: (k) => this.stage.please(k),
      lips: (a, s) => this.actors.get(a.id)?.speak(s),
      mouth: (a, out) => this.actors.get(a.id)?.mouth(out) ?? out.set(a.x, a.y, a.z),
      crunch: (a) => this.actors.get(a.id)?.crunch(),
    });
    this.house = {
      ...{ scene: this.scene, curtain: this.stage.curtain, lights: this.stage.lights, bits: this.bits, snd },
      bang: (k) => this.eye.bang(k),
      gust: () => this.onGust?.(),
      talk: (x, y, z, text, who, more) => this.quote(x, y, z, text, who, more),
      cry: (x, y, z, text, hue) => this.word(V(x, y, z), text, hue),
    };
    this.fore = new Forestage(this.house);
  }
  /** Something said by somebody who is not in the act. */
  private quote(x: number, y: number, z: number, text: string, who: number, more = 0): void {
    const [px, py] = this.onScreen(v.set(x, y, z)),
      left = px > this.W * 0.56;
    this.pop.bubble(px, py, text, left ? -1 : 1, who, more);
  }
  resize(wd: number, h: number): void {
    this.W = wd;
    this.H = h;
    this.eye.resize(wd, h);
    this.stage.fit(((VIEW.camZ - WALL) * this.eye.tan * wd) / h);
    this.sling.fit((this.eye.tan * wd) / h);
    this.post.resize(wd, h);
    this.lens.fit(wd / h);
  }
  /** `easy` has fewer clouds to hide behind. */
  mount(name: SetName, easy = false): void {
    this.stage.mount(name, easy);
    props(name); // (cut out now, while the curtain is down)
    this.post.shade(this.stage.set!.mood.shade);
    this.splats.clear();
  }
  /** What the rules need to know about the scenery: what is seen at a place in the picture, and what food runs into. */
  readonly scenery: Scenery = {
    depth: (x, y) => this.stage.set?.find(x, y, this.eye.cam.position)?.z ?? BACK,
    stops: (x, y, z0, z1) => this.stage.set?.stops(x, y, z0, z1) ?? null,
  };
  /** Where a place on the stage is on the screen (CSS pixels). */
  onScreen(p: THREE.Vector3): [number, number] {
    w.copy(p).project(this.eye.cam);
    return [(w.x * 0.5 + 0.5) * this.W, (0.5 - w.y * 0.5) * this.H];
  }
  /** What place at this depth is under a point on the screen. */
  onStage(px: number, py: number, z = 0): THREE.Vector3 {
    const c = this.eye.cam;
    w.set((px / this.W) * 2 - 1, 1 - (py / this.H) * 2, 0.5)
      .unproject(c)
      .sub(c.position);
    return V()
      .copy(c.position)
      .addScaledVector(w, (z - c.position.z) / w.z);
  }

  /** Forget everybody (between acts). */
  empty(): void {
    this.jokes.clear();
    this.fore.clear();
    for (const a of this.actors.values()) a.dispose();
    this.actors.clear();
    for (const q of [...this.ropes.values(), ...this.oldRopes]) q.dispose();
    this.ropes.clear();
    this.oldRopes = [];
    for (const x of this.things.values()) x.dispose();
    this.things.clear();
    for (const x of this.shots.values()) {
      x.m.removeFromParent();
      x.tail.dispose();
    }
    this.shots.clear();
    for (const f of this.flings) f.m.removeFromParent();
    this.flings = [];
    this.bridge?.dispose();
    this.bridge = null;
    this.umbra?.dispose();
    this.umbra = null;
    this.stage.lights.gutter = 0;
    this.stage.danger(null, 0);
    for (const b of this.bites) b.m.removeFromParent();
    this.bites = [];
    this.charged.t = 0;
    this.stage.lights.dark = this.stage.lights.storm = this.stage.lights.moon = 0;
    this.s.light = 0;
    this.snd.sing(0);
  }

  /** Another evening: whole buns on the plate. */
  fresh(): void {
    this.plate.renew();
  }
  hold(s: number): void {
    this.stop = Math.max(this.stop, s);
  }
  drag(s: number, to = 0.3): void {
    this.slow = s;
    this.slowTo = to;
  }
  /** How fast the world may go just now. */
  pace(dt: number): number {
    if (this.stop > 0) {
      this.stop -= dt;
      return 0.02;
    }
    if (this.slow > 0) {
      this.slow -= dt;
      return this.slowTo;
    }
    return 1;
  }
  look(p: THREE.Vector3, s = 0.9): void {
    this.s.interest.copy(p);
    this.s.heed = s;
  }
  /** Lines from the edge of the picture towards something big. */
  private lines(kick: number, p?: THREE.Vector3): void {
    this.kick = kick;
    const [x, y] = p ? this.inPicture(p) : [0.5, 0.58];
    this.post.u.uAt.value.set(clamp(x, 0.1, 0.9), clamp(y, 0.1, 0.9));
  }
  private inPicture(p: THREE.Vector3): [number, number] {
    const [x, y] = this.onScreen(p);
    return [x / this.W, 1 - y / this.H];
  }
  private word(p: THREE.Vector3, text: string, hue?: number): void {
    const [x, y] = this.onScreen(p);
    this.pop.bam(x, y, text, hue);
  }
  /** A word beside somebody, not on the face: on the side they do not fly to, if there is room for it there. */
  private beside(a: Actor, dx: number, text: string, hue?: number): void {
    const off = Math.max(a.rx, a.ry) + 1.25,
      x = a.x - (Math.sign(dx) || 1) * off;
    this.word(v.set(Math.abs(x) < 2.1 ? x : 2 * a.x - x, a.y + a.ry * 0.7, a.z), text, hue);
  }
  private talk(a: Actor, k: Parameters<typeof shout>[0]): void {
    const vw = this.actors.get(a.id);
    if (!vw) return;
    const [x, y] = this.onScreen(v.set(a.x, vw.at.y + a.ry * 0.9 + vw.crown, a.z));
    if (y < 30) return;
    const left = x > this.W / 2;
    this.pop.bubble(x + (left ? -1 : 1) * a.rx * this.H * 0.05, y - 8, shout(k), left ? -1 : 1, a.id);
  }

  // ------------------------------------------------------------ what has happened

  handle(e: Ev, wd: World): void {
    const { bits, snd, stage, eye } = this;
    const at = (id: number): Actor | undefined => wd.find(id);
    switch (e.t) {
      case 'enter': {
        const a = at(e.id);
        if (!a) return;
        if (a.doll) {
          if (a.kind === 'dukke') snd.play('wood', { x: a.x, gain: 0.45, rate: 1.25, gap: 60 });
          else snd.say(a.kind, 'wow', a.x, 0.6, a.small);
          return;
        }
        if (a.under || a.loot) return; // (whoever carries it speaks for them all; and a thief has a song of its own)
        if (a.sly) {
          // (The door says what it does not want said.)
          snd.play('creak', { x: a.x, gain: 0.32, rate: 1.45, gap: 700 });
          return;
        }
        if (dummy(a) || a.phase === 'creep') {
          // (Not a sound from this one. That should make one think.)
          if (a.rope) snd.play('creak', { x: a.x, gain: 0.35, gap: 400 });
          return;
        }
        if (!a.small) {
          if (a.kind === 'flaks') snd.play('whoosh', { x: a.x, gain: 0.5 });
          else if (a.kind !== 'abra' && !a.stroll) snd.play('creak', { x: a.x, gain: 0.35, gap: 400 });
          if (fx.chance(0.4)) snd.say(a.kind, fx.chance(0.5) ? 'yay' : 'laugh', a.x, 0.45);
        } else snd.say(a.kind, 'wow', a.x, 0.6, true);
        if (a.kind === 'lusken') snd.play('creak', { x: a.x, gain: 0.6, rate: 1.3, delay: 0.35, gap: 0 });
        else if (a.boss) {
          eye.bang(0.5);
          snd.play('boss', { gain: 0.9 });
          snd.say(a.kind, 'laugh', 0, 0.9);
        }
        break;
      }
      case 'shoot': {
        this.sling.snap();
        eye.push.kick(1.4);
        snd.play(e.food === 'rakett' ? 'whoosh' : 'release', {
          gain: 0.8,
          rate: large(e.food) ? 0.72 : has(e.food, 'cherry') ? 1.2 : 1,
          gap: 30,
        });
        if (e.food === 'rakett') snd.make('fizz', { gain: 0.35, gap: 90 });
        else snd.play('whoosh', { gain: 0.35, gap: 60, rate: 1.1 });
        const s = wd.shots.find((q) => q.id === e.id);
        if (s) this.addShot(s.id, e.food);
        this.buzz(8);
        break;
      }
      case 'hit': {
        const a = at(e.id),
          vw = this.actors.get(e.id),
          D = DISH[e.food],
          p = v.set(e.x, e.y, e.z).clone();
        if (!a) return;
        // (A rocket has no juice in it, and in showtime there is enough in the air as it is.)
        const rocket = e.food === 'rakett';
        snd.hush(e.id);
        this.jokes.hit();
        vw?.hit(e.x, e.y, e.dx, e.power, D.juice, D.splat * 0.62, !rocket);
        d.set(e.dx, 0.3, 0.6);
        if (!rocket) bits.splash(p, d, e.ko ? 26 : 16, D.juice, large(e.food) ? 1.5 : 1.1, large(e.food) ? 0.1 : 0.075);
        if (D.crumbs) bits.crumbs(p, 9, D.crumbs, 1, e.food === 'tomat' || has(e.food, 'cherry') ? 0.042 : 0.07);
        if (vw && vw.p.ex.furIndex > 0 && (vw.p.ex.fur ?? 0) > 0.02)
          bits.tufts(p, rocket ? 3 : e.ko ? 9 : 4, vw.colour, e.dx);
        if (a.kind === 'gele') bits.splash(p, d, rocket ? 5 : 10, vw?.colour ?? '#5fdc3a', 0.9, 0.09);
        // The bang shows behind whoever is hit: just now one wants to see the face. Only a boss has room for it in front.
        const R = Math.max(a.rx, a.ry),
          lit = this.bright(),
          b = a.boss ? p : new THREE.Vector3(lerp(a.x, e.x, 0.35), lerp(a.y, e.y, 0.35), a.z - 0.5);
        if (!lit) bits.stars(b, 2, 4, 0.14);
        else if (a.boss) bits.burst(b, 0.62, '#ffe98a', 0.2);
        else bits.burst(b, R * (e.ko ? 2 : 1.6), e.ko ? '#ffd12e' : '#ffe98a', e.ko ? 0.28 : 0.2, 0.78);
        if (lit) bits.dashes(b, e.ko ? 9 : 5, '#fff4d0', R * 1.35, e.ko ? 9 : 6.5);
        if (e.ko && lit) bits.ring(b, R + 1.25, '#fff2d0', 0.34, 0.9, 0.62);
        this.post.u.uAt.value.set(...this.inPicture(p));
        this.hits++;
        snd.play(has(e.food, 'chili') || e.food === 'rakett' ? 'squish' : 'splat', {
          x: e.x,
          gain: 0.85,
          rate: large(e.food) ? 0.75 : 1,
        });
        snd.play('squish', { x: e.x, gain: 0.5, delay: 0.02 });
        // (He who dies on the spot has more to say than «ow».)
        if (a.ruse?.now !== 'act')
          snd.say(a.kind, e.ko ? (fx.chance(0.2) ? 'whee' : 'fall') : 'ouch', a.x, 0.7, a.small, e.ko ? a.id : 0);
        if (e.ko) snd.play('thud', { x: e.x, gain: 0.7 });
        if (e.ko && !a.boss && fx.chance(0.14)) snd.make('honk', { x: e.x, gain: 0.4, delay: 0.05, gap: 5000 });
        this.hold(e.ko ? 0.062 : 0.036);
        eye.bang((e.ko ? 0.3 : 0.16) * (wd.show > 0 ? 0.25 : lit ? 1 : 0.5));
        if (e.ko && fx.chance(0.35)) this.beside(a, e.dx, shout('splash'), 6);
        else if (!e.ko && a.ruse?.now !== 'act' && fx.chance(0.4)) this.talk(a, 'ouch');
        this.look(p);
        this.buzz(e.ko ? 26 : 14);
        if (e.ko) stage.please(0.08);
        if (a.boss) {
          eye.bang(0.4);
          if (e.ko) this.kingFalls(a);
        }
        break;
      }
      case 'block': {
        const a = at(e.id),
          vw = this.actors.get(e.id),
          D = DISH[e.food],
          p = v.set(e.x, e.y, e.z).clone();
        d.set(0, 0.4, 1);
        bits.splash(p, d, 14, D.juice, 1.1);
        if (e.by === 'pan') {
          snd.play('clank', { x: e.x, gain: 1 });
          snd.play('metal', { x: e.x, gain: 0.5 });
          bits.burst(p, 0.7, '#fff6d8');
          bits.sparks(p, 8, '#ffe6a8', 7);
          bits.stars(p, 5, 4.5, 0.13);
          vw?.losePan();
          vw?.hit(e.x, e.y, 0.2, 0.9, D.juice, 0.2);
          this.hold(0.05);
          eye.bang(0.25);
        } else if (e.by === 'box') {
          // Knock, knock.
          snd.make('clonk', { x: e.x, gain: 0.9, rate: fx.f(0.94, 1.06), gap: 40 });
          snd.play('squish', { x: e.x, gain: 0.35 });
          bits.burst(p.setZ(p.z + 0.1), 0.5, '#fff0c8', 0.16);
          bits.dashes(p, 6, '#fff4d0', 0.35, 7);
          vw?.hit(e.x, e.y, Math.sign((a?.x ?? 0) - e.x) || 1, 0.6, D.juice, 0.24);
          eye.bang(0.1);
        } else if (e.by === 'screen' || e.by === 'card') {
          snd.play('squish', { x: e.x, gain: 0.5 });
          bits.burst(p.setZ(p.z + 0.1), 0.55, '#fff0c8', 0.16);
          if (a) this.jokes.block(a, e.by, stage.set?.name ?? 'natt', p);
          this.look(p);
          this.hold(0.03);
          eye.bang(0.12);
        } else {
          snd.make('boing', { x: e.x, gain: 0.7 });
          vw?.bounceUmbrella(D.juice);
          if (a) this.talk(a, 'laugh');
        }
        this.buzz(14);
        break;
      }
      case 'splat': {
        const D = DISH[e.food],
          p = v.set(e.x, e.y, e.z).clone();
        if (e.on === 'floor') {
          this.splats.put(e.x, 0.021, e.z, D.splat * 0.85, D.juice, true);
          d.set(0, 1.2, 0.3);
          bits.splash(p.setY(0.1), d, 12, D.juice, 0.9);
          snd.play('squish', { x: e.x, gain: 0.55 });
        } else if (e.on === 'curtain') {
          stage.curtain.hit(e.x, e.y, 1);
          d.set(0, 0, 1.4);
          bits.splash(p, d, 14, D.juice, 0.8);
          snd.play('thud', { x: e.x, gain: 0.7 });
        } else {
          const set = stage.set,
            on = set?.at(e.x, e.y, e.z) ?? null;
          d.set(0, 0.2, 1.6);
          bits.splash(p.setZ(p.z + 0.2), d, 14, D.juice, 1);
          snd.play('splat', { x: e.x, gain: 0.5 });
          if (on === 'lamp') {
            set!.lamp!.hit(e.x, e.y, D.juice);
            this.word(v.set(e.x, e.y + 0.9, e.z + 0.5), shout('moon'), 45);
            snd.say('dusk', 'ouch', e.x, 0.6);
            stage.please(0.2);
            snd.make('crowdlaugh', { gain: 0.3, gap: 2500 });
          } else if (on) {
            on.hit(e.x, 1);
            const r = set!.room(on, e.x, e.y, D.splat * 0.9);
            if (r > 0) this.splats.put(e.x, e.y, on.at.z, r, D.juice, false, 8, 0.4, on.group);
            snd.play('wood', { x: e.x, gain: 0.45 });
          } else this.splats.put(e.x, e.y, BACK - 0.06, D.splat, D.juice, false, 7);
        }
        break;
      }
      case 'boom': {
        const D = DISH[e.food],
          p = v.set(e.x, e.y, e.z).clone();
        if (e.food === 'rakett') {
          // A firework: the three of a salvo open together, in colours of their own, and glow for a while.
          const c = fx.pick(PARTY);
          if (this.bright()) {
            stage.lights.flare(p, 2.9, c, 0.55, 0.62);
            bits.burst(p, 1.15, c, 0.26);
            bits.dashes(p, 12, c, 0.7, 10, 0.07);
            eye.bang(0.12);
          }
          bits.sparks(p, 10, c, 5.5, 0.06, 5);
          bits.stars(p, 5, 4, 0.15, PARTY);
          bits.ring(p, 1.6, c, 0.42, 0.8);
          snd.make('bang', { x: e.x, gain: 0.42, rate: fx.f(0.85, 1.3), gap: 90 });
        } else {
          stage.lights.flare(
            p,
            e.r * 1.7,
            has(e.food, 'chili') ? '#ffb45a' : '#fff0d8',
            has(e.food, 'chili') ? 0.95 : 0.4,
            has(e.food, 'chili') ? 0.5 : 0.24,
          );
          const gilt = e.food === 'gull',
            c = gilt ? '#ffe27a' : '#fff6e0';
          bits.burst(p, e.r * (gilt ? 1.05 : 0.85), c, 0.28);
          bits.dashes(p, 12, '#fffaf0', e.r * 0.7, 10, 0.07);
          bits.ring(p, e.r * 1.15, c, 0.42, 0.9);
          if (gilt) {
            bits.stars(p, 12, 6, 0.17, GOLD);
            snd.make('ding', { x: e.x, gain: 0.45, rate: 1.25, gap: 0 });
          }
          d.set(0, 0.3, 0.8);
          bits.splash(p, d, 34, D.juice, 1.6, 0.1);
          if (D.crumbs) bits.crumbs(p, 14, D.crumbs, 1.4);
          bits.puff(p, 5, '#fff4de', 0.35, 2);
          snd.play('splat', { x: e.x, gain: 1, rate: 0.8 });
          snd.play('breach', { x: e.x, gain: 0.45 });
          eye.bang(0.35);
        }
        break;
      }
      case 'knock': {
        const a = at(e.id),
          vw = this.actors.get(e.id);
        if (!a) return;
        const p = V(a.x, a.y + a.ry * 0.6, a.z + 0.3);
        vw?.p.hitBy(d.set(fx.f(-0.7, 0.7), 0, 0), 1.2);
        vw?.p.shine();
        if (this.bright()) {
          bits.burst(p, 0.8, '#fff0b0', 0.22);
          bits.dashes(p, 7, '#fff4d0', 0.6, 8);
        }
        bits.stars(p, 5, 4.4, 0.15);
        if (vw && (vw.p.ex.fur ?? 0) > 0.02) bits.tufts(p, 5, vw.colour);
        snd.play('knock', { x: a.x, gain: 0.9 });
        snd.play('thud', { x: a.x, gain: 0.8 });
        snd.say(a.kind, 'ouch', a.x, 0.7, a.small);
        this.hold(0.045);
        eye.bang((0.22 + 0.06 * e.chain) * (wd.show > 0 ? 0.2 : 1));
        if (e.chain > 1) snd.play('harp', { take: Math.min(5, e.chain - 1), gain: 0.5, gap: 20, rate: 1 });
        if (e.chain >= 3) {
          this.drag(0.35, 0.4);
          stage.please(0.4);
          snd.make('ooh', { gain: 0.35, gap: 2000 });
        }
        this.look(p);
        this.buzz(20);
        break;
      }
      case 'cut': {
        // The rope goes with a twang, its upper half whips up into the flies, and whoever held it has not understood it yet.
        if (at(e.ids[0]!)?.doll) {
          this.snip(e, wd);
          break;
        }
        let rv: RopeView | undefined;
        for (const q of this.ropes.values()) if (e.ids.includes(q.mesh.userData.by as number)) rv = q;
        const col = rv ? rv.u.uCol.value : new THREE.Color('#d9b27a'),
          p = V(e.x, e.y, e.z + 0.15),
          D = DISH[e.food];
        rv?.cut(e.x, e.y);
        e.ids.forEach((id, i) => {
          const a = at(id);
          if (a) this.actors.get(id)?.cut(i ? 0.4 : clamp(e.y - a.y - a.ry - 0.42 * a.size, 0.14, 1.2), col);
        });
        const a = at(e.ids[0]!),
          hex = `#${col.getHexString()}`;
        bits.crumbs(p, 12, [hex, '#fff0c8'], 0.7, 0.034);
        bits.splash(p, d.set(0, 0.3, 0.8), 9, D.juice, 0.9);
        bits.burst(p, 0.6, '#ffe98a', 0.2);
        bits.dashes(p, 7, '#fff4d0', 0.42, 8);
        snd.play('twang', { x: e.x, gain: 1, rate: 1.15 });
        snd.play('squish', { x: e.x, gain: 0.45 });
        if (a) snd.say(a.kind, 'wow', a.x, 0.75, a.small);
        for (const id of e.ids) {
          const o = at(id);
          if (o) snd.say(o.kind, 'fall', o.x, 0.55, o.small);
        }
        snd.make('down', { x: e.x, gain: 0.35, delay: 0.42, gap: 200 });
        this.drag(0.3, 0.5);
        this.hold(0.04);
        eye.bang(0.18);
        this.look(p);
        stage.please(0.25);
        this.buzz(18);
        break;
      }
      case 'dunk': {
        const a = at(e.id),
          b = at(e.by);
        if (!a || !b) return;
        const s = Math.sign(b.x - a.x) || 1,
          p = V(e.x, e.y, e.z + 0.35);
        if (a.ko && b.ko) {
          // Two that fall, or one that lands on another: it cannot get any worse for them.
          snd.play('thud', { x: e.x, gain: 0.12 + 0.4 * e.k, rate: 1.15, gap: 90 });
          if (e.k > 0.4) bits.puff(p, 2, '#fff4de', 0.14, 1.2);
          for (const o of [a, b]) if (o.phase === 'down') this.actors.get(o.id)?.landed(9 * e.k);
          break;
        }
        this.actors.get(a.id)?.bumped(-s, e.k);
        this.actors.get(b.id)?.bumped(s, e.k);
        snd.play('thud', { x: e.x, gain: 0.22 + 0.45 * e.k, rate: 1.2, gap: 110 });
        if (e.k > 0.28) {
          bits.dashes(p, 5, '#fff4d0', 0.25, 5);
          bits.puff(p, 2, '#fff4de', 0.15, 1.1);
          snd.say(a.kind, 'ouch', a.x, 0.35 + 0.3 * e.k, a.small);
          if (fx.chance(0.3)) this.talk(fx.chance(0.5) ? a : b, 'ouch');
        }
        break;
      }
      case 'land': {
        const a = at(e.id);
        if (!a) return;
        if (a.doll && a.kind === 'dukke') {
          snd.play('wood', { x: a.x, gain: 0.9, gap: 30 });
          snd.play('knock', { x: a.x, gain: 0.5, rate: 1.3, delay: 0.06 });
          snd.play('wood', { x: a.x, gain: 0.5, rate: 1.3, delay: 0.13, gap: 0 });
          bits.dust(v.set(a.x, 0, a.z + 0.2), 0.4, 3, 0.18, 2.4);
          bits.crumbs(v.set(a.x, 0.3, a.z + 0.3), 6, ['#dba05e', '#8a5530'], 0.8, 0.05);
          return;
        }
        const boss = a.boss && a.kind !== 'lusken',
          big = boss || a.kind === 'klump',
          // What it hits the floor with: its speed, and its weight.
          k = clamp((e.hard / 14) * Math.min(1.8, MASS[a.kind] ** 0.5));
        this.actors.get(a.id)?.landed(e.hard);
        if (e.hard > 3) {
          bits.dust(
            v.set(a.x, 0, a.z + 0.25),
            a.rx,
            big ? 6 : Math.round(1 + 4 * k),
            boss ? 0.46 : big ? 0.32 : 0.12 + 0.14 * k,
            boss ? 5 : big ? 3.6 : 1.6 + 2 * k,
          );
          snd.play(big && e.hard > 6 ? 'breach' : 'thud', { x: a.x, gain: 0.2 + 0.65 * k, rate: big ? 0.8 : 1 });
          eye.bang(k * 0.45);
          if (big) {
            this.plate.jolt(6 * k);
            this.shakeSet((boss ? 1.6 : 0.8) * k);
            if (boss) {
              this.hold(0.09);
              snd.play(a.kind === 'kong' ? 'metal' : 'wood', { gain: 0.6, rate: 0.6 });
            }
          }
          this.buzz(big ? 45 : 12);
        } else snd.play('thud', { x: a.x, gain: 0.08 + 0.4 * k, gap: 90 });
        break;
      }
      case 'exit': {
        const a = at(e.id);
        if (!a) return;
        if (a.boss || a.exit === 'trap') {
          this.hatches.open(a.x, a.z, a.kind === 'kong' ? 1.9 : Math.max(0.62, a.rx * (a.boss ? 1.9 : 1.25)));
          snd.play('wood', { x: a.x, gain: 0.7 });
          snd.make('down', { x: a.x, gain: 0.35, delay: 0.12, gap: 250, rate: a.boss ? 0.7 : 1 });
        } else if (a.exit === 'hook') {
          this.hooks.fetch(a.x, Math.max(a.y, a.ry), a.z, a.side);
          snd.play('whoosh', { x: a.x, gain: 0.6 });
          snd.make('up', { x: a.x, gain: 0.3, delay: 0.32, gap: 250 });
        } else snd.make('poof', { x: a.x, gain: 0.6, delay: 0.14 });
        break;
      }
      case 'pop': {
        // Off he goes, and his stopper stays where he hung.
        const a = at(e.id),
          vw = this.actors.get(e.id);
        if (!a || !vw) return;
        const p = V(a.x, a.y + 0.7 * a.size, a.z + 0.1),
          col = vw.suit.c;
        vw.unplug();
        let rv: RopeView | undefined;
        for (const q of this.ropes.values()) if ((q.mesh.userData.by as number) === a.id) rv = q;
        if (rv) rv.tie(stopper(col));
        else bits.add(K.crumb, p.x, p.y, p.z, fx.f(-1.5, 1.5), 7, 0.6, 0.13, 1.3, col, { fall: 14, spin: 9 });
        bits.burst(p, 0.6, '#ffffff', 0.18);
        bits.puff(p, 5, '#ffffff', 0.2, 2.6, { life: 0.35 });
        snd.make('plop', { x: a.x, gain: 1, gap: 30 });
        snd.make('pfff', { x: a.x, gain: 0.75, rate: fx.f(0.92, 1.12), delay: 0.03, gap: 60 });
        if (fx.chance(0.6)) this.beside(a, a.vx, shout('pop'), 200);
        stage.please(0.1);
        break;
      }
      case 'spice': {
        // A chilli goes the same way as all that air is about to.
        const a = at(e.id);
        if (!a) return;
        const m = foodMesh('chili');
        m.scale.multiplyScalar(1.7);
        this.scene.add(m);
        this.bites.push({ m, a, t: 0 });
        snd.play('whoosh', { x: a.x, gain: 0.5, rate: 1.3 });
        snd.say(a.kind, 'laugh', a.x, 0.8);
        snd.make('ooh', { gain: 0.4, delay: 0.2, gap: 900 });
        this.look(v.set(a.x, a.y, a.z), 1.4);
        break;
      }
      case 'scorch': {
        // And there goes one of the buns, burnt to a crisp.
        const p = V(wd.buns.x, PLATE.y + 0.35, PLATE.z + 0.2);
        this.plate.jolt(7);
        stage.lights.flare(p, 2.6, '#ff8a3a', 1, 0.7);
        bits.flame(p, 14, 0.34);
        bits.crumbs(p, 14, ['#1d1216', '#3a2420', '#5a3322'], 1.1, 0.07);
        bits.puff(p, 9, '#4a3a44', 0.32, 1.6, { up: 1.3, life: 1.1 });
        this.word(v.set(wd.buns.x, 1.7, 1), shout('burnt'), 14);
        snd.make('sizzle', { gain: 0.9, gap: 0 });
        snd.make('aww', { gain: 0.6, delay: 0.25, gap: 600 });
        snd.play('lose', { gain: 0.35, gap: 1500 });
        this.buzz(60);
        break;
      }
      case 'gone': {
        const vw = this.actors.get(e.id);
        vw?.dispose();
        this.actors.delete(e.id);
        break;
      }
      case 'score': {
        const lu = wd.actors.find((a) => a.phase === 'bare' && Math.abs(a.x - e.x) < 0.8 && Math.abs(a.y - e.y) < 0.8),
          up = lu ? (e.label === 'lit' ? 1.35 : 2.15) : 0,
          [x, y] = this.onScreen(
            e.label === 'tangle'
              ? v.set(e.x > 0 ? -1.45 : 1.45, 5.0, 0)
              : v.set(e.x, Math.min(e.y + 0.3 + up, 8.1), e.z),
          ); // (not on top of one who can be hit just now)
        const often = e.label === 'mouth' || e.label === 'far',
          now = this.time,
          series = e.label === 'chain' || e.label === 'air' || e.label === 'crash',
          tell = e.label && (series || now - (this.said.get(e.label) ?? -9) > (often ? 2.2 : 0.5));
        if (tell) this.said.set(e.label!, now);
        const aside =
          e.label !== 'tangle' && wd.actors.some((a) => a.boss && !a.ko && Math.abs(a.x - e.x) < a.rx)
            ? (e.x >= 0 ? 1 : -1) * this.W * 0.3
            : 0;
        this.pop.score(x + aside, y, e.n, tell ? label(e.label!, e.k) : undefined, e.k ?? 0, series);
        this.jokes.verdict(e.label);
        if (e.label === 'mouth') {
          snd.make('ding', { gain: 0.6, gap: 80 });
          snd.make('munch', { gain: 0.5, delay: 0.1 });
          // Down it goes; and then what comes after a meal, if it has been lent one.
          const eats = wd.actors.find((a) => Math.abs(a.x - e.x) < 0.9 && Math.abs(a.y - e.y) < 0.9);
          if (eats) snd.borrow(eats.kind, 'burp', { gain: 0.8, x: e.x, small: eats.small, delay: 0.5 });
          stage.please(0.25);
        } else if (e.label === 'air') snd.make('ding', { gain: 0.6, rate: 1 + 0.12 * (e.k ?? 1), gap: 40 });
        break;
      }
      case 'miss':
        this.sling.slow(wd.reload);
        this.jokes.miss(wd);
        if (fx.chance(0.25)) snd.make('aww', { gain: 0.14, gap: 5000 });
        break;
      case 'dry':
        this.sling.dry();
        snd.play('wood', { gain: 0.22, rate: 1.9, gap: 140 });
        break;
      case 'gold': {
        const p = this.sling.trayAt.clone();
        bits.burst(p, 0.55, '#ffe27a', 0.3);
        bits.stars(p, 14, 3.4, 0.1, GOLD);
        bits.ring(p, 0.9, '#fff0b8', 0.4, 0.9);
        this.word(v.set(p.x - 0.35, p.y + 0.95, p.z), shout('gold'), 46);
        snd.play('harp', { take: 5, gain: 0.55, gap: 0 });
        snd.make('ding', { gain: 0.5, rate: 1.5, delay: 0.09, gap: 0 });
        stage.please(0.3);
        this.buzz(24);
        break;
      }
      case 'streak':
        if (e.mult > 1) {
          snd.play('streak', { gain: 0.7, rate: 0.9 + e.mult * 0.08 });
          stage.please(0.2);
        }
        break;
      case 'grab': {
        const a = at(e.id);
        if (!a) return;
        this.plate.jolt(-5);
        snd.say(a.kind, 'grab', a.x, 0.9, a.small);
        snd.make('pop', { x: a.x, gain: 0.6 });
        snd.make('ooh', { gain: 0.32, gap: 1500 });
        break;
      }
      case 'stolen': {
        const a = at(e.id),
          x = a ? clamp(a.x, -2.4, 2.4) : 0;
        this.word(v.set(x, 1.6, 1), T('stolen'), 350);
        snd.make('aww', { gain: 0.6, gap: 600 });
        snd.play('lose', { gain: 0.35, gap: 1500 });
        if (a) snd.say(a.kind, 'laugh', a.x, 0.7, a.small);
        if (a?.boss) snd.make('munch', { gain: 1 });
        this.buzz(60);
        eye.bang(0.2);
        break;
      }
      case 'saved': {
        const p = V(e.x, e.y + 0.3, e.z),
          caught = at(e.id)?.loot;
        this.plate.returnFrom(
          p.x,
          p.y,
          p.z,
          () => {
            snd.make('pop', { gain: 0.7 });
            snd.make('ding', { gain: 0.5 });
          },
          caught?.n,
        );
        if (caught) {
          // Red-handed, and everybody saw it.
          snd.make('roar', { gain: 0.7, delay: 0.12, gap: 900 });
          snd.make('rimshot', { gain: 0.5, delay: 0.5 });
          stage.please(0.5);
        }
        snd.make('cheer', { gain: 0.45, gap: 900 });
        stage.please(0.5);
        this.drag(0.22, 0.45);
        break;
      }
      case 'gift': {
        // Out of the dark of the house, over the lamps.
        const x = fx.f(-1.6, 1.6);
        this.plate.returnFrom(x, -0.6, 5.4, () => {
          snd.make('pop', { gain: 0.7 });
          snd.make('ding', { gain: 0.6 });
          this.word(v.set(0, 1.7, 1.2), T('gift'), 350);
          bits.confetti(v.set(0, 1, 1.4), d.set(0, 1, 0.3), 16, 4, 0.8);
        });
        snd.make('cheer', { gain: 0.6, gap: 300 });
        break;
      }
      case 'bun':
        snd.make('pop', { gain: 0.7 });
        snd.make('ding', { gain: 0.5, delay: 0.05 });
        break;
      case 'ink': {
        const a = at(e.id);
        if (!a) return;
        const m = V(a.x, a.y - 0.1, a.z + a.rx);
        snd.play('splat', { gain: 1, rate: 0.7 });
        snd.play('squish', { gain: 0.8, rate: 0.7 });
        for (let i = 0; i < 16; i++) {
          const to = d
            .copy(eye.cam.position)
            .add(w.set(fx.f(-2.4, 2.4), fx.f(-3, 3), 0))
            .sub(m)
            .multiplyScalar(2.4);
          bits.add(0, m.x, m.y, m.z, to.x, to.y, to.z, fx.f(0.08, 0.2), 0.42, '#2a1250');
        }
        const [x, y] = this.onScreen(m);
        setTimeout(() => {
          for (let i = 0; i < 3; i++)
            this.lens.throwAt(
              clamp(x / this.W + fx.f(-0.22, 0.22), 0.15, 0.85),
              clamp((y / this.H) * 0.6 + 0.2 + fx.f(-0.14, 0.14), 0.15, 0.7),
              fx.f(0.22, 0.32),
              '#2a1250',
              5.2,
            );
          eye.bang(0.3);
          this.onInk?.();
        }, 300);
        break;
      }
      case 'throw': {
        const a = at(e.id),
          vw = this.actors.get(e.id);
        if (!a) return;
        const m = flyMesh(e.food);
        m.castShadow = false;
        this.scene.add(m);
        this.flings.push({ m, from: vw ? V(a.x + 0.4, a.y + 0.5, a.z + 0.8) : V(a.x, a.y, a.z), t: 0, food: e.food });
        snd.play('whoosh', { x: a.x, gain: 0.8, rate: 0.8 });
        break;
      }
      case 'caught': {
        const a = at(e.id);
        if (!a) return;
        snd.play('thud', { x: a.x, gain: 0.6 });
        snd.say(a.kind, 'laugh', a.x, 0.8);
        bits.stars(v.set(a.x, a.y + 0.4, a.z + 0.5), 4, 3);
        snd.make('ooh', { gain: 0.3, gap: 1500 });
        break;
      }
      case 'puff':
        bits.puff(v.set(e.x, e.y, e.z + 0.2), 13, '#cbb6ff', 0.4, 2.3, { life: 0.8 });
        bits.stars(v, 7, 4, 0.12, ['#ffd23a', '#ff8fd0', '#8fe0ff']);
        snd.make('poof', { x: e.x, gain: 0.6, gap: 30 });
        break;
      case 'freeze': {
        const a = at(e.id);
        if (!a) return;
        snd.make('chill', { x: a.x, gain: 0.6 });
        bits.ring(v.set(a.x, a.y, a.z), 1.3, '#a8e8ff', 0.4, 0.8);
        bits.puff(v, 6, '#dff6ff', 0.3, 1.3);
        break;
      }
      case 'shatter': {
        const a = at(e.id);
        if (!a) return;
        snd.play('burst', { x: a.x, gain: 1 });
        snd.make('chill', { x: a.x, gain: 0.4 });
        bits.ice(v.set(a.x, a.y, a.z), 26, 1.1);
        this.hold(0.05);
        eye.bang(0.3);
        break;
      }
      case 'heat': {
        const a = at(e.id);
        if (!a) return;
        snd.make('sizzle', { x: a.x, gain: 0.7 });
        snd.make('fizz', { x: a.x, gain: 0.7 });
        bits.flame(v.set(a.x, a.y, a.z + 0.3), 16, 0.3);
        stage.lights.flare(v, 2.0, '#ff9a4a', 0.8, 0.6);
        break;
      }
      case 'split': {
        const a = at(e.id);
        if (!a) return;
        const p = V(a.x, a.y, a.z + 0.2);
        bits.splash(p, d.set(0, 0.5, 0.6), 34, this.actors.get(e.id)?.colour ?? '#5fdc3a', 1.4, 0.1);
        bits.ring(p, 1.5, '#e8ffd0', 0.35, 0.7);
        snd.play('squish', { x: a.x, gain: 1, rate: 0.8 });
        snd.make('pop', { x: a.x, gain: 0.8, rate: 0.7 });
        this.hold(0.05);
        break;
      }
      case 'thing':
        this.thing(e, wd);
        break;
      case 'brush':
        stage.curtain.hit(e.x, e.y, 0.35 + e.k * 0.8);
        snd.play('thud', { x: e.x, gain: 0.25 + e.k * 0.45 });
        break;
      case 'dark': {
        const L = stage.lights;
        L.dark = !e.on ? 0 : wd.mode === 'lett' ? 0.62 : 1;
        if (e.on) {
          L.fail();
          snd.make('off', { gain: 0.9 });
          snd.make('ooh', { gain: 0.5, delay: 0.35, gap: 0 });
          for (const a of wd.actors)
            if (a.phase === 'hang' && fx.chance(0.5)) snd.say(a.kind, 'wow', a.x, 0.4, a.small);
        } else {
          snd.make('on', { gain: 0.8 });
          snd.make('cheer', { gain: 0.35, delay: 0.3, gap: 900 });
        }
        break;
      }
      // ---- on tour
      case 'hatch': {
        this.doors.open(e.on);
        if (!e.on) {
          snd.play('wood', { gain: 0.8, rate: 0.85, gap: 0 });
          snd.play('thud', { gain: 0.5, gap: 0 });
          break;
        }
        snd.play('wood', { x: LEVER.x, gain: 0.9, gap: 0 });
        snd.play('metal', { x: LEVER.x, gain: 0.35, rate: 1.3, gap: 0 });
        snd.play('creak', { gain: 0.6, rate: 1.2, delay: 0.03, gap: 0 });
        snd.play('breach', { gain: 0.3, rate: 1.25, delay: 0.05, gap: 0 });
        for (const q of [1, -1]) bits.dust(v.set(wd.buns.x + q * TRAP.x, 0, 1), TRAP.wide, 3, 0.16, 1.6);
        eye.bang(0.16);
        this.buzz(24);
        break;
      }
      case 'sink': {
        // It stands on nothing for a moment, and then it finds that out. What it lands on is a long way down.
        const a = at(e.id);
        if (!a) return;
        snd.say(a.kind, 'wow', a.x, 0.7, a.small);
        snd.say(a.kind, 'fall', a.x, 0.8, a.small, a.id);
        snd.make('down', { x: a.x, gain: 0.4, delay: 0.16, gap: 60 });
        snd.play('breach', { x: a.x, gain: 0.4, rate: 0.62, delay: 0.78, gap: 90 });
        snd.make('crowdlaugh', { gain: 0.5, delay: 0.85, gap: 1500 });
        this.look(v.set(a.x, 0.6, a.z), 1.1);
        stage.please(0.3);
        this.drag(0.2, 0.6);
        this.buzz(26);
        break;
      }
      case 'roll':
        // Everything that is made of wood has something to say about it.
        snd.play('creak', { x: e.to * 1.6, gain: 0.5, rate: 0.62, gap: 0 });
        snd.play('whoosh', { x: e.to * 2, gain: 0.3, rate: 0.42, gap: 0 });
        this.plate.jolt(2.5);
        break;
      case 'belt':
        if (e.to) {
          snd.make('clonk', { gain: 0.5, rate: 0.8, gap: 0 });
          snd.play('creak', { gain: 0.3, rate: 1.7, gap: 0 });
        } else snd.play('wood', { x: wd.buns.x, gain: 0.45, rate: 0.7, gap: 0 });
        this.plate.jolt(e.to ? 4 : -4);
        break;
      case 'gust':
        if (e.to) {
          stage.curtain.hit(e.to > 0 ? -3 : 3, 5, 0.8 * Math.abs(e.to));
          snd.play('creak', { x: -Math.sign(e.to) * 2, gain: 0.35, gap: 900 });
        }
        break;
      case 'static': {
        if (e.id) {
          this.charged = { id: e.id, t: 1.05 };
          const a = at(e.id);
          if (a) {
            snd.make('fizz', { x: a.x, gain: 0.5 });
            snd.say(a.kind, 'wow', a.x, 0.6, a.small);
          }
        }
        break;
      }
      case 'bolt': {
        const a = e.id ? at(e.id) : undefined,
          p = V(e.x, a ? e.y + 0.1 : fx.f(2.2, 3.4), e.z);
        this.storm.strike(p);
        stage.lights.strike();
        eye.bang(a ? 0.45 : 0.2);
        snd.make('thunder', { x: e.x, gain: a ? 1 : 0.6, rate: a ? 1.06 : 0.86, delay: a ? 0.02 : 0.28, gap: 0 });
        this.shakeSet(a ? 0.8 : 0.4);
        this.flash = Math.max(this.flash, a ? 0.12 : 0.05);
        if (a) {
          const vw = this.actors.get(a.id);
          stage.lights.flare(p, 2.6, '#fff2a8', 0.9, 0.42);
          bits.burst(p, 0.95, '#ffe14a', 0.26);
          bits.dashes(p, 12, '#fff6b8', 0.75, 11, 0.07);
          bits.sparks(p, 22, '#ffe98a', 8, 0.05);
          bits.puff(v.set(a.x, a.y + a.ry * 0.5, a.z + 0.3), 7, '#6b5a78', 0.3, 1.8, { up: 1.2, life: 1.0 });
          vw?.losePan();
          vw?.zapped();
          snd.make('zap', { x: a.x, gain: 0.8 });
          snd.play('clank', { x: a.x, gain: 0.8 });
          snd.say(a.kind, 'fall', a.x, 0.8, a.small);
          this.hold(0.07);
          this.drag(0.35, 0.45);
          stage.please(0.6);
          snd.make('crowdlaugh', { gain: 0.5, delay: 0.7, gap: 1500 });
          this.look(p);
          this.buzz(60);
        }
        break;
      }
      case 'gong': {
        snd.make('gong', { gain: 1 });
        snd.make('gong', { gain: 0.5, rate: 1.5, gap: 0 });
        const g = wd.things.find((q) => q.kind === 'gong');
        if (g)
          for (let i = 0; i < 4; i++)
            bits.add(6, g.x, g.y, g.z + 0.3, 0, 0, 0, 1.4 + i * 1.3, 0.55 + i * 0.16, '#ffd98a', {
              alpha: 0.8,
              grow: 0.2,
              delay: i * 0.09,
            });
        eye.bang(0.7);
        if (g) {
          this.lines(1.2, v.set(g.x, g.y, g.z));
          stage.lights.flare(v, 3.4, '#ffd98a', 0.55, 0.55);
        }
        stage.please(0.3);
        this.buzz(70);
        break;
      }
      case 'inhale':
        snd.make('gulp', { gain: 1 });
        break;
      case 'huff': {
        const a = at(e.id);
        if (!a) return;
        snd.say(a.kind, 'laugh', a.x, 0.9);
        snd.play('creak', { x: a.x, gain: 0.9, rate: 0.7, gap: 0 });
        this.look(v.set(a.x, a.y, a.z), 1.6);
        break;
      }
      case 'sweep': {
        const a = at(e.id);
        if (!a) return;
        snd.play('whoosh', { x: a.x, gain: 1.2, rate: 0.55, gap: 0 });
        snd.play('whoosh', { x: 0, gain: 1, rate: 0.75, delay: 0.42, gap: 0 });
        snd.say(a.kind, 'yay', a.x, 1);
        snd.make('ooh', { gain: 0.6, delay: 0.1, gap: 0 });
        this.lines(0.9, v.set(wd.buns.x, PLATE.y + 0.8, 0));
        break;
      }
      case 'brake': {
        const a = at(e.id);
        if (!a) return;
        const p = V(a.x, a.y + a.ry * 0.5, a.z + a.rx);
        snd.make('boing', { x: a.x, gain: 0.9 });
        snd.make('down', { x: a.x, gain: 0.4, delay: 0.08, gap: 0 });
        snd.make('crowdlaugh', { gain: 0.6, delay: 0.3, gap: 900 });
        bits.stars(p, 12, 6, 0.17, PARTY);
        bits.burst(p, 1.2, '#ffd12e', 0.28);
        this.hold(0.07);
        eye.bang(0.35);
        stage.please(0.4);
        this.buzz(50);
        break;
      }
      case 'wood': {
        // Knock on wood: it says so, and that is all that happens.
        const a = e.id ? at(e.id) : undefined,
          p = V(e.x, e.y, e.z + 0.12),
          D = DISH[e.food],
          soft = !a && e.y > 6.6;
        bits.splash(p, d.set(0, 0.3, 1), 9, D.juice, 0.9);
        snd.play('squish', { x: e.x, gain: 0.4 });
        if (soft) {
          snd.play('thud', { x: e.x, gain: 0.5 });
        } else {
          snd.play('wood', { x: e.x, gain: 1, rate: a ? 1.25 : 0.9, gap: 20 });
          snd.play('knock', { x: e.x, gain: 0.7, rate: a ? 1.35 : 1, gap: 20 });
        }
        if (a) {
          this.actors.get(a.id)?.hit(e.x, e.y, Math.sign(a.x - e.x) || 1, 0.7, D.juice, 0.16);
          this.bridge?.pluck(a.id, fx.f(2, 4) * (fx.chance(0.5) ? 1 : -1));
          bits.burst(p, 0.55, '#fff0c8', 0.18);
          bits.crumbs(p, 6, ['#dba05e', '#fff0c8'], 0.8, 0.035);
          if (fx.chance(0.6)) this.beside(a, a.x - e.x, label('pan').toUpperCase(), 40);
          snd.say('dukke', 'ouch', e.x, 0.45);
          this.hold(0.03);
        } else {
          this.bridge?.jolt(1.6 * e.k, e.x);
          if (this.bridge) this.splats.put(e.x, e.y, e.z + 0.06, 0.34, D.juice, false, 8, 0.4, this.bridge.group);
        }
        eye.bang(0.12);
        this.buzz(12);
        break;
      }
      case 'duck': {
        const a = at(e.id);
        if (!a) return;
        snd.play('whoosh', { x: a.x, gain: 0.5, rate: 1.4 });
        if (fx.chance(0.6)) snd.say(a.kind, 'wow', a.x, 0.7);
        break;
      }
      case 'haul': {
        const a = at(e.id),
          b = wd.actors.find((o) => o.kind === 'snorre');
        if (!a) return;
        snd.play('creak', { x: a.x, gain: 0.8, rate: 1.2, gap: 0 });
        snd.make('down', { x: a.x, gain: 0.22, gap: 200 });
        if (b) snd.say(b.kind, fx.chance(0.5) ? 'laugh' : 'tease', b.x, 0.7);
        this.look(v.set(a.x, a.y, a.z), 1.2);
        break;
      }
      case 'tangle': {
        const a = at(e.id);
        if (!a) return;
        const p = V(a.x, a.y, a.z + 0.4);
        this.bridge?.jolt(4, a.x);
        snd.make('boing', { gain: 1 });
        snd.make('down', { x: a.x, gain: 0.5, gap: 0 });
        snd.play('creak', { x: a.x, gain: 1, rate: 0.75, delay: 0.25, gap: 0 });
        snd.say(a.kind, 'fall', a.x, 1);
        snd.make('crowdlaugh', { gain: 0.8, delay: 0.35, gap: 0 });
        bits.stars(p, 12, 6, 0.16, PARTY);
        bits.dashes(p, 9, '#fff4d0', 0.8, 9);
        stage.please(0.8);
        eye.bang(0.5);
        this.lines(0.7, p);
        this.look(p, 1.4);
        this.drag(0.3, 0.5);
        this.buzz(70);
        break;
      }
      case 'climb': {
        const a = at(e.id);
        if (!a) return;
        snd.play('creak', { x: a.x, gain: 0.9, rate: 0.9, gap: 0 });
        snd.play('creak', { x: a.x, gain: 0.8, rate: 1.1, delay: 0.45, gap: 0 });
        snd.say(a.kind, 'boo', a.x, 0.8);
        break;
      }
      case 'peek': {
        const a = at(e.id);
        if (!a) return;
        snd.make('pop', { x: a.x, gain: 0.55, rate: 1.15, gap: 60 });
        if (fx.chance(0.6)) snd.say(a.kind, fx.pick(['wow', 'laugh', 'yay'] as const), a.x, 0.5, a.kind === 'prikk');
        break;
      }
      case 'burp': {
        const a = at(e.id);
        if (!a) return;
        const hot = a.plot?.now === 'breathe' && a.plot.over;
        snd.burp(a.kind, 'burp', { gain: 1.1, rate: hot ? 0.86 : 1 });
        snd.play('breach', { gain: 0.4, rate: 0.6 });
        if (hot) snd.make('bang', { gain: 0.6, rate: 0.6, gap: 0 });
        eye.bang(1);
        this.lines(1.6, v.set(a.x, a.y, a.z));
        this.shakeSet(1.2);
        this.buzz(120);
        const m = V(a.x, a.y - 0.15, a.z + a.rx);
        if (hot) {
          // Straight at the plate.
          stage.lights.flare(m, 4, '#ff9a4a', 1, 0.8);
          for (let i = 0; i < 60; i++) {
            const T = fx.f(0.34, 0.5);
            bits.add(
              K.flame,
              m.x + fx.f(-0.25, 0.25),
              m.y + fx.f(-0.15, 0.15),
              m.z,
              (wd.buns.x + fx.f(-0.5, 0.5) - m.x) / T,
              (PLATE.y + fx.f(0, 0.6) - m.y) / T,
              (PLATE.z - m.z) / T,
              fx.f(0.26, 0.5),
              T + 0.06,
              '#ffffff',
              { grow: 1.3, spin: fx.f(-3, 3), delay: fx.f(0.45) },
            );
          }
          snd.make('sizzle', { gain: 1, delay: 0.1, gap: 0 });
          this.word(v.set(a.x, a.y + 1.9, a.z), 'BØØØRP!', 14);
          break;
        }
        for (let i = 0; i < 5; i++)
          bits.add(6, m.x, m.y, m.z + i * 0.5, 0, -0.6, 7, 0.8 + i * 0.45, 0.65, '#c8ff8a', {
            alpha: 0.75,
            grow: 0.25,
            delay: i * 0.1,
          });
        for (let i = 0; i < 26; i++)
          bits.add(
            2,
            m.x + fx.f(-0.3, 0.3),
            m.y + fx.f(-0.2, 0.2),
            m.z,
            fx.f(-3, 3),
            fx.f(-3.4, 1),
            fx.f(3, 8),
            fx.f(0.25, 0.5),
            fx.f(0.8, 1.4),
            fx.pick(['#b8e06a', '#d8f09a', '#98c850']),
            { drag: 1.6, grow: 2.0, spin: fx.f(-1, 1), delay: fx.f(0.5) },
          );
        snd.make('crowdlaugh', { gain: 0.7, delay: 1.1, gap: 900 });
        this.word(v.set(a.x, a.y + 1.9, a.z), 'BØØØRP!', 80);
        break;
      }
      case 'laugh': {
        const a = at(e.id);
        if (!a || a.y > 9) return;
        snd.say(a.kind, 'laugh', a.x, 0.6, a.small);
        if (fx.chance(0.55)) this.talk(a, 'laugh');
        break;
      }
      case 'gag': {
        const a = at(e.id);
        if (!a || a.y > 9 || this.jokes.gag(a)) return;
        if (e.gag === 'tease' || e.gag === 'butt') {
          snd.say(a.kind, 'tease', a.x, 0.55, a.small);
          if (fx.chance(0.6)) this.talk(a, 'tease');
        } else if (e.gag === 'wave' && fx.chance(0.5)) snd.say(a.kind, 'yay', a.x, 0.4, a.small);
        else if (e.gag === 'puff') snd.make('gulp', { x: a.x, gain: 0.55, rate: 1.4 });
        else if (e.gag === 'swell') snd.make('inflate', { x: a.x, gain: 0.4, rate: fx.f(0.95, 1.1) });
        else if (e.gag === 'crank') {
          // (The tune is as long as the crank goes round; to see who knocked there is no time for one.)
          if (a.gagT > 0.35) snd.make('crank', { x: a.x, gain: 0.6, rate: 0.6 / a.gagT });
        } else if (e.gag === 'boo') {
          snd.make('boing', { x: a.x, gain: 0.8, rate: 1.1, gap: 0 });
          snd.say(a.kind, 'boo', a.x, 0.9);
          bits.stars(v.set(a.x, a.y + a.ry * 2, a.z + 0.3), 6, 4.5, 0.13, PARTY);
          bits.dashes(v, 8, '#fff4d0', 0.5, 7);
          this.beside(a, -a.x, shout('boo'), 300);
          if (a.stroll) snd.make('crowdlaugh', { gain: 0.25, delay: 0.3, gap: 4000 });
        } else if (e.gag === 'breath') snd.make('gasp', { x: a.x, gain: 0.7, rate: 0.75 / a.gagT });
        else if (e.gag === 'sing') this.look(v.set(a.x, a.y + 1, a.z), 1.2);
        else if (e.gag === 'blow') {
          snd.make('gulp', { x: a.x, gain: 0.7, rate: 1.5 });
          snd.play('whoosh', { x: a.x, gain: 1, rate: 0.85, delay: 0.3, gap: 0 });
        } else if (e.gag === 'nap') snd.say(a.kind === 'klump' ? 'klump' : a.kind, 'snore', a.x, 0.7);
        else if (e.gag === 'yum') snd.make('munch', { gain: 0.9 });
        break;
      }
      case 'loot': {
        const a = at(e.id);
        if (a?.loot) this.jokes.loot(e, a, wd.mode);
        break;
      }
      case 'ruse': {
        const a = at(e.id);
        if (a) this.jokes.ruse(e, a, stage.set?.name ?? 'natt');
        break;
      }
      case 'show':
        if (e.on) {
          snd.make('fanfare', { gain: 0.8 });
          snd.make('cheer', { gain: 0.8, delay: 0.25, gap: 0 });
          snd.make('cymbal', { gain: 0.6, delay: 0.36 });
          stage.please(1.2);
          this.flash = 0.18;
          this.lines(1.4);
          eye.bang(0.35);
          this.cannons(46);
          this.drag(0.3, 0.35);
          this.buzz(80);
        } else {
          // The last chord: paper from both sides, and the house gets to its feet.
          snd.make('grand', { gain: 0.7 });
          snd.make('cymbal', { gain: 0.5, delay: 0.05 });
          snd.make('cheer', { gain: 0.8, delay: 0.2, gap: 0 });
          stage.please(1.5);
          this.cannons(54);
          bits.rain(90);
          this.clapT = 2.4;
          this.buzz(50);
        }
        break;
      case 'clear':
        snd.make('grand', { gain: 0.75, delay: 0.1 });
        snd.make('cheer', { gain: 0.9, delay: 0.2, gap: 0 });
        this.cannons(60);
        bits.rain(130);
        stage.please(1.5);
        this.clapT = 3.4;
        break;
      case 'over':
        snd.play('lose', { gain: 0.9, delay: 0.25 });
        snd.make('aww', { gain: 0.9, gap: 0 });
        snd.make('crowdlaugh', { gain: 0.25, delay: 1.2 });
        this.drag(0.7, 0.3);
        for (const a of wd.actors) if (fx.chance(0.6)) snd.say(a.kind, 'laugh', a.x, 0.6);
        break;
      // Lusken: dark all over, bare, after the buns, shot at to no avail, and one that was nobody.
      case 'shade': {
        const a = at(e.id);
        if (!a) return;
        this.umbra?.gather(a, bits);
        snd.make('poof', { x: a.x, gain: 0.7, rate: 0.62, gap: 0 });
        snd.play('whoosh', { x: a.x, gain: 0.6, rate: 0.6 });
        snd.say(a.kind, 'laugh', a.x, 0.9);
        break;
      }
      case 'bare': {
        const a = at(e.id),
          p = V(e.x, e.y, e.z);
        this.umbra?.burst(e.x, e.y, e.z, bits);
        stage.lights.flare(p, 2.6, '#d8ccff', 0.55, 0.4);
        snd.play('burst', { x: e.x, gain: 0.9 });
        snd.make('pop', { x: e.x, gain: 0.9, rate: 0.7, gap: 0 });
        if (a) snd.say(a.kind, 'wow', a.x, 1);
        snd.make('crowdlaugh', { gain: 0.4, delay: 0.3, gap: 1500 });
        this.hold(0.06);
        eye.bang(0.35);
        this.look(p, 1.2);
        stage.please(0.3);
        this.drag(0.22, 0.5);
        this.buzz(30);
        break;
      }
      case 'prowl': {
        const a = at(e.id);
        if (a) snd.say(a.kind, 'tease', a.x, 0.8);
        snd.make('ooh', { gain: 0.55, gap: 0 });
        break;
      }
      case 'through': {
        this.umbra?.ripple(e.id, e.x, e.y);
        const p = v.set(e.x, e.y, e.z + 0.3);
        bits.puff(p, 5, SMOKE, 0.26, 1.8, { life: 0.5 });
        bits.ring(p, 0.85, '#8f7be0', 0.3, 0.7);
        snd.play('whoosh', { x: e.x, gain: 0.6, rate: 1.5 });
        if (e.id) snd.say('lusken', 'laugh', e.x, 0.7);
        break;
      }
      case 'fake':
        this.umbra?.fake(e.x, e.y, e.z, bits);
        snd.make('poof', { x: e.x, gain: 0.6, rate: 0.85, gap: 0 });
        break;
      case 'act':
        break;
    }
  }
  /** The threads of a doll go, all at once. */
  private snip(e: Extract<Ev, { t: 'cut' }>, wd: World): void {
    const { bits, snd } = this,
      a = wd.find(e.ids[0]!)!,
      p = V(e.x, e.y, e.z + 0.15),
      D = DISH[e.food],
      vw = this.actors.get(a.id);
    this.bridge?.snap(a.id, e.y, Math.sign(e.x) || 1);
    vw?.cut(clamp(e.y - a.y - knot(a), 0.12, 0.8), new THREE.Color('#fff1d6'), 0.022);
    bits.splash(p, d.set(0, 0.3, 0.8), 9, D.juice, 0.9);
    bits.burst(p, 0.66, '#ffe98a', 0.2);
    bits.dashes(p, 8, '#fff4d0', 0.5, 8);
    bits.stars(p, 4, 4, 0.12);
    snd.play('twang', { x: e.x, gain: 1, rate: 1.45 });
    snd.play('twang', { x: e.x, gain: 0.6, rate: 1.75, delay: 0.05, gap: 0 });
    snd.play('squish', { x: e.x, gain: 0.4 });
    snd.say(a.kind, 'wow', a.x, 0.7);
    const b = wd.actors.find((o) => o.kind === 'snorre' && !o.ko);
    if (b) snd.say(b.kind, 'ouch', b.x, 0.8);
    this.drag(0.22, 0.5);
    this.hold(0.04);
    this.eye.bang(0.2);
    this.look(p);
    this.stage.please(0.3);
    this.buzz(20);
  }
  private thing(e: Extract<Ev, { t: 'thing' }>, wd: World): void {
    const { bits, snd, eye } = this,
      vw = this.things.get(e.id),
      th = vw?.th ?? wd.things.find((q) => q.id === e.id),
      p = V(e.x, e.y, e.z); // one that has just burst is known here only
    if (e.what === 'hit' && !th) {
      snd.make('boing', { x: e.x, gain: 0.7 });
      this.actors.get(e.id)?.bounceUmbrella('#ffffff');
      return;
    }
    if (!th) return;
    vw?.hit(e.x);
    if (e.what === 'hit') {
      bits.splash(p, d.set(0, 0.3, 0.8), 10, DISH.tomat.juice, 0.9);
      this.eye.bang(0.12);
      if (th.kind === 'sekk') {
        snd.play('thud', { x: e.x, gain: 0.8 });
        snd.play('creak', { x: e.x, gain: 0.7 });
        snd.make('down', { x: e.x, gain: 0.25, gap: 200 });
      }
      if (th.kind === 'pinata') {
        snd.play('squish', { x: e.x, gain: 0.7 });
        bits.confetti(p, d.set(0, 0.6, 0.6), 12, 4, 0.9);
        snd.play('harp', { gain: 0.5, take: 3 - Math.max(0, th.hp) });
      }
      if (th.kind === 'gong') snd.play('metal', { x: e.x, gain: 0.6 });
    }
    if (e.what === 'land') {
      const k = e.k ?? 1;
      if (k > 0.15) bits.dust(p, 0.3, Math.round(1 + 4 * k), 0.12 + 0.12 * k, 1 + 2.4 * k);
      if (th.kind === 'sekk') {
        snd.play('breach', { x: e.x, gain: 0.9 * k });
        eye.bang(0.4 * k);
        if (k > 0.5) bits.crumbs(p, 18, ['#e8cf96', '#d9b873'], 1, 0.045);
      } else if (th.kind === 'lue') snd.play('thud', { x: e.x, gain: 0.2 });
      else {
        // (A saucepan rattles: every time a little less.)
        snd.play('clank', { x: e.x, gain: 0.15 + 0.7 * k, gap: 40 });
        snd.play('metal', { x: e.x, gain: 0.4 * k, gap: 40 });
      }
    }
    if (e.what === 'break') {
      bits.sweets(p, 26);
      this.stage.lights.flare(p, 2.6, '#fff0c0', 0.6, 0.4);
      bits.confetti(p, d.set(0, 0.7, 0.4), 60, 8, 1);
      bits.stars(p, 8, 5, 0.15, PARTY);
      snd.make('bang', { x: e.x, gain: 0.6, rate: 1.3 });
      snd.play('record', { gain: 0.7 });
      snd.make('cheer', { gain: 0.6, gap: 0 });
      this.stage.please(0.9);
      eye.bang(0.35);
      this.hold(0.06);
    }
  }
  /** Paper from both wings. */
  cannons(n: number): void {
    for (const s of [1, -1]) {
      v.set(s * 3.1, 0.4, 1.6);
      this.stage.lights.flare(v, 2.6, '#fff0c8', 0.7, 0.32);
      this.bits.confetti(v, d.set(-s * 0.45, 1.05, -0.05), n, 15, 0.32);
      this.bits.puff(v, 6, '#fff0e0', 0.3, 2);
    }
    this.snd.make('bang', { gain: 0.5, rate: 1.5, gap: 0 });
  }
  private shakeSet(k: number): void {
    for (const f of this.stage.set?.flats ?? []) {
      f.tip.kick(fx.f(0.5, 1.4) * k);
      f.turn.kick(fx.f(-0.6, 0.6) * k);
    }
    this.stage.curtain.hit(3, 5, k * 0.6);
    this.stage.curtain.hit(-3, 5, k * 0.6);
  }
  private kingFalls(a: Actor): void {
    this.drag(1.0, 0.28);
    this.eye.bang(1);
    this.flash = 0.2;
    this.lines(1.6, v.set(a.x, a.y, a.z));
    this.stage.please(1.5);
    this.clapT = 3;
    const p = V(a.x, a.y, a.z + 0.6);
    this.stage.lights.flare(p, 5.5, '#ffe08a', 1, 0.95);
    this.bits.stars(p, 22, 8, 0.2, PARTY);
    this.bits.sparks(p, 40, '#ffe08a', 10, 0.06);
    this.bits.ring(p, 4, '#ffe6b0', 0.6, 1);
    this.snd.make('roll', { gain: 0.5 });
    this.snd.make('cheer', { gain: 1, delay: 0.4, gap: 0 });
    const [x, y] = this.onScreen(v.set(a.x, a.y + 1.8, a.z));
    this.pop.score(x, y, 0, beaten(a.kind), 3);
    this.buzz(200);
  }

  private addShot(id: number, food: Food): void {
    const m = flyMesh(food, id);
    m.position.copy(this.sling.pouchAt);
    this.scene.add(m);
    const tail = new Smear(DISH[food].juice, large(food) ? 0.4 : has(food, 'cherry') ? 0.13 : 0.22);
    this.scene.add(tail.mesh);
    this.shots.set(id, { m, food, age: 0, seen: [0, 0], tail });
  }

  // ------------------------------------------------------------ every frame

  /** `dt` is real time, `wdt` the time that passed in the world. */
  update(dt: number, wdt: number, wd: World, aim: { pull: number; on: boolean; x: number; y: number }): void {
    this.time += dt;
    shared.uTime.value = this.time;
    const { s, stage, bits, snd } = this;
    const eye = this.eye.cam.position;
    wd.eye.x = eye.x;
    wd.eye.y = eye.y;
    wd.eye.z = eye.z;
    wd.scenery = wd.lobby ? null : this.scenery;
    const party = (stage.party = damp(stage.party, wd.show > 0 ? 1 : 0, 6, dt));
    stage.applause = wd.show > 0 ? clamp(wd.show / SHOW) : wd.applause;
    s.party = party;
    s.mode = wd.mode;
    s.prey = this.sight.to;
    this.under.clear();
    for (const a of wd.actors) if (a.under) this.under.add(a.under);
    s.under = this.under;
    s.time = this.time;
    s.plate.x = wd.buns.x;
    s.real = dt;
    s.heed = Math.max(0, s.heed - dt);
    s.aimX = wd.aim.x;
    s.aimY = wd.aim.y;
    const first = wd.shots[0];
    s.shot = first ? v.set(first.x, first.y, first.z).clone() : null;
    // ---- people
    const seen = new Set<Rope>();
    for (const a of wd.actors) {
      let vw = this.actors.get(a.id);
      if (!vw) {
        if (a.id < 0) continue;
        vw = new ActorView(a, this.scene, stage.set?.name ?? 'natt', pick(a, this.actors.values()));
        this.actors.set(a.id, vw);
      }
      vw.update(wdt, s);
      if (vw.tap && (a.phase === 'creep' || a.sly)) snd.make('tip', { x: a.x, gain: 0.42, gap: 60 });
      else if (vw.tap && a.kind === 'eskil') snd.play('wood', { x: a.x, gain: 0.13, rate: 1.5, gap: 90 });
      else if (vw.tap) snd.play('thud', { x: a.x, gain: 0.16, rate: 1.3, gap: 90 });
      if (a.rope && !a.doll && (a.phase === 'hang' || a.phase === 'swoop')) {
        const R = a.rope,
          up = a.boss ? 0 : (a.kind === 'gele' ? 0.05 : a.kind === 'pysen' ? 0.6 : 0.42) * a.size + a.ry;
        let rv = this.ropes.get(R);
        if (!seen.has(R)) {
          seen.add(R);
          if (!rv) {
            const thin = dummy(a); // (a bit of string is enough for cardboard)
            rv = new RopeView(
              a.boss ? '#e8b04a' : thin ? '#fff6e0' : HEMP[a.id % HEMP.length],
              a.boss ? 0.085 : thin ? 0.02 : a.kind === 'prikk' ? 0.036 : 0.05,
              air(a.z),
            );
            this.ropes.set(R, rv);
            this.scene.add(rv.mesh);
            if (a.boss) {
              rv.twin = new RopeView('#e8b04a', 0.085, air(a.z));
              this.scene.add(rv.twin.mesh);
            }
          }
        }
        const sn = Math.sin(R.th),
          cs = Math.cos(R.th);
        if (a.boss && a.gag === 'swing' && Math.sign(R.om) !== this.sway && Math.abs(R.th) > 0.05) {
          this.sway = Math.sign(R.om);
          this.snd.play('creak', { x: a.x, gain: 0.8, rate: 0.8, gap: 0 });
          this.snd.play('whoosh', { x: a.x, gain: 0.25 + Math.abs(R.th), rate: 0.7, gap: 0 });
        }
        if (a.boss) {
          for (const [q, sd] of [
            [rv!, 1],
            [rv!.twin!, -1],
          ] as const) {
            const ox = sd * 1.52 * a.size,
              oy = -1.3 * a.size;
            q.set(
              v.set(R.ax + ox * 0.96, TOP + 2.5, a.z),
              V(a.x + cs * ox - sn * oy, a.y + sn * ox + cs * oy, a.z + 0.05),
              wdt,
              26,
            );
          }
        } else {
          const end = up - 0.3 * a.size,
            low = rv!.mesh.userData.low as number | undefined,
            y = a.y + cs * end;
          if (
            low === undefined ||
            y < low ||
            (rv!.mesh.userData.by as number) === a.id ||
            !this.actors.has(rv!.mesh.userData.by as number)
          ) {
            rv!.mesh.userData.low = y;
            rv!.mesh.userData.by = a.id;
            rv!.set(
              v.set(R.ax, TOP + 2.2, a.z - 0.03),
              V(a.x - sn * end, y, a.z - 0.03),
              wdt,
              8 * MASS[a.kind] ** 0.6,
              wd.wind * 5,
            );
          }
        }
      }
    }
    for (const [R, rv] of this.ropes)
      if (!seen.has(R)) {
        // (Whoever is knocked off tugs at it before letting go.)
        const by = wd.actors.find((a) => a.id === (rv.mesh.userData.by as number));
        rv.letGo(3.4, by && by.phase === 'fall' ? by.vx * 0.7 : 0);
        this.oldRopes.push(rv);
        if (rv.twin) {
          rv.twin.letGo();
          this.oldRopes.push(rv.twin);
          rv.twin = null;
        }
        this.ropes.delete(R);
        this.snd.play('creak', { gain: 0.25, gap: 200 });
      }
    this.oldRopes = this.oldRopes.filter((q) => {
      q.update(wdt);
      if (q.gone) q.dispose();
      return !q.gone;
    });
    for (const [id, vw] of this.actors)
      if (id > 0 && !wd.find(id)) {
        vw.dispose();
        this.actors.delete(id);
      }
    if (!this.bridge && wd.actors.some((a) => a.kind === 'snorre' && !a.ko)) this.bridge = new BridgeView(this.scene);
    if (this.bridge) {
      this.bridge.update(wdt, wd, this.actors);
      s.hands = this.bridge.hands;
      s.busy = this.bridge.busy;
    }
    const lu = wd.actors.find((a) => a.kind === 'lusken');
    if (lu && !this.umbra) this.umbra = new UmbraView(this.scene, wd, lu.size);
    if (this.umbra) {
      this.umbra.update(wdt, wd, lu, lu && this.actors.get(lu.id), s);
      stage.lights.gutter = this.umbra.gutter;
    }
    this.shades.update(wd.actors, wd.things, this.actors);
    // ---- food on its way
    for (const q of wd.shots) {
      let sv = this.shots.get(q.id);
      if (!sv) {
        this.addShot(q.id, q.food);
        sv = this.shots.get(q.id)!;
        sv.m.scale.multiplyScalar(q.r / FOOD[q.food].r);
      }
      sv.age += wdt;
      const m = sv.m;
      v.set(q.x, q.y, q.z);
      const k = clamp(sv.age / 0.07);
      if (k < 1) v.lerp(this.sling.pouchAt, (1 - k) * 0.6);
      m.position.copy(v);
      sv.tail.update(m.position, this.eye.cam.position, wdt);
      const c = this.eye.cam.position,
        s16 = 16 / (c.z - v.z),
        at: [number, number] = [(v.x - c.x) * s16, (v.y - c.y) * s16],
        dx = at[0] - sv.seen[0],
        dy = at[1] - sv.seen[1];
      if (sv.age > wdt * 1.5 && Math.hypot(dx, dy) > 1e-3 && q.food === 'rakett') m.rotation.z = Math.atan2(-dx, dy);
      sv.seen = at;
      if (q.food === 'rakett') {
        bits.sparks(m.position, 1.6, '#ffd27a', 1.6, 0.05, 2);
        bits.sparks(m.position, 0.6, fx.pick(PARTY), 1.6, 0.05, 2);
      } else {
        if (q.food === 'gull') {
          bits.sparks(m.position, 1.2, '#ffe27a', 1.4, 0.05, 2);
          if (fx.chance(wdt * 22)) bits.stars(m.position, 1, 1.2, 0.1, GOLD);
        }
        m.rotation.z -= wdt * (large(q.food) ? 9 : FLAT.has(q.food) ? 7 : 13) * (q.vx < 0 ? -1 : 1);
        const J = DISH[q.food].juice;
        // (Three trails of fire side by side would hide what is in front of them.)
        if (fx.chance(wdt * (q.food === 'salsa' ? 15 : 40)))
          bits.add(
            has(q.food, 'chili') ? 10 : 0,
            v.x + fx.f(-0.08, 0.08),
            v.y + fx.f(-0.08, 0.08),
            v.z,
            q.vx * 0.12,
            q.vy * 0.12,
            q.vz * 0.1,
            fx.f(0.03, 0.06) * (has(q.food, 'chili') ? 3 : large(q.food) ? 1.7 : 1),
            0.45,
            J,
            { fall: 8 },
          );
      }
    }
    for (const [id, sv] of this.shots)
      if (!wd.shots.some((q) => q.id === id)) {
        sv.m.removeFromParent();
        sv.tail.dispose();
        this.shots.delete(id);
      }
    // ---- what is thrown back
    for (const f of this.flings) {
      f.t += dt / 0.55;
      const k = clamp(f.t);
      v.copy(this.eye.cam.position);
      v.z -= 1.2;
      v.y -= 0.2;
      f.m.position.lerpVectors(f.from, v, k ** 1.5);
      f.m.position.y += Math.sin(k * Math.PI) * 0.9;
      f.m.rotation.z += dt * 12;
      if (k >= 1) {
        f.m.removeFromParent();
        const { juice, crumbs } = DISH[f.food];
        this.lens.throwAt(fx.f(0.32, 0.68), fx.f(0.3, 0.5), 0.34, juice, 4.6, crumbs?.[0] ?? '#ffd98a');
        this.snd.play('splat', { gain: 1.2, rate: 0.8 });
        this.eye.bang(0.6);
        this.buzz(50);
        this.onInk?.();
        this.snd.make('crowdlaugh', { gain: 0.5, delay: 0.15, gap: 900 });
      }
    }
    this.flings = this.flings.filter((f) => f.t < 1);
    // ---- what somebody throws into his own mouth
    for (const b of this.bites) {
      b.t += wdt / 0.55;
      const k = clamp(b.t),
        side = Math.sign(-b.a.x) || 1;
      b.m.position.set(
        lerp(b.a.x + side * b.a.rx * 1.35, b.a.x, k),
        lerp(b.a.y + 0.2, b.a.y - 0.12, k) + 2.1 * k * (1 - k) * 1.6,
        b.a.z + b.a.rx + 0.15,
      );
      b.m.rotation.z += wdt * 11;
      if (k >= 1) {
        b.m.removeFromParent();
        drop(b.m.material as THREE.Material);
        if (!b.a.ko) {
          snd.make('munch', { x: b.a.x, gain: 0.8, gap: 0 });
          snd.make('sizzle', { x: b.a.x, gain: 0.7, delay: 0.12, gap: 0 });
          bits.flame(b.m.position, 12, 0.3);
          stage.lights.flare(b.m.position, 2.4, '#ff9a4a', 0.8, 0.6);
        }
      }
    }
    this.bites = this.bites.filter((b) => b.t < 1);
    // It has to get out somewhere.
    for (const a of wd.actors)
      if (a.plot?.now === 'breathe' && a.plot.over && !a.ko && fx.chance(wdt * 26)) {
        const side = fx.chance(0.5) ? 1 : -1;
        bits.puff(v.set(a.x + side * a.rx * 0.95, a.y + a.ry * 0.5, a.z + 0.2), 1, '#8a7480', 0.2, 0.6, {
          up: 2.2,
          life: 0.6,
        });
        if (fx.chance(0.4)) bits.flame(v, 1, 0.2);
      }
    // ---- things
    for (const q of wd.things) {
      let tv = this.things.get(q.id);
      if (!tv) {
        tv = new ThingView(q, this.scene);
        this.things.set(q.id, tv);
      }
      if (tv.lever) tv.lever.ready = wd.lever;
      tv.update(wdt, party);
    }
    for (const [id, tv] of this.things)
      if (!wd.things.some((q) => q.id === id)) {
        tv.dispose();
        this.things.delete(id);
      }
    let near = 0;
    for (const a of wd.actors)
      if (
        !a.ko &&
        (a.phase === 'run' || a.phase === 'grab' || a.phase === 'dive' || a.phase === 'hop' || a.phase === 'eat')
      )
        near = Math.max(near, 1 - clamp(Math.hypot(a.x - wd.buns.x, a.z - PLATE.z) / 3.5) + 0.3);
      // (They know what has become of the one it has on its head.)
      else if (a.phase === 'prance' && !a.ko) near = Math.max(near, 0.95 - clamp(Math.abs(a.x - wd.buns.x) / 2.2));
      else if (a.phase === 'swoop' && !a.plot?.over) near = 1;
      else if (a.phase === 'creep' || (a.phase === 'swoon' && a.y < 1.2))
        near = Math.max(near, 0.9 - clamp(Math.hypot(a.x - wd.buns.x, a.z - PLATE.z) / 2.6));
      else if (a.phase === 'stroll' && !a.ko && a.stroll!.leg > 1)
        near = Math.max(near, 1 - clamp(Math.hypot(a.x - wd.buns.x, a.z - PLATE.z) / 3));
      else if (a.boss && a.gag === 'swing' && !a.ko) near = Math.max(near, clamp(Math.abs(a.rope?.th ?? 0) * 2.2));
      else if (a.doll && !a.ko && (a.doll.job === 'down' || a.doll.job === 'take'))
        near = Math.max(near, clamp(1.6 - a.y * 0.4));
    if (this.umbra) near = Math.max(near, this.umbra.gutter);
    this.plate.set(Math.max(0, wd.plate - this.plate.coming));
    const shut = ease.io(1 - clamp((stage.curtain.open.x - 0.22) / 0.4)),
      there = wd.gig ? wd.twistsFor(1) : NONE,
      { tray } = this;
    this.doors.update(wdt, there.includes('hatch'));
    tray.x += clamp(wd.buns.x - tray.x, -4 * dt, 4 * dt);
    tray.y = this.belt.update(dt, there.includes('belt'), tray.x) * (1 - shut);
    if (stage.set) stage.set.heel = wd.heel;
    this.eye.heel = damp(this.eye.heel, wd.heel, 6, dt);
    this.plate.update(
      wdt,
      bits,
      clamp(near),
      shut,
      stage.lights.dark > 0,
      wd.wind + 0.8 * stage.lights.gutter * Math.sin(this.time * 19),
      Puppet.light,
      tray,
      wd.heel,
    );
    stage.lights.candle.copy(this.plate.flame);
    this.hatches.update(wdt);
    this.hooks.update(wdt);
    let low: Actor | null = null;
    for (const a of wd.actors)
      if ((a.phase === 'hang' || a.phase === 'float') && a.z > -2.6 && a.y - a.foot < 2.1 && (!low || a.y < low.y))
        low = a;
    stage.danger(low ? v.set(low.x, 0, low.z + 0.1) : null, low ? 0.75 : 0);
    // A king taking a deep breath draws everything loose toward him.
    for (const a of wd.actors)
      if (a.gag === 'inhale')
        for (let i = 0; i < 2; i++) {
          const an = fx.f(6.28),
            rr = fx.f(2.4, 3.6),
            px = a.x + Math.cos(an) * rr,
            py = a.y + Math.sin(an) * rr,
            q = 1 / 0.45;
          bits.add(3, px, py, a.z + 2, (a.x - px) * q, (a.y - 0.2 - py) * q, -1.2 * q, 0.035, 0.42, '#e8f4ff', {
            alpha: 0.6,
          });
        }
    // ---- the diva
    const diva = wd.actors.find((a) => a.gag === 'sing' && !a.ko && a.frozen <= 0);
    snd.sing(diva ? 1 : 0, diva?.x ?? 0, diva ? (diva.id % 2 ? 1 : 0.84) : 1);
    // ---- the people behind: they talk while they wait, and less when it is dark or somebody big is there
    snd.house(wd.lobby ? 0.45 : wd.dark || wd.state === 'over' || wd.actors.some((a) => a.boss && !a.ko) ? 0.4 : 1);
    // ---- nothing weighs anything
    const light = (s.light = damp(s.light ?? 0, wd.moon ? 1 : 0, 2.5, dt));
    Puppet.light = light > 0.01 ? light : 0;
    bits.weight = 1 - 0.86 * light;
    stage.lights.moon = light;
    if (light > 0.3 && !this.soft && (this.floats -= wdt) < 0) {
      this.floats = fx.f(0.2, 0.55);
      const r = fx.f(0.05, 0.13);
      bits.add(
        fx.chance(0.3) ? K.star : K.ring,
        fx.f(-3, 3),
        fx.f(-0.2, 3.5),
        fx.f(-3.2, 0.6),
        fx.f(-0.12, 0.12),
        fx.f(0.35, 0.7),
        0,
        r,
        fx.f(4, 7),
        fx.pick(['#d8e4ff', '#fff0b8', '#c9b8ff']),
        { grow: 1, alpha: 0.75, spin: fx.f(-0.6, 0.6) },
      );
    }
    // ---- the weather
    const bad = !wd.lobby && wd.act.twist.includes('storm') && wd.state === 'play',
      W = wd.lobby ? 0 : wd.wind;
    this.storm.calm = this.soft;
    stage.lights.storm = damp(stage.lights.storm, bad ? 1 : 0, 3, dt);
    this.storm.update(wdt, bad, W);
    if (stage.set) stage.set.wind = W;
    Puppet.wind = W;
    this.snd.blow(Math.abs(W) < 0.02 && !bad ? 0 : 0.16 + 0.84 * Math.abs(W));
    if (Math.abs(W) > 0.2 && (this.leaves -= wdt * Math.abs(W) * (this.soft ? 4 : 11)) < 0) {
      this.leaves = 1;
      bits.blow(W, 1);
    }
    if (this.storm.wetness > 0.5 && fx.chance(wdt * 22)) {
      const x = fx.f(-2.9, 2.9),
        z = fx.f(-2.6, 1.1);
      for (const s of [1, -1])
        bits.add(0, x, 0.04, z, s * fx.f(0.5, 1.1) + W, fx.f(1.0, 1.8), 0, fx.f(0.018, 0.03), 0.3, '#bfe0ff', {
          fall: 11,
          alpha: 0.8,
        });
    }
    if (this.charged.t > 0) {
      this.charged.t -= wdt;
      const a = wd.find(this.charged.id);
      if (a && a.phase === 'hang')
        for (let i = 0; i < 2; i++) {
          const q = fx.f(6.28),
            rr = a.rx * fx.f(0.8, 1.25);
          bits.add(
            3,
            a.x + Math.cos(q) * rr,
            a.y + a.ry * 0.55 + Math.sin(q) * rr * 0.8,
            a.z + 0.35,
            fx.f(-2, 2),
            fx.f(-2, 2),
            0,
            fx.f(0.03, 0.055),
            0.12,
            '#fff27a',
          );
          this.actors.get(a.id)?.bristle();
        }
    }
    // ---- the player
    this.sling.update(dt, wd, aim.pull, wd.aim.x, wd.aim.y, wd.show, eye);
    this.sight.update(dt, wd, this.sling.pouchAt, aim.on, wd.show > 0 ? 'rakett' : wd.next);
    // A golden one glitters where it lies.
    if (wd.show <= 0 && !wd.lobby && (this.glint -= dt) < 0) {
      this.glint = fx.f(0.16, 0.34);
      const s = this.sling,
        where = [
          ...(wd.next === 'gull' && wd.reload < 0.17 ? [s.pouchAt.clone().setY(s.pouchAt.y + 0.1)] : []),
          ...(wd.after === 'gull' ? [s.trayAt.clone()] : []),
        ];
      for (const p of where) bits.stars(p.add(d.set(fx.f(-0.24, 0.24), fx.f(-0.12, 0.26), 0.2)), 1, 0.5, 0.075, GOLD);
    }
    // ---- the house
    if (party > 0.4) {
      this.cannon -= dt;
      if (this.cannon < 0) {
        this.cannon = 0.5;
        bits.rain(12);
      }
    }
    this.clapT = Math.max(0, this.clapT - dt);
    this.snd.clap(
      clamp(Math.max(stage.cheer * 0.55, party * 0.7, clamp(this.clapT) * 1)) * (wd.state === 'over' ? 0 : 1),
    );
    // A new curtain comes down over the old one, and its edge scatters sparks.
    const edge = stage.curtain.edge;
    if (edge !== null) {
      bits.sparks(
        v.set(fx.f(-3.3, 3.3), edge + 0.1, 2.0),
        3,
        fx.pick(['#fff3c0', '#ffd76a', '#ffffff']),
        3.2,
        0.055,
        9,
      );
      if (fx.chance(0.4)) bits.stars(v.set(fx.f(-3, 3), edge + 0.2, 2.0), 1, 2.2, 0.12);
    }
    bits.update(wdt);
    this.splats.update(wdt);
    this.lens.update(dt);
    stage.update(dt);
    this.eye.calm = Puppet.calm = this.soft;
    this.sinceLit += dt;
    this.eye.aim(aim.on ? clamp(wd.aim.x / 3, -1, 1) : 0, aim.on ? clamp((wd.aim.y - 4.5) / 4, -1, 1) : 0);
    this.eye.update(dt);
    this.shine(dt, wd);
    this.jokes.update(wdt, wd);
    this.fore.update(dt);
    this.pop.tick(dt);
    const u = this.post.u;
    this.flash = Math.max(0, this.flash - dt * 1.4);
    this.kick = damp(this.kick, 0, 7, dt);
    u.uFlash.value = this.soft ? this.flash * 0.3 : this.flash;
    u.uKick.value = this.soft ? 0 : this.kick;
    u.uTime.value = this.time;
    u.uLens.value = this.lens.on;
    this.wiped = Math.max(0, this.wiped - dt);
  }
  /** The follow spot is turned to whoever is after the buns, the king, or the one who is showing off just now. */
  private shine(dt: number, wd: World): void {
    const L = this.stage.lights;
    L.calm = this.soft;
    let best: Actor | null = null,
      top = 0;
    if (!wd.lobby && wd.state === 'play')
      for (const a of wd.actors) {
        if (a.ko || a.id < 0 || a.y > 8.4 || a.y < 0.2 || Math.abs(a.x) > 2.9) continue;
        const after =
          a.phase === 'run' ||
          a.phase === 'grab' ||
          a.phase === 'dive' ||
          a.phase === 'hop' ||
          a.phase === 'land' ||
          a.phase === 'eat' ||
          (a.phase === 'stroll' && a.stroll!.leg > 1) ||
          a.doll?.job === 'down' ||
          a.doll?.job === 'take';
        const k =
          1 +
          (a.bun ? 40 : 0) +
          (after ? 30 - Math.hypot(a.x - wd.buns.x, a.z - PLATE.z) : 0) +
          (a.boss && a.phase !== 'bridge' ? 20 : 0) +
          (a.gag ? 5 : 0) +
          (a.ruse && a.ruse.now !== 'wait' && !dummy(a) ? 12 : 0) +
          (a.gag === 'sing' || a.gag === 'boo' ? 14 : 0) +
          (a.id === this.star ? 4 : 0);
        if (k > top) {
          top = k;
          best = a;
        }
      }
    this.star = best?.id ?? 0;
    if (wd.dark) L.follow(v.set(wd.beam.x, wd.beam.y, 0), wd.beam.r, true);
    else
      L.follow(best ? (this.actors.get(best.id)?.at ?? best) : null, best ? Math.max(best.rx, best.ry) * 1.2 + 0.5 : 0);
    this.r.getDrawingBufferSize(this.px);
    L.update(dt, this.stage.curtain.open.x, this.stage.party, {
      cam: this.eye.cam,
      tan: this.eye.tan,
      w: this.px.x,
      h: this.px.y,
    });
    this.umbra?.round(L);
  }
  /** A finger over the glass. */
  wipe(px: number, py: number, first: boolean): void {
    if (this.lens.wipe(px / this.W, py / this.H, first) && !first && this.wiped <= 0) {
      this.wiped = 0.16;
      this.snd.make('squeak', { gain: 0.4, rate: fx.f(0.85, 1.2) });
    }
  }
  ready(): Promise<unknown> {
    return this.post.ready(this.scene, this.eye.cam);
  }
  /** Whether the card makes several shaders ready at the same time, and lets us go on meanwhile. */
  get many(): boolean {
    return this.r.extensions.has('KHR_parallel_shader_compile');
  }
  /** As small as a stamp and not on the page for as long as the job takes: when only the card is to see it. (Every picture that
   *  is on the page has the browser put the whole page together anew.) */
  async small(job: () => Promise<void>): Promise<void> {
    const { x, y } = this.r.getSize(new THREE.Vector2()),
      { style } = this.r.domElement;
    this.r.setSize(Math.ceil(x / 8), Math.ceil(y / 8), false);
    style.display = 'none';
    try {
      await job();
    } finally {
      style.display = '';
      this.r.setSize(x, y, false);
    }
  }
  /** On a weak phone the shadows are drawn anew every other time (unless `all` is wanted). */
  draw(all = false): void {
    this.r.info.reset();
    const s = this.r.shadowMap;
    s.autoUpdate = !this.q.half;
    if (this.q.half) s.needsUpdate = all || (this.drawn++ & 1) === 0;
    this.post.render(this.scene, this.eye.cam);
  }
  /** When the card is done with all that has been drawn. */
  settled(): Promise<boolean> {
    return settled(this.r.getContext() as WebGL2RenderingContext);
  }
}
