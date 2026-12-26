// The music, worked out in code: no recordings. Pure maths, so it runs in the page and in a plain script.
// Every layer lasts one or two turns of the same tune, so they stay in step and a chapter is only a mix of them.

/** One note: start and length in beats, pitch as a MIDI number (69 is the A at 440 Hz), loudness 0 to 1. */
export type Note = [at: number, long: number, pitch: number, loud: number];
export type LayerName = 'box' | 'warm' | 'float' | 'strange' | 'mirror' | 'deep';
export interface Layer { rate: number; channels: Float32Array<ArrayBuffer>[] }

export const BEATS = 48, TEMPO = 92, BEAT = 60 / TEMPO; // sixteen bars of three
export const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Ana's tune, in G. In Flatland it is a single line: never two notes struck together. */
export const tune: Note[] = [
  // a question
  [0, 2, 74, 0.8], [2, 1, 79, 0.6], [3, 2, 83, 0.9], [5, 1, 81, 0.55], [6, 1.5, 79, 0.7], [7.5, 0.5, 78, 0.45], [8, 1, 76, 0.55], [9, 3, 74, 0.7],
  // asked again, and left open
  [12, 2, 76, 0.75], [14, 1, 79, 0.6], [15, 2, 81, 0.8], [17, 1, 83, 0.6], [18, 4, 81, 0.75], [22, 1, 74, 0.4], [23, 1, 78, 0.45],
  // higher: looking up
  [24, 2, 79, 0.8], [26, 1, 83, 0.65], [27, 2, 86, 0.95], [29, 1, 83, 0.55], [30, 1.5, 84, 0.8], [31.5, 0.5, 83, 0.5], [32, 1, 81, 0.6], [33, 3, 76, 0.7],
  // home
  [36, 2, 78, 0.7], [38, 1, 81, 0.55], [39, 1.5, 83, 0.75], [40.5, 0.5, 81, 0.45], [41, 1, 78, 0.5], [42, 4, 79, 0.75], [46, 1, 67, 0.3],
];

/** The chord under each bar. */
export const chords = [
  [43, 50, 59, 62], [40, 52, 59, 67], [48, 52, 55, 64], [43, 50, 59, 62], [48, 52, 55, 64], [45, 52, 57, 60], [38, 50, 57, 66], [38, 50, 54, 60],
  [43, 50, 59, 62], [47, 50, 55, 62], [45, 52, 57, 60], [48, 52, 55, 64], [38, 50, 57, 66], [47, 54, 59, 62], [43, 50, 59, 62], [43, 50, 55, 59],
];

