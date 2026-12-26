// A person, from the jumper in to the breakfast. 30 units = 1 metre, feet at y = 0, facing +z.
import * as THREE from 'three';
import { Subject, type V3 } from './layers';

const both = (f: (s: number) => void) => { f(-1); f(1); };

export function makePerson() {
  const S = new Subject(['Clothes and hair', 'Skin', 'Bones', 'Blood', 'Organs', 'Inside the organs'], [28, 54], [27, 60], 6, 2);
  const [CLOTH, SKIN, BONE, BLOOD, ORGAN, WITHIN] = [0, 1, 2, 3, 4, 5];

  // ---- clothes and skin share one build, the clothes a little larger ----
  const body = (l: number, grow: number, top: string, leg: string, hand: boolean) => {
    S.limb(l, [0, 30, 0], [0, 36.6, 0], 4.7 + grow, top, {}, 0.7, 28); S.ball(l, [0, 26.4, 0], [4.75 + grow, 3.6 + grow, 3.4 + grow], leg);
    S.limb(l, [-4.3, 39, 0], [4.3, 39, 0], 2.1 + grow, top, {}, 0.9, 24);
    both(s => {
      S.limb(l, [s * 5.9, 39, 0], [s * 8.8, 31, -0.3], 1.45 + grow, top, {}, 1, 20);
      S.limb(l, [s * 8.8, 31, -0.3], hand ? [s * 11, 23.6, 1.2] : [s * 10.7, 24.6, 1], 1.15 + grow, top, {}, 1, 20);
      S.limb(l, [s * 2.55, 25, 0], [s * 3.1, 14, 0.2], 2.3 + grow, leg, {}, 1, 22);
      S.limb(l, [s * 3.1, 14, 0.2], hand ? [s * 3.3, 2.6, -0.4] : [s * 3.3, 4, -0.3], 1.65 + grow, leg, {}, 1, 20);
    });
  };
  body(CLOTH, 0.45, '#efb53a', '#4a63b0', false);
  body(SKIN, 0, '#e2a07a', '#e2a07a', true);
  const hair = '#6b3f2c';
  S.ball(CLOTH, [0, 48.2, -0.7], [3.3, 3.5, 3.4], hair); S.ball(CLOTH, [0, 51.4, -2.4], 1.6, hair);
  both(s => S.ball(CLOTH, [s * 3.35, 1.2, 0.9], [1.9, 1.35, 3.4], '#a53a4a'));
  S.ball(SKIN, [0, 47, 0], [3, 3.9, 3.25], '#e2a07a', {}, 36); S.limb(SKIN, [0, 41, -0.3], [0, 44, -0.2], 1.5, '#e2a07a');
  S.ball(SKIN, [0, 46.3, 3.2], [0.45, 0.75, 0.6], '#d88f69');
  S.tube(SKIN, [[-0.9, 44.9, 2.75], [0, 44.6, 2.95], [0.9, 44.9, 2.75]], 0.14, '#a84a45');
  both(s => {
    S.ball(SKIN, [s * 2.95, 46.8, 0], [0.45, 1, 0.7], '#d88f69'); S.ball(SKIN, [s * 1.15, 47.4, 2.85], [0.42, 0.42, 0.3], '#2b1a2e');
    S.ball(SKIN, [s * 11.4, 22.4, 1.6], [0.75, 1.3, 1.05], '#e2a07a');
    for (let i = 0; i < 4; i++) S.limb(SKIN, [s * 11.5, 21.6, 0.85 + i * 0.5], [s * (11.8 - Math.abs(i - 1.5) * 0.1), 19.7 + Math.abs(i - 1.4) * 0.35, 0.8 + i * 0.6], 0.27, '#e2a07a', {}, 1, 8);
    S.limb(SKIN, [s * 11, 22.8, 2.4], [s * 10.8, 21.3, 3.2], 0.3, '#e2a07a', {}, 1, 8);
    S.ball(SKIN, [s * 3.35, 0.95, 1.1], [1.4, 0.95, 2.9], '#e2a07a');
  });

  // ---- bones ----
  const B = '#f4ead0', D = '#4a3d5c';
  const spine = (y: number): V3 => [0, y, -1.7 + Math.sin((y - 26) * 0.33) * 0.55];
  S.ball(BONE, [0, 48, -0.3], [2.5, 2.6, 2.75], B, {}, 32); S.ball(BONE, [0, 45.9, 1], [1.75, 1.9, 1.6], B);
  S.tube(BONE, [[-2, 46.4, 0], [-1.7, 44.5, 1], [0, 43.7, 2.5], [1.7, 44.5, 1], [2, 46.4, 0]], 0.42, B);
  both(s => { S.ball(BONE, [s * 1.05, 47.4, 2.1], [0.72, 0.75, 0.55], D); });
  S.ball(BONE, [0, 46.2, 2.45], [0.32, 0.5, 0.3], D);
  for (let i = 0; i < 5; i++) S.box(BONE, [-0.8 + i * 0.4, 45, 2.6 - Math.abs(i - 2) * 0.1], [0.34, 0.5, 0.2], '#ffffff');
  for (let i = 0; i < 20; i++) { const p = spine(26.2 + i * 0.86); S.ball(BONE, p, [0.72 - i * 0.012, 0.34, 0.66 - i * 0.012], B, {}, 14); S.limb(BONE, p, [0, p[1] - 0.25, p[2] - 1], 0.13, B, {}, 1, 6); }
  S.box(BONE, [0, 36.3, 2.75], [0.75, 4.8, 0.4], B, { rot: [-0.1, 0, 0] });
  for (let i = 0; i < 10; i++) {
    const y = 39.6 - i * 1.02, w = 2.1 + Math.sin((i + 1.4) / 9 * 2.3) * 1.95, floating = i > 7;
    both(s => {
      const z = spine(y)[2], front: V3[] = floating ? [[s * w * 0.95, y - 1.2, 0.8]] : [[s * w * 0.9, y - 1.35, 1.4], [s * 0.4, Math.max(y - 1, 34) - 0.2, 2.65]];
      S.tube(BONE, [[s * 0.4, y, z], [s * w * 0.72, y - 0.05, z - 0.55], [s * w, y - 0.6, -0.3], ...front], 0.2, B, {}, 6);
    });
  }
  both(s => {
    S.tube(BONE, [[s * 0.5, 39.2, 2.1], [s * 3, 40, 1.4], [s * 5.7, 39.9, 0]], 0.27, B);
    S.ball(BONE, [s * 3.9, 37.6, -2.2], [1.5, 2.1, 0.22], B, { rot: [0, s * -0.35, s * 0.2] });
    S.ball(BONE, [s * 5.8, 39, 0], 0.72, B, {}, 16); S.limb(BONE, [s * 5.9, 38.8, 0], [s * 8.7, 31.3, -0.3], 0.38, B, {}, 1, 10); S.ball(BONE, [s * 8.75, 31.1, -0.3], 0.6, B, {}, 14);
    S.limb(BONE, [s * 8.9, 30.6, 0], [s * 11.2, 23.8, 1.6], 0.24, B, {}, 1, 8); S.limb(BONE, [s * 8.6, 30.6, -0.5], [s * 10.8, 23.8, 0.8], 0.24, B, {}, 1, 8);
    for (let i = 0; i < 4; i++) S.limb(BONE, [s * 11.3, 23.1, 0.9 + i * 0.4], [s * (11.75 - Math.abs(i - 1.5) * 0.1), 20 + Math.abs(i - 1.4) * 0.3, 0.8 + i * 0.6], 0.12, B, {}, 1, 6);
    S.limb(BONE, [s * 11, 23.2, 2.1], [s * 10.85, 21.4, 3.1], 0.13, B, {}, 1, 6);
    S.ball(BONE, [s * 2.05, 27.2, -0.5], [1.75, 1.9, 0.5], B, { rot: [0.25, s * 0.55, s * -0.35] });
    S.tube(BONE, [[s * 2.2, 26, 0], [s * 1.6, 24.5, 0.6], [s * 0.3, 24.7, 1.4], [s * 1.2, 25.7, 1.1]], 0.36, B);
    S.ball(BONE, [s * 2.6, 25.4, 0], 0.7, B, {}, 14); S.limb(BONE, [s * 3.2, 24.7, 0], [s * 3.1, 14.7, 0.2], 0.52, B, {}, 1, 12);
    both(k => S.ball(BONE, [s * 3.1 + k * 0.42, 14.3, 0.1], 0.6, B, {}, 12)); S.ball(BONE, [s * 3.1, 14.2, 1.15], [0.55, 0.62, 0.3], B, {}, 12);
    S.limb(BONE, [s * 3.05, 13.2, 0.3], [s * 3.25, 2.4, -0.2], 0.42, B, {}, 1, 10); S.limb(BONE, [s * 3.75, 12.8, -0.2], [s * 3.8, 2.4, -0.5], 0.2, B, {}, 1, 8);
    S.ball(BONE, [s * 3.35, 1.1, -0.9], [0.7, 0.75, 1], B, {}, 14);
    for (let i = 0; i < 4; i++) S.limb(BONE, [s * (2.9 + i * 0.32), 1.5 - i * 0.1, 0.2], [s * (2.7 + i * 0.45), 0.5, 3.5 - i * 0.3], 0.15, B, {}, 1, 6);
  });
  S.label(BONE, 'Skull', [2, 49, 0]); S.label(BONE, 'Ribs', [-3.7, 35.5, 0.5]); S.label(BONE, 'Spine', [0.5, 30, -1.4]); S.label(BONE, 'Thigh bone', [3.2, 20, 0]);

  // ---- blood, running out red and back blue ----
  const R = '#ff4b4b', U = '#5a7bff';
  for (const [c, o, dir] of [[R, 0, 1], [U, -0.5, -1]] as const) {
    // Blue runs beside and behind red.
    const vein = (pts: V3[], r: number, col: string, fx: { flow: number }, seg?: number) => S.tube(BLOOD, pts.map(([x, y, z]): V3 => [x + o * 0.75, y, z]), r, col, fx, seg);
    const F = (n: number) => ({ flow: n * dir });
    vein([[0.4 + o, 36, 0.6], [0.2 + o, 38.3, 0.2], [-0.2 + o, 37.6, -0.8], [-0.1 + o, 33, -0.9], [o * 0.6, 27, -0.7]], 0.42, c, F(3));
    both(s => {
      vein([[o, 38, 0.1], [s * 1, 41.5, -0.1 + o * 0.5], [s * 1.2, 44.5, 0.3 + o], [s * 1.9, 47.5, 0.6 + o], [s * 1, 50, 0 + o]], 0.2, c, F(3));
      vein([[s * 1.2, 44.5, 0.3 + o], [s * 0.9, 46.5, 1.7], [s * 0.6, 48.8, 1.9 + o * 0.5]], 0.1, c, F(1));
      vein([[o, 38, 0.1], [s * 3, 39.4, 0.2 + o], [s * 6, 38.4, 0.4 + o], [s * 8.8, 31, 0.3 + o], [s * 11, 23.8, 1 + o], [s * 11.5, 20.6, 1.3 + o]], 0.2, c, F(5));
      for (let i = 0; i < 4; i++) vein([[s * 11.1, 23.3, 1 + o], [s * 11.4, 21.8, 1 + i * 0.45], [s * 11.75, 20.2, 0.8 + i * 0.6]], 0.07, c, F(1), 5);
      vein([[o * 0.6, 27.2, -0.7], [s * 1.6, 25.4, 0.5 + o], [s * 2.9, 19, 0.9 + o], [s * 3, 13.6, -0.8 + o], [s * 3.2, 7, 0.3 + o], [s * 3.3, 1.6, 0.8 + o], [s * 3.2, 0.7, 3]], 0.25, c, F(6));
      vein([[s * 2.7, 20.5, 0.8 + o], [s * 4, 17.5, 0.8], [s * 4.2, 12, 0.2 + o], [s * 3.9, 5, -0.6]], 0.12, c, F(3));
      vein([[0, 31.4, -0.9], [s * 1.5, 31.3, -1 + o * 0.4], [s * 2.6, 31.2, -1.2]], 0.16, c, F(1));
      for (const y of [34.6, 32.8]) vein([[0, y, -0.9], [s * 2.6, y - 0.1, -1.7 + o * 0.3], [s * 3.9, y - 0.8, 0.2 + o * 0.3], [s * 2.4, y - 1.4, 2.2]], 0.09, c, F(2));
    });
  }
  S.label(BLOOD, 'Out from the heart', [6.4, 37.6, 0.4]); S.label(BLOOD, 'And back to it', [-3, 18, 1]); S.label(BLOOD, 'Neck artery', [-1.2, 43.5, 0.3]);

  // ---- organs ----
  const wrinkled = () => {
    const g = new THREE.SphereGeometry(1, 72, 48), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const w = Math.sin(v.x * 9 + Math.sin(v.y * 7) * 2.2) * Math.sin(v.z * 8 + Math.sin(v.y * 9 + v.x * 4) * 2) ;
      v.multiplyScalar(1 + 0.055 * (Math.abs(w) - 0.5)); p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  };
  both(s => { const g = wrinkled(); g.scale(1.12, 1.85, 2.3); S.shape(ORGAN, g, [s * 1.02, 48.3, -0.3], '#f2a3bb'); });
  S.ball(ORGAN, [0, 46.3, -1.8], [1.3, 0.75, 0.9], '#e58aa8'); S.tube(ORGAN, [[0, 46.6, -1], [0, 44.6, -1.5], [0, 41, -1.4]], 0.35, '#e58aa8');
  both(s => S.ball(ORGAN, [s * 1.1, 47.4, 2.2], 0.6, '#ffffff', {}, 18));
  both(s => S.ball(ORGAN, [s * 1.1, 47.4, 2.65], 0.28, '#3b77b8', {}, 12));
  S.tube(ORGAN, [[0, 44, 0.3], [0, 41, 0.3], [0, 38.6, 0]], 0.4, '#c9d3e8');
  S.ball(ORGAN, [-2.35, 36, -0.1], [1.65, 3.2, 1.85], '#f08c96', { beat: 2, rot: [0, 0, -0.1] }); S.ball(ORGAN, [2.45, 36, -0.2], [1.5, 3.1, 1.75], '#f08c96', { beat: 2, rot: [0, 0, 0.1] });
  S.ball(ORGAN, [0.75, 35.7, 1.2], [1.25, 1.55, 1.15], '#e0243c', { beat: 1, rot: [0, 0, 0.45] }); S.ball(ORGAN, [0.2, 36.9, 1], 0.75, '#e0243c', { beat: 1 });
  S.ball(ORGAN, [-1.5, 32, 0.7], [2.7, 1.3, 1.7], '#a8433a', { rot: [0, 0, 0.18] });
  S.tube(ORGAN, [[0.2, 38.4, -0.6], [0.3, 34.4, -0.7], [1, 32.8, 0.4], [2.5, 32.2, 0.8]], 0.3, '#e7b07a');
  S.tube(ORGAN, [[2.9, 32.8, 0.7], [3, 31.5, 0.9], [1.9, 30.5, 1.1], [0.5, 30.5, 1]], 0.95, '#f0b46a', {}, 14); S.ball(ORGAN, [2.8, 32.4, 0.7], [1.15, 1.25, 1.1], '#f0b46a');
  both(s => S.ball(ORGAN, [s * 2.7, 31.2, -1.5], [0.7, 1.2, 0.6], '#9b3b5c'));
  const gut: V3[] = [];
  for (let r = 0; r < 5; r++) for (let i = 0; i <= 4; i++) { const k = r % 2 ? 4 - i : i; gut.push([-1.7 + k * 0.85, 29.3 - r * 0.78 + (i % 2) * 0.12, 1.5 + Math.sin(i * 1.6 + r) * 0.4]); }
  S.tube(ORGAN, gut, 0.42, '#f3a48c', {}, 5);
  S.tube(ORGAN, [[-2.8, 25.8, 0.8], [-3.1, 27.6, 0.9], [-2.9, 29.7, 0.9], [0, 30, 1.6], [2.9, 29.8, 0.9], [3.1, 27.6, 0.8], [2.2, 25.6, 0.5], [0.4, 25.2, -0.2]], 0.62, '#d97f6c', {}, 12);
  S.ball(ORGAN, [0, 24.6, 1], [1.1, 0.85, 0.9], '#f7d46b');
  S.label(ORGAN, 'Brain', [-1.6, 49, 0.5]); S.label(ORGAN, 'Heart', [0.9, 35.8, 2]); S.label(ORGAN, 'Lungs', [-2.8, 36.6, 1]); S.label(ORGAN, 'Stomach', [2.8, 32, 1.6]); S.label(ORGAN, 'Gut', [-1.5, 28, 1.8]);

  // ---- and what those hold ----
  const nodes: V3[] = [];
  for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 13, r = Math.sqrt(1 - y * y); nodes.push([Math.cos(a) * r * 1.7, 48.3 + y * 1.4, -0.3 + Math.sin(a) * r * 1.8]); }
  nodes.forEach((n, i) => { S.ball(WITHIN, n, 0.17, '#ffe066', {}, 8); for (const j of [i + 3, i + 5]) if (nodes[j]) S.tube(WITHIN, [n, [(n[0] + nodes[j][0]) * 0.4, (n[1] + nodes[j][1]) / 2, (n[2] + nodes[j][2]) * 0.4], nodes[j]], 0.055, '#ffd23f', { flow: 1 }, 4); });
  both(s => {
    S.tube(WITHIN, [[0, 38.6, 0], [s * 1, 37.8, -0.1], [s * 2.1, 36.6, -0.1]], 0.24, '#bfe6ff');
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, m: V3 = [s * (2.2 + Math.cos(a) * 0.45), 36.4 - (i % 3) * 0.9, Math.sin(a) * 0.6]; S.tube(WITHIN, [[s * 2.1, 36.6, -0.1], m, [s * (2.35 + Math.cos(a) * 1.05), m[1] - 0.7 + Math.sin(a * 2) * 0.9, Math.sin(a) * 1.2]], 0.09, '#bfe6ff', {}, 5); }
  });
  for (const [x, y, c] of [[0.3, 36.4, U], [1.15, 36.5, R], [0.55, 35.2, U], [1.25, 35.25, R]] as const) S.ball(WITHIN, [x, y, 1.25], [0.4, 0.52, 0.45], c, { beat: 1 }, 16);
  S.box(WITHIN, [2.7, 32.5, 0.9], [1, 0.9, 0.24], '#e9a44c', { rot: [0.2, 0.3, 0.4] }); S.box(WITHIN, [2.75, 32.55, 1.05], [0.72, 0.62, 0.1], '#fff0b8', { rot: [0.2, 0.3, 0.4] });
  S.ball(WITHIN, [2.1, 31.3, 1.1], 0.3, '#7e4bd1', {}, 12); S.ball(WITHIN, [2.6, 31.5, 0.8], 0.28, '#7e4bd1', {}, 12);
  S.shape(WITHIN, new THREE.TorusGeometry(0.36, 0.11, 10, 24), [1.35, 30.8, 1.4], '#4be0c0', { rot: [0.4, 0.3, 0] });
  both(s => S.ball(WITHIN, [s * 0.09 + 1.35, 30.8, 1.4], 0.07, '#4be0c0', {}, 8));
  S.label(WITHIN, 'A thought', [1.5, 49.2, 0]); S.label(WITHIN, 'Four heart chambers', [0.3, 35.8, 1.6]); S.label(WITHIN, 'Breath', [-2.6, 36.6, 0]);
  S.label(WITHIN, 'This morning’s toast', [2.9, 32.6, 1]); S.label(WITHIN, 'A swallowed button', [1.3, 30.8, 1.5]);
  S.label(CLOTH, 'Jumper', [-4.6, 35, 1]); S.label(CLOTH, 'Shoes', [3.4, 1.2, 3]);
  S.label(SKIN, 'Your face', [1.6, 46.5, 2.8]); S.label(SKIN, 'And your back', [-3.4, 34, -3]);
  return S.finish([0, -25.8, 0]);
}
