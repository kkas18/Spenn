import { RATE } from './synth';

/** May the microphone be used? `none`: there is none here. `ask`: nobody has been asked yet. `no`: somebody has said no, and
 *  is not to be asked again. */
export type May = 'none' | 'ask' | 'yes' | 'no';

/** What the game hears with: the phone's microphone in the app, the browser's on the web. It is on while somebody
 *  records something, and never otherwise. */
export interface Ear {
  may(): Promise<May>;
  /** Asks whoever owns the phone. */
  ask(): Promise<May>;
  /** Begins to listen. False: it cannot, somebody else has it. */
  on(): Promise<boolean>;
  /** How loud it is right now, 0..1; less than nothing: it has stopped by itself. */
  level(): number;
  /** Stops, lets go of the microphone, and hands over what it has heard: `RATE` samples a second. */
  off(): Promise<Float32Array | null>;
  /** The page of the phone where one can change one's mind (in the app only). */
  settings?(): void;
}

/** A sound file (or what the browser has recorded) as one row of samples, `RATE` a second. */
async function samples(file: ArrayBuffer): Promise<Float32Array> {
  let b: AudioBuffer;
  try {
    b = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(file.slice(0));
  } catch {
    b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(file); // (not every browser goes that low)
  }
  const n = b.numberOfChannels,
    all = Array.from({ length: n }, (_, i) => b.getChannelData(i)),
    k = b.sampleRate / RATE,
    o = new Float32Array(Math.floor(b.length / k));
  for (let i = 0; i < o.length; i++) {
    const from = Math.floor(i * k),
      to = Math.max(from + 1, Math.floor((i + 1) * k));
    for (const c of all) for (let j = from; j < to; j++) o[i]! += c[j]! / ((to - from) * n);
  }
  return o;
}
/** So many samples of 16 bits with what makes a sound file of them in front. */
function wav(raw: Uint8Array, rate: number): ArrayBuffer {
  const b = new Uint8Array(44 + raw.length),
    v = new DataView(b.buffer),
    word = (at: number, s: string): void => {
      for (let i = 0; i < 4; i++) b[at + i] = s.charCodeAt(i);
    };
  word(0, 'RIFF');
  v.setUint32(4, 36 + raw.length, true);
  word(8, 'WAVE');
  word(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  word(36, 'data');
  v.setUint32(40, raw.length, true);
  b.set(raw, 44);
  return b.buffer;
}

/** The part of the app that is about the microphone (android: Mic.java). */
export interface PhoneMic {
  mic(): string;
  micAsk(): void;
  micOn(): boolean;
  micLevel(): number;
  /** 16 bits a sample, 44 100 a second, in base 64. */
  micOff(): string;
  /** Opens the page of the phone's settings where one can change one's mind. */
  micSettings(): void;
}
export class PhoneEar implements Ear {
  constructor(private p: PhoneMic) {}
  may(): Promise<May> {
    return Promise.resolve(this.p.mic() as May);
  }
  ask(): Promise<May> {
    return new Promise((ok) => {
      (window as unknown as { spennMic?: () => void }).spennMic = () => ok(this.p.mic() as May);
      this.p.micAsk();
    });
  }
  on(): Promise<boolean> {
    return Promise.resolve(this.p.micOn());
  }
  level(): number {
    return this.p.micLevel();
  }
  settings(): void {
    this.p.micSettings();
  }
  async off(): Promise<Float32Array | null> {
    const s = atob(this.p.micOff());
    if (s.length < 4) return null;
    const raw = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
    return samples(wav(raw, 44100));
  }
}

export class WebEar implements Ear {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private ctx: AudioContext | null = null;
  private an: AnalyserNode | null = null;
  private some = new Float32Array(1024);
  private bits: Blob[] = [];
  private said: May | null = null;
  async may(): Promise<May> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return 'none';
    try {
      const q = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      return q.state === 'granted' ? 'yes' : q.state === 'denied' ? 'no' : 'ask';
    } catch {
      return this.said ?? 'ask'; // not every browser tells
    }
  }
  /** (What it gets is kept, for `on`: some browsers put the question again each time.) */
  async ask(): Promise<May> {
    this.close();
    this.said = (await this.open()) ? 'yes' : 'no';
    return this.said;
  }
  private async open(): Promise<boolean> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      return true;
    } catch {
      return false;
    }
  }
  private close(): void {
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    void this.ctx?.close();
    this.ctx = this.an = this.rec = null;
  }
  async on(): Promise<boolean> {
    if (this.rec) this.close();
    if (!this.stream?.active && !(await this.open())) return false;
    const c = new AudioContext();
    this.ctx = c;
    this.an = c.createAnalyser();
    this.an.fftSize = 1024;
    c.createMediaStreamSource(this.stream!).connect(this.an);
    this.bits = [];
    this.rec = new MediaRecorder(this.stream!);
    this.rec.ondataavailable = (e) => this.bits.push(e.data);
    this.rec.start();
    return true;
  }
  level(): number {
    if (!this.an || this.rec?.state !== 'recording') return -1;
    this.an.getFloatTimeDomainData(this.some);
    let top = 0;
    for (const x of this.some) top = Math.max(top, Math.abs(x));
    return Math.min(1, top);
  }
  async off(): Promise<Float32Array | null> {
    const r = this.rec;
    if (!r) {
      this.close();
      return null;
    }
    try {
      if (r.state !== 'inactive')
        await new Promise<void>((ok) => {
          r.onstop = () => ok();
          r.stop();
        });
      const b = new Blob(this.bits, { type: r.mimeType });
      return b.size ? await samples(await b.arrayBuffer()) : null;
    } catch {
      return null;
    } finally {
      this.close();
    }
  }
}