/** Add a struck note that rings and dies away. Everything wraps round, so a loop has no seam. */
function strike(out: Float32Array, rate: number, at: number, f: number, level: number, decay: number, attack = 0.002) {
  if (f > rate * 0.45) return;
  const from = Math.round(at * rate), n = Math.min(out.length, Math.round(decay * 7 * rate)), d = Math.exp(-1 / (decay * rate)), w = 2 * Math.PI * f / rate;
  const a = 2 * d * Math.cos(w), b = d * d, soft = attack * rate; let y1 = 0, y = Math.sin(w) * d; // a damped sine, two multiplies a sample
  for (let i = 1, j = ((from % out.length) + out.length) % out.length; i < n; i++) {
    if (++j >= out.length) j = 0;
    out[j] += y * level * (i < soft ? i / soft : 1);
    const y0 = a * y - b * y1; y1 = y; y = y0;
  }
}
/** Add a note that swells, holds and fades. Times in seconds. */
function swell(out: Float32Array, rate: number, at: number, long: number, rise: number, fall: number, f: number, level: number) {
  if (f > rate * 0.45) return;
  const n = Math.min(out.length, Math.round((long + fall) * rate)), w = 2 * Math.PI * f / rate, a = 2 * Math.cos(w);
  let y1 = Math.sin(at * 7), y = Math.sin(at * 7 + w), j = Math.round(at * rate) % out.length;
  for (let i = 0; i < n; i++) {
    const s = i / rate, up = Math.min(1, s / rise), down = Math.min(1, (long + fall - s) / fall), e = up * up * (3 - 2 * up) * down * down * (3 - 2 * down);
    out[j] += y * level * e; if (++j >= out.length) j = 0;
    const y0 = a * y - y1; y1 = y; y = y0;
  }
}
/** The sound of a room round it. Goes round the loop twice, so the end is still echoing at the start. */
function echo(ch: Float32Array<ArrayBuffer>, rate: number, wet: number, seconds: number, spread: number) {
  const dry = ch.slice(), sum = new Float32Array(ch.length);
  for (const ms of [29.7, 37.1, 41.1, 43.7]) {
    const size = Math.round((ms + spread) * rate / 1000), line = new Float32Array(size), back = 0.001 ** (size / rate / seconds); let k = 0, dull = 0;
    for (let turn = 0; turn < 2; turn++) for (let i = 0; i < ch.length; i++) {
      const y = line[k]; dull += (y - dull) * 0.55; line[k] = dry[i] + dull * back; if (++k >= size) k = 0;
      if (turn) sum[i] += y;
    }
  }
  for (let i = 0; i < ch.length; i++) ch[i] = dry[i] + sum[i] * wet * 0.25;
}
/** Bring every layer to the same loudness, so the mixes mean what they say. */
function level(channels: Float32Array<ArrayBuffer>[], to = 0.1) {
  let sum = 0, n = 0; for (const c of channels) { for (const v of c) sum += v * v; n += c.length; }
  const k = to / Math.sqrt(sum / n); for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= k;
  return channels;
}
const blank = (rate: number, turns = 1, count = 2) => Array.from({ length: count }, () => new Float32Array(Math.round(BEATS * BEAT * turns * rate)));

// A steel tooth: its overtones do not line up as a string's do, and the high ones die first.
const TOOTH = [[1, 1, 1.5], [2.01, 0.16, 0.7], [3.02, 0.07, 0.4], [6.27, 0.13, 0.12], [11.4, 0.04, 0.05]];

