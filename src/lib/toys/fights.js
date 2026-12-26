/* Red Hood, Mars Marine and BadBot: who sees whom, who hits whom, and where they come from. */
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { findPath } from '../astar';
import { THREE, V, clamp, damp, lerp, seeded, turnTo } from './stage';

const HALF = Math.PI / 2;

// ---------------------------------------------------------------- Red Hood
const dungeon = (k, w, d) => {
  k.stand(w, d, { top: k.mat('#1a2440', { roughness: 0.85 }) });
  for (let x = -w / 2 + 1; x < w / 2; x += 2) for (let z = -d / 2 + 1; z < d / 2; z += 2) k.thing('floor_tile_large', { scale: 0.49, at: [x, -0.07, z], tint: '#8c9ed0' });
};
const torch = (k, x, y, z) => { k.thing('torch_lit', { size: 0.62, at: [x, y, z] }); const g = k.glow('#ff9a3c', 1.9, [x, y + 0.62, z + 0.1], k.root, 0.8), l = new THREE.PointLight('#ff8a35', 5, 6, 1.7); l.position.set(x, y + 0.7, z + 0.5); k.root.add(l); return (t) => { const f = 0.85 + Math.sin(t * 11 + x) * 0.08 + Math.sin(t * 17.3 + x * 3) * 0.07; g.material.opacity = f * 0.8; l.intensity = 5 * f; }; };

export const combo = (k) => {
  dungeon(k, 8, 4);
  [-3, -1, 1, 3].forEach((x, i) => k.thing(i % 3 ? 'wall_arched' : 'wall', { scale: 0.5, at: [x, 0, -1.72], tint: '#8c9ed0' }));
  k.thing('barrel_large', { size: 0.85, at: [-3.2, 0, -0.9], tint: '#c9d2ff' }); k.thing('chest', { size: 0.95, at: [3.1, 0, -0.85], ry: -0.4 }); k.thing('banner_red', { size: 1.4, at: [0, 0.55, -1.42] });
  const flames = [torch(k, -2, 1.15, -1.4), torch(k, 2, 1.15, -1.4)];
  k.view({ y: 1.02, w: k.narrow ? 5 : 7.6, h: 3.7, az: 0, el: 12 });
  const hero = k.person('hood', { skin: 'red', size: 1.7, at: [-0.72, 0, 0.35], ry: HALF }), foe = k.person('bones', { size: 1.62, at: [0.72, 0, 0.35], ry: -HALF });
  const step = k.states(['Strike 1', 'Strike 2', 'Strike 3']), health = k.meter('Skeleton', { bar: true }), open = k.meter('Chain window', { bar: true }), say = k.say();
  const MOVES = [['1H_Melee_Attack_Slice_Horizontal', 1.5, 0.3], ['1H_Melee_Attack_Slice_Diagonal', 1.5, 0.3], ['1H_Melee_Attack_Chop', 1.35, 0.42]];
  let n = 0, life = 1, shown = 1, busy = 0, win = 0, down = 0, wait = 0.6, land = -1, shake = 0;
  const strike = () => {
    if (busy > 0 || down > 0) return;
    n = win > 0 ? n + 1 : 1;
    const [clip, speed, at] = MOVES[n - 1];
    hero.act(clip, { once: true, speed, again: true, fade: 0.08 }); busy = at + 0.12; land = at; step(n - 1);
    k.sfx('pebble');
  };
  return {
    press: strike, act: strike,
    frame: (dt, t) => {
      flames.forEach((f) => f(t));
      busy -= dt; shake = damp(shake, 0, 9, dt);
      if (land > 0 && (land -= dt) <= 0) {
        life -= n / 6; shake = 0.05 * n * n; const at = V(0.5, 1.02, 0.55);
        k.burst(at, n === 3 ? '#fff0c0' : '#ff8a6a', 8 + n * n * 5, { power: 1.4 + n * 0.8, size: 0.14 + n * 0.05 });
        foe.act('Hit_A', { once: true, again: true, speed: 1.3, fade: 0.05 }); foe.g.position.x = 0.72 + n * 0.09; k.sfx('alert');
        win = 1.15; say(['', 'A light opener', 'Harder, if you keep the timing', 'The finisher lands hardest'][n]);
        if (n === 3) { win = 0; n = 0; }
        if (life <= 0.02) { life = 0; down = 2.4; foe.act('Death_A', { once: true, fade: 0.1 }); }
      }
      if (win > 0 && busy <= 0) { win -= dt; if (win <= 0) { n = 0; step(-1); say('Too slow: the chain starts again'); } }
      if (busy <= 0 && land <= 0 && busy > -dt * 1.5) hero.act('Idle', { fade: 0.25 });
      if (down > 0 && (down -= dt) <= 0) { life = 1; foe.act('Idle', { fade: 0.4 }); say(''); step(-1); }
      foe.g.position.x = damp(foe.g.position.x, 0.72, 5, dt); shown = damp(shown, life, 8, dt);
      health(shown); open(win / 1.15);
      k.root.position.set(Math.sin(t * 70) * shake * 0.5, Math.cos(t * 83) * shake * 0.4, 0);
      if (k.auto && (wait -= dt) < 0) { wait = n === 2 && down <= 0 ? 1.5 : 0.78; strike(); }
    },
  };
};
combo.needs = true;

