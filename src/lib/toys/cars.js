/* Jetpack Journey, Custom Chaos Vehicles and Crystal Cavern: pilots, wheels, springs and the cameras behind them. */
import { THREE, V, clamp, damp, lerp, seeded, turnTo } from './stage';

const HALF = Math.PI / 2;
const VIOLET = '#8f6bff';

/** The floating deck of the game: dark plates in frames of violet light. */
const deck = (k, cols, rows, size = 2) => {
  const w = cols * size, d = rows * size, plate = k.mat('#343a49', { metalness: 0.6, roughness: 0.4 }), under = k.mat('#0c0e14', { metalness: 0.5 }), glow = k.mat('#c24dff', { glow: 1.6 });
  k.box([w + 0.2, 0.34, d + 0.2], under, [0, -0.24, 0]);
  for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
    const x = (i - (cols - 1) / 2) * size, z = (j - (rows - 1) / 2) * size;
    k.box([size - 0.06, 0.12, size - 0.06], glow, [x, -0.07, z], k.root, { r: 0.05, cast: false }); k.box([size - 0.15, 0.14, size - 0.15], plate, [x, -0.06, z], k.root, { r: 0.05 });
    [HALF / 2, -HALF / 2].forEach((r) => k.box([size * 1.05, 0.012, 0.035], under, [x, 0.012, z], k.root, { rot: [0, r, 0], cast: false }));
  }
};
const pilot = (k, size, at) => {
  const p = k.person('rogue', { skin: 'violet', size, at }), pack = k.group([0, 0.2, -0.36], p.bones.chest), metal = k.mat('#343a4a', { metalness: 0.8, roughness: 0.25 }), light = k.mat('#e28bff', { glow: 2 });
  k.box([0.5, 0.5, 0.2], metal, [0, 0, 0.02], pack); p.fires = [-0.19, 0.19].map((x) => { k.tube(0.15, 0.66, metal, [x, 0, -0.1], pack, { top: 0.11 }); k.ball(0.115, light, [x, 0.33, -0.1], pack, { cast: false }); const f = k.group([x, -0.36, -0.1], pack); k.mesh(new THREE.ConeGeometry(0.12, 0.8, 14).rotateX(Math.PI).translate(0, -0.4, 0), k.mat('#b9ecff', { glow: 2.2 }), [0, 0, 0], f, { cast: false, receive: false }); k.glow('#a86bff', 1.2, [0, -0.3, 0], f, 0.8); f.scale.setScalar(0.001); return f; });
  p.burn = (v, t) => p.fires.forEach((f, i) => { const s = v > 0.02 ? v * (0.85 + Math.sin(t * 47 + i * 2) * 0.15) : 0.001; f.scale.set(Math.min(1, s * 1.2), s, Math.min(1, s * 1.2)); });
  return p;
};
const arrow = (k, colour) => { const g = k.group(), m = k.mat(colour, { glow: 1.4 }), shaft = k.box([0.07, 0.03, 1], m, [0, 0, 0.5], g, { cast: false, r: 0.014 }); k.mesh(new THREE.ConeGeometry(0.15, 0.34, 3).rotateX(HALF).rotateZ(0), m, [0, 0, 1.14], g, { cast: false }).scale.y = 0.2; return { g, shaft }; };

export const pilotMoves = (k) => {
  deck(k, 5, 3); k.view({ y: 0.9, w: k.narrow ? 7.4 : 10.2, h: 5.9, az: 18, el: 27 });
  const me = pilot(k, 1.7, [0, 0, 0]), vel = arrow(k, '#ffffff'), cam = arrow(k, '#ff8bf0'), aim = V(3, 0, 1.2), pos = V(), yaw = { c: 0 }, state = k.states(['Turns to its velocity', 'Turns to the camera']);
  const rig = k.group([0, 2.1, 0]); k.box([0.34, 0.26, 0.5], k.mat('#2c3242', { metalness: 0.6 }), [0, 0, 0], rig); k.tube(0.12, 0.2, k.mat('#ff8bf0', { glow: 1 }), [0, 0, 0.32], rig, { rot: [HALF, 0, 0] });
  const a = k.tag('Velocity', vel.g, {}), b = k.tag('Camera', cam.g, {}); [a, b].forEach((t, i) => { t.on = { getWorldPosition: (v) => { const g = (i ? cam : vel).g; return v.set(0, 0, 1.75).applyQuaternion(g.quaternion).add(g.position); } }; });
  let fly = 0, spin = 0;
  const look = (p) => aim.copy(p.ground);
  return {
    hover: look, drag: look, press: look,
    frame: (dt, t) => {
      const on = (k.values.mode || 0) === 1; fly = damp(fly, on ? 1 : 0, 4, dt); state(on ? 1 : 0);
      if (k.auto) aim.set(Math.cos(t * 0.5 + 2) * 4, 0, Math.sin(t * 0.5 + 2) * 3);
      spin += dt * 0.62; const next = V(Math.cos(spin) * 2.7, fly * 1.15 + Math.sin(t * 2.1) * 0.08 * fly, Math.sin(spin) * 1.45), d = next.clone().sub(pos), way = Math.atan2(d.x, d.z); pos.copy(next);
      yaw.c = turnTo(yaw.c, Math.atan2(aim.x - pos.x, aim.z - pos.z), 10, dt);
      me.g.position.copy(pos); me.g.rotation.y = turnTo(me.g.rotation.y, on ? yaw.c : way, 9, dt); me.g.rotation.x = 0; me.act(on ? 'Jump_Idle' : 'Running_A', { fade: 0.3, speed: 0.95 }); me.burn(fly * 0.85, t);
      vel.g.position.set(pos.x, pos.y + 0.06, pos.z); vel.g.rotation.y = way; cam.g.position.set(pos.x, pos.y + 0.1, pos.z); cam.g.rotation.y = yaw.c;
      rig.position.set(pos.x - Math.sin(yaw.c) * 1.5, pos.y + 1.75, pos.z - Math.cos(yaw.c) * 1.5); rig.rotation.set(0.22, yaw.c, 0, 'YXZ');
    },
  };
};
pilotMoves.needs = true;

