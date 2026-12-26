// The flat town as pure 2D data: walls, furniture, people, sight lines and path finding.
// Nothing in this file knows that a third dimension exists.

export interface P { x: number; z: number }
export interface Seg { a: P; b: P; color: string; kind: 'wall' | 'lock' | 'thing' }
export interface Disc { x: number; z: number; r: number; color: string }
export interface Rect { x0: number; z0: number; x1: number; z1: number }

export const W = 24, H = 16;
export const INK = '#20306e', RED = '#d8372c';

export const CELL: Rect = { x0: 8, z0: -7, x1: 11, z1: -3.6 };
export const VAULT: Rect = { x0: -11, z0: 4.6, x1: -8.6, z1: 7 };

export interface House extends Rect { name: string; tint: string; label: P }
export const houses: House[] = [
  { name: "Cass's house", x0: -11, z0: -7, x1: -5, z1: -2, tint: '#dcebf5', label: { x: -8, z: -1.35 } },
  { name: 'Bakery', x0: -3, z0: -7, x1: 2.6, z1: -2.4, tint: '#fbe6bd', label: { x: -0.9, z: -1.75 } },
  { name: 'Jail', x0: 5, z0: -7, x1: 11, z1: -1.6, tint: '#e6e3ee', label: { x: 9, z: -0.95 } },
  { name: 'Bank', x0: -11, z0: 2.2, x1: -5, z1: 7, tint: '#d9efdc', label: { x: -9.6, z: 1.75 } },
  { name: 'School', x0: 5.4, z0: 2.2, x1: 11, z1: 7, tint: '#f8d9d4', label: { x: 9.7, z: 1.75 } },
];

const walls: Seg[] = [];
const line = (x0: number, z0: number, x1: number, z1: number, kind: Seg['kind'] = 'wall') =>
  walls.push({ a: { x: x0, z: z0 }, b: { x: x1, z: z1 }, color: kind === 'lock' ? RED : INK, kind });

// Cass's house: door at the bottom, inner wall with an opening
line(-11, -7, -5, -7); line(-11, -7, -11, -2); line(-5, -7, -5, -2);
line(-11, -2, -8.9, -2); line(-7.2, -2, -5, -2); line(-8, -7, -8, -4.9);
// Bakery
line(-3, -7, 2.6, -7); line(-3, -7, -3, -2.4); line(2.6, -7, 2.6, -2.4);
line(-3, -2.4, 0.2, -2.4); line(1.9, -2.4, 2.6, -2.4);
// Jail, with a cell that is shut on all four sides
line(5, -7, 11, -7); line(5, -7, 5, -1.6); line(11, -7, 11, -1.6);
line(5, -1.6, 5.7, -1.6); line(7.4, -1.6, 11, -1.6);
line(CELL.x0, CELL.z0, CELL.x0, CELL.z1);
line(8, -3.6, 8.7, -3.6); line(8.7, -3.6, 10.3, -3.6, 'lock'); line(10.3, -3.6, 11, -3.6);
// Bank, with a sealed vault
line(-11, 2.2, -8, 2.2); line(-6.3, 2.2, -5, 2.2); line(-11, 2.2, -11, 7); line(-5, 2.2, -5, 7); line(-11, 7, -5, 7);
line(-11, 4.6, -8.6, 4.6); line(-8.6, 4.6, -8.6, 5.1); line(-8.6, 5.1, -8.6, 6.5, 'lock'); line(-8.6, 6.5, -8.6, 7);
// School
line(5.4, 2.2, 6.2, 2.2); line(7.9, 2.2, 11, 2.2); line(5.4, 2.2, 5.4, 7); line(11, 2.2, 11, 7); line(5.4, 7, 11, 7);