export const foes = (k) => {
  dungeon(k, 10, 6);
  [[-4.2, -2.3], [4.2, -2.3], [-4.2, 2.3], [4.2, 2.3]].forEach(([x, z]) => k.thing('column', { size: 1.1, at: [x, 0, z], tint: '#8c9ed0' }));
  k.thing('barrel_small', { size: 0.6, at: [3.4, 0, -2.3] }); k.thing('box_small', { size: 0.7, at: [-3.2, 0, -2.4] });
  k.view({ y: 0.2, w: k.narrow ? 8 : 10.4, h: 6.4, az: 0, el: 46 });
  const POSTS = [V(1.2, 0, -1.5), V(3.2, 0, 1.4)];
  const hero = k.person('hood', { skin: 'red', size: 1.3, at: [-3, 0, 1] }), foe = k.person('bones', { size: 1.25, at: [1.2, 0, -1.5] });
  const SIGHT = 2.7, REACH = 0.85, sight = k.ring(SIGHT, 0.018, k.mat('#ffd27d', { glow: 1.2 }), [0, 0.03, 0], k.root, { rot: [HALF, 0, 0] }), hit = k.ring(REACH, 0.022, k.mat('#ff5a4d', { glow: 1.4 }), [0, 0.035, 0], k.root, { rot: [HALF, 0, 0] });
  k.wire(POSTS.map((p) => p.clone().setY(0.04)), '#9fb8ff', 2, { dash: 0.16, opacity: 0.8 }); POSTS.forEach((p) => k.tube(0.1, 0.05, k.mat('#9fb8ff', { glow: 0.8 }), [p.x, 0.03, p.z]));
  const state = k.states(['Patrol', 'Chase', 'Attack']), sees = k.meter('Target'), far = k.meter('Distance');
  const tag = k.tag('Patrol', foe.g, { dy: 1.55 }); k.tag('Sight', V(0, 0, 0), {}).show = false;
  let mode = 0, post = 1, cool = 0; const goal = V(-3, 0, 1);
  const walk = (who, to, speed, dt, near = 0.08) => { const dx = to.x - who.g.position.x, dz = to.z - who.g.position.z, d = Math.hypot(dx, dz); if (d < near) return false; const s = Math.min(d, speed * dt); who.g.position.x += (dx / d) * s; who.g.position.z += (dz / d) * s; who.g.rotation.y = turnTo(who.g.rotation.y, Math.atan2(dx, dz), 12, dt); return true; };
  const send = (p) => goal.set(clamp(p.ground.x, -4, 4), 0, clamp(p.ground.z, -2.3, 2.4));
  return {
    press: send, drag: send,
    frame: (dt, t) => {
      if (k.auto) goal.set(-1.3 + Math.cos(t * 0.42) * 2.6, 0, Math.sin(t * 0.84) * 1.6);
      hero.act(walk(hero, goal, 2.5, dt) ? 'Running_A' : 'Idle');
      const d = foe.g.position.distanceTo(hero.g.position), was = mode;
      if (mode === 0 && d < SIGHT) mode = 1; else if (mode && d > SIGHT * 1.35) mode = 0; else if (mode) mode = d < REACH + (mode === 2 ? 0.25 : 0) ? 2 : 1;
      if (mode !== was && mode === 1 && !was) k.burst(foe.g.position.clone().setY(1.5), '#ffd27d', 8, { power: 1 });
      if (mode === 0) { if (!walk(foe, POSTS[post], 1.05, dt, 0.12)) post = 1 - post; foe.act('Walking_A'); }
      if (mode === 1) { walk(foe, hero.g.position, 2, dt, REACH * 0.9); foe.act('Running_A', { speed: 0.9 }); }
      if (mode === 2) { cool -= dt; foe.g.rotation.y = turnTo(foe.g.rotation.y, Math.atan2(hero.g.position.x - foe.g.position.x, hero.g.position.z - foe.g.position.z), 12, dt); if (cool <= 0) { cool = 0.95; foe.act('1H_Melee_Attack_Chop', { once: true, again: true, speed: 1.3 }); k.sfx('alert'); } } else cool = 0;
      sight.position.set(foe.g.position.x, 0.03, foe.g.position.z); hit.position.set(foe.g.position.x, 0.035, foe.g.position.z); hit.visible = mode > 0;
      state(mode); tag.text(['Patrol', 'Chase', 'Attack'][mode]); sees(mode ? 'Red Hood' : 'none'); far(d.toFixed(1));
    },
  };
};
foes.needs = true;

export const tiles = (k) => {
  const C = k.narrow ? 9 : 14, R = 7, S = 0.62, x0 = (-(C - 1) * S) / 2, KINDS = ['Stone', 'Plank', 'Coin', 'Torch'];
  k.view({ y: 0, w: C * S + 0.7, h: R * S + 0.9, az: -9, el: 9 });
  k.box([C * S + 0.5, R * S + 0.5, 0.2], k.mat('#0d1730', { roughness: 0.9 }), [0, 0, -0.52], k.root, { r: 0.08 });
  k.box([C * S + 0.58, R * S + 0.58, 0.06], k.mat(k.c.pop, { glow: 0.9 }), [0, 0, -0.62], k.root, { r: 0.03, cast: false });
  const line = new THREE.MeshBasicMaterial({ color: '#3f5fae', transparent: true, opacity: 0.35 });
  for (let i = 0; i <= C; i += 1) k.mesh(new THREE.PlaneGeometry(0.012, R * S), line, [x0 - S / 2 + i * S, 0, -0.415], k.root, { cast: false });
  for (let i = 0; i <= R; i += 1) k.mesh(new THREE.PlaneGeometry(C * S, 0.012), line, [0, (-R * S) / 2 + i * S, -0.415], k.root, { cast: false });
  const stone = ['#3a5da8', '#33539a', '#4167b4'].map((c) => k.mat(c, { roughness: 0.8 })), cap = k.mat('#8fb2ec', { roughness: 0.6 }), wood = k.mat('#a5613a', { roughness: 0.8 }), nail = k.mat('#e8b27a');
  const cells = new Map(), key = (c, r) => c * 100 + r, at = (c, r) => [x0 + c * S, (r - (R - 1) / 2) * S, 0], count = k.meter('Tiles placed'), rnd = seeded(5);
  const caps = () => cells.forEach((q) => { if (q.cap) q.cap.visible = cells.get(key(q.c, q.r + 1))?.kind !== 'Stone'; });
  const put = (c, r, kind, quiet) => {
    const id = key(c, r), old = cells.get(id);
    if (old) { cells.delete(id); k.tween(0.18, (v) => old.g.scale.setScalar(Math.max(0.001, 1 - v)), () => k.root.remove(old.g)); }
    if (kind && old?.kind !== kind) {
      const g = k.group(at(c, r)), q = { c, r, kind, g };
      if (kind === 'Stone') { const H = S / 2 - 0.02; k.box([S - 0.015, H, 0.62], stone[(c + r) % 3], [0, -S / 4, 0], g, { r: 0.035 }); k.box([S * 0.48, H, 0.62], stone[(c * 2 + r) % 3], [-S * 0.255, S / 4 - 0.005, 0], g, { r: 0.035 }); k.box([S * 0.48, H, 0.62], stone[(c + r + 1) % 3], [S * 0.25, S / 4 - 0.005, 0], g, { r: 0.035 }); q.cap = k.box([S + 0.02, 0.09, 0.7], cap, [0, S / 2 - 0.02, 0], g, { r: 0.03 }); }
      if (kind === 'Plank') { k.box([S, 0.15, 0.6], wood, [0, S / 2 - 0.09, 0], g, { r: 0.03 }); [-0.2, 0.2].forEach((x) => k.ball(0.03, nail, [x, S / 2 - 0.09, 0.3], g)); }
      if (kind === 'Coin') q.spin = k.thing('coin', { size: 0.36, at: [0, -0.02, 0.1], to: g });
      if (q.spin) q.spin.inner.rotation.x = HALF;
      if (kind === 'Torch') { k.thing('torch_lit', { size: 0.52, at: [0, -0.26, -0.15], to: g }); q.glow = k.glow('#ff9a3c', 1.3, [0, 0.22, 0.05], g, 0.8); }
      cells.set(id, q);
      if (!quiet) { k.tween(0.32, (v, u) => g.scale.setScalar(Math.max(0.001, u < 1 ? 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2 : 1))); k.sfx('pebble'); }
    }
    caps(); count(cells.size);
  };
  const ground = [1, 1, 1, 2, 2, 3, 0, 0, 1, 1, 2, 3, 3, 3];
  for (let c = 0; c < C; c += 1) for (let r = 0; r < ground[c]; r += 1) put(c, r, 'Stone', true);
  [[6, 3], [7, 3]].forEach(([c, r]) => put(c, r, 'Plank', true)); [[6, 4], [7, 4], [3, 3], [8, 2]].forEach(([c, r]) => c < C && put(c, r, 'Coin', true)); [[2, 4], [10, 4]].forEach(([c, r]) => c < C && put(c, r, 'Torch', true));
  const hero = k.person('hood', { skin: 'red', size: 0.98, at: [at(1, 0)[0], at(0, 0)[1] + S / 2 + 0.02, 0.05], ry: HALF * 0.8 });
  const wall = new THREE.Plane(V(0, 0, 1), 0), ghost = k.box([S, S, 0.7], k.mat(k.c.pop, { see: 0.28, glow: 0.6 }), [0, 0, 0], k.root, { cast: false });
  let last = null, clock = 0, brush = null; ghost.visible = false;
  const cell = () => { const p = k.plane(wall); if (!p) return null; const c = Math.round((p.x - x0) / S), r = Math.round(p.y / S + (R - 1) / 2); return c >= 0 && c < C && r >= 0 && r < R ? [c, r] : null; };
  const paint = (first) => { const q = cell(); if (!q || (last && last[0] === q[0] && last[1] === q[1])) return; const kind = KINDS[k.values.tile || 0], same = cells.get(key(...q))?.kind === kind; if (first) brush = same ? null : kind; last = q; if ((brush === null) === !cells.has(key(...q)) && brush === null) return; if (brush && same) return; put(q[0], q[1], brush); };
  return {
    press: () => { last = null; paint(true); }, drag: () => paint(false), release: () => { last = null; },
    hover: () => { const q = cell(); ghost.visible = !!q; if (q) ghost.position.set(...at(...q)); }, leave: () => { ghost.visible = false; },
    frame: (dt, t) => {
      cells.forEach((q) => { if (q.spin) q.spin.rotation.y = t * 2.4 + q.c; if (q.glow) q.glow.material.opacity = 0.7 + Math.sin(t * 12 + q.c) * 0.12; });
      hero.g.position.y = damp(hero.g.position.y, at(0, [...Array(R).keys()].reduce((m, r) => (cells.get(key(1, r))?.kind === 'Stone' && m === r - 1 ? r : m), -1))[1] + S / 2 + 0.02, 10, dt);
      if (k.auto && (clock += dt) > 0.75) { clock = 0; const c = 2 + Math.floor(rnd() * (C - 2)), r = 1 + Math.floor(rnd() * 5), old = cells.get(key(c, r)); put(c, r, old ? null : KINDS[Math.floor(rnd() * 3)]); }
    },
  };
};
tiles.needs = true;