export const fuel = (k) => {
  const W = k.narrow ? 7 : 11; k.view({ y: 1.7, w: W, h: 5.2, az: 0, el: 7 });
  const me = pilot(k, 1.25, [k.narrow ? -1.7 : -2.6, 0, 0]), px = me.g.position.x, tank = k.meter('Fuel', { bar: true }), got = k.meter('Canisters'), say = k.say(), rnd = seeded(6); me.g.rotation.y = HALF * 0.86;
  const plate = k.mat('#343a49', { metalness: 0.6, roughness: 0.4 }), glow = k.mat('#c24dff', { glow: 1.6 }), under = k.mat('#0c0e14', { metalness: 0.5 });
  const pads = [...Array(9)].map((_, i) => { const g = k.group([-8 + i * 2.05, 0, 0]); k.box([1.98, 0.07, 2.3], glow, [0, -0.09, 0], g, { cast: false }); k.box([1.92, 0.26, 2.24], plate, [0, -0.13, 0], g, { r: 0.04 }); k.box([1.92, 0.5, 0.3], under, [0, -0.5, 0.4], g); return g; });
  const far = [...Array(8)].map((_, i) => { const g = k.group([-9 + i * 2.6, 0.4 + rnd() * 3.4, -5 - rnd() * 4]); k.box([1.2 + rnd(), 0.16, 1.1], plate, [0, 0, 0], g); k.box([1.26 + rnd(), 0.05, 1.14], glow, [0, -0.02, 0], g, { cast: false }); return g; });
  const cans = [...Array(4)].map((_, i) => { const g = k.group([2 + i * 3, 1.2 + rnd() * 1.6, 0]); k.tube(0.2, 0.46, k.mat('#c24dff', { glow: 1 }), [0, 0, 0], g); [-0.25, 0.25].forEach((y) => k.tube(0.225, 0.08, k.mat('#dfe5f2', { metalness: 0.8, roughness: 0.3 }), [0, y, 0], g)); k.glow('#d77bff', 1.5, [0, 0, 0], g, 0.7); return g; });
  const gauge = k.group([k.narrow ? 2.6 : 4.4, 1.7, 0.5]); k.tube(0.3, 2.4, k.mat('#c9d4ff', { see: 0.16, roughness: 0.1 }), [0, 0, 0], gauge); [-1.24, 1.24].forEach((y) => k.tube(0.34, 0.12, plate, [0, y, 0], gauge)); const juice = k.mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.36, 28).translate(0, 1.18, 0), k.mat('#c24dff', { glow: 1.1 }), [0, -1.18, 0], gauge, { cast: false });
  let on = false, y = 0, vy = 0, f = 1, n = 0, push = 0, air = false;
  return {
    press: () => { on = true; }, release: () => { on = false; }, act: (id, v) => { on = v; },
    frame: (dt, t) => {
      if (k.auto) { const c = cans.reduce((b, g) => (g.position.x > px - 0.2 && g.position.x < (b?.position.x ?? 99) ? g : b), null); on = f > 0.04 && !!c && y + 0.62 < c.position.y - Math.max(0, vy) * 0.18; }
      const go = on && f > 0; push = damp(push, go ? 1 : 0, 12, dt); if (go) f = Math.max(0, f - dt * 0.2);
      vy = clamp(vy + (go ? 7.5 : -6) * dt, -5, 3); y += vy * dt; if (y <= 0) { y = 0; vy = Math.max(0, vy); } if (y > 3.1) { y = 3.1; vy = Math.min(0, vy); }
      air = y > 0.05; me.act(air ? 'Jump_Idle' : 'Running_A', { fade: 0.15 }); me.g.position.y = y; me.g.rotation.z = damp(me.g.rotation.z, air ? -0.16 : 0, 6, dt); me.burn(push, t);
      const run = dt * 2.4; pads.forEach((g) => { g.position.x -= run; if (g.position.x < -9) g.position.x += 9 * 2.05; }); far.forEach((g) => { g.position.x -= run * 0.4; if (g.position.x < -11) g.position.x += 8 * 2.6; });
      cans.forEach((g) => { g.position.x -= run; g.rotation.y = t * 2; if (Math.hypot(g.position.x - px, g.position.y - y - 0.62) < 0.62) { n += 1; f = Math.min(1, f + 0.42); k.burst(g.position, '#e6a0ff', 18); k.sfx('drop'); g.position.x -= 20; } if (g.position.x < -8) { g.position.x = Math.max(...cans.map((c) => c.position.x)) + 3 + rnd() * 0.8; if (g.position.x < 6) g.position.x = 6; g.position.y = 0.95 + rnd() * 2.1; } });
      juice.scale.y = Math.max(0.004, f); tank(f); got(n); say(f <= 0 ? 'Empty: back to walking until the next canister' : '');
    },
  };
};
fuel.needs = true;