/** Flatland: a small music box, one note at a time, and no width at all. */
function box(): Layer {
  const rate = 32000, [out] = blank(rate, 1, 1);
  tune.forEach(([at, , pitch, loud], n) => {
    const ring = 1.25 - (pitch - 74) * 0.03; // low teeth ring longer
    for (const [ratio, lev, decay] of TOOTH) strike(out, rate, at * BEAT + 0.01 + Math.sin(n * 12.9) * 0.006, hertz(pitch) * ratio, lev * loud, decay * ring);
  });
  return { rate, channels: level([out]) };
}
/** Your room: full, warm chords. */
function warm(): Layer {
  const rate = 24000, out = blank(rate);
  chords.forEach((c, bar) => c.forEach((p, i) => {
    for (const [ratio, lev] of [[1, 1], [2, 0.36], [3, 0.14], [4, 0.05]]) for (const side of [0, 1])
      swell(out[side], rate, bar * 3 * BEAT, 3 * BEAT, 0.55, 1.1, hertz(p) * ratio * (1 + (side ? 1 : -1) * 0.0009 * (i + 1) / 2), lev * (i === 0 ? 0.8 : 0.6) * (side === i % 2 ? 1 : 0.65));
  }));
  out.forEach((c, i) => echo(c, rate, 0.5, 1.6, i * 0.9));
  return { rate, channels: level(out) };
}
/** Playground: soft drops running up and down the chords. */
function float(): Layer {
  const rate = 24000, out = blank(rate), way = [1, 2, 3, 2, 3, 1];
  chords.forEach((c, bar) => way.forEach((k, i) => {
    const f = hertz(c[k] + (i === 2 || i === 4 ? 24 : 12)), at = (bar * 3 + i / 2) * BEAT + Math.sin(bar * 5 + i * 3) * 0.008, loud = [0.8, 0.5, 0.65, 0.45, 0.6, 0.4][i];
    for (const side of [0, 1]) for (const [ratio, lev, decay] of [[1, 1, 0.75], [2, 0.14, 0.4], [4.1, 0.05, 0.12]]) strike(out[side], rate, at, f * ratio, lev * loud * (side === i % 2 ? 1 : 0.4), decay, 0.006);
  }));
  out.forEach((c, i) => echo(c, rate, 0.9, 2.4, i * 1.1));
  return { rate, channels: level(out) };
}
/** The fourth dimension: the tune at half speed in glass, over tones that never quite agree with each other. */
function strange(): Layer {
  const rate = 24000, out = blank(rate, 2), total = BEATS * BEAT * 2;
  // Each tone breathes at its own pace. The two ears hear it a hair apart, so it shimmers.
  [43, 50, 57, 61, 66, 71, 74, 78].forEach((p, i) => {
    const times = [4, 5, 6, 7, 5, 8, 7, 9][i], long = total / times;
    for (let n = 0; n < times; n++) for (const side of [0, 1]) for (const [ratio, lev] of [[1, 1], [2, 0.12], [3, 0.05]])
      swell(out[side], rate, ((n + i * 0.37) * long) % total, long * 0.5, long * 0.45, long * 0.45, hertz(p) * ratio + (side ? 0.5 : -0.5) * (0.25 + i * 0.11), lev * 0.2 * (side === (n + i) % 2 ? 1 : 0.45));
  });
  tune.forEach(([at, , pitch, loud], n) => {
    const f = hertz(pitch === 84 ? 85 : pitch); // one note raised: brighter than it should be
    for (const side of [0, 1]) for (const [ratio, lev, decay] of [[1, 1, 2.4], [2.76, 0.22, 1.1], [5.4, 0.08, 0.4]]) strike(out[side], rate, at * 2 * BEAT, f * ratio * (side ? 1.0012 : 0.9988), lev * loud * 0.42 * (side === n % 2 ? 1 : 0.6), decay, 0.03);
  });
  out.forEach((c, i) => echo(c, rate, 1.1, 4, i * 1.3));
  return { rate, channels: level(out) };
}
/** Under the visit: something very large, breathing. */
function deep(): Layer {
  const rate = 12000, [out] = blank(rate, 1, 1), total = BEATS * BEAT;
  [[31, 4, 1], [38, 4, 0.6], [43, 8, 0.4], [49, 2, 0.22]].forEach(([p, times, lev], i) => {
    const long = total / times;
    for (let n = 0; n < times; n++) for (const [ratio, l] of [[1, 1], [2, 0.5], [3, 0.2]]) swell(out, rate, (n + i * 0.13) * long, long * 0.4, long * 0.38, long * 0.5, hertz(p) * ratio + i * 0.17, lev * l);
  });
  return { rate, channels: level([out]) };
}

const makers: Record<Exclude<LayerName, 'mirror'>, () => Layer> = { box, warm, float, strange, deep };
export function makeLayer(name: LayerName): Layer {
  if (name !== 'mirror') return makers[name]();
  // Turned over through the fourth dimension: the same music, back to front, with left and right changed over.
  const l = strange(); for (const c of l.channels) c.reverse(); l.channels.reverse(); return l;
}

/** How loud each layer is, moment by moment in the story. */
export type Mood = 'flat' | 'room' | 'reach' | 'eyes' | 'visit' | 'mirror' | 'play' | 'end' | 'lamp';
export const moods: Record<Mood, Partial<Record<LayerName, number>>> = {
  flat: { box: 0.8 },
  room: { box: 0.5, warm: 0.75 },
  reach: { strange: 0.7, deep: 0.8 },
  eyes: { strange: 0.85 },
  visit: { strange: 0.75, deep: 0.6 },
  mirror: { mirror: 0.8, deep: 0.6 },
  play: { float: 0.6, warm: 0.4 },
  end: { box: 0.35, float: 0.35, warm: 0.4 },
  lamp: { box: 0.65, warm: 0.3 },
};
