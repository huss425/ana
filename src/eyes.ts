// Chapter 3. An interpretation, not a proof: a flat screen cannot show what a 3D retina would take in.
import * as THREE from 'three';
import { time, type Subject } from './layers';
import { makePerson } from './person';
import { makeHouse } from './house';
import { makeCity } from './city';

export type Kind = 'person' | 'house' | 'city';
const makers: Record<Kind, () => Subject> = { person: makePerson, house: makeHouse, city: makeCity };

export class Eyes {
  group = new THREE.Group();
  kind: Kind = 'person';
  sight = 0; sightTo = 0; focus = 0; laid = 0; laidTo = 0;
  private made = new Map<Kind, Subject>();
  private tags: HTMLElement[] = []; private lines: SVGLineElement[] = [];

  constructor(private box: HTMLElement, private svg: SVGSVGElement) { this.group.visible = false; }

  get now() { return this.made.get(this.kind)!; }
  /** Built the first time it is looked at, so the page does not wait for a city nobody asked for. */
  show(kind: Kind) {
    this.kind = kind;
    if (!this.made.has(kind)) { const s = makers[kind](); this.made.set(kind, s); this.group.add(s.group); }
    for (const [k, s] of this.made) s.group.visible = k === kind;
  }
  cols(aspect: number) { return aspect < 1 ? Math.min(this.now.cell[0] > 100 ? 2 : 3, this.now.cols) : this.now.cols; }
  /** Upright screens have width to spare, which the names need. */
  cellW(aspect: number) { const [w, h] = this.now.cell; return aspect < 1 ? Math.max(w, h * 0.9) : w; }
  /** Half-width and half-height the camera should fit. */
  extent(aspect: number): [number, number] {
    const s = this.now, c = this.cols(aspect);
    return this.laidTo ? [c * this.cellW(aspect) / 2, Math.ceil(s.names.length / c) * s.cell[1] / 2] : [s.size[0] / 2, s.size[1] / 2];
  }
  get layer() { return this.now.names[Math.round(this.focus)]; }

  update(dt: number, clock: number, calm: boolean, aspect: number) {
    time.value = calm ? 0.5 : clock;
    const ease = (a: number, b: number, k: number) => calm ? b : Math.abs(b - a) < 0.002 ? b : a + (b - a) * (1 - Math.exp(-dt * k));
    this.sight = ease(this.sight, this.sightTo, 2.6); this.laid = ease(this.laid, this.laidTo, 4);
    this.now.pose(this.sight, this.focus, this.laid, this.cols(aspect), this.cellW(aspect));
  }

  /** Labels in two columns beside the subject, like an anatomical plate. */
  drawLabels(camera: THREE.PerspectiveCamera, W: number, H: number, on: boolean) {
    type Tag = { text: string; x: number; y: number; ty: number; side: number };
    if (!on) { for (const d of this.tags) d.hidden = true; for (const l of this.lines) l.style.display = 'none'; return; }
    const s = this.now, tags: Tag[] = [], p = new THREE.Vector3();
    const place = (text: string, at: THREE.Vector3, side = 0) => { p.copy(at).project(camera); const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H; tags.push({ text, x, y, ty: y, side: side || (x < W / 2 ? -1 : 1) }); };
    const laid = this.laid > 0.9, settled = this.laid < 0.05;
    if (this.sight > 0.8 && settled) for (const l of s.labels) if (s.weight(l.layer, this.focus) > 0.55) {
      const at = new THREE.Vector3(...l.at).add(s.offset(l.layer));
      if (l.move) at.addScaledVector(new THREE.Vector3(...l.move), Math.sin(time.value * l.speed!));
      place(l.text, at);
    }
    if (laid) s.names.forEach((n, i) => place(n, s.offset(i).clone().add(new THREE.Vector3(0, -s.cell[1] / 2 + 3.5, 0))));
    while (this.tags.length < tags.length) {
      const d = document.createElement('div'); this.box.append(d); this.tags.push(d);
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); this.svg.append(l); this.lines.push(l);
    }
    // Clear of the subject where there is room, at the screen edge where there is not.
    const reach = Math.max(150, s.size[0] / 2 * H / 2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.length()));
    const boxes = this.tags.map((d, i) => {
      const t = tags[i], l = this.lines[i];
      d.hidden = !t; l.style.display = t && !laid ? '' : 'none';
      if (t && d.textContent !== t.text) d.textContent = t.text;
      return t ? { t, d, l, w: 0, left: 0 } : null;
    }).filter(b => b !== null);
    this.box.classList.toggle('laid', laid);
    if (laid) { for (const { t, d } of boxes) d.style.transform = `translate(${t.x}px,${t.y}px) translate(-50%,0)`; return; }
    for (const b of boxes) {
      b.w = b.d.offsetWidth;
      const outer = W / 2 + b.t.side * Math.min(reach + b.w, W / 2 - 10); b.left = b.t.side < 0 ? outer : outer - b.w;
      if (b.t.x > b.left - 8 && b.t.x < b.left + b.w + 8) b.t.ty += 24; // on a narrow screen, sit below the thing rather than on it
    }
    for (const side of [-1, 1]) {
      const c = boxes.filter(b => b.t.side === side).sort((a, b) => a.t.ty - b.t.ty);
      c.forEach((b, i) => { b.t.ty = Math.max(b.t.ty, 72, i ? c[i - 1].t.ty + 28 : 0); });
    }
    for (const { t, d, l, w, left } of boxes) {
      d.style.transform = `translate(${left}px,${t.ty}px) translate(0,-50%)`;
      const x2 = Math.min(Math.max(t.x, left - 6), left + w + 6), y2 = x2 === t.x ? t.ty - 11 : t.ty;
      for (const [k, v] of [['x1', t.x], ['y1', t.y], ['x2', x2], ['y2', y2]] as const) l.setAttribute(k, v.toFixed(1));
    }
  }
}