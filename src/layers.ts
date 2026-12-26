// Things with an inside, drawn so that no layer hides another.
//
// Each layer is one mesh. It is drawn to the depth buffer first, so it only ever shows its own front, and the
// depth buffer is wiped before the next layer in, so deeper layers are never covered. That is what keeps
// six layers readable instead of turning them into fog.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
/** move + speed: follows something that drifts, see Fx. */
export interface Label { layer: number; text: string; at: V3; move?: V3; speed?: number }
/** beat: 1 pulses like a heart, 2 breathes. flow: light runs along it. move + speed: drifts to and fro. */
export interface Fx { beat?: number; flow?: number; move?: V3; speed?: number; phase?: number; rot?: V3 }

const vec = (p: V3) => new THREE.Vector3(...p);
export const time = { value: 0 };

const vertexShader = `
  attribute vec2 aFx; attribute vec4 aMove; attribute float aPhase; attribute vec4 aFace;
  uniform float uT; varying vec3 vC, vN, vV; varying vec4 vFace; varying float vFlow;
  void main(){
    float b = fract(uT*1.15), heart = exp(-b*9.) + .6*exp(-pow((b-.28)*14.,2.));
    float puff = aFx.x > 1.5 ? .32*(.5+.5*sin(uT*1.5)) : aFx.x*.3*heart;
    vec3 p = position + normal*puff + aMove.xyz*sin(uT*aMove.w + aPhase);
    vec4 e = modelViewMatrix*vec4(p,1.);
    vC = color; vN = normalMatrix*normal; vV = -e.xyz; vFace = aFace; vFlow = aFx.y;
    gl_Position = projectionMatrix*e;
  }`;
const fragmentShader = `
  uniform float uFill, uRim, uT; varying vec3 vC, vN, vV; varying vec4 vFace; varying float vFlow;
  void main(){
    vec3 n = normalize(vN), v = normalize(vV); if (dot(n,v) < 0.) n = -n;
    float f = 1.-dot(n,v), rim = smoothstep(.3,.95,f), k = length(vV)*.0016;
    if (vFace.z > 0.) { // flat faces have no soft edge of their own, so draw the edge
      float d = min(min(vFace.x,1.-vFace.x)*vFace.z, min(vFace.y,1.-vFace.y)*vFace.w);
      rim = max(rim*.35, 1.-smoothstep(k, k*2., d));
    }
    vec3 c = vC*(.42 + .62*max(dot(n,normalize(vec3(-.45,.75,.6))),0.) + .12*n.x);
    c = mix(c, vC*1.15+.10, rim*.75);
    if (vFlow > 0.) c += vC*1.6*pow(.5+.5*sin(vFlow*6.283-uT*5.),6.);
    gl_FragColor = vec4(c, clamp(uFill + uRim*rim, 0., 1.));
    #include <colorspace_fragment>
  }`;

export class Subject {
  group = new THREE.Group();
  labels: Label[] = [];
  private parts: THREE.BufferGeometry[][];
  private layers: { holder: THREE.Group; wipe: THREE.Mesh; u: { uFill: { value: number }; uRim: { value: number } } }[] = [];
  /** `outer` is how many layers ordinary eyes can see some of: skin shows past clothes, but rooms do not past walls.
   *  `size` is width and height for the camera; `cell` is the room each layer needs when laid out. */
  constructor(public names: string[], public size: [number, number], public cell: [number, number], public cols: number, private outer = 1) {
    this.parts = names.map(() => []);
  }

