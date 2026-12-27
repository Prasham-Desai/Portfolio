/*
 * The pond: a rim of stacked stones that follows the water's edge, water with a bed under it, and what lives there.
 */
import * as THREE from 'three';
import { smooth } from './gardenKit';

const STEP = 0.1;

/** The water's edge as closed lines, traced from the map with its corners rounded off. */
const trace = function* (soft, W, H) {
  const nx = Math.round(W / STEP), ny = Math.round(H / STEP), links = new Map();
  const join = (a, b, pa, pb) => { [[a, b, pa], [b, a, pb]].forEach(([k, to, at]) => { if (!links.has(k)) links.set(k, { at, to: [] }); links.get(k).to.push(to); }); };
  const v = (i, j) => soft(i * STEP, j * STEP) - 0.5;
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    if (!i) yield;
    const q = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)], cut = [];
    const edge = (a, b, key, x0, y0, x1, y1) => { if ((q[a] > 0) !== (q[b] > 0)) { const t = q[a] / (q[a] - q[b]); cut.push([key, [(x0 + (x1 - x0) * t) * STEP, (y0 + (y1 - y0) * t) * STEP]]); } };
    edge(0, 1, `h${i},${j}`, i, j, i + 1, j); edge(1, 2, `v${i + 1},${j}`, i + 1, j, i + 1, j + 1); edge(3, 2, `h${i},${j + 1}`, i, j + 1, i + 1, j + 1); edge(0, 3, `v${i},${j}`, i, j, i, j + 1);
    for (let k = 0; k + 1 < cut.length; k += 2) join(cut[k][0], cut[k + 1][0], cut[k][1], cut[k + 1][1]);
  }
  const loops = [];
  while (links.size) {
    let key = links.keys().next().value;
    const loop = [];
    while (key !== undefined && links.has(key)) { const l = links.get(key); links.delete(key); loop.push(l.at); key = l.to.find((k) => links.has(k)); }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
};
/** The same line with its points an even distance apart, each knowing which way the edge runs. */
const even = (loop, gap) => {
  const pts = [...loop, loop[0]], out = [];
  let walked = 0, long = 0;
  for (let i = 1; i < pts.length; i += 1) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const n = Math.max(3, Math.round(long / gap)), step = long / n;
  for (let i = 1; i < pts.length; i += 1) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    while (out.length < n && out.length * step <= walked + d) { const t = d ? (out.length * step - walked) / d : 0; out.push([ax + (bx - ax) * t, ay + (by - ay) * t]); }
    walked += d;
  }
  return out.map(([x, y], i) => { const a = out[(i + n - 1) % n], b = out[(i + 1) % n]; return { x, y, turn: Math.atan2(b[1] - a[1], b[0] - a[0]) }; });
};

const NOISE = `
  float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 nd(vec2 p) { // value noise and its slope
    vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
    float a = h(i), b = h(i + vec2(1., 0.)), c = h(i + vec2(0., 1.)), d = h(i + 1.), k = a - b - c + d;
    return vec3(a + (b - a) * u.x + (c - a) * u.y + k * u.x * u.y, du * (vec2(b - a, c - a) + k * u.yx)); }`;