/** A rough road that runs under a car standing in place, with real wheel travel. */
const road = (k, car, { len = 13, wide = 3.6, gap = 2.6, size = 1.5, tone = '#232732', line = '#c24dff', base = 0 }) => {
  const plate = k.mat(tone, { metalness: 0.5, roughness: 0.5 }), glow = k.mat(line, { glow: 1.4 }), segs = [], N = Math.round(len / 2), rnd = seeded(2);
  k.box([wide + 0.5, 0.3, len], k.mat('#0c0e14', { metalness: 0.5 }), [0, -0.27, 0]);
  for (let i = 0; i < N; i += 1) { const g = k.group([0, 0, (i - (N - 1) / 2) * 2]); [-1, 1].forEach((s) => k.box([0.05, 0.05, 1.7], glow, [(s * wide) / 2, 0, 0], g, { cast: false })); k.box([wide, 0.12, 1.94], plate, [0, -0.06, 0], g); segs.push(g); }
  const bumps = [...Array(Math.ceil(len / gap))].map((_, i) => { const side = [0, -1, 1][i % 3], w = side ? wide * 0.42 : wide * 0.86, h = 0.13 + rnd() * 0.06, m = k.mesh(new THREE.CylinderGeometry(0.42, 0.42, w, 28, 1, false).rotateZ(HALF), k.mat('#3a4258', { metalness: 0.4, roughness: 0.5 }), [side * wide * 0.24, h - 0.42, 0]); return { m, side, h, z: i * gap }; });
  const span = bumps.length * gap, W = size * 0.17, L = size * 0.215;
  const height = (x, z) => bumps.reduce((m, b) => { const d = Math.abs(z - b.m.position.z); if (d > 0.42 || (b.side && Math.sign(x) !== b.side)) return m; return Math.max(m, Math.sqrt(0.1764 - d * d) - 0.42 + b.h); }, 0);
  const wheelsAt = [[W, L], [-W, L], [W, -L], [-W, -L]], y = [0, 0, 0, 0], body = { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0 }; let run = 0;
  return {
    y, body,
    step: (dt, speed, steer, stiff) => {
      run += speed * dt; bumps.forEach((b) => { b.m.position.z = span / 2 - ((b.z + run) % span); }); segs.forEach((g, i) => { g.position.z = ((((i * 2 - run) % (N * 2)) + N * 2) % (N * 2)) - N + 1; });
      car.drive(speed * dt, steer * 0.5); const hold = car.g.position, spin = car.g.rotation.y;
      wheelsAt.forEach(([x, z], i) => { const wx = hold.x + x * Math.cos(spin) + z * Math.sin(spin), wz = hold.z - x * Math.sin(spin) + z * Math.cos(spin); y[i] = damp(y[i], height(wx, wz), 38, dt); car.lift(i, y[i]); });
      // The body hangs on the four springs: soft ones let it sway, stiff ones pass every bump on.
      const K = lerp(40, 420, stiff), C = lerp(3.2, 15, stiff), n = 3, h = dt / n, mean = (y[0] + y[1] + y[2] + y[3]) / 4, pitch = -(y[0] + y[1] - y[2] - y[3]) / (4 * L), roll = (y[0] + y[2] - y[1] - y[3]) / (4 * W) + steer * speed * 0.016;
      for (let i = 0; i < n; i += 1) { body.vy += ((mean - body.y) * K - body.vy * C) * h; body.y += body.vy * h; body.vp += ((pitch - body.p) * K - body.vp * C) * h; body.p += body.vp * h; body.vr += ((roll - body.r) * K - body.vr * C) * h; body.r += body.vr * h; }
      car.sway(clamp(body.y, -0.12, 0.3) + base, clamp(body.p, -0.3, 0.3), clamp(body.r, -0.3, 0.3));
    },
  };
};

export const allWheels = (k) => {
  k.view({ y: 0.55, w: k.narrow ? 5.6 : 8.2, h: 4.4, az: 58, el: 20 });
  const S = 3, car = k.car('spacetruck', { size: S, tint: VIOLET }), r = road(k, car, { len: 13, wide: 4, size: S }), steer = k.meter('Steering'), power = k.meter('Drive'), rings = car.wheels.map((w) => { const g = k.ring(0.34, 0.035, k.mat('#7dfcff', { glow: 1.6 }), [0, 0, 0], k.root, { rot: [0, HALF, 0] }); g.userData.w = w; return g; });
  const shaft = k.mat('#7dfcff', { glow: 1.2, see: 0.65 }), L = S * 0.215, W = S * 0.17, drive = k.group([0, 0.34, 0]); [[[0, -L], [0, L]], [[-W, L], [W, L]], [[-W, -L], [W, -L]]].forEach(([a, b]) => k.box([Math.abs(b[0] - a[0]) || 0.06, 0.06, Math.abs(b[1] - a[1]) || 0.06], shaft, [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], drive, { cast: false }));
  k.tag('All-wheel drive', drive, { dy: -0.62 }); let s = 0, v = 2; const tmp = V();
  const wheel = (p) => k.set('steer', clamp(0.5 - p.x * 0.5));
  return {
    drag: wheel, press: wheel,
    frame: (dt, t) => {
      if (k.auto) { const q = 0.5 + Math.sin(t * 0.8) * 0.42; if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) k.set('steer', q); }
      s = damp(s, ((k.values.steer ?? 0.5) - 0.5) * 2, 6, dt); v = damp(v, lerp(0, 6.5, k.values.gas ?? 0.6), 3, dt);
      car.g.position.x = damp(car.g.position.x, s * 0.85 * clamp(v / 2), 2, dt); car.g.rotation.y = s * 0.2 * clamp(v / 2); r.step(dt, v, s, 0.35);
      drive.position.set(car.g.position.x, 0.36 + r.body.y * 0.6, 0); drive.rotation.y = car.g.rotation.y;
      rings.forEach((g) => { g.userData.w.getWorldPosition(tmp); g.position.copy(tmp); g.position.x += Math.sign(tmp.x - car.g.position.x) * 0.2; g.rotation.y = HALF + car.g.rotation.y; g.scale.setScalar(0.9 + Math.sin(t * 9) * 0.05 * clamp(v)); });
      steer(`${Math.round(Math.abs(s) * 28)}° ${s > 0.03 ? 'left' : s < -0.03 ? 'right' : ''}`); power(v < 0.2 ? 'standing' : '4 of 4 wheels');
    },
  };
};
allWheels.needs = true;

