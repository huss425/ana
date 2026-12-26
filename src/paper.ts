// Everything drawn in ink: the sheet with the town on it, and the insides of its people.
import * as THREE from 'three';
import { W, H, INK, RED, POND, VAULT, furniture, houses, segs, trees, type PersonDef } from './town';

type Ctx = CanvasRenderingContext2D;
export const FONT = '"Averia Serif Libre", Georgia, serif';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jit = (a: number) => (rnd() - 0.5) * 2 * a;

function texture(w: number, h: number, draw: (g: Ctx) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A pen line: two slightly different passes. */
function pen(g: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, color: string) {
  g.strokeStyle = color; g.lineCap = 'round';
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.2));
  for (const pass of [1, 0.55]) {
    g.lineWidth = w * pass; g.beginPath(); g.moveTo(x0, y0);
    for (let i = 1; i <= n; i++) g.lineTo(x0 + (x1 - x0) * i / n + (i < n ? jit(0.025) : 0), y0 + (y1 - y0) * i / n + (i < n ? jit(0.025) : 0));
    g.stroke();
  }
}
function blob(g: Ctx, x: number, y: number, r: number, wob: number) {
  g.beginPath();
  const ph = rnd() * 6;
  for (let i = 0; i <= 48; i++) {
    const a = i / 48 * Math.PI * 2, q = r * (1 + wob * Math.sin(a * 5 + ph) + wob * 0.6 * Math.sin(a * 8 - ph));
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}

export function townTexture(maxSize: number) {
  const px = Math.min(maxSize, 4096), k = px / W;
  return texture(px, Math.round(px * H / W), g => {
    g.scale(k, k); g.translate(W / 2, H / 2);
    g.fillStyle = '#fbfbf7'; g.fillRect(-W / 2, -H / 2, W, H);
    // exercise-book squares
    g.lineWidth = 0.015; g.strokeStyle = '#cfdcec'; g.beginPath();
    for (let x = -W / 2; x <= W / 2; x += 0.5) { g.moveTo(x, -H / 2); g.lineTo(x, H / 2); }
    for (let z = -H / 2; z <= H / 2; z += 0.5) { g.moveTo(-W / 2, z); g.lineTo(W / 2, z); }
    g.stroke();
    // floors
    for (const h of houses) { g.fillStyle = h.tint; g.fillRect(h.x0 + 0.05, h.z0 - 0.04, h.x1 - h.x0 - 0.02, h.z1 - h.z0 + 0.02); }
    // pond
    g.fillStyle = '#aedcf0'; blob(g, POND.x, POND.z, POND.r, 0.025); g.fill();
    g.strokeStyle = '#3c8fbd'; g.lineWidth = 0.07; g.stroke();
    g.lineWidth = 0.035;
    for (const [x, z, w] of [[-1.2, 3.7, 0.5], [-0.2, 4.4, 0.6], [-1.1, 4.9, 0.4]]) {
      g.beginPath(); g.moveTo(x - w / 2, z); g.quadraticCurveTo(x - w / 4, z - 0.12, x, z); g.quadraticCurveTo(x + w / 4, z + 0.12, x + w / 2, z); g.stroke();
    }
    // trees, cut through like everything else here: rings inside a crown
    for (const t of trees) {
      g.fillStyle = '#bfe3b4'; blob(g, t.x, t.z, t.r, 0.05); g.fill();
      g.strokeStyle = '#3f8a49'; g.lineWidth = 0.06; g.stroke();
      g.fillStyle = '#c99b62'; blob(g, t.x, t.z, t.r * 0.36, 0.03); g.fill();
      g.strokeStyle = '#7c5526'; g.lineWidth = 0.03; g.stroke();
      for (const q of [0.24, 0.12]) { blob(g, t.x, t.z, t.r * q, 0.03); g.stroke(); }
    }
    // furniture
    for (const f of furniture) {
      const w = f.x1 - f.x0, d = f.z1 - f.z0;
      g.globalAlpha = 0.45; g.fillStyle = f.color; g.fillRect(f.x0, f.z0, w, d); g.globalAlpha = 1;
      pen(g, f.x0, f.z0, f.x1, f.z0, 0.05, f.color); pen(g, f.x1, f.z0, f.x1, f.z1, 0.05, f.color);
      pen(g, f.x1, f.z1, f.x0, f.z1, 0.05, f.color); pen(g, f.x0, f.z1, f.x0, f.z0, 0.05, f.color);
      if (f.kind === 'bed') { g.fillStyle = '#fff'; g.fillRect(f.x0 + 0.15, f.z0 + 0.12, w - 0.3, 0.4); pen(g, f.x0, f.z0 + 0.7, f.x1, f.z0 + 0.7, 0.04, f.color); }
      if (f.kind === 'oven') { g.fillStyle = '#d8372c'; blob(g, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, 0.3, 0.1); g.fill(); g.fillStyle = '#f7c531'; blob(g, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, 0.15, 0.12); g.fill(); }
      if (f.kind === 'table') { g.fillStyle = '#e7b465'; for (let i = 0; i < 3; i++) { blob(g, f.x0 + w * 0.5 + jit(w * 0.25), f.z0 + d * (0.2 + 0.3 * i), 0.13, 0.05); g.fill(); } }
      if (f.kind === 'desk') { g.fillStyle = '#fff'; g.fillRect(f.x0 + w * 0.3, f.z0 + d * 0.25, w * 0.36, d * 0.5); }
    }
    // gold in the vault
    g.lineWidth = 0.035;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - r % 2; c++) {
      g.fillStyle = '#f7c531'; g.strokeStyle = '#9b7207';
      g.fillRect(VAULT.x0 + 0.35 + c * 0.6 + (r % 2) * 0.3, VAULT.z0 + 0.45 + r * 0.55, 0.5, 0.36);
      g.strokeRect(VAULT.x0 + 0.35 + c * 0.6 + (r % 2) * 0.3, VAULT.z0 + 0.45 + r * 0.55, 0.5, 0.36);
    }
    // walls and locked doors
    for (const s of segs) if (s.kind !== 'thing') pen(g, s.a.x, s.a.z, s.b.x, s.b.z, s.kind === 'lock' ? 0.2 : 0.13, s.color);
    for (const s of segs) if (s.kind === 'lock') {
      const x = (s.a.x + s.b.x) / 2, z = (s.a.z + s.b.z) / 2;
      g.fillStyle = '#fff'; g.strokeStyle = RED; g.lineWidth = 0.06;
      g.beginPath(); g.arc(x, z, 0.2, 0, 7); g.fill(); g.stroke();
      g.fillStyle = RED; g.beginPath(); g.arc(x, z - 0.04, 0.06, 0, 7); g.fill(); g.fillRect(x - 0.025, z - 0.02, 0.05, 0.14);
    }
    g.fillStyle = INK; g.textAlign = 'center'; g.font = `700 0.52px ${FONT}`;
    for (const h of houses) g.fillText(h.name, h.label.x, h.label.z);
  });
}