export function* buildPond({ kit, many, several, cells, at, W, H, rnd, rich, root, owned }) {
  const wetAt = (x, y) => '~='.includes(at(x, y)), wet = cells((c) => c === '~' || c === '=');
  if (!wet.length) return null;
  const { mats, geo, halo, pics } = kit, deck = cells((c) => c === '=');
  const isles = cells((c) => c === 'L').filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => wetAt(x + a, y + b)).length > 2);
  const full = new Set([...wet, ...isles].map(([x, y]) => y * W + x));
  const soft = (x, y) => { // the map, blurred by half a cell: that is what rounds the corners
    const fx = x - 0.5, fy = y - 0.5, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j, v = (a, b) => (full.has(b * W + a) ? 1 : 0);
    return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - w) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * w;
  };
  const loops = yield* trace(soft, W, H), edge = loops.flatMap((l) => even(l, 0.12));
  yield;

  // How far every spot is from the edge: water shallows, stones shade it and fish turn back by this.
  const F = 8, fw = W * F, fh = H * F, far = new Float32Array(fw * fh), pic = new Uint8Array(fw * fh * 4);
  for (let j = 0; j < fh; j += 1) for (let i = 0; i < fw; i += 1) {
    if (!i && j % 2) yield;
    const x = (i + 0.5) / F, y = (j + 0.5) / F, inside = soft(x, y) > 0.5;
    let d = 4;
    if (inside || soft(x, y) > 0.05) for (let k = 0; k < edge.length; k += 1) { const e = (edge[k].x - x) ** 2 + (edge[k].y - y) ** 2; if (e < d) d = e; }
    d = (inside ? 1 : -1) * Math.sqrt(d);
    far[j * fw + i] = d; pic[((fh - 1 - j) * fw + i) * 4] = Math.round(Math.min(1, Math.max(0, 0.5 + d / 4)) * 255);
  }
  const depth = (x, y) => far[Math.min(fh - 1, Math.max(0, Math.floor(y * F))) * fw + Math.min(fw - 1, Math.max(0, Math.floor(x * F)))];
  const field = new THREE.DataTexture(pic, fw, fh); field.magFilter = field.minFilter = THREE.LinearFilter; field.needsUpdate = true;

  // ---------------------------------------------------------------- the rim: two courses, the upper stones over the gaps of the lower
  const onDeck = (x, y, m) => deck.some(([a, b]) => x > a - m && x < a + 1 + m && y > b - 0.35 && y < b + 1.35);
  const out = (p, d) => { const nx = Math.sin(p.turn), ny = -Math.cos(p.turn), s = soft(p.x + nx * 0.2, p.y + ny * 0.2) > soft(p.x - nx * 0.2, p.y - ny * 0.2) ? -1 : 1; return [p.x + nx * d * s, p.y + ny * d * s]; };
  yield;
  const stones = [];
  loops.forEach((l) => {
    const low = even(l, 0.31), high = even(l, 0.31).map((p, i, a) => { const q = a[(i + 1) % a.length]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, turn: p.turn }; });
    low.forEach((p) => { const [x, y] = out(p, 0.09 + rnd() * 0.04); if (!onDeck(x, y, 0.1)) stones.push([x, 0.03, y, 0.38 + rnd() * 0.17, 0.44 + rnd() * 0.16, p.turn + (rnd() - 0.5) * 0.25, 1]); });
    high.forEach((p) => { const [x, y] = out(p, 0.12 + rnd() * 0.05); if (!onDeck(x, y, 0.1)) stones.push([x, 0.2 + rnd() * 0.02, y, 0.25 + rnd() * 0.2, 0.28 + rnd() * 0.18, p.turn + (rnd() - 0.5) * 0.5, 0.95]); });
    even(l, 0.24).forEach((p) => { if (rnd() < 0.62) return; const [x, y] = out(p, 0.4 + rnd() * 0.22), s = 0.1 + rnd() * 0.12; if (!onDeck(x, y, 0.1)) stones.push([x, s * 0.12, y, s, s, rnd() * 6, 1]); });
  });
  isles.forEach(([x, y]) => { for (let i = 0; i < 9; i += 1) { const a = (i / 9) * Math.PI * 2; stones.push([x + 0.5 + Math.cos(a) * 0.4, 0.02, y + 0.5 + Math.sin(a) * 0.4, 0.33 + rnd() * 0.08, 0.42 + rnd() * 0.16, a + 1.57, 1]); } });
  for (const [k, g] of geo.boulders.entries()) yield* many(g, mats.river, stones.filter((_, i) => i % 4 === k), (o, [x, y, z, long, tall, turn, slim]) => {
    o.position.set(x, y, z); o.rotation.set((rnd() - 0.5) * 0.14, Math.PI / 2 - turn, (rnd() - 0.5) * 0.14, 'YXZ'); o.scale.set(long * slim, tall, long);
  }, { tint: ['#7d8b92', '#ffffff'] });

  // ---------------------------------------------------------------- the water
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uField: { value: field }, uBed: { value: pics.pebbles }, uTime: kit.wind, uSize: { value: new THREE.Vector2(W, H) }, uLamp: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uDrop: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uEye: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec2 q; uniform vec2 uSize; void main() { q = vec2(uv.x, 1. - uv.y) * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; uniform sampler2D uField, uBed; uniform vec2 uSize; uniform float uTime; uniform vec3 uLamp[6]; uniform vec4 uDrop[6]; uniform vec3 uEye;${NOISE}
      void main() {
        float d = (texture2D(uField, vec2(q.x, uSize.y - q.y) / uSize).r - .5) * 4.;
        if (d < -.12) discard;
        // Small wind ripples in three sizes, and a ring wherever something touched the surface.
        vec3 a = nd(q * 1.35 + vec2(uTime * .17, uTime * .11)), b = nd(mat2(.8, .6, -.6, .8) * q * 3.1 + vec2(-uTime * .26, uTime * .19));
        vec2 g = a.yz * .13 + (b.yz * mat2(.8, .6, -.6, .8)) * .1;
        ${rich ? 'g += nd(q * vec2(7.2, 8.4) + vec2(uTime * .42, -uTime * .5)).yz * .05;' : ''}
        float crest = 0.;
        for (int i = 0; i < 6; i++) { float age = uTime - uDrop[i].z; if (age < 5.) { vec2 e = q - uDrop[i].xy; float r = length(e), f = r - age * .62, s = exp(-f * f * (26. / (1. + age * 1.6))) * exp(-age * .85) * uDrop[i].w; g += e / (r + .02) * sin(f * 24.) * s; crest += max(0., cos(f * 24.)) * s; } }
        float deep = smoothstep(0., 1.25, d);
        // The bed, bent by the surface and lit through it.
        vec2 p = q + g * (.12 + deep * .3);
        vec3 bed = texture2D(uBed, p * .42).rgb; bed = mix(bed, vec3(dot(bed, vec3(.33))), .4);
        ${rich ? 'float w1 = nd(p * 2.3 + vec2(uTime * .23, uTime * .1)).x, w2 = nd(p * 2.9 - vec2(uTime * .16, uTime * .24)).x, web = pow(1. - abs(w1 - w2), 12.);' : 'float web = .25;'}
        vec3 c = bed * bed * mix(vec3(.42, .66, .68), vec3(.03, .13, .16), smoothstep(0., .85, d)) * (.75 + web * 1.5 * (1. - deep * .6)) + vec3(.002, .02, .027) * deep;
        c *= mix(.32, 1., smoothstep(-.02, .3, d)); // the rim leans over the shallows
        vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(uEye - vec3(q.x, 0., q.y)), r = reflect(-v, n);
        float fres = .04 + .96 * pow(1. - max(0., dot(n, v)), 5.), reeds = nd(vec2(r.x * 5. + q.x * .5, r.z * 2.)).x;
        vec3 sky = mix(vec3(.02, .07, .08), vec3(.09, .2, .26), smoothstep(.3, .8, r.y + reeds * .3));
        c = mix(c, sky, clamp(fres * 2.2 + .1, 0., .85));
        vec3 moon = normalize(vec3(-.3, .74, -.6)); float m = max(0., dot(r, moon));
        c += vec3(.72, .9, 1.) * (pow(m, 620.) * .95 + pow(m, 80.) * .055 + pow(m, 9.) * .024);
        for (int i = 0; i < 6; i++) { vec2 e = q - uLamp[i].xy; float s = exp(-abs(e.x + g.x * 1.6) * 5.) * exp(-max(0., e.y) * .55) * step(-.4, e.y); c += vec3(1., .6, .24) * s * uLamp[i].z * (.32 + a.x * .8 + g.y * 1.4); }
        c += vec3(.5, .75, .8) * crest * .16;
        float lap = .045 + .028 * sin(uTime * 1.15 + a.x * 7.); c += vec3(.28, .44, .46) * smoothstep(.035, 0., abs(d - lap)) * .35;
        gl_FragColor = vec4(max(c, 0.), smoothstep(-.12, -.02, d));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(W / 2, 0.03, H / 2);
  root.add(lake); owned.push(lake);
  let next = 0;
  /** Something touches the water here. */
  const drop = (x, y, power = 1) => { if (depth(x, y) > 0) { lake.material.uniforms.uDrop.value[next].set(x, y, kit.wind.value, power); next = (next + 1) % 6; } };

  // ---------------------------------------------------------------- what grows in it
  const spots = (n, lo, hi, apart) => { const got = []; for (let i = 0; i < 900 && got.length < n; i += 1) { const [cx, cy] = wet[Math.floor(rnd() * wet.length)], x = cx + rnd(), y = cy + rnd(), d = depth(x, y); if (d > lo && d < hi && !onDeck(x, y, 0.3) && !isles.some(([a, b]) => Math.hypot(a + 0.5 - x, b + 0.5 - y) < 0.95) && got.every(([a, b]) => Math.hypot(a - x, b - y) > apart)) got.push([x, y]); } return got; };
  const pads = spots(Math.round(wet.length / 7), 0.42, 1.6, 1.25).flatMap(([x, y]) => Array.from({ length: 3 + Math.floor(rnd() * 4) }, (_, i) => { const a = i * 2.4 + rnd(), r = i ? 0.17 + i * 0.055 : 0; return [x + Math.cos(a) * r, y + Math.sin(a) * r, 0.1 + rnd() * 0.085, i]; })).filter(([x, y]) => depth(x, y) > 0.2 && !onDeck(x, y, 0.1));
  yield* many(geo.pad, mats.pad, pads, (o, [x, y, s, i]) => { o.position.set(x, 0.036 + i * 0.0015, y); o.rotation.y = rnd() * 6.3; o.scale.set(s, s, s); }, { tint: ['#2f6b52', '#9ccaa0'] });
  const lotus = pads.filter((_, i) => i % 5 === 1);
  for (const [s, up, turn] of [[2.7, 0.5, 0], [1.9, 1.1, 0.6]]) yield* many(geo.flower, mats.petal, lotus, (o, [x, y]) => { o.position.set(x + 0.04, 0.06, y); o.rotation.y = turn + x; o.scale.set(s, s * up * 2.4, s); }, { shadow: false, tint: ['#f6dff0', '#ffffff'] });
  lotus.forEach(([x, y]) => { const h = halo('#ffd9ef', 0.6, 0.16); h.position.set(x + 0.04, 0.14, y); root.add(h); });
  const reeds = edge.filter((p, i) => i % 5 === 0 && smooth(0.35, 0.8, 0.5 + 0.5 * Math.sin(p.x * 1.7 + p.y * 2.3)) > 0.55 && !onDeck(p.x, p.y, 0.4));
  yield* many(geo.bent(0.03, 1, 0.2, rich ? 5 : 3), mats.reed, several(reeds, rich ? 9 : 5), (o, p) => { const [x, y] = out(p, -0.08 - rnd() * 0.2); o.position.set(x + (rnd() - 0.5) * 0.24, 0, y + (rnd() - 0.5) * 0.24); o.rotation.y = rnd() * 6.3; o.scale.set(0.8 + rnd() * 0.5, 0.42 + rnd() * 0.5, 0.6 + rnd()); }, { shadow: false, tint: ['#2c5a4a', '#96bd97'] });

  // Koi. They wander, turn back from the edge, and now and then one touches the surface.
  const deepest = spots(rich ? 7 : 4, 0.5, 9, 0.7), koi = yield* many(geo.koi, mats.koi, deepest, (o, [x, y]) => o.position.set(x, 0.034, y), { shadow: false });
  if (koi) {
    koi.frustumCulled = false; koi.renderOrder = 1; koi.receiveShadow = false;
    ['#ff8a4a', '#fff1e2', '#ffb27a', '#f2f6f4', '#ff7038', '#ffe0c4', '#e9efee'].forEach((c, i) => { if (i < koi.count) koi.setColorAt(i, new THREE.Color(c)); });
  }
  const fish = deepest.map(([x, y], i) => ({ x, y, a: i * 1.7, v: 0.2, k: i * 2.1, size: 0.82 + rnd() * 0.4, up: 3 + rnd() * 9 })), o3 = new THREE.Object3D();
  const update = (dt, time) => {
    if (!koi || dt <= 0) return;
    fish.forEach((f, i) => {
      const ahead = depth(f.x + Math.sin(f.a) * 0.5, f.y + Math.cos(f.a) * 0.5), left = depth(f.x + Math.sin(f.a + 0.7) * 0.45, f.y + Math.cos(f.a + 0.7) * 0.45), right = depth(f.x + Math.sin(f.a - 0.7) * 0.45, f.y + Math.cos(f.a - 0.7) * 0.45);
      f.a += dt * (Math.sin(time * 0.37 + f.k) * 0.55 + Math.sin(time * 0.9 + f.k * 3) * 0.3 + (ahead < 0.36 ? (left > right ? 3.4 : -3.4) * (1 - ahead) : 0));
      f.v += ((0.16 + 0.16 * Math.max(0, Math.sin(time * 0.5 + f.k * 2))) - f.v) * Math.min(1, dt * 1.5);
      f.x += Math.sin(f.a) * f.v * dt; f.y += Math.cos(f.a) * f.v * dt;
      f.up -= dt;
      if (f.up < 0) { f.up = 6 + ((time * 7 + f.k * 5) % 9); drop(f.x + Math.sin(f.a) * 0.18, f.y + Math.cos(f.a) * 0.18, 0.5); }
      o3.position.set(f.x, 0.034, f.y); o3.rotation.y = f.a; o3.scale.setScalar(f.size); o3.updateMatrix(); koi.setMatrixAt(i, o3.matrix);
    });
    koi.instanceMatrix.needsUpdate = true;
  };
  return { lake, drop, update, depth, free: () => field.dispose() };
}
