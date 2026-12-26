// Chapter 2. One unbroken camera move, from the paper to our own room seen the way we saw Otto's.
// The whole thing is a function of time, so it can be skipped, replayed or stopped anywhere.
import * as THREE from 'three';
import { DESKSIDE, FLOOR, STREET, Visitor, makeFigure, makeRoom, nearBeam, type Fade } from './room';

const { smoothstep } = THREE.MathUtils;
type Key = { t: number; p: THREE.Vector3; at: THREE.Vector3 };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const END = 41;
export const captions: { t: number; title: string; body: string }[] = [
  { t: 0, title: 'The town never looked up', body: 'It has no word for up. You were there the whole time, an arm’s length away.' },
  { t: 7, title: 'Now look at your own room', body: 'Four walls, a floor, a ceiling, and a door with three bolts.' },
  { t: 14.5, title: 'Every side you know of is shut', body: 'So was every side Otto knew of.' },
  { t: 19.5, title: 'Something reaches in', body: 'It comes through no wall. You see separate shapes that swell out of nothing, just as the town saw your fingertips.' },
  { t: 27.5, title: 'It lifts you out', body: 'Not up. In a direction that you cannot point to.' },
  { t: 32.5, title: 'It sets you down in the street', body: 'The bolts are still shut. Your neighbours will never work out how.' },
];

export class Reversal {
  group = new THREE.Group();
  private you: THREE.Group; private youOut: THREE.Group;
  private fadeIn: Fade = { value: 0, plain: { value: 1 } }; private fadeOut: Fade = { value: 1 };
  private neighbours = new THREE.Group();
  private visitor = new Visitor(); private visitorOut = new Visitor();

  constructor() {
    const look = { top: '#e9b13b', trousers: '#2b3a63', hair: '#3a2118', skin: '#c98a62' };
    this.you = makeFigure('lean', look, this.fadeIn); this.you.position.copy(DESKSIDE);
    this.youOut = makeFigure('stand', look, this.fadeOut); this.youOut.position.copy(STREET); this.youOut.rotation.y = 2.7;
    const none: Fade = { value: 0 };
    const a = makeFigure('stand', { top: '#7a4d8c', trousers: '#39405c', hair: '#c9c3bd', skin: '#e0a989' }, none); a.position.set(-22, FLOOR, 108); a.rotation.y = -1.6;
    const b = makeFigure('stand', { top: '#3f8f86', trousers: '#4a3a3a', hair: '#1c1518', skin: '#8a5a3e' }, none); b.position.set(88, FLOOR, 104); b.rotation.y = 1.7;
    this.visitor.group.position.copy(DESKSIDE).add(v(0, 0, -4)); this.visitorOut.group.position.copy(STREET);
    this.neighbours.add(a, b);
    this.group.add(makeRoom(), this.you, this.youOut, this.neighbours, this.visitor.group, this.visitorOut.group);
    this.pose(-1, 0);
  }

  /** Camera keys. `from` is wherever the visitor left the camera over the paper. */
  keys(from: { p: THREE.Vector3; at: THREE.Vector3 }, aspect: number): Key[] {
    const far = Math.min(2, Math.max(1, 1.25 / aspect)), a1 = v(0, -4, 14), a2 = v(26, -8, 58);
    const back = (at: THREE.Vector3, d: THREE.Vector3) => at.clone().addScaledVector(d, far);
    return [
      { t: 0, p: from.p, at: from.at },
      { t: 1.2, p: from.p, at: from.at },
      { t: 3.4, p: v(19, 27, 9), at: v(2, 0, 0) },
      { t: 6.6, p: v(37, 36, 34), at: v(0, 7, 6) },
      { t: 10, p: v(48, 52, 60), at: v(0, 0, 10) },
      { t: 15, p: back(a1, v(26, 178, 142)), at: a1 },
      { t: 21, p: back(a1, v(12, 166, 132)), at: a1 },
      { t: 24, p: back(a1, v(8, 106, 88)), at: v(0, 6, 14) },
      { t: 31, p: back(a1, v(4, 104, 90)), at: v(0, 4, 16) },
      { t: 35.5, p: back(a2, v(34, 128, 176)), at: a2 },
      { t: END, p: back(a2, v(20, 122, 172)), at: a2 },
    ];
  }

  camera(t: number, keys: Key[], p: THREE.Vector3, at: THREE.Vector3, jump: boolean) {
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1];
    if (jump) { p.copy(b.p); at.copy(b.at); return; }
    const h = b.t - a.t, s = THREE.MathUtils.clamp((t - a.t) / h, 0, 1), s2 = s * s, s3 = s2 * s;
    const slope = (k: number, f: 'p' | 'at') => {
      if (k <= 1 || k >= keys.length - 1) return v(0, 0, 0);
      return keys[k + 1][f].clone().sub(keys[k - 1][f]).divideScalar(keys[k + 1].t - keys[k - 1].t);
    };
    for (const [out, f] of [[p, 'p'], [at, 'at']] as const) {
      out.copy(a[f]).multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(slope(i, f), (s3 - 2 * s2 + s) * h)
        .addScaledVector(b[f], 3 * s2 - 2 * s3).addScaledVector(slope(i + 1, f), (s3 - s2) * h);
    }
  }

  /** Leave only the empty room, for the chapters that happen inside it. */
  clear() { this.pose(-1, 0); this.neighbours.visible = false; nearBeam.opacity = 0; }

  /** Place everybody for time t. Before the chapter starts (t < 0) you are not in your own view. */
  pose(t: number, time: number) {
    this.neighbours.visible = true;
    this.you.visible = t > 0.5 && t < 30.4;
    this.fadeIn.value = t < 5 ? 1 - smoothstep(t, 0.4, 1.8) : smoothstep(t, 28, 30.3);
    this.youOut.visible = t > 33.4;
    this.fadeOut.value = 1 - smoothstep(t, 33.5, 36);
    this.fadeIn.plain!.value = t < 10 ? 1 : 0;
    nearBeam.opacity = 1 - smoothstep(t, 21, 23) + smoothstep(t, 31.5, 33.5);
    const reach = smoothstep(t, 19.5, 24.5) * (1 - smoothstep(t, 29.6, 31.6));
    this.visitor.pose(reach, smoothstep(t, 25, 27.5), time);
    this.visitorOut.pose(smoothstep(t, 32.6, 34.2) * (1 - smoothstep(t, 36.2, 38.4)), 1 - smoothstep(t, 35.6, 37), time);
  }
}