export const possess = (k) => {
  deck(k, 6, 4); const me = pilot(k, 1.35, [-2.6, 0, 0.6]), car = k.car('spacetruck', { size: 2.6, tint: VIOLET, at: [2.4, 0, -0.4], ry: 0.9 }), who = k.states(['Pilot', 'Vehicle']), pawns = [me.g, car.g], ring = k.ring(1, 0.035, k.mat('#ff8bf0', { glow: 1.6 }), [0, 0.05, 0], k.root, { rot: [HALF, 0, 0] });
  const orb = k.group(); k.ball(0.13, k.mat('#ffffff', { glow: 2 }), [0, 0, 0], orb, { cast: false }); k.glow('#ff8bf0', 1.6, [0, 0, 0], orb, 1); orb.visible = false;
  const goals = [V(-2.6, 0, 0.6), V(2.4, 0, -0.4)]; k.tag('Player pawn', me.g, { dy: 1.55, cls: 'is-quiet' }); k.tag('Vehicle pawn', car.g, { dy: 1.75, cls: 'is-quiet' }); const ctl = k.tag('Player controller', orb, { dy: 0.4 }); let at = 0, busy = false, clock = 0;
  const shot = (s) => { const p = pawns[at].position; k.view(at ? { x: p.x * 0.7, y: 0.8, z: p.z * 0.7, w: k.narrow ? 6.4 : 8.6, h: 4.9, az: 30, el: 26 } : { x: p.x * 0.75, y: 0.75, z: p.z * 0.75, w: k.narrow ? 5 : 6.4, h: 3.7, az: -14, el: 17 }, s); };
  shot(0);
  const swap = () => { if (busy) return; busy = true; const a = pawns[at].position.clone().setY(1.3); at = 1 - at; const b = pawns[at].position.clone().setY(1.1); orb.visible = true; k.sfx('gate'); shot(1.5); k.tween(0.95, (v) => { orb.position.lerpVectors(a, b, v); orb.position.y += Math.sin(v * Math.PI) * 1.1; }, () => { orb.visible = false; busy = false; k.burst(b, '#ff8bf0', 20); who(at); goals[at].copy(pawns[at].position); }); };
  who(0); const send = (p) => { if (!busy) goals[at].set(clamp(p.ground.x, -5, 5), 0, clamp(p.ground.z, -3, 3)); };
  return {
    act: swap, press: send, drag: send,
    frame: (dt, t) => {
      if (k.auto) { clock += dt; if (clock > 3.6) { clock = 0; swap(); } else if (!busy) goals[at].set((at ? 2.4 : -2.6) + Math.sin(t * 0.9) * 1.3, 0, Math.cos(t * 0.9) * 1.5); }
      ctl.show = orb.visible; const move = (g, goal, speed, heavy) => { const d = goal.clone().sub(g.position).setY(0), q = d.length(); if (q < 0.08) return 0; const yaw = Math.atan2(d.x, d.z), was = g.rotation.y; g.rotation.y = turnTo(g.rotation.y, yaw, heavy ? 3 : 11, dt); const s = Math.min(q, speed * dt); if (heavy) { g.position.x += Math.sin(g.rotation.y) * s; g.position.z += Math.cos(g.rotation.y) * s; car.drive(s, clamp((g.rotation.y - was) / dt, -1, 1) * 0.4); } else g.position.addScaledVector(d.normalize(), s); return s / dt; };
      me.act(!busy && at === 0 && move(me.g, goals[0], 2.2) > 0.2 ? 'Running_A' : 'Idle'); if (!busy && at === 1) move(car.g, goals[1], 2.8, true); if (!busy && Math.floor(t * 4) !== Math.floor((t - dt) * 4)) shot(1.4);
      ring.visible = !busy; ring.position.set(pawns[at].position.x, 0.05, pawns[at].position.z); ring.scale.setScalar((at ? 1.45 : 0.62) * (1 + Math.sin(t * 4) * 0.03));
    },
  };
};
possess.needs = true;

// ---------------------------------------------------------------- Custom Chaos Vehicles
const bone = (k, a, b, mat, to) => { const l = a.distanceTo(b), g = new THREE.OctahedronGeometry(1); g.scale(l * 0.09, l / 2, l * 0.09); const m = k.mesh(g, mat, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], to, { cast: false }); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.renderOrder = 5; k.ball(0.075, mat, [b.x, b.y, b.z], to, { cast: false }).renderOrder = 5; return m; };

