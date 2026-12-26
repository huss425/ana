// The living sheet of paper: people who walk about in 2D, and the hand that can lift them out of it.
import * as THREE from 'three';
import { BODY_SPAN, alarmTexture, fingerTexture, heartTexture, personTexture, townTexture } from './paper';
import { CELL, H, INK, W, canSee, castRay, findPath, inRect, isFree, nearestFree, peopleDefs, type Disc, type P, type PersonDef } from './town';

export class Person {
  pos: P; ang = Math.random() * 6; y = 0; held = false;
  path: P[] = []; wait = Math.random() * 2; alarm = 0; goal: P | null = null;
  group = new THREE.Group(); heart: THREE.Mesh; mark: THREE.Mesh;
  constructor(public def: PersonDef, heartTex: THREE.Texture, markTex: THREE.Texture) {
    this.pos = { ...def.start };
    const flat = (tex: THREE.Texture, size: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
      m.receiveShadow = true;
      return m;
    };
    const body = flat(personTexture(def), def.r * BODY_SPAN);
    body.castShadow = true;
    this.heart = flat(heartTex, def.r * 0.46);
    this.heart.position.set(-def.r * 0.02, 0.012, -def.r * 0.4);
    this.mark = flat(markTex, 0.8);
    this.group.add(body, this.heart);
  }
  get inPlane() { return this.y < 0.05; }
  get eye(): P { return { x: this.pos.x + Math.cos(this.ang) * this.def.r, z: this.pos.z + Math.sin(this.ang) * this.def.r }; }
}

export const VIEW_COLS = 200, VIEW_FOV = 2.3;
export type DropInfo = { person: Person; inCell: boolean; witnesses: Person[] };

export class Flatland {
  group = new THREE.Group();
  people: Person[];
  selected: Person | null = null;
  held: Person | null = null;
  view: { d: number; color: string }[] = [];
  showCone = true;
  onDrop: (i: DropInfo) => void = () => {};
  private target: P = { x: 0, z: 0 };
  private fingers: THREE.Mesh[];
  private touch = 0;          // how deep the fingertips press into the plane, 0..1
  private touchAt: P = { x: 0, z: 0 };
  private witnesses = new Set<Person>();
  private cone: THREE.Mesh; private ring: THREE.Mesh;
  private auto: { to: P; t: number } | null = null;

