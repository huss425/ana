// A small city and what is under it. Street level is y = 0. Laid out by a fixed seed, so it is always the same city.
import * as THREE from 'three';
import { Subject, type V3 } from './layers';

export function makeCity() {
  const S = new Subject(['Roofs and walls', 'Floors', 'Everyone', 'Underground', 'What nobody knows'], [142, 92], [150, 104], 3);
  const [SHELL, FLOOR, WHO, UNDER, SECRET] = [0, 1, 2, 3, 4];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const coats = ['#ffd23f', '#ff6b8b', '#4be0c0', '#7fb8ff', '#ff9d3c', '#d7a4ff', '#f4f0ff'], walls = ['#e77f63', '#5f8fd0', '#d9a24f', '#8f73c9', '#58a898', '#d06f98'];
  const X = [-46, -23, 0, 23, 46], Z = [-30, -10, 10, 30];

  const soul = (p: V3, move?: V3, speed = 1) => {
    const c = pick(coats), fx = { move, speed, phase: rnd() * 6.28 };
    S.limb(WHO, [p[0], p[1] + 0.55, p[2]], [p[0], p[1] + 1.3, p[2]], 0.5, c, fx, 1, 6); S.ball(WHO, [p[0], p[1] + 2.2, p[2]], 0.42, '#f3c09c', fx, 7);
  };
  const building = (x: number, z: number, w: number, d: number, h: number, c: string) => {
    S.box(SHELL, [x, h / 2, z], [w, h, d], c); S.box(SHELL, [x, h + 0.5, z], [w + 0.8, 1, d + 0.8], '#f0e2ff');
    for (let y = 2.6; y < h - 1.5; y += 4) {
      for (let i = 0; i < Math.floor(w / 3); i++) if (rnd() > 0.25) S.box(SHELL, [x - w / 2 + 1.9 + i * 3, y, z + d / 2 + 0.06], [1.5, 2, 0.2], rnd() > 0.45 ? '#ffe08a' : '#39427a');
      for (let i = 0; i < Math.floor(d / 3); i++) if (rnd() > 0.25) S.box(SHELL, [x + w / 2 + 0.06, y, z - d / 2 + 1.9 + i * 3], [0.2, 2, 1.5], rnd() > 0.45 ? '#ffe08a' : '#39427a');
      S.box(FLOOR, [x, y - 2.4, z], [w - 0.5, 0.35, d - 0.5], c); S.box(FLOOR, [x + (rnd() - 0.5) * w * 0.4, y - 0.4, z], [0.3, 3.6, d - 0.8], '#c9a9f0');
      const n = 1 + Math.floor(rnd() * 2.6);
      for (let i = 0; i < n; i++) soul([x + (rnd() - 0.5) * (w - 2), y - 2.2, z + (rnd() - 0.5) * (d - 2)], rnd() > 0.6 ? [1.2, 0, 0] : undefined, 0.5 + rnd());
    }
  };

  // ---- ground, park and blocks ----
  S.box(SHELL, [0, -0.6, 0], [126, 1, 88], '#4a4f8c');
  for (const x of X) for (const z of Z) {
    const park = x === 0 && z === 10, tower = x === 23 && z === -10, church = x === -46 && z === 30, bank = x === 46 && z === 30;
    S.box(SHELL, [x, 0.1, z], [17.5, 0.5, 14.5], park ? '#4fae74' : '#8d8fc4');
    if (park) {
      for (const [dx, dz] of [[-6, -4], [-5, 4], [6, -3.5], [6.4, 4], [0.5, -5]] as const) { S.limb(SHELL, [x + dx, 0, z + dz], [x + dx, 2.4, z + dz], 0.35, '#8a5a3a', {}, 1, 6); S.ball(SHELL, [x + dx, 4, z + dz], [2, 2.3, 2], '#69d08c', {}, 12); }
      S.ball(SHELL, [x, 0.3, z + 1.4], [3.6, 0.25, 2.4], '#7fd6ff', {}, 20);
      for (let i = 0; i < 9; i++) soul([x + (rnd() - 0.5) * 14, 0.4, z + (rnd() - 0.5) * 11], [rnd() * 2, 0, rnd() * 2], 0.7);
    } else if (tower) {
      S.shape(SHELL, new THREE.CylinderGeometry(5.6, 6.6, 44, 40), [x, 22, z], '#5fc0d6'); S.limb(SHELL, [x, 44, z], [x, 53, z], 0.35, '#f0e2ff', {}, 1, 8);
      for (let y = 1; y < 43; y += 3.5) { S.shape(FLOOR, new THREE.CylinderGeometry(5.7, 5.7, 0.35, 32), [x, y, z], '#5fc0d6'); for (let i = 0; i < 3; i++) { const a = rnd() * 6.28, r = rnd() * 4.4; soul([x + Math.cos(a) * r, y + 0.2, z + Math.sin(a) * r]); } }
      S.limb(FLOOR, [x, 1, z], [x, 42, z], 0.9, '#ffe08a', {}, 1, 10); S.box(WHO, [x, 22, z], [1.7, 2.6, 1.7], '#ffe08a', { move: [0, 17, 0], speed: 0.45 });
    } else if (church) {
      S.box(SHELL, [x + 2, 5, z], [12, 10, 8], '#efe2c8'); S.shape(SHELL, new THREE.CylinderGeometry(0.1, 5.8, 5, 4, 1).rotateY(Math.PI / 4).scale(1.45, 1, 1), [x + 2, 12.5, z], '#c4574a');
      S.box(SHELL, [x - 5.4, 9, z], [4.6, 18, 4.6], '#efe2c8'); S.shape(SHELL, new THREE.ConeGeometry(3.4, 11, 4).rotateY(Math.PI / 4), [x - 5.4, 23.5, z], '#c4574a');
      S.ball(FLOOR, [x - 5.4, 14, z], [1.3, 1.5, 1.3], '#ffc93c', { move: [0.6, 0, 0], speed: 2.2 }, 16); for (let i = 0; i < 4; i++) S.box(FLOOR, [x - 0.6 + i * 2.2, 1.2, z], [0.8, 1.4, 6], '#c98d5a');
      for (let i = 0; i < 7; i++) soul([x - 0.6 + (i % 4) * 2.2, 1.6, z - 2 + (i % 3) * 2]);
    } else if (bank) {
      S.box(SHELL, [x, 5.5, z], [14, 9, 10], '#efe2c8'); S.box(SHELL, [x, 10.6, z], [16, 1.4, 13], '#fff4dc'); for (let i = 0; i < 6; i++) S.limb(SHELL, [x - 6.2 + i * 2.5, 1.4, z + 5.8], [x - 6.2 + i * 2.5, 9.4, z + 5.8], 0.55, '#fff4dc', {}, 1, 10);
      S.box(FLOOR, [x, 1, z], [13.4, 0.4, 9.4], '#efe2c8'); for (let i = 0; i < 5; i++) soul([x - 5 + i * 2.4, 1.2, z + 1]);
    } else if (rnd() > 0.45) building(x, z, 13 + rnd() * 3, 10.5 + rnd() * 3, 12 + Math.floor(rnd() * 5) * 4, pick(walls));
    else { building(x - 4.3, z, 7.4, 11.5, 10 + Math.floor(rnd() * 5) * 4, pick(walls)); building(x + 4.3, z + 0.5, 7.4, 10.5, 8 + Math.floor(rnd() * 4) * 4, pick(walls)); }
  }
  for (const z of [-20, 0, 20]) for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1.3 : -1.3;
    S.box(SHELL, [-48 + i * 19, 0.7, z + side], [3, 1.3, 1.5], pick(coats), { move: [9, 0, 0], speed: 0.35 + rnd() * 0.3, phase: rnd() * 6 });
    for (let k = 0; k < 3; k++) soul([-55 + rnd() * 110, 0.2, z + (k % 2 ? 2.5 : -2.5)], [3 + rnd() * 5, 0, 0], 0.2 + rnd() * 0.3);
  }
  S.label(FLOOR, 'Every storey at once', [X[3], 34, -10]); S.label(FLOOR, 'Church bell', [-51.4, 14, 30]);
  S.label(WHO, 'The lift, on its way', [X[3], 22, -10], [0, 17, 0], 0.45); S.label(WHO, 'Everyone in the park', [0, 2, 13]); S.label(WHO, 'Everyone at church', [-44, 3, 30]); S.label(WHO, 'Queue at the bank', [48, 3, 31]);

  // ---- under the streets ----
  const metro = (y: number, z: number, c: string, n: number, along: 'x' | 'z') => {
    const at = (u: number, dy = 0, v = 0): V3 => along === 'x' ? [u, y + dy, z + v] : [z + v, y + dy, u], L = along === 'x' ? 62 : 43;
    // Hoops and rails, so the tunnel does not hide its own trains.
    for (let u = -L; u <= L; u += 2.5) { const g = new THREE.TorusGeometry(2.7, 0.2, 6, 20); S.shape(UNDER, along === 'x' ? g.rotateY(Math.PI / 2) : g, at(u), c); }
    for (const v of [-1.1, 1.1]) S.limb(UNDER, at(-L, -1.8, v), at(L, -1.8, v), 0.22, c, {}, 1, 6);
    for (let t = 0; t < n; t++) for (let i = 0; i < 4; i++) {
      const u = -9 + i * 6.2 + (t ? 22 : -22), size: V3 = along === 'x' ? [5.6, 2.7, 2.6] : [2.6, 2.7, 5.6], go: V3 = along === 'x' ? [22, 0, 0] : [0, 0, 11];
      S.box(UNDER, at(u * (along === 'x' ? 1 : 0.5), 0, 0), size, '#ffffff', { move: go, speed: 0.4, phase: t * 1.4 });
    }
  };
  metro(-8, 0, '#ff5a7a', 2, 'x'); metro(-14, 11.5, '#4be0c0', 1, 'z');
  for (const x of [-34.5, 34.5]) { S.box(UNDER, [x, -7.6, 5], [14, 4.4, 5], '#d7a4ff'); S.limb(UNDER, [x + 5, -6, 6], [x + 9, 0, 8], 0.9, '#d7a4ff', {}, 1, 10); }
  const sewer = '#8fd6a5';
  for (const z of [-20, 20]) S.tube(UNDER, [[-61, -4, z], [-20, -4.4, z], [20, -4.8, z], [61, -5.2, z]], 0.9, sewer, { flow: 9 }, 14);
  for (const x of [-34.5, -11.5, 34.5]) S.tube(UNDER, [[x, -4.4, -20], [x, -5.6, 0], [x, -4.8, 20]], 0.6, sewer, { flow: 5 }, 14);
  for (const x of X) S.limb(UNDER, [x + 8.5, -1.6, -41], [x + 8.5, -1.6, 41], 0.25, '#ffe066', { flow: 4 }, 1, 6);
  S.label(UNDER, 'Red line, running', [-20, -8, 2.6]); S.label(UNDER, 'Green line, deeper down', [11.5, -14, 34]); S.label(UNDER, 'Sewer', [48, -5.1, 20]); S.label(UNDER, 'Station', [-34.5, -6, 7]);

  // ---- what nobody knows ----
  const bone = '#fff0c9', bx = -4, by = -20, bz = 12;
  const backbone: V3[] = [[bx - 21, by - 2, bz], [bx - 14, by, bz], [bx - 7, by + 1.4, bz], [bx, by + 1.6, bz], [bx + 6, by + 1, bz], [bx + 11, by + 3.4, bz], [bx + 15, by + 6, bz]];
  S.tube(SECRET, backbone, 0.6, bone, {}, 10);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = bx - 5 + i * 1.25, r = 2.2 + Math.sin(i / 8 * 3.1) * 1.8; S.tube(SECRET, [[x, by + 1.5, bz], [x, by + 0.6, bz + s * r], [x + 0.3, by - r * 0.9, bz + s * r * 0.75]], 0.24, bone, {}, 6); }
  for (const s of [-1, 1]) { S.tube(SECRET, [[bx - 5.6, by + 1, bz + s * 1.4], [bx - 3.6, by - 3, bz + s * 2.4], [bx - 6.4, by - 6, bz + s * 2.4], [bx - 3.4, by - 7.2, bz + s * 2.6]], 0.55, bone, {}, 8); S.tube(SECRET, [[bx + 6, by + 0.6, bz + s * 1.6], [bx + 7.6, by - 1.8, bz + s * 2], [bx + 9, by - 1.2, bz + s * 2]], 0.3, bone, {}, 8); }
  S.ball(SECRET, [bx + 17.4, by + 6.6, bz], [3.3, 1.7, 1.5], bone, {}, 24); S.limb(SECRET, [bx + 15.6, by + 5, bz], [bx + 20, by + 4.6, bz], 0.6, bone, {}, 1, 10); S.ball(SECRET, [bx + 16.6, by + 7.2, bz + 1.1], 0.6, '#4a3d5c', {}, 12);
  S.frame(SECRET, [46, -5.6, 30], [9, 6, 7], 0.45, '#9fb0dc'); for (let i = 0; i < 18; i++) S.box(SECRET, [43.4 + (i % 3) * 2.4, -7.8 + Math.floor(i / 9) * 1.1, 28 + Math.floor((i % 9) / 3) * 1.8], [2, 0.8, 1.3], '#ffc93c');
  S.tube(SECRET, [[41, -7, 30], [34, -9.6, 29], [29, -8, 31], [25, -3, 30], [24, 0.5, 30]], 0.8, '#ff9d3c', {}, 12); soul([31.5, -9.6, 30]);
  S.frame(SECRET, [-23, 2.6, -30], [5, 4.4, 4], 0.35, '#d7a4ff'); S.box(SECRET, [-23, 2.8, -31.4], [2.6, 2, 0.2], '#4be0c0'); S.box(SECRET, [-23.2, 2.7, -31.25], [1, 0.9, 0.2], '#ffd23f');
  S.box(SECRET, [-46, -8, -30], [5, 3, 3.4], '#c98d5a'); for (let i = 0; i < 12; i++) S.ball(SECRET, [-47.8 + (i % 4) * 1.2, -6.4 + (i % 2) * 0.4, -31 + Math.floor(i / 4) * 1], 0.55, i % 3 ? '#ffc93c' : '#ff5a7a', {}, 10);
  S.label(SECRET, 'A dinosaur, still unfound', [bx + 17, by + 6, bz]); S.label(SECRET, 'Bank vault', [48, -5.6, 32]); S.label(SECRET, 'A tunnel into it', [31, -9, 30]); S.label(SECRET, 'A walled-up room', [-23, 3, -30]); S.label(SECRET, 'Pirate chest', [-46, -7, -30]);
  return S.finish([0, -8, 0]);
}