export const rigging = (k) => {
  k.stand(6.4, 6.4, { round: true }); k.view({ y: 0.85, w: k.narrow ? 5.6 : 7.4, h: 4.3, az: 0, el: 17 });
  const S = 3.4, turn = k.group(), car = k.car('spacetruck', { size: S, tint: VIOLET, to: turn, at: [0, 0.02, 0] }), W = S * 0.17, L = S * 0.215, state = k.meter('Bones'), all = []; car.g.traverse((o) => { if (o.isMesh) all.push([o, o.material, o.name.includes('wheel')]); });
  const paint = [k.mat('#2b52ff', { roughness: 0.5 }), k.mat('#ff3a2a', { roughness: 0.5 }), k.mat('#35f08a', { roughness: 0.5 })], glass = k.mat('#a9b8ff', { see: 0.16, roughness: 0.2 }), joint = k.mat('#ffe08a', { glow: 1.2 }); joint.depthTest = false;
  const bones = k.group([0, 0, 0], turn), root = V(0, 0.95, 0), hubs = [[W, L], [-W, L], [W, -L], [-W, -L]].map(([x, z]) => V(x * 1.05, 0.34, z)); hubs.forEach((h) => bone(k, root, h, joint, bones)); k.ball(0.11, joint, [root.x, root.y, root.z], bones, { cast: false }).renderOrder = 6;
  const names = ['Wheel FL', 'Wheel FR', 'Wheel RL', 'Wheel RR'].map((n, i) => k.tag(n, { getWorldPosition: (v) => v.copy(hubs[i]).multiplyScalar(1.25).setY(0.12).applyAxisAngle(V(0, 1, 0), turn.rotation.y) }, {})), top = k.tag('Root', { getWorldPosition: (v) => v.set(0, 1.35, 0) }), key = k.tag('Red: full weight on the wheel bone', V(0, 2.25, 0), { cls: 'is-quiet' });
  let spin = 0.6, vel = 0, grab = null, was = -1, steer = 0;
  return {
    press: (p) => { grab = p.x; }, drag: (p) => { if (grab !== null) { vel = (p.x - grab) * 60; spin += (p.x - grab) * 2.6; grab = p.x; } }, release: () => { grab = null; },
    frame: (dt, t) => {
      const mode = k.auto ? Math.floor(t / 3) % 3 : k.values.layer || 0; if (mode !== was) { was = mode; if (k.values.layer !== mode) k.set('layer', mode); all.forEach(([o, m, wheel]) => { o.material = mode === 0 ? m : mode === 1 ? paint[wheel ? 1 : 0] : glass; o.castShadow = mode < 2; }); bones.visible = mode > 0; }
      if (grab === null) { vel = damp(vel, 0.35 * 1, 2, dt); spin += vel * dt; } turn.rotation.y = spin; steer = Math.sin(t * 1.4) * 0.45; car.drive(dt * 1.6, mode ? steer : 0); if (mode === 2) car.wheels.forEach((_, i) => car.lift(i, Math.max(0, Math.sin(t * 2 + i * 1.6)) * 0.09)); else car.wheels.forEach((_, i) => car.lift(i, 0));
      names.forEach((n) => { n.show = mode === 2; }); top.show = mode === 2; key.show = mode === 1; state('root + 4 wheels');
    },
  };
};
rigging.needs = true;