// ---------------------------------------------------------------- Mars Marine
const mars = (k, w, d) => {
  const top = k.mat('#a0522d', { roughness: 0.95, grain: 3 }); k.stand(w, d, { top });
  const rnd = seeded(9);
  for (let i = 0; i < 16; i += 1) k.ball(0.1 + rnd() * 0.5, top, [(rnd() - 0.5) * (w - 1), -0.02, (rnd() - 0.5) * (d - 1)], k.root, { cast: false }).scale.y = 0.07;
};
const marine = (k, size, at) => {
  const m = k.person('knight', { skin: 'knight', size, at }); m.mats.forEach((q) => q.color.set('#eaf1f8'));
  k.held(m, k.thing('blaster', { size: size * 0.62, tint: '#8fe6ff', to: m.g }), 'handslotr', [size * 0.05, size * 0.01, size * 0.16]);
  m.act('2H_Ranged_Aiming'); return m;
};
let crab = null;
const spiderShape = () => {
  if (crab) return crab;
  const bar = (a, b, r) => { const g = new THREE.CylinderGeometry(r * 0.6, r, a.distanceTo(b), 6); g.translate(0, a.distanceTo(b) / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); return g.translate(a.x, a.y, a.z); };
  const legs = [[], []];
  [-1, 1].forEach((s) => [-0.75, -0.25, 0.25, 0.75].forEach((z, i) => { const a = V(s * 0.12, 0.26, z * 0.24), b = V(s * 0.42, 0.5, z * 0.72), c = V(s * 0.66, 0, z * 1.05); legs[(i + (s > 0 ? 1 : 0)) % 2].push(bar(a, b, 0.04), bar(b, c, 0.034)); }));
  crab = { body: mergeGeometries([new THREE.SphereGeometry(0.2, 18, 14).scale(1, 0.8, 1.1).translate(0, 0.28, 0.12), new THREE.SphereGeometry(0.28, 18, 14).scale(1, 0.85, 1.2).translate(0, 0.34, -0.32)]), a: mergeGeometries(legs[0]), b: mergeGeometries(legs[1]), eyes: mergeGeometries([[-0.07, 0.36], [0.07, 0.36], [-0.13, 0.31], [0.13, 0.31]].map(([x, y]) => new THREE.SphereGeometry(0.032, 8, 6).translate(x, y, 0.3))) };
  Object.values(crab).forEach((g) => { g.dispose = () => {}; });
  return crab;
};
const spider = (k, at, size = 1) => {
  const s = spiderShape(), g = k.group([at.x, 0, at.z]), hide = k.mat('#6b3a26', { roughness: 0.7 }), limb = k.mat('#4a2517', { roughness: 0.6 });
  k.mesh(s.body, hide, [0, 0, 0], g); const a = k.mesh(s.a, limb, [0, 0, 0], g), b = k.mesh(s.b, limb, [0, 0, 0], g); k.mesh(s.eyes, k.mat('#ff5a2a', { glow: 2 }), [0, 0, 0], g, { cast: false });
  g.scale.setScalar(size);
  return { g, step: (t) => { const w = Math.sin(t * 15 + at.x) * 0.2; a.rotation.set(0, w, 0); b.rotation.set(0, -w, 0); a.position.y = Math.max(0, w) * 0.12; b.position.y = Math.max(0, -w) * 0.12; } };
};
const shots = (k) => { const list = []; return { fire: (from, dir) => { const m = k.box([0.05, 0.05, 0.5], k.mat('#9ff0ff', { glow: 3 }), [from.x, from.y, from.z], k.root, { cast: false }); m.lookAt(from.clone().add(dir)); list.push({ m, dir, t: 0 }); k.burst(from, '#9ff0ff', 5, { power: 0.8, size: 0.2, life: 0.25 }); k.sfx('pebble'); }, run: (dt, targets, onHit) => { for (let i = list.length - 1; i >= 0; i -= 1) { const s = list[i]; s.t += dt; s.m.position.addScaledVector(s.dir, dt * 15); const h = targets.find((q) => Math.hypot(q.g.position.x - s.m.position.x, q.g.position.z - s.m.position.z) < 0.42); if (h) onHit(h); if (h || s.t > 0.9) { k.root.remove(s.m); list.splice(i, 1); } } } }; };

