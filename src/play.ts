// Chapter 5. Real 4D shapes, turned exactly, then either sliced by our space or cast into it as a shadow.
import * as THREE from 'three';
import { makePolytope, slice, straight, tidy, turn, type Polytope, type ShapeName, type Slice } from './polytope';

export const SIZE = 20, LAMP = 1.8; // LAMP: how far along w the light stands, for a shape of radius 1
export const PLANES = ['XY', 'XZ', 'YZ', 'XW', 'YW', 'ZW'] as const;
export type Plane = (typeof PLANES)[number];
const axis = (c: string) => 'XYZW'.split('').map(k => +(k === c));
const MOST = 1200; // edges in a 120-cell, and more than any slice of one needs

// Far to near along w. The same four colours are in the key under the shape.
const ramp = `vec3 ramp(float f){ vec3 a=vec3(.05,.15,1.), b=vec3(.04,.62,.58), c=vec3(1.,.16,.46), d=vec3(1.,.66,.11);
  f = clamp(f,0.,1.)*3.; return f<1. ? mix(a,b,f) : f<2. ? mix(b,c,f-1.) : mix(c,d,f-2.); }`;
const light = `vec3 n = normalize(vN); float l = .5 + .5*max(dot(n,normalize(vec3(-.45,.75,.6))),0.) + .12*n.x;`;
const barFrag = `${ramp} uniform float uShadow, uDim, uGone; varying vec3 vN; varying float vW, vZ;
  void main(){ if (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) < uGone) discard; ${light} vec3 c = mix(vec3(1.), ramp(vW*.5+.5), uShadow)*l;
    c = mix(c, vec3(.012,.006,.063), uDim*smoothstep(-1.1,1.1,vZ)); // the far side of the shadow sinks back
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
  }`;
const place = `uniform mat4 uTurn; uniform float uShadow, uR, uMid; varying vec3 vN; varying float vW, vZ;
  vec4 thrown(vec4 p){ vec4 q = uTurn*p; float k = mix(1., ${LAMP}/(${LAMP}-q.w), uShadow); return vec4(q.xyz*k, k); }`;

// Thrown a second time, by an ordinary lamp, on to the paper at y = 0. Keeping the darker of ink and paper
// means that lines which cross are no darker than one, as with a real shadow.
const onPaper = `uniform vec3 uLamp; void lay(vec3 p){ vec4 g = modelMatrix*vec4(p,1.); gl_Position = projectionMatrix*viewMatrix*vec4(mix(uLamp, g.xyz, (uLamp.y-.06)/(uLamp.y-g.y)),1.); }`;
const inkFrag = `uniform float uInk; void main(){ gl_FragColor = vec4(mix(vec3(1.), vec3(.24,.24,.42), uInk),1.); }`;

export class Playground {
  group = new THREE.Group();
  shape: ShapeName = 'tesseract'; mode: 'shadow' | 'slice' = 'shadow';
  spins = new Set<Plane>(); at = 0; cut: Slice | null = null;
  private made = new Map<ShapeName, Polytope>(); private m = straight(); private dirty = true; private turns = 0;
  private u = { uTurn: { value: new THREE.Matrix4() }, uShadow: { value: 1 }, uR: { value: 0.02 }, uMid: { value: 0 }, uDim: { value: 0.75 }, uGone: { value: 0 }, uInk: { value: 0 }, uLamp: { value: new THREE.Vector3(0, 34, 0) } };
  /** Where the lamp that throws the flat shadow stands. */
  get lamp() { return this.u.uLamp.value; }
  /** Closing scene: `ink` is how dark the flat shadow is, `gone` how far the solid one has dissolved. */
  get ink() { return this.u.uInk.value; } set ink(v: number) { this.u.uInk.value = v; this.flat.visible = v > 0.004; }
  get gone() { return this.u.uGone.value; } set gone(v: number) { this.u.uGone.value = v; this.solidShadow.visible = v < 0.996; }
  private flat = new THREE.Group(); private solidShadow = new THREE.Group();
  private bars: THREE.InstancedBufferGeometry; private balls: THREE.InstancedBufferGeometry; private ballScale = { value: 2 };
  private skin = new THREE.BufferGeometry(); private skinMesh: THREE.Mesh;

