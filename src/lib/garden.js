/*
 * The Lantern Garden: a small stealth game in Three.js. Light every lantern, then leave by the moon gate.
 * Wardens patrol, look, listen, investigate, chase and search. They plan their way with A* and only
 * know what they have seen or heard. "Thoughts" draws all of that on the ground.
 * gardenKit.js holds the models and materials, gardenBuild.js lays out a night, and this file is the rules.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { findPath } from './astar';
import { loadKit, mix, smooth } from './gardenKit';
import { buildNight, isTall } from './gardenBuild';
import { gpu } from './gpu';
import { claimPad, device } from './input';
import { atOnce, breath, frame as nextFrame, inPieces } from './pieces';
import { preparing } from './prepare';
import { calm, finePointer } from './settings';
import { play } from './sound';
import { GARDENS } from '../data/gardens';

const WALK = 2.15, RUN = 3.9, SIGHT = 6.4, HALF = 0.56, LIVES = 3, DARK = 11, BODY = 0.25;
const PACE = { patrol: 1.25, notice: 0, investigate: 1.9, chase: 3.25, search: 1.65, dark: 0.9 };
const SAY = { patrol: 'Patrolling', notice: 'What was that?', investigate: 'Investigating', chase: 'Chasing', search: 'Searching', dark: 'Lamp out' };
const HUE = { patrol: '#ffd9a0', notice: '#ffc163', investigate: '#ffb04a', chase: '#ff6f6f', search: '#ffbe6b', dark: '#223040' };
const SURE = '#ff8a7a';

const angle = (d) => (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const turnTo = (from, to, most) => from + Math.max(-most, Math.min(most, angle(to - from)));
const ease = (dt, k) => 1 - Math.exp(-dt * k);

export async function createGarden(box, { onChange, onClock, gone }) {
  const chip = gpu();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  const rich = finePointer() && chip.on && !chip.small;
  let ratio = Math.min(window.devicePixelRatio || 1, rich ? 1.6 : finePointer() ? 1 : 1.7);
  // Without a graphics chip the garden starts small, instead of crawling until it has shrunk by itself.
  const least = chip.on ? 0.62 : 0.24;
  // A small chip on a large monitor starts at about the pixels of a full HD screen, which it can keep smooth.
  if (chip.on && chip.small && finePointer()) ratio = Math.min(ratio, Math.sqrt(2.3e6 / (window.innerWidth * window.innerHeight)));
  if (!chip.on) ratio = Math.max(least, Math.min(ratio, Math.sqrt(3e5 / (window.innerWidth * window.innerHeight))));
  renderer.setPixelRatio(ratio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  const scene = new THREE.Scene();
  const ready = preparing(renderer);
  await breath();
  let kit;
  try { kit = await loadKit(renderer, scene, rich, ready); } catch (e) { ready.dispose(); renderer.dispose(); throw e; }
  if (gone?.()) { kit.dispose(); ready.dispose(); renderer.dispose(); return null; }
  box.appendChild(renderer.domElement);
  const notes = document.createElement('div');
  notes.className = 'thoughts';
  box.appendChild(notes);

  scene.background = new THREE.Color('#050e16');
  scene.fog = new THREE.FogExp2('#0a2530', 0.026);
  scene.environmentIntensity = 0.85;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 80);
  scene.add(new THREE.HemisphereLight('#6fa9bd', '#122029', rich ? 0.85 : 2));
  const moon = new THREE.DirectionalLight('#cfe6ff', 2.5);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(rich ? 3072 : 1536);
  moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.025; moon.shadow.radius = 2.4;
  scene.add(moon, moon.target);
  // A few real lamps, handed to whichever lights are nearest. The number never changes, so nothing recompiles mid-game.
  const lamps = Array.from({ length: rich ? 6 : 2 }, () => { const l = new THREE.PointLight('#ffb765', 0, 5.2, 1.7); l.userData = { from: null }; scene.add(l); return l; });

  let composer = null;
  if (rich) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { samples: 4, type: THREE.HalfFloatType }));
    composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 0.95)); composer.addPass(new OutputPass());
  }

  // ---------------------------------------------------------------- people
  const RAYS = rich ? 44 : 30;
  const makeCone = () => {
    const geo = new THREE.BufferGeometry(), idx = [], R = 5, N = RAYS + 1;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((R + 1) * N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('far', new THREE.BufferAttribute(new Float32Array((R + 1) * N), 1).setUsage(THREE.DynamicDrawUsage));
    for (let r = 0; r < R; r += 1) for (let i = 0; i < RAYS; i += 1) { const a = r * N + i, b = a + N; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, kit.floorLight(HUE.patrol, SIGHT, 1)); m.frustumCulled = false; m.renderOrder = 2; m.userData = { R, N };
    return m;
  };
  // Round the player's feet: an arc points at whoever is growing suspicious, and closes as they become sure.
  const arcMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { sure: { value: 0 }, hue: { value: new THREE.Color('#ffc163') } }, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; uniform float sure; uniform vec3 hue; void main() { float r = length(p), a = abs(atan(p.x, p.y)), w = .2 + sure * .62, k = smoothstep(.56, .575, r) * smoothstep(.645, .63, r) * smoothstep(w, w - .03, a) + smoothstep(.71, .69, r) * smoothstep(.62, .64, r) * smoothstep(.12, .02, a) ; if (k < .01) discard; gl_FragColor = vec4(hue * 1.5, k * smoothstep(.02, .15, sure)); }' });

  await breath();
  const player = { ...kit.person('player', 0.66), wisp: new THREE.Group() };
  player.wisp.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), kit.mats.cool), kit.halo('#9fe9d8', 0.62, 0.8));
  scene.add(player.g, player.wisp);
  // On small chips the garden's shadow is drawn once, and people stand on a soft blot instead.
  const blot = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: kit.spot, color: '#02080c', transparent: true, opacity: 0.75, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.renderOrder = 1; return m; };
  if (!rich) { player.g.add(blot()); player.g.traverse((o) => { o.castShadow = false; }); }
  const trail = Array.from({ length: 7 }, (_, i) => { const h = kit.halo('#9fe9d8', 0.26 - i * 0.03, 0.34 - i * 0.045); scene.add(h); return h; });

  // ---------------------------------------------------------------- marks that outlive a night
  const loop = (size, mat) => { const m = new THREE.Mesh(size, mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.visible = false; scene.add(m); return m; };
  const line = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
  const rings = Array.from({ length: 8 }, () => ({ m: loop(new THREE.RingGeometry(0.984, 1, 96), line('#d6fff6', 0)), age: 9, size: 1 }));
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 1), new THREE.MeshStandardMaterial({ color: '#cfe0e0', roughness: 0.8 })); stone.visible = false; stone.castShadow = true; scene.add(stone);
  const aimRing = loop(new THREE.RingGeometry(0.991, 1, 96), line('#f0dca8', 0.6)), aimDot = loop(new THREE.RingGeometry(0.1, 0.16, 32), line('#f0dca8', 0.95));
  const arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), line('#f0dca8', 0.8), 16); arc.frustumCulled = false; arc.visible = false; scene.add(arc);
  const mote = kit.halo('#ffdf9e', 0.75, 0); scene.add(mote);
  const motes = [];

  // ---------------------------------------------------------------- one night
  let night = 0, G = null;
  const build = function* (n) {
    const g = yield* buildNight(kit, n, rich), root = g.root;
    g.notes = document.createDocumentFragment();
    g.wardens = [];
    for (const route of GARDENS[n].wardens) {
      yield;
      const w = kit.person('warden', 0.7), cone = makeCone(), lamp = kit.handLamp(), path = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })), arcM = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), arcMat());
      path.position.y = 0.06; path.visible = false; path.frustumCulled = false; arcM.visible = false; arcM.renderOrder = 5;
      if (!rich) { w.g.add(blot()); w.g.traverse((o) => { o.castShadow = false; }); }
      root.add(w.g, cone, lamp.g, path, arcM);
      const note = document.createElement('p'); g.notes.appendChild(note);
      g.wardens.push({ ...w, cone, lamp, line: path, arc: arcM, note, route, leg: 0, x: route[0][0] + 0.5, y: route[0][1] + 0.5, face: 0, state: 'patrol', doubt: 0, path: [], plan: 0, wait: 0, lost: 0, goal: null, pace: 0, looks: 0, dark: 0, glow: 1, swing: 0, light: { color: new THREE.Color(), power: 0, at: new THREE.Vector3() } });
    }
    g.lanterns.forEach((l) => { l.light = { color: new THREE.Color('#ffb765'), power: 0, at: new THREE.Vector3(l.x, l.high + 0.1, l.y + 0.1) }; });
    g.gate.light = { color: new THREE.Color('#9ff5ea'), power: 0, at: new THREE.Vector3(g.gate.x, 1.3, g.gate.z + 0.9) };
    g.door = { color: new THREE.Color('#ffb765'), power: 1.5, at: new THREE.Vector3(g.start[0], 1, g.start[1] + 0.5) };
    g.sources = [...g.lanterns.map((l) => l.light), ...g.wardens.map((w) => w.light), g.gate.light, g.door, ...g.lights];
    g.ways = [...g.lanterns, g.gate].map((to) => { const el = document.createElement('i'); el.className = to === g.gate ? 'way is-gate' : 'way'; g.notes.appendChild(el); return { to, el }; });
    g.prompt = document.createElement('p'); g.prompt.className = 'is-act'; g.prompt.hidden = true; g.notes.appendChild(g.prompt);
    g.player = { x: g.start[0], y: g.start[1], face: Math.PI, vx: 0, vy: 0, speed: 0, noise: 0, hidden: false, reach: 0, toss: 0 };
    g.back = [...g.start];
    return g;
  };
  /** Turns the moonlight to where a night lies. */
  const aimMoon = (g) => {
    moon.position.set(g.W / 2 - 8, 18, g.H / 2 - 9); moon.target.position.set(g.W / 2, 0, g.H / 2);
    const s = moon.shadow.camera, far = Math.max(g.W, g.H) * 0.64; s.left = -far; s.right = far; s.top = far * 0.86; s.bottom = -far * 0.86; s.near = 1; s.far = 46; s.updateProjectionMatrix();
  };

  // ---------------------------------------------------------------- rules
  const game = { phase: 'ready', night: 0, nights: GARDENS.length, name: GARDENS[0].name, lit: 0, total: 0, lives: LIVES, danger: 'calm', hidden: false, pebble: 1, thoughts: false, open: false, snuff: false, aiming: false, times: [], seals: null };
  let clock = 0, pause = 0, pebble = 1, thrown = null, told = '', chased = false, near = null, aimAt = null, film = null;
  let open = false, was = '';
  const tell = () => {
    if (!open) return; // still behind the loader
    const now = JSON.stringify(game);
    if (now !== told) { told = now; onChange({ ...game }); }
    if (game.phase !== was) { was = game.phase; foresee(); }
  };
  const cell = (x, y) => Math.floor(y) * G.W + Math.floor(x);
  const sees = (ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.12); for (let i = 1; i < n; i += 1) if (isTall(G.at(Math.floor(ax + ((bx - ax) * i) / n), Math.floor(ay + ((by - ay) * i) / n)))) return false; return true; };
  const clear = (ax, ay, bx, by, r = 0.3) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.12); for (let i = 0; i <= n; i += 1) { const x = ax + ((bx - ax) * i) / (n || 1), y = ay + ((by - ay) * i) / (n || 1); if (G.solid.has(cell(x - r, y - r)) || G.solid.has(cell(x + r, y - r)) || G.solid.has(cell(x - r, y + r)) || G.solid.has(cell(x + r, y + r))) return false; } return true; };
  /** A* over the cells, then the corners that are not needed are taken out, so people walk in straight lines. */
  const route = (ax, ay, bx, by) => {
    let goal = cell(bx, by);
    if (G.solid.has(goal)) { // aim for the nearest open cell instead
      let best = Infinity;
      for (let y = 0; y < G.H; y += 1) for (let x = 0; x < G.W; x += 1) { const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by); if (!G.solid.has(y * G.W + x) && d < best) { best = d; goal = y * G.W + x; } }
    }
    const raw = findPath(G.W, G.H, G.solid, cell(ax, ay), goal).path.slice(1).map((i) => [(i % G.W) + 0.5, Math.floor(i / G.W) + 0.5]), out = [];
    let from = [ax, ay], i = 0;
    while (i < raw.length) { let j = i; while (j + 1 < raw.length && clear(...from, ...raw[j + 1])) j += 1; out.push(raw[j]); from = raw[j]; i = j + 1; }
    return out;
  };
  const ring = (x, y, size, hue) => { const r = rings.reduce((a, b) => (b.age > a.age ? b : a)); r.age = 0; r.size = size; r.m.position.x = x; r.m.position.z = y; r.m.material.color.set(hue); r.m.visible = true; };
  /** Something made a sound. Wardens in earshot go and look; walls do not stop it. */
  const noise = (x, y, reach, hue = '#d6fff6') => {
    ring(x, y, reach, hue);
    G.wardens.forEach((w) => { if (w.state !== 'chase' && w.state !== 'dark' && Math.hypot(w.x - x, w.y - y) < reach) { if (w.state !== 'investigate') play('alert'); set(w, 'investigate', [x, y]); } });
  };
  const set = (w, state, goal = null) => {
    if (w.state === state && !goal) return;
    w.state = state; w.goal = goal; w.path = []; w.plan = 0; w.wait = state === 'notice' ? 0.7 : state === 'dark' ? 1.7 : 0; w.lost = 0;
    if (state === 'search') w.looks = 3;
    if (state === 'dark') w.dark = DARK;
  };
  const place = () => {
    const p = G.player;
    [p.x, p.y] = G.back; p.vx = p.vy = p.speed = 0; p.go = null; p.face = Math.PI;
    G.wardens.forEach((w) => { // start again from the point of the round that is farthest from the player
      const far = w.route.reduce((a, b, i) => (Math.hypot(b[0] - p.x, b[1] - p.y) > Math.hypot(w.route[a][0] - p.x, w.route[a][1] - p.y) ? i : a), 0);
      w.leg = far; w.x = w.route[far][0] + 0.5; w.y = w.route[far][1] + 0.5; w.doubt = 0; w.state = 'patrol'; w.path = []; w.plan = 0; w.wait = 0; w.dark = 0;
    });
  };
  const clearAway = (g) => {
    scene.remove(g.root);
    g.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); else if (o.geometry && !o.isSprite && !kit.shared.has(o.geometry)) o.geometry.dispose(); });
    g.wardens.forEach((w) => { w.cone.geometry.dispose(); w.cone.material.dispose(); w.line.geometry.dispose(); w.arc.geometry.dispose(); w.arc.material.dispose(); });
    g.free();
  };
  // Laying out a night takes a moment. So while a menu is up, the nights that may come next are laid out behind it, a little
  // in each frame, and drawn once where nobody sees it. Whichever is chosen then opens at once.
  const spare = new Map();
  let practice = null;
  const resting = () => ['ready', 'paused', 'won', 'lost'].includes(game.phase);
  /** The next frame with a menu up. Nothing is laid out while someone plays. */
  const lull = async () => { do await nextFrame(); while (!dead && !resting()); };
  const ahead = async (n) => {
    if (!GARDENS[n] || spare.has(n) || (n === night && !G.used)) return;
    const s = { work: build(n), g: null }, going = () => !dead && spare.get(n) === s;
    spare.set(n, s);
    s.g = await inPieces(s.work, { ms: 3.5, rest: lull, going });
    if (!going()) return;
    await ready.compile(s.g.root, camera, scene, { target: composer?.renderTarget1 || null, ms: 3.5, rest: lull, going });
    if (!going()) return;
    const mine = ready.rehearsal(s.g.root, () => corner(s.g.root));
    practice = mine;
    while (going() && practice === mine) await nextFrame();
  };
  /** Draws a night that is not up yet into a single point of the picture, just before the real picture goes over it. */
  const corner = (root) => {
    const target = composer?.renderTarget1 || null, due = renderer.shadowMap.needsUpdate, seen = scene.children.filter((o) => !o.isLight && o.visible);
    seen.forEach((o) => { o.visible = false; });
    scene.add(root);
    if (target) { target.scissor.set(0, 0, 1, 1); target.scissorTest = true; } else { renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); }
    renderer.shadowMap.needsUpdate = rich;
    renderer.setRenderTarget(target);
    try { renderer.render(scene, camera); } finally {
      renderer.setRenderTarget(null);
      renderer.shadowMap.needsUpdate = due;
      if (target) { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); } else renderer.setScissorTest(false);
      scene.remove(root);
      seen.forEach((o) => { o.visible = true; });
    }
  };
  const foresee = async () => {
    const { phase } = game, next = phase === 'ready' ? [1, 2, 0] : phase === 'won' ? [night + 1, night, 0] : phase === 'lost' || phase === 'paused' ? [night, 0] : [];
    if (!next.length) return;
    await new Promise((r) => { setTimeout(r, 700); }); // the menu comes in first
    for (const n of next) { if (dead || game.phase !== phase) return; await ahead(n); }
  };
  const take = (n) => { const s = spare.get(n); spare.delete(n); practice = null; return s?.g || atOnce(s ? s.work : build(n)); };
  const load = (n) => {
    if (!G || n !== night || G.used) {
      const old = G;
      G = take(n);
      if (old) { clearAway(old); notes.textContent = ''; }
      scene.add(G.root); notes.appendChild(G.notes); aimMoon(G);
    }
    night = n;
    Object.assign(game, { night: n, name: GARDENS[n].name, lit: 0, total: G.lanterns.length, lives: LIVES, danger: 'calm', open: false, snuff: false, aiming: false, seals: null });
    clock = 0; pebble = 1; thrown = null; chased = false; aimAt = null; motes.length = 0; stone.visible = false;
    lamps.forEach((l) => { l.userData.from = null; l.intensity = 0; });
    place();
    snap = true;
    if (!rich) renderer.shadowMap.needsUpdate = true;
  };

  const first = await inPieces(build(0), { ms: 8, going: () => !gone?.() });
  if (!first) { kit.dispose(); ready.dispose(); composer?.dispose(); renderer.dispose(); renderer.domElement.remove(); notes.remove(); return null; }
  spare.set(0, { g: first });

  const keys = new Set(), pad = { x: 0, y: 0, run: false }, stick = { on: false, x: 0, y: 0, run: false };
  const pointer = { x: 0, y: 0, seen: false, down: false, run: false };
  // The size of the picture, kept so that no frame has to ask the page for it.
  const view = { width: box.clientWidth || 1, height: box.clientHeight || 1 };
  let snap = true, time = 0, last = 0, raf = 0, dead = false, shake = 0;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), look = new THREE.Vector3(), eyeV = new THREE.Vector3(), lookV = new THREE.Vector3(), ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), v = new THREE.Vector3(), hue = new THREE.Color();
  const under = (px, py) => { const r = box.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, 1 - ((py - r.top) / r.height) * 2), camera); return ray.ray.intersectPlane(flat, hit) ? [Math.min(G.W - 1, Math.max(1, hit.x)), Math.min(G.H - 1, Math.max(1, hit.z))] : null; };

  /** Bodies are round, and so are lanterns, trees and rocks, so brushing past a corner slides instead of sticking. */
  const pushOut = (p) => {
    for (let pass = 0; pass < 2; pass += 1) {
      const cx = Math.floor(p.x), cy = Math.floor(p.y);
      for (let y = cy - 1; y <= cy + 1; y += 1) for (let x = cx - 1; x <= cx + 1; x += 1) {
        const c = G.at(x, y);
        if (!G.solid.has(y * G.W + x) && c !== '#') continue;
        const round = c === 'L' || c === 'T' || c === 'o', r = BODY + (round ? (c === 'o' ? 0.4 : c === 'T' ? 0.22 : 0.34) : 0);
        const nx = round ? x + 0.5 : Math.min(x + 1, Math.max(x, p.x)), ny = round ? y + 0.5 : Math.min(y + 1, Math.max(y, p.y));
        let dx = p.x - nx, dy = p.y - ny; const d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (d < 1e-4) { dx = p.x - (x + 0.5) || 0.01; dy = p.y - (y + 0.5); }
        const l = Math.hypot(dx, dy) || 1; p.x = nx + (dx / l) * r; p.y = ny + (dy / l) * r;
      }
    }
  };

  const movePlayer = (dt) => {
    const p = G.player;
    let x = 0, y = 0, run = keys.has('shift') || pad.run || stick.run;
    if (keys.has('arrowleft') || keys.has('a')) x -= 1;
    if (keys.has('arrowright') || keys.has('d')) x += 1;
    if (keys.has('arrowup') || keys.has('w')) y -= 1;
    if (keys.has('arrowdown') || keys.has('s')) y += 1;
    if (Math.hypot(pad.x, pad.y) > 0.25) { x = pad.x; y = pad.y; }
    if (stick.on) { x = stick.x; y = stick.y; }
    let len = Math.hypot(x, y);
    if (len > 0.12) p.go = null;
    else if (p.go) {
      while (p.go.length && Math.hypot(p.go[0][0] - p.x, p.go[0][1] - p.y) < 0.17) p.go.shift();
      if (p.go.length) { x = p.go[0][0] - p.x; y = p.go[0][1] - p.y; len = 9; run = run || pointer.run; } else { p.go = null; pointer.run = false; }
    }
    const l = Math.hypot(x, y) || 1, pace = len > 0.12 ? (run ? RUN : WALK) * Math.min(1, len) * (game.aiming ? 0.55 : 1) : 0, k = ease(dt, pace ? 9 : 13), ox = p.x, oy = p.y;
    p.vx += ((x / l) * pace - p.vx) * k; p.vy += ((y / l) * pace - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    pushOut(p);
    const speed = dt > 0 ? Math.hypot(p.x - ox, p.y - oy) / dt : 0;
    p.speed = mix(p.speed, speed, ease(dt, 16));
    if (dt > 0) { p.mx = mix(p.mx || 0, (p.x - ox) / dt, ease(dt, 6)); p.my = mix(p.my || 0, (p.y - oy) / dt, ease(dt, 6)); }
    if (Math.hypot(p.vx, p.vy) > 0.3) p.face = turnTo(p.face, Math.atan2(p.vx, p.vy), dt * 11);
    p.running = p.speed > WALK + 0.55;
    if (p.running) { p.noise -= dt; if (p.noise <= 0) { p.noise = 0.36; noise(p.x, p.y, 3.7, '#ffd0b0'); } } else p.noise = 0;
    p.hidden = G.at(Math.floor(p.x), Math.floor(p.y)) === ',' && !p.running;
  };

  const caught = () => {
    game.lives -= 1; game.phase = 'caught'; pause = 1.7; shake = 0.6; aimAt = null; game.aiming = false;
    play('lose'); navigator.vibrate?.([40, 60, 90]);
  };
  const think = (w, dt) => {
    const p = G.player, dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy), dark = w.state === 'dark';
    const off = Math.abs(angle(Math.atan2(dx, dy) - w.face)), sight = dark ? 1.3 : SIGHT;
    const close = d < (w.state !== 'patrol' && !dark ? 1.15 : 0.72) && off < 2;
    const spotted = (d < sight && off < HALF && (!p.hidden || d < 1.4) && sees(w.x, w.y, p.x, p.y)) || (close && !p.hidden && sees(w.x, w.y, p.x, p.y));
    w.doubt = Math.min(1, Math.max(0, w.doubt + dt * (spotted ? mix(3.1, 0.66, Math.min(1, d / SIGHT)) * (w.state === 'patrol' ? 1 : 1.35) : -0.42)));
    if (w.state === 'chase') {
      if (spotted) { w.lost = 0; w.goal = [p.x, p.y]; } else { w.lost += dt; if (w.lost < 0.5) w.goal = [p.x, p.y]; }
      if (w.lost > 1.2 && !w.path.length) set(w, 'search', w.goal);
      if (d < 0.56 && game.phase === 'play') { caught(); return; }
    } else if (w.doubt >= 1) { set(w, 'chase', [p.x, p.y]); w.dark = 0; play('chase'); shake = 0.3; chased = true; } else if (spotted && w.doubt > 0.34 && (w.state === 'patrol' || w.state === 'search')) { set(w, 'notice', [p.x, p.y]); play('alert'); }

    w.wait -= dt; w.plan -= dt;
    if (dark) { w.dark -= dt; if (w.dark <= 0) { set(w, 'patrol'); play('light', 0.4); } }
    if (w.state === 'notice') {
      if (spotted) w.goal = [p.x, p.y];
      w.face = turnTo(w.face, Math.atan2(w.goal[0] - w.x, w.goal[1] - w.y), dt * 5);
      if (w.wait <= 0 && !spotted) set(w, 'investigate', w.goal);
    } else if (w.plan <= 0 && !(w.wait > 0)) {
      if (w.state === 'patrol' || w.state === 'dark') {
        if (!w.path.length) { const [gx, gy] = w.route[w.leg]; if (Math.hypot(gx + 0.5 - w.x, gy + 0.5 - w.y) < 0.4) { w.leg = (w.leg + 1) % w.route.length; w.wait = 1.1; } else w.path = route(w.x, w.y, gx + 0.5, gy + 0.5); }
        w.plan = 0.1;
      } else if (w.state === 'chase' || !w.path.length) {
        if (w.state !== 'chase' && w.goal && Math.hypot(w.goal[0] - w.x, w.goal[1] - w.y) < 0.9) w.goal = null;
        if (!w.goal) {
          // Nothing here. Look in a few places nearby, then go back to the round.
          if (w.state === 'investigate') set(w, 'search');
          w.looks -= 1;
          if (w.looks < 0) { set(w, 'patrol'); w.doubt = 0; } else { for (let q = 0; q < 12; q += 1) { const gx = Math.floor(w.x + (Math.random() - 0.5) * 9), gy = Math.floor(w.y + (Math.random() - 0.5) * 9); if (gx > 0 && gy > 0 && gx < G.W && gy < G.H && !G.solid.has(gy * G.W + gx)) { w.goal = [gx + 0.5, gy + 0.5]; break; } } w.wait = 0.7; }
        }
        if (w.goal) w.path = route(w.x, w.y, ...w.goal);
        w.plan = w.state === 'chase' ? 0.2 : 0.4;
        if (w.goal && !w.path.length && w.state !== 'chase') w.goal = null;
      }
    }
    let pace = 0;
    if (w.path.length && !(w.wait > 0) && w.state !== 'notice') {
      const [tx, ty] = w.path[0], q = Math.hypot(tx - w.x, ty - w.y);
      if (q < 0.12) w.path.shift(); else {
        const want = Math.atan2(tx - w.x, ty - w.y), away = Math.abs(angle(want - w.face));
        w.face = turnTo(w.face, want, dt * (w.state === 'chase' ? 8 : 3.6));
        pace = PACE[w.state] * Math.max(0.08, 1 - away * 0.85);
        w.x += ((tx - w.x) / q) * Math.min(q, pace * dt); w.y += ((ty - w.y) / q) * Math.min(q, pace * dt);
      }
    } else if (w.wait > 0 && w.state !== 'notice') w.face += Math.sin(time * 2.1 + w.leg) * dt * (dark ? 2.6 : 1.1);
    w.pace = mix(w.pace, pace, ease(dt, 9));
  };

  /** From behind, unseen, a breath puts a warden's lamp out. For a while they can hardly see. */
  const snuff = () => {
    if (game.phase !== 'play' || !near) return;
    const w = near;
    set(w, 'dark'); w.doubt = 0; near = null; G.player.reach = 1; G.player.at = [w.x, w.y];
    play('drop'); play('back'); ring(w.x, w.y, 0.9, '#9fe9d8');
  };

  const drawPeople = (dt) => {
    const p = G.player, work = G.lanterns.find((l) => l.warm > 0 && !l.lit);
    player.g.position.set(p.x, 0, p.y);
    if (work && p.speed < 0.4) p.face = turnTo(p.face, Math.atan2(work.x - p.x, work.y - p.y), dt * 6);
    player.g.rotation.y = p.face;
    player.pose(dt, p.speed, p.hidden ? 1 : 0);
    p.reach = work ? Math.min(1, work.warm * 3) : Math.max(0, p.reach - dt * 2.4); if (work) p.at = [work.x, work.y];
    if (p.reach > 0 && p.at) { const a = Math.atan2(p.at[0] - p.x, p.at[1] - p.y) - p.face, d = [Math.sin(a), 0.12, Math.cos(a)]; player.aim('LeftArm', 'LeftForeArm', d, p.reach); player.aim('LeftForeArm', 'LeftHand', [d[0], 0.4, d[2]], p.reach); }
    if (game.aiming) { player.aim('RightArm', 'RightForeArm', [-0.75, 0.25, -0.45], 0.9); player.aim('RightForeArm', 'RightHand', [-0.15, 0.9, -0.2], 0.9); }
    p.toss = Math.max(0, p.toss - dt * 3.2);
    if (p.toss > 0) { const t = p.toss; player.aim('RightArm', 'RightForeArm', [-0.3, 0.2 + t * 0.7, 1 - t], Math.min(1, t * 3)); player.aim('RightForeArm', 'RightHand', [0, t - 0.2, 1], Math.min(1, t * 3)); }

    const wx = work ? work.x : p.x - Math.sin(p.face - 0.9) * 0.42, wy = work ? work.y + 0.2 : p.y - Math.cos(p.face - 0.9) * 0.42, k = snap ? 1 : ease(dt, 5.5), W = player.wisp.position, dim = p.hidden ? 0.4 : 1;
    W.set(mix(W.x, wx + Math.sin(time * 1.7) * 0.07, k), mix(W.y || 1, (work ? work.high : p.hidden ? 0.62 : 1.02) + Math.sin(time * 2.3) * 0.06, k), mix(W.z, wy + Math.cos(time * 1.4) * 0.07, k));
    player.wisp.children[1].material.opacity = 0.8 * dim; player.wisp.scale.setScalar(mix(player.wisp.scale.x, dim > 0.9 ? 1 : 0.6, 0.1));
    trail.forEach((t, i) => { t.position.lerp(i ? trail[i - 1].position : W, snap ? 1 : ease(dt, 17)); });

    G.wardens.forEach((w) => {
      w.g.position.set(w.x, 0, w.y); w.g.rotation.y = w.face;
      w.pose(dt, w.pace);
      // The lamp arm is held out in front; the lamp hangs plumb from the hand and swings a little.
      const lift = w.state === 'dark' ? 0.55 : w.state === 'chase' || w.state === 'notice' ? 0.24 : 0;
      w.aim('RightArm', 'RightForeArm', [-0.42, -0.86 + lift * 0.8, 0.5], 0.92); w.aim('RightForeArm', 'RightHand', [0.06, 0.02 + lift, 1], 0.92);
      w.at('RightHand', w.lamp.g.position);
      w.swing = mix(w.swing, w.pace * 0.09, ease(dt, 4));
      w.lamp.g.rotation.set(-w.swing * Math.cos(w.face) + Math.sin(time * 4.2 + w.leg) * w.swing * 0.5, w.face, w.swing * Math.sin(w.face));
      w.glow = mix(w.glow, w.state === 'dark' ? 0 : 1, ease(dt, w.state === 'dark' ? 12 : 3));
      const on = w.glow * (1 + Math.sin(time * 9 + w.leg * 2) * 0.03);
      const tint = w.cone.material.uniforms.tint.value.lerp(hue.set(HUE[w.state === 'dark' ? 'patrol' : w.state]), ease(dt, 7));
      w.lamp.paper.color.copy(tint).lerp(hue.set('#ffffff'), 0.25).multiplyScalar(0.12 + 1.35 * on); w.lamp.shine.material.color.copy(tint); w.lamp.shine.material.opacity = 0.62 * on;
      w.light.at.copy(w.lamp.g.position); w.light.at.x += Math.sin(w.face) * 0.25; w.light.at.z += Math.cos(w.face) * 0.25; w.light.color.copy(tint); w.light.power = 1.7 * on;
      const { R, N } = w.cone.userData, pos = w.cone.geometry.attributes.position, far = w.cone.geometry.attributes.far, ox = w.x + Math.sin(w.face) * 0.22, oy = w.y + Math.cos(w.face) * 0.22;
      w.cone.visible = on > 0.02;
      if (w.cone.visible) {
        for (let i = 0; i < N; i += 1) {
          const a = w.face + mix(-HALF, HALF, i / RAYS), cx = Math.sin(a), cy = Math.cos(a);
          let d = 0.1;
          while (d < SIGHT && !isTall(G.at(Math.floor(ox + cx * d), Math.floor(oy + cy * d)))) d += 0.09;
          d = Math.min(d, SIGHT);
          for (let r = 0; r <= R; r += 1) { const q = (r / R) * d; pos.setXYZ(r * N + i, ox + cx * q, 0.045, oy + cy * q); far.setX(r * N + i, Math.max(q / SIGHT, 0.02)); }
        }
        pos.needsUpdate = far.needsUpdate = true;
        w.cone.material.uniforms.on.value = on * (w.state === 'chase' ? 1.5 + Math.sin(time * 14) * 0.25 : 1);
      }
      const show = game.phase === 'play' && w.doubt > 0.02;
      w.arc.visible = show;
      if (show) { w.arc.position.set(p.x, 0.07, p.y); w.arc.rotation.set(-Math.PI / 2, 0, -Math.atan2(w.x - p.x, -(w.y - p.y)), 'YXZ'); w.arc.rotation.set(-Math.PI / 2, 0, 0); w.arc.rotation.z = Math.atan2(-(w.x - p.x), -(w.y - p.y)); w.arc.material.uniforms.sure.value = w.doubt; w.arc.material.uniforms.hue.value.set('#ffc163').lerp(hue.set(SURE), w.doubt); }
    });
  };

  const project = (x, h, y, r) => { v.set(x, h, y).project(camera); return [((v.x + 1) / 2) * r.width, ((1 - v.y) / 2) * r.height, v.z]; };
  const put = (el, x, y) => { el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  const drawNotes = () => {
    const live = game.phase === 'play', r = view;
    notes.hidden = !live && game.phase !== 'caught';
    G.wardens.forEach((w) => {
      const pts = game.thoughts && w.path.length ? [[w.x, w.y], ...w.path] : null;
      w.line.visible = !!pts;
      if (pts) { w.line.geometry.dispose(); w.line.geometry = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, 0, y))); w.line.material.color.set(HUE[w.state]); }
      const show = game.thoughts || (w.state !== 'patrol' && w.state !== 'dark');
      w.note.hidden = !show;
      if (!show) return;
      const [x, y] = project(w.x, 1.62, w.y, r);
      put(w.note, x, y);
      const say = game.thoughts ? `${SAY[w.state]}${w.doubt > 0.02 && w.state !== 'chase' ? ` · ${Math.round(w.doubt * 100)}% sure` : ''}` : w.state === 'chase' ? '!' : '?';
      if (w.note.textContent !== say) { w.note.textContent = say; w.note.className = `is-${w.state} ${game.thoughts ? '' : 'is-mark'}`; }
    });
    // What to reach next. Off the screen, a pointer waits at the edge; on it, the place speaks for itself.
    const low = r.height < 500, thumbs = device.get() === 'touch', side = low ? 44 : r.width < 700 ? 30 : 54, top = low ? 104 : r.width < 700 ? 130 : 150, foot = low ? 40 : r.width < 700 ? 150 : 90;
    G.ways.forEach(({ to, el }) => {
      const want = live && (to === G.gate ? game.open : !to.lit);
      if (!want) { el.hidden = true; return; }
      const [x, y] = project(to.x, 0.8, to.y, r), out = x < side || x > r.width - side || y < top - 40 || y > r.height - foot;
      el.hidden = !out;
      if (out) { const cx = r.width / 2, cy = r.height / 2, a = Math.atan2(y - cy, x - cx), k = Math.min((x > cx ? r.width - side - cx : cx - side) / Math.max(1, Math.abs(x - cx)), (y > cy ? r.height - foot - cy : cy - top) / Math.max(1, Math.abs(y - cy))); let ex = cx + (x - cx) * k; const ey = cy + (y - cy) * k; if (thumbs && ey > r.height - 210) ex = Math.min(r.width - 210, Math.max(220, ex)); put(el, ex, ey); el.style.setProperty('--turn', `${a.toFixed(3)}rad`); }
    });
    G.prompt.hidden = !(live && near);
    if (live && near) { const [x, y] = project(near.x, 1.5, near.y, r); put(G.prompt, Math.min(r.width - 90, Math.max(90, x)), Math.max(70, y)); if (!G.prompt.dataset.on) { G.prompt.dataset.on = '1'; G.prompt.innerHTML = '<kbd class="key">E</kbd>Snuff the lamp'; } }
  };

  // ---------------------------------------------------------------- camera
  const glide = (from, to, vel, dt, t) => { // critically damped: never overshoots, never jolts
    const w = 2 / t, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    ['x', 'y', 'z'].forEach((k) => { const c = from[k] - to[k], q = (vel[k] + w * c) * dt; vel[k] = (vel[k] - w * q) * e; from[k] = to[k] + (c + q) * e; });
  };
  // The camera looks a little ahead of you, but it takes its time over it: quick turns and corners do not swing it.
  const heart = { at: new THREE.Vector3(), lead: new THREE.Vector3(), leadV: new THREE.Vector3(), way: new THREE.Vector3() };
  const LOOSE = 0.3; // steps smaller than this do not move the camera at all
  const follow = (p, tall, dt = 0) => {
    if (dt) {
      const dx = p.x - heart.at.x, dz = p.y - heart.at.z, d = Math.hypot(dx, dz);
      if (d > LOOSE) { heart.at.x += dx * (1 - LOOSE / d); heart.at.z += dz * (1 - LOOSE / d); }
      heart.way.set(p.mx || 0, 0, p.my || 0).multiplyScalar(0.36);
      glide(heart.lead, heart.way, heart.leadV, dt, 0.95);
    } else { heart.at.set(p.x, 0, p.y); heart.lead.set(0, 0, 0); heart.leadV.set(0, 0, 0); }
    const far = tall ? 1.2 : view.height < 500 ? 0.88 : 1, up = 10 * far, back = 8.9 * far, wide = Math.hypot(up, back) * Math.tan((camera.fov * Math.PI) / 360), room = Math.max(1.5, wide * camera.aspect - (tall ? 0.6 : 1.8));
    const hold = (q, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, q)));
    // Keep the picture filled with the garden rather than what is outside it.
    // On a low screen under thumbs it may show more of the outside, so nobody has to walk beneath the stick or the buttons.
    const thumbs = device.get() === 'touch' && !tall && view.height < 560, give = thumbs ? 2.3 : 0;
    aim.set(hold(heart.at.x + heart.lead.x, room - give, G.W - room + give), 0.3, hold(heart.at.z + heart.lead.z + (tall ? 0.9 : thumbs ? 0.5 : 0), tall ? 4.6 : 3.1, G.H - (tall ? 6 : thumbs ? 3.1 : 4.3))); eye.set(aim.x, up, aim.z + back);
  };
  const drawCamera = (dt) => {
    const p = G.player, tall = camera.aspect < 0.85;
    let t = 0.34;
    if (game.phase === 'ready') { // a slow, low walk past the lanterns while the menu is up
      const a = calm() ? 0.6 : time * 0.06, m = G.gate;
      if (tall) { eye.set(m.x + Math.sin(a) * 2 - 1, 7.4, 13); aim.set(m.x - 1 + Math.sin(a), -1.2, 3.4); } else { eye.set(m.x - 1.6 + Math.sin(a) * 2.6, 4.6 + Math.sin(a * 0.7) * 0.5, 11.4 + Math.cos(a) * 0.8); aim.set(m.x - 4.6 + Math.sin(a) * 1.2, 0.5, 2.6); }
      t = 1.1;
    } else if (film) { // the way out, the lanterns, then you: where to go, before you are asked to
      film.t += dt / film.long;
      const q = Math.min(1, film.t), n = film.stops.length - 1, at = smooth(0, 1, q) * n, i = Math.min(n - 1, Math.floor(at)), k = at - i;
      eye.lerpVectors(film.stops[i][0], film.stops[i + 1][0], k); aim.lerpVectors(film.stops[i][1], film.stops[i + 1][1], k);
      t = 0.42;
      if (q >= 1) endFilm();
    } else if (game.phase === 'leaving') { eye.set(G.gate.x, 3.1, 7.2); aim.set(G.gate.x, 1.1, 0.6); t = 0.6; } else follow(p, tall, snap ? 0 : dt);
    if (snap) { camera.position.copy(eye); look.copy(aim); eyeV.set(0, 0, 0); lookV.set(0, 0, 0); } else { glide(camera.position, eye, eyeV, dt, t); glide(look, aim, lookV, dt, t); }
    camera.lookAt(look);
    if (shake > 0) { shake -= dt; if (!calm()) { const s = Math.max(0, shake) ** 2 * 0.012; camera.rotation.x += Math.sin(time * 71) * s; camera.rotation.z += Math.sin(time * 57 + 1) * s; } }
    snap = false;
    camera.updateMatrixWorld();
    // Where the player is on the picture, for the leaves and walls that thin out in front of them.
    v.set(p.x, 0.62, p.y).applyMatrix4(camera.matrixWorldInverse); const deep = -v.z - 0.75; v.applyMatrix4(camera.projectionMatrix);
    const w = renderer.domElement.width, h = renderer.domElement.height, n = camera.near, f = camera.far, show = game.phase === 'play' || game.phase === 'caught';
    kit.see.value.set((v.x * 0.5 + 0.5) * w, (v.y * 0.5 + 0.5) * h, h * 0.085, show ? (f / (f - n)) * (1 - n / deep) : -1);
    if (G.lake) G.lake.material.uniforms.uEye.value.copy(camera.position);
  };
  const endFilm = () => { if (!film) return; film = null; game.phase = 'play'; claim(true); play('start'); };

  /** Hands the few real lights to the brightest places near the camera, without any of them popping. */
  const drawLamps = (dt) => {
    const near_ = (s) => Math.hypot(s.at.x - look.x, s.at.z - look.z), wanted = G.sources.filter((s) => s.power > 0.05).sort((a, b) => near_(a) - near_(b)).slice(0, lamps.length);
    lamps.forEach((l) => { const s = l.userData.from; if (s && !wanted.includes(s)) { l.intensity *= 1 - ease(dt, 10); if (l.intensity < 0.05) l.userData.from = null; } });
    wanted.forEach((s) => { let l = lamps.find((q) => q.userData.from === s); if (!l) { l = lamps.find((q) => !q.userData.from); if (!l) return; l.userData.from = s; l.intensity = 0; } l.position.copy(s.at); l.color.copy(s.color); l.intensity = mix(l.intensity, s.power, ease(dt, 7)); });
  };

  // ---------------------------------------------------------------- one step
  const o3 = new THREE.Object3D();
  const throwTo = () => {
    const p = G.player;
    let to = pointer.seen && !stick.on ? under(pointer.x, pointer.y) : null;
    if (aimAt?.free) to = aimAt.free;
    if (!to) to = [p.x + Math.sin(p.face) * 4.5, p.y + Math.cos(p.face) * 4.5];
    const d = Math.hypot(to[0] - p.x, to[1] - p.y), k = Math.min(1, 7 / (d || 1));
    to = [p.x + (to[0] - p.x) * k, p.y + (to[1] - p.y) * k];
    // It drops at the foot of the first wall it meets.
    for (let i = 1; i <= 40; i += 1) { const x = p.x + ((to[0] - p.x) * i) / 40, y = p.y + ((to[1] - p.y) * i) / 40; if (G.at(Math.floor(x), Math.floor(y)) === '#') { const j = (i - 2) / 40; return [p.x + (to[0] - p.x) * j, p.y + (to[1] - p.y) * j]; } }
    return to;
  };
  const high = (t) => 0.85 * (1 - t) + Math.sin(t * Math.PI) * 1.5 + 0.05;
  const drawAim = () => {
    game.aiming = !!aimAt && game.phase === 'play';
    [aimRing, aimDot, arc].forEach((m) => { m.visible = game.aiming; });
    if (!game.aiming) return;
    const p = G.player, [x, y] = throwTo();
    p.face = turnTo(p.face, Math.atan2(x - p.x, y - p.y), 0.12);
    aimRing.position.set(x, 0.05, y); aimRing.scale.setScalar(6.2); aimDot.position.set(x, 0.055, y);
    for (let i = 0; i < 16; i += 1) { const t = (i + ((time * 1.6) % 1)) / 16; o3.position.set(mix(p.x, x, t), high(t), mix(p.y, y, t)); o3.scale.setScalar(0.55 + 0.45 * Math.sin(t * Math.PI)); o3.updateMatrix(); arc.setMatrixAt(i, o3.matrix); }
    arc.instanceMatrix.needsUpdate = true;
  };

  const step = (dt) => {
    const p = G.player, live = game.phase === 'play';
    if (live && document.querySelector('dialog[open]')) { api.pause(); return; }
    if (live) {
      clock += dt; onClock(clock);
      movePlayer(dt);
      G.wardens.forEach((w) => { if (game.phase === 'play') think(w, dt); });
      pebble = Math.min(1, pebble + dt / 4.5);
      near = G.wardens.find((w) => w.state !== 'dark' && w.state !== 'chase' && w.state !== 'notice' && Math.hypot(w.x - p.x, w.y - p.y) < 1.2 && Math.abs(angle(Math.atan2(p.x - w.x, p.y - w.y) - w.face)) > 1.75 && sees(w.x, w.y, p.x, p.y)) || null;
      G.lanterns.forEach((l, i) => {
        if (l.lit) return;
        const close = Math.hypot(l.x - p.x, l.y - p.y) < 1.15 && game.phase === 'play';
        l.warm = Math.max(0, l.warm + (close ? dt / 1.05 : -dt * 1.5));
        if (l.warm >= 1) {
          l.lit = true; game.lit += 1; G.back = [p.x, p.y]; play('light');
          noise(l.x, l.y, 5.2, '#ffdf9e');
          motes.push({ t: -0.25, from: [l.x, l.high, l.y], seal: G.seals[i] });
        }
      });
      if (game.open && Math.hypot(G.gate.x - p.x, G.gate.y - p.y) < 0.62) {
        const par = clock <= G.par;
        game.phase = 'leaving'; pause = 1.9; p.go = null; game.times = [...game.times.filter((t) => t[0] !== night), [night, clock]]; game.seals = { free: game.lives === LIVES, unseen: !chased, swift: par };
        play('win'); play('travel');
      }
    } else if (game.phase === 'ready') G.wardens.forEach((w) => { p.hidden = true; w.doubt = 0; think(w, dt); });
    else if (game.phase === 'intro') G.wardens.forEach((w) => { const h = p.hidden; p.hidden = true; w.doubt = 0; think(w, dt); p.hidden = h; });
    else if (game.phase === 'caught') { p.speed *= 0.9; G.wardens.forEach((w) => { w.pace *= 0.9; }); pause -= dt; if (pause <= 0) { if (game.lives > 0) { place(); game.phase = 'play'; } else game.phase = 'lost'; } } else if (game.phase === 'leaving') { // through the gate
      pause -= dt; p.hidden = false; p.speed = 1.3; p.face = turnTo(p.face, Math.atan2(G.gate.x - p.x, -1), dt * 8); p.x = mix(p.x, G.gate.x, ease(dt, 5)); p.y = Math.max(0.5, p.y - dt * 1.1); if (pause <= 0) game.phase = 'won';
    }

    if (thrown) {
      thrown.t += dt / thrown.time;
      const t = Math.min(1, thrown.t);
      stone.visible = true; stone.position.set(mix(thrown.from[0], thrown.to[0], t), high(t), mix(thrown.from[1], thrown.to[1], t)); stone.rotation.x += dt * 11;
      if (t >= 1) { const wet = G.pond && G.pond.depth(...thrown.to) > 0; if (wet) { G.pond.drop(...thrown.to, 1.4); stone.visible = false; } play(wet ? 'drop' : 'pebble'); noise(...thrown.to, 6.2); thrown = null; setTimeout(() => { if (!thrown && !dead) stone.visible = false; }, 1400); }
    }
    // A spark leaves each lantern as it is lit and finds its place on the moon gate.
    mote.material.opacity = 0;
    for (let i = motes.length - 1; i >= 0; i -= 1) {
      const m = motes[i]; m.t += dt / 1.5;
      if (m.t > 0) { const t = Math.min(1, m.t), k = smooth(0, 1, t); mote.position.set(mix(m.from[0], m.seal.at.x, k), mix(m.from[1], m.seal.at.y, k) + Math.sin(k * Math.PI) * 1.8, mix(m.from[2], m.seal.at.z, k)); mote.material.opacity = 1; mote.scale.setScalar(0.5 + Math.sin(k * Math.PI) * 0.5); }
      if (m.t >= 1) { m.seal.lit = true; motes.splice(i, 1); play('node'); if (G.seals.every((s) => s.lit)) { game.open = true; play('gate'); play('success'); shake = 0.25; } }
    }
    G.seals.forEach((s) => { s.on = mix(s.on, s.lit ? 1 : 0, ease(dt, 5)); if (s.lit) s.m.material = kit.mats.lit; s.h.material.opacity = s.on * 0.85; });
    G.lanterns.forEach((l, i) => {
      l.on = mix(l.on, l.lit ? 1 : 0, ease(dt, 4));
      if (l.lamp) l.lamp.material = l.lit ? kit.mats.lit : kit.mats.paper;
      const f = l.on * (1 + Math.sin(time * 7 + l.x * 3) * 0.025 + Math.sin(time * 3.1 + l.x) * 0.035);
      l.glow.material.opacity = f * 0.62; l.glow.scale.setScalar(0.01 + f * 1.7); l.shine.material.uniforms.on.value = f * 1.25; l.shine.visible = l.on > 0.01; l.light.power = f * 3.6;
      l.mark.material.opacity = l.lit ? 0 : 0.17 + Math.sin(time * 1.5 + i) * 0.05;
      l.ring.material.opacity = l.lit ? Math.max(0, l.ring.material.opacity - dt) : Math.min(1, l.warm * 3); if (l.warm > 0 && !l.lit) l.ring.geometry.setDrawRange(0, Math.floor(l.warm * 64) * 6);
      if (G.lake && i < 6) G.lake.material.uniforms.uLamp.value[i].set(l.x, l.y, f);
    });
    const g = G.gate; g.on = mix(g.on, game.open ? 1 : 0, ease(dt, 1.5)); g.veil.material.uniforms.on.value = g.on; g.spill.visible = g.on > 0.01; g.spill.material.uniforms.on.value = g.on * (1.15 + Math.sin(time * 1.7) * 0.1); g.pillar.material.opacity = g.on * 0.2; g.flare.material.opacity = g.on * (game.phase === 'leaving' ? 0.8 : 0.22); g.light.power = 1.1 + g.on * 3.8;
    rings.forEach((r) => { r.age += dt; const t = r.age / 0.95; r.m.visible = t < 1; if (t < 1) { r.m.scale.setScalar(0.1 + r.size * (1 - (1 - t) ** 3)); r.m.material.opacity = (1 - t) * 0.6; } });
    G.pond?.update(dt, time);
    G.mist.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(time * 0.09 + i * 2) * 2.4; });
    G.flies.position.set(Math.sin(time * 0.21) * 0.8, Math.sin(time * 0.5) * 0.15, Math.cos(time * 0.17) * 0.8); G.flies.material.opacity = 0.5 + Math.sin(time * 0.9) * 0.3;
    if (G.drift) { G.drift.userData.list.forEach((d, i) => { d.t += dt * d.s; if (d.t > 1) { d.t = 0; d.r = Math.random(); } const t = d.t; o3.position.set(d.tree[0] + 0.5 + Math.cos(d.a) * 0.8 * d.r + t * 4.2 + Math.sin(time * 0.8 + d.a) * 0.3, Math.max(0.03, 1.9 - t * 2.4 + Math.sin(time * 1.3 + d.a * 2) * 0.08), d.tree[1] + 0.5 + Math.sin(d.a) * 0.8 * d.r + t * 1.4); o3.rotation.set(time * 1.4 + d.a, d.a, time + d.a); o3.scale.setScalar(Math.min(1, t * 12, (1 - t) * 6) * 0.85); o3.updateMatrix(); G.drift.setMatrixAt(i, o3.matrix); }); G.drift.instanceMatrix.needsUpdate = true; o3.rotation.set(0, 0, 0); }

    game.hidden = p.hidden && live; game.pebble = Math.floor(pebble * 20) / 20; game.snuff = !!near && live;
    game.danger = G.wardens.some((w) => w.state === 'chase') ? 'chase' : G.wardens.some((w) => w.state !== 'patrol' && w.state !== 'dark') ? 'alert' : 'calm';
    kit.me.value.set(p.x, p.y, 0, 0);
    const on = game.phase !== 'ready'; player.g.visible = on && !(game.phase === 'won') && !(game.phase === 'leaving' && p.y < 0.62); player.wisp.visible = on; trail.forEach((t) => { t.visible = on; });
    drawPeople(dt); drawAim(); drawCamera(dt); drawLamps(dt); drawNotes();
    tell();
  };

  const render = () => { if (composer) composer.render(); else renderer.render(scene, camera); };
  // An even rhythm looks smoother than a fast one. On screens quicker than the chip, every second or third refresh is
  // drawn, always the same one, instead of whichever happens to be ready.
  const beat = { tick: 0, every: 1, gaps: [], refresh: 1 / 60, seen: 0, late: 0, slow: 0, calm: 0, tried: false, last: 0 };
  const frame = (now) => {
    raf = 0;
    if (dead) return;
    if (!document.hidden && !covered) raf = requestAnimationFrame(frame);
    if (beat.last) { const g = (now - beat.last) / 1000; if (g > 0.003) beat.gaps.push(g); if (beat.gaps.length >= 90) { beat.refresh = [...beat.gaps].sort((x, y) => x - y)[4]; beat.gaps.length = 0; } }
    beat.last = now;
    beat.tick += 1;
    if (last && beat.tick % beat.every) return;
    const real = (now - (last || now)) / 1000, dt = Math.min(0.05, real);
    last = now;
    if (rich) renderer.shadowMap.needsUpdate = true;
    if (game.phase !== 'paused') { time += dt; kit.wind.value = time; step(dt); }
    if (practice && resting() && !practice()) practice = null;
    render();
    if (!real || real > 0.25) return;
    beat.seen += 1;
    if (real > beat.refresh * (beat.every + 0.5)) beat.late += 1;
    if (real > 0.0215) beat.slow += 1;
    if (beat.seen < 80) return;
    if (beat.late > 8 && beat.refresh * (beat.every + 1) < 0.0215) { beat.every += 1; beat.calm = 0; } else if (beat.slow > 36 && ratio > least) { // soften the picture before the motion ever suffers
      ratio *= 0.84;
      if (ratio < 0.95 && composer) { composer.dispose(); composer = null; }
      renderer.setPixelRatio(ratio); resize();
    } else if (beat.every > 1 && !beat.tried && !beat.late) { beat.calm += 1; if (beat.calm > 12) { beat.every -= 1; beat.tried = true; } } else beat.calm = 0;
    beat.seen = beat.late = beat.slow = 0;
  };
  let covered = false; // the phone is upright, and the garden is covered
  const wake = () => { if (!raf && !dead && !covered) { last = 0; beat.last = 0; raf = requestAnimationFrame(frame); } };
  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    view.width = w; view.height = h;
    renderer.setSize(w, h); composer?.setPixelRatio(ratio); composer?.setSize(w, h);
    camera.aspect = w / h; camera.fov = camera.aspect < 0.85 ? 44 : 36; camera.updateProjectionMatrix();
  };
  const watch = new ResizeObserver(resize);
  watch.observe(box);

  // ---------------------------------------------------------------- hands
  /** Hold to aim, let go to throw. */
  const draw = (free = null) => { if (game.phase === 'play' && pebble >= 1 && !thrown) aimAt = { free }; };
  const toss = () => {
    if (!aimAt || game.phase !== 'play') { aimAt = null; return; }
    const p = G.player, to = throwTo();
    aimAt = null; pebble = 0; p.toss = 1; play('tab');
    thrown = { from: [p.x, p.y], to, t: 0, time: 0.35 + Math.hypot(to[0] - p.x, to[1] - p.y) * 0.055 };
  };
  const MOVES = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'];
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (game.phase === 'intro') { if (k === ' ' || k === 'enter' || k === 'escape' || MOVES.includes(k)) { endFilm(); if (MOVES.includes(k)) keys.add(k); } e.preventDefault(); e.stopPropagation(); return; }
    if (game.phase === 'play' || game.phase === 'caught') {
      if (MOVES.includes(k)) { keys.add(k); e.preventDefault(); } else if (k === ' ' || k === 'f') { if (!e.repeat) draw(); e.preventDefault(); } else if (k === 'e') { if (!e.repeat) snuff(); e.preventDefault(); } else if (k === 'escape' || k === 'p') { api.pause(); e.preventDefault(); } else if (k === 't') { api.thoughts(); e.preventDefault(); } else if (k === 'q' || k === 'enter') e.preventDefault(); // too close to the walking keys to change the page
    } else if (k === 'escape' && game.phase === 'paused') { api.resume(); e.preventDefault(); }
  };
  const onUp = (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (k === ' ' || k === 'f') toss(); };
  const walkTo = (x, y) => { const to = under(x, y); if (to) { const p = G.player, way = route(p.x, p.y, ...to); if (way.length || cell(p.x, p.y) === cell(...to)) p.go = [...way.slice(0, -1), G.solid.has(cell(...to)) ? way[way.length - 1] || [p.x, p.y] : to]; } };
  let tapped = 0;
  const onDown = (e) => {
    if (game.phase === 'intro') { endFilm(); return; }
    if (game.phase !== 'play') return;
    if (e.button === 2) { pointer.seen = true; draw(); return; }
    if (e.button) return;
    if (e.pointerType === 'touch') return; // thumbs have the stick and the buttons
    const now = performance.now();
    pointer.run = now - tapped < 320; tapped = now; pointer.down = true;
    walkTo(e.clientX, e.clientY);
  };
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX; pointer.y = e.clientY;
    if (e.movementX || e.movementY) pointer.seen = true;
    if (pointer.down && game.phase === 'play' && performance.now() - tapped > 180) { tapped = performance.now() - 320; walkTo(e.clientX, e.clientY); }
  };
  const onLift = (e) => {
    if (e.button === 2) toss();
    pointer.down = false;
  };
  const onMenu = (e) => { if (game.phase === 'play') e.preventDefault(); };
  const onHide = () => { if (document.hidden) { if (game.phase === 'play') api.pause(); } else wake(); };
  window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onUp);
  box.addEventListener('pointerdown', onDown); box.addEventListener('contextmenu', onMenu); window.addEventListener('pointermove', onMove, { passive: true }); window.addEventListener('pointerup', onLift); window.addEventListener('pointercancel', onLift);
  document.addEventListener('visibilitychange', onHide);
  const onBlur = () => { keys.clear(); aimAt = null; };
  window.addEventListener('blur', onBlur);
  let unclaim = null, held = {};
  const claim = (on) => {
    unclaim?.(); unclaim = null; pad.x = pad.y = 0;
    if (on) unclaim = claimPad(({ x, y, button }) => {
      pad.x = Math.abs(x) > 0.2 ? x : 0; pad.y = Math.abs(y) > 0.2 ? y : 0; pad.run = button(0) || button(7);
      if (pad.x || pad.y) pointer.seen = false;
      const once = (i, fn, off) => { if (button(i) && !held[i]) fn(); if (!button(i) && held[i]) off?.(); held[i] = button(i); };
      if (game.phase === 'intro') { once(0, endFilm); return; }
      once(2, () => draw(), toss); once(1, snuff); once(3, () => api.thoughts()); once(9, () => api.pause());
    });
  };

  const api = {
    play: (n = night) => {
      const again = game.phase !== 'ready' && n === night;
      load(n); G.used = true; claim(true);
      if (again || calm()) { game.phase = 'play'; play('start'); } else {
        const V3 = (x, y, z) => new THREE.Vector3(x, y, z), g = G.gate, tall = camera.aspect < 0.85, L = [...G.lanterns].sort((a, b) => a.y - b.y).filter((_, i, l) => l.length < 4 || i % 2 === 0).slice(0, 3);
        game.phase = 'intro'; follow(G.player, tall);
        film = { t: 0, long: 5.2, stops: [[V3(g.x, 2.3, 6.4), V3(g.x, 1.2, 0.5)], ...L.map((l) => [V3(l.x, tall ? 8 : 5.6, l.y + (tall ? 7.4 : 6.2)), V3(l.x, 0.7, l.y)]), [eye.clone(), aim.clone()]] };
        play('travel');
      }
      tell(); wake();
    },
    skip: () => endFilm(),
    pause: () => { if (game.phase !== 'play') return; game.phase = 'paused'; keys.clear(); stick.on = stick.run = false; aimAt = null; claim(false); play('back'); tell(); },
    resume: () => { if (game.phase !== 'paused') return; game.phase = 'play'; claim(true); play('toggle'); tell(); wake(); },
    menu: () => { film = null; load(0); game.phase = 'ready'; claim(false); tell(); },
    draw, toss, snuff, thoughts: () => { game.thoughts = !game.thoughts; play('toggle'); tell(); },
    /** The stick on touch screens: which way, and how hard, up to 1. */
    steer: (x, y) => { stick.on = !!(x || y); stick.x = x; stick.y = y; if (stick.on) pointer.seen = false; },
    run: (on) => { stick.run = on; },
    /** Nothing moves while the phone is upright. A night in progress waits on its pause card. */
    hold: (on) => { if (on === covered) return; covered = on; if (on) { if (game.phase === 'play') api.pause(); } else { snap = true; wake(); } },
    /** Phones aim by sliding the thumb off the pebble button. */
    aimBy: (dx, dy) => { const p = G.player, l = Math.hypot(dx, dy); if (aimAt) aimAt.free = l > 10 ? [p.x + (dx / l) * Math.min(7, l / 11), p.y + (dy / l) * Math.min(7, l / 11)] : null; },
    release: () => claim(false),
    stop: () => {
      dead = true; cancelAnimationFrame(raf); claim(false); watch.disconnect();
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onUp);
      box.removeEventListener('pointerdown', onDown); box.removeEventListener('contextmenu', onMenu); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onLift); window.removeEventListener('pointercancel', onLift);
      document.removeEventListener('visibilitychange', onHide); window.removeEventListener('blur', onBlur);
      if (G) clearAway(G); spare.forEach((s) => s.g && clearAway(s.g)); spare.clear(); scene.traverse((o) => { o.geometry?.dispose(); }); kit.dispose(); ready.dispose();
      composer?.dispose(); renderer.dispose(); renderer.domElement.remove(); notes.remove();
    },
  };
  if (process.env.NODE_ENV !== 'production') box.garden = { api, game, camera, renderer, scene, lamps, get G() { return G; }, get ratio() { return ratio; }, get beat() { return beat; }, keys, step, cell, walkTo: (x, y) => { G.player.go = route(G.player.x, G.player.y, x, y); }, freeze: (on) => { if (on) { cancelAnimationFrame(raf); raf = 1; } else { raf = 0; wake(); } }, look: () => { step(0.0001); render(); } };
  resize();
  await breath();
  load(0);
  await breath();
  // Everything is compiled, unpacked and drawn once before the loader lifts, so the first steps do not stutter.
  step(0.016);
  await breath();
  const going = () => !gone?.();
  for (const t of Object.values(kit.pics)) { if (going()) { renderer.initTexture(t); await breath(); } }
  await ready.compile(scene, camera, scene, { target: composer?.renderTarget1 || null, going });
  // Drawn into a single point: what counts is that everything has been drawn, and a large window would take long over it.
  const inPoint = (draw) => {
    const target = composer?.renderTarget1 || null;
    if (target) { target.scissor.set(0, 0, 1, 1); target.scissorTest = true; } else { renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); }
    renderer.setRenderTarget(target);
    try { draw(); } finally {
      renderer.setRenderTarget(null);
      if (target) { target.scissorTest = false; target.scissor.set(0, 0, target.width, target.height); } else renderer.setScissorTest(false);
    }
  };
  await ready.rehearse(scene, () => { renderer.shadowMap.needsUpdate = true; inPoint(() => renderer.render(scene, camera)); }, going);
  if (going()) { await nextFrame(); renderer.shadowMap.needsUpdate = true; render(); await nextFrame(); }
  if (!going()) { api.stop(); return null; }
  open = true;
  tell();
  wake();
  return api;
}