export const aim = (k) => {
  mars(k, 10, 6);
  k.thing('rocks_A', { size: 1.4, at: [-4, 0, -2.1] }); k.thing('rock_B', { size: 1, at: [4.2, 0, 1.9] }); k.thing('rocks_B', { size: 1.3, at: [3.9, 0, -2.2] });
  k.view({ x: k.narrow ? 0.2 : -0.3, y: 0.7, w: k.narrow ? 8.4 : 10.6, h: 6.4, az: 14, el: 38 });
  const me = marine(k, 1.5, [0.6, 0, 0.2]), gun = shots(k);
  // The player's camera and its screen, drawn as things, so the maths can be seen.
  const EYE = V(-3.6, 3.5, 2.7), look = V(0.8, 0, 0.1), rig = k.group([EYE.x, EYE.y, EYE.z]); rig.lookAt(look);
  k.box([0.42, 0.34, 0.6], k.mat('#1b2430', { metalness: 0.5 }), [0, 0, -0.1], rig); k.tube(0.15, 0.24, k.mat('#2c3a4a', { metalness: 0.7 }), [0, 0, 0.3], rig, { rot: [HALF, 0, 0] });
  const pane = k.box([1.7, 1, 0.02], k.mat('#9fdcff', { see: 0.16, glow: 0.3 }), [0, 0, 1.15], rig, { cast: false }); k.wire([[-0.85, -0.5, 1.15], [0.85, -0.5, 1.15], [0.85, 0.5, 1.15], [-0.85, 0.5, 1.15], [-0.85, -0.5, 1.15]], '#9fdcff', 2, { to: rig });
  const dot = k.ball(0.05, k.mat('#ffffff', { glow: 2 }), [0, 0, 0], k.root, { cast: false }), beam = k.wire([EYE, look], '#ffd08f', 2.5), way = k.wire([look, look], '#9ff0ff', 2, { dash: 0.12 });
  const spot = k.group(), r1 = k.ring(0.3, 0.025, k.mat('#ffd08f', { glow: 1.6 }), [0, 0.04, 0], spot, { rot: [HALF, 0, 0] }); k.ball(0.06, k.mat('#ffd08f', { glow: 2 }), [0, 0.05, 0], spot, { cast: false });
  k.tag('Screen', pane, { dy: -0.72 }); const hitTag = k.tag('Hit point', spot, { dy: 0.4 });
  const screen = k.meter('Cursor'), world = k.meter('World'), yaw = k.meter('Facing'), at = V(2, 0, 1), goal = V(2, 0, 1), foesAt = [spider(k, V(3, 0, -1.2), 0.9), spider(k, V(-1.6, 0, 1.9), 0.9), spider(k, V(-1.4, 0, -1.9), 0.9)];
  const planeOf = new THREE.Plane(); let cool = 1;
  const follow = (p) => goal.set(clamp(p.ground.x, -4.6, 4.6), 0, clamp(p.ground.z, -2.7, 2.7));
  const fire = () => { const from = V(me.g.position.x, 0.72, me.g.position.z), dir = V(at.x - from.x, 0, at.z - from.z).normalize(); me.act('2H_Ranged_Shooting', { once: true, again: true, speed: 2 }); gun.fire(from.addScaledVector(dir, 0.75), dir); };
  return {
    hover: follow, drag: follow, press: (p) => { follow(p); at.copy(goal); fire(); }, act: fire,
    frame: (dt, t) => {
      if (k.auto) { goal.set(0.6 + Math.cos(t * 0.7) * 2.9, 0, 0.1 + Math.sin(t * 0.7) * 2.1); if ((cool -= dt) < 0) { cool = 0.85; fire(); } }
      at.lerp(goal, 1 - Math.exp(-14 * dt)); spot.position.copy(at); r1.scale.setScalar(1 + Math.sin(t * 5) * 0.08);
      const a = Math.atan2(at.x - me.g.position.x, at.z - me.g.position.z); me.g.rotation.y = turnTo(me.g.rotation.y, a, 16, dt);
      pane.updateWorldMatrix(true, false); planeOf.setFromNormalAndCoplanarPoint(V(0, 0, 1).transformDirection(pane.matrixWorld), pane.getWorldPosition(V()));
      const dir = at.clone().sub(EYE).normalize(), q = new THREE.Ray(EYE, dir).intersectPlane(planeOf, V()) || EYE; dot.position.copy(q); const l = pane.worldToLocal(q.clone());
      beam.set([EYE, at.clone().setY(0.05)]); way.set([V(me.g.position.x, 0.05, me.g.position.z), at.clone().setY(0.05)]);
      screen(`${clamp(0.5 - l.x / 1.7).toFixed(2)}, ${clamp(0.5 - l.y).toFixed(2)}`); world(`${at.x.toFixed(1)}, ${at.z.toFixed(1)}`); yaw(`${Math.round(((a * 180) / Math.PI + 360) % 360)}°`); hitTag.show = !k.narrow;
      foesAt.forEach((f) => { f.step(t); f.g.rotation.y = turnTo(f.g.rotation.y, Math.atan2(me.g.position.x - f.g.position.x, me.g.position.z - f.g.position.z), 4, dt); f.g.scale.setScalar(damp(f.g.scale.x, 0.9, 3, dt)); });
      gun.run(dt, foesAt.filter((f) => f.g.scale.x > 0.5), (f) => { k.burst(f.g.position.clone().setY(0.4), '#ff7a3a', 18); f.g.scale.setScalar(0.01); });
    },
  };
};
aim.needs = true;

