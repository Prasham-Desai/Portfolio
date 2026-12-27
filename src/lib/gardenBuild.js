/*
 * Builds one night of the Lantern Garden from its map: ground, walls, planting, water, lanterns,
 * the torii you come in by and the moon gate you leave by.
 */
import * as THREE from 'three';
import { GARDENS } from '../data/gardens';
import { findPath } from './astar';
import { buildOutside } from './gardenOutside';
import { buildPond } from './gardenPond';

const seeded = (n) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
export const isWall = (c) => '#BToL~'.includes(c);
export const isTall = (c) => c === '#' || c === 'B' || c === 'T';
const WARM = '#ffb765', COOL = '#a5f0e4';

/** Tint laid over the gravel: raked lines, moss, fallen petals, and the dark at the foot of every wall. */
const paintGround = function* (map, W, H, way, rnd) {
  const S = 44, c = document.createElement('canvas');
  c.width = W * S; c.height = H * S;
  const x = c.getContext('2d');
  x.fillStyle = '#7f8d92'; x.fillRect(0, 0, c.width, c.height);
  const all = (test, fn) => map.forEach((r, j) => [...r].forEach((k, i) => { if (test(k)) fn(i, j, k); }));
  x.lineWidth = 1.5;
  for (let i = 0; i < H * S; i += 5) { x.strokeStyle = i % 10 ? 'rgba(20,34,42,.13)' : 'rgba(210,228,230,.07)'; x.beginPath(); for (let q = 0; q <= W * S; q += 16) { const v = i + Math.sin(q * 0.006 + i * 0.002) * 9; if (q) x.lineTo(q, v); else x.moveTo(q, v); } x.stroke(); }
  yield;
  all((k) => 'oLT'.includes(k), (i, j) => { // rings raked round every stone
    const cx = (i + 0.5) * S, cy = (j + 0.5) * S, g = x.createRadialGradient(cx, cy, S * 0.9, cx, cy, S * 1.3);
    g.addColorStop(0, '#7f8d92'); g.addColorStop(1, 'rgba(127,141,146,0)'); x.fillStyle = g; x.fillRect(cx - S * 1.3, cy - S * 1.3, S * 2.6, S * 2.6);
    for (let q = 0; q < 14; q += 1) { x.strokeStyle = q % 2 ? 'rgba(210,228,230,.15)' : 'rgba(20,34,42,.3)'; x.beginPath(); x.arc(cx, cy, S * 0.4 + q * 3.6, 0, 7); x.stroke(); }
  });
  const moss = (i, j, tone, n, r) => { for (let q = 0; q < n; q += 1) { const mx = (i + 0.5 + (rnd() - 0.5) * 1.3) * S, my = (j + 0.5 + (rnd() - 0.5) * 1.3) * S, mr = S * r * (0.5 + rnd() * 1.1), g = x.createRadialGradient(mx, my, 0, mx, my, mr); g.addColorStop(0, tone); g.addColorStop(0.5, tone); g.addColorStop(1, `${tone}00`); x.globalAlpha = 0.18 + rnd() * 0.3; x.fillStyle = g; x.fillRect(mx - mr, my - mr, mr * 2, mr * 2); } x.globalAlpha = 1; };
  yield;
  all((k) => k === ',', (i, j) => moss(i, j, '#2c5c4c', 16, 0.34));
  yield;
  all((k) => 'BT#'.includes(k), (i, j) => moss(i, j, '#29483c', 8, 0.34));
  yield;
  all((k) => k === '~', (i, j) => moss(i, j, '#17303a', 12, 0.42));
  yield;
  all((k) => k === '.', (i, j) => { if (rnd() < 0.14) moss(i, j, '#3f6656', 7, 0.18); });
  way.forEach(([i, j]) => { const g = x.createRadialGradient((i + 0.5) * S, (j + 0.5) * S, 0, (i + 0.5) * S, (j + 0.5) * S, S * 0.75); g.addColorStop(0, 'rgba(40,58,62,.55)'); g.addColorStop(1, 'rgba(40,58,62,0)'); x.fillStyle = g; x.fillRect((i - 0.5) * S, (j - 0.5) * S, S * 2, S * 2); });
  yield;
  // Contact shadow: soft dark round everything that stands on the ground.
  x.save(); x.shadowColor = 'rgba(4,10,16,.95)'; x.shadowBlur = S * 0.42; x.fillStyle = '#1a262c';
  all((k) => k === '#', (i, j) => x.fillRect(i * S, j * S, S, S));
  x.shadowBlur = S * 0.3; all((k) => 'oLTB'.includes(k), (i, j) => { x.beginPath(); x.arc((i + 0.5) * S, (j + 0.5) * S, S * 0.3, 0, 7); x.fill(); });
  x.restore();
  yield;
  all((k) => k === 'T', (i, j) => { for (let q = 0; q < 240; q += 1) { const a = rnd() * 7, d = Math.sqrt(rnd()) * S * 2.1; x.fillStyle = ['#e4d3ea', '#bda9cc', '#fbf2fb'][q % 3]; x.globalAlpha = 0.85 * (1 - d / (S * 2.5)); x.beginPath(); x.ellipse((i + 0.5) * S + Math.cos(a) * d, (j + 0.5) * S + Math.sin(a) * d, 2.1, 1.2, a, 0, 7); x.fill(); } x.globalAlpha = 1; });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};

