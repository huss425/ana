// Emma's voice and the music. Nothing is fetched, worked out or played until someone asks for sound.
import { moods, type LayerName, type Mood } from './music';
import { voices } from './voices';

const MUSIC = 0.62, UNDER = 0.36; // how loud the music is, and how much of that is left while the voice speaks

export class Sound {
  voice = false; music = false;
  private ctx: AudioContext | null = null;
  private speech!: GainNode; private band!: GainNode; private duck!: GainNode;
  private title = ''; private wanted: Mood = 'flat';
  private clips = new Map<string, Promise<AudioBuffer>>();
  private saying: AudioBufferSourceNode | null = null; private until = 0; private asked = 0;
  private worker: Worker | null = null; private layers = new Map<LayerName, GainNode | null>(); private began = 0;

  /** Must first be called from a click: browsers keep a page silent until then. */
  private open() {
    if (this.ctx) return this.ctx;
    const ctx = this.ctx = new AudioContext();
    this.speech = new GainNode(ctx, { gain: 1 }); this.speech.connect(ctx.destination);
    this.duck = new GainNode(ctx, { gain: 1 }); this.duck.connect(ctx.destination);
    this.band = new GainNode(ctx, { gain: 0 }); this.band.connect(this.duck);
    this.began = ctx.currentTime;
    document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx.suspend() : ctx.resume()); });
    return ctx;
  }

  // ---- voice ----
  setVoice(on: boolean) {
    if (on === this.voice) return;
    this.voice = on;
    if (on) { void this.open().resume(); this.speak(); void this.fetchAll(); } else this.hush();
  }
  /** A new caption is on screen. The same one shown again is not read twice. */
  say(title: string) {
    if (title === this.title) return;
    this.title = title; if (this.voice) this.speak();
  }
  /** Seconds until the caption has been read out, or 0. */
  left() {
    if (!this.voice || this.ctx?.state !== 'running') return 0;
    if (this.asked) return performance.now() - this.asked < 4000 ? voices[this.title]?.[1] ?? 0 : 0; // still loading: do not wait for ever
    return this.saying ? Math.max(0, this.until - this.ctx.currentTime) : 0;
  }
  private clip(title: string) {
    let c = this.clips.get(title);
    if (!c) {
      c = fetch(`${import.meta.env.BASE_URL}voice/${voices[title][0]}.mp3`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(b => this.ctx!.decodeAudioData(b));
      c.catch(() => this.clips.delete(title)); // try again next time
      this.clips.set(title, c);
    }
    return c;
  }
  private async fetchAll() { for (const t of Object.keys(voices)) { if (!this.voice) return; await this.clip(t).catch(() => {}); } }
  private async speak() {
    this.hush(); const title = this.title, ctx = this.ctx!;
    if (!voices[title]) return;
    const mine = this.asked = performance.now();
    const buffer = await this.clip(title).catch(() => null);
    if (this.asked !== mine) return; // another caption has come since
    this.asked = 0; if (!buffer || !this.voice) return;
    const s = this.saying = new AudioBufferSourceNode(ctx, { buffer }), g = new GainNode(ctx, { gain: 1 }), at = ctx.currentTime + 0.25;
    s.connect(g).connect(this.speech); s.start(at); this.until = at + buffer.duration;
    this.duck.gain.setTargetAtTime(UNDER, ctx.currentTime, 0.12);
    s.onended = () => { if (this.saying === s) { this.saying = null; this.duck.gain.setTargetAtTime(1, ctx.currentTime, 0.7); } };
    this.fade = () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); s.stop(ctx.currentTime + 0.2); };
  }
  private fade = () => {};
  private hush() {
    this.asked = 0; if (!this.saying) return;
    this.saying = null; this.fade(); this.duck.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.7);
  }

  // ---- music ----
  setMusic(on: boolean) {
    if (on === this.music) return;
    this.music = on; const ctx = this.open(); if (on) void ctx.resume();
    this.band.gain.setTargetAtTime(on ? MUSIC : 0, ctx.currentTime, on ? 0.5 : 0.15); this.mix();
  }
  mood(m: Mood) { if (m !== this.wanted) { this.wanted = m; this.mix(); } }
  private mix() {
    if (!this.music || !this.ctx) return;
    const now = moods[this.wanted];
    for (const name of Object.keys(now) as LayerName[]) if (!this.layers.has(name)) { this.layers.set(name, null); this.compose(name); }
    for (const [name, gain] of this.layers) gain?.gain.setTargetAtTime(now[name] ?? 0, this.ctx.currentTime, 0.9);
  }
  private compose(name: LayerName) {
    if (!this.worker) {
      this.worker = new Worker(new URL('./music.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<{ name: LayerName; rate: number; channels: Float32Array<ArrayBuffer>[] }>) => {
        const ctx = this.ctx!, { rate, channels } = e.data, buffer = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: rate });
        channels.forEach((c, i) => buffer.copyToChannel(c, i));
        const s = new AudioBufferSourceNode(ctx, { buffer, loop: true }), g = new GainNode(ctx, { gain: 0 });
        s.connect(g).connect(this.band);
        // The first layer opens the tune at its first note. Later ones join in step with it.
        if (![...this.layers.values()].some(Boolean)) this.began = ctx.currentTime + 0.1;
        const at = ctx.currentTime + 0.1; s.start(at, (at - this.began) % buffer.duration);
        this.layers.set(e.data.name, g); this.mix();
      };
    }
    this.worker.postMessage(name);
  }

  /** For tests: what is sounding now. */
  get now() {
    return { state: this.ctx?.state, speaking: this.saying ? this.title : null, left: this.left(), mood: this.wanted, duck: this.duck?.gain.value, band: this.band?.gain.value, layers: Object.fromEntries([...this.layers].map(([n, g]) => [n, g ? +g.gain.value.toFixed(2) : 'composing'])), clips: this.clips.size };
  }
}