export const spawner = (k) => {
  mars(k, 13, 8);
  k.view({ y: 0, w: k.narrow ? 9.6 : 13.2, h: 8.4, az: 0, el: 58 });
  k.thing('rocks_A', { size: 1.5, at: [-5.4, 0, -3] }); k.thing('lander_A', { size: 1.9, at: [5.3, 0, -2.7], ry: 0.5 }); k.thing('rock_A', { size: 1, at: [5.4, 0, 3] });
  const me = marine(k, 1.25, [0, 0, 0]), gun = shots(k), list = [], rnd = seeded(3), W = 2.5, D = 1.55, frame = k.group(), light = k.mat(k.c.pop, { glow: 1.6 });
  [[0, -D, W * 2, 0], [0, D, W * 2, 0], [-W, 0, D * 2, HALF], [W, 0, D * 2, HALF]].forEach(([x, z, l, r]) => k.box([l, 0.04, 0.05], light, [x, 0.05, z], frame, { rot: [0, r, 0], cast: false }));
  k.box([W * 2, 0.01, D * 2], k.mat('#ffe6c8', { see: 0.12, glow: 0.4 }), [0, 0.03, 0], frame, { cast: false }); k.tag('What the player sees', frame, { dy: 0 }).on = { getWorldPosition: (v) => v.set(frame.position.x, 0.1, frame.position.z + D + 0.32) };
  const wave = k.meter('Wave'), left = k.meter('Alive'), dead = k.meter('Defeated'), goal = V(); let n = 1, down = 0, queue = 5, gap = 0, cool = 0, rest = 0;
  const born = () => { let p; for (let i = 0; i < 20; i += 1) { p = V((rnd() - 0.5) * 12, 0, (rnd() - 0.5) * 7.2); if (Math.abs(p.x - me.g.position.x) > W + 0.5 || Math.abs(p.z - me.g.position.z) > D + 0.5) break; } const s = spider(k, p, 0.01); s.size = 0.01; list.push(s); k.burst(p.clone().setY(0.1), '#ff9a5a', 12, { power: 1.3, fall: 2 }); const r = k.ring(0.5, 0.03, k.mat('#ff9a5a', { glow: 1.5 }), [p.x, 0.05, p.z], k.root, { rot: [HALF, 0, 0] }); k.tween(0.7, (v) => r.scale.setScalar(0.2 + v * 1.5), () => k.root.remove(r)); };
  const next = () => { n += 1; queue = Math.min(4 + n * 2, 14); k.sfx('alert'); };
  const send = (p) => goal.set(clamp(p.ground.x, -3.6, 3.6), 0, clamp(p.ground.z, -2.2, 2.2));
  return {
    press: send, drag: send, act: () => { if (queue < 6) next(); },
    frame: (dt, t) => {
      if (k.auto) goal.set(Math.sin(t * 0.3) * 2.6, 0, Math.sin(t * 0.47) * 1.4);
      const m = me.g.position, d = m.distanceTo(goal); if (d > 0.06) { m.x += ((goal.x - m.x) / d) * Math.min(d, 1.8 * dt); m.z += ((goal.z - m.z) / d) * Math.min(d, 1.8 * dt); }
      frame.position.set(m.x, 0, m.z);
      if (queue > 0 && (gap -= dt) < 0) { gap = 0.5; queue -= 1; born(); }
      if (!queue && !list.length) { if ((rest += dt) > 1.1) { rest = 0; next(); } }
      let near = null, best = 9;
      list.forEach((s) => { const p = s.g.position, dx = m.x - p.x, dz = m.z - p.z, q = Math.hypot(dx, dz); s.size = damp(s.size, 0.8, 5, dt); s.g.scale.setScalar(s.size); s.step(t); s.g.rotation.y = turnTo(s.g.rotation.y, Math.atan2(dx, dz), 6, dt); if (q > 0.75) { p.x += (dx / q) * dt * 1.05; p.z += (dz / q) * dt * 1.05; } if (q < best) { best = q; near = s; } });
      if (near && best < 3) { const p = near.g.position, a = Math.atan2(p.x - m.x, p.z - m.z); me.g.rotation.y = turnTo(me.g.rotation.y, a, 14, dt); if ((cool -= dt) < 0) { cool = 0.34; const dir = V(Math.sin(a), 0, Math.cos(a)); me.act('2H_Ranged_Shooting', { once: true, again: true, speed: 2.4 }); gun.fire(V(m.x, 0.6, m.z).addScaledVector(dir, 0.6), dir); } }
      gun.run(dt, list, (s) => { const i = list.indexOf(s); if (i < 0) return; list.splice(i, 1); k.root.remove(s.g); down += 1; k.burst(s.g.position.clone().setY(0.4), '#ff7a3a', 14); });
      wave(n); left(list.length + queue); dead(down);
    },
  };
};
spawner.needs = true;