  private add(layer: number, g: THREE.BufferGeometry, color: string, fx: Fx = {}, face?: V3) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, c = new THREE.Color(color), uv = g.attributes.uv, nor = g.attributes.normal;
    const fill = (size: number, f: (i: number) => number[]) => { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) a.set(f(i), i * size); return new THREE.BufferAttribute(a, size); };
    g.setAttribute('color', fill(3, () => [c.r, c.g, c.b]));
    g.setAttribute('aFx', fill(2, i => [fx.beat ?? 0, fx.flow ? 0.001 + uv.getX(i) * fx.flow : 0]));
    g.setAttribute('aMove', fill(4, () => [...(fx.move ?? [0, 0, 0]), fx.speed ?? 1]));
    g.setAttribute('aPhase', fill(1, () => [fx.phase ?? 0]));
    g.setAttribute('aFace', fill(4, i => {
      if (!face) return [0, 0, 0, 0];
      const x = Math.abs(nor.getX(i)), y = Math.abs(nor.getY(i)), [w, h, d] = face;
      return [uv.getX(i), uv.getY(i), x > 0.5 ? d : w, y > 0.5 ? d : h];
    }));
    g.deleteAttribute('uv');
    return g;
  }
  private put(layer: number, g: THREE.BufferGeometry, at: V3, fx: Fx = {}) {
    if (fx.rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...fx.rot)));
    g.translate(...at); this.parts[layer].push(g);
  }
  ball(layer: number, at: V3, r: number | V3, color: string, fx?: Fx, detail = 28) {
    const g = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7)), [x, y, z] = typeof r === 'number' ? [r, r, r] : r;
    g.scale(x, y, z); this.put(layer, this.add(layer, g, color, fx), at, fx);
  }
  box(layer: number, at: V3, size: V3, color: string, fx?: Fx) {
    this.put(layer, this.add(layer, new THREE.BoxGeometry(...size), color, fx, size), at, fx);
  }
  /** Only the edges of a box, for containers whose contents share their layer. */
  frame(layer: number, [x, y, z]: V3, [w, h, d]: V3, t: number, color: string) {
    for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) {
      this.box(layer, [x, y + a * h, z + b * d], [w + t, t, t], color);
      this.box(layer, [x + a * w, y, z + b * d], [t, h + t, t], color);
      this.box(layer, [x + a * w, y + b * h, z], [t, t, d + t], color);
    }
  }
  limb(layer: number, a: V3, b: V3, r: number, color: string, fx?: Fx, squash = 1, seg = 16) {
    const p = vec(a), q = vec(b), g = new THREE.CapsuleGeometry(r, p.distanceTo(q), Math.max(2, seg >> 1), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())); g.scale(1, 1, squash);
    const m = p.add(q).multiplyScalar(0.5);
    this.put(layer, this.add(layer, g, color, fx), [m.x, m.y, m.z]);
  }
  tube(layer: number, pts: V3[], r: number, color: string, fx?: Fx, seg = 10, closed = false) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(vec), closed, 'centripetal'), pts.length * seg, r, 8, closed);
    this.put(layer, this.add(layer, g, color, fx), [0, 0, 0]);
  }
  /** Any ready-made geometry. */
  shape(layer: number, g: THREE.BufferGeometry, at: V3, color: string, fx?: Fx) { this.put(layer, this.add(layer, g, color, fx), at, fx); }
  label(layer: number, text: string, at: V3, move?: V3, speed = 1) { this.labels.push({ layer, text, at, move, speed }); }

  finish(offset: V3) {
    const wipeGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    const wipeMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, transparent: true });
    this.parts.forEach((p, i) => {
      const geo = mergeGeometries(p)!, u = { uFill: { value: 1 }, uRim: { value: 0 }, uT: time };
      geo.translate(...offset); p.length = 0;
      const base = { vertexShader, fragmentShader, uniforms: u, vertexColors: true, transparent: true };
      const first = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, colorWrite: false }));
      const second = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
      const wipe = new THREE.Mesh(wipeGeo, wipeMat);
      wipe.onBeforeRender = r => r.clearDepth();
      wipe.renderOrder = i * 3 + 10; first.renderOrder = i * 3 + 11; second.renderOrder = i * 3 + 12;
      const holder = new THREE.Group(); holder.add(wipe, first, second);
      for (const o of holder.children) o.frustumCulled = false;
      this.group.add(holder); this.layers.push({ holder, wipe, u });
    });
    for (const l of this.labels) l.at = [l.at[0] + offset[0], l.at[1] + offset[1], l.at[2] + offset[2]];
    return this;
  }

  weight(i: number, focus: number) { return Math.max(0, 1 - Math.abs(i - focus)); }
  /** sight: 0 our eyes, 1 its eyes. focus: which layer has its attention. laid: 1 when set side by side. */
  pose(sight: number, focus: number, laid: number, cols: number, cellW: number) {
    const n = this.layers.length, rows = Math.ceil(n / cols);
    this.layers.forEach((l, i) => {
      const w = this.weight(i, focus), deeper = i > focus;
      let fill = Math.min(0.95, (deeper ? 0.3 : 0.03) + w * 0.9), rim = 0.4 + (deeper ? 0.35 : 0) * (1 - w) + w * 0.3;
      fill += (0.95 - fill) * laid; rim += (0.3 - rim) * laid;
      const outer = i < this.outer;
      l.wipe.visible = !outer || sight > 0.5;
      l.u.uFill.value = outer ? 1 + (fill - 1) * sight : fill * sight; l.u.uRim.value = rim * sight;
      l.holder.visible = outer || sight > 0.01;
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
      l.holder.position.set((i % cols - (inRow - 1) / 2) * cellW * laid, ((rows - 1) / 2 - row) * this.cell[1] * laid, 0);
    });
  }
  offset(i: number) { return this.layers[i].holder.position; }
}