export const suspension = (k) => {
  k.view({ y: 0.72, w: k.narrow ? 5.4 : 7.8, h: 4.2, az: 78, el: 11 });
  const S = 3.3, car = k.car('spacetruck', { size: S, tint: VIOLET }), r = road(k, car, { len: 13, wide: 3.8, size: S, gap: 2.2, line: '#5f7bff', base: 0.16 }), W = S * 0.17, L = S * 0.215, travel = k.meter('Spring travel'), feel = k.say();
  const coil = () => { const pts = []; for (let i = 0; i <= 90; i += 1) { const a = (i / 90) * Math.PI * 2 * 6; pts.push(V(Math.cos(a) * 0.12, i / 90, Math.sin(a) * 0.12)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.026, 7); };
  const steel = k.mat('#ffb457', { metalness: 0.5, roughness: 0.3 }), springs = [[W, L], [-W, L], [W, -L], [-W, -L]].map(([x, z]) => { const g = k.group([x * 1.42, 0.3, z]); k.mesh(coil(), steel, [0, 0, 0], g); return g; }); let s = 0, big = 0;
  return {
    drag: (p) => k.set('stiff', clamp(p.x * 0.5 + 0.5)),
    frame: (dt, t) => {
      if (k.auto && Math.floor(t * 10) !== Math.floor((t - dt) * 10)) k.set('stiff', 0.5 + Math.sin(t * 0.45) * 0.45);
      const stiff = k.values.stiff ?? 0.45; s = damp(s, ((k.values.steer ?? 0.5) - 0.5) * 2, 6, dt); car.g.rotation.y = s * 0.16; r.step(dt, 3.6, s, stiff);
      springs.forEach((g, i) => { const [x, z] = [[W, L], [-W, L], [W, -L], [-W, -L]][i], a = car.g.rotation.y, X = x * 1.42, top = 0.86 + 0.16 + r.body.y - r.body.p * z + r.body.r * x; g.position.set(X * Math.cos(a) + z * Math.sin(a), 0.32 + r.y[i], -X * Math.sin(a) + z * Math.cos(a)); g.scale.y = clamp(top - g.position.y, 0.16, 1); big = Math.max(big * (1 - dt * 0.9), Math.abs(0.7 - g.scale.y)); });
      travel(`${Math.round(big * 32)} cm`); feel(stiff < 0.33 ? 'Soft: it floats and leans' : stiff > 0.7 ? 'Stiff: every bump comes through' : 'Balanced');
    },
  };
};
suspension.needs = true;

export const torque = (k) => {
  const tall = k.narrow; k.view({ x: 0, y: tall ? 1.55 : 1.15, w: tall ? 5.7 : 9.6, h: tall ? 5.9 : 4.7, az: 0, el: 9 });
  k.stand(tall ? 5.6 : 9.4, 3.6); const S = tall ? 2.2 : 2.9, car = k.car('spacetruck', { size: S, tint: VIOLET, at: [tall ? 0 : -2.5, 0.16, tall ? 0.5 : 0], ry: tall ? 0.7 : 0.85 }), roll = k.mat('#59627c', { metalness: 0.8, roughness: 0.3 });
  const base = car.g.position, rollers = []; [-1, 1].forEach((s) => { const g = k.group([base.x, 0.02, base.z]); g.rotation.y = car.g.rotation.y; rollers.push(k.tube(0.13, S * 0.62, roll, [0, 0, s * S * 0.215], g, { rot: [0, 0, HALF] })); });
  const hull = k.group([base.x, 0.16, base.z]); hull.rotation.y = car.g.rotation.y; [[[S * 0.36, S * 0.2, S * 0.78], [0, S * 0.2, 0]], [[S * 0.3, S * 0.16, S * 0.36], [0, S * 0.36, -S * 0.02]]].forEach(([z, p]) => { const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(...z)), q = e.attributes.position; const l = new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color: '#8dffb0', depthTest: false, transparent: true, opacity: 0.85 })); l.position.set(...p); hull.add(l); q.needsUpdate = true; }); k.tag('Collision bodies', hull, { dy: S * 0.52, cls: 'is-quiet' });
  const PTS = [0.42, 0.68, 0.9, 1, 0.92, 0.66], GW = 4.4, GH = 2.6, spot = { r: 0.2 }; let v = 0, held = -1, gear = 0;
  const curve = (x) => { const f = clamp(x) * 5, i = Math.min(4, Math.floor(f)), m = f - i, p = (n) => PTS[clamp(n, 0, 5)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2); return clamp(b + 0.5 * m * (c - a + m * (2 * a - 5 * b + 4 * c - d + m * (3 * (b - c) + d - a)))); };
  const board = k.screen(GW, GH, 1100, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.fillStyle = '#080c18'; x.fillRect(0, 0, w, h); const L = w * 0.09, R = w * 0.96, T = h * 0.13, B = h * 0.84, X = (a) => L + (R - L) * a, Y = (a) => B - (B - T) * a;
    x.strokeStyle = 'rgba(160,180,255,.16)'; x.lineWidth = 2; for (let i = 0; i <= 5; i += 1) { x.beginPath(); x.moveTo(X(i / 5), T); x.lineTo(X(i / 5), B); x.stroke(); } for (let i = 0; i <= 4; i += 1) { x.beginPath(); x.moveTo(L, Y(i / 4)); x.lineTo(R, Y(i / 4)); x.stroke(); }
    const g = x.createLinearGradient(0, T, 0, B); g.addColorStop(0, 'rgba(120,110,255,.6)'); g.addColorStop(1, 'rgba(120,110,255,.04)'); x.beginPath(); x.moveTo(X(0), B); for (let i = 0; i <= 60; i += 1) x.lineTo(X(i / 60), Y(curve(i / 60))); x.lineTo(X(1), B); x.fillStyle = g; x.fill();
    x.beginPath(); for (let i = 0; i <= 60; i += 1) x[i ? 'lineTo' : 'moveTo'](X(i / 60), Y(curve(i / 60))); x.strokeStyle = '#b5c4ff'; x.lineWidth = 8; x.stroke(); PTS.forEach((p, i) => { x.beginPath(); x.arc(X(i / 5), Y(p), held === i ? 19 : 14, 0, 7); x.fillStyle = '#0b1024'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke(); });
    x.strokeStyle = '#ffd27d'; x.lineWidth = 4; x.setLineDash([12, 10]); x.beginPath(); x.moveTo(X(spot.r), B); x.lineTo(X(spot.r), Y(curve(spot.r))); x.stroke(); x.setLineDash([]); x.beginPath(); x.arc(X(spot.r), Y(curve(spot.r)), 17, 0, 7); x.fillStyle = '#ffd27d'; x.fill();
    x.fillStyle = '#dfe7ff'; x.font = '700 40px "Alegreya Sans", sans-serif'; x.fillText('Torque', L + 14, T + 34); x.textAlign = 'right'; x.fillText('Engine speed', R, h * 0.955); x.textAlign = 'left';
  }, { at: tall ? [0, 3.1, -0.9] : [2.25, 1.75, 0] });
  if (tall) board.scale.setScalar(1.2); k.box([GW + 0.14, GH + 0.14, 0.08], k.mat('#2a3052', { metalness: 0.6 }), [0, 0, -0.06], board, { r: 0.03 });
  const rpm = k.meter('RPM'), pull = k.meter('Torque', { bar: true });
  const grab = (p) => { const h = k.hit([board], false); if (!h) return; const x = clamp((h.uv.x - 0.09) / 0.87), y = clamp((h.uv.y - 0.16) / 0.71, 0.05, 1); if (held < 0) held = Math.round(x * 5); PTS[held] = y; };
  return {
    press: (p) => { held = -1; grab(p); }, drag: (p) => { if (held >= 0) grab(p); }, release: () => { held = -1; },
    frame: (dt, t) => {
      if (k.auto && Math.floor(t * 10) !== Math.floor((t - dt) * 10)) k.set('gas', 0.52 + Math.sin(t * 0.7) * 0.44);
      const gas = k.values.gas ?? 0.55, T = curve(spot.r) * gas; v += (T * 1.5 - v * 0.75 - 0.1) * dt; v = clamp(v, 0, 1); gear = Math.sin(t * 40) * 0.004 * gas; spot.r = damp(spot.r, clamp(0.06 + v * 0.95), 5, dt);
      car.drive(v * 9 * dt); rollers.forEach((q) => { q.rotation.x -= v * 50 * dt; }); car.sway(gear, -T * 0.05, 0); board.redraw(); rpm(String(Math.round((800 + spot.r * 5700) / 50) * 50)); pull(T);
    },
  };
};
torque.needs = true;

