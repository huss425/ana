// Chapter 4. The creature's 3D slice is ray-marched on the graphics chip, inside the ordinary room.
import * as THREE from 'three';
import { FLOOR, makeFigure, type Fade } from './room';
import { HALF, MELT, REACH, bones, bounds, countPieces, eyes, near, sway, turn, type Bone } from './creature';
import { FONT } from './paper';

export const CENTER = new THREE.Vector3(0, 2, 32);
const THICK = 1.9; // how deep a human body is in w, for the flip
const NB = bones.length, NE = eyes.length;

const body = `
  uniform vec4 uA[${NB}], uB[${NB}], uE[${NE}]; uniform vec2 uR[${NB}]; uniform float uER[${NE}]; uniform float uW; uniform int uN, uNE;
  float seg(vec4 p, vec4 a, vec4 b, vec2 r){ vec4 q=p-a, d=b-a; float h=clamp(dot(q,d)/dot(d,d),0.,1.); return length(q-d*h)-mix(r.x,r.y,h); }
  float skin(vec3 p){ vec4 q=vec4(p,uW); float d=1e3;
    for(int i=0;i<${NB};i++){ if(i>=uN) break; float e=seg(q,uA[i],uB[i],uR[i]), h=max(${MELT.toFixed(1)}-abs(d-e),0.)/${MELT.toFixed(1)}; d=min(d,e)-h*h*${(MELT / 4).toFixed(2)}; }
    return d; }
  float eyeAt(vec3 p){ float d=1e3; for(int i=0;i<${NE};i++){ if(i>=uNE) break; d=min(d, length(vec4(p,uW)-uE[i])-uER[i]); } return d; }
  float map(vec3 p){ return min(skin(p), eyeAt(p)); }`;

function badgeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#20306e'; g.textAlign = 'center'; g.font = `700 104px ${FONT}`; g.fillText('YOU', 128, 212);
  g.translate(186, 66); g.scale(34, 34); g.fillStyle = '#e02b3c';
  g.beginPath(); g.moveTo(0, 0.95); g.bezierCurveTo(-1.4, -0.1, -0.75, -1.15, 0, -0.45); g.bezierCurveTo(0.75, -1.15, 1.4, -0.1, 0, 0.95); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Visit {
  group = new THREE.Group();
  w = -REACH; angle = 0; pieces = 0;
  mode: 'slide' | 'turn' = 'slide';
  private live: Bone[] = [];
  private u: Record<string, { value: any }>;
  private beast: THREE.Mesh; private shade: THREE.Mesh;
  private watcher: THREE.Group; private turned: THREE.Group;
  private cut: Fade = { value: 0, keep: { value: 1e3 }, badge: { value: null } };
  private dark = new THREE.WebGLRenderTarget(116, 76, { depthBuffer: false }); private small = new THREE.Scene(); private lens = new THREE.Camera();
  // The creature is drawn on a smaller picture of its own, then laid into the room at its true depth.
  detail = 0.7;
  private low = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) }); private lowScene = new THREE.Scene();
  private pane: THREE.Mesh; private size = new THREE.Vector2();
  private counted = NaN; private countAt = 0;

  constructor(private calm: () => boolean) {
    this.u = {
      uA: { value: bones.map(() => new THREE.Vector4()) }, uB: { value: bones.map(() => new THREE.Vector4()) },
      uR: { value: bones.map(b => new THREE.Vector2(b.ra, b.rb)) },
      uE: { value: eyes.map(e => new THREE.Vector4(...e.c)) }, uER: { value: eyes.map(e => e.r) },
      uW: { value: 0 }, uN: { value: 0 }, uNE: { value: 0 }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() }, uT: { value: 0 }, uPx: { value: 0.001 }, uCam: { value: new THREE.Vector3() },
    };
    const inBox = `uniform vec3 uLo, uHi; varying vec3 vP; void main(){ vP = mix(uLo, uHi, step(0., position)); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
    this.beast = new THREE.Mesh(new THREE.BoxGeometry(HALF[0] * 2, HALF[1] * 2, HALF[2] * 2), new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide,
      vertexShader: inBox,
      fragmentShader: `uniform mat4 projectionMatrix, modelViewMatrix; uniform vec3 uCam, uLo, uHi; uniform float uT, uPx; varying vec3 vP; ${body}
        void main(){
          vec3 rd = normalize(vP-uCam);
          vec3 a = (uLo-uCam)/rd, b = (uHi-uCam)/rd, lo = min(a,b), hi = max(a,b);
          float t = max(max(lo.x,max(lo.y,lo.z)),0.), end = min(hi.x,min(hi.y,hi.z)), d = 1.;
          float miss = 1e3, tm = t, cover = 1.; // how narrowly the ray misses, for a soft outline
          for(int i=0;i<72;i++){ d = map(uCam+rd*t); if(d/max(t,1.)<miss){ miss = d/max(t,1.); tm = t; } if(d<.03 || t>end) break; t += max(d*.93,.02); }
          if(d>.25 || t>end){ cover = 1.-miss/uPx; if(cover<=0.) discard; t = tm; }
          vec3 p = uCam+rd*t; vec2 e = vec2(.06,-.06);
          vec3 n = normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
          float f = 1.-max(dot(n,-rd),0.), sun = .5+.5*dot(n,normalize(vec3(-.35,.8,.5)));
          vec3 c = .56+.44*cos(6.283*(vec3(.0,.33,.62)+f*1.05+p.y*.012+uW*.018+uT*.03));
          c = mix(vec3(.10,.06,.25)+c*.16, c*1.1, smoothstep(.08,.72,f))*mix(.55,1.12,sun)+pow(f,4.)*.35;
          if(eyeAt(p)<skin(p)){
            vec3 o = uE[0].xyz; float best = 1e3;
            for(int i=0;i<${NE};i++){ if(i>=uNE) break; float g = length(vec4(p,uW)-uE[i])-uER[i]; if(g<best){ best=g; o=uE[i].xyz; } }
            float k = dot(normalize(p-o), normalize(uCam-o));
            c = vec3(.98,.96,.9)*mix(.6,1.05,sun);
            c = mix(c, vec3(.95,.35,.62)*mix(.6,1.1,sun), smoothstep(.80,.82,k)); c = mix(c, vec3(.05,.03,.12), smoothstep(.91,.925,k));
            c += smoothstep(.985,.995,dot(n,normalize(vec3(-.3,.7,.65))))*.9;
          }
          gl_FragColor = vec4(c*cover,cover);
          vec4 q = projectionMatrix*modelViewMatrix*vec4(p,1.); gl_FragDepth = .5+.5*q.z/q.w;
        }`,
    }));
    this.beast.position.copy(CENTER);
    this.lowScene.add(this.beast);
    this.pane = new THREE.Mesh(this.beast.geometry, new THREE.ShaderMaterial({
      uniforms: { uLo: this.u.uLo, uHi: this.u.uHi, uPic: { value: this.low.texture }, uDeep: { value: this.low.depthTexture }, uSize: { value: this.size } }, transparent: true, side: THREE.BackSide, vertexShader: inBox,
      fragmentShader: `uniform sampler2D uPic, uDeep; uniform vec2 uSize;
        void main(){ vec2 u = gl_FragCoord.xy/uSize, e = .6/vec2(textureSize(uPic,0)); vec4 c = texture2D(uPic,u); if(c.a<.02) discard;
          gl_FragDepth = min(texture2D(uDeep,u).r, min(min(texture2D(uDeep,u+e).r, texture2D(uDeep,u-e).r), min(texture2D(uDeep,u+vec2(e.x,-e.y)).r, texture2D(uDeep,u+vec2(-e.x,e.y)).r)));
          gl_FragColor = vec4(c.rgb/c.a, c.a);
          #include <colorspace_fragment>
        }`,
    }));
    this.pane.position.copy(CENTER); this.pane.renderOrder = 2;
    // A soft shadow on the floor, straight under whatever part of it is here. It is worked out on a
    // tiny picture first: being soft, it looks the same and costs almost nothing.
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vQ; void main(){ vQ = position.xy*vec2(${HALF[0].toFixed(1)},${(-HALF[2]).toFixed(1)}); gl_Position = vec4(position.xy,0.,1.); }`,
      fragmentShader: `varying vec2 vQ; ${body}
        void main(){ float m = 1e3; for(int i=0;i<7;i++) m = min(m, map(vec3(vQ.x, -20.+float(i)*6.5, vQ.y))); gl_FragColor = vec4(1.-smoothstep(-1.5,4.,m)); }`,
    }));
    flat.frustumCulled = false; this.small.add(flat);
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(HALF[0] * 2, HALF[2] * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.dark.texture } }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vU; void main(){ gl_FragColor = vec4(.05,.03,.12,.5*texture2D(uMap,vU).r); }`,
    }));
    this.shade.position.set(CENTER.x, FLOOR + 0.35, CENTER.z);

    const look = { top: '#e9b13b', trousers: '#2b3a63', hair: '#3a2118', skin: '#c98a62' };
    this.watcher = makeFigure('stand', look, { value: 0 }); this.watcher.position.set(43, FLOOR, 50); this.watcher.rotation.y = 1.15;
    this.cut.badge!.value = badgeTexture();
    this.turned = makeFigure('wave', look, this.cut); this.turned.position.set(0, FLOOR, 36); this.turned.rotation.y = Math.PI;
    const glow = new THREE.PointLight('#fff0da', 1.5, 0, 0); glow.position.set(24, 46, 96);
    this.group.add(this.pane, this.shade, this.watcher, this.turned, glow);
    this.group.visible = false;
  }

  /** Returns true when the number of separate pieces has changed. */
  update(time: number, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer) {
    const slide = this.mode === 'slide';
    this.pane.visible = false; this.watcher.visible = slide; this.turned.visible = !slide;
    this.beast.visible = this.shade.visible = slide && Math.abs(this.w) < REACH - 0.5;
    if (!slide) {
      const { stretch, keep } = turn(this.angle, THICK);
      this.turned.scale.x = stretch; this.cut.keep!.value = keep;
      const whole = keep > 14; this.turned.traverse(o => { o.castShadow = whole; });
      return false;
    }
    sway(this.calm() ? 0 : time, this.live);
    const body = near(this.w, this.live), box = bounds(this.w, body), seen = eyes.filter(e => Math.abs(this.w - e.c[3]) < e.r);
    if (box) { this.u.uLo.value.fromArray(box.lo); this.u.uHi.value.fromArray(box.hi); } else this.beast.visible = this.shade.visible = false;
    this.u.uNE.value = seen.length; seen.forEach((e, i) => { this.u.uE.value[i].set(...e.c); this.u.uER.value[i] = e.r; });
    this.u.uN.value = body.length;
    body.forEach((b, i) => { this.u.uA.value[i].set(...b.a); this.u.uB.value[i].set(...b.b); this.u.uR.value[i].set(b.ra, b.rb); });
    this.u.uW.value = this.w; this.u.uT.value = this.calm() ? 0 : time;
    if (this.shade.visible) { renderer.setRenderTarget(this.dark); renderer.render(this.small, this.lens); renderer.setRenderTarget(null); }
    this.beast.updateWorldMatrix(true, false);
    this.beast.worldToLocal(this.u.uCam.value.copy(camera.position));
    this.pane.visible = this.beast.visible;
    if (this.beast.visible) {
      renderer.getDrawingBufferSize(this.size); this.low.setSize(Math.ceil(this.size.x * this.detail), Math.ceil(this.size.y * this.detail));
      this.u.uPx.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / this.low.height;
      renderer.setClearColor(0, 0); renderer.setRenderTarget(this.low); renderer.render(this.lowScene, camera); renderer.setRenderTarget(null); renderer.setClearColor(0, 1);
    }
    if (time - this.countAt < (this.w === this.counted ? 0.5 : 0.1)) return false;
    this.counted = this.w; this.countAt = time;
    const n = countPieces(this.w, this.live), changed = n !== this.pieces;
    this.pieces = n;
    return changed;
  }

  /** The map: all of the creature from above, across w, with our whole world as one upright line. */
  drawMap(cv: HTMLCanvasElement, thumb: number) {
    const k = Math.min(devicePixelRatio, 2), W = cv.clientWidth, H = cv.clientHeight;
    if (!W) return;
    if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    const g = cv.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#e3e8f6'; g.fillRect(0, 0, W, H);
    if (this.mode === 'slide') {
      const px = (w: number) => thumb / 2 + (w / REACH + 1) / 2 * (W - thumb), s = H / (HALF[0] * 2 - 6), py = (x: number) => H / 2 + x * s;
      const paint = (color: string) => {
        g.fillStyle = color; g.beginPath();
        for (const b of this.live) for (let i = 0; i <= 14; i++) {
          const h = i / 14, m = (j: number) => b.a[j] + (b.b[j] - b.a[j]) * h, r = b.ra + (b.rb - b.ra) * h;
          const x = px(m(3)), y = py(m(0)), rx = r * (W - thumb) / (REACH * 2);
          g.moveTo(x + rx, y); g.ellipse(x, y, rx, r * s, 0, 0, 7);
        }
        g.fill();
      };
      paint('#8a94c4');
      const x = px(this.w);
      g.save(); g.beginPath(); g.rect(x - 5, 0, 10, H); g.clip(); paint('#d62f86'); g.restore();
      g.fillStyle = '#20306e'; g.fillRect(x - 1.25, 0, 2.5, H);
    } else {
      // From above: our space is the level line, and w runs up and down.
      const cx = W / 2, cy = H / 2, R = H * 0.44, c = Math.cos(this.angle), s = Math.sin(this.angle);
      g.fillStyle = '#20306e'; g.fillRect(0, cy - 1.25, W, 2.5);
      g.save(); g.translate(cx, cy); g.rotate(-this.angle);
      g.fillStyle = '#e9b13b'; g.beginPath(); g.roundRect(-R, -5, R * 2, 10, 5); g.fill(); g.restore();
      g.fillStyle = '#e02b3c'; g.beginPath(); g.arc(cx + c * R * 0.6, cy - s * R * 0.6, 6, 0, 7); g.fill();
      g.font = `400 14px ${FONT}`; g.fillStyle = '#20306e'; g.textAlign = 'left'; g.fillText('our space', 8, cy - 8);
    }
  }
}