export const navmesh = (k) => {
  const C = k.narrow ? 11 : 16, R = 9, S = 0.66, w = C * S, d = R * S, walls = new Set(), put = (c, r) => walls.add(r * C + c);
  mars(k, w + 0.5, d + 0.5); k.view({ y: 0, w: w + 0.7, h: d + 0.5, az: 0, el: 52 });
  [[3, 2], [4, 2], [4, 3], [7, 5], [7, 6], [8, 6], [6, 1], [2, 6], [3, 6], [11, 2], [11, 3], [12, 3], [12, 6], [13, 6], [9, 3]].forEach(([c, r]) => c < C && put(c, r));
  const at = (i) => V(((i % C) - (C - 1) / 2) * S, 0, (Math.floor(i / C) - (R - 1) / 2) * S), cell = (p) => clamp(Math.round(p.z / S + (R - 1) / 2), 0, R - 1) * C + clamp(Math.round(p.x / S + (C - 1) / 2), 0, C - 1);
  const rnd = seeded(4), ROCKS = ['rock_A', 'rock_B', 'rocks_A']; [...walls].forEach((i) => { const p = at(i); k.thing(ROCKS[Math.floor(rnd() * 3)], { size: S * 1.25, at: [p.x, -0.03, p.z], ry: rnd() * 6 }); });
  // The nav mesh: every cell a marine or a spider may stand on.
  const free = [...Array(C * R).keys()].filter((i) => !walls.has(i)), mesh = k.many(new THREE.PlaneGeometry(S * 0.9, S * 0.9).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: '#7dffd0', transparent: true, opacity: 0.2, depthWrite: false }), free.length, k.root, { receive: false }), M = new THREE.Matrix4(), dim = new THREE.Color('#5fe0c0'), hot = new THREE.Color('#fff2a8'), heat = new Array(C * R).fill(0);
  free.forEach((i, n) => { const p = at(i); mesh.setMatrixAt(n, M.makeTranslation(p.x, 0.03, p.z)); mesh.setColorAt(n, dim); });
  const me = marine(k, 1.05, [at(4 * C + 5).x, 0, at(4 * C + 5).z]), COLOURS = ['#ffd08f', '#ff8a5a', '#ffb0d0'], pack = [C * 7 + 1, C * 1 + C - 2, C * 7 + C - 2].map((i, n) => ({ ...spider(k, at(i), 0.72), wire: k.wire([V(), V(0, 0, 1)], COLOURS[n], 4), path: [], home: at(i) }));
  const ring = k.ring(0.32, 0.025, k.mat('#9ff0ff', { glow: 1.6 }), [0, 0.05, 0], k.root, { rot: [HALF, 0, 0] }), goal = me.g.position.clone(), steps = k.meter('Path length'), state = k.states(['Searching', 'MoveToActor']); let route = [], plan = 0, spot = 0, wait = 0;
  const go = (to) => { const i = cell(to); if (walls.has(i)) return; goal.copy(at(i)); route = findPath(C, R, walls, cell(me.g.position), i).path.map(at).slice(1); k.sfx('drop'); };
  const stroll = [C * 1 + 1, C * 4 + C - 3, C * 7 + 5, C * 3 + 6];
  return {
    press: (p) => go(p.ground), act: () => { mesh.visible = (k.values.show || 0) !== 1; },
    frame: (dt, t) => {
      if (k.auto && !route.length && (wait -= dt) < 0) { wait = 1; go(at(stroll[(spot += 1) % 4])); }
      const run = (p, to, v) => { const dx = to.x - p.x, dz = to.z - p.z, q = Math.hypot(dx, dz); if (q < 0.05) return true; p.x += (dx / q) * Math.min(q, v * dt); p.z += (dz / q) * Math.min(q, v * dt); return false; };
      if (route.length) { me.g.rotation.y = turnTo(me.g.rotation.y, Math.atan2(route[0].x - me.g.position.x, route[0].z - me.g.position.z), 12, dt); me.act('Running_A'); if (run(me.g.position, route[0], 2.1)) route.shift(); } else me.act('2H_Ranged_Aiming');
      ring.position.set(goal.x, 0.05, goal.z); if ((plan -= dt) < 0) { plan = 0.2; pack.forEach((s) => { s.path = findPath(C, R, walls, cell(s.g.position), cell(me.g.position)).path.map(at); s.path.forEach((p) => { heat[cell(p)] = 1; }); }); }
      let close = 0;
      pack.forEach((s) => { const p = s.g.position, far = p.distanceTo(me.g.position), to = s.path[1]; s.step(t); if (to && far > 0.85) { s.g.rotation.y = turnTo(s.g.rotation.y, Math.atan2(to.x - p.x, to.z - p.z), 8, dt); if (run(p, to, 1.15)) s.path.shift(); } if (far <= 0.95) close += 1; const pts = [p.clone().setY(0.07), ...s.path.slice(1).map((q) => q.clone().setY(0.07))]; s.wire.visible = pts.length > 1; if (pts.length > 1) s.wire.set(pts); if (far < 0.9 && k.auto && (s.rest = (s.rest || 0) + dt) > 1.6) { s.rest = 0; k.burst(p.clone().setY(0.3), '#ff7a3a', 14); p.copy(s.home); s.path = []; plan = 0; } });
      free.forEach((i, n) => { heat[i] = damp(heat[i], 0, 3, dt); mesh.setColorAt(n, dim.clone().lerp(hot, heat[i])); }); mesh.instanceColor.needsUpdate = true;
      steps(`${Math.max(0, pack[0].path.length - 1)} cells`); state(close === 3 ? -1 : 1);
    },
  };
};
navmesh.needs = true;

// ---------------------------------------------------------------- BadBot
const bot = (k, size, evil) => {
  const g = k.group(), skin = k.mat(evil ? '#3b1020' : '#2f6fd8', { roughness: 0.22, metalness: 0.35, clear: 1 }), dark = k.mat('#141c2b', { metalness: 0.6, roughness: 0.3 }), glow = k.mat(evil ? '#ff3b30' : '#a6f1ff', { glow: 2.2 });
  k.ball(0.5, skin, [0, 0, 0], g); k.ring(0.5, 0.035, dark, [0, 0, 0], g, { rot: [HALF, 0, 0] }); k.ring(0.47, 0.02, glow, [0, 0.12, 0], g, { rot: [HALF, 0, 0] });
  const eye = k.group([0, 0.05, 0.4], g); k.ball(evil ? 0.22 : 0.17, dark, [0, 0, 0], eye).scale.z = 0.6; k.ball(evil ? 0.13 : 0.09, glow, [0, 0, 0.09], eye, { cast: false }).scale.z = 0.6;
  [-1, 1].forEach((s) => { k.tube(0.13, 0.2, dark, [s * 0.54, -0.04, 0], g, { rot: [0, 0, HALF] }); k.ring(0.13, 0.03, glow, [s * 0.65, -0.04, 0], g, { rot: [0, HALF, 0] }); });
  k.tube(0.014, 0.3, dark, [0.12, 0.58, -0.05], g, { rot: [0, 0, -0.2] }); k.ball(0.045, glow, [0.15, 0.74, -0.05], g, { cast: false }); const jet = k.glow(evil ? '#ff5a4a' : '#8cecff', 1.2, [0, -0.55, 0], g, 0.7);
  g.scale.setScalar(size); return { g, jet, eye };
};
const pagoda = (k, x, z, s, tone, tiers = 2, ry = 0) => {
  const g = k.group([x, 0, z]); g.rotation.y = ry; g.scale.setScalar(s); const wall = k.mat('#e8dcc4', { roughness: 0.9 }), post = k.mat('#7a3b2a', { roughness: 0.7 }), tile = k.mat(tone, { roughness: 0.55 }), edge = k.mat('#2b3a38', { roughness: 0.6 });
  k.box([1.5, 0.14, 1.5], k.mat('#8d949c', { roughness: 0.95 }), [0, 0.07, 0], g);
  for (let i = 0; i < tiers; i += 1) { const w = 1.1 - i * 0.28, y = 0.14 + i * 0.86; k.box([w, 0.6, w], wall, [0, y + 0.3, 0], g, { r: 0.02 }); [-1, 1].forEach((a) => [-1, 1].forEach((b) => k.box([0.08, 0.62, 0.08], post, [(a * w) / 2, y + 0.3, (b * w) / 2], g, { r: 0.01 }))); const roof = k.lathe([[0.02, 0.42], [w * 0.28, 0.27], [w * 0.62, 0.1], [w * 1.02, 0.02], [w * 1.05, -0.04], [0.02, -0.02]], tile, [0, y + 0.62, 0], g); roof.geometry.dispose(); roof.geometry = new THREE.LatheGeometry([[0.02, 0.42], [w * 0.28, 0.27], [w * 0.62, 0.1], [w * 1.02, 0.03], [w * 1.05, -0.04], [0.02, -0.02]].map(([a, b]) => new THREE.Vector2(a, b)), 4); roof.rotation.y = Math.PI / 4; roof.geometry.computeVertexNormals(); k.box([w * 1.42, 0.03, w * 1.42], edge, [0, y + 0.6, 0], g, { r: 0.01 }); }
  k.ball(0.07, k.mat('#e7c46a', { metalness: 0.8, roughness: 0.3 }), [0, 0.14 + (tiers - 1) * 0.86 + 1.08, 0], g); return g;
};
const tree = (k, x, z, s, tone) => { const g = k.group([x, 0, z]); g.scale.setScalar(s); k.tube(0.07, 0.6, k.mat('#5a3a28'), [0, 0.3, 0], g, { top: 0.05 }); const m = k.mat(tone, { roughness: 0.9 }); [[0, 0.85, 0, 0.36], [0.24, 0.68, 0.08, 0.26], [-0.22, 0.7, -0.08, 0.27], [0.02, 0.72, 0.24, 0.24]].forEach(([a, b, c, r]) => k.mesh(new THREE.IcosahedronGeometry(r, 1), m, [a, b, c], g)); };
const village = (k, w, d) => {
  k.stand(w, d, { top: k.mat('#3a6b48', { roughness: 0.95, grain: 4 }) }); k.box([w - 0.6, 0.03, 1.1], k.mat('#a18a64', { roughness: 1, grain: 3 }), [0, 0.01, 1.1], k.root, { cast: false });
  pagoda(k, -3, -1.1, 1.15, '#2c8a72', 3, 0.1); pagoda(k, -0.6, -1.7, 1, '#c4532f', 2, -0.1); pagoda(k, 1.7, -1.2, 1.2, '#2c8a72', 2, 0.12); pagoda(k, 3.7, -1.9, 0.9, '#c4532f', 3);
  [[-4.4, 0.4, 1, '#d96f2c'], [-1.8, 0.2, 0.8, '#3f7f48'], [3.6, 0.3, 0.9, '#d96f2c'], [0.6, -0.4, 0.6, '#3f7f48'], [4.6, 1.9, 0.8, '#3f7f48'], [-4.5, 2.1, 0.7, '#3f7f48']].forEach(([x, z, s, c]) => tree(k, x, z, s, c));
};