// ---------------------------------------------------------------- Crystal Cavern
const crystal = (k, x, z, s, tone, to) => { const g = k.group([x, 0, z], to), m = k.mat(tone, { glow: 0.9 }), r = seeded(Math.round((x + z) * 31) + 90); for (let i = 0; i < 4; i += 1) { const h = (0.5 + r() * 0.8) * s, c = k.mesh(new THREE.CylinderGeometry(0.02, 0.13 * s, h, 6).translate(0, h / 2, 0), m, [(r() - 0.5) * 0.4 * s, 0, (r() - 0.5) * 0.4 * s], g); c.rotation.set((r() - 0.5) * 0.9, r() * 3, (r() - 0.5) * 0.9); } k.glow(tone, 1.9 * s, [0, 0.4 * s, 0], g, 0.55); return g; };
const cave = (k, w, d) => { const m = k.mat('#4a3a34', { roughness: 0.95, grain: 3 }); k.stand(w, d, { top: m }); return m; };

export const gripTest = (k) => {
  const A = k.narrow ? 2.9 : 4.3, B = 2, rock = cave(k, A * 2 + 3, 7.4); k.view({ y: 0.1, w: k.narrow ? 8 : 11.6, h: 6.6, az: 0, el: 44 });
  const wood = [k.mat('#8a6340', { roughness: 0.8, grain: 1 }), k.mat('#75512f', { roughness: 0.8, grain: 1 })], P = (s, o = 0) => { const a = s * Math.PI * 2, tx = -Math.sin(a) * A, tz = Math.cos(a) * B, l = Math.hypot(tx, tz); return { x: Math.cos(a) * A + (tz / l) * o, z: Math.sin(a) * B - (tx / l) * o, yaw: Math.atan2(tx, tz), bend: (A * B) / l ** 3 }; };
  for (let i = 0; i < 92; i += 1) { const p = P(i / 92); k.box([1.55, 0.09, 0.26], wood[i % 2], [p.x, 0.045, p.z], k.root, { rot: [0, p.yaw, 0], r: 0.02 }); }
  [[0, 0, 1.2, '#5fb4ff'], [-1.6, 0.4, 0.8, '#a786ff'], [1.7, -0.4, 0.9, '#5fb4ff'], [A + 1.2, 3, 0.9, '#a786ff'], [-A - 1.1, -3, 1, '#5fb4ff'], [-A - 1, 3, 0.8, '#a786ff'], [A + 1.1, -3, 0.8, '#5fb4ff']].forEach((c) => crystal(k, ...c)); const rr = seeded(8); for (let i = 0; i < 10; i += 1) k.mesh(new THREE.DodecahedronGeometry(0.2 + rr() * 0.3), rock, [(rr() - 0.5) * (A * 2 + 2.4), 0.05, (rr() < 0.5 ? -1 : 1) * (2.9 + rr() * 0.6)]).rotation.set(rr() * 3, rr() * 3, 0);
  const car = k.car('car_hatchback', { size: 1.35, tint: '#ffd25a' }), marks = k.many(new THREE.PlaneGeometry(0.1, 0.2).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: '#120c08', transparent: true, opacity: 0.55, depthWrite: false }), 260, k.root, { receive: false }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = V(1, 1, 1); for (let i = 0; i < 260; i += 1) marks.setMatrixAt(i, M.makeScale(0, 0, 0));
  const speed = k.meter('Speed'), slip = k.meter('Slip', { bar: true }), say = k.say(); let s = 0, v = 2, off = 0, drift = 0, n = 0, lay = 0;
  return {
    drag: (p) => k.set('gas', clamp(p.x * 0.5 + 0.5)),
    frame: (dt, t) => {
      if (k.auto && Math.floor(t * 10) !== Math.floor((t - dt) * 10)) { k.set('gas', 0.6 + Math.sin(t * 0.33) * 0.36); }
      const gas = k.values.gas ?? 0.55, grip = k.values.grip ?? 0.6, p = P(s); v = damp(v, lerp(1, 6.6, gas) * (1 - drift * 0.25), 2, dt); const push = v * v * p.bend * 0.05, hold = lerp(0.12, 1.05, grip), over = clamp((push - hold) * 1.5); drift = damp(drift, over, 5, dt); off = damp(off, -drift * 0.46, 4, dt);
      const q = P(s, off), step = v * dt; s = (s + step / Math.hypot(Math.sin(s * Math.PI * 2) * A, Math.cos(s * Math.PI * 2) * B) / (Math.PI * 2)) % 1;
      car.g.position.set(q.x, 0.09, q.z); car.g.rotation.y = q.yaw - drift * 0.75; car.drive(step, clamp(-p.bend * 0.5 + drift * 0.9, -0.6, 0.6)); car.sway(Math.sin(t * 31) * 0.006, 0, clamp(-push * 0.12, -0.16, 0.16));
      if (drift > 0.12 && (lay -= dt) < 0) { lay = 0.035; [-1, 1].forEach((i) => { const a = car.g.rotation.y; Q.setFromAxisAngle(V(0, 1, 0), q.yaw); M.compose(V(q.x - Math.sin(a) * 0.3 + Math.cos(a) * 0.2 * i, 0.096, q.z - Math.cos(a) * 0.3 - Math.sin(a) * 0.2 * i), Q, one); marks.setMatrixAt(n % 260, M); n += 1; }); marks.instanceMatrix.needsUpdate = true; if (n % 6 === 0) k.burst(V(q.x, 0.15, q.z), '#cbb8a0', 3, { power: 0.6, size: 0.3, life: 0.5, fall: 0 }); }
      speed(`${Math.round(v * 14)} km/h`); slip(drift); say(drift > 0.5 ? 'Past the grip: the tail comes out' : drift > 0.12 ? 'On the limit' : '');
    },
  };
};
gripTest.needs = true;

