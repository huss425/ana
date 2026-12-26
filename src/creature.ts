// A solid four-dimensional animal, as pure maths. Its body is made of 4D capsules melted together.
// Our room is the slice w = constant; nothing here is animated to "look" 4D, it only gets sliced.

export type V4 = [number, number, number, number];
export interface Bone { a: V4; b: V4; ra: number; rb: number }
export interface Eye { c: V4; r: number }

/** How far the slider can carry our slice, either way. The creature ends before that on both sides. */
export const REACH = 35;
export const MELT = 4;
export const HALF: [number, number, number] = [29, 24, 19]; // half-size of the box it fits in

// Five fingers reach towards kata (-w). Two heads lie towards ana (+w).
const fingers: [number, number, number, number][] = [ // x, y, z, w of each tip
  [-20, 8, 5, -28], [-10, -14, 8, -24], [0, 17, -6, -26], [20, 6, 6, -29], [10, -13, -4, -25],
];
export const bones: Bone[] = [
  { a: [0, 0, 0, -5], b: [0, 1, 0, 6], ra: 9.5, rb: 8.5 },
  ...fingers.flatMap(([x, y, z, w]): Bone[] => {
    const mid: V4 = [x * 0.74, y * 0.74, z * 0.7, -15];
    return [{ a: [0, 0, 0, -5], b: mid, ra: 5, rb: 3.6 }, { a: mid, b: [x, y, z, w], ra: 3.6, rb: 2.8 }];
  }),
  { a: [0, 1, 0, 6], b: [-12, 7, 0, 18], ra: 6.5, rb: 5 }, { a: [-12, 7, 0, 18], b: [-14, 8, 1, 24], ra: 5.5, rb: 5 },
  { a: [0, 1, 0, 6], b: [12, 4, 0, 18], ra: 6.5, rb: 5 }, { a: [12, 4, 0, 18], b: [14, 5, 1, 26], ra: 5.5, rb: 4.5 },
];
export const eyes: Eye[] = [
  { c: [0, 2, 7.5, 1], r: 4.6 }, { c: [-13.5, 8, 4.2, 22], r: 3.3 }, { c: [13.5, 5, 4, 23], r: 3 },
];

/** The same body, breathing. Only finger tips and heads sway, so the pieces stay where the map shows them. */
export function sway(t: number, out: Bone[]) {
  bones.forEach((b, i) => {
    const o = out[i] ??= { a: [0, 0, 0, 0], b: [0, 0, 0, 0], ra: 0, rb: 0 };
    o.ra = b.ra; o.rb = b.rb;
    for (const e of ['a', 'b'] as const) {
      const p = b[e], far = Math.min(1, Math.abs(p[3]) / 24), k = p[0] * 0.7 + p[1];
      o[e][0] = p[0] + Math.sin(t * 0.9 + k) * 1.1 * far; o[e][1] = p[1] + Math.sin(t * 1.15 + k * 1.7) * 1.3 * far;
      o[e][2] = p[2] + Math.cos(t * 0.8 + k) * far; o[e][3] = p[3];
    }
  });
  return out;
}

const seg = (x: number, y: number, z: number, w: number, s: Bone) => {
  const [ax, ay, az, aw] = s.a, dx = s.b[0] - ax, dy = s.b[1] - ay, dz = s.b[2] - az, dw = s.b[3] - aw;
  const qx = x - ax, qy = y - ay, qz = z - az, qw = w - aw;
  const h = Math.max(0, Math.min(1, (qx * dx + qy * dy + qz * dz + qw * dw) / (dx * dx + dy * dy + dz * dz + dw * dw)));
  return Math.hypot(qx - dx * h, qy - dy * h, qz - dz * h, qw - dw * h) - s.ra - (s.rb - s.ra) * h;
};
/** Distance from a 4D point to the creature's skin; negative inside. The shader computes the same thing. */
export function distance4(x: number, y: number, z: number, w: number, body: Bone[] = bones) {
  let d = 1e3;
  for (const b of body) {
    const e = seg(x, y, z, w, b), h = Math.max(MELT - Math.abs(d - e), 0) / MELT;
    d = Math.min(d, e) - h * h * MELT * 0.25;
  }
  for (const e of eyes) d = Math.min(d, Math.hypot(x - e.c[0], y - e.c[1], z - e.c[2], w - e.c[3]) - e.r);
  return d;
}

/** Bones close enough in w to shape the slice. The rest are out of reach even of the melting between bones. */
export function near(w: number, body: Bone[]) {
  return body.filter(b => {
    const lo = Math.min(b.a[3], b.b[3]), hi = Math.max(b.a[3], b.b[3]);
    return Math.max(lo - w, w - hi, 0) - Math.max(b.ra, b.rb) < MELT;
  });
}

/** A box round the whole slice, so the graphics chip only works where the creature can be. Null when there is none. */
export function bounds(w: number, body: Bone[]) {
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3], pad = 2; // melting fattens the joins a little
  const ball = (c: number[], r: number) => {
    const s = (r + pad) ** 2 - (w - c[3]) ** 2; if (s <= 0) return;
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - Math.sqrt(s)); hi[i] = Math.max(hi[i], c[i] + Math.sqrt(s)); }
  };
  for (const b of body) for (let k = 0; k <= 24; k++) ball(b.a.map((a, i) => a + (b.b[i] - a) * k / 24), b.ra + (b.rb - b.ra) * k / 24);
  for (const e of eyes) ball(e.c, e.r);
  if (lo[0] > hi[0]) return null;
  return { lo: lo.map((x, i) => Math.max(x, -HALF[i])), hi: hi.map((x, i) => Math.min(x, HALF[i])) };
}

/** Counts the separate solids that our 3D slice holds, by flooding a grid. */
export function countPieces(w: number, body: Bone[] = bones, step = 1.25) {
  body = near(w, body);
  const nx = Math.ceil(HALF[0] * 2 / step), ny = Math.ceil(HALF[1] * 2 / step), nz = Math.ceil(HALF[2] * 2 / step);
  const full = new Uint8Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let l = 0; l < nx;) {
    const d = distance4((l + 0.5) * step - HALF[0], (j + 0.5) * step - HALF[1], (k + 0.5) * step - HALF[2], w, body);
    if (d < 0.1) full[i] = 1;
    const jump = Math.min(nx - l, Math.max(1, Math.floor(d * 0.9 / step))); // nothing solid is closer than d
    l += jump; i += jump;
  }
  let pieces = 0;
  for (let i = 0; i < full.length; i++) if (full[i]) {
    pieces++;
    const q = [i]; full[i] = 0;
    while (q.length) {
      const c = q.pop()!, x = c % nx, y = Math.floor(c / nx) % ny, z = Math.floor(c / nx / ny);
      const go = (n: number) => { if (full[n]) { full[n] = 0; q.push(n); } };
      if (x) go(c - 1); if (x < nx - 1) go(c + 1); if (y) go(c - nx); if (y < ny - 1) go(c + nx); if (z) go(c - nx * ny); if (z < nz - 1) go(c + nx * ny);
    }
  }
  return pieces;
}

/** A flat body turned by `a` through x and w. What is left in our space, for a body `half` thick in w:
 *  `stretch` maps body x to room x (negative once mirrored), `keep` is how much of body x still shows. */
export function turn(a: number, half: number) {
  let c = Math.cos(a); const s = Math.abs(Math.sin(a));
  if (Math.abs(c) < 0.02) c = c < 0 ? -0.02 : 0.02;
  return { stretch: 1 / c, keep: s < 1e-4 ? 1e3 : half * Math.abs(c) / s };
}
