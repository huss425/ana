// Exact regular shapes in four dimensions. No drawing here, so the maths can be tested alone.
// A turn is a 4x4 matrix kept as 16 numbers, row by row. Axes are x, y, z, w.

export type ShapeName = 'tesseract' | '24-cell' | '120-cell';
export interface Polytope {
  v: number[][]; e: [number, number][]; faces: number;
  /** Outward direction of each solid side, all at distance `reach` from the middle, with the edges round it. */
  cells: { n: number[]; verts: number[]; edges: number[] }[]; reach: number;
}

const G = (1 + Math.sqrt(5)) / 2, dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

/** Every order of the four numbers (or only the even orders), with every choice of signs, once each. */
function orders(p: number[], evenOnly = false) {
  const out = new Map<string, number[]>();
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
    if (a === b || b === c || a === c) continue;
    const o = [a, b, c, 6 - a - b - c];
    let swaps = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (o[i] > o[j]) swaps++;
    if (evenOnly && swaps % 2) continue;
    for (let s = 0; s < 16; s++) { const q = o.map((k, i) => (s >> i & 1 ? -p[k] : p[k]) + 0); out.set(q.map(x => x.toFixed(6)).join(), q); }
  }
  return [...out.values()];
}

/** Corners and side directions, before scaling to radius 1. */
const recipe: Record<ShapeName, () => [number[][], number[][]]> = {
  tesseract: () => [orders([1, 1, 1, 1]), orders([1, 0, 0, 0])],
  '24-cell': () => [orders([1, 1, 0, 0]), [...orders([1, 0, 0, 0]), ...orders([.5, .5, .5, .5])]],
  '120-cell': () => [[
    ...orders([0, 0, 2, 2]), ...orders([1, 1, 1, Math.sqrt(5)]), ...orders([G ** -2, G, G, G]), ...orders([1 / G, 1 / G, 1 / G, G * G]),
    ...orders([0, G ** -2, 1, G * G], true), ...orders([0, 1 / G, G, Math.sqrt(5)], true), ...orders([1 / G, 1, G, 2], true),
  ], [...orders([1, 0, 0, 0]), ...orders([.5, .5, .5, .5]), ...orders([.5, G / 2, .5 / G, 0], true)]],
};

export function makePolytope(name: ShapeName): Polytope {
  const [raw, normals] = recipe[name](), size = Math.sqrt(dot(raw[0], raw[0])), v = raw.map(p => p.map(x => x / size));
  let near = Infinity; for (let i = 1; i < v.length; i++) near = Math.min(near, 2 - 2 * dot(v[0], v[i]));
  const e: [number, number][] = [];
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (2 - 2 * dot(v[i], v[j]) < near + 1e-6) e.push([i, j]);
  const reach = Math.max(...v.map(p => dot(p, normals[0])));
  const cells = normals.map(n => {
    const on = v.map(p => dot(p, n) > reach - 1e-6);
    return { n, verts: v.flatMap((_, i) => on[i] ? [i] : []), edges: e.flatMap(([a, b], i) => on[a] && on[b] ? [i] : []) };
  });
  // Two solid sides meet in a flat face exactly when they share three corners or more.
  let faces = 0;
  const sets = cells.map(c => new Set(c.verts));
  for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) if (cells[i].verts.filter(k => sets[j].has(k)).length > 2) faces++;
  return { v, e, faces, cells, reach };
}

export const straight = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const apply = (m: number[], p: number[]) => [0, 4, 8, 12].map(r => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3] * p[3]);

/** Turn by `angle` in the flat plane that holds the two directions a and b (unit length, at right angles). */
export function turn(m: number[], a: number[], b: number[], angle: number) {
  const c = Math.cos(angle) - 1, s = Math.sin(angle), out = m.slice();
  for (let col = 0; col < 4; col++) {
    let pa = 0, pb = 0; for (let r = 0; r < 4; r++) { pa += a[r] * m[r * 4 + col]; pb += b[r] * m[r * 4 + col]; }
    for (let r = 0; r < 4; r++) out[r * 4 + col] += a[r] * (c * pa - s * pb) + b[r] * (s * pa + c * pb);
  }
  return out;
}
/** Thousands of small turns add up small errors. This squares the matrix up again. */
export function tidy(m: number[]) {
  const rows = [0, 1, 2, 3].map(r => m.slice(r * 4, r * 4 + 4));
  rows.forEach((r, i) => {
    for (let j = 0; j < i; j++) { const d = dot(r, rows[j]); for (let k = 0; k < 4; k++) r[k] -= d * rows[j][k]; }
    const l = Math.sqrt(dot(r, r)); for (let k = 0; k < 4; k++) r[k] /= l;
  });
  return rows.flat();
}

export interface Slice { points: number[][]; edges: [number, number][]; polys: { cell: number; normal: number[]; ring: number[] }[] }
/** The part of a turned shape that lies in the ordinary space w = c. */
export function slice(P: Polytope, m: number[], c: number): Slice {
  const q = P.v.map(p => apply(m, p)), points: number[][] = [], at = new Map<number, number>();
  const touching = q.some(p => Math.abs(p[3] - c) < 1e-5); // corners in the slice: several edges then give one point
  P.e.forEach(([i, j], k) => {
    const a = q[i], b = q[j]; if (a[3] >= c === b[3] >= c) return;
    const t = (c - a[3]) / (b[3] - a[3]), p = [0, 1, 2].map(x => a[x] + (b[x] - a[x]) * t);
    let id = touching ? points.findIndex(o => Math.abs(o[0] - p[0]) + Math.abs(o[1] - p[1]) + Math.abs(o[2] - p[2]) < 1e-4) : -1;
    if (id < 0) id = points.push(p) - 1;
    at.set(k, id);
  });
  const polys: Slice['polys'] = [], edges = new Map<number, [number, number]>();
  P.cells.forEach((cell, index) => {
    const ids = [...new Set(cell.edges.flatMap(k => at.get(k) ?? []))]; if (ids.length < 3) return;
    const [x, y, z] = apply(m, cell.n), l = Math.hypot(x, y, z); if (l < 1e-6) return;
    const n = [x / l, y / l, z / l], h = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const u = cross(h, n), w = cross(n, u), mid = [0, 1, 2].map(k => ids.reduce((s, i) => s + points[i][k], 0) / ids.length);
    const angle = (i: number) => { const d = points[i].map((a, k) => a - mid[k]); return Math.atan2(d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2]); };
    const ring = ids.map(i => [angle(i), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], lo = Math.min(a, b), hi = Math.max(a, b); edges.set(lo * 4096 + hi, [lo, hi]); });
    polys.push({ cell: index, normal: n, ring });
  });
  return { points, edges: [...edges.values()], polys };
}