export interface Furniture extends Rect { kind: 'bed' | 'table' | 'oven' | 'desk'; color: string }
export const furniture: Furniture[] = [
  { kind: 'bed', x0: -10.8, z0: -6.8, x1: -9.5, z1: -4.8, color: '#4f8fc4' },
  { kind: 'table', x0: -6.6, z0: -6.8, x1: -5.2, z1: -5.7, color: '#b98a4e' },
  { kind: 'oven', x0: -2.8, z0: -6.8, x1: -1.2, z1: -5.7, color: '#d9862b' },
  { kind: 'table', x0: 1.4, z0: -6.8, x1: 2.4, z1: -5, color: '#b98a4e' },
  { kind: 'desk', x0: 5.2, z0: -6.8, x1: 6.5, z1: -5.9, color: '#8a7fb0' },
  { kind: 'bed', x0: 9.9, z0: -6.8, x1: 10.8, z1: -5.2, color: '#9a9fb8' },
  { kind: 'desk', x0: -6.2, z0: 5.6, x1: -5.2, z1: 6.8, color: '#5d9d68' },
  { kind: 'desk', x0: 9.6, z0: 4.2, x1: 10.8, z1: 4.8, color: '#cf7d72' },
  { kind: 'desk', x0: 9.6, z0: 5.9, x1: 10.8, z1: 6.5, color: '#cf7d72' },
];
for (const f of furniture) {
  const c: P[] = [{ x: f.x0, z: f.z0 }, { x: f.x1, z: f.z0 }, { x: f.x1, z: f.z1 }, { x: f.x0, z: f.z1 }];
  c.forEach((a, i) => walls.push({ a, b: c[(i + 1) % 4], color: f.color, kind: 'thing' }));
}

export const segs = walls;
export const POND: Disc = { x: -0.6, z: 4.2, r: 1.5, color: '#6db7dd' };
export const trees: Disc[] = [
  { x: 2.9, z: 5.9, r: 0.75, color: '#4b9b55' }, { x: 3.4, z: 2.6, r: 0.6, color: '#4b9b55' },
  { x: -3.3, z: 6.4, r: 0.65, color: '#4b9b55' }, { x: -3.6, z: 2.5, r: 0.5, color: '#4b9b55' },
  { x: 3.8, z: -5.9, r: 0.55, color: '#4b9b55' },
];
export const discs: Disc[] = [POND, ...trees];

// ---- path finding ----
const S = 0.25, NX = W / S, NZ = H / S;
const free = new Uint8Array(NX * NZ);
const center = (i: number): P => ({ x: ((i % NX) + 0.5) * S - W / 2, z: (Math.floor(i / NX) + 0.5) * S - H / 2 });
const cellOf = (p: P) => {
  const cx = Math.min(NX - 1, Math.max(0, Math.floor((p.x + W / 2) / S)));
  const cz = Math.min(NZ - 1, Math.max(0, Math.floor((p.z + H / 2) / S)));
  return cz * NX + cx;
};
export function segDist(p: P, s: Seg): number {
  const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z;
  const t = Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.z - s.a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - s.a.x - t * dx, p.z - s.a.z - t * dz);
}
export const inRect = (p: P, r: Rect) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
for (let i = 0; i < free.length; i++) {
  const p = center(i);
  free[i] = +(Math.abs(p.x) < W / 2 - 0.6 && Math.abs(p.z) < H / 2 - 0.45
    && segs.every(s => segDist(p, s) > 0.6)
    && furniture.every(f => !inRect(p, f))
    && discs.every(d => Math.hypot(p.x - d.x, p.z - d.z) > d.r + 0.6));
}
// Slivers between obstacles look free but lead nowhere, so nobody should stand in them.
{
  const seen = new Uint8Array(free.length);
  for (let i = 0; i < free.length; i++) if (free[i] && !seen[i]) {
    const q = [i]; seen[i] = 1;
    for (let h = 0; h < q.length; h++) for (const n of [q[h] - 1, q[h] + 1, q[h] - NX, q[h] + NX])
      if (n >= 0 && n < free.length && free[n] && !seen[n]) { seen[n] = 1; q.push(n); }
    if (q.length < 12) for (const c of q) free[c] = 0;
  }
}
export const isFree = (p: P) => free[cellOf(p)] === 1;

/** Closest spot a body fits, so nobody is set down inside a wall. */
export function nearestFree(p: P): P {
  if (isFree(p)) return p;
  let best = p, d = Infinity;
  for (let i = 0; i < free.length; i++) if (free[i]) {
    const c = center(i), e = Math.hypot(c.x - p.x, c.z - p.z);
    if (e < d) { d = e; best = c; }
  }
  return best;
}

function clearWalk(a: P, b: P) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
  for (let i = 1; i <= n; i++) if (!isFree({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n })) return false;
  return true;
}

/** Walking route inside the plane, or null when every way is shut. */
export function findPath(from: P, to: P): P[] | null {
  const s = cellOf(nearestFree(from)), g = cellOf(nearestFree(to));
  const prev = new Int32Array(free.length).fill(-1);
  const q = [s]; prev[s] = s;
  for (let h = 0; h < q.length && prev[g] < 0; h++) {
    const c = q[h], x = c % NX;
    for (const n of [x > 0 ? c - 1 : -1, x < NX - 1 ? c + 1 : -1, c - NX, c + NX])
      if (n >= 0 && n < free.length && free[n] && prev[n] < 0) { prev[n] = c; q.push(n); }
  }
  if (prev[g] < 0) return null;
  const raw: P[] = [];
  for (let c = g; c !== s; c = prev[c]) raw.push(center(c));
  raw.push(center(s)); raw.reverse();
  const out: P[] = [];
  for (let i = 0; i < raw.length - 1;) {
    let j = raw.length - 1;
    while (j > i + 1 && !clearWalk(raw[i], raw[j])) j--;
    out.push(raw[j]); i = j;
  }
  return out;
}