export const hoverBot = (k) => {
  village(k, 10.4, 5.6); k.view({ y: 1.7, w: k.narrow ? 7.6 : 10.6, h: 5.8, az: 0, el: 16 });
  const b = bot(k, 1.05), at = V(-2, 2.4, 0.9), vel = V(), goal = at.clone(), wall = new THREE.Plane(V(0, 0, 1), 0), shade = k.ring(0.3, 0.02, k.mat('#a6f1ff', { glow: 1 }), [0, 0.04, 0], k.root, { rot: [HALF, 0, 0] }), drop = k.wire([V(), V(0, 1, 0)], '#a6f1ff', 1.5, { dash: 0.1, opacity: 0.6 });
  const axes = ['Right', 'Up', 'Forward'].map((n) => k.meter(n)); let puff = 0;
  const to = () => { const z = lerp(2.2, -0.4, k.values.depth ?? 0.5); wall.constant = -z; const p = k.plane(wall); if (p) goal.set(clamp(p.x, -4.8, 4.8), clamp(p.y, 0.7, 3.9), z); };
  return {
    hover: to, drag: to, press: to, act: () => { goal.z = lerp(2.2, -0.4, k.values.depth ?? 0.5); },
    frame: (dt, t) => {
      if (k.auto) goal.set(Math.sin(t * 0.55) * 3.8, 2.3 + Math.sin(t * 0.93) * 1.1, 0.9 + Math.cos(t * 0.71) * 1.2);
      vel.lerp(goal.clone().sub(at).multiplyScalar(2.6).clampLength(0, 4.5), 1 - Math.exp(-5 * dt)); at.addScaledVector(vel, dt);
      b.g.position.copy(at); b.g.position.y += Math.sin(t * 2.4) * 0.06; b.g.rotation.z = damp(b.g.rotation.z, -vel.x * 0.12, 8, dt); b.g.rotation.x = damp(b.g.rotation.x, vel.z * 0.12, 8, dt); b.g.rotation.y = damp(b.g.rotation.y, vel.x * 0.16, 6, dt);
      b.jet.material.opacity = 0.45 + clamp(vel.y / 3) * 0.55; shade.position.set(at.x, 0.05, at.z); drop.set([V(at.x, 0.05, at.z), V(at.x, at.y - 0.5, at.z)]);
      if ((puff -= dt) < 0 && vel.length() > 0.8) { puff = 0.09; k.burst(b.g.position.clone().add(V(0, -0.5, 0)), '#8cecff', 3, { power: 0.5, size: 0.18, life: 0.5, fall: 1 }); }
      [vel.x, vel.y, -vel.z].forEach((v, i) => axes[i]((v >= 0 ? '+' : '') + v.toFixed(1)));
    },
  };
};

