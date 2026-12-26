/* The two menu projects: real captures brought back to life, and the scene and settings behind them. */
import { THREE, V, clamp, damp, lerp, seeded } from './stage';


/** A menu made from its own captures. Entries light up under the pointer and lead to the next page. Boxes are in pixels. */
const liveMenu = (k, { tint, pages, frame, onGo, order }) => {
  const W = 8, H = 4.5, wide = k.narrow ? W + 0.5 : W + 1.2; k.view({ y: 0, w: wide, h: H + (k.narrow ? 0.4 : 0.9), az: 0, el: 2 });
  const hold = k.group(); k.box([W + 0.22, H + 0.22, 0.2], k.mat('#11161d', { metalness: 0.75, roughness: 0.25 }), [0, 0, -0.13], hold, { r: 0.07 }); k.box([W + 0.3, H + 0.3, 0.04], k.mat(frame, { glow: 1 }), [0, 0, -0.2], hold, { cast: false }); k.glow(frame, 13, [0, 0, -1.6], hold, 0.4);
  const im = {}, say = k.say(); let page = 'main', old = null, slide = 1, over = -1, clock = 0, step = 0, dark = 0, last = ''; const glow = {};
  const spots = () => pages[page].spots;
  const paint = (x, w, h, p, live) => {
    const i = im[p]; if (!i) return; x.drawImage(i, 0, 0, w, h);
    pages[p].spots.forEach((s, n) => { const a = live ? glow[`${p}${n}`] || 0 : 0; if (a < 0.01) return; const [q, r, c, d] = s.at, X = (q / i.naturalWidth) * w, Y = (r / i.naturalHeight) * h, Q = (c / i.naturalWidth) * w, R = (d / i.naturalHeight) * h; x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = a; x.fillStyle = tint; x.fillRect(X, Y, Q, R); x.restore(); });
  };
  const face = k.screen(W, H, 1600, (x, w, h) => {
    x.fillStyle = '#05070a'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; const e = 1 - (1 - slide) ** 3;
    if (old && slide < 1) { x.save(); x.globalAlpha = 1 - e; x.translate(-e * w * 0.12, 0); paint(x, w, h, old, false); x.restore(); }
    x.save(); x.globalAlpha = e; x.translate((1 - e) * w * 0.12, 0); paint(x, w, h, page, true); x.restore();
    if (dark > 0.01) { x.fillStyle = `rgba(0,0,0,${dark})`; x.fillRect(0, 0, w, h); }
  }, { to: hold });
  Promise.all(Object.entries(pages).map(([n, p]) => k.picture(k.media.shots[p.shot - 1].src).then((i) => { im[n] = i; })));
  const find = () => { const q = k.hit([face]); if (!q) return -1; const i = im[page]; if (!i) return -1; const X = q.uv.x * i.naturalWidth, Y = (1 - q.uv.y) * i.naturalHeight; return spots().findIndex(({ at: [a, b, c, d] }) => X > a - 12 && X < a + c + 12 && Y > b - 8 && Y < b + d + 8); };
  const point = () => { const n = find(); if (n !== over) { over = n; if (n >= 0) k.sfx('drop'); } };
  const go = (s) => { if (!s) return; k.sfx('gate'); say(s.say || ''); onGo?.(s, page); if (s.quit) { k.tween(0.6, (v) => { dark = v; }, () => k.tween(1.1, () => {}, () => { page = 'main'; onGo?.(null); k.tween(0.6, (v) => { dark = 1 - v; }); })); return; } if (s.to) { old = page; page = s.to; over = -1; slide = 0; } };
  return {
    hover: point, drag: point, leave: () => { over = -1; }, press: () => { over = find(); go(spots()[over]); },
    frame: (dt, t) => {
      if (k.auto && dark < 0.01) { clock += dt; const [p, n, press] = order[step % order.length]; if (p === page) over = n; if (clock > (press ? 1.5 : 0.9)) { clock = 0; step += 1; if (press && p === page) go(spots()[n]); } }
      slide = Math.min(1, slide + dt * 2.4); let still = slide >= 1 && dark === 0; Object.keys(pages).forEach((p) => pages[p].spots.forEach((s, n) => { const a = `${p}${n}`, to = p === page && n === over ? 1 : 0, was = glow[a] || 0; glow[a] = Math.abs(to - was) < 0.005 ? to : damp(was, to, 14, dt); if (glow[a] !== was) still = false; }));
      const now = `${page}${still}${Object.keys(im).length}`; if (!still || now !== last) face.redraw(); last = now; hold.rotation.y = Math.sin(t * 0.5) * 0.035;
    },
  };
};

