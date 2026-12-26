import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import '@fontsource/averia-serif-libre/400.css';
import '@fontsource/averia-serif-libre/700.css';
import './style.css';
import { Flatland, type Person } from './flatland';
import { H, W } from './town';
import { END, Reversal, captions } from './reversal';
import { CENTER, Visit } from './visit';
import { REACH } from './creature';
import { Eyes, type Kind } from './eyes';
import { PLANES, Playground, SIZE, type Plane } from './play';
import type { ShapeName } from './polytope';
import { Sound } from './sound';
import type { Mood } from './music';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const sound = new Sound();

async function start() {
  // The town's labels are drawn into a texture, so the lettering has to be there first.
  await Promise.all([document.fonts.load('700 40px "Averia Serif Libre"'), document.fonts.load('400 20px "Averia Serif Libre"')]).catch(() => {});

  const canvas = $<HTMLCanvasElement>('stage');
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { say('This page needs 3D graphics', 'Your browser has WebGL turned off or does not support it. Try another browser, or turn on hardware acceleration.'); document.body.classList.remove('waiting'); $('sound').remove(); $('loading').remove(); return; }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#18244a');
  scene.fog = new THREE.Fog('#18244a', 380, 900);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 1600);
  const sky = new THREE.HemisphereLight('#fdf8ff', '#b7a9b4', 1.3);
  const lamp = new THREE.SpotLight('#fff6e6', 2.25, 0, 1.0, 0.7, 0);
  lamp.position.set(-13, 34, -14); lamp.target.position.set(1, 0, 2);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 8; lamp.shadow.camera.far = 110; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.05; lamp.shadow.radius = 4;
  const street = new THREE.PointLight('#ffd79a', 26, 170, 0.55); street.position.set(-30, 52, 104);
  scene.add(sky, lamp, lamp.target, street);

  const flat = new Flatland(renderer.capabilities.maxTextureSize);
  const rev = new Reversal();
  const visit = new Visit(() => calm.matches);
  const eyes = new Eyes($('tags'), document.querySelector<SVGSVGElement>('#leaders')!);
  const toys = new Playground();
  scene.add(flat.group, rev.group, visit.group, eyes.group, toys.group);
  const night = new THREE.Color('#18244a'), beyond = new THREE.Color('#1d1147');

  // ---- state ----
  let chapter: 1 | 2 | 3 | 4 | 5 | 6 = 1, step = 0, t = 0, done = false, keys: ReturnType<Reversal['keys']> = [], cap = -1;
  const at = new THREE.Vector3(), pan = new THREE.Vector3(1.5, 0, -1), panTo = pan.clone();
  let settled = true; // shadows still need one more redraw
  let zoom = 1, zoomTo = 1, band = 0, bandNow = 0;
  const orbit = new OrbitControls(camera, canvas);
  orbit.enabled = false; orbit.enableDamping = true; orbit.maxPolarAngle = 1.4; orbit.minDistance = 50; orbit.maxDistance = 480; orbit.enablePan = false;

  // ---- words ----
  function say(title: string, body: string, actions: [string, () => void, boolean?][] = []) {
    $('title').textContent = title; $('body').textContent = body; sound.say(title);
    const box = $('actions'); box.replaceChildren();
    for (const [label, fn, quiet] of actions) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (quiet) b.className = 'quiet';
      b.onclick = fn; box.append(b);
    }
    requestAnimationFrame(measure);
  }
  const note = (s: string) => { $('note').textContent = s; requestAnimationFrame(measure); };
  const focusOn = (p: Person) => { if (camera.aspect < 1.2) panTo.set(p.pos.x, 0, p.pos.z); };

  function setStep(n: number) {
    step = n; note('');
    if (n === 0) say('Who has the key?', 'Otto is locked in the jail, and the town has searched everywhere for the key. You are looking down on them from above. Pick whoever has it.');
    if (n === 1) say('Bram swallowed it', 'You saw inside him without opening him. Nobody in the town can: the strip shows all that Bram can see. Pick anyone to look from where they stand.', [['Now free Otto', () => { setStep(2); select(flat.byId('otto')); }]]);
    if (n === 2) say('Otto’s cell is shut on every side', 'Drag him up off the paper, and set him down in the street.', [['Lift him for me', () => { select(flat.byId('otto')); flat.carry(flat.byId('otto'), { x: 3.9, z: -0.4 }); }, true]]);
    if (n === 3) say('Otto is out, and nothing was opened', 'The town saw two round shapes appear, and Otto vanish from a sealed room. You only used a direction they don’t have.', [['Now look behind you', () => goReversal()]]);
  }

  function select(p: Person) {
    flat.selected = p;
    $('who').textContent = p.def.name;
    for (const b of $('people').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === p.def.id));
    if (chapter === 1) focusOn(p);
  }
  function choose(p: Person) {
    select(p);
    if (step === 0) { if (p.def.swallowed === 'key') setStep(1); else note(p.def.look); }
  }
  for (const p of flat.people) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.id = p.def.id; b.textContent = p.def.name;
    b.style.setProperty('--c', p.def.color); b.setAttribute('aria-pressed', 'false'); b.onclick = () => choose(p); $('people').append(b);
  }
  flat.onDrop = ({ person, inCell, witnesses }) => {
    if (chapter !== 1) return;
    const saw = witnesses.length ? `${new Intl.ListFormat('en').format(witnesses.map(w => w.def.name))} saw it happen.` : 'Nobody was looking.';
    if (person.def.id === 'otto' && step >= 2) {
      if (inCell) note('He is back in his cell. Set him down on the other side of the line.');
      else { if (step === 2) setStep(3); note(saw); }
    } else note(inCell ? `${person.def.name} is locked in the cell now, and nobody will ever work out how.` : `You moved ${person.def.name}. ${saw}`);
  };

  // ---- chapters ----
  /** How far the camera may go and see. Chapter 3 needs more, laid out on a phone. */
  function range(max: number, near: number) { orbit.maxDistance = max; camera.near = near; camera.far = Math.max(1600, max * 1.6); camera.updateProjectionMatrix(); }
  function nav() {
    range(480, 1); orbit.minDistance = 50; orbit.maxPolarAngle = 1.4; orbit.enableRotate = true;
    const away = chapter === 3 || chapter === 5; // these two happen outside your room
    canvas.setAttribute('aria-label', ['A flat paper town seen from above, lying on a desk', 'Your own room, seen from outside', 'A person, house or city with its insides showing', 'A creature passing through your room', 'A turning four-dimensional shape', 'The shadow of a four-dimensional shape hanging over the paper town'][chapter - 1]);
    document.body.dataset.chapter = String(chapter);
    $('nav1').setAttribute('aria-current', String(chapter === 1)); $('nav2').setAttribute('aria-current', String(chapter === 2)); $('nav4').setAttribute('aria-current', String(chapter === 4));
    $('nav3').setAttribute('aria-current', String(chapter === 3));
    $('nav5').setAttribute('aria-current', String(chapter === 5));
    eyes.group.visible = chapter === 3; toys.group.visible = chapter >= 5; flat.group.visible = rev.group.visible = !away; scene.background = away ? beyond : night;
    eyes.drawLabels(camera, innerWidth, innerHeight, false);
    visit.group.visible = chapter === 4; settled = true; playing = false;
    requestAnimationFrame(measure);
  }
  function goFlatland() {
    if (chapter !== 1) select(flat.byId('otto'));
    chapter = 1; done = false; orbit.enabled = false; flat.showCone = true; rev.pose(-1, 0);
    setStep(flat.byId('otto').pos.x > 8 && flat.byId('otto').pos.z < -3.6 ? 0 : 3); nav();
  }
  function goReversal(from = 0) {
    if (flat.held) flat.drop();
    placeOverPaper(1);
    keys = rev.keys({ p: camera.position.clone(), at: at.clone() }, camera.aspect);
    chapter = 2; t = from; cap = -1; done = false; orbit.enabled = false; flat.showCone = false; flat.selected = null; note(''); nav();
  }
  // ---- chapter 3: its eyes ----
  const focusDial = $<HTMLInputElement>('focus');
  const seen: Record<Kind, [string, string]> = {
    person: ['Nothing is in front of anything', 'It would see your skin, your bones and your breakfast all at once, just as you saw Bram and the key inside him. Move its attention to any depth.'],
    house: ['A locked house is an open drawer', 'Every room, pipe and secret is in plain view at once. No wall is in the way, and no lock matters.'],
    city: ['A whole city, read like a page', 'Everyone in every room, the trains under the street, and a few things that nobody who lives there knows about.'],
  };
  const plain: Record<Kind, [string, string]> = {
    person: ['This is how we see you', 'One side at a time, and only the outside.'],
    house: ['This is how we see a house', 'Walls, a roof and a shut front door.'],
    city: ['This is how we see a city', 'Roofs and walls. Whoever is indoors is out of sight.'],
  };
  function setFocus(v: number) {
    focusDial.value = String(v); eyes.focus = v;
    if ($('layer').textContent !== eyes.layer) { $('layer').textContent = eyes.layer; focusDial.setAttribute('aria-valuetext', eyes.layer); }
  }
  function eyeWords() {
    const open = eyes.sightTo === 1, [title, body] = (open ? seen : plain)[eyes.kind];
    document.body.dataset.sight = open ? 'its' : 'ours';
    say(title, body, open
      ? [[eyes.laidTo ? 'Put it back together' : 'Lay it out side by side', () => { eyes.laidTo = eyes.laidTo ? 0 : 1; eyeWords(); frameSubject(); }, true], ['Use our eyes', () => { eyes.sightTo = eyes.laidTo = 0; eyeWords(); frameSubject(); }, true], ['Now meet it', goVisit]]
      : [['Look with its eyes', () => { eyes.sightTo = 1; eyeWords(); frameSubject(); }]]);
  }
  function frameSubject() {
    measure();
    const tan = Math.tan(THREE.MathUtils.degToRad(20)), [w, h] = eyes.extent(camera.aspect), top = eyes.laidTo ? 1.12 : 1.16, foot = eyes.laidTo ? 30 : 0; // room for the header, and for names under the last row
    const far = Math.max(h * top / (tan * (1 - (band + 56 + foot) / innerHeight)), w * 1.12 / (tan * camera.aspect));
    const dir = eyes.kind === 'person' ? new THREE.Vector3(eyes.laidTo ? 0 : 0.1, 0.04, 1) : eyes.laidTo ? new THREE.Vector3(0.12, 0.42, 1) : new THREE.Vector3(0.62, 0.5, 1);
    range(far * 1.4, Math.max(1, far / 100));
    orbit.target.set(0, far * tan * (56 - foot) / innerHeight, 0); camera.position.copy(orbit.target).add(dir.setLength(far)); orbit.enabled = true; orbit.update();
  }
  function showSubject(k: Kind) {
    eyes.show(k); eyes.laid = eyes.laidTo = 0;
    for (const b of $('subjects').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.kind === k));
    focusDial.max = String(eyes.now.names.length - 1); setFocus({ person: 2, house: 2, city: 2 }[k]); eyeWords(); frameSubject();
  }
  function goEyes(open = false) {
    if (flat.held) flat.drop();
    chapter = 3; done = true; flat.showCone = false; flat.selected = null; note('');
    eyes.sight = 0; eyes.sightTo = open ? 1 : 0; nav(); showSubject('person');
    if (!calm.matches) canvas.animate([{ opacity: 0 }, { opacity: 1 }], 600);
  }
  focusDial.addEventListener('input', () => { if (!eyes.sightTo) { eyes.sightTo = 1; eyeWords(); } setFocus(+focusDial.value); });
  for (const b of document.querySelectorAll<HTMLButtonElement>('#subjects button')) b.onclick = () => showSubject(b.dataset.kind as Kind);
  $('nav3').onclick = () => goEyes();

  // ---- chapter 4: the visit ----
  let playing = false, most = 0, crossed = false;
  const dial = $<HTMLInputElement>('dial'), map = $<HTMLCanvasElement>('map');
  function setDial(v: number) {
    dial.value = String(v);
    if (visit.mode === 'slide') visit.w = (v * 2 - 1) * REACH; else visit.angle = v * Math.PI;
    if (visit.mode === 'turn') settled = true;
    words();
  }
  const pieceWords = (n: number) => n === 0 ? 'Nothing in the room' : n === 1 ? 'One shape in the room' : `${['Two', 'Three', 'Four', 'Five', 'Six'][n - 2] ?? n} separate shapes, all one creature`;
  function words() {
    const v = +dial.value; let s: string;
    if (visit.mode === 'slide') s = pieceWords(visit.pieces);
    else s = v < 0.01 ? 'You, facing us' : v > 0.99 ? 'You, mirrored' : visit.angle < Math.PI / 2 ? 'Turning out of our space' : 'Turning back in';
    if ($('count').textContent !== s) { $('count').textContent = s; dial.setAttribute('aria-valuetext', s); }
    if (visit.mode === 'slide') {
      most = Math.max(most, visit.pieces);
      if (!crossed && most > 2 && v > 0.97) { crossed = true; slideWords(); }
    } else if (v > 0.99 && !crossed) { crossed = true; turnWords(); }
  }
  const play = (label: string): [string, () => void, boolean] => [label, () => { if (+dial.value > 0.98) setDial(0); playing = true; }, true];
  function slideWords() {
    if (crossed) say('It was one animal all along', 'Nothing appeared, split or vanished. The whole creature was there the entire time, and only the slice of it inside your room changed.', [['Let it turn you over', () => startTurn()], play('Slide it again')]);
    else say('Slide it through your room', 'The creature is next to your room, in a direction you cannot point to. The map shows all of it from above, and your whole world is the upright line.', [play('Slide it for me'), ['Skip to the turn', () => startTurn(), true]]);
  }
  function turnWords() {
    if (crossed) say('Your heart is on the right now', 'Your writing runs backwards and you wave with the other hand. No turn in three dimensions can do that. Slide back to put yourself right.', [['Now turn some shapes', () => goPlay()], ['Back to the creature', () => startSlide(), true], play('Turn again')]);
    else say('Now it turns you over', 'Not round, and not head over heels. It turns you through the fourth dimension. Halfway, only the middle slice of you is left in the room.', [play('Turn me for me'), ['Back to the creature', () => startSlide(), true]]);
  }
  function startSlide() { visit.mode = 'slide'; most = 0; crossed = playing = false; dial.setAttribute('aria-label', 'Position in the fourth dimension'); setDial(0); slideWords(); frameRoom(30, 31, 1); }
  function startTurn() { visit.mode = 'turn'; crossed = playing = false; dial.setAttribute('aria-label', 'Turn through the fourth dimension'); setDial(0); turnWords(); frameRoom(35, 24, 5); }
  /** Stand back far enough to see `half` units above and below the middle of the room. */
  function frameRoom(half: number, wide: number, y: number) {
    measure();
    const tan = Math.tan(THREE.MathUtils.degToRad(20)), far = Math.min(210, Math.max(half / (tan * (1 - band / innerHeight)), wide / (tan * camera.aspect)));
    orbit.target.copy(CENTER).setY(CENTER.y + y); camera.position.copy(orbit.target).add(new THREE.Vector3(18, 34, 96).setLength(far)); orbit.enabled = true; orbit.update();
  }
  function goVisit() {
    if (flat.held) flat.drop();
    chapter = 4; done = true; flat.showCone = false; flat.selected = null; note(''); rev.clear(); nav(); startSlide();
    if (!calm.matches) canvas.animate([{ opacity: 0 }, { opacity: 1 }], 600);
  }
  dial.addEventListener('input', () => { playing = false; setDial(+dial.value); });
  const onMap = (e: PointerEvent) => {
    if (visit.mode !== 'slide' || !(e.buttons & 1)) return;
    const r = map.getBoundingClientRect(); playing = false;
    setDial(THREE.MathUtils.clamp((e.clientX - r.left - 14) / (r.width - 28), 0, 1));
  };
  map.addEventListener('pointerdown', e => { map.setPointerCapture(e.pointerId); onMap(e); }); map.addEventListener('pointermove', onMap);
  $('nav4').onclick = goVisit;

  // ---- chapter 5: the playground ----
  const cutDial = $<HTMLInputElement>('cut');
  let through = false; // does a drag turn the shape through 4D, or just walk round it?
  const about: Record<ShapeName, [string, string, string]> = {
    tesseract: ['The shadow of a tesseract', 'Eight cubes, folded up into one shape. Straighten it and you see a small cube inside a big one. They are the same size, but one is further off in the fourth direction.', 'cubes'],
    '24-cell': ['The shadow of a 24-cell', 'It is made of 24 octahedra, all exactly alike. Our space has no regular shape that plays the same part.', 'octahedra'],
    '120-cell': ['The shadow of a 120-cell', 'It is made of 120 dodecahedra, all exactly alike. The small, crowded ones are not smaller, just further off in the fourth direction.', 'dodecahedra'],
  };
  function playWords() {
    const [title, body] = about[toys.shape], P = toys.solid;
    const actions: [string, () => void, boolean?][] = [
      [through ? 'Drag in 3D' : 'Drag in 4D', () => { through = !through; orbit.enableRotate = !through; playWords(); }, true],
      ['Straighten', () => { toys.reset(); for (const p of PLANES) spin(p, false); setCut(0); frameToy(); }, true], ['See how it ends', goEnd]];
    if (toys.mode === 'shadow') say(title, body, actions);
    else say(`One slice of a ${toys.shape}`, 'This is all of it that fits in our space. Turn it through 4D, or slide it, and solid shapes grow, change and vanish. The whole thing never changes.', actions);
    $('facts').textContent = `${P.v.length} corners, ${P.e.length} edges, ${P.faces} faces, ${P.cells.length} ${about[toys.shape][2]}`;
    document.body.dataset.toy = toys.mode;
    for (const b of document.querySelectorAll<HTMLElement>('#shapes button')) b.setAttribute('aria-pressed', String(b.dataset.shape === toys.shape));
    for (const b of document.querySelectorAll<HTMLElement>('#modes button')) b.setAttribute('aria-pressed', String(b.dataset.mode === toys.mode));
  }
  function cutWords() {
    const s = toys.cut; if (toys.mode !== 'slice' || !s) return;
    const text = s.polys.length ? `This slice: ${s.points.length} corners, ${s.edges.length} edges, ${s.polys.length} faces` : 'This slice misses it';
    if ($('cutfacts').textContent !== text) $('cutfacts').textContent = text;
  }
  function setCut(v: number) { cutDial.value = String(v); toys.slide(v); }
  /** With reduced motion a press makes one small turn. Otherwise it starts or stops a slow spin. */
  function spin(p: Plane, on = !toys.spins.has(p)) {
    if (on && calm.matches) toys.spin(p, Math.PI / 12); else if (on) toys.spins.add(p); else toys.spins.delete(p);
    const b = document.querySelector(`#planes [data-plane=${p}]`)!;
    if (calm.matches) b.removeAttribute('aria-pressed'); else b.setAttribute('aria-pressed', String(toys.spins.has(p)));
  }
  function frameToy() {
    measure();
    const tan = Math.tan(THREE.MathUtils.degToRad(20)), r = SIZE * (toys.mode === 'shadow' ? 1.22 : 1.02);
    const far = Math.max(r / (tan * (1 - (band + 56) / innerHeight)), r / (tan * camera.aspect)) * 1.04 + r * 0.2;
    range(far * 2, 1); orbit.maxPolarAngle = Math.PI; orbit.target.set(0, far * tan * 56 / innerHeight, 0);
    camera.position.copy(orbit.target).add(new THREE.Vector3(0.42, 0.3, 1).setLength(far)); orbit.enabled = true; orbit.enableRotate = !through; orbit.update();
  }
  function showToy(shape: ShapeName, mode = toys.mode) { const again = mode !== toys.mode; toys.show(shape, mode); playWords(); if (again) frameToy(); }
  function goPlay() {
    if (flat.held) flat.drop();
    chapter = 5; done = true; through = false; flat.showCone = false; flat.selected = null; note(''); nav();
    toys.reset(); for (const p of PLANES) spin(p, p === 'XW' && !calm.matches); setCut(0); toys.stand(0, 0, 0, SIZE, 0.75); toys.show('tesseract', 'shadow'); playWords(); frameToy();
    if (!calm.matches) canvas.animate([{ opacity: 0 }, { opacity: 1 }], 600);
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>('#shapes button')) b.onclick = () => showToy(b.dataset.shape as ShapeName);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#modes button')) b.onclick = () => showToy(toys.shape, b.dataset.mode as 'shadow' | 'slice');
  for (const b of document.querySelectorAll<HTMLButtonElement>('#planes button')) b.onclick = () => spin(b.dataset.plane as Plane);
  cutDial.addEventListener('input', () => setCut(+cutDial.value));
  const fingers = new Set<number>();
  canvas.addEventListener('pointerdown', e => { if (chapter === 5) fingers.add(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (chapter === 5 && through && fingers.size === 1 && fingers.has(e.pointerId)) toys.drag(camera, e.movementX / 150, -e.movementY / 150); });
  for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, e => fingers.delete(e.pointerId));
  $('nav5').onclick = goPlay;

  // ---- the closing scene ----
  let act = 0, travel = false;
  const goal = new THREE.Vector3(), goalAt = new THREE.Vector3();
  /** Half-size of what has to fit, where to look, and from which side. */
  const acts = [
    { fit: 5.2, wide: 5.2, at: [-2.6, 6.4, -2.6], from: [0.5, 0.42, 1] },
    { fit: 8.2, wide: 8, at: [-0.4, 3.2, 0], from: [0.55, 0.62, 1] },
    { fit: 8.9, wide: 7, at: [0, 0, 0], from: [0, 1, 0.2] },
  ];
  function endWords() {
    if (act === 0) say('This is only a shadow', 'You have been turning the solid shadow of a four-dimensional shape. The shape itself never came into your room.', [['Shine your lamp on it', () => setAct(1)]]);
    if (act === 1) say('And the shadow has a shadow', 'It falls flat on the town. Down there it is only dark lines, sliding over the ground and straight through the walls.', [['Look straight down', () => setAct(2)]]);
    if (act === 2) say('Your screen is as flat as their paper', 'All you have seen here is a flat shadow of a 3D shadow of a 4D world. The rest of it is still there, in the one direction you cannot point to.',
      [['Start again', () => { const o = flat.byId('otto'); o.pos = { ...o.def.start }; o.path = []; goFlatland(); }], ['Back to the playground', goPlay, true]]);
  }
  function frameAct() {
    measure();
    const a = acts[act], tan = Math.tan(THREE.MathUtils.degToRad(20)), far = Math.max(a.fit / (tan * (1 - (band + 56) / innerHeight)), a.wide / (tan * camera.aspect));
    goalAt.set(a.at[0], a.at[1], a.at[2]); goal.fromArray(a.from).setLength(far).add(goalAt);
    goalAt.y += act < 2 ? far * tan * 56 / innerHeight : 0; if (act === 2) goalAt.z -= far * tan * 56 / innerHeight;
    orbit.minDistance = 8; orbit.maxDistance = far * 2; orbit.enabled = true; travel = true;
  }
  function setAct(n: number) { act = n; endWords(); frameAct(); }
  function goEnd() {
    chapter = 6; done = true; through = false; flat.showCone = false; flat.selected = null; note(''); rev.clear(); nav();
    toys.spins.clear(); toys.reset(); toys.spin('XW', 0.5); toys.spin('YZ', 0.3); toys.show('tesseract', 'shadow');
    if (!calm.matches) { toys.spins.add('XW'); toys.spins.add('YZ'); }
    toys.lamp.copy(lamp.position); toys.stand(-2.6, 6.4, -2.6, 3.7, 0);
    setAct(0); camera.position.copy(goal); orbit.target.copy(goalAt); travel = false; orbit.update();
    if (!calm.matches) canvas.animate([{ opacity: 0 }, { opacity: 1 }], 600);
  }
  function playEnd(dt: number) {
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 1.9);
    if (travel) { camera.position.lerp(goal, k); orbit.target.lerp(goalAt, k); if (camera.position.distanceTo(goal) < 0.05) travel = false; }
    toys.ink += ((act > 0 ? 1 : 0) - toys.ink) * k; toys.gone += ((act > 1 ? 1 : 0) - toys.gone) * k;
    toys.update(dt, camera);
  }
  orbit.addEventListener('start', () => { travel = false; });

  $('nav1').onclick = goFlatland; $('nav2').onclick = () => goReversal();
  function finish() {
    done = true; orbit.target.copy(at); orbit.enabled = true;
    say('This is what being seen from 4D means', 'To a being with one more dimension, a locked room is a drawing of a room. You are open to it, as Bram was to you. Drag to look around.',
      [['Now see with its eyes', () => goEyes()], ['Watch again', () => goReversal(), true]]);
  }

  // The graphics chip can drop the page, for instance after a laptop sleeps. Three puts it back by itself if it can.
  canvas.addEventListener('webglcontextlost', () => { note('The picture was lost. If it does not come back in a moment, reload the page.'); });
  canvas.addEventListener('webglcontextrestored', () => { note(''); settled = true; });

  // ---- layout ----
  const maxRatio = () => Math.min(devicePixelRatio, innerWidth < 700 ? 1.75 : 2);
  let ratio = maxRatio(), slow = 0, frames = 0;
  /** Trade sharpness for smoothness when the graphics chip cannot keep up. */
  function adapt(ms: number) {
    if (ms > 200) return; // the tab was asleep
    slow += ms;
    if (++frames < 45) return;
    const avg = slow / frames; slow = frames = 0;
    if (avg > 23 && ratio > 1) { ratio = Math.max(1, ratio * 0.85); renderer.setPixelRatio(ratio); }
  }
  function measure() { band = innerHeight - $('panel').getBoundingClientRect().top; document.body.style.setProperty('--band', band + 'px'); }
  function resize() {
    renderer.setPixelRatio(ratio = Math.min(ratio, maxRatio()));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.fov = 40; measure();
    if (chapter === 3) requestAnimationFrame(frameSubject);
    if (chapter === 5) requestAnimationFrame(frameToy);
    if (chapter === 6) requestAnimationFrame(frameAct);
    if (chapter === 2 && keys.length) keys = rev.keys({ p: keys[0].p, at: keys[0].at }, camera.aspect);
  }
  addEventListener('resize', resize);

  /** Camera over the sheet: fits the whole town when there is room, and otherwise fills the height. */
  function placeOverPaper(k: number) {
    const freeH = Math.max(0.3, 1 - bandNow / innerHeight), tan = Math.tan(THREE.MathUtils.degToRad(20));
    const forH = (H + 1.4) / (2 * tan * freeH), forW = (W + 1.6) / (2 * tan * camera.aspect);
    const dist = Math.min(Math.max(forH, Math.min(forW, forH * 1.15)), 46) / zoom;
    const visW = dist * tan * camera.aspect, visH = dist * tan * freeH;
    const lx = Math.max(0, W / 2 + 0.6 - visW), lz = Math.max(0, H / 2 + 0.6 - visH);
    panTo.x = THREE.MathUtils.clamp(panTo.x, -lx, lx); panTo.z = THREE.MathUtils.clamp(panTo.z, -lz, lz);
    pan.lerp(panTo, k);
    at.copy(pan);
    camera.position.set(pan.x, dist * 0.975, pan.z + dist * 0.2);
    camera.lookAt(at);
  }

  // ---- sound ----
  function setSound(voice: boolean, music: boolean) {
    sound.setVoice(voice); sound.setMusic(music);
    $('voice').setAttribute('aria-pressed', String(voice)); $('music').setAttribute('aria-pressed', String(music));
  }
  $('voice').onclick = () => setSound(!sound.voice, sound.music); $('music').onclick = () => setSound(sound.voice, !sound.music);
  function begin(loud: boolean) {
    $('start').remove(); document.body.classList.remove('waiting'); measure();
    setSound(loud, loud); $('panel').focus({ preventScroll: true });
  }
  $('loud').onclick = () => begin(true); $('quiet').onclick = () => begin(false);
  /** Which music goes with this moment. */
  function mood(): Mood {
    if (chapter === 2 && !done) return cap < 1 ? 'flat' : cap === 3 || cap === 4 ? 'reach' : 'room';
    if (chapter === 4) return visit.mode === 'turn' && visit.angle > Math.PI / 2 ? 'mirror' : 'visit';
    if (chapter === 6) return act === 0 ? 'end' : act === 1 ? 'lamp' : 'flat';
    return chapter === 1 ? 'flat' : chapter === 2 ? 'room' : chapter === 3 ? 'eyes' : 'play';
  }

  // ---- pointer: pick, lift, pan, zoom ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const onPlane = (x: number, y: number, h: number) => {
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); plane.constant = -h;
    return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
  };
  const touches = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; who: Person | null; moved: boolean; last: { x: number; z: number } | null } | null = null, pinch = 0;
  canvas.addEventListener('pointerdown', e => {
    if (chapter !== 1) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { if (flat.held) flat.drop(); down = null; const [a, b] = [...touches.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y) / zoomTo; return; }
    canvas.setPointerCapture(e.pointerId);
    const p = onPlane(e.clientX, e.clientY, 0);
    down = { x: e.clientX, y: e.clientY, who: p && !flat.held ? flat.pick(p) : null, moved: false, last: p };
  });
  canvas.addEventListener('pointermove', e => {
    if (chapter !== 1) return;
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && pinch) { const [a, b] = [...touches.values()]; zoomTo = THREE.MathUtils.clamp(Math.hypot(a.x - b.x, a.y - b.y) / pinch, 1, 3); return; }
    if (!down) { const p = onPlane(e.clientX, e.clientY, 0); canvas.style.cursor = p && flat.pick(p) ? 'grab' : 'default'; return; }
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) {
      down.moved = true;
      if (down.who) { select(down.who); flat.lift(down.who); }
    }
    if (!down.moved) return;
    canvas.style.cursor = 'grabbing';
    if (down.who) { const p = onPlane(e.clientX, e.clientY, 2.4); if (p) flat.moveHeld(p); }
    else { const p = onPlane(e.clientX, e.clientY, 0); if (p && down.last) { panTo.x += down.last.x - p.x; panTo.z += down.last.z - p.z; pan.copy(panTo); placeOverPaper(1); down.last = onPlane(e.clientX, e.clientY, 0); } }
  });
  const up = (e: PointerEvent) => {
    touches.delete(e.pointerId); if (touches.size < 2) pinch = 0;
    if (chapter === 1 && down) { if (down.moved && down.who) flat.drop(); else if (!down.moved && down.who && e.type === 'pointerup') choose(down.who); }
    down = null; canvas.style.cursor = 'default';
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (chapter === 1) { e.preventDefault(); zoomTo = THREE.MathUtils.clamp(zoomTo * Math.exp(-e.deltaY * 0.0012), 1, 3); } }, { passive: false });

  // ---- the one-dimensional view ----
  const strip = $<HTMLCanvasElement>('strip'), sg = strip.getContext('2d')!;
  function drawStrip() {
    const v = flat.view; sg.fillStyle = '#ffffff'; sg.fillRect(0, 0, strip.width, 1);
    v.forEach((h, i) => { if (h.color) { sg.globalAlpha = Math.max(0.12, 1 - h.d / 13); sg.fillStyle = h.color; sg.fillRect(i, 0, 1, 1); } });
    sg.globalAlpha = 1;
    const s = flat.selected;
    $('hint').textContent = s && !s.inPlane ? `Nothing. ${s.def.name} is out of the world.` : 'One line. Nearer things are darker.';
  }

  // ---- loop ----
  let last = performance.now(), clock = 0;
  function frame(dt: number) {
    clock += dt;
    bandNow += (band - bandNow) * Math.min(1, dt * 5);
    zoom += (zoomTo - zoom) * Math.min(1, dt * 10);
    flat.update(dt, clock);
    if (chapter === 1) { placeOverPaper(Math.min(1, dt * 5)); drawStrip(); }
    else if (!done) {
      // Go slower if the voice needs it, so that each caption is read out before the next one comes.
      const left = sound.left(), next = captions[cap + 1]?.t ?? END;
      t = Math.min(END, t + (left && cap >= 0 ? dt * THREE.MathUtils.clamp((next - t) / (left + 0.4), 0, 1) : dt));
      let c = 0; while (c < captions.length - 1 && t >= captions[c + 1].t) c++;
      if (c !== cap) {
        cap = c; say(captions[c].title, captions[c].body, [['Skip to the end', () => { t = END; }, true]]);
        if (calm.matches) { canvas.animate([{ opacity: 0 }, { opacity: 1 }], 500); }
      }
      rev.camera(calm.matches ? captions[cap].t + 0.01 : t, keys, camera.position, at, calm.matches);
      camera.lookAt(at);
      if (t >= END) { rev.camera(END, keys, camera.position, at, false); camera.lookAt(at); finish(); }
    } else { if (chapter === 6) playEnd(dt); orbit.update(); }
    sound.mood(mood());
    camera.setViewOffset(innerWidth, innerHeight, 0, bandNow / 2, innerWidth, innerHeight);
    if (chapter === 3) { eyes.update(dt, clock, calm.matches, camera.aspect); }
    if (chapter === 4) {
      if (playing) { const v = Math.min(1, +dial.value + dt / (visit.mode === 'slide' ? 18 : 9)); setDial(v); if (v >= 1) playing = false; }
      if (visit.update(clock, camera, renderer)) words();
      visit.drawMap(map, 28);
    }
    if (chapter === 5 && toys.update(dt, camera)) cutWords();
    if (chapter === 2) rev.pose(t, clock);
    // Shadows are redrawn only while something that casts one is moving.
    const lifted = flat.people.some(p => p.y > 0), acting = chapter === 2 && !done;
    if (lifted || acting || settled) renderer.shadowMap.needsUpdate = true;
    settled = lifted || acting;
    street.visible = chapter === 2; lamp.intensity = chapter === 4 ? 1.7 : 2.25;
    renderer.render(scene, camera);
    if (chapter === 3) eyes.drawLabels(camera, innerWidth, innerHeight, true);
  }
  function loop(now: number) { adapt(now - last); frame(Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(loop); }

  nav(); setStep(0); select(flat.byId('otto')); resize(); bandNow = band; placeOverPaper(1);
  $('loading').remove(); $('start').hidden = false; $('loud').focus({ preventScroll: true });
  requestAnimationFrame(loop);

  // Lets tests jump to any moment without waiting for it.
  if (import.meta.env.DEV) Object.assign(window, { ana: { sound, begin, get ratio() { return ratio; }, flat, rev, visit, eyes, toys, goPlay, goEnd, setAct, showToy, setCut, spin, goEyes, showSubject, setFocus, setDial, goVisit, camera, renderer, goReversal, setStep, step: (s: number, n = 1) => { for (let i = 0; i < n; i++) frame(s); }, get state() { return { chapter, step, t, done }; } } });
}
start();