function outline(g: Ctx, sides: number, r: number) {
  g.beginPath();
  if (!sides) { g.arc(0, 0, r, 0, Math.PI * 2); g.closePath(); return; }
  const pts = Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + (sides % 2 ? 0 : Math.PI / sides);
    const q = r * (sides === 3 ? 1.22 : sides === 4 ? 1.16 : 1.05);
    return [Math.cos(a) * q, Math.sin(a) * q] as const;
  });
  const n = pts.length;
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; g.arcTo(p[0], p[1], q[0], q[1], r * 0.2); g.lineTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  g.closePath();
}

/** The body quad is this many radii across. */
export const BODY_SPAN = 2.7;

/** A person as only we can see them: skin is a thin line, and the rest is open to view. */
export function personTexture(d: PersonDef) {
  const N = 512;
  return texture(N, N, g => {
    g.translate(N / 2, N / 2); g.scale(N / BODY_SPAN, N / BODY_SPAN);
    outline(g, d.sides, 1); g.fillStyle = d.fill; g.fill();
    g.strokeStyle = d.color; g.lineWidth = 0.13; g.lineJoin = 'round'; g.stroke();
    const front = d.sides === 4 ? 0.82 : d.sides === 6 ? 0.91 : 1;
    // nerve from eye to brain
    g.lineWidth = 0.05; g.strokeStyle = '#8d6a86'; g.beginPath(); g.moveTo(front, 0); g.lineTo(0.4, 0); g.stroke();
    // brain
    g.fillStyle = '#f2a9bd'; g.strokeStyle = '#b35674'; g.lineWidth = 0.035;
    g.beginPath(); g.ellipse(0.36, 0, 0.2, 0.27, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath();
    for (const s of [-1, 1]) { g.moveTo(0.25, s * 0.05); g.quadraticCurveTo(0.45, s * 0.05, 0.34, s * 0.13); g.quadraticCurveTo(0.24, s * 0.18, 0.44, s * 0.18); }
    g.stroke();
    // gullet and stomach
    g.strokeStyle = '#a87a3b'; g.lineWidth = 0.05;
    g.beginPath(); g.moveTo(0.1, 0.2); g.quadraticCurveTo(0, 0.05, -0.1, 0.1); g.stroke();
    g.fillStyle = '#fff6dc'; g.beginPath(); g.ellipse(-0.2, 0.17, 0.36, 0.27, 0.15, 0, 7); g.fill(); g.stroke();
    g.save(); g.translate(-0.2, 0.17); swallowed(g, d.swallowed); g.restore();
    // eye, the only opening onto their world
    g.fillStyle = '#fff'; g.strokeStyle = d.color; g.lineWidth = 0.05;
    g.beginPath(); g.arc(front - 0.03, 0, 0.17, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#16204d'; g.beginPath(); g.arc(front + 0.04, 0, 0.085, 0, 7); g.fill();
  });
}

function swallowed(g: Ctx, what: PersonDef['swallowed']) {
  g.lineWidth = 0.035;
  if (what === 'key') {
    g.strokeStyle = '#7d5a00'; g.lineWidth = 0.13; key(g); g.strokeStyle = '#ffc21a'; g.lineWidth = 0.075; key(g);
  } else if (what === 'bun') {
    g.fillStyle = '#dc9440'; g.strokeStyle = '#8a5416'; g.beginPath(); g.ellipse(0, 0, 0.2, 0.14, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-0.08, -0.07); g.lineTo(-0.03, 0.05); g.moveTo(0.04, -0.07); g.lineTo(0.09, 0.05); g.stroke();
  } else if (what === 'coin') {
    g.fillStyle = '#c9cfd8'; g.strokeStyle = '#6b7482'; g.beginPath(); g.arc(0, 0, 0.13, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(0, 0, 0.07, 0, 7); g.stroke();
  } else if (what === 'fish') {
    g.strokeStyle = '#51708a'; g.lineWidth = 0.04; g.beginPath(); g.moveTo(-0.22, 0); g.lineTo(0.14, 0);
    for (const x of [-0.1, -0.01, 0.08]) { g.moveTo(x, -0.09); g.lineTo(x, 0.09); }
    g.moveTo(-0.22, -0.08); g.lineTo(-0.16, 0); g.lineTo(-0.22, 0.08); g.stroke();
    g.fillStyle = '#51708a'; g.beginPath(); g.arc(0.19, 0, 0.07, 0, 7); g.fill();
  } else if (what === 'apple') {
    g.fillStyle = '#e2513f'; g.beginPath(); g.arc(-0.06, 0, 0.13, 0, 7); g.arc(0.06, 0, 0.13, 0, 7); g.fill();
    g.strokeStyle = '#5c3a16'; g.beginPath(); g.moveTo(0, -0.1); g.lineTo(0.04, -0.2); g.stroke();
  }
}
function key(g: Ctx) {
  g.lineCap = 'round'; g.beginPath(); g.arc(-0.15, 0, 0.09, 0, 7); g.moveTo(-0.06, 0); g.lineTo(0.24, 0);
  g.moveTo(0.23, 0); g.lineTo(0.23, 0.11); g.moveTo(0.13, 0); g.lineTo(0.13, 0.09); g.stroke();
}

export const heartTexture = () => texture(128, 128, g => {
  g.translate(64, 60); g.scale(52, 52); g.fillStyle = '#e02b3c'; g.strokeStyle = '#8c1020'; g.lineWidth = 0.1;
  g.beginPath(); g.moveTo(0, 0.85); g.bezierCurveTo(-1.3, -0.1, -0.7, -1.05, 0, -0.4); g.bezierCurveTo(0.7, -1.05, 1.3, -0.1, 0, 0.85); g.fill(); g.stroke();
});
export const alarmTexture = () => texture(128, 128, g => {
  g.fillStyle = RED; g.font = `700 120px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 64, 68);
});
/** A fingertip as the plane cuts it: skin, flesh and bone. */
export const fingerTexture = () => texture(256, 256, g => {
  g.translate(128, 128); g.scale(122, 122);
  for (const [r, c] of [[1, '#c98563'], [0.93, '#f3bfa0'], [0.8, '#e98f82'], [0.42, '#c65b57'], [0.38, '#fdf3df'], [0.16, '#e9b3a0']] as const) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
});