export const mainMenu = (k) => liveMenu(k, {
  tint: '#ff1408', frame: '#ff4a3a', order: [['main', 0], ['main', 1, true], ['set', 0, true], ['main', 2], ['main', 3]],
  pages: {
    main: { shot: 1, spots: [{ at: [1120, 300, 400, 52], say: 'New Game starts the level' }, { at: [1190, 364, 320, 52], to: 'set', say: 'Settings slides in' }, { at: [1230, 428, 280, 52], say: 'Credits' }, { at: [1150, 492, 360, 54], say: 'Quit Game closes it' }] },
    set: { shot: 3, spots: [{ at: [105, 652, 200, 58], to: 'main' }] },
  },
});

export const exitFlow = (k) => {
  const state = k.states(['Menu', 'Are you sure?', 'Closed']); state(0);
  return liveMenu(k, {
    tint: '#b00a0a', frame: '#7d9a9c', order: [['main', 0], ['main', 2], ['main', 3, true], ['quit', 0], ['quit', 1, true], ['main', 2, true], ['credits', 0, true]],
    onGo: (s) => state(!s ? 0 : s.quit ? 2 : s.to === 'quit' ? 1 : 0),
    pages: {
      main: { shot: 1, spots: [{ at: [905, 206, 135, 50], say: 'Play starts the game' }, { at: [835, 274, 205, 50], say: 'Options' }, { at: [835, 341, 205, 50], to: 'credits' }, { at: [905, 408, 135, 52], to: 'quit' }] },
      quit: { shot: 4, spots: [{ at: [275, 328, 105, 50], quit: true, say: 'Only Yes closes the game' }, { at: [720, 328, 80, 50], to: 'main', say: 'No goes back, nothing lost' }] },
      credits: { shot: 3, spots: [{ at: [435, 332, 215, 54], to: 'main' }] },
    },
  });
};