export const chaseCam = (k) => {
  const N = 56, STEP = 0.62, wood = [k.mat('#8a6340', { roughness: 0.8, grain: 1 }), k.mat('#6f4c2d', { roughness: 0.8, grain: 1 })], rock = k.mat('#3a2e2b', { roughness: 0.95, grain: 2 }), bend = (s) => Math.sin(s * 0.09) * 0.075 + Math.sin(s * 0.041 + 1) * 0.05, rise = (s) => Math.sin(s * 0.16) * 0.35;
  const planks = [...Array(N)].map((_, i) => { const g = k.group(); k.box([3, 0.12, STEP * 0.92], wood[i % 2], [0, -0.06, 0], g, { r: 0.02 }); if (i % 2 === 0) [-1, 1].forEach((s) => k.box([0.16, 0.5, 0.16], wood[1], [s * 1.55, 0.14, 0], g)); if (i % 5 === 0) crystal(k, i % 10 ? 2.9 : -2.9, 0, 1.7, i % 10 ? '#5fb4ff' : '#a786ff', g); if (i % 4 === 1) [-1, 1].forEach((s) => { const m = k.mesh(new THREE.DodecahedronGeometry(1.5), rock, [s * 5.2, 0.2, 0], g); m.rotation.set(i, i * 2, 0); m.scale.y = 1.6; }); return g; });
  const car = k.car('car_hatchback', { size: 1.75, tint: '#ffd25a' }), far = k.meter('Distance'), fov = k.meter('Field of view'), kmh = k.meter('Speed'); let run = 0, v = 3, lag = 0, back = 4, first = true;
  k.scene.fog = new THREE.Fog('#0a1226', 9, 24);
  return {
    drag: (p) => k.set('gas', clamp(p.x * 0.5 + 0.5)),
    frame: (dt, t) => {
      if (k.auto && Math.floor(t * 10) !== Math.floor((t - dt) * 10)) k.set('gas', 0.5 - Math.cos(t * 0.4) * 0.48);
      const gas = k.values.gas ?? 0.4; v = damp(v, lerp(1.5, 13, gas), 1.6, dt); run += v * dt; const at0 = Math.floor(run / STEP), frac = run / STEP - at0;
      let x = 0, z = -frac * STEP, yaw = 0; const y0 = rise(run), put = (i, a) => { const s = (at0 + i) * STEP, g = planks[(((at0 + i) % N) + N) % N]; g.position.set(x, rise(s) - y0, z); g.rotation.set(-(rise(s + 0.5) - rise(s)) * 1.4, a, 0, 'YXZ'); };
      for (let i = 0; i < N - 9; i += 1) { put(i, yaw); yaw += bend((at0 + i) * STEP) * STEP; x += Math.sin(yaw) * STEP; z += Math.cos(yaw) * STEP; } x = 0; z = -frac * STEP; yaw = 0; for (let i = -1; i > -10; i -= 1) { yaw -= bend((at0 + i) * STEP) * STEP; x -= Math.sin(yaw) * STEP; z -= Math.cos(yaw) * STEP; put(i, yaw); }
      const b = bend(run); car.drive(v * dt, b * 3.4); car.g.rotation.y = b * 1.1; car.sway(Math.sin(t * 24) * 0.006 * v * 0.2, 0, -b * v * 0.07);
      lag = damp(lag, b * v * 0.75, 2.2, dt); back = damp(back, lerp(3.2, 6.6, gas), first ? 99 : 1.8, dt); first = false; const f = lerp(38, 62, gas), n = k.now, a = f * Math.PI / 360;
      Object.assign(n, { x: lag * 0.3, y: 0.75, z: 1.4, az: 180 - lag * 9, el: lerp(20, 12, gas), roll: -lag * 0.025, fov: damp(n.fov, f, 2, dt), h: 2 * back * Math.tan(a), w: 0.1 }); k.view({ ...n }, 0.01);
      far(`${back.toFixed(1)} m`); fov(`${Math.round(n.fov)}°`); kmh(`${Math.round(v * 9)} km/h`);
    },
  };
};
chaseCam.needs = true;