  constructor() {
    const inst = (g: THREE.BufferGeometry, names: string[]) => {
      const out = new THREE.InstancedBufferGeometry(); out.index = g.index; out.setAttribute('position', g.attributes.position);
      for (const n of names) out.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage));
      return out;
    };
    this.bars = inst(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0), ['aA', 'aB']);
    this.balls = inst(new THREE.IcosahedronGeometry(1, 2), ['aA']);
    const bar = new THREE.Mesh(this.bars, new THREE.ShaderMaterial({ uniforms: this.u, fragmentShader: barFrag, vertexShader: `attribute vec4 aA, aB; ${place}
      void main(){ vec4 a = thrown(aA), b = thrown(aB); vec3 d = normalize(b.xyz-a.xyz), s = normalize(cross(d, abs(d.y)<.9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.))), t = cross(d,s);
        vec3 n = s*position.x + t*position.z, p = mix(a.xyz,b.xyz,position.y) + n*uR*mix(a.w,b.w,position.y);
        vW = mix((uTurn*aA).w, (uTurn*aB).w, position.y); vN = normalMatrix*n;
        vec4 e = modelViewMatrix*vec4(p,1.); vZ = (-e.z-uMid)/${SIZE.toFixed(1)}; gl_Position = projectionMatrix*e; }` }));
    const ball = new THREE.Mesh(this.balls, new THREE.ShaderMaterial({ uniforms: { ...this.u, uBall: this.ballScale }, fragmentShader: barFrag, vertexShader: `attribute vec4 aA; uniform float uBall; ${place}
      void main(){ vec4 a = thrown(aA); vW = (uTurn*aA).w; vN = normalMatrix*position;
        vec4 e = modelViewMatrix*vec4(a.xyz + position*uR*uBall*a.w,1.); vZ = (-e.z-uMid)/${SIZE.toFixed(1)}; gl_Position = projectionMatrix*e; }` }));
    for (const n of ['position', 'normal', 'color']) this.skin.setAttribute(n, new THREE.BufferAttribute(new Float32Array(MOST * 2 * 9), 3).setUsage(THREE.DynamicDrawUsage));
    // Each solid side keeps one colour of its own, so you can follow it as the slice changes.
    this.skinMesh = new THREE.Mesh(this.skin, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true,
      vertexShader: 'varying vec3 vN, vC; void main(){ vC = color; vN = normalMatrix*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vN, vC; void main(){ ${light} gl_FragColor = vec4(vC*l,1.);
        #include <colorspace_fragment>
      }` }));
    const ink = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
    const flatBar = new THREE.Mesh(this.bars, new THREE.ShaderMaterial({ ...ink, uniforms: this.u, fragmentShader: inkFrag, vertexShader: `attribute vec4 aA, aB; ${place} ${onPaper}
      void main(){ vec4 a = thrown(aA), b = thrown(aB); vec3 d = normalize(b.xyz-a.xyz), s = normalize(cross(d, abs(d.y)<.9 ? vec3(0.,1.,0.) : vec3(1.,0.,0.))), t = cross(d,s);
        lay(mix(a.xyz,b.xyz,position.y) + (s*position.x + t*position.z)*uR*mix(a.w,b.w,position.y)); }` }));
    const flatBall = new THREE.Mesh(this.balls, new THREE.ShaderMaterial({ ...ink, uniforms: { ...this.u, uBall: this.ballScale }, fragmentShader: inkFrag, vertexShader: `attribute vec4 aA; uniform float uBall; ${place} ${onPaper}
      void main(){ vec4 a = thrown(aA); lay(a.xyz + position*uR*uBall*a.w); }` }));
    this.flat.add(flatBar, flatBall); this.flat.visible = false; this.solidShadow.add(bar, ball); this.group.add(this.flat, this.solidShadow);
    for (const o of [bar, ball, flatBar, flatBall, this.skinMesh]) o.frustumCulled = false;
    this.group.add(this.skinMesh);
    this.group.scale.setScalar(SIZE); this.group.visible = false;
  }

  /** Put it somewhere: large in empty space to play with, or small over the desk for the closing scene. */
  stand(x: number, y: number, z: number, size: number, dim: number) { this.group.position.set(x, y, z); this.group.scale.setScalar(size); this.u.uDim.value = dim; this.ink = this.gone = 0; }

  get solid() { return this.made.get(this.shape)!; }
  get matrix() { return this.m; }
  show(shape: ShapeName, mode = this.mode) {
    this.shape = shape; this.mode = mode;
    if (!this.made.has(shape)) this.made.set(shape, makePolytope(shape));
    this.u.uR.value = { tesseract: 0.02, '24-cell': 0.012, '120-cell': 0.0055 }[shape]; this.ballScale.value = shape === '120-cell' ? 1.5 : 2.1;
    if (mode === 'shadow') {
      const { v, e } = this.solid;
      this.fill(this.bars, 'aA', e.map(([a]) => v[a])); this.fill(this.bars, 'aB', e.map(([, b]) => v[b])); this.fill(this.balls, 'aA', v);
    }
    this.skinMesh.visible = mode === 'slice'; this.u.uShadow.value = mode === 'shadow' ? 1 : 0; this.u.uDim.value = mode === 'shadow' ? 0.75 : 0;
    this.dirty = true;
  }
  private fill(g: THREE.InstancedBufferGeometry, name: string, rows: number[][]) {
    const a = g.attributes[name] as THREE.InstancedBufferAttribute, n = Math.min(MOST, rows.length);
    for (let i = 0; i < n; i++) a.setXYZW(i, rows[i][0], rows[i][1], rows[i][2], rows[i][3] ?? 0);
    a.needsUpdate = true; g.instanceCount = n;
  }

  reset() { this.m = straight(); this.dirty = true; }
  slide(v: number) { this.at = v; this.dirty = true; }
  spin(p: Plane, angle: number) { this.by(axis(p[0]), axis(p[1]), angle); }
  /** Turn in the plane that holds a and b. */
  by(a: number[], b: number[], angle: number) { this.m = turn(this.m, a, b, angle); if (++this.turns % 60 === 0) this.m = tidy(this.m); this.dirty = true; }
  /** A drag across the screen: whatever faces sideways or up swings out along w. */
  drag(camera: THREE.Camera, dx: number, dy: number) {
    const e = camera.matrixWorld.elements, W = axis('W');
    this.by([e[0], e[1], e[2], 0], W, dx); this.by([e[4], e[5], e[6], 0], W, dy);
  }

  /** Returns true when what is on show has changed. */
  update(dt: number, camera: THREE.Camera) {
    for (const p of this.spins) this.spin(p, dt * 0.45);
    this.u.uMid.value = camera.position.length();
    if (!this.dirty) return false;
    this.dirty = false;
    if (this.mode === 'shadow') { this.u.uTurn.value.set(...(this.m as Parameters<THREE.Matrix4['set']>)); return true; }
    this.u.uTurn.value.identity();
    const s = this.cut = slice(this.solid, this.m, this.at);
    this.fill(this.bars, 'aA', s.edges.map(([a]) => s.points[a])); this.fill(this.bars, 'aB', s.edges.map(([, b]) => s.points[b])); this.fill(this.balls, 'aA', s.points);
    const { position, normal, color } = this.skin.attributes as Record<string, THREE.BufferAttribute>; let i = 0;
    for (const { cell, normal: n, ring } of s.polys) {
      const f = cell * 0.618034, c = [0, 0.33, 0.62].map(k => 0.5 + 0.4 * Math.cos(6.283 * (k + f)));
      for (let k = 1; k < ring.length - 1; k++) for (const id of [ring[0], ring[k], ring[k + 1]]) {
        if (i >= position.count) break;
        const p = s.points[id]; position.setXYZ(i, p[0], p[1], p[2]); normal.setXYZ(i, n[0], n[1], n[2]); color.setXYZ(i, c[0], c[1], c[2]); i++;
      }
    }
    this.skin.setDrawRange(0, i); position.needsUpdate = normal.needsUpdate = color.needsUpdate = true;
    return true;
  }
}
