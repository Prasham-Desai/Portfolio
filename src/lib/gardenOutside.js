/*
 * What lies round the garden: a forest floor that rises into the trees, the lit path you come in by, a small shrine,
 * and the path that goes on behind the moon gate.
 */
import * as THREE from 'three';
import { mix, smooth } from './gardenKit';

const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };

export function* buildOutside({ kit, many, several, shape, W, H, sx, ex, rnd, rich, root, owned }) {
  const { mats, geo, halo, spot } = kit, inX = sx + 0.5, outX = ex + 0.5;
  /** How high the forest floor lies at a point. It is flat along the walls and along both paths, and rises into the trees. */
  const land = (x, y) => {
    const o = Math.max(-x, x - W, -y, y - H, 0), path = Math.max(smooth(1.9, 0.7, Math.abs(x - inX)) * (y > H ? 1 : 0), smooth(1.9, 0.7, Math.abs(x - outX)) * (y < 0 ? 1 : 0));
    const hill = smooth(0.8, 9, o) * (0.6 + noise(x * 0.23 + 4, y * 0.23) * 1.7) * (y > H ? 0.35 : 1), rough = (noise(x * 0.9, y * 0.9 + 7) - 0.45) * 0.2 * smooth(0.1, 1, o);
    return -0.05 + (hill + rough) * (1 - path);
  };
  const far = (x, y) => Math.max(-x, x - W, -y, y - H);

  const R = 26, nx = rich ? 150 : 76, ny = rich ? 140 : 70, floor = new THREE.PlaneGeometry(W + R * 2, H + R * 2, nx, ny), p = floor.attributes.position, tone = [], c = new THREE.Color(), moss = new THREE.Color('#5d8f76'), dirt = new THREE.Color('#8c9c9c'), dark = new THREE.Color('#2a4148');
  floor.rotateX(-Math.PI / 2); floor.translate(W / 2, 0, H / 2);
  for (let i = 0; i < p.count; i += 1) {
    if (i % 700 === 699) yield;
    const x = p.getX(i), y = p.getZ(i), o = far(x, y);
    p.setY(i, o < 0.02 ? -0.09 : land(x, y));
    const path = (Math.abs(x - inX) < 0.95 && y > H) || (Math.abs(x - outX) < 0.95 && y < 0) ? 1 : 0;
    c.copy(dirt).lerp(moss, smooth(0.35, 0.68, noise(x * 0.5 + 9, y * 0.5)) * (1 - path)).lerp(dark, smooth(2, 13, o) * 0.85 + (o < 0.35 ? 0.35 : 0)); tone.push(c.r, c.g, c.b);
  }
  floor.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3)); yield; floor.computeVertexNormals(); yield;
  const ground = new THREE.Mesh(floor, mats.forest); ground.receiveShadow = true; root.add(ground); owned.push(ground);

  /** Points outside the walls, thicker near them. keep leaves the paths and the shrine free. */
  const shrine = [outX + (ex > W / 2 ? -4.6 : 4.6), -2.5];
  const free = (x, y, m = 0) => !(Math.abs(x - inX) < 1.15 + m && y > H) && !(Math.abs(x - outX) < 1.15 + m && y < 0) && Math.hypot(x - shrine[0], y - shrine[1] - 0.3) > 1.25 + m;
  const ring = (n, near, reach, pow = 1.6, m = 0, sides = 4) => {
    const got = [];
    for (let i = 0; got.length < n && i < n * 6; i += 1) {
      const o = near + rnd() ** pow * reach, s = i % sides, a = rnd(), x = s === 0 ? -o : s === 1 ? W + o : -5 + a * (W + 10), y = s === 2 ? -o : s === 3 ? H + o * 0.55 : -4 + a * (H + (sides === 4 ? 7 : 3));
      if (far(x, y) > near * 0.9 && free(x, y, m)) got.push([x, y, land(x, y), o]);
    }
    return got;
  };

  // ---------------------------------------------------------------- what grows there
  yield* many(geo.bent(0.05, 0.62, 0.26, rich ? 3 : 2), mats.grass, ring(rich ? 5200 : 1300, 0.25, 8), (o, [x, y, z]) => { o.position.set(x, z - 0.02, y); o.rotation.y = rnd() * 6.3; o.scale.set(0.7 + rnd() * 0.7, 0.32 + rnd() * 0.62, 0.5 + rnd() * 1.1); }, { shadow: false, tint: ['#1b3a36', '#5c8f7a'] });
  yield* many(geo.fern, mats.fern, ring(rich ? 170 : 46, 0.55, 6.5, 1.4, 0.2), (o, [x, y, z]) => { o.position.set(x, z - 0.02, y); o.rotation.y = rnd() * 6.3; o.scale.setScalar(0.55 + rnd() * 0.65); }, { shadow: rich, tint: ['#2c5e4c', '#8fc09a'] });
  const boulders = ring(rich ? 58 : 22, 0.7, 7.5, 1.3, 0.35).map((q) => [...q, 0.35 + rnd() ** 2 * 1.5]);
  for (const [k, g] of geo.boulders.entries()) yield* many(g, mats.river, boulders.filter((_, i) => i % 4 === k), (o, [x, y, z, , s]) => { o.position.set(x, z + 0.12 * s, y); o.rotation.set((rnd() - 0.5) * 0.4, rnd() * 6, (rnd() - 0.5) * 0.4); o.scale.set(s, s * (0.9 + rnd() * 0.5), s); }, { tint: ['#6f8086', '#cfdcdc'] });
  // Old cedars stand in front of the bamboo.
  const trunks = ring(rich ? 34 : 16, 1.5, 8, 1.1, 0.6, 3);
  yield* many(geo.trunk, mats.bark, trunks, (o, [x, y, z]) => { const s = 0.75 + rnd() * 0.75; o.position.set(x, z - 0.1, y); o.rotation.set((rnd() - 0.5) * 0.08, rnd() * 6, (rnd() - 0.5) * 0.08); o.scale.set(s, 1 + rnd() * 0.3, s); }, { tint: ['#5b686c', '#a9b0ac'] });
  const logs = ring(rich ? 7 : 4, 1.5, 3.4, 1, 0.9);
  yield* many(geo.log, mats.bark, logs, (o, [x, y, z]) => { o.position.set(x, z + 0.13, y); o.rotation.set(0, rnd() * 3, (rnd() - 0.5) * 0.12); o.scale.setScalar(0.8 + rnd() * 0.4); });
  // Small pale caps that glow a little, on the logs and at the feet of the trees.
  const caps = [...several(logs, 9), ...several(trunks.slice(0, 12), 5)].map(([x, y]) => { const a = rnd() * 6.3, r = 0.32 + rnd() * 0.4, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; return [px, py, land(px, py)]; });
  yield* many(geo.cap, mats.cap, caps, (o, [x, y, z]) => { o.position.set(x, z, y); o.rotation.y = rnd() * 6; o.scale.setScalar(0.7 + rnd() * 1.1); }, { shadow: false });
  yield* many(geo.flower, mats.petal, ring(rich ? 260 : 80, 0.3, 4.5), (o, [x, y, z]) => { o.position.set(x, z + 0.1 + rnd() * 0.12, y); o.rotation.set((rnd() - 0.5) * 0.9, rnd() * 6, (rnd() - 0.5) * 0.9); o.scale.setScalar(0.7 + rnd() * 0.7); }, { shadow: false, tint: ['#8fb8d8', '#eaf4ff'] });

  // ---------------------------------------------------------------- the paths
  const slabs = [];
  for (let y = H + 0.42; y < H + 7; y += 0.56) slabs.push([inX + (rnd() - 0.5) * 0.22, y]);
  for (let y = -0.75; y > -9; y -= 0.6) slabs.push([outX + (rnd() - 0.5) * 0.24, y]);
  yield* many(geo.slab, mats.slab, slabs, (o, [x, y]) => { o.position.set(x, land(x, y) + 0.015, y); o.rotation.y = rnd() * 6; o.scale.set(1.15 + rnd() * 0.35, 1, 0.95 + rnd() * 0.3); });
  const lamps = [[inX - 1.05, H + 1.35], [inX + 1.05, H + 1.35], [inX - 1.05, H + 3.6], [inX + 1.05, H + 3.6], [outX - 1.25, -1.9], [outX + 1.25, -1.9], [outX - 1.25, -4.4], [outX + 1.25, -4.4], [shrine[0] - 1.25, shrine[1] + 0.75]];
  [[-1.7, 0.3], [W + 1.7, 0.42], [-1.8, 0.72], [W + 1.9, 0.8]].forEach(([x, k]) => lamps.push([x, H * k]));
  for (const [g, mat] of shape('stonelantern', { glow: mats.lit, stone: mats.stoneAo })) yield* many(g, mat, lamps, (o, [x, y]) => { o.position.set(x, land(x, y) - 0.02, y); o.rotation.y = 0.4 + x; o.scale.setScalar(0.42); }, { shadow: mat !== mats.lit });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot, color: '#ffb473', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), lamps.length), o3 = new THREE.Object3D();
  lamps.forEach(([x, y], i) => { const z = land(x, y), h = halo('#ffb765', 1.05, 0.5); h.position.set(x, z + 0.74, y + 0.16); root.add(h); o3.position.set(x, z + 0.1, y + 0.1); o3.scale.set(2.8, 1, 2.8); o3.updateMatrix(); pools.setMatrixAt(i, o3.matrix); });
  root.add(pools); owned.push(pools);
  // A knee-high bamboo fence keeps you on the way in.
  const posts = [], rails = [];
  [-1, 1].forEach((s) => { for (let i = 0; i <= 6; i += 1) { const y = H + 0.75 + i * 0.75; posts.push([inX + s * 1.42, y]); if (i < 6) rails.push([inX + s * 1.42, y + 0.375, 0.2], [inX + s * 1.42, y + 0.375, 0.38]); } });
  yield* many(geo.pole, mats.pole, posts, (o, [x, y]) => { o.position.set(x, land(x, y) + 0.22, y); o.scale.set(1.25, 0.56, 1.25); });
  yield* many(geo.pole, mats.pole, rails, (o, [x, y, z]) => { o.position.set(x, land(x, y) + z, y); o.rotation.x = Math.PI / 2; o.scale.set(0.8, 0.82, 0.8); });

  // ---------------------------------------------------------------- the shrine
  const base = land(...shrine), box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(shrine[0] + x, base + y, shrine[1] + z); m.castShadow = m.receiveShadow = true; root.add(m); owned.push(m); return m; };
  box(1.7, 0.36, 1.4, mats.stone, 0, 0.1, 0); box(1.36, 0.16, 1.1, mats.stone, 0, 0.34, 0); box(0.7, 0.16, 0.3, mats.stone, 0, 0.12, 0.82);
  box(0.94, 0.74, 0.68, mats.wood, 0, 0.79, -0.06);
  [-1, 1].forEach((s) => { box(0.09, 0.82, 0.09, mats.wood, s * 0.52, 0.82, 0.34); box(0.09, 0.82, 0.09, mats.wood, s * 0.52, 0.82, -0.44); });
  box(1.2, 0.08, 0.1, mats.wood, 0, 1.2, 0.34);
  box(0.6, 0.52, 0.02, mats.paperLit, 0, 0.78, 0.29);
  [-0.2, 0, 0.2].forEach((x) => box(0.025, 0.54, 0.02, mats.wood, x, 0.78, 0.306)); [-0.12, 0.06].forEach((y) => box(0.62, 0.025, 0.02, mats.wood, 0, 0.8 + y, 0.306));
  yield* many(geo.gable, mats.roof, [-0.45, 0.45], (o, x) => { o.position.set(shrine[0] + x, base + 1.24, shrine[1]); o.scale.set(0.9, 1.15, 1.12); });
  const warm = halo('#ffb765', 1.7, 0.42); warm.position.set(shrine[0], base + 0.8, shrine[1] + 0.5); root.add(warm);

  // ---------------------------------------------------------------- a pagoda in the mist, for the low camera of the menu
  const px = outX + (ex > W / 2 ? -9.5 : 9.5), py = -10.5, pz = land(px, py);
  for (let i = 0; i < 4; i += 1) {
    const s = 2.5 - i * 0.36, y = pz + i * 1.75, body = new THREE.Mesh(new THREE.BoxGeometry(s, 1.2, s), mats.plaster); body.position.set(px, y + 0.6, py); root.add(body); owned.push(body);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(s * 0.72, 0.5), mats.paperLit); glow.position.set(px, y + 0.62, py + s / 2 + 0.02); root.add(glow); owned.push(glow);
    yield* many(geo.hip, mats.roof, [i], (o) => { o.position.set(px, y + 1.18, py); o.scale.set(s * 1.42, 1.7, s * 1.42); }, { shadow: false });
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 1.8, 6), mats.wood); spire.position.set(px, pz + 8.2, py); root.add(spire); owned.push(spire);

  // Mist lies between the trees.
  const mist = Array.from({ length: rich ? 16 : 5 }, (_, i) => { const [x, y, z] = ring(1, 1.4, 6, 1, 0, 3)[0] || [-2, 2, 0], m = halo('#5f9cab', 6 + rnd() * 5, 0.05); m.position.set(x, z + 0.7 + (i % 3) * 0.3, y); m.userData.x = x; root.add(m); return m; });
  // Real light for the lanterns nearest the garden: the game hands its few lamps to whichever are close.
  const lights = [0, 1, 4, 5].map((i) => ({ color: new THREE.Color('#ffb765'), power: 1.05, at: new THREE.Vector3(lamps[i][0], land(...lamps[i]) + 0.85, lamps[i][1] + 0.25) }));
  return { mist, lights, land };
}