// ---- sight ----
export interface Hit { d: number; color: string }
/** First thing a flat eye meets along one direction. */
export function castRay(o: P, ang: number, bodies: Disc[], max = 14): Hit {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  let d = max, color = '';
  for (const s of segs) {
    const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, det = ex * dz - ez * dx;
    if (Math.abs(det) < 1e-9) continue;
    const ax = s.a.x - o.x, az = s.a.z - o.z;
    const t = (ex * az - ez * ax) / det, u = (dx * az - dz * ax) / det;
    if (t > 0 && t < d && u >= 0 && u <= 1) { d = t; color = s.color; }
  }
  for (const list of [discs, bodies]) for (const c of list) {
    const ax = c.x - o.x, az = c.z - o.z, b = ax * dx + az * dz, h = c.r * c.r - (ax * ax + az * az - b * b);
    if (h <= 0) continue;
    const t = b - Math.sqrt(h);
    if (t > 0 && t < d) { d = t; color = c.color; }
  }
  return { d, color };
}
export function canSee(a: P, b: P) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  return castRay(a, Math.atan2(b.z - a.z, b.x - a.x), [], d + 0.01).d >= d;
}

// ---- people ----
export interface PersonDef {
  id: string; name: string; sides: number; r: number; color: string; fill: string;
  start: P; spots: P[]; swallowed: 'key' | 'bun' | 'coin' | 'fish' | 'apple' | null; look: string;
}
export const peopleDefs: PersonDef[] = [
  { id: 'otto', name: 'Otto', sides: 4, r: 0.62, color: '#d8372c', fill: '#f9d3cf', start: { x: 9, z: -4.9 }, spots: [{ x: 9, z: -4.4 }, { x: 8.8, z: -6.2 }, { x: 9.3, z: -5 }], swallowed: null, look: 'Otto has an empty stomach and no key.' },
  { id: 'bram', name: 'Bram', sides: 3, r: 0.7, color: '#5b4a9c', fill: '#ddd7f1', start: { x: 6.6, z: -3.6 }, spots: [{ x: 6.4, z: -4.6 }, { x: 7, z: -2.6 }, { x: 6.6, z: -0.2 }, { x: 9.8, z: -2.6 }], swallowed: 'key', look: 'The key is in his stomach.' },
  { id: 'ida', name: 'Ida', sides: 6, r: 0.64, color: '#c4730f', fill: '#fce0b0', start: { x: 0, z: -4.4 }, spots: [{ x: -0.4, z: -5.4 }, { x: 0.6, z: -3.6 }, { x: 1, z: -0.6 }, { x: 2, z: 1 }], swallowed: 'bun', look: 'Ida had a bun for breakfast, and no key.' },
  { id: 'nell', name: 'Nell', sides: 5, r: 0.52, color: '#c63d7c', fill: '#f9d0e2', start: { x: 2.4, z: 0.6 }, spots: [{ x: 7.4, z: 4.4 }, { x: 1.6, z: 5.4 }, { x: -2.6, z: 0.4 }, { x: 4.2, z: 0.5 }], swallowed: 'coin', look: 'Nell swallowed a coin, and has told nobody. No key.' },
  { id: 'cass', name: 'Cass', sides: 0, r: 0.64, color: '#1f7fa8', fill: '#cbe8f3', start: { x: -6.6, z: -3.6 }, spots: [{ x: -9.6, z: -3.4 }, { x: -6.4, z: -4.4 }, { x: -6, z: 0.2 }, { x: -3.9, z: 1 }], swallowed: 'fish', look: 'Cass had fish. No key.' },
  { id: 'wim', name: 'Wim', sides: 4, r: 0.62, color: '#2f7d42', fill: '#cfead4', start: { x: -7, z: 4 }, spots: [{ x: -7.4, z: 3.6 }, { x: -7.4, z: 6 }, { x: -7.2, z: 0.6 }, { x: -0.4, z: 0.6 }], swallowed: 'apple', look: 'Wim had an apple. No key.' },
];