export const boss = (k) => {
  k.stand(11, 5, { top: k.mat('#3a2417', { roughness: 0.7 }) }); k.view({ y: 1.5, w: k.narrow ? 7.4 : 10.8, h: 5.2, az: 0, el: 14 });
  for (let i = -5; i <= 5; i += 1) k.box([0.03, 0.02, 4.9], k.mat('#1e110a'), [i, 0.005, 0], k.root, { cast: false });
  const wood = k.mat('#6b3d22', { roughness: 0.65 }); [-5, -2.5, 0, 2.5, 5].forEach((x) => k.box([0.22, 3.4, 0.22], wood, [x, 1.7, -2.2])); k.box([10.6, 0.24, 0.26], wood, [0, 3.3, -2.2]); k.box([10.4, 0.12, 0.2], wood, [0, 2.6, -2.2]); for (let x = -3.75; x < 5; x += 2.5) { k.box([2.1, 2.3, 0.05], k.mat('#f0d9a8', { glow: 0.2, roughness: 0.9 }), [x, 1.35, -2.28], k.root, { cast: false }); for (let a = -0.7; a < 1; a += 0.7) k.box([0.04, 2.3, 0.08], wood, [x + a, 1.35, -2.24]); }
  const me = bot(k, 0.9), stage = k.states(['Level 1', 'Level 2', 'Boss']), life = k.meter('Enemies', { bar: true }), say = k.say(); let level = 0, enemies = [], hp = 1, full = 1, shown = 1, cool = 0, wait = 0.5, flash = 0; const bolts = [];
  me.g.position.set(-3, 1.4, 0.4); me.g.rotation.y = HALF; stage(0);
  const ready = () => { enemies.forEach((e) => k.root.remove(e.b.g)); enemies = level < 2 ? [...Array(2 + level)].map((_, i) => ({ b: bot(k, 0.62, true), hp: 2, y: 1 + i * (level ? 0.85 : 1.2), x: 2.5 + (i % 2) * 0.9 })) : [{ b: bot(k, 2.1, true), hp: 10, y: 1.65, x: 2.7, big: true }]; enemies.forEach((e) => { e.b.g.position.set(e.x + 5, e.y, 0.2); e.b.g.rotation.y = -HALF; }); full = enemies.reduce((s, e) => s + e.hp, 0); hp = full; stage(level); say(level === 2 ? 'The boss shows its eye when it is hurt' : ''); };
  ready();
  const fire = () => { if (cool > 0) return; cool = 0.2; const target = enemies.find((e) => e.hp > 0); if (!target) return; const m = k.ball(0.1, k.mat('#a6f1ff', { glow: 3 }), [me.g.position.x + 0.5, me.g.position.y, 0.35], k.root, { cast: false }); k.glow('#8cecff', 0.8, [0, 0, 0], m, 0.9); bolts.push({ m, target }); me.g.position.x -= 0.12; k.sfx('pebble'); };
  return {
    press: fire, act: fire,
    frame: (dt, t) => {
      cool -= dt; flash = damp(flash, 0, 6, dt); me.g.position.x = damp(me.g.position.x, -3, 6, dt); me.g.position.y = 1.5 + Math.sin(t * 1.6) * 0.25;
      enemies.forEach((e, i) => { const p = e.b.g.position; p.x = damp(p.x, e.x + Math.sin(t * 1.1 + i) * 0.25, 3, dt); p.y = e.y + Math.sin(t * 1.9 + i * 2) * 0.14; if (e.big) { e.b.eye.scale.setScalar(1 + (1 - hp / full) * 0.8 + flash * 0.4); e.b.g.rotation.z = Math.sin(t * 3) * 0.06 * (1 - hp / full); } });
      for (let i = bolts.length - 1; i >= 0; i -= 1) { const q = bolts[i], to = q.target.b.g.position, d = to.clone().sub(q.m.position); if (d.length() < (q.target.big ? 0.95 : 0.45) || q.target.hp <= 0) { k.root.remove(q.m); bolts.splice(i, 1); if (q.target.hp > 0) { q.target.hp -= 1; hp -= 1; flash = 1; k.burst(q.m.position, '#ff8a6a', 12, { power: 2 }); if (q.target.hp <= 0) { k.burst(to, '#ffb08a', q.target.big ? 60 : 26, { power: q.target.big ? 5 : 3, size: 0.34 }); q.target.b.g.visible = false; k.sfx('alert'); } } } else q.m.position.addScaledVector(d.normalize(), dt * 11); }
      shown = damp(shown, hp / full, 9, dt); life(shown);
      if (hp <= 0 && (wait -= dt) < 0) { wait = 0.9; level = (level + 1) % 3; ready(); }
      if (k.auto && hp > 0 && cool < -0.22) fire();
    },
  };
};

export const daylight = (k) => {
  village(k, 10.4, 5.6); k.view({ y: 0.9, w: k.narrow ? 7.8 : 10.8, h: 5.6, az: -16, el: 24 });
  k.sun.shadow.camera.updateProjectionMatrix();
  const b = bot(k, 0.7); b.g.position.set(0.7, 1.5, 1.1); const disc = k.glow('#ffe2ac', 1.6, [0, 0, 0]), core = k.ball(0.16, k.mat('#fff3d0', { glow: 3 }), [0, 0, 0], k.root, { cast: false, receive: false });
  const bounce = [['#ff7a4a', -0.6, -0.4], ['#5cf0c0', 1.8, 0.1], ['#5cf0c0', -2.9, 0.4], ['#ff7a4a', 3.7, -0.6]].map(([c, x, z]) => { const l = new THREE.PointLight(c, 0, 3.2, 1.6); l.position.set(x, 0.7, z); k.root.add(l); return l; });
  const lamps = [[-1.9, 1.75], [2.7, 1.75], [-3.9, 1.6]].map(([x, z]) => { k.tube(0.03, 0.9, k.mat('#2a211c'), [x, 0.45, z]); k.box([0.2, 0.26, 0.2], k.mat('#ffcf7a', { glow: 1.6 }), [x, 0.98, z], k.root, { cast: false }); const g = k.glow('#ffb757', 1.5, [x, 1, z], k.root, 0), l = new THREE.PointLight('#ffae4d', 0, 4, 1.5); l.position.set(x, 1, z + 0.1); k.root.add(l); return { g, l }; });
  const clock = k.meter('Time'), noon = new THREE.Color('#fff3df'), low = new THREE.Color('#ff9a55'); let h = 0.3;
  return {
    act: () => {}, press: (p) => { k.set('time', clamp(p.x * 0.5 + 0.5)); }, drag: (p) => { k.set('time', clamp(p.x * 0.5 + 0.5)); },
    frame: (dt, t) => {
      if (k.auto) { const v = 0.5 - Math.cos(t * 0.35) * 0.46; k.values.time = v; if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) k.set('time', v); }
      h = damp(h, k.values.time ?? 0.35, 8, dt); const a = lerp(0.1, Math.PI - 0.1, h), up = Math.sin(a), gi = (k.values.gi || 0) === 0, sh = (k.values.shadows || 0) === 0;
      k.sun.position.set(-Math.cos(a) * 11, 0.7 + up * 9, 5); k.sun.color.copy(low).lerp(noon, clamp(up * 1.4 - 0.25)); k.sun.intensity = 0.7 + up * 2.5; k.sun.castShadow = sh;
      core.position.set(-Math.cos(a) * 4.7, 0.5 + up * 3.1, -2.4); disc.position.copy(core.position); core.material.emissive.copy(k.sun.color);
      const amb = gi ? 0.35 + up * 0.75 : 0.06; k.sky.intensity = damp(k.sky.intensity, amb, 6, dt); k.scene.environmentIntensity = damp(k.scene.environmentIntensity, gi ? 0.25 + up * 0.4 : 0.06, 6, dt); bounce.forEach((l) => { l.intensity = damp(l.intensity, gi ? 1.2 + up * 5 : 0, 6, dt); });
      const dusk = clamp(1 - up * 1.9); lamps.forEach((q) => { q.l.intensity = dusk * 7; q.g.material.opacity = dusk * 0.8; });
      b.g.position.y = 1.5 + Math.sin(t * 1.7) * 0.1; const min = Math.round(lerp(6, 18, h) * 60); clock(`${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
    },
  };
};