// ---------------------------------------------------------------- the red doorway
const octagon = (r, cut, path) => { const p = path || new THREE.Shape(), c = r * cut; [[-c, r], [c, r], [r, c], [r, -c], [c, -r], [-c, -r], [-r, -c], [-r, c]].forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); p.closePath(); return p; };
const doorway = (k) => {
  const steel = k.mat('#4d4a4c', { metalness: 0.55, roughness: 0.5, grain: 2 }), dark = k.mat('#2b2a2e', { metalness: 0.6, roughness: 0.45 }), red = k.mat('#ff3a26', { glow: 1.6 }), lamp = k.mat('#eafaff', { glow: 2 }), parts = {}, R = 1.75;
  k.sun.intensity = 1.5; k.sun.color.set('#ffd9c8'); k.sky.intensity = 0.25; k.rim.color.set('#ff5a40'); k.rim.intensity = 0.7; k.scene.environmentIntensity = 0.3;
  const floor = k.group(); for (let i = 0; i < 5; i += 1) for (let j = 0; j < 3; j += 1) k.box([1.86, 0.2, 1.36], (i + j) % 2 ? steel : dark, [(i - 2) * 1.9, -0.1, (j - 0.55) * 1.4 + 0.5], floor, { r: 0.04 }); [-1, 1].forEach((s) => k.box([0.07, 0.04, 4.1], red, [s * 1.25, 0.005, 0.95], floor, { cast: false }));
  const wall = k.group([0, 0, -1.1]), slab = new THREE.Shape(); [[-4.75, 0], [4.75, 0], [4.75, 4.3], [-4.75, 4.3]].forEach(([x, y], i) => slab[i ? 'lineTo' : 'moveTo'](x, y)); slab.closePath(); const hole = octagon(R + 0.06, 0.55, new THREE.Path()), hv = hole.getPoints().map((p) => new THREE.Vector2(p.x, p.y + R)); slab.holes.push(new THREE.Path(hv.reverse()));
  k.mesh(new THREE.ExtrudeGeometry(slab, { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.24), dark, [0, 0, 0], wall); [-1, 1].forEach((s) => { [0.75, 2.1, 3.45].forEach((y, i) => k.box([1.7, 1.16, 0.16], steel, [s * 3.55, y, 0.05], wall, { r: 0.06 })); [0.25, 1.42, 2.78].forEach((y) => k.box([1.4, 0.05, 0.05], k.mat('#8a3a30', { glow: 0.5 }), [s * 3.55, y, 0.1], wall, { cast: false })); k.tube(0.09, 4.2, steel, [s * 2.45, 2.1, 0.12], wall); });
  const door = k.group([0, R, -0.98]), rimShape = octagon(R + 0.26, 0.55); rimShape.holes.push(new THREE.Path(octagon(R, 0.55, new THREE.Path()).getPoints().reverse())); k.mesh(new THREE.ExtrudeGeometry(rimShape, { depth: 0.24, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2 }), steel, [0, 0, 0], door); const lineShape = octagon(R + 0.05, 0.55); lineShape.holes.push(new THREE.Path(octagon(R - 0.02, 0.55, new THREE.Path()).getPoints().reverse())); k.mesh(new THREE.ExtrudeGeometry(lineShape, { depth: 0.34, bevelEnabled: false }), red, [0, 0, 0], door, { cast: false }); k.box([1.1, 0.12, 0.16], lamp, [0, R + 0.52, 0.2], door, { cast: false }); k.glow('#cfefff', 2, [0, R + 0.52, 0.35], door, 0.4);
  const room = k.group([0, 0, -1.2]); k.box([4, 0.1, 3], dark, [0, 0, -1.5], room); k.mesh(new THREE.PlaneGeometry(4.2, 4), k.mat('#6e1810', { roughness: 0.9 }), [0, 2, -3], room, { cast: false }); [-1, 1].forEach((s) => { k.box([0.12, 3.7, 0.16], red, [s * 1.35, 1.85, -1], room, { cast: false }); k.box([0.12, 3.7, 0.16], red, [s * 1.05, 1.85, -2.4], room, { cast: false }); }); const heat = new THREE.PointLight('#ff3a20', 46, 11, 1.7); heat.position.set(0, 2.1, -1); room.add(heat); k.glow('#ff3a20', 7, [0, 1.8, -1.2], room, 0.5);
  const props = k.group(); k.thing('cargo_A', { size: 1.15, at: [-3.3, 0, 0.1], ry: 0.3, to: props }); k.thing('barrel_large', { size: 0.85, at: [3.1, 0, 0.1], to: props, tint: '#9a5a50' }); k.thing('box_small', { size: 0.6, at: [3.75, 0, 0.7], ry: 0.5, to: props });
  const me = k.person('rogue', { size: 2.15, at: [0, 0, 0.55] }); me.mats.forEach((m) => m.color.set('#b9b6c2')); k.held(me, k.thing('blaster', { size: 1.25, tint: '#aab4c4', to: me.g }), 'handslotr', [0.1, 0.02, 0.34]); me.act('2H_Ranged_Aiming');
  Object.assign(parts, { floor, wall, door, room, props, me, heat }); return parts;
};

export const settings = (k) => {
  const s = doorway(k), R = k.renderer, full = R.getPixelRatio(), was = R.toneMappingExposure; k.view({ y: 1.75, w: k.narrow ? 5.6 : 8.4, h: 4.6, az: 13, el: 8 });
  const NAMES = ['Low', 'Medium', 'High', 'Ultra'], res = k.meter('Resolution'), sh = k.meter('Shadows'), g = k.meter('Gamma'); let clock = 0, shown = -1, gamma = 0.5;
  return {
    drag: (p) => k.set('gamma', clamp(p.x * 0.5 + 0.5)),
    frame: (dt, t) => {
      if (k.auto && (clock += dt) > 2.1) { clock = 0; k.set('quality', ((k.values.quality ?? 3) + 1) % 4); }
      const q = k.values.quality ?? 3, want = full * [0.2, 0.42, 0.72, 1][q]; if (Math.abs(R.getPixelRatio() - want) > 0.001) R.setPixelRatio(want);
      if (shown !== q) { shown = q; k.sun.castShadow = q > 0; k.sun.shadow.mapSize.setScalar([512, 512, 1024, 1536][q]); k.sun.shadow.map?.dispose(); k.sun.shadow.map = null; s.heat.castShadow = false; k.scene.environmentIntensity = q > 1 ? 0.3 : 0.12; k.canvas.style.imageRendering = q < 1 ? 'pixelated' : ''; }
      gamma = damp(gamma, k.values.gamma ?? 0.5, 8, dt); R.toneMappingExposure = was * lerp(0.4, 1.9, gamma); s.heat.intensity = 46 + Math.sin(t * 5) * 3; s.me.g.rotation.y = Math.sin(t * 0.5) * 0.2;
      res(`${[20, 42, 72, 100][q]}%`); sh(q ? ['', 'Soft', 'Sharp', 'Sharpest'][q] : 'Off'); g((lerp(0.4, 1.9, gamma)).toFixed(1)); void NAMES;
    },
    end: () => { R.toneMappingExposure = was; R.setPixelRatio(full); k.canvas.style.imageRendering = ''; k.sun.shadow.mapSize.setScalar(1536); k.sun.shadow.map?.dispose(); k.sun.shadow.map = null; k.rim.color.set(k.c.pop); },
  };
};
settings.needs = true;

export const backdrop = (k) => {
  const s = doorway(k), at = { room: V(0, 0.2, -3.4), wall: V(0, 0.3, -1.9), door: V(0, 0.75, 0.1), floor: V(0, -0.9, 0.4), props: V(0, 0.1, 1.1), me: V(0, 0, 1.5) }, from = {}, tags = {}; Object.keys(at).forEach((n) => { from[n] = (n === 'me' ? s.me.g : s[n]).position.clone(); });
  Object.entries({ wall: ['Wall modules', V(-3.55, 3.7, 0)], door: ['Door frame', V(0, 2.35, 0)], floor: ['Floor panels', V(-3.4, 0.1, 1.9)], room: ['Lit corridor', V(1.5, 4.1, -2)], me: ['Animated character', V(0, 2.5, 0)] }).forEach(([n, [text, off]]) => { const g = n === 'me' ? s.me.g : s[n]; tags[n] = k.tag(text, { getWorldPosition: (v) => v.copy(off).add(g.position) }); tags[n].show = false; }); let a = 0;
  if (k.narrow) tags.room.on = { getWorldPosition: (v) => v.set(0.9, 4.2, -2).add(s.room.position) };
  return {
    drag: (p) => k.set('apart', clamp(p.x * 0.5 + 0.5)),
    frame: (dt, t) => {
      if (k.auto && Math.floor(t * 12) !== Math.floor((t - dt) * 12)) k.set('apart', clamp(0.5 - Math.cos(t * 0.5) * 0.75));
      a = damp(a, k.values.apart || 0, 6, dt); Object.entries(at).forEach(([n, d]) => { (n === 'me' ? s.me.g : s[n]).position.copy(from[n]).addScaledVector(d, a); }); Object.values(tags).forEach((q) => { q.show = a > 0.55; });
      k.view({ y: lerp(1.75, 1.6, a), z: lerp(0, -0.2, a), w: lerp(k.narrow ? 5.6 : 8.4, k.narrow ? 9.4 : 12.5, a), h: lerp(4.6, 6.6, a), az: lerp(10, 38, a) + Math.sin(t * 0.4) * 4, el: lerp(7, 21, a) }, 0.6); s.heat.intensity = 46 + Math.sin(t * 5) * 3; s.me.g.rotation.y = Math.sin(t * 0.6) * 0.25;
    },
    end: () => k.rim.color.set(k.c.pop),
  };
};
backdrop.needs = true;

// ---------------------------------------------------------------- Horror Game Menu
export const videoLayers = (k) => {
  const W = 6.4, H = 3.6, hold = k.group(), video = k.group([0, 0, 0], hold), mat = k.group([0, 0, 0.02], hold), ui = k.group([0, 0, 0.04], hold); let art = null, words = null, a = 0;
  const edge = (to, colour) => { const p = [[-W / 2, -H / 2, 0], [W / 2, -H / 2, 0], [W / 2, H / 2, 0], [-W / 2, H / 2, 0], [-W / 2, -H / 2, 0]]; return k.wire(p, colour, 2, { to }); }, lines = [edge(video, '#9fc0bf'), edge(mat, '#c9a66a'), edge(ui, '#ffffff')]; k.glow('#7d9a9c', 11, [0, 0, -1.4], hold, 0.35);
  const film = k.screen(W, H, 1100, (x, w, h, t = 0) => { x.fillStyle = '#05080a'; x.fillRect(0, 0, w, h); if (!art) return; const s = 1.06 + Math.sin(t * 0.3) * 0.03, c = art.naturalHeight * (16 / 9), sx = (art.naturalWidth - c) / 2 + Math.sin(t * 0.22) * 14; x.imageSmoothingQuality = 'high'; x.drawImage(art, sx, 0, c, art.naturalHeight, (w - w * s) / 2, (h - h * s) / 2, w * s, h * s); }, { to: video });
  const rnd = seeded(4), haze = k.screen(W, H, 640, (x, w, h, t = 0) => { x.clearRect(0, 0, w, h); const f = 0.4 + Math.sin(t * 7) * 0.02 + (Math.sin(t * 1.7) > 0.965 ? 0.16 : 0), g = x.createRadialGradient(w * 0.42, h * 0.45, h * 0.15, w * 0.45, h * 0.5, w * 0.62); g.addColorStop(0, `rgba(8,18,20,${f * 0.35})`); g.addColorStop(1, `rgba(2,6,8,${f + 0.42})`); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(220,240,240,.09)'; for (let i = 0; i < 140; i += 1) x.fillRect(rnd() * w, rnd() * h, 2, 2); x.fillStyle = 'rgba(0,0,0,.12)'; for (let y = (t * 20) % 8; y < h; y += 8) x.fillRect(0, y, w, 2); }, { to: mat, see: true });
  const text = k.screen(W, H, 1400, (x, w, h) => { x.clearRect(0, 0, w, h); if (words) x.drawImage(words, 0, 0, w, h); }, { to: ui, see: true }); [film, haze, text].forEach((m, i) => { m.renderOrder = i; m.material.side = THREE.DoubleSide; });
  k.picture(k.media.cover.src).then((i) => { art = i; });
  // The words are lifted off the real capture: they are the only thing in it that is almost white.
  k.picture(k.media.shots[0].src).then((i) => { const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = i.naturalWidth; c.height = i.naturalHeight; x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let q = 0; q < p.length; q += 4) { const X = (q / 4) % c.width, Y = Math.floor(q / 4 / c.width), low = Math.min(p[q], p[q + 1], p[q + 2]), on = X > 595 && Y > 60 && Y < 470; p[q + 3] = on ? clamp((low - 165) / 70) * 255 : 0; p[q] = p[q + 1] = p[q + 2] = 255; } x.putImageData(d, 0, 0); words = c; text.redraw(); });
  const tags = [['Video', video], ['MP_BG_Video material', mat], ['Menu widget', ui]].map(([n, g], i) => { const t = k.tag(n, { getWorldPosition: (v) => g.localToWorld(v.set(k.narrow ? 0 : -W / 2 + 1.25, -H / 2 - 0.02, 0)) }); t.i = i; t.show = false; return t; });
  return {
    drag: (p) => k.set('apart', clamp(p.x * 0.5 + 0.5)),
    frame: (dt, t) => {
      if (k.auto && Math.floor(t * 12) !== Math.floor((t - dt) * 12)) k.set('apart', clamp(0.5 - Math.cos(t * 0.5) * 0.75));
      a = damp(a, k.values.apart || 0, 6, dt); video.position.z = -a * 2.3; ui.position.z = 0.04 + a * 2.3; film.redraw(t); haze.redraw(t); lines.forEach((l) => { l.material.opacity = 0.15 + a * 0.85; }); tags.forEach((q) => { q.show = a > 0.4; });
      k.view({ x: 0, y: -0.1, w: lerp(k.narrow ? 6.8 : 7.4, k.narrow ? 7.6 : 9.6, a), h: lerp(4.3, 5.7, a), az: a * -44, el: a * 17 }, 0.5);
    },
  };
};

export const buttonStates = (k) => {
  const tall = k.narrow, NAMES = ['Play', 'Options', 'Credits', 'Exit'], state = k.states(['Normal', 'Hovered', 'Pressed']); k.view({ x: tall ? 0 : 0.2, y: tall ? 0.1 : 0, w: tall ? 5 : 9, h: tall ? 6.4 : 5, az: tall ? 0 : -10, el: 9 });
  const X = tall ? 0 : 1.9, master = k.group([tall ? 0 : -2.7, tall ? 2.15 : 0, 0]), shell = k.mat('#1b2527', { roughness: 0.5, metalness: 0.3 }); k.box([tall ? 2.6 : 2.3, tall ? 0.9 : 1.5, 0.26], k.mat('#22363a', { metalness: 0.4, roughness: 0.35, clear: 0.6 }), [0, 0, 0], master, { r: 0.09 }); k.box([tall ? 2.68 : 2.38, tall ? 0.98 : 1.58, 0.05], k.mat(k.c.pop, { glow: 1 }), [0, 0, -0.06], master, { r: 0.02, cast: false }); k.tag('WBP_Button', { getWorldPosition: (v) => v.copy(master.position).setZ(0.3).add(V(0, 0.16, 0)) }, { cls: 'is-node' }); k.tag('One Blueprint', { getWorldPosition: (v) => v.copy(master.position).setZ(0.3).add(V(0, -0.2, 0)) }, { cls: 'is-node' });
  const face = (x, w, h, name, heat) => { x.clearRect(0, 0, w, h); x.font = `700 ${h * 0.62}px "Courier New", Courier, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; const c = new THREE.Color('#f4f7f4').lerp(new THREE.Color('#ff3b30'), heat); x.fillStyle = `#${c.getHexString()}`; x.fillText(name, w / 2, h * 0.54); };
  const items = NAMES.map((name, i) => { const y = tall ? 0.95 - i * 0.92 : 1.62 - i * 1.08, g = k.group([X, y, 0]), b = k.group([0, 0, 0], g), glow = k.mat('#ff3b30', { glow: 1.2 }).clone(); k.box([3.1, 0.78, 0.1], k.mat('#0b1113', { metalness: 0.5 }), [0, 0, -0.2], g, { r: 0.04 }); const body = k.box([2.9, 0.62, 0.26], shell, [0, 0, 0], b, { r: 0.08 }), rim = k.box([2.98, 0.7, 0.05], glow, [0, 0, -0.07], b, { r: 0.02, cast: false }), t = k.screen(2.7, 0.6, 640, (x, w, h, q = 0) => face(x, w, h, name, q), { at: [0, 0, 0.14], to: b, see: true }), a = master.position, wire = k.wire(tall ? [[0, a.y - 0.5, -0.24], [0, y, -0.24]] : [[a.x + 1.2, 0, -0.1], [-0.35, 0, -0.1], [-0.35, y, -0.1], [X - 1.6, y, -0.1]], '#9fc0bf', 2, { opacity: 0.55 }); return { g, b, body, rim, t, wire, glow, heat: 0, press: 0 }; });
  let over = -1, clock = 0, n = 0; const find = () => { const q = k.hit(items.map((i) => i.g)); if (!q) return -1; return items.findIndex((i) => { let o = q.object; while (o) { if (o === i.g) return true; o = o.parent; } return false; }); }, tap = (i) => { if (i < 0) return; items[i].press = 1; k.sfx('gate'); k.burst(V(X, items[i].g.position.y, 0.3), '#ff6a5a', 14, { power: 1.6 }); };
  return {
    hover: () => { const i = find(); if (i !== over) { over = i; if (i >= 0) k.sfx('drop'); } }, leave: () => { over = -1; }, press: () => { over = find(); tap(over); },
    frame: (dt) => {
      if (k.auto && (clock += dt) > 0.95) { clock = 0; n += 1; over = Math.floor(n / 2) % 4; if (n % 2) tap(over); }
      items.forEach((i, q) => { const was = i.heat; i.heat = damp(i.heat, q === over ? 1 : 0, 12, dt); i.press = Math.max(0, i.press - dt * 2.2); i.b.position.z = i.heat * 0.16 - Math.sin(clamp(i.press) * Math.PI) * 0.3; i.b.scale.setScalar(1 + i.heat * 0.05); i.glow.emissiveIntensity = i.heat * 1.05 + i.press * 0.5; if (Math.abs(was - i.heat) > 0.002) i.t.redraw(i.heat); }); state(over < 0 ? 0 : items[over].press > 0.35 ? 2 : 1);
    },
  };
};