/** Lays out a night. It is a generator, so that it can be done in pieces: all of it takes a slower computer a good third of a second. */
export function* buildNight(kit, n, rich) {
  const { mats, shapes, geo, halo, pics } = kit;
  const { map, par } = GARDENS[n], W = map[0].length, H = map.length, rnd = seeded(9 + n * 101);
  const root = new THREE.Group(), at = (x, y) => map[y]?.[x] ?? '#', solid = new Set();
  map.forEach((r, y) => [...r].forEach((c, x) => { if (isWall(c)) solid.add(y * W + x); }));
  const cells = (test) => { const out = []; map.forEach((r, y) => [...r].forEach((c, x) => { if (test(c)) out.push([x, y]); })); return out; };
  const owned = [];
  const many = function* (g, mat, list, place, { shadow = true, tint = null } = {}) {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(), hue = new THREE.Color(), hue2 = new THREE.Color();
    for (let i = 0; i < list.length; i += 1) {
      const q = list[i];
      if (i % 300 === 299) yield;
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0, 'XYZ'); o.scale.set(1, 1, 1); place(o, q, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      if (tint) m.setColorAt(i, hue.set(tint[0]).lerp(hue2.set(tint[1]), rnd()));
    }
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere();
    root.add(m); owned.push(m);
    yield;
    return m;
  };
  const several = (list, count) => list.flatMap((c) => Array.from({ length: count }, () => c));
  const shape = (name, look) => (shapes[name] || []).filter((s) => !s.points).map(({ geo: g, mat }) => [g, look[mat] || look[''] || mats.stoneAo]);

  const [sx, sy] = cells((c) => c === 'S')[0], [ex, ey] = cells((c) => c === 'E')[0];
  const straight = findPath(W, H, solid, sy * W + sx, ey * W + ex).path.map((i) => [i % W, Math.floor(i / W)]);

  // ---------------------------------------------------------------- ground
  const flat = new THREE.PlaneGeometry(W, H), uv = flat.attributes.uv;
  flat.setAttribute('paintUv', uv.clone());
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * W * 0.36, uv.getY(i) * H * 0.36);
  const paint = yield* paintGround(map, W, H, straight, rnd);
  const soil = new kit.Surface(kit.fitting({ map: pics.gravel, normalMap: pics.gravelNor, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.95, envMapIntensity: 0.7 }));
  soil.onBeforeCompile = (s) => {
    s.uniforms.uPaint = { value: paint };
    s.vertexShader = `attribute vec2 paintUv; varying vec2 vPaint;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n vPaint = paintUv;');
    s.fragmentShader = `uniform sampler2D uPaint; varying vec2 vPaint;\n${s.fragmentShader}`.replace('#include <map_fragment>', '#include <map_fragment>\n vec3 paint_ = texture2D(uPaint, vPaint).rgb; float grey_ = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey_), .72) * paint_ * 2.5;');
  };
  soil.customProgramCacheKey = () => 'soil';
  const ground = new THREE.Mesh(flat, soil);
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, H / 2); ground.receiveShadow = true;
  root.add(ground);

  // Stepping stones lead from the way in to the way out.
  const steps = straight.filter(([x, y]) => at(x, y) !== '=').flatMap(([x, y], i, l) => { const [nx, ny] = l[i + 1] || [x, y]; return [[x + 0.5, y + 0.5], ...(i % 2 && l[i + 1] && Math.abs(nx - x) + Math.abs(ny - y) > 1 ? [[(x + nx + 1) / 2, (y + ny + 1) / 2]] : [])]; });
  yield* many(geo.slab, mats.slab, steps, (o, [x, y]) => { o.position.set(x + (rnd() - 0.5) * 0.16, 0.01, y + (rnd() - 0.5) * 0.16); o.rotation.y = rnd() * 6; o.scale.set(0.9 + rnd() * 0.3, 1, 0.8 + rnd() * 0.3); });

  // ---------------------------------------------------------------- walls
  const gateway = (x, y) => y === 0 && Math.abs(x - ex) < 2;
  const walls = cells((c) => c === '#').filter(([x, y]) => !gateway(x, y)), is = (x, y) => x >= 0 && y >= 0 && x < W && y < H && at(x, y) === '#' && !gateway(x, y);
  yield* many(new THREE.BoxGeometry(0.94, 0.9, 0.94), mats.plaster, walls, (o, [x, y]) => { const e = is(x + 1, y), w = is(x - 1, y), a = is(x, y - 1), s = is(x, y + 1); o.position.set(x + 0.5 + (e - w) * 0.015, 0.45, y + 0.5 + (s - a) * 0.015); o.scale.set(1 + (e + w) * 0.032, 1, 1 + (a + s) * 0.032); });
  yield* many(new THREE.BoxGeometry(1.0, 0.27, 1.0), mats.stone, walls, (o, [x, y]) => o.position.set(x + 0.5, 0.135, y + 0.5));
  yield* many(new THREE.BoxGeometry(1.0, 0.075, 1.0), mats.wood, walls, (o, [x, y]) => o.position.set(x + 0.5, 0.82, y + 0.5));
  // Timber posts stand at every second bay, let into the plaster.
  yield* many(new THREE.BoxGeometry(0.1, 0.58, 0.985), mats.wood, walls.filter(([x, y]) => (x + y) % 2 && (is(x + 1, y) || is(x - 1, y))), (o, [x, y]) => o.position.set(x + 0.5, 0.53, y + 0.5));
  yield* many(new THREE.BoxGeometry(0.985, 0.58, 0.1), mats.wood, walls.filter(([x, y]) => (x + y) % 2 && (is(x, y + 1) || is(x, y - 1))), (o, [x, y]) => o.position.set(x + 0.5, 0.53, y + 0.5));
  const ridge = [], caps = [];
  walls.forEach(([x, y]) => {
    const e = is(x + 1, y), w = is(x - 1, y), a = is(x, y - 1), s = is(x, y + 1);
    if (e) ridge.push([x + 1, y + 0.5, 0]);
    if (s) ridge.push([x + 0.5, y + 1, 1]);
    if (!((e && w && !a && !s) || (a && s && !e && !w))) caps.push([x, y]);
  });
  yield* many(geo.gable, mats.roof, ridge, (o, [x, z, side]) => { o.position.set(x, 0.9, z); o.rotation.y = side ? Math.PI / 2 : 0; });
  yield* many(geo.hip, mats.roof, caps, (o, [x, y]) => o.position.set(x + 0.5, 0.9, y + 0.5));

  // ---------------------------------------------------------------- outside the walls
  const outside = yield* buildOutside({ kit, many, several, shape, W, H, sx, ex, rnd, rich, root, owned }), { land } = outside;

  // ---------------------------------------------------------------- planting
  const forest = [];
  for (let i = 0; i < (rich ? 640 : 260); i += 1) {
    const side = i % 4, out = 2.6 + rnd() ** 1.3 * 9, along = rnd();
    if (side < 2) { const x = along * (W + 16) - 8; if (Math.abs(x - ex - 0.5) > 1.3) forest.push([x, -out]); } else forest.push([side === 2 ? -out : W + out, along * (H + 8) - 6]);
  }
  const tall = new THREE.CylinderGeometry(0.045, 0.06, 5, 5); tall.translate(0, 2.5, 0);
  const crowns = [], tops = [];
  yield* many(tall, mats.far, forest, (o, [x, y]) => { const z = land(x, y); o.position.set(x, z, y); o.rotation.set((rnd() - 0.5) * 0.14, 0, (rnd() - 0.5) * 0.14); o.scale.y = 0.6 + rnd() * 0.5; crowns.push([x, o.scale.y * 5, y, o.rotation.x, o.rotation.z, z]); }, { shadow: false });
  yield* many(geo.leaf(0.045, 0.5), mats.farLeaf, several(crowns, rich ? 20 : 9), (o, [x, y, z, rx, rz, low]) => { const h = y * (0.42 + rnd() * 0.6); o.position.set(x - rz * h, low + h, z + rx * h); o.rotation.set(1.5 + rnd() * 1.1, rnd() * 6.3, 0, 'YXZ'); o.scale.setScalar(0.7 + rnd() * 0.7); }, { shadow: false });
  yield* many(geo.cane, mats.cane, several(cells((c) => c === 'B'), 9), (o, [x, y]) => { o.position.set(x + 0.13 + rnd() * 0.74, -0.03, y + 0.13 + rnd() * 0.74); o.rotation.set((rnd() - 0.5) * 0.15, rnd() * 6, (rnd() - 0.5) * 0.15); o.scale.set(1, 0.74 + rnd() * 0.36, 1); tops.push([o.position.x, o.scale.y * 2.7, o.position.z, o.rotation.x, o.rotation.z]); }, { tint: ['#7fae8c', '#ffffff'] });
  yield* many(geo.leaf(0.021, 0.3), mats.leaf, several(tops, rich ? 78 : 30), (o, [x, y, z, rx, rz], i) => { const k = Math.floor(i / 4), h = y * (0.4 + (((k * 0.618) % 1) * 0.6 + rnd() * 0.05)), turn = k * 2.4 + (i % 4) * 0.42, out = 0.05 + (i % 4) * 0.045; o.position.set(x - rz * h + Math.sin(turn) * out, h + out * 0.5, z + rx * h + Math.cos(turn) * out); o.rotation.set(1.7 + rnd() * 0.7, turn + (rnd() - 0.5) * 0.8, 0, 'YXZ'); o.scale.setScalar(0.75 + rnd() * 0.75); }, { tint: ['#22493d', '#86ab90'] });

  yield* many(geo.bent(0.045, 0.66, 0.24, rich ? 4 : 2), mats.grass, several(cells((c) => c === ','), rich ? 150 : 70), (o, [x, y]) => { o.position.set(x + rnd() * 1.14 - 0.07, 0, y + rnd() * 1.14 - 0.07); o.rotation.set(0, rnd() * 6.3, 0); o.scale.set(0.8 + rnd() * 0.6, 0.55 + rnd() * 0.62, 0.5 + rnd() * 1.1); }, { shadow: rich, tint: ['#23483f', '#7ba890'] });

  const trees = cells((c) => c === 'T');
  for (const [g] of shape('tree', { '': mats.bark })) yield* many(g, mats.bark, trees, (o, [x, y]) => { o.position.set(x + 0.5, 0, y + 0.5); o.rotation.y = x * 2.4 + y; o.scale.setScalar(1.12); });
  const seats = shapes.bloom[0].geo.attributes.position, spin = new THREE.Vector3();
  yield* many(geo.flower, mats.petal, several(trees, seats.count * (rich ? 2 : 1)).map((t, i) => [...t, i % seats.count]), (o, [x, y, k]) => { spin.set(seats.getX(k), seats.getY(k), seats.getZ(k)).applyAxisAngle(o.up, x * 2.4 + y).multiplyScalar(1.12); o.position.set(x + 0.5 + spin.x + (rnd() - 0.5) * 0.12, spin.y + (rnd() - 0.5) * 0.12, y + 0.5 + spin.z + (rnd() - 0.5) * 0.12); o.rotation.set((rnd() - 0.5) * 2.4, rnd() * 6, (rnd() - 0.5) * 2.4); o.scale.setScalar(0.85 + rnd() * 0.75); }, { tint: ['#b7a0cf', '#fff4fb'] });

  // ---------------------------------------------------------------- rocks, water, bridge
  const boulders = cells((c) => c === 'o').flatMap(([x, y]) => [[x + 0.46, y + 0.5, 0.92], [x + 0.8, y + 0.74, 0.42], [x + 0.2, y + 0.8, 0.3]]);
  for (const [k, g] of kit.geo.boulders.entries()) yield* many(g, mats.river, boulders.filter((_, i) => i % 4 === k), (o, [x, y, s]) => { o.position.set(x, 0.1 * s, y); o.rotation.y = x * 7 + y * 3; o.scale.set(s, s * 1.1, s); }, { tint: ['#8b999f', '#e8eeec'] });
  const deck = cells((c) => c === '=');
  yield* many(new THREE.BoxGeometry(1.08, 0.06, 0.185), mats.wood, several(deck, 5), (o, [x, y], i) => { o.position.set(x + 0.5 + (rnd() - 0.5) * 0.03, 0.115, y + 0.1 + (i % 5) * 0.2); o.rotation.y = (rnd() - 0.5) * 0.025; });
  yield* many(new THREE.BoxGeometry(0.09, 0.09, 1.02), mats.wood, several(deck, 2), (o, [x, y], i) => o.position.set(x + (i % 2 ? 0.14 : 0.86), 0.05, y + 0.5));

  const pond = yield* buildPond({ kit, many, several, cells, at, W, H, rnd, rich, root, owned });

  yield;

  // ---------------------------------------------------------------- lanterns
  /** The ground a light can reach, cut by the walls round it. */
  const pool = (x, y, reach, mat) => {
    const N = 96, p = [x, 0.03, y], f = [0], idx = [];
    for (let i = 0; i <= N; i += 1) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let d = 0.4; while (d < reach && at(Math.floor(x + c * d), Math.floor(y + s * d)) !== '#') d += 0.06; d = Math.min(reach, d + 0.05); p.push(x + c * d, 0.03, y + s * d); f.push(d / reach); if (i) idx.push(0, i, i + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('far', new THREE.Float32BufferAttribute(f, 1)); g.setIndex(idx);
    // More rings between the middle and the edge keep the falloff round.
    const m = new THREE.Mesh(ringed(g), mat); m.renderOrder = 1; root.add(m); owned.push(m); return m;
  };
  const ringed = (g) => { const p = g.attributes.position, f = g.attributes.far, R = 7, N = p.count - 1, out = [], far = [], idx = []; for (let r = 0; r <= R; r += 1) for (let i = 1; i <= N; i += 1) { const k = r / R; out.push(p.getX(0) + (p.getX(i) - p.getX(0)) * k, 0.03, p.getZ(0) + (p.getZ(i) - p.getZ(0)) * k); far.push(f.getX(i) * k); if (r && i < N) { const a = (r - 1) * N + i - 1, b = r * N + i - 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } } g.dispose(); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); o.setAttribute('far', new THREE.Float32BufferAttribute(far, 1)); o.setIndex(idx); return o; };

  const lanterns = cells((c) => c === 'L').map(([x, y]) => {
    const g = new THREE.Group(), size = 0.52;
    let lamp = null;
    shape('stonelantern', { glow: mats.paper, stone: mats.stoneAo }).forEach(([s, mat]) => { const m = new THREE.Mesh(s, mat); m.castShadow = m.receiveShadow = true; if (mat === mats.paper) { lamp = m; m.castShadow = false; } g.add(m); });
    g.scale.setScalar(size); g.rotation.y = 0.4 + x;
    g.position.set(x + 0.5, 0, y + 0.5);
    const glow = halo(WARM, 0.01, 0), high = 1.77 * size; glow.position.set(x + 0.5, high, y + 0.75);
    const shine = pool(x + 0.5, y + 0.5, 4.6, kit.floorLight(WARM, 4.6)); shine.material.uniforms.on.value = 0;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.675, 64, 1, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdf9e').multiplyScalar(1.7), transparent: true, opacity: 0, depthWrite: false, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x + 0.5, 0.05, y + 0.5);
    // An unlit lantern still shows where it is: a faint column of dust in the moonlight.
    const mark = halo('#8fd9d0', 1.5, 0.2); mark.position.set(x + 0.5, 1.95, y + 0.5); mark.scale.set(0.35, 1.5, 1);
    root.add(g, glow, ring, mark); owned.push(ring);
    return { x: x + 0.5, y: y + 0.5, high, lamp, glow, shine, ring, mark, lit: false, warm: 0, on: 0 };
  });

  yield;

  // ---------------------------------------------------------------- the way in
  const torii = new THREE.Group();
  shape('gate', { wood: mats.woodAo, stone: mats.stoneAo, glow: mats.lit, cord: mats.cord }).forEach(([s, mat]) => { const m = new THREE.Mesh(s, mat); m.castShadow = mat !== mats.lit; m.receiveShadow = true; torii.add(m); });
  torii.scale.setScalar(0.36); torii.position.set(sx + 0.5, 0, sy + 0.72);
  [-1, 1].forEach((s) => { const h = halo(WARM, 0.8, 0.5); h.position.set(sx + 0.5 + s * 0.46, 0.83, sy + 0.8); root.add(h); });
  const welcome = pool(sx + 0.5, sy + 0.5, 2.6, kit.floorLight(WARM, 2.6)); welcome.material.uniforms.on.value = 0.55;
  root.add(torii);

  yield;

  // ---------------------------------------------------------------- the way out
  const gx = ex + 0.5, gz = 0.62, moonGate = new THREE.Group(), R = 0.98, CY = 1.1;
  shape('moongate', { stone: mats.stoneAo, plaster: mats.plasterAo }).forEach(([s, mat]) => { const m = new THREE.Mesh(s, mat); m.castShadow = m.receiveShadow = true; moonGate.add(m); });
  moonGate.position.set(gx, 0, gz); root.add(moonGate);
  yield* many(geo.gable, mats.roof, [[ex - 0.5], [ex + 0.5], [ex + 1.5]], (o, [x]) => o.position.set(x, 2.46, gz));
  const veil = new THREE.Mesh(new THREE.CircleGeometry(R + 0.03, 64), new THREE.ShaderMaterial({
    uniforms: { uTime: kit.wind, on: { value: 0 } }, vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float uTime, on;
      float h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() {
        float r = length(p), w = 0.; { vec2 q = p * 2.2; q += .6 * vec2(n(q + uTime * .13), n(q.yx - uTime * .11)); w = n(q + uTime * .2) * .5 + n(q * 2.1 - uTime * .16) * .3 + n(q * 4.3 + uTime * .1) * .2; }
        float ripple = .5 + .5 * sin(r * 26. - uTime * 2.6 + w * 3.);
        vec3 shut = mix(vec3(.004, .014, .02), vec3(.045, .13, .15), w * w * 1.4) * (1. - r * .45) + vec3(.12, .3, .3) * smoothstep(.9, 1., r) * .5;
        vec3 open = mix(vec3(.95, 1.5, 1.46), vec3(.24, .75, .78), smoothstep(0., .95, r + (w - .5) * .3)) * (.82 + ripple * .3);
        float wake = smoothstep(0., .25, on * 1.3 - r);
        gl_FragColor = vec4(mix(shut, open, wake), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  veil.position.set(gx, CY, gz + 0.02);
  const spill = pool(gx, 1.32, 5.4, kit.floorLight('#8ff0e6', 5.4)); spill.material.uniforms.on.value = 0;
  const pillar = halo(COOL, 1, 0); pillar.position.set(gx, 2.6, gz + 0.3); pillar.scale.set(1.6, 9, 1);
  const flare = halo(COOL, 4.2, 0); flare.position.set(gx, CY, gz + 0.5);
  // One small lamp on the arch for every lantern: how many are left can be read from across the garden.
  const seals = lanterns.map((_, i) => {
    const a = Math.PI / 2 + ((lanterns.length - 1) / 2 - i) * 0.36, r = R + 0.16, m = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), mats.paper), h = halo('#ffd08a', 0.5, 0);
    m.position.set(gx + Math.cos(a) * r, CY + Math.sin(a) * r, gz + 0.4); h.position.copy(m.position); h.position.z += 0.08;
    root.add(m, h); owned.push(m);
    return { m, h, at: m.position, on: 0 };
  });
  root.add(veil, pillar, flare); owned.push(veil);

  // ---------------------------------------------------------------- air
  const flies = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 120 }, (_, i) => (i % 3 === 0 ? rnd() * W : i % 3 === 1 ? 0.4 + rnd() * 1.6 : rnd() * H)), 3)), new THREE.PointsMaterial({ map: kit.spot, color: '#e6ffc9', size: 0.17, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  root.add(flies); owned.push(flies);
  const mist = Array.from({ length: rich ? 14 : 0 }, (_, i) => { const m = halo('#4d8b98', 7 + rnd() * 6, 0.035); m.position.set(rnd() * W, 0.5 + rnd() * 0.8, i % 3 ? rnd() * H : -1); m.userData.x = m.position.x; root.add(m); return m; });
  // Petals let go of the trees and drift across.
  const drift = yield* many(geo.flower, mats.petal, Array.from({ length: trees.length ? (rich ? 46 : 20) : 0 }, (_, i) => i), (o) => o.scale.setScalar(0.001), { shadow: false, tint: ['#cdb8df', '#fff4fb'] });
  if (drift) { drift.frustumCulled = false; drift.userData.list = Array.from({ length: drift.count }, (_, i) => ({ tree: trees[i % trees.length], t: rnd(), s: 0.05 + rnd() * 0.05, a: rnd() * 6, r: rnd() })); }

  return {
    root, map, par, W, H, at, solid, lanterns, pond, lake: pond?.lake, flies, mist: [...mist, ...outside.mist], lights: outside.lights, drift, seals, start: [sx + 0.5, sy + 0.42],
    gate: { x: gx, y: ey + 0.35, z: gz, on: 0, veil, spill, pillar, flare, high: CY },
    free: () => { root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.isSprite) o.material.dispose(); }); owned.forEach((o) => { if (!o.isInstancedMesh) o.geometry.dispose(); if (o.material && !Object.values(mats).includes(o.material)) o.material.dispose(); }); flat.dispose(); paint.dispose(); soil.dispose(); pond?.free(); },
  };
}