  constructor(maxTex: number) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: townTexture(maxTex) }));
    sheet.receiveShadow = true;
    this.group.add(sheet);
    const ht = heartTexture(), mt = alarmTexture();
    this.people = peopleDefs.map(d => new Person(d, ht, mt));
    for (const p of this.people) this.group.add(p.group, p.mark);
    const ft = fingerTexture();
    this.fingers = [0, 1].map(() => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: ft }));
      this.group.add(m); return m;
    });
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((VIEW_COLS + 1) * 3), 3));
    const idx: number[] = [];
    for (let i = 1; i < VIEW_COLS; i++) idx.push(0, i + 1, i);
    cg.setIndex(idx);
    this.cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#ffcf33', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
    this.cone.frustumCulled = false; this.cone.renderOrder = 1;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK }));
    this.group.add(this.cone, this.ring);
  }

  byId(id: string) { return this.people.find(p => p.def.id === id)!; }

  pick(p: P): Person | null {
    let best: Person | null = null, d = Infinity;
    for (const q of this.people) {
      const e = Math.hypot(q.pos.x - p.x, q.pos.z - p.z);
      if (e < q.def.r + 0.35 && e < d) { d = e; best = q; }
    }
    return best;
  }

  private notice(at: P, except: Person) {
    for (const q of this.people) if (q !== except && q.inPlane && canSee(q.pos, at)) {
      this.witnesses.add(q);
      q.alarm = 3.5; q.path = []; q.wait = 1.6; q.goal = { ...at };
      q.ang = Math.atan2(at.z - q.pos.z, at.x - q.pos.x);
    }
  }

  lift(p: Person) {
    if (this.held) return;
    this.witnesses.clear();
    this.held = p; p.held = true; p.path = [];
    this.target = { ...p.pos }; this.touchAt = { ...p.pos }; this.touch = 1;
    this.notice(p.pos, p);
  }
  moveHeld(p: P) { this.target = { x: THREE.MathUtils.clamp(p.x, -W / 2, W / 2), z: THREE.MathUtils.clamp(p.z, -H / 2, H / 2) }; }
  drop() {
    const p = this.held;
    if (!p) return;
    this.held = null; p.held = false;
    p.pos = { ...nearestFree(p.pos) };
    p.wait = 2.2; p.path = [];
    this.touchAt = { ...p.pos }; this.touch = 1;
    this.notice(p.pos, p);
    this.onDrop({ person: p, inCell: inRect(p.pos, CELL), witnesses: [...this.witnesses] });
  }
  /** The same lift without a pointer. */
  carry(p: Person, to: P) { this.lift(p); if (this.held === p) this.auto = { to, t: 0 }; }

  private bodies(except: Person): Disc[] {
    const out: Disc[] = this.people.filter(p => p !== except && p.inPlane).map(p => ({ ...p.pos, r: p.def.r, color: p.def.color }));
    for (const f of this.fingers) if (f.visible) out.push({ x: f.position.x, z: f.position.z, r: f.scale.x, color: '#e0956f' });
    return out;
  }

  update(dt: number, time: number) {
    if (this.auto && this.held) {
      const a = this.auto; a.t += dt;
      if (a.t > 0.7) this.target = a.to;
      if (a.t > 2.6) { this.auto = null; this.drop(); }
    }
    this.touch = Math.max(0, this.touch - dt * 1.1);
    // A round fingertip pushed through a plane shows up there as a circle that grows and shrinks.
    this.fingers.forEach((f, i) => {
      const depth = Math.sin(Math.PI * this.touch) * 0.9, r = 0.34 * Math.sqrt(1 - (1 - depth) ** 2);
      f.visible = this.touch > 0 && r > 0.03;
      f.scale.setScalar(Math.max(r, 0.001));
      f.position.set(this.touchAt.x + (i ? 0.88 : -0.88), 0.03, this.touchAt.z + (i ? -0.12 : 0.12));
    });

    for (const p of this.people) {
      if (p.held) {
        p.y += (2.4 - p.y) * (1 - Math.exp(-dt * 6));
        const k = 1 - Math.exp(-dt * 11);
        p.pos.x += (this.target.x - p.pos.x) * k; p.pos.z += (this.target.z - p.pos.z) * k;
      } else {
        p.y = p.y > 0.004 ? p.y * Math.exp(-dt * 9) : 0;
        if (p.inPlane) this.walk(p, dt);
      }
      p.alarm = Math.max(0, p.alarm - dt);
      const g = p.group, tilt = p.held ? 0.16 : 0;
      g.position.set(p.pos.x, 0.02 + p.y, p.pos.z);
      g.rotation.set(tilt * Math.sin(time * 2.3), -p.ang, tilt * Math.cos(time * 1.9), 'XYZ');
      const b = (time * 1.25 + p.def.r * 9) % 1;
      p.heart.scale.setScalar(1 + 0.22 * Math.exp(-b * 9) + 0.14 * Math.exp(-(((b - 0.28) * 14) ** 2)));
      p.mark.visible = p.alarm > 0;
      p.mark.position.set(p.pos.x + p.def.r + 0.3, 0.05 + p.y, p.pos.z - p.def.r - 0.25);
    }

    const s = this.selected;
    this.ring.visible = !!s;
    this.cone.visible = this.showCone && !!s?.inPlane;
    if (!s) { this.view = []; return; }
    this.ring.scale.setScalar(s.def.r * 1.45); this.ring.position.set(s.pos.x, 0.025 + s.y, s.pos.z);
    if (!s.inPlane) { this.view = []; return; }
    const e = s.eye, list = this.bodies(s), pos = this.cone.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, e.x, 0.012, e.z);
    this.view = [];
    for (let i = 0; i < VIEW_COLS; i++) {
      const a = s.ang + (i / (VIEW_COLS - 1) - 0.5) * VIEW_FOV, cx = Math.cos(a), cz = Math.sin(a);
      // Sight stops where the sheet, and so the world, stops.
      const h = castRay(e, a, list, Math.max(0, Math.min((Math.sign(cx) * W / 2 - e.x) / (cx || 1e-9), (Math.sign(cz) * H / 2 - e.z) / (cz || 1e-9))));
      this.view.push(h);
      pos.setXYZ(i + 1, e.x + Math.cos(a) * h.d, 0.012, e.z + Math.sin(a) * h.d);
    }
    pos.needsUpdate = true;
  }

  private walk(p: Person, dt: number) {
    if (p.wait > 0) { p.wait -= dt; return; }
    if (!p.path.length) {
      const spots = p.def.spots;
      const to = p.goal ?? spots[Math.floor(Math.random() * spots.length)];
      const wasGoal = !!p.goal; p.goal = null;
      const route = findPath(p.pos, to);
      if (!route) {
        // Shut in: pace about and look at the walls.
        p.ang += 0.8 + Math.random() * 1.6; p.wait = 0.8 + Math.random();
        const step = { x: p.pos.x + Math.cos(p.ang) * 0.7, z: p.pos.z + Math.sin(p.ang) * 0.7 };
        const near = findPath(p.pos, step);
        if (near && near.length < 3 && isFree(step)) p.path = near;
        return;
      }
      p.path = route;
      if (wasGoal && route.length) { // stop short of the strange spot
        const last = route[route.length - 1], before = route[route.length - 2] ?? p.pos;
        const d = Math.hypot(last.x - before.x, last.z - before.z);
        if (d > 1.4) route[route.length - 1] = { x: last.x + (before.x - last.x) / d * 1.3, z: last.z + (before.z - last.z) / d * 1.3 };
        else route.pop();
      }
      return;
    }
    const t = p.path[0], dx = t.x - p.pos.x, dz = t.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.08) { p.path.shift(); if (!p.path.length) p.wait = 1 + Math.random() * 3; return; }
    const want = Math.atan2(dz, dx), da = Math.atan2(Math.sin(want - p.ang), Math.cos(want - p.ang));
    p.ang += da * Math.min(1, dt * 7);
    const v = Math.min(d, dt * 1.15 * Math.max(0.15, Math.cos(da)));
    let nx = p.pos.x + dx / d * v, nz = p.pos.z + dz / d * v;
    for (const q of this.people) if (q !== p && q.inPlane) {
      const ex = nx - q.pos.x, ez = nz - q.pos.z, e = Math.hypot(ex, ez) || 1, gap = p.def.r + q.def.r + 0.12;
      if (e < gap) { const k = Math.min(gap - e, dt * 1.4); nx += (ex / e - ez / e * 0.6) * k; nz += (ez / e + ex / e * 0.6) * k; }
    }
    if (isFree({ x: nx, z: nz }) || !isFree(p.pos)) { p.pos.x = nx; p.pos.z = nz; }
    else { p.path = []; p.wait = 0.3; }
  }
}
