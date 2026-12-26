// Our world: the desk the paper lies on, the shut room around it, and the person leaning over it.
// 30 units = 1 metre. The paper is at y = 0, the floor at FLOOR.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const FLOOR = -22.5;
const X0 = -72, X1 = 72, Z0 = -48, Z1 = 66, TOP = 56;
export const STREET = new THREE.Vector3(34, FLOOR, 112);
export const DESKSIDE = new THREE.Vector3(0, FLOOR, 18);

/** 0 = whole, 1 = gone. The edge of a disappearing body takes the colours of the fourth direction. */
export interface Fade { value: number; plain?: { value: number }; keep?: { value: number }; badge?: { value: THREE.Texture | null } }
function fading(m: THREE.MeshLambertMaterial, fade: Fade, badge = false) {
  if (fade.keep) m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    s.uniforms.uFade = fade; s.uniforms.uPlain = fade.plain ?? { value: 0 };
    s.uniforms.uKeep = fade.keep ?? { value: 1e4 }; s.uniforms.uBadge = fade.badge ?? { value: null }; s.uniforms.uHasBadge = { value: badge && fade.badge ? 1 : 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vL, vF;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = (modelMatrix * vec4(position, 1.)).xyz; vL = position; vF = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP, vL, vF; uniform float uFade, uPlain, uKeep, uHasBadge; uniform sampler2D uBadge;
      float n3(vec3 p){ return .5 + .25*sin(p.x*1.1+sin(p.y*.9)*1.7) + .25*sin(p.z*1.3+p.y*.7+sin(p.x*.8)*1.9); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (abs(vL.x) > uKeep) discard;
      if (uHasBadge > .5 && vF.z < 0.) { vec2 q = vec2(-vL.x/9. + .5, (vL.y - 31.)/9.);
        if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec4 b = texture2D(uBadge, q); diffuseColor.rgb = mix(diffuseColor.rgb, b.rgb, b.a); } }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      // Where the slice has cut a body open, its far inside shows. Paint that as the cut face.
      if (uKeep < 1e2 && !gl_FrontFacing) gl_FragColor.rgb = .6 + .4*cos(6.283*(vec3(.0,.33,.62) + vL.y*.045));
      if (uFade > 0.) { float e = n3(vP) - uFade*1.12 + .06; if (e < 0.) discard;
        vec3 ir = .55 + .45*cos(6.283*(vec3(.0,.33,.62) + vP.y*.05 + e*3.));
        gl_FragColor.rgb = mix(ir*1.5, gl_FragColor.rgb, max(uPlain, smoothstep(0., .13, e))); }`);
  };
  return m;
}

/** One draw call per material instead of one per box, which small laptops need. */
function merged(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const sets = new Map<string, { m: THREE.Material; cast: boolean; recv: boolean; geos: THREE.BufferGeometry[] }>();
  g.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material, k = `${m.uuid}${o.castShadow}${o.receiveShadow}`;
    if (!sets.has(k)) sets.set(k, { m, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    sets.get(k)!.geos.push(geo.applyMatrix4(o.matrixWorld)); o.geometry.dispose();
  });
  const out = new THREE.Group();
  for (const s of sets.values()) {
    const o = new THREE.Mesh(mergeVertices(mergeGeometries(s.geos)), s.m);
    o.castShadow = s.cast; o.receiveShadow = s.recv; out.add(o);
  }
  return out;
}

const cache = new Map<string, THREE.MeshLambertMaterial>();
const shared = (color: string) => { if (!cache.has(color)) cache.set(color, new THREE.MeshLambertMaterial({ color })); return cache.get(color)!; };
const mat = (color: string, extra?: THREE.MeshLambertMaterialParameters) => extra ? new THREE.MeshLambertMaterial({ color, ...extra }) : shared(color);

export type Look = { top: string; trousers: string; hair: string; skin: string };

export function makeFigure(pose: 'lean' | 'stand' | 'wave', look: Look, fade: Fade) {
  const g = new THREE.Group();
  const M = (c: string) => fading(new THREE.MeshLambertMaterial({ color: c }), fade);
  const top = fading(new THREE.MeshLambertMaterial({ color: look.top }), fade, true), trousers = M(look.trousers), skin = M(look.skin), hair = M(look.hair), shoe = M('#2b2430'), dark = M('#1b1620');
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, a.distanceTo(b), 8, 20), m);
    o.position.copy(a).lerp(b, 0.5);
    o.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
    g.add(o); return o;
  };
  const ball = (p: THREE.Vector3, r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), m);
    o.position.copy(p); o.scale.set(sx, sy, sz); g.add(o); return o;
  };
  for (const s of [-1, 1]) {
    limb(v(s * 2.7, 25, 0), v(s * 3, 13.5, -0.4), 2.35, trousers);
    limb(v(s * 3, 13.5, -0.4), v(s * 3.1, 3, 0.8), 1.9, trousers);
    ball(v(s * 3.2, 1.3, -0.9), 1.9, shoe, 0.95, 0.7, 1.9);
  }
  const lean = pose === 'lean';
  const chest = lean ? v(0, 36.5, -4.4) : v(0, 37.5, 0), neck = lean ? v(0, 42.2, -8) : v(0, 44, -0.2), head = lean ? v(0, 45.2, -10.9) : v(0, 47.7, -0.6);
  ball(v(0, 26.5, 0), 4.7, trousers, 1, 0.75, 0.75);
  limb(v(0, 28.5, -0.4), chest, 4.5, top).scale.z = 0.8;
  limb(chest.clone().add(v(-3.8, 2.2, -1)), chest.clone().add(v(3.8, 2.2, -1)), 2.9, top);
  limb(chest.clone().add(v(0, 4, lean ? -2 : 0)), neck, 1.5, skin);
  const headG = new THREE.Group(); headG.position.copy(head); headG.rotation.x = lean ? -0.85 : 0;
  const hb = (p: THREE.Vector3, r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1) => { const o = ball(p, r, m, sx, sy, sz); g.remove(o); headG.add(o); };
  hb(v(0, 0, 0), 3.2, skin, 0.92, 1.14, 1);
  hb(v(0, 1.1, 0.75), 3.35, hair, 0.98, 1.0, 0.98);
  hb(v(0, 3.5, 2.9), 1.5, hair);
  hb(v(0, -0.5, -3.2), 0.5, skin, 0.8, 1.2, 1);
  for (const s of [-1, 1]) { hb(v(s * 2.95, -0.3, 0), 0.75, skin, 0.5, 1, 0.8); hb(v(s * 1.1, 0.15, -2.98), 0.34, dark); }
  g.add(headG);
  const arm = (s: number, elbow: THREE.Vector3, hand: THREE.Vector3) => {
    const sh = chest.clone().add(v(s * 5.4, 2, -1));
    limb(sh, elbow, 1.65, top); limb(elbow, elbow.clone().lerp(hand, 0.82), 1.4, top);
    limb(elbow.clone().lerp(hand, 0.85), hand, 0.95, skin);
    return hand;
  };
  if (lean) {
    const h = arm(1, v(8.6, 31, -9.5), v(4.6, 26.6, -17));
    const tip = v(3, 24.2, -18.8);
    limb(h, tip.clone().add(v(0.35, 0.1, 0.2)), 0.42, skin); limb(h.clone().add(v(-0.9, -0.3, 0.6)), tip.clone().add(v(-0.35, 0, 0.5)), 0.42, skin);
    for (const i of [0, 1, 2]) limb(h.clone().add(v(0.5 + i * 0.35, -0.2, 0.2)), h.clone().add(v(0.3 + i * 0.6, -1.7, -0.5 + i * 0.3)), 0.4, skin);
    const l = arm(-1, v(-9.6, 30, -5), v(-13.2, 23.8, -9.5));
    for (const i of [0, 1, 2, 3]) limb(l, l.clone().add(v(-0.9 + i * 0.7, -0.6, -2.1)), 0.4, skin);
  } else {
    if (pose === 'wave') arm(1, v(12.4, 41.5, -1.5), v(12.8, 51.5, -3)); else arm(1, v(8, 32, 0.6), v(8.2, 24.5, -1.8));
    arm(-1, v(-8, 32, 0.6), v(-8.2, 24.5, -1.8));
  }
  g.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; } });
  return merged(g);
}

function woodTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    g.fillStyle = ['#a8714a', '#9b6641', '#b17a52', '#a26b45'][(i * 3) % 4]; g.fillRect(i * 128, 0, 128, 1024);
    g.strokeStyle = 'rgba(70,35,15,.16)';
    for (let k = 0; k < 14; k++) { const x = i * 128 + Math.random() * 128; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 8, 340, x - 8, 680, x, 1024); g.stroke(); }
    g.fillStyle = 'rgba(45,20,10,.55)'; g.fillRect(i * 128, 0, 3, 1024); g.fillRect(i * 128, (i * 377) % 1024, 128, 3);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** The near top beam, which steps aside while something reaches in. */
export const nearBeam = new THREE.MeshBasicMaterial({ color: '#f6efe2', transparent: true });

export function makeRoom() {
  const g = new THREE.Group();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material, parent: THREE.Object3D = g) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  };
  const floorY = (h: number) => FLOOR + h / 2;
  const wood = mat('#8a5533'), woodDark = mat('#5d3522'), cloth = mat('#2f5f78'), white = mat('#efe9dd'), brass = mat('#d8a63c');

  // Desk. Its top sits just under the paper.
  box(0, -0.65, 0, 33, 1.2, 21, wood);
  for (const x of [-15, 15]) for (const z of [-9, 9]) box(x, (FLOOR - 1.2) / 2, z, 1.5, -FLOOR - 1.2, 1.5, woodDark);
  box(0, -2.6, -9.6, 29, 2.8, 0.8, woodDark);
  // Desk lamp
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.5, 32), brass); lampBase.position.set(-14.4, 0.2, -8.7);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 15, 12), brass); stem.position.set(-14.4, 7.6, -8.7);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 3, 3.2, 32, 1, true), mat('#d8372c', { side: THREE.DoubleSide, emissive: '#5a0f08' })); shade.position.set(-13.4, 15.8, -8.2); shade.rotation.z = 0.35;
  g.add(lampBase, stem, shade);

  // Room shell. Every side faces inwards, so from outside you look straight through it.
  const wt = woodTexture(); wt.repeat.set(3, 2.4);
  const side = (w: number, h: number, x: number, y: number, z: number, rx: number, ry: number, m: THREE.MeshLambertMaterial) => {
    m.shadowSide = THREE.DoubleSide;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; o.castShadow = true; g.add(o); return o;
  };
  const wx = X1 - X0, wz = Z1 - Z0, wh = TOP - FLOOR, cy = (TOP + FLOOR) / 2, cz = (Z0 + Z1) / 2;
  const paint = () => mat('#d9785c');
  side(wx, wz, 0, FLOOR, cz, -Math.PI / 2, 0, mat('#ffffff', { map: wt }));
  side(wx, wh, 0, cy, Z0, 0, 0, paint()); side(wx, wh, 0, cy, Z1, 0, Math.PI, paint());
  side(wz, wh, X0, cy, cz, 0, Math.PI / 2, paint()); side(wz, wh, X1, cy, cz, 0, -Math.PI / 2, paint());
  const ceil = side(wx, wz, 0, TOP, cz, Math.PI / 2, 0, mat('#f3e4d2')); ceil.castShadow = false;
  // The cut edge of walls, like a line drawn around a room on paper
  const edge = new THREE.MeshBasicMaterial({ color: '#f6efe2' });
  const rim = (x: number, y: number, z: number, w: number, h: number, d: number) => { const o = box(x, y, z, w, h, d, edge); o.castShadow = false; };
  rim(0, TOP, Z0, wx + 1.6, 1.6, 1.6);
  box(0, TOP, Z1, wx - 1.6, 1.6, 1.6, nearBeam).castShadow = false;
  for (const x of [X0, X1]) { rim(x, TOP, cz, 1.6, 1.6, wz + 1.6); for (const z of [Z0, Z1]) rim(x, cy, z, 1.6, wh, 1.6); }
  for (const z of [Z0, Z1]) rim(0, FLOOR, z, wx + 1.6, 1.2, 1.6);
  for (const x of [X0, X1]) rim(x, FLOOR, cz, 1.6, 1.2, wz + 1.6);

  // Rug
  const rug = new THREE.Mesh(new THREE.CircleGeometry(33, 64).rotateX(-Math.PI / 2), mat('#2c4a6e')); rug.position.set(0, FLOOR + 0.12, 14); rug.receiveShadow = true;
  const rug2 = new THREE.Mesh(new THREE.RingGeometry(26, 28.5, 64).rotateX(-Math.PI / 2), mat('#e9c46a')); rug2.position.set(0, FLOOR + 0.2, 14); rug2.receiveShadow = true;
  g.add(rug, rug2);
  // Bed
  box(-50, floorY(9), 32, 36, 9, 62, woodDark); box(-50, FLOOR + 11.5, 32, 33, 6, 59, white); box(-50, FLOOR + 13.4, 41, 35, 4.4, 42, cloth);
  box(-50, FLOOR + 16, 9, 22, 4, 11, white); box(-50, FLOOR + 14, 1.4, 37, 28, 2, woodDark);
  // Bookcase
  box(-43, floorY(62), -46.4, 46, 62, 1.6, woodDark);
  for (const x of [-66, -20]) box(x, floorY(62), -41.5, 1.6, 62, 11, wood);
  const spines = ['#d8372c', '#2f5f78', '#e9c46a', '#efe9dd', '#3f7d58', '#7a4d8c', '#c4730f'].map(c => mat(c));
  for (let s = 0; s < 5; s++) {
    box(-43, FLOOR + 1 + s * 15, -41.5, 46, 1.4, 11, wood);
    if (s < 4) for (let x = -64, i = s * 5; x < -24 + s * 2; i++) { const w = 1.6 + ((i * 37) % 10) / 6, h = 8.5 + ((i * 53) % 9) / 2; box(x + w / 2, FLOOR + 1.7 + s * 15 + h / 2, -41, w - 0.15, h, 7.5, spines[(i * 5) % 7]); x += w; }
  }
  // Window, with night behind it
  box(14, 21, -47.4, 30, 34, 1.4, white);
  for (const x of [7.4, 20.6]) for (const y of [13.4, 28.6]) box(x, y, -46.9, 12, 14, 1, mat('#1b3f78', { emissive: '#274f94', emissiveIntensity: 0.7 }));
  // Chest and plant
  box(52, floorY(24), -39, 32, 24, 16, wood); for (const y of [6, 17]) { box(52, FLOOR + y, -30.7, 28, 9, 0.6, woodDark); box(52, FLOOR + y, -30.2, 4, 1, 0.8, brass); }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(4, 3, 7, 24), mat('#e9c46a')); pot.position.set(58, FLOOR + 27.5, -39); pot.castShadow = true; g.add(pot);
  const leaf = mat('#3f8a49', { side: THREE.DoubleSide });
  for (let i = 0; i < 11; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), leaf); const a = i * 2.4, r = 2 + i * 0.32; l.scale.set(1.5, 6, 0.5); l.position.set(58 + Math.cos(a) * r, FLOOR + 36 - i * 0.2, -39 + Math.sin(a) * r); l.rotation.set(Math.sin(a) * 0.6, -a, -Math.cos(a) * 0.6); l.castShadow = true; g.add(l); }
  // The bolted door
  box(70.9, floorY(58), 22, 1.6, 58, 28, woodDark); box(70, floorY(55), 22, 1.4, 55, 25, mat('#2f7d6b'));
  for (const y of [18, 30, 42]) { box(68.8, FLOOR + y, 13.5, 1.6, 2.6, 13, brass); box(68.6, FLOOR + y, 8, 2.4, 4, 2, woodDark); }
  // Chair, pushed aside
  const chair = new THREE.Group(); chair.position.set(33, FLOOR, 24); chair.rotation.y = -0.7; g.add(chair);
  box(0, 13.5, 0, 13, 1.4, 13, wood, chair); box(0, 23, 6, 13, 8, 1, wood, chair);
  for (const x of [-5.6, 5.6]) for (const z of [-5.6, 5.6]) box(x, z > 0 ? 13 : 6.5, z, 1.2, z > 0 ? 26 : 13, 1.2, woodDark, chair);

  // Outside: a night street with neighbours in it
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2), mat('#2c5a4a')); ground.position.y = FLOOR - 0.8; ground.receiveShadow = true; g.add(ground);
  const road = box(0, FLOOR - 0.65, 122, 1700, 0.3, 58, mat('#3a4563')); road.castShadow = false;
  const path = box(0, FLOOR - 0.5, 86, 1700, 0.4, 16, mat('#8089a8')); path.castShadow = false;
  for (let i = -8; i <= 8; i++) box(i * 46, FLOOR - 0.42, 124, 20, 0.1, 1.6, mat('#cfd5e6')).castShadow = false;
  const lit = new THREE.MeshBasicMaterial({ color: '#ffd37a' });
  const houseCols = ['#6a6fa5', '#87658f', '#4f7f94'];
  [[-190, -10], [190, 0], [-320, 10], [330, -20]].forEach(([x, z], i) => {
    const h = 74 + (i * 31) % 30; box(x, floorY(h), z, 104, h, 84, mat(houseCols[i % 3]));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 76, 38, 4, 1).rotateY(Math.PI / 4), mat('#3d3560')); roof.position.set(x, FLOOR + h + 19, z); roof.castShadow = true; g.add(roof);
    const f = z > 120 ? z - 42.4 : z + 42.4;
    for (const wx2 of [-30, 0, 30]) if ((i + wx2 / 30) % 3) box(x + wx2, FLOOR + 42, f, 14, 18, 0.6, lit).castShadow = false;
    box(x + (i % 2 ? 30 : -30), FLOOR + 14, f, 16, 28, 0.6, woodDark);
  });
  for (const [x, z] of [[-108, 44], [106, 60], [-100, -40], [112, -60]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 26, 10), woodDark); t.position.set(x, FLOOR + 12, z); t.castShadow = true; g.add(t);
    for (const [dx, dy, dz, r] of [[0, 36, 0, 15], [8, 30, 5, 11], [-8, 31, -4, 12]]) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat('#2f7a55')); c.position.set(x + dx, FLOOR + dy, z + dz); c.castShadow = true; g.add(c); }
  }
  // Street lamp
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 74, 12), mat('#1f2438')); post.position.set(130, FLOOR + 37, 92); post.castShadow = true;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff0c4' })); bulb.position.set(130, FLOOR + 77, 92); g.add(post, bulb);
  return merged(g);
}

/** Five fingertips of something with one more dimension. Each is the 3D slice of a 4D ball:
 *  at distance w from our space its radius here is sqrt(R² - w²), and beyond R it is not here at all. */
export class Visitor {
  group = new THREE.Group();
  private tips: { mesh: THREE.Mesh; R: number; lag: number; home: THREE.Vector3 }[] = [];
  private time = { value: 0 };
  constructor() {
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: this.time },
      vertexShader: `uniform float uT; varying vec3 vN, vV, vQ;
        void main(){ vec3 p = position; float w = sin(p.x*4.+uT*1.3)*sin(p.y*3.7-uT)*sin(p.z*4.3+uT*.7);
          p += normal*w*.1; vQ = p; vec4 e = modelViewMatrix*vec4(p,1.); vV = -e.xyz; vN = normalMatrix*normal; gl_Position = projectionMatrix*e; }`,
      fragmentShader: `uniform float uT; varying vec3 vN, vV, vQ;
        void main(){ float f = 1. - max(dot(normalize(vN), normalize(vV)), 0.);
          vec3 c = .56 + .44*cos(6.283*(vec3(.0,.33,.62) + f*1.15 + vQ.y*.22 + uT*.05));
          c = mix(vec3(.09,.05,.22), c*1.12, smoothstep(.04,.62,f)) + pow(f,4.)*.45; gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    const at: [number, number, number, number, number][] = [[-17, 38, 1, 8.4, 0], [14, 44, -5, 7, 0.1], [17, 30, 1, 7.4, 0.2], [12, 17, 7, 6.4, 0.3], [-14, 17, 8, 6.6, 0.42]];
    for (const [x, y, z, R, lag] of at) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), m); mesh.castShadow = true;
      this.group.add(mesh); this.tips.push({ mesh, R, lag, home: new THREE.Vector3(x, y, z) });
    }
  }
  /** reach: 0 far away in w, 1 fully here. grip: 0 open, 1 closed on whoever is standing there. */
  pose(reach: number, grip: number, time: number) {
    this.time.value = time;
    for (const t of this.tips) {
      const w = t.R * 1.02 * (1 - THREE.MathUtils.clamp(reach * 1.42 - t.lag, 0, 1)), r2 = t.R * t.R - w * w;
      t.mesh.visible = r2 > 0.02;
      t.mesh.scale.setScalar(Math.sqrt(Math.max(r2, 0.0001)));
      const k = 1 - grip * 0.34;
      t.mesh.position.set(t.home.x * k, t.home.y + Math.sin(time * 1.3 + t.lag * 9) * 0.5, t.home.z * k - 3 * grip);
    }
  }
}
