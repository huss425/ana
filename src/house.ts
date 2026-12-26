// A locked house at night, with everybody and everything in it. About 6 units = 1 metre, ground at y = 0.
import * as THREE from 'three';
import { Subject, type Fx, type V3 } from './layers';

const W = 23, D = 16, F1 = 15, F2 = 30, TOP = 44, CELLAR = -11;

export function makeHouse() {
  const S = new Subject(['Walls and roof', 'Rooms', 'Furniture', 'Pipes and wires', 'Who is home', 'Tucked away'], [66, 66], [66, 70], 3);
  const [SHELL, ROOM, STUFF, PIPE, WHO, HID] = [0, 1, 2, 3, 4, 5];

  // ---- outside ----
  S.box(SHELL, [0, F2 / 2, 0], [W * 2, F2, D * 2], '#e77f63');
  const tri = new THREE.Shape([new THREE.Vector2(-D - 2, 0), new THREE.Vector2(D + 2, 0), new THREE.Vector2(0, TOP - F2)]);
  S.shape(SHELL, new THREE.ExtrudeGeometry(tri, { depth: W * 2 + 4, bevelEnabled: false }).rotateY(Math.PI / 2).toNonIndexed(), [-W - 2, F2, 0], '#5a4aa8');
  const eave = (a: V3, b: V3) => S.limb(SHELL, a, b, 0.28, '#8b7be0', {}, 1, 8);
  eave([-W - 2, TOP, 0], [W + 2, TOP, 0]);
  for (const z of [-D - 2, D + 2]) { eave([-W - 2, F2, z], [W + 2, F2, z]); for (const x of [-W - 2, W + 2]) eave([x, F2, z], [x, TOP, 0]); }
  S.box(SHELL, [13, 44, -6], [4.5, 12, 4.5], '#b9553f');
  S.box(SHELL, [2, 5.6, D + 0.2], [6.4, 11.2, 0.7], '#2f8f7c'); S.ball(SHELL, [4.2, 5.4, D + 0.8], 0.45, '#ffd257', {}, 12);
  S.box(SHELL, [2, 0.3, D + 3], [9, 0.8, 5], '#a9a3c9');
  for (const y of [8.5, 23]) for (const x of [-15.5, 13.5, ...(y > 10 ? [-1.5] : [])]) {
    S.box(SHELL, [x, y, D + 0.1], [7, 7, 0.5], '#ffd98a'); S.box(SHELL, [x, y, D + 0.4], [0.5, 7, 0.4], '#fff4dc'); S.box(SHELL, [x, y, D + 0.4], [7, 0.5, 0.4], '#fff4dc');
  }
  for (const y of [8.5, 23]) S.box(SHELL, [W + 0.1, y, 2], [0.5, 7, 7], '#ffd98a');
  S.box(SHELL, [0, -0.5, 0], [62, 0.8, 46], '#3f8a68');
  for (const [x, z] of [[-27, 18], [27.5, 19], [27, -15]] as const) { S.limb(SHELL, [x, 0, z], [x, 3, z], 0.6, '#8a5a3a', {}, 1, 8); S.ball(SHELL, [x, 5.5, z], [3, 3.6, 3], '#55b07a', {}, 18); }

  // ---- rooms ----
  const slab = '#c9a9f0', wall = '#a48be0';
  for (const y of [0.3, F1, F2]) S.box(ROOM, [0, y, 0], [W * 2 - 0.6, 0.6, D * 2 - 0.6], slab);
  S.box(ROOM, [-4, 7.6, -4], [0.5, 14, D * 2 - 9], wall); S.box(ROOM, [-8, 22.5, 0], [0.5, 14.4, D * 2 - 1], wall); S.box(ROOM, [5, 22.5, 0], [0.5, 14.4, D * 2 - 1], wall);
  S.box(ROOM, [-13, CELLAR / 2, 0], [19, -CELLAR, D * 2 - 6], '#6f64a8');
  for (let i = 0; i < 11; i++) S.box(ROOM, [-3 + i * 1.05, 1 + i * 1.32, -12.6], [1.2, 1.3, 5], '#e0c8ff');
  for (let i = 0; i < 8; i++) S.box(ROOM, [-6 - i * 1, -0.8 - i * 1.3, 9.5], [1.1, 1.2, 4], '#e0c8ff');
  S.label(ROOM, 'Cellar', [-20, -7, 6]); S.label(ROOM, 'Bathroom', [-1.5, 25, 8]); S.label(ROOM, 'Attic', [4, 33, 6]); S.label(ROOM, 'Stairs', [6, 12, -11]);

  // ---- furniture ----
  const bed = (x: number, y: number, z: number, c: string) => { S.box(STUFF, [x, y + 1.6, z], [7, 1.6, 12], '#b98253'); S.box(STUFF, [x, y + 3, z + 1.4], [6.8, 1.6, 9], c); S.box(STUFF, [x, y + 3.1, z - 4.4], [5, 1.3, 2.4], '#fff6e6'); S.box(STUFF, [x, y + 3.4, z - 6.1], [7, 6, 0.6], '#b98253'); };
  bed(-17.5, F1, -6, '#4f8fd8'); bed(17.5, F1, -6, '#f08cb4');
  S.box(STUFF, [-14, 2.2, -10], [13, 2.6, 5.5], '#e0574f'); S.box(STUFF, [-14, 5, -12.2], [13, 4.4, 1.5], '#e0574f'); for (const x of [-20.8, -7.2]) S.box(STUFF, [x, 3.6, -10], [1.5, 3, 5.5], '#e0574f');
  S.box(STUFF, [-20.6, 4, 7], [3.4, 7, 9], '#4b3a6b'); S.box(STUFF, [-18.2, 4.6, 7], [2.2, 0.7, 9], '#fff6e6'); S.box(STUFF, [-15, 2.6, 7], [2.4, 0.7, 4.5], '#c98d5a');
  S.box(STUFF, [9, 5.4, 4], [10, 0.7, 6.5], '#d9a066'); for (const x of [4.8, 13.2]) for (const z of [1.4, 6.6]) S.box(STUFF, [x, 2.8, z], [0.7, 4.8, 0.7], '#d9a066');
  for (const x of [6.5, 11.5]) { S.box(STUFF, [x, 3, 10], [2.8, 0.6, 2.8], '#f1c04f'); S.box(STUFF, [x, 5.4, 11.3], [2.8, 4.4, 0.5], '#f1c04f'); }
  S.box(STUFF, [19.6, 7, -11.5], [5.4, 12.8, 5.6], '#dce9f7'); S.box(STUFF, [19.9, 3.2, 1], [4.8, 5.6, 12], '#7fb5b0'); S.box(STUFF, [19.9, 6.3, 1], [5.2, 0.6, 12.4], '#f4efe4');
  S.box(STUFF, [-1.5, F1 + 2.6, -10], [9.5, 4.2, 5.2], '#f4fbff'); S.box(STUFF, [-6, F1 + 2.2, 8], [2.8, 3.6, 3.6], '#f4fbff'); S.limb(STUFF, [2.6, F1 + 0.6, 8], [2.6, F1 + 4.6, 8], 0.5, '#f4fbff', {}, 1, 10); S.ball(STUFF, [2.6, F1 + 5, 8], [1.9, 0.7, 1.6], '#f4fbff', {}, 16);
  S.box(STUFF, [10, F1 + 6.2, 12], [8, 11.6, 4.4], '#9a6bd0'); S.box(STUFF, [-20.5, F1 + 4, 9.5], [3.4, 7, 8], '#b98253');
  S.box(STUFF, [-10, F2 + 2.4, 1], [7.5, 4, 4.6], '#c98d5a'); S.box(STUFF, [8, F2 + 2, 2], [4, 3.4, 4], '#d9b27a'); S.box(STUFF, [3, F2 + 1.6, -2], [3.4, 2.6, 3.4], '#d9b27a');
  S.limb(STUFF, [-19, CELLAR + 2, -6], [-19, CELLAR + 7, -6], 2.4, '#e58b4a', {}, 1, 18); S.box(STUFF, [-8, CELLAR + 4, -9], [6, 7, 2.6], '#8a5a3a');
  for (let i = 0; i < 9; i++) S.limb(STUFF, [-10 + (i % 3) * 2, CELLAR + 2 + Math.floor(i / 3) * 2.2, -9.4], [-10 + (i % 3) * 2, CELLAR + 2 + Math.floor(i / 3) * 2.2, -7.4], 0.45, '#63c08a', {}, 1, 8);
  S.label(STUFF, 'Piano', [-19, 7, 9]); S.label(STUFF, 'Fridge', [21, 10, -9]); S.label(STUFF, 'Wardrobe', [12, F1 + 9, 14]); S.label(STUFF, 'Boiler', [-20, CELLAR + 5, -4]);

  // ---- pipes and wires ----
  const hot = '#ff6b57', cold = '#59b7ff', wire = '#ffe066', drain = '#8fd6a5';
  const run = (c: string, r: number, flow: number, ...p: V3[]) => { for (let i = 0; i < p.length - 1; i++) S.limb(PIPE, p[i], p[i + 1], r, c, { flow }, 1, 8); };
  run(cold, 0.4, 1, [-31, -3, 4], [-22, -3, 4], [-22, CELLAR + 9, -6], [-19, CELLAR + 9, -6]); run(cold, 0.35, 1, [-22, -3, 4], [-7.4, -3, 4], [-7.4, 28, 4], [-7.4, 28, -13], [3.4, 28, -13], [3.4, 20, -13]); run(cold, 0.35, 1, [-7.4, -1, 4], [21.6, -1, 4], [21.6, 6, 4]);
  run(hot, 0.35, 1, [-19, CELLAR + 10, -6], [-19, -1.6, -6], [-6.4, -1.6, -6], [-6.4, 26.6, -6], [-6.4, 26.6, -14], [1.8, 26.6, -14], [1.8, 20, -14]); run(hot, 0.35, 1, [-6.4, -2, -6], [20.4, -2, -6], [20.4, 6, -2]);
  run(hot, 0.35, 1, [-19, -1.6, -6], [-21.8, 3, -6], [-21.8, 19, -6]);
  run(drain, 0.7, 1, [-1.5, 16, -10], [-1.5, 13.6, -10], [-4.6, 13.6, -14.6], [-4.6, -4, -14.6], [8, -5.4, -14.6], [31, -7, -14.6]); run(drain, 0.5, 1, [20, 4, 3], [20, -5.4, 3], [20, -6.2, -14.6]);
  run(wire, 0.16, 1, [31, 26, -10], [W, 26, -10], [22, 13.6, -10], [22, 13.6, 14], [-22, 13.6, 14], [-22, 28.8, 14], [21.6, 28.8, 14], [21.6, 28.8, -14]);
  for (const x of [-14, 9]) { run(wire, 0.16, 1, [x, 13.6, 14], [x, 13.6, 2], [x, 11.6, 2]); S.ball(PIPE, [x, 10.8, 2], 1.1, '#fff3b0', {}, 14); }
  for (const x of [-16, -1.5, 14]) { run(wire, 0.16, 1, [x, 28.8, 14], [x, 28.8, 3], [x, 26.8, 3]); S.ball(PIPE, [x, 26, 3], 1, '#fff3b0', {}, 14); }
  S.label(PIPE, 'Cold water', [-28, -3, 4]); S.label(PIPE, 'Hot water', [-6.4, 10, -6]); S.label(PIPE, 'Drain', [28, -6.8, -14.6]); S.label(PIPE, 'Wiring', [21.6, 28.8, 6]);

  // ---- who is home ----
  const person = (x: number, y: number, z: number, h: number, top: string, leg: string, hair: string, fx: Fx = {}) => {
    const k = h / 10.4, skin = '#f0b08a';
    for (const s of [-1, 1]) { S.limb(WHO, [x + s * 0.75 * k, y + 0.6 * k, z], [x + s * 0.7 * k, y + 4.6 * k, z], 0.62 * k, leg, fx, 1, 10); S.limb(WHO, [x + s * 1.6 * k, y + 7.4 * k, z], [x + s * 2.2 * k, y + 4.7 * k, z + 0.7 * k], 0.45 * k, top, fx, 1, 10); }
    S.limb(WHO, [x, y + 5.3 * k, z], [x, y + 7.2 * k, z], 1.35 * k, top, fx, 0.8, 16); S.ball(WHO, [x, y + 9.6 * k, z], 1.2 * k, skin, fx, 18); S.ball(WHO, [x, y + 10 * k, z - 0.3 * k], 1.26 * k, hair, fx, 18);
  };
  person(14.6, 0.6, -2, 10.4, '#4fd0c0', '#39508f', '#e8c15c', { move: [0, 0, 3], speed: 0.6 });
  S.limb(WHO, [-17.5, F1 + 5, -2.6], [-17.5, F1 + 5, 2], 1.3, '#7fb8ff', { beat: 2 }, 0.9, 14); S.ball(WHO, [-17.5, F1 + 5, -5], 1.25, '#c98a62', {}, 18); S.ball(WHO, [-17.5, F1 + 5.2, -5.5], 1.25, '#3a2a35', {}, 18);
  S.limb(WHO, [-3.4, F1 + 4, -10], [0.8, F1 + 3.4, -10], 1.1, '#f0b08a', {}, 1, 14); S.ball(WHO, [-4.6, F1 + 6, -10], 1.2, '#f0b08a', {}, 18); S.ball(WHO, [-4.8, F1 + 6.5, -10], 1.2, '#f4f0ff', {}, 18);
  person(10, F1 + 1, 12, 7, '#ffd23f', '#e0574f', '#8a4a2a');
  S.ball(WHO, [-11, 4.6, -9.6], [1.9, 1.1, 1.1], '#ff9d3c', { beat: 2 }, 18); S.ball(WHO, [-9.2, 5.2, -9.3], 0.8, '#ff9d3c', {}, 14); for (const s of [-0.4, 0.4]) S.shape(WHO, new THREE.ConeGeometry(0.3, 0.7, 8), [-9.2 + s, 6.1, -9.3], '#ff9d3c');
  S.tube(WHO, [[-12.8, 4.6, -9.6], [-14, 4.2, -9], [-14.2, 5.4, -8.6]], 0.25, '#ff9d3c');
  S.ball(WHO, [-3.4, 1.6, 5], [0.55, 0.55, 0.9], '#cfd3e6', { move: [0, 0, 3.4], speed: 1.9 }, 12);
  S.label(WHO, 'Asleep', [-17.5, F1 + 5, -5]); S.label(WHO, 'In the bath', [-4.6, F1 + 6, -10]); S.label(WHO, 'Best hiding place ever', [10, F1 + 6, 12]); S.label(WHO, 'Late snack', [14.6, 8, -2], [0, 0, 3], 0.6); S.label(WHO, 'A mouse in the wall', [-3.4, 1.6, 5], [0, 0, 3.4], 1.9);

  // ---- tucked away ----
  S.box(HID, [19.6, 5.2, -11.5], [3.4, 0.3, 3.8], '#dfe9ff'); S.limb(HID, [18.9, 5.6, -11.2], [18.9, 6.6, -11.2], 1.1, '#ff8fc0', {}, 1, 18); S.ball(HID, [18.9, 8, -11.2], 0.4, '#ff3b4e', {}, 10); S.box(HID, [20.8, 6.6, -11], [1, 2.4, 1], '#ffffff');
  S.frame(HID, [12.6, F1 + 2.2, 12.2], [2.8, 2.6, 2.6], 0.3, '#ff5a7a'); S.box(HID, [12.6, F1 + 2.2, 12.2], [1.4, 0.8, 0.8], '#4be0c0'); for (const s of [-0.4, 0.4]) S.ball(HID, [12.6 + s, F1 + 1.75, 12.7], 0.22, '#1b1640', {}, 8);
  S.frame(HID, [-22, 8.6, -4], [1.4, 4, 4], 0.3, '#9fb0dc'); for (let i = 0; i < 6; i++) S.box(HID, [-22, 7.4 + Math.floor(i / 2) * 0.75, -4.8 + (i % 2) * 1.6], [0.9, 0.6, 1.4], '#ffc93c');
  for (let i = 0; i < 4; i++) S.box(HID, [-13 + i * 0.35, F2 + 1.4 + i * 0.4, 1], [2.6, 0.12, 1.7], i % 2 ? '#fff6e6' : '#ffd9e6', { rot: [0, i * 0.4, 0] });
  S.shape(HID, new THREE.TorusGeometry(0.6, 0.18, 10, 24), [8, -5.4, -14.6], '#ffe066', { rot: [0.3, 0.6, 0] }); S.ball(HID, [8.3, -4.8, -14.4], 0.3, '#bff4ff', {}, 8);
  S.box(HID, [-14, CELLAR - 2.4, 4], [4.4, 2.6, 3], '#c98d5a'); for (let i = 0; i < 9; i++) S.ball(HID, [-15.4 + (i % 5) * 0.7, CELLAR - 1.4 + (i % 2) * 0.3, 3.4 + (i % 3) * 0.6], 0.42, ['#ffc93c', '#ff5a7a', '#59b7ff'][i % 3], {}, 10);
  S.label(HID, 'Cake, in a dark fridge', [18.9, 6.6, -11.2]); S.label(HID, 'Present, still wrapped', [12.6, F1 + 2.2, 12.2]); S.label(HID, 'Gold in the safe', [-22, 8.6, -4]); S.label(HID, 'Old love letters', [-12.5, F2 + 2, 1]); S.label(HID, 'The lost ring', [8, -5.4, -14.6]); S.label(HID, 'Buried under the cellar', [-14, CELLAR - 2, 4]);
  return S.finish([0, -15.5, 0]);
}
